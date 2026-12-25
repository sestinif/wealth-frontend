import React, { useState, useEffect, useRef } from 'react';
import PageLayout from '../components/PageLayout';
import PageHead from '../components/PageHead';
import Tabs from '../components/Tabs';
import Field from '../components/Field';
import AmountField from '../components/AmountField';
import Segmented from '../components/Segmented';
import Pick from '../components/Pick';
import LedgerRow from '../components/LedgerRow';
import DetailSheet from '../components/DetailSheet';
import Avatar from '../components/Avatar';
import AlertMessage from '../components/AlertMessage';
import AddAssetModal from '../components/AddAssetModal';
import { useToast } from '../components/Toast';
import { PageSkeleton } from '../components/Skeleton';
import { api } from '../api.js';
import { formatEUR, formatUSD, formatPrice, formatDay, formatDayLong, localDay } from '../utils/format';
import { planFunding, movedBalance, withSaved, purchaseProblem, LOOKING_UP } from '../utils/purchase';
import { pricesWith } from '../utils/newAsset';
import { noAutofill } from '../utils/noAutofill';
import AccountFields from '../components/AccountFields';
import { useAccounts, refreshAccounts } from '../components/useAccounts';
import { accountFor, bankChoices, brokersWithout, cleanLink, linkFor } from '../utils/accounts';

