import React from 'react';

// Period switch. `wide` spreads the choices over the full width (phones).
export default function Periods({ options, value, onChange, label = 'Period', wide = false }) {
  return (
    <div className={`m-periods ${wide ? 'm-periods--wide' : ''}`} role="group" aria-label={label}>
      {options.map(k => (
        <button key={k} type="button" aria-pressed={value === k}
          className={`m-periods__btn ${value === k ? 'is-active' : ''}`} onClick={() => onChange(k)}>{k}</button>
      ))}
    </div>
  );
}
