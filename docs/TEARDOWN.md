# Safe Deployment Teardown

## Temporary Shutdown

Before stopping EC2:

- Verify the latest SQL backup.
- Confirm backup upload to S3.
- Preserve screenshots and validation logs.
- Stop application containers if required.
- Stop EC2 without terminating it.

## Resume Deployment

Start the lab and EC2 instance.
Retrieve the current public IPv4 address.
Connect through SSH and verify storage.

    findmnt /mnt/warehouse-data
    docker compose up -d
    docker compose ps
    curl -fsS http://localhost/api/health

## Permanent Cleanup

Execute only after presentation and final approval.

1. Preserve source code, reports and evidence.
2. Export and verify database and image backups.
3. Disable scheduled backup services.
4. Terminate the EC2 instance.
5. Verify root-volume deletion.
6. Delete approved retained EBS volumes.
7. Delete unnecessary EBS snapshots.
8. Remove S3 objects, versions and delete markers.
9. Delete the project S3 bucket.
10. Delete project security groups.
11. Remove subnet and route-table dependencies.
12. Detach and delete the Internet Gateway.
13. Delete subnets and custom route tables.
14. Delete the project VPC.
15. Verify remaining billable resources.

## Safety Rules

- Verify AWS account, region and resource identifiers.
- Never delete shared resources or the Academy LabRole.
- Never delete the only recoverable backup.
- Do not use Academy Reset for routine shutdown.
- Do not execute docker compose down -v blindly.

## Cost Considerations

EBS, S3 and snapshots may continue incurring
charges while EC2 is stopped.

## Validation Status

Temporary shutdown and restart were tested.
Temporary EBS recovery volume cleanup passed.
Permanent teardown remains pending until approval.
