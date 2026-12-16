#!/usr/bin/env bash
set -euo pipefail
umask 077



BACKUP_DIR="/mnt/warehouse-data/backups/database"
TIMESTAMP=$(date +%Y-%m-%d_%H-%M-%S)

mountpoint -q /mnt/warehouse-data || {
    echo "ERROR: Storage disk is not mounted."
    exit 1
}

mkdir -p "$BACKUP_DIR"

BACKUP_FILE="$BACKUP_DIR/warehouse_$TIMESTAMP.sql.gz"
TEMP_FILE=$(mktemp "$BACKUP_DIR/.backup.XXXXXX")
trap 'rm -f "$TEMP_FILE"' EXIT

echo "Starting database backup..."

docker exec -i database sh -c '
mysqldump \
    -u root \
    -p"$MYSQL_ROOT_PASSWORD" \
    --single-transaction \
    --quick \
    --no-tablespaces \
    --routines \
    --triggers \
    --events \
    "$MYSQL_DATABASE"
' | gzip > "$TEMP_FILE"

gzip -t "$TEMP_FILE"

mv "$TEMP_FILE" "$BACKUP_FILE"

echo "Database backup completed successfully."
echo "Backup file: $BACKUP_FILE"

ls -lh "$BACKUP_FILE"
