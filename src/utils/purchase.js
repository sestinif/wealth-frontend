// The money maths of recording a purchase, free of the page so it can be tested.

const cents = (n) => Number(Number(n).toFixed(2));

// Buying from a broker's "dry powder": how much to take out, in the broker's
// own currency, and what is left. `rate` is dollars per euro. A purchase bigger
// than the balance empties it and records only the part actually taken, so
// deleting the purchase later gives back exactly that and no more.
export function planFunding(position, amountEur, rate) {
  if (!position) return null;
  const currency = (position.currency || 'EUR').toUpperCase();
  // Taking €100 as $100 would leave the broker wrong, and the page saves right after this.
  if (currency === 'USD' && !rate) throw new Error(`No exchange rate right now, so the dollars to take from ${position.label} can’t be worked out. Try again in a minute.`);
  const deduction = currency === 'USD' ? amountEur * rate : amountEur;
  const oldBalance = Number(position.amount_eur) || 0;
  const newBalance = Math.max(0, oldBalance - deduction);
  return {
    fundFrom: position.id,
    deducted: cents(oldBalance - newBalance),
    newBalance: cents(newBalance),
    currency,
  };
}

// The balance after a funded purchase is deleted: what was taken goes back.
export function restoredBalance(position, fundedAmount) {
  return cents((Number(position?.amount_eur) || 0) + Number(fundedAmount));
}

// The balance after adding money to a broker or taking it out. Below zero when there is not enough.
export function movedBalance(position, amount, direction) {
  return cents((Number(position?.amount_eur) || 0) + (direction === 'out' ? -amount : amount));
}

// A list with a row the server just saved: in its place when it was there, else on top.
export const withSaved = (list, row) =>
  (list.some(x => x.id === row.id) ? list.map(x => (x.id === row.id ? { ...x, ...row } : x)) : [row, ...list]);

export const LOOKING_UP = 'Still looking up the price. Try again in a moment.';

// Why a purchase cannot be saved yet, or '' when it can. While a price is being looked up, the
// one in the field still belongs to the asset or the moment chosen before: only a typed one counts.
export function purchaseProblem({ qty, wholeOnly, lookingUp, priceTyped, lookupError, priceEur, amountEur, date, asset }) {
  if (!(parseFloat(qty) > 0)) return 'Enter the quantity you received';
  if (wholeOnly && !Number.isInteger(Number(qty))) return 'Shares are whole numbers. Enter how many you bought, without decimals.';
  if (lookingUp && !priceTyped) return LOOKING_UP;
  if (!priceEur) return lookupError || 'Market price not available for that time';
  if (!date || !asset || !amountEur) return 'Fill in all fields';
  if (!(parseFloat(amountEur) > 0)) return 'Amount must be greater than zero';
  if (!(parseFloat(priceEur) > 0)) return 'Price must be greater than zero';
  return '';
}

// Quick Buy: amount and quantity follow each other through the price. The one typed last stays
// as it is, the other is worked out, so they always match the price and the asset on screen.
export function linkedAmounts({ lastEdited, amount, qty, price }) {
  const p = parseFloat(price);
  if (lastEdited === 'qty') {
    const q = parseFloat(qty);
    return { qty, amount: q > 0 && p > 0 ? (q * p).toFixed(2) : '' };
  }
  const a = parseFloat(amount);
  return { amount, qty: a > 0 && p > 0 ? (a / p).toFixed(8) : '' };
}

// The request body for a new purchase. `quantity` rides along only when the
// user typed an exact one (the amount of coin received, say): the server then
// keeps it as it is instead of recomputing amount / price, which drifts because
// the amount is rounded to cents.
export function purchaseBody({
  date, asset, amountEur, priceEur, priceUsd = 0, notes = '',
  fundedFrom = null, fundedAmount = 0, quantity = null,
}) {
  const body = {
    date, asset,
    amount_eur: amountEur, price_eur: priceEur, price_usd: priceUsd,
    notes, funded_from: fundedFrom, funded_amount: fundedAmount,
  };
  if (Number.isFinite(quantity) && quantity > 0) body.quantity = quantity;
  return body;
}
