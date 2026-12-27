/** @type {import('next').NextConfig} */
const path = require("path");

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  compress: true,
  turbopack: {
    resolveAlias: {
      ws: "./src/lib/ws-stub.js",
    },
  },
  webpack: (config) => {
    // The nostr SDK only uses "ws" in Node environments; browsers use native
    // WebSocket. Aliasing keeps webpack from bundling the Node package.
    config.resolve.alias = {
      ...config.resolve.alias,
      ws: path.resolve(__dirname, "src/lib/ws-stub.js"),
    };
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
