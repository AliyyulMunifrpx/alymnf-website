import { ImageResponse } from "next/og";
import { site } from "./site.js";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = site.title;
export const dynamic = 'force-static'
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 80,
        background: "#0a0a0a",
        color: "#fff",
      }}
    >
      <div style={{ fontSize: 90 }}>{site.name}</div>
      <div style={{ fontSize: 40, opacity: 0.7 }}>
        Frontend Developer & Web Animation
      </div>
    </div>,
    size,
  );
}
