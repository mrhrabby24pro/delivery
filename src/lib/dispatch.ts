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
  outletName: string;
  driverName: string;
  vehicleType: string;
  vehicleNumber: string;
}

export interface GeneratedSlip extends DispatchFormValues {
  id: string;
  createdAt: string;
}

export interface DateGroup {
  dateKey: string;
  label: string;
  count: number;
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
    counts.set(key, (counts.get(key) ?? 0) + 1);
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

export function formatWhatsappMessage(slip: GeneratedSlip): string {
  const cleanOutlet = slip.outletName.trim();
  const cleanDriver = slip.driverName.trim();
  const cleanType = slip.vehicleType.trim();
  const cleanNumber = slip.vehicleNumber.trim().toUpperCase();

  return [
    '*DELIVERY DISPATCH*',
    '--------------------------------',
    `*Outlet Name:* ${cleanOutlet}`,
    `*Driver Name:* ${cleanDriver}`,
    `*Vehicle Type:* ${cleanType}`,
    `*Vehicle Number:* ${cleanNumber}`,
  ].join('\n');
}

export function buildSafeFilename(slip: GeneratedSlip): string {
  const outletSlug = slip.outletName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const plateSlug = slip.vehicleNumber
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `delivery-${outletSlug || 'outlet'}-${plateSlug || 'vehicle'}.png`;
}

function escapeCsvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildDailyCsvContent(
  deliveries: GeneratedSlip[]
): string {
  const headers = [
    'No',
    'Outlet Name',
    'Driver Name',
    'Vehicle Type',
    'Vehicle Number',
    'Time',
    'Slip ID',
  ];

  const rows = deliveries.map((item, idx) => [
    String(idx + 1),
    item.outletName,
    item.driverName,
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
