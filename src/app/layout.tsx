import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Pemendek Tautan Resmi Poltekimipas (s.poltekimipas.ac.id)',
    template: '%s | s.poltekimipas.ac.id',
  },
  description:
    'Layanan pemendek tautan resmi Politeknik Imipas Indonesia untuk pegawai dan unit kerja kampus, dilengkapi QR berlogo resmi dan pemeriksaan keamanan tautan.',
  icons: {
    icon: '/logo-poltekimipas.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans text-ink-primary antialiased min-h-dvh flex flex-col">
        <a href="#konten-utama" className="skip-link">
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
