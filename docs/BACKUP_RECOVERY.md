# Backup and Recovery

## Database Backup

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

## Limitations

- Backups are stored on the same local data disk.
- Separate off-site backups are required for disaster recovery.
- S3 backup preserves current objects, not complete version history.
- LocalStack native persistence was not reliable in the tested setup.
- Automatic startup recovery was implemented and tested.
- Standalone LocalStack restart recovery requires manual intervention.
- Backup scripts require further production hardening.
