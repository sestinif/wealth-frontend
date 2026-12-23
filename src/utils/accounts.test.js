import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from './accountCatalog.js';
import {
  DEFAULT_ACCOUNTS, setAccountList, getAccountList, onAccountList, accountFor, knownFor, ownerOf, accountLogo, logoUrl,
  cleanLink, siteOf, suggest, linkFor, totalOf, accountRows, bankChoices, brokersWithout,
} from './accounts.js';

beforeEach(() => setAccountList(DEFAULT_ACCOUNTS));
const add = (...more) => setAccountList([...DEFAULT_ACCOUNTS, ...more]);

test('every known bank and broker has one name, a clean https link and a domain', () => {
  assert.equal(new Set(CATALOG.map(c => c.name.toLowerCase())).size, CATALOG.length);
  for (const c of CATALOG) {
    assert.equal(cleanLink(c.url), c.url, c.name);
    assert.ok(['bank', 'broker'].includes(c.kind) && c.domain, c.name);
    assert.equal(siteOf(c), c.domain, c.name);
    assert.equal(knownFor(c.name), c, c.name);
  }
});

test('labels match whole words, the longest name first', () => {
  assert.equal(accountFor('Mercury Checking ••1234').name, 'Mercury');
  assert.equal(accountFor('Degiro').name, 'DeGiro');
  assert.equal(knownFor('Savings'), null);            // not ING
  assert.equal(knownFor('Otherwise'), null);          // not Wise
  assert.equal(knownFor('Revolut Business USD').name, 'Revolut Business');
  assert.equal(knownFor('Revolut').name, 'Revolut');
  assert.equal(knownFor('Trade').name, 'Trade Republic');
  assert.equal(knownFor('Banca'), null);              // not Banca Sella
  assert.equal(accountFor('Re'), null);
  assert.equal(accountFor(''), null);
  assert.equal(accountFor(undefined), null);
});

test('a known name shows its logo even before it is saved', () => {
  assert.equal(accountLogo('Bunq'), logoUrl('bunq.com'));
  assert.equal(accountLogo('OKX'), logoUrl('okx.com'));
  assert.equal(accountLogo('Relay'), logoUrl('relayfi.com'));
  assert.equal(accountLogo('Bank of Nowhere'), null);
  assert.equal(accountLogo(''), null);
});

test('a saved account takes its logo from its own link', () => {
  add({ name: 'Nowhere', kind: 'bank', url: 'https://online.nowhere.co.uk/login' });
  assert.equal(accountLogo('Nowhere'), logoUrl('nowhere.co.uk'));
  assert.equal(siteOf({ name: 'x', url: 'https://web.bunq.com/login?a=1' }), 'bunq.com');
  assert.equal(siteOf({ name: 'Nowhere', url: '' }), '');
});

test('ownerOf says whose account it is, only for saved accounts', () => {
  assert.equal(ownerOf('Mercury Checking ••1234'), 'Scaling Catalyst');
  assert.equal(ownerOf('Degiro'), 'Personal');
  assert.equal(ownerOf('bunq'), null);
});

test('cleanLink accepts web addresses and nothing else', () => {
  assert.equal(cleanLink('web.bunq.com'), 'https://web.bunq.com/');
  assert.equal(cleanLink(' http://bank.it/login '), 'https://bank.it/login');
  assert.equal(cleanLink(''), '');
  for (const bad of ['javascript:alert(1)', 'bunq', 'https://bunq', 'my bank.com', 'https://me:pw@bank.it', 'data:text/html,x', '.com']) {
    assert.equal(cleanLink(bad), null, bad);
  }
});

test('suggest offers known names not already saved', () => {
  assert.deepEqual(suggest('bun').map(c => c.name), ['bunq']);
  assert.deepEqual(suggest('ok').map(c => c.name), ['OKX']);
  assert.deepEqual(suggest('merc'), []);                // saved already
  assert.deepEqual(suggest('BUNQ'), []);                // complete
  assert.equal(suggest('').length, 4);
  assert.ok(suggest('', { kind: 'broker' }).every(c => c.kind === 'broker'));
});

test('linkFor follows the name until the link is typed', () => {
  assert.equal(linkFor('Bunq', null), 'https://web.bunq.com/');
  assert.equal(linkFor('Bunq', ''), '');
  assert.equal(linkFor('Bunq', 'x.it'), 'x.it');
  assert.equal(linkFor('Nowhere', null), '');
});

test('totalOf gives a figure only when it is an honest one', () => {
  assert.deepEqual(totalOf([{ currency: 'USD', balance: 28000 }, { currency: 'usd', balance: 500.5 }]), { amount: 28500.5, currency: 'USD' });
  assert.equal(totalOf([{ currency: 'EUR', balance: 1 }, { currency: 'USD', balance: 1 }]), null);
  assert.equal(totalOf([{ currency: 'GBP', balance: 5 }]), null);
  assert.equal(totalOf([]), null);
});

test('accountRows adds the banks and brokers in use that were never saved', () => {
  const rows = accountRows(
    [{ name: 'Mercury Checking ••1', currency: 'USD', balance: 10 }, { name: 'Mercury Savings ••2', currency: 'USD', balance: 5 },
      { name: 'Bunq', currency: 'EUR', balance: 300 }, { name: 'Nowhere', currency: 'EUR', balance: 1 }],
    [{ label: 'Degiro', amount_eur: 250 }, { label: 'OKX', amount_eur: 80 }],
  );
  assert.deepEqual(rows.map(r => r.name), ['Mercury', 'Relay', 'DeGiro', 'Bybit', 'bunq', 'Nowhere', 'OKX']);
  const by = Object.fromEntries(rows.map(r => [r.name, r]));
  assert.deepEqual(by.Mercury.balance, { amount: 15, currency: 'USD' });
  assert.deepEqual([by.bunq.kind, by.bunq.url, by.bunq.balance.amount], ['bank', 'https://web.bunq.com/', 300]);
  assert.deepEqual([by.OKX.kind, by.OKX.site, by.OKX.balance], ['broker', 'okx.com', null]);
  assert.deepEqual([by.Nowhere.url, by.Nowhere.site], ['', '']);
  assert.equal(accountRows(null, undefined).length, 4);
});

test('bankChoices adds saved banks once, and never a synced one', () => {
  add({ name: 'bunq', kind: 'bank', url: '' }, { name: 'Wise', kind: 'bank', url: '' });
  assert.deepEqual(bankChoices(['Bunq', 'Bunq']), ['Bunq', 'Relay', 'Wise']);
});

test('brokersWithout leaves out the ones that already hold dry powder', () => {
  assert.deepEqual(brokersWithout(['Degiro']).map(a => a.name), ['Bybit']);
});

test('the list tells who is listening when it changes', () => {
  let calls = 0;
  const off = onAccountList(() => { calls++; });
  setAccountList([]);
  assert.deepEqual(getAccountList(), []);
  off(); setAccountList(null);
  assert.equal(calls, 1);
  assert.equal(getAccountList(), DEFAULT_ACCOUNTS);
});
