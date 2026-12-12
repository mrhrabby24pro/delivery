const MAX_IMAGE_DIMENSION = 1600;

function loadImageFromBlob(blob: Blob): Promise<{ img: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      resolve({
        img,
        revoke: () => URL.revokeObjectURL(objectUrl),
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unsupported or corrupted image file.'));
    };

    img.src = objectUrl;
  });
}

async function blobToJpegBase64(
  blob: Blob
): Promise<{ imageBase64: string; mimeType: string }> {
  const { img, revoke } = await loadImageFromBlob(blob);
  try {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('Could not read selected image.');
    }

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not process image in browser.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const commaIndex = dataUrl.indexOf(',');
    const imageBase64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;

    return { imageBase64, mimeType: 'image/jpeg' };
  } finally {
    revoke();
  }
}

async function renderPreprocessedOcrCanvas(
  blob: Blob,
  invertColors: boolean
): Promise<HTMLCanvasElement> {
  const { img, revoke } = await loadImageFromBlob(blob);
  try {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const scale = Math.min(1.5, 1400 / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not process image for OCR.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const imageData = ctx.getImageData(0, 0, targetW, targetH);
    const data = imageData.data;
    const contrast = 1.65;

    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      let adjusted = (lum - 128) * contrast + 128;
      if (invertColors) {
        adjusted = 255 - adjusted;
      }
      const clamped = Math.max(0, Math.min(255, Math.round(adjusted)));
      data[i] = clamped;
      data[i + 1] = clamped;
      data[i + 2] = clamped;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  } finally {
    revoke();
  }
}

function extractPlateCandidate(rawText: string): string | null {
  const normalized = rawText
    .toUpperCase()
    .replace(/[^A-Z0-9\n\r ]/g, ' ')
    .replace(/[ \t]+/g, ' ');

  const lines = normalized
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter(Boolean);

  // Priority 1: Classic license plate format e.g. BQM3579, VAB 4821, QAA 9012 K
  const plateRegex = /\b([A-Z]{1,4}\s*\d{1,5}(?:\s*[A-Z]{1,2})?)\b/g;
  for (const line of lines) {
    const matches = Array.from(line.matchAll(plateRegex));
    for (const match of matches) {
      const candidate = match[1].replace(/\s+/g, ' ').trim();
      if (candidate.length >= 3 && candidate.length <= 16) {
        return candidate;
      }
    }
  }

  // Priority 2: Joined alphanumeric line containing both letters and digits
  for (const line of lines) {
    const compact = line.replace(/\s+/g, ' ').trim();
    if (
      compact.length >= 3 &&
      compact.length <= 14 &&
      /[A-Z]/.test(compact) &&
      /\d/.test(compact)
    ) {
      return compact;
    }
  }

  return null;
}

async function runLocalPlateOcr(blob: Blob): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');

  try {
    await worker.setParameters({
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ',
    });

    // Pass 1: Inverted contrast (ideal for white-on-black plates like Malaysian plates)
    const invertedCanvas = await renderPreprocessedOcrCanvas(blob, true);
    const firstPass = await worker.recognize(invertedCanvas);
    const firstCandidate = extractPlateCandidate(firstPass.data.text);
    if (firstCandidate) {
      return firstCandidate;
    }

    // Pass 2: Standard contrast (ideal for dark-on-white/yellow plates)
    const normalCanvas = await renderPreprocessedOcrCanvas(blob, false);
    const secondPass = await worker.recognize(normalCanvas);
    const secondCandidate = extractPlateCandidate(secondPass.data.text);
    if (secondCandidate) {
      return secondCandidate;
    }

    throw new Error(
      'No readable vehicle number found in the photo. Please try a closer, clearer photo or enter it manually.'
    );
  } finally {
    await worker.terminate();
  }
}

export async function detectPlateFromBlob(blob: Blob): Promise<string> {
  const { imageBase64, mimeType } = await blobToJpegBase64(blob);

  let shouldUseLocalOcr = false;

  try {
    const response = await fetch('/api/detect-plate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        imageBase64,
        mimeType,
      }),
    });

    if (response.status === 404 || response.status === 405) {
      shouldUseLocalOcr = true;
    } else {
      let payload: {
        found?: boolean;
        plateNumber?: string;
        error?: string;
        code?: string;
      } = {};

      try {
        payload = (await response.json()) as typeof payload;
      } catch {
        shouldUseLocalOcr = true;
      }

      if (!shouldUseLocalOcr) {
        if (response.status === 503 || payload.code === 'NOT_CONFIGURED') {
          shouldUseLocalOcr = true;
        } else if (response.ok && payload.found && payload.plateNumber) {
          return payload.plateNumber.trim().toUpperCase();
        } else {
          throw new Error(
            payload.error ||
              'No vehicle number detected. Please try a clearer photo or enter it manually.'
          );
        }
      }
    }
  } catch (err: unknown) {
    if (err instanceof TypeError) {
      // Network/offline fallback to in-browser OCR
      shouldUseLocalOcr = true;
    } else if (!shouldUseLocalOcr) {
      throw err;
    }
  }

  if (shouldUseLocalOcr) {
    return runLocalPlateOcr(blob);
  }

  throw new Error(
    'No vehicle number detected. Please try a clearer photo or enter it manually.'
  );
}
