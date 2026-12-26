// Quick Buy opens from the sidebar, from the phone's bottom bar and from ⌘K: one event, one sheet.
const EVENT = 'wealth:quick-buy';
export const openQuickBuy = () => window.dispatchEvent(new Event(EVENT));
export const onQuickBuy = (fn) => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };
