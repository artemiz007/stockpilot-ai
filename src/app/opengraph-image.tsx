import { ImageResponse } from "next/og";

export const alt = "StockPilot AI — inventory, expiry and reorder, handled overnight";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The mark as a data URI, so the banner can show it without a network fetch. */
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <defs><linearGradient id="t" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#6366f1"/><stop offset="0.55" stop-color="#7c5cf0"/><stop offset="1" stop-color="#8b5cf6"/>
  </linearGradient></defs>
  <rect width="32" height="32" rx="9" fill="url(#t)"/>
  <g transform="translate(5.2 5.4) scale(0.9)" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round">
    <path d="M10.6 3.2 18 7.3v7.1l-7.4 4.1-7.4-4.1V7.3z"/>
    <path d="M3.2 7.3 10.6 11.4 18 7.3M10.6 11.4v7.1" opacity="0.7"/>
    <path d="M19.9 4.1l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z" fill="#ffffff" stroke="none"/>
  </g>
</svg>`;

const markSrc = `data:image/svg+xml;base64,${Buffer.from(mark).toString("base64")}`;

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#080b16",
          backgroundImage:
            "radial-gradient(900px 520px at 10% -10%, rgba(99,102,241,0.45), transparent 60%), radial-gradient(760px 460px at 95% 8%, rgba(139,92,246,0.38), transparent 62%)",
          padding: "64px 72px",
          color: "#eceffa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <img src={markSrc} width={56} height={56} alt="" />
          <div style={{ display: "flex", fontSize: 32, fontWeight: 600, letterSpacing: -0.5 }}>
            <span>StockPilot</span>
            <span style={{ color: "#a5b4fc", marginLeft: 10 }}>AI</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 74, fontWeight: 700, letterSpacing: -2, lineHeight: 1.08 }}>
            Stop counting stock.
          </div>
          <div style={{ display: "flex", fontSize: 74, fontWeight: 700, letterSpacing: -2, lineHeight: 1.08, color: "#a5b4fc" }}>
            Start knowing it.
          </div>
          <div style={{ display: "flex", marginTop: 10, fontSize: 28, color: "#9aa3c4", maxWidth: 900 }}>
            Batches, expiry dates and reorder points for groceries, restaurants and warehouses.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 22, color: "#c7cbea" }}>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
            }}
          >
            14-day free trial
          </div>
          <div style={{ display: "flex" }}>No card required · stockpilotai.trade</div>
        </div>
      </div>
    ),
    size,
  );
}
