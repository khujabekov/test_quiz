/**
 * Security headers for every page and API route.
 * - No framing: stops other sites from overlaying the admin/host pages (clickjacking).
 * - nosniff, a strict referrer (the session URL never leaks to other sites),
 *   and no camera/microphone/location access.
 * A full Content-Security-Policy is left out: Next.js inline scripts would need
 * per-request nonces, which turns every page dynamic.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Tree-shake these so each page only ships the icons/animation helpers it uses.
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;
