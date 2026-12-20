import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Amplify Gen 3 injects these values during local run and deployment.
  // The URL and publishable key are public; never expose a private key here.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  },
};

export default nextConfig;
