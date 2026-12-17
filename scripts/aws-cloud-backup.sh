#!/usr/bin/env bash
set -euo pipefail
umask 077

cd "$(dirname "$0")/.."

BUCKET="${S3_BUCKET:?Set S3_BUCKET first}"
BACKUP_DIR="/mnt/warehouse-data/backups/database"

mountpoint -q /mnt/warehouse-data

bash scripts/db-backup.sh

BACKUP=$(find "$BACKUP_DIR" -maxdepth 1 \
  -name '*.sql.gz' -type f | sort | tail -n 1)

test -n "$BACKUP"
test -s "$BACKUP"

gzip -t "$BACKUP"

aws s3 cp "$BACKUP" \
  "s3://$BUCKET/backups/database/$(basename "$BACKUP")" \
  --region us-east-1 --only-show-errors

echo "AWS Cloud Backup PASS: $(basename "$BACKUP")"
