import { hash, verify, type Options } from '@node-rs/argon2';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, eq, sql } from 'drizzle-orm';
import { db, sessions, settings, users } from '@/db';
import {
  decryptSecret,
  encryptSecret,
  generateBackupCodes,
  generateSessionToken,
  normalizeBackupCode,
  sha256Hex,
} from './crypto';
import { recordAuditLog } from './audit';

export const SESSION_COOKIE_NAME = 'poltekimipas_sid';
const INACTIVITY_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours per AUTH-08
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes per AUTH-05
const MAX_FAILED_LOGINS = 5;

// Algorithm 2 corresponds to Argon2id in @node-rs/argon2.
const ARGON2_OPTIONS: Options = {
  algorithm: 2,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(hashed: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashed, plain, ARGON2_OPTIONS);
  } catch {
    return false;
  }
}

export function parseLoginIdentifier(
  rawInput: string
): { kind: 'nip'; value: string } | { kind: 'email'; value: string } | { kind: 'invalid'; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: 'invalid', error: 'Kolom NIP atau email wajib diisi.' };
  }
  if (/^\d{18}$/.test(trimmed)) {
    return { kind: 'nip', value: trimmed };
  }
  if (trimmed.includes('@')) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(trimmed)) {
      return { kind: 'invalid', error: 'Format alamat email tidak valid.' };
    }
    return { kind: 'email', value: trimmed.toLowerCase() };
  }
  return {
    kind: 'invalid',
    error: 'Masukkan NIP tepat 18 digit angka atau alamat email resmi yang mengandung tanda @.',
  };
}

export async function verifyTurnstileToken(token: string | undefined, ip: string): Promise<boolean> {
  const mode = process.env.TURNSTILE_MODE || 'development';
  if (mode === 'development') {
    return Boolean(token && token.length > 0);
  }
  if (!token) return false;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return false;

  try {
    const formData = new URLSearchParams();
    formData.set('secret', secret);
    formData.set('response', token);
    formData.set('remoteip', ip);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

export async function getDefaultPasswordPlaintext(): Promise<string | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, 'default_password_enc')).limit(1);
  if (!row) return null;
  try {
    return decryptSecret(row.value);
  } catch {
    return null;
  }
}

export async function setDefaultPasswordPlaintext(newDefault: string): Promise<void> {
  const encrypted = encryptSecret(newDefault);
  await db
    .insert(settings)
    .values({
      key: 'default_password_enc',
      value: encrypted,
      diubahPada: new Date(),
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: encrypted, diubahPada: new Date() },
    });
}

export async function getDefaultQuotas(): Promise<{ perorangan: number; unit: number }> {
  const rows = await db.select().from(settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    perorangan: Number(map.get('kuota_perorangan') || 50),
    unit: Number(map.get('kuota_unit') || 300),
  };
}

export async function validateNewPassword(
  newPassword: string,
  currentPasswordHash: string
): Promise<{ valid: boolean; error?: string }> {
  if (newPassword.length < 8) {
    return { valid: false, error: 'Kata sandi baru minimal 8 karakter.' };
  }
  if (!/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
    return { valid: false, error: 'Kata sandi baru wajib mengandung kombinasi huruf dan angka.' };
  }

  const sameAsCurrent = await verifyPassword(currentPasswordHash, newPassword);
  if (sameAsCurrent) {
    return { valid: false, error: 'Kata sandi baru tidak boleh sama dengan kata sandi sebelumnya.' };
  }

  const systemDefault = await getDefaultPasswordPlaintext();
  if (systemDefault && newPassword === systemDefault) {
    return { valid: false, error: 'Kata sandi baru tidak boleh sama dengan kata sandi default sistem.' };
  }

  return { valid: true };
}

export function shouldUseSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  try {
    const h = headers();
    return h.get('x-forwarded-proto') === 'https';
  } catch {
    return false;
  }
}

export async function createSessionForUser(params: {
  userId: string;
  tahap2faSelesai: boolean;
  ip: string;
  userAgent: string;
}): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    tokenHash,
    userId: params.userId,
    tahap2faSelesai: params.tahap2faSelesai,
    ip: params.ip,
    userAgent: params.userAgent,
    lastActiveAt: now,
    expiresAt,
  });

  cookies().set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: shouldUseSecureCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 8 * 60 * 60,
  });

  return rawToken;
}

export async function destroyCurrentSession(): Promise<void> {
  const rawToken = cookies().get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = sha256Hex(rawToken);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }
  cookies().delete(SESSION_COOKIE_NAME);
}

export type SessionContext = {
  session: typeof sessions.$inferSelect;
  user: typeof users.$inferSelect;
};

