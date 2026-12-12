import type { IncomingMessage, ServerResponse } from 'http';
import { detectVehiclePlate } from '../server/detectPlate.ts';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
}

function readJsonBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(JSON.parse(req.body) as Record<string, unknown>);
    } catch {
      return Promise.resolve({});
    }
  }

  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    const maxBytes = 10 * 1024 * 1024;

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

export default async function handler(
  req: VercelLikeRequest,
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ found: false, error: 'Method not allowed.' }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await detectVehiclePlate({
      imageBase64: body.imageBase64,
      mimeType: body.mimeType,
    });

    res.statusCode = result.status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(result.body));
  } catch (err: unknown) {
    const isTooLarge = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE';
    res.statusCode = isTooLarge ? 413 : 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        found: false,
        error: isTooLarge
          ? 'Image is too large. Please try a smaller photo.'
          : 'Invalid request body.',
      })
    );
  }
}
