const bcrypt = require('bcryptjs');
const pool = require('../config/db');

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed refuses to run in production');
  const [companies] = await pool.query('SELECT id FROM companies ORDER BY id LIMIT 1');
  let companyId = companies.length ? companies[0].id : null;
  if (!companyId) {
    const [company] = await pool.query('INSERT INTO companies (name) VALUES (?)', ['Demo Company']);
    companyId = company.insertId;
  }
  const [[warehouseCount]] = await pool.query('SELECT COUNT(*) count FROM warehouses WHERE company_id=?', [companyId]);
  if (warehouseCount.count > 0) {
    console.log('Demo seed skipped: warehouse data already exists');
    return;
  }

  const [w1] = await pool.query('INSERT INTO warehouses (company_id,name,location) VALUES (?,?,?)', [companyId, 'Central Warehouse', 'Cairo']);
  const [w2] = await pool.query('INSERT INTO warehouses (company_id,name,location) VALUES (?,?,?)', [companyId, 'Alex Warehouse', 'Alexandria']);
  const password = 'DemoPass123!';
  const hash = await bcrypt.hash(password, 12);

  await pool.query(
    'INSERT INTO users (company_id,username,password_hash,full_name,role,warehouse_id,must_change_password) VALUES (?, ?, ?, ?, ?, ?, 0)',
    [companyId, 'supervisor.central', hash, 'Central Supervisor', 'supervisor', w1.insertId]
  );
  await pool.query(
    'INSERT INTO users (company_id,username,password_hash,full_name,role,warehouse_id,must_change_password) VALUES (?, ?, ?, ?, ?, ?, 0)',
    [companyId, 'worker.central', hash, 'Central Worker', 'worker', w1.insertId]
  );
  await pool.query(
    'INSERT INTO users (company_id,username,password_hash,full_name,role,warehouse_id,must_change_password) VALUES (?, ?, ?, ?, ?, ?, 0)',
    [companyId, 'supervisor.alex', hash, 'Alex Supervisor', 'supervisor', w2.insertId]
  );
  await pool.query(
    'INSERT INTO users (company_id,username,password_hash,full_name,role,warehouse_id,must_change_password) VALUES (?, ?, ?, ?, ?, ?, 0)',
    [companyId, 'worker.alex', hash, 'Alex Worker', 'worker', w2.insertId]
  );

  const products = [
    ['Keyboard', 'SKU-KEY-001', 'Accessories', 25],
    ['Monitor', 'SKU-MON-001', 'Equipment', 240],
    ['Laptop', 'SKU-LAP-001', 'Equipment', 850],
    ['USB Cable', 'SKU-CBL-001', 'Accessories', 8]
  ];
  for (const [name, sku, category, price] of products) {
    const [product] = await pool.query('INSERT INTO products (company_id,name,sku,category,unit_price) VALUES (?,?,?,?,?)',
      [companyId, name, sku, category, price]);
    await pool.query('INSERT INTO warehouse_stock (warehouse_id,product_id,quantity,min_stock) VALUES (?,?,?,?)',
      [w1.insertId, product.insertId, 20, 5]);
    await pool.query('INSERT INTO warehouse_stock (warehouse_id,product_id,quantity,min_stock) VALUES (?,?,?,?)',
      [w2.insertId, product.insertId, 12, 4]);
  }

  console.log('Demo data created');
  console.log(`Password for all demo accounts: ${password}`);
  console.log('supervisor.central / supervisor.alex / worker.central / worker.alex');
}

seed().then(() => pool.end()).catch(error => {
  console.error(error);
  pool.end().finally(() => process.exit(1));
});
