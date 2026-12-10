const pool = require('../config/db');
const { httpError } = require('../middleware/error');

async function applyMovement({ warehouseId, productId, type, quantity, userId, note, reference, connection }) {
  const ownConnection = !connection;
  const conn = connection || await pool.getConnection();
  try {
    if (ownConnection) await conn.beginTransaction();
    const [owners] = await conn.query(
      `SELECT w.company_id warehouse_company,p.company_id product_company,u.company_id user_company
       FROM warehouses w JOIN products p ON p.id=? JOIN users u ON u.id=?
       WHERE w.id=? FOR UPDATE`,
      [productId, userId, warehouseId]
    );
    if (!owners.length ||
        owners[0].warehouse_company !== owners[0].product_company ||
        owners[0].warehouse_company !== owners[0].user_company) {
      throw httpError(404, 'Warehouse or product not found');
    }
    const [rows] = await conn.query(
      'SELECT quantity FROM warehouse_stock WHERE warehouse_id=? AND product_id=? FOR UPDATE',
      [warehouseId, productId]
    );
    let quantityNow = rows.length ? Number(rows[0].quantity) : 0;
    if (type === 'OUT' && quantityNow < quantity) throw httpError(409, 'Insufficient stock');
    const nextQuantity = type === 'IN' ? quantityNow + quantity : quantityNow - quantity;
    await conn.query(
      'INSERT INTO warehouse_stock (warehouse_id, product_id, quantity, min_stock) VALUES (?, ?, ?, 0) ON DUPLICATE KEY UPDATE quantity=VALUES(quantity)',
      [warehouseId, productId, nextQuantity]
    );
    await conn.query(
      'INSERT INTO stock_movements (warehouse_id, product_id, type, quantity, user_id, note, reference) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [warehouseId, productId, type, quantity, userId, note || null, reference || null]
    );
    if (ownConnection) await conn.commit();
    return { quantity: nextQuantity };
  } catch (error) {
    if (ownConnection) await conn.rollback();
    throw error;
  } finally {
    if (ownConnection) conn.release();
  }
}

module.exports = { applyMovement };
