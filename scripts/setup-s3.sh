#!/usr/bin/env bash
set -euo pipefail

BUCKET="${S3_BUCKET:-stockly-product-images}"
NETWORK="${DOCKER_NETWORK:-smart-warehouse_default}"
IMAGE="localstack/localstack:3.8.1"

cd "$(dirname "$0")/.."

echo "Checking Docker network..."

docker network inspect "$NETWORK" >/dev/null

if ! docker container inspect localstack >/dev/null 2>&1; then
    docker run -d \
        --name localstack \
        --restart unless-stopped \
        --network "$NETWORK" \
        -e SERVICES=s3 \
        -e AWS_DEFAULT_REGION=us-east-1 \
        "$IMAGE"
else
    docker start localstack >/dev/null
fi

bash scripts/wait-for-s3.sh

aws_local() {
    docker exec \
        -e AWS_ACCESS_KEY_ID=test \
        -e AWS_SECRET_ACCESS_KEY=test \
        localstack awslocal "$@"
}

echo "Checking S3 bucket..."

if ! aws_local s3api head-bucket --bucket "$BUCKET"; then
    aws_local s3 mb "s3://$BUCKET"
fi

echo "Enabling bucket versioning..."

aws_local s3api put-bucket-versioning \
    --bucket "$BUCKET" \
    --versioning-configuration Status=Enabled

echo "Blocking public access..."

aws_local s3api put-public-access-block \
    --bucket "$BUCKET" \
    --public-access-block-configuration \
BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

echo "Verifying S3 configuration..."

aws_local s3api get-bucket-versioning \
    --bucket "$BUCKET"

aws_local s3api get-public-access-block \
    --bucket "$BUCKET"

aws_local s3 ls "s3://$BUCKET" --recursive

echo "S3 setup completed successfully."
