import { ImageResponse } from "next/og";

export const alt = "Carbonslip: should you pay a CBAM verifier?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", background: "#ebcb5e", color: "#1b1f22", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72 }}>
      <div style={{ fontSize: 40 }}>Carbonslip</div>
      <div style={{ fontSize: 108, lineHeight: 1, letterSpacing: -3 }}>Should you pay a CBAM verifier?</div>
      <div style={{ display: "flex", height: 44, width: "100%" }}><div style={{ width: "4%", background: "#b8340c" }} /><div style={{ width: "96%", background: "#2f5468" }} /></div>
    </div>, size);
}
