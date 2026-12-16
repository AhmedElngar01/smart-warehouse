#!/usr/bin/env bash
set -euo pipefail

if [ "$EUID" -ne 0 ]; then
    echo "Run this script using sudo."
    exit 1
fi

echo "Updating package lists..."
apt-get update

echo "Installing required packages..."
apt-get install -y \
    docker.io \
    docker-compose-v2 \
    git \
    curl \
    unzip \
    openssh-server \
    ufw

echo "Enabling Docker and SSH..."
systemctl enable --now docker
systemctl enable --now ssh

if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != "root" ]; then
    usermod -aG docker "$SUDO_USER"
fi

echo "Verifying installation..."
docker --version
docker compose version
git --version

echo "Server setup completed successfully."
