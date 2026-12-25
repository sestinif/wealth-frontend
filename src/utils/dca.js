// The DCA page works in one currency at a time: dollars for crypto, euros for the rest.
// `holding` is the asset in the summary, `price` its { eur, usd }, `rate` dollars per euro.
// An average known only in euros is converted; with no rate to do it, the whole page stays in euros.
// Read as dollars, €3,000 against a $3,360 market looked like +12% with the price where it was.
export function dcaBasis(crypto, holding, price, rate) {
  const avgEur = holding?.avg_price || 0;
  const avgUsd = holding?.avg_price_usd || (rate ? avgEur * rate : 0);
  if (!crypto || (avgEur > 0 && !avgUsd)) return { ccy: 'EUR', avg: avgEur, price: price?.eur || 0 };
  return { ccy: 'USD', avg: avgUsd, price: price?.usd || 0 };
}
