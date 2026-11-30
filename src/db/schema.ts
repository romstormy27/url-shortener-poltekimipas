import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  bigserial,
  primaryKey,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tipe: varchar('tipe', { length: 20 }).notNull().$type<'perorangan' | 'unit'>(),
    nama: varchar('nama', { length: 150 }).notNull(),
    nip: varchar('nip', { length: 18 }),
    email: varchar('email', { length: 255 }),
    unitKerja: text('unit_kerja'),
    peran: varchar('peran', { length: 20 }).notNull().default('user').$type<'super_admin' | 'user'>(),
    kuota: integer('kuota').notNull().default(50),
    status: varchar('status', { length: 20 }).notNull().default('aktif').$type<'aktif' | 'nonaktif'>(),
    passwordHash: text('password_hash').notNull(),
    wajibGantiPassword: boolean('wajib_ganti_password').notNull().default(true),
    defaultBerlakuSampai: timestamp('default_berlaku_sampai', { withTimezone: true }),
    gagalLogin: integer('gagal_login').notNull().default(0),
    gagalLoginAwal: timestamp('gagal_login_awal', { withTimezone: true }),
    terkunciSampai: timestamp('terkunci_sampai', { withTimezone: true }),
    totpSecretEnc: text('totp_secret_enc'),
    totpEnabled: boolean('totp_enabled').notNull().default(false),
    backupCodesHashes: jsonb('backup_codes_hashes').$type<string[]>().default([]),
    dibuatPada: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    diubahPada: timestamp('diubah_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nipUnique: uniqueIndex('users_nip_unique').on(table.nip),
    emailUnique: uniqueIndex('users_email_unique').on(table.email),
  })
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tahap2faSelesai: boolean('tahap_2fa_selesai').notNull().default(true),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    dibuatPada: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    tokenHashUnique: uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    userIdx: index('sessions_user_idx').on(table.userId),
  })
);

export const links = pgTable(
  'links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    urlTujuan: text('url_tujuan').notNull(),
    judul: varchar('judul', { length: 255 }),
    status: varchar('status', { length: 20 })
      .notNull()
      .default('aktif')
      .$type<'aktif' | 'nonaktif' | 'diblokir' | 'dihapus'>(),
    kedaluwarsaPada: timestamp('kedaluwarsa_pada', { withTimezone: true }),
    batasKlik: integer('batas_klik'),
    jumlahKlik: integer('jumlah_klik').notNull().default(0),
    diblokirAlasan: text('diblokir_alasan'),
    safeBrowsingStatus: varchar('safe_browsing_status', { length: 24 })
      .notNull()
      .default('aman')
      .$type<'aman' | 'pending_recheck' | 'berbahaya'>(),
    recheckPada: timestamp('recheck_pada', { withTimezone: true }),
    notifikasi7hTerkirim: boolean('notifikasi_7h_terkirim').notNull().default(false),
    notifikasi1hTerkirim: boolean('notifikasi_1h_terkirim').notNull().default(false),
    notifikasiKedaluwarsaTerkirim: boolean('notifikasi_kedaluwarsa_terkirim').notNull().default(false),
    dibuat: timestamp('dibuat', { withTimezone: true }).notNull().defaultNow(),
    diubah: timestamp('diubah', { withTimezone: true }).notNull().defaultNow(),
    dihapusPada: timestamp('dihapus_pada', { withTimezone: true }),
  },
  (table) => ({
    userIdx: index('links_user_idx').on(table.userId),
    statusIdx: index('links_status_idx').on(table.status),
  })
);

export const slugs = pgTable(
  'slugs',
  {
    slug: varchar('slug', { length: 50 }).primaryKey(),
    linkId: uuid('link_id')
      .notNull()
      .references(() => links.id, { onDelete: 'cascade' }),
    jenis: varchar('jenis', { length: 16 }).notNull().$type<'utama' | 'alias'>(),
    pensiun: boolean('pensiun').notNull().default(false),
    dibuatPada: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    linkIdx: index('slugs_link_idx').on(table.linkId),
  })
);

