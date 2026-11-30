'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { List, X, SignIn, Gauge } from '@phosphor-icons/react';

interface PublicShellProps {
  children: React.ReactNode;
  isLoggedIn?: boolean;
  hideNavLinks?: boolean;
}

export function PublicShell({ children, isLoggedIn = false, hideNavLinks = false }: PublicShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const campusUrl = process.env.NEXT_PUBLIC_CAMPUS_URL || 'https://poltekimipas.ac.id';

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    }
    if (mobileOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  return (
    <div className="min-h-dvh flex flex-col bg-white text-ink-primary">
      <header className="border-b-2 border-ink-primary bg-white sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group min-h-[44px]">
            <img
              src="/logo-poltekimipas.png"
              alt="Lambang Resmi Politeknik Imipas Indonesia"
              width={44}
              height={44}
              fetchPriority="high"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div className="leading-tight">
              <span className="block font-extrabold text-base sm:text-lg tracking-tight text-brand-navy">
                s.poltekimipas.ac.id
              </span>
              <span className="block text-xs font-medium text-ink-secondary">
                Politeknik Imipas Indonesia
              </span>
            </div>
          </Link>

          {!hideNavLinks && (
            <nav aria-label="Navigasi utama publik" className="hidden md:flex items-center gap-6">
              <a
                href="/#cek-link"
                className="text-sm font-semibold text-ink-primary hover:text-brand-navy py-2 px-1 transition-colors"
              >
                Cek Link
              </a>
              <a
                href="/#layanan"
                className="text-sm font-semibold text-ink-primary hover:text-brand-navy py-2 px-1 transition-colors"
              >
                Fungsi Layanan
              </a>
              <a
                href="/#privasi"
                className="text-sm font-semibold text-ink-primary hover:text-brand-navy py-2 px-1 transition-colors"
              >
                Privasi & Keamanan
              </a>
              {isLoggedIn ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover active:translate-y-0.5 transition-all"
                >
                  <Gauge weight="bold" className="w-4 h-4" aria-hidden="true" />
                  Buka Dashboard
                </Link>
              ) : (
                <Link
                  href="/masuk"
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border-2 border-ink-primary bg-white text-ink-primary font-bold text-sm hover:bg-brand-gold active:translate-y-0.5 transition-all"
                >
                  <SignIn weight="bold" className="w-4 h-4" aria-hidden="true" />
                  Masuk
                </Link>
              )}
            </nav>
          )}

          {!hideNavLinks && (
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="menu-publik-ponsel"
              className="md:hidden inline-flex items-center gap-2 min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl border-2 border-ink-primary bg-white text-ink-primary font-bold text-sm hover:bg-surface-app active:bg-slate-200"
            >
              {mobileOpen ? (
                <X weight="bold" className="w-5 h-5" aria-hidden="true" />
              ) : (
                <List weight="bold" className="w-5 h-5" aria-hidden="true" />
              )}
              <span>Menu</span>
            </button>
          )}
        </div>

        {!hideNavLinks && mobileOpen && (
          <nav
            id="menu-publik-ponsel"
            aria-label="Navigasi ponsel"
            className="md:hidden border-t-2 border-ink-primary bg-white px-4 py-4 space-y-2"
          >
            <a
              href="/#cek-link"
              onClick={() => setMobileOpen(false)}
              className="block min-h-[44px] px-3 py-2.5 rounded-lg font-semibold text-ink-primary hover:bg-surface-app"
            >
              Cek Link
            </a>
            <a
              href="/#layanan"
              onClick={() => setMobileOpen(false)}
              className="block min-h-[44px] px-3 py-2.5 rounded-lg font-semibold text-ink-primary hover:bg-surface-app"
            >
              Fungsi Layanan
            </a>
            <a
              href="/#privasi"
              onClick={() => setMobileOpen(false)}
              className="block min-h-[44px] px-3 py-2.5 rounded-lg font-semibold text-ink-primary hover:bg-surface-app"
            >
              Privasi & Keamanan
            </a>
            <div className="pt-2">
              <Link
                href={isLoggedIn ? '/dashboard' : '/masuk'}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 w-full min-h-[46px] px-4 py-2.5 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm"
              >
                {isLoggedIn ? 'Buka Dashboard' : 'Masuk Pegawai / Unit'}
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="konten-utama" tabIndex={-1} className="flex-1">
        {children}
      </main>

      <footer className="border-t-2 border-ink-primary bg-brand-navy text-white mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo-poltekimipas.png"
              alt=""
              width={40}
              height={40}
              className="w-10 h-10 object-contain bg-white rounded-lg p-1 shrink-0"
            />
            <div>
              <p className="font-bold text-base">Unit TIK Politeknik Imipas Indonesia</p>
              <p className="text-sm text-slate-200 mt-0.5">
                Layanan pemendek tautan resmi sivitas dan unit kerja kampus.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
            <a
              href="/#cek-link"
              className="min-h-[44px] inline-flex items-center px-2 underline decoration-brand-gold underline-offset-4 hover:text-brand-gold-soft"
            >
              Cek Tautan Pendek
            </a>
            <a
              href={campusUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center px-2 underline decoration-brand-gold underline-offset-4 hover:text-brand-gold-soft"
            >
              Situs Resmi Poltekimipas
            </a>
            <Link
              href="/masuk"
              className="min-h-[44px] inline-flex items-center px-2 underline decoration-brand-gold underline-offset-4 hover:text-brand-gold-soft"
            >
              Portal Pegawai & Unit
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
