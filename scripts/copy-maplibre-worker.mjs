// Copies MapLibre's web worker into /public so the browser can load it.
// (The bundler moves maplibre-gl's code, so the worker it expects "next to itself" isn't found otherwise.)
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
const dest = join(root, "public", "vendor", "maplibre-gl-worker.mjs");
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log("maplibre worker → public/vendor/maplibre-gl-worker.mjs");
