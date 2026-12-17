#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

ROLE_NAME="LabRole"
PROFILE_NAME="LabInstanceProfile"

ROLE_COUNT=$("$AWS" iam list-roles \
  --query "length(Roles[?RoleName=='$ROLE_NAME'])" \
  --output text)

if [[ "$ROLE_COUNT" == "0" ]]; then

    echo "[CREATE] IAM Role: $ROLE_NAME"

    "$AWS" iam create-role \
      --role-name "$ROLE_NAME" \
      --assume-role-policy-document \
      "file://$ROOT/infrastructure/aws/ec2-trust-policy.json"

else

    echo "[REUSE] IAM Role: $ROLE_NAME"

fi

"$AWS" iam update-assume-role-policy \
  --role-name "$ROLE_NAME" \
  --policy-document \
  "file://$ROOT/infrastructure/aws/ec2-trust-policy.json"

"$AWS" iam put-role-policy \
  --role-name "$ROLE_NAME" \
  --policy-name StocklyS3Access \
  --policy-document \
  "file://$ROOT/infrastructure/aws/s3-access-policy.json"

echo "[PASS] IAM policies configured"

PROFILE_COUNT=$("$AWS" iam list-instance-profiles \
  --query "length(InstanceProfiles[?InstanceProfileName=='$PROFILE_NAME'])" \
  --output text)

if [[ "$PROFILE_COUNT" == "0" ]]; then

    echo "[CREATE] Instance Profile: $PROFILE_NAME"

    "$AWS" iam create-instance-profile \
      --instance-profile-name "$PROFILE_NAME"

else

    echo "[REUSE] Instance Profile: $PROFILE_NAME"

fi

ROLES=$("$AWS" iam get-instance-profile \
  --instance-profile-name "$PROFILE_NAME" \
  --query 'InstanceProfile.Roles[].RoleName' \
  --output text)

if [[ -z "$ROLES" || "$ROLES" == "None" ]]; then

    "$AWS" iam add-role-to-instance-profile \
      --instance-profile-name "$PROFILE_NAME" \
      --role-name "$ROLE_NAME"

    echo "[CREATE] Role membership"

elif [[ "$ROLES" == "$ROLE_NAME" ]]; then

    echo "[REUSE] Role membership"

else

    echo "ERROR: Unexpected role in instance profile"
    exit 1

fi

INSTANCE_COUNT=$("$AWS" ec2 describe-instances \
  --filters Name=tag:Name,Values=stockly-server \
  Name=instance-state-name,Values=running \
  --query 'length(Reservations[].Instances[])' \
  --output text)

if [[ "$INSTANCE_COUNT" != "1" ]]; then
    echo "ERROR: Expected exactly one running Stockly instance"
    exit 1
fi

INSTANCE_ID=$("$AWS" ec2 describe-instances \
  --filters Name=tag:Name,Values=stockly-server \
  Name=instance-state-name,Values=running \
  --query 'Reservations[].Instances[].InstanceId | [0]' \
  --output text)

ASSOC_COUNT=$("$AWS" ec2 describe-iam-instance-profile-associations \
  --filters Name=instance-id,Values="$INSTANCE_ID" \
  --query "length(IamInstanceProfileAssociations[?State!='disassociated'])" \
  --output text)

PROFILE_ARN=$("$AWS" iam get-instance-profile \
  --instance-profile-name "$PROFILE_NAME" \
  --query 'InstanceProfile.Arn' \
  --output text)

if [[ "$ASSOC_COUNT" == "0" ]]; then

    "$AWS" ec2 associate-iam-instance-profile \
      --instance-id "$INSTANCE_ID" \
      --iam-instance-profile Name="$PROFILE_NAME"

    echo "[CREATE] IAM association"

elif [[ "$ASSOC_COUNT" == "1" ]]; then

    CURRENT_ARN=$("$AWS" ec2 describe-iam-instance-profile-associations \
      --filters Name=instance-id,Values="$INSTANCE_ID" \
      --query "IamInstanceProfileAssociations[?State=='associated'].IamInstanceProfile.Arn | [0]" \
      --output text)

    if [[ "$CURRENT_ARN" != "$PROFILE_ARN" ]]; then
        echo "ERROR: Unexpected IAM profile or association state"
        exit 1
    fi

    echo "[REUSE] IAM association"

else

    echo "ERROR: Multiple IAM associations found"
    exit 1

fi

echo "=============================="
echo "IAM CONFIGURATION READY"
echo "Role: $ROLE_NAME"
echo "Profile: $PROFILE_NAME"
echo "Instance: $INSTANCE_ID"
echo "=============================="
