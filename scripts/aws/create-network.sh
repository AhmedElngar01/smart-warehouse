#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AWS="$ROOT/scripts/aws/aws-sim"

REGION="us-east-1"
AZ="us-east-1a"

echo "Checking existing Stockly network..."

COUNT=$("$AWS" ec2 describe-vpcs   --filters Name=tag:Name,Values=stockly-vpc   --query 'length(Vpcs)' --output text)

if [[ "$COUNT" == "1" ]]; then

    VPC_ID=$("$AWS" ec2 describe-vpcs       --filters Name=tag:Name,Values=stockly-vpc       --query 'Vpcs[0].VpcId' --output text)

    echo "[REUSE] VPC: $VPC_ID"

    PUBLIC_SUBNET=$("$AWS" ec2 describe-subnets       --filters Name=vpc-id,Values="$VPC_ID"       Name=tag:Name,Values=stockly-public-subnet       --query 'Subnets[0].SubnetId' --output text)

    PRIVATE_SUBNET=$("$AWS" ec2 describe-subnets       --filters Name=vpc-id,Values="$VPC_ID"       Name=tag:Name,Values=stockly-private-subnet       --query 'Subnets[0].SubnetId' --output text)

    IGW_ID=$("$AWS" ec2 describe-internet-gateways       --filters Name=attachment.vpc-id,Values="$VPC_ID"       Name=tag:Name,Values=stockly-igw       --query 'InternetGateways[0].InternetGatewayId'       --output text)

    PUBLIC_RT=$("$AWS" ec2 describe-route-tables       --filters Name=vpc-id,Values="$VPC_ID"       Name=tag:Name,Values=stockly-public-rt       --query 'RouteTables[0].RouteTableId' --output text)

    PRIVATE_RT=$("$AWS" ec2 describe-route-tables       --filters Name=vpc-id,Values="$VPC_ID"       Name=tag:Name,Values=stockly-private-rt       --query 'RouteTables[0].RouteTableId' --output text)

    for ID in "$PUBLIC_SUBNET" "$PRIVATE_SUBNET"       "$IGW_ID" "$PUBLIC_RT" "$PRIVATE_RT"; do

        if [[ -z "$ID" || "$ID" == "None" ]]; then
            echo "ERROR: Existing network is incomplete"
            exit 1
        fi

    done

    echo "[REUSE] Public Subnet: $PUBLIC_SUBNET"
    echo "[REUSE] Private Subnet: $PRIVATE_SUBNET"
    echo "[REUSE] Internet Gateway: $IGW_ID"
    echo "[REUSE] Public Route Table: $PUBLIC_RT"
    echo "[REUSE] Private Route Table: $PRIVATE_RT"

    echo "=============================="
    echo "EXISTING NETWORK RESOURCES FOUND"
    echo "=============================="

    exit 0

elif [[ "$COUNT" != "0" ]]; then

    echo "ERROR: Multiple Stockly VPCs found"
    exit 1

fi

echo "Creating Stockly VPC..."

VPC_ID=$("$AWS" ec2 create-vpc \
  --cidr-block 10.0.0.0/16 \
  --tag-specifications \
  'ResourceType=vpc,Tags=[{Key=Name,Value=stockly-vpc}]' \
  --query 'Vpc.VpcId' \
  --output text)

"$AWS" ec2 wait vpc-available \
  --vpc-ids "$VPC_ID"

"$AWS" ec2 modify-vpc-attribute \
  --vpc-id "$VPC_ID" \
  --enable-dns-support '{"Value":true}'

"$AWS" ec2 modify-vpc-attribute \
  --vpc-id "$VPC_ID" \
  --enable-dns-hostnames '{"Value":true}'

echo "VPC: $VPC_ID"

echo "Creating public subnet..."

PUBLIC_SUBNET=$("$AWS" ec2 create-subnet \
  --vpc-id "$VPC_ID" \
  --cidr-block 10.0.1.0/24 \
  --availability-zone "$AZ" \
  --tag-specifications \
  'ResourceType=subnet,Tags=[{Key=Name,Value=stockly-public-subnet}]' \
  --query 'Subnet.SubnetId' \
  --output text)

"$AWS" ec2 modify-subnet-attribute \
  --subnet-id "$PUBLIC_SUBNET" \
  --map-public-ip-on-launch

echo "Creating private subnet..."

PRIVATE_SUBNET=$("$AWS" ec2 create-subnet \
  --vpc-id "$VPC_ID" \
  --cidr-block 10.0.2.0/24 \
  --availability-zone "$AZ" \
  --tag-specifications \
  'ResourceType=subnet,Tags=[{Key=Name,Value=stockly-private-subnet}]' \
  --query 'Subnet.SubnetId' \
  --output text)

echo "Creating Internet Gateway..."

IGW_ID=$("$AWS" ec2 create-internet-gateway \
  --tag-specifications \
  'ResourceType=internet-gateway,Tags=[{Key=Name,Value=stockly-igw}]' \
  --query 'InternetGateway.InternetGatewayId' \
  --output text)

"$AWS" ec2 attach-internet-gateway \
  --internet-gateway-id "$IGW_ID" \
  --vpc-id "$VPC_ID"

echo "Creating public route table..."

PUBLIC_RT=$("$AWS" ec2 create-route-table \
  --vpc-id "$VPC_ID" \
  --tag-specifications \
  'ResourceType=route-table,Tags=[{Key=Name,Value=stockly-public-rt}]' \
  --query 'RouteTable.RouteTableId' \
  --output text)

"$AWS" ec2 create-route \
  --route-table-id "$PUBLIC_RT" \
  --destination-cidr-block 0.0.0.0/0 \
  --gateway-id "$IGW_ID"

"$AWS" ec2 associate-route-table \
  --route-table-id "$PUBLIC_RT" \
  --subnet-id "$PUBLIC_SUBNET"

echo "Creating private route table..."

PRIVATE_RT=$("$AWS" ec2 create-route-table \
  --vpc-id "$VPC_ID" \
  --tag-specifications \
  'ResourceType=route-table,Tags=[{Key=Name,Value=stockly-private-rt}]' \
  --query 'RouteTable.RouteTableId' \
  --output text)

"$AWS" ec2 associate-route-table \
  --route-table-id "$PRIVATE_RT" \
  --subnet-id "$PRIVATE_SUBNET"

echo ""
echo "=============================="
echo "NETWORK CREATION SUCCESSFUL"
echo "=============================="
echo "VPC: $VPC_ID"
echo "Public Subnet: $PUBLIC_SUBNET"
echo "Private Subnet: $PRIVATE_SUBNET"
echo "Internet Gateway: $IGW_ID"
echo "Public Route Table: $PUBLIC_RT"
echo "Private Route Table: $PRIVATE_RT"
