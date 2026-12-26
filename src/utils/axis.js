// A value axis with round, evenly spaced labels that never read the same ("€39, €39, €39").
// Spread the result on <YAxis>: it sets the ends, the ticks and how they are written.
const STEPS = [1, 2, 2.5, 5, 10];

export function axisOf(values, { prefix = '€', suffix = '', count = 4 } = {}) {
  const v = values.filter(Number.isFinite);
  if (!v.length) return {};
  let lo = Math.min(...v), hi = Math.max(...v);
  if (hi === lo) { const pad = Math.abs(hi) * 0.01 || 1; lo -= pad; hi += pad; }
  const raw = (hi - lo) / (count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = mag * STEPS.find(m => m * mag >= raw * 0.999);
  const first = Math.floor(lo / step + 1e-9), last = Math.ceil(hi / step - 1e-9);
  const ticks = [];
  for (let i = first; i <= last; i++) ticks.push(Number((i * step).toPrecision(12)));

  const top = Math.max(Math.abs(ticks[0]), Math.abs(ticks[ticks.length - 1]));
  const [unit, letter] = suffix ? [1, ''] : top >= 1e6 ? [1e6, 'M'] : top >= 10000 ? [1e3, 'k'] : [1, ''];
  let digits = 0;
  while (digits < 8 && Math.abs(Number((step / unit).toFixed(digits)) - step / unit) > step / unit / 1e6) digits++;
  return {
    domain: [ticks[0], ticks[ticks.length - 1]],
    ticks,
    interval: 0,
    tickFormatter: (n) => `${n < 0 ? '−' : ''}${prefix}${Math.abs(n / unit).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}${letter}${suffix}`,
  };
}
