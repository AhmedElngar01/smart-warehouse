# Stockly — Real AWS Cloud Deployment

## 1. Project Overview

Stockly is a containerized smart warehouse management
application deployed on real AWS infrastructure using
AWS Academy Learner Lab.

Deployment date: December 17, 2026.

## 2. Infrastructure Configuration

| Component | Configuration |
|---|---|
| AWS Region | us-east-1 |
| Availability Zone | us-east-1a |
| VPC | 10.0.0.0/16 |
| Public Subnet | 10.0.1.0/24 |
| Private Subnet | 10.0.2.0/24 |
| EC2 Instance | t3.small |
| Operating System | Ubuntu 24.04 LTS |
| CPU | 2 vCPUs |
| RAM | 2 GiB |
| Swap | 2 GiB |
| Root Volume | 20 GiB gp3 |
| Data Volume | 10 GiB encrypted gp3 |
| IAM | LabRole / LabInstanceProfile |
| Object Storage | Amazon S3 |

## 3. Application Architecture

The application consists of three Docker containers:

- Frontend: React and Nginx.
- Backend: Node.js and Express.
- Database: MySQL 8.

The frontend is accessible through HTTP port 80.
Backend and database ports are not publicly exposed.

Persistent database storage is mounted at
/mnt/warehouse-data using a dedicated EBS volume.

Product images are stored in a private S3 bucket
and accessed using temporary presigned URLs.

## 4. Network and Security

- Custom VPC with public and private subnets.
- Internet Gateway attached to the VPC.
- Public subnet has an internet route.
- Private subnet has no internet route.
- SSH restricted to the administrator IP.
- HTTP allowed for application demonstration.
- MySQL and backend ports are not publicly accessible.
- IMDSv2 is required.
- EBS encryption is enabled.
- S3 public access is blocked.
- S3 encryption and versioning are enabled.
- AWS access uses an EC2 IAM role.
- No static AWS credentials are required.

## 5. Backup and Disaster Recovery

Database backups are compressed and stored on EBS.
A systemd service uploads backups to Amazon S3.

Final backup schedule: every hour.

S3 lifecycle configuration:

- Current database backup expiration: 30 days.
- Noncurrent version expiration: 7 days.
- Expired delete marker cleanup.
- Product images excluded from backup expiration.

A separate database was restored successfully from
an AWS S3 backup.

S3 object version recovery was also demonstrated.

## 6. Automation

The project includes:

- AWS resource discovery.
- AWS account verification.
- Unified infrastructure validation.
- Cloud backup automation.
- Systemd automation installer.
- Backup lifecycle configuration.
- Local backup retention script.
- Deployment configuration templates.

Resource discovery can be repeated without creating
duplicate infrastructure.

Incorrect AWS accounts are rejected by the discovery
and unified verification workflow.

## 7. Validation Results

| Test | Result |
|---|---|
| Infrastructure validation | 22 passed, 0 failed |
| External port validation | 4 passed |
| S3 and IAM security validation | 5 passed |
| Docker application health | PASS |
| EBS persistence after reboot | PASS |
| S3 product image upload | PASS |
| Database backup | PASS |
| Database recovery | PASS |
| S3 version recovery | PASS |
| Scheduled cloud backups | PASS |
| Resource discovery rerun | PASS |
| Incorrect account rejection | PASS |
| Automation installer | PASS |
| Local retention dry run | PASS |

## 8. Functional Application Results

The AWS demonstration included:

- 3 warehouses.
- 3 products.
- Product image uploads to Amazon S3.
- Stock-in and stock-out operations.
- Low-stock alerts.
- Total remaining stock: 891 units.

Database recovery reproduced:

- 11 database tables.
- 3 products.
- 3 warehouses.
- 891 total stock units.
- 6 stock movements.

## 9. Storage Utilization

The dedicated EBS data volume was approximately
3 percent utilized during final testing.

Database backup files occupied approximately 28 KiB
at the time of the storage utilization test.

## 10. Limitations

- Real AWS infrastructure was provisioned manually.
- Automated infrastructure creation was tested
  using the AWS simulation environment.
- Real AWS resource discovery and validation
  were tested against existing resources.
- The private subnet is provisioned but currently
  does not host a separate database instance.
- Database recovery was tested on the same EC2 host
  using a separate database.
- HTTPS is not configured for this demonstration.
- AWS Academy provides a predefined IAM role.
- Local backup deletion was tested in dry-run mode
  only and is not automatically enabled.
- Actual S3 lifecycle expiration requires time
  and has not yet been observed.
- The automation installer was tested on the
  existing deployment, not a fresh EC2 instance.
- Scheduled backups require an operational server.

## 11. Conclusion

Stockly was successfully deployed and validated
on real AWS infrastructure.

The deployment demonstrates cloud networking,
containerization, persistent storage, object storage,
IAM integration, security controls, automation,
backup and recovery, and operational validation.
