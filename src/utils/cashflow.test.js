import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCashflow, flowPeriods } from './cashflow.js';

const month = (cf, key) => cf.months.find(m => m.key === key);

test('saved is what came into Mercury and the ledger banks, plus dry powder set aside', () => {
  const cf = buildCashflow({
    bankFlows: [{ date: '2026-10-03', amount: 3000, currency: 'EUR' }],                  // Mercury
    bankEntries: [{ date: '2026-10-05', amount: 1000, currency: 'EUR' }],                // Relay, by hand
    dryEvents: [{ date: '2026-10-07', delta: 2000, currency: 'EUR', kind: 'manual' }],   // put on Degiro
  });
  assert.equal(month(cf, '2026-10').saved, 6000);
  assert.equal(month(cf, '2026-10').invested, 0);
});

test('buying from dry powder is invested, and takes nothing off saved', () => {
  // 2k on Degiro in September, 1.5k of stock bought from it in October.
  const cf = buildCashflow({
    purchases: [{ date: '2026-10-10', amount_eur: 1500 }],
    dryEvents: [
      { date: '2026-09-02', delta: 2000, currency: 'EUR', kind: 'manual' },
      { date: '2026-10-10', delta: -1500, currency: 'EUR', kind: 'purchase' },
    ],
  });
  assert.deepEqual(month(cf, '2026-09'), { key: '2026-09', saved: 2000, invested: 0 });
  assert.deepEqual(month(cf, '2026-10'), { key: '2026-10', saved: 0, invested: 1500 });
});

test('currency fixes are not savings; the dry powder already there counts where the log began', () => {
  const cf = buildCashflow({ dryEvents: [
    { date: '2026-10-09', delta: 2000, currency: 'EUR', opening: true, kind: 'manual' },
    { date: '2026-10-09', delta: -500, currency: 'EUR', kind: 'convert' },
    { date: '2026-10-09', delta: 550, currency: 'USD', kind: 'convert' },
    { date: '2026-10-09', delta: 300, currency: 'EUR' },   // rows written before `kind` existed count as manual
  ] });
  assert.equal(month(cf, '2026-10').saved, 2300);
});

test('the real October: one Relay movement plus the dry powder already on the broker', () => {
  const cf = buildCashflow({
    purchases: [{ date: '2026-10-08', amount_eur: 986.85 }],
    bankEntries: [{ date: '2026-10-05', amount: 1000, currency: 'USD', amount_eur: 892.54 }],
    dryEvents: [{ date: '2026-10-09', delta: 2000, currency: 'EUR', opening: true, kind: 'manual' }],
  });
  assert.deepEqual(month(cf, '2026-10'), { key: '2026-10', saved: 2892.54, invested: 986.85 });
});

test('a transfer between two Mercury accounts nets to zero', () => {
  const cf = buildCashflow({ bankFlows: [
    { date: '2026-10-01', amount: -2000, currency: 'USD', amount_eur: -1785.08 },
    { date: '2026-10-01', amount: 2000, currency: 'USD', amount_eur: 1785.08 },
    { date: '2026-10-02', amount: 1000, currency: 'USD', amount_eur: 892.54 },
  ] });
  assert.equal(month(cf, '2026-10').saved, 892.54);
});

test('dollars use the dated euro value from the server, the live rate only as fallback', () => {
  const dated = buildCashflow({ bankEntries: [{ date: '2026-09-10', amount: 3498, currency: 'USD', amount_eur: 3011.36 }], rate: 1.1186 });
  assert.equal(month(dated, '2026-09').saved, 3011.36);
  const live = buildCashflow({ bankEntries: [{ date: '2026-09-10', amount: 1100, currency: 'USD' }], rate: 1.1 });
  assert.equal(month(live, '2026-09').saved, 1000);
  assert.equal(live.noRate, 0);
});

test('dollars with no euro value and no rate are left out and counted', () => {
  const cf = buildCashflow({ bankEntries: [{ date: '2026-09-10', amount: 1100, currency: 'USD' }, { date: '2026-09-11', amount: 40, currency: 'EUR' }] });
  assert.equal(month(cf, '2026-09').saved, 40);
  assert.equal(cf.noRate, 1);
});

test('the whole history counts, however far back', () => {
  const cf = buildCashflow({
    purchases: [{ date: '2022-03-10', amount_eur: 500 }, { date: '2025-11-04', amount_eur: 2000 }],
    bankFlows: [{ date: '2021-06-01', amount: 900, currency: 'EUR' }],
  });
  assert.deepEqual(cf.months.map(m => m.key), ['2025-11', '2022-03', '2021-06']);
  assert.deepEqual(cf.years.map(y => y.key), ['2025', '2022', '2021']);
});

test('years add their months up, newest first', () => {
  const cf = buildCashflow({
    purchases: [{ date: '2026-09-11', amount_eur: 985.59 }, { date: '2026-10-08', amount_eur: 986.85 }, { date: '2027-01-05', amount_eur: 10 }],
    bankEntries: [{ date: '2026-09-10', amount: 3011.36, currency: 'EUR' }, { date: '2026-10-05', amount: 892.54, currency: 'EUR' }],
  });
  assert.deepEqual(cf.years, [{ key: '2027', saved: 0, invested: 10 }, { key: '2026', saved: 3903.9, invested: 1972.44 }]);
  assert.deepEqual(cf.months.map(m => m.key), ['2027-01', '2026-10', '2026-09']);
});

test('broken dates are ignored, empty input is fine', () => {
  assert.deepEqual(buildCashflow({ purchases: [{ date: '', amount_eur: 5 }], bankEntries: [{ date: 'x', amount: 5, currency: 'EUR' }] }), { months: [], years: [], noRate: 0 });
  assert.deepEqual(buildCashflow(), { months: [], years: [], noRate: 0 });
});

test('pickable periods run from the first year with data to today', () => {
  const cf = buildCashflow({ purchases: [{ date: '2024-05-02', amount_eur: 10 }] });
  const p = flowPeriods(cf, new Date(2026, 9, 9));        // 9 October 2026
  assert.deepEqual(p.years, [2024, 2025, 2026]);
  assert.equal(p.monthsOf(2025).length, 12);
  assert.deepEqual(p.monthsOf(2026), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(flowPeriods(buildCashflow(), new Date(2026, 9, 9)).years, [2026]);
});
