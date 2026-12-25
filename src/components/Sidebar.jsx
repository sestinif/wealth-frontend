import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { removeToken } from '../api.js';
import { clearNote } from '../utils/session';
import BrandMark from './BrandMark';

export default function Sidebar({ username, open = false, onClose }) {
  const location = useLocation();
  const sections = [
    {
      label: 'Overview',
      items: [{ path: '/dashboard', label: 'Dashboard', icon: <DashboardIcon /> }],
    },
    {
      label: 'Add',
      items: [{ path: '/add', label: 'Add Movement', icon: <PlusIcon />, accent: true }],
    },
    {
      label: 'Track',
      items: [
        { path: '/diary', label: 'Diary', icon: <DiaryIcon /> },
        { path: '/dca', label: 'DCA', icon: <DcaIcon /> },
      ],
    },
    {
      label: 'Analyze',
      items: [
        { path: '/reports', label: 'Reports', icon: <ReportIcon /> },
        { path: '/charts', label: 'Charts', icon: <ChartIcon /> },
      ],
    },
  ];

  const handleLogout = () => {
    removeToken();
    clearNote();
    window.location.assign('/login');   // a fresh start: the app still holds the signed-in state
  };

  return (
    <div className={`sidebar ${open ? 'sidebar--open' : ''}`}>
      <div className="sidebar__brand">
        <div className="sidebar__logo"><BrandMark size={30} /></div>
        <div className="sidebar__title">Wealth</div>
      </div>

      {/* Sibling app. Its own APPS section, in the same section rhythm as
          OVERVIEW / ADD / TRACK below, so it reads as a place rather than a
          button dropped in the margin — and it's a card, not a line of
          9px grey text, because it competes with real navigation for the
          eye. Its own mark and the ↗ say "another app, new tab". */}
      <div className="sidebar__section sidebar__section--apps">
        <div className="sidebar__section-label">Apps</div>
        <a
          className="applink"
          href="https://personals.scalingcatalyst.com/"
          target="_blank"
          rel="noopener noreferrer"
          title="Open Personals (personal expenses)"
        >
          {/* Personals' own mark — the same drawing as its tab icon. */}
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
          <svg className="applink__arrow" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 17L17 7M17 7H8M17 7v9" />
          </svg>
        </a>
      </div>

      <nav className="sidebar__nav">
        {sections.map(section => (
          <div key={section.label} className="sidebar__section">
            <div className="sidebar__section-label">{section.label}</div>
            {section.items.map(item => (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={`nav-item ${item.accent ? 'nav-item--accent' : ''} ${location.pathname === item.path ? 'active' : ''}`}
              >
                <div className="nav-item__icon">{item.icon}</div>
                {item.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar__footer sidebar__footer--nav">
        <Link
          to="/settings"
          onClick={onClose}
          className={`nav-item nav-item--compact ${location.pathname === '/settings' ? 'active' : ''}`}
        >
          <div className="nav-item__icon"><SettingsIcon /></div>
          Settings
        </Link>
        <div className="sidebar__footer-row">
          <span className="sidebar__user">{username}</span>
          <button type="button" className="sidebar__logout" onClick={handleLogout}>Log Out</button>
        </div>
      </div>
    </div>
  );
}

// One icon family: 24px grid, round caps and joins, 2px corner radius, currentColor.
const svgProps = {
  width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
};

function DashboardIcon() {
  return (
    <svg {...svgProps}>
      <rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg {...svgProps}>
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  );
}

function DiaryIcon() {
  return (
    <svg {...svgProps}>
      <rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 8h6" /><path d="M9 12h6" /><path d="M9 16h4" />
    </svg>
  );
}

function ReportIcon() {
  return (
    <svg {...svgProps}>
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 9v12" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg {...svgProps}>
      <path d="M3 3v18h18" /><polyline points="7 15 11 11 14 13 20 7" />
    </svg>
  );
}

function DcaIcon() {
  return (
    <svg {...svgProps}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <line x1="8" y1="7" x2="16" y2="7" />
      <line x1="8" y1="11" x2="10" y2="11" /><line x1="14" y1="11" x2="16" y2="11" />
      <line x1="8" y1="15" x2="10" y2="15" /><line x1="14" y1="15" x2="16" y2="15" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg {...svgProps}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
