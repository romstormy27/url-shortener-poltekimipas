import { NextRequest } from 'next/server';

export function getClientIp(req: NextRequest | Request): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();

  return '127.0.0.1';
}

export function getVisitorCountry(req: NextRequest | Request): string {
  const cfCountry = req.headers.get('cf-ipcountry')?.trim().toUpperCase();
  if (cfCountry && /^[A-Z]{2}$/.test(cfCountry) && cfCountry !== 'XX' && cfCountry !== 'T1') {
    return cfCountry;
  }
  const customCountry = req.headers.get('x-country-code')?.trim().toUpperCase();
  if (customCountry && /^[A-Z]{2}$/.test(customCountry)) {
    return customCountry;
  }
  return 'ID';
}

export function verifyCsrfOrigin(req: NextRequest | Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!origin || !host) {
    // Same-origin non-browser or server tests without Origin pass only if Referer matches or absent in CLI tests.
    const referer = req.headers.get('referer');
    if (!referer) return true;
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}
