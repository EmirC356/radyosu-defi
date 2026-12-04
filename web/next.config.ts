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
