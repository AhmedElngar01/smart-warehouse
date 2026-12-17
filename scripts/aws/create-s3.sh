#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

BUCKET="${1:-stockly-sim-storage}"

COUNT=$("$AWS" s3api list-buckets \
  --query "length(Buckets[?Name=='$BUCKET'])" \
  --output text)

if [[ "$COUNT" == "0" ]]; then

    echo "[CREATE] S3 Bucket: $BUCKET"

    "$AWS" s3api create-bucket \
      --bucket "$BUCKET"

else

    echo "[REUSE] S3 Bucket: $BUCKET"

fi

"$AWS" s3api put-public-access-block \
  --bucket "$BUCKET" \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

"$AWS" s3api put-bucket-versioning \
  --bucket "$BUCKET" \
  --versioning-configuration Status=Enabled

"$AWS" s3api put-bucket-encryption \
  --bucket "$BUCKET" \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

echo "[PASS] Public access blocked"
echo "[PASS] Versioning enabled"
echo "[PASS] AES256 encryption configured"

echo "=============================="
echo "S3 BUCKET READY"
echo "Bucket: $BUCKET"
echo "=============================="
