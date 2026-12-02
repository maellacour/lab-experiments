import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Shared layout for the Open Graph images: the site's deep dark background,
// the accent glow and the static brain picture from the pipeline.

export const ogSize = { width: 1200, height: 630 };

export async function ogImage({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  const brain = await readFile(
    join(process.cwd(), "public/images/brain-music.png"),
  );
  const brainSrc = `data:image/png;base64,${brain.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        alignItems: "center",
        padding: "64px 72px",
        color: "white",
        backgroundColor: "#0b0a12",
        backgroundImage:
          "radial-gradient(circle at 78% 45%, rgba(176, 43, 181, 0.45), transparent 55%)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "56%",
          gap: 24,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 26,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#e48ae6",
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.05,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", fontSize: 28, opacity: 0.75 }}>
          {subtitle}
        </div>
        <div style={{ display: "flex", fontSize: 22, opacity: 0.55 }}>
          lab.maellacour.com
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
      <img src={brainSrc} alt="" width={480} height={354} />
    </div>,
    ogSize,
  );
}
