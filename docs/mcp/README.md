# Stockly AI Agent and MCP Integration

## Overview

Stockly provides an optional AI assistant and a remote Model
Context Protocol (MCP) server deployed on AWS EC2.

The core warehouse application operates independently of
the optional AI integration.

## Architecture

The MCP server runs in a separate Docker container behind
the Caddy HTTPS reverse proxy.

Architecture diagram:
[View Mermaid source](../diagrams/mcp-architecture.mmd)

Public MCP endpoint:
https://stockly-warehouse.duckdns.org/mcp

Transport: Streamable HTTP over HTTPS.

All MCP operations use the existing Stockly backend REST API.
The MCP server does not connect directly to MySQL.

## Supported MCP Tools

| Tool | Operation | Access |
|---|---|---|
| list_warehouses | List authorized warehouses | Read |
| search_products | Search products | Read |
| check_stock | Retrieve inventory quantities | Read |
| get_warehouse_summary | Retrieve warehouse statistics | Read |
| record_stock_movement | Record IN or OUT movement | Approved write |

Tool arguments are validated using Zod schemas.

## AI Agent

The integrated Stockly AI assistant uses Google Gemini
with runtime MCP tool discovery and function calling.

The agent discovers available tools dynamically and can
perform multiple dependent tool calls.

Example:
1. Discover the authorized warehouses.
2. Identify the requested warehouse ID.
3. Retrieve current inventory.
4. Return a response based on live application data.

## Authentication and Authorization

- HTTPS protects credentials in transit.
- Bearer JWT authentication is required.
- User identity and role are validated through the backend.
- Warehouse access respects role and tenant boundaries.
- AI access is restricted to the configured demo company.
- MCP writes require an authorized demo-company administrator.
- Tool execution logs contain caller, tool, status and duration.
- Tokens and API keys must not be included in logs or Git.

## Human Approval

Inventory-changing AI requests require explicit approval
through the Stockly application.

Approval grants are:
- Single-use.
- Valid for two minutes.
- Bound to the user, company and authenticated session.
- Bound to the approved operation arguments.

Cancellation and invalid approvals prevent inventory changes.

Approval state is stored in memory and is lost on restart.

## External Client Compatibility

The same remote MCP endpoint was successfully tested with:

1. Stockly integrated AI assistant.
2. OpenAI Codex CLI.
3. Claude Web custom connector.

Both external clients retrieved live inventory from the
MCP Test Warehouse in Alexandria.

Verified product:
- Product: Wireless Keyboard
- SKU: MCP-TEST-001
- Quantity: 60

External clients were verified for read operations.
Approved inventory writes were demonstrated through the
integrated Stockly application.

## Validation Results

| Test | Observed result |
|---|---|
| Integrated AI tool discovery | PASS - 5 tools |
| Multi-step AI tool execution | PASS |
| Codex remote MCP integration | PASS |
| Claude remote MCP integration | PASS |
| Missing authentication token | PASS - HTTP 401 |
| Invalid authentication token | PASS - HTTP 401 |
| Untrusted origin | PASS - HTTP 403 |
| HTTP to HTTPS redirect | PASS - HTTP 308 |
| Tenant read isolation | PASS |
| Worker warehouse restrictions | PASS |
| Human-approved inventory update | PASS |
| Cancelled inventory update | PASS |
| Invalid execution approval | PASS |
| Inventory unchanged after invalid approval | PASS - 60 to 60 |
| Automated approval unit tests | PASS - 10/10 |
| Container health verification | PASS - 4 healthy |

Validation date: December 19, 2026.

## Limitations

- AI availability depends on the Gemini API and its quotas.
- The deployment uses a single EC2 instance.
- Approval state is not persisted across restarts.
- External clients require a valid, unexpired Stockly JWT.
- Direct external-client writes were not demonstrated.
- Approval unit tests do not replace full end-to-end testing.

