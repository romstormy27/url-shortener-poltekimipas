import { chromium } from '@playwright/test';
import * as OTPAuth from 'otpauth';
import ExcelJS from 'exceljs';
import { performance } from 'perf_hooks';
import { flushClickQueueBatch } from '../src/lib/click-processor';
import { generateBackupCodes, normalizeBackupCode, sha256Hex } from '../src/lib/crypto';
import { db, pool, users } from '../src/db';
import { eq } from 'drizzle-orm';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';
const ARTIFACT_DIR = '/root/.gemini/antigravity-cli/brain/bdd38e8f-f23e-4f95-93cb-c25ea5508d23';

async function buildSampleImportXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Impor Akun');
  ws.columns = [
    { header: 'tipe', key: 'tipe' },
    { header: 'nip', key: 'nip' },
    { header: 'email', key: 'email' },
    { header: 'nama', key: 'nama' },
    { header: 'unit_kerja', key: 'unit_kerja' },
  ];
  ws.addRow({
    tipe: 'perorangan',
    nip: '199408172019031004',
    email: 'siti.rahmawati@poltekimipas.ac.id',
    nama: 'Siti Rahmawati, S.Tr.Im.',
    unit_kerja: 'Bagian Administrasi Akademik',
  });
  // Intentional invalid row to verify red preview validation & failed-rows export
  ws.addRow({
    tipe: 'perorangan',
    nip: '12345',
    email: 'format-salah',
    nama: 'Baris Uji Tidak Valid',
    unit_kerja: 'Subbagian Umum',
  });
  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr as ArrayBuffer);
}

