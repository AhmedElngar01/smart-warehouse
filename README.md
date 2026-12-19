# Stockly — Smart Warehouse

Stockly is a multi-tenant warehouse and inventory management application. Each company gets a private workspace for its warehouses, employees, products, stock movements, and operational records.

## Features

- **Company workspaces:** company data is scoped to the signed-in tenant.
- **Role-based access:** admins manage the company; supervisors oversee their assigned warehouse; workers record stock movements in their own warehouse.
- **Warehouse and team management:** create warehouses with supervisors, manage employees, generate company-based usernames, reset temporary passwords, and promote workers to supervisors.
- **Inventory:** manage products and product images, record incoming and outgoing stock, and configure minimum stock levels.
- **Low-stock alerts:** admins and the assigned supervisor receive in-app notifications when stock reaches or falls below its configured minimum.
- **Operations:** request and approve inter-warehouse transfers, manage suppliers and purchase orders, and submit or review worker requests.
- **Dashboards and reports:** view company and warehouse activity and export stock and movement reports as CSV.
- **Responsive interface:** supports desktop, tablet, and phone layouts. Visible stock, activity, and notification data refreshes every five seconds.
- **Password security:** passwords are hashed with bcrypt; new and reset temporary passwords must be changed on first sign-in.

## Technology

| Service | Technologies | Responsibility |
| --- | --- | --- |
| `frontend` | React, Vite, Chart.js, Nginx | User interface; serves the built app and proxies API and image requests |
| `backend` | Node.js, Express, JWT, bcrypt, Zod | Authentication, authorization, validation, and warehouse APIs |
| `database` | MySQL 8 | Company, user, warehouse, product, inventory, and activity data |

Docker Compose runs these as three separate containers. In the regular Compose configuration, only the frontend is published to the host; the API and database are available to the other services on the internal network.

## Run with Docker

1. Copy `.env.example` to `.env`.
2. Set strong, unique values for database passwords and `JWT_SECRET`. Leave `ALLOW_ENV_ADMIN_BOOTSTRAP=false` unless you intentionally want to provision an environment-based admin on an empty database.
3. Start the services:

   ```sh
   docker compose up -d --build --remove-orphans
   ```

