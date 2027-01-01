import type { MetadataRoute } from "next";
import { publicPosts } from "@/lib/caderno-public";

export const dynamic = 'force-dynamic';
const root = 'https://alexandrebelo.com.br';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await publicPosts();
  const lastModified = posts.map(p => p.updated_at).sort().at(-1);
  return [
    { url: root + '/', lastModified },
    { url: root + '/blog', lastModified },
    ...posts.map(post => ({ url: root + post.href, lastModified: post.updated_at })),
  ];
}
