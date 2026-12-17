#!/usr/bin/env bash
set -euo pipefail

BUCKET="${S3_BUCKET:?Set S3_BUCKET first}"
BACKUP_DIR="/mnt/warehouse-data/backups/database"
MODE="${1:---dry-run}"

mountpoint -q /mnt/warehouse-data

if [[ "$MODE" != "--dry-run" && "$MODE" != "--apply" ]]; then
    echo "Invalid mode"
    exit 1
fi

while IFS= read -r -d '' FILE; do
    NAME=$(basename "$FILE")

    if aws s3api head-object \
        --bucket "$BUCKET" \
        --key "backups/database/$NAME" \
        --region us-east-1 >/dev/null 2>&1; then

        if [[ "$MODE" == "--apply" ]]; then
            rm -- "$FILE"
            echo "[REMOVED] $NAME"
        else
            echo "[DRY-RUN] Would remove $NAME"
        fi
    else
        echo "[KEEP] Cloud backup not verified: $NAME"
    fi
done < <(find "$BACKUP_DIR" -maxdepth 1 \
    -type f -name 'warehouse_*.sql.gz' \
    -mmin +10080 -print0)

echo "Backup retention check completed."
