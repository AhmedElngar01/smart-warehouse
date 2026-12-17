# Real AWS Automation Guide

## Prerequisites

- Existing AWS infrastructure.
- Ubuntu EC2 instance.
- AWS CLI v2.
- Docker and Docker Compose.
- Running Stockly application.
- Mounted EBS data volume.
- Configured private S3 bucket.
- Authorized EC2 IAM instance profile.

## Configuration

Create local configuration files from the templates:

    cp scripts/aws-real/config.env.example scripts/aws-real/config.env
    cp scripts/aws-real/resources.env.example scripts/aws-real/resources.env

Populate both files with the actual deployment values.

Protect configuration files:

    chmod 600 scripts/aws-real/config.env
    chmod 600 scripts/aws-real/resources.env

These files must not be committed to GitHub.

## Account Verification

Set the expected AWS account:

    export EXPECTED_ACCOUNT=YOUR_AWS_ACCOUNT_ID

## Resource Discovery

    bash scripts/aws-real/discover-resources.sh

This operation discovers existing resources.
It does not provision new infrastructure.

## Unified Deployment Verification

    bash scripts/aws-real/verify-deployment.sh

Expected result:

    PASSED: 22
    FAILED: 0

## Cloud Backup Configuration

Create a root-owned configuration directory:

    sudo install -d -m 700 /etc/stockly

Configure the actual S3 bucket:

    printf 'S3_BUCKET=YOUR_BUCKET_NAME\n' | sudo tee /etc/stockly/cloud-backup.env

    sudo chmod 600 /etc/stockly/cloud-backup.env

## Install Cloud Automation

    sudo bash scripts/aws-real/install-cloud-automation.sh

## Check Backup Timer

    systemctl list-timers --all | grep stockly

## Check Backup Logs

    sudo journalctl -u stockly-cloud-backup.service -n 20 --no-pager

## Run Manual Cloud Backup

    sudo systemctl start stockly-cloud-backup.service

## Local Backup Retention Dry Run

    sudo env S3_BUCKET=YOUR_BUCKET_NAME bash scripts/aws-real/cleanup-local-backups.sh --dry-run

Automatic local deletion is not enabled.

## S3 Lifecycle Configuration

Inspect existing lifecycle rules before making changes.

The supplied backup-lifecycle.json contains rules
for the backups/database/ prefix only.

Applying this configuration replaces existing
bucket lifecycle rules. Review and merge any
existing rules before applying it.

## Security Notes

Never commit:

- Application environment files.
- Deployment configuration files.
- AWS credentials.
- SSH private keys.
- Database backups.
- User passwords.

The unified verification workflow includes an
AWS account guard. Individual scripts must still
be executed against the intended AWS account.

Real infrastructure creation was tested in simulation.
The real AWS deployment was provisioned manually.
