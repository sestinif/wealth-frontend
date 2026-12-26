import React from 'react';
import AssetBadge from './AssetBadge';
import { assetColor } from '../utils/marks';

// Every asset one tap away, with its logo. The chosen one is white and named in full underneath.
export default function AssetPicker({ assets, value, onChange, right, label = 'Asset', named = true }) {
  const current = assets.find(a => a.symbol === value);
  return (
    <div className="form-group">
      <div className="form-label"><span>{label}</span>{right}</div>
      <div className="fab-assets" role="group" aria-label={label}>
        {assets.map(a => (
          <button key={a.symbol} type="button" aria-pressed={value === a.symbol} title={a.name}
            className={`fab-asset-chip ${value === a.symbol ? 'active' : ''}`} onClick={() => onChange(a.symbol)}>
            <AssetBadge asset={a.symbol} color={assetColor(a)} />
          </button>
        ))}
      </div>
      {named && current?.name && <div className="form-hint">{current.name}</div>}
    </div>
  );
}
