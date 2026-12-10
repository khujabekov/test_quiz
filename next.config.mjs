/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Tree-shake these so each page only ships the icons/animation helpers it uses.
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
};
export default nextConfig;
