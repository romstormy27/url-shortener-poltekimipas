import { NextRequest, NextResponse } from 'next/server';
import { and, eq, isNull } from 'drizzle-orm';
import { db, links, slugs } from '@/db';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';
import { buildShortUrl, generateQrPng1024, generateQrSvgWithLogo } from '@/lib/qr';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  const [linkRow] = await db
    .select()
    .from(links)
    .where(and(eq(links.id, params.id), isNull(links.dihapusPada)))
    .limit(1);

  if (!linkRow || (linkRow.userId !== ctx.user.id && ctx.user.peran !== 'super_admin')) {
    return NextResponse.json({ error: 'Tautan tidak ditemukan.' }, { status: 404 });
  }

  const [primarySlug] = await db
    .select()
    .from(slugs)
    .where(and(eq(slugs.linkId, linkRow.id), eq(slugs.jenis, 'utama')))
    .limit(1);

  if (!primarySlug) {
    return NextResponse.json({ error: 'Slug utama tidak ditemukan.' }, { status: 404 });
  }

  const format = req.nextUrl.searchParams.get('format') === 'svg' ? 'svg' : 'png';
  const download = req.nextUrl.searchParams.get('download') === '1';
  const shortUrl = buildShortUrl(primarySlug.slug);

  if (format === 'svg') {
    const svg = await generateQrSvgWithLogo(shortUrl);
    return new NextResponse(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        ...(download
          ? { 'Content-Disposition': `attachment; filename="qr-${primarySlug.slug}.svg"` }
          : {}),
      },
    });
  }

  const pngBuffer = await generateQrPng1024(shortUrl);
  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      ...(download
        ? { 'Content-Disposition': `attachment; filename="qr-${primarySlug.slug}-1024px.png"` }
        : {}),
    },
  });
}
