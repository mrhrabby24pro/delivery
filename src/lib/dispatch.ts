export const OUTLETS = [
  'Glomac',
  'Putrajaya',
  'Setiwangsa',
  'Wangsa Maju',
  'Permaisuri',
  'Hulu Langat',
  'Box Park',
  'KL Sentral',
  'Tunjong',
  'Alam Megah',
] as const;

export const VEHICLE_TYPES = [
  'Motorcycle',
  'Car',
  'Pickup 4x4',
  'Van 7 Feet',
  'Van 9 Feet',
  'Lori',
] as const;

export interface DispatchFormValues {
  outletNames: string[];
  driverName: string;
  vehicleType: string;
  vehicleNumber: string;
}

export interface GeneratedSlip {
  id: string;
  outletName: string;
  outletNames: string[];
  driverName: string;
  vehicleType: string;
  vehicleNumber: string;
  createdAt: string;
}

export interface DateGroup {
  dateKey: string;
  label: string;
  count: number;
}

export function normalizeOutletNames(
  rawList?: unknown,
  rawSingle?: unknown
): string[] {
  const validSet = new Set<string>(OUTLETS);

  if (Array.isArray(rawList)) {
    const cleaned = Array.from(
      new Set(
        rawList
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter((item) => validSet.has(item))
      )
    );
    if (cleaned.length > 0) return cleaned;
  }

  if (typeof rawSingle === 'string' && rawSingle.trim()) {
    const split = Array.from(
      new Set(
        rawSingle
          .split(',')
          .map((s) => s.trim())
          .filter((s) => validSet.has(s))
      )
    );
    if (split.length > 0) return split;
    return [rawSingle.trim()];
  }

  return [];
}

export function formatOutletSummary(outletNames: string[]): string {
  return outletNames.join(', ');
}

export function getSlipOutlets(slip: GeneratedSlip): string[] {
  if (slip.outletNames.length > 0) return slip.outletNames;
  const parsed = normalizeOutletNames(undefined, slip.outletName);
  if (parsed.length > 0) return parsed;
  const trimmed = slip.outletName.trim();
  return trimmed ? [trimmed] : [];
}

export function getOutletDeliveryCount(slip: GeneratedSlip): number {
  return Math.max(1, getSlipOutlets(slip).length);
}

export function countOutletDeliveries(deliveries: GeneratedSlip[]): number {
  return deliveries.reduce((sum, item) => sum + getOutletDeliveryCount(item), 0);
}

export function formatOutletsWithCheck(
  outletNames: string[],
  fallbackName?: string
): string {
  const list =
    outletNames.length > 0
      ? outletNames
      : normalizeOutletNames(undefined, fallbackName);
  if (list.length === 0) {
    const clean = fallbackName?.trim() ?? '';
    return clean ? `${clean} ✅` : '';
  }
  return list.map((name) => `${name} ✅`).join(', ');
}

export function createSlipId(): string {
  const now = new Date();
  const datePart = [
    now.getFullYear().toString().slice(-2),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('');
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `DL-${datePart}-${randomPart}`;
}

export function getLocalDateKey(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateKey(): string {
  return getLocalDateKey(new Date().toISOString());
}

export function isToday(isoDate: string): boolean {
  return getLocalDateKey(isoDate) === getTodayDateKey();
}

export function formatDateKeyLabel(dateKey: string): string {
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(date.getTime())) return dateKey;

  const formatted = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);

  return dateKey === getTodayDateKey() ? `Today · ${formatted}` : formatted;
}

export function formatDateKeyShort(dateKey: string): string {
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(date.getTime())) return dateKey;

  if (dateKey === getTodayDateKey()) {
    return 'Today';
  }

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function groupDateCounts(deliveries: GeneratedSlip[]): DateGroup[] {
  const counts = new Map<string, number>();
  for (const item of deliveries) {
    const key = getLocalDateKey(item.createdAt);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + getOutletDeliveryCount(item));
  }

  const todayKey = getTodayDateKey();
  if (!counts.has(todayKey)) {
    counts.set(todayKey, 0);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateKey, count]) => ({
      dateKey,
      label: formatDateKeyShort(dateKey),
      count,
    }));
}

export function formatSlipTimestamp(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatTimeOnly(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function isPaksuDriver(driverName: string): boolean {
  const clean = driverName
    .replace(/\u1D2E/g, '')
    .trim()
    .toLowerCase();
  return clean === 'paksu' || clean === 'pasu';
}

export function splitDriverNameBB(driverName: string): {
  baseName: string;
  hasBB: boolean;
} {
  const cleaned = driverName.replace(/\u1D2E+/g, '').trim();
  return {
    baseName: cleaned,
    hasBB: isPaksuDriver(cleaned),
  };
}

export function formatDriverPlainText(driverName: string): string {
  const { baseName, hasBB } = splitDriverNameBB(driverName);
  return hasBB ? `${baseName}\u1D2E\u1D2E` : baseName;
}

export function formatOutletsBoldWhatsapp(
  outletNames: string[],
  fallbackName?: string
): string {
  const list =
    outletNames.length > 0
      ? outletNames
      : normalizeOutletNames(undefined, fallbackName);
  if (list.length === 0) {
    const clean = fallbackName?.trim() ?? '';
    return clean ? `*${clean}* ✅` : '';
  }
  return list.map((name) => `*${name}* ✅`).join(', ');
}

export function formatWhatsappMessage(slip: GeneratedSlip): string {
  const outlets =
    slip.outletNames.length > 0
      ? slip.outletNames
      : normalizeOutletNames(undefined, slip.outletName);
  const boldOutletHeader = formatOutletsBoldWhatsapp(outlets, slip.outletName);
  const cleanDriver = formatDriverPlainText(slip.driverName);
  const cleanType = slip.vehicleType.trim();
  const cleanNumber = slip.vehicleNumber.trim().toUpperCase();

  return [
    boldOutletHeader,
    '--------------------------------',
    `*Driver Name:* ${cleanDriver}`,
    `*Vehicle Type:* ${cleanType}`,
    `*Vehicle Number:* ${cleanNumber}`,
  ].join('\n');
}

export function buildSafeFilename(slip: GeneratedSlip): string {
  const firstOutlet = slip.outletNames[0] ?? slip.outletName;
  const outletSlug = firstOutlet
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const extraCount =
    slip.outletNames.length > 1 ? `-plus${slip.outletNames.length - 1}` : '';
  const plateSlug = slip.vehicleNumber
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `delivery-${outletSlug || 'outlet'}${extraCount}-${plateSlug || 'vehicle'}.png`;
}

function escapeCsvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildDailyCsvContent(deliveries: GeneratedSlip[]): string {
  const headers = [
    'No',
    'Outlet Names',
    'Driver Name',
    'Vehicle Type',
    'Vehicle Number',
    'Time',
    'Slip ID',
  ];

  const rows = deliveries.map((item, idx) => [
    String(idx + 1),
    formatOutletsWithCheck(item.outletNames, item.outletName),
    formatDriverPlainText(item.driverName),
    item.vehicleType,
    item.vehicleNumber,
    formatTimeOnly(item.createdAt),
    item.id,
  ]);

  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
}
