# Infrastructure Security

## Local Network Security

The local environment implements restricted inbound access
using UFW and Docker DOCKER-USER firewall rules.

| Port | Service | Access |
|---|---|---|
| 22 | SSH | Trusted client |
| 3000 | Web application | Trusted client |
| 3306 | MySQL | Internal Docker network |
| 4566 | LocalStack S3 | Internal network and SSH tunnel |

Docker-level firewall rules supplement UFW because Docker
published ports may bypass ordinary UFW filtering.

## Application Security

- JWT-based authentication.
- Password hashing using bcrypt.
- Role-based access control.
- Company-specific application data.
- Restricted database network exposure.

## Object Storage Security

- S3 bucket versioning enabled.
- Public access blocking configured.
- Temporary presigned URLs for product images.
- LocalStack credentials used only for simulation.

## Secret Management

Environment files, private keys, database backups,
runtime data, and virtual machine files must not be
committed to GitHub.

Git and Docker ignore rules exclude sensitive files
and backup artifacts.

## Local Environment Improvements

- Use HTTPS.
- Replace all demonstration credentials.
- Use an EC2 IAM role instead of static AWS credentials.
- Apply least-privilege IAM permissions.
- Install operating system security updates.
- Independently test unauthorized network access.
- Review and test firewall rules on the target host.

The local security configuration is not a formal
production security audit.


---

## Real AWS Security

### Network Controls

| Port | Service | Exposure |
|---|---|---|
| 22 | SSH | Restricted administrator source IP |
| 80 | HTTP | Public application access |
| 3000 | Backend API | Internal Docker network |
| 3306 | MySQL | Internal Docker network |

The VPC contains public and private subnets.
The EC2 application instance runs in the public subnet.
The private subnet is provisioned but contains no workload.

### Identity and Access Management

The EC2 instance uses the AWS Academy LabRole through
its instance profile rather than static AWS access keys.

IMDSv2 is required.

### Verified IAM Permission Matrix

| Action | Observed Result |
|---|---|
| sts:GetCallerIdentity | Allowed |
| s3:ListBucket | Allowed |
| s3:GetObject | Allowed |
| s3:PutObject | Allowed |
| ec2:CreateSnapshot | Allowed |
| ec2:CreateVolume | Allowed |
| iam:ListUsers | Allowed |
| organizations:DescribeOrganization | Denied |

The denied action returned AccessDeniedException on
December 18, 2026.

The preconfigured LabRole is an AWS Academy constraint.
The experiment does not establish full least privilege.

### Application Authorization

Seven worker API authorization checks passed.

Workers could access their assigned warehouse but
were denied access to other warehouses, company-wide
dashboards and administrative user management endpoints.

Worker stock-in and stock-out operations were verified.

### Storage and Secrets

- Encrypted EBS data volume.
- Private S3 bucket with public access blocking.
- S3 versioning and AES256 encryption.
- Temporary presigned product image URLs.
- Local environment file permissions set to 600.
- Runtime configuration and private keys excluded from Git.

A tracked-filename check found no matching environment
configuration or private-key files. This was not a
complete Git history or secret-content audit.

### Remaining Production Improvements

- Configure HTTPS and secure transport.
- Replace the Academy role with a custom least-privilege
  role where account permissions allow.
- Review token storage and authentication hardening.
- Upgrade Node.js to a supported newer runtime.
- Perform independent penetration and load testing.
- Improve graceful application shutdown.
