import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { articlePath, issue, renderMarkdown, documentText } from '../public/blog/gestao-core.mjs';

const canonical='https://alexandrebelo.com.br';
const originals={
  'decisoes-de-interface':'8a68a328d02299db9e71a38bc460df273a3539089a176747d31eb9182293551a',
  'ferramentas-de-ia':'ab85e80580cacede1d38a302f77a40776da937ccd94800d0ce29ac4e2ef098cd'
};
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const minutes=p=>Math.max(1,Math.ceil(p.content.trim().split(/\s+/).length/200));
export function readPosts(source) {
  return readdirSync(source).filter(n=>n.endsWith('.json')).map(n=>{
    const raw=readFileSync(join(source,n),'utf8');
    const post=JSON.parse(raw);
    const error=issue(post);
    if(error)throw Error(n+' · '+error.join(' / '));
    if(n!==post.slug+'.json')throw Error('Arquivo e endereço diferentes em '+n);
    const file=articlePath(post.slug).slice(1);
    const digest=originals[post.slug];
    // Os dois ensaios mantêm sua composição editorial até a primeira revisão.
    const designed=digest && digest===createHash('sha256').update(raw).digest('hex');
    return { post:JSON.parse(documentText(post)), file, designed };
  }).sort((a,b)=>b.post.published_at.localeCompare(a.post.published_at)||a.post.slug.localeCompare(b.post.slug));
}

export function articleHTML({post:p,file}) {
  const href=canonical+'/'+file;
  const schema={'@context':'https://schema.org','@type':'BlogPosting',headline:p.title,
    description:p.description,datePublished:p.published_at,author:{'@type':'Person',name:'Alexandre Belo',url:canonical+'/'},
    isPartOf:{'@type':'Blog','@id':canonical+'/blog#caderno',name:'Caderno AB',url:canonical+'/blog'},
    mainEntityOfPage:href,inLanguage:'pt-BR',keywords:p.tags, image:canonical+'/media/ab-portfolio.jpg'};
  let count=0;const toc=[];
  const content=renderMarkdown(p.content).replace(/<h2>(.*?)<\/h2>/g,(_,text)=>{
    count++;
    toc.push('<a href="#parte-'+count+'">'+text.replace(/<[^>]*>/g,'')+'</a>');
    return '<h2 id="parte-'+count+'">'+text+'</h2>';
  });
  return `<!doctype html><html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(p.title)} | Caderno AB</title>
<link rel="canonical" href="${href}"><meta name="description" content="${escape(p.description)}">
<meta name="author" content="Alexandre Belo"><meta property="article:published_time" content="${p.published_at}">
<meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Caderno AB">
<meta property="og:title" content="${escape(p.title)}"><meta property="og:type" content="article">
<meta property="og:url" content="${href}"><meta property="og:description" content="${escape(p.description)}">
<meta property="og:image" content="${canonical}/media/ab-portfolio.jpg">
<link rel="icon" href="/favicon.ico?ab=2" sizes="16x16 24x24 32x32 48x48 64x64">
  <link rel="icon" href="/favicon.svg?ab=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png?ab=2">
  <link rel="manifest" href="/site.webmanifest"><link rel="stylesheet" href="/blog/caderno.css">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
<script src="/blog/leitura.js" defer></script></head><body class="ab-journal">
<header><a class="brand-ab" href="/"><img src="/media/marca.svg" alt="Alexandre Belo" width="62" height="35"></a>
<nav><a href="/blog">Caderno</a><a href="/#projetos">Projetos</a><a href="/#contato">Contato ↗</a></nav></header>
<progress aria-label="Progresso de leitura" max="1" value="0"></progress>
<main><article><div class="ed-head"><p class="meta"><a href="/#sobre" rel="author">Alexandre Belo</a> &nbsp; / &nbsp; <time datetime="${p.published_at}">${p.published_at.split('-').reverse().join('/')}</time> &nbsp; / &nbsp; ${minutes(p)} min</p>
<h1>${escape(p.title)}</h1><p>${escape(p.description)}</p></div>
<div class="reader"><aside>${toc.length?'<nav aria-label="Neste artigo"><b class="meta">Neste artigo</b>'+toc.join('')+'</nav>':''}</aside>
<div class="body-post">${content}</div></div></article></main>
<footer><a href="/blog">← Voltar ao blog</a><a href="/#contratar">Pedir proposta ↗</a></footer></body></html>`;
}

export function publishPosts(source, dest) {
  const rows=readPosts(source);
  const save=(file,body)=>writeFileSync(join(dest,file),body);
  const read=file=>readFileSync(join(dest,file),'utf8');
  mkdirSync(join(dest,'blog'),{recursive:true});
  const index=[];
  for(const row of rows){
    const {post,file,designed}=row;
    if(!designed)save(file,articleHTML(row));
    index.push({...post,href:'/'+file,minutes:minutes(post)});
  }
  save('blog/artigos.json',JSON.stringify(rows.map(r=>r.post)));
  save('blog/indice.json',JSON.stringify(index.map(({content,...meta})=>meta)));
  const cards=index.slice(0,3).map(({title,href,description,minutes,tags,published_at},i)=>{
    const text=escape(title),last=/[?!.]$/.test(text)?text.slice(-1):'';
    const info='data-index="'+String(i+1).padStart(2,'0')+'" data-tag="'+escape(tags[0]||'Produto')+
      '" data-date="'+published_at+'" data-minutes="'+minutes+'" data-deck="'+escape(description)+'"';
    return '<a class="article-link" '+info+' href="'+href+'"><h2>'+
      (last?text.slice(0,-1)+'<span class="dot">'+last+'</span>':text)+'</h2><span class="under">Ler · '+minutes+' min</span></a>';
  });
  const landing=read('ab-inicio.html');
  const slot=/(<a class="under mono all-posts"[^>]*>[^<]*<\/a>)[\s\S]*?(?=\s*<\/div>\s*<\/section>)/;
  if(!slot.test(landing))throw Error('Bloco do Caderno AB ausente');
  const withCards=landing.replace(slot,(_,link)=>link+'\n        '+cards.join('\n        '));
  // O catálogo editorial usado no build também alimenta os dados estruturados da LP.
  const metadata=/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;
  save('ab-inicio.html',withCards.replace(metadata,(_,open,json,close)=>{
    const data=JSON.parse(json);
    const profile=data['@graph'].find(node=>node['@type']==='ProfilePage');
    profile.hasPart=profile.hasPart.filter(node=>node['@type']!=='BlogPosting').concat(
      index.slice(0,3).map(p=>({'@type':'BlogPosting',url:canonical+p.href,headline:p.title,datePublished:p.published_at}))
    );
    return open+JSON.stringify(data).replaceAll('<','\\u003c')+close;
  }));
  save('llms.txt',read('llms.txt').split('## Páginas')[0]+'## Páginas\n\n- [Portfólio]('+canonical+'/)\n- [Caderno AB]('+canonical+'/blog)\n'+
    index.map(p=>'- ['+p.title+']('+canonical+p.href+')').join('\n')+'\n\n## Projetos'+read('llms.txt').split('## Projetos').at(-1));
}
