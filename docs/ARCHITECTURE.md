# Stockly - System Architecture

## Overview

Stockly is a containerized smart warehouse management
application designed to manage warehouses, products,
inventory, users, and stock movements.

## Application Components

| Component | Technology | Port |
|---|---|---|
| Frontend | React and Nginx | 3000 (host) |
| Backend | Node.js and Express | 3000 (internal) |
| Database | MySQL 8 | 3306 (internal) |
| Object Storage | LocalStack S3 | 4566 (internal) |
| Host | Ubuntu 24.04 LTS | 22 (SSH) |

## Infrastructure

- Ubuntu virtual machine hosted on VMware.
- Docker and Docker Compose.
- Private Docker bridge network.
- Dedicated 10 GB virtual storage disk.
- Persistent MySQL and application storage.
- S3-compatible object storage.
- Automated backup and recovery services.
- UFW and Docker-level firewall rules.

## AWS Architecture Mapping

| Local Component | AWS Equivalent |
|---|---|
| VMware Ubuntu VM | Amazon EC2 |
| Virtual storage disk | Amazon EBS |
| LocalStack S3 | Amazon S3 |
| Local network isolation | VPC and Subnets |
| UFW and iptables | Security Groups (conceptual mapping) |
| Bash and systemd | Infrastructure Automation |

The local environment validates application deployment,
storage, networking, and recovery concepts before
deployment to real AWS infrastructure.

Local simulation does not constitute a completed
AWS deployment.
