import type { NextConfig } from "next";

// Do not let a missing branch override silently reconnect a writable pilot to production.
if (process.env.SCD_INTERACTIVE_PILOT === "1" ||
    (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "codex/pilot-preview-1217")) {
  const db = new URL(process.env.DATABASE_URL || "about:blank");
  if (process.env.VERCEL_ENV !== "preview" ||
      db.hostname !== "ep-wandering-darkness-bdnbm375-pooler.c-8.us-east-2.aws.neon.tech" ||
      db.pathname !== "/scd_pilot" || db.username !== "pilot_app" ||
      !process.env.AUTH_SECRET || process.env.SCD_READ_ONLY_PREVIEW === "1" ||
      process.env.STRIPE_SECRET_KEY || process.env.RESEND_API_KEY ||
      process.env.BLOB_READ_WRITE_TOKEN || process.env.EBAY_CLIENT_SECRET ||
      process.env.AUTH_GOOGLE_SECRET || process.env.AGENT_BILLING_ENABLED === "1") {
    throw new Error("Interactive pilot requires the isolated preview database and disabled external services.");
  }
}

const nextConfig: NextConfig = {

  distDir: process.env.NEXT_DIST_DIR || ".next",

  reactCompiler: true,

  experimental: {
    serverActions: {
      bodySizeLimit: "9mb",
    },
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },

};

export default nextConfig;
