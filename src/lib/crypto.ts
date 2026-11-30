import crypto from 'crypto';

// Unambiguous 6-char alphabet excluding 0, o, 1, l, i per LINK-02.
const SLUG_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

function getSecretKeyBuffer(): Buffer {
  const raw = process.env.APP_SECRET_KEY || '9f4c8b2e7a1d6f3c5e8b0a4d7f2c9e1b6a3d8f5c2e9b4a7d1f6c3e8b5a2d9f4c';
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptSecret(plainText: string): string {
  const key = getSecretKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string): string {
  const [ivHex, tagHex, encHex] = payload.split(':');
  if (!ivHex || !tagHex || !encHex) {
    throw new Error('Format rahasia terenkripsi tidak valid.');
  }
  const key = getSecretKeyBuffer();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function hmacVisitorHash(dailySalt: string, ip: string, userAgent: string): string {
  return crypto.createHmac('sha256', dailySalt).update(`${ip}|${userAgent}`).digest('hex');
}

export function generateAutoSlug(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += SLUG_ALPHABET[bytes[i] % SLUG_ALPHABET.length];
  }
  return out;
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function generateBackupCodes(count = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const partA = generateAutoSlug(4).toUpperCase();
    const partB = generateAutoSlug(4).toUpperCase();
    codes.push(`${partA}-${partB}`);
  }
  return codes;
}

export function normalizeBackupCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
