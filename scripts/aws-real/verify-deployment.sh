#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "========================================"
echo " STOCKLY AWS DEPLOYMENT VERIFICATION"
echo "========================================"

bash "$DIR/discover-resources.sh"

bash "$DIR/../aws/validate-real-aws.sh"

echo "========================================"
echo " DEPLOYMENT VERIFICATION SUCCESSFUL"
echo " No infrastructure changes performed"
echo "========================================"
