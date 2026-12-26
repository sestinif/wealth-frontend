import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts';
import AnimatedNumber from '../components/AnimatedNumber';
import DetailSheet from '../components/DetailSheet';
import Avatar from '../components/Avatar';
import AssetRow from '../components/AssetRow';
import Money from '../components/Money';
import OwnMoney from '../components/OwnMoney';
import GainStrip from '../components/GainStrip';
import Periods from '../components/Periods';
import AssetPriceChart from '../components/AssetPriceChart';
import Icon from '../components/Icon';
import { ownerOf } from '../utils/accounts';
import { useAccounts } from '../components/useAccounts';
import MarketOverview from '../components/MarketOverview';
import {
  formatDay, formatEUR, formatUSD, formatQty, formatPrice, formatDayLong, pctText,
  TOOLTIP_STYLE, TOOLTIP_LABEL_STYLE, TOOLTIP_ITEM_STYLE,
} from '../utils/format';
import { changeByPart, computeNetWorth, periodSeries, portfolioSeries30d, PERIODS } from '../utils/networth';
import { assetColor } from '../utils/marks';
import { axisOf } from '../utils/axis';

const AXIS_TICK = { fill: '#8C8C8C', fontSize: 12 };
const PERIOD_KEYS = PERIODS.map(([k]) => k);
const title = (word) => word.charAt(0).toUpperCase() + word.slice(1);

export const greeting = (name) => {
  const hour = new Date().getHours();
  return `${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, ${name}`;
};

