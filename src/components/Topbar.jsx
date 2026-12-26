import React from 'react';
import Icon from './Icon';

// Phone only: menu, where you are, banks and brokers. On a computer all of it is in the sidebar.
export default function Topbar({ title, onMenu, onAccounts }) {
  return (
    <div className="topbar">
      <button type="button" className="m-topbtn" onClick={onMenu} aria-label="Menu"><Icon name="menu" size={20} /></button>
      <div className="topbar__title" aria-hidden="true">{title}</div>
      <button type="button" className="m-topbtn" onClick={onAccounts} aria-label="Accounts" title="Banks and Brokers"><Icon name="bank" size={20} /></button>
    </div>
  );
}
