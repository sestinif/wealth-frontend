import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pricesWith } from './newAsset.js';

const fake = (cached, fresh) => {
  const calls = [];
  return { calls, getPrices: async () => { calls.push('get'); return cached; },
    refreshPrices: async () => { calls.push('refresh'); if (!fresh) throw new Error('down'); return fresh; } };
};
const BTC = { eur: 76000, usd: 85120 }, ETH = { eur: 3000, usd: 3360 };

test('a coin missing from the cached batch gets its price at once', async () => {
  const api = fake({ BTC }, { BTC, ETH });
  assert.deepEqual(await pricesWith(api, { symbol: 'ETH', asset_type: 'crypto' }), { BTC, ETH });
  assert.deepEqual(api.calls, ['get', 'refresh']);
});

test('nothing is fetched again when the price is there, or for a stock', async () => {
  const api = fake({ BTC, ETH }, {});
  await pricesWith(api, { symbol: 'ETH', asset_type: 'crypto' });
  await pricesWith(api, { symbol: 'SPY', asset_type: 'stock_etf' });
  assert.deepEqual(api.calls, ['get', 'get']);
});

test('if the new prices do not come, the known ones stay', async () => {
  assert.deepEqual(await pricesWith(fake({ BTC }, null), { symbol: 'ETH', asset_type: 'crypto' }), { BTC });
});
