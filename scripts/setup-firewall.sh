#!/usr/bin/env bash
set -euo pipefail

TRUSTED_IP="${1:?Provide trusted IPv4 address}"
INTERFACE="${2:?Provide network interface}"

if [ "$EUID" -ne 0 ]; then
    echo "Run this script using sudo."
    exit 1
fi

ip link show "$INTERFACE" >/dev/null

echo "Configuring UFW..."

ufw allow from "$TRUSTED_IP" to any port 22 proto tcp
ufw allow from "$TRUSTED_IP" to any port 3000 proto tcp

ufw default deny incoming
ufw default allow outgoing

echo "Configuring Docker firewall..."

iptables -C DOCKER-USER -i "$INTERFACE" \
    -s "$TRUSTED_IP" -p tcp \
    -m conntrack --ctorigdstport 3000 \
    -j ACCEPT 2>/dev/null || \
iptables -I DOCKER-USER 1 -i "$INTERFACE" \
    -s "$TRUSTED_IP" -p tcp \
    -m conntrack --ctorigdstport 3000 \
    -j ACCEPT

iptables -C DOCKER-USER -i "$INTERFACE" \
    -p tcp -m conntrack --ctorigdstport 3000 \
    -j DROP 2>/dev/null || \
iptables -A DOCKER-USER -i "$INTERFACE" \
    -p tcp -m conntrack --ctorigdstport 3000 \
    -j DROP

ip6tables -C DOCKER-USER -i "$INTERFACE" \
    -p tcp -m conntrack --ctorigdstport 3000 \
    -j DROP 2>/dev/null || \
ip6tables -I DOCKER-USER 1 -i "$INTERFACE" \
    -p tcp -m conntrack --ctorigdstport 3000 \
    -j DROP

ufw --force enable

ufw status numbered
iptables -L DOCKER-USER -n --line-numbers

echo "Firewall setup completed successfully."
