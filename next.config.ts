import type { NextConfig } from "next";

// The own domain. Vercel's default one (polisend.vercel.app) sends every page there, the panel included.
// Temporary redirect (307): browsers don't cache it, so going back is just reverting this change.
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://polisend.com.ar").replace(/\/$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The landing and the panel have a root layout each: a 404 of neither needs a document of its own.
    globalNotFound: true,
    // Every production build starts from scratch. From the previous build's cache, three deploys went out with the new
    // code and the old panel.css: Tailwind's loader keeps the first text it gets for a stylesheet, and the cache seems to
    // hand it the one it remembers before the one on disk. It costs a few seconds per deploy.
    turbopackFileSystemCacheForBuild: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // A password-setup link (/admin/activar?token=…): its token must never leave in a Referer header.
        source: "/admin/activar",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "polisend.vercel.app" }],
        destination: `${SITE_URL}/:path*`,
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
