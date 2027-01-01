import { publicPosts } from '@/lib/caderno-public';
import { discoveryResponse, llmsText, portfolioIndex } from '@/lib/ab-discovery.mjs';
import projects from '@/portfolio-ab/catalogo.json';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return discoveryResponse(llmsText(portfolioIndex(projects), await publicPosts()), 'text/plain');
  } catch {
    return discoveryResponse('O índice está temporariamente indisponível.\n', 'text/plain', 503);
  }
}
