// Why the sign-in page is showing and where to go back to, kept for this tab only.
const KEY = 'wealth_login_note';

const REASONS = {
  expired: 'Your session expired. Sign in again.',
  password: 'Password changed. Sign in with the new one.',
};

// The stored note as { message, path }. Only pages of this app are accepted as a way back.
export function readNote(raw) {
  let note = null;
  try { note = JSON.parse(raw); } catch { /* unreadable: no note */ }
  const path = String(note?.path || '');
  const inApp = /^\/(?![/\\])/.test(path) && !/^\/(login|setup)\b/.test(path);
  return { message: REASONS[note?.reason] || '', path: inApp ? path : '/dashboard' };
}

export const leaveNote = (reason, path = '') => {
  try { sessionStorage.setItem(KEY, JSON.stringify({ reason, path })); } catch { /* the page works without it */ }
};
export const getNote = () => {
  try { return readNote(sessionStorage.getItem(KEY)); } catch { return readNote(null); }
};
export const clearNote = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } };
