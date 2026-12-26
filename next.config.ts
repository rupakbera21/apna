import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  webpack: (config) => {
    config.module.rules.push({
      test: /@sarvam[\\/]voice-agents-sdk[\\/]dist[\\/](modules[\\/](socket-manager|voice-agent)|utils[\\/](message|audio-queue))\.js$/,
      use: [path.resolve(__dirname, "scripts/strip-sdk-logs-loader.cjs")],
    });
    return config;
  },
};

export default nextConfig;
