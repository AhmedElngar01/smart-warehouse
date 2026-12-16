#!/usr/bin/env bash
set -euo pipefail

source /etc/stockly/firewall.env

: "${TRUSTED_IP:?Trusted IP is required}"
: "${INTERFACE:?Network interface is required}"

ip link show "$INTERFACE" >/dev/null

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
iptables -I DOCKER-USER 2 -i "$INTERFACE" \
    -p tcp -m conntrack --ctorigdstport 3000 \
    -j DROP

ip6tables -C DOCKER-USER -i "$INTERFACE" \
    -p tcp -m conntrack --ctorigdstport 3000 \
    -j DROP 2>/dev/null || \
ip6tables -I DOCKER-USER 1 -i "$INTERFACE" \
    -p tcp -m conntrack --ctorigdstport 3000 \
    -j DROP
