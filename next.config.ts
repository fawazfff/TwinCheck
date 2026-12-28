import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "api.montramarkets.xyz", pathname: "/**" }],
    formats: ["image/webp"],
    minimumCacheTTL: 31536000
  }
};
export default nextConfig;
