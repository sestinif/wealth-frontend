import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { removeToken } from '../api.js';
import { clearNote } from '../utils/session';
import BrandMark from './BrandMark';
import Icon from './Icon';
import NavIcon from './NavIcon';
import { openQuickBuy } from './openQuickBuy';

export const PAGES = [
  { path: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { path: '/diary', label: 'Diary', icon: 'diary' },
  { path: '/add', label: 'Add Movement', icon: 'add' },
  { path: '/reports', label: 'Reports', icon: 'reports' },
  { path: '/charts', label: 'Charts', icon: 'charts' },
  { path: '/dca', label: 'DCA', icon: 'dca' },
];

const isMac = typeof navigator !== 'undefined' && navigator.platform?.includes('Mac');
const openPalette = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));

// The frame of every page: the most frequent action on top, the pages, then what is used now and then.
export default function Sidebar({ username, open = false, onClose, onAccounts }) {
  const { pathname } = useLocation();
  const then = (fn) => () => { onClose?.(); fn(); };

  const handleLogout = () => {
    removeToken();
    clearNote();
    window.location.assign('/login');   // a fresh start: the app still holds the signed-in state
  };

  const item = ({ path, label, icon }) => (
    <Link key={path} to={path} onClick={onClose} aria-current={pathname === path ? 'page' : undefined}
      className={`nav-item ${pathname === path ? 'active' : ''}`}>
      <span className="nav-item__icon"><NavIcon name={icon} /></span>{label}
    </Link>
  );

  return (
    <div className={`sidebar ${open ? 'sidebar--open' : ''}`}>
      <div className="sidebar__brand"><BrandMark size={28} /><span className="sidebar__title">Wealth</span></div>

      <button type="button" className="btn btn--primary sidebar__buy" onClick={then(openQuickBuy)}>
        <Icon name="plus" size={16} />Quick Buy
      </button>

      <nav className="sidebar__nav" aria-label="Pages">{PAGES.map(item)}</nav>

      <div className="sidebar__more">
        <button type="button" className="nav-item" onClick={then(onAccounts)}>
          <span className="nav-item__icon"><Icon name="bank" size={20} /></span>Accounts
        </button>
        <button type="button" className="nav-item nav-item--find" onClick={openPalette}>
          <span className="nav-item__icon"><Icon name="search" size={20} /></span>Search
          <kbd className="nav-item__key">{isMac ? '⌘' : 'Ctrl+'}K</kbd>
        </button>
        {item({ path: '/settings', label: 'Settings', icon: 'settings' })}
        {/* Sibling app: a card with its own mark and the ↗, so it reads as another app in a new tab. */}
        <a className="applink" href="https://personals.scalingcatalyst.com/" target="_blank" rel="noopener noreferrer"
          title="Open Personals (personal expenses)" aria-label="Open Personals (personal expenses)">
          <svg className="applink__mark" width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
            <defs>
              <linearGradient id="applink-personals-p" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#FFD978" />
                <stop offset="1" stopColor="#FF9A1F" />
              </linearGradient>
            </defs>
            <rect width="32" height="32" rx="7.5" fill="#121212" />
            <rect x="0.9" y="0.9" width="30.2" height="30.2" rx="6.7" fill="none" stroke="#FFFFFF" strokeOpacity="0.30" strokeWidth="1.6" />
            <path transform="translate(-1 0)" fill="url(#applink-personals-p)" fillRule="evenodd" d="M9 6H18A7 7 0 0 1 18 20H14.5V26H9Z M14.5 10.4H18A2.6 2.6 0 0 1 18 15.6H14.5Z" />
          </svg>
          <span className="applink__name">Personals</span>
          <span className="applink__arrow"><Icon name="external" size={13} /></span>
        </a>
      </div>

      <div className="sidebar__footer">
        <span className="sidebar__user">{username}</span>
        <button type="button" className="sidebar__logout" onClick={handleLogout}>Log Out</button>
      </div>
    </div>
  );
}
