import { registerApprovalRoutes } from './agent/approval-route.js';
import { rateLimit } from './rate-limit.js';
import { registerAgentRoute } from './agent/route.js';
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

import { authenticate } from './auth.js';
import { ApiError } from './api-client.js';
import { registerTools } from './tools.js';

const app = express();
const PORT = Number(process.env.PORT || 3100);

app.disable('x-powered-by');

app.use('/mcp', rateLimit);
app.use('/api/ai/chat', rateLimit);


app.use('/api/ai/confirm', rateLimit);
app.use('/api/ai/cancel', rateLimit);

registerApprovalRoutes(app);
registerAgentRoute(app);

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'stockly-mcp'
  });
});

app.use('/mcp', (req, res, next) => {
  const origin = req.get('origin');

  const allowedOrigins = (
    process.env.MCP_ALLOWED_ORIGINS || ''
  ).split(',').map(s => s.trim()).filter(Boolean);

  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({
      error: 'Origin not allowed'
    });
  }

  next();
});

app.use('/mcp', async (req, res, next) => {
  try {
    req.mcpContext = await authenticate(
      req.get('authorization')
    );

    next();
  } catch (error) {
    const status = error instanceof ApiError
      ? error.status : 500;

    console.log(JSON.stringify({
      event: 'mcp_authentication',
      status: 'rejected',
      code: status
    }));

    if (status === 401) {
      res.set('WWW-Authenticate', 'Bearer');
    }

    res.status(status).json({
      error: status === 401
        ? 'Authentication required or invalid token'
        : status === 403
        ? 'Access denied'
        : 'Authentication service unavailable'
    });
  }
});

app.post(
  '/mcp',
  express.json({
    limit: '64kb',
    inflate: false
  }),
  async (req, res) => {
    let server;
    let transport;

    try {
      server = new McpServer({
        name: 'stockly-warehouse',
        version: '1.0.0'
      });

      registerTools(server, req.mcpContext);

      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true
      });

      res.on('close', () => {
        transport.close().catch(() => {});
        server.close().catch(() => {});
      });

      await server.connect(transport);

      await transport.handleRequest(
        req,
        res,
        req.body
      );

    } catch {
      console.error(JSON.stringify({
        event: 'mcp_request',
        status: 'error'
      }));

      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: 'Internal server error'
          },
          id: null
        });
      }
    }
  }
);

app.get('/mcp', (req, res) => {
  res.set('Allow', 'POST').status(405).end();
});

app.delete('/mcp', (req, res) => {
  res.set('Allow', 'POST').status(405).end();
});

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({
    error: 'Invalid request'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(JSON.stringify({
    event: 'startup',
    service: 'stockly-mcp',
    port: PORT
  }));
});
