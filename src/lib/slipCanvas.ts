import { jsPDF } from 'jspdf';
import ahmadsLogoSrc from '../assets/ahmads-logo.png';
import {
  countOutletDeliveries,
  formatDateKeyLabel,
  formatSlipTimestamp,
  formatTimeOnly,
  normalizeOutletNames,
  splitDriverNameBB,
  type GeneratedSlip,
} from './dispatch';

export const SLIP_CANVAS_WIDTH = 1440;
export const SLIP_CANVAS_HEIGHT = 1800;

// Exact A4 proportions (210mm x 297mm) at 10px/mm (254 DPI)
export const A4_CANVAS_WIDTH = 2100;
export const A4_CANVAS_HEIGHT = 2970;
const ROWS_PER_A4_PAGE = 20;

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

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = text.trim() || '—';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let t = clean;
  while (t.length > 2 && ctx.measureText(`${t}…`).width > maxWidth) {
    t = t.slice(0, -1);
  }
  return `${t.trimEnd()}…`;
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
        lines.push(truncateText(ctx, remaining, maxWidth));
        return lines;
      }
    }
  }
  lines.push(currentLine);

  return lines.map((line) => truncateText(ctx, line, maxWidth));
}

function drawDriverWithBB(
  ctx: CanvasRenderingContext2D,
  driverName: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  fontFamily: string,
  textColor: string,
  maxLines = 2
) {
  const { baseName, hasBB } = splitDriverNameBB(driverName);
  const supSize = Math.round(fontSize * 0.52);

  if (!hasBB) {
    ctx.fillStyle = textColor;
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    const lines = wrapText(ctx, baseName, maxWidth, maxLines);
    lines.forEach((line, idx) => {
      ctx.fillText(line, x, y + idx * Math.round(fontSize * 1.28));
    });
    return;
  }

  ctx.font = `700 ${supSize}px ${fontFamily}`;
  const supWidth = ctx.measureText('BB').width + 4;
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  const displayBase = truncateText(ctx, baseName, maxWidth - supWidth);
  const baseWidth = ctx.measureText(displayBase).width;

  ctx.fillStyle = textColor;
  ctx.fillText(displayBase, x, y);

  ctx.save();
  ctx.textBaseline = 'top';
  ctx.font = `700 ${supSize}px ${fontFamily}`;
  ctx.fillText('BB', x + baseWidth + 4, y - Math.round(fontSize * 0.14));
  ctx.restore();
}

function drawCheckmarkBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  const radius = Math.max(3, Math.round(size * 0.22));
  ctx.fillStyle = '#22C55E';
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, size * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.24, y + size * 0.53);
  ctx.lineTo(x + size * 0.43, y + size * 0.72);
  ctx.lineTo(x + size * 0.77, y + size * 0.31);
  ctx.stroke();
  ctx.restore();
}

interface OutletToken {
  name: string;
  hasComma: boolean;
}

