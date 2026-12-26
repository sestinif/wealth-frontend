import React from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';

// Page title on the left, what the page offers on the right. On phones the title is in the top
// bar, so this row shows only when it has something to offer.
export default function PageHead({ title, action, children }) {
  const side = !!(children || action);
  return (
    <div className={`m-head ${side ? '' : 'm-head--bare'} ${action ? 'm-head--act' : ''}`}>
      <h1 className="m-head__title">{title}</h1>
      {side && (
        <div className="m-head__side">
          {children}
          {action && <Link to={action.to} className="btn btn--ghost m-head__cta" aria-label={action.label}><Icon name="plus" size={15} /><span>{action.label.split(' ')[0]}<span className="m-wide">{action.label.slice(action.label.indexOf(' '))}</span></span></Link>}
        </div>
      )}
    </div>
  );
}
