import { z } from 'zod';
import { ApiError, stocklyRequest } from '../api-client.js';

const schema = z.object({
  warehouseId: z.number().int().positive().max(2147483647),
  productId: z.number().int().positive().max(2147483647),
  type: z.enum(['IN', 'OUT']),
  quantity: z.number().int().positive().max(100000),
  note: z.string().max(255).optional()
}).strict();

export async function validateMovement(context, input) {
  const { user, token } = context;

  const company = Number(
    process.env.MCP_WRITE_COMPANY_ID || 0
  );

  if (
    !company ||
    Number(user.company_id) !== company ||
    user.role !== 'admin'
  ) {
    throw new ApiError(403, 'Write access denied');
  }

  const parsed = schema.safeParse(input);

  if (!parsed.success) {
    throw new ApiError(400, 'Invalid stock movement');
  }

  const args = parsed.data;

  const warehouses = await stocklyRequest(
    token,
    '/warehouses'
  );

  const products = await stocklyRequest(
    token,
    '/products'
  );

  const warehouse = warehouses.find(
    w => Number(w.id) === args.warehouseId
  );

  const product = products.find(
    p => Number(p.id) === args.productId
  );

  if (!warehouse || !product) {
    throw new ApiError(404, 'Resource not found');
  }

  return {
    args,
    warehouseName: warehouse.name,
    productName: product.name
  };
}
