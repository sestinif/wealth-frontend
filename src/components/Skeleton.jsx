import React from 'react';

// Shimmer block. Reuses the .skeleton (shimmer) + .skel (layout) classes.
export function Skel({ w = '100%', h = 12, r = 6, style = {} }) {
  return <span className="skeleton skel" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

// Same places and heights as the Dashboard, so nothing jumps when the figures arrive.
export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="m-head"><Skel w={240} h={34} /><Skel w={110} h={36} r={18} /></div>
      <div className="m-top"><Skel h={356} r={16} /><Skel h={356} r={16} /></div>
      <div className="m-h2row"><Skel w={120} h={20} /></div>
      <Skel h={112} r={16} />
      <div className="m-skel-rows">{[0, 1, 2, 3, 4].map(i => <Skel key={i} h={40} r={10} />)}</div>
    </div>
  );
}

// The other pages: a title, a figure, a list.
export function PageSkeleton({ rows = 5 }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="m-head"><Skel w={180} h={34} /></div>
      <Skel w={220} h={44} />
      <div className="m-skel-rows">{Array.from({ length: rows }).map((_, i) => <Skel key={i} h={40} r={10} />)}</div>
    </div>
  );
}
