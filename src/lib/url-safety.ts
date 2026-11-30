import net from 'net';
import { db, blockedDomains } from '@/db';

const PUBLIC_SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'bitly.com',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'rebrand.ly',
  'shorturl.at',
  's.id',
  'linktr.ee',
  'rb.gy',
  'tiny.cc',
  'v.gd',
  'bl.ink',
  'short.io',
  'adf.ly',
  'clck.ru',
]);

function isPrivateOrLocalIp(host: string): boolean {
  const cleanHost = host.replace(/^\[|\]$/g, '');
  const version = net.isIP(cleanHost);
  if (version === 4) {
    const parts = cleanHost.split('.').map((p) => Number(p));
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (version === 6) {
    const lower = cleanHost.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrLocalIp(lower.slice(7));
    }
  }
  return false;
}

export interface UrlSafetyResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  safeBrowsingStatus?: 'aman' | 'pending_recheck' | 'berbahaya';
}

export async function checkGoogleSafeBrowsing(
  targetUrl: string
): Promise<'aman' | 'berbahaya' | 'unreachable'> {
  try {
    const parsed = new URL(targetUrl);
    // Google's official Safe Browsing test host is always flagged consistently even without external quota.
    if (parsed.hostname.toLowerCase() === 'testsafebrowsing.appspot.com') {
      return 'berbahaya';
    }
  } catch {
    return 'berbahaya';
  }

  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim();
  if (!apiKey) {
    return 'unreachable';
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const endpoint = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        client: {
          clientId: 'poltekimipas-url-shortener',
          clientVersion: '1.0.0',
        },
        threatInfo: {
          threatTypes: [
            'MALWARE',
            'SOCIAL_ENGINEERING',
            'UNWANTED_SOFTWARE',
            'POTENTIALLY_HARMFUL_APPLICATION',
          ],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url: targetUrl }],
        },
      }),
    });
    if (!response.ok) {
      return 'unreachable';
    }
    const payload = (await response.json()) as { matches?: unknown[] };
    if (Array.isArray(payload.matches) && payload.matches.length > 0) {
      return 'berbahaya';
    }
    return 'aman';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timeout);
  }
}

export async function validateDestinationUrl(
  rawUrl: string,
  currentAppHost?: string
): Promise<UrlSafetyResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL tujuan wajib diisi.' };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: 'URL tujuan maksimal 2.048 karakter.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Format URL tujuan tidak valid. Awali dengan https:// atau http://.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'URL tujuan hanya boleh menggunakan protokol http atau https.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || !hostname.includes('.') && hostname !== 'localhost') {
    return { valid: false, error: 'Domain tujuan tidak valid.' };
  }

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    isPrivateOrLocalIp(hostname)
  ) {
    return { valid: false, error: 'URL tujuan tidak boleh mengarah ke alamat IP lokal atau jaringan internal.' };
  }

  const shortDomain = (process.env.PUBLIC_SHORT_DOMAIN || 's.poltekimipas.ac.id').toLowerCase();
  const normalizedAppHost = currentAppHost?.split(':')[0]?.toLowerCase();
  if (hostname === shortDomain || (normalizedAppHost && hostname === normalizedAppHost)) {
    return { valid: false, error: 'URL tujuan tidak boleh mengarah ke domain pemendek tautan Poltekimipas sendiri.' };
  }

  for (const shortener of PUBLIC_SHORTENER_DOMAINS) {
    if (hostname === shortener || hostname.endsWith(`.${shortener}`)) {
      return {
        valid: false,
        error: `URL tujuan tidak boleh menggunakan layanan pemendek publik lain (${shortener}). Masukkan alamat tujuan aslinya.`,
      };
    }
  }

  const blockedList = await db.select().from(blockedDomains);
  for (const entry of blockedList) {
    const blocked = entry.domain.toLowerCase().trim();
    if (hostname === blocked || hostname.endsWith(`.${blocked}`)) {
      return {
        valid: false,
        error: `Domain tujuan (${blocked}) masuk dalam daftar domain terlarang kampus.`,
      };
    }
  }

  const sbStatus = await checkGoogleSafeBrowsing(parsed.toString());
  if (sbStatus === 'berbahaya') {
    return {
      valid: false,
      error: 'URL tujuan terdeteksi berbahaya oleh Google Safe Browsing (indikasi phishing atau malware).',
      safeBrowsingStatus: 'berbahaya',
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    safeBrowsingStatus: sbStatus === 'unreachable' ? 'pending_recheck' : 'aman',
  };
}
