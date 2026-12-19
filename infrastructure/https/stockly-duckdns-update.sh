#!/usr/bin/env bash
set -euo pipefail

TOKEN=$(cat /etc/stockly/duckdns/token)
IP=$(curl -4fsS --max-time 15 https://checkip.amazonaws.com)

RESULT=$(printf 'url = "https://www.duckdns.org/update?domains=stockly-warehouse&token=%s&ip=%s"\n' "$TOKEN" "$IP" |
    curl -fsS --max-time 30 --config -)

if [ "$RESULT" = "OK" ]; then
    echo "PASS: DuckDNS updated to $IP"
else
    echo "FAIL: DuckDNS update rejected"
    exit 1
fi
