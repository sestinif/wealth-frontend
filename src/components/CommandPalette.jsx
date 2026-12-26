import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { useAccounts } from './useAccounts';
import { noAutofill } from '../utils/noAutofill';
import { openQuickBuy } from './openQuickBuy';

const COMMANDS = [
  { label: 'Quick Buy', run: openQuickBuy },
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Diary', path: '/diary' },
  { label: 'Add Movement', path: '/add' },
  { label: 'Reports', path: '/reports' },
  { label: 'Charts', path: '/charts' },
  { label: 'DCA Calculator', path: '/dca' },
  { label: 'Settings and Assets', path: '/settings' },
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
    else if (cmd.path) navigate(cmd.path);
    setOpen(false);
    cmd.run?.();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, filtered.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    if (e.key === 'Enter' && filtered[selected]) { handleSelect(filtered[selected]); }
  };

  return (
    <>
      <div onClick={() => setOpen(false)} className="m-overlay" />
      <div className="m-dialog m-find" role="dialog" aria-label="Search">
        <input {...noAutofill('wealth-search')} inputMode="search" enterKeyHint="search" className="m-find__input"
          ref={inputRef} value={query} aria-label="Search or navigate"
          onChange={e => { setQuery(e.target.value); setSelected(0); }}
          onKeyDown={handleKeyDown} placeholder="Search or navigate…" />
        <div ref={listRef} className="m-find__list">
          {filtered.map((cmd, i) => (
            <button key={cmd.label} type="button" tabIndex={-1} data-selected={i === selected}
              className={`m-find__row ${i === selected ? 'is-selected' : ''}`}
              onClick={() => handleSelect(cmd)} onMouseEnter={() => setSelected(i)}>
              {cmd.label}{cmd.url && <Icon name="external" size={14} />}
            </button>
          ))}
          {filtered.length === 0 && <div className="m-empty">No results</div>}
        </div>
        <div className="m-find__foot"><span>↑↓ navigate</span><span>↵ select</span><span>esc close</span></div>
      </div>
    </>
  );
}
