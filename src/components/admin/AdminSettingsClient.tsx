'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle,
  WarningCircle,
  FloppyDisk,
  Plus,
  Trash,
  Lock,
} from '@phosphor-icons/react';

interface BlockedWordItem {
  id: string;
  kata: string;
  jenis: 'terlarang' | 'cadangan';
  bawaan: boolean;
}

interface BlockedDomainItem {
  id: string;
  domain: string;
  alasan: string | null;
}

export function AdminSettingsClient() {
  const [defaultPwConfigured, setDefaultPwConfigured] = useState(false);
  const [newDefaultPw, setNewDefaultPw] = useState('');
  const [kuotaPerorangan, setKuotaPerorangan] = useState('50');
  const [kuotaUnit, setKuotaUnit] = useState('300');
  const [words, setWords] = useState<BlockedWordItem[]>([]);
  const [domains, setDomains] = useState<BlockedDomainItem[]>([]);

  const [newWord, setNewWord] = useState('');
  const [newWordJenis, setNewWordJenis] = useState<'terlarang' | 'cadangan'>('terlarang');
  const [newDomain, setNewDomain] = useState('');
  const [newDomainAlasan, setNewDomainAlasan] = useState('');

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings');
      const data = await res.json();
      if (res.ok) {
        setDefaultPwConfigured(data.defaultPasswordConfigured);
        setKuotaPerorangan(String(data.kuotaPerorangan));
        setKuotaUnit(String(data.kuotaUnit));
        setWords(data.blockedWords || []);
        setDomains(data.blockedDomains || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function postSetting(payload: Record<string, unknown>, okMsg: string) {
    setFeedback(null);
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: data.error || 'Gagal menyimpan pengaturan.' });
      return false;
    }
    setFeedback({ kind: 'ok', msg: okMsg });
    await loadSettings();
    return true;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Pengaturan Sistem</h1>
        <p className="text-sm text-ink-secondary mt-0.5">
          Atur kata sandi default akun baru, kuota bawaan, daftar kata/slug cadangan, serta daftar domain terlarang.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm font-semibold ${
            feedback.kind === 'err'
              ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
              : 'border-[#166534] bg-[#F0FDF4] text-[#166534]'
          }`}
        >
          {feedback.kind === 'err' ? (
            <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white p-8 border border-slate-200/80 text-center text-sm font-semibold text-ink-secondary">
          Memuat pengaturan sistem...
        </div>
      ) : (
        <>
          {/* Default Password & Quotas */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-white p-6 border border-slate-200/80 space-y-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">Kata Sandi Default Akun Baru</h2>
                <p className="text-xs text-ink-secondary mt-1">
                  Dipakai saat pembuatan akun baru, impor Excel, dan reset sandi. Berlaku 14 hari sejak diatur. Status saat ini:{' '}
                  <strong className={defaultPwConfigured ? 'text-[#166534]' : 'text-[#B91C1C]'}>
                    {defaultPwConfigured ? 'Sudah Diatur' : 'Belum Diatur'}
                  </strong>
                </p>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await postSetting(
                    { action: 'set_default_password', defaultPassword: newDefaultPw },
                    'Kata sandi default baru berhasil dienkripsi dan disimpan.'
                  );
                  if (ok) setNewDefaultPw('');
                }}
                className="space-y-3"
              >
                <div>
                  <label htmlFor="set-def-pw" className="block text-xs font-bold text-ink-primary mb-1">
                    Kata sandi default baru
                  </label>
                  <input
                    id="set-def-pw"
                    type="password"
                    value={newDefaultPw}
                    onChange={(e) => setNewDefaultPw(e.target.value)}
                    placeholder="Min. 8 karakter (huruf & angka)"
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm hover:bg-brand-navy-hover"
                >
                  <FloppyDisk weight="bold" className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan Kata Sandi Default</span>
                </button>
              </form>
            </section>

            <section className="rounded-2xl bg-white p-6 border border-slate-200/80 space-y-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">Kuota Default Akun Baru</h2>
                <p className="text-xs text-ink-secondary mt-1">
                  Batas bawaan jumlah link aktif untuk akun perorangan (50) dan akun unit kerja (300).
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  postSetting(
                    {
                      action: 'set_quotas',
                      kuotaPerorangan: Number(kuotaPerorangan),
                      kuotaUnit: Number(kuotaUnit),
                    },
                    'Kuota default berhasil diperbarui.'
                  );
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="set-kp" className="block text-xs font-bold text-ink-primary mb-1">
                      Perorangan
                    </label>
                    <input
                      id="set-kp"
                      type="number"
                      min={1}
                      value={kuotaPerorangan}
                      onChange={(e) => setKuotaPerorangan(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-ku" className="block text-xs font-bold text-ink-primary mb-1">
                      Unit Kerja
                    </label>
                    <input
                      id="set-ku"
                      type="number"
                      min={1}
                      value={kuotaUnit}
                      onChange={(e) => setKuotaUnit(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm font-bold"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm hover:bg-brand-navy-hover"
                >
                  <FloppyDisk weight="bold" className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan Kuota Default</span>
                </button>
              </form>
            </section>
          </div>

          {/* Blocked Words & Reserved Slugs */}
          <section className="rounded-2xl bg-white p-6 border border-slate-200/80 space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink-primary">
                Daftar Kata Terlarang & Slug Cadangan
              </h2>
              <p className="text-xs text-ink-secondary mt-1">
                Slug kustom yang sama dengan slug cadangan atau mengandung kata terlarang otomatis ditolak.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await postSetting(
                  { action: 'add_word', kata: newWord, jenisKata: newWordJenis },
                  `Entri "${newWord}" ditambahkan.`
                );
                if (ok) setNewWord('');
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="flex-1">
                <label htmlFor="add-kata" className="sr-only">
                  Kata atau slug baru
                </label>
                <input
                  id="add-kata"
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="Ketik kata terlarang atau slug cadangan..."
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="jenis-kata" className="sr-only">
                  Jenis daftar
                </label>
                <select
                  id="jenis-kata"
                  value={newWordJenis}
                  onChange={(e) => setNewWordJenis(e.target.value as 'terlarang' | 'cadangan')}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold"
                >
                  <option value="terlarang">Kata Terlarang</option>
                  <option value="cadangan">Slug Cadangan</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm"
              >
                <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-1">
              {words.map((w) => (
                <span
                  key={w.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                    w.jenis === 'cadangan'
                      ? 'bg-surface-app border-slate-300 text-brand-navy'
                      : 'bg-[#FEF2F2] border-[#B91C1C]/40 text-[#B91C1C]'
                  }`}
                >
                  <span>{w.kata}</span>
                  {w.bawaan ? (
                    <Lock weight="fill" className="w-3.5 h-3.5 text-ink-secondary" aria-label="Bawaan sistem" />
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        postSetting({ action: 'delete_word', id: w.id }, `Kata "${w.kata}" dihapus.`)
                      }
                      aria-label={`Hapus ${w.kata}`}
                      className="p-0.5 rounded hover:bg-black/10"
                    >
                      <Trash weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </section>

          {/* Blocked Destination Domains */}
          <section className="rounded-2xl bg-white p-6 border border-slate-200/80 space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink-primary">Daftar Domain Tujuan Terlarang</h2>
              <p className="text-xs text-ink-secondary mt-1">
                URL tujuan yang mengarah ke domain atau subdomain berikut otomatis ditolak selain pemeriksaan Google Safe Browsing.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await postSetting(
                  { action: 'add_domain', domain: newDomain, alasan: newDomainAlasan },
                  `Domain "${newDomain}" berhasil masuk daftar blokir.`
                );
                if (ok) {
                  setNewDomain('');
                  setNewDomainAlasan('');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
            >
              <div className="sm:col-span-5">
                <label htmlFor="add-dom" className="sr-only">
                  Nama domain
                </label>
                <input
                  id="add-dom"
                  type="text"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="contoh-berbahaya.com"
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border font-mono text-sm"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="add-dom-reason" className="sr-only">
                  Alasan pemblokiran domain
                </label>
                <input
                  id="add-dom-reason"
                  type="text"
                  value={newDomainAlasan}
                  onChange={(e) => setNewDomainAlasan(e.target.value)}
                  placeholder="Catatan alasan (opsional)"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm"
                >
                  <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
                  <span>Blokir</span>
                </button>
              </div>
            </form>

            {domains.length === 0 ? (
              <p className="text-xs text-ink-secondary bg-surface-app rounded-xl p-4">
                Belum ada domain tambahan di daftar blokir manual (pemeriksaan domain pemendek publik & Google Safe Browsing tetap berjalan otomatis).
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {domains.map((d) => (
                  <li key={d.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <span className="font-mono font-bold text-[#B91C1C]">{d.domain}</span>
                      {d.alasan && (
                        <span className="text-xs text-ink-secondary ml-2">({d.alasan})</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        postSetting(
                          { action: 'delete_domain', id: d.id },
                          `Domain "${d.domain}" dihapus dari daftar terlarang.`
                        )
                      }
                      aria-label={`Hapus domain ${d.domain}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-ink-secondary hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      <Trash weight="bold" className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
