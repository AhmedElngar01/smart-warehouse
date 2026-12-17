#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

PASS=0
FAIL=0

check_count() {
    if [[ "$2" == "1" ]]; then
        echo "[PASS] $1: $2"
        PASS=$((PASS + 1))
    else
        echo "[FAIL] $1: $2 (Expected 1)"
        FAIL=$((FAIL + 1))
    fi
}

check_count "VPC" \
  "$("$AWS" ec2 describe-vpcs \
  --filters Name=tag:Name,Values=stockly-vpc \
  --query 'length(Vpcs)' --output text)"

check_count "Public Subnet" \
  "$("$AWS" ec2 describe-subnets \
  --filters Name=tag:Name,Values=stockly-public-subnet \
  --query 'length(Subnets)' --output text)"

check_count "Private Subnet" \
  "$("$AWS" ec2 describe-subnets \
  --filters Name=tag:Name,Values=stockly-private-subnet \
  --query 'length(Subnets)' --output text)"

check_count "Internet Gateway" \
  "$("$AWS" ec2 describe-internet-gateways \
  --filters Name=tag:Name,Values=stockly-igw \
  --query 'length(InternetGateways)' --output text)"

check_count "Public Route Table" \
  "$("$AWS" ec2 describe-route-tables \
  --filters Name=tag:Name,Values=stockly-public-rt \
  --query 'length(RouteTables)' --output text)"

check_count "Private Route Table" \
  "$("$AWS" ec2 describe-route-tables \
  --filters Name=tag:Name,Values=stockly-private-rt \
  --query 'length(RouteTables)' --output text)"

check_count "Security Group" \
  "$("$AWS" ec2 describe-security-groups \
  --filters Name=group-name,Values=stockly-web-sg \
  --query 'length(SecurityGroups)' --output text)"

check_count "Key Pair" \
  "$("$AWS" ec2 describe-key-pairs \
  --filters Name=key-name,Values=stockly-sim-key \
  --query 'length(KeyPairs)' --output text)"

check_count "EC2 Instance" \
  "$("$AWS" ec2 describe-instances \
  --filters Name=tag:Name,Values=stockly-server \
  Name=instance-state-name,Values=pending,running,stopping,stopped \
  --query 'length(Reservations[].Instances[])' --output text)"

check_count "EBS Volume" \
  "$("$AWS" ec2 describe-volumes \
  --filters Name=tag:Name,Values=stockly-data-volume \
  --query 'length(Volumes)' --output text)"

check_count "S3 Bucket" \
  "$("$AWS" s3api list-buckets \
  --query "length(Buckets[?Name=='stockly-sim-storage'])" \
  --output text)"

check_count "IAM Role" \
  "$("$AWS" iam list-roles \
  --query "length(Roles[?RoleName=='LabRole'])" \
  --output text)"

check_count "IAM Instance Profile" \
  "$("$AWS" iam list-instance-profiles \
  --query "length(InstanceProfiles[?InstanceProfileName=='LabInstanceProfile'])" \
  --output text)"

INSTANCE_ID=$("$AWS" ec2 describe-instances \
  --filters Name=tag:Name,Values=stockly-server \
  Name=instance-state-name,Values=running \
  --query 'Reservations[].Instances[].InstanceId | [0]' \
  --output text)

check_count "IAM Association" \
  "$("$AWS" ec2 describe-iam-instance-profile-associations \
  --filters Name=instance-id,Values="$INSTANCE_ID" \
  --query "length(IamInstanceProfileAssociations[?State=='associated'])" \
  --output text)"

echo ""
echo "=============================="
echo "IDEMPOTENCY TEST SUMMARY"
echo "=============================="
echo "Passed: $PASS"
echo "Failed: $FAIL"
echo "Total: $((PASS + FAIL))"

if [[ "$FAIL" -ne 0 ]]; then
    exit 1
fi

echo "NO DUPLICATE STOCKLY RESOURCES FOUND"
