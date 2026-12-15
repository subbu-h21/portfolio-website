import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Subramanya Hegde — Full-Stack Developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The Studio tokens from app/tokens.css as hex: the image renderer cannot read CSS variables or oklch.
const token = {
  paper: "#f1f7f8",
  ink: "#030e1a",
  ink2: "#2f3943",
  muted: "#58626a",
  rule: "#c4cccf",
  accent: "#e97219",
};

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: token.paper,
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 120,
              fontWeight: 400,
              color: token.ink,
              lineHeight: 1,
              letterSpacing: "-0.03em",
            }}
          >
            Subramanya Hegde.
          </div>
          {/* the baseline guide, the way the site draws it */}
          <div
            style={{
              marginTop: 18,
              height: 2,
              width: "100%",
              background: token.accent,
            }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 34, color: token.ink2, fontWeight: 400 }}>
            Full-Stack Developer, Python, TypeScript, AI and Automation
          </div>
          <div style={{ marginTop: 14, fontSize: 24, color: token.muted }}>
            Vellore, India
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
