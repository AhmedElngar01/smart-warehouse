#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

AMI_ID="${1:-ami-785db401}"
INSTANCE_TYPE="t3.small"
KEY_NAME="stockly-sim-key"

VPC_ID=$("$AWS" ec2 describe-vpcs \
  --filters Name=tag:Name,Values=stockly-vpc \
  --query 'Vpcs[0].VpcId' \
  --output text)

SUBNET_ID=$("$AWS" ec2 describe-subnets \
  --filters Name=vpc-id,Values="$VPC_ID" \
  Name=tag:Name,Values=stockly-public-subnet \
  --query 'Subnets[0].SubnetId' \
  --output text)

SG_ID=$("$AWS" ec2 describe-security-groups \
  --filters Name=vpc-id,Values="$VPC_ID" \
  Name=group-name,Values=stockly-web-sg \
  --query 'SecurityGroups[0].GroupId' \
  --output text)

for ID in "$VPC_ID" "$SUBNET_ID" "$SG_ID"; do
  if [[ -z "$ID" || "$ID" == "None" ]]; then
    echo "ERROR: Required network resource missing"
    exit 1
  fi
done

echo "Creating Stockly EC2 instance..."

COUNT=$("$AWS" ec2 describe-instances   --filters Name=tag:Name,Values=stockly-server   Name=instance-state-name,Values=pending,running,stopping,stopped   --query 'length(Reservations[].Instances[])'   --output text)

if [[ "$COUNT" == "1" ]]; then

    INSTANCE_ID=$("$AWS" ec2 describe-instances       --filters Name=tag:Name,Values=stockly-server       Name=instance-state-name,Values=pending,running,stopping,stopped       --query 'Reservations[].Instances[].InstanceId | [0]'       --output text)

    STATE=$("$AWS" ec2 describe-instances       --instance-ids "$INSTANCE_ID"       --query 'Reservations[0].Instances[0].State.Name'       --output text)

    if [[ "$STATE" != "running" ]]; then
        echo "ERROR: Existing EC2 state is $STATE"
        exit 1
    fi

    echo "[REUSE] EC2 Instance: $INSTANCE_ID"
    echo "[PASS] Existing EC2 is running"
    exit 0

elif [[ "$COUNT" != "0" ]]; then
    echo "ERROR: Multiple Stockly instances found"
    exit 1
fi

INSTANCE_ID=$("$AWS" ec2 run-instances \
  --image-id "$AMI_ID" \
  --instance-type "$INSTANCE_TYPE" \
  --count 1 \
  --key-name "$KEY_NAME" \
  --subnet-id "$SUBNET_ID" \
  --security-group-ids "$SG_ID" \
  --associate-public-ip-address \
  --metadata-options \
  "HttpTokens=required,HttpEndpoint=enabled,HttpPutResponseHopLimit=2" \
  --block-device-mappings \
  '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":20,"VolumeType":"gp3","DeleteOnTermination":true}}]' \
  --tag-specifications \
  'ResourceType=instance,Tags=[{Key=Name,Value=stockly-server}]' \
  --query 'Instances[0].InstanceId' \
  --output text)

echo "Waiting for instance..."

"$AWS" ec2 wait instance-running \
  --instance-ids "$INSTANCE_ID"

echo "=============================="
echo "EC2 CREATION SUCCESSFUL"
echo "=============================="
echo "Instance ID: $INSTANCE_ID"
echo "Instance Type: $INSTANCE_TYPE"
echo "AMI: $AMI_ID"
echo "Subnet: $SUBNET_ID"
echo "Security Group: $SG_ID"
