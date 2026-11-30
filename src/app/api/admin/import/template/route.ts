import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Unit TIK Politeknik Imipas Indonesia';

  const sheet = workbook.addWorksheet('Impor Akun');
  sheet.columns = [
    { header: 'tipe', key: 'tipe', width: 16 },
    { header: 'nip', key: 'nip', width: 24 },
    { header: 'email', key: 'email', width: 32 },
    { header: 'nama', key: 'nama', width: 34 },
    { header: 'unit_kerja', key: 'unit_kerja', width: 30 },
  ];

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0E2A5C' },
  };

  sheet.addRow({
    tipe: 'perorangan',
    nip: '199204152018011002',
    email: 'contoh.pegawai@poltekimipas.ac.id',
    nama: 'Contoh Nama Pegawai (Ganti Baris Ini)',
    unit_kerja: 'Bagian Administrasi Akademik',
  });

  const guide = workbook.addWorksheet('Petunjuk Pengisian');
  guide.columns = [
    { header: 'Kolom', key: 'kolom', width: 18 },
    { header: 'Aturan Validasi', key: 'aturan', width: 72 },
  ];
  guide.getRow(1).font = { bold: true };
  guide.addRows([
    { kolom: 'tipe', aturan: 'Wajib diisi: "perorangan" atau "unit".' },
    { kolom: 'nip', aturan: 'Wajib untuk perorangan, tepat 18 digit angka (pastikan format teks agar angka akhir tidak berubah).' },
    { kolom: 'email', aturan: 'Wajib untuk unit, format email valid. Boleh diisi untuk perorangan.' },
    { kolom: 'nama', aturan: 'Wajib diisi, maksimal 150 karakter.' },
    { kolom: 'unit_kerja', aturan: 'Opsional, teks bebas nama bagian/jurusan/unit.' },
    { kolom: 'Batas baris', aturan: 'Maksimal 1.000 baris data per file .xlsx. Baris duplikat akan dilewati tanpa menimpa akun lama.' },
  ]);

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="template-impor-akun-poltekimipas.xlsx"',
    },
  });
}
