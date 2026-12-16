// Exact volumetric limits & patterns synchronized with firebase-blueprint.json and firestore.rules

export const FIELD_LIMITS = {
  idMax: 128,
  titleMax: 140,
  bookingTitleMax: 160,
  shortDescMax: 320,
  descMax: 1500,
  bookingDescMax: 3000,
  requirementsMax: 1500,
  genreMax: 80,
  moodMax: 64,
  keyMax: 32,
  durationMax: 16,
  instrumentationMax: 240,
  creditsMax: 200,
  productionInfoMax: 600,
  urlMax: 500,
  emailMax: 254,
  phoneMax: 40,
  nameMax: 120,
  linksMax: 1000,
  budgetMax: 80,
  notesMax: 3000,
  maxReferenceFileBytes: 10 * 1024 * 1024, // 10 MB reference validation cap
} as const;

export const ALLOWED_REFERENCE_MIME_TYPES = [
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'application/pdf',
  'application/zip',
  'text/plain',
];

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const SLUG_PATTERN = /^[a-z0-9-]+$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeText(value: string, maxLen: number): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function toSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function generateSafeDocId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateBookingReference(): string {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `KB-${year}-${suffix}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
