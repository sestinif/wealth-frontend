import React from 'react';
import AssetBadge from './AssetBadge';
import { assetColor } from '../utils/marks';
import { formatPrice } from '../utils/format';

const pct = (v) => `${v >= 0 ? '+' : ''}${v}%`;
const tone = (v) => ((v || 0) >= 0 ? 'm-up' : 'm-down');
const cap = (v) => (v > 0 ? '$' + (v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : (v / 1e6).toFixed(0) + 'M') : '—');

// The market around your assets. A table on a computer; on a phone each asset is a small block,
// so nothing hides past the right edge.
export default function MarketOverview({ assets, prices, marketInfo }) {
  if (Object.keys(marketInfo).length === 0) return <div className="m-card m-muted">Loading data…</div>;
  return (
    <table className="data-table">
      <thead>
        <tr><th>Asset</th><th>Price</th><th>24h</th><th>7d</th><th>ATH</th><th>From ATH</th><th>Market Cap</th><th>Rank</th></tr>
      </thead>
      <tbody>
        {assets.map(asset => {
          const mi = marketInfo[asset.symbol];
          if (!mi) return null;
          const pi = prices[asset.symbol] || {};
          const isCrypto = asset.asset_type === 'crypto' || asset.asset_type === 'dex_token';
          return (
            <tr key={asset.symbol}>
              <td><AssetBadge asset={asset.symbol} color={assetColor(asset)} /></td>
              <td data-label="Price">{isCrypto ? formatPrice(pi.usd || 0, 'USD') : formatPrice(pi.eur || 0, 'EUR')}</td>
              <td data-label="24h" className={tone(mi.change_24h)}>{pct(mi.change_24h || 0)}</td>
              <td data-label="7d" className={tone(mi.change_7d)}>{mi.change_7d ? pct(mi.change_7d) : '—'}</td>
              <td data-label="ATH">{mi.ath_usd > 0 ? formatPrice(mi.ath_usd, 'USD') : mi.ath_eur > 0 ? formatPrice(mi.ath_eur, 'EUR') : '—'}</td>
              <td data-label="From ATH">{mi.ath_change_pct ? mi.ath_change_pct + '%' : '—'}</td>
              <td data-label="Market Cap">{cap(mi.market_cap_usd)}</td>
              <td data-label="Rank">{mi.rank > 0 ? '#' + mi.rank : '—'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
