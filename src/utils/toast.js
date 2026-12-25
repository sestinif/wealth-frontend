// How long a message stays on screen, in ms. An error may ask for something to be done by hand
// ("Set its balance to €800"), so it stays long enough to be read.
export const toastMs = (message, type) =>
  (type === 'error' ? Math.min(12000, Math.max(4000, String(message || '').length * 100)) : 2500);