// Partitioned declaratively by month on `waktu` in migration SQL.
export const clicks = pgTable(
  'clicks',
  {
    id: bigserial('id', { mode: 'number' }).notNull(),
    linkId: uuid('link_id').notNull(),
    waktu: timestamp('waktu', { withTimezone: true }).notNull().defaultNow(),
    hashPengunjung: varchar('hash_pengunjung', { length: 64 }).notNull(),
    negara: varchar('negara', { length: 4 }).notNull().default('ID'),
    perangkat: varchar('perangkat', { length: 24 }).notNull().default('Desktop'),
    browser: varchar('browser', { length: 64 }).notNull().default('Lainnya'),
    os: varchar('os', { length: 64 }).notNull().default('Lainnya'),
    referrerDomain: varchar('referrer_domain', { length: 255 }).notNull().default('Langsung'),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.id, table.waktu] }),
    linkWaktuIdx: index('clicks_link_waktu_idx').on(table.linkId, table.waktu),
  })
);

export const clicksMonthly = pgTable(
  'clicks_monthly',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    linkId: uuid('link_id')
      .notNull()
      .references(() => links.id, { onDelete: 'cascade' }),
    bulan: varchar('bulan', { length: 7 }).notNull(),
    totalKlik: integer('total_klik').notNull().default(0),
    pengunjungUnik: integer('pengunjung_unik').notNull().default(0),
  },
  (table) => ({
    linkBulanUnique: uniqueIndex('clicks_monthly_link_bulan_unique').on(table.linkId, table.bulan),
  })
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    jenis: varchar('jenis', { length: 50 }).notNull(),
    pesan: text('pesan').notNull(),
    linkId: uuid('link_id').references(() => links.id, { onDelete: 'set null' }),
    dibaca: boolean('dibaca').notNull().default(false),
    dibuat: timestamp('dibuat', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userDibuatIdx: index('notifications_user_dibuat_idx').on(table.userId, table.dibuat),
  })
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    aktorId: uuid('aktor_id').references(() => users.id, { onDelete: 'set null' }),
    aksi: varchar('aksi', { length: 80 }).notNull(),
    target: varchar('target', { length: 255 }),
    detail: jsonb('detail').$type<Record<string, unknown>>(),
    ip: varchar('ip', { length: 64 }),
    waktu: timestamp('waktu', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    waktuIdx: index('audit_logs_waktu_idx').on(table.waktu),
    aksiIdx: index('audit_logs_aksi_idx').on(table.aksi),
  })
);

export const settings = pgTable('settings', {
  key: varchar('key', { length: 80 }).primaryKey(),
  value: text('value').notNull(),
  diubahPada: timestamp('diubah_pada', { withTimezone: true }).notNull().defaultNow(),
});

export const blockedWords = pgTable(
  'blocked_words',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    kata: varchar('kata', { length: 100 }).notNull(),
    jenis: varchar('jenis', { length: 20 }).notNull().default('terlarang').$type<'terlarang' | 'cadangan'>(),
    bawaan: boolean('bawaan').notNull().default(false),
    dibuatPada: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    kataUnique: uniqueIndex('blocked_words_kata_unique').on(table.kata),
  })
);

export const blockedDomains = pgTable(
  'blocked_domains',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    domain: varchar('domain', { length: 255 }).notNull(),
    alasan: text('alasan'),
    dibuatPada: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    domainUnique: uniqueIndex('blocked_domains_domain_unique').on(table.domain),
  })
);

export const importBatches = pgTable('import_batches', {
  id: uuid('id').defaultRandom().primaryKey(),
  adminId: uuid('admin_id').references(() => users.id, { onDelete: 'set null' }),
  namaFile: varchar('nama_file', { length: 255 }).notNull(),
  totalBaris: integer('total_baris').notNull(),
  berhasil: integer('berhasil').notNull(),
  dilewati: integer('dilewati').notNull(),
  detailGagal: jsonb('detail_gagal').$type<Array<{ baris: number; alasan: string; nip?: string; email?: string; nama?: string }>>(),
  dibuatPada: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
});
