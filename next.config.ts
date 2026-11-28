import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // A package-lock.json in a parent folder confuses workspace-root detection; pin it here.
  turbopack: { root: path.resolve(__dirname) },
  outputFileTracingRoot: path.resolve(__dirname),
  // Always put <title>, description, canonical and robots in <head> (no streamed metadata), so every
  // crawler and link-preview bot sees them on first read, not only ones that run JavaScript.
  htmlLimitedBots: /.*/,
  async redirects() {
    // people (and Google) search "turkey"; keep that slug and send the other spelling to it (308)
    return [{ source: "/guides/turkiye", destination: "/guides/turkey", permanent: true }];
  },
};

export default nextConfig;
