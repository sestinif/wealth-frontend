import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planFunding, purchaseBody, restoredBalance, movedBalance, withSaved, purchaseProblem, linkedAmounts, LOOKING_UP,
} from './purchase.js';

const eurBroker = { id: 'b1', label: 'Trade Republic', amount_eur: 1000, currency: 'EUR' };
const usdBroker = { id: 'b2', label: 'Bybit', amount_eur: 500, currency: 'USD' };

test('buying from a euro broker takes the euros out one for one', () => {
  assert.deepEqual(planFunding(eurBroker, 250, 1.08), {
    fundFrom: 'b1', deducted: 250, newBalance: 750, currency: 'EUR',
  });
});

test('buying from a dollar broker takes out the amount in dollars', () => {
  // rate = dollars per euro. €100 at 1.08 is $108.
  assert.deepEqual(planFunding(usdBroker, 100, 1.08), {
    fundFrom: 'b2', deducted: 108, newBalance: 392, currency: 'USD',
  });
});

test('a purchase bigger than the broker holds empties it, and only that part is recorded', () => {
  assert.deepEqual(planFunding(eurBroker, 1500, 1.08), {
    fundFrom: 'b1', deducted: 1000, newBalance: 0, currency: 'EUR',
  });
});

test('cents survive the arithmetic', () => {
  const plan = planFunding({ id: 'b', label: 'x', amount_eur: 0.3, currency: 'EUR' }, 0.1, 1);
  assert.equal(plan.deducted, 0.1);
  assert.equal(plan.newBalance, 0.2);
});

test('with no rate a dollar broker is refused, not treated at face value', () => {
  assert.throws(() => planFunding(usdBroker, 100, null), /No exchange rate right now/);
  assert.equal(planFunding(eurBroker, 100, null).deducted, 100);
});

test('no broker, no plan', () => {
  assert.equal(planFunding(null, 100, 1.08), null);
  assert.equal(planFunding(undefined, 100, 1.08), null);
});

test('deleting the purchase puts back exactly what was taken out', () => {
  const plan = planFunding(usdBroker, 100, 1.08);
  const after = { ...usdBroker, amount_eur: plan.newBalance };
  assert.equal(restoredBalance(after, plan.deducted), 500);
});

test('restoring onto a missing or odd balance still gives a number', () => {
  assert.equal(restoredBalance({ amount_eur: null }, 40), 40);
  assert.equal(restoredBalance({ amount_eur: '12.5' }, '7.5'), 20);
});

test('the purchase request carries the exact quantity only when one was typed', () => {
  const base = { date: '2026-10-09', asset: 'BTC', amountEur: 472.5, priceEur: 63000 };
  assert.equal('quantity' in purchaseBody({ ...base, quantity: null }), false);
  assert.equal('quantity' in purchaseBody({ ...base, quantity: 0 }), false);
  assert.equal('quantity' in purchaseBody({ ...base, quantity: NaN }), false);
  assert.equal(purchaseBody({ ...base, quantity: 0.0075 }).quantity, 0.0075);
});

test('the purchase request keeps the field names the server expects', () => {
  assert.deepEqual(
    purchaseBody({
      date: '2026-10-09', asset: 'BTC', amountEur: 100, priceEur: 50000,
      priceUsd: 54000, notes: 'dca', fundedFrom: 'b1', fundedAmount: 100,
    }),
    {
      date: '2026-10-09', asset: 'BTC', amount_eur: 100, price_eur: 50000,
      price_usd: 54000, notes: 'dca', funded_from: 'b1', funded_amount: 100,
    },
  );
});

test('money moved on a broker adds up in cents, and shows when there is not enough', () => {
  assert.equal(movedBalance(eurBroker, 0.1, 'in'), 1000.1);
  assert.equal(movedBalance({ amount_eur: 0.3 }, 0.1, 'out'), 0.2);
  assert.equal(movedBalance(eurBroker, 1000, 'out'), 0);
  assert.ok(movedBalance(eurBroker, 1000.01, 'out') < 0);
});

test('a saved row takes its place in the list, or goes on top when it is new', () => {
  const list = [{ id: 'a', n: 1 }, { id: 'b', n: 2 }];
  assert.deepEqual(withSaved(list, { id: 'b', n: 3 }), [{ id: 'a', n: 1 }, { id: 'b', n: 3 }]);
  assert.deepEqual(withSaved(list, { id: 'c', n: 9 }).map(x => x.id), ['c', 'a', 'b']);
});

const ready = { qty: '100', wholeOnly: false, lookingUp: false, priceTyped: false, lookupError: '', priceEur: '0.74', amountEur: '74.00', date: '2026-12-25', asset: 'AERO' };

test('a complete purchase can be saved', () => {
  assert.equal(purchaseProblem(ready), '');
});

test('the price of the asset chosen before is never saved on the new one', () => {
  // BTC's 75,500 is still in the field while AERO's price is on its way.
  const waiting = { ...ready, lookingUp: true, priceEur: '75500', amountEur: '7550000.00' };
  assert.equal(purchaseProblem(waiting), LOOKING_UP);
  assert.equal(purchaseProblem({ ...waiting, priceTyped: true }), '');
});

test('what is missing is said, in the order of the form', () => {
  assert.match(purchaseProblem({ ...ready, qty: '' }), /quantity/);
  assert.match(purchaseProblem({ ...ready, qty: '1.5', wholeOnly: true }), /whole numbers/);
  assert.equal(purchaseProblem({ ...ready, priceEur: '', lookupError: 'No price that day' }), 'No price that day');
  assert.match(purchaseProblem({ ...ready, date: '' }), /all fields/);
  assert.match(purchaseProblem({ ...ready, amountEur: '0.00' }), /Amount/);
  assert.match(purchaseProblem({ ...ready, priceEur: '-1' }), /Price/);
});

test('changing asset after typing a quantity changes the amount, not the quantity', () => {
  const typed = { lastEdited: 'qty', qty: '2', amount: '' };
  assert.deepEqual(linkedAmounts({ ...typed, price: '3000' }), { qty: '2', amount: '6000.00' });
  assert.deepEqual(linkedAmounts({ ...typed, price: '150' }), { qty: '2', amount: '300.00' });
});

test('changing asset after typing an amount changes the quantity, not the amount', () => {
  const typed = { lastEdited: 'amount', qty: '', amount: '100' };
  assert.deepEqual(linkedAmounts({ ...typed, price: '50000' }), { amount: '100', qty: '0.00200000' });
  assert.deepEqual(linkedAmounts({ ...typed, price: '50' }), { amount: '100', qty: '2.00000000' });
});

test('without a price the other figure stays empty instead of keeping an old one', () => {
  assert.deepEqual(linkedAmounts({ lastEdited: 'qty', qty: '2', amount: '6000', price: '' }), { qty: '2', amount: '' });
  assert.deepEqual(linkedAmounts({ lastEdited: 'amount', qty: '2', amount: '', price: '50' }), { amount: '', qty: '' });
});
