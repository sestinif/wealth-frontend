import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toastMs } from './toast.js';

test('confirmations stay as short as before', () => {
  assert.equal(toastMs('BTC purchase added', 'success'), 2500);
  assert.equal(toastMs('A long confirmation that nobody has to act on, whatever its length is', 'info'), 2500);
});

test('an error stays longer the more there is to read', () => {
  assert.equal(toastMs('Enter a valid amount', 'error'), 4000);
  assert.ok(toastMs('Purchase saved, but DeGiro wasn’t updated. Set its balance to €800.00 by hand.', 'error') >= 7500);
  assert.equal(toastMs('x'.repeat(500), 'error'), 12000);
});
