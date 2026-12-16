# AWS Deployment Plan

## Deployment Status

The application has been deployed and tested in a local
VMware and LocalStack environment.

Deployment to real AWS infrastructure remains pending.

## Proposed AWS Resources

| Resource | Proposed Configuration |
|---|---|
| Region | us-east-1 |
| EC2 | t3.small, subject to availability |
| Operating system | Ubuntu 24.04 LTS |
| VPC | Dedicated application VPC |
| Public subnet | EC2 application host |
| Private subnet | Reserved for private resources |
| EBS | Additional 10 GB gp3 volume |
| S3 | Private product image bucket |
| IAM | Least-privilege EC2 instance role |
| Security Group | Restricted inbound access |

## Deployment Procedure

1. Create the VPC and required subnets.
2. Configure internet gateway and route tables.
3. Create the EC2 security group.
4. Launch an Ubuntu EC2 instance.
5. Attach a dedicated EBS volume.
6. Identify and prepare the new storage device.
7. Install Docker and Docker Compose.
8. Clone the approved application repository.
9. Create a private S3 bucket.
10. Enable bucket versioning and public access blocking.
11. Configure the EC2 IAM role.
12. Configure application environment variables.
13. Deploy the application using Docker Compose.
14. Validate application connectivity and storage.
15. Configure AWS-compatible backup automation.
16. Test persistence, security, and recovery.

## AWS Environment Configuration

Set the AWS region and actual S3 bucket name.

Leave the following variables empty when using
the default AWS SDK credential provider and EC2 IAM role:

    S3_ENDPOINT=
    S3_PUBLIC_ENDPOINT=
    AWS_ACCESS_KEY_ID=
    AWS_SECRET_ACCESS_KEY=

Do not use LocalStack test credentials on real AWS.

## Required Adaptations

The local deployment and S3 automation scripts currently
target LocalStack and must be adapted for real AWS.

The EC2 instance role must provide the required S3
permissions without embedding access keys in the repository.

AWS-specific backup and recovery procedures must be
implemented and validated before production deployment.

The proposed architecture is subject to AWS Academy
Learner Lab permissions, service availability, and budget.
