import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { db, users } from '@/db';
import {
  getDefaultPasswordPlaintext,
  getDefaultQuotas,
  getOnboardingRedirectPath,
  getSessionContext,
  hashPassword,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';
import { importBatches } from '@/db';

export interface ValidatedImportRow {
  baris: number;
  tipe: string;
  nip: string;
  email: string;
  nama: string;
  unitKerja: string;
  valid: boolean;
  statusLabel: 'Valid' | 'Bentrok' | 'Bermasalah';
  alasan: string;
}

function cellToString(cellValue: ExcelJS.CellValue): string {
  if (cellValue === null || cellValue === undefined) return '';
  if (typeof cellValue === 'object') {
    if ('text' in cellValue && typeof cellValue.text === 'string') {
      return cellValue.text.trim();
    }
    if ('result' in cellValue && cellValue.result !== undefined) {
      return String(cellValue.result).trim();
    }
  }
  return String(cellValue).trim();
}

async function parseAndValidateExcelBuffer(buffer: ArrayBuffer): Promise<{
  error?: string;
  rows?: ValidatedImportRow[];
}> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    return { error: 'File tidak dapat dibaca sebagai dokumen Excel (.xlsx) yang valid.' };
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { error: 'File Excel tidak memiliki lembar kerja (worksheet).' };
  }

  const headerRow = sheet.getRow(1);
  const colIndex: Record<string, number> = {};
  headerRow.eachCell((cell, colNumber) => {
    const name = cellToString(cell.value).toLowerCase();
    if (name) colIndex[name] = colNumber;
  });

  const requiredCols = ['tipe', 'nip', 'email', 'nama'];
  for (const col of requiredCols) {
    if (!colIndex[col]) {
      return {
        error: `Kolom wajib "${col}" tidak ditemukan pada baris pertama. Gunakan template resmi yang disediakan.`,
      };
    }
  }

  const rawRows: Array<{
    baris: number;
    tipe: string;
    nip: string;
    email: string;
    nama: string;
    unitKerja: string;
  }> = [];

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const tipe = cellToString(row.getCell(colIndex.tipe).value).toLowerCase();
    const nip = cellToString(row.getCell(colIndex.nip).value);
    const email = cellToString(row.getCell(colIndex.email).value).toLowerCase();
    const nama = cellToString(row.getCell(colIndex.nama).value);
    const unitKerja = colIndex.unit_kerja
      ? cellToString(row.getCell(colIndex.unit_kerja).value)
      : '';

    if (!tipe && !nip && !email && !nama && !unitKerja) return;
    rawRows.push({ baris: rowNumber, tipe, nip, email, nama, unitKerja });
  });

  if (rawRows.length === 0) {
    return { error: 'File Excel belum berisi baris data akun.' };
  }
  if (rawRows.length > 1000) {
    return { error: `Maksimal 1.000 baris per file (ditemukan ${rawRows.length} baris).` };
  }

  const existingUsers = await db
    .select({ nip: users.nip, email: users.email })
    .from(users);

  const existingNips = new Set(existingUsers.map((u) => u.nip).filter(Boolean) as string[]);
  const existingEmails = new Set(
    existingUsers.map((u) => u.email?.toLowerCase()).filter(Boolean) as string[]
  );

  const seenNipsInFile = new Set<string>();
  const seenEmailsInFile = new Set<string>();

  const validated: ValidatedImportRow[] = rawRows.map((r) => {
    const errors: string[] = [];
    let isConflict = false;

    if (r.tipe !== 'perorangan' && r.tipe !== 'unit') {
      errors.push('Kolom tipe wajib berisi "perorangan" atau "unit"');
    }

    if (r.tipe === 'perorangan') {
      if (!r.nip) {
        errors.push('NIP wajib diisi untuk tipe perorangan');
      } else if (!/^\d{18}$/.test(r.nip)) {
        errors.push('NIP harus tepat 18 digit angka');
      }
    } else if (r.nip && !/^\d{18}$/.test(r.nip)) {
      errors.push('NIP harus tepat 18 digit angka');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (r.tipe === 'unit') {
      if (!r.email) {
        errors.push('Email wajib diisi untuk tipe unit');
      } else if (!emailRegex.test(r.email)) {
        errors.push('Format email tidak valid');
      }
    } else if (r.email && !emailRegex.test(r.email)) {
      errors.push('Format email tidak valid');
    }

    if (!r.nama) {
      errors.push('Nama wajib diisi');
    } else if (r.nama.length > 150) {
      errors.push('Nama maksimal 150 karakter');
    }

    if (r.nip && /^\d{18}$/.test(r.nip)) {
      if (existingNips.has(r.nip)) {
        errors.push('Bentrok: NIP sudah terdaftar di sistem');
        isConflict = true;
      } else if (seenNipsInFile.has(r.nip)) {
        errors.push('Bentrok: NIP muncul lebih dari sekali di dalam file');
        isConflict = true;
      } else {
        seenNipsInFile.add(r.nip);
      }
    }

    if (r.email && emailRegex.test(r.email)) {
      if (existingEmails.has(r.email)) {
        errors.push('Bentrok: Email sudah terdaftar di sistem');
        isConflict = true;
      } else if (seenEmailsInFile.has(r.email)) {
        errors.push('Bentrok: Email muncul lebih dari sekali di dalam file');
        isConflict = true;
      } else {
        seenEmailsInFile.add(r.email);
      }
    }

    if (errors.length === 0) {
      return {
        ...r,
        valid: true,
        statusLabel: 'Valid',
        alasan: 'Siap disimpan',
      };
    }

    return {
      ...r,
      valid: false,
      statusLabel: isConflict ? 'Bentrok' : 'Bermasalah',
      alasan: errors.join('; '),
    };
  });

  return { rows: validated };
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const mode = req.nextUrl.searchParams.get('mode') || 'preview';

  if (mode === 'failed_xlsx') {
    let body: { rows?: ValidatedImportRow[] };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });
    }

    const failedRows = (body.rows || []).filter((r) => !r.valid);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Baris Gagal');
    ws.columns = [
      { header: 'baris_asal', key: 'baris', width: 12 },
      { header: 'tipe', key: 'tipe', width: 14 },
      { header: 'nip', key: 'nip', width: 22 },
      { header: 'email', key: 'email', width: 30 },
      { header: 'nama', key: 'nama', width: 28 },
      { header: 'unit_kerja', key: 'unitKerja', width: 24 },
      { header: 'alasan_dilewati', key: 'alasan', width: 48 },
    ];
    ws.getRow(1).font = { bold: true };
    failedRows.forEach((r) => ws.addRow(r));
    const out = await wb.xlsx.writeBuffer();
    return new NextResponse(new Uint8Array(out as ArrayBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="baris-gagal-impor-poltekimipas.xlsx"',
      },
    });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Unggah file menggunakan format multipart/form-data.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Pilih file .xlsx terlebih dahulu.' }, { status: 400 });
  }

  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    return NextResponse.json({ error: 'Hanya file dengan ekstensi .xlsx yang diizinkan.' }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const parsed = await parseAndValidateExcelBuffer(arrayBuffer);
  if (parsed.error || !parsed.rows) {
    return NextResponse.json({ error: parsed.error || 'Gagal membaca file.' }, { status: 400 });
  }

  if (mode === 'preview') {
    const validCount = parsed.rows.filter((r) => r.valid).length;
    return NextResponse.json({
      namaFile: file.name,
      totalBaris: parsed.rows.length,
      jumlahValid: validCount,
      jumlahGagal: parsed.rows.length - validCount,
      rows: parsed.rows,
    });
  }

  // Commit valid rows
  const defaultPass = await getDefaultPasswordPlaintext();
  if (!defaultPass) {
    return NextResponse.json(
      { error: 'Kata sandi default belum diatur di menu Pengaturan. Atur terlebih dahulu sebelum menyimpan hasil impor.' },
      { status: 400 }
    );
  }

  const quotas = await getDefaultQuotas();
  const validRows = parsed.rows.filter((r) => r.valid);
  const invalidRows = parsed.rows.filter((r) => !r.valid);
  const validUntil = new Date(Date.now() + 14 * 24 * 3600 * 1000);

  let savedCount = 0;
  for (const row of validRows) {
    const pwHash = await hashPassword(defaultPass);
    await db.insert(users).values({
      tipe: row.tipe as 'perorangan' | 'unit',
      nama: row.nama,
      nip: row.nip || null,
      email: row.email || null,
      unitKerja: row.unitKerja || null,
      peran: 'user',
      kuota: row.tipe === 'unit' ? quotas.unit : quotas.perorangan,
      status: 'aktif',
      passwordHash: pwHash,
      wajibGantiPassword: true,
      defaultBerlakuSampai: validUntil,
    });
    savedCount += 1;
  }

  const [batch] = await db
    .insert(importBatches)
    .values({
      adminId: ctx.user.id,
      namaFile: file.name,
      totalBaris: parsed.rows.length,
      berhasil: savedCount,
      dilewati: invalidRows.length,
      detailGagal: invalidRows.map((r) => ({
        baris: r.baris,
        alasan: r.alasan,
        nip: r.nip,
        email: r.email,
        nama: r.nama,
      })),
    })
    .returning();

  await recordAuditLog({
    aktorId: ctx.user.id,
    aksi: 'IMPOR_AKUN_MASSAL',
    target: file.name,
    detail: {
      batchId: batch.id,
      totalBaris: parsed.rows.length,
      berhasil: savedCount,
      dilewati: invalidRows.length,
    },
    ip: getClientIp(req),
  });

  await createNotification({
    userId: ctx.user.id,
    jenis: 'impor_selesai',
    pesan: `Impor akun dari file "${file.name}" selesai: ${savedCount} akun berhasil dibuat dan ${invalidRows.length} baris dilewati.`,
  });

  return NextResponse.json({
    ok: true,
    namaFile: file.name,
    totalBaris: parsed.rows.length,
    berhasil: savedCount,
    dilewati: invalidRows.length,
    failedRows: invalidRows,
  });
}
