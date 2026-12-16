#!/usr/bin/env bash
set -euo pipefail

BUCKET="${S3_BUCKET:-stockly-product-images}"
BACKUP_DIR="${S3_BACKUP_DIR:-/mnt/warehouse-data/backups/s3}"

mountpoint -q /mnt/warehouse-data || {
    echo "ERROR: Storage disk is not mounted."
    exit 1
}

mkdir -p "$BACKUP_DIR"

TEMP_DIR=$(mktemp -d)
trap 'rm -rf "$TEMP_DIR"' EXIT

echo "Starting S3 backup..."

docker exec \
    -e AWS_ACCESS_KEY_ID=test \
    -e AWS_SECRET_ACCESS_KEY=test \
    localstack awslocal s3 sync \
    "s3://$BUCKET" /tmp/s3-auto-backup

docker cp localstack:/tmp/s3-auto-backup/. "$TEMP_DIR/"

cp -a "$TEMP_DIR/." "$BACKUP_DIR/"

echo "S3 backup completed successfully."
echo "Backup location: $BACKUP_DIR"

find "$BACKUP_DIR" -type f
