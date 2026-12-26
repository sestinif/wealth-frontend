import React from 'react';
import { formatEUR, formatUSD } from '../utils/format';
import { isDollars } from '../utils/networth';

// An amount in the currency it is held in. Wealth counts in euro, so dollars also say so in
// words: "$2,400.00 USD" can't be taken for euro in a column of euro.
// `lead` is a sign put in front ("+" or "−"); `text` replaces the formatted figure (a price).
export default function OwnMoney({ value, currency, lead = '', text }) {
  const usd = isDollars(currency);
  return <span className="m-own">{lead}{text ?? (usd ? formatUSD : formatEUR)(Number(value) || 0)}{usd && <span className="m-ccy">USD</span>}</span>;
}
