// Enquanto a gestão fica na prévia privada, as telas e APIs antigas não recebem tráfego.
const editorOnly = [
  "/blog/admin/:path*", "/blog/gestao", "/blog/gestao.html",
  "/blog/gestao.css", "/blog/gestao.js", "/blog/gestao-core.mjs",
  "/api/blog/posts/:path*", "/api/caderno/editor/:path*", "/api/caderno/session/:path*",
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  outputFileTracingIncludes: {
    '/api/portfolio':['./public/ab-inicio.html'],
    '/api/search':['./public/ab-inicio.html'],
    '/api/llms':['./public/ab-inicio.html'],
    '/api/leitura/*':['./public/caderno.html','./public/decisoes.html'],
  },
  async rewrites() {
    return {
      beforeFiles: [
        ...editorOnly.map(source => ({ source, destination: "/api/editorial-indisponivel" })),
        { source: "/", destination: "/api/portfolio" },
        { source: "/.well-known/search", destination: "/api/search" },
        { source: "/llms.txt", destination: "/api/llms" },
        { source: "/blog/artigos.json", destination: "/api/caderno/catalogo/artigos" },
        { source: "/blog/indice.json", destination: "/api/caderno/catalogo/indice" },
        { source: "/decisoes.html", destination: "/api/leitura/decisoes-de-interface" },
        { source: "/caderno.html", destination: "/api/leitura/ferramentas-de-ia" },
        { source: "/blog/:slug((?!gestao[.])[a-z0-9-]+).html", destination: "/api/leitura/:slug" },
      ],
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
        source: "/blog/gestao.html",
        headers: [
          { key:"X-Robots-Tag", value:"noindex, nofollow, noarchive" },
          { key:"Cache-Control", value:"private, no-store" },
          { key:"X-Frame-Options", value:"DENY" },
          { key:"Referrer-Policy", value:"no-referrer" },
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
      { source: "/blog/decisoes-de-interface.html", destination: "/decisoes.html", permanent: true },
      { source: "/blog/ferramentas-de-ia.html", destination: "/caderno.html", permanent: true },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/ab-inicio.html", destination: "/", permanent: true },
    ]
  },
}

export default nextConfig
