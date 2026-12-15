// Copies the MapLibre worker into public/vendor so it is served from our own origin
// (CSP worker-src 'self'). The bundler cannot follow MapLibre's dynamic worker URL.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const maplibreDist = join(dirname(require.resolve("maplibre-gl/package.json")), "dist");
const target = join(appRoot, "public", "vendor");

mkdirSync(target, { recursive: true });
copyFileSync(join(maplibreDist, "maplibre-gl-worker.mjs"), join(target, "maplibre-gl-worker.mjs"));
