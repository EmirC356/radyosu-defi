import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  /** The landing page (public/landing.html) is the front page; the app's own home is /start. */
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/landing.html" }], afterFiles: [], fallback: [] };
  },
  /** The routes were Turkish until 4 Dec; old links keep working. Query strings (?id=) pass through. */
  async redirects() {
    return [
      { source: "/isletme", destination: "/seller", permanent: false },
      { source: "/alici", destination: "/buyer", permanent: false },
      { source: "/fonlayan", destination: "/funder", permanent: false },
      { source: "/fatura", destination: "/invoice", permanent: false },
    ];
  },
};

export default nextConfig;
