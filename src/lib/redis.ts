import Redis from 'ioredis';
import crypto from 'crypto';
import { getWibDateKey } from './time';

const globalForRedis = globalThis as unknown as {
  redisClient: Redis | undefined;
};

export const redis =
  globalForRedis.redisClient ??
  new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redisClient = redis;
}

export interface CachedSlugData {
  slug: string;
  pensiun: boolean;
  linkId: string;
  userId: string;
  urlTujuan: string;
  judul: string | null;
  status: 'aktif' | 'nonaktif' | 'diblokir' | 'dihapus';
  kedaluwarsaPada: string | null;
  batasKlik: number | null;
  jumlahKlikDb: number;
  diblokirAlasan: string | null;
  dihapusPada: string | null;
}

export interface QueuedClickEvent {
  linkId: string;
  userId: string;
  slug: string;
  judul: string | null;
  waktuIso: string;
  hashPengunjung: string;
  negara: string;
  perangkat: string;
  browser: string;
  os: string;
  referrerDomain: string;
  reachedClickCap?: boolean;
}

const SLUG_CACHE_TTL_SECONDS = 3600;

export async function getCachedSlug(slug: string): Promise<CachedSlugData | null | 'NOT_FOUND'> {
  try {
    const raw = await redis.get(`link:slug:${slug.toLowerCase()}`);
    if (!raw) return null;
    if (raw === '__NOT_FOUND__') return 'NOT_FOUND';
    return JSON.parse(raw) as CachedSlugData;
  } catch {
    return null;
  }
}

export async function setCachedSlug(slug: string, data: CachedSlugData | 'NOT_FOUND'): Promise<void> {
  try {
    const key = `link:slug:${slug.toLowerCase()}`;
    if (data === 'NOT_FOUND') {
      await redis.set(key, '__NOT_FOUND__', 'EX', 60);
      return;
    }
    await redis.set(key, JSON.stringify(data), 'EX', SLUG_CACHE_TTL_SECONDS);
  } catch {
    // Fallback gracefully to PostgreSQL if cache write fails.
  }
}

export async function invalidateLinkCache(slugsList: string[], linkId?: string): Promise<void> {
  try {
    const keys = slugsList.map((s) => `link:slug:${s.toLowerCase()}`);
    if (linkId) {
      keys.push(`link:clicks:${linkId}`);
    }
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch {
    // Ignore cache eviction error; TTL still bounds stale entries.
  }
}

// Atomically seeds counter from DB count if missing, then checks and increments against batas_klik (RED-03).
const ATOMIC_CLICK_LIMIT_LUA = `
local key = KEYS[1]
local initialCount = tonumber(ARGV[1])
local maxClicks = tonumber(ARGV[2])
local isBot = tonumber(ARGV[3])

if redis.call('EXISTS', key) == 0 then
  redis.call('SET', key, initialCount, 'EX', 86400)
end

local current = tonumber(redis.call('GET', key) or '0')
if maxClicks > 0 and current >= maxClicks then
  return {0, current, 0}
end

if isBot == 1 then
  return {1, current, 0}
end

local updated = redis.call('INCR', key)
redis.call('EXPIRE', key, 86400)

if maxClicks > 0 and updated > maxClicks then
  redis.call('DECR', key)
  return {0, maxClicks, 0}
end

local justReachedCap = 0
if maxClicks > 0 and updated == maxClicks then
  justReachedCap = 1
end

return {1, updated, justReachedCap}
`;

export async function checkAndIncrementClickCount(params: {
  linkId: string;
  initialDbCount: number;
  batasKlik: number | null;
  isBot: boolean;
}): Promise<{ allowed: boolean; currentCount: number; justReachedCap: boolean }> {
  const maxClicks = params.batasKlik ?? 0;
  const result = (await redis.eval(
    ATOMIC_CLICK_LIMIT_LUA,
    1,
    `link:clicks:${params.linkId}`,
    String(params.initialDbCount),
    String(maxClicks),
    params.isBot ? '1' : '0'
  )) as [number, number, number];

  return {
    allowed: result[0] === 1,
    currentCount: result[1],
    justReachedCap: result[2] === 1,
  };
}

export async function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const key = `ratelimit:${bucketKey}`;
  const tx = redis.multi();
  tx.incr(key);
  tx.ttl(key);
  const res = await tx.exec();
  const count = Number(res?.[0]?.[1] ?? 1);
  let ttl = Number(res?.[1]?.[1] ?? -1);

  if (count === 1 || ttl < 0) {
    await redis.expire(key, windowSeconds);
    ttl = windowSeconds;
  }

  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: Math.max(1, ttl),
  };
}

// Daily visitor salt stored only in Redis with 26h TTL so yesterday's salt is discarded automatically (STAT-02).
export async function getDailyVisitorSalt(date: Date = new Date()): Promise<string> {
  const wibDay = getWibDateKey(date);
  const key = `salt:visitor:${wibDay}`;
  const existing = await redis.get(key);
  if (existing) return existing;

  const generated = crypto.randomBytes(32).toString('hex');
  const setOk = await redis.set(key, generated, 'EX', 26 * 3600, 'NX');
  if (setOk === 'OK') return generated;
  return (await redis.get(key)) || generated;
}

export async function enqueueClickEvent(event: QueuedClickEvent): Promise<void> {
  await redis.rpush('queue:clicks', JSON.stringify(event));
}

export async function dequeueClickBatch(batchSize = 200): Promise<QueuedClickEvent[]> {
  const items: QueuedClickEvent[] = [];
  for (let i = 0; i < batchSize; i += 1) {
    const raw = await redis.lpop('queue:clicks');
    if (!raw) break;
    try {
      items.push(JSON.parse(raw) as QueuedClickEvent);
    } catch {
      // Skip malformed entry.
    }
  }
  return items;
}