4. Open [http://localhost:3000](http://localhost:3000).
5. Create a company workspace, or sign in with an account that has already been provisioned.

View service status and logs with:

```sh
docker compose ps
docker compose logs -f frontend backend database
```

## Local test accounts

Create a company workspace through the application
and provision test users with the required roles.

Existing test accounts depend on the local database.
They are not automatically created on fresh deployments.

Use unique passwords and never reuse demonstration
credentials in cloud or production environments.

## Development

Start MySQL with the development override, which publishes the database port to localhost:

```sh
docker compose -f compose.yaml -f compose.dev.yaml up -d database
```

In one terminal, start the API:

```sh
cd server
npm install
npm run dev
```

In a second terminal, start the Vite frontend:

```sh
cd client
npm install
npm run dev
```

The Vite development server proxies `/api` requests to the Express server on port 3000. On Windows PowerShell, use `npm.cmd` instead of `npm` if script execution is restricted.

## Tests and production build

Run the backend tests:

```sh
cd server
npm test
```

Build the frontend:

```sh
cd client
npm run build
```

## Configuration and data

- `.env.example` lists the supported environment variables.
- MySQL data is persisted under `${DATA_DIR:-./data}/mysql`.
- Locally uploaded product images are persisted under `${DATA_DIR:-./data}/uploads`. S3-compatible image storage can be configured with `AWS_REGION` and `S3_BUCKET`.
- `ADMIN_USERNAME` and `ADMIN_PASSWORD` are used for environment-based admin bootstrap only when `ALLOW_ENV_ADMIN_BOOTSTRAP=true`.
- `compose.dev.yaml` exposes MySQL on `127.0.0.1:3306` for development. The regular `compose.yaml` does not publish the database port.
- On startup, the tenant migration preserves legacy warehouse, user, and product records that do not yet have a company assignment, attaching them to an available company workspace or creating an `Existing Company` workspace.

The demo seed command is intended for development and testing only. It refuses to run when `NODE_ENV=production` and skips seeding when the selected company already has warehouse data:

```sh
cd server
npm run seed:demo
```


---

## Cloud Computing Project

Course: CSE363 - Cloud Computing

Stockly demonstrates the deployment and operation
of a containerized three-tier application across
local, virtualized, simulated cloud and real AWS
environments.

### Deployment Environments

| Environment | Status |
|---|---|
| Windows Docker | Verified |
| Ubuntu VMware | Verified |
| AWS infrastructure simulation | Verified |
| Real AWS EC2 deployment | Verified |
| Persistent EBS storage | Verified |
| Private S3 object storage | Verified |
| Automated cloud backups | Verified |
| EBS snapshot recovery | Verified |
| Operational failure recovery | Verified |

### Real AWS Architecture

- Ubuntu EC2 t3.small instance.
- AWS region: us-east-1.
- Custom VPC with public and private subnets.
- Restricted SSH and public HTTP access.
- Three-tier Docker Compose application.
- Encrypted 10 GiB gp3 data volume.
- Private, encrypted and versioned S3 storage.
- EC2 instance profile using AWS Academy LabRole.
- IMDSv2 required.
- Automated database backups using systemd.

### Final Validation Results

| Validation | Result |
|---|---|
| Required project test categories | 8/8 passed |
| Real AWS infrastructure checks | 22/22 passed |
| Network and storage security checks | 9/9 passed |
| Worker API authorization checks | 7/7 passed |
| EBS snapshot recovery | Passed |
| Operational failure recovery | Passed |
| Docker engineering comparison | Passed |

Validation completed on December 18, 2026.

### Engineering Experiment

The frontend multi-stage Docker build was compared
with an experimental single-stage build.

| Build | Image Size |
|---|---:|
| Single-stage | 294 MB |
| Multi-stage | 74.2 MB |
| Size reduction | 74.76% |

Both builds successfully served the frontend and
communicated with the backend and database.

### Documentation

| Document | Description |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | System architecture |
| [Local deployment](docs/LOCAL_DEPLOYMENT.md) | Local and VMware setup |
| [AWS simulation](docs/AWS_SIMULATION.md) | Simulated infrastructure |
| [Real AWS deployment](docs/AWS_REAL_DEPLOYMENT.md) | Cloud deployment |
| [AWS automation](docs/AWS_REAL_AUTOMATION.md) | Operational automation |
| [Backup and recovery](docs/BACKUP_RECOVERY.md) | Storage and recovery |
| [Security](docs/SECURITY.md) | Network, IAM and application security |
| [Testing](docs/TESTING.md) | Validation results |
| [Engineering decisions](docs/ENGINEERING_DECISIONS.md) | Research and experiments |
| [Cost analysis](docs/COST_ANALYSIS.md) | AWS cost and budget |
| [Safe teardown](docs/TEARDOWN.md) | Resource cleanup |

### Quick Health Verification

    docker compose ps
    curl -fsS http://localhost/api/health

For the default local deployment, use port 3000
instead of port 80.

### Deployment Limitations

This project is an educational cloud deployment,
not a production-certified service.

- HTTPS is not configured.
- AWS Academy provides the IAM role.
- The private subnet is provisioned but unused.
- Real AWS provisioning includes manual steps.
- Fresh-host installer validation remains outstanding.
- Independent disaster recovery and load testing
  remain outside the completed test scope.

AWS public IP addresses may change after instance
stop and start operations.

## HTTPS and Dynamic DNS

The AWS deployment supports HTTPS through Caddy and DuckDNS.

- Production URL: https://stockly-warehouse.duckdns.org
- Automatic TLS certificate management.
- HTTP-to-HTTPS redirection.
- Internal-only frontend binding.
- Automatic DNS updates every five minutes.

See [HTTPS Deployment Guide](docs/HTTPS_DEPLOYMENT.md)
and [HTTPS Architecture](docs/diagrams/https-architecture.mmd).

## Optional AI Agent and MCP Bonus

Stockly includes an optional AI assistant and secure remote
MCP integration with five inventory tools.

Validated clients:
- Integrated Gemini AI assistant
- OpenAI Codex
- Claude Web custom connector

Documentation:
- [MCP Overview and Validation](docs/mcp/README.md)
- [Deployment and Client Setup](docs/mcp/SETUP.md)
- [MCP Architecture](docs/diagrams/mcp-architecture.mmd)

The core application does not require the AI integration.
