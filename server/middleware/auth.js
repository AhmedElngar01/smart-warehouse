const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { httpError } = require('./error');

async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw httpError(401, 'Not signed in');
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { throw httpError(401, 'Invalid or expired token'); }
    const [rows] = await pool.query(
      'SELECT u.id, u.company_id, c.name company_name, u.username, u.full_name, u.role, u.warehouse_id, u.active, u.must_change_password FROM users u JOIN companies c ON c.id=u.company_id WHERE u.id=?',
      [payload.id]
    );
    if (!rows.length || !rows[0].active) throw httpError(401, 'Account is inactive');
    req.user = rows[0];
    if (req.user.must_change_password && !req.path.endsWith('/change-password') && !req.path.endsWith('/me')) {
      throw httpError(403, 'Password change required', 'PASSWORD_CHANGE_REQUIRED');
    }
    next();
  } catch (error) { next(error); }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return next(httpError(403, 'Forbidden'));
    next();
  };
}

function assertWarehouseAccess(req, warehouseId, mode = 'read') {
  if (req.user.role === 'admin') return;
  if (req.user.role === 'worker' && mode !== 'read') throw httpError(403, 'Forbidden');
  if (req.user.warehouse_id !== Number(warehouseId)) throw httpError(403, 'Forbidden');
}

module.exports = { auth, requireRole, assertWarehouseAccess };
