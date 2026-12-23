// The user's banks and brokers: links only, Wealth never sees a credential.
// They are saved in the database ([{ id, name, kind, url, owner }]) and edited from the Accounts sheet.
// Balances and movements are tied to an account by its name (see accountFor).
import { CATALOG } from './accountCatalog.js';

// What shows until the saved list arrives, or if it cannot be loaded.
export const DEFAULT_ACCOUNTS = [
  { name: 'Mercury', kind: 'bank', url: 'https://app.mercury.com/login', owner: 'Scaling Catalyst' },
  { name: 'Relay', kind: 'bank', url: 'https://app.relayfi.com/login', owner: 'Scaling Catalyst' },
  { name: 'DeGiro', kind: 'broker', url: 'https://www.degiro.com/', owner: 'Personal' },
  { name: 'Bybit', kind: 'broker', url: 'https://www.bybit.com/en/login', owner: 'Personal' },
];

let accounts = DEFAULT_ACCOUNTS;
const listeners = new Set();
export const getAccountList = () => accounts;
export const setAccountList = (list) => { accounts = Array.isArray(list) ? list : DEFAULT_ACCOUNTS; listeners.forEach(fn => fn()); };
export const onAccountList = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// --- Matching a free label ("Mercury Checking ••1234", "Degiro") to a name ---

const words = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const sameName = (a, b) => words(a) === words(b);

// Whole words only, so "ING" is not found inside "Savings". The longest name wins, so
// "Revolut Business" is not taken for "Revolut". A label that is the start of one name
// ("Trade" for "Trade Republic") counts too, when nothing better matches and it is not a generic word.
const GENERIC = ['banca', 'banco', 'bank', 'crypto'];
function matchName(label, list) {
  const text = words(label);
  if (!text) return null;
  const inside = list.filter(it => ` ${text} `.includes(` ${words(it.name)} `))
    .sort((a, b) => words(b.name).length - words(a.name).length);
  if (inside.length) return inside[0];
  return (text.length >= 3 && !GENERIC.includes(text) && list.find(it => words(it.name).startsWith(`${text} `))) || null;
}

export const accountFor = (label) => matchName(label, accounts);     // one of the user's accounts
export const knownFor = (label) => matchName(label, CATALOG);        // a bank or broker Wealth knows
export const ownerOf = (label) => accountFor(label)?.owner || null;

// --- Links and logos ---

// A link as typed or pasted, made https. '' stays '' (no link yet); null means it is not a web address.
export function cleanLink(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  if (/\s/.test(raw)) return null;
  const full = /^https?:\/\//i.test(raw) ? raw.replace(/^http:/i, 'https:') : `https://${raw}`;
  try {
    const u = new URL(full);
    if (u.protocol !== 'https:' || u.username || u.password || !/^[^.].*\.[a-z0-9-]{2,}$/i.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}

// "web.bunq.com" → "bunq.com", "online.bank.co.uk" → "bank.co.uk".
function baseDomain(host) {
  const parts = host.replace(/^www\./, '').split('.');
  const two = parts.length > 2 && parts[parts.length - 1].length === 2 && /^(co|com|org|net|gov|ac)$/.test(parts[parts.length - 2]);
  return parts.slice(two ? -3 : -2).join('.');
}

// The site an account belongs to: from its link, or from its name when there is no link yet.
export function siteOf(account) {
  const link = cleanLink(account?.url);
  if (!link) return knownFor(account?.name)?.domain || '';
  const host = new URL(link).hostname;
  return CATALOG.find(c => new URL(c.url).hostname === host)?.domain || baseDomain(host);
}

// The site's icon. If it does not load, the avatar falls back to initials.
export const logoUrl = (domain) => (domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64` : null);

// The logo of whoever a label names: the user's own account first, then the ones Wealth knows.
export function accountLogo(label) {
  const mine = accountFor(label);
  return logoUrl(mine ? siteOf(mine) : knownFor(label)?.domain);
}

// --- The add form ---

// Up to `limit` known names for what is being typed (the common ones before typing), without
// those already in the list. None once the name is complete: there is nothing left to suggest.
export function suggest(query, { kind = null, limit = 4 } = {}) {
  const q = words(query);
  if (q && CATALOG.some(c => words(c.name) === q)) return [];
  const free = CATALOG.filter(c => (!kind || c.kind === kind) && !accounts.some(a => sameName(a.name, c.name)));
  if (!q) return free.slice(0, limit);
  return free.filter(c => ` ${words(c.name)}`.includes(` ${q}`)).slice(0, limit);   // a word starts with it
}

// The link the form shows: what was typed, or (untouched, null) the login page of a known name.
export const linkFor = (name, typed) => typed ?? CATALOG.find(c => sameName(c.name, name))?.url ?? '';

// --- What the Accounts sheet lists ---

// One figure for some balances ([{ currency, balance }]). Null when there are none, when they are
// in different currencies (no single honest total), or in one the app cannot format.
export function totalOf(balances) {
  if (!balances.length) return null;
  const currency = (balances[0].currency || 'EUR').toUpperCase();
  if (currency !== 'EUR' && currency !== 'USD') return null;
  if (balances.some(b => (b.currency || 'EUR').toUpperCase() !== currency)) return null;
  return { amount: Math.round(balances.reduce((s, b) => s + (Number(b.balance) || 0), 0) * 100) / 100, currency };
}

// The saved accounts plus the banks and brokers that already hold money in Wealth but were never
// saved as accounts (no id): a known one comes with its link, the others wait for one.
export function accountRows(external = [], dry = []) {
  const rows = accounts.map(a => ({ ...a, balances: [] }));
  const saved = new Map(accounts.map((a, i) => [a, rows[i]]));
  const rowFor = (label, kind) => {
    const mine = saved.get(accountFor(label));
    if (mine) return mine;
    const known = knownFor(label);
    const name = known?.name || String(label || '').trim();
    let row = rows.find(r => sameName(r.name, name));
    if (!row) { row = { name, kind, url: known?.url || '', owner: '', balances: [] }; rows.push(row); }
    return row;
  };
  for (const b of external || []) if (words(b.name)) rowFor(b.name, 'bank').balances.push(b);
  for (const p of dry || []) if (words(p.label)) rowFor(p.label, 'broker');   // uninvested cash is not the account's total
  return rows.map(({ balances, ...r }) => ({ ...r, site: siteOf(r), balance: totalOf(balances) }));
}

// --- Choices in Add Movement ---

// Banks whose movements arrive by themselves: adding them by hand too would count the money twice.
const SYNCED = ['mercury'];

// Bank names to choose from: those with movements, then the saved banks not among them yet.
export function bankChoices(ledgerNames) {
  const names = [...new Set(ledgerNames)];
  for (const a of accounts) {
    if (a.kind !== 'bank' || SYNCED.some(s => ` ${words(a.name)} `.includes(` ${s} `))) continue;
    if (!names.some(n => accountFor(n) === a)) names.push(a.name);
  }
  return names;
}

// Saved brokers with no dry powder yet.
export const brokersWithout = (labels) =>
  accounts.filter(a => a.kind === 'broker' && !labels.some(l => accountFor(l) === a));
