import React, { useState, useEffect, useId, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useToast } from './Toast';
import AssetPicker from './AssetPicker';
import DetailSheet from './DetailSheet';
import Icon from './Icon';
import OwnMoney from './OwnMoney';
import Pick from './Pick';
import { formatDay, formatEUR, formatPrice, localDay } from '../utils/format';
import { noAutofill } from '../utils/noAutofill';
import { linkedAmounts } from '../utils/purchase';
import { announceSaved } from './useOnSaved';
import { onQuickBuy } from './openQuickBuy';

// The most frequent action: pick the asset, type one number, record. Always today, at the live
// price unless another one is typed. The button says exactly what is about to be saved.
export default function QuickBuy() {
  const toast = useToast();
  const navigate = useNavigate();
  const id = useId();
  const field = useRef(null);
  const [open, setOpen] = useState(false);
  const [assets, setAssets] = useState([]);
  const [prices, setPrices] = useState({});
  const [failed, setFailed] = useState(false);
  const [asset, setAsset] = useState('');
  const [typedAmount, setTypedAmount] = useState('');
  const [typedQty, setTypedQty] = useState('');
  const [notes, setNotes] = useState('');
  const [useLivePrice, setUseLivePrice] = useState(true);
  const [priceEur, setPriceEur] = useState('');
  const [priceUsd, setPriceUsd] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [lastEdited, setLastEdited] = useState(null);   // null until something is typed or chosen

  const currentAsset = assets.find(a => a.symbol === asset);
  const wholeOnly = currentAsset?.asset_type === 'stock_etf';   // shares and ETF units are bought whole
  // Shares are counted, crypto is bought by the euro. The other way is one tap away.
  const mode = lastEdited || (wholeOnly ? 'qty' : 'amount');
  const { amount: amountEur, qty } = linkedAmounts({ lastEdited: mode, amount: typedAmount, qty: typedQty, price: priceEur });

  const load = () => {
    setFailed(false);
    Promise.all([api.getAssets(), api.getPrices()]).then(([a, p]) => {
      setAssets(a); setPrices(p);
      if (a.length > 0 && !asset) setAsset(a[0].symbol);
    }).catch(() => setFailed(true));
  };
  useEffect(() => onQuickBuy(() => setOpen(true)), []);
  useEffect(() => { if (open) { setError(''); load(); } }, [open]);
  useEffect(() => { setError(''); }, [asset, typedAmount, typedQty, priceEur]);

  // Empty when there is no live price: the one of another asset must not stay in its place.
  const showLivePrice = (symbol) => {
    setPriceEur(String(prices[symbol]?.eur || ''));
    setPriceUsd(String(prices[symbol]?.usd || ''));
  };
  useEffect(() => { if (useLivePrice) showLivePrice(asset); }, [asset, useLivePrice, prices]);
  const pickAsset = (symbol) => { if (symbol !== asset) { setAsset(symbol); showLivePrice(symbol); field.current?.focus(); } };

  const type = (v) => { (mode === 'qty' ? setTypedQty : setTypedAmount)(v); setLastEdited(mode); };
  const setShares = (n) => { setTypedQty(String(n)); setLastEdited('qty'); };
  // Changing how it is typed keeps the purchase the same.
  const switchMode = (next) => {
    if (next === mode) return;
    if (next === 'qty') setTypedQty(!wholeOnly ? qty : Number.isInteger(Number(qty)) && Number(qty) > 0 ? String(Number(qty)) : '');
    else setTypedAmount(amountEur);
    setLastEdited(next);
    field.current?.focus();
  };

  const resetForm = () => {
    setTypedAmount(''); setTypedQty(''); setNotes(''); setLastEdited(null);
    setPriceEur(''); setPriceUsd(''); setUseLivePrice(true);
  };

  const price = parseFloat(priceEur);
  const count = Number(qty);
  const euros = parseFloat(amountEur);
  const wholeOk = !wholeOnly || (Number.isInteger(count) && count > 0);
  // What gets saved: for shares the count is what counts, and the amount follows from it.
  const total = wholeOnly ? Number((count * price).toFixed(2)) : euros;
  const ready = !!asset && price > 0 && euros > 0 && wholeOk;
  const near = wholeOnly && !wholeOk && euros > 0 && price > 0 ? [Math.floor(euros / price), Math.ceil(euros / price)].filter(n => n > 0) : [];
  const qtyText = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 8 });
  const unit = wholeOnly ? (count === 1 ? 'share' : 'shares') : asset;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!asset || !(price > 0)) { setError('There is no price yet. Type it yourself.'); return; }
    if (!(euros > 0)) { setError(mode === 'qty' ? `Enter how ${wholeOnly ? 'many shares' : `much ${asset}`} you bought` : 'Enter how much you spent'); field.current?.focus(); return; }
    if (!wholeOk) { setError('Enter a whole number of shares'); field.current?.focus(); return; }
    setSubmitting(true);
    try {
      const usd = (currentAsset?.asset_type === 'crypto') ? parseFloat(priceUsd) || 0 : 0;
      const exactQty = wholeOnly ? count : (mode === 'qty' ? parseFloat(qty) : null);
      await api.addPurchase(localDay(), asset, total, price, notes, usd, null, 0, exactQty);
      toast(`${asset} purchase recorded`, 'success');
      announceSaved();
      resetForm();
      setOpen(false);
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  const livePrice = prices[asset];
  const isCrypto = currentAsset?.asset_type === 'crypto' || currentAsset?.asset_type === 'dex_token';
  const unitLabel = wholeOnly ? 'Shares' : asset || 'Quantity';

  return (
    <DetailSheet open={open} onClose={() => setOpen(false)} title="Quick Buy" subtitle={`Today, ${formatDay(localDay())}`} focus={field}>
      {failed ? (
        <div className="m-empty">
          <div>Your assets could not be loaded</div>
          <button type="button" className="btn btn--primary" onClick={load}>Try Again</button>
        </div>
      ) : (
        <form className="q-form" onSubmit={handleSubmit} noValidate>
          <AssetPicker assets={assets} value={asset} onChange={pickAsset} />

          <div className="form-group">
            <div className="form-label">
              <label htmlFor={id}>{mode === 'qty' ? (wholeOnly ? 'How many shares' : `How much ${asset}`) : 'Amount in EUR'}</label>
              <Pick options={[unitLabel, 'EUR']} value={mode === 'qty' ? unitLabel : 'EUR'} onChange={o => switchMode(o === 'EUR' ? 'amount' : 'qty')} />
            </div>
            <div className="m-amount">
              {mode === 'amount' && <span className="m-amount__sym">€</span>}
              <input {...noAutofill(mode === 'qty' ? 'wealth-buy-quantity' : 'wealth-buy-amount-eur')} id={id} ref={field}
                className="m-amount__input" type="number" step="any" min="0" inputMode={wholeOnly && mode === 'qty' ? 'numeric' : 'decimal'}
                value={mode === 'qty' ? typedQty : typedAmount} onChange={e => type(e.target.value)} placeholder={wholeOnly && mode === 'qty' ? '0' : '0.00'} />
            </div>
            <div className="m-caption q-line" aria-live="polite">
              {near.length > 0 ? (
                <>
                  <span>Whole shares:</span>
                  {near.map(n => <button key={n} type="button" className="q-near" onClick={() => setShares(n)}>{n} for {formatEUR(n * price)}</button>)}
                </>
              ) : ready ? (mode === 'qty' ? `${qtyText(count)} × ${formatPrice(price)} = ${formatEUR(total)}` : `You get ${qtyText(count)} ${unit}`)
                : wholeOnly ? 'Whole shares only.' : ' '}
            </div>
          </div>

          <div className="q-price">
            <div className="q-price__main">
              <span className="m-label">{useLivePrice ? 'Live price' : 'Your price, in EUR'}</span>
              {useLivePrice ? (
                <span className="q-price__fig">
                  {livePrice?.eur ? formatPrice(livePrice.eur, 'EUR') : 'Not available'}
                  {isCrypto && livePrice?.usd ? <span className="q-price__alt"><OwnMoney currency="USD" text={formatPrice(livePrice.usd, 'USD')} /></span> : null}
                </span>
              ) : (
                <span className="q-price__edit">€<input {...noAutofill('wealth-buy-price-eur')} type="number" step="any" min="0" inputMode="decimal" aria-label="Price in EUR" autoFocus
                  // The live dollar price does not go with a euro price typed by hand.
                  value={priceEur} onChange={e => { setPriceEur(e.target.value); setPriceUsd(''); }} placeholder="0.00" /></span>
              )}
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setUseLivePrice(v => !v)}>{useLivePrice ? 'Edit' : 'Use Live Price'}</button>
          </div>

          <input {...noAutofill('wealth-buy-notes')} type="text" className="form-input" aria-label="Note" value={notes}
            onChange={e => setNotes(e.target.value)} placeholder="Note, optional" />

          {error && <p className="m-edit__err" role="alert">{error}</p>}
          <button type="submit" className="btn btn--primary btn--lg btn--full q-go" disabled={submitting}>
            {submitting ? 'Adding…' : ready ? `Record ${qtyText(count)} ${wholeOnly ? asset : unit} · ${formatEUR(total)}` : 'Record Purchase'}
          </button>
          <button type="button" className="q-other" onClick={() => { setOpen(false); navigate('/add'); }}>
            Another date, a broker or a bank movement <Icon name="arrow" size={15} />
          </button>
        </form>
      )}
    </DetailSheet>
  );
}
