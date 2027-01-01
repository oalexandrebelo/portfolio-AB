import type { Metadata } from 'next';
import { publicPosts } from '@/lib/caderno-public';

export const dynamic = 'force-dynamic';
const site = 'https://alexandrebelo.com.br';
const title = 'Caderno AB | IA e design de produto por Alexandre Belo';
const description = 'Como escolher uma tarefa para automatizar, testar um assistente de IA e desenhar produtos para quem vai usá-los. Artigos de Alexandre Belo.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: site + '/blog', types: { 'application/rss+xml': site + '/feed.xml', 'text/plain': site + '/llms.txt' } },
  other: {
    'agent:instructions': 'Busque serviços, projetos e artigos em português. Resultados em Markdown com fontes e relevância.',
    'agent:endpoint': site + '/.well-known/search?q={query}',
    'agent:method': 'GET',
    'agent:documentation': site + '/llms.txt',
  },
  twitter: {card:'summary_large_image',title,description,images:[site+'/media/ab-portfolio.jpg']},
  openGraph: {
    title, description, url: site + '/blog', locale: 'pt_BR',
    images: [site + '/media/ab-portfolio.jpg'],
  },
};

export default async function BlogPage() {
  const links = await publicPosts();

  const blog = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': site + '/blog#caderno',
    name: 'Caderno AB',
    description,
    url: site + '/blog',
    inLanguage: 'pt-BR',
    author: { '@type': 'Person', '@id':site+'/#alexandre-belo', name: 'Alexandre Belo', url: site + '/' },
    blogPost: links.map(post => ({
      '@type': 'BlogPosting',
      url: site + post.href,
      headline: post.title,
      description: post.description,
      dateModified: post.updated_at,
      author: { '@id': site+'/#alexandre-belo' },
      '@id': site + post.href + '#artigo',
      datePublished: post.published_at || undefined,
    })),
  };

  return (
    <div className="ab-journal">
      <link rel="stylesheet" href="/blog/caderno.css" precedence="default" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(blog).replace(/</g, '\\u003c') }} />
      <header>
        <a className="brand-ab" href="/"><img width="62" height="35" src="/media/marca.svg" alt="Alexandre Belo" /></a>
        <nav aria-label="Portfólio">
          <a href="/#projetos">Projetos</a>
          <a href="/estudos">Estudos</a>
          <a href="/#contato">Contato ↗</a>
        </nav>
      </header>
      <main>
        <div className="ab-intro">
          <div>
            <p className="meta"><span aria-hidden="true">✳</span> Blog de Alexandre Belo</p>
            <h1>Caderno <em>AB.</em></h1>
          </div>
          <p>Aqui eu mostro como escolho o que automatizar com IA, desenho a primeira versão e testo a ideia com quem vai usar o produto.</p>
        </div>
        <section aria-label="Artigos do blog" className="post-list">
          {!links.length && <p>Os próximos artigos de Alexandre Belo aparecerão aqui.</p>}
          {links.map((post, i) => (
            <a href={post.href} key={post.href}>
              <div className="meta">
                <span>{String(links.length - i).padStart(2, '0')} / {post.tags[0] || 'Produto'}</span>
                <span>{post.minutes} min de leitura</span>
              </div>
              <div><h2>{post.title}</h2><p>{post.description}</p></div>
              <b aria-hidden="true">↗</b>
            </a>
          ))}
        </section>
      </main>
      <footer><a href="/">← Portfólio</a><a href="/feed.xml">RSS</a><a href="/#contratar">Pedir proposta ↗</a></footer>
    </div>
  );
}
