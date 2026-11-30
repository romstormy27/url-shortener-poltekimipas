import React from 'react';
import type { Metadata } from 'next';
import { getDefaultPasswordPlaintext, requirePageSuperAdmin } from '@/lib/auth';
import { ImportWizardClient } from '@/components/admin/ImportWizardClient';

export const metadata: Metadata = {
  title: 'Wizard Impor Akun Massal (.xlsx)',
};

export const dynamic = 'force-dynamic';

export default async function AdminImportPage() {
  await requirePageSuperAdmin();
  const defaultPw = await getDefaultPasswordPlaintext();

  return <ImportWizardClient defaultPasswordReady={Boolean(defaultPw)} />;
}
