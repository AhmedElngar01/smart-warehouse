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

These credentials are for the existing local test database only. They are not created automatically for a fresh database.

| Role | Username | Password |
| --- | --- | ---|
| Admin | `admin` | `12345678` |
| Supervisor | `demo.supervisor.1` | `12345678` |
| Supervisor | `demo.supervisor.2` | `12345678` |
| Worker | `demo.worker.1` | `12345678` |
| Worker | `demo.worker.2` | `12345678` |

Test passwords are not stored in the repository. Set them locally and never reuse test credentials for production accounts.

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
