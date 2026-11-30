import React from 'react';
import {
  CheckCircle,
  PauseCircle,
  ClockCountdown,
  Prohibit,
  Gauge,
} from '@phosphor-icons/react/dist/ssr';

export type EffectiveStatus =
  | 'aktif'
  | 'nonaktif'
  | 'kedaluwarsa'
  | 'batas_klik'
  | 'diblokir'
  | 'dihapus';

export function LinkStatusBadge({ status }: { status: EffectiveStatus }) {
  switch (status) {
    case 'aktif':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F0FDF4] border border-[#166534]/40 text-[#166534] text-xs font-bold">
          <CheckCircle weight="fill" className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Aktif</span>
        </span>
      );
    case 'nonaktif':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-400 text-ink-secondary text-xs font-bold">
          <PauseCircle weight="fill" className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Nonaktif</span>
        </span>
      );
    case 'kedaluwarsa':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF3C7] border border-[#92400E]/40 text-[#92400E] text-xs font-bold">
          <ClockCountdown weight="fill" className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Kedaluwarsa</span>
        </span>
      );
    case 'batas_klik':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF3C7] border border-[#92400E]/40 text-[#92400E] text-xs font-bold">
          <Gauge weight="fill" className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Batas Klik</span>
        </span>
      );
    case 'diblokir':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF2F2] border border-[#B91C1C]/40 text-[#B91C1C] text-xs font-bold">
          <Prohibit weight="fill" className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Diblokir</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-ink-secondary text-xs font-bold">
          Dihapus
        </span>
      );
  }
}
