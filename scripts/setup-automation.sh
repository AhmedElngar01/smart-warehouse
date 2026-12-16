#!/usr/bin/env bash
set -euo pipefail

if [ "$EUID" -ne 0 ]; then
    echo "Run this script using sudo."
    exit 1
fi

TRUSTED_IP="${1:?Provide trusted client IP}"
INTERFACE="${2:?Provide network interface}"

PROJECT_DIR=$(cd "$(dirname "$0")/.." && pwd)
SOURCE_DIR="$PROJECT_DIR/infrastructure/systemd"
AUTOMATION_DIR="/opt/stockly-automation"

mountpoint -q /mnt/warehouse-data || {
    echo "ERROR: Storage disk is not mounted."
    exit 1
}

ip link show "$INTERFACE" >/dev/null

python3 - "$TRUSTED_IP" "$INTERFACE" <<'PY'
import ipaddress
import re
import sys

ipaddress.IPv4Address(sys.argv[1])
if not re.fullmatch(r"[a-zA-Z0-9_.-]+", sys.argv[2]):
    raise SystemExit("Invalid interface name")
PY

echo "Installing firewall configuration..."

install -d -o root -g root -m 700 /etc/stockly

umask 077

printf 'TRUSTED_IP=%s\nINTERFACE=%s\n' \
    "$TRUSTED_IP" "$INTERFACE" \
    > /etc/stockly/firewall.env

chown root:root /etc/stockly/firewall.env
chmod 600 /etc/stockly/firewall.env

echo "Installing protected automation scripts..."

install -d -o root -g root -m 755 \
    "$AUTOMATION_DIR/scripts"

for script in db-backup.sh s3-backup.sh s3-restore.sh wait-for-s3.sh; do
    install -o root -g root -m 755 \
        "$PROJECT_DIR/scripts/$script" \
        "$AUTOMATION_DIR/scripts/$script"
done

echo "Installing systemd services..."

for file in "$SOURCE_DIR"/*.service "$SOURCE_DIR"/*.timer; do
    install -o root -g root -m 644 \
        "$file" /etc/systemd/system/
done

echo "Installing Docker configuration..."

install -d -m 755 /etc/systemd/system/docker.service.d

install -o root -g root -m 644 \
    "$SOURCE_DIR"/docker.service.d/*.conf \
    /etc/systemd/system/docker.service.d/

install -o root -g root -m 700 \
    "$PROJECT_DIR/infrastructure/warehouse-firewall.sh" \
    /usr/local/sbin/warehouse-firewall.sh

echo "Reloading systemd..."

systemctl daemon-reload

systemctl enable warehouse-s3-restore.service

systemctl enable --now warehouse-s3-backup.timer
systemctl enable --now warehouse-db-backup.timer

systemctl list-timers --all | grep warehouse

echo "Automation setup completed successfully."
