import React from 'react';

// One ledger line. Desktop: date · avatar · name+detail · columns · amount.
// Phone: avatar · name+short detail · amount with the date under it.
// `cols` (quantity, price) line up under their heading, so rows compare at a glance.
// Without onClick it is a plain row. Without a date the date column is dropped.
export default function LedgerRow({ date, avatar, title, sub, subShort, cols, amount, tone = '', onClick, selected }) {
  const Tag = onClick ? 'button' : 'div';
  const cls = ['m-row', onClick ? '' : 'm-row--static', date ? '' : 'm-row--nodate', cols ? 'm-row--cols' : '', selected ? 'is-selected' : ''];
  return (
    <Tag className={cls.filter(Boolean).join(' ')} {...(onClick ? { type: 'button', onClick } : {})}>
      <span className="m-row__date">{date}</span>
      {avatar}
      <span className="m-row__main">
        <span className="m-row__title" title={typeof title === 'string' ? title : undefined}>{title}</span>
        <span className="m-row__sub m-row__sub--full">{sub}</span>
        <span className="m-row__sub m-row__sub--short">{subShort ?? sub}</span>
      </span>
      {cols && cols.map((c, i) => <span className="m-row__col" key={i}>{c}</span>)}
      <span className="m-row__amt">
        <span className={`m-row__amount ${tone ? `m-row__amount--${tone}` : ''}`}>{amount}</span>
        <span className="m-row__date-m">{date}</span>
      </span>
    </Tag>
  );
}
