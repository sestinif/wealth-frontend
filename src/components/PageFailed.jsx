import React from 'react';
import PageLayout from './PageLayout';

// A page that could not be read keeps its frame, says what happened and lets you try again.
export default function PageFailed({ title, size, onRetry }) {
  return (
    <PageLayout title={title} username="" size={size}>
      <div className="m-empty m-empty--page" role="alert">
        <h1 className="m-empty__title">{title} could not be loaded</h1>
        <p className="m-empty__text">Wealth did not get an answer from its server. Your data is safe there.</p>
        <button type="button" className="btn btn--primary" onClick={onRetry || (() => window.location.reload())}>Try Again</button>
      </div>
    </PageLayout>
  );
}
