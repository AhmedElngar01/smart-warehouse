#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

INSTANCE_ID=$("$AWS" ec2 describe-instances \
  --filters Name=tag:Name,Values=stockly-server \
  Name=instance-state-name,Values=running \
  --query 'Reservations[0].Instances[0].InstanceId' \
  --output text)

if [[ -z "$INSTANCE_ID" || "$INSTANCE_ID" == "None" ]]; then
  echo "ERROR: Running Stockly instance not found"
  exit 1
fi

AZ=$("$AWS" ec2 describe-instances \
  --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].Placement.AvailabilityZone' \
  --output text)

echo "Instance: $INSTANCE_ID"
echo "Availability Zone: $AZ"
echo "Creating encrypted EBS volume..."

COUNT=$("$AWS" ec2 describe-volumes   --filters Name=tag:Name,Values=stockly-data-volume   --query 'length(Volumes)'   --output text)

if [[ "$COUNT" == "1" ]]; then

    VOLUME_ID=$("$AWS" ec2 describe-volumes       --filters Name=tag:Name,Values=stockly-data-volume       --query 'Volumes[0].VolumeId'       --output text)

    ATTACHED_TO=$("$AWS" ec2 describe-volumes       --volume-ids "$VOLUME_ID"       --query 'Volumes[0].Attachments[0].InstanceId'       --output text)

    if [[ "$ATTACHED_TO" != "$INSTANCE_ID" ]]; then
        echo "ERROR: Existing volume attachment requires review"
        exit 1
    fi

    echo "[REUSE] EBS Volume: $VOLUME_ID"
    echo "[PASS] Volume attached to $INSTANCE_ID"
    exit 0

elif [[ "$COUNT" != "0" ]]; then
    echo "ERROR: Multiple Stockly data volumes found"
    exit 1
fi

VOLUME_ID=$("$AWS" ec2 create-volume \
  --availability-zone "$AZ" \
  --size 10 \
  --volume-type gp3 \
  --encrypted \
  --tag-specifications \
  'ResourceType=volume,Tags=[{Key=Name,Value=stockly-data-volume}]' \
  --query 'VolumeId' \
  --output text)

"$AWS" ec2 wait volume-available \
  --volume-ids "$VOLUME_ID"

echo "Attaching EBS volume..."

"$AWS" ec2 attach-volume \
  --volume-id "$VOLUME_ID" \
  --instance-id "$INSTANCE_ID" \
  --device /dev/sdf

"$AWS" ec2 wait volume-in-use \
  --volume-ids "$VOLUME_ID"

echo "=============================="
echo "EBS CREATION SUCCESSFUL"
echo "=============================="
echo "Volume ID: $VOLUME_ID"
echo "Instance ID: $INSTANCE_ID"
echo "Size: 10 GiB"
echo "Type: gp3"
echo "Encryption: Enabled"
echo "Device: /dev/sdf"
