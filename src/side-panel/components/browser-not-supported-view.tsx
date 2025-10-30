import React from 'react';

export function BrowserNotSupportedView() {
  return (
    <div className="view-container">
      <div className="view-content">
        <h2>Sorry, your browser doesn't support Unbait's AI features.</h2>
        <p>
          Unbait relies on built-in AI capabilities that aren't available on your device or browser yet.
          Please try updating Chrome or switching to a device that supports Chrome's built-in AI features.
        </p>
      </div>
    </div>
  );
}
