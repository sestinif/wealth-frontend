// Banks and brokers Wealth knows by name: typing "bunq" is enough to get its login page and logo.
// Not the user's accounts (those are saved in the database): only what fills the form for them.
// `domain` is the site whose icon is the logo. The first ones are offered before typing.
// One not listed here works too: its link is pasted by hand and the logo comes from that site.
const bank = (name, url, domain) => ({ name, kind: 'bank', url, domain });
const broker = (name, url, domain) => ({ name, kind: 'broker', url, domain });

export const CATALOG = [
  bank('bunq', 'https://web.bunq.com/', 'bunq.com'),
  broker('OKX', 'https://www.okx.com/account/login', 'okx.com'),
  bank('Revolut', 'https://app.revolut.com/', 'revolut.com'),
  broker('Trade Republic', 'https://app.traderepublic.com/', 'traderepublic.com'),
  bank('Wise', 'https://wise.com/login', 'wise.com'),
  broker('Binance', 'https://accounts.binance.com/login', 'binance.com'),
  bank('N26', 'https://app.n26.com/', 'n26.com'),
  broker('Interactive Brokers', 'https://www.interactivebrokers.ie/sso/Login', 'interactivebrokers.com'),

  bank('Mercury', 'https://app.mercury.com/login', 'mercury.com'),
  bank('Relay', 'https://app.relayfi.com/login', 'relayfi.com'),
  bank('Revolut Business', 'https://business.revolut.com/', 'revolut.com'),
  bank('Qonto', 'https://app.qonto.com/', 'qonto.com'),
  bank('PayPal', 'https://www.paypal.com/signin', 'paypal.com'),
  bank('Payoneer', 'https://login.payoneer.com/', 'payoneer.com'),
  bank('Airwallex', 'https://www.airwallex.com/app/login', 'airwallex.com'),
  bank('Intesa Sanpaolo', 'https://www.intesasanpaolo.com/', 'intesasanpaolo.com'),
  bank('UniCredit', 'https://www.unicredit.it/', 'unicredit.it'),
  bank('Fineco', 'https://finecobank.com/', 'finecobank.com'),
  bank('ING', 'https://www.ing.it/', 'ing.it'),
  bank('BBVA', 'https://www.bbva.it/', 'bbva.it'),
  bank('Banca Sella', 'https://www.sella.it/', 'sella.it'),
  bank('Banca Mediolanum', 'https://www.bancamediolanum.it/', 'bancamediolanum.it'),
  bank('Banco BPM', 'https://www.bancobpm.it/', 'bancobpm.it'),
  bank('BPER', 'https://www.bper.it/', 'bper.it'),
  bank('Poste Italiane', 'https://www.poste.it/', 'poste.it'),
  bank('Hype', 'https://www.hype.it/', 'hype.it'),
  bank('Widiba', 'https://www.widiba.it/', 'widiba.it'),
  bank('Credem', 'https://www.credem.it/', 'credem.it'),
  bank('Crédit Agricole', 'https://www.credit-agricole.it/', 'credit-agricole.it'),
  bank('Mediobanca Premier', 'https://www.mediobancapremier.com/', 'mediobancapremier.com'),

  broker('DeGiro', 'https://www.degiro.com/', 'degiro.com'),
  broker('Bybit', 'https://www.bybit.com/en/login', 'bybit.com'),
  broker('Kraken', 'https://www.kraken.com/sign-in', 'kraken.com'),
  broker('Coinbase', 'https://login.coinbase.com/', 'coinbase.com'),
  broker('Scalable Capital', 'https://it.scalable.capital/', 'scalable.capital'),
  broker('eToro', 'https://www.etoro.com/login', 'etoro.com'),
  broker('Trading 212', 'https://app.trading212.com/', 'trading212.com'),
  broker('Directa', 'https://www.directa.it/', 'directa.it'),
  broker('XTB', 'https://www.xtb.com/it', 'xtb.com'),
  broker('Saxo', 'https://www.home.saxo/', 'home.saxo'),
  broker('Bitget', 'https://www.bitget.com/login', 'bitget.com'),
  broker('KuCoin', 'https://www.kucoin.com/ucenter/signin', 'kucoin.com'),
  broker('Bitpanda', 'https://web.bitpanda.com/', 'bitpanda.com'),
  broker('Crypto.com', 'https://crypto.com/', 'crypto.com'),
  broker('Hyperliquid', 'https://app.hyperliquid.xyz/', 'hyperliquid.xyz'),
];
