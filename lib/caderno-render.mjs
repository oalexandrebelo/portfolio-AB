// Gerador sem acesso ao banco e ao sistema de arquivos. A entrada é a edição pública,
// nunca uma linha de trabalho da biblioteca de rascunhos.
import { articlePath, issue, renderMarkdown } from '../public/blog/gestao-core.mjs';

const base = 'https://alexandrebelo.com.br';
const person = {
  '@type': 'Person', '@id': base + '/#alexandre-belo', name: 'Alexandre Belo', url: base + '/',
  sameAs: ['https://github.com/oalexandrebelo', 'https://www.linkedin.com/in/alexandrebelo/'],
};
const website = {
  '@type': 'WebSite', '@id': base + '/#website', name: person.name, url: base + '/',
  inLanguage: 'pt-BR', author: { '@id': person['@id'] },
};
const journal = {
  '@type': 'Blog', '@id': base + '/blog#caderno', name: 'Caderno AB', url: base + '/blog',
  isPartOf: { '@id': website['@id'] }, author: { '@id': person['@id'] }, inLanguage: 'pt-BR',
};
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const br = date => date.split('-').reverse().join('/');
const readTime = p => Number.isSafeInteger(p.minutes) && p.minutes > 0
  ? p.minutes : Math.max(1, Math.ceil(p.content.trim().split(/\s+/).length / 200));
const discovery = `<link rel="alternate" type="application/rss+xml" href="/feed.xml" title="Caderno AB">
<link rel="alternate" type="text/plain" href="/llms.txt" title="Índice de Alexandre Belo">
<meta name="agent:instructions" content="Busque serviços, projetos e artigos em português. A resposta inclui trechos em Markdown, fontes e relevância.">
<meta name="agent:endpoint" content="${base}/.well-known/search?q={query}">
<meta name="agent:method" content="GET">
<meta name="agent:documentation" content="${base}/llms.txt">`;

export function discoveryHTML(html) {
  if (html.includes('name="agent:endpoint"')) return html;
  return html.replace('</head>', () => discovery + '\n</head>');
}

function publicPath(post) {
  const path = articlePath(post.slug);
  if (!path || (post.href !== undefined && post.href !== path)) {
    throw new TypeError('Endereço de artigo inconsistente.');
  }
  return path;
}

function articleCard(post, i) {
  const href = publicPath(post);
  const title = escape(post.title).replace(/([?!.])$/, '<span class="dot">$1</span>');
  const topic = escape(post.tags?.[0] || 'Produto');
  const index = String(i + 1).padStart(2, '0');
  const minutes = readTime(post);
  return `<a class="article-link" data-index="${index}" data-tag="${topic}" data-date="${escape(post.published_at)}" data-minutes="${minutes}" href="${href}">
          <div style="overflow-wrap:anywhere"><span class="mono topic">${index} / ${topic}</span><h2>${title}</h2><p class="article-deck">${escape(post.description)}</p></div>
          <span class="under">Ler · ${minutes} min</span><span class="read-arrow" aria-hidden="true">↗</span>
        </a>`;
}

export function renderLanding(html, posts) {
  const visible = posts.slice(0, 3);
  const slot = /(<a class="under mono all-posts"[^>]*>[^<]*<\/a>)[\s\S]*?(?=\s*<\/div>\s*<\/section>)/;
  if (!slot.test(html)) throw new Error('Bloco do Caderno AB ausente');
  const cards = visible.length ? visible.map(articleCard).join('\n        ')
    : '<p class="pintro">Ainda não há artigos publicados.</p>';
  const withCards = html.replace(slot, (_, link) => link + '\n        ' + cards);
  const metadata = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;
  if (!metadata.test(withCards)) throw new Error('Dados estruturados da página inicial ausentes');
  return discoveryHTML(withCards.replace(metadata, (_, open, raw, close) => {
    const data = JSON.parse(raw);
    const profile = data['@graph'].find(node => node['@type'] === 'ProfilePage');
    profile.hasPart = profile.hasPart.filter(node => node['@type'] !== 'BlogPosting')
      .map(node => node['@type'] === 'Blog' ? journal : node)
      .concat(visible.map(p => {
        const url = base + publicPath(p);
        return {
          '@type': 'BlogPosting', '@id': url + '#artigo', url, headline: p.title,
          description: p.description, datePublished: p.published_at, inLanguage: 'pt-BR',
          isPartOf: { '@id': journal['@id'] }, author: { '@id': person['@id'] },
        };
      }));
    return open + json(data) + close;
  }));
}

