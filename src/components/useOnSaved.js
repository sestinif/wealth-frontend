import { useEffect, useRef } from 'react';

// Quick Buy sits above every page: when it saves a purchase, the page on screen reads its data again.
const EVENT = 'wealth:saved';
export const announceSaved = () => window.dispatchEvent(new Event(EVENT));

export function useOnSaved(reload) {
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => {
    const onSaved = () => latest.current();
    window.addEventListener(EVENT, onSaved);
    return () => window.removeEventListener(EVENT, onSaved);
  }, []);
}
