#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

TRUSTED_CIDR="${1:-203.0.113.10/32}"

VPC_ID=$("$AWS" ec2 describe-vpcs \
  --filters Name=tag:Name,Values=stockly-vpc \
  --query 'Vpcs[0].VpcId' \
  --output text)

if [[ -z "$VPC_ID" || "$VPC_ID" == "None" ]]; then
    echo "ERROR: Stockly VPC not found"
    exit 1
fi

SG_ID=$("$AWS" ec2 describe-security-groups \
  --filters Name=vpc-id,Values="$VPC_ID" \
  Name=group-name,Values=stockly-web-sg \
  --query 'SecurityGroups[0].GroupId' \
  --output text)

if [[ -z "$SG_ID" || "$SG_ID" == "None" ]]; then
    echo "[CREATE] Security Group"

    SG_ID=$("$AWS" ec2 create-security-group \
      --group-name stockly-web-sg \
      --description "Stockly application security group" \
      --vpc-id "$VPC_ID" \
      --query GroupId \
      --output text)
else
    echo "[REUSE] Security Group: $SG_ID"
fi

"$AWS" ec2 create-tags \
  --resources "$SG_ID" \
  --tags Key=Name,Value=stockly-web-sg

ensure_rule() {
    local port="$1"
    local cidr="$2"

    local count

    count=$("$AWS" ec2 describe-security-groups \
      --group-ids "$SG_ID" \
      --query "length(SecurityGroups[0].IpPermissions[?IpProtocol=='tcp' && FromPort==\`$port\` && ToPort==\`$port\`].IpRanges[] | [?CidrIp=='$cidr'])" \
      --output text)

    if [[ "$count" == "0" ]]; then
        echo "[CREATE] Port $port from $cidr"

        "$AWS" ec2 authorize-security-group-ingress \
          --group-id "$SG_ID" \
          --protocol tcp \
          --port "$port" \
          --cidr "$cidr"
    else
        echo "[REUSE] Port $port from $cidr"
    fi
}

ensure_rule 22 "$TRUSTED_CIDR"
ensure_rule 80 "0.0.0.0/0"

"$AWS" ec2 describe-security-groups \
  --group-ids "$SG_ID" \
  --query 'SecurityGroups[0].IpPermissions' \
  --output json | python3 -c '
import json, sys

rules = json.load(sys.stdin)
actual = set()

for rule in rules:
    if any(rule.get(k) for k in (
        "Ipv6Ranges", "UserIdGroupPairs", "PrefixListIds"
    )):
        sys.exit("ERROR: Unexpected inbound rule source")

    for source in rule.get("IpRanges", []):
        actual.add((
            rule.get("IpProtocol"),
            rule.get("FromPort"),
            rule.get("ToPort"),
            source["CidrIp"]
        ))

expected = {
    ("tcp", 22, 22, sys.argv[1]),
    ("tcp", 80, 80, "0.0.0.0/0")
}

if actual != expected:
    sys.exit("ERROR: Unexpected inbound rules")

print("[PASS] Security rules validated")
' "$TRUSTED_CIDR"

echo "=============================="
echo "SECURITY GROUP READY"
echo "Security Group: $SG_ID"
echo "=============================="
