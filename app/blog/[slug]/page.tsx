import { notFound, permanentRedirect } from 'next/navigation';
import { articlePath } from '@/public/blog/gestao-core.mjs';
import { publicPosts } from '@/lib/caderno-public';

export const dynamic = 'force-dynamic';
export default async function Article({params}:{params: Promise<{slug: string}>}) {
  const {slug} = await params;
  const route=articlePath(slug);
  if (!route || !(await publicPosts()).some(p => p.slug===slug)) notFound();
  permanentRedirect(route);
}
