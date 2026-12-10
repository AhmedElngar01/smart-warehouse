const bcrypt = require('bcryptjs');
const pool = require('../config/db');

async function bootstrap() {
  const [admins] = await pool.query("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (admins.length) return;
  if (process.env.ALLOW_ENV_ADMIN_BOOTSTRAP !== 'true') return;
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) return;
  const hash = await bcrypt.hash(password, 12);
  const [companies] = await pool.query('SELECT id FROM companies ORDER BY id LIMIT 1');
  let companyId = companies.length ? companies[0].id : null;
  if (!companyId) {
    const [company] = await pool.query('INSERT INTO companies (name) VALUES (?)', ['Default Company']);
    companyId = company.insertId;
  }
  await pool.query(
    'INSERT INTO users (company_id, username, password_hash, full_name, role, warehouse_id, active, must_change_password) VALUES (?, ?, ?, ?, ?, NULL, 1, 0)',
    [companyId, username, hash, 'Administrator', 'admin']
  );
  console.log(`First admin ensured: ${username}`);
}

module.exports = { bootstrap };
