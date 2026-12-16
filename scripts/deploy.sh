#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "================================"
echo "Stockly Application Deployment"
echo "================================"

if [ ! -f .env ]; then
    echo "ERROR: .env file not found."
    exit 1
fi

if ! mountpoint -q /mnt/warehouse-data; then
    echo "ERROR: Storage disk is not mounted."
    exit 1
fi

echo "Checking Docker..."

docker info >/dev/null

echo "Validating Docker Compose..."

docker compose config --quiet

echo "Starting database..."

docker compose up -d --wait database

echo "Configuring LocalStack S3..."

bash scripts/setup-s3.sh

echo "Building and deploying application..."

docker compose up -d --build --wait

echo "Checking application status..."

docker compose ps

echo "Testing frontend availability..."

curl --fail --silent --show-error \
    http://127.0.0.1:3000/ > /dev/null

echo "================================"
echo "Deployment completed successfully."
echo "================================"
