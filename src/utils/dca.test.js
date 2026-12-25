import test from 'node:test';
import assert from 'node:assert/strict';
import { dcaBasis } from './dca.js';

const price = { eur: 3000, usd: 3360 };

test('crypto is shown in dollars, with the dollars really paid when they are known', () => {
  assert.deepEqual(dcaBasis(true, { avg_price: 2500, avg_price_usd: 2700 }, price, 1.12), { ccy: 'USD', avg: 2700, price: 3360 });
});

test('an average known only in euros is converted, never read as dollars', () => {
  const b = dcaBasis(true, { avg_price: 3000 }, price, 1.12);
  assert.equal(b.ccy, 'USD');
  assert.equal(Math.round(b.avg), 3360);   // flat, not +12%
});

test('with no rate the page stays in euros on both sides', () => {
  assert.deepEqual(dcaBasis(true, { avg_price: 3000 }, { eur: 3000 }, null), { ccy: 'EUR', avg: 3000, price: 3000 });
});

test('stocks are in euros', () => {
  assert.deepEqual(dcaBasis(false, { avg_price: 100, avg_price_usd: 112 }, { eur: 110, usd: 123 }, 1.12), { ccy: 'EUR', avg: 100, price: 110 });
});

test('nothing held yet', () => {
  assert.deepEqual(dcaBasis(true, null, undefined, null), { ccy: 'USD', avg: 0, price: 0 });
});
