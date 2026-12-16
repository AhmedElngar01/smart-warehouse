const path = require('path');
const fs = require('fs');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const multer = require('multer');
const crypto = require('crypto');
const { s3Client, PutObjectCommand, GetObjectCommand, getSignedUrl } = require('./config/aws');
const pool = require('./config/db');
const { auth, requireRole, assertWarehouseAccess } = require('./middleware/auth');
const { httpError, errorHandler } = require('./middleware/error');
const { applyMovement } = require('./services/stockService');
const { generateTemporaryPassword } = require('./utils/password');
const { generateCompanyUsername } = require('./utils/username');

const app = express();
app.use(express.json());

const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
const productUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(httpError(400, 'Only JPEG, PNG and WebP images are allowed'));
    }
    callback(null, true);
  }
});

async function productImageUrl(row) {
  if (!row.image_key) return null;
  if (row.image_key.startsWith('uploads/')) return `/${row.image_key}`;
  if (!process.env.S3_BUCKET) return null;
  const command = new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: row.image_key });
  return getSignedUrl(s3Client, command, { expiresIn: 300 });
}

function validate(schema, body) {
  return schema.parse(body);
}

function publicUser(row) {
  const { password_hash, ...user } = row;
  return { ...user, must_change_password: Number(user.must_change_password) === 1 ? 1 : 0 };
}

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'up' });
  } catch (error) {
    console.error(error);
    res.status(503).json({ status: 'error', db: 'down' });
  }
});

app.get('/api/auth/status', async (req, res, next) => {
  res.json({ registration_enabled: true, multi_tenant: true });
});

app.post('/api/auth/register', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const data = validate(z.object({
      company_name: z.string().trim().min(1).max(120),
      full_name: z.string().min(1).max(120),
      username: z.string().min(3).max(255),
      password: z.string().min(8),
      confirmPassword: z.string().min(8)
    }), req.body);
    if (data.password !== data.confirmPassword) throw httpError(400, 'Password confirmation does not match');
    await conn.beginTransaction();
    const [existingUsername] = await conn.query('SELECT id FROM users WHERE username=?', [data.username]);
    if (existingUsername.length) throw httpError(409, 'This username is already used');
    const [company] = await conn.query('INSERT INTO companies (name) VALUES (?)', [data.company_name.trim()]);
    const hash = await bcrypt.hash(data.password, 12);
    const [result] = await conn.query(
      'INSERT INTO users (company_id,username,password_hash,full_name,role,warehouse_id,active,must_change_password) VALUES (?,?,?,?,?,NULL,1,0)',
      [company.insertId, data.username, hash, data.full_name, 'admin']
    );
    await conn.commit();
    const token = jwt.sign({ id: result.insertId }, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.status(201).json({
      token,
      user: { id: result.insertId, company_id: company.insertId, company_name: data.company_name.trim(), username: data.username, full_name: data.full_name, role: 'admin', warehouse_id: null, active: 1, must_change_password: 0 }
    });
  } catch (error) {
    await conn.rollback();
    next(error.code === 'ER_DUP_ENTRY' ? httpError(409, 'This username is already used') : error);
  } finally { conn.release(); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { username, password } = validate(z.object({
      username: z.string().min(1).max(255),
      password: z.string().min(1)
    }), req.body);
    const [rows] = await pool.query('SELECT u.*,c.name company_name FROM users u JOIN companies c ON c.id=u.company_id WHERE u.username=?', [username]);
    if (!rows.length || !rows[0].active || !(await bcrypt.compare(password, rows[0].password_hash))) {
      throw httpError(401, 'Invalid login details. Check your username and password and try again.');
    }
    const token = jwt.sign({ id: rows[0].id }, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: publicUser(rows[0]) });
  } catch (error) { next(error); }
});

app.use('/api', auth);

app.use('/api', async (req, res, next) => {
  try {
    const resourcePatterns = [
      { pattern: /^\/warehouses\/(\d+)(?:\/|$)/, table: 'warehouses' },
      { pattern: /^\/dashboard\/warehouse\/(\d+)(?:\/|$)/, table: 'warehouses' },
      { pattern: /^\/users\/(\d+)(?:\/|$)/, table: 'users' },
      { pattern: /^\/products\/(\d+)(?:\/|$)/, table: 'products' },
      { pattern: /^\/suppliers\/(\d+)(?:\/|$)/, table: 'suppliers' },
      { pattern: /^\/purchase-orders\/(\d+)(?:\/|$)/, table: 'purchase_orders' },
      { pattern: /^\/worker-requests\/(\d+)(?:\/|$)/, table: 'worker_requests' },
      { pattern: /^\/transfers\/(\d+)(?:\/|$)/, table: 'transfer_requests' }
    ];
    const resource = resourcePatterns.find(({ pattern }) => pattern.test(req.path));
    if (!resource) return next();
    const id = req.path.match(resource.pattern)[1];
    let sql;
    if (resource.table === 'suppliers' || resource.table === 'purchase_orders') {
      sql = `SELECT x.id FROM ${resource.table} x JOIN warehouses w ON w.id=x.warehouse_id WHERE x.id=? AND w.company_id=?`;
    } else if (resource.table === 'worker_requests') {
      sql = 'SELECT wr.id FROM worker_requests wr JOIN warehouses w ON w.id=wr.warehouse_id WHERE wr.id=? AND w.company_id=?';
    } else if (resource.table === 'transfer_requests') {
      sql = `SELECT tr.id FROM transfer_requests tr
        JOIN warehouses rw ON rw.id=tr.requesting_warehouse_id
        JOIN warehouses sw ON sw.id=tr.supplying_warehouse_id
        WHERE tr.id=? AND rw.company_id=? AND sw.company_id=?`;
    } else {
      sql = `SELECT id FROM ${resource.table} WHERE id=? AND company_id=?`;
    }
    const params = resource.table === 'transfer_requests'
      ? [id, req.user.company_id, req.user.company_id]
      : [id, req.user.company_id];
    const [rows] = await pool.query(sql, params);
    if (!rows.length) throw httpError(404, 'Resource not found');
    next();
  } catch (error) { next(error); }
});

