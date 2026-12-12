import { formatSlipTimestamp, type GeneratedSlip } from './dispatch';

export const SLIP_CANVAS_WIDTH = 1440;
export const SLIP_CANVAS_HEIGHT = 1800;

const LOGO_URL = 'https://ahmads.com.my/ahmads-logo-v2.png';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number | [number, number, number, number]
) {
  const [tl, tr, br, bl] = Array.isArray(radius)
    ? radius
    : [radius, radius, radius, radius];

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + width - tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + tr);
  ctx.lineTo(x + width, y + height - br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - br, y + height);
  ctx.lineTo(x + bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return ['—'];

  const lines: string[] = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i++) {
    const testLine = `${currentLine} ${words[i]}`;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      lines.push(currentLine);
      currentLine = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        let truncated = remaining;
        while (
          truncated.length > 3 &&
          ctx.measureText(`${truncated}…`).width > maxWidth
        ) {
          truncated = truncated.slice(0, -1);
        }
        lines.push(
          ctx.measureText(remaining).width <= maxWidth
            ? remaining
            : `${truncated.trimEnd()}…`
        );
        return lines;
      }
    }
  }
  lines.push(currentLine);

  return lines.map((line) => {
    if (ctx.measureText(line).width <= maxWidth) return line;
    let t = line;
    while (t.length > 3 && ctx.measureText(`${t}…`).width > maxWidth) {
      t = t.slice(0, -1);
    }
    return `${t}…`;
  });
}

async function loadCorsLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 1500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = LOGO_URL;
  });
}