export async function getSessionContext(): Promise<SessionContext | null> {
  const rawToken = cookies().get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const rows = await db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  if (rows.length === 0) return null;
  const { session, user } = rows[0];
  const now = new Date();

  if (
    user.status !== 'aktif' ||
    session.expiresAt.getTime() <= now.getTime() ||
    now.getTime() - session.lastActiveAt.getTime() > INACTIVITY_TIMEOUT_MS
  ) {
    await db.delete(sessions).where(eq(sessions.id, session.id));
    return null;
  }

  // Refresh inactivity timestamp asynchronously when > 60s old to avoid write amplification.
  if (now.getTime() - session.lastActiveAt.getTime() > 60 * 1000) {
    await db.update(sessions).set({ lastActiveAt: now }).where(eq(sessions.id, session.id));
  }

  return { session, user };
}

export function getOnboardingRedirectPath(ctx: SessionContext): string | null {
  if (ctx.user.peran === 'super_admin' && ctx.user.totpEnabled && !ctx.session.tahap2faSelesai) {
    return '/masuk?tahap=2fa';
  }
  if (ctx.user.wajibGantiPassword) {
    return '/akun/ganti-password-awal';
  }
  if (ctx.user.peran === 'super_admin' && !ctx.user.totpEnabled) {
    return '/akun/atur-2fa';
  }
  return null;
}

export async function requirePageUser(): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect('/masuk');
  }
  const onboarding = getOnboardingRedirectPath(ctx);
  if (onboarding) {
    redirect(onboarding);
  }
  return ctx;
}

export async function requirePageSuperAdmin(): Promise<SessionContext> {
  const ctx = await requirePageUser();
  if (ctx.user.peran !== 'super_admin') {
    redirect('/dashboard');
  }
  return ctx;
}

export async function authenticateLoginAttempt(params: {
  identifier: string;
  password: string;
  ip: string;
  userAgent: string;
}): Promise<
  | { ok: true; nextStep: 'dashboard' | 'ganti_password' | 'atur_2fa' | 'verifikasi_2fa'; peran: 'super_admin' | 'user' }
  | { ok: false; status: number; error: string }
