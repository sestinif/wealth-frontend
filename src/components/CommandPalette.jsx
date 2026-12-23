import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccounts } from './useAccounts';
import { noAutofill } from '../utils/noAutofill';

const COMMANDS = [
  { label: 'Dashboard', path: '/dashboard', keys: 'D' },
  { label: 'Add Movement', path: '/add', keys: 'A' },
  { label: 'Diary — History', path: '/diary', keys: 'H' },
  { label: 'Reports', path: '/reports', keys: 'R' },
  { label: 'Charts', path: '/charts', keys: 'G' },
  { label: 'Settings — Manage Assets', path: '/settings', keys: 'S' },
];

// One "Open …" entry per bank and broker: opens the provider's login page in a new tab.
const linksTo = (accounts) => accounts.filter(a => a.url).map(a => ({ label: `Open ${a.name}`, url: a.url }));

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const accounts = useAccounts();

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
        setQuery('');
        setSelected(0);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  // The list is taller than its box: follow the highlighted row with the arrow keys.
  useEffect(() => {
    listRef.current?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected, open]);

  if (!open) return null;

  const filtered = [...COMMANDS, ...linksTo(accounts)].filter(c =>
    c.label.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (cmd) => {
    if (cmd.url) window.open(cmd.url, '_blank', 'noopener,noreferrer');
    else navigate(cmd.path);
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, filtered.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    if (e.key === 'Enter' && filtered[selected]) { handleSelect(filtered[selected]); }
  };

  return (
    <>
      <div onClick={() => setOpen(false)} className="m-overlay" />
      <div style={{
        position: 'fixed', top: '20%', left: 0, right: 0, margin: '0 auto',
        width: '100%', maxWidth: 440, zIndex: 9999,
        animation: 'fadeUp 150ms ease-out',
      }}>
        <div className="m-dialog">
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <input {...noAutofill('wealth-search')} inputMode="search" enterKeyHint="search"
              ref={inputRef}
              value={query}
              onChange={e => { setQuery(e.target.value); setSelected(0); }}
              onKeyDown={handleKeyDown}
              placeholder="Search or navigate…"
              style={{
                width: '100%', background: 'none', border: 'none', outline: 'none',
                color: 'var(--text-1)', fontSize: 15, fontFamily: 'inherit',
              }}
            />
          </div>
          <div ref={listRef} style={{ padding: '6px 6px', maxHeight: 280, overflowY: 'auto', overscrollBehavior: 'contain' }}>
            {filtered.map((cmd, i) => (
              <div
                key={cmd.label}
                data-selected={i === selected}
                onClick={() => handleSelect(cmd)}
                style={{
                  padding: '10px 12px', borderRadius: 6, cursor: 'pointer',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: i === selected ? 'var(--accent-dim)' : 'transparent',
                  transition: 'background 60ms',
                }}
                onMouseEnter={() => setSelected(i)}
              >
                <span style={{ fontSize: 15, color: i === selected ? 'var(--text-1)' : 'var(--text-2)', fontWeight: i === selected ? 500 : 400 }}>
                  {cmd.label}
                </span>
                {cmd.keys && (
                  <span style={{ fontSize: 13, color: 'var(--text-2)', background: 'rgba(255,255,255,0.04)', padding: '2px 6px', borderRadius: 4 }}>
                    {cmd.keys}
                  </span>
                )}
              </div>
            ))}
            {filtered.length === 0 && (
              <div style={{ padding: '16px 12px', fontSize: 14, color: 'var(--text-2)', textAlign: 'center' }}>
                No results
              </div>
            )}
          </div>
          <div style={{ padding: '8px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 12, justifyContent: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>↑↓ navigate</span>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>↵ select</span>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>esc close</span>
          </div>
        </div>
      </div>
    </>
  );
}
