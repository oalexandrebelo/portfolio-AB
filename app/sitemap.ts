import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";

import indice from "../public/blog/indice.json";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getAllPosts();

  const blogEntries = posts.map((post) => ({
    url: `https://alexandrebelo.com.br/blog/${post.slug}`,
    lastModified: new Date(post.updated_at ?? Date.now()),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    {
      url: "https://alexandrebelo.com.br",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: "https://alexandrebelo.com.br/blog",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...indice.map(({href}) => ({
      url: `https://alexandrebelo.com.br${href}`,
      changeFrequency: "monthly" as const, priority: 0.8,
    })),
    ...blogEntries,
  ];
}
