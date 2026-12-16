# Local Deployment Guide

## Tested Environment

- VMware virtual machine.
- Ubuntu 24.04 LTS.
- 4 CPU cores.
- Approximately 4 GB RAM.
- 100 GB system disk.
- Additional 10 GB data disk.
- Docker Compose v2.
- LocalStack 3.8.1.

## Prerequisites

Install the required server packages:

    sudo bash scripts/setup-server.sh

Log out and log back in after Docker group configuration.

## Persistent Storage

Identify the dedicated storage device:

    lsblk -f

The storage device must already contain an ext4 filesystem.
Do not format an existing disk containing important data.

Mount the selected device:

    sudo bash scripts/setup-storage.sh DEVICE_PATH

The expected mount point is:

    /mnt/warehouse-data

## Environment Configuration

Create a private environment file:

    cp .env.example .env
    chmod 600 .env

Configure secure database passwords and a JWT secret.

For local S3 simulation, configure:

    DATA_DIR=/mnt/warehouse-data
    APP_PORT=3000
    AWS_REGION=us-east-1
    S3_BUCKET=stockly-product-images
    S3_ENDPOINT=http://localstack:4566
    S3_PUBLIC_ENDPOINT=http://localhost:4566
    AWS_ACCESS_KEY_ID=test
    AWS_SECRET_ACCESS_KEY=test

The test credentials are for LocalStack only.

## Deployment

    bash scripts/deploy.sh
    docker compose ps

Access the application using:

    http://VM_IP:3000

## S3 Browser Access

Find the LocalStack container IP:

    docker inspect localstack --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'

Create an SSH tunnel from the client machine:

    ssh -N -L 127.0.0.1:4566:LOCALSTACK_IP:4566 USER@VM_IP

Keep the tunnel running while accessing S3 product images.

## Automation

Configure the trusted client IP and network interface:

    sudo bash scripts/setup-firewall.sh TRUSTED_IP INTERFACE
    sudo bash scripts/setup-automation.sh TRUSTED_IP INTERFACE

Review firewall settings before applying them remotely.

The original local automation was tested successfully.
The portable installer requires a separate runtime test
before production use.
