import { NextRequest, NextResponse } from 'next/server';
import { InfoPageKind, INFO_CONTENT_MAP, renderOfficialInfoHtml } from '@/lib/info-page-html';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const rawJenis = req.nextUrl.searchParams.get('jenis') || 'tidak_ditemukan';
  const slug = req.nextUrl.searchParams.get('slug') || '';
  const kind: InfoPageKind = rawJenis in INFO_CONTENT_MAP ? (rawJenis as InfoPageKind) : 'tidak_ditemukan';
  const { html, status } = renderOfficialInfoHtml(kind, slug);
  return new NextResponse(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
