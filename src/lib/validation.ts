import type { MarketplaceCurrency } from '../types/kulzbeat';

// Exact volumetric limits & patterns synchronized with firebase-blueprint.json and firestore.rules

export const FIELD_LIMITS = {
  idMax: 128,
  titleMax: 140,
  bookingTitleMax: 160,
  shortDescMax: 320,
  descMax: 1500,
  marketplaceDescMax: 2000,
  bookingDescMax: 3000,
  requirementsMax: 1500,
  genreMax: 80,
  moodMax: 64,
  keyMax: 32,
  durationMax: 16,
  instrumentationMax: 240,
  marketplaceInstrumentationMax: 300,
  creditsMax: 200,
  productionInfoMax: 600,
  urlMax: 500,
  emailMax: 254,
  phoneMax: 40,
  nameMax: 120,
  stageNameMax: 100,
  bioMax: 1200,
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

export function formatMoney(
  cents: number,
  currency: MarketplaceCurrency = 'USD',
): string {
  const amount = (Number.isFinite(cents) ? cents : 0) / 100;
  const symbols: Record<MarketplaceCurrency, string> = {
    USD: '$',
    NGN: '₦',
    GBP: '£',
    EUR: '€',
  };
  const sym = symbols[currency] || '$';
  return `${sym}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function toMillisSafe(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (val instanceof Date) {
    return val.getTime();
  }
  return 0;
}

export const COMMUNITY_LIMITS = {
  usernameMax: 40,
  postTitleMax: 180,
  postBodyMax: 6000,
  commentBodyMax: 2500,
  bioMax: 800,
  collabDescMax: 2500,
  maxTags: 8,
  maxMentions: 15,
} as const;

export function toUsernameSlug(raw: string, fallbackSuffix = ''): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '')
    .slice(0, 28);
  const base = cleaned.length >= 2 ? cleaned : `creator${fallbackSuffix.slice(0, 6)}`;
  return base.slice(0, 40);
}

export function extractMentions(text: string, max = 10): string[] {
  const matches = text.match(/@([a-zA-Z0-9_-]{2,40})/g) || [];
  const unique = Array.from(
    new Set(matches.map((m) => m.slice(1).toLowerCase())),
  );
  return unique.slice(0, max);
}

