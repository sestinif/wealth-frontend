import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eurUsdRate, toEur, sumEur, computeNetWorth, periodSeries, portfolioSeries30d, bankCheck } from './networth.js';

const assets = [
  { symbol: 'BTC', asset_type: 'crypto' },
  { symbol: 'SOL', asset_type: 'dex_token' },
  { symbol: 'VUAA', asset_type: 'stock_etf' },
  { symbol: 'MEME', asset_type: 'crypto' },
  { symbol: 'NONE', asset_type: 'crypto' },
];
const summary = { by_asset: {
  BTC: { value: 12000, include_in_totals: true },
  SOL: { value: 20 },
  VUAA: { value: 68000 },
  MEME: { value: 500, include_in_totals: false },
} };
const prices = { VUAA: { eur: 134, usd: null }, BTC: { eur: 80000, usd: 100000 } };

test('eurUsdRate uses the first asset priced in both currencies', () => {
  assert.equal(eurUsdRate(prices), 1.25);
  assert.equal(eurUsdRate({ VUAA: { eur: 134, usd: null } }), null);
  assert.equal(eurUsdRate(), null);
});

test('toEur converts dollars, and without a rate does not guess', () => {
  assert.equal(toEur(1250, 'USD', 1.25), 1000);
  assert.equal(toEur(1250, 'usd', null), null);
  assert.equal(toEur(500, 'EUR', 1.25), 500);
  assert.equal(toEur('abc', 'EUR', 1.25), 0);
});

test('computeNetWorth splits by market and converts cash', () => {
  const nw = computeNetWorth({
    summary, assets, prices,
    networth: { external_accounts: [{ name: 'Mercury', currency: 'USD', balance: 2500 }, { name: 'Relay', currency: 'EUR', balance: 100 }] },
    cashPositions: [{ id: 1, label: 'Degiro', amount_eur: 50, currency: 'EUR' }],
  });
  assert.equal(nw.rate, 1.25);
  assert.equal(nw.crypto, 12020);
  assert.equal(nw.stock, 68000);
  assert.equal(nw.cash, 2100);
  assert.equal(nw.dry, 50);
  assert.equal(nw.portfolio, 80020);
  assert.equal(nw.total, 82170);
  assert.deepEqual(nw.mainAssets.map(a => a.symbol), ['BTC', 'SOL', 'VUAA']);
  assert.deepEqual(nw.specAssets.map(a => a.symbol), ['MEME']);
  assert.equal(nw.accounts.length, 2);
});

test('sumEur keeps apart the dollars it cannot convert', () => {
  const rows = [{ amount: 100, currency: 'EUR' }, { amount: '50' }, { amount: 28000, currency: 'USD' }];
  assert.deepEqual(sumEur(rows, 1.25), { eur: 22550, usd: 0 });
  assert.deepEqual(sumEur(rows, null), { eur: 150, usd: 28000 });
});

test('without a rate $28,000 are not €28,000: they stay out of the total and are reported', () => {
  const nw = computeNetWorth({
    summary: { by_asset: {} },
    networth: { external_accounts: [{ name: 'Mercury', currency: 'USD', balance: 28000 }, { name: 'Relay', currency: 'EUR', balance: 100 }] },
    cashPositions: [{ id: 1, label: 'IBKR', amount_eur: 500, currency: 'USD' }],
  });
  assert.equal(nw.total, 100);
  assert.equal(nw.usdLeft, 28500);
});

test('computeNetWorth survives missing pieces', () => {
  const nw = computeNetWorth({ summary: { by_asset: {} } });
  assert.equal(nw.total, 0);
  assert.equal(nw.usdLeft, 0);
  assert.equal(nw.rate, null);
});

test('periodSeries cuts the history to the period and reports the change', () => {
  const history = [
    { date: '2026-09-01', total: 100 }, { date: '2026-09-30', total: 110 },
    { date: '2026-10-05', total: 120 }, { date: '2026-10-06', total: 132 },
  ];
  const today = new Date(2026, 9, 6, 12);
  const week = periodSeries(history, [], '1W', today);
  assert.deepEqual(week.series.map(p => p.date), ['2026-09-30', '2026-10-05', '2026-10-06']);
  assert.equal(week.delta, 22);
  assert.equal(week.deltaPct, 20);
  assert.equal(week.label, 'last 7 days');
  assert.equal(week.usingHistory, true);
  assert.equal(periodSeries(history, [], 'All', today).series.length, 4);
});

