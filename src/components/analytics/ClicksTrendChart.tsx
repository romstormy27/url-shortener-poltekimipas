'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ChartLineUp } from '@phosphor-icons/react';

export interface DailyClickPoint {
  tanggal: string;
  label: string;
  klik: number;
  unik: number;
}

interface ClicksTrendChartProps {
  title?: string;
  totalPeriodClicks: number;
  data: DailyClickPoint[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DailyClickPoint }>;
}

function DarkCalloutTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl bg-ink-primary text-white px-4 py-2.5 shadow-modal text-center">
      <p className="text-base font-extrabold tabular-nums">
        {point.klik.toLocaleString('id-ID')} Klik
      </p>
      <p className="text-[11px] font-medium text-slate-300 tabular-nums">
        {point.unik.toLocaleString('id-ID')} unik · {point.label} (WIB)
      </p>
    </div>
  );
}

export function ClicksTrendChart({
  title = 'Tren Klik Harian (WIB)',
  totalPeriodClicks,
  data,
}: ClicksTrendChartProps) {
  return (
    <section className="rounded-2xl bg-white p-5 sm:p-7 border border-slate-200/80 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
            <ChartLineUp weight="duotone" className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base sm:text-lg font-bold text-ink-primary">{title}</h2>
        </div>

        <span className="text-xl sm:text-2xl font-extrabold text-brand-navy tabular-nums">
          {totalPeriodClicks.toLocaleString('id-ID')}
        </span>
      </div>

      {data.length === 0 ? (
        <div className="h-60 flex items-center justify-center rounded-xl bg-surface-app text-sm font-semibold text-ink-secondary px-4 text-center">
          Belum ada data klik pada rentang tanggal yang dipilih.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="poltekimipasArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0E2A5C" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#0E2A5C" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#475569', fontSize: 12, fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#475569', fontSize: 12, fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<DarkCalloutTooltip />}
                cursor={{ stroke: '#0E2A5C', strokeWidth: 1.5 }}
              />
              <Area
                type="monotone"
                dataKey="klik"
                isAnimationActive={false}
                stroke="#0E2A5C"
                strokeWidth={3}
                fill="url(#poltekimipasArea)"
                activeDot={{ r: 6, fill: '#0E2A5C', stroke: '#FFFFFF', strokeWidth: 2.5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
