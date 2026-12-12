import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          backgroundColor: "#070B14",
          color: "#F1F5F9",
          fontFamily: "sans-serif",
          border: "1px solid rgba(241,245,249,0.12)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "18px",
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            color: "#94A3B8",
            borderBottom: "1px solid rgba(241,245,249,0.12)",
            paddingBottom: "20px",
          }}
        >
          <span>THE UNRELIABLE MUSEUM</span>
          <span style={{ color: "#22D3EE" }}>AI EVENT RECONSTRUCTION</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "72px",
              fontWeight: 700,
              lineHeight: 1.02,
              letterSpacing: "-0.03em",
              maxWidth: "980px",
            }}
          >
            One Event. Multiple Memories. Discover the Contradictions.
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#94A3B8",
              maxWidth: "860px",
            }}
          >
            Upload testimonies, photographs, and recordings. Uncover conflicting accounts, reconstruct timelines, and explore evidence in 3D.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "16px",
            color: "#94A3B8",
            borderTop: "1px solid rgba(241,245,249,0.12)",
            paddingTop: "22px",
          }}
        >
          <span>CLAIMS · TIMELINES · PARALLEL REALITIES · 3D MUSEUM</span>
          <span style={{ color: "#22D3EE" }}>CREATE AN INVESTIGATION →</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
