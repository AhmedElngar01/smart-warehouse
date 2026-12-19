# HTTPS Deployment and Dynamic DNS

## Production Endpoint

https://stockly-warehouse.duckdns.org

## Architecture

Internet -> Caddy (HTTPS 443)
         -> Frontend (127.0.0.1:8080)
         -> Backend (Docker network, 3000)
         -> MySQL (Docker network, 3306)

Caddy terminates TLS and redirects HTTP traffic to HTTPS.
The frontend is bound to localhost to prevent direct public access.

## Deployment Procedure

1. Register a DuckDNS subdomain and configure its public IPv4 address.
2. Install Caddy on the Ubuntu EC2 host.
3. Configure the Caddyfile using infrastructure/https/Caddyfile.example.
4. Back up the existing environment configuration securely.
5. Set APP_PORT=127.0.0.1:8080 in the production .env file.
6. Allow inbound TCP 443 in the AWS Security Group.
7. Keep TCP 80 available for HTTP redirects and certificate validation.
8. Validate the Compose and Caddy configurations.
9. Recreate only the frontend container.
10. Enable and start Caddy.

## Dynamic DNS

DuckDNS updates the public IPv4 address every five minutes
using a systemd service and timer.

The token is stored outside the repository:

/etc/stockly/duckdns/token

The token file must be owned by root with permission 600.

Deployment files are available in infrastructure/https/.
Install the update script under /usr/local/sbin/ and the
systemd units under /etc/systemd/system/.

Enable the timer using:

    sudo systemctl daemon-reload
    sudo systemctl enable --now stockly-duckdns.timer
    sudo systemctl start stockly-duckdns.service

Never commit DNS tokens, passwords, private keys or .env files.

## Security Controls

- SSH access restricted to an authorized IPv4 address.
- HTTPS publicly accessible on TCP 443.
- HTTP redirected to HTTPS.
- Frontend bound to localhost.
- Backend and database ports are not published externally.
- Production environment configuration has permission 600.
- TLS certificates are managed automatically by Caddy.

## Verification Results

Date: 2026-12-19

- DNS resolution: PASS.
- HTTP 308 redirect: PASS.
- HTTPS certificate validation using curl: PASS.
- HTTPS API health check: PASS.
- Docker containers: 3/3 healthy.
- Automated application tests: 6/6 passed before HTTPS migration.
- Admin login over HTTPS: PASS.
- Production dashboard: 3 warehouses, 3 products,
  893 stock units and 1 low-stock item.
- DuckDNS initial update: PASS.
- Five-minute DNS timer: active.
- Cloud backup timer: active.
- EBS data mount: read/write.

## Operational Limitations

The deployment uses one EC2 instance and is not highly available.
DNS propagation may cause temporary downtime after an IP change.
Automatic DNS recovery after an actual public IP change has
not yet been tested.

The infrastructure files are configuration templates and scripts,
not a fully automated HTTPS installer.

A pattern-based Git history scan found no matching AWS access
keys, GitHub tokens or private keys. This is not a comprehensive
secret audit. Historical password-related commits require review.

## References

- https://caddyserver.com/docs/automatic-https
- https://www.duckdns.org/spec.jsp
- https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html
