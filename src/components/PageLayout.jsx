import React, { useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import TabBar from './TabBar';
import AccountsSheet from './AccountsSheet';
import { getDisplayName } from '../utils/user';

// `heading` is what the phone's top bar says; it falls back to the page title.
export default function PageLayout({ title, heading, username, size = 'lg', children }) {
  const sizeClass = size === 'md' ? 'page-inner--md' : size === 'sm' ? 'page-inner--sm' : '';
  const [navOpen, setNavOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const display = getDisplayName(username);

  return (
    <div className="page-layout">
      <Sidebar username={display} open={navOpen} onClose={() => setNavOpen(false)} onAccounts={() => setAccountsOpen(true)} />
      {navOpen && <div className="nav-backdrop" onClick={() => setNavOpen(false)} />}
      <div className="page-content">
        <Topbar title={heading || title} onMenu={() => setNavOpen(true)} onAccounts={() => setAccountsOpen(true)} />
        <main className={`page-inner ${sizeClass}`}>{children}</main>
      </div>
      <TabBar />
      <AccountsSheet open={accountsOpen} onClose={() => setAccountsOpen(false)} />
    </div>
  );
}
