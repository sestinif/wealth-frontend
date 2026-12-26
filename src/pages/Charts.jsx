import React, { useState, useEffect, useMemo } from 'react';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import PageLayout from '../components/PageLayout';
import PageFailed from '../components/PageFailed';
import Periods from '../components/Periods';
import Sticky from '../components/Sticky';
import ChartCard from '../components/ChartCard';
import RangePick from '../components/RangePick';
import AssetPicker from '../components/AssetPicker';
import Money from '../components/Money';
import { PageSkeleton } from '../components/Skeleton';
import { useOnSaved } from '../components/useOnSaved';
import { api } from '../api.js';
import {
  formatEUR, formatPrice, formatDay, formatDayLong, pctText, localDay,
  TOOLTIP_STYLE, TOOLTIP_LABEL_STYLE, TOOLTIP_ITEM_STYLE,
} from '../utils/format';
import { periodSeries, portfolioSeries30d, PERIODS } from '../utils/networth';
import { TONE, assetColor } from '../utils/marks';
import { buildPortfolioHistory, periodView } from '../utils/history';
import { axisOf } from '../utils/axis';
import ReturnsChart from '../components/ReturnsChart';
import PriceChart from '../components/PriceChart';

const AXIS_TICK = { fill: '#8C8C8C', fontSize: 12 };
const CURSOR = { stroke: 'rgba(255,255,255,0.25)', strokeWidth: 1 };
const tooltipProps = { contentStyle: TOOLTIP_STYLE, labelStyle: TOOLTIP_LABEL_STYLE, itemStyle: TOOLTIP_ITEM_STYLE };
const PERIOD_KEYS = PERIODS.map(([k]) => k);
const signedEUR = (v) => `${v >= 0 ? '+' : ''}${formatEUR(v)}`;
const shareText = (pct) => (pct < 0.1 ? '<0.1' : pct.toFixed(1));

// Prices below €1 (dex tokens) die under Math.round — keep sane precision instead.
const px = (v) => {
  const n = Number(v) || 0;
  if (n >= 100) return Math.round(n);
  if (n >= 1) return Number(n.toFixed(2));
  return Number(n.toFixed(6));
};

