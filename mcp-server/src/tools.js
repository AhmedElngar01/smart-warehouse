import { consumeApproval } from './agent/approval.js';
import { z } from 'zod';
import { stocklyRequest, ApiError } from './api-client.js';
import { assertWarehousePermission } from './auth.js';

const positiveId = z.number().int().positive().max(2147483647);

export function registerTools(server, context) {
  const { token, user } = context;

  function register(name, description, inputSchema, handler, readOnly = true) {
    server.registerTool(
      name,
      {
        description,
        inputSchema,
        annotations: {
          readOnlyHint: readOnly,
          destructiveHint: !readOnly,
          idempotentHint: readOnly,
          openWorldHint: false
        }
      },
      async (args) => {
        const started = Date.now();

        try {
          const result = await handler(args);

          console.log(JSON.stringify({
            event: 'mcp_tool_call',
            tool: name,
            userId: user.id,
            role: user.role,
            status: 'success',
            durationMs: Date.now() - started
          }));

          return {
            content: [{
              type: 'text',
              text: JSON.stringify(result)
            }]
          };
        } catch (error) {
          console.log(JSON.stringify({
            event: 'mcp_tool_call',
            tool: name,
            userId: user.id,
            role: user.role,
            status: 'error',
            code: error instanceof ApiError
              ? error.status : 500,
            durationMs: Date.now() - started
          }));

          return {
            isError: true,
            content: [{
              type: 'text',
              text: error instanceof ApiError
                ? error.message
                : 'Tool execution failed'
            }]
          };
        }
      }
    );
  }

  register(
    'search_products',
    'Search products in the authenticated company by name or SKU.',
    {
      query: z.string().max(100).optional()
    },
    async ({ query }) => {
      const rows = await stocklyRequest(
        token,
        `/products?q=${encodeURIComponent(query || '')}`
      );

      return rows.map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: p.category,
        unit_price: p.unit_price
      }));
    }
  );

  register(
    'list_warehouses',
    'List warehouses accessible to the authenticated user.',
    {},
    async () => {
      if (user.role === 'worker') {
        if (!user.warehouse_id) {
          return [];
        }

        const w = await stocklyRequest(
          token,
          `/warehouses/${Number(user.warehouse_id)}`
        );

        return [{
          id: w.id,
          name: w.name,
          location: w.location
        }];
      }

      const rows = await stocklyRequest(
        token,
        '/warehouses'
      );

      return rows
        .filter(w =>
          user.role === 'admin' ||
          Number(w.id) === Number(user.warehouse_id)
        )
        .map(w => ({
          id: w.id,
          name: w.name,
          location: w.location
        }));
    }
  );

  register(
    'check_stock',
    'Check stock quantities and minimum stock levels in an authorized warehouse.',
    {
      warehouseId: positiveId,
      lowStockOnly: z.boolean().optional()
    },
    async ({ warehouseId, lowStockOnly }) => {
      assertWarehousePermission(user, warehouseId);

      const rows = await stocklyRequest(
        token,
        `/warehouses/${warehouseId}/stock`
      );

      return rows
        .filter(p =>
          !lowStockOnly || Number(p.low_stock) === 1
        )
        .map(p => ({
          productId: p.product_id,
          name: p.name,
          sku: p.sku,
          quantity: Number(p.quantity),
          minStock: Number(p.min_stock || 0),
          lowStock: Number(p.low_stock) === 1
        }));
    }
  );

  register(
    'get_warehouse_summary',
    'Get inventory totals and low-stock statistics for an authorized warehouse.',
    {
      warehouseId: positiveId
    },
    async ({ warehouseId }) => {
      assertWarehousePermission(user, warehouseId);

      const result = await stocklyRequest(
        token,
        `/dashboard/warehouse/${warehouseId}`
      );

      return {
        summary: result.summary,
        stock: result.stock,
        low: result.low,
        trend: result.trend
      };
    }
  );

  register(
    'record_stock_movement',
    'Record an explicitly authorized IN or OUT stock movement. This changes real inventory. Obtain user confirmation before calling.',
    {
      warehouseId: positiveId,
      productId: positiveId,
      type: z.enum(['IN', 'OUT']),
      quantity: z.number().int().positive().max(100000),
      note: z.string().max(255).optional(),
      confirmed: z.literal(true),
      approvalId: z.string().uuid()
    },
    async ({
      warehouseId,
      productId,
      type,
      quantity,
      note,
      approvalId
    }) => {

      const writeCompany = Number(
        process.env.MCP_WRITE_COMPANY_ID || 0
      );

      if (
        !writeCompany ||
        Number(user.company_id) !== writeCompany ||
        user.role !== 'admin'
      ) {
        throw new ApiError(
          403,
          'MCP write access denied'
        );
      }


      let approved;

      try {
        approved = consumeApproval(context, approvalId, 'execution');
      } catch {
        throw new ApiError(403, 'Invalid or expired approval');
      }

      if (
        approved.warehouseId !== warehouseId ||
        approved.productId !== productId ||
        approved.type !== type ||
        approved.quantity !== quantity ||
        (approved.note || '') !== (note || '')
      ) {
        throw new ApiError(403, 'Approval arguments mismatch');
      }

      assertWarehousePermission(user, warehouseId);

      const result = await stocklyRequest(
        token,
        '/stock/movements',
        {
          method: 'POST',
          body: {
            warehouseId,
            productId,
            type,
            quantity,
            note: note || 'Recorded through Stockly MCP'
          }
        }
      );

      return {
        success: true,
        warehouseId,
        productId,
        type,
        movedQuantity: quantity,
        newQuantity: result.quantity
      };
    },
    false
  );
}
