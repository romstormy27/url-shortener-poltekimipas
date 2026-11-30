import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import sharp from 'sharp';
import { runMigrations } from '../scripts/migrate';
import { pool } from '../src/db';
import { redis, checkAndIncrementClickCount } from '../src/lib/redis';
import { generateAutoSlug, encryptSecret, decryptSecret, hmacVisitorHash } from '../src/lib/crypto';
import {
  parseLoginIdentifier,
  hashPassword,
  verifyPassword,
  setDefaultPasswordPlaintext,
  validateNewPassword,
} from '../src/lib/auth';
import { validateCustomSlug } from '../src/lib/slug-service';
import { validateDestinationUrl } from '../src/lib/url-safety';
import { generateQrPng1024, generateQrSvgWithLogo } from '../src/lib/qr';

describe('PRD Acceptance Criteria Suite - URL Shortener Poltekimipas', () => {
  beforeAll(async () => {
    await runMigrations();
    await setDefaultPasswordPlaintext('PoltekDefault2026');
  });

  afterAll(async () => {
    await redis.del('link:clicks:test-atomic-cap');
  });

  it('AUTH-01: parses 18-digit NIP and valid email, rejects other formats', () => {
    expect(parseLoginIdentifier('199001012015031001')).toEqual({
      kind: 'nip',
      value: '199001012015031001',
    });
    expect(parseLoginIdentifier('Humas@Poltekimipas.ac.id')).toEqual({
      kind: 'email',
      value: 'humas@poltekimipas.ac.id',
    });
    expect(parseLoginIdentifier('12345').kind).toBe('invalid');
    expect(parseLoginIdentifier('pegawai_kampus').kind).toBe('invalid');
  });

  it('AUTH-03 & AUTH-04: hashes with Argon2id and rejects weak or default passwords', async () => {
    const oldHash = await hashPassword('SandiLama99');
    expect(await verifyPassword(oldHash, 'SandiLama99')).toBe(true);
    expect(await verifyPassword(oldHash, 'Salah1234')).toBe(false);

    expect((await validateNewPassword('pendek1', oldHash)).valid).toBe(false);
    expect((await validateNewPassword('tanpaangka', oldHash)).valid).toBe(false);
    expect((await validateNewPassword('123456789', oldHash)).valid).toBe(false);
    expect((await validateNewPassword('PoltekDefault2026', oldHash)).valid).toBe(false);
    expect((await validateNewPassword('SandiLama99', oldHash)).valid).toBe(false);
    expect((await validateNewPassword('SandiBaruAman2026', oldHash)).valid).toBe(true);
  });

  it('LINK-02: generates 6-char lowercase slugs free of ambiguous characters (0, o, 1, l, i)', () => {
    for (let i = 0; i < 500; i += 1) {
      const s = generateAutoSlug(6);
      expect(s).toHaveLength(6);
      expect(s).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{6}$/);
      expect(s).not.toMatch(/[0o1li]/);
    }
  });

  it('LINK-03: validates custom slugs and blocks reserved slugs and forbidden words', async () => {
    expect((await validateCustomSlug('ab')).valid).toBe(false);
    expect((await validateCustomSlug('-awal-strip')).valid).toBe(false);
    expect((await validateCustomSlug('akhir-strip-')).valid).toBe(false);
    expect((await validateCustomSlug('admin')).valid).toBe(false);
    expect((await validateCustomSlug('poltekimipas')).valid).toBe(false);
    expect((await validateCustomSlug('promo-judol-99')).valid).toBe(false);

    const ok = await validateCustomSlug('Wisuda-Poltekimipas-2026');
    expect(ok.valid).toBe(true);
    expect(ok.normalized).toBe('wisuda-poltekimipas-2026');
  });

  it('LINK-04: enforces destination URL security rules and Safe Browsing check', async () => {
    expect((await validateDestinationUrl('javascript:alert(1)')).valid).toBe(false);
    expect((await validateDestinationUrl('http://127.0.0.1:8080/admin')).valid).toBe(false);
    expect((await validateDestinationUrl('http://192.168.1.10/router')).valid).toBe(false);
    expect((await validateDestinationUrl('https://s.poltekimipas.ac.id/abc')).valid).toBe(false);
    expect((await validateDestinationUrl('https://bit.ly/3xyz')).valid).toBe(false);
    expect((await validateDestinationUrl('https://testsafebrowsing.appspot.com/s/phishing.html')).valid).toBe(false);

    const safe = await validateDestinationUrl('https://docs.google.com/forms/d/e/1FAIpQLSeTest/viewform');
    expect(safe.valid).toBe(true);
  });

  it('LINK-11: generates 1024x1024 PNG and SVG QR codes with centered Poltekimipas logo', async () => {
    const shortUrl = 'https://s.poltekimipas.ac.id/k7hm2x';
    const png = await generateQrPng1024(shortUrl);
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe('png');
    expect(meta.width).toBe(1024);
    expect(meta.height).toBe(1024);

    const svg = await generateQrSvgWithLogo(shortUrl);
    expect(svg).toContain('<svg');
    expect(svg).toContain('data:image/png;base64,');
  });

  it('RED-03: enforces atomic click limit in Redis and ignores bots', async () => {
    await redis.del('link:clicks:test-atomic-cap');
    const c1 = await checkAndIncrementClickCount({
      linkId: 'test-atomic-cap',
      initialDbCount: 0,
      batasKlik: 2,
      isBot: false,
    });
    expect(c1.allowed).toBe(true);
    expect(c1.currentCount).toBe(1);

    // Bot visit must not consume quota
    const botVisit = await checkAndIncrementClickCount({
      linkId: 'test-atomic-cap',
      initialDbCount: 0,
      batasKlik: 2,
      isBot: true,
    });
    expect(botVisit.allowed).toBe(true);
    expect(botVisit.currentCount).toBe(1);

    const c2 = await checkAndIncrementClickCount({
      linkId: 'test-atomic-cap',
      initialDbCount: 0,
      batasKlik: 2,
      isBot: false,
    });
    expect(c2.allowed).toBe(true);
    expect(c2.justReachedCap).toBe(true);

    // Click (batas + 1) must be rejected
    const c3 = await checkAndIncrementClickCount({
      linkId: 'test-atomic-cap',
      initialDbCount: 0,
      batasKlik: 2,
      isBot: false,
    });
    expect(c3.allowed).toBe(false);
  });

  it('STAT-02 & Crypto: encrypts secrets symmetrically and hashes visitor identity one-way', () => {
    const enc = encryptSecret('RahasiaKampus123');
    expect(decryptSecret(enc)).toBe('RahasiaKampus123');

    const h1 = hmacVisitorHash('garam-hari-1', '203.0.113.9', 'Mozilla/5.0');
    const h2 = hmacVisitorHash('garam-hari-2', '203.0.113.9', 'Mozilla/5.0');
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(h2);
  });
});
