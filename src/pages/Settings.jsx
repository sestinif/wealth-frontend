import React, { useState, useEffect, useRef } from 'react';
import PageLayout from '../components/PageLayout';
import PageHead from '../components/PageHead';
import Tabs from '../components/Tabs';
import Segmented from '../components/Segmented';
import Field from '../components/Field';
import FormInput from '../components/FormInput';
import AlertMessage from '../components/AlertMessage';
import LedgerRow from '../components/LedgerRow';
import DetailSheet from '../components/DetailSheet';
import Avatar from '../components/Avatar';
import OwnMoney from '../components/OwnMoney';
import PageFailed from '../components/PageFailed';
import { PageSkeleton } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import { api, removeToken } from '../api.js';
import { useAssetSearch } from '../components/useAssetSearch';
import { pricesWith } from '../utils/newAsset';
import { leaveNote } from '../utils/session';
import { getDisplayName, setDisplayName as saveDisplayName } from '../utils/user';
import { formatPrice, formatDayLong } from '../utils/format';
import { assetColor, isReserved } from '../utils/marks';

export default function Settings() {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [tab, setTab] = useState(() => (
    new URLSearchParams(window.location.search).get('tab') === 'account' ? 'account' : 'portfolio'
  )); // portfolio | account
  const [assetSel, setAssetSel] = useState(null);   // asset symbol open in the sheet
  const [nameInput, setNameInput] = useState(() => getDisplayName(''));

  const handleSaveName = () => {
    saveDisplayName(nameInput);
    toast(nameInput.trim() ? `Perfect, I'll call you ${nameInput.trim()}` : 'Name reset', 'success');
  };

  const [assets, setAssets] = useState([]);
  const [prices, setPrices] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState('crypto');
  const { results: searchResults, searching, failed: searchFailed } = useAssetSearch(searchQuery, searchType, assets, 400);
  const [adding, setAdding] = useState('');   // symbol being added
  const [assetError, setAssetError] = useState('');
  const [assetSuccess, setAssetSuccess] = useState('');

  useEffect(() => {
    Promise.all([api.getMe(), api.getAssets(), api.getPrices()])
      .then(([u, a, p]) => { setUser(u); setAssets(a); setPrices(p); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleAddAsset = async (result) => {
    setAssetError(''); setAssetSuccess(''); setAdding(result.symbol);
    try {
      const added = await api.addAsset({
        symbol: result.symbol, name: result.name, asset_type: result.asset_type,
        coingecko_id: result.coingecko_id || null,
        yfinance_symbols: result.yfinance_symbols || null,
        color: '', decimals: result.asset_type === 'crypto' ? 4 : 2,
      });
      const [updated, newPrices] = await Promise.all([api.getAssets(), pricesWith(api, added)]);
      setAssets(updated); setPrices(newPrices);
      toast(`${result.symbol} added to portfolio`, 'success');
    } catch (err) { setAssetError(err.message); }
    finally { setAdding(''); }
  };

  const handleRemoveAsset = async (symbol) => {
    setAssetError(''); setAssetSuccess('');
    try {
      await api.removeAsset(symbol);
      setAssets(prev => prev.filter(a => a.symbol !== symbol));
      toast(`${symbol} removed`, 'success');
    } catch (err) { setAssetError(err.message); }
  };

  // The colour picker reports every shade the pointer crosses: show it at once, save only where it
  // stops, one save after the other, so the last colour chosen is the one that stays.
  const colorTimers = useRef({});
  const colorSaves = useRef(Promise.resolve());
  const handleColorChange = (symbol, color) => {
    setAssets(prev => prev.map(a => a.symbol === symbol ? { ...a, color } : a));
    clearTimeout(colorTimers.current[symbol]);
    colorTimers.current[symbol] = setTimeout(() => {
      colorSaves.current = colorSaves.current.then(() => api.updateAssetColor(symbol, color)).catch(async (err) => {
        toast(err.message, 'error');
        const saved = await api.getAssets().catch(() => null);
        if (saved) setAssets(saved);
      });
    }, 400);
  };

  // Signing out of every device is hard to undo and sits right under the password
  // form, so it takes two taps: the first arms it, the second does it. The
  // armed state clears itself after 4 seconds.
  const [logoutArmed, setLogoutArmed] = useState(false);
  useEffect(() => {
    if (!logoutArmed) return;
    const t = setTimeout(() => setLogoutArmed(false), 4000);
    return () => clearTimeout(t);
  }, [logoutArmed]);
  const handleLogoutAll = async () => {
    if (!logoutArmed) { setLogoutArmed(true); return; }
    setLogoutArmed(false);
    try { await api.logoutAll(); } catch (err) { toast(err.message, 'error'); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault(); setError('');
    if (!oldPassword || !newPassword || !confirmPassword) { setError('Please fill in all fields'); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match'); return; }
    if (newPassword.length < 8) { setError('At least 8 characters'); return; }
    setSubmitting(true);
    try {
      await api.changePassword(oldPassword, newPassword);
      // The server has just closed every session, this one too: go and sign in again now.
      leaveNote('password');
      removeToken();
      window.location.assign('/login');
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  const getPrice = (asset) => {
    const p = prices[asset.symbol];
    if (!p) return '—';
    const isCrypto = asset.asset_type === 'crypto' || asset.asset_type === 'dex_token';
    const val = isCrypto ? (p.usd || p.eur || 0) : (p.eur || 0);
    if (!val || val < 0.000001) return '—';
    return <OwnMoney currency={isCrypto ? 'USD' : 'EUR'} text={formatPrice(val, isCrypto ? 'USD' : 'EUR')} />;
  };

  if (loading) return <PageLayout title="Settings" username="" size="md"><PageSkeleton rows={5} /></PageLayout>;
  if (!user) return <PageFailed title="Settings" size="md" />;

  const typeLabel = (t) => (t === 'crypto' ? 'Crypto' : t === 'dex_token' ? 'DEX Token' : 'Stock or ETF');
  const sheetAsset = assets.find(a => a.symbol === assetSel) || null;

  return (
    <PageLayout title="Settings" username={user.username} size="md">
      <PageHead title="Settings" />
      <Tabs tabs={[{ key: 'portfolio', label: 'Portfolio' }, { key: 'account', label: 'Account' }]}
        value={tab} onChange={setTab} />

      {/* === PORTFOLIO TAB === */}
      {tab === 'portfolio' && (
        <div className="m-two m-two--even">
          <section aria-label="Tracked Assets">
          <AlertMessage type="error" message={assetError} />
          <AlertMessage type="success" message={assetSuccess} />

          <div className="m-section"><span>Tracked Assets</span><span>{assets.length}</span></div>
          {assets.map(asset => (
            <LedgerRow key={asset.symbol} date="" avatar={<Avatar asset={asset.symbol} color={assetColor(asset)} />}
              title={asset.name || asset.symbol} sub={asset.name ? asset.symbol : ''}
              amount={getPrice(asset)} onClick={() => setAssetSel(asset.symbol)} />
          ))}

          </section>

          <section className="m-form" aria-label="Add an Asset">
            <div className="m-section"><span>Add an Asset</span></div>
            <Field>
              <Segmented options={[{ key: 'crypto', label: 'Crypto' }, { key: 'dex', label: 'DEX and Meme' }, { key: 'stock', label: 'Stocks and ETFs' }]}
                value={searchType}
                onChange={(k) => { setSearchType(k); setSearchQuery(''); }} />
            </Field>
            <FormInput
              name="wealth-asset-search" inputMode="search" enterKeyHint="search"
              placeholder={
                searchType === 'crypto' ? 'Search crypto (ethereum, solana…)'
                : searchType === 'dex' ? 'Search meme coins (brett, pepe, wif…)'
                : 'Search stocks or ETFs (spy, aapl…)'
              }
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            />
            {searching && <div className="m-caption">Searching…</div>}
            {searchFailed && <div className="m-caption">Search is not answering. Try again in a moment.</div>}
            {searchResults.map(r => (
              <div key={r.symbol + (r.coingecko_id || r.yfinance_symbols || '')} className="m-setrow">
                {r.thumb
                  ? <span className="m-avatar"><img src={r.thumb} alt="" /></span>
                  : <Avatar label={r.symbol} />}
                <span className="m-row__main">
                  <span className="m-row__title">{r.name || r.symbol}</span>
                  <span className="m-row__sub">{[r.symbol, r.coingecko_id].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="m-setrow__price">
                  {r.price_usd ? <OwnMoney currency="USD" text={formatPrice(r.price_usd, 'USD')} /> : r.price_eur ? formatPrice(r.price_eur) : '—'}
                </span>
                <button className="btn btn--primary btn--sm" disabled={adding === r.symbol} onClick={() => handleAddAsset(r)}>Add</button>
              </div>
            ))}
          </section>

          <DetailSheet open={!!sheetAsset} onClose={() => setAssetSel(null)}
            avatar={sheetAsset ? <Avatar asset={sheetAsset.symbol} color={assetColor(sheetAsset)} /> : null}
            title={sheetAsset ? (sheetAsset.name || sheetAsset.symbol) : ''}
            subtitle={sheetAsset && sheetAsset.name ? sheetAsset.symbol : undefined}
            rows={sheetAsset ? [
              { label: 'Price', value: getPrice(sheetAsset) },
              { label: 'Type', value: typeLabel(sheetAsset.asset_type) },
            ] : []}
            danger={sheetAsset ? {
              label: 'Remove Asset',
              onConfirm: async () => { await handleRemoveAsset(sheetAsset.symbol); setAssetSel(null); },
            } : undefined}>
            {sheetAsset && (
              <div className="m-sheet__row">
                <span>Colour</span>
                <input type="color" className="m-color" value={sheetAsset.color}
                  onChange={e => handleColorChange(sheetAsset.symbol, e.target.value)} aria-label="Colour" />
              </div>
            )}
            {sheetAsset && isReserved(sheetAsset.color) && (
              <div className="m-caption">Green and red are kept for gains and losses, so this asset shows in another tint. Pick a different colour to use your own.</div>
            )}
          </DetailSheet>
        </div>
      )}

      {/* === ACCOUNT TAB === */}
      {tab === 'account' && (
        <div className="m-two m-two--even">
          <section className="m-form" aria-label="Account">
          <div className="m-section"><span>Account</span></div>
          <FormInput label="Display Name" placeholder={user.username} value={nameInput} onChange={e => setNameInput(e.target.value)} />
          <div className="form-hint m-after">How you'd like to be greeted on the dashboard (for example Federico)</div>
          <button type="button" className="btn btn--ghost m-gap" onClick={handleSaveName}>Save Name</button>
          <FormInput label="Username" value={user.username} disabled />
          <FormInput label="Email" type="email" value={user.email} disabled />
          <div className="m-caption">Member since {formatDayLong(user.created_at)}</div>

          <div className="m-section"><span>About</span></div>
          <div className="m-caption m-caption--first">Wealth 3.0</div>
          </section>

          <section className="m-form" aria-label="Security">
          <div className="m-section"><span>Password</span></div>
          <form onSubmit={handleChangePassword}>
            <FormInput label="Current Password" type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} />
            <FormInput label="New Password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
            <FormInput label="Confirm Password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
            <AlertMessage type="error" message={error} />
            <button type="submit" className="btn btn--primary btn--lg btn--full" disabled={submitting}>
              {submitting ? 'Saving…' : 'Update Password'}
            </button>
          </form>

          <div className="m-section"><span>Sessions</span></div>
          <div className="m-caption m-caption--first m-gap">
            Logs out this and all other devices. You'll need to sign in again.
          </div>
          <button type="button" className={`btn btn--danger ${logoutArmed ? 'is-armed' : ''}`} onClick={handleLogoutAll}>
            {logoutArmed ? 'Tap Again to Confirm' : 'Log Out All Devices'}
          </button>
          </section>
        </div>
      )}

    </PageLayout>
  );
}