function layoutOutletLines(
  ctx: CanvasRenderingContext2D,
  outlets: string[],
  maxWidth: number,
  fontSize: number,
  maxLines: number
): { lines: OutletToken[][]; iconSize: number; iconGap: number; commaWidth: number } {
  const iconSize = Math.max(16, Math.round(fontSize * 0.82));
  const iconGap = Math.max(6, Math.round(fontSize * 0.22));
  const spaceGap = Math.max(8, Math.round(fontSize * 0.26));
  const commaWidth = ctx.measureText(',').width;

  const tokens: OutletToken[] = outlets.map((name, idx) => ({
    name,
    hasComma: idx < outlets.length - 1,
  }));

  const lines: OutletToken[][] = [];
  let currentLine: OutletToken[] = [];
  let currentWidth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const nameW = ctx.measureText(token.name).width;
    const tokenW =
      nameW + iconGap + iconSize + (token.hasComma ? commaWidth : 0);
    const prefixGap = currentLine.length > 0 ? spaceGap : 0;

    if (currentLine.length > 0 && currentWidth + prefixGap + tokenW > maxWidth) {
      if (lines.length < maxLines - 1) {
        lines.push(currentLine);
        currentLine = [token];
        currentWidth = tokenW;
      } else {
        currentLine.push(token);
        currentWidth += prefixGap + tokenW;
      }
    } else {
      currentLine.push(token);
      currentWidth += prefixGap + tokenW;
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return { lines: lines.slice(0, maxLines), iconSize, iconGap, commaWidth };
}

function drawOutletsWithCheckIcons(
  ctx: CanvasRenderingContext2D,
  outlets: string[],
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  lineHeight: number,
  fontFamily: string,
  textColor: string,
  maxLines: number,
  verticalCenter = false
) {
  ctx.save();
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = textColor;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const { lines, iconSize, iconGap, commaWidth } = layoutOutletLines(
    ctx,
    outlets,
    maxWidth,
    fontSize,
    maxLines
  );
  const spaceGap = Math.max(8, Math.round(fontSize * 0.26));
  const totalH = (lines.length - 1) * lineHeight + fontSize;
  const startY = verticalCenter ? y - totalH / 2 : y;

  lines.forEach((line, lineIdx) => {
    let cursorX = x;
    const lineY = startY + lineIdx * lineHeight;
    const iconY = lineY + Math.round((fontSize - iconSize) * 0.54);

    line.forEach((token, tokenIdx) => {
      if (tokenIdx > 0) {
        cursorX += spaceGap;
      }

      const remainingW = Math.max(60, x + maxWidth - cursorX - iconGap - iconSize - (token.hasComma ? commaWidth : 0));
      const displayText = truncateText(ctx, token.name, remainingW);
      ctx.fillStyle = textColor;
      ctx.fillText(displayText, cursorX, lineY);
      cursorX += ctx.measureText(displayText).width + iconGap;

      drawCheckmarkBadge(ctx, cursorX, iconY, iconSize);
      cursorX += iconSize;

      if (token.hasComma) {
        ctx.fillStyle = textColor;
        ctx.fillText(',', cursorX + 1, lineY);
        cursorX += commaWidth + 1;
      }
    });
  });

  ctx.restore();
}

async function loadBundledLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = ahmadsLogoSrc;
  });
}

