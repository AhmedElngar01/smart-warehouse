#!/usr/bin/env bash
set -euo pipefail

DEVICE="${1:?Provide the storage device path}"
MOUNT_DIR="/mnt/warehouse-data"

if [ "$EUID" -ne 0 ]; then
    echo "Run this script using sudo."
    exit 1
fi

if [ ! -b "$DEVICE" ]; then
    echo "ERROR: Storage device not found."
    exit 1
fi

FS_TYPE=$(blkid -s TYPE -o value "$DEVICE" || true)

if [ "$FS_TYPE" != "ext4" ]; then
    echo "ERROR: Expected an existing ext4 filesystem."
    echo "No formatting will be performed."
    exit 1
fi

UUID=$(blkid -s UUID -o value "$DEVICE")

mkdir -p "$MOUNT_DIR"

if mountpoint -q "$MOUNT_DIR"; then
    CURRENT_UUID=$(findmnt -n -o UUID "$MOUNT_DIR")
    if [ "$CURRENT_UUID" != "$UUID" ]; then
        echo "ERROR: Another disk is mounted here."
        exit 1
    fi
else
    mount "$DEVICE" "$MOUNT_DIR"
fi

if ! grep -q "^UUID=$UUID[[:space:]]" /etc/fstab; then
    cp /etc/fstab "/etc/fstab.backup-$(date +%s)"
    echo "UUID=$UUID $MOUNT_DIR ext4 defaults 0 2" >> /etc/fstab
fi

mkdir -p "$MOUNT_DIR/mysql"
mkdir -p "$MOUNT_DIR/uploads"
mkdir -p "$MOUNT_DIR/backups/database"
mkdir -p "$MOUNT_DIR/backups/s3"

findmnt "$MOUNT_DIR"
df -h "$MOUNT_DIR"

echo "Storage setup completed successfully."
