#!/usr/bin/env bash
set -euo pipefail

for i in $(seq 1 60); do
    if docker exec \
        -e AWS_ACCESS_KEY_ID=test \
        -e AWS_SECRET_ACCESS_KEY=test \
        localstack awslocal s3 ls >/dev/null 2>&1; then
        echo "LocalStack S3 is ready."
        exit 0
    fi
    sleep 2
done

echo "ERROR: LocalStack S3 is not ready."
exit 1
