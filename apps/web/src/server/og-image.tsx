import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** Open Graph size recommended by Facebook, LinkedIn and X. */
export const ogImageSize = { width: 1200, height: 630 } as const;

/*
 * Brand palette (CLAUDE.md §7). The image is rendered outside the browser, where the CSS tokens
 * of globals.css do not exist, so the light-theme values are repeated here, once.
 */
const brand = {
  primary: "#603BC2",
  primarySoft: "#EAE2FF",
  accent: "#FFE08A",
  plum: "#241D32",
} as const;

const STAMPS = 8;
const EARNED = 5;

/** Share image of a public page: brand, the page title and a row of stamps. */
export async function renderOgImage({ title, eyebrow }: { title: string; eyebrow: string }) {
  const [bold, medium, isotype] = await Promise.all([
    // Literal paths, so the build traces just these files into the function.
    readFile(join(process.cwd(), "assets/fonts/PlusJakartaSans-800.ttf")),
    readFile(join(process.cwd(), "assets/fonts/PlusJakartaSans-500.ttf")),
    readFile(join(process.cwd(), "public/brand/isotipo.png")),
  ]);
  const isotypeSrc = `data:image/png;base64,${isotype.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: brand.primary,
        color: "white",
        fontFamily: "Jakarta",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain img */}
        <img src={isotypeSrc} width={72} height={72} alt="" />
        <span style={{ fontSize: 44, fontWeight: 800 }}>Fidelly</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <span style={{ fontSize: 30, fontWeight: 500, color: brand.primarySoft }}>{eyebrow}</span>
        <span style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.08, maxWidth: 1000 }}>
          {title}
        </span>
      </div>
      <div style={{ display: "flex", gap: 18 }}>
        {Array.from({ length: STAMPS }, (_, index) => (
          <div
            key={index}
            style={{
              width: 56,
              height: 56,
              borderRadius: 999,
              display: "flex",
              background: index < EARNED ? brand.accent : "transparent",
              border: `4px solid ${index < EARNED ? brand.accent : brand.primarySoft}`,
              opacity: index < EARNED ? 1 : 0.5,
            }}
          />
        ))}
        <div style={{ display: "flex", flex: 1 }} />
        <span style={{ fontSize: 28, fontWeight: 800, color: brand.accent }}>fidelly.com.ar</span>
      </div>
    </div>,
    {
      ...ogImageSize,
      fonts: [
        { name: "Jakarta", data: bold, weight: 800, style: "normal" },
        { name: "Jakarta", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
