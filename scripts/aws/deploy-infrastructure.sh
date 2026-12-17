#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

cd "$ROOT"

START_TIME=$(date +%s)

echo "======================================"
echo "STOCKLY AWS SIMULATION DEPLOYMENT"
echo "======================================"

echo "[PRECHECK] Checking simulator..."

ACCOUNT=$("$AWS" sts get-caller-identity \
  --query Account --output text)

if [[ "$ACCOUNT" != "123456789012" ]]; then
    echo "ERROR: Unexpected simulation account"
    exit 1
fi

echo "[PASS] Simulation account verified"

echo ""
echo "[1/7] VPC and Networking"
bash scripts/aws/create-network.sh

echo ""
echo "[2/7] Security Group"
bash scripts/aws/create-security.sh

echo ""
echo "[3/7] EC2 Instance"

KEY_COUNT=$("$AWS" ec2 describe-key-pairs \
  --filters Name=key-name,Values=stockly-sim-key \
  --query 'length(KeyPairs)' --output text)

if [[ "$KEY_COUNT" == "0" ]]; then
    "$AWS" ec2 create-key-pair \
      --key-name stockly-sim-key \
      --query KeyName --output text

    echo "[CREATE] Simulation key pair"
elif [[ "$KEY_COUNT" == "1" ]]; then
    echo "[REUSE] Simulation key pair"
else
    echo "ERROR: Unexpected key pair count"
    exit 1
fi

bash scripts/aws/create-ec2.sh

echo ""
echo "[4/7] EBS Storage"
bash scripts/aws/create-ebs.sh

echo ""
echo "[5/7] S3 Storage"
bash scripts/aws/create-s3.sh

echo ""
echo "[6/7] IAM Configuration"
bash scripts/aws/create-iam.sh

echo ""
echo "[7/7] Integration Testing"
bash tests/aws/test-infrastructure.sh

END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

echo ""
echo "======================================"
echo "SIMULATION DEPLOYMENT COMPLETED"
echo "======================================"
echo "Duration: $DURATION seconds"
echo "Review test summary for skipped checks."
echo "Environment: Moto Simulation"
echo "======================================"
