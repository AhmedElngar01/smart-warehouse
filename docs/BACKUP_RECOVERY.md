# Backup and Recovery

## Local and VMware Database Backup

MySQL logical backups are generated using mysqldump,
compressed using gzip, and checked for compression integrity.

Manual backup:

    sudo bash scripts/db-backup.sh

Backup location:

    /mnt/warehouse-data/backups/database/

Automatic backup interval: 10 minutes.

## Database Recovery

    sudo bash scripts/db-restore.sh

The recovery script restores a backup into a separate
recovery database rather than replacing the live database.

## S3 Backup

    sudo bash scripts/s3-backup.sh

Backup location:

    /mnt/warehouse-data/backups/s3/

Automatic backup interval: 5 minutes.

## S3 Recovery

    sudo bash scripts/s3-restore.sh

The recovery procedure recreates a missing bucket,
configures versioning and public access blocking,
and restores missing objects.

A systemd recovery service runs during host startup.

## Automation Monitoring

    systemctl list-timers --all | grep warehouse

    sudo journalctl -u warehouse-db-backup.service -n 20

    sudo journalctl -u warehouse-s3-backup.service -n 20

    sudo journalctl -u warehouse-s3-restore.service -n 20

## Backup Retention

The cleanup script identifies database backups older
than the configured retention period.

It currently operates in dry-run mode and does not
automatically delete backups.

## Local Environment Limitations

- Backups are stored on the same local data disk.
- Separate off-site backups are required for disaster recovery.
- S3 backup preserves current objects, not complete version history.
- LocalStack native persistence was not reliable in the tested setup.
- Automatic startup recovery was implemented and tested.
- Standalone LocalStack restart recovery requires manual intervention.
- Backup scripts require further production hardening.


---

## Real AWS Backup and Recovery

### Persistent EBS Storage

- Dedicated 10 GiB encrypted gp3 data volume.
- ext4 filesystem mounted at /mnt/warehouse-data.
- Persistent UUID-based mount configuration.
- MySQL data stored outside the container writable layer.
- Docker startup protected by a storage mount dependency.

### Automated Cloud Backup

The cloud backup service generates compressed MySQL
logical backups, validates gzip integrity and uploads
the backup to a private AWS S3 bucket.

Service: stockly-cloud-backup.service
Timer: stockly-cloud-backup.timer

Configured recurring interval: one hour.

Monitoring:

    systemctl list-timers --all | grep stockly
    sudo journalctl -u stockly-cloud-backup.service -n 30

### S3 Protection and Recovery

- Public access blocking enabled.
- Bucket versioning enabled.
- Server-side AES256 encryption verified.
- Backup download and SQL restoration verified.
- Previous object version recovery verified.
- Database backup lifecycle expiration configured for 30 days.
- Noncurrent backup versions configured for 7-day expiration.

Lifecycle configuration was verified; actual expiration
over the configured retention period was not observed.

### EBS Snapshot Recovery Test

Completed on December 18, 2026.

1. Generate and verify a database backup.
2. Stop application services and synchronize disk writes.
3. Create an encrypted EBS snapshot.
4. Restart the application.
5. Wait for snapshot completion.
6. Create and attach a temporary recovery volume.
7. Mount the recovery filesystem read-only.
8. Verify the recovered backup checksum and gzip integrity.
9. Restore SQL into a separate recovery database.
10. Compare original and recovered record counts.
11. Unmount, detach and delete the temporary volume.
12. Verify the original data mount and application health.

Result: PASS.

The original and recovered compressed backup checksums
matched. The recovered database contained 12 tables.

The original data volume and completed snapshot were retained.

### Recovery Scope and Limitations

The experiment verified logical SQL recovery from an
EBS snapshot. It did not demonstrate raw MySQL filesystem
recovery or complete cross-region disaster recovery.

Recovery was performed on the existing EC2 instance.
An independent recovery host was not tested.
