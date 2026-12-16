#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/mnt/warehouse-data/backups/database"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

mountpoint -q /mnt/warehouse-data || {
    echo "ERROR: Storage disk is not mounted."
    exit 1
}

echo "Checking expired database backups..."

find "$BACKUP_DIR" -maxdepth 1 -type f \
    -name 'warehouse_*.sql.gz' \
    -mmin "+$((RETENTION_DAYS * 1440))" -print

echo "Backup retention check completed."
