import { ImageResponse } from "next/og";

export const alt =
  "Pointku — Platform Penilaian Lomba Paskibra, LKBB, Rubrik, Live Leaderboard & Bracket";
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
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background:
            "linear-gradient(135deg, #162856 0%, #2B468B 65%, #1F356E 100%)",
          color: "#FFFFFF",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top brand badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "14px",
                background: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#2B468B",
                fontWeight: 900,
                fontSize: "30px",
              }}
            >
              P
            </div>
            <div
              style={{
                fontSize: "34px",
                fontWeight: 800,
                letterSpacing: "-0.02em",
              }}
            >
              Pointku
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "#D6000D",
              color: "#FFFFFF",
              padding: "10px 22px",
              borderRadius: "999px",
              fontSize: "20px",
              fontWeight: 700,
            }}
          >
            pointku.my.id
          </div>
        </div>

        {/* Main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              maxWidth: "980px",
            }}
          >
            Penilaian Lomba Cepat, Akurat &amp; Bebas Salah Hitung.
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "rgba(255,255,255,0.85)",
              lineHeight: 1.4,
              maxWidth: "920px",
            }}
          >
            Rubrik &amp; bobot kustom per jenjang, penalti terpisah, Live
            Leaderboard proyektor, Berita Acara A4 otomatis, dan Bracket sistem
            gugur.
          </div>
        </div>

        {/* Feature pills */}
        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          {[
            "Paskibra / LKBB",
            "Juri per Kriteria",
            "Penalti Terpisah",
            "Live Leaderboard",
            "Bracket Turnamen",
          ].map((label) => (
            <div
              key={label}
              style={{
                background: "rgba(255,255,255,0.14)",
                border: "1px solid rgba(255,255,255,0.22)",
                color: "#FFFFFF",
                padding: "10px 20px",
                borderRadius: "12px",
                fontSize: "20px",
                fontWeight: 600,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
