import { publicPosts } from '@/lib/caderno-public';
import { discoveryResponse, portfolioIndex, rankDocuments, searchMarkdown, searchQuery } from '@/lib/ab-discovery.mjs';
import projects from '@/portfolio-ab/catalogo.json';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const query = searchQuery(new URL(request.url).searchParams);
  if (!query) {
    return discoveryResponse('Informe um único parâmetro q de 1 a 240 caracteres.\n', 'text/plain', 400);
  }
  try {
    const rows = rankDocuments(portfolioIndex(projects), await publicPosts(), query);
    return discoveryResponse(searchMarkdown(rows), 'text/markdown');
  } catch {
    return discoveryResponse('A busca está indisponível. Tente novamente em alguns instantes.\n', 'text/plain', 503);
  }
}
