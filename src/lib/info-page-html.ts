export type InfoPageKind =
  | 'tidak_ditemukan'
  | 'kedaluwarsa'
  | 'dihapus'
  | 'nonaktif'
  | 'batas_klik'
  | 'diblokir'
  | 'rate_limit';

interface InfoContent {
  httpStatus: number;
  badge: string;
  title: string;
  description: string;
  tone: 'warning' | 'danger';
}

export const INFO_CONTENT_MAP: Record<InfoPageKind, InfoContent> = {
  tidak_ditemukan: {
    httpStatus: 404,
    badge: '404 · Tautan Tidak Terdaftar',
    title: 'Tautan pendek tidak ditemukan',
    description:
      'Alamat pendek yang Anda buka belum pernah dibuat di layanan resmi Politeknik Imipas Indonesia. Periksa kembali penulisan huruf dan angka pada poster, pesan, atau dokumen asal.',
    tone: 'warning',
  },
  kedaluwarsa: {
    httpStatus: 410,
    badge: '410 · Masa Berlaku Berakhir',
    title: 'Tautan ini telah melewati batas waktu',
    description:
      'Masa aktif tautan kegiatan atau formulir ini sudah berakhir sesuai jadwal yang ditetapkan oleh pembuat tautan di lingkungan Poltekimipas.',
    tone: 'warning',
  },
  dihapus: {
    httpStatus: 410,
    badge: '410 · Tautan Dihentikan Permanen',
    title: 'Tautan ini telah dihapus oleh pemiliknya',
    description:
      'Tautan pendek ini sudah dipensiunkan oleh pengelola terkait dan tidak dapat digunakan lagi.',
    tone: 'warning',
  },
  nonaktif: {
    httpStatus: 200,
    badge: 'Status · Sedang Dinonaktifkan',
    title: 'Tautan sedang dinonaktifkan sementara',
    description:
      'Pemilik tautan atau unit kerja terkait sedang menutup sementara akses ke tautan ini. Silakan hubungi penyelenggara kegiatan apabila Anda memerlukan informasi lebih lanjut.',
    tone: 'warning',
  },
  batas_klik: {
    httpStatus: 200,
    badge: 'Status · Kuota Kunjungan Penuh',
    title: 'Batas jumlah klik tautan telah tercapai',
    description:
      'Tautan ini memiliki batas maksimum kunjungan atau kuota peserta yang telah terpenuhi seluruhnya.',
    tone: 'warning',
  },
  diblokir: {
    httpStatus: 403,
    badge: 'Keamanan · Tautan Diblokir',
    title: 'Tautan ini diblokir demi keamanan pengunjung',
    description:
      'Unit TIK Politeknik Imipas Indonesia menonaktifkan tautan ini karena melanggar kebijakan keamanan atau terindikasi mengarah ke situs tidak aman.',
    tone: 'danger',
  },
  rate_limit: {
    httpStatus: 429,
    badge: '429 · Terlalu Banyak Permintaan',
    title: 'Permintaan Anda melampaui batas per menit',
    description:
      'Sistem membatasi frekuensi pembukaan tautan dari satu alamat jaringan untuk menjaga ketersediaan layanan. Tunggu sebentar lalu muat ulang halaman ini.',
    tone: 'warning',
  },
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderOfficialInfoHtml(kind: InfoPageKind, slug: string): { html: string; status: number } {
  const info = INFO_CONTENT_MAP[kind];
  const campusUrl = process.env.NEXT_PUBLIC_CAMPUS_URL || 'https://poltekimipas.ac.id';
  const badgeBg = info.tone === 'danger' ? '#FEF2F2' : '#F5DF99';
  const badgeText = info.tone === 'danger' ? '#B91C1C' : '#0E2A5C';
  const badgeBorder = info.tone === 'danger' ? '#B91C1C' : '#141A26';

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(info.title)} | s.poltekimipas.ac.id</title>
  <link rel="icon" href="/logo-poltekimipas.png">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #FFFFFF;
      color: #141A26;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
    }
    header {
      border-bottom: 2px solid #141A26;
      padding: 16px 24px;
    }
    .header-inner {
      max-width: 960px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .header-inner a {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      text-decoration: none;
      color: inherit;
      min-height: 44px;
    }
    main {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 20px;
    }
    .card {
      max-width: 580px;
      width: 100%;
      border: 2px solid #141A26;
      border-radius: 24px;
      padding: 32px;
      box-shadow: 0 5px 0 0 #0E2A5C;
      background: #FFFFFF;
    }
    .badge {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1.5px solid ${badgeBorder};
      background: ${badgeBg};
      color: ${badgeText};
      font-size: 13px;
      font-weight: 700;
      margin-bottom: 18px;
    }
    h1 {
      font-size: clamp(22px, 4vw, 30px);
      line-height: 1.2;
      font-weight: 800;
      margin-bottom: 14px;
    }
    .slug-pill {
      display: inline-block;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 14px;
      font-weight: 600;
      background: #F4F6FA;
      color: #0E2A5C;
      border: 1px solid #64748B;
      border-radius: 8px;
      padding: 4px 10px;
      margin-bottom: 16px;
      word-break: break-all;
    }
    p.desc {
      font-size: 16px;
      line-height: 1.6;
      color: #475569;
      margin-bottom: 28px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 46px;
      padding: 10px 20px;
      border-radius: 12px;
      border: 2px solid #141A26;
      font-weight: 700;
      font-size: 14px;
      text-decoration: none;
      cursor: pointer;
    }
    .btn-primary {
      background: #0E2A5C;
      color: #FFFFFF;
    }
    .btn-primary:hover { background: #091D42; }
    .btn-secondary {
      background: #D4A72C;
      color: #141A26;
    }
    .btn:focus-visible {
      outline: 2.5px solid #0E2A5C;
      outline-offset: 2px;
    }
    footer {
      border-top: 2px solid #141A26;
      background: #0E2A5C;
      color: #FFFFFF;
      padding: 20px 24px;
      text-align: center;
      font-size: 13px;
    }
  </style>
</head>
<body>
  <header>
    <div class="header-inner">
      <a href="/">
        <img src="/logo-poltekimipas.png" alt="Lambang Resmi Politeknik Imipas Indonesia" width="42" height="42">
        <div>
          <strong style="display:block;color:#0E2A5C;font-size:16px;">s.poltekimipas.ac.id</strong>
          <span style="font-size:12px;color:#475569;">Politeknik Imipas Indonesia</span>
        </div>
      </a>
    </div>
  </header>
  <main id="konten-utama">
    <article class="card">
      <span class="badge">${escapeHtml(info.badge)}</span>
      <h1>${escapeHtml(info.title)}</h1>
      ${slug ? `<div class="slug-pill">/${escapeHtml(slug)}</div>` : ''}
      <p class="desc">${escapeHtml(info.description)}</p>
      <div class="actions">
        <a href="/" class="btn btn-primary">Ke Beranda & Cek Link</a>
        <a href="${escapeHtml(campusUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Buka Situs Resmi Kampus</a>
      </div>
    </article>
  </main>
  <footer>
    Layanan Pemendek Tautan Resmi · Unit TIK Politeknik Imipas Indonesia
  </footer>
</body>
</html>`;

  return { html, status: info.httpStatus };
}
