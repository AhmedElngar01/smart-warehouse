const pool = require('../config/db');

async function hasColumn(table, column) {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?`,
    [table, column]
  );
  return rows.length > 0;
}

async function hasIndex(table, index) {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND INDEX_NAME=? LIMIT 1`,
    [table, index]
  );
  return rows.length > 0;
}

async function hasForeignKey(table, constraint) {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND CONSTRAINT_NAME=? AND CONSTRAINT_TYPE='FOREIGN KEY'`,
    [table, constraint]
  );
  return rows.length > 0;
}

async function addCompanyForeignKey(table, constraint) {
  if (!await hasForeignKey(table, constraint)) {
    await pool.query(
      `ALTER TABLE \`${table}\` ADD CONSTRAINT \`${constraint}\` FOREIGN KEY (company_id) REFERENCES companies(id)`
    );
  }
}

async function migrateTenants() {
  await pool.query(`CREATE TABLE IF NOT EXISTS companies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  await pool.query(`CREATE TABLE IF NOT EXISTS stock_notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    warehouse_id INT NOT NULL,
    product_id INT NOT NULL,
    user_id INT NOT NULL,
    quantity INT NOT NULL,
    min_stock INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP NULL DEFAULT NULL,
    KEY idx_stock_notifications_user_created (user_id, created_at),
    KEY idx_stock_notifications_user_read (user_id, read_at),
    CONSTRAINT fk_stock_notifications_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    CONSTRAINT fk_stock_notifications_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
    CONSTRAINT fk_stock_notifications_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_stock_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);

  for (const table of ['warehouses', 'users', 'products']) {
    if (!await hasColumn(table, 'company_id')) {
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN company_id INT NULL`);
    }
  }

  const [[existingRows]] = await pool.query(
    `SELECT
      (SELECT COUNT(*) FROM warehouses) +
      (SELECT COUNT(*) FROM users) +
      (SELECT COUNT(*) FROM products) AS total`
  );
  const [[firstCompany]] = await pool.query('SELECT id FROM companies ORDER BY id LIMIT 1');
  let legacyCompanyId = firstCompany ? firstCompany.id : null;
  if (!legacyCompanyId && Number(existingRows.total) > 0) {
    const [company] = await pool.query('INSERT INTO companies (name) VALUES (?)', ['Existing Company']);
    legacyCompanyId = company.insertId;
  }

  if (legacyCompanyId) {
    for (const table of ['warehouses', 'users', 'products']) {
      await pool.query(`UPDATE \`${table}\` SET company_id=? WHERE company_id IS NULL`, [legacyCompanyId]);
    }
  }

  const uniqueIndexes = [
    { table: 'warehouses', column: 'name', name: 'uq_company_warehouse_name' },
    { table: 'products', column: 'sku', name: 'uq_company_product_sku' }
  ];
  for (const { table, column, name } of uniqueIndexes) {
    const [indexes] = await pool.query(
      `SELECT DISTINCT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=? AND NON_UNIQUE=0`,
      [table, column]
    );
    for (const index of indexes) {
      if (index.INDEX_NAME !== 'PRIMARY' && index.INDEX_NAME !== name) {
        await pool.query(`ALTER TABLE \`${table}\` DROP INDEX \`${index.INDEX_NAME}\``);
      }
    }
    if (!await hasIndex(table, name)) {
      await pool.query(`ALTER TABLE \`${table}\` ADD UNIQUE KEY \`${name}\` (company_id, \`${column}\`)`);
    }
  }

  for (const table of ['warehouses', 'users', 'products']) {
    await pool.query(`ALTER TABLE \`${table}\` MODIFY company_id INT NOT NULL`);
  }
  await pool.query('ALTER TABLE users MODIFY username VARCHAR(255) NOT NULL');
  await addCompanyForeignKey('warehouses', 'fk_warehouses_company');
  await addCompanyForeignKey('users', 'fk_users_company');
  await addCompanyForeignKey('products', 'fk_products_company');
}

module.exports = { migrateTenants };
