import type { NextConfig } from "next";

const allowedDevOrigins = (process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  // Next.js otherwise rewrites frontend/AGENTS.md with generated guidance.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  // Set when the dev server is reached through a proxy or tunnel hostname.
  allowedDevOrigins,
};

export default nextConfig;
