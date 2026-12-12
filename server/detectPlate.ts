import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_BASE64_LENGTH = 9_000_000;

export interface DetectPlateInput {
  imageBase64?: unknown;
  mimeType?: unknown;
}

export interface DetectPlateResult {
  status: number;
  body:
    | { found: true; plateNumber: string }
    | { found: false; error: string; code?: string };
}

function sanitizePlateNumber(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

export async function detectVehiclePlate(
  input: DetectPlateInput
): Promise<DetectPlateResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      body: {
        found: false,
        code: 'NOT_CONFIGURED',
        error: 'Vehicle number scanner is not configured on the server.',
      },
    };
  }

  if (typeof input.mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(input.mimeType)) {
    return {
      status: 400,
      body: {
        found: false,
        error: 'Unsupported image format. Please use JPEG, PNG, or WebP.',
      },
    };
  }

  if (typeof input.imageBase64 !== 'string' || !input.imageBase64.trim()) {
    return {
      status: 400,
      body: {
        found: false,
        error: 'Image data is required.',
      },
    };
  }

  const cleanBase64 = input.imageBase64
    .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '')
    .trim();

  if (!cleanBase64 || cleanBase64.length > MAX_BASE64_LENGTH) {
    return {
      status: 400,
      body: {
        found: false,
        error: 'Image is too large or empty. Please try a smaller photo.',
      },
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: input.mimeType,
              data: cleanBase64,
            },
          },
          {
            text:
              'Read the vehicle license / registration plate number shown in this image. ' +
              'Return only the registration plate characters (uppercase letters and numbers, preserving standard spacing if any). ' +
              'Ignore country badges, plate frame text, stickers, or unrelated signs. ' +
              'If no vehicle plate number is clearly readable, set found to false and plateNumber to an empty string.',
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You are an accurate license plate OCR assistant for Malaysian and commercial delivery vehicles. Always respond in JSON matching the requested schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            found: {
              type: Type.BOOLEAN,
              description: 'True if a vehicle registration plate number was clearly detected.',
            },
            plateNumber: {
              type: Type.STRING,
              description: 'Uppercase detected license plate number, or empty string if not found.',
            },
          },
          required: ['found', 'plateNumber'],
        },
      },
    });

    const rawJson = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawJson) as {
      found?: unknown;
      plateNumber?: unknown;
    };

    const cleanedPlate =
      typeof parsed.plateNumber === 'string'
        ? sanitizePlateNumber(parsed.plateNumber)
        : '';

    if (parsed.found === true && cleanedPlate.length >= 2) {
      return {
        status: 200,
        body: {
          found: true,
          plateNumber: cleanedPlate,
        },
      };
    }

    return {
      status: 200,
      body: {
        found: false,
        error: 'No readable vehicle number found in the photo. Please try again or enter it manually.',
      },
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to analyze vehicle plate image.';

    if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
      return {
        status: 502,
        body: {
          found: false,
          error: 'Gemini API key error. Please check your configured API key in Settings > Secrets.',
        },
      };
    }

    if (message.includes('RESOURCE_EXHAUSTED')) {
      return {
        status: 429,
        body: {
          found: false,
          error: 'Scanner quota exceeded. Please wait a moment and try again.',
        },
      };
    }

    return {
      status: 502,
      body: {
        found: false,
        error: 'Could not read vehicle number right now. Please try again.',
      },
    };
  }
}
