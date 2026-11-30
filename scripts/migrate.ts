import { pool } from '../src/db';
import { BUILTIN_RESERVED_SLUGS } from '../src/lib/slug-service';
import { encryptSecret } from '../src/lib/crypto';

export async function ensurePartitions(monthsAhead = 6, monthsBack = 25): Promise<void> {
  const client = await pool.connect();
  try {
    const now = new Date();
    for (let offset = -monthsBack; offset <= monthsAhead; offset += 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
      const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const partName = `clicks_${y}_${m}`;
      const fromIso = d.toISOString().slice(0, 10);
      const toIso = next.toISOString().slice(0, 10);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${partName}
        PARTITION OF clicks
        FOR VALUES FROM ('${fromIso} 00:00:00+00') TO ('${toIso} 00:00:00+00');
      `);
    }
    await client.query(`
      CREATE TABLE IF NOT EXISTS clicks_default PARTITION OF clicks DEFAULT;
    `);
  } finally {
    client.release();
  }
}

export async function runMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tipe VARCHAR(20) NOT NULL,
        nama VARCHAR(150) NOT NULL,
        nip VARCHAR(18),
        email VARCHAR(255),
        unit_kerja TEXT,
        peran VARCHAR(20) NOT NULL DEFAULT 'user',
        kuota INTEGER NOT NULL DEFAULT 50,
        status VARCHAR(20) NOT NULL DEFAULT 'aktif',
        password_hash TEXT NOT NULL,
        wajib_ganti_password BOOLEAN NOT NULL DEFAULT TRUE,
        default_berlaku_sampai TIMESTAMPTZ,
        gagal_login INTEGER NOT NULL DEFAULT 0,
        gagal_login_awal TIMESTAMPTZ,
        terkunci_sampai TIMESTAMPTZ,
        totp_secret_enc TEXT,
        totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        backup_codes_hashes JSONB DEFAULT '[]'::jsonb,
        dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        diubah_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS users_nip_unique ON users (nip) WHERE nip IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (LOWER(email)) WHERE email IS NOT NULL;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        token_hash VARCHAR(128) NOT NULL UNIQUE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tahap_2fa_selesai BOOLEAN NOT NULL DEFAULT TRUE,
        ip VARCHAR(64),
        user_agent TEXT,
        last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS links (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id),
        url_tujuan TEXT NOT NULL,
        judul VARCHAR(255),
        status VARCHAR(20) NOT NULL DEFAULT 'aktif',
        kedaluwarsa_pada TIMESTAMPTZ,
        batas_klik INTEGER,
        jumlah_klik INTEGER NOT NULL DEFAULT 0,
        diblokir_alasan TEXT,
        safe_browsing_status VARCHAR(24) NOT NULL DEFAULT 'aman',
        recheck_pada TIMESTAMPTZ,
        notifikasi_7h_terkirim BOOLEAN NOT NULL DEFAULT FALSE,
        notifikasi_1h_terkirim BOOLEAN NOT NULL DEFAULT FALSE,
        notifikasi_kedaluwarsa_terkirim BOOLEAN NOT NULL DEFAULT FALSE,
        dibuat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        diubah TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        dihapus_pada TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS links_user_idx ON links (user_id);
      CREATE INDEX IF NOT EXISTS links_status_idx ON links (status);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS slugs (
        slug VARCHAR(50) PRIMARY KEY,
        link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
        jenis VARCHAR(16) NOT NULL,
        pensiun BOOLEAN NOT NULL DEFAULT FALSE,
        dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS slugs_link_idx ON slugs (link_id);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS clicks (
        id BIGSERIAL NOT NULL,
        link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
        waktu TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        hash_pengunjung VARCHAR(64) NOT NULL,
        negara VARCHAR(4) NOT NULL DEFAULT 'ID',
        perangkat VARCHAR(24) NOT NULL DEFAULT 'Desktop',
        browser VARCHAR(64) NOT NULL DEFAULT 'Lainnya',
        os VARCHAR(64) NOT NULL DEFAULT 'Lainnya',
        referrer_domain VARCHAR(255) NOT NULL DEFAULT 'Langsung',
        PRIMARY KEY (id, waktu)
      ) PARTITION BY RANGE (waktu);
      CREATE INDEX IF NOT EXISTS clicks_link_waktu_idx ON clicks (link_id, waktu);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS clicks_monthly (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
        bulan VARCHAR(7) NOT NULL,
        total_klik INTEGER NOT NULL DEFAULT 0,
        pengunjung_unik INTEGER NOT NULL DEFAULT 0,
        UNIQUE (link_id, bulan)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        jenis VARCHAR(50) NOT NULL,
        pesan TEXT NOT NULL,
        link_id UUID REFERENCES links(id) ON DELETE SET NULL,
        dibaca BOOLEAN NOT NULL DEFAULT FALSE,
        dibuat TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS notifications_user_dibuat_idx ON notifications (user_id, dibuat DESC);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        aktor_id UUID REFERENCES users(id) ON DELETE SET NULL,
        aksi VARCHAR(80) NOT NULL,
        target VARCHAR(255),
        detail JSONB,
        ip VARCHAR(64),
        waktu TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS audit_logs_waktu_idx ON audit_logs (waktu DESC);
      CREATE INDEX IF NOT EXISTS audit_logs_aksi_idx ON audit_logs (aksi);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS settings (
        key VARCHAR(80) PRIMARY KEY,
        value TEXT NOT NULL,
        diubah_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS blocked_words (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        kata VARCHAR(100) NOT NULL UNIQUE,
        jenis VARCHAR(20) NOT NULL DEFAULT 'terlarang',
        bawaan BOOLEAN NOT NULL DEFAULT FALSE,
        dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS blocked_domains (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        domain VARCHAR(255) NOT NULL UNIQUE,
        alasan TEXT,
        dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS import_batches (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
        nama_file VARCHAR(255) NOT NULL,
        total_baris INTEGER NOT NULL,
        berhasil INTEGER NOT NULL,
        dilewati INTEGER NOT NULL,
        detail_gagal JSONB,
        dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    for (const reserved of BUILTIN_RESERVED_SLUGS) {
      await client.query(
        `INSERT INTO blocked_words (kata, jenis, bawaan)
         VALUES ($1, 'cadangan', TRUE)
         ON CONFLICT (kata) DO NOTHING;`,
        [reserved]
      );
    }

    const defaultWords = ['slot', 'gacor', 'judol', 'phishing', 'togel', 'casino'];
    for (const w of defaultWords) {
      await client.query(
        `INSERT INTO blocked_words (kata, jenis, bawaan)
         VALUES ($1, 'terlarang', FALSE)
         ON CONFLICT (kata) DO NOTHING;`,
        [w]
      );
    }

    await client.query(
      `INSERT INTO settings (key, value) VALUES
        ('kuota_perorangan', '50'),
        ('kuota_unit', '300')
       ON CONFLICT (key) DO NOTHING;`
    );

    // Seed initial default password from env if provided during bootstrap, never hardcoded in source.
    if (process.env.INITIAL_DEFAULT_PASSWORD) {
      await client.query(
        `INSERT INTO settings (key, value) VALUES ('default_password_enc', $1)
         ON CONFLICT (key) DO NOTHING;`,
        [encryptSecret(process.env.INITIAL_DEFAULT_PASSWORD)]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await ensurePartitions();
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Migrasi database dan partisi bulanan selesai.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migrasi gagal:', err);
      process.exit(1);
    });
}
