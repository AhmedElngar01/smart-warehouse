# Stockly - Phase 2
## AWS Simulation and Infrastructure Automation

Date: December 17, 2026

## 1. Objective

Validate AWS infrastructure provisioning, security
configuration, automation, repeatability, and storage
recovery before deploying to real AWS.

## 2. Environment

- Ubuntu 24.04 LTS
- VMware Workstation
- Docker
- AWS CLI v2
- Moto Server 5.0.28
- Region: us-east-1
- Availability Zone: us-east-1a

Two isolated simulation environments were used:

- Original environment: localhost:5000
- Fresh environment: localhost:5001

## 3. Infrastructure

| Resource | Configuration |
|---|---|
| VPC | 10.0.0.0/16 |
| Public Subnet | 10.0.1.0/24 |
| Private Subnet | 10.0.2.0/24 |
| Internet Gateway | Attached to VPC |
| Public Route Table | Default route through IGW |
| Private Route Table | Local routing only |
| Security Group | Restricted SSH and public HTTP |
| EC2 | t3.small |
| Root Volume | Requested 20 GiB gp3 |
| Data Volume | 10 GiB encrypted gp3 |
| S3 | Private, versioned, AES256 |
| IAM Role | Simulated LabRole |
| Instance Profile | Simulated LabInstanceProfile |

## 4. Automation Scripts

- scripts/aws/aws-sim
- scripts/aws/create-network.sh
- scripts/aws/create-security.sh
- scripts/aws/create-ec2.sh
- scripts/aws/create-ebs.sh
- scripts/aws/create-s3.sh
- scripts/aws/create-iam.sh
- scripts/aws/deploy-infrastructure.sh

The unified deployment script provisions resources
in dependency order and executes integration tests.

## 5. Reproduction

Install Docker and AWS CLI v2.

Start the original simulator:

    docker run -d \
      --name stockly-aws-simulator \
      -p 127.0.0.1:5000:5000 \
      motoserver/moto:5.0.28

Deploy infrastructure:

    bash scripts/aws/deploy-infrastructure.sh

Verify resource counts:

    bash tests/aws/test-idempotency.sh

For isolated fresh environment testing:

    docker run -d \
      --name stockly-aws-fresh-test \
      -p 127.0.0.1:5001:5000 \
      motoserver/moto:5.0.28

    STOCKLY_SIM_PORT=5001 bash scripts/aws/deploy-infrastructure.sh

    STOCKLY_SIM_PORT=5001 bash tests/aws/test-idempotency.sh

## 6. Experimental Results

| Experiment | Duration | Result |
|---|---|---|
| Original environment redeployment | 46 seconds | PASS |
| Fresh environment deployment | 56 seconds | PASS |
| Fresh environment redeployment | 49 seconds | PASS |

### Integration Testing

- Total: 22
- Passed: 21
- Failed: 0
- Skipped: 1

### Idempotency Testing

Original environment:

- Passed: 14
- Failed: 0

Fresh environment:

- Passed: 14
- Failed: 0

All 14 resource count checks returned exactly one
matching resource in each environment.

## 7. S3 Functional Testing

Successfully verified:

- Object upload
- Object listing
- Object update
- Object versioning
- Latest version download
- Byte-level data integrity
- Previous version recovery
- AES256 encryption metadata
- Preservation of both object versions after redeployment

## 8. Application Isolation

The existing local application remained operational
throughout simulation testing.

- Frontend: Healthy
- Backend: Healthy
- Database: Healthy
- LocalStack: Healthy
- HTTP response: 200 OK

## 9. Security

The simulation wrapper uses dummy credentials and
restricts endpoints to localhost ports 5000 and 5001.

No real AWS credentials were required.

The simulation IAM role and profile must not be
created or modified in AWS Academy.

Real deployment must use the existing authorized
LabInstanceProfile and appropriate security rules.

## 10. Limitations

IMDSv2 was requested during EC2 provisioning but
Moto returned null for MetadataOptions.

The modification API returned HTTP 500.

Runtime validation of IMDSv2 remains pending on AWS.

Moto does not provide actual EC2 virtual machines,
physical EBS filesystems, or real network enforcement.

IAM permission enforcement requires real AWS testing.

Sequential redeployment was verified. Concurrent
deployment and automatic repair of partially created
infrastructure were not tested.

Simulation resources may be lost when Moto stops.

## 11. Conclusion

Phase 2 successfully demonstrated repeatable AWS
infrastructure simulation and automated validation.

The next phase is real AWS infrastructure provisioning,
application deployment, security validation, and
backup and recovery testing.
