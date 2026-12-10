function usernamePart(value) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '.')
    .replace(/^\.+|\.+$/g, '');
}

async function generateCompanyUsername(connection, companyId, companyName, fullName) {
  const [companies] = await connection.query('SELECT id FROM companies WHERE id=? FOR UPDATE', [companyId]);
  if (!companies.length) throw new Error('Company not found while generating username');

  const companyPart = usernamePart(companyName);
  const employeePart = usernamePart(fullName);
  if (!companyPart || !employeePart) throw new Error('Company and employee names must contain letters or numbers');

  const base = `${companyPart}.${employeePart}`;
  for (let suffix = 1; suffix <= 10000; suffix++) {
    const username = suffix === 1 ? base : `${base}.${suffix}`;
    const [existing] = await connection.query('SELECT id FROM users WHERE username=?', [username]);
    if (!existing.length) return username;
  }

  throw new Error('Unable to generate a unique username for this employee');
}

module.exports = { generateCompanyUsername };
