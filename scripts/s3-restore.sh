#!/usr/bin/env bash
set -euo pipefail

BUCKET="${S3_BUCKET:-stockly-product-images}"
BACKUP_DIR="${S3_BACKUP_DIR:-/mnt/warehouse-data/backups/s3}"

mountpoint -q /mnt/warehouse-data || {
    echo "ERROR: Storage disk is not mounted."
    exit 1
}

if [ ! -d "$BACKUP_DIR" ]; then
    echo "ERROR: Backup directory not found."
    exit 1
fi

if [ -z "$(find "$BACKUP_DIR" -type f -print -quit)" ]; then
    echo "ERROR: Backup directory is empty."
    exit 1
fi

aws_local() {
    docker exec \
        -e AWS_ACCESS_KEY_ID=test \
        -e AWS_SECRET_ACCESS_KEY=test \
        localstack awslocal "$@"
}

echo "Starting S3 recovery..."

if ! aws_local s3api head-bucket --bucket "$BUCKET"; then
    aws_local s3 mb "s3://$BUCKET"
fi

aws_local s3api put-bucket-versioning \
    --bucket "$BUCKET" \
    --versioning-configuration Status=Enabled

aws_local s3api put-public-access-block \
    --bucket "$BUCKET" \
    --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

RESTORE_DIR=$(docker exec localstack mktemp -d)
trap 'docker exec localstack rm -rf "$RESTORE_DIR"' EXIT

docker cp "$BACKUP_DIR/." "localstack:$RESTORE_DIR/"

while IFS= read -r -d '' file; do
    key="${file#"$BACKUP_DIR"/}"
    if ! aws_local s3api head-object --bucket "$BUCKET" --key "$key" >/dev/null 2>&1; then
        aws_local s3 cp "$RESTORE_DIR/$key" "s3://$BUCKET/$key"
    fi
done < <(find "$BACKUP_DIR" -type f -print0)

aws_local s3 ls "s3://$BUCKET" --recursive

echo "S3 recovery completed successfully."
