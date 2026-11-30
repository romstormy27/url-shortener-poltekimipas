import React from 'react';
import type { Metadata } from 'next';
import { requirePageUser } from '@/lib/auth';
import { NotificationsClient } from '@/components/app/NotificationsClient';

export const metadata: Metadata = {
  title: 'Notifikasi',
};

export const dynamic = 'force-dynamic';

export default async function NotifikasiPage() {
  await requirePageUser();
  return <NotificationsClient />;
}
