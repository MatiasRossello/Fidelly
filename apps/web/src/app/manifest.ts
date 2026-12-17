import type { MetadataRoute } from "next";
import { paths } from "@/lib/paths";

/**
 * Web app manifest: lets the owner install the panel as an app in its own window (Ajustes →
 * Instalar app). It opens straight on the panel; colors are the light brand tokens (CLAUDE.md §7).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: paths.panel,
    name: "Fidelly",
    short_name: "Fidelly",
    description: "Panel de Fidelly: escáner, clientes y tarjetas de sellos.",
    lang: "es-AR",
    start_url: paths.panel,
    scope: "/",
    display: "standalone",
    background_color: "#FFFDF6",
    theme_color: "#603BC2",
    icons: [
      { src: "/brand/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/app-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
