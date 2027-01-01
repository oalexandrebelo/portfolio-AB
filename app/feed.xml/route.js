import { publicPosts } from '@/lib/caderno-public';
import { discoveryResponse, rss } from '@/lib/ab-discovery.mjs';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return discoveryResponse(rss(await publicPosts()), 'application/rss+xml');
  } catch {
    return discoveryResponse('O feed está temporariamente indisponível.\n', 'text/plain', 503);
  }
}
