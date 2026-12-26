// Pure net-worth maths, shared by the Dashboard view and the daily snapshot.
import { localDay } from './format.js';

export function eurUsdRate(prices = {}) {
  for (const sym of Object.keys(prices)) {
    const p = prices[sym];
    if (p?.eur > 0 && p?.usd > 0) return p.usd / p.eur;
  }
  return null;
}

export const isDollars = (currency) => (currency || 'EUR').toUpperCase() === 'USD';

// USD → EUR with the derived rate. Without a rate (prices unavailable) it is null: how many euros
// they are is not known, and dollars never count as euros.
export function toEur(amount, currency, rate) {
  const n = Number(amount) || 0;
  if (!isDollars(currency)) return n;
  return rate ? n / rate : null;
}

// Adds up amounts that may be in dollars: { eur, usd }. `usd` is what could not be converted.
export function sumEur(rows, rate) {
  return rows.reduce((t, { amount, currency }) => {
    const eur = toEur(amount, currency, rate);
    return eur === null ? { ...t, usd: t.usd + (Number(amount) || 0) } : { ...t, eur: t.eur + eur };
  }, { eur: 0, usd: 0 });
}

const isCrypto = (a) => a.asset_type === 'crypto' || a.asset_type === 'dex_token';

export function computeNetWorth({ summary, assets = [], prices = {}, networth, cashPositions = [] }) {
  const by = summary?.by_asset || {};
  const rate = eurUsdRate(prices);
  const held = assets.filter(a => by[a.symbol]);
  const mainAssets = held.filter(a => by[a.symbol].include_in_totals !== false);
  const specAssets = held.filter(a => by[a.symbol].include_in_totals === false);
  const valueOf = (a) => by[a.symbol]?.value || 0;
  const sum = (list) => list.reduce((s, a) => s + valueOf(a), 0);
  const cryptoAssets = mainAssets.filter(isCrypto);
  const stockAssets = mainAssets.filter(a => a.asset_type === 'stock_etf');
  const accounts = networth?.external_accounts || [];
  const bank = sumEur(accounts.map(acc => ({ amount: acc.balance, currency: acc.currency })), rate);
  const broker = sumEur((cashPositions || []).map(p => ({ amount: p.amount_eur, currency: p.currency })), rate);
  const cash = bank.eur, dry = broker.eur;
  const portfolio = sum(mainAssets);
  return {
    rate, mainAssets, specAssets, cryptoAssets, stockAssets, accounts,
    crypto: sum(cryptoAssets), stock: sum(stockAssets), cash, dry,
    portfolio, total: portfolio + cash + dry,
    usdLeft: bank.usd + broker.usd,   // dollars with no rate to convert them: shown apart, not in the total
  };
}

// The banks that answer by themselves (Mercury) leave no trace when they fail: their balance is just
// missing from the total. `seen` ({ source: last day it answered }) tells an outage from a bank that
// was never there. After BANK_GONE_DAYS without an answer it counts as closed.
const BANK_GONE_DAYS = 14;
export function bankCheck(seen, networth, today = new Date()) {
  const here = new Set((networth?.external_accounts || []).map(a => a.source).filter(s => s && s !== 'ledger'));
  const limit = new Date(today); limit.setDate(limit.getDate() - BANK_GONE_DAYS);
  const next = Object.fromEntries(Object.entries(seen || {}).filter(([, day]) => day >= localDay(limit)));
  const missing = Object.keys(next).filter(s => !here.has(s));
  here.forEach(s => { next[s] = localDay(today); });
  return { seen: next, missing };
}

// Last 30 days of the portfolio, each day's holdings valued at today's prices.
// Only a fallback while the recorded net-worth history is still short.
export function portfolioSeries30d(purchases = [], prices = {}, assets = [], today = new Date()) {
  if (!purchases.length) return [];
  const assetMap = Object.fromEntries(assets.map(a => [a.symbol, a]));
  const sorted = [...purchases].sort((a, b) => new Date(a.date) - new Date(b.date));
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const ds = localDay(d);
    const qty = {};
    sorted.filter(p => String(p.date).slice(0, 10) <= ds).forEach(p => { qty[p.asset] = (qty[p.asset] || 0) + p.quantity; });
    let total = 0;
    for (const [symbol, q] of Object.entries(qty)) {
      const a = assetMap[symbol];
      if (a && a.include_in_totals === false) continue;
      total += q * ((prices[symbol] || {}).eur || 0);
    }
    days.push({ date: ds, value: Math.round(total) });
  }
  return days;
}

export const PERIODS = [
  ['1W', 7, 'last 7 days'],
  ['1M', 30, 'last 30 days'],
  ['3M', 90, 'last 3 months'],
  ['1Y', 365, 'last year'],
  ['All', 100000, 'all time'],
];

// history: [{ date: 'YYYY-MM-DD', total }]. fallback: [{ date, value }].
export function periodSeries(history = [], fallback = [], period = '1M', today = new Date()) {
  const [, days, label] = PERIODS.find(p => p[0] === period) || PERIODS[1];
  const cutoff = new Date(today); cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = localDay(cutoff);
  const hist = history.filter(h => h.date >= cutoffStr).map(h => ({ date: h.date, value: h.total || 0 }));
  const usingHistory = hist.length >= 2;
  const series = usingHistory ? hist : fallback;
  const first = series.find(p => p.value > 0)?.value ?? 0;
  const last = series.length ? series[series.length - 1].value : 0;
  return {
    series, usingHistory,
    delta: last - first,
    deltaPct: first > 0 ? ((last - first) / first) * 100 : 0,
    label: usingHistory ? label : 'portfolio, last 30 days',
  };
}

// Where the change of a period came from: investments, cash, dry powder. Same saved days that
// periodSeries compares, so the three always add up to its delta. Null when the days do not hold
// their parts (no split is better than a wrong one).
export function changeByPart(history = [], period = '1M', today = new Date()) {
  const [, days] = PERIODS.find(p => p[0] === period) || PERIODS[1];
  const cutoff = new Date(today); cutoff.setDate(cutoff.getDate() - days);
  const rows = history.filter(h => h.date >= localDay(cutoff));
  const a = rows.find(h => h.total > 0);
  const b = rows[rows.length - 1];
  if (rows.length < 2 || !a) return null;
  const diff = (k) => (Number(b[k]) || 0) - (Number(a[k]) || 0);
  const parts = { portfolio: diff('portfolio'), cash: diff('cash'), dry: diff('dry') };
  return Math.abs(parts.portfolio + parts.cash + parts.dry - diff('total')) < 1 ? parts : null;
}
