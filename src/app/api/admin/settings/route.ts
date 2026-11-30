import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db, blockedDomains, blockedWords, settings } from '@/db';
import {
  getDefaultPasswordPlaintext,
  getDefaultQuotas,
  getOnboardingRedirectPath,
  getSessionContext,
  setDefaultPasswordPlaintext,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const [quotas, defaultPw, words, domains] = await Promise.all([
    getDefaultQuotas(),
    getDefaultPasswordPlaintext(),
    db.select().from(blockedWords).orderBy(asc(blockedWords.kata)),
    db.select().from(blockedDomains).orderBy(asc(blockedDomains.domain)),
  ]);

  return NextResponse.json({
    defaultPasswordConfigured: Boolean(defaultPw),
    kuotaPerorangan: quotas.perorangan,
    kuotaUnit: quotas.unit,
    blockedWords: words,
    blockedDomains: domains,
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  let body: {
    action?:
      | 'set_default_password'
      | 'set_quotas'
      | 'add_word'
      | 'delete_word'
      | 'add_domain'
      | 'delete_domain';
    defaultPassword?: string;
    kuotaPerorangan?: number;
    kuotaUnit?: number;
    kata?: string;
    jenisKata?: 'terlarang' | 'cadangan';
    id?: string;
    domain?: string;
    alasan?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const ip = getClientIp(req);

  if (body.action === 'set_default_password') {
    const pw = String(body.defaultPassword || '');
    if (pw.length < 8 || !/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) {
      return NextResponse.json(
        { error: 'Kata sandi default wajib minimal 8 karakter serta mengandung huruf dan angka.' },
        { status: 400 }
      );
    }
    await setDefaultPasswordPlaintext(pw);
    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'UBAH_PASSWORD_DEFAULT_SISTEM',
      target: 'settings.default_password_enc',
      ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'set_quotas') {
    const kp = Number(body.kuotaPerorangan);
    const ku = Number(body.kuotaUnit);
    if (!Number.isInteger(kp) || kp < 1 || !Number.isInteger(ku) || ku < 1) {
      return NextResponse.json({ error: 'Kuota default harus berupa angka bulat positif.' }, { status: 400 });
    }
    const now = new Date();
    for (const [key, val] of [
      ['kuota_perorangan', String(kp)],
      ['kuota_unit', String(ku)],
    ] as const) {
      await db
        .insert(settings)
        .values({ key, value: val, diubahPada: now })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value: val, diubahPada: now },
        });
    }
    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'UBAH_KUOTA_DEFAULT',
      target: 'settings',
      detail: { kuotaPerorangan: kp, kuotaUnit: ku },
      ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'add_word') {
    const kata = String(body.kata || '').trim().toLowerCase();
    const jenis = body.jenisKata === 'cadangan' ? 'cadangan' : 'terlarang';
    if (!kata || kata.length < 2 || kata.length > 80) {
      return NextResponse.json({ error: 'Kata atau slug harus 2 sampai 80 karakter.' }, { status: 400 });
    }
    await db
      .insert(blockedWords)
      .values({ kata, jenis, bawaan: false })
      .onConflictDoNothing();

    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'TAMBAH_KATA_TERLARANG',
      target: kata,
      detail: { jenis },
      ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'delete_word' && body.id) {
    const [row] = await db.select().from(blockedWords).where(eq(blockedWords.id, body.id)).limit(1);
    if (!row) {
      return NextResponse.json({ error: 'Data tidak ditemukan.' }, { status: 404 });
    }
    if (row.bawaan) {
      return NextResponse.json(
        { error: 'Slug cadangan sistem bawaan tidak boleh dihapus agar rute aplikasi tetap aman.' },
        { status: 400 }
      );
    }
    await db.delete(blockedWords).where(eq(blockedWords.id, row.id));
    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'HAPUS_KATA_TERLARANG',
      target: row.kata,
      ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'add_domain') {
    const domain = String(body.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0];
    if (!domain || !domain.includes('.')) {
      return NextResponse.json({ error: 'Masukkan nama domain yang valid (contoh: situs-phishing.net).' }, { status: 400 });
    }
    await db
      .insert(blockedDomains)
      .values({ domain, alasan: body.alasan?.trim() || null })
      .onConflictDoNothing();

    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'TAMBAH_DOMAIN_TERLARANG',
      target: domain,
      detail: { alasan: body.alasan || null },
      ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'delete_domain' && body.id) {
    const [row] = await db.select().from(blockedDomains).where(eq(blockedDomains.id, body.id)).limit(1);
    if (row) {
      await db.delete(blockedDomains).where(eq(blockedDomains.id, row.id));
      await recordAuditLog({
        aktorId: ctx.user.id,
        aksi: 'HAPUS_DOMAIN_TERLARANG',
        target: row.domain,
        ip,
      });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Tindakan tidak dikenali.' }, { status: 400 });
}
