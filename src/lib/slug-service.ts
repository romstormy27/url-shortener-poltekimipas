import { and, eq, gt, isNull, lt, or, sql } from 'drizzle-orm';
import { db, blockedWords, links, slugs } from '@/db';
import { generateAutoSlug } from './crypto';

export const BUILTIN_RESERVED_SLUGS = [
  'admin',
  'login',
  'masuk',
  'logout',
  'dashboard',
  'api',
  'cek',
  'info',
  'bantuan',
  'profil',
  'pengaturan',
  'static',
  '_next',
  'qr',
  'robots.txt',
  'favicon.ico',
  'poltekimipas',
  'akun',
] as const;

const CUSTOM_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/;

export async function validateCustomSlug(rawSlug: string): Promise<{ valid: boolean; normalized?: string; error?: string }> {
  const normalized = rawSlug.trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 50) {
    return { valid: false, error: 'Slug kustom harus terdiri dari 3 sampai 50 karakter.' };
  }
  if (normalized.startsWith('-') || normalized.endsWith('-')) {
    return { valid: false, error: 'Slug kustom tidak boleh diawali atau diakhiri tanda hubung (-).' };
  }
  if (!CUSTOM_SLUG_REGEX.test(normalized)) {
    return { valid: false, error: 'Slug kustom hanya boleh berisi huruf, angka, dan tanda hubung (-).' };
  }

  if ((BUILTIN_RESERVED_SLUGS as readonly string[]).includes(normalized)) {
    return { valid: false, error: `Slug "${normalized}" merupakan alamat cadangan sistem dan tidak dapat dipakai.` };
  }

  const allBlocked = await db.select().from(blockedWords);
  for (const item of allBlocked) {
    const word = item.kata.toLowerCase().trim();
    if (item.jenis === 'cadangan' && normalized === word) {
      return { valid: false, error: `Slug "${normalized}" masuk daftar slug cadangan kampus.` };
    }
    if (item.jenis === 'terlarang' && (normalized === word || normalized.includes(word))) {
      return { valid: false, error: `Slug mengandung kata yang tidak diizinkan (${word}).` };
    }
  }

  const existing = await db.select().from(slugs).where(eq(slugs.slug, normalized)).limit(1);
  if (existing.length > 0) {
    return {
      valid: false,
      error: existing[0].pensiun
        ? `Slug "${normalized}" pernah digunakan pada tautan yang sudah dihapus dan tidak dapat dipakai ulang.`
        : `Slug "${normalized}" sudah dipakai tautan lain.`,
    };
  }

  return { valid: true, normalized };
}

export async function allocateAutoSlug(): Promise<string> {
  const allBlocked = await db.select().from(blockedWords);
  const blockedSet = new Set(allBlocked.map((b) => b.kata.toLowerCase()));
  BUILTIN_RESERVED_SLUGS.forEach((s) => blockedSet.add(s));

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = generateAutoSlug(6);
    if (blockedSet.has(candidate)) continue;
    const collision = await db.select({ slug: slugs.slug }).from(slugs).where(eq(slugs.slug, candidate)).limit(1);
    if (collision.length === 0) {
      return candidate;
    }
  }
  throw new Error('Gagal menghasilkan slug unik otomatis. Silakan coba kembali.');
}

export function computeEffectiveLinkState(link: {
  status: string;
  dihapusPada: Date | string | null;
  kedaluwarsaPada: Date | string | null;
  batasKlik: number | null;
  jumlahKlik: number;
}): 'aktif' | 'nonaktif' | 'kedaluwarsa' | 'batas_klik' | 'diblokir' | 'dihapus' {
  if (link.dihapusPada || link.status === 'dihapus') return 'dihapus';
  if (link.status === 'diblokir') return 'diblokir';
  if (link.status === 'nonaktif') return 'nonaktif';
  if (link.kedaluwarsaPada) {
    const exp = typeof link.kedaluwarsaPada === 'string' ? new Date(link.kedaluwarsaPada) : link.kedaluwarsaPada;
    if (exp.getTime() <= Date.now()) return 'kedaluwarsa';
  }
  if (link.batasKlik !== null && link.batasKlik !== undefined && link.jumlahKlik >= link.batasKlik) {
    return 'batas_klik';
  }
  return 'aktif';
}

// Counts strictly active links per LINK-05: excludes deleted, blocked, inactive, expired, and click-capped links.
export async function countUserActiveLinks(userId: string, excludeLinkId?: string): Promise<number> {
  const now = new Date();
  const conditions = [
    eq(links.userId, userId),
    isNull(links.dihapusPada),
    eq(links.status, 'aktif'),
    or(isNull(links.kedaluwarsaPada), gt(links.kedaluwarsaPada, now)),
    or(isNull(links.batasKlik), lt(links.jumlahKlik, links.batasKlik)),
  ];

  if (excludeLinkId) {
    conditions.push(sql`${links.id} <> ${excludeLinkId}`);
  }

  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(links)
    .where(and(...conditions));

  return row?.count ?? 0;
}
