import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, links, slugs } from '@/db';
import { checkRateLimit } from '@/lib/redis';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';
import { computeEffectiveLinkState } from '@/lib/slug-service';
import { formatWibDateTime } from '@/lib/time';
import { buildShortUrl } from '@/lib/qr';

function extractSlugInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes('://') || trimmed.includes('/')) {
    try {
      const withProto = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
      const parsed = new URL(withProto);
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length !== 1) return null;
      return segments[0].toLowerCase();
    } catch {
      return null;
    }
  }

  return trimmed.toLowerCase();
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ip = getClientIp(req);
  // Rate limit: 20 requests per minute per IP per PRD.
  const rl = await checkRateLimit(`cek-link:${ip}`, 20, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Batas pemeriksaan tautan tercapai (maksimal 20 kali per menit). Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
      },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let body: { input?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
  }

  const slug = extractSlugInput(String(body.input || ''));
  if (!slug || slug.length > 50 || !/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json(
      { error: 'Masukkan tautan pendek s.poltekimipas.ac.id/slug atau kode slug yang valid.' },
      { status: 400 }
    );
  }

  const rows = await db
    .select({
      slugRow: slugs,
      linkRow: links,
    })
    .from(slugs)
    .innerJoin(links, eq(slugs.linkId, links.id))
    .where(eq(slugs.slug, slug))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({
      found: false,
      slug,
      status: 'tidak_ditemukan',
      statusLabel: 'Tidak Ditemukan',
      pesan: 'Tautan pendek ini tidak terdaftar di sistem resmi Politeknik Imipas Indonesia.',
    });
  }

  const { slugRow, linkRow } = rows[0];
  const state = slugRow.pensiun
    ? 'dihapus'
    : computeEffectiveLinkState({
        status: linkRow.status,
        dihapusPada: linkRow.dihapusPada,
        kedaluwarsaPada: linkRow.kedaluwarsaPada,
        batasKlik: linkRow.batasKlik,
        jumlahKlik: linkRow.jumlahKlik,
      });

  const labels: Record<typeof state, string> = {
    aktif: 'Aktif & Resmi',
    nonaktif: 'Dinonaktifkan Pemilik',
    kedaluwarsa: 'Telah Kedaluwarsa',
    batas_klik: 'Batas Klik Tercapai',
    diblokir: 'Diblokir demi Keamanan',
    dihapus: 'Telah Dihapus',
  };

  return NextResponse.json({
    found: true,
    slug: slugRow.slug,
    jenisSlug: slugRow.jenis,
    shortUrl: buildShortUrl(slugRow.slug),
    judul: state === 'diblokir' ? null : linkRow.judul,
    urlTujuan: state === 'diblokir' || state === 'dihapus' ? null : linkRow.urlTujuan,
    status: state,
    statusLabel: labels[state],
    dibuatPadaWib: formatWibDateTime(linkRow.dibuat),
    kedaluwarsaPadaWib: linkRow.kedaluwarsaPada ? formatWibDateTime(linkRow.kedaluwarsaPada) : null,
  });
}
