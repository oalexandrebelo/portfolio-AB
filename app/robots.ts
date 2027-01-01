import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/blog/admin", "/estudos", "/api/", "/insights", "/ab-inicio.html"] }, sitemap: "https://alexandrebelo.com.br/sitemap.xml" };
}
