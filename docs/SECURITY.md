# Infrastructure Security

## Network Security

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

## Production Improvements

- Use HTTPS.
- Replace all demonstration credentials.
- Use an EC2 IAM role instead of static AWS credentials.
- Apply least-privilege IAM permissions.
- Install operating system security updates.
- Independently test unauthorized network access.
- Review and test firewall rules on the target host.

The local security configuration is not a formal
production security audit.
