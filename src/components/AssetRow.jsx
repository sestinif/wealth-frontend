import React from 'react';
import Avatar from './Avatar';
import { formatQty, pctText } from '../utils/format';

// One asset in a table (Dashboard, Reports). On a computer: name, a middle column, value, profit,
// each with its small line under it. On a phone: two lines, name against value and quantity
// against profit, so a long name takes all the room the figure leaves.
// `middle` and `value` are [figure, small line]; `onClick` makes the row open something.
export default function AssetRow({ symbol, name, color, qty, decimals, middle, value, pnl, pnlText, pct, muted, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  const tone = pnl >= 0 ? 'm-up' : 'm-down';
  const amount = `${formatQty(qty, decimals)} ${symbol}`;
  const small = (text) => <span className="m-table__sub">{text || ' '}</span>;
  return (
    <Tag className={`m-table__row ${onClick ? '' : 'm-table__row--static'} ${muted ? 'is-muted' : ''}`} {...(onClick ? { type: 'button', onClick } : {})}>
      <span className="m-table__name">
        <Avatar asset={symbol} color={color} />
        <span className="m-row__main m-wide"><span className="m-row__title" title={name}>{name}</span>{small(amount)}</span>
      </span>
      <span className="m-wide">{middle[0]}{middle[1] != null && small(middle[1])}</span>
      <span className="m-wide m-table__value">{value[0]}{value[1] != null && small(value[1])}</span>
      <span className="m-wide"><span className={tone}>{pnlText}</span>{small(pctText(pct))}</span>
      <span className="m-duo">
        <span><span className="m-row__title" title={name}>{name}</span><span className="m-table__value">{value[0]}</span></span>
        <span className="m-table__sub"><span>{amount}</span><span className={tone}>{pnlText} · {pctText(pct)}</span></span>
      </span>
    </Tag>
  );
}