async function assertCompanyWarehouse(req, warehouseId) {
  const [rows] = await pool.query('SELECT id FROM warehouses WHERE id=? AND company_id=?', [warehouseId, req.user.company_id]);
  if (!rows.length) throw httpError(404, 'Warehouse not found');
}

async function assertCompanyProduct(req, productId) {
  const [rows] = await pool.query('SELECT id FROM products WHERE id=? AND company_id=?', [productId, req.user.company_id]);
  if (!rows.length) throw httpError(404, 'Product not found');
}

app.get('/api/auth/me', (req, res) => res.json({ user: req.user }));

app.get('/api/notifications', async (req, res, next) => {
  try {
    const [notifications] = await pool.query(
      `SELECT n.id,n.warehouse_id,n.product_id,n.quantity,n.min_stock,n.created_at,n.read_at,
              p.name product_name,w.name warehouse_name
       FROM stock_notifications n
       JOIN products p ON p.id=n.product_id
       JOIN warehouses w ON w.id=n.warehouse_id
       WHERE n.user_id=? AND n.company_id=?
       ORDER BY n.created_at DESC LIMIT 50`,
      [req.user.id, req.user.company_id]
    );
    const [[unread]] = await pool.query(
      'SELECT COUNT(*) count FROM stock_notifications WHERE user_id=? AND company_id=? AND read_at IS NULL',
      [req.user.id, req.user.company_id]
    );
    res.json({ notifications, unread_count: Number(unread.count) });
  } catch (error) { next(error); }
});

app.patch('/api/notifications/:id/read', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id FROM stock_notifications WHERE id=? AND user_id=? AND company_id=?',
      [req.params.id, req.user.id, req.user.company_id]
    );
    if (!rows.length) throw httpError(404, 'Notification not found');
    await pool.query(
      'UPDATE stock_notifications SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP) WHERE id=? AND user_id=?',
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.post('/api/auth/change-password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = validate(z.object({
      currentPassword: z.string().optional(),
      newPassword: z.string().min(8),
      confirmPassword: z.string().min(8)
    }), req.body);
    if (newPassword !== confirmPassword) {
      throw httpError(400, 'Password confirmation does not match');
    }
    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id=?', [req.user.id]);
    if (!rows.length) throw httpError(404, 'User not found');
    if (Number(req.user.must_change_password) !== 1) {
      if (!currentPassword) throw httpError(400, 'Current password is required');
      if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
        throw httpError(400, 'Current password is incorrect');
      }
    }
    if (await bcrypt.compare(newPassword, rows[0].password_hash)) {
      throw httpError(400, 'New password must be different from the old password');
    }
    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password_hash=?, must_change_password=0 WHERE id=?', [hash, req.user.id]);
    req.user.must_change_password = 0;
    res.json({ success: true, user: publicUser(req.user) });
  } catch (error) { next(error); }
});

