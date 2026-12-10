/** @type {import('next').NextConfig} */
const BACKEND_URL = process.env.BACKEND_URL || "http://backend:4000";

const nextConfig = {
  // No ESLint config is shipped in this repo; explicitly skip the lint step
  // rather than relying on Next's auto-detection to do the same.
  eslint: { ignoreDuringBuilds: true },
  // The browser only ever talks to this Next.js origin. Rewriting /api/* to
  // the Express backend makes the auth cookie first-party no matter where
  // frontend vs. backend end up deployed (same domain, different
  // subdomains, different hosts entirely) — that sidesteps an entire class
  // of SameSite/CORS cookie bugs rather than working around them.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
