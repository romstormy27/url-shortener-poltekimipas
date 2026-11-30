import { NextResponse } from 'next/server';
import { pool } from '@/db';
import { redis } from '@/lib/redis';
import { formatWibDateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';

export async function GET() {
  const started = Date.now();
  try {
    await pool.query('SELECT 1');
    const pong = await redis.ping();
    const workerHeartbeat = await redis.get('worker:heartbeat');

    return NextResponse.json({
      status: 'sehat',
      db: 'ok',
      redis: pong === 'PONG' ? 'ok' : 'degraded',
      workerTerakhirAktif: workerHeartbeat || 'belum_tercatat',
      responsMs: Date.now() - started,
      waktuServerWib: formatWibDateTime(new Date()),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'gangguan',
        pesan: err instanceof Error ? err.message : 'Pemeriksaan kesehatan gagal',
        waktuServerWib: formatWibDateTime(new Date()),
      },
      { status: 503 }
    );
  }
}
