/**
 * The StockPilot AI mark: a stock box with a small spark for the AI.
 * The glyph draws in the current text colour, so it works on a primary tile,
 * on dark navy and in print. `BrandTile` draws the same glyph on its own
 * gradient tile for the app icon and the social banner.
 */
function MarkPaths({ opacity = 1 }: { opacity?: number }) {
  return (
    <g opacity={opacity}>
      <path
        d="M10.6 3.2 18 7.3v7.1l-7.4 4.1-7.4-4.1V7.3z"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      <path
        d="M3.2 7.3 10.6 11.4 18 7.3M10.6 11.4v7.1"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        opacity="0.8"
      />
      <path
        d="M19.7 3.6l.95 2.45 2.45.95-2.45.95-.95 2.45-.95-2.45-2.45-.95 2.45-.95z"
        fill="currentColor"
      />
    </g>
  );
}

export function BrandMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" focusable="false">
      <MarkPaths />
    </svg>
  );
}

/** The mark on its own gradient tile, for the app icon and the social banner. */
export function BrandTile({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sp-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="0.55" stopColor="#7c5cf0" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#sp-tile)" />
      <g transform="translate(5.2 5.4) scale(0.9)" color="#ffffff" fill="none">
        <MarkPaths />
      </g>
    </svg>
  );
}
