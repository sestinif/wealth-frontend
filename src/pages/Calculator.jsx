import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import PageHead from '../components/PageHead';
import AssetPicker from '../components/AssetPicker';
import PageFailed from '../components/PageFailed';
import StatRow from '../components/StatRow';
import Field from '../components/Field';
import OwnMoney from '../components/OwnMoney';
import { PageSkeleton } from '../components/Skeleton';
import { useOnSaved } from '../components/useOnSaved';
import { api } from '../api.js';
import { formatPrice, pctText } from '../utils/format';
import { eurUsdRate } from '../utils/networth';
import { dcaBasis } from '../utils/dca';
import { noAutofill } from '../utils/noAutofill';

export default function Calculator() {
  const [user, setUser] = useState(null);
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState(null);
  const [prices, setPrices] = useState({});
  const [loading, setLoading] = useState(true);
  const [symbol, setSymbol] = useState('');

  // What-if buy
  const [buyAmount, setBuyAmount] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  // Target DCA
  const [targetDca, setTargetDca] = useState('');
  const [targetPrice, setTargetPrice] = useState('');

  const fetchData = async () => {
    try {
      const [u, d, a] = await Promise.all([api.getMe(), api.getDashboard(), api.getAssets()]);
      setUser(u); setSummary(d.summary); setPrices(d.prices || {}); setAssets(a);
      const held = a.filter(x => d.summary.by_asset[x.symbol]?.qty > 0)
        .sort((x, y) => (d.summary.by_asset[y.symbol].value) - (d.summary.by_asset[x.symbol].value));
      if (held[0]) setSymbol(s => s || held[0].symbol);   // reading again keeps the asset on screen
    } catch (e) {}
    finally { setLoading(false); }
  };
  useEffect(() => { fetchData(); }, []);
  useOnSaved(fetchData);

  // Reset the calculators when switching asset.
  useEffect(() => { setBuyAmount(''); setBuyPrice(''); setTargetDca(''); setTargetPrice(''); }, [symbol]);

  if (loading) return <PageLayout title="DCA" username="" size="md"><PageSkeleton rows={6} /></PageLayout>;
  if (!user || !summary) return <PageFailed title="DCA Calculator" size="md" onRetry={() => { setLoading(true); fetchData(); }} />;

  const heldAssets = assets.filter(x => summary.by_asset[x.symbol]?.qty > 0);
  const asset = assets.find(a => a.symbol === symbol);
  const d = symbol ? summary.by_asset[symbol] : null;
  const isCrypto = asset?.asset_type === 'crypto' || asset?.asset_type === 'dex_token';
  const { ccy, avg: dca, price: curPrice } = dcaBasis(isCrypto, d, prices[symbol], eurUsdRate(prices));
  const fmt = (v) => formatPrice(v || 0, ccy);
  const qtyFmt = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 8 });

  const qty = d?.qty || 0;
  const costBasis = qty * dca;
  const positionValue = qty * curPrice;
  const pnlPct = costBasis > 0 ? (positionValue / costBasis - 1) * 100 : 0;

  // --- What-if buy ---
  const bAmt = parseFloat(buyAmount) || 0;
  const bPrice = parseFloat(buyPrice) || curPrice;
  const bAddQty = bPrice > 0 ? bAmt / bPrice : 0;
  const bNewQty = qty + bAddQty;
  const bNewDca = bNewQty > 0 ? (costBasis + bAmt) / bNewQty : 0;
  const bDelta = bNewDca - dca;
  const bValid = bAmt > 0 && bPrice > 0;

  // --- Target DCA → amount to invest ---
  const tDca = parseFloat(targetDca) || 0;
  const tPrice = parseFloat(targetPrice) || curPrice;
  let tNeed = 0, tAddQty = 0, tReason = '';
  if (tDca > 0 && tPrice > 0) {
    if (tDca >= dca) tReason = 'Target must be below your current average — buying can only lower it.';
    else if (tPrice >= tDca) tReason = `Impossible at ${fmt(tPrice)}: you can’t pull the average below the price you buy at.`;
    else {
      tNeed = qty * (dca - tDca) / (tDca / tPrice - 1);
      tAddQty = tNeed / tPrice;
    }
  }
  const tValid = tDca > 0 && tPrice > 0 && !tReason;

  const own = (v) => <OwnMoney currency={ccy} text={fmt(v)} />;
  const money = ({ label, name, value, set, hint }) => (
    <Field label={label} hint={hint}>
      <span className="m-money-in"><i aria-hidden="true">{ccy === 'USD' ? '$' : '€'}</i>
        <input {...noAutofill(name)} aria-label={label} type="number" step="any" min="0" inputMode="decimal" className="form-input" value={value} onChange={e => set(e.target.value)} /></span>
    </Field>
  );

  return (
    <PageLayout title="DCA Calculator" username={user.username} size="md">
      <PageHead title="DCA Calculator" />

      {heldAssets.length === 0 ? (
        <div className="m-empty">
          <div>No holdings yet</div>
          <Link to="/add" className="btn btn--primary">Add Movement</Link>
        </div>
      ) : (
        <>
          <AssetPicker assets={heldAssets} value={symbol} onChange={setSymbol} />
          <StatRow items={[
            { label: 'Your Average', value: own(dca) },
            { label: 'Market Price', value: own(curPrice) },
            { label: 'Unrealized', value: pctText(pnlPct), tone: pnlPct >= 0 ? 'up' : 'down' },
            { label: 'Quantity', value: qtyFmt(qty) },
          ]} />
          {ccy === 'USD' && <div className="m-caption">{symbol} is worked out in dollars: type dollars below.</div>}

          <div className="m-g2 m-g2--cards m-g2--even">
            <section className="m-card m-card--keep m-calc" aria-label="What-If Buy">
              <h2 className="m-h2">What-If Buy</h2>
              <div className="m-g2">
                {money({ label: `Amount (${ccy})`, name: 'wealth-calc-buy-amount', value: buyAmount, set: setBuyAmount, hint: 'What you would spend.' })}
                {money({ label: `Buy price (${ccy})`, name: 'wealth-calc-buy-price', value: buyPrice, set: setBuyPrice, hint: 'Leave empty to use the market price.' })}
              </div>
              <div className="m-result">
                <div className="m-label">New Average</div>
                <div className={`m-result__value ${bValid ? '' : 'm-muted'}`}>{bValid ? own(bNewDca) : own(dca)}</div>
                <div className="m-result__meta">
                  {bValid
                    ? <><span className={bDelta <= 0 ? 'm-up' : 'm-down'}>{bDelta <= 0 ? '−' : '+'}{fmt(Math.abs(bDelta))}</span> · +{qtyFmt(bAddQty)} {symbol}, {qtyFmt(bNewQty)} in total</>
                    : 'Your average today. Type an amount to see it move.'}
                </div>
              </div>
            </section>

            <section className="m-card m-card--keep m-calc" aria-label="Reach a Target Average">
              <h2 className="m-h2">Reach a Target Average</h2>
              <div className="m-g2">
                {money({ label: `Target average (${ccy})`, name: 'wealth-calc-target-dca', value: targetDca, set: setTargetDca, hint: `Below ${fmt(dca)}.` })}
                {money({ label: `Buy price (${ccy})`, name: 'wealth-calc-target-price', value: targetPrice, set: setTargetPrice, hint: 'Leave empty to use the market price.' })}
              </div>
              <div className="m-result">
                <div className="m-label">You Need to Invest</div>
                {tValid && <div className="m-result__value">{own(tNeed)}</div>}
                {!tValid && !tReason && <div className="m-result__meta">Type the average you want and this says how much it takes.</div>}
                {tValid && <div className="m-result__meta">+{qtyFmt(tAddQty)} {symbol} at {fmt(tPrice)}</div>}
                {tReason && <div className="m-result__warn">{tReason}</div>}
              </div>
            </section>
          </div>
        </>
      )}
    </PageLayout>
  );
}
