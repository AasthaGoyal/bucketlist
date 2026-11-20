/**
 * The one place that imports MapLibre. Points it at the worker served from /public
 * (copied there by scripts/copy-maplibre-worker.mjs on install / dev start).
 */
import * as maplibregl from "maplibre-gl";

let configured = false;
if (typeof window !== "undefined" && !configured) {
  maplibregl.setWorkerUrl(`${window.location.origin}/vendor/maplibre-gl-worker.mjs`);
  configured = true;
}

export { maplibregl };