export default function Charts() {
  const [user, setUser] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dcaAsset, setDcaAsset] = useState('');
  // One period for the whole page; each chart can leave it for a while, until the page's is touched again.
  const [all, setAll] = useState('1Y');
  const [own, setOwn] = useState({});
  const setPeriod = (k) => { setAll(k); setOwn({}); };
  const of = (chart) => ({ range: own[chart] || all, setRange: (k) => setOwn(o => ({ ...o, [chart]: k })) });
  const period = own.value || all;
  const [history, setHistory] = useState([]);
  const [priceHistory, setPriceHistory] = useState(null);

  // Daily closes of every asset. While the server is still fetching them, ask again every 15 s.
  useEffect(() => {
    let alive = true, timer;
    const load = async (n) => {
      try {
        const h = await api.getPriceHistory();
        if (!alive) return;
        setPriceHistory(h);
        if (!h.complete && n < 12) timer = setTimeout(() => load(n + 1), 15000);
      } catch (err) { /* the charts keep what they already have */ }
    };
    load(0);
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  const today = localDay();
  const rebuilt = useMemo(
    () => (priceHistory && dashboard
      ? buildPortfolioHistory({ purchases: dashboard.purchases, assets, prices: priceHistory.assets, live: dashboard.prices, today })
      : null),
    [priceHistory, dashboard, assets, today],
  );

  const fetchData = async () => {
    try {
      const [u, d, a, h] = await Promise.all([
        api.getMe(), api.getDashboard(), api.getAssets(),
        api.getNetworthHistory().catch(() => []),
      ]);
      setUser(u); setDashboard(d); setAssets(a); setHistory(h || []);
      if (a.length > 0 && !dcaAsset) setDcaAsset(a[0].symbol);
    } catch (err) {}
    finally { setLoading(false); }
  };
  useEffect(() => { fetchData(); }, []);
  useOnSaved(fetchData);

  if (loading) return <PageLayout title="Charts" username=""><PageSkeleton rows={6} /></PageLayout>;
  if (!user || !dashboard) return <PageFailed title="Charts" onRetry={() => { setLoading(true); fetchData(); }} />;

  // Portfolio value: rebuilt day by day from the purchases and the daily closes when those are in;
  // otherwise the recorded history when it is long enough, else the 30-day reconstruction.
  const hasRebuilt = !!rebuilt && rebuilt.series.length > 1;
  const trend = hasRebuilt ? periodView(rebuilt.series, period, today) : periodSeries(
    (history || []).map(h => ({ date: h.date, total: h.portfolio || 0 })).filter(h => h.total > 0),
    portfolioSeries30d(dashboard.purchases, dashboard.prices, assets),
    period,
  );
  const lastValue = trend.series.length ? trend.series[trend.series.length - 1].value : (dashboard.summary?.total_value || 0);

  // Distribution: held assets that count toward the totals, largest first.
  const by = dashboard.summary?.by_asset || {};
  const held = Object.entries(by)
    .filter(([, d]) => d && d.include_in_totals !== false && d.value > 0)
    .map(([symbol, d]) => {
      const asset = assets.find(a => a.symbol === symbol);
      return { symbol, name: asset?.name || symbol, value: d.value, color: assetColor(asset, symbol) };
    })
    .sort((a, b) => b.value - a.value);
  const heldTotal = held.reduce((s, h) => s + h.value, 0);
  const chartOptions = held.filter(h => priceHistory?.assets?.[h.symbol]?.points?.length);

  const monthlyData = buildMonthly(dashboard);
  const dcaData = buildDCA(dashboard, dcaAsset);
  const lastDca = dcaData[dcaData.length - 1];

  const series = trend.series;

  return (
    <PageLayout title="Charts" username={user.username}>
      <Sticky className="m-head m-head--stick">
        <h1 className="m-head__title">Charts</h1>
        <Periods wide options={PERIOD_KEYS} value={all} onChange={setPeriod} label="Period of every chart" />
      </Sticky>

      <ChartCard title="Portfolio Value"
        period={<RangePick options={PERIOD_KEYS} value={period} onChange={of('value').setRange} from={series[0]?.date} to={series[series.length - 1]?.date} label="Portfolio Value, period" />}
        explain="What everything you hold is worth, day by day. The change leaves out the money you add, so it only shows what prices did. The return gives every day the same weight, however much you had invested: it can fall while you are up in euros.">
        <div className="m-chart__fig"><Money value={lastValue} /></div>
        {series.length > 1 ? (
          <>
            <div className="m-nw__delta">
              {/* Two different measures, so two chips, each in its own colour: together they read «+€357 · −8.3%», all green. */}
              <span className={`m-chip ${trend.delta >= 0 ? 'm-chip--up' : 'm-chip--down'}`}>{signedEUR(trend.delta)}</span>
              <span className={`m-chip ${trend.deltaPct >= 0 ? 'm-chip--up' : 'm-chip--down'}`}>{pctText(trend.deltaPct)} return</span>
              <span>{trend.label}</span>
            </div>
            <div className="m-chart__draw">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 0, left: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={56} tickFormatter={formatDay} height={28} tickMargin={8} />
                  <YAxis orientation="right" width={52} tick={AXIS_TICK} tickLine={false} axisLine={false} {...axisOf(series.map(r => r.value))} />
                  <Tooltip {...tooltipProps} cursor={CURSOR}
                    formatter={(v) => [formatEUR(v), 'Portfolio']}
                    labelFormatter={(l) => formatDayLong(l)} />
                  <Area type="monotone" dataKey="value" stroke="#FFFFFF" strokeWidth={1.75} strokeLinecap="round" fill="none"
                    dot={({ cx, cy, index }) => (index === series.length - 1
                      ? <circle key="end" cx={cx} cy={cy} r={3.5} fill="#FFFFFF" stroke="#000000" strokeWidth={2} />
                      : <g key={index} />)}
                    activeDot={{ r: 3.5, fill: '#FFFFFF', stroke: '#000000', strokeWidth: 1.5 }}
                    isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : <div className="m-empty">Record purchases to build your portfolio history</div>}
        {priceHistory && !priceHistory.complete && (
          <div className="m-note">Fetching price history. The charts below fill in as it arrives.</div>
        )}
        {hasRebuilt && rebuilt.approx.length > 0 && (
          <div className="m-note">{rebuilt.approx.join(', ')} {rebuilt.approx.length > 1 ? 'are' : 'is'} counted at what you paid: there is no price history for {rebuilt.approx.length > 1 ? 'them' : 'it'}.</div>
        )}
      </ChartCard>

      {hasRebuilt && chartOptions.length > 0 && (
        <>
          <ReturnsChart {...of('returns')} portfolio={rebuilt.series} options={chartOptions} prices={priceHistory.assets} live={dashboard.prices} today={today} />
          <PriceChart {...of('price')} options={chartOptions} prices={priceHistory.assets} live={dashboard.prices} purchases={dashboard.purchases} today={today} />
        </>
      )}

      <div className="m-g2 m-g2--cards m-g2--even">
        <ChartCard title="Distribution" period="Now" explain="How your portfolio is split between assets, by what each one is worth now.">
          {held.length > 0 ? held.map(h => {
            const pct = (h.value / heldTotal) * 100;
            return (
              <div className="m-dist" key={h.symbol}>
                <span className="m-dist__label"><span className="m-dist__name" title={h.name}>{h.name}</span><span className="m-dist__pct">{shareText(pct)}%</span></span>
                <span>{formatEUR(h.value)}</span>
                <span className="m-dist__bar"><span className="m-dist__fill" style={{ width: `${Math.max(pct, 1)}%`, background: h.color }} /></span>
              </div>
            );
          }) : <div className="m-empty">Nothing held yet</div>}
        </ChartCard>

        <ChartCard title="Monthly Investments" period={String(new Date().getFullYear())}
          explain="For each month: what you put in (white) next to what those purchases are worth today (green if more, red if less).">
          {monthlyData.length > 0 ? (
            <>
              <div className="m-chart__draw">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData} margin={{ top: 8, right: 0, left: 4, bottom: 0 }} barGap={2} barCategoryGap="22%">
                    <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" height={28} tickMargin={8} />
                    <YAxis orientation="right" width={52} tick={AXIS_TICK} tickLine={false} axisLine={false} {...axisOf([0, ...monthlyData.flatMap(m => [m.invested, m.value])])} />
                    <Tooltip {...tooltipProps} cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                      formatter={(v, name) => [formatEUR(v), name]} />
                    <Bar dataKey="invested" name="Invested" fill="#FFFFFF" maxBarSize={12} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    {/* Green when the month is worth more today than what went in, pink when it is worth less. */}
                    <Bar dataKey="value" name="Current Value" fill={TONE.up} maxBarSize={12} radius={[2, 2, 0, 0]} isAnimationActive={false}>
                      {monthlyData.map(m => <Cell key={m.month} fill={m.value >= m.invested ? TONE.up : TONE.down} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="m-legend">
                <span><span className="m-legend__dot" style={{ background: '#FFFFFF' }} />Invested</span>
                <span><span className="m-legend__dot" style={{ background: TONE.up }} />Worth More Now</span>
                <span><span className="m-legend__dot" style={{ background: TONE.down }} />Worth Less Now</span>
              </div>
            </>
          ) : <div className="m-empty">No purchases this year yet</div>}
        </ChartCard>

        <ChartCard title="Average Price vs Market" period="Every purchase" className="m-chart--full"
          explain="Each point is one of your purchases of this asset. The line is the average price you have paid so far, and the dashed line is today's price: when the dashed line is above it, you are up on this asset.">
          <AssetPicker assets={assets} value={dcaAsset} onChange={setDcaAsset} named={false} label="" />
          {dcaData.length > 1 ? (
            <>
              <div className="m-legend">
                <span><span className="m-legend__dot" style={{ background: '#FFFFFF' }} />Your Average {formatPrice(lastDca.dca)}</span>
                <span><span className="m-legend__dot" style={{ background: '#8C8C8C' }} />Market {formatPrice(lastDca.market)}</span>
              </div>
              <div className="m-chart__draw m-chart__draw--low">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dcaData} margin={{ top: 8, right: 0, left: 4, bottom: 0 }}>
                    <XAxis dataKey="n" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={40} tickFormatter={(n) => `#${n}`} height={28} tickMargin={8} />
                    <YAxis orientation="right" width={56} tick={AXIS_TICK} tickLine={false} axisLine={false} {...axisOf(dcaData.flatMap(r => [r.dca, r.market]))} />
                    <Tooltip {...tooltipProps} cursor={CURSOR}
                      formatter={(v, name) => [formatPrice(v), name]}
                      labelFormatter={(n) => `Purchase #${n}`} />
                    <Line type="monotone" dataKey="market" name="Market" stroke="#8C8C8C" strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="dca" name="Your Average" stroke="#FFFFFF" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : <div className="m-empty">Not enough purchases yet</div>}
        </ChartCard>
      </div>
    </PageLayout>
  );
}

function buildMonthly(d) {
  if (!d?.purchases?.length) return [];
  const { prices, purchases } = d;
  const ms = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const y = new Date().getFullYear();
  return ms.map((m, i) => {
    const k = `${y}-${String(i + 1).padStart(2, '0')}`;
    const mp = purchases.filter(p => p.date.startsWith(k));
    const inv = mp.reduce((s, p) => s + p.amount_eur, 0);
    const q = {}; mp.forEach(p => { q[p.asset] = (q[p.asset] || 0) + p.quantity; });
    let v = 0; for (const [sym, qty] of Object.entries(q)) v += qty * ((prices[sym] || {}).eur || 0);
    return { month: m, invested: Math.round(inv), value: Math.round(v) };
  }).filter(x => x.invested > 0 || x.value > 0);
}

function buildDCA(d, asset) {
  if (!d?.purchases?.length || !asset) return [];
  const ps = d.purchases.filter(p => p.asset === asset).sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!ps.length) return [];
  const pi = d.prices[asset] || {};
  let ti = 0, tq = 0;
  return ps.map((p, i) => {
    ti += p.amount_eur; tq += p.quantity;
    return { n: i + 1, dca: px(ti / tq), market: px(pi.eur || 0) };
  });
}
