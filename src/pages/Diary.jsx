import React, { useState, useEffect } from 'react';
import { useOnSaved } from '../components/useOnSaved';
import PageLayout from '../components/PageLayout';
import { useToast } from '../components/Toast';
import { PageSkeleton } from '../components/Skeleton';
import { api } from '../api.js';
import DiaryView from './DiaryView';
import PageFailed from '../components/PageFailed';
import { restoredBalance, withSaved } from '../utils/purchase';
import { formatEUR, formatUSD } from '../utils/format';

// Diary is the pure history view: every purchase and every bank movement.
// All manual entry lives in the Add Movement page (/add).
export default function Diary() {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [assets, setAssets] = useState([]);
  const [cashPositions, setCashPositions] = useState([]);
  const [bankEntries, setBankEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [userData, purchasesData, assetsData, cashData, entriesData] = await Promise.all([
        api.getMe(), api.getPurchases(), api.getAssets(),
        api.getCashPositions().catch(() => null),
        api.getBankEntries().catch(() => null),
      ]);
      setUser(userData);
      setPurchases(purchasesData);
      setAssets(assetsData);
      setCashPositions(prev => cashData ?? prev);
      setBankEntries(prev => entriesData ?? prev);
    } catch (err) { /* page shows failed state below */ }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchData(); }, []);
  useOnSaved(fetchData);

  const handleDelete = async (id) => {
    try {
      const p = purchases.find(x => x.id === id);
      await api.deletePurchase(id);
      setPurchases(prev => prev.filter(x => x.id !== id));
      // Restore dry powder if this purchase was funded from a broker (reverses the deduction).
      if (p && p.funded_from && p.funded_amount) {
        // Read the balance now, not the one from when the page opened: it may have changed elsewhere.
        const fresh = await api.getCashPositions().catch(() => null);
        const pos = (fresh || cashPositions).find(x => x.id === p.funded_from);
        const cur = (pos?.currency || 'EUR').toUpperCase();
        if (pos || !fresh) {
          try {
            if (!fresh) throw new Error('Balance not read');
            const saved = await api.updateCashPosition(pos.id, pos.label, restoredBalance(pos, p.funded_amount), cur, '', 'purchase');
            setCashPositions(withSaved(fresh, saved));
            toast(`Purchase deleted · restored to ${pos.label}`, 'success');
          } catch (e) {
            // The purchase is gone, so the user has to know the broker still shows the old balance.
            const back = pos ? (cur === 'USD' ? formatUSD : formatEUR)(p.funded_amount) : Number(p.funded_amount).toFixed(2);
            toast(`Purchase deleted, but ${pos?.label || 'its broker'} wasn’t updated. Add ${back} back by hand.`, 'error');
          }
        } else {
          toast('Purchase deleted. Its broker is no longer in the list, so there was nothing to restore.', 'success');
        }
      } else {
        toast('Purchase deleted', 'success');
      }
    } catch (err) { toast(err.message, 'error'); }
  };

  const handleEdit = async (p, v) => {
    // Keep the stored USD/EUR rate of the purchase so editing never zeroes price_usd.
    const usd = p.price_usd && p.price_eur ? v.price * (p.price_usd / p.price_eur) : null;
    const updated = await api.updatePurchase(p.id, v.date, p.asset, v.amount, v.price, v.notes, usd, v.quantity);
    setPurchases(prev => prev.map(x => x.id === p.id ? { ...x, ...updated } : x));
    toast('Purchase updated', 'success');
  };

  const handleBankEntryDelete = async (id) => {
    try {
      await api.deleteBankEntry(id);
      setBankEntries(prev => prev.filter(en => en.id !== id));
      toast('Movement deleted', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  if (loading) return <PageLayout title="Diary" username="" size="md"><PageSkeleton rows={6} /></PageLayout>;
  if (!user) return <PageFailed title="Diary" size="md" onRetry={() => { setLoading(true); fetchData(); }} />;

  return (
    <PageLayout title="Diary" username={user.username} size="md">
      <DiaryView purchases={purchases} assets={assets} bankEntries={bankEntries} cashPositions={cashPositions}
        onDeletePurchase={handleDelete} onEditPurchase={handleEdit} onDeleteBankEntry={handleBankEntryDelete} />
    </PageLayout>
  );
}
