#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$DIR/config.env"
AWS="$DIR/aws-real"

EXPECTED_ACCOUNT="${EXPECTED_ACCOUNT:?Set EXPECTED_ACCOUNT first}"

ACCOUNT=$("$AWS" sts get-caller-identity \
  --query Account --output text)

if [[ "$ACCOUNT" != "$EXPECTED_ACCOUNT" ]]; then
    echo "[FAIL] Unexpected AWS account"
    exit 1
fi

echo "[PASS] AWS account verified"

discover() {
    local LABEL="$1"
    shift
    local RESULT

    RESULT=$("$AWS" "$@" --output text)

    if [[ -z "$RESULT" || "$RESULT" == "None" || "$RESULT" =~ [[:space:]] ]]; then
        echo "[FAIL] $LABEL missing or ambiguous" >&2
        exit 1
    fi

    echo "$RESULT"
}

VPC_ID=$(discover VPC ec2 describe-vpcs \
  --filters Name=tag:Name,Values="$VPC_NAME" \
  --query 'Vpcs[].VpcId')

PUBLIC_ID=$(discover PublicSubnet ec2 describe-subnets \
  --filters Name=vpc-id,Values="$VPC_ID" \
  Name=tag:Name,Values="$PUBLIC_SUBNET_NAME" \
  --query 'Subnets[].SubnetId')

PRIVATE_ID=$(discover PrivateSubnet ec2 describe-subnets \
  --filters Name=vpc-id,Values="$VPC_ID" \
  Name=tag:Name,Values="$PRIVATE_SUBNET_NAME" \
  --query 'Subnets[].SubnetId')

IGW_ID=$(discover IGW ec2 describe-internet-gateways \
  --filters Name=attachment.vpc-id,Values="$VPC_ID" \
  --query 'InternetGateways[].InternetGatewayId')

SG_ID=$(discover SecurityGroup ec2 describe-security-groups \
  --filters Name=vpc-id,Values="$VPC_ID" \
  Name=group-name,Values="$SG_NAME" \
  --query 'SecurityGroups[].GroupId')

EC2_ID=$(discover EC2 ec2 describe-instances \
  --filters Name=vpc-id,Values="$VPC_ID" \
  Name=tag:Name,Values="$INSTANCE_NAME" \
  Name=instance-state-name,Values=running \
  --query 'Reservations[].Instances[].InstanceId')

EBS_ID=$(discover EBS ec2 describe-volumes \
  --filters Name=attachment.instance-id,Values="$EC2_ID" \
  Name=attachment.device,Values=/dev/sdf \
  --query 'Volumes[].VolumeId')

"$AWS" s3api head-bucket \
  --bucket "$S3_BUCKET" \
  --expected-bucket-owner "$ACCOUNT" > /dev/null

echo "======================================"
echo " STOCKLY REAL AWS RESOURCE DISCOVERY"
echo "======================================"
echo "[REUSE] VPC: $VPC_ID"
echo "[REUSE] Public Subnet: $PUBLIC_ID"
echo "[REUSE] Private Subnet: $PRIVATE_ID"
echo "[REUSE] Internet Gateway: $IGW_ID"
echo "[REUSE] Security Group: $SG_ID"
echo "[REUSE] EC2: $EC2_ID"
echo "[REUSE] EBS: $EBS_ID"
echo "[REUSE] S3: $S3_BUCKET"
echo "======================================"
echo "RESOURCE DISCOVERY SUCCESSFUL"
echo "No new resources created."
