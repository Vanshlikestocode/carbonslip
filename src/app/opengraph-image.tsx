import { ImageResponse } from "next/og";

export const alt = "Carbonslip: Europe is guessing your carbon";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", background: "#eab531", color: "#2b0a2e", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72 }}>
      <div style={{ fontSize: 40 }}>Carbonslip</div>
      <div style={{ fontSize: 108, lineHeight: 1, letterSpacing: -3 }}>Europe is guessing your carbon.</div>
      <div style={{ display: "flex", height: 44, width: "100%" }}>{["#f3d670", "#d99a35", "#9c4a37", "#6d2766", "#373a9c", "#1287ad", "#5cc3bd"].map((c) => <div key={c} style={{ flex: 1, background: c }} />)}</div>
    </div>, size);
}
