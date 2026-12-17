#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

PASS=0
FAIL=0
SKIP=0

check() {
    local name="$1"
    local actual="$2"
    local expected="$3"

    if [[ "$actual" == "$expected" ]]; then
        echo "[PASS] $name"
        PASS=$((PASS + 1))
    else
        echo "[FAIL] $name"
        echo "  Expected: $expected"
        echo "  Actual: $actual"
        FAIL=$((FAIL + 1))
    fi
}

VPC_ID=$("$AWS" ec2 describe-vpcs \
  --filters Name=tag:Name,Values=stockly-vpc \
  --query 'Vpcs[0].VpcId' --output text)

echo "===== NETWORK TESTS ====="

check "VPC CIDR" \
  "$("$AWS" ec2 describe-vpcs --vpc-ids "$VPC_ID" \
  --query 'Vpcs[0].CidrBlock' --output text)" \
  "10.0.0.0/16"

check "Public subnet CIDR" \
  "$("$AWS" ec2 describe-subnets \
  --filters Name=vpc-id,Values="$VPC_ID" Name=tag:Name,Values=stockly-public-subnet \
  --query 'Subnets[0].CidrBlock' --output text)" \
  "10.0.1.0/24"

check "Private subnet CIDR" \
  "$("$AWS" ec2 describe-subnets \
  --filters Name=vpc-id,Values="$VPC_ID" Name=tag:Name,Values=stockly-private-subnet \
  --query 'Subnets[0].CidrBlock' --output text)" \
  "10.0.2.0/24"

check "Internet Gateway attached" \
  "$("$AWS" ec2 describe-internet-gateways \
  --filters Name=attachment.vpc-id,Values="$VPC_ID" \
  --query 'length(InternetGateways)' --output text)" \
  "1"

check "Public default route" \
  "$("$AWS" ec2 describe-route-tables \
  --filters Name=vpc-id,Values="$VPC_ID" Name=tag:Name,Values=stockly-public-rt \
  --query 'length(RouteTables[0].Routes[?DestinationCidrBlock==`0.0.0.0/0`])' \
  --output text)" \
  "1"

check "Private subnet isolated" \
  "$("$AWS" ec2 describe-route-tables \
  --filters Name=vpc-id,Values="$VPC_ID" Name=tag:Name,Values=stockly-private-rt \
  --query 'length(RouteTables[0].Routes[?DestinationCidrBlock==`0.0.0.0/0`])' \
  --output text)" \
  "0"

echo "===== SECURITY TESTS ====="

SG_ID=$("$AWS" ec2 describe-security-groups \
  --filters Name=vpc-id,Values="$VPC_ID" Name=group-name,Values=stockly-web-sg \
  --query 'SecurityGroups[0].GroupId' --output text)

check "SSH restricted" \
  "$("$AWS" ec2 describe-security-groups \
  --group-ids "$SG_ID" \
  --query 'SecurityGroups[0].IpPermissions[?FromPort==`22`].IpRanges[].CidrIp | [0]' \
  --output text)" \
  "203.0.113.10/32"

check "HTTP allowed" \
  "$("$AWS" ec2 describe-security-groups \
  --group-ids "$SG_ID" \
  --query 'SecurityGroups[0].IpPermissions[?FromPort==`80`].IpRanges[].CidrIp | [0]' \
  --output text)" \
  "0.0.0.0/0"

check "Only two inbound rules" \
  "$("$AWS" ec2 describe-security-groups \
  --group-ids "$SG_ID" \
  --query 'length(SecurityGroups[0].IpPermissions)' \
  --output text)" \
  "2"

echo "===== EC2 TESTS ====="

INSTANCE_ID=$("$AWS" ec2 describe-instances \
  --filters Name=tag:Name,Values=stockly-server \
  --query 'Reservations[0].Instances[0].InstanceId' \
  --output text)

check "EC2 running" \
  "$("$AWS" ec2 describe-instances --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].State.Name' --output text)" \
  "running"

