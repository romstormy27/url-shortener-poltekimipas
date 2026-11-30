'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  DownloadSimple,
  UploadSimple,
  CheckCircle,
  WarningCircle,
  ArrowLeft,
  Check,
} from '@phosphor-icons/react';

interface PreviewRow {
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

export function ImportWizardClient({ defaultPasswordReady }: { defaultPasswordReady: boolean }) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [previewData, setPreviewData] = useState<{
    namaFile: string;
    totalBaris: number;
    jumlahValid: number;
    jumlahGagal: number;
    rows: PreviewRow[];
  } | null>(null);

  const [commitResult, setCommitResult] = useState<{
    namaFile: string;
    totalBaris: number;
    berhasil: number;
    dilewati: number;
    failedRows: PreviewRow[];
  } | null>(null);

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!selectedFile) {
      setError('Pilih file .xlsx terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await fetch('/api/admin/import?mode=preview', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memproses pratinjau file Excel.');
      } else {
        setPreviewData(data);
        setCommitResult(null);
      }
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    if (!selectedFile) return;
    setError(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await fetch('/api/admin/import?mode=commit', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan data impor.');
      } else {
        setCommitResult(data);
        setPreviewData(null);
      }
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadFailed(rows: PreviewRow[]) {
    const res = await fetch('/api/admin/import?mode=failed_xlsx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'daftar-baris-gagal-impor.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-5xl space-y-6">
      <Link
        href="/admin/akun"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-brand-navy min-h-[40px]"
      >
        <ArrowLeft weight="bold" className="w-4 h-4" aria-hidden="true" />
        <span>Kembali ke Daftar Akun</span>
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">
          Wizard Impor Akun Massal (.xlsx)
        </h1>
        <p className="text-sm text-ink-secondary mt-0.5">
          Periksa hasil validasi baris demi baris sebelum akun disimpan ke sistem. Akun lama tidak pernah ditimpa.
        </p>
      </div>

      {!defaultPasswordReady && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border-2 border-[#92400E] bg-[#FEF3C7] p-4 text-sm font-semibold text-[#92400E]"
        >
          <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Kata sandi default belum diatur. Buka menu{' '}
            <Link href="/admin/pengaturan" className="underline font-bold">
              Pengaturan Sistem
            </Link>{' '}
            terlebih dahulu sebelum melakukan konfirmasi penyimpanan impor.
          </span>
        </div>
      )}

      {/* Step 1 & Step 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white p-6 border border-slate-200/80 space-y-3">
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-navy-tint text-brand-navy text-xs font-bold">
            Tahap 1 · Unduh Template
          </span>
          <h2 className="text-lg font-bold text-ink-primary">Gunakan format kolom resmi</h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Template berisi kolom <code className="font-mono">tipe</code>, <code className="font-mono">nip</code>, <code className="font-mono">email</code>, <code className="font-mono">nama</code>, dan <code className="font-mono">unit_kerja</code> beserta 1 baris contoh dan lembar petunjuk.
          </p>
          <div className="pt-1">
            <a
              href="/api/admin/import/template"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-control-border bg-white text-ink-primary font-bold text-xs sm:text-sm hover:bg-surface-app"
            >
              <DownloadSimple weight="bold" className="w-4 h-4 text-brand-navy" aria-hidden="true" />
              <span>Unduh Template .xlsx</span>
            </a>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 border border-slate-200/80 space-y-3">
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-navy-tint text-brand-navy text-xs font-bold">
            Tahap 2 · Unggah & Pratinjau
          </span>
          <h2 className="text-lg font-bold text-ink-primary">Unggah berkas .xlsx (maks. 1.000 baris)</h2>
          <form onSubmit={handlePreview} className="space-y-3">
            <div>
              <label htmlFor="file-xlsx" className="block text-xs font-bold text-ink-secondary mb-1">
                Pilih file Excel (.xlsx)
              </label>
              <input
                id="file-xlsx"
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-ink-primary file:mr-3 file:min-h-[40px] file:px-4 file:py-2 file:rounded-xl file:border-0 file:bg-brand-navy-tint file:text-brand-navy file:font-bold"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !selectedFile}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm hover:bg-brand-navy-hover disabled:opacity-50"
            >
              <UploadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Memeriksa Baris...' : 'Tampilkan Pratinjau Validasi'}</span>
            </button>
          </form>
        </section>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-4 text-sm font-semibold text-[#B91C1C]"
        >
          <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Step 3: Preview Table */}
      {previewData && (
        <section className="rounded-2xl bg-white p-6 border border-slate-200/80 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-navy-tint text-brand-navy text-xs font-bold mb-1">
                Tahap 3 · Pratinjau Validasi ({previewData.namaFile})
              </span>
              <h2 className="text-lg font-bold text-ink-primary">
                {previewData.jumlahValid} baris valid siap disimpan · {previewData.jumlahGagal} baris bermasalah/bentrok
              </h2>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {previewData.jumlahGagal > 0 && (
                <button
                  type="button"
                  onClick={() => handleDownloadFailed(previewData.rows)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-control-border text-xs font-bold text-ink-primary hover:bg-surface-app"
                >
                  <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                  <span>Unduh Baris Bermasalah</span>
                </button>
              )}

              <button
                type="button"
                disabled={loading || previewData.jumlahValid === 0 || !defaultPasswordReady}
                onClick={handleCommit}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#166534] text-white font-bold text-xs sm:text-sm hover:opacity-95 disabled:opacity-50"
              >
                <Check weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Konfirmasi Simpan {previewData.jumlahValid} Akun Valid</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-surface-app font-bold text-ink-secondary border-b border-slate-200">
                  <th className="py-3 px-3">Baris</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Tipe</th>
                  <th className="py-3 px-3">NIP / Email</th>
                  <th className="py-3 px-3">Nama & Unit</th>
                  <th className="py-3 px-3">Keterangan Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {previewData.rows.map((r) => (
                  <tr
                    key={r.baris}
                    className={r.valid ? 'bg-[#F0FDF4]/60' : 'bg-[#FEF2F2]/70'}
                  >
                    <td className="py-2.5 px-3 font-mono font-bold">#{r.baris}</td>
                    <td className="py-2.5 px-3">
                      {r.valid ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F0FDF4] border border-[#166534] text-[#166534] text-xs font-bold">
                          <CheckCircle weight="fill" className="w-3.5 h-3.5" aria-hidden="true" />
                          Valid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] border border-[#B91C1C] text-[#B91C1C] text-xs font-bold">
                          <WarningCircle weight="fill" className="w-3.5 h-3.5" aria-hidden="true" />
                          {r.statusLabel}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{r.tipe || '-'}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">
                      {r.nip && <span className="block">{r.nip}</span>}
                      {r.email && <span className="block">{r.email}</span>}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="block font-bold text-ink-primary">{r.nama || '-'}</span>
                      <span className="block text-xs text-ink-secondary">{r.unitKerja || '-'}</span>
                    </td>
                    <td
                      className={`py-2.5 px-3 font-semibold ${
                        r.valid ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {r.alasan}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Step 4: Commit Summary */}
      {commitResult && (
        <section className="rounded-2xl bg-[#F0FDF4] border-2 border-[#166534] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle weight="fill" className="w-7 h-7 text-[#166534] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-extrabold text-ink-primary">
                Impor Akun Selesai ({commitResult.namaFile})
              </h2>
              <p className="text-sm text-ink-primary mt-1">
                <strong>{commitResult.berhasil} akun</strong> berhasil ditambahkan dengan kata sandi default (wajib diganti saat login pertama dalam 14 hari), dan{' '}
                <strong>{commitResult.dilewati} baris</strong> dilewati.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {commitResult.failedRows.length > 0 && (
              <button
                type="button"
                onClick={() => handleDownloadFailed(commitResult.failedRows)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border-2 border-ink-primary bg-white text-ink-primary font-bold text-xs sm:text-sm"
              >
                <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Unduh Daftar Baris Gagal (.xlsx)</span>
              </button>
            )}

            <Link
              href="/admin/akun"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm"
            >
              Lihat Daftar Akun
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
