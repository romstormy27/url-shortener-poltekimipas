import { db, auditLogs } from '@/db';

export async function recordAuditLog(params: {
  aktorId?: string | null;
  aksi: string;
  target?: string | null;
  detail?: Record<string, unknown>;
  ip?: string | null;
}): Promise<void> {
  await db.insert(auditLogs).values({
    aktorId: params.aktorId ?? null,
    aksi: params.aksi,
    target: params.target ?? null,
    detail: params.detail ?? {},
    ip: params.ip ?? '127.0.0.1',
  });
}