// Pure view of the dashboard, from the whole to the parts: net worth, where it is, how the
// investments are doing, each holding.
export default function DashboardView({
  displayName, data, assets, networth, cashPositions, history, marketInfo,
  cacheAge, refreshing, onRefresh, onToggleTracking, silentBanks = [],
}) {
  useAccounts();   // owners come with the account list
  const [currency, setCurrency] = useState('EUR');
  const [period, setPeriod] = useState('1M');
  const [openPart, setOpenPart] = useState(null);
  const [sheetSym, setSheetSym] = useState(null);
  const [showMarket, setShowMarket] = useState(false);
  const [flip, setFlip] = useState(null);   // { symbol, included } shown by the switch while it is being saved

  const { summary, prices, purchases } = data;
  const by = summary.by_asset;
  const nw = computeNetWorth({ summary, assets, prices, networth, cashPositions });

  // Everything is computed in EUR; the toggle only changes how it is shown.
  const isUsd = currency === 'USD' && !!nw.rate;
  const fx = isUsd ? nw.rate : 1;
  const cur = isUsd ? 'USD' : 'EUR';
  const money = (v) => (isUsd ? formatUSD(v * fx) : formatEUR(v));
  const signed = (v) => `${v >= 0 ? '+' : ''}${money(v)}`;
  const priceOf = (sym) => {
    const pi = prices[sym] || {};
    return isUsd ? formatPrice(pi.usd || (pi.eur || 0) * fx, 'USD') : formatPrice(pi.eur || 0, 'EUR');
  };

  const trend = periodSeries(history, portfolioSeries30d(purchases, prices, assets), period);
  const moved = trend.usingHistory ? changeByPart(history, period) : null;
  const line = trend.series.map(r => ({ date: r.date, value: r.value * fx }));

  const share = (v) => (nw.total > 0 ? (v / nw.total) * 100 : 0);
  const byValue = (list) => [...list].sort((a, b) => (by[b.symbol]?.value || 0) - (by[a.symbol]?.value || 0));
  const assetLines = (list) => byValue(list).map(a => ({ key: a.symbol, name: a.name || a.symbol, value: money(by[a.symbol].value) }));
  // Three places the money is in; the investments split again by market.
  const parts = [
    { key: 'invest', sum: true, label: 'Investments', color: 'linear-gradient(90deg, var(--stock) 50%, var(--crypto) 50%)', value: nw.portfolio, moved: moved?.portfolio, gain: true },
    { key: 'stock', under: true, label: 'Stock Market', color: 'var(--stock)', value: nw.stock, lines: assetLines(nw.stockAssets) },
    { key: 'crypto', under: true, label: 'Crypto Market', color: 'var(--crypto)', value: nw.crypto, lines: assetLines(nw.cryptoAssets) },
    { key: 'cash', label: 'Cash', color: 'var(--cash)', value: nw.cash, moved: moved?.cash,
      lines: nw.accounts.map((acc, i) => ({ key: `${acc.name}-${i}`, name: acc.name, owner: ownerOf(acc.name), value: <OwnMoney value={acc.balance} currency={acc.currency} /> })) },
    { key: 'dry', label: 'Dry Powder', color: 'var(--dry)', value: nw.dry, moved: moved?.dry,
      lines: (cashPositions || []).map(p => ({ key: p.id, name: p.label, owner: ownerOf(p.label), value: <OwnMoney value={p.amount_eur} currency={p.currency} /> })) },
  ];

  const returnPct = summary.total_invested > 0 ? (summary.pnl / summary.total_invested) * 100 : 0;
  const main = byValue(nw.mainAssets), spec = byValue(nw.specAssets);
  const nothingYet = purchases.length === 0 && nw.total === 0 && !(nw.usdLeft > 0);

  const holding = (a, muted) => {
    const d = by[a.symbol];
    const profitPct = d.invested > 0 ? (d.value / d.invested - 1) * 100 : 0;
    const day = marketInfo[a.symbol]?.change_24h;
    return (
      <AssetRow key={a.symbol} symbol={a.symbol} name={a.name || a.symbol} color={assetColor(a)} qty={d.qty} decimals={a.decimals}
        middle={[priceOf(a.symbol), day == null ? '' : `${pctText(day)} 24h`]}
        value={[money(d.value), !muted && nw.portfolio > 0 ? `${((d.value / nw.portfolio) * 100).toFixed(1)}% of total` : '']}
        pnl={d.pnl} pnlText={signed(d.pnl)} pct={profitPct} muted={muted} onClick={() => setSheetSym(a.symbol)} />
    );
  };

  const sheetAsset = sheetSym ? assets.find(a => a.symbol === sheetSym) : null;
  const sd = sheetAsset ? by[sheetAsset.symbol] : null;
  const savedIncluded = sd ? sd.include_in_totals !== false : false;
  const sheetIncluded = flip && flip.symbol === sheetSym ? flip.included : savedIncluded;
  const toggleIncluded = async () => {
    setFlip({ symbol: sheetSym, included: !savedIncluded });
    // The totals follow with the server's answer; if it refuses, the switch goes back.
    try { await onToggleTracking(sheetSym, savedIncluded); } finally { setFlip(null); }
  };
  const change24 = sheetAsset ? marketInfo[sheetAsset.symbol]?.change_24h : undefined;
  const sheetRows = sd ? [
    { label: 'Price', value: priceOf(sheetAsset.symbol) },
    { label: 'Average Price', value: isUsd
      ? formatPrice(sd.avg_price_usd || (sd.avg_price || 0) * fx, 'USD')
      : formatPrice(sd.avg_price || 0, 'EUR') },
    { label: '24h Change', value: change24 == null ? '' : pctText(change24) },
    { label: 'Quantity', value: `${formatQty(sd.qty, sheetAsset.decimals)} ${sheetAsset.symbol}` },
    { label: 'Invested', value: money(sd.invested) },
    { label: 'Profit', value: `${signed(sd.pnl)} (${pctText(sd.invested > 0 ? (sd.value / sd.invested - 1) * 100 : 0)})` },
  ] : [];

  const order = [...main, ...spec].map(a => a.symbol);
  const at = order.indexOf(sheetSym);
  const step = (i) => (order[i] ? () => setSheetSym(order[i]) : null);

  return (
    <>
      {refreshing && <div className="top-progress"><div className="top-progress__bar" /></div>}

      <div className="m-head">
        <h1 className="m-head__title">{greeting(displayName)}</h1>
        <div className="m-head__side m-head__side--spread">
          <span className="m-fresh">
            <span>Prices {cacheAge != null ? `updated ${Math.round(cacheAge / 60)} min ago` : 'loading'}</span>
            <button type="button" className="m-link" onClick={onRefresh} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh'}</button>
          </span>
          <div className="currency-toggle" role="group" aria-label="Currency" title={nw.rate ? `1 € = ${nw.rate.toFixed(4)} $` : 'Exchange rate unavailable'}>
            {['EUR', 'USD'].map(c => (
              <button key={c} type="button" aria-pressed={currency === c}
                className={`currency-toggle__btn ${currency === c ? 'active' : ''}`}
                onClick={() => setCurrency(c)} disabled={c === 'USD' && !nw.rate}>
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {silentBanks.length > 0 && (
        <div className="m-notice m-notice--top" role="status">
          <span className="m-notice__dot" />
          <span>{silentBanks.map(title).join(' and ')} did not answer: {silentBanks.length > 1 ? 'their balances are' : 'its balance is'} missing from Net Worth and Cash for now.</span>
        </div>
      )}

      <div className={`m-top ${nothingYet ? 'm-top--one' : ''}`}>
        <section className="m-card m-nw" aria-label="Net Worth">
          <div className="m-nw__head">
            <div className="m-label">Net Worth{isUsd && ` in dollars, at 1 € = ${nw.rate.toFixed(4)} $`}</div>
            <Periods options={PERIOD_KEYS} value={period} onChange={setPeriod} label="Net Worth period" />
          </div>
          <AnimatedNumber value={nw.total * fx} prefix={isUsd ? '$' : '€'} smallDecimals className="m-nw__value" />
          {nw.usdLeft > 0 && <div className="m-note">+ {formatUSD(nw.usdLeft)} in dollars, not in this total: there is no exchange rate right now.</div>}
          {trend.series.length > 1 && (
            <>
              <div className="m-nw__delta">
                <span className={`m-chip ${trend.delta >= 0 ? 'm-chip--up' : 'm-chip--down'}`}>{signed(trend.delta)} · {pctText(trend.deltaPct)}</span>
                <span>{trend.label}</span>
              </div>
              <div className="m-nw__chart m-nw__chart--hero">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={line} margin={{ top: 8, right: 0, left: 4, bottom: 0 }}>
                    <ReferenceLine y={line[0].value} stroke="rgba(255,255,255,0.22)" strokeDasharray="2 4" />
                    <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={56} tickFormatter={formatDay} height={28} tickMargin={8} />
                    <YAxis orientation="right" width={52} tick={AXIS_TICK} tickLine={false} axisLine={false}
                      {...axisOf(line.map(r => r.value), { prefix: isUsd ? '$' : '€' })} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE}
                      cursor={{ stroke: 'rgba(255,255,255,0.2)', strokeWidth: 1 }}
                      formatter={(v) => [money(v / fx), trend.usingHistory ? 'Net Worth' : 'Portfolio']}
                      labelFormatter={(l) => formatDayLong(l)} />
                    <Area type="monotone" dataKey="value" stroke="#FFFFFF" strokeWidth={1.75} strokeLinecap="round" fill="none"
                      dot={({ cx, cy, index }) => (index === trend.series.length - 1
                        ? <circle key="end" cx={cx} cy={cy} r={3.5} fill="#FFFFFF" stroke="#000000" strokeWidth={2} />
                        : <g key={index} />)}
                      activeDot={{ r: 3.5, fill: '#FFFFFF', stroke: '#000000', strokeWidth: 1.5 }}
                      isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
          {nothingYet && (
            <div className="m-start">
              <p>Record a purchase or a bank balance and your net worth starts from there.</p>
              <div className="m-start__go">
                <Link to="/add" className="btn btn--primary">Add a Purchase</Link>
                <Link to="/add?tab=bank" className="btn btn--ghost">Add a Bank Balance</Link>
              </div>
            </div>
          )}
        </section>

        {!nothingYet && <section className="m-card m-parts" aria-label="Allocation">
          <div className="m-nw__head">
            <div className="m-label">Allocation</div>
            {moved && <div className="m-label">Change, {trend.label}</div>}
          </div>
          <div className="m-bar" role="img" aria-label="Allocation by market">
            {parts.filter(c => !c.sum && c.value > 0).map(c => (
              <span key={c.key} className="m-bar__seg" style={{ width: `${share(c.value)}%`, background: c.color }} />
            ))}
          </div>
          {parts.map(c => {
            const open = openPart === c.key;
            const canOpen = !!c.lines?.length;
            const Tag = canOpen ? 'button' : 'div';
            const has = c.value > 0;
            return (
              <React.Fragment key={c.key}>
                <Tag className={`m-part ${c.under ? 'm-part--under' : ''} ${open ? 'is-open' : ''} ${has ? '' : 'm-muted'}`}
                  {...(canOpen ? { type: 'button', 'aria-expanded': open, onClick: () => setOpenPart(open ? null : c.key) } : {})}>
                  <span className="m-part__name">
                    {c.color && <span className="m-cat__dot" style={{ background: c.color }} />}
                    <span>
                      {c.label}{has && <span className="m-cat__pct">{share(c.value).toFixed(0)}%</span>}
                      {/* On a phone the profit is further down: say it here, next to what it belongs to. */}
                      {c.gain && has && <span className={`m-part__gain ${summary.pnl >= 0 ? 'm-up' : 'm-down'}`}>{signed(summary.pnl)} profit</span>}
                    </span>
                  </span>
                  <span className="m-part__fig">
                    {has ? money(c.value) : '—'}
                    {c.moved != null && <span className="m-part__moved">{Math.abs(c.moved) < 0.005 ? 'No change' : signed(c.moved)}</span>}
                  </span>
                  <span className="m-cat__chev">{canOpen && <Icon name="chevron" size={14} />}</span>
                </Tag>
                {open && (
                  <div className={`m-lines ${c.under ? 'm-lines--under' : ''}`}>
                    {c.lines.map(l => (
                      <div className="m-sub" key={l.key}>
                        <span className="m-sub__name">{l.name}{l.owner && <span className="m-sub__owner">{l.owner}</span>}</span>
                        <span className="m-sub__val">{l.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </section>}
      </div>

      {purchases.length > 0 && <section aria-label="Investments">
        <div className="m-h2row"><h2 className="m-h2">Investments</h2></div>
        <div className="m-card m-card--keep">
          <GainStrip invested={summary.total_invested * fx} value={nw.portfolio * fx} pnl={summary.pnl * fx} pct={returnPct} currency={cur}
            note={`${Math.round(share(nw.portfolio))}% of net worth`} />
        </div>

        {main.length > 0 && (
          <div className="m-table__head"><span>Holdings</span><span>Price</span><span>Value</span><span>Profit</span></div>
        )}
        {main.map(a => holding(a, false))}

        {spec.length > 0 && (
          <>
            <div className="m-section">
              <span>Speculative, not included</span>
              <span>{money(summary.spec_value || 0)} · <span className={(summary.spec_pnl || 0) >= 0 ? 'm-up' : 'm-down'}>{signed(summary.spec_pnl || 0)}</span></span>
            </div>
            {spec.map(a => holding(a, true))}
          </>
        )}
      </section>}

      <div className="m-section m-section--open">
        <span>Market Overview</span>
        <button type="button" className="m-link" aria-expanded={showMarket} onClick={() => setShowMarket(s => !s)}>{showMarket ? 'Hide' : 'Show'}</button>
      </div>
      {showMarket && <MarketOverview assets={assets} prices={prices} marketInfo={marketInfo} />}

      <DetailSheet open={!!sd} onClose={() => setSheetSym(null)} size="wide" view={sheetSym}
        nav={order.length > 1 ? { prev: step(at - 1), next: step(at + 1) } : undefined}
        avatar={sheetAsset && <Avatar asset={sheetAsset.symbol} color={assetColor(sheetAsset)} />}
        title={sheetAsset ? (sheetAsset.name || sheetAsset.symbol) : ''}
        subtitle={sheetAsset?.symbol}
        amount={sd && <Money value={sd.value * fx} currency={cur} />}
        rows={sheetRows}
        chart={sheetAsset && <AssetPriceChart key={sheetAsset.symbol} symbol={sheetAsset.symbol}
          color={assetColor(sheetAsset)} live={prices[sheetAsset.symbol]?.eur} />}>
        {sd && (
          <label className="m-sheet__row m-sheet__row--tap">
            <span>Include in Totals</span>
            <span className="toggle">
              <input type="checkbox" aria-label="Include in Totals" checked={sheetIncluded}
                disabled={!!flip} onChange={toggleIncluded} />
              <span className="toggle__slider" />
            </span>
          </label>
        )}
      </DetailSheet>
    </>
  );
}
