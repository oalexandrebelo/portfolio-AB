import type { Metadata } from 'next';
import { getAllPosts } from '@/lib/blog';
import indice from '../../public/blog/indice.json';

export const revalidate = 300;
const site = 'https://alexandrebelo.com.br';
const title = 'Caderno AB | IA e design de produto por Alexandre Belo';
const description = 'Como escolher uma tarefa para automatizar, testar um assistente de IA e desenhar produtos para quem vai usá-los. Artigos de Alexandre Belo.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: site + '/blog' },
  openGraph: {
    title, description, url: site + '/blog', locale: 'pt_BR',
    images: [site + '/media/ab-portfolio.jpg'],
  },
};

export default async function BlogPage() {
  const anteriores = await getAllPosts();
  const atuais = new Set(indice.map(post => post.slug));
  const links = [
    ...indice,
    ...anteriores.filter(post => !atuais.has(post.slug)).map(post => ({
      slug: post.slug,
      href: '/blog/' + encodeURIComponent(post.slug),
      title: post.title,
      description: post.description,
      tags: post.tags ?? [],
      minutes: parseInt(post.reading_time, 10) || Math.max(1, Math.ceil(post.content.split(/\s+/).length / 200)),
      published_at: post.published_at?.slice(0, 10) || '',
    })),
  ].sort((a, b) => b.published_at.localeCompare(a.published_at) || a.slug.localeCompare(b.slug));

  const blog = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': site + '/blog#caderno',
    name: 'Caderno AB',
    description,
    url: site + '/blog',
    inLanguage: 'pt-BR',
    author: { '@type': 'Person', name: 'Alexandre Belo', url: site + '/' },
    blogPost: links.map(post => ({
      '@type': 'BlogPosting',
      url: site + post.href,
      headline: post.title,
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
      <footer><a href="/">← Portfólio</a><a href="/#contratar">Pedir proposta ↗</a></footer>
    </div>
  );
}
