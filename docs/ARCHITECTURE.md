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

---

## Final Real AWS Architecture

Deployment validated on December 17-18, 2026.

| Component | Configuration |
|---|---|
| Region | us-east-1 |
| Availability Zone | us-east-1a |
| VPC | 10.0.0.0/16 |
| Public subnet | 10.0.1.0/24 |
| Private subnet | 10.0.2.0/24 |
| Public route | Internet Gateway |
| Private route | Local VPC traffic only |
| EC2 | t3.small |
| OS | Ubuntu 24.04 LTS |
| CPU | 2 vCPUs |
| RAM | 2 GiB |
| Root EBS | 20 GiB encrypted gp3 |
| Data EBS | 10 GiB encrypted gp3 |
| Mount | /mnt/warehouse-data |
| IAM | LabRole instance profile |
| S3 | Private, encrypted, versioned |
| NAT Gateway | Not deployed |
| Load Balancer | Not deployed |

## Application Data Flow

Browser -> Nginx -> Node.js -> MySQL.

MySQL data persists on the dedicated EBS volume.
Product images are stored in private Amazon S3.
Presigned URLs provide temporary image access.
Hourly SQL backups are uploaded to S3.

## Architecture Limitations

The private subnet has no deployed workload.
The single EC2 instance is a single point of failure.
HTTPS and automatic failover are not configured.
Amazon S3 is a regional service outside the VPC.


## AWS Architecture Diagram

```mermaid
flowchart TB
    U["Users / Browser"]
    A["Administrator"]

    subgraph AWS["AWS Cloud - us-east-1"]
        IAM["IAM LabRole"]

        subgraph VPC["VPC 10.0.0.0/16"]
            IGW["Internet Gateway"]
            RT["Public Route Table"]

            subgraph PUB["Public Subnet 10.0.1.0/24"]
                SG["Security Group"]

                subgraph EC2["EC2 t3.small - Ubuntu"]
                    SSH["SSH Service"]
                    subgraph Docker["Docker Compose Network"]
                        FE["React / Nginx :80"]
                        BE["Node.js :3000"]
                        DB["MySQL :3306"]
                        FE --> BE
                        BE --> DB
                    end
                    TIMER["Hourly Backup Timer"]
                    BK["Compressed SQL Backup"]
                    TIMER --> BK
                    DB --> BK
                end
                SG -->|"HTTP 80"| FE
                SG -->|"Restricted SSH 22"| SSH
            end

            subgraph PRIV["Private Subnet 10.0.2.0/24"]
                PRT["Local Route Table"]
                EMPTY["No active workload"]
                PRT --- EMPTY
            end

            IGW --> RT --> SG
        end

        ROOT["Encrypted Root EBS 20 GiB"]
        DATA["Encrypted Data EBS 10 GiB"]
        SNAP["EBS Snapshot"]
        S3["Private Amazon S3"]

        EC2 --- ROOT
        DB -->|"Persistent data"| DATA
        BK --> DATA
        DATA --> SNAP
        BE -->|"Product images"| S3
        BK -->|"SQL backups"| S3
        IAM -.-> EC2
    end

    U -->|"HTTP 80"| IGW
    A -->|"SSH 22"| IGW
    U -.->|"Presigned image URL"| S3

    classDef network fill:#E8F0FE,stroke:#2563EB,color:#172554
    classDef compute fill:#FFF1E0,stroke:#EA580C,color:#431407
    classDef storage fill:#DCFCE7,stroke:#16A34A,color:#14532D
    classDef security fill:#FCE7F3,stroke:#BE185D,color:#500724

    class IGW,RT,PRT network
    class FE,BE,DB,TIMER,BK,SSH compute
    class ROOT,DATA,SNAP,S3 storage
    class IAM,SG security
```
