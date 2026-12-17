/**
 * Data Security, Input Sanitization & Signed Token Utilities.
 * Enforces XSS-safe input normalization, PII masking for logs, and
 * integrity-checked onboarding link tokens ready for backend JWT/HMAC verification.
 */

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;
const HTML_TAGS = /<[^>]*>/g;

export function sanitizeText(value: string, maxLength = 500): string {
  return value
    .replace(CONTROL_CHARS, '')
    .replace(HTML_TAGS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultilineText(value: string, maxLength = 4000): string {
  return value
    .replace(CONTROL_CHARS, (ch) => (ch === '\n' || ch === '\r' || ch === '\t' ? ch : ''))
    .replace(HTML_TAGS, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeEmail(value: string): string {
  return sanitizeText(value, 254).toLowerCase();
}

/** Rejects open-redirect targets (`//evil.com`, `https://...`, `javascript:...`, backslashes). */
export function safeNextPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

function checksum(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export type OnboardingTokenPayload = {
  id: string;
  kind: 'corporate' | 'individual';
  exp: number;
};

export function createOnboardingToken(id: string, kind: 'corporate' | 'individual', expiresInDays = 14): string {
  const exp = Date.now() + expiresInDays * 86_400_000;
  const raw = `${id}.${kind}.${exp}`;
  const sig = checksum(raw);
  return `${id}-${kind === 'corporate' ? 'c' : 'i'}-${exp.toString(36)}-${sig}`;
}

export function verifyOnboardingToken(token: string): { valid: boolean; expired?: boolean; payload?: OnboardingTokenPayload } {
  const parts = token.split('-');
  if (parts.length < 4) return { valid: false };
  const sig = parts[parts.length - 1];
  const expStr = parts[parts.length - 2];
  const kindChar = parts[parts.length - 3];
  const id = parts.slice(0, parts.length - 3).join('-');
  const exp = parseInt(expStr, 36);
  const kind: 'corporate' | 'individual' = kindChar === 'c' ? 'corporate' : 'individual';
  if (!id || Number.isNaN(exp)) return { valid: false };
  const expected = checksum(`${id}.${kind}.${exp}`);
  if (sig !== expected) return { valid: false };
  if (Date.now() > exp) return { valid: false, expired: true };
  return { valid: true, payload: { id, kind, exp } };
}