// Says when the looked-up price is from, if it is not the exact minute asked (markets closed, daily data only).
const priceNote = (p, ts) => {
  if (p.precision === 'day') return 'Daily close, no intraday data that far back';
  const gapMin = Math.round((ts - new Date(p.as_of).getTime() / 1000) / 60);
  if (gapMin > 15) return `Last price before then, from ${new Date(p.as_of).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
  return 'At that date and time';
};

const localTime = () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':'); };

const TABS = [
  { key: 'buy', label: 'Purchase' },
  { key: 'bank', label: 'Bank' },
  { key: 'dry', label: 'Dry Powder' },
];

export default function AddMovement() {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return ['buy', 'bank', 'dry'].includes(t) ? t : 'buy';
  });

  // Shared data
  const [prices, setPrices] = useState({});
  const [assets, setAssets] = useState([]);
  const [cashPositions, setCashPositions] = useState([]);
  const [bankEntries, setBankEntries] = useState([]);

  // --- Buy asset form ---
  const [date, setDate] = useState(localDay());
  const [asset, setAsset] = useState('');
  const [amountEur, setAmountEur] = useState('');
  const [priceEur, setPriceEur] = useState('');
  const priceTyped = useRef(false);
  const [priceUsd, setPriceUsd] = useState('');
  const [notes, setNotes] = useState('');
  const [qty, setQty] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [fundedFrom, setFundedFrom] = useState('');
  // Time of the buy + the market price looked up for that minute
  const [time, setTime] = useState(localTime());
  const [histState, setHistState] = useState({ loading: false, error: '', note: '' });

  // --- Bank cash form ---
  const [bank, setBank] = useState('Relay');
  const [newBank, setNewBank] = useState('');
  const [newLink, setNewLink] = useState(null);   // link of the new bank or broker; null = follows the name
  useAccounts();   // redraws the choices when the saved accounts arrive
  const [beDirection, setBeDirection] = useState('in');
  const [beAmount, setBeAmount] = useState('');
  const [beCurrency, setBeCurrency] = useState('USD');
  const [beDate, setBeDate] = useState(localDay());
  const [beNote, setBeNote] = useState('');
  const [beSubmitting, setBeSubmitting] = useState(false);
  const [bankSel, setBankSel] = useState(null);   // bank entry id open in the sheet

  // --- Dry powder form ---
  const [cpLabel, setCpLabel] = useState('');
  const [cpAmount, setCpAmount] = useState('');
  const [cpCurrency, setCpCurrency] = useState('EUR');
  const [cpEditId, setCpEditId] = useState(null);
  const [cpSubmitting, setCpSubmitting] = useState(false);
  // Where the money goes: an existing broker's id, or '__new__'; and whether it goes in or out.
  const [cpTarget, setCpTarget] = useState('');
  const [cpDirection, setCpDirection] = useState('in');
  const [cashSel, setCashSel] = useState(null);   // broker id open in the sheet

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userData, pricesData, assetsData, cashData, entriesData] = await Promise.all([
          api.getMe(), api.getPrices(), api.getAssets(),
          api.getCashPositions().catch(() => []),
          api.getBankEntries().catch(() => []),
        ]);
        setUser(userData);
        setPrices(pricesData);
        setAssets(assetsData);
        setCashPositions(cashData || []);
        setBankEntries(entriesData || []);
        if (assetsData.length > 0) setAsset(assetsData[0].symbol);
      } catch (err) { setError(err.message); }
      finally { setLoading(false); }
    };
    fetchData();
  }, []);

  // EUR↔USD rate from any asset that has both prices (same trick as the dashboard).
  const eurUsdRate = (() => {
    for (const sym of Object.keys(prices)) {
      const p = prices[sym];
      if (p?.eur > 0 && p?.usd > 0) return p.usd / p.eur;
    }
    return null;
  })();
  const toEur = (amount, currency) => {
    const cur = (currency || 'EUR').toUpperCase();
    if (cur === 'USD' && eurUsdRate) return amount / eurUsdRate;
    return amount;
  };

  // ============ BUY ASSET (moved verbatim from Diary) ============

  const currentAsset = assets.find(a => a.symbol === asset);
  // Every asset is entered the same way: quantity + date + time, price looked up at that minute.
  const hasAsset = !!currentAsset;
  // Shares and ETF units are bought whole; crypto is not.
  const wholeOnly = currentAsset?.asset_type === 'stock_etf';

  // Price = market price at the entered date + time (editable); amount = quantity × price.
  // Quantity is typed (what really landed in the account), so it is stored exactly.
  useEffect(() => {
    const ts = hasAsset && asset && date && time ? new Date(`${date}T${time}`).getTime() / 1000 : 0;
    if (!ts) {
      // Nothing to look up. A price found for another moment does not hold for this one.
      setHistState({ loading: false, error: '', note: '' });
      if (!priceTyped.current) { setPriceEur(''); setPriceUsd(''); }
      return;
    }
    let cancelled = false;
    priceTyped.current = false;
    setHistState({ loading: true, error: '', note: '' });
    const t = setTimeout(async () => {
      try {
        const p = await api.getHistoricalPrice(asset, ts);
        if (cancelled) return;
        setError(e => (e === LOOKING_UP ? '' : e));
        // A price typed while the lookup was running wins over the looked-up one.
        if (priceTyped.current) { setHistState({ loading: false, error: '', note: 'Typed by you' }); return; }
        setPriceEur(String(p.eur));
        setPriceUsd(p.usd ? String(p.usd) : '');
        setHistState({ loading: false, error: '', note: priceNote(p, ts) });
      } catch (err) {
        if (cancelled) return;
        setError(e => (e === LOOKING_UP ? '' : e));
        if (priceTyped.current) { setHistState({ loading: false, error: '', note: 'Typed by you' }); return; }
        setPriceEur(''); setPriceUsd('');
        setHistState({ loading: false, error: `${err.message}. Type the price yourself.`, note: '' });
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(t); };
  }, [hasAsset, asset, date, time]);

  useEffect(() => {
    const q = parseFloat(qty);
    const p = parseFloat(priceEur);
    setAmountEur(q > 0 && p > 0 ? (q * p).toFixed(2) : '');
  }, [qty, priceEur]);

  const handleAssetAdded = async (newAsset) => {
    const [updatedAssets, updatedPrices] = await Promise.all([api.getAssets(), pricesWith(api, newAsset)]);
    setAssets(updatedAssets);
    setPrices(updatedPrices);
    setAsset(newAsset.symbol);
    setShowAddAsset(false);
    toast(`${newAsset.symbol} added · selected for purchase`, 'success');
  };

  // After a save. If only the reading fails, the saved row goes in the list by hand: an error here
  // would look like nothing was saved, and saving again would count the money twice.
  const reloadCash = async (saved) => {
    const fresh = await api.getCashPositions().catch(() => null);
    setCashPositions(prev => fresh || withSaved(prev, saved));
  };

  const handleBuySubmit = async (e) => {
    e.preventDefault();
    const problem = purchaseProblem({
      qty, wholeOnly, lookingUp: histState.loading, priceTyped: priceTyped.current, lookupError: histState.error,
      priceEur, amountEur, date, asset,
    });
    if (problem) { setError(problem); return; }
    const parsedAmount = parseFloat(amountEur);
    const parsedPrice = parseFloat(priceEur);

    setSubmitting(true);
    try {
      const usd = parseFloat(priceUsd) || 0;

      // Resolve dry-powder funding BEFORE saving, so the link + exact deducted amount
      // (in the broker's currency) are stored on the purchase and can be restored on delete.
      // The balance is read again now: this page may have been open since before it changed elsewhere.
      let fundPos = null;
      if (fundedFrom) {
        const positions = await api.getCashPositions();
        setCashPositions(positions);
        fundPos = positions.find(p => p.id === fundedFrom);
        if (!fundPos) { setFundedFrom(''); throw new Error('That broker is no longer in the list. Choose where the money came from.'); }
      }
      const plan = planFunding(fundPos, parsedAmount, eurUsdRate);

      // The typed quantity is the source of truth (the stored price is rounded).
      const exactQty = parseFloat(qty);
      await api.addPurchase(date, asset, parsedAmount, parsedPrice, notes, usd, plan?.fundFrom ?? null, plan?.deducted ?? 0, exactQty);

      if (plan) {
        const fmt = plan.currency === 'USD' ? formatUSD : formatEUR;
        try {
          const saved = await api.updateCashPosition(fundPos.id, fundPos.label, plan.newBalance, plan.currency, '', 'purchase');
          await reloadCash(saved);
          toast(`${fmt(plan.deducted)} deployed from ${fundPos.label}`, 'success');   // what was really there
        } catch (e) {
          // The purchase is saved, so say plainly that the broker is now out of step.
          // Silent, it left the balance too high and deleting the purchase later
          // would have put back money that was never taken.
          toast(`Purchase saved, but ${fundPos.label} wasn’t updated. Set its balance to ${fmt(plan.newBalance)} by hand.`, 'error');
        }
      }

      // Back to a blank form. Date and time go back to now, and the price follows them.
      setAmountEur(''); setQty(''); setNotes(''); setFundedFrom('');
      setDate(localDay()); setTime(localTime());
      setError('');
      toast(`${asset} purchase added`, 'success');
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  // ============ NEW BANK OR BROKER ============

  // Saves the link of a bank or broker just created by a movement. The movement is already
  // in, so a failure here only costs the link, and the message says so.
  const saveNewAccount = async (name, kind) => {
    if (accountFor(name)?.name.toLowerCase() === name.toLowerCase()) return;
    try {
      await api.saveAccount({ name, kind, url: cleanLink(linkFor(name, newLink)) || '', owner: 'Personal' });
      await refreshAccounts();
    } catch { toast(`Saved, but the link of ${name} was not. Add it from Accounts.`, 'error'); }
  };
  const badLink = (name) => cleanLink(linkFor(name, newLink)) === null;

  // ============ BANK CASH ============

  const ledgerBanks = bankChoices(bankEntries.map(en => en.bank));
  if (!ledgerBanks.includes('Relay')) ledgerBanks.unshift('Relay');
  const isNewBank = bank === '__new__';
  const activeBank = isNewBank ? newBank.trim() : bank;
  const bankRecent = bankEntries.filter(en => en.bank === activeBank).slice(0, 6);
  const bankBalance = bankEntries
    .filter(en => en.bank === activeBank && (en.currency || 'USD').toUpperCase() === beCurrency)
    .reduce((s, en) => s + (Number(en.amount) || 0), 0);

  const handleBankSubmit = async (e) => {
    e.preventDefault();
    const raw = parseFloat(String(beAmount).replace(',', '.'));
    if (!activeBank) { toast('Enter a bank name', 'error'); return; }
    if (!raw || Number.isNaN(raw) || raw <= 0) { toast('Enter a valid amount', 'error'); return; }
    if (isNewBank && badLink(activeBank)) { toast('That link is not a web address', 'error'); return; }
    const amount = beDirection === 'out' ? -Math.abs(raw) : Math.abs(raw);
    setBeSubmitting(true);
    try {
      const saved = await api.addBankEntry(activeBank, beDate, amount, beCurrency, beNote.trim());
      const fresh = await api.getBankEntries().catch(() => null);   // see reloadCash
      setBankEntries(prev => fresh || withSaved(prev, saved));
      setBeAmount(''); setBeNote('');
      toast(`${activeBank} updated`, 'success');
      if (isNewBank) {
        await saveNewAccount(activeBank, 'bank');
        setBank(activeBank); setNewBank(''); setNewLink(null);
      }
    } catch (err) { toast(err.message, 'error'); }
    finally { setBeSubmitting(false); }
  };

  const handleBankEntryDelete = async (id) => {
    try {
      await api.deleteBankEntry(id);
      setBankEntries(prev => prev.filter(en => en.id !== id));
    } catch (err) { toast(err.message, 'error'); }
  };

  // ============ DRY POWDER (moved verbatim from Diary) ============

  const resetCpForm = () => { setCpLabel(''); setCpAmount(''); setCpCurrency('EUR'); setCpEditId(null); setCpDirection('in'); setNewLink(null); };

  // The broker the next movement goes to: the chosen one, else the first, else a new one.
  // A saved broker with no dry powder yet is a new one whose name is already known.
  const cpIdle = brokersWithout(cashPositions.map(p => p.label));
  const cpAccount = cpIdle.find(a => `account:${a.name}` === cpTarget) || null;
  const cpPos = cpTarget === '__new__' || cpAccount ? null : (cashPositions.find(p => p.id === cpTarget) || cashPositions[0] || null);
  const cpIsNew = !cpPos;
  const cpName = cpAccount ? cpAccount.name : cpLabel.trim();
  const cpCur = cpIsNew ? cpCurrency : (cpPos.currency || 'EUR').toUpperCase();
  const cpRaw = parseFloat(String(cpAmount).replace(',', '.'));
  const cpAfter = cpPos && cpRaw > 0
    ? (Number(cpPos.amount_eur) || 0) + (cpDirection === 'out' ? -cpRaw : cpRaw)
    : null;

  const handleCashSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(String(cpAmount).replace(',', '.'));
    let saved;
    setCpSubmitting(true);
    try {
      if (cpEditId) {
        // "Edit amount" from the broker sheet: set the exact balance.
        if (!cpLabel.trim()) { toast('Enter a broker name', 'error'); return; }
        if (isNaN(amount) || amount < 0) { toast('Enter a valid amount', 'error'); return; }
        saved = await api.updateCashPosition(cpEditId, cpLabel.trim(), amount, cpCurrency);
        toast('Dry powder updated', 'success');
      } else if (cpIsNew) {
        if (!cpName) { toast('Enter a broker name', 'error'); return; }
        if (isNaN(amount) || amount <= 0) { toast('Enter a valid amount', 'error'); return; }
        if (!cpAccount && badLink(cpName)) { toast('That link is not a web address', 'error'); return; }
        // A broker with this name and currency already there gets topped up, not duplicated.
        saved = await api.addCashPosition(cpName, amount, cpCurrency);
        setCpTarget(saved?.id || '');
        toast(`${formatAmount(amount, cpCurrency)} added to ${cpName}`, 'success');
        if (!cpAccount) await saveNewAccount(cpName, 'broker');
      } else {
        if (isNaN(amount) || amount <= 0) { toast('Enter a valid amount', 'error'); return; }
        // Read again: added to the balance this page loaded, it would undo a change made elsewhere.
        const positions = await api.getCashPositions();
        const pos = positions.find(p => p.id === cpPos.id);
        setCashPositions(positions);
        if (!pos) { toast(`${cpPos.label} is no longer in the list`, 'error'); return; }
        const cur = (pos.currency || 'EUR').toUpperCase();
        if (cur !== cpCur) { toast(`${pos.label} is now in ${cur}. Check the amount and try again.`, 'error'); return; }
        const after = movedBalance(pos, amount, cpDirection);
        if (after < 0) { toast(`${pos.label} only holds ${formatAmount(pos.amount_eur, cur)}`, 'error'); return; }
        saved = await api.updateCashPosition(pos.id, pos.label, after, cur);
        toast(`${formatAmount(amount, cur)} ${cpDirection === 'out' ? 'taken out of' : 'added to'} ${pos.label}`, 'success');
      }
      await reloadCash(saved);
      resetCpForm();
    } catch (err) { toast(err.message, 'error'); }
    finally { setCpSubmitting(false); }
  };

  const formatAmount = (v, cur) => ((cur || 'EUR').toUpperCase() === 'USD' ? formatUSD : formatEUR)(v);

  const handleCashEdit = (p) => { setCpEditId(p.id); setCpLabel(p.label); setCpAmount(String(p.amount_eur)); setCpCurrency((p.currency || 'EUR').toUpperCase()); };

  const handleCashDelete = async (id) => {
    try {
      await api.deleteCashPosition(id);
      setCashPositions(prev => prev.filter(p => p.id !== id));
      if (cpEditId === id) resetCpForm();
      toast('Dry powder removed', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  const dryPowderTotal = cashPositions.reduce((s, p) => s + toEur(Number(p.amount_eur) || 0, p.currency), 0);

  if (loading) return <PageLayout title="Add Movement" username="" size="md"><PageSkeleton rows={6} /></PageLayout>;
  if (!user) return <div className="loading-screen"><div className="loading-error">Failed to load</div></div>;

  const curFmt = (cur) => ((cur || 'EUR').toUpperCase() === 'USD' ? formatUSD : formatEUR);
  const bankSheetEntry = bankEntries.find(en => en.id === bankSel) || null;
  const cashSheetPos = cashPositions.find(p => p.id === cashSel) || null;
  const bankIn = bankSheetEntry ? Number(bankSheetEntry.amount) >= 0 : false;

  return (
    <PageLayout title="Add Movement" username={user.username} size="md">
      <PageHead title="Add Movement" />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      <div className="m-form" style={{ marginTop: 22 }}>

        {/* === PURCHASE === */}
        {tab === 'buy' && (
          <form onSubmit={handleBuySubmit}>
            <Field label="Asset" right={<button type="button" className="m-link" onClick={() => setShowAddAsset(true)}>New Asset</button>}>
              <select className="form-input" value={asset} onChange={e => setAsset(e.target.value)}>
                {assets.map(a => <option key={a.symbol} value={a.symbol}>{`${a.name || a.symbol} · ${a.symbol}`}</option>)}
              </select>
            </Field>

            <Field label={wholeOnly ? 'Shares' : 'Quantity'} hint={wholeOnly ? 'Whole shares only.' : 'The exact amount you received.'}>
              <input {...noAutofill('wealth-quantity')} className="form-input" type="number" step={wholeOnly ? 1 : 'any'} min={wholeOnly ? 1 : undefined}
                inputMode={wholeOnly ? 'numeric' : 'decimal'} placeholder={wholeOnly ? '0' : '0.00000000'} value={qty}
                onChange={e => setQty(e.target.value)} />
            </Field>

            <div className="m-g2">
              <Field label="Date">
                <input {...noAutofill('wealth-date')} className="form-input" type="date" value={date} onChange={e => setDate(e.target.value)} />
              </Field>
              <Field label="Time">
                <input {...noAutofill('wealth-time')} className="form-input" type="time" step="1" value={time} onChange={e => setTime(e.target.value)} />
              </Field>
            </div>

            <div className="m-g2">
              <Field label="Price (€)" hint={histState.error || (histState.loading ? 'Looking up the price…' : histState.note)}>
                <input {...noAutofill('wealth-price-eur')} className="form-input" type="number" step="any" value={priceEur} placeholder="—"
                  onChange={e => { priceTyped.current = true; setPriceEur(e.target.value); setPriceUsd(''); setHistState(h => ({ ...h, error: '', note: 'Typed by you' })); }} />
              </Field>
              <Field label="Amount Invested" hint="Quantity × market price">
                <input {...noAutofill('wealth-amount-eur-readonly')} className="form-input" type="text" readOnly value={amountEur ? formatEUR(parseFloat(amountEur)) : ''} placeholder="—" />
              </Field>
            </div>

            {cashPositions.length > 0 && (
              <Field label="Funded From" hint={fundedFrom ? 'Deducted from this broker’s dry powder.' : undefined}>
                <select className="form-input" value={fundedFrom} onChange={e => setFundedFrom(e.target.value)}>
                  <option value="">None</option>
                  {cashPositions.map(p => (
                    <option key={p.id} value={p.id}>{`${p.label} (${curFmt(p.currency)(p.amount_eur)})`}</option>
                  ))}
                </select>
              </Field>
            )}

            <Field label="Note">
              <input {...noAutofill('wealth-notes')} className="form-input" type="text" placeholder="Optional" value={notes} onChange={e => setNotes(e.target.value)} />
            </Field>

            <AlertMessage type="error" message={error} />
            <button type="submit" className="btn btn--primary btn--lg btn--full" disabled={submitting}>
              {submitting ? 'Adding…' : 'Add Purchase'}
            </button>
          </form>
        )}

        {/* === BANK === */}
        {tab === 'bank' && (
          <>
            <form onSubmit={handleBankSubmit}>
              <Field>
                <Segmented options={[{ key: 'in', label: 'Money In' }, { key: 'out', label: 'Money Out' }]}
                  value={beDirection} onChange={setBeDirection} />
              </Field>

              <Field label="Bank"
                right={activeBank && !isNewBank ? <span>Balance {curFmt(beCurrency)(bankBalance)}</span> : null}>
                <select className="form-input" value={bank} onChange={e => { setBank(e.target.value); setNewLink(null); }}>
                  {ledgerBanks.map(b => <option key={b} value={b}>{b}</option>)}
                  <option value="__new__">New Bank…</option>
                </select>
              </Field>

              {isNewBank && (
                <AccountFields kind="bank" name={newBank} onName={setNewBank} link={newLink} onLink={setNewLink} />
              )}

              <AmountField label="Amount" right={<Pick options={['USD', 'EUR']} value={beCurrency} onChange={setBeCurrency} />}
                symbol={beCurrency === 'USD' ? '$' : '€'} value={beAmount} onChange={setBeAmount}
                caption={beCurrency === 'USD' && parseFloat(beAmount) > 0 && eurUsdRate ? `About ${formatEUR(parseFloat(beAmount) / eurUsdRate)}` : undefined} />

              <div className="m-g2">
                <Field label="Date">
                  <input {...noAutofill('wealth-balance-date')} className="form-input" type="date" value={beDate} onChange={e => setBeDate(e.target.value)} />
                </Field>
                <Field label="Note">
                  <input {...noAutofill('wealth-balance-note')} className="form-input" type="text" placeholder="Optional" value={beNote} onChange={e => setBeNote(e.target.value)} />
                </Field>
              </div>

              <button type="submit" className="btn btn--primary btn--lg btn--full" disabled={beSubmitting}>
                {beSubmitting ? 'Saving…' : beDirection === 'out' ? 'Add Money Out' : 'Add Money In'}
              </button>
            </form>

            {bankRecent.length > 0 && (
              <>
                <div className="m-section"><span>Recent in {activeBank}</span></div>
                {bankRecent.map(en => {
                  const enFmt = curFmt(en.currency || 'USD');
                  const isIn = Number(en.amount) >= 0;
                  const kind = isIn ? 'Money In' : 'Money Out';
                  return (
                    <LedgerRow key={en.id} date={formatDay(en.date)} avatar={<Avatar label={en.bank} />}
                      title={en.note || kind} sub={en.note ? kind : ''}
                      amount={`${isIn ? '+' : '−'}${enFmt(Math.abs(Number(en.amount) || 0))}`}
                      tone={isIn ? 'in' : ''} onClick={() => setBankSel(en.id)} />
                  );
                })}
              </>
            )}
          </>
        )}

        {/* === DRY POWDER === */}
        {tab === 'dry' && (
          <>
            {cashPositions.length > 0 && (
              <>
                <div className="m-section"><span>Brokers</span><span>{formatEUR(dryPowderTotal)}</span></div>
                {cashPositions.map(p => {
                  const isUsd = (p.currency || 'EUR').toUpperCase() === 'USD';
                  return (
                    <LedgerRow key={p.id} date="" avatar={<Avatar label={p.label} />} title={p.label}
                      sub={isUsd && eurUsdRate ? `About ${formatEUR(toEur(p.amount_eur, 'USD'))}` : 'Uninvested cash'}
                      amount={curFmt(p.currency)(p.amount_eur)} onClick={() => setCashSel(p.id)} />
                  );
                })}
              </>
            )}

            {cpEditId ? (
              <>
                <div className="m-section"><span>Edit Broker</span></div>
                <form onSubmit={handleCashSubmit}>
                  <Field label="Broker">
                    <input {...noAutofill('wealth-broker-label')} className="form-input" type="text" value={cpLabel} onChange={e => setCpLabel(e.target.value)} />
                  </Field>
                  <AmountField label="Balance" right={<Pick options={['EUR', 'USD']} value={cpCurrency} onChange={setCpCurrency} />}
                    symbol={cpCurrency === 'USD' ? '$' : '€'} value={cpAmount} onChange={setCpAmount}
                    caption="The exact amount on the broker now." />
                  <button type="button" className="btn btn--ghost btn--lg btn--full" style={{ marginBottom: 8 }} onClick={resetCpForm}>Cancel</button>
                  <button type="submit" className="btn btn--primary btn--lg btn--full" disabled={cpSubmitting}>
                    {cpSubmitting ? 'Saving…' : 'Save Changes'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="m-section"><span>Move Money</span></div>
                <form onSubmit={handleCashSubmit}>
                  {!cpIsNew && (
                    <Field>
                      <Segmented options={[{ key: 'in', label: 'Add' }, { key: 'out', label: 'Take Out' }]}
                        value={cpDirection} onChange={setCpDirection} />
                    </Field>
                  )}
                  <Field label="Broker" right={cpPos ? <span>Now {formatAmount(cpPos.amount_eur, cpCur)}</span> : null}>
                    <select className="form-input" value={cpAccount ? cpTarget : cpIsNew ? '__new__' : cpPos.id} onChange={e => { setCpTarget(e.target.value); setCpDirection('in'); setNewLink(null); }}>
                      {cashPositions.map(p => (
                        <option key={p.id} value={p.id}>{`${p.label}${(p.currency || 'EUR').toUpperCase() === 'USD' ? ' (USD)' : ''}`}</option>
                      ))}
                      {cpIdle.map(a => <option key={a.name} value={`account:${a.name}`}>{a.name}</option>)}
                      <option value="__new__">New Broker…</option>
                    </select>
                  </Field>
                  {cpIsNew && !cpAccount && (
                    <AccountFields kind="broker" name={cpLabel} onName={setCpLabel} link={newLink} onLink={setNewLink} />
                  )}
                  <AmountField label={cpDirection === 'out' && !cpIsNew ? 'Amount to Take Out' : 'Amount to Add'}
                    right={cpIsNew ? <Pick options={['EUR', 'USD']} value={cpCurrency} onChange={setCpCurrency} /> : null}
                    symbol={cpCur === 'USD' ? '$' : '€'} value={cpAmount} onChange={setCpAmount}
                    caption={cpAfter !== null
                      ? `${cpPos.label} will hold ${formatAmount(Math.max(cpAfter, 0), cpCur)}.`
                      : 'Cash parked on a broker, waiting to be invested.'} />
                  <button type="submit" className="btn btn--primary btn--lg btn--full" disabled={cpSubmitting}>
                    {cpSubmitting ? 'Saving…'
                      : cpAccount ? `Add to ${cpAccount.name}`
                      : cpIsNew ? 'Add Broker'
                      : cpDirection === 'out' ? `Take Out of ${cpPos.label}` : `Add to ${cpPos.label}`}
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </div>

      <DetailSheet open={!!bankSheetEntry} onClose={() => setBankSel(null)}
        avatar={bankSheetEntry ? <Avatar label={bankSheetEntry.bank} /> : null}
        title={bankSheetEntry?.bank} subtitle="Bank Movement"
        amount={bankSheetEntry ? `${bankIn ? '+' : '−'}${curFmt(bankSheetEntry.currency || 'USD')(Math.abs(Number(bankSheetEntry.amount) || 0))}` : null}
        rows={bankSheetEntry ? [
          { label: 'Date', value: formatDayLong(bankSheetEntry.date) },
          { label: 'Type', value: bankIn ? 'Money In' : 'Money Out' },
          { label: 'Note', value: bankSheetEntry.note },
        ] : []}
        danger={bankSheetEntry ? {
          label: 'Delete Movement',
          onConfirm: async () => { await handleBankEntryDelete(bankSheetEntry.id); setBankSel(null); },
        } : undefined} />

      <DetailSheet open={!!cashSheetPos} onClose={() => setCashSel(null)}
        avatar={cashSheetPos ? <Avatar label={cashSheetPos.label} /> : null}
        title={cashSheetPos?.label} subtitle="Broker"
        amount={cashSheetPos ? curFmt(cashSheetPos.currency)(cashSheetPos.amount_eur) : null}
        rows={cashSheetPos ? [{ label: 'Currency', value: (cashSheetPos.currency || 'EUR').toUpperCase() }] : []}
        danger={cashSheetPos ? {
          label: 'Delete Broker',
          onConfirm: async () => { await handleCashDelete(cashSheetPos.id); setCashSel(null); },
        } : undefined}>
        {cashSheetPos && (
          <button type="button" className="btn btn--ghost btn--full" style={{ marginTop: 14 }}
            onClick={() => { handleCashEdit(cashSheetPos); setCashSel(null); }}>Edit Amount</button>
        )}
      </DetailSheet>

      {showAddAsset && (
        <AddAssetModal
          existingAssets={assets}
          onClose={() => setShowAddAsset(false)}
          onAdded={handleAssetAdded}
        />
      )}
    </PageLayout>
  );
}
