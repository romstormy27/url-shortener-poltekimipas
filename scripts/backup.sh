#!/usr/bin/env bash
# Jadwalkan via cron pukul 01:00 WIB:
# 0 1 * * * /root/url-shortener/scripts/backup.sh >> /var/log/poltekimipas-backup.log 2>&1
set -euo pipefail

export TZ="Asia/Jakarta"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="${BACKUP_DIR:-/root/url-shortener/backups}"
mkdir -p "$BACKUP_DIR"

if [ -f /root/url-shortener/.env ]; then
  # shellcheck disable=SC1091
  source /root/url-shortener/.env
fi

DB_URL="${DATABASE_URL:?DATABASE_URL wajib diatur di .env}"
PASSPHRASE="${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE wajib diatur di .env}"
REMOTE="${RCLONE_REMOTE:-gdrive_poltekimipas:poltekimipas-shortener-backups}"

RAW_DUMP="${BACKUP_DIR}/poltekimipas-${TIMESTAMP}.dump"
ENC_DUMP="${RAW_DUMP}.gpg"

pg_dump --format=custom "$DB_URL" --file="$RAW_DUMP"
gpg --batch --yes --symmetric --cipher-algo AES256 --passphrase "$PASSPHRASE" --output "$ENC_DUMP" "$RAW_DUMP"
rm -f "$RAW_DUMP"

if command -v rclone >/dev/null 2>&1; then
  rclone copy "$ENC_DUMP" "$REMOTE"
  rclone delete --min-age 30d "$REMOTE"
fi

find "$BACKUP_DIR" -name "poltekimipas-*.dump.gpg" -mtime +30 -delete
echo "[$(date -Is)] Backup terenkripsi selesai: $ENC_DUMP"
