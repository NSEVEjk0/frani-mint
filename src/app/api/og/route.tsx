import { ImageResponse } from "next/og";

export const runtime = "edge";

function clean(value: string | null, fallback: string, max = 110): string {
  const text = (value || "").trim().slice(0, max);
  return text || fallback;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = clean(url.searchParams.get("kind"), "Unicity collectibles", 42);
  const title = clean(
    url.searchParams.get("title"),
    "Art that carries its own provenance",
    96
  );
  const subtitle = clean(
    url.searchParams.get("subtitle"),
    "Mint, collect, and settle in UCT on Unicity.",
    150
  );
  const meta = clean(url.searchParams.get("meta"), "Verifiable provenance · UCT settlement", 70);

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "68px 76px",
          background:
            "linear-gradient(135deg, #0b0a09 0%, #12100c 48%, #1b160f 100%)",
          color: "#efe9dd",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: "-120px",
            top: "-160px",
            width: "620px",
            height: "620px",
            borderRadius: "999px",
            background:
              "radial-gradient(circle, rgba(213,193,154,0.28) 0%, rgba(213,193,154,0.04) 48%, transparent 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "690px",
            top: "170px",
            width: "360px",
            height: "360px",
            border: "1px solid rgba(213,193,154,0.24)",
            transform: "rotate(45deg)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "752px",
            top: "232px",
            width: "236px",
            height: "236px",
            border: "1px solid rgba(213,193,154,0.34)",
            transform: "rotate(45deg)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "818px",
            top: "298px",
            width: "104px",
            height: "104px",
            background: "rgba(213,193,154,0.2)",
            transform: "rotate(45deg)",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "34px",
              height: "34px",
              border: "1.5px solid #d5c19a",
              transform: "rotate(45deg)",
              display: "flex",
              marginLeft: "4px",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", marginLeft: "12px" }}>
            <div style={{ fontSize: "24px", letterSpacing: "4px", fontWeight: 600 }}>FRANI MINT</div>
            <div style={{ fontSize: "11px", letterSpacing: "4px", color: "#a8a092", marginTop: "4px" }}>
              COLLECTIBLES ON UNICITY
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: "820px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "15px",
              letterSpacing: "3px",
              textTransform: "uppercase",
              color: "#d5c19a",
              marginBottom: "22px",
            }}
          >
            {kind}
          </div>
          <div
            style={{
              fontSize: title.length > 58 ? "60px" : "72px",
              lineHeight: 1.06,
              letterSpacing: "-2px",
              fontWeight: 500,
              display: "flex",
              flexWrap: "wrap",
            }}
          >
            {title}
          </div>
          <div
            style={{
              marginTop: "24px",
              fontSize: "24px",
              lineHeight: 1.4,
              color: "#b9b1a3",
              display: "flex",
              maxWidth: "680px",
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(213,193,154,0.18)",
            paddingTop: "24px",
            fontSize: "14px",
            letterSpacing: "1.5px",
            color: "#9d9586",
          }}
        >
          <div style={{ display: "flex" }}>{meta}</div>
          <div style={{ display: "flex", color: "#d5c19a" }}>frani-mint.vercel.app</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
