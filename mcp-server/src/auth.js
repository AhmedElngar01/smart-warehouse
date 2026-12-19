import {
  stocklyRequest,
  ApiError
} from './api-client.js';

export async function authenticate(header) {
  const match = /^Bearer ([^\s]+)$/i.exec(header || '');

  if (!match) {
    throw new ApiError(401, 'Bearer token required');
  }

  const token = match[1];

  const { user } = await stocklyRequest(
    token,
    '/auth/me'
  );

  if (!user || Number(user.active) !== 1) {
    throw new ApiError(401, 'Inactive account');
  }

  if (Number(user.must_change_password) === 1) {
    throw new ApiError(403, 'Password change required');
  }

  if (!['admin', 'supervisor', 'worker'].includes(user.role)) {
    throw new ApiError(403, 'Unsupported role');
  }

  return { token, user };
}

export function assertWarehousePermission(user, warehouseId) {
  if (!Number.isSafeInteger(warehouseId) || warehouseId <= 0) {
    throw new ApiError(400, 'Invalid warehouse ID');
  }

  if (user.role === 'admin') {
    return;
  }

  if (Number(user.warehouse_id) !== warehouseId) {
    throw new ApiError(403, 'Warehouse access denied');
  }
}
