#!/usr/bin/env bash
set -euo pipefail

export AWS_PAGER=""
export AWS_DEFAULT_REGION=us-east-1


DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$DIR/../aws-real/resources.env"

for VAR in VPC PUBLIC PRIVATE SG EC2 EBS IGW BUCKET; do
    if [[ -z "${!VAR:-}" ]]; then
        echo "Missing resource configuration: $VAR"
        exit 1
    fi
done

PASS=0
FAIL=0

check() {
    if [ "$2" = "$3" ]; then
        printf "[PASS] %s\n" "$1"
        PASS=$((PASS+1))
    else
        printf "[FAIL] %s: expected %s, got %s\n" "$1" "$3" "$2"
        FAIL=$((FAIL+1))
    fi
}

echo "========================================"
echo " STOCKLY REAL AWS INFRASTRUCTURE TEST"
echo "========================================"

check "VPC CIDR" \
"$(aws ec2 describe-vpcs --vpc-ids "$VPC" --query 'Vpcs[0].CidrBlock' --output text)" \
"10.0.0.0/16"

check "Public subnet CIDR" \
"$(aws ec2 describe-subnets --subnet-ids "$PUBLIC" --query 'Subnets[0].CidrBlock' --output text)" \
"10.0.1.0/24"

check "Private subnet CIDR" \
"$(aws ec2 describe-subnets --subnet-ids "$PRIVATE" --query 'Subnets[0].CidrBlock' --output text)" \
"10.0.2.0/24"

check "Public IP assignment" \
"$(aws ec2 describe-subnets --subnet-ids "$PUBLIC" --query 'Subnets[0].MapPublicIpOnLaunch' --output text)" \
"True"

check "Private IP isolation" \
"$(aws ec2 describe-subnets --subnet-ids "$PRIVATE" --query 'Subnets[0].MapPublicIpOnLaunch' --output text)" \
"False"

check "Public internet route" \
"$(aws ec2 describe-route-tables --filters Name=association.subnet-id,Values="$PUBLIC" --query 'RouteTables[].Routes[?DestinationCidrBlock==`0.0.0.0/0` && State==`active`].GatewayId[]' --output text)" \
"$IGW"

check "Private route count" \
"$(aws ec2 describe-route-tables --filters Name=association.subnet-id,Values="$PRIVATE" --query 'length(RouteTables[0].Routes)' --output text)" \
"1"

check "Security group rule count" \
"$(aws ec2 describe-security-groups --group-ids "$SG" --query 'length(SecurityGroups[0].IpPermissions)' --output text)" \
"2"

check "EC2 instance type" \
"$(aws ec2 describe-instances --instance-ids "$EC2" --query 'Reservations[0].Instances[0].InstanceType' --output text)" \
"t3.small"

check "EC2 running state" \
"$(aws ec2 describe-instances --instance-ids "$EC2" --query 'Reservations[0].Instances[0].State.Name' --output text)" \
"running"

check "IMDSv2 required" \
"$(aws ec2 describe-instances --instance-ids "$EC2" --query 'Reservations[0].Instances[0].MetadataOptions.HttpTokens' --output text)" \
"required"

check "EBS size" \
"$(aws ec2 describe-volumes --volume-ids "$EBS" --query 'Volumes[0].Size' --output text)" \
"10"

check "EBS type" \
"$(aws ec2 describe-volumes --volume-ids "$EBS" --query 'Volumes[0].VolumeType' --output text)" \
"gp3"

check "EBS encryption" \
"$(aws ec2 describe-volumes --volume-ids "$EBS" --query 'Volumes[0].Encrypted' --output text)" \
"True"

check "EBS attached to Stockly" \
"$(aws ec2 describe-volumes --volume-ids "$EBS" --query 'Volumes[0].Attachments[0].InstanceId' --output text)" \
"$EC2"

check "EBS retained on termination" \
"$(aws ec2 describe-volumes --volume-ids "$EBS" --query 'Volumes[0].Attachments[0].DeleteOnTermination' --output text)" \
"False"

check "S3 versioning" \
"$(aws s3api get-bucket-versioning --bucket "$BUCKET" --query Status --output text)" \
"Enabled"

check "S3 public access blocked" \
"$(aws s3api get-public-access-block --bucket "$BUCKET" --query 'PublicAccessBlockConfiguration.BlockPublicPolicy && PublicAccessBlockConfiguration.BlockPublicAcls && PublicAccessBlockConfiguration.IgnorePublicAcls && PublicAccessBlockConfiguration.RestrictPublicBuckets' --output text)" \
"True"

check "Docker service" \
"$(systemctl is-active docker)" \
"active"

check "EBS mount" \
"$(mountpoint -q /mnt/warehouse-data && echo mounted || echo missing)" \
"mounted"

check "Application health" \
"$(curl -fsS http://localhost/api/health)" \
'{"status":"ok","db":"up"}'

check "Cloud backup timer" \
"$(systemctl is-active stockly-cloud-backup.timer)" \
"active"

echo "========================================"
echo " PASSED: $PASS"
echo " FAILED: $FAIL"
echo "========================================"

if [ "$FAIL" -eq 0 ]; then
    echo "REAL AWS VALIDATION SUCCESSFUL"
else
    exit 1
fi