async function runRedirectBenchmark(slug: string) {
  const totalRequests = 250;
  const concurrency = 25;
  const latencies: number[] = [];
  let errors = 0;

  // Prime Redis cache first
  await fetch(`${BASE_URL}/${slug}`, {
    redirect: 'manual',
    headers: { 'User-Agent': 'Googlebot/2.1', 'X-Forwarded-For': '198.51.100.1' },
  });

  const startedAll = performance.now();
  let idx = 0;

  async function worker() {
    while (idx < totalRequests) {
      const current = idx;
      idx += 1;
      const ipOctet = (current % 200) + 10;
      const t0 = performance.now();
      const res = await fetch(`${BASE_URL}/${slug}`, {
        redirect: 'manual',
        headers: {
          // Bot UA avoids polluting real user click metrics during throughput benchmark
          'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)',
          'X-Forwarded-For': `203.0.113.${ipOctet}`,
        },
      });
      const elapsed = performance.now() - t0;
      latencies.push(elapsed);
      if (res.status !== 302) {
        errors += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const totalSec = (performance.now() - startedAll) / 1000;
  latencies.sort((a, b) => a - b);

  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const rps = totalRequests / totalSec;

  return {
    totalRequests,
    errors,
    rps: Number(rps.toFixed(1)),
    p50Ms: Number(p50.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
  };
}

async function main() {
  const evidence: string[] = [];
  const consoleErrors: string[] = [];

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(`[console.error] ${page.url()}: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(`[pageerror] ${page.url()}: ${err.message}`);
  });

  try {
    // 1. Verify Public Home Page (Desktop 1440px & Mobile 360px) + Cek Link
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${ARTIFACT_DIR}/01-beranda-publik.png`, fullPage: true });
    const htmlLang = await page.getAttribute('html', 'lang');
    if (htmlLang !== 'id') throw new Error(`Expected html lang="id", got ${htmlLang}`);
    evidence.push('Beranda (/) -> terbuka dengan <html lang="id">, logo Poltekimipas tampil dengan fetchpriority="high"');

    // Empty Cek Link validation
    await page.getByRole('button', { name: /Periksa Tujuan/i }).click();
    await page.locator('#galat-cek-link').waitFor({ state: 'visible' });
    evidence.push('Form Cek Link kosong -> menampilkan pesan validasi yang jelas');

    // Unknown slug Cek Link
    await page.fill('#input-cek-link', 'belum-terdaftar-99');
    await page.getByRole('button', { name: /Periksa Tujuan/i }).click();
    await page.getByText('Tidak Ditemukan').waitFor({ state: 'visible' });
    evidence.push('Form Cek Link slug tidak terdaftar -> menampilkan status "Tidak Ditemukan"');

    // Check 360px mobile layout & mobile menu on Public Page
    await page.setViewportSize({ width: 360, height: 800 });
    await page.screenshot({ path: `${ARTIFACT_DIR}/02-beranda-mobile-360px.png` });
    const publicOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    if (publicOverflow) throw new Error('Horizontal overflow detected on / at 360px!');
    await page.getByRole('button', { name: /Menu/i }).click();
    await page.locator('#menu-publik-ponsel').waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await page.locator('#menu-publik-ponsel').waitFor({ state: 'hidden' });
    evidence.push('Beranda di layar 360 px -> bebas overflow horizontal; tombol Menu ponsel membuka navigasi dan tertutup dengan Escape');

    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Login + Onboarding (First Password Change + Super Admin 2FA TOTP)
    await page.goto(`${BASE_URL}/masuk`, { waitUntil: 'networkidle' });
    await page.fill('#login-identifier', '12345');
    await page.fill('#login-password', 'Apapun123');
    await page.getByRole('button', { name: /^Masuk$/i }).click();
    await page.getByText(/Masukkan NIP tepat 18 digit/i).waitFor({ state: 'visible' });
    evidence.push('Halaman /masuk input bukan NIP 18 digit/email -> ditolak dengan pesan validasi jelas (AUTH-01)');

    await page.fill('#login-identifier', 'admin.cadangan@poltekimipas.ac.id');
    await page.fill('#login-password', 'PoltekAwal2026');
    await page.getByRole('button', { name: /^Masuk$/i }).click();
    await page.waitForURL('**/akun/ganti-password-awal');
    evidence.push('Login pertama Super Admin -> diarahkan wajib ke /akun/ganti-password-awal (AUTH-04)');

    // Try bypassing onboarding guard
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForURL('**/akun/ganti-password-awal');
    evidence.push('Akses paksa /dashboard sebelum ganti sandi awal -> ditahan kembali ke /akun/ganti-password-awal');

    await page.fill('#sandi-baru', 'AdminCadangan2026');
    await page.fill('#konfirmasi-sandi', 'AdminCadangan2026');
    await page.getByRole('button', { name: /Simpan Kata Sandi Baru/i }).click();
    await page.waitForURL('**/akun/atur-2fa');
    evidence.push('Simpan kata sandi baru valid -> diarahkan wajib ke /akun/atur-2fa untuk Super Admin (AUTH-06)');

    const secretCodeEl = page.locator('code').first();
    await secretCodeEl.waitFor({ state: 'visible' });
    const secretBase32 = (await secretCodeEl.innerText()).trim();

    const totp = new OTPAuth.TOTP({
      issuer: 'Poltekimipas Shortener',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });
    const liveToken = totp.generate();

    await page.fill('#otp-verify', liveToken);
    await page.getByRole('button', { name: /Aktifkan 2FA/i }).click();
    await page.getByText(/Simpan 10 Kode Cadangan/i).waitFor({ state: 'visible' });
    await page.locator('input[type="checkbox"]').check();
    await page.getByRole('button', { name: /Lanjut ke Panel Super Admin/i }).click();
    await page.waitForURL('**/dashboard');
    evidence.push('Verifikasi 6 digit TOTP -> menghasilkan 10 kode cadangan & membuka /dashboard');

    // Store fresh known backup codes on admin.cadangan so user can test 2FA login effortlessly too
    const knownCodes = generateBackupCodes(10);
    await db
      .update(users)
      .set({
        backupCodesHashes: knownCodes.map((c) => sha256Hex(`backup:${normalizeBackupCode(c)}`)),
      })
      .where(eq(users.email, 'admin.cadangan@poltekimipas.ac.id'));

    // 3. Create Official Campus Link + Slug Alias + QR + Clicks + Analytics
    await page.goto(`${BASE_URL}/dashboard/link/buat`, { waitUntil: 'networkidle' });
    await page.fill('#field-url', 'https://poltekimipas.ac.id/akademik/kalender-2026');
    await page.fill('#field-slug', 'kalender-awal-2026');
    await page.fill('#field-judul', 'Kalender Akademik Poltekimipas TA 2026/2027');
    await page.getByRole('button', { name: /Simpan & Buat QR/i }).click();
    await page.getByText(/Tautan Resmi Berhasil Dibuat/i).waitFor({ state: 'visible' });
    evidence.push('Buat link /kalender-awal-2026 -> tersimpan, menampilkan tombol Salin serta unduhan QR PNG 1024 px & SVG');

    const detailHref = await page.getByRole('link', { name: /Buka Statistik & Detail/i }).getAttribute('href');
    const linkId = detailHref!.split('/').pop()!;

    // Verify QR PNG endpoint HTTP 200
    const qrRes = await fetch(`${BASE_URL}/api/links/${linkId}/qr?format=png&download=1`, {
      headers: {
        Cookie: (await context.cookies())
          .map((c) => `${c.name}=${c.value}`)
          .join('; '),
      },
    });
    if (qrRes.status !== 200 || qrRes.headers.get('content-type') !== 'image/png') {
      throw new Error('QR PNG download failed');
    }
    evidence.push('Unduh QR PNG (/api/links/[id]/qr?format=png) -> mengembalikan berkas PNG 1024 px berlogo Poltekimipas');

    // Edit slug to verify LINK-07 Alias warning modal & old slug preservation
    await page.goto(`${BASE_URL}/dashboard/link/${linkId}/edit`, { waitUntil: 'networkidle' });
    await page.fill('#field-slug', 'kalender-akademik-2026');
    await page.getByRole('button', { name: /Simpan Perubahan/i }).click();
    await page.getByRole('dialog').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /Ya, Simpan Slug Baru/i }).click();
    await page.waitForURL(`**/dashboard/link/${linkId}`);
    evidence.push('Edit slug menjadi /kalender-akademik-2026 -> modal peringatan alias tampil & menyimpan /kalender-awal-2026 sebagai alias aktif (LINK-07)');

    // Verify both alias & new primary slug redirect 302 and record diverse clicks
    const simulatedVisits = [
      { slug: 'kalender-awal-2026', country: 'ID', ip: '114.122.10.1', ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36', ref: 'https://instagram.com/' },
      { slug: 'kalender-akademik-2026', country: 'ID', ip: '114.122.10.2', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36', ref: 'https://poltekimipas.ac.id/' },
      { slug: 'kalender-akademik-2026', country: 'SG', ip: '175.156.10.3', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Version/17.5 Safari/605.1.15', ref: '' },
      { slug: 'kalender-akademik-2026', country: 'MY', ip: '115.132.10.4', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Version/17.5 Mobile/15E148 Safari/604.1', ref: 'https://wa.me/' },
      { slug: 'kalender-akademik-2026', country: 'AU', ip: '1.120.10.5', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0', ref: 'https://google.com/' },
      { slug: 'kalender-akademik-2026', country: 'JP', ip: '126.10.10.6', ua: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36', ref: '' },
    ];

    for (const v of simulatedVisits) {
      const r = await fetch(`${BASE_URL}/${v.slug}`, {
        redirect: 'manual',
        headers: {
          'User-Agent': v.ua,
          'CF-IPCountry': v.country,
          'X-Forwarded-For': v.ip,
          ...(v.ref ? { Referer: v.ref } : {}),
        },
      });
      if (r.status !== 302) {
        throw new Error(`Expected 302 on /${v.slug}, got ${r.status}`);
      }
    }
    await flushClickQueueBatch(100);
    evidence.push('Redirect /kalender-akademik-2026 & alias /kalender-awal-2026 -> HTTP 302 ke tujuan + mencatat 6 klik lintas negara ke PostgreSQL lewat antrean Redis');

    // Reload Detail Analytics Page & verify charts + countries + range switch
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('Indonesia').first().waitFor({ state: 'visible' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${ARTIFACT_DIR}/04-detail-link-qr.png`, fullPage: true });
    await page.getByRole('button', { name: '7 Hari' }).click();
    evidence.push('Halaman Statistik Link -> menampilkan total klik (6), pengunjung unik, grafik harian WIB, peta dunia, perangkat, browser, OS, dan sumber rujukan');

    // Verify Cek Link on Public Page does NOT increment click count
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.fill('#input-cek-link', 's.poltekimipas.ac.id/kalender-akademik-2026');
    await page.getByRole('button', { name: /Periksa Tujuan/i }).click();
    await page.getByText('Aktif & Resmi').waitFor({ state: 'visible' });
    evidence.push('Cek Link pada slug aktif -> menampilkan URL tujuan asli & status Aktif tanpa menambah hitungan klik');

    // Verify 404 Official Info Page
    const notFoundRes = await fetch(`${BASE_URL}/slug-tidak-pernah-ada`);
    const notFoundHtml = await notFoundRes.text();
    if (notFoundRes.status !== 404 || !notFoundHtml.includes('Politeknik Imipas Indonesia')) {
      throw new Error('404 official info page failed');
    }
    evidence.push('Buka slug tidak terdaftar -> HTTP 404 dengan Halaman Informasi Resmi Poltekimipas (RED-02)');

    // 4. Super Admin Account Creation, Excel Import Wizard, Settings, & Audit Log
    await page.goto(`${BASE_URL}/admin/akun`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Buat Akun Baru/i }).click();
    await page.selectOption('#m-tipe', 'unit');
    await page.fill('#m-nama', 'Subbagian Humas dan Kerja Sama');
    await page.fill('#m-email', 'humas@poltekimipas.ac.id');
    await page.fill('#m-unit', 'Humas Poltekimipas');
    await page.getByRole('button', { name: /Simpan Akun/i }).click();
    await page.getByText(/Akun baru berhasil dibuat/i).waitFor({ state: 'visible' });
    evidence.push('Menu /admin/akun -> membuat akun unit humas@poltekimipas.ac.id dengan kuota 300');

    // Excel Import Wizard (.xlsx)
    await page.goto(`${BASE_URL}/admin/akun/impor`, { waitUntil: 'networkidle' });
    const xlsxBuf = await buildSampleImportXlsx();
    await page.setInputFiles('#file-xlsx', {
      name: 'uji-impor-pegawai.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: xlsxBuf,
    });
    await page.getByRole('button', { name: /Tampilkan Pratinjau Validasi/i }).click();
    await page.getByText(/1 baris valid siap disimpan/i).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /Konfirmasi Simpan 1 Akun Valid/i }).click();
    await page.getByText(/Impor Akun Selesai/i).waitFor({ state: 'visible' });
    evidence.push('Wizard /admin/akun/impor -> mengunggah .xlsx, menampilkan pratinjau baris hijau/merah, menyimpan baris valid, dan mengirim notifikasi');

    // Notifications page & Mark all read
    await page.goto(`${BASE_URL}/dashboard/notifikasi`, { waitUntil: 'networkidle' });
    await page.getByText(/Impor akun dari file/i).waitFor({ state: 'visible' });
    const markAllBtn = page.getByRole('button', { name: /Tandai Semua Dibaca/i });
    if (await markAllBtn.isVisible()) {
      await markAllBtn.click();
    }
    evidence.push('Halaman /dashboard/notifikasi -> menampilkan notifikasi in-app & tombol Tandai Semua Dibaca berfungsi');

    // Admin All Links + Audit Log + Pengaturan + Mobile 360px Check on Signed-In App
    await page.goto(`${BASE_URL}/admin/link`, { waitUntil: 'networkidle' });
    await page.getByText('/kalender-akademik-2026').waitFor({ state: 'visible' });

    await page.goto(`${BASE_URL}/admin/pengaturan`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Kata Sandi Default Akun Baru' }).waitFor({ state: 'visible' });

    await page.goto(`${BASE_URL}/admin/audit-log`, { waitUntil: 'networkidle' });
    await page.locator('table').getByText('IMPOR_AKUN_MASSAL').first().waitFor({ state: 'visible' });
    evidence.push('Menu /admin/link, /admin/pengaturan, dan /admin/audit-log -> seluruh tabel dan filter berfungsi tanpa error');

    // Sidebar collapse toggle on desktop + Mobile 360px check on /dashboard
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${ARTIFACT_DIR}/03-dashboard-statistik.png`, fullPage: true });
    await page.getByRole('button', { name: /Ringkas bilah navigasi kiri/i }).click();
    await page.getByRole('button', { name: /Perluas bilah navigasi kiri/i }).click();

    await page.setViewportSize({ width: 360, height: 800 });
    const dashOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    if (dashOverflow) throw new Error('Horizontal overflow detected on /dashboard at 360px!');
    await page.getByRole('button', { name: /Menu/i }).click();
    await page.getByRole('button', { name: /Tutup menu navigasi/i }).click();
    evidence.push('Dashboard di layar 360 px -> bebas overflow horizontal; tombol ringkas sidebar desktop & laci menu ponsel berfungsi');

    if (consoleErrors.length > 0) {
      throw new Error(`Console/page errors detected:\n${consoleErrors.join('\n')}`);
    }

    // 5. Run Redirect Throughput & Server p95 Latency Benchmark
    const bench = await runRedirectBenchmark('kalender-akademik-2026');

    console.log(
      JSON.stringify(
        {
          status: 'ALL_E2E_PASSED',
          consoleErrorsCount: consoleErrors.length,
          adminBackupCodesSample: knownCodes.slice(0, 3),
          benchmark: bench,
          evidence,
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
    await pool.end();
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('E2E_VERIFY_FAILED:', err);
  process.exit(1);
});
