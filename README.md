# Smart Warehouse Inventory Management System

## Run locally

1. Copy `.env.example` to `.env` and set values.
2. Start the three Docker services: `docker compose up -d --build --remove-orphans`
3. Open `http://localhost:3000`
4. Create a company workspace from the signup tab, or sign in to an existing account.

Docker runs three separate containers: `frontend` serves the React frontend and proxies API/image requests, `backend` runs Express, and `database` runs MySQL. Only the frontend port is published to the host; the API and database stay on the internal Docker network.

Each signup creates a separate company workspace with its own warehouses, products, staff, and inventory. Existing database records are kept and assigned to an `Existing Company` workspace during the automatic startup migration.

Admins can edit existing product details and replace product images in the catalogue. Employee usernames are generated from the full company name and employee name; duplicate names receive an incrementing numeric suffix.

The interface adapts to phone, tablet, and desktop sizes; navigation remains touch-scrollable on phones and wide tables scroll within their own containers.

Development mode (the Vite frontend proxies `/api` to the Express server on port 3000):

```bash
docker compose -f compose.yaml -f compose.dev.yaml up -d database
cd server && npm install && npm run dev
cd ../client && npm install && npm run dev
```

The database port is published only by `compose.dev.yaml` and is not published in the production-like `compose.yaml`.

For demo data outside production:

```bash
cd server
npm run seed:demo
```

The implementation uses React, Express, MySQL 8, Docker Compose, JWT, bcrypt, Zod, Chart.js, and optional S3 settings.
