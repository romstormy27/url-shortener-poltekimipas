'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  House,
  LinkSimple,
  PlusCircle,
  Bell,
  UserCircle,
  SignOut,
  UsersThree,
  FileXls,
  GlobeHemisphereWest,
  ClipboardText,
  GearSix,
  ShieldStar,
  SidebarSimple,
  List,
  X,
  Plus,
} from '@phosphor-icons/react';

export interface ShellUser {
  id: string;
  nama: string;
  tipe: 'perorangan' | 'unit';
  nip: string | null;
  email: string | null;
  unitKerja: string | null;
  peran: 'super_admin' | 'user';
  kuota: number;
}

interface AppShellProps {
  user: ShellUser;
  activeLinksCount: number;
  unreadNotifications: number;
  children: React.ReactNode;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PI';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({
  user,
  activeLinksCount,
  unreadNotifications,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const quotaFull = activeLinksCount >= user.kuota;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    }
    if (mobileDrawerOpen) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileDrawerOpen]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/masuk');
    router.refresh();
  }

  const userNav = [
    { href: '/dashboard', label: 'Ringkasan', icon: House, exact: true },
    { href: '/dashboard/link', label: 'Daftar Link', icon: LinkSimple, exact: false },
    { href: '/dashboard/notifikasi', label: 'Notifikasi', icon: Bell, badge: unreadNotifications, exact: true },
  ];

  const adminNav =
    user.peran === 'super_admin'
      ? [
          { href: '/admin', label: 'Ringkasan Admin', icon: ShieldStar, exact: true },
          { href: '/admin/akun', label: 'Kelola Akun', icon: UsersThree, exact: true },
          { href: '/admin/akun/impor', label: 'Impor Akun', icon: FileXls, exact: true },
          { href: '/admin/link', label: 'Semua Link', icon: GlobeHemisphereWest, exact: true },
          { href: '/admin/audit-log', label: 'Audit Log', icon: ClipboardText, exact: true },
          { href: '/admin/pengaturan', label: 'Pengaturan', icon: GearSix, exact: true },
        ]
      : [];

  function isRouteActive(href: string, exact?: boolean): boolean {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderNavItems(
    items: Array<{ href: string; label: string; icon: React.ElementType; badge?: number; exact?: boolean }>,
    onNavigate?: () => void
  ) {
    return items.map((item) => {
      const Icon = item.icon;
      const active = isRouteActive(item.href, item.exact);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? 'page' : undefined}
          aria-label={collapsed && !onNavigate ? item.label : undefined}
          title={collapsed && !onNavigate ? item.label : undefined}
          className={`relative flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-l-xl text-sm transition-colors ${
            active
              ? 'bg-brand-navy-tint text-brand-navy font-bold after:content-[""] after:absolute after:right-0 after:top-1.5 after:bottom-1.5 after:w-[3px] after:rounded-l-full after:bg-brand-navy'
              : 'text-ink-secondary font-medium hover:bg-surface-app hover:text-ink-primary'
          } ${collapsed && !onNavigate ? 'justify-center px-2' : ''}`}
        >
          <div className="relative shrink-0">
            <Icon weight={active ? 'fill' : 'regular'} className="w-5 h-5" aria-hidden="true" />
            {item.badge !== undefined && item.badge > 0 && collapsed && !onNavigate && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-bold flex items-center justify-center">
                {item.badge > 99 ? '99+' : item.badge}
              </span>
            )}
          </div>
          {(!collapsed || onNavigate) && (
            <span className="flex-1 truncate">{item.label}</span>
          )}
          {(!collapsed || onNavigate) && item.badge !== undefined && item.badge > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#B91C1C] text-white text-xs font-bold tabular-nums">
              {item.badge > 99 ? '99+' : item.badge}
            </span>
          )}
        </Link>
      );
    });
  }

  return (
    <div className="min-h-dvh flex bg-surface-app text-ink-primary">
      {/* Desktop Sidebar matching Referensi 1 */}
      <aside
        aria-label="Bilah navigasi ruang kerja"
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200/90 shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-20 px-4 flex items-center justify-between border-b border-slate-100 gap-2">
          <Link href="/dashboard" className="flex items-center gap-3 min-w-0">
            <img
              src="/logo-poltekimipas.png"
              alt="Logo Poltekimipas"
              width={38}
              height={38}
              className="w-9 h-9 object-contain shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-extrabold text-sm text-brand-navy truncate">
                  Url Shortener
                </span>
                <span className="block text-[11px] font-medium text-ink-secondary truncate">
                  Poltekimipas Indonesia
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Perluas bilah navigasi kiri' : 'Ringkas bilah navigasi kiri'}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-app hover:text-ink-primary"
          >
            <SidebarSimple weight="regular" className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-5 pl-3 space-y-6">
          <div>
            {!collapsed && (
              <p className="px-3.5 mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                Ruang Kerja
              </p>
            )}
            <div className="space-y-1">{renderNavItems(userNav)}</div>
          </div>

          {adminNav.length > 0 && (
            <div>
              {!collapsed && (
                <p className="px-3.5 mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  Panel Super Admin
                </p>
              )}
              <div className="space-y-1">{renderNavItems(adminNav)}</div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 py-4 pl-3 space-y-1">
          {renderNavItems([
            { href: '/dashboard/profil', label: 'Profil & Sandi', icon: UserCircle, exact: true },
          ])}
          <button
            type="button"
            onClick={handleLogout}
            aria-label={collapsed ? 'Keluar dari akun' : undefined}
            title={collapsed ? 'Keluar dari akun' : undefined}
            className={`w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-l-xl text-sm font-medium text-ink-secondary hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <SignOut weight="regular" className="w-5 h-5 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-ink-primary/45"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Menu navigasi ponsel"
            className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col z-10 shadow-modal"
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo-poltekimipas.png"
                  alt=""
                  width={34}
                  height={34}
                  className="w-8 h-8 object-contain"
                />
                <span className="font-extrabold text-sm text-brand-navy">s.poltekimipas.ac.id</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu navigasi"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-ink-primary hover:bg-surface-app"
              >
                <X weight="bold" className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 pl-3 space-y-5">
              <div>
                <p className="px-3.5 mb-1.5 text-xs font-bold text-ink-secondary">Ruang Kerja</p>
                <div className="space-y-1">
                  {renderNavItems(userNav, () => setMobileDrawerOpen(false))}
                </div>
              </div>

              {adminNav.length > 0 && (
                <div>
                  <p className="px-3.5 mb-1.5 text-xs font-bold text-ink-secondary">
                    Panel Super Admin
                  </p>
                  <div className="space-y-1">
                    {renderNavItems(adminNav, () => setMobileDrawerOpen(false))}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 p-3 space-y-1">
              {renderNavItems(
                [{ href: '/dashboard/profil', label: 'Profil & Sandi', icon: UserCircle, exact: true }],
                () => setMobileDrawerOpen(false)
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <SignOut weight="bold" className="w-5 h-5" aria-hidden="true" />
                <span>Keluar Akun</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar matching Referensi 1 */}
        <header className="h-16 sm:h-20 bg-white/95 border-b border-slate-200/80 px-4 sm:px-7 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-expanded={mobileDrawerOpen}
              className="lg:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-control-border bg-white text-ink-primary text-sm font-semibold hover:bg-surface-app"
            >
              <List weight="bold" className="w-5 h-5" aria-hidden="true" />
              <span>Menu</span>
            </button>

            <div className="hidden sm:flex items-center gap-2.5 bg-surface-app px-3.5 py-2 rounded-xl border border-slate-200/90 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-navy shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold text-ink-primary truncate max-w-[200px]">
                {user.unitKerja || (user.tipe === 'unit' ? 'Akun Unit Kerja' : 'Pegawai Poltekimipas')}
              </span>
              <span className="text-xs font-semibold text-ink-secondary tabular-nums border-l border-slate-300 pl-2.5">
                Kuota {activeLinksCount}/{user.kuota}
              </span>
            </div>

            {quotaFull ? (
              <button
                type="button"
                disabled
                title={`Kuota link aktif penuh (${activeLinksCount} dari ${user.kuota}).`}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-200 text-ink-secondary text-xs sm:text-sm font-bold opacity-80"
              >
                <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Kuota Penuh ({activeLinksCount}/{user.kuota})</span>
              </button>
            ) : (
              <Link
                href="/dashboard/link/buat"
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-brand-navy text-white text-xs sm:text-sm font-bold hover:bg-brand-navy-hover transition-colors"
              >
                <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Buat Link</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <Link
              href="/dashboard/notifikasi"
              aria-label={`Notifikasi (${unreadNotifications} belum dibaca)`}
              className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-surface-app text-ink-primary hover:border-control-border transition-colors"
            >
              <Bell weight="regular" className="w-5 h-5" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#B91C1C] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              href="/dashboard/profil"
              className="flex items-center gap-2.5 min-h-[44px] pl-1.5 pr-3 py-1 rounded-xl hover:bg-surface-app transition-colors"
            >
              <span
                aria-hidden="true"
                className="w-9 h-9 rounded-full bg-brand-navy text-white border-2 border-brand-gold font-bold text-xs flex items-center justify-center shrink-0"
              >
                {getInitials(user.nama)}
              </span>
              <div className="hidden md:block text-left leading-tight">
                <span className="block text-sm font-bold text-ink-primary max-w-[150px] truncate">
                  {user.nama}
                </span>
                <span className="block text-[11px] font-medium text-ink-secondary">
                  {user.peran === 'super_admin'
                    ? 'Super Admin'
                    : user.tipe === 'unit'
                    ? 'Akun Unit'
                    : 'Pegawai'}
                </span>
              </div>
            </Link>
          </div>
        </header>

        <main
          id="konten-utama"
          tabIndex={-1}
          className="flex-1 px-4 sm:px-7 pt-6 pb-24 lg:pb-10 max-w-[1360px] w-full mx-auto"
        >
          {children}
        </main>

        {/* Mobile Bottom Quick Nav (reserves pb-24 above so content is never covered per R-03) */}
        <nav
          aria-label="Navigasi cepat bawah layar ponsel"
          className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-30 px-2 py-1.5 grid grid-cols-4 gap-1"
        >
          <Link
            href="/dashboard"
            className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] font-semibold ${
              pathname === '/dashboard' ? 'text-brand-navy bg-brand-navy-tint font-bold' : 'text-ink-secondary'
            }`}
          >
            <House weight={pathname === '/dashboard' ? 'fill' : 'regular'} className="w-5 h-5" aria-hidden="true" />
            <span>Ringkasan</span>
          </Link>

          <Link
            href="/dashboard/link"
            className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] font-semibold ${
              pathname === '/dashboard/link' ? 'text-brand-navy bg-brand-navy-tint font-bold' : 'text-ink-secondary'
            }`}
          >
            <LinkSimple weight={pathname === '/dashboard/link' ? 'fill' : 'regular'} className="w-5 h-5" aria-hidden="true" />
            <span>Link Saya</span>
          </Link>

          {quotaFull ? (
            <span className="flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] font-semibold text-ink-secondary opacity-50">
              <PlusCircle weight="regular" className="w-5 h-5" aria-hidden="true" />
              <span>Penuh</span>
            </span>
          ) : (
            <Link
              href="/dashboard/link/buat"
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] font-semibold ${
                pathname === '/dashboard/link/buat'
                  ? 'text-brand-navy bg-brand-navy-tint font-bold'
                  : 'text-ink-secondary'
              }`}
            >
              <PlusCircle weight={pathname === '/dashboard/link/buat' ? 'fill' : 'regular'} className="w-5 h-5" aria-hidden="true" />
              <span>Buat Baru</span>
            </Link>
          )}

          <Link
            href="/dashboard/profil"
            className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] font-semibold ${
              pathname === '/dashboard/profil' ? 'text-brand-navy bg-brand-navy-tint font-bold' : 'text-ink-secondary'
            }`}
          >
            <UserCircle weight={pathname === '/dashboard/profil' ? 'fill' : 'regular'} className="w-5 h-5" aria-hidden="true" />
            <span>Profil</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
