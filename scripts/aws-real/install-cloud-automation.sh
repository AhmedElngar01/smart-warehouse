#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
UNITS="$ROOT/infrastructure/aws-real/systemd"

if [[ "$EUID" -ne 0 ]]; then
    echo "Run this script with sudo"
    exit 1
fi

mountpoint -q /mnt/warehouse-data
test -s /etc/stockly/cloud-backup.env

command -v aws >/dev/null
command -v docker >/dev/null

docker inspect database >/dev/null

install -d -m 700 /opt/stockly-cloud/scripts

install -o root -g root -m 700 \
    "$ROOT/scripts/db-backup.sh" \
    "$ROOT/scripts/aws-cloud-backup.sh" \
    /opt/stockly-cloud/scripts/

install -m 644 \
    "$UNITS/stockly-cloud-backup.service" \
    "$UNITS/stockly-cloud-backup.timer" \
    /etc/systemd/system/

install -d /etc/systemd/system/docker.service.d

install -m 644 \
    "$UNITS/warehouse-storage.conf" \
    /etc/systemd/system/docker.service.d/

systemctl daemon-reload

systemctl start stockly-cloud-backup.service

systemctl enable stockly-cloud-backup.timer
systemctl restart stockly-cloud-backup.timer

echo "======================================"
echo "CLOUD AUTOMATION INSTALLATION SUCCESS"
echo "======================================"

systemctl list-timers --all | grep stockly
