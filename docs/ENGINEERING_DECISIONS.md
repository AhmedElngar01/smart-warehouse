# Engineering Decisions and Experiments

## 1. Container Build Strategy

### Alternatives

- Single-stage Docker build.
- Multi-stage Docker build.

### Selected Approach

Multi-stage Docker build for the frontend.

The build stage uses Node.js and npm.
The runtime stage uses Nginx and the compiled
frontend assets without the Node.js build toolchain.

### Measured Experiment

Date: December 18, 2026.
Environment: Real AWS EC2 t3.small.

| Metric | Single-stage | Multi-stage |
|---|---:|---:|
| Docker image ls size | 294 MB | 74.2 MB |
| Docker image inspect size | 75,551,005 bytes | 21,120,339 bytes |
| Frontend HTTP | 200 | 200 |
| Backend connectivity | Passed | Passed |
| Database connectivity | Passed | Passed |

Displayed image size reduction:

(294 - 74.2) / 294 * 100 = 74.76%

Displayed image size saved: 219.8 MB.

The two Docker size-reporting commands produced
different values. The primary comparison consistently
uses docker image ls for both images.

The experimental container was isolated on a
loopback-only port and connected to the existing
application network.

### Limitations

- Different Nginx installation methods were used.
- Build cache conditions were not controlled.
- Build times were not directly compared.
- Full functional equivalence and load performance
  were not established.

## 2. Compute Instance Selection

### Alternatives

- t3.micro
- t3.small
- t3.medium

### Selected Approach

AWS EC2 t3.small with 2 vCPUs and 2 GiB RAM.

The selected instance provides a practical balance
between resource availability and educational lab cost.

### Observed Resource Usage

| Container | Image Size | Memory Usage |
|---|---:|---:|
| Frontend | 74.2 MB | 9.637 MiB |
| Backend | 295 MB | 38.37 MiB |
| Database | 1.1 GB | 433.4 MiB |

Combined observed container memory: 481.4 MiB.

These measurements represent a point-in-time
observation, not a sustained workload benchmark.

The alternative instance types were considered
but were not independently benchmarked.

## 3. Persistent Storage Strategy

### Alternatives

- Container writable-layer storage.
- Root-volume bind mounts.
- Dedicated EBS data volume and S3 object storage.

### Selected Approach

Dedicated encrypted gp3 EBS storage for MySQL data
and local backup files, combined with private S3
storage for product images and cloud backups.

### Justification

- Data remains independent of container recreation.
- Dedicated storage supports EBS snapshots.
- S3 versioning supports object recovery.
- Separate storage services simplify backup management.

### Validation

- Persistent storage survived instance restart.
- SQL backup and restore succeeded.
- S3 previous-version recovery succeeded.
- EBS snapshot recovery succeeded.
- Recovered backup SHA-256 checksums matched.

Recovery was tested on the existing EC2 instance,
not an independent disaster recovery host.

## Technical References

- Docker multi-stage builds:
  https://docs.docker.com/build/building/multi-stage/

- AWS EC2 T3 instances:
  https://aws.amazon.com/ec2/instance-types/t3/

- Amazon EBS gp3 volumes:
  https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html

- Amazon S3 versioning:
  https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html
