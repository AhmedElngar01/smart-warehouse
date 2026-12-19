import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createApproval,
  consumeApproval,
  cancelApproval
} from '../src/agent/approval.js';

const context = {
  token: 'synthetic-test-token',
  user: { id: 7, company_id: 2, role: 'admin' }
};

const movement = {
  warehouseId: 4,
  productId: 4,
  type: 'IN',
  quantity: 10
};

test('01 - Valid execution approval', () => {
  const a = createApproval(context, movement, 'execution');
  assert.deepEqual(
    consumeApproval(context, a.approvalId, 'execution'),
    movement
  );
});

test('02 - Pending approval cannot execute', () => {
  const a = createApproval(context, movement);
  assert.throws(() =>
    consumeApproval(context, a.approvalId, 'execution')
  );
  cancelApproval(context, a.approvalId);
});

test('03 - Replay attack rejected', () => {
  const a = createApproval(context, movement, 'execution');
  consumeApproval(context, a.approvalId, 'execution');
  assert.throws(() =>
    consumeApproval(context, a.approvalId, 'execution')
  );
});

test('04 - Different user rejected', () => {
  const a = createApproval(context, movement);
  const other = {
    ...context,
    user: { ...context.user, id: 99 }
  };
  assert.throws(() =>
    consumeApproval(other, a.approvalId)
  );
  cancelApproval(context, a.approvalId);
});

test('05 - Different company rejected', () => {
  const a = createApproval(context, movement);
  const other = {
    ...context,
    user: { ...context.user, company_id: 99 }
  };
  assert.throws(() =>
    consumeApproval(other, a.approvalId)
  );
  cancelApproval(context, a.approvalId);
});

test('06 - Different session rejected', () => {
  const a = createApproval(context, movement);
  const other = {
    ...context,
    token: 'different-synthetic-token'
  };
  assert.throws(() =>
    consumeApproval(other, a.approvalId)
  );
  cancelApproval(context, a.approvalId);
});

test('07 - Cancelled approval rejected', () => {
  const a = createApproval(context, movement);
  assert.deepEqual(
    cancelApproval(context, a.approvalId),
    { cancelled: true }
  );
  assert.throws(() =>
    consumeApproval(context, a.approvalId)
  );
});

test('08 - Invalid approval rejected', () => {
  assert.throws(() =>
    consumeApproval(context, 'invalid-approval')
  );
});

test('09 - Approval arguments protected from mutation', () => {
  const args = { ...movement };
  const a = createApproval(context, args);

  args.quantity = 999;
  a.operation.quantity = 888;

  const result = consumeApproval(context, a.approvalId);
  assert.equal(result.quantity, 10);
});

test('10 - Expired approval rejected', () => {
  const originalNow = Date.now;
  const a = createApproval(context, movement);

  try {
    Date.now = () => a.expiresAt + 1;
    assert.throws(() =>
      consumeApproval(context, a.approvalId)
    );
  } finally {
    Date.now = originalNow;
  }
});