export async function ensureSlipFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.allSettled([
      document.fonts.load('600 32px "Plus Jakarta Sans"'),
      document.fonts.load('700 56px "Plus Jakarta Sans"'),
      document.fonts.load('800 56px "Plus Jakarta Sans"'),
      document.fonts.load('700 56px "JetBrains Mono"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Fallback gracefully
  }
}

export async function renderSlipToCanvas(
  canvas: HTMLCanvasElement,
  slip: GeneratedSlip
): Promise<void> {
  const [, logoImg] = await Promise.all([
    ensureSlipFontsLoaded(),
    loadCorsLogo(),
  ]);

  canvas.width = SLIP_CANVAS_WIDTH;
  canvas.height = SLIP_CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sansFont = '"Plus Jakarta Sans", sans-serif';
  const monoFont = '"JetBrains Mono", "Plus Jakarta Sans", monospace';

  // 1. Modern Subtle Gradient Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, SLIP_CANVAS_WIDTH, SLIP_CANVAS_HEIGHT);
  bgGrad.addColorStop(0, '#E2E8F0');
  bgGrad.addColorStop(0.5, '#ECFDF5');
  bgGrad.addColorStop(1, '#E2E8F0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, SLIP_CANVAS_WIDTH, SLIP_CANVAS_HEIGHT);

  const pad = 64;
  const cardX = pad;
  const cardY = pad;
  const cardW = SLIP_CANVAS_WIDTH - pad * 2;
  const cardH = SLIP_CANVAS_HEIGHT - pad * 2;
  const cardRadius = 36;

  // 2. Card Shadow & White Surface
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.clip();

  // 3. Header Band (Light crisp bar with Logo | Delivery in black)
  const headerH = 224;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, headerH);

  ctx.fillStyle = '#059669';
  ctx.fillRect(cardX, cardY, cardW, 16);

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX, cardY + headerH);
  ctx.lineTo(cardX + cardW, cardY + headerH);
  ctx.stroke();

  const innerX = cardX + 76;
  const innerW = cardW - 152;
  const centerY = cardY + 16 + (headerH - 16) / 2;

  ctx.textBaseline = 'middle';
  let textStartX = innerX;

  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const targetH = 82;
    const targetW = (logoImg.naturalWidth / logoImg.naturalHeight) * targetH;
    const logoBoxW = Math.min(targetW, 240);
    const drawH = (logoBoxW / logoImg.naturalWidth) * logoImg.naturalHeight;
    ctx.drawImage(logoImg, innerX, centerY - drawH / 2, logoBoxW, drawH);

    const dividerX = innerX + logoBoxW + 32;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dividerX, centerY - 34);
    ctx.lineTo(dividerX, centerY + 34);
    ctx.stroke();

    textStartX = dividerX + 32;
  }

  ctx.fillStyle = '#000000';
  ctx.font = `800 54px ${sansFont}`;
  ctx.fillText('Delivery', textStartX, centerY + 2);

  // 4. Outlet Spotlight Box
  let cursorY = cardY + headerH + 64;
  const outletBoxH = 264;

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ECFDF5';
  drawRoundedRect(ctx, innerX, cursorY, innerW, outletBoxH, 24);
  ctx.fill();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, innerX, cursorY, innerW, outletBoxH, 24);
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = `600 22px ${sansFont}`;
  ctx.fillText('OUTLET NAME', innerX + 44, cursorY + 42);

  ctx.fillStyle = '#064E3B';
  ctx.font = `700 72px ${sansFont}`;
  const outletLines = wrapText(ctx, slip.outletName, innerW - 88, 1);
  ctx.fillText(outletLines[0], innerX + 44, cursorY + 108);

  // 5. Driver Name Section
  cursorY += outletBoxH + 48;
  const driverBoxH = 280;

  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, innerX, cursorY, innerW, driverBoxH, 24);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, innerX, cursorY, innerW, driverBoxH, 24);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = `600 22px ${sansFont}`;
  ctx.fillText('DRIVER NAME', innerX + 44, cursorY + 40);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 52px ${sansFont}`;
  const driverLines = wrapText(ctx, slip.driverName, innerW - 88, 2);
  driverLines.forEach((line, idx) => {
    ctx.fillText(line, innerX + 44, cursorY + 106 + idx * 66);
  });

  // 6. Vehicle Type Section
  cursorY += driverBoxH + 44;
  const typeBoxH = 232;

  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, innerX, cursorY, innerW, typeBoxH, 24);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, innerX, cursorY, innerW, typeBoxH, 24);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = `600 22px ${sansFont}`;
  ctx.fillText('VEHICLE TYPE', innerX + 44, cursorY + 40);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 52px ${sansFont}`;
  const typeLines = wrapText(ctx, slip.vehicleType, innerW - 88, 1);
  ctx.fillText(typeLines[0], innerX + 44, cursorY + 106);

  // 7. Vehicle Number Plate Box
  cursorY += typeBoxH + 48;
  const plateBoxH = 276;

  ctx.fillStyle = '#0F172A';
  drawRoundedRect(ctx, innerX, cursorY, innerW, plateBoxH, 24);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, innerX + 14, cursorY + 14, innerW - 28, plateBoxH - 28, 16);
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 22px ${sansFont}`;
  ctx.fillText('VEHICLE NUMBER', innerX + 48, cursorY + 44);

  const plateText = slip.vehicleNumber.trim().toUpperCase();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 78px ${monoFont}`;
  const plateLines = wrapText(ctx, plateText, innerW - 96, 1);
  ctx.fillText(plateLines[0], innerX + 48, cursorY + 116);

  // 8. Clean Timestamp Footer
  const footerY = cardY + cardH - 102;
  ctx.fillStyle = '#64748B';
  ctx.font = `600 24px ${monoFont}`;
  ctx.fillText(formatSlipTimestamp(slip.createdAt), innerX, footerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.font = `600 24px ${monoFont}`;
  ctx.fillText(slip.id, innerX + innerW, footerY);
  ctx.textAlign = 'left';

  ctx.restore();
}

export async function generateSlipPngDataUrl(
  slip: GeneratedSlip
): Promise<string> {
  const offscreen = document.createElement('canvas');
  await renderSlipToCanvas(offscreen, slip);
  return offscreen.toDataURL('image/png', 1.0);
}
