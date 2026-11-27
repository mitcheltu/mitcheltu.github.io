import type { NextConfig } from "next";

// GitHub Pages serves static files only, under /<repo>: the Pages workflow sets
// GITHUB_PAGES=true and NEXT_PUBLIC_BASE_PATH, and this builds a static export into out/.
const pages = process.env.GITHUB_PAGES === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(),
  ...(pages && {
    output: "export",
    basePath,
    trailingSlash: true,
    images: { unoptimized: true },
  }),
};

export default nextConfig;
