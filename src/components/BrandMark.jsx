import React from 'react';

/**
 * The Wealth mark — the same drawing as public/favicon.svg.
 *
 * Monocromo family (06/12/2026): the five apps share one tile (#0B0B0D with a
 * white edge) and one white mark each, no colour. Wealth's mark is the rising line.
 *
 * It paints its own rounded square and edge, so the containers that
 * wrap it only handle size and spacing — no background, no glow.
 */
export default function BrandMark({ size = 30, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      className={className}
      role="img"
      aria-label="Wealth"
    >
      <rect width="1024" height="1024" rx="230" fill="#0B0B0D"/>
      <rect x="20" y="20" width="984" height="984" rx="210" fill="none" stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="40"/>
      <g transform="translate(512 512) scale(1.36)">
      <polyline points="-255,175 -85,5 45,105 205,-125" fill="none" stroke="#F2F2F4" strokeWidth="92" strokeLinejoin="miter" strokeMiterlimit="10" strokeLinecap="butt"/>
      <circle cx="205" cy="-125" r="105.4" fill="#F2F2F4"/>
      </g>
    </svg>
  );
}
