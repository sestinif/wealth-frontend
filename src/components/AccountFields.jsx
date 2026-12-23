import React from 'react';
import Avatar from './Avatar';
import Field from './Field';
import Icon from './Icon';
import { logoUrl, linkFor, suggest } from '../utils/accounts';
import { noAutofill } from '../utils/noAutofill';

// Name and link of a bank or broker. Typing the name offers the ones Wealth knows; a known
// name fills the link by itself. `link` is null until it is typed by hand.
export default function AccountFields({ kind = null, name, onName, onPick, link, onLink }) {
  const pick = (known) => { onName(known.name); onLink(null); if (onPick) onPick(known); };
  const options = suggest(name, { kind });
  const what = kind === 'broker' ? 'Broker Name' : kind === 'bank' ? 'Bank Name' : 'Name';

  return (
    <>
      <Field label={what}>
        <input {...noAutofill('wealth-account-name')} className="form-input" type="text" aria-label={what} autoCapitalize="words" autoCorrect="off"
          placeholder={kind === 'broker' ? 'OKX' : 'bunq'} maxLength={100} value={name} onChange={e => onName(e.target.value)} />
        {options.length > 0 && (
          <div className="m-suggest">
            {options.map(o => (
              <button key={o.name} type="button" className="m-acct" onClick={() => pick(o)}>
                <Avatar src={logoUrl(o.domain)} label={o.name} />
                <span className="m-acct__main">
                  <span className="m-acct__name">{o.name}</span>
                  <span className="m-acct__domain">{o.domain}</span>
                </span>
                <span />
                <span className="m-acct__go"><Icon name="plus" size={15} /></span>
              </button>
            ))}
          </div>
        )}
      </Field>
      <Field label="Login Link" hint="The logo comes from this site. Wealth never asks for your password.">
        <input {...noAutofill('wealth-account-link')} className="form-input" type="text" inputMode="url" aria-label="Login Link" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          placeholder="web.bunq.com" maxLength={500} value={linkFor(name, link)} onChange={e => onLink(e.target.value)} />
      </Field>
    </>
  );
}
