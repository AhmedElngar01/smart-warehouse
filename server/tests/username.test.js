const test = require('node:test');
const assert = require('node:assert/strict');
const { generateCompanyUsername } = require('../utils/username');

function fakeConnection(existingUsernames = []) {
  const usernames = new Set(existingUsernames);
  return {
    async query(sql, params) {
      if (sql.includes('FROM companies')) return [[{ id: params[0] }]];
      if (sql.includes('FROM users')) {
        return [usernames.has(params[0]) ? [{ id: 1 }] : []];
      }
      throw new Error(`Unexpected query: ${sql}`);
    }
  };
}

test('generated usernames include the full company and employee names', async () => {
  const username = await generateCompanyUsername(
    fakeConnection(),
    1,
    'Acme Trading Group',
    'Ahmed Mohamed'
  );

  assert.equal(username, 'acme.trading.group.ahmed.mohamed');
});

test('Arabic company and employee names are preserved in generated usernames', async () => {
  const username = await generateCompanyUsername(
    fakeConnection(),
    1,
    'شركة النور للتجارة',
    'أحمد محمد'
  );

  assert.equal(username, 'شركة.النور.للتجارة.أحمد.محمد');
});

test('duplicate employee names receive an ordered numeric suffix', async () => {
  const username = await generateCompanyUsername(
    fakeConnection(['acme.ahmed.mohamed', 'acme.ahmed.mohamed.2']),
    1,
    'Acme',
    'Ahmed Mohamed'
  );

  assert.equal(username, 'acme.ahmed.mohamed.3');
});
