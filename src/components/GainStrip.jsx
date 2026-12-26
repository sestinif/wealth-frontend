import React from 'react';
import Money from './Money';
import { pctText } from '../utils/format';

// What went in, what it is worth now, and the difference: one line of reasoning instead of
// separate tiles. The bar shows it to scale (green is the gain, red what was lost).
export default function GainStrip({ invested, value, pnl, pct, currency = 'EUR', note }) {
  const up = pnl >= 0;
  const none = !(invested > 0) && !(value > 0);   // nothing yet is neither a gain nor a loss
  const whole = Math.max(invested, value);
  const base = whole > 0 ? (Math.min(invested, value) / whole) * 100 : 0;
  return (
    <div className="g-strip">
      <div className="g-strip__figs">
        <div className="g-strip__fig">
          <div className="m-label">Invested</div>
          <div className="g-fig"><Money value={invested} currency={currency} /></div>
        </div>
        <div className="g-strip__fig">
          <div className="m-label">Worth Now{note && <span className="m-wide"> · {note}</span>}</div>
          <div className="g-fig"><Money value={value} currency={currency} /></div>
        </div>
        <div className="g-strip__fig g-strip__fig--gain">
          <div className="m-label">Profit</div>
          <div className={`g-fig ${none ? '' : up ? 'm-up' : 'm-down'}`}><Money value={pnl} currency={currency} sign /> <span className="g-fig__pct">{pctText(pct)}</span></div>
        </div>
      </div>
      <div className="g-bar" aria-hidden="true">
        {whole > 0 && <span className="g-bar__base" style={{ width: `${base}%` }} />}
        {whole > 0 && base < 100 && <span className={up ? 'g-bar__up' : 'g-bar__down'} style={{ width: `${100 - base}%` }} />}
      </div>
    </div>
  );
}
