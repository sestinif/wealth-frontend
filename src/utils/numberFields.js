// The mouse wheel over a focused number field changes its value: scrolling down to the button
// could turn 0.5 into 1.5. Letting go of the field first makes the wheel only scroll the page.
export function releaseOnWheel(event, active) {
  if (active && active.type === 'number' && event.target === active) active.blur();
}

export const guardNumberFields = (doc) =>
  doc.addEventListener('wheel', (e) => releaseOnWheel(e, doc.activeElement), { capture: true, passive: true });
