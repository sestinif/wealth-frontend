import React from 'react';

// Every chart is built the same way: name and period on one line, the figure, the drawing, and
// under it the sentence that says how to read it.
export default function ChartCard({ title, period, explain, className = '', children }) {
  return (
    <section className={`m-card m-chart ${className}`} aria-label={title}>
      <div className="m-chart__head">
        <h2 className="m-h2">{title}</h2>
        {typeof period === 'string' ? <span className="m-label">{period}</span> : period}
      </div>
      {children}
      {explain && <p className="m-explain">{explain}</p>}
    </section>
  );
}
