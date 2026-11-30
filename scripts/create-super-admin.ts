import { eq, sql } from 'drizzle-orm';
import { db, pool, users } from '../src/db';
import { hashPassword, setDefaultPasswordPlaintext } from '../src/lib/auth';
import { runMigrations } from './migrate';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

async function main() {
  await runMigrations();

  const email = getArg('--email')?.trim().toLowerCase();
  const nip = getArg('--nip')?.trim();
  const nama = getArg('--nama')?.trim() || 'Super Admin Unit TIK';
  const unitKerja = getArg('--unit')?.trim() || 'Unit TIK Poltekimipas';
  const password = getArg('--password');
  const defaultPassword = getArg('--default-password');

  if (defaultPassword) {
    if (defaultPassword.length < 8 || !/[a-zA-Z]/.test(defaultPassword) || !/\d/.test(defaultPassword)) {
      console.error('Gagal: --default-password wajib minimal 8 karakter serta mengandung huruf dan angka.');
      process.exit(1);
    }
    await setDefaultPasswordPlaintext(defaultPassword);
    console.log('Kata sandi default sistem berhasil disimpan terenkripsi di tabel settings.');
  }

  if (!password || (!email && !nip)) {
    console.log(`
Penggunaan CLI Pembuatan Super Admin (AUTH-09):
  npm run cli:create-admin -- \\
    --nama "Admin Utama TIK" \\
    --email "tik@poltekimipas.ac.id" \\
    --nip "199001012015031001" \\
    --password "<KataSandiAwalAdmin>" \\
    --default-password "<KataSandiDefaultAkunBaru>"

Catatan PRD: Disarankan membuat minimal 2 akun Super Admin sebagai cadangan akses 2FA.
`);
    if (!defaultPassword) process.exit(1);
    await pool.end();
    return;
  }

  if (nip && !/^\d{18}$/.test(nip)) {
    console.error('Gagal: --nip wajib tepat 18 digit angka.');
    process.exit(1);
  }

  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    console.error('Gagal: --password wajib minimal 8 karakter serta mengandung huruf dan angka.');
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
  const validUntil = new Date(Date.now() + 14 * 24 * 3600 * 1000);

  if (email) {
    const existing = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${email}`)
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(users)
        .set({
          nama,
          nip: nip || existing[0].nip,
          unitKerja,
          peran: 'super_admin',
          status: 'aktif',
          passwordHash,
          wajibGantiPassword: true,
          defaultBerlakuSampai: validUntil,
          gagalLogin: 0,
          terkunciSampai: null,
          diubahPada: new Date(),
        })
        .where(eq(users.id, existing[0].id));
      console.log(`Akun Super Admin diperbarui: ${nama} (${email}${nip ? ` / NIP ${nip}` : ''})`);
      await pool.end();
      return;
    }
  }

  await db.insert(users).values({
    tipe: nip ? 'perorangan' : 'unit',
    nama,
    nip: nip || null,
    email: email || null,
    unitKerja,
    peran: 'super_admin',
    kuota: 300,
    status: 'aktif',
    passwordHash,
    wajibGantiPassword: true,
    defaultBerlakuSampai: validUntil,
  });

  console.log(`Akun Super Admin berhasil dibuat: ${nama} (${email || nip}).`);
  console.log('Saat login pertama, akun wajib mengganti kata sandi dan mengaktifkan 2FA TOTP.');
  await pool.end();
}

main().catch((err) => {
  console.error('Gagal menjalankan CLI Super Admin:', err);
  process.exit(1);
});
