import type { MetadataRoute } from "next";

import { canonicalUrl } from "@/lib/site";

/** Private areas, sign-in screens and machine endpoints stay out of search engines (Fase 6). */
const privatePaths = [
  "/panel",
  "/admin",
  "/login",
  "/registro",
  "/recuperar",
  "/restablecer",
  "/bienvenida",
  "/seguridad",
  "/suspendido",
  "/pendiente",
  "/unirse",
  "/pase",
  "/api",
  "/auth",
  "/v1",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...privatePaths, ...privatePaths.map((path) => `/en${path}`)],
    },
    sitemap: `${canonicalUrl}/sitemap.xml`,
  };
}