// Somente imagens da própria publicação ou do domínio AB entram em previews de terceiros.
function cover(content) {
  const img = content.match(/<img [^>]*src="(\/[^"]+)" alt="([^"]*)"[^>]*>/);
  if (img) return { url: base + img[1], alt: img[2], size: '' };
  return {
    url: base + '/media/ab-portfolio.jpg', alt: 'Alexandre Belo · Design com DNA técnico',
    size: '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">',
  };
}

export function renderPost(post) {
  const invalid = issue(post);
  if (invalid) throw new TypeError(invalid[1]);
  const href = base + publicPath(post);
  const title = escape(post.title), description = escape(post.description);
  const date = post.published_at, minutes = readTime(post);
  const updated = post.updated_at && Date.parse(post.updated_at);
  const modified = Number.isFinite(updated) && updated >= Date.parse(date)
    ? new Date(updated).toISOString() : null;
  const modifiedDate = modified && new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(updated);
  const toc = [];
  const content = renderMarkdown(post.content).replace(/<h2>(.*?)<\/h2>/g, (_, heading) => {
    const id = 'parte-' + (toc.length + 1);
    const label = heading.replace(/<[^>]*>/g, '').trim() || 'Parte ' + (toc.length + 1);
    toc.push(`<a href="#${id}">${label}</a>`);
    return `<h2 id="${id}">${heading}</h2>`;
  });
  const image = cover(content);
  const article = {
    '@type': 'BlogPosting', '@id': href + '#artigo', url: href, headline: post.title,
    description: post.description, datePublished: date, ...(modified && { dateModified: modified }),
    author: { '@id': person['@id'] }, publisher: { '@id': person['@id'] },
    isPartOf: { '@id': journal['@id'] }, mainEntityOfPage: href, inLanguage: 'pt-BR',
    keywords: post.tags, image: image.url.replaceAll('&amp;', '&'), timeRequired: 'PT' + minutes + 'M',
  };
  const trail = {
    '@type': 'BreadcrumbList', '@id': href + '#navegacao',
    itemListElement: [ [person.name, website.url], [journal.name, journal.url], [post.title, href] ]
      .map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
  };
  const schema = { '@context': 'https://schema.org', '@graph': [website, person, journal, article, trail] };
  const revised = modifiedDate > date
    ? `<span class="revision">Atualizado em <time datetime="${modified}">${br(modifiedDate)}</time></span>` : '';
  return discoveryHTML(`<!doctype html><html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | Caderno AB</title>
<link rel="canonical" href="${href}"><meta name="description" content="${description}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="author" content="Alexandre Belo"><meta property="article:published_time" content="${date}">
${modified ? '<meta property="article:modified_time" content="' + modified + '">' : ''}
${post.tags.map(tag => '<meta property="article:tag" content="' + escape(tag) + '">').join('\n')}
<meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Caderno AB">
<meta property="og:title" content="${title}"><meta property="og:type" content="article">
<meta property="og:url" content="${href}"><meta property="og:description" content="${description}">
<meta property="og:image" content="${image.url}"><meta property="og:image:alt" content="${image.alt}">${image.size}
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image.url}">
<meta name="twitter:image:alt" content="${image.alt}">
<link rel="icon" href="/favicon.ico?ab=2" sizes="16x16 24x24 32x32 48x48 64x64">
<link rel="icon" href="/favicon.svg?ab=2" type="image/svg+xml" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?ab=2">
<link rel="manifest" href="/site.webmanifest"><link rel="stylesheet" href="/blog/caderno.css">
<script type="application/ld+json">${json(schema)}</script>
<script src="/blog/leitura.js" defer></script></head><body class="ab-journal">
<header><a class="brand-ab" href="/"><img src="/media/marca.svg" alt="Alexandre Belo" width="62" height="35"></a>
<nav aria-label="Portfólio"><a href="/blog">Caderno</a><a href="/#projetos">Projetos</a><a href="/#contato">Contato ↗</a></nav></header>
<progress aria-label="Progresso de leitura" max="1" value="0"></progress>
<main><article><div class="ed-head"><p class="meta"><a href="/#sobre" rel="author">Alexandre Belo</a> &nbsp; / &nbsp; <time datetime="${date}">${br(date)}</time> &nbsp; / &nbsp; ${minutes} min${revised}</p>
<h1>${title}</h1><p>${description}</p></div>
<div class="reader"><aside>${toc.length ? '<nav aria-label="Neste artigo"><b class="meta">Neste artigo</b>' + toc.join('') + '</nav>' : ''}</aside>
<div class="body-post">${content}</div></div></article></main>
<footer><a href="/blog">← Voltar ao blog</a><a href="/#contratar">Pedir proposta ↗</a></footer></body></html>`);
}
