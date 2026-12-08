import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Recrutement Privé — Le talent n’a pas de frontières";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const base = "https://recrutement-prive.com";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          backgroundColor: "#061a34",
          color: "#ffffff",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <img
          src={`${base}/visuals/rp-global-skyline.webp`}
          alt=""
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            opacity: 0.72,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background:
              "linear-gradient(90deg, rgba(3,18,39,0.98) 0%, rgba(3,25,55,0.92) 48%, rgba(3,25,55,0.2) 100%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 42,
            left: 58,
            right: 58,
            bottom: 42,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 7, height: 38, background: "#ff6508", borderRadius: 4 }} />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 17, fontWeight: 800, letterSpacing: 3, color: "#ffffff" }}>
                  CABINET DE RECRUTEMENT
                </span>
                <span style={{ marginTop: 6, fontSize: 13, letterSpacing: 2, color: "#d8e4f2" }}>
                  FRANCE · INTERNATIONAL
                </span>
              </div>
            </div>
            <img
              src={`${base}/visuals/rp-global-partners-seal.webp`}
              alt="RP Global Partners"
              width={172}
              height={172}
              style={{ width: 172, height: 172, objectFit: "contain" }}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 850, marginBottom: 8 }}>
            <div style={{ fontSize: 58, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1.5 }}>
              Le talent n’a pas de frontières.
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                marginTop: 22,
                color: "#ff7625",
                fontSize: 32,
                lineHeight: 1.18,
                fontWeight: 700,
              }}
            >
              <span>Nous connectons les entreprises</span>
              <span>aux compétences qui font avancer leurs projets,</span>
              <span>en alliant expertise humaine</span>
              <span>et intelligence artificielle.</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 25 }}>
              <div style={{ height: 2, width: 46, background: "#ff6508" }} />
              <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: 2, color: "#ffffff" }}>
                RECRUTEMENT-PRIVE.COM
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
