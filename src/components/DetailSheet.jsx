import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

// One place for a row's details and its destructive action.
// Phone (≤640px): sheet rising from the bottom. Desktop: panel on the right.
// Closes on backdrop tap, Esc, or dragging the handle down.
// `view` names what is inside when one sheet shows more than one thing (a list, then a form).
// `nav` ({ prev, next }) steps to the row above or below without closing: arrows in the head, or ↑ ↓.
// `size="wide"` gives a chart room and sets the rows two by two on a computer.
// `focus` is the field that takes the cursor when the sheet opens.
export default function DetailSheet({ open, onClose, avatar, title, subtitle, amount, chart, rows = [], danger, edit, view, nav, size, focus, children }) {
  const sheetRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const dragStart = useRef(null);
  const pressedOutside = useRef(false);
  const [armed, setArmed] = useState(false);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const armedAt = useRef(0);
  const navRef = useRef(nav);
  navRef.current = nav;

  useEffect(() => {
    if (!open) return undefined;
    setArmed(false);
    setOffset(0);
    setBusy(false);
    const previous = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current();
      // Tab stays inside the sheet: what is behind it is dimmed and out of reach.
      if (e.key === 'Tab' && sheetRef.current) {
        const stops = [...sheetRef.current.querySelectorAll('button, a[href], input, select, textarea')].filter(n => !n.disabled && n.offsetParent);
        const [first, last] = [stops[0], stops[stops.length - 1]];
        const out = !sheetRef.current.contains(document.activeElement) || document.activeElement === sheetRef.current;
        if (e.shiftKey ? (document.activeElement === first || out) : document.activeElement === last) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
      }
      const step = e.key === 'ArrowUp' ? navRef.current?.prev : e.key === 'ArrowDown' ? navRef.current?.next : null;
      if (step && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); step(); }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (focus?.current || sheetRef.current)?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (previous && previous.focus) previous.focus();
    };
  }, [open]);

  // Another view starts from the top, and never with the delete of the previous one still armed.
  useEffect(() => {
    setArmed(false);
    if (sheetRef.current) sheetRef.current.scrollTop = 0;
  }, [view]);

  // An armed delete disarms itself, so a stray second tap later cannot delete.
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  // First tap arms, second tap confirms. A double tap must not do both at once,
  // and a second confirm must not fire while the first is still running.
  const onDanger = async () => {
    if (busy) return;
    if (!armed) { armedAt.current = Date.now(); setArmed(true); return; }
    if (Date.now() - armedAt.current < 400) return;
    setBusy(true);
    try { await danger.onConfirm(); } finally { setBusy(false); }
  };

  if (!open) return null;

  const onTouchStart = (e) => { dragStart.current = e.touches[0].clientY; };
  const onTouchMove = (e) => {
    if (dragStart.current != null) setOffset(Math.max(0, e.touches[0].clientY - dragStart.current));
  };
  const onTouchEnd = () => {
    if (offset > 80) closeRef.current();
    setOffset(0);
    dragStart.current = null;
  };

  return createPortal(
    // Selecting text and letting go outside also ends in a click on the backdrop: only a press that
    // started there closes the sheet, or what was being typed would be lost.
    <div className="m-sheet__backdrop"
      onMouseDown={(e) => { pressedOutside.current = e.target === e.currentTarget; }}
      onClick={() => { if (pressedOutside.current) closeRef.current(); }}>
      <div ref={sheetRef} className={`m-sheet ${size === 'wide' ? 'm-sheet--wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        style={offset ? { transform: `translateY(${offset}px)` } : undefined}
        onClick={(e) => e.stopPropagation()}>
        <div className="m-sheet__top" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
          <div className="m-sheet__grab" />
          <div className="m-sheet__head">
            {avatar}
            <div className="m-sheet__titles">
              <div className="m-sheet__title">{title}</div>
              {subtitle && <div className="m-sheet__subtitle">{subtitle}</div>}
            </div>
            {nav && (
              <div className="m-sheet__nav">
                <button type="button" className="m-topbtn" aria-label="Previous" disabled={!nav.prev} onClick={nav.prev || undefined}><Icon name="chevronUp" size={16} /></button>
                <button type="button" className="m-topbtn" aria-label="Next" disabled={!nav.next} onClick={nav.next || undefined}><Icon name="chevron" size={16} /></button>
              </div>
            )}
            <button type="button" className="m-sheet__close" aria-label="Close" onClick={() => closeRef.current()}>
              <Icon name="x" size={16} />
            </button>
          </div>
        </div>
        {amount && <div className="m-sheet__amount">{amount}</div>}
        {chart}
        <dl className="m-sheet__rows">
          {rows.filter(r => r && r.value != null && r.value !== '').map(r => (
            <div className="m-sheet__row" key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>
          ))}
        </dl>
        {children}
        {edit && (
          <button type="button" className="m-sheet__edit" onClick={edit.onClick}>{edit.label}</button>
        )}
        {danger && (
          <button type="button" className={`m-sheet__danger ${armed ? 'is-armed' : ''}`}
            onClick={onDanger} disabled={busy}>
            {armed ? (danger.confirmLabel || 'Confirm Delete') : danger.label}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
