import React from 'react';
import Icon from './Icon';
import { formatDay, formatDayLong } from '../utils/format';

// The days a chart covers, always written on it. Tapping them changes the period of this chart
// only; the switch at the top of the page moves all of them together.
export default function RangePick({ options, value, onChange, from, to, label }) {
  const sameYear = from && to && from.slice(0, 4) === to.slice(0, 4);
  return (
    <span className="m-range">
      <span aria-hidden="true">{from && to ? `${sameYear ? formatDay(from) : formatDayLong(from)} – ${formatDayLong(to)}` : value}</span>
      <Icon name="chevron" size={13} />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(k => <option key={k} value={k}>{k}</option>)}
      </select>
    </span>
  );
}
