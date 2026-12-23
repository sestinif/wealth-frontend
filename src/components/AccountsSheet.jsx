import React, { useEffect, useState } from 'react';
import DetailSheet from './DetailSheet';
import AccountFields from './AccountFields';
import Avatar from './Avatar';
import Field from './Field';
import Icon from './Icon';
import Pick from './Pick';
import Segmented from './Segmented';
import { useToast } from './Toast';
import { useAccounts, refreshAccounts } from './useAccounts';
import { api } from '../api.js';
import { accountRows, cleanLink, linkFor, logoUrl, siteOf } from '../utils/accounts';
import { formatEUR, formatUSD } from '../utils/format';
import { noAutofill } from '../utils/noAutofill';

const GROUPS = [{ kind: 'bank', label: 'Banks' }, { kind: 'broker', label: 'Brokers' }];
const BLANK = { id: null, name: '', kind: 'bank', link: null, owner: 'Personal' };

// Banks and brokers, one tap from any page. Each row opens the provider's own login page in
// a new tab; where Wealth already tracks a balance, it shows it. Accounts are added, changed
// and removed here too.
export default function AccountsSheet({ open, onClose }) {
  const toast = useToast();
  const accounts = useAccounts();
  const [tracked, setTracked] = useState({ external: [], dry: [] });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);   // the account in the form; null = the list
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    setEditing(false); setDraft(null); setError('');
    let alive = true;
    refreshAccounts().catch(() => { /* the last list stays */ });
    api.getNetWorth()
      .then(nw => { if (alive) setTracked({ external: nw?.external_accounts || [], dry: nw?.dry_powder_positions || [] }); })
      .catch(() => { /* balances are a bonus: the links work without them */ });
    return () => { alive = false; };
  }, [open]);

  const change = (part) => { setError(''); setDraft(d => ({ ...d, ...part })); };
  const edit = (row) => { setError(''); setDraft({ id: row.id || null, name: row.name, kind: row.kind, link: row.url, owner: row.owner || 'Personal' }); };

  const save = async (e) => {
    e.preventDefault();
    const name = draft.name.trim();
    const url = cleanLink(linkFor(name, draft.link));
    if (!name) { setError('Enter a name'); return; }
    if (url === null) { setError('That link is not a web address. Try something like web.bunq.com'); return; }
    setSaving(true);
    try {
      await api.saveAccount({ id: draft.id, name, kind: draft.kind, url, owner: draft.owner.trim() });
      await refreshAccounts();
      toast(`${name} saved`, 'success');
      setDraft(null); setEditing(false);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    try {
      await api.deleteAccount(draft.id);
      await refreshAccounts();
      const still = accountRows(tracked.external, tracked.dry).some(r => !r.id && r.name.toLowerCase() === draft.name.trim().toLowerCase());
      toast(still ? `${draft.name} removed. It stays listed while it has a balance.` : `${draft.name} removed`, 'success');
      setDraft(null);
    } catch (err) { setError(err.message); }
  };

  if (draft) {
    const link = linkFor(draft.name, draft.link);
    const site = siteOf({ name: draft.name, url: link });
    const owners = [...new Set(['Personal', ...accounts.map(a => a.owner)].filter(Boolean))].slice(0, 3);
    return (
      <DetailSheet view="form" open={open} onClose={onClose} title={draft.name.trim() || 'New Account'} subtitle={site || 'Bank or Broker'}
        avatar={draft.name.trim() ? <Avatar src={logoUrl(site)} label={draft.name.trim()} /> : null}
        danger={draft.id ? { label: 'Remove Account', confirmLabel: 'Confirm Remove', onConfirm: remove } : undefined}>
        <form className="m-form" onSubmit={save}>
          <AccountFields name={draft.name} onName={name => change({ name })} onPick={k => change({ kind: k.kind })}
            link={draft.link} onLink={l => change({ link: l })} />
          <Field label="Type">
            <Segmented options={[{ key: 'bank', label: 'Bank' }, { key: 'broker', label: 'Broker' }]} value={draft.kind} onChange={kind => change({ kind })} />
          </Field>
          <Field label="Belongs To" right={<Pick options={owners} value={draft.owner} onChange={owner => change({ owner })} />}>
            <input {...noAutofill('wealth-account-owner')} className="form-input" type="text" aria-label="Belongs To" maxLength={100} placeholder="Personal" value={draft.owner} onChange={e => change({ owner: e.target.value })} />
          </Field>
          {error && <p className="m-edit__err" role="alert">{error}</p>}
          <div className="m-edit__actions">
            <button type="button" className="m-sheet__edit" onClick={() => setDraft(null)}>Cancel</button>
            <button type="submit" className="m-sheet__save" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      </DetailSheet>
    );
  }

  const rows = accountRows(tracked.external, tracked.dry);
  return (
    <DetailSheet view="list" open={open} onClose={onClose} title="Accounts" subtitle="Banks and Brokers">
      {GROUPS.map((group, i) => {
        const items = rows.filter(r => r.kind === group.kind);
        if (!items.length && i > 0) return null;
        return (
          <section key={group.kind}>
            <div className="m-sheet__group">
              <span>{group.label}</span>
              {i === 0 && rows.length > 0 && (
                <button type="button" className="m-link" aria-pressed={editing} onClick={() => setEditing(v => !v)}>{editing ? 'Done' : 'Edit'}</button>
              )}
            </div>
            {items.map(item => {
              const inner = (icon) => (
                <>
                  <Avatar src={logoUrl(item.site)} label={item.name} />
                  <span className="m-acct__main">
                    <span className="m-acct__name">{item.name}</span>
                    <span className="m-acct__domain">{item.url ? [item.owner, item.site].filter(Boolean).join(' · ') : 'Add its link'}</span>
                  </span>
                  <span className="m-acct__bal">{item.balance ? (item.balance.currency === 'USD' ? formatUSD : formatEUR)(item.balance.amount) : ''}</span>
                  <span className="m-acct__go"><Icon name={icon} size={15} /></span>
                </>
              );
              return editing || !item.url
                ? <button key={item.name} type="button" className="m-acct" aria-label={`Edit ${item.name}`} onClick={() => edit(item)}>{inner(editing ? 'dots' : 'plus')}</button>
                : <a key={item.name} className="m-acct" href={item.url} target="_blank" rel="noopener noreferrer">{inner('external')}</a>;
            })}
          </section>
        );
      })}
      <button type="button" className="m-sheet__save" onClick={() => { setError(''); setDraft(BLANK); }}>Add Account</button>
    </DetailSheet>
  );
}