export async function ensureSlipFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.allSettled([
      document.fonts.load('400 28px "Ubuntu"'),
      document.fonts.load('500 28px "Ubuntu"'),
      document.fonts.load('700 44px "Ubuntu"'),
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
    loadBundledLogo(),
  ]);

  canvas.width = SLIP_CANVAS_WIDTH;
  canvas.height = SLIP_CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const displayFont = '"Ubuntu", sans-serif';
  const bodyFont = '"Ubuntu", sans-serif';
  const monoFont = '"JetBrains Mono", "Ubuntu", monospace';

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

  // 3. Header Band (Logo | Delivery)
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
    const targetH = 88;
    const targetW = (logoImg.naturalWidth / logoImg.naturalHeight) * targetH;
    const logoBoxW = Math.min(targetW, 280);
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
  ctx.font = `700 44px ${displayFont}`;
  ctx.fillText('Delivery', textStartX, centerY + 2);

  // 4. Outlet Spotlight Box
  const rawOutlets =
    slip.outletNames.length > 0
      ? slip.outletNames
      : normalizeOutletNames(undefined, slip.outletName);
  const outlets = rawOutlets.length > 0 ? rawOutlets : [slip.outletName.trim()];
  const outletCount = outlets.length;

  let cursorY = cardY + headerH + 56;
  const outletBoxH = outletCount > 1 ? 308 : 264;

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ECFDF5';
  drawRoundedRect(ctx, innerX, cursorY, innerW, outletBoxH, 24);
  ctx.fill();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, innerX, cursorY, innerW, outletBoxH, 24);
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillText(
    outletCount > 1 ? `OUTLET NAMES (${outletCount})` : 'OUTLET NAME',
    innerX + 44,
    cursorY + 38
  );

  if (outletCount === 1) {
    drawOutletsWithCheckIcons(
      ctx,
      outlets,
      innerX + 44,
      cursorY + 104,
      innerW - 88,
      68,
      78,
      displayFont,
      '#064E3B',
      1
    );
  } else if (outletCount <= 3) {
    drawOutletsWithCheckIcons(
      ctx,
      outlets,
      innerX + 44,
      cursorY + 96,
      innerW - 88,
      44,
      60,
      displayFont,
      '#064E3B',
      3
    );
  } else if (outletCount <= 6) {
    drawOutletsWithCheckIcons(
      ctx,
      outlets,
      innerX + 44,
      cursorY + 94,
      innerW - 88,
      36,
      50,
      displayFont,
      '#064E3B',
      3
    );
  } else {
    drawOutletsWithCheckIcons(
      ctx,
      outlets,
      innerX + 44,
      cursorY + 88,
      innerW - 88,
      31,
      44,
      displayFont,
      '#064E3B',
      4
    );
  }

  // 5. Driver Name Section
  cursorY += outletBoxH + 40;
  const driverBoxH = 264;

  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, innerX, cursorY, innerW, driverBoxH, 24);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, innerX, cursorY, innerW, driverBoxH, 24);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillText('DRIVER NAME', innerX + 44, cursorY + 38);

  drawDriverWithBB(
    ctx,
    slip.driverName,
    innerX + 44,
    cursorY + 100,
    innerW - 88,
    50,
    displayFont,
    '#0F172A',
    2
  );

  // 6. Vehicle Type Section
  cursorY += driverBoxH + 40;
  const typeBoxH = 224;

  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, innerX, cursorY, innerW, typeBoxH, 24);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, innerX, cursorY, innerW, typeBoxH, 24);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillText('VEHICLE TYPE', innerX + 44, cursorY + 38);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 50px ${displayFont}`;
  const typeLines = wrapText(ctx, slip.vehicleType, innerW - 88, 1);
  ctx.fillText(typeLines[0], innerX + 44, cursorY + 102);

  // 7. Vehicle Number Plate Box
  cursorY += typeBoxH + 40;
  const plateBoxH = 268;

  ctx.fillStyle = '#0F172A';
  drawRoundedRect(ctx, innerX, cursorY, innerW, plateBoxH, 24);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, innerX + 14, cursorY + 14, innerW - 28, plateBoxH - 28, 16);
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillText('VEHICLE NUMBER', innerX + 48, cursorY + 42);

  const plateText = slip.vehicleNumber.trim().toUpperCase();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 76px ${monoFont}`;
  const plateLines = wrapText(ctx, plateText, innerW - 96, 1);
  ctx.fillText(plateLines[0], innerX + 48, cursorY + 112);

  // 8. Clean Timestamp Footer
  const footerY = cardY + cardH - 96;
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

