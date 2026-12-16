const test = require('node:test');
const assert = require('node:assert/strict');
const { reachedMinimum } = require('../services/stockService');

test('notifies when stock crosses from above to the configured minimum', () => {
  assert.equal(reachedMinimum(8, 5, 5), true);
  assert.equal(reachedMinimum(8, 4, 5), true);
});

test('does not repeat low-stock notifications while stock remains low', () => {
  assert.equal(reachedMinimum(5, 4, 5), false);
  assert.equal(reachedMinimum(4, 3, 5), false);
});

test('does not notify when no minimum stock level is configured', () => {
  assert.equal(reachedMinimum(1, 0, 0), false);
});
