import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';
import { PublicShell } from '@/components/public/PublicShell';
import { LoginForm } from '@/components/public/LoginForm';

export const metadata: Metadata = {
  title: 'Masuk Akun Resmi',
};

export const dynamic = 'force-dynamic';

export default async function MasukPage() {
  const ctx = await getSessionContext();
  let initialStep: 'credentials' | '2fa' = 'credentials';

  if (ctx) {
    const onboarding = getOnboardingRedirectPath(ctx);
    if (!onboarding) {
      redirect('/dashboard');
    }
    if (onboarding === '/akun/ganti-password-awal' || onboarding === '/akun/atur-2fa') {
      redirect(onboarding);
    }
    if (onboarding.includes('tahap=2fa')) {
      initialStep = '2fa';
    }
  }

  const turnstileMode =
    process.env.TURNSTILE_MODE === 'production' ? 'production' : 'development';
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '1x00000000000000000000AA';

  return (
    <PublicShell isLoggedIn={false}>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <Suspense fallback={<div className="text-center py-10 font-semibold">Memuat formulir masuk...</div>}>
          <LoginForm
            turnstileMode={turnstileMode}
            turnstileSiteKey={siteKey}
            initialStep={initialStep}
          />
        </Suspense>
      </section>
    </PublicShell>
  );
}
