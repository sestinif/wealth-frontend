import React, { useState, useEffect, useRef } from 'react';
import PageLayout from '../components/PageLayout';
import { DashboardSkeleton } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import { api } from '../api.js';
import { useOnSaved } from '../components/useOnSaved';
import { getDisplayName } from '../utils/user';
import { computeNetWorth, bankCheck } from '../utils/networth';
import DashboardView, { greeting } from './DashboardView';
import PageFailed from '../components/PageFailed';

const BANKS_KEY = 'wealth_banks_seen';
// The connected banks missing from this answer that were there before (kept per browser).
const missingBanks = (nw) => {
  try {
    const { seen, missing } = bankCheck(JSON.parse(localStorage.getItem(BANKS_KEY)), nw);
    localStorage.setItem(BANKS_KEY, JSON.stringify(seen));
    return missing;
  } catch { return []; }
};

export default function Dashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [networth, setNetworth] = useState(null);
  const [cashPositions, setCashPositions] = useState([]);
  const [history, setHistory] = useState([]);
  const snapshotDone = useRef(false);
  const asked = useRef(0), shown = useRef(0);   // which reading was asked last, and which one is on screen
  const [user, setUser] = useState(null);
  const [assets, setAssets] = useState([]);
  const [marketInfo, setMarketInfo] = useState({});
  const [loading, setLoading] = useState(true);
  const [cacheAge, setCacheAge] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [silent, setSilent] = useState([]);   // connected banks that did not answer this time

  // True when the page now shows what the server has.
  const refresh = async () => {
    const turn = ++asked.current;
    try {
      const [d, u, a, s, nw, cp] = await Promise.all([
        api.getDashboard(), api.getMe(), api.getAssets(),
        api.getPricesStatus().catch(() => ({})),
        api.getNetWorth().catch(() => null),
        api.getCashPositions().catch(() => null),
      ]);
      // A slow answer asked before a change must not put the old state back over the new one.
      if (turn < shown.current) return true;
      shown.current = turn;
      // nw / cp are null when THIS round's request failed. Keep what the last good
      // round showed: replacing it dropped the bank balances (or the dry powder)
      // out of the total for a minute, and the number jumped down and back.
      setData(d); setUser(u); setAssets(a);
      setNetworth(prev => nw ?? prev);
      setCashPositions(prev => cp ?? prev);
      setCacheAge(s?.cache_age_seconds);
      const missing = nw ? missingBanks(nw) : [];
      if (nw) setSilent(missing);
      api.getMarketInfo().then(setMarketInfo).catch(() => {});
      api.getNetworthHistory().then(h => setHistory(h || [])).catch(() => {});

      // Record today's net-worth snapshot once per load (backend upserts per day).
      // Only when every part of the total arrived: with the bank balances or the
      // dry powder missing, the day was saved too low and the chart showed a dip.
      // Not marked done until it is saved, so the next refresh tries again.
      if (!snapshotDone.current && nw && cp) {
        try {
          // The bank did not answer: its money would be missing from the day, even with other banks there.
          if (missing.length) return true;
          const n = computeNetWorth({ summary: d.summary, assets: a, prices: d.prices || {}, networth: nw, cashPositions: cp });
          // Dollars with no exchange rate are not in the total: the day would be saved without them.
          if (n.usdLeft > 0) return true;
          // A held asset with no price counts as 0 and drags the day far too low (the Nov 15 dip).
          // Skip until every price is in; the next refresh tries again.
          const by = d.summary?.by_asset || {};
          if (Object.values(by).some(x => x.qty > 0 && !(x.value > 0))) return true;
          // Same for the bank: Mercury disconnected (or answering empty) while the last saved day
          // had a bank balance. Skip; the next refresh tries again.
          const lastSaved = ((await api.getNetworthHistory().catch(() => [])) || []).slice(-1)[0];
          if (lastSaved && lastSaved.cash > 0 && n.cash === 0) return true;
          await api.postNetworthSnapshot({ total: n.total, portfolio: n.portfolio, cash: n.cash, dry: n.dry });
          snapshotDone.current = true;
          api.getNetworthHistory().then(h => setHistory(h || [])).catch(() => {});
        } catch (e) { /* best-effort */ }
      }
      return true;
    } catch (err) { return false; }
  };

  const forceRefresh = async () => {
    setRefreshing(true);
    try {
      await api.refreshPrices();
      if (await refresh()) toast('Prices updated', 'success');
      else toast('The new prices are in, but this page could not load them. Try again.', 'error');
    }
    catch (err) { toast('Error: ' + err.message, 'error'); }
    finally { setRefreshing(false); }
  };

  useEffect(() => {
    const init = async () => { await refresh(); setLoading(false); };
    init();
    const iv = setInterval(refresh, 60000);
    return () => clearInterval(iv);
  }, []);
  useOnSaved(refresh);

  const handleToggleTracking = async (symbol, currentValue) => {
    try {
      await api.updateAssetTracking(symbol, !currentValue);
      if (await refresh()) toast(`${symbol} ${!currentValue ? 'included in totals' : 'excluded from totals'}`, 'success');
      else toast(`${symbol} is saved, but this page could not load the new totals. They follow in a minute.`, 'error');
    } catch (err) { toast('Error: ' + err.message, 'error'); }
  };

  if (loading) return <PageLayout title="Dashboard" username=""><DashboardSkeleton /></PageLayout>;
  if (!data || !user) return <PageFailed title="Dashboard" onRetry={() => { setLoading(true); refresh().finally(() => setLoading(false)); }} />;

  return (
    <PageLayout title="Dashboard" heading={greeting(getDisplayName(user.username))} username={user.username}>
      <DashboardView displayName={getDisplayName(user.username)} silentBanks={silent} data={data} assets={assets}
        networth={networth} cashPositions={cashPositions} history={history} marketInfo={marketInfo}
        cacheAge={cacheAge} refreshing={refreshing} onRefresh={forceRefresh} onToggleTracking={handleToggleTracking} />
    </PageLayout>
  );
}
