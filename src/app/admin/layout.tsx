import React from 'react';
import { requirePageSuperAdmin } from '@/lib/auth';
import { getShellMetrics } from '@/lib/shell-data';
import { AppShell } from '@/components/app/AppShell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requirePageSuperAdmin();
  const { shellUser, activeLinksCount, unreadNotifications } = await getShellMetrics(ctx);

  return (
    <AppShell
      user={shellUser}
      activeLinksCount={activeLinksCount}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </AppShell>
  );
}