check "EC2 instance type" \
  "$("$AWS" ec2 describe-instances --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].InstanceType' --output text)" \
  "t3.small"

METADATA=$("$AWS" ec2 describe-instances   --instance-ids "$INSTANCE_ID"   --query 'Reservations[0].Instances[0].MetadataOptions.HttpTokens'   --output text)

if [[ "$METADATA" == "None" || -z "$METADATA" ]]; then
    echo "[SKIP] IMDSv2 - simulator does not return metadata options"
    SKIP=$((SKIP + 1))
else
    check "IMDSv2 required" "$METADATA" "required"
fi

echo "===== EBS TESTS ====="

VOLUME_ID=$("$AWS" ec2 describe-volumes \
  --filters Name=tag:Name,Values=stockly-data-volume \
  --query 'Volumes[0].VolumeId' --output text)

check "EBS size" \
  "$("$AWS" ec2 describe-volumes --volume-ids "$VOLUME_ID" \
  --query 'Volumes[0].Size' --output text)" \
  "10"

check "EBS type" \
  "$("$AWS" ec2 describe-volumes --volume-ids "$VOLUME_ID" \
  --query 'Volumes[0].VolumeType' --output text)" \
  "gp3"

check "EBS encrypted" \
  "$("$AWS" ec2 describe-volumes --volume-ids "$VOLUME_ID" \
  --query 'Volumes[0].Encrypted' --output text)" \
  "True"

check "EBS attached" \
  "$("$AWS" ec2 describe-volumes --volume-ids "$VOLUME_ID" \
  --query 'Volumes[0].Attachments[0].InstanceId' --output text)" \
  "$INSTANCE_ID"

check "EBS retained on termination" \
  "$("$AWS" ec2 describe-volumes --volume-ids "$VOLUME_ID" \
  --query 'Volumes[0].Attachments[0].DeleteOnTermination' \
  --output text)" \
  "False"

echo "===== S3 TESTS ====="

BUCKET="stockly-sim-storage"

check "S3 versioning" \
  "$("$AWS" s3api get-bucket-versioning --bucket "$BUCKET" \
  --query Status --output text)" \
  "Enabled"

check "S3 public access blocked" \
  "$("$AWS" s3api get-public-access-block --bucket "$BUCKET" \
  --query 'PublicAccessBlockConfiguration.[BlockPublicAcls,IgnorePublicAcls,BlockPublicPolicy,RestrictPublicBuckets]' \
  --output text)" \
  $'True\tTrue\tTrue\tTrue'

check "S3 encryption" \
  "$("$AWS" s3api get-bucket-encryption --bucket "$BUCKET" \
  --query 'ServerSideEncryptionConfiguration.Rules[0].ApplyServerSideEncryptionByDefault.SSEAlgorithm' \
  --output text)" \
  "AES256"

echo "===== IAM TESTS ====="

check "IAM profile association" \
  "$("$AWS" ec2 describe-iam-instance-profile-associations \
  --filters Name=instance-id,Values="$INSTANCE_ID" \
  --query 'IamInstanceProfileAssociations[0].State' \
  --output text)" \
  "associated"

check "IAM profile role" \
  "$("$AWS" iam get-instance-profile \
  --instance-profile-name LabInstanceProfile \
  --query 'InstanceProfile.Roles[0].RoleName' \
  --output text)" \
  "LabRole"

echo ""
echo "=============================="
echo "INTEGRATION TEST SUMMARY"
echo "=============================="
echo "Passed: $PASS"
echo "Failed: $FAIL"
echo "Skipped: $SKIP"
echo "Total: $((PASS + FAIL + SKIP))"

if [[ "$FAIL" -ne 0 ]]; then
    exit 1
fi

if [[ "$SKIP" -gt 0 ]]; then
    echo "ALL EXECUTED TESTS PASSED - VALIDATION PENDING FOR SKIPPED TESTS"
else
    echo "ALL TESTS PASSED"
fi