// Warehouses
app.get('/api/warehouses', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT w.*, u.full_name supervisor_name, u.id supervisor_id
      FROM warehouses w LEFT JOIN users u ON u.warehouse_id=w.id AND u.role='supervisor'
      WHERE w.company_id=?
      ORDER BY w.name`, [req.user.company_id]);
    res.json(rows);
  } catch (error) { next(error); }
});

app.post('/api/warehouses', requireRole('admin'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const data = validate(z.object({
      name: z.string().min(1).max(120),
      location: z.string().optional(),
      supervisor_name: z.string().min(1).max(120)
    }), req.body);
    await conn.beginTransaction();
    const [result] = await conn.query('INSERT INTO warehouses (company_id, name, location) VALUES (?, ?, ?)', [req.user.company_id, data.name, data.location || null]);
    const username = await generateCompanyUsername(conn, req.user.company_id, req.user.company_name, data.supervisor_name);
    const temporaryPassword = generateTemporaryPassword();
    const hash = await bcrypt.hash(temporaryPassword, 12);
    const [supervisor] = await conn.query(
      'INSERT INTO users (company_id,username,password_hash,full_name,role,warehouse_id,active,must_change_password) VALUES (?,?,?,?,?,?,1,1)',
      [req.user.company_id, username, hash, data.supervisor_name, 'supervisor', result.insertId]
    );
    await conn.commit();
    res.status(201).json({
      id: result.insertId,
      name: data.name,
      location: data.location || null,
      supervisor: { id: supervisor.insertId, full_name: data.supervisor_name, username },
      temporaryPassword
    });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally { conn.release(); }
});

app.get('/api/warehouses/:id', async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id);
    const [warehouses] = await pool.query('SELECT * FROM warehouses WHERE id=?', [req.params.id]);
    if (!warehouses.length) throw httpError(404, 'Warehouse not found');
    const [employees] = await pool.query(
      'SELECT id, username, full_name, role, active FROM users WHERE warehouse_id=? ORDER BY role, full_name',
      [req.params.id]
    );
    res.json({ ...warehouses[0], employees });
  } catch (error) { next(error); }
});

app.put('/api/warehouses/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const { name, location } = validate(z.object({ name: z.string().min(1).max(120), location: z.string().optional() }), req.body);
    await pool.query('UPDATE warehouses SET name=?, location=? WHERE id=? AND company_id=?', [name, location || null, req.params.id, req.user.company_id]);
    res.json({ id: Number(req.params.id), name, location: location || null });
  } catch (error) { next(error); }
});

app.put('/api/warehouses/:id/supervisor', requireRole('admin'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { userId } = validate(z.object({ userId: z.number().int().positive() }), req.body);
    await conn.beginTransaction();
    await assertCompanyWarehouse(req, req.params.id);
    const [chosen] = await conn.query('SELECT id, role, warehouse_id, active FROM users WHERE id=? AND company_id=?', [userId, req.user.company_id]);
    if (!chosen.length || !chosen[0].active || chosen[0].warehouse_id !== Number(req.params.id)) throw httpError(400, 'User must be an active member of this warehouse');
    await conn.query("UPDATE users SET role='worker' WHERE warehouse_id=? AND role='supervisor' AND company_id=?", [req.params.id, req.user.company_id]);
    await conn.query("UPDATE users SET role='supervisor' WHERE id=? AND company_id=?", [userId, req.user.company_id]);
    await conn.commit();
    res.json({ success: true });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally { conn.release(); }
});

// Users
app.get('/api/users/:id/activity', requireRole('admin'), async (req, res, next) => {
  try {
    const [users] = await pool.query(
      'SELECT id,username,full_name,role,warehouse_id,active,created_at FROM users WHERE id=? AND company_id=?',
      [req.params.id, req.user.company_id]
    );
    if (!users.length) throw httpError(404, 'Employee not found');
    const [movements] = await pool.query(
      `SELECT sm.id,sm.created_at,sm.type,sm.quantity,sm.note,sm.reference,p.name product_name,w.name warehouse_name
       FROM stock_movements sm JOIN products p ON p.id=sm.product_id JOIN warehouses w ON w.id=sm.warehouse_id
       WHERE sm.user_id=? AND p.company_id=? AND w.company_id=? ORDER BY sm.created_at DESC LIMIT 100`,
      [req.params.id, req.user.company_id, req.user.company_id]
    );
    const [transfers] = await pool.query(
      `SELECT tr.id,tr.created_at,tr.updated_at,tr.status,tr.quantity,tr.rejection_reason,tr.escalation_reason,tr.admin_reason,
              p.name product_name,rw.name requesting_name,sw.name supplying_name
       FROM transfer_requests tr JOIN products p ON p.id=tr.product_id
       JOIN warehouses rw ON rw.id=tr.requesting_warehouse_id JOIN warehouses sw ON sw.id=tr.supplying_warehouse_id
       WHERE (tr.requested_by=? OR tr.supplying_decided_by=? OR tr.admin_decided_by=?)
         AND rw.company_id=? AND sw.company_id=? AND p.company_id=?
       ORDER BY tr.updated_at DESC LIMIT 100`,
      [req.params.id, req.params.id, req.params.id, req.user.company_id, req.user.company_id, req.user.company_id]
    );
    const [purchaseOrders] = await pool.query(
      `SELECT po.id,po.created_at,po.status,po.received_at,w.name warehouse_name,s.name supplier_name
       FROM purchase_orders po JOIN warehouses w ON w.id=po.warehouse_id JOIN suppliers s ON s.id=po.supplier_id
       WHERE po.created_by=? AND w.company_id=? ORDER BY po.created_at DESC LIMIT 100`,
      [req.params.id, req.user.company_id]
    );
    const [workerRequests] = await pool.query(
      `SELECT wr.id,wr.created_at,wr.decided_at,wr.full_name,wr.status,wr.note,wr.decision_reason,w.name warehouse_name
       FROM worker_requests wr JOIN warehouses w ON w.id=wr.warehouse_id
       WHERE (wr.requested_by=? OR wr.decided_by=?) AND w.company_id=?
       ORDER BY wr.created_at DESC LIMIT 100`,
      [req.params.id, req.params.id, req.user.company_id]
    );
    res.json({
      employee: users[0],
      movements,
      transfers,
      purchaseOrders,
      workerRequests
    });
  } catch (error) { next(error); }
});

app.get('/api/users', requireRole('admin'), async (req, res, next) => {
  try {
    let sql = 'SELECT id, username, full_name, role, warehouse_id, active, must_change_password, created_at FROM users WHERE company_id=?';
    const params = [req.user.company_id];
    if (req.query.warehouse_id) { sql += ' AND warehouse_id=?'; params.push(req.query.warehouse_id); }
    if (req.query.role) { sql += ' AND role=?'; params.push(req.query.role); }
    sql += ' ORDER BY full_name';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) { next(error); }
});

app.post('/api/users', requireRole('admin'), async (req, res, next) => {
  try {
    const data = validate(z.object({
      full_name: z.string().min(1).max(120),
      role: z.enum(['supervisor', 'worker']),
      warehouse_id: z.number().int().positive()
    }), req.body);
    await assertCompanyWarehouse(req, data.warehouse_id);
    if (data.role === 'supervisor') {
      throw httpError(400, 'Supervisors can only be created together with a warehouse');
    }
    const conn = await pool.getConnection();
    let username;
    try {
      await conn.beginTransaction();
      username = await generateCompanyUsername(conn, req.user.company_id, req.user.company_name, data.full_name);
      const temporaryPassword = generateTemporaryPassword();
      const hash = await bcrypt.hash(temporaryPassword, 12);
      const [result] = await conn.query(
        'INSERT INTO users (company_id, username, password_hash, full_name, role, warehouse_id, active, must_change_password) VALUES (?, ?, ?, ?, ?, ?, 1, 1)',
        [req.user.company_id, username, hash, data.full_name, data.role, data.warehouse_id]
      );
      await conn.commit();
      return res.status(201).json({
        user: { id: result.insertId, username, full_name: data.full_name, role: data.role, warehouse_id: data.warehouse_id, active: 1, must_change_password: 1 },
        temporaryPassword
      });
    } catch (error) {
      await conn.rollback();
      return next(error);
    } finally { conn.release(); }
  } catch (error) { next(error); }
});

app.put('/api/users/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const data = validate(z.object({
      full_name: z.string().min(1).max(120).optional(),
      warehouse_id: z.number().int().positive().optional(),
      role: z.enum(['supervisor', 'worker']).optional()
    }), req.body);
    if (data.warehouse_id !== undefined) await assertCompanyWarehouse(req, data.warehouse_id);
    if (data.role === 'supervisor') {
      throw httpError(400, 'Supervisors can only be assigned from warehouse management');
    }
    const fields = [], params = [];
    for (const key of ['full_name', 'warehouse_id', 'role']) if (data[key] !== undefined) { fields.push(`${key}=?`); params.push(data[key]); }
    if (!fields.length) return res.json({ success: true });
    await pool.query(`UPDATE users SET ${fields.join(',')} WHERE id=? AND company_id=?`,
      [...params, req.params.id, req.user.company_id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.post('/api/users/:id/reset-password', requireRole('admin'), async (req, res, next) => {
  try {
    const temporaryPassword = generateTemporaryPassword();
    const hash = await bcrypt.hash(temporaryPassword, 12);
    const [result] = await pool.query('UPDATE users SET password_hash=?, must_change_password=1 WHERE id=? AND company_id=?', [hash, req.params.id, req.user.company_id]);
    if (!result.affectedRows) throw httpError(404, 'User not found');
    res.json({ temporaryPassword });
  } catch (error) { next(error); }
});

app.delete('/api/users/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const [users] = await pool.query('SELECT id,role,full_name FROM users WHERE id=? AND company_id=?', [req.params.id, req.user.company_id]);
    if (!users.length) throw httpError(404, 'Employee not found');
    if (users[0].role === 'admin') throw httpError(400, 'The owner account cannot be deleted');

    const checks = [
      'SELECT id FROM stock_movements WHERE user_id=? LIMIT 1',
      'SELECT id FROM transfer_requests WHERE requested_by=? OR supplying_decided_by=? OR admin_decided_by=? LIMIT 1',
      'SELECT id FROM worker_requests WHERE requested_by=? OR decided_by=? OR created_user_id=? LIMIT 1',
      'SELECT id FROM purchase_orders WHERE created_by=? LIMIT 1'
    ];
    const params = [
      [req.params.id],
      [req.params.id, req.params.id, req.params.id],
      [req.params.id, req.params.id, req.params.id],
      [req.params.id]
    ];
    for (let i = 0; i < checks.length; i++) {
      const [references] = await pool.query(checks[i], params[i]);
      if (references.length) {
        throw httpError(409, 'This employee has system history and cannot be deleted');
      }
    }

    await pool.query('DELETE FROM users WHERE id=? AND company_id=?', [req.params.id, req.user.company_id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

// Catalogue
app.get('/api/products', async (req, res, next) => {
  try {
    const q = `%${req.query.q || ''}%`;
    const [rows] = await pool.query('SELECT * FROM products WHERE company_id=? AND (name LIKE ? OR sku LIKE ?) ORDER BY name LIMIT 200', [req.user.company_id, q, q]);
    const data = await Promise.all(rows.map(async row => ({ ...row, image_url: await productImageUrl(row) })));
    res.json(data);
  } catch (error) { next(error); }
});

app.get('/api/products/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM products WHERE id=? AND company_id=?', [req.params.id, req.user.company_id]);
    if (!rows.length) throw httpError(404, 'Product not found');
    res.json({ ...rows[0], image_url: await productImageUrl(rows[0]) });
  } catch (error) { next(error); }
});

app.post('/api/products', requireRole('admin'), async (req, res, next) => {
  try {
    const data = validate(z.object({ name: z.string().min(1), sku: z.string().min(1), category: z.string().optional(), unit_price: z.number().nonnegative().optional() }), req.body);
    const [result] = await pool.query('INSERT INTO products (company_id, name, sku, category, unit_price) VALUES (?, ?, ?, ?, ?)',
      [req.user.company_id, data.name, data.sku, data.category || null, data.unit_price || 0]);
    res.status(201).json({ id: result.insertId, ...data });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return next(httpError(409, 'Duplicate SKU'));
    next(error);
  }
});

app.put('/api/products/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const data = validate(z.object({ name: z.string().min(1), sku: z.string().min(1), category: z.string().optional(), unit_price: z.number().nonnegative().optional() }), req.body);
    await pool.query('UPDATE products SET name=?, sku=?, category=?, unit_price=? WHERE id=? AND company_id=?',
      [data.name, data.sku, data.category || null, data.unit_price || 0, req.params.id, req.user.company_id]);
    res.json({ id: Number(req.params.id), ...data });
  } catch (error) { next(error); }
});

app.post('/api/products/:id/image', requireRole('admin'), productUpload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) throw httpError(400, 'Image file is required');
    const [products] = await pool.query('SELECT id FROM products WHERE id=? AND company_id=?', [req.params.id, req.user.company_id]);
    if (!products.length) throw httpError(404, 'Product not found');

    const extension = req.file.mimetype === 'image/png' ? 'png' : req.file.mimetype === 'image/webp' ? 'webp' : 'jpg';
    let imageKey;
    if (process.env.S3_BUCKET) {
      imageKey = `products/${req.params.id}/${crypto.randomUUID()}.${extension}`;
      await s3Client.send(new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: imageKey,
        Body: req.file.buffer,
        ContentType: req.file.mimetype
      }));
    } else {
      const filename = `${req.params.id}-${crypto.randomUUID()}.${extension}`;
      await fs.promises.writeFile(path.join(uploadsDir, filename), req.file.buffer);
      imageKey = `uploads/${filename}`;
    }

    await pool.query('UPDATE products SET image_key=? WHERE id=? AND company_id=?', [imageKey, req.params.id, req.user.company_id]);
    const [updated] = await pool.query('SELECT * FROM products WHERE id=? AND company_id=?', [req.params.id, req.user.company_id]);
    res.status(201).json({ ...updated[0], image_url: await productImageUrl(updated[0]) });
  } catch (error) { next(error); }
});

// Stock
app.get('/api/warehouses/:id/stock', async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'read');
    let sql;
    if (req.user.role === 'supervisor' && req.user.warehouse_id !== Number(req.params.id)) {
      sql = `SELECT p.id product_id, p.name, p.sku, p.image_key, COALESCE(ws.quantity,0) quantity,
             GREATEST(COALESCE(ws.quantity,0)-COALESCE(ws.min_stock,0),0) available
             FROM products p LEFT JOIN warehouse_stock ws ON ws.product_id=p.id AND ws.warehouse_id=? WHERE p.company_id=? ORDER BY p.name`;
    } else {
      sql = `SELECT p.id product_id,p.name,p.sku,p.image_key,COALESCE(ws.quantity,0) quantity,COALESCE(ws.min_stock,0) min_stock,
             (COALESCE(ws.min_stock,0)>0 AND COALESCE(ws.quantity,0)<=COALESCE(ws.min_stock,0)) low_stock
             FROM products p LEFT JOIN warehouse_stock ws ON ws.product_id=p.id AND ws.warehouse_id=? WHERE p.company_id=? ORDER BY p.name`;
    }
    const [rows] = await pool.query(sql, [req.params.id, req.user.company_id]);
    const data = await Promise.all(rows.map(async row => ({ ...row, image_url: await productImageUrl(row) })));
    res.json(data);
  } catch (error) { next(error); }
});

app.get('/api/warehouses/:id/available', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'read');
    const [rows] = await pool.query(`SELECT p.id product_id,p.name,GREATEST(ws.quantity-ws.min_stock,0) available
      FROM warehouse_stock ws JOIN products p ON p.id=ws.product_id WHERE ws.warehouse_id=? AND p.company_id=? AND ws.quantity>ws.min_stock`, [req.params.id, req.user.company_id]);
    res.json(rows);
  } catch (error) { next(error); }
});

app.put('/api/warehouses/:id/stock/:productId', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'write');
    const { min_stock } = validate(z.object({ min_stock: z.number().int().nonnegative() }), req.body);
    await assertCompanyProduct(req, req.params.productId);
    await pool.query(`INSERT INTO warehouse_stock (warehouse_id,product_id,quantity,min_stock) VALUES (?,?,0,?)
      ON DUPLICATE KEY UPDATE min_stock=VALUES(min_stock)`,
      [req.params.id, req.params.productId, min_stock]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.post('/api/stock/movements', requireRole('admin', 'supervisor', 'worker'), async (req, res, next) => {
  try {
    const data = validate(z.object({
      warehouseId: z.number().int().positive().optional(),
      productId: z.number().int().positive(),
      type: z.enum(['IN', 'OUT']),
      quantity: z.number().int().positive(),
      note: z.string().max(255).optional()
    }), req.body);
    const warehouseId = req.user.role === 'admin' ? (data.warehouseId || req.user.warehouse_id) : req.user.warehouse_id;
    if (!warehouseId) throw httpError(400, 'warehouseId is required');
    await assertCompanyWarehouse(req, warehouseId);
    assertWarehouseAccess(req, warehouseId, 'write');
    await assertCompanyProduct(req, data.productId);
    const result = await applyMovement({ warehouseId, productId: data.productId, type: data.type, quantity: data.quantity, userId: req.user.id, note: data.note });
    res.status(201).json(result);
  } catch (error) { next(error); }
});

app.get('/api/warehouses/:id/movements', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'read');
    let sql = `SELECT sm.*,u.full_name,u.username,p.name product_name FROM stock_movements sm
      JOIN users u ON u.id=sm.user_id JOIN products p ON p.id=sm.product_id
      WHERE sm.warehouse_id=? AND u.company_id=? AND p.company_id=?`;
    const params = [req.params.id, req.user.company_id, req.user.company_id];
    if (req.query.user_id) { sql += ' AND sm.user_id=?'; params.push(req.query.user_id); }
    if (req.query.from) { sql += ' AND sm.created_at>=?'; params.push(req.query.from); }
    if (req.query.to) { sql += ' AND sm.created_at<=?'; params.push(req.query.to); }
    sql += ' ORDER BY sm.created_at DESC LIMIT 500';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) { next(error); }
});

app.get('/api/stock/my-movements', requireRole('admin', 'supervisor', 'worker'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(`SELECT sm.*,p.name product_name FROM stock_movements sm JOIN products p ON p.id=sm.product_id
      WHERE sm.user_id=? ORDER BY sm.created_at DESC LIMIT 100`, [req.user.id]);
    res.json(rows);
  } catch (error) { next(error); }
});

// Transfers
app.post('/api/transfers', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    const data = validate(z.object({ supplyingWarehouseId: z.number().int().positive(), productId: z.number().int().positive(), quantity: z.number().int().positive(), requestingWarehouseId: z.number().int().positive().optional() }), req.body);
    const requestingId = req.user.role === 'admin' ? data.requestingWarehouseId : req.user.warehouse_id;
    if (!requestingId) throw httpError(400, 'requestingWarehouseId is required');
    await assertCompanyWarehouse(req, requestingId);
    await assertCompanyWarehouse(req, data.supplyingWarehouseId);
    await assertCompanyProduct(req, data.productId);
    if (requestingId === data.supplyingWarehouseId) throw httpError(409, 'Cannot request from the same warehouse');
    assertWarehouseAccess(req, requestingId, 'write');
    const [stock] = await pool.query('SELECT quantity, min_stock FROM warehouse_stock WHERE warehouse_id=? AND product_id=?',
      [data.supplyingWarehouseId, data.productId]);
    const available = stock.length ? Math.max(Number(stock[0].quantity) - Number(stock[0].min_stock), 0) : 0;
    if (data.quantity > available) throw httpError(409, `Requested quantity exceeds available amount (${available})`);
    const [result] = await pool.query(`INSERT INTO transfer_requests
      (requesting_warehouse_id,supplying_warehouse_id,product_id,quantity,status,requested_by)
      VALUES (?,?,?,?,'Pending',?)`,
      [requestingId, data.supplyingWarehouseId, data.productId, data.quantity, req.user.id]);
    res.status(201).json({ id: result.insertId, status: 'Pending' });
  } catch (error) { next(error); }
});

app.get('/api/transfers', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    let sql = `SELECT tr.*,p.name product_name,rw.name requesting_name,sw.name supplying_name
      FROM transfer_requests tr JOIN products p ON p.id=tr.product_id
      JOIN warehouses rw ON rw.id=tr.requesting_warehouse_id JOIN warehouses sw ON sw.id=tr.supplying_warehouse_id
      WHERE rw.company_id=? AND sw.company_id=? AND p.company_id=?`;
    const params = [req.user.company_id, req.user.company_id, req.user.company_id];
    if (req.user.role === 'supervisor') {
      if (req.query.box === 'incoming') { sql += ' AND tr.supplying_warehouse_id=?'; params.push(req.user.warehouse_id); }
      else { sql += ' AND tr.requesting_warehouse_id=?'; params.push(req.user.warehouse_id); }
    } else if (req.query.box === 'escalated') {
      sql += " AND tr.status='Escalated'";
    }
    sql += ' ORDER BY tr.created_at DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) { next(error); }
});

async function transferAction(req, res, next, action) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM transfer_requests WHERE id=? FOR UPDATE', [req.params.id]);
    if (!rows.length) throw httpError(404, 'Transfer not found');
    const transfer = rows[0];
    if (action === 'approve' || action === 'reject') {
      if (req.user.role !== 'supervisor' || transfer.supplying_warehouse_id !== req.user.warehouse_id) throw httpError(403, 'Forbidden');
      if (transfer.status !== 'Pending') throw httpError(409, 'Invalid status transition');
    }
    if (action === 'close' || action === 'escalate') {
      if (req.user.role !== 'supervisor' || transfer.requesting_warehouse_id !== req.user.warehouse_id) throw httpError(403, 'Forbidden');
      if (transfer.status !== 'Rejected') throw httpError(409, 'Invalid status transition');
    }
    if (action.startsWith('admin')) {
      if (req.user.role !== 'admin') throw httpError(403, 'Forbidden');
      if (transfer.status !== 'Escalated') throw httpError(409, 'Invalid status transition');
    }
    if (action === 'approve' || action === 'admin-approve') {
      const [stock] = await conn.query('SELECT quantity,min_stock FROM warehouse_stock WHERE warehouse_id=? AND product_id=? FOR UPDATE',
        [transfer.supplying_warehouse_id, transfer.product_id]);
      const available = stock.length ? Math.max(Number(stock[0].quantity) - Number(stock[0].min_stock), 0) : 0;
      if (available < transfer.quantity) throw httpError(409, `Approval failed: only ${available} available`);
      await applyMovement({ warehouseId: transfer.supplying_warehouse_id, productId: transfer.product_id, type: 'OUT', quantity: transfer.quantity, userId: req.user.id, reference: `transfer:${transfer.id}`, connection: conn });
      await applyMovement({ warehouseId: transfer.requesting_warehouse_id, productId: transfer.product_id, type: 'IN', quantity: transfer.quantity, userId: req.user.id, reference: `transfer:${transfer.id}`, connection: conn });
      await conn.query(`UPDATE transfer_requests SET status=?, supplying_decided_by=?, admin_decided_by=? WHERE id=?`,
        [action === 'approve' ? 'Approved' : 'AdminApproved', action === 'approve' ? req.user.id : transfer.supplying_decided_by, action === 'admin-approve' ? req.user.id : null, transfer.id]);
    } else if (action === 'reject') {
      await conn.query('UPDATE transfer_requests SET status=?,supplying_decided_by=?,rejection_reason=? WHERE id=?',
        ['Rejected', req.user.id, req.body.reason || null, transfer.id]);
    } else if (action === 'close') {
      await conn.query('UPDATE transfer_requests SET status=? WHERE id=?', ['Closed', transfer.id]);
    } else if (action === 'escalate') {
      await conn.query('UPDATE transfer_requests SET status=?,escalation_reason=? WHERE id=?', ['Escalated', req.body.reason || null, transfer.id]);
    } else if (action === 'admin-reject') {
      await conn.query('UPDATE transfer_requests SET status=?,admin_decided_by=?,admin_reason=? WHERE id=?', ['AdminRejected', req.user.id, req.body.reason || null, transfer.id]);
    }
    await conn.commit();
    res.json({ success: true });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally { conn.release(); }
}

app.patch('/api/transfers/:id/approve', (req, res, next) => transferAction(req, res, next, 'approve'));
app.patch('/api/transfers/:id/reject', (req, res, next) => transferAction(req, res, next, 'reject'));
app.patch('/api/transfers/:id/close', (req, res, next) => transferAction(req, res, next, 'close'));
app.patch('/api/transfers/:id/escalate', (req, res, next) => transferAction(req, res, next, 'escalate'));
app.patch('/api/transfers/:id/admin-approve', (req, res, next) => transferAction(req, res, next, 'admin-approve'));
app.patch('/api/transfers/:id/admin-reject', (req, res, next) => transferAction(req, res, next, 'admin-reject'));

// Worker requests
app.post('/api/worker-requests', requireRole('supervisor'), async (req, res, next) => {
  try {
    const data = validate(z.object({ full_name: z.string().min(1), note: z.string().optional() }), req.body);
    const [result] = await pool.query('INSERT INTO worker_requests (warehouse_id,requested_by,full_name,note,status) VALUES (?,?,?,?,?)',
      [req.user.warehouse_id, req.user.id, data.full_name, data.note || null, 'Pending']);
    res.status(201).json({ id: result.insertId, status: 'Pending' });
  } catch (error) { next(error); }
});

app.get('/api/worker-requests', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    let sql = 'SELECT wr.*,w.name warehouse_name,u.full_name requested_by_name FROM worker_requests wr JOIN warehouses w ON w.id=wr.warehouse_id JOIN users u ON u.id=wr.requested_by WHERE w.company_id=?';
    const params = [req.user.company_id];
    if (req.user.role === 'supervisor') { sql += ' AND wr.requested_by=?'; params.push(req.user.id); }
    if (req.query.status) { sql += ' AND wr.status=?'; params.push(req.query.status); }
    sql += ' ORDER BY wr.created_at DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) { next(error); }
});

app.patch('/api/worker-requests/:id/approve', requireRole('admin'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query("SELECT * FROM worker_requests WHERE id=? AND status='Pending' FOR UPDATE", [req.params.id]);
    if (!rows.length) throw httpError(409, 'Invalid status transition');
    const username = await generateCompanyUsername(conn, req.user.company_id, req.user.company_name, rows[0].full_name);
    const temporaryPassword = generateTemporaryPassword();
    const hash = await bcrypt.hash(temporaryPassword, 12);
    const [created] = await conn.query(
      'INSERT INTO users (company_id,username,password_hash,full_name,role,warehouse_id,active,must_change_password) VALUES (?,?,?,?,?,?,1,1)',
      [req.user.company_id, username, hash, rows[0].full_name, 'worker', rows[0].warehouse_id]
    );
    await conn.query('UPDATE worker_requests SET status=?,decision_reason=NULL,decided_by=?,created_user_id=?,decided_at=CURRENT_TIMESTAMP WHERE id=?',
      ['Approved', req.user.id, created.insertId, req.params.id]);
    await conn.commit();
    res.json({ user: { id: created.insertId, username, full_name: rows[0].full_name, role: 'worker', warehouse_id: rows[0].warehouse_id }, temporaryPassword });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally { conn.release(); }
});

app.patch('/api/worker-requests/:id/reject', requireRole('admin'), async (req, res, next) => {
  try {
    const data = validate(z.object({ reason: z.string().optional() }), req.body);
    const [result] = await pool.query("UPDATE worker_requests SET status='Rejected',decision_reason=?,decided_by=?,decided_at=CURRENT_TIMESTAMP WHERE id=? AND status='Pending'",
      [data.reason || null, req.user.id, req.params.id]);
    if (!result.affectedRows) throw httpError(409, 'Invalid status transition');
    res.json({ success: true });
  } catch (error) { next(error); }
});

// Suppliers and POs
app.get('/api/warehouses/:id/suppliers', async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'read');
    const [rows] = await pool.query('SELECT * FROM suppliers WHERE warehouse_id=? ORDER BY name', [req.params.id]);
    res.json(rows);
  } catch (error) { next(error); }
});

app.post('/api/warehouses/:id/suppliers', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'write');
    const data = validate(z.object({ name: z.string().min(1), phone: z.string().optional(), email: z.string().optional(), address: z.string().optional() }), req.body);
    const [result] = await pool.query('INSERT INTO suppliers (warehouse_id,name,phone,email,address) VALUES (?,?,?,?,?)',
      [req.params.id, data.name, data.phone || null, data.email || null, data.address || null]);
    res.status(201).json({ id: result.insertId, ...data });
  } catch (error) { next(error); }
});

app.put('/api/suppliers/:id', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    const [existing] = await pool.query('SELECT warehouse_id FROM suppliers WHERE id=?', [req.params.id]);
    if (!existing.length) throw httpError(404, 'Supplier not found');
    assertWarehouseAccess(req, existing[0].warehouse_id, 'write');
    const data = validate(z.object({ name: z.string().min(1), phone: z.string().optional(), email: z.string().optional(), address: z.string().optional() }), req.body);
    await pool.query('UPDATE suppliers SET name=?,phone=?,email=?,address=? WHERE id=?',
      [data.name, data.phone || null, data.email || null, data.address || null, req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.delete('/api/suppliers/:id', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    const [existing] = await pool.query('SELECT warehouse_id FROM suppliers WHERE id=?', [req.params.id]);
    if (!existing.length) throw httpError(404, 'Supplier not found');
    assertWarehouseAccess(req, existing[0].warehouse_id, 'write');
    const [used] = await pool.query('SELECT id FROM purchase_orders WHERE supplier_id=? LIMIT 1', [req.params.id]);
    if (used.length) throw httpError(409, 'Supplier is used by a purchase order');
    await pool.query('DELETE FROM suppliers WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.get('/api/warehouses/:id/purchase-orders', async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'read');
    const [rows] = await pool.query(`SELECT po.*,s.name supplier_name FROM purchase_orders po JOIN suppliers s ON s.id=po.supplier_id
      WHERE po.warehouse_id=? ORDER BY po.created_at DESC`, [req.params.id]);
    res.json(rows);
  } catch (error) { next(error); }
});

app.post('/api/warehouses/:id/purchase-orders', requireRole('admin', 'supervisor'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    assertWarehouseAccess(req, req.params.id, 'write');
    const data = validate(z.object({ supplierId: z.number().int().positive(), items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive() })).min(1) }), req.body);
    for (const item of data.items) await assertCompanyProduct(req, item.productId);
    await conn.beginTransaction();
    const [supplier] = await conn.query('SELECT id FROM suppliers WHERE id=? AND warehouse_id=?', [data.supplierId, req.params.id]);
    if (!supplier.length) throw httpError(404, 'Supplier not found in this warehouse');
    const [po] = await conn.query('INSERT INTO purchase_orders (warehouse_id,supplier_id,status,created_by) VALUES (?,?,"Pending",?)',
      [req.params.id, data.supplierId, req.user.id]);
    for (const item of data.items) await conn.query('INSERT INTO purchase_order_items (purchase_order_id,product_id,quantity) VALUES (?,?,?)',
      [po.insertId, item.productId, item.quantity]);
    await conn.commit();
    res.status(201).json({ id: po.insertId, status: 'Pending' });
  } catch (error) { await conn.rollback(); next(error); } finally { conn.release(); }
});

app.patch('/api/purchase-orders/:id/approve', requireRole('admin', 'supervisor'), async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM purchase_orders WHERE id=?', [req.params.id]);
    if (!rows.length) throw httpError(404, 'Purchase order not found');
    assertWarehouseAccess(req, rows[0].warehouse_id, 'write');
    if (rows[0].status !== 'Pending') throw httpError(409, 'Invalid status transition');
    await pool.query('UPDATE purchase_orders SET status=? WHERE id=?', ['Approved', req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.patch('/api/purchase-orders/:id/receive', requireRole('admin', 'supervisor'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE', [req.params.id]);
    if (!rows.length) throw httpError(404, 'Purchase order not found');
    assertWarehouseAccess(req, rows[0].warehouse_id, 'write');
    if (rows[0].status !== 'Approved') throw httpError(409, 'Invalid status transition');
    const [items] = await conn.query('SELECT product_id,quantity FROM purchase_order_items WHERE purchase_order_id=?', [req.params.id]);
    for (const item of items) {
      await applyMovement({ warehouseId: rows[0].warehouse_id, productId: item.product_id, type: 'IN', quantity: item.quantity, userId: req.user.id, reference: `po:${req.params.id}`, connection: conn });
    }
    await conn.query('UPDATE purchase_orders SET status=?,received_at=CURRENT_TIMESTAMP WHERE id=?', ['Received', req.params.id]);
    await conn.commit();
    res.json({ success: true });
  } catch (error) { await conn.rollback(); next(error); } finally { conn.release(); }
});

// Dashboard
app.get('/api/dashboard/company', requireRole('admin'), async (req, res, next) => {
  try {
    const [stock] = await pool.query(`SELECT w.name,SUM(COALESCE(ws.quantity,0)) total FROM warehouses w LEFT JOIN warehouse_stock ws ON ws.warehouse_id=w.id WHERE w.company_id=? GROUP BY w.id,w.name`, [req.user.company_id]);
    const [active] = await pool.query(`SELECT p.name,COUNT(sm.id) movements,SUM(sm.quantity) quantity FROM stock_movements sm JOIN products p ON p.id=sm.product_id WHERE p.company_id=? AND sm.created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY) GROUP BY p.id,p.name ORDER BY quantity DESC LIMIT 10`, [req.user.company_id]);
    const [low] = await pool.query(`SELECT w.name warehouse,p.name product,ws.quantity,ws.min_stock FROM warehouse_stock ws JOIN warehouses w ON w.id=ws.warehouse_id JOIN products p ON p.id=ws.product_id WHERE w.company_id=? AND p.company_id=? AND ws.min_stock>0 AND ws.quantity<=ws.min_stock`, [req.user.company_id, req.user.company_id]);
    const [byStatus] = await pool.query(`SELECT tr.status,COUNT(*) count FROM transfer_requests tr JOIN warehouses w ON w.id=tr.requesting_warehouse_id WHERE w.company_id=? GROUP BY tr.status`, [req.user.company_id]);
    const [trend] = await pool.query(`SELECT DATE(sm.created_at) date,sm.type,SUM(sm.quantity) quantity FROM stock_movements sm JOIN warehouses w ON w.id=sm.warehouse_id WHERE w.company_id=? AND sm.created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY) GROUP BY DATE(sm.created_at),sm.type ORDER BY date`, [req.user.company_id]);
    res.json({ stock, active, low, byStatus, trend });
  } catch (error) { next(error); }
});

app.get('/api/dashboard/warehouse/:id', async (req, res, next) => {
  try {
    assertWarehouseAccess(req, req.params.id, 'read');
    const [stock] = await pool.query(`SELECT p.name,COALESCE(ws.quantity,0) quantity FROM warehouse_stock ws JOIN products p ON p.id=ws.product_id WHERE ws.warehouse_id=? AND p.company_id=? ORDER BY ws.quantity DESC LIMIT 10`, [req.params.id, req.user.company_id]);
    const [low] = await pool.query(`SELECT p.name,ws.quantity,ws.min_stock FROM warehouse_stock ws JOIN products p ON p.id=ws.product_id WHERE ws.warehouse_id=? AND p.company_id=? AND ws.min_stock>0 AND ws.quantity<=ws.min_stock`, [req.params.id, req.user.company_id]);
    const [trend] = await pool.query(`SELECT DATE(created_at) date,type,SUM(quantity) quantity FROM stock_movements WHERE warehouse_id=? AND created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY) GROUP BY DATE(created_at),type ORDER BY date`, [req.params.id]);
    const [workers] = await pool.query(`SELECT u.full_name name,COUNT(sm.id) movements FROM users u LEFT JOIN stock_movements sm ON sm.user_id=u.id AND sm.created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY) WHERE u.warehouse_id=? AND u.company_id=? GROUP BY u.id,u.full_name`, [req.params.id, req.user.company_id]);
    const [summary] = await pool.query(`SELECT (SELECT COUNT(*) FROM warehouse_stock WHERE warehouse_id=? AND quantity>0) products,
      (SELECT COALESCE(SUM(quantity),0) FROM warehouse_stock WHERE warehouse_id=?) total,
      (SELECT COUNT(*) FROM warehouse_stock WHERE warehouse_id=? AND min_stock>0 AND quantity<=min_stock) low,
      (SELECT COUNT(*) FROM transfer_requests WHERE (requesting_warehouse_id=? OR supplying_warehouse_id=?) AND status='Pending') pending`, [req.params.id, req.params.id, req.params.id, req.params.id, req.params.id]);
    res.json({ stock, low, trend, workers, summary: summary[0] });
  } catch (error) { next(error); }
});

// CSV reports
function sendCsv(res, filename, rows) {
  if (!rows.length) return res.set('Content-Disposition', `attachment; filename="${filename}"`).type('text/csv').send('');
  const escape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map(row => headers.map(header => escape(row[header])).join(','))].join('\n');
  res.set('Content-Disposition', `attachment; filename="${filename}"`).type('text/csv').send(csv);
}

app.get('/api/reports/stock.csv', async (req, res, next) => {
  try {
    if (!req.query.warehouse_id) throw httpError(400, 'warehouse_id is required');
    await assertCompanyWarehouse(req, req.query.warehouse_id);
    assertWarehouseAccess(req, req.query.warehouse_id, 'read');
    const [rows] = await pool.query(`SELECT p.sku,p.name,ws.quantity,ws.min_stock FROM warehouse_stock ws JOIN products p ON p.id=ws.product_id WHERE ws.warehouse_id=? AND p.company_id=? ORDER BY p.name`, [req.query.warehouse_id, req.user.company_id]);
    sendCsv(res, 'stock.csv', rows);
  } catch (error) { next(error); }
});

app.get('/api/reports/movements.csv', async (req, res, next) => {
  try {
    if (!req.query.warehouse_id) throw httpError(400, 'warehouse_id is required');
    await assertCompanyWarehouse(req, req.query.warehouse_id);
    assertWarehouseAccess(req, req.query.warehouse_id, 'read');
    let sql = `SELECT sm.id,sm.created_at,p.sku,p.name product,u.full_name user,sm.type,sm.quantity,sm.note,sm.reference FROM stock_movements sm JOIN products p ON p.id=sm.product_id JOIN users u ON u.id=sm.user_id WHERE sm.warehouse_id=? AND p.company_id=? AND u.company_id=?`;
    const params = [req.query.warehouse_id, req.user.company_id, req.user.company_id];
    if (req.query.user_id) { sql += ' AND sm.user_id=?'; params.push(req.query.user_id); }
    if (req.query.from) { sql += ' AND sm.created_at>=?'; params.push(req.query.from); }
    if (req.query.to) { sql += ' AND sm.created_at<=?'; params.push(req.query.to); }
    sql += ' ORDER BY sm.created_at DESC';
    const [rows] = await pool.query(sql, params);
    sendCsv(res, 'movements.csv', rows);
  } catch (error) { next(error); }
});

app.post('/api/reports/export-to-s3', (req, res) => {
  if (!process.env.S3_BUCKET) return res.status(501).json({ error: 'S3 is not configured', code: 'NOT_IMPLEMENTED' });
  res.status(501).json({ error: 'S3 report export is not configured', code: 'NOT_IMPLEMENTED' });
});

app.use('/uploads', express.static(uploadsDir));

app.use(errorHandler);

module.exports = app;
