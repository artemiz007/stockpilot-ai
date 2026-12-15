/**
 * The StockPilot AI mark: a stock box with a small spark for the AI.
 * The glyph is drawn centred in a 24x24 frame so it sits straight in every tile.
 * It uses the current text colour by default, so it works on a primary tile,
 * on the dark brand tile and in print.
 */
function MarkPaths({ opacity = 1, color = "currentColor" }: { opacity?: number; color?: string }) {
  return (
    <g opacity={opacity} transform="translate(-0.2 0.4)">
      <path
        d="M10.2 4.7 17.2 8.6v7.4l-7 4-7-4V8.6z"
        stroke={color}
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M3.2 8.6 10.2 12.5 17.2 8.6M10.2 12.5v7.5"
        stroke={color}
        strokeWidth="1.65"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.78"
      />
      <path
        d="M18.8 3.2 19.65 4.75 21.2 5.6 19.65 6.45 18.8 8 17.95 6.45 16.4 5.6 17.95 4.75z"
        fill={color}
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

/** The mark on the dark obsidian tile with an accent gradient edge. */
export function BrandBadge({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span
      className={`brand-badge flex shrink-0 items-center justify-center rounded-[28%] bg-gradient-to-br from-emerald-400 to-emerald-600 p-[1px] shadow-lg shadow-emerald-500/20 ${className}`}
    >
      <span className="brand-badge-core flex h-full w-full items-center justify-center rounded-[25%] bg-[#080C10]">
        <BrandMark className="brand-badge-icon h-[58%] w-[58%]" />
      </span>
    </span>
  );
}

/** The mark on its own tile, for the app icon and the social banner. */
export function BrandTile({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sp-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#080C10" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="8.25"
        fill="none"
        stroke="url(#sp-tile)"
        strokeWidth="1.5"
      />
      <g transform="translate(6.4 6.4) scale(0.8)" fill="none">
        <MarkPaths color="#34D399" />
      </g>
    </svg>
  );
}
