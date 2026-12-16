const test = require('node:test');
const assert = require('node:assert/strict');
const { assertWarehouseAccess } = require('../middleware/auth');

test('workers can record movements in their assigned warehouse', () => {
  const request = { user: { role: 'worker', warehouse_id: 7 } };

  assert.doesNotThrow(() => assertWarehouseAccess(request, 7, 'write'));
});

test('workers cannot write to another warehouse', () => {
  const request = { user: { role: 'worker', warehouse_id: 7 } };

  assert.throws(
    () => assertWarehouseAccess(request, 8, 'write'),
    error => error.status === 403
  );
});
