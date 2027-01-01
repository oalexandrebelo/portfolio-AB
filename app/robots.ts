import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/blog/admin", "/blog/gestao", "/blog/artigos.json", "/blog/indice.json", "/estudos", "/api/", "/insights", "/ab-inicio.html"] }, sitemap: "https://alexandrebelo.com.br/sitemap.xml" };
}
