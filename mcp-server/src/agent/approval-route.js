import express from 'express';
import { z } from 'zod';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { authenticate } from '../auth.js';
import { ApiError } from '../api-client.js';
import { cancelApproval, consumeApproval } from './approval.js';
import { validateMovement } from './validate-movement.js';
import { createApproval } from './approval.js';

export function registerApprovalRoutes(app) {
  for (const action of ['confirm', 'cancel']) {
    app.post(
      `/api/ai/${action}`,
      express.json({ limit: '4kb', inflate: false }),
      async (req, res) => {
        let client;

        try {
          const origin = req.get('origin');
          const allowedOrigins = (
            process.env.MCP_ALLOWED_ORIGINS || ''
          ).split(',').map(s => s.trim()).filter(Boolean);

          if (!origin || !allowedOrigins.includes(origin)) {
            throw new ApiError(403, 'Origin not allowed');
          }

          const context = await authenticate(
            req.get('authorization')
          );

          const company = Number(
            process.env.MCP_WRITE_COMPANY_ID || 0
          );

          if (
            !company ||
            Number(context.user.company_id) !== company ||
            context.user.role !== 'admin'
          ) {
            throw new ApiError(403, 'Access denied');
          }

          const parsed = z.object({
            approvalId: z.string().uuid()
          }).strict().safeParse(req.body);

          if (!parsed.success) {
            throw new ApiError(400, 'Invalid approval request');
          }

          const { approvalId } = parsed.data;

          if (action === 'cancel') {
            cancelApproval(context, approvalId);
            return res.json({ cancelled: true });
          }

          let args;

          try {
            args = consumeApproval(context, approvalId);
          } catch {
            throw new ApiError(403, 'Invalid or expired approval');
          }

          await validateMovement(context, args);

          client = new Client({
            name: 'stockly-human-approval',
            version: '1.0.0'
          });

          const transport = new StreamableHTTPClientTransport(
            new URL('http://127.0.0.1:3100/mcp'),
            {
              requestInit: {
                headers: {
                  Authorization: `Bearer ${context.token}`
                }
              }
            }
          );

          await client.connect(transport);

          const execution = createApproval(context, args, 'execution');

          const result = await client.callTool({
            name: 'record_stock_movement',
            arguments: {
              ...args,
              confirmed: true,
              approvalId: execution.approvalId
            }
          });

          if (result.isError) {
            throw new ApiError(409, 'Stock movement rejected');
          }

          console.log(JSON.stringify({
            event: 'human_approved_movement',
            userId: context.user.id,
            status: 'success'
          }));

          return res.json({
            success: true,
            result: JSON.parse(result.content[0].text)
          });

        } catch (error) {
          const status = error instanceof ApiError
            ? error.status : 503;

          return res.status(status).json({
            error: error instanceof ApiError
              ? error.message
              : 'Operation could not be verified. Check inventory before retrying.'
          });

        } finally {
          if (client) {
            await client.close().catch(() => {});
          }
        }
      }
    );
  }
}
