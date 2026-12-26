import { memo } from 'react';

export const Footer = memo(function Footer() {
  return (
    <footer className="footer">
      <div className="footer-shortcuts">
        <span>
          <kbd className="kbd">Space</kbd> Start / Pause
        </span>
        <span>
          <kbd className="kbd">R</kbd> Reset
        </span>
        <span>
          <kbd className="kbd">S</kbd> Skip
        </span>
        <span>
          <kbd className="kbd">M</kbd> Music
        </span>
      </div>
      <span className="footer-note">Private · Stored locally on this device</span>
    </footer>
  );
});
