import { useState, useEffect, useRef } from 'react';

// Sign + currency symbol as one compact, lightly-dimmed affix (e.g. "+€"),
// sized below the digits — the digits stay the hero. Works before or after.
const renderPrefix = (p) => {
  const affix = (p || '').replace(/\s+/g, '');
  return affix ? <span className="num__affix">{affix}</span> : null;
};
const renderSuffix = (s) => {
  const affix = (s || '').replace(/\s+/g, '');
  return affix ? <span className="num__affix num__affix--suf">{affix}</span> : null;
};

export default function AnimatedNumber({ value, prefix = '', suffix = '', duration = 800, decimals = 2, className = '', style = {}, smallDecimals = false }) {
  const [display, setDisplay] = useState(0);
  const [flash, setFlash] = useState('');
  const prevValue = useRef(0);
  const frameRef = useRef(null);
  const flashTimer = useRef(null);

  useEffect(() => {
    const start = prevValue.current;
    const end = typeof value === 'number' ? value : parseFloat(value) || 0;

    // Tick flash on change — skip the initial 0 -> value mount animation.
    if (start !== 0 && end !== start) {
      const dir = end > start ? 'num--up' : 'num--down';
      setFlash('');
      // Force the class to re-apply so the animation restarts every tick.
      requestAnimationFrame(() => setFlash(dir));
      clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(''), 700);
    }

    // Whoever asked for less motion gets the figure at once.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setDisplay(end); prevValue.current = end; return undefined; }

    const startTime = performance.now();
    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setDisplay(start + (end - start) * eased);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      } else {
        prevValue.current = end;
      }
    };

    frameRef.current = requestAnimationFrame(animate);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [value, duration]);

  useEffect(() => () => clearTimeout(flashTimer.current), []);

  const formatted = display.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
  });

  // Swiss-instrument treatment: integer digits stay the hero, the fraction
  // shrinks and dims (".44") so the big number reads calm and precise at once.
  const [intPart, decPart] = smallDecimals && decimals > 0 ? formatted.split('.') : [formatted, null];

  return (
    <span
      className={`${className} ${flash}`.trim()}
      style={{ fontVariantNumeric: 'tabular-nums', ...style }}
    >
      {renderPrefix(prefix)}{intPart}{decPart != null && <span className="num__dec">.{decPart}</span>}{renderSuffix(suffix)}
    </span>
  );
}