> {
  const parsedId = parseLoginIdentifier(params.identifier);
  if (parsedId.kind === 'invalid') {
    return { ok: false, status: 400, error: parsedId.error };
  }

  const genericInvalidMsg = 'NIP/email atau kata sandi tidak sesuai.';
  const [user] = await db
    .select()
    .from(users)
    .where(
      parsedId.kind === 'nip'
        ? eq(users.nip, parsedId.value)
        : sql`LOWER(${users.email}) = ${parsedId.value}`
    )
    .limit(1);

  if (!user) {
    await recordAuditLog({
      aksi: 'LOGIN_GAGAL',
      target: parsedId.value,
      detail: { sebab: 'akun_tidak_ditemukan' },
      ip: params.ip,
    });
    return { ok: false, status: 401, error: genericInvalidMsg };
  }

  const now = new Date();

  if (user.status !== 'aktif') {
    await recordAuditLog({
      aktorId: user.id,
      aksi: 'LOGIN_GAGAL',
      target: user.nip || user.email || user.id,
      detail: { sebab: 'akun_nonaktif' },
      ip: params.ip,
    });
    return { ok: false, status: 403, error: 'Akun ini sedang dinonaktifkan. Hubungi Unit TIK untuk informasi lebih lanjut.' };
  }

  if (user.terkunciSampai && user.terkunciSampai.getTime() > now.getTime()) {
    const sisaMenit = Math.max(1, Math.ceil((user.terkunciSampai.getTime() - now.getTime()) / 60000));
    await recordAuditLog({
      aktorId: user.id,
      aksi: 'LOGIN_DITOLAK_TERKUNCI',
      target: user.nip || user.email || user.id,
      detail: { sisaMenit },
      ip: params.ip,
    });
    return {
      ok: false,
      status: 423,
      error: `Akun terkunci sementara setelah 5 kali gagal masuk. Coba lagi dalam ${sisaMenit} menit atau hubungi Super Admin.`,
    };
  }

  // Enforce 14-day default password validity window (AUTH-03).
  if (user.wajibGantiPassword && user.defaultBerlakuSampai && user.defaultBerlakuSampai.getTime() < now.getTime()) {
    await recordAuditLog({
      aktorId: user.id,
      aksi: 'LOGIN_DITOLAK_DEFAULT_KEDALUWARSA',
      target: user.nip || user.email || user.id,
      detail: { berlakuSampai: user.defaultBerlakuSampai.toISOString() },
      ip: params.ip,
    });
    return {
      ok: false,
      status: 423,
      error: 'Masa berlaku kata sandi awal (14 hari) telah berakhir. Hubungi Super Admin Unit TIK untuk mereset kata sandi.',
    };
  }

  const passwordValid = await verifyPassword(user.passwordHash, params.password);
  if (!passwordValid) {
    const withinWindow =
      user.gagalLoginAwal && now.getTime() - user.gagalLoginAwal.getTime() <= LOCKOUT_WINDOW_MS;
    const nextFailCount = withinWindow ? user.gagalLogin + 1 : 1;
    const nextWindowStart = withinWindow ? user.gagalLoginAwal : now;
    const lockUntil = nextFailCount >= MAX_FAILED_LOGINS ? new Date(now.getTime() + LOCKOUT_WINDOW_MS) : null;

    await db
      .update(users)
      .set({
        gagalLogin: nextFailCount,
        gagalLoginAwal: nextWindowStart,
        terkunciSampai: lockUntil,
        diubahPada: now,
      })
      .where(eq(users.id, user.id));

    await recordAuditLog({
      aktorId: user.id,
      aksi: lockUntil ? 'AKUN_TERKUNCI_GAGAL_LOGIN' : 'LOGIN_GAGAL',
      target: user.nip || user.email || user.id,
      detail: { percobaanGagal: nextFailCount },
      ip: params.ip,
    });

    if (lockUntil) {
      return {
        ok: false,
        status: 423,
        error: 'Akun dikunci selama 15 menit karena 5 kali percobaan masuk gagal.',
      };
    }

    return { ok: false, status: 401, error: genericInvalidMsg };
  }

  await db
    .update(users)
    .set({
      gagalLogin: 0,
      gagalLoginAwal: null,
      terkunciSampai: null,
      diubahPada: now,
    })
    .where(eq(users.id, user.id));

  const requires2faStep = user.peran === 'super_admin' && user.totpEnabled;
  await createSessionForUser({
    userId: user.id,
    tahap2faSelesai: !requires2faStep,
    ip: params.ip,
    userAgent: params.userAgent,
  });

  if (requires2faStep) {
    return { ok: true, nextStep: 'verifikasi_2fa', peran: user.peran };
  }

  await recordAuditLog({
    aktorId: user.id,
    aksi: 'LOGIN_BERHASIL',
    target: user.nip || user.email || user.id,
    detail: { peran: user.peran },
    ip: params.ip,
  });

  if (user.wajibGantiPassword) {
    return { ok: true, nextStep: 'ganti_password', peran: user.peran };
  }
  if (user.peran === 'super_admin' && !user.totpEnabled) {
    return { ok: true, nextStep: 'atur_2fa', peran: user.peran };
  }
  return { ok: true, nextStep: 'dashboard', peran: user.peran };
}

export async function generateTotpEnrollment(user: typeof users.$inferSelect): Promise<{
  secretBase32: string;
  otpauthUrl: string;
  qrDataUrl: string;
}> {
  const secret = new OTPAuth.Secret({ size: 20 });
  const label = user.email || user.nip || user.nama;
  const totp = new OTPAuth.TOTP({
    issuer: 'Poltekimipas Shortener',
    label,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret,
  });

  const otpauthUrl = totp.toString();
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
    width: 280,
    margin: 2,
    color: { dark: '#0E2A5C', light: '#FFFFFF' },
  });

  return {
    secretBase32: secret.base32,
    otpauthUrl,
    qrDataUrl,
  };
}

export function verifyTotpCode(secretBase32: string, code: string): boolean {
  const cleanCode = code.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;

  const totp = new OTPAuth.TOTP({
    issuer: 'Poltekimipas Shortener',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });

  const delta = totp.validate({ token: cleanCode, window: 1 });
  return delta !== null;
}

export function prepareBackupCodes(): { plainCodes: string[]; hashedCodes: string[] } {
  const plainCodes = generateBackupCodes(10);
  const hashedCodes = plainCodes.map((c) => sha256Hex(`backup:${normalizeBackupCode(c)}`));
  return { plainCodes, hashedCodes };
}

export async function verifyAndConsumeBackupCode(
  user: typeof users.$inferSelect,
  submittedCode: string
): Promise<boolean> {
  const candidateHash = sha256Hex(`backup:${normalizeBackupCode(submittedCode)}`);
  const existing = Array.isArray(user.backupCodesHashes) ? user.backupCodesHashes : [];
  const idx = existing.indexOf(candidateHash);
  if (idx === -1) return false;

  const remaining = existing.filter((_, i) => i !== idx);
  await db
    .update(users)
    .set({ backupCodesHashes: remaining, diubahPada: new Date() })
    .where(eq(users.id, user.id));
  return true;
}
