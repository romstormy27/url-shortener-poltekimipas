'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  MagnifyingGlass,
  UserPlus,
  FileXls,
  LockOpen,
  Key,
  PencilSimple,
  Power,
  CheckCircle,
  WarningCircle,
  X,
} from '@phosphor-icons/react';

interface AdminUserRow {
  id: string;
  tipe: 'perorangan' | 'unit';
  nama: string;
  nip: string | null;
  email: string | null;
  unitKerja: string | null;
  peran: 'super_admin' | 'user';
  kuota: number;
  linkAktif: number;
  status: 'aktif' | 'nonaktif';
  wajibGantiPassword: boolean;
  totpEnabled: boolean;
  terkunci: boolean;
  alasanTerkunci: string | null;
  dibuatPada: string;
}

export function AdminUsersClient({
  defaultKuotaPerorangan,
  defaultKuotaUnit,
}: {
  defaultKuotaPerorangan: number;
  defaultKuotaUnit: number;
}) {
  const [items, setItems] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [tipeFilter, setTipeFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState('semua');

  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);

  const [formTipe, setFormTipe] = useState<'perorangan' | 'unit'>('perorangan');
  const [formNama, setFormNama] = useState('');
  const [formNip, setFormNip] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formUnitKerja, setFormUnitKerja] = useState('');
  const [formPeran, setFormPeran] = useState<'user' | 'super_admin'>('user');
  const [formKuota, setFormKuota] = useState(String(defaultKuotaPerorangan));
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        tipe: tipeFilter,
        status: statusFilter,
      });
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, tipeFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadUsers, 180);
    return () => clearTimeout(t);
  }, [loadUsers]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setModalMode(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function openCreateModal() {
    setEditingUser(null);
    setFormTipe('perorangan');
    setFormNama('');
    setFormNip('');
    setFormEmail('');
    setFormUnitKerja('');
    setFormPeran('user');
    setFormKuota(String(defaultKuotaPerorangan));
    setModalMode('create');
    setFeedback(null);
  }

  function openEditModal(u: AdminUserRow) {
    setEditingUser(u);
    setFormTipe(u.tipe);
    setFormNama(u.nama);
    setFormNip(u.nip || '');
    setFormEmail(u.email || '');
    setFormUnitKerja(u.unitKerja || '');
    setFormPeran(u.peran);
    setFormKuota(String(u.kuota));
    setModalMode('edit');
    setFeedback(null);
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const endpoint =
        modalMode === 'create' ? '/api/admin/users' : `/api/admin/users/${editingUser!.id}`;
      const method = modalMode === 'create' ? 'POST' : 'PATCH';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: modalMode === 'edit' ? 'edit' : undefined,
          tipe: formTipe,
          nama: formNama,
          nip: formNip || null,
          email: formEmail || null,
          unitKerja: formUnitKerja || null,
          peran: formPeran,
          kuota: Number(formKuota),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: data.error || 'Gagal menyimpan data akun.' });
        return;
      }
      setModalMode(null);
      setFeedback({
        kind: 'ok',
        msg:
          modalMode === 'create'
            ? 'Akun baru berhasil dibuat menggunakan kata sandi default (berlaku 14 hari).'
            : 'Perubahan data akun berhasil disimpan.',
      });
      await loadUsers();
    } catch {
      setFeedback({ kind: 'err', msg: 'Gagal menghubungi server.' });
    } finally {
      setSaving(false);
    }
  }

  async function runQuickAction(
    userId: string,
    action: 'reset_password' | 'unlock' | 'toggle_status',
    successMessage: string
  ) {
    setFeedback(null);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: data.error || 'Tindakan gagal diproses.' });
    } else {
      setFeedback({ kind: 'ok', msg: successMessage });
      await loadUsers();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary">Kelola Akun Pengguna</h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Buat akun pegawai atau unit kerja, atur kuota per akun, buka kunci login, atau reset kata sandi ke default.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm hover:bg-brand-navy-hover"
          >
            <UserPlus weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Buat Akun Baru</span>
          </button>

          <Link
            href="/admin/akun/impor"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-control-border bg-white text-ink-primary font-bold text-xs sm:text-sm hover:bg-surface-app"
          >
            <FileXls weight="bold" className="w-4 h-4 text-[#166534]" aria-hidden="true" />
            <span>Wizard Impor Excel</span>
          </Link>
        </div>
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

      {/* Search & Filters */}
      <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/80 grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="md:col-span-6">
          <label htmlFor="cari-akun" className="block text-xs font-bold text-ink-secondary mb-1">
            Cari nama, NIP, email, atau unit kerja
          </label>
          <div className="relative flex items-center">
            <MagnifyingGlass
              weight="bold"
              className="w-4 h-4 text-ink-secondary absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cari-akun"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ketik nama, NIP 18 digit, atau email..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-control-border text-sm"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="filter-tipe-akun" className="block text-xs font-bold text-ink-secondary mb-1">
            Tipe akun
          </label>
          <select
            id="filter-tipe-akun"
            value={tipeFilter}
            onChange={(e) => setTipeFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold"
          >
            <option value="semua">Semua Tipe</option>
            <option value="perorangan">Perorangan (NIP)</option>
            <option value="unit">Unit Kerja (Email)</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="filter-status-akun" className="block text-xs font-bold text-ink-secondary mb-1">
            Status akun
          </label>
          <select
            id="filter-status-akun"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm font-semibold text-ink-secondary">
            Memuat daftar akun...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-base font-bold text-ink-primary">Tidak ada akun yang cocok</p>
            <p className="text-xs text-ink-secondary">
              Ubah kata kunci pencarian atau tambahkan akun baru melalui tombol di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-app text-xs font-bold text-ink-secondary border-b border-slate-200">
                  <th className="py-3.5 px-4">Nama & Unit Kerja</th>
                  <th className="py-3.5 px-4">NIP / Email</th>
                  <th className="py-3.5 px-3">Tipe & Peran</th>
                  <th className="py-3.5 px-3">Kuota Aktif</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-app/50">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-ink-primary">{u.nama}</p>
                      <p className="text-xs text-ink-secondary">{u.unitKerja || '-'}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">
                      {u.nip && <span className="block font-semibold text-ink-primary">{u.nip}</span>}
                      {u.email && <span className="block text-ink-secondary">{u.email}</span>}
                    </td>
                    <td className="py-3.5 px-3 text-xs font-semibold">
                      <span className="block text-ink-primary capitalize">{u.tipe}</span>
                      {u.peran === 'super_admin' && (
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-brand-navy text-white text-[10px] font-bold">
                          Super Admin {u.totpEnabled ? '· 2FA' : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 font-bold text-brand-navy tabular-nums text-xs">
                      {u.linkAktif} / {u.kuota}
                    </td>
                    <td className="py-3.5 px-3 space-y-1">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-bold ${
                          u.status === 'aktif'
                            ? 'bg-[#F0FDF4] text-[#166534]'
                            : 'bg-slate-200 text-ink-secondary'
                        }`}
                      >
                        {u.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </span>
                      {u.terkunci && (
                        <span className="block text-[11px] font-bold text-[#B91C1C]">
                          Terkunci ({u.alasanTerkunci})
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {u.terkunci && (
                          <button
                            type="button"
                            onClick={() =>
                              runQuickAction(u.id, 'unlock', `Kunci akun ${u.nama} berhasil dibuka.`)
                            }
                            className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1 rounded-lg bg-[#FEF3C7] text-[#92400E] text-xs font-bold hover:opacity-90"
                          >
                            <LockOpen weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Buka Kunci</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1 rounded-lg border border-control-border text-xs font-bold text-ink-primary hover:bg-surface-app"
                        >
                          <PencilSimple weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            runQuickAction(
                              u.id,
                              'reset_password',
                              `Kata sandi ${u.nama} direset ke sandi default (berlaku 14 hari).`
                            )
                          }
                          className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1 rounded-lg border border-control-border text-xs font-bold text-ink-secondary hover:text-ink-primary hover:bg-surface-app"
                        >
                          <Key weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reset Sandi</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            runQuickAction(
                              u.id,
                              'toggle_status',
                              `Status akun ${u.nama} berhasil diperbarui.`
                            )
                          }
                          className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1 rounded-lg border border-control-border text-xs font-bold text-ink-secondary hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                        >
                          <Power weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{u.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Account Modal */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-modal-akun"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-primary/50"
        >
          <div className="bg-white rounded-2xl border-2 border-ink-primary max-w-lg w-full p-6 shadow-modal max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="judul-modal-akun" className="text-lg font-extrabold text-ink-primary">
                {modalMode === 'create' ? 'Buat Akun Pengguna Baru' : `Edit Akun: ${editingUser?.nama}`}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Tutup formulir akun"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl hover:bg-surface-app"
              >
                <X weight="bold" className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} noValidate className="space-y-4">
              {modalMode === 'create' && (
                <div>
                  <label htmlFor="m-tipe" className="block text-xs font-bold text-ink-primary mb-1">
                    Tipe akun
                  </label>
                  <select
                    id="m-tipe"
                    value={formTipe}
                    onChange={(e) => {
                      const val = e.target.value as 'perorangan' | 'unit';
                      setFormTipe(val);
                      setFormKuota(
                        String(val === 'unit' ? defaultKuotaUnit : defaultKuotaPerorangan)
                      );
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold"
                  >
                    <option value="perorangan">Perorangan (Pegawai dengan NIP)</option>
                    <option value="unit">Unit Kerja (Login dengan Email)</option>
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="m-nama" className="block text-xs font-bold text-ink-primary mb-1">
                  Nama lengkap / nama unit kerja
                </label>
                <input
                  id="m-nama"
                  type="text"
                  maxLength={150}
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="m-nip" className="block text-xs font-bold text-ink-primary mb-1">
                    NIP 18 digit {formTipe === 'perorangan' && <span className="text-[#B91C1C]">*</span>}
                  </label>
                  <input
                    id="m-nip"
                    type="text"
                    maxLength={18}
                    value={formNip}
                    onChange={(e) => setFormNip(e.target.value)}
                    placeholder="18 digit angka"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border font-mono text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="m-email" className="block text-xs font-bold text-ink-primary mb-1">
                    Alamat email {formTipe === 'unit' && <span className="text-[#B91C1C]">*</span>}
                  </label>
                  <input
                    id="m-email"
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="unit@poltekimipas.ac.id"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="m-unit" className="block text-xs font-bold text-ink-primary mb-1">
                  Unit kerja / bagian
                </label>
                <input
                  id="m-unit"
                  type="text"
                  value={formUnitKerja}
                  onChange={(e) => setFormUnitKerja(e.target.value)}
                  placeholder="Contoh: Bagian Kemahasiswaan"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="m-kuota" className="block text-xs font-bold text-ink-primary mb-1">
                    Kuota tautan aktif
                  </label>
                  <input
                    id="m-kuota"
                    type="number"
                    min={1}
                    value={formKuota}
                    onChange={(e) => setFormKuota(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border text-sm font-bold"
                  />
                </div>

                <div>
                  <label htmlFor="m-peran" className="block text-xs font-bold text-ink-primary mb-1">
                    Peran sistem
                  </label>
                  <select
                    id="m-peran"
                    value={formPeran}
                    onChange={(e) => setFormPeran(e.target.value as 'user' | 'super_admin')}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold"
                  >
                    <option value="user">User (Pegawai / Unit)</option>
                    <option value="super_admin">Super Admin (Unit TIK, Wajib 2FA)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-control-border text-sm font-semibold text-ink-secondary hover:bg-surface-app"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-hover"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
