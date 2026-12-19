# AI Agent and MCP Setup Guide

## Prerequisites

- Running Stockly application
- Docker and Docker Compose
- HTTPS domain with Caddy
- Authorized Stockly user account
- Gemini API key for the integrated AI assistant

## Deployment

1. Configure the main application using .env.example.
2. Set AI_ALLOWED_COMPANY_ID to the authorized demo company.
3. Set MCP_WRITE_COMPANY_ID to the authorized demo company.
4. Store the Gemini API key securely at:
   /etc/stockly/ai/gemini.key
5. Ensure the container user can read the mounted secret.
6. Never commit the actual secret.

Build and start the optional integration:

    docker compose -f compose.yaml -f compose.mcp.yaml up -d --build

Verify container health:

    docker ps

Verify the MCP service:

    curl -fsS http://127.0.0.1:3100/health

## Reverse Proxy

Configure Caddy to forward these paths to port 3100:

- /mcp
- /api/ai/chat
- /api/ai/confirm
- /api/ai/cancel

Keep the MCP container bound to localhost.
Do not expose port 3100 directly to the internet.

## Authentication

Obtain a Stockly JWT using the existing login API:

    POST /api/auth/login

Use the returned token as:

    Authorization: Bearer TOKEN

Never expose the actual token in documentation or screenshots.

## Codex Integration

Configure the Codex MCP server in config.toml:

    [mcp_servers.stockly]
    url = "https://stockly-warehouse.duckdns.org/mcp"
    bearer_token_env_var = "STOCKLY_MCP_TOKEN"

Set STOCKLY_MCP_TOKEN in the local environment
before starting Codex.

## Claude Integration

1. Open Claude Web.
2. Open Plugins.
3. Select Add custom connector.
4. Enter the Stockly MCP endpoint.
5. Select API key as the sign-in method.
6. Select Authorization: Bearer.
7. Enter the Stockly JWT without the Bearer prefix.
8. Add the connector and verify connectivity.

## Example Prompt

Use Stockly MCP tools to list my warehouses,
then check the stock in MCP Test Warehouse.
Use live MCP data only. Do not modify any data.

## Automated Tests

From the mcp-server directory:

    npm ci
    npm test

Historical development scripts are archived under tests/legacy.
They are not part of the final automated test suite.

## Troubleshooting

- HTTP 401: Missing, invalid or expired JWT.
- HTTP 403: Unauthorized origin or insufficient permissions.
- HTTP 429: Rate limit reached.
- HTTP 503: Backend or AI provider unavailable.
- Connection refused: Check container health and Caddy.
- Expired approval: Request a new approval in Stockly.

External clients were validated for read operations.
Inventory writes require approval through Stockly.
