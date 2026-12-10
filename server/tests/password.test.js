const test = require('node:test');
const assert = require('node:assert/strict');
const { generateTemporaryPassword } = require('../utils/password');

test('temporary passwords meet the 12-character minimum', () => {
  const password = generateTemporaryPassword();
  assert.equal(password.length, 14);
  assert.match(password, /^[A-Za-z0-9!@#$%]+$/);
});
