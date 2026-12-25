// Reading a number typed by hand in a text field, where both "1250.50" and "1250,50" happen.
// NaN when it is not clearly one number: refusing it is better than saving another amount.
export function parseAmount(text) {
  let s = String(text ?? '').trim();
  if (/^\d{1,3}(\s\d{3})+([.,]\d+)?$/.test(s)) s = s.replace(/\s/g, '');   // 10 000,50
  // Plain, the way the app writes numbers itself (a tiny quantity comes out as 1e-8).
  if (/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return Number(s);
  // With thousands: the last separator is the decimal one.
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(s)) return Number(s.replace(/,/g, ''));
  if (/^\d{1,3}(\.\d{3}){2,}$/.test(s) || /^\d{1,3}(,\d{3}){2,}$/.test(s)) return Number(s.replace(/[.,]/g, ''));
  // "1,234" can be 1234 or 1.234: ask again. "0,123" and "12,5" are clear.
  if (/^\d*,\d+$/.test(s) && !/^[1-9]\d{0,2},\d{3}$/.test(s)) return Number(s.replace(',', '.'));
  return NaN;
}

// The same for money, which has two decimals: "1.234" is far more likely 1234 than 1.23. Ask again.
export const parseMoney = (text) => (/^[1-9]\d{0,2}\.\d{3}$/.test(String(text ?? '').trim()) ? NaN : parseAmount(text));

// Price of one unit, as text for a form: cents from 1 up, six significant digits below 1
// (two decimals would turn a token at 0.0664 into 0.07, and one at 0.00001 into 0).
export function unitPriceText(amount, quantity) {
  const p = amount / quantity;
  if (!(p > 0) || !Number.isFinite(p)) return '';
  if (p >= 1) return String(Math.round(p * 100) / 100);
  return p.toFixed(Math.min(20, 5 - Math.floor(Math.log10(p)))).replace(/0+$/, '');
}
