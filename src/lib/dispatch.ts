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

export function isToday(isoDate: string): boolean {
  return getLocalDateKey(isoDate) === getLocalDateKey(new Date().toISOString());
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
