// Prices right after adding an asset. The server keeps the crypto prices for ten minutes as one
// batch, so a coin added since then is not in it: ask for new ones only when it is missing.
export async function pricesWith(api, asset) {
  const prices = await api.getPrices();
  if (asset?.asset_type !== 'crypto' || prices[asset.symbol]?.eur > 0) return prices;
  return api.refreshPrices().catch(() => prices);
}
