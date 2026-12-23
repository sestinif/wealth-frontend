import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { getAccountList, setAccountList, onAccountList } from '../utils/accounts';

// Asks for the saved accounts again (after a change, or when the sheet opens).
export async function refreshAccounts() {
  setAccountList(await api.getAccounts());
}

// The saved banks and brokers. Redraws when the list changes, and asks for it once if no
// screen has loaded it yet.
let asked = false;
export function useAccounts() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const off = onAccountList(() => redraw(n => n + 1));
    if (!asked) {
      asked = true;
      refreshAccounts().catch(() => { asked = false; });   // the default list stays on screen
    }
    return off;
  }, []);
  return getAccountList();
}