test('periodSeries falls back to the portfolio series while history is short', () => {
  const fallback = [{ date: '2026-10-05', value: 10 }, { date: '2026-10-06', value: 15 }];
  const r = periodSeries([{ date: '2026-10-06', total: 132 }], fallback, '1M', new Date(2026, 9, 6, 12));
  assert.equal(r.usingHistory, false);
  assert.equal(r.series, fallback);
  assert.equal(r.delta, 5);
  assert.equal(r.label, 'portfolio, last 30 days');
});

test('portfolioSeries30d values holdings at today\'s prices, skipping excluded assets', () => {
  const purchases = [
    { date: '2026-09-01', asset: 'BTC', quantity: 0.1 },
    { date: '2026-10-06', asset: 'BTC', quantity: 0.1 },
    { date: '2026-09-01', asset: 'MEME', quantity: 1000 },
  ];
  const series = portfolioSeries30d(purchases, { BTC: { eur: 80000 }, MEME: { eur: 1 } },
    [{ symbol: 'BTC' }, { symbol: 'MEME', include_in_totals: false }], new Date(2026, 9, 6, 12));
  assert.equal(series.length, 30);
  assert.equal(series[0].date, '2026-09-07');
  assert.equal(series[0].value, 8000);
  assert.equal(series[29].date, '2026-10-06');
  assert.equal(series[29].value, 16000);
  assert.deepEqual(portfolioSeries30d([], {}, []), []);
});

test('series and period cut-offs use the local calendar day, also just after midnight', () => {
  const justAfterMidnight = new Date(2026, 9, 6, 0, 30);   // 6 Oct 2026, 00:30 local time
  const series = portfolioSeries30d([{ date: '2026-10-06', asset: 'BTC', quantity: 1 }], { BTC: { eur: 100 } }, [{ symbol: 'BTC' }], justAfterMidnight);
  assert.equal(series[29].date, '2026-10-06');
  assert.equal(series[29].value, 100);
  const history = [{ date: '2026-09-28', total: 9 }, { date: '2026-09-29', total: 1 }, { date: '2026-09-30', total: 2 }, { date: '2026-10-06', total: 3 }];
  assert.deepEqual(periodSeries(history, [], '1W', justAfterMidnight).series.map(p => p.date), ['2026-09-29', '2026-09-30', '2026-10-06']);
});

const mercury = { source: 'mercury', name: 'Mercury Checking', currency: 'USD', balance: 28000 };
const relay = { source: 'ledger', name: 'Relay', currency: 'USD', balance: 5600 };
const dec25 = new Date(2026, 11, 25, 9);

test('a bank that answered before and is not in the answer is missing, whatever the other banks hold', () => {
  const first = bankCheck({}, { external_accounts: [mercury, relay] }, dec25);
  assert.deepEqual(first, { seen: { mercury: '2026-12-25' }, missing: [] });
  const outage = bankCheck(first.seen, { external_accounts: [relay] }, new Date(2026, 11, 26, 9));
  assert.deepEqual(outage, { seen: { mercury: '2026-12-25' }, missing: ['mercury'] });
  assert.deepEqual(bankCheck(outage.seen, { external_accounts: [mercury] }, new Date(2026, 11, 27, 9)).missing, []);
});

test('banks kept by hand, and an app with no bank connected, are never missing', () => {
  assert.deepEqual(bankCheck({}, { external_accounts: [relay] }, dec25), { seen: {}, missing: [] });
  assert.deepEqual(bankCheck(null, { external_accounts: [] }, dec25), { seen: {}, missing: [] });
});

test('a bank silent for more than two weeks counts as closed', () => {
  assert.deepEqual(bankCheck({ mercury: '2026-12-11' }, { external_accounts: [] }, dec25).missing, ['mercury']);
  assert.deepEqual(bankCheck({ mercury: '2026-12-10' }, { external_accounts: [] }, dec25), { seen: {}, missing: [] });
});
