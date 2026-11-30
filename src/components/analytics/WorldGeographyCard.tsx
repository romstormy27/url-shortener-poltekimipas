'use client';

import React, { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { GlobeHemisphereEast } from '@phosphor-icons/react';
import { NUMERIC_TO_ALPHA2 } from '@/lib/countries';

export interface CountryStatItem {
  kode: string;
  nama: string;
  klik: number;
  unik: number;
}

interface WorldGeographyCardProps {
  title?: string;
  countries: CountryStatItem[];
}

export function WorldGeographyCard({
  title = 'Sebaran Negara Pengunjung',
  countries,
}: WorldGeographyCardProps) {
  const [selectedCode, setSelectedCode] = useState<string | null>(
    countries[0]?.kode ?? null
  );

  const statsMap = useMemo(() => {
    const map = new Map<string, CountryStatItem>();
    for (const c of countries) {
      map.set(c.kode.toUpperCase(), c);
    }
    return map;
  }, [countries]);

  const maxKlik = useMemo(
    () => Math.max(1, ...countries.map((c) => c.klik)),
    [countries]
  );

  const geoFeatures = useMemo(() => {
    const topo = worldAtlas as unknown as Parameters<typeof feature>[0];
    const objects = (worldAtlas as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects;
    const collection = feature(topo, objects.countries) as unknown as {
      features: Array<{ id?: string | number; properties?: { name?: string }; geometry: unknown }>;
    };
    const projection = geoNaturalEarth1().scale(102).translate([275, 148]);
    const pathGenerator = geoPath(projection);

    return collection.features
      .filter((f) => String(f.id) !== '010') // Exclude Antarctica for cleaner framing matching Referensi 1 & 2
      .map((f) => {
        const paddedId = String(f.id ?? '').padStart(3, '0');
        const alpha2 = NUMERIC_TO_ALPHA2[paddedId] || '';
        const d = pathGenerator(f as unknown as Parameters<typeof pathGenerator>[0]) || '';
        return {
          key: paddedId || Math.random().toString(),
          alpha2,
          d,
        };
      });
  }, []);

  const activeSelection = selectedCode ? statsMap.get(selectedCode) : countries[0];

  return (
    <section className="rounded-2xl bg-white p-5 sm:p-7 border border-slate-200/80">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
            <GlobeHemisphereEast weight="duotone" className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base sm:text-lg font-bold text-ink-primary">{title}</h2>
        </div>

        {activeSelection && (
          <div className="text-xs font-semibold bg-surface-app border border-slate-200 rounded-lg px-3 py-1.5 text-ink-primary tabular-nums">
            Sorotan: <strong className="text-brand-navy">{activeSelection.nama}</strong> ·{' '}
            {activeSelection.klik.toLocaleString('id-ID')} klik ({activeSelection.unik.toLocaleString('id-ID')} unik)
          </div>
        )}
      </div>

      {countries.length === 0 ? (
        <div className="rounded-xl bg-surface-app border border-slate-200 p-6 text-center space-y-1.5">
          <p className="text-sm font-bold text-ink-primary">
            Belum ada data negara pengunjung pada periode ini
          </p>
          <p className="text-xs text-ink-secondary max-w-md mx-auto">
            Saat tautan pendek dikunjungi, negara asal pengunjung diidentifikasi dari header jaringan tanpa menyimpan alamat IP pribadi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          {/* Left Country Table matching Referensi 1 & 2 */}
          <div className="xl:col-span-6 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-app text-xs font-bold text-ink-secondary">
                  <th className="py-2.5 px-3.5 rounded-l-xl">Negara</th>
                  <th className="py-2.5 px-3 text-right">Total Klik</th>
                  <th className="py-2.5 px-3.5 text-right rounded-r-xl">Pengunjung Unik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {countries.slice(0, 7).map((item) => {
                  const isSelected = activeSelection?.kode === item.kode;
                  return (
                    <tr
                      key={item.kode}
                      className={isSelected ? 'bg-brand-navy-tint/55' : 'hover:bg-surface-app/70'}
                    >
                      <td className="py-3 px-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCode(item.kode)}
                          className="inline-flex items-center gap-2.5 text-left font-semibold text-ink-primary min-h-[36px]"
                        >
                          <span className="inline-flex items-center justify-center w-8 h-6 rounded-md bg-brand-navy text-white font-mono text-[11px] font-bold shrink-0">
                            {item.kode}
                          </span>
                          <span>{item.nama}</span>
                        </button>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-ink-primary tabular-nums">
                        {item.klik.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-semibold text-ink-secondary tabular-nums">
                        {item.unik.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Right Choropleth World Map matching Referensi 1 & 2 */}
          <div className="xl:col-span-6 flex flex-col items-center">
            <svg
              viewBox="0 0 550 275"
              role="img"
              aria-label="Peta sebaran klik berdasarkan negara"
              className="w-full h-auto max-w-[540px]"
            >
              {geoFeatures.map((geo) => {
                const stat = geo.alpha2 ? statsMap.get(geo.alpha2) : undefined;
                const isSelected = Boolean(stat && activeSelection?.kode === stat.kode);

                let fill = '#EEF2F7';
                if (isSelected) {
                  fill = '#D4A72C';
                } else if (stat) {
                  const ratio = stat.klik / maxKlik;
                  fill = ratio > 0.5 ? '#0E2A5C' : '#2B5399';
                }

                return (
                  <path
                    key={geo.key}
                    d={geo.d}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="0.65"
                    onClick={stat ? () => setSelectedCode(stat.kode) : undefined}
                    className={stat ? 'cursor-pointer transition-colors hover:opacity-90' : ''}
                  >
                    {stat && (
                      <title>{`${stat.nama}: ${stat.klik.toLocaleString('id-ID')} klik`}</title>
                    )}
                  </path>
                );
              })}
            </svg>
            <div className="flex items-center gap-4 text-xs font-semibold text-ink-secondary mt-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-brand-navy inline-block" aria-hidden="true" />
                Negara dengan klik tercatat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-brand-gold border border-ink-primary/30 inline-block" aria-hidden="true" />
                Negara sedang dipilih
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
