import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-jetbrains',
  display: 'swap',
});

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
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans text-ink-primary antialiased min-h-dvh flex flex-col">
        <a href="#konten-utama" className="skip-link">
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
