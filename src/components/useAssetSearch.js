import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Search for an asset to add, as you type. Only the answer to what is written now may land:
// a slow one to an earlier word, or to another market, is dropped.
export function useAssetSearch(query, type, existing, delay) {
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (query.length < 2) { setResults([]); setSearching(false); return undefined; }
    let stale = false;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await api.searchAssets(query, type);
        if (!stale) setResults(found);
      } catch { if (!stale) { setResults([]); setFailed(true); } }
      finally { if (!stale) setSearching(false); }
    }, delay);
    return () => { stale = true; clearTimeout(t); };
  }, [query, type, delay]);

  const have = new Set(existing.map(a => a.symbol));
  return { results: results.filter(r => !have.has(r.symbol)), searching, failed };
}