function renderA4DailyPageToCanvas(
  logoImg: HTMLImageElement | null,
  dateKey: string,
  pageItems: GeneratedSlip[],
  startIndex: number,
  totalCount: number,
  pageNumber: number,
  totalPages: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = A4_CANVAS_WIDTH;
  canvas.height = A4_CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const displayFont = '"Ubuntu", sans-serif';
  const bodyFont = '"Ubuntu", sans-serif';
  const monoFont = '"JetBrains Mono", "Ubuntu", monospace';

  // Crisp white A4 sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, A4_CANVAS_WIDTH, A4_CANVAS_HEIGHT);

  // Emerald top accent bar across A4 top edge
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 0, A4_CANVAS_WIDTH, 18);

  const marginX = 96;
  const contentW = A4_CANVAS_WIDTH - marginX * 2;

  // Header Section
  const headerTop = 76;
  const headerH = 160;
  const centerY = headerTop + headerH / 2;

  ctx.textBaseline = 'middle';
  let textStartX = marginX;

  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const targetH = 104;
    const targetW = (logoImg.naturalWidth / logoImg.naturalHeight) * targetH;
    const logoBoxW = Math.min(targetW, 340);
    const drawH = (logoBoxW / logoImg.naturalWidth) * logoImg.naturalHeight;
    ctx.drawImage(logoImg, marginX, centerY - drawH / 2, logoBoxW, drawH);

    const dividerX = marginX + logoBoxW + 36;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(dividerX, centerY - 40);
    ctx.lineTo(dividerX, centerY + 40);
    ctx.stroke();

    textStartX = dividerX + 36;
  }

  ctx.fillStyle = '#000000';
  ctx.font = `700 50px ${displayFont}`;
  ctx.fillText('Delivery', textStartX, centerY + 2);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#047857';
  ctx.font = `700 32px ${displayFont}`;
  ctx.fillText('DAILY DELIVERY REPORT', marginX + contentW, centerY - 22);

  ctx.fillStyle = '#334155';
  ctx.font = `600 28px ${monoFont}`;
  ctx.fillText(formatDateKeyLabel(dateKey), marginX + contentW, centerY + 24);
  ctx.textAlign = 'left';

  // Summary Strip
  const summaryTop = headerTop + headerH + 36;
  const summaryH = 98;
  ctx.fillStyle = '#ECFDF5';
  drawRoundedRect(ctx, marginX, summaryTop, contentW, summaryH, 16);
  ctx.fill();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, marginX, summaryTop, contentW, summaryH, 16);
  ctx.stroke();

  ctx.fillStyle = '#064E3B';
  ctx.font = `700 32px ${displayFont}`;
  ctx.fillText(`Total Deliveries: ${totalCount}`, marginX + 36, summaryTop + summaryH / 2);

  if (totalPages > 1) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#047857';
    ctx.font = `600 26px ${monoFont}`;
    ctx.fillText(`Page ${pageNumber} of ${totalPages}`, marginX + contentW - 36, summaryTop + summaryH / 2);
    ctx.textAlign = 'left';
  }

  // Table Header
  const tableTop = summaryTop + summaryH + 32;
  const tableHeaderH = 74;
  ctx.fillStyle = '#0F172A';
  drawRoundedRect(ctx, marginX, tableTop, contentW, tableHeaderH, [16, 16, 0, 0]);
  ctx.fill();

  const colNo = marginX + 30;
  const colOutlet = marginX + 108;
  const colDriver = marginX + 670;
  const colType = marginX + 1110;
  const colPlate = marginX + 1430;
  const colTime = marginX + contentW - 30;

  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 23px ${bodyFont}`;
  const thY = tableTop + tableHeaderH / 2;
  ctx.fillText('#', colNo, thY);
  ctx.fillText('OUTLET(S)', colOutlet, thY);
  ctx.fillText('DRIVER NAME', colDriver, thY);
  ctx.fillText('VEHICLE TYPE', colType, thY);
  ctx.fillText('VEHICLE NO.', colPlate, thY);
  ctx.textAlign = 'right';
  ctx.fillText('TIME', colTime, thY);
  ctx.textAlign = 'left';

  // Table Rows
  const rowH = 114;
  const rowsStartY = tableTop + tableHeaderH;

  pageItems.forEach((item, idx) => {
    const rowTop = rowsStartY + idx * rowH;
    const rowMid = rowTop + rowH / 2;

    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(marginX, rowTop, contentW, rowH);
    }

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, rowTop + rowH);
    ctx.lineTo(marginX + contentW, rowTop + rowH);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = `600 24px ${monoFont}`;
    ctx.fillText(String(startIndex + idx + 1).padStart(2, '0'), colNo, rowMid);

    const rawItemOutlets =
      item.outletNames.length > 0
        ? item.outletNames
        : normalizeOutletNames(undefined, item.outletName);
    const itemOutlets =
      rawItemOutlets.length > 0 ? rawItemOutlets : [item.outletName.trim()];
    const outletFontSize = itemOutlets.length > 3 ? 19 : 22;
    const outletLineHeight = itemOutlets.length > 3 ? 26 : 30;
    drawOutletsWithCheckIcons(
      ctx,
      itemOutlets,
      colOutlet,
      rowMid,
      530,
      outletFontSize,
      outletLineHeight,
      displayFont,
      '#064E3B',
      3,
      true
    );

    const { baseName: driverBase, hasBB: driverHasBB } = splitDriverNameBB(
      item.driverName
    );
    ctx.fillStyle = '#0F172A';
    if (driverHasBB) {
      const supSize = 14;
      ctx.font = `700 ${supSize}px ${bodyFont}`;
      const supW = ctx.measureText('BB').width + 3;
      ctx.font = `600 25px ${bodyFont}`;
      const cleanDriver = truncateText(ctx, driverBase, 410 - supW);
      const baseW = ctx.measureText(cleanDriver).width;
      ctx.fillText(cleanDriver, colDriver, rowMid);
      ctx.font = `700 ${supSize}px ${bodyFont}`;
      ctx.fillText('BB', colDriver + baseW + 3, rowMid - 10);
    } else {
      ctx.font = `600 25px ${bodyFont}`;
      const driverLines = wrapText(ctx, driverBase, 410, 2);
      if (driverLines.length === 1) {
        ctx.fillText(driverLines[0], colDriver, rowMid);
      } else {
        ctx.fillText(driverLines[0], colDriver, rowMid - 16);
        ctx.fillText(driverLines[1], colDriver, rowMid + 16);
      }
    }

    ctx.fillStyle = '#334155';
    ctx.font = `600 24px ${bodyFont}`;
    ctx.fillText(truncateText(ctx, item.vehicleType, 290), colType, rowMid);

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 26px ${monoFont}`;
    ctx.fillText(truncateText(ctx, item.vehicleNumber.toUpperCase(), 260), colPlate, rowMid);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#475569';
    ctx.font = `600 23px ${monoFont}`;
    ctx.fillText(formatTimeOnly(item.createdAt), colTime, rowMid);
    ctx.textAlign = 'left';
  });

  // Outer table border
  const totalTableH = tableHeaderH + pageItems.length * rowH;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, marginX, tableTop, contentW, totalTableH, 16);
  ctx.stroke();

  // Footer
  const footerY = A4_CANVAS_HEIGHT - 84;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, footerY - 36);
  ctx.lineTo(marginX + contentW, footerY - 36);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `600 22px ${monoFont}`;
  ctx.fillText(`Generated: ${formatSlipTimestamp(new Date().toISOString())}`, marginX, footerY);

  ctx.textAlign = 'right';
  ctx.fillText(`A4 Report · ${dateKey}`, marginX + contentW, footerY);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png', 1.0);
}

