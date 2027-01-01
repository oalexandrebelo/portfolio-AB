/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/ab-inicio.html" }],
      afterFiles: [{ source: "/v2", destination: "/v2/index.html" }],
      fallback: [],
    }
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/:asset(media|fonts)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ]
  },
  async redirects() {
    return [
      // Canonicalize www -> apex (non-www) to consolidate SEO signals.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.alexandrebelo.com.br" }],
        destination: "https://alexandrebelo.com.br/:path*",
        permanent: true,
      },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/ab-inicio.html", destination: "/", permanent: true },
    ]
  },
}

export default nextConfig
