# URL Shortener Resmi Poltekimipas (`s.poltekimipas.ac.id`)

Layanan pemendek tautan resmi untuk pegawai (login NIP 18 digit) dan unit kerja (login email) Politeknik Imipas Indonesia, lengkap dengan kode QR berlogo resmi, analitik pengunjung tanpa simpan IP, wizard impor akun Excel, serta panel kendali Super Admin.

## Menjalankan di Lingkungan Lokal / Tailscale

1. Pastikan PostgreSQL dan Valkey/Redis aktif, serta salin konfigurasi `.env.example` ke `.env`.
2. Jalankan migrasi tabel dan partisi bulanan:
   ```bash
   npm run db:migrate
   ```
3. Buat akun Super Admin pertama melalui CLI (`AUTH-09`, disarankan minimal 2 akun Super Admin):
   ```bash
   npm run cli:create-admin -- \
     --nama "Admin Utama Unit TIK" \
     --email "tik@poltekimipas.ac.id" \
     --nip "199001012015031001" \
     --password "<KataSandiAwalAdmin>" \
     --default-password "<KataSandiDefaultAkunBaru>"
   ```
4. Nyalakan worker latar belakang dan server web pada host `0.0.0.0`:
   ```bash
   npm run worker
   npm run build && npm run start
   ```

## Menjalankan dengan Docker Compose (Produksi)

```bash
docker compose up -d --build
docker compose exec web npm run db:migrate
```