export async function generateDailyReportA4Images(
  dateKey: string,
  deliveries: GeneratedSlip[]
): Promise<string[]> {
  const [, logoImg] = await Promise.all([
    ensureSlipFontsLoaded(),
    loadBundledLogo(),
  ]);

  const chunks: GeneratedSlip[][] = [];
  for (let i = 0; i < deliveries.length; i += ROWS_PER_A4_PAGE) {
    chunks.push(deliveries.slice(i, i + ROWS_PER_A4_PAGE));
  }
  if (chunks.length === 0) {
    chunks.push([]);
  }

  const totalOutletDeliveries = countOutletDeliveries(deliveries);

  return chunks.map((chunk, pageIndex) =>
    renderA4DailyPageToCanvas(
      logoImg,
      dateKey,
      chunk,
      pageIndex * ROWS_PER_A4_PAGE,
      totalOutletDeliveries,
      pageIndex + 1,
      chunks.length
    )
  );
}

export async function generateDailyReportA4PdfBlob(
  dateKey: string,
  deliveries: GeneratedSlip[]
): Promise<Blob> {
  const pages = await generateDailyReportA4Images(dateKey, deliveries);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pages.forEach((pageDataUrl, idx) => {
    if (idx > 0) {
      pdf.addPage('a4', 'portrait');
    }
    pdf.addImage(pageDataUrl, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  });

  return pdf.output('blob');
}
