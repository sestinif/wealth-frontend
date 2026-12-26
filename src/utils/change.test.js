import test from 'node:test';
import assert from 'node:assert/strict';
import { changeByPart, periodSeries } from './networth.js';
import { axisOf } from './axis.js';

const today = new Date(2026, 11, 26);
const history = [
  { date: '2026-11-01', total: 90, portfolio: 50, cash: 30, dry: 10 },
  { date: '2026-12-01', total: 100, portfolio: 60, cash: 30, dry: 10 },
  { date: '2026-12-26', total: 130.5, portfolio: 75, cash: 25.5, dry: 30 },
];

test('the parts add up to the change Net Worth shows', () => {
  const parts = changeByPart(history, '1M', today);
  assert.deepEqual(parts, { portfolio: 15, cash: -4.5, dry: 20 });
  assert.equal(parts.portfolio + parts.cash + parts.dry, periodSeries(history, [], '1M', today).delta);
});
test('no split when the saved days do not hold their parts, or there is one day only', () => {
  assert.equal(changeByPart([{ date: '2026-12-01', total: 100 }, { date: '2026-12-26', total: 130 }], '1M', today), null);
  assert.equal(changeByPart(history.slice(2), '1M', today), null);
  assert.equal(changeByPart([], '1M', today), null);
});
test('axis labels are round, evenly spaced and never repeat', () => {
  const read = (values, opts) => { const a = axisOf(values, opts); return a.ticks.map(a.tickFormatter); };
  assert.deepEqual(read([38.31, 38.94]), ['€38.25', '€38.50', '€38.75', '€39.00']);
  assert.deepEqual(read([81300, 87600]), ['€80.0k', '€82.5k', '€85.0k', '€87.5k', '€90.0k']);
  assert.deepEqual(read([-12, 108], { prefix: '', suffix: '%' }), ['−50%', '0%', '50%', '100%', '150%']);
  assert.equal(new Set(read([0.0050, 0.0052])).size, read([0.0050, 0.0052]).length);
  assert.deepEqual(axisOf([]), {});
  assert.equal(axisOf([5, 5]).ticks.length > 1, true);
});
