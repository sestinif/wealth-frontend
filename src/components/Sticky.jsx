import React, { useEffect, useRef, useState } from 'react';

// A heading that stays in sight while its content scrolls under it. It turns solid only then
// (`is-stuck`): before, it is part of the page like everything else.
export default function Sticky({ as: Tag = 'div', className = '', children, ...rest }) {
  const mark = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = mark.current;
    const top = parseFloat(getComputedStyle(el.nextElementSibling).top) || 0;
    const seen = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < top + 1),
      { root: document, rootMargin: `-${top + 1}px 0px 0px 0px`, threshold: 0 });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <>
      <span ref={mark} className="m-stick-mark" aria-hidden="true" />
      <Tag className={`${className} ${stuck ? 'is-stuck' : ''}`} {...rest}>{children}</Tag>
    </>
  );
}
