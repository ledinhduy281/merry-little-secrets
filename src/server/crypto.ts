import crypto from 'node:crypto';
import { normalizeVietnamese } from '@/lib/vietnamese';

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // 31 unambiguous chars (no 0/O/1/I/L)
const SCRYPT_OPTS = { N: 16384, r: 8, p: 1 };

function parseHexKey(envVarName: string, fallbackEnv?: string): Buffer {
  const raw = process.env[envVarName] ?? fallbackEnv;
  if (!raw || !/^[0-9a-fA-F]{64}$/.test(raw.trim())) {
    throw new Error(
      `Missing or invalid ${envVarName}: must be a 64-character hex string (32 bytes).`
    );
  }
  return Buffer.from(raw.trim(), 'hex');
}

export function getAppEncryptionKey(): Buffer {
  return parseHexKey('APP_ENCRYPTION_KEY');
}

export function getCookieSigningSecret(): Buffer {
  return parseHexKey('COOKIE_SIGNING_SECRET');
}

export function randomBytesHex(bytes = 16): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function hmacSha256Hex(key: Buffer | string, message: string): string {
  return crypto.createHmac('sha256', key).update(message, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Constant-time string comparison that hides both character contents and length
 * by hashing both inputs with HMAC-SHA256 before comparing fixed-width digests.
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  const key =
    process.env.COOKIE_SIGNING_SECRET && /^[0-9a-fA-F]{64}$/.test(process.env.COOKIE_SIGNING_SECRET.trim())
      ? Buffer.from(process.env.COOKIE_SIGNING_SECRET.trim(), 'hex')
      : Buffer.from('mls-timing-safe-compare-fallback-key', 'utf8');
  const macA = crypto.createHmac('sha256', key).update(a, 'utf8').digest();
  const macB = crypto.createHmac('sha256', key).update(b, 'utf8').digest();
  return crypto.timingSafeEqual(macA, macB);
}

export async function deriveScryptKey(secret: string, saltHex: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(secret, Buffer.from(saltHex, 'hex'), 32, SCRYPT_OPTS, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function deriveScryptHex(secret: string, saltHex: string): Promise<string> {
  const key = await deriveScryptKey(secret, saltHex);
  return key.toString('hex');
}

export function encryptAesGcm(
  key: Buffer,
  plaintext: string
): { ct: string; iv: string; tag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ct: enc.toString('base64url'),
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
  };
}

export function decryptAesGcm(
  key: Buffer,
  payload: { ct: string; iv: string; tag: string }
): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(payload.iv, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(payload.tag, 'base64url'));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(payload.ct, 'base64url')),
    decipher.final(),
  ]);
  return dec.toString('utf8');
}

export function encryptCompact(key: Buffer, plaintext: string): string {
  const { ct, iv, tag } = encryptAesGcm(key, plaintext);
  return `${iv}.${tag}.${ct}`;
}

export function decryptCompact(key: Buffer, compact: string): string {
  const parts = compact.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted payload');
  }
  const [iv, tag, ct] = parts;
  return decryptAesGcm(key, { iv, tag, ct });
}

export function sealCookiePayload<T>(payload: T): string {
  const key = getCookieSigningSecret();
  return encryptCompact(key, JSON.stringify(payload));
}

export function openCookiePayload<T>(cookieValue: string | undefined): T | null {
  if (!cookieValue) return null;
  try {
    const key = getCookieSigningSecret();
    const json = decryptCompact(key, cookieValue);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

/**
 * Generates a high-entropy recovery code formatted as MERRY-XXXX-XXXX
 * using rejection sampling over an unambiguous 31-character alphabet.
 */
export function generateRecoveryCode(): string {
  const chars: string[] = [];
  const limit = Math.floor(256 / ALPHABET.length) * ALPHABET.length; // 248
  while (chars.length < 8) {
    const buf = crypto.randomBytes(16);
    for (let i = 0; i < buf.length && chars.length < 8; i++) {
      if (buf[i] < limit) {
        chars.push(ALPHABET[buf[i] % ALPHABET.length]);
      }
    }
  }
  return `MERRY-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
}

/**
 * Canonicalizes default MERRY-XXXX-XXXX codes (case-insensitive) while
 * preserving exact casing for custom user-chosen recovery codes.
 */
export function canonicalizeRecoveryCode(raw: string): string {
  const trimmed = raw.trim();
  if (/^merry-[a-z0-9]{4}-[a-z0-9]{4}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return trimmed;
}

const WEAK_SEQUENCES = [
  '12345678',
  '87654321',
  '123456789',
  '987654321',
  'password',
  'merrychristmas',
  'giangsinh',
  'secretsanta',
  'qwertyui',
  'abcdefgh',
];

export function validateCustomRecoveryCode(
  rawCode: string,
  participantFullName: string
): { ok: true; code: string } | { ok: false; error: string } {
  const code = canonicalizeRecoveryCode(rawCode);

  if (code.length < 8 || code.length > 32) {
    return {
      ok: false,
      error: 'Your new recovery code must be between 8 and 32 characters long.',
    };
  }

  if (/\s/.test(code)) {
    return {
      ok: false,
      error: 'Recovery code cannot contain spaces.',
    };
  }

  const hasLower = /[a-z]/.test(code);
  const hasUpper = /[A-Z]/.test(code);
  const hasDigit = /[0-9]/.test(code);
  const hasSymbol = /[^a-zA-Z0-9]/.test(code);
  const classCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (classCount < 2) {
    return {
      ok: false,
      error:
        'Recovery code must combine at least 2 character types (uppercase, lowercase, numbers, or symbols).',
    };
  }

  // Reject single repeated character
  if (/^(.)\1+$/.test(code)) {
    return {
      ok: false,
      error: 'Recovery code is too simple — please choose a harder-to-guess phrase.',
    };
  }

  const normCode = normalizeVietnamese(code).replace(/[^a-z0-9]/g, '');
  const normName = normalizeVietnamese(participantFullName).replace(/\s+/g, '');
  if (normName.length >= 3 && normCode.includes(normName)) {
    return {
      ok: false,
      error: 'Please do not use your own name as your recovery code.',
    };
  }

  const nameTokens = normalizeVietnamese(participantFullName)
    .split(' ')
    .filter((t) => t.length >= 3);
  for (const token of nameTokens) {
    if (normCode.includes(token)) {
      return {
        ok: false,
        error: 'Recovery code should not contain your name so others cannot guess it.',
      };
    }
  }

  for (const weak of WEAK_SEQUENCES) {
    if (normCode.includes(weak)) {
      return {
        ok: false,
        error: 'This recovery code is too predictable — add your own unique letters or symbols.',
      };
    }
  }

  return { ok: true, code };
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const preHashed = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (preHashed && preHashed.includes(':')) {
    const [saltHex, expectedHash] = preHashed.split(':');
    if (!saltHex || !expectedHash) return false;
    const actualHash = await deriveScryptHex(password, saltHex);
    return timingSafeEqualHex(actualHash, expectedHash);
  }

  const envPassword = process.env.ADMIN_PASSWORD;
  if (!envPassword) return false;
  return timingSafeEqualString(password, envPassword);
}
