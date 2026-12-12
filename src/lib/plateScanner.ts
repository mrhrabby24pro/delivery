const MAX_IMAGE_DIMENSION = 1600;

function blobToJpegBase64(blob: Blob): Promise<{ imageBase64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          reject(new Error('Could not read selected image.'));
          return;
        }

        const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image in browser.'));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        const commaIndex = dataUrl.indexOf(',');
        const imageBase64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;

        resolve({ imageBase64, mimeType: 'image/jpeg' });
      } catch {
        reject(new Error('Failed to prepare image for scanning.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unsupported or corrupted image file.'));
    };

    img.src = objectUrl;
  });
}

export async function detectPlateFromBlob(blob: Blob): Promise<string> {
  const { imageBase64, mimeType } = await blobToJpegBase64(blob);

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

  let payload: { found?: boolean; plateNumber?: string; error?: string } = {};
  try {
    payload = (await response.json()) as {
      found?: boolean;
      plateNumber?: string;
      error?: string;
    };
  } catch {
    throw new Error('Unexpected response from vehicle number scanner.');
  }

  if (!response.ok || !payload.found || !payload.plateNumber) {
    throw new Error(
      payload.error ||
        'No vehicle number detected. Please try a clearer photo or enter it manually.'
    );
  }

  return payload.plateNumber.trim().toUpperCase();
}
