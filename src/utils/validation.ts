// Client-side input validation. None of this is a security boundary on its
// own — the backend re-validates everything — but it keeps obviously bad or
// hostile input from ever leaving the device, gives the user an immediate
// answer instead of a round trip, and documents what the app considers valid.

// Philippine mobile numbers: 09XXXXXXXXX, 9XXXXXXXXX, 639XXXXXXXXX or
// +639XXXXXXXXX. Spaces and dashes are tolerated; anything else is rejected
// rather than silently stripped, so "0917abc1234" is not treated as valid.
export function normalizePhMobile(input: string): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!/^\+?[\d\s-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/[\s-]/g, "").replace(/^\+/, "");
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  if (/^639\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  return null;
}

export function isValidPhMobile(input: string): boolean {
  return normalizePhMobile(input) !== null;
}

export function isValidOtp(code: string): boolean {
  return typeof code === "string" && /^\d{6}$/.test(code);
}

// Login identifier: phone number or government ID number. IDs vary by type
// (UMID, PhilSys, driver's licence, ...), so this only bounds length and the
// character set — no control characters, quotes, angle brackets etc.
export const MAX_IDENTIFIER_LENGTH = 64;
export function isValidIdentifier(input: string): boolean {
  if (typeof input !== "string") return false;
  const v = input.trim();
  return v.length > 0 && v.length <= MAX_IDENTIFIER_LENGTH && /^[A-Za-z0-9 +\-./]+$/.test(v);
}

// Last names: letters (any script), spaces, apostrophes, hyphens and periods
// ("Dela Cruz", "O'Neil", "Sto. Niño").
export const MAX_NAME_LENGTH = 80;
export function isValidLastName(input: string): boolean {
  if (typeof input !== "string") return false;
  const v = input.trim();
  return v.length > 0 && v.length <= MAX_NAME_LENGTH && /^[\p{L}\p{M}][\p{L}\p{M} '.-]*$/u.test(v);
}

// YYYY-MM-DD, a real calendar date, not in the future, and not absurdly old.
export function isValidBirthdate(input: string, now: Date = new Date()): boolean {
  if (typeof input !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return false;
  if (date.getTime() > now.getTime()) return false;
  return y >= 1900;
}

// Passwords. The backend currently only enforces >= 6 characters (see the
// LMS set-password.js); the app asks for more. bcrypt silently ignores
// everything past 72 bytes, so a longer password would give a false sense of
// strength — reject it instead of letting it be truncated.
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;

function utf8Length(s: string): number {
  let bytes = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

const COMMON_PASSWORDS = new Set([
  "password", "password1", "12345678", "123456789", "1234567890", "qwertyui",
  "qwerty123", "11111111", "00000000", "abcd1234", "iloveyou", "ambercash",
  "password123", "87654321", "abcdefgh",
]);

export function validateNewPassword(params: {
  newPassword: string;
  confirmPassword: string;
  currentPassword?: string;
  identifier?: string | null;
}): string | null {
  const { newPassword, confirmPassword, currentPassword, identifier } = params;
  if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (utf8Length(newPassword) > MAX_PASSWORD_BYTES) {
    return "Password is too long.";
  }
  if (newPassword.trim() !== newPassword) {
    return "Password can't start or end with a space.";
  }
  if (/^(.)\1+$/.test(newPassword)) {
    return "Password can't be the same character repeated.";
  }
  if (COMMON_PASSWORDS.has(newPassword.toLowerCase())) {
    return "That password is too easy to guess. Choose another.";
  }
  const id = identifier?.trim();
  if (id && newPassword.toLowerCase().includes(id.toLowerCase())) {
    return "Password can't contain your phone number or ID.";
  }
  if (currentPassword && newPassword === currentPassword) {
    return "Choose a different password than your current one.";
  }
  if (newPassword !== confirmPassword) {
    return "Passwords don't match.";
  }
  return null;
}

// Route params arrive from deep links (aclmsclientapp://...) and are fully
// attacker-controllable. Ids are opaque to the app, so only bound their shape.
export function isSafeRouteId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

// URLs the server asks the app to open (e.g. the "Update now" button). Only
// https, and only the official stores or our own web origin — a compromised
// or spoofed API response must not be able to open arbitrary schemes
// (intent://, tel:, file:, custom app schemes) or phishing pages.
const DEFAULT_ALLOWED_UPDATE_HOSTS = ["apps.apple.com", "itunes.apple.com", "play.google.com"];

export function isSafeExternalUrl(url: unknown, extraAllowedHosts: string[] = []): url is string {
  if (typeof url !== "string" || url.length > 2048) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  const allowed = [...DEFAULT_ALLOWED_UPDATE_HOSTS, ...extraAllowedHosts.map((h) => h.toLowerCase())];
  return allowed.includes(host);
}

export function hostOf(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

// Money amounts typed by a group leader. Whole pesos only (the field strips
// non-digits), never negative, and below a sanity ceiling so a typo of extra
// zeros can't go out as a ₱10,000,000 collection.
export const MAX_COLLECTION_AMOUNT = 1_000_000;
export function parseAmount(input: string): number | null {
  if (typeof input !== "string") return null;
  const v = input.trim();
  if (v === "") return 0;
  if (!/^\d+$/.test(v)) return null;
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n < 0 || n > MAX_COLLECTION_AMOUNT) return null;
  return n;
}

// Upper bound for the group-collection "how many payments" stepper.
export const MAX_INSTALLMENTS_PER_SUBMISSION = 30;
export function clampInstallments(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(MAX_INSTALLMENTS_PER_SUBMISSION, Math.max(1, Math.floor(n)));
}
