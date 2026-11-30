import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { UAParser } from 'ua-parser-js';
import { db, links, slugs } from '@/db';
import {
  CachedSlugData,
  checkAndIncrementClickCount,
  checkRateLimit,
  enqueueClickEvent,
  getCachedSlug,
  getDailyVisitorSalt,
  setCachedSlug,
} from '@/lib/redis';
import { hmacVisitorHash } from '@/lib/crypto';
import { getClientIp, getVisitorCountry } from '@/lib/request-ip';
import { renderOfficialInfoHtml } from '@/lib/info-page-html';

export const dynamic = 'force-dynamic';

const BOT_UA_REGEX =
  /(bot|crawler|spider|slurp|facebookexternalhit|whatsapp|telegrambot|twitterbot|discordbot|slackbot|linkedinbot|embedly|quora link preview|pinterest|vkshare|w3c_validator|google-structured-data|mediapartners-google|adsbot-google|bingpreview|applebot|yandex|baiduspider|duckduckbot|semrushbot|ahrefsbot|mj12bot)/i;

function isBotUserAgent(ua: string): boolean {
  if (!ua) return false;
  return BOT_UA_REGEX.test(ua);
}

function parseReferrerDomain(referer: string | null): string {
  if (!referer) return 'Langsung';
  try {
    const parsed = new URL(referer);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase() || 'Langsung';
  } catch {
    return 'Langsung';
  }
}

function parseDeviceAttributes(uaString: string): {
  perangkat: string;
  browser: string;
  os: string;
} {
  const parser = new UAParser(uaString);
  const deviceType = parser.getDevice().type;
  let perangkat = 'Desktop';
  if (deviceType === 'mobile') perangkat = 'Ponsel';
  else if (deviceType === 'tablet') perangkat = 'Tablet';

  const browser = parser.getBrowser().name || 'Lainnya';
  const os = parser.getOS().name || 'Lainnya';
  return { perangkat, browser, os };
}

function infoResponse(
  kind: Parameters<typeof renderOfficialInfoHtml>[0],
  slug: string,
  extraHeaders?: Record<string, string>
) {
  const { html, status } = renderOfficialInfoHtml(kind, slug);
  return new NextResponse(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store, no-cache, must-revalidate',
      ...extraHeaders,
    },
  });
}

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const normalizedSlug = decodeURIComponent(params.slug || '').trim().toLowerCase();
  const ip = getClientIp(req);

  // Rate limit: 120 redirects per minute per IP per NFR.
  const rl = await checkRateLimit(`redirect:${ip}`, 120, 60);
  if (!rl.allowed) {
    return infoResponse('rate_limit', normalizedSlug, {
      'Retry-After': String(rl.retryAfterSeconds),
    });
  }

  let data: CachedSlugData | null | 'NOT_FOUND' = await getCachedSlug(normalizedSlug);

  if (!data) {
    const rows = await db
      .select({
        slugRow: slugs,
        linkRow: links,
      })
      .from(slugs)
      .innerJoin(links, eq(slugs.linkId, links.id))
      .where(eq(slugs.slug, normalizedSlug))
      .limit(1);

    if (rows.length === 0) {
      await setCachedSlug(normalizedSlug, 'NOT_FOUND');
      data = 'NOT_FOUND';
    } else {
      const { slugRow, linkRow } = rows[0];
      data = {
        slug: slugRow.slug,
        pensiun: slugRow.pensiun,
        linkId: linkRow.id,
        userId: linkRow.userId,
        urlTujuan: linkRow.urlTujuan,
        judul: linkRow.judul,
        status: linkRow.status,
        kedaluwarsaPada: linkRow.kedaluwarsaPada ? linkRow.kedaluwarsaPada.toISOString() : null,
        batasKlik: linkRow.batasKlik,
        jumlahKlikDb: linkRow.jumlahKlik,
        diblokirAlasan: linkRow.diblokirAlasan,
        dihapusPada: linkRow.dihapusPada ? linkRow.dihapusPada.toISOString() : null,
      };
      await setCachedSlug(normalizedSlug, data);
    }
  }

  if (data === 'NOT_FOUND') {
    return infoResponse('tidak_ditemukan', normalizedSlug);
  }

  if (data.pensiun || data.dihapusPada || data.status === 'dihapus') {
    return infoResponse('dihapus', normalizedSlug);
  }

  if (data.status === 'diblokir') {
    return infoResponse('diblokir', normalizedSlug);
  }

  if (data.status === 'nonaktif') {
    return infoResponse('nonaktif', normalizedSlug);
  }

  if (data.kedaluwarsaPada && new Date(data.kedaluwarsaPada).getTime() <= Date.now()) {
    return infoResponse('kedaluwarsa', normalizedSlug);
  }

  const ua = req.headers.get('user-agent') || '';
  const bot = isBotUserAgent(ua);

  const clickCheck = await checkAndIncrementClickCount({
    linkId: data.linkId,
    initialDbCount: data.jumlahKlikDb,
    batasKlik: data.batasKlik,
    isBot: bot,
  });

  if (!clickCheck.allowed) {
    return infoResponse('batas_klik', normalizedSlug);
  }

  if (!bot) {
    const country = getVisitorCountry(req);
    const referrerDomain = parseReferrerDomain(req.headers.get('referer'));
    const { perangkat, browser, os } = parseDeviceAttributes(ua);

    // Enqueue click asynchronously without delaying the 302 redirect response (RED-04).
    getDailyVisitorSalt()
      .then((salt) => {
        const visitorHash = hmacVisitorHash(salt, ip, ua);
        return enqueueClickEvent({
          linkId: data.linkId,
          userId: data.userId,
          slug: data.slug,
          judul: data.judul,
          waktuIso: new Date().toISOString(),
          hashPengunjung: visitorHash,
          negara: country,
          perangkat,
          browser,
          os,
          referrerDomain,
          reachedClickCap: clickCheck.justReachedCap,
        });
      })
      .catch(() => {});
  }

  return NextResponse.redirect(data.urlTujuan, {
    status: 302,
    headers: {
      'Cache-Control': 'private, no-store, no-cache, must-revalidate',
      'CDN-Cache-Control': 'no-store',
      Pragma: 'no-cache',
    },
  });
}
