#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

BACKUP_DIR="/mnt/warehouse-data/backups/database"
RECOVERY_DB="warehouse_recovery_auto"

mountpoint -q /mnt/warehouse-data || {
    echo "ERROR: Storage disk is not mounted."
    exit 1
}

BACKUP_FILE=$(find "$BACKUP_DIR" -maxdepth 1 \
    -type f -name 'warehouse_*.sql.gz' | sort | tail -n 1)

if [ -z "$BACKUP_FILE" ]; then
    echo "ERROR: No database backup found."
    exit 1
fi

echo "Using backup: $BACKUP_FILE"

gzip -t "$BACKUP_FILE"

docker compose exec -T database sh -c '
mysql -u root -p"$MYSQL_ROOT_PASSWORD" \
-e "CREATE DATABASE IF NOT EXISTS warehouse_recovery_auto;"
'

gzip -dc "$BACKUP_FILE" | docker compose exec -T database sh -c '
mysql -u root -p"$MYSQL_ROOT_PASSWORD" warehouse_recovery_auto
'

echo "Database recovery completed successfully."

docker compose exec -T database sh -c '
mysql -u root -p"$MYSQL_ROOT_PASSWORD" warehouse_recovery_auto \
-e "SHOW TABLES;
SELECT COUNT(*) AS products FROM products;
SELECT COUNT(*) AS warehouses FROM warehouses;
SELECT COUNT(*) AS users FROM users;
SELECT SUM(quantity) AS total_stock FROM warehouse_stock;"
'
