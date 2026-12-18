# Infrastructure Testing Results

## Local Environment Validation

| Test | Result |
|---|---|
| Ubuntu VM installation and access | Passed |
| SSH connectivity | Passed |
| Docker installation | Passed |
| Frontend container health | Passed |
| Backend container health | Passed |
| MySQL container health | Passed |
| Browser application access | Passed |
| Dedicated storage disk mounting | Passed |
| Persistent database bind mount | Passed |
| Persistent upload bind mount | Passed |
| Firewall rule configuration | Verified |
| S3 bucket creation | Passed |
| S3 versioning configuration | Verified |
| S3 public access blocking | Verified |
| Product image upload to S3 | Passed |
| Database backup | Passed |
| Database recovery | Passed |
| S3 backup and recovery | Passed |
| Automatic S3 startup recovery | Passed |
| Scheduled backup services | Passed |
| Shell script syntax validation | Passed |

## Database Recovery Results

| Metric | Recovered Value |
|---|---|
| Database tables | 11 |
| Products | 4 |
| Warehouses | 3 |
| Users | 5 |
| Total inventory quantity | 40 |

## S3 Object Validation

A product image was uploaded successfully to LocalStack S3.

- Content type: image/jpeg
- Object size: 15,679 bytes
- Bucket versioning: Enabled
- Public access blocking: Configured

The image was backed up and restored into a separate
recovery bucket with matching object size and ETag.

## Reboot Recovery

LocalStack lost its bucket state after restart in the
tested configuration.

The automatic startup recovery service recreated the
bucket and restored the backed-up image after a VM reboot.

## Remaining Validation and Limitations

- Runtime testing of the revised portable installer.
- Independent unauthorized-client firewall testing.
- Fresh-host deployment validation.
- Full disaster recovery using independent storage.
- Real AWS deployment completed; see the final validation below.


---

## Final Real AWS Validation

Validation period: December 17-18, 2026.
Environment: AWS Academy Learner Lab, us-east-1.
Compute: Ubuntu EC2 t3.small.
Application: Stockly three-tier Docker Compose deployment.

| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| T1 | Application reachability | Browser and HTTP access | Application accessible; HTTP 200 | PASS |
| T2 | Container cooperation | Frontend, backend and database communicate | Three healthy containers; API reports database up | PASS |
| T3 | Data persistence | Records survive restart | EBS mount and application records retained | PASS |
| T4 | Storage protection | Private encrypted storage | S3 public access blocked, versioning enabled, encrypted EBS | PASS |
| T5 | Backup and recovery | Recover database and stored objects | SQL restore, S3 version recovery and EBS snapshot recovery verified | PASS |
| T6 | IAM and security | Required access allowed; restricted access denied | S3 operations allowed; Organizations access denied; worker authorization tests passed | PASS |
| T7 | Automation | Scheduled backup and validation | systemd backup service and AWS validation scripts verified | PASS |
| T8 | Operational failure | Detect backend failure and restore service | API timeout detected; backend restarted; HTTP 200 restored | PASS |

### Additional Validation Results

- Real AWS infrastructure validation: 22/22 checks passed.
- External network and storage security checks: 9/9 passed.
- Worker backend authorization checks: 7/7 passed.
- Low-stock notifications verified for admin and supervisor.
- Docker single-stage and multi-stage functional comparison passed.

### EBS Snapshot Recovery

Date: December 18, 2026.

An encrypted EBS snapshot was used to create a temporary
recovery volume. The recovered filesystem was mounted
read-only and its compressed SQL backup was verified.

- Original and recovered SHA-256 checksums matched.
- Gzip integrity verification passed.
- SQL restored into a separate recovery database.
- Recovery database contained 12 tables.
- Original and recovered record counts matched.
- Temporary recovery volume deleted successfully.
- Original data volume and completed snapshot retained.
- Application health remained operational.

### Operational Failure and Recovery

Date: December 18, 2026.

| Stage | Observed Result |
|---|---|
| Baseline | HTTP 200 |
| Failure injection | Backend stopped manually |
| Backend status | Exited 137 |
| Frontend availability | HTTP 200 |
| API during failure | No HTTP response within curl timeout; code 000 |
| Nginx evidence | Client closed request; status 499 |
| Database status | Healthy |
| Recovery | Backend manually restarted |
| Final API | HTTP 200; database up |
| Final containers | All three healthy |

Verified record counts after recovery:

| Entity | Count |
|---|---:|
| Products | 3 |
| Warehouses | 3 |
| Users | 6 |
| Stock movements | 12 |

### Final Testing Scope

All eight planned test categories passed within the
executed test scope. This is not an independent security
audit or production availability certification.

Remaining limitations include load testing, graceful
backend shutdown, HTTPS, fresh-host installer validation,
full independent disaster recovery, and complete
record-by-record integrity verification.
