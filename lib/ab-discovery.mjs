// Conteúdo público para busca e assinaturas. Nenhuma leitura de rascunhos ou de sessões.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { articlePath } from '../public/blog/gestao-core.mjs';

const origin = 'https://alexandrebelo.com.br';
const endpoint = origin + '/.well-known/search';
const author = 'Alexandre Belo';

// Os três canais recebem exclusivamente a projeção pública do Caderno.
// Nem a listagem compilada no deploy nem os links da gestão entram nos resultados.
function articles(posts) {
  return posts.filter(p => p && p.href && p.href === articlePath(p.slug)
    && (!p.status || p.status === 'published') && /^\d{4}-\d{2}-\d{2}$/.test(p.published_at));
}

export function portfolioData(markup, projects) {
  const graph = JSON.parse(markup.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const item = type => graph.find(node => node['@type'] === type);
  const profile = item('Person');
  const faq = item('FAQPage').mainEntity;
  const offers = item('OfferCatalog').itemListElement;
  return [
    {
      kind: 'Perfil', title: profile.name, href: '/#sobre',
      summary: profile.jobTitle + ' em Goiás. ' + item('ProfilePage').description,
      terms: profile.knowsAbout.join(' ')
    },
    {
      kind: 'Contato', title: 'Contato e proposta', href: '/#contato',
      summary: 'Descreva a tarefa, quem a executa e as ferramentas em uso. Fale com Alexandre Belo pelo WhatsApp no portfólio ou pelo e-mail ' + profile.email + '.',
      terms: 'contratar orçamento contato e-mail'
    },
    {
      kind: 'Processo', title: 'Como funciona um projeto de IA?', href: '/#processo',
      summary: 'Observo a rotina da equipe, defino o problema, comparo alternativas, monto um protótipo e testo o resultado com quem faz o trabalho.',
      terms: 'etapas design thinking empatia definição ideação prototipagem teste'
    },
    ...offers.map(({itemOffered:s}) => ({
      kind: 'Serviço', title:s.name, summary:s.description, href:'/#entregas', terms:'serviços de IA'
    })),
    ...faq.map(q => ({
      kind: 'Pergunta', title:q.name, summary:q.acceptedAnswer.text, href:'/#duvidas', terms:'dúvidas sobre IA'
    })),
    ...projects.map(p => ({
      kind:'Projeto', title:p.name, summary:p.desc, href:'/#obra-'+p.id, terms:p.field+' projeto',
      body:[p.detail,p.note].filter(Boolean).join('\n')
    }))
  ];
}

let staticIndex;
export function portfolioIndex(projects) {
  // Só as seções fixas do artefato de build entram neste índice em memória.
  staticIndex ??= portfolioData(readFileSync(join(process.cwd(),'public','ab-inicio.html'),'utf8'), projects);
  return staticIndex;
}

const clean = s => String(s).replace(/[\x00-\x1f\x7f\u2028\u2029]/g,' ').replace(/\s+/g,' ').trim();
const md = s => clean(s).replace(/[\\`*_{}\[\]()<>#!|~]/g,'\\$&');
const source = row => '['+md(row.title)+']('+origin+row.href+')';

export function llmsText(index, posts) {
  const link = row => '- '+source(row)+' — '+md(row.summary);
  const entries = group => index.filter(row=>row.kind===group).map(link).join('\n');
  const parts = [
    '# '+author,
    '> '+md(index.find(row=>row.kind==='Perfil').summary),
    '## Páginas',
    '- [Portfólio]('+origin+'/)\n'+entries('Perfil')+'\n'+entries('Contato')+'\n'+entries('Processo'),
    '## Busca para agentes',
    'Use GET '+endpoint+'?q={query} com uma pergunta ou termos em português, em UTF-8 e codificados na URL. O parâmetro q aceita de 1 a 240 caracteres. A busca textual devolve até dez trechos públicos em Markdown com fonte e relevância. A pontuação indica correspondência com a busca.',
    '- [Exemplo para atendimento pelo WhatsApp]('+endpoint+'?q=atendimento%20WhatsApp)\n- [Mapa do site]('+origin+'/sitemap.xml)\n- [Feed RSS]('+origin+'/feed.xml)',
    '## Serviços', entries('Serviço'),
    '## Caderno AB',
    ['- [Todos os artigos]('+origin+'/blog)', ...articles(posts).slice(0,50).map(p=>link({...p,summary:p.description}))].join('\n'),
    '## Projetos', entries('Projeto'),
    '## Perguntas e respostas', entries('Pergunta')
  ];
  return parts.join('\n\n')+'\n';
}

const stop = new Set('a ao aos as com como da das de do dos e em eu faz fazer ha me meu minha na nas no nos o os ou para pelo pela por que qual quais quem quanto quanta quantos quantas preciso se seu sua um uma uns umas voce quero'.split(' '));
const variants = new Map();
for (const family of [
  'ia ai', 'whatsapp whats wpp', 'automacao automacoes automatizacao automatizar automatizado automatizada automatizadas',
  'custo custos custa custam preco precos valor valores', 'proposta propostas orcamento orcamentos',
  'prazo prazos demora tempo', 'integracao integracoes integrar conectar conecto conecta',
  'atendimento atender atende atendem', 'assistente assistentes chatbot chatbots',
  'licitacao licitacoes', 'edital editais', 'documento documentos', 'projeto projetos',
  'servico servicos', 'site sites', 'sistema sistemas', 'aplicativo aplicativos app apps',
  'empresa empresas', 'artigo artigos blog', 'produto produtos', 'dados dado', 'cliente clientes',
  'agenda agendar agendamento', 'clinica clinicas', 'treino academia exercicios',
  'analisar analise analisa', 'proteger protege protecao', 'criar cria criacao'
]) {
  const forms=family.split(' ');
  for (const word of forms) variants.set(word,forms[0]);
}

function tokens(source) {
  const words = source.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/\binteligencia\s+artificial\b/g,'ia').match(/[a-z0-9]+/g) || [];
  return words.filter(w=>!stop.has(w)).map(w=>variants.get(w)||w);
}

export function searchQuery(params) {
  const values=params.getAll('q');
  if(values.length!==1) return null;
  const q=values[0].trim();
  return q && q.length<=240 && !/[\x00-\x1f\x7f]/.test(q) ? q : null;
}

function excerpt(text) {
  const value = clean(text).replace(/\[([^\]\n]{1,240})\]\([^)]{1,2000}\)/g,'$1')
    .replace(/^(?:#{1,6}|[-*>]|\d+\.)\s+/,'').replace(/[*_`]/g,'');
  return value.length<=360 ? value : value.slice(0,360).replace(/\s+\S*$/,'')+'…';
}

// Um resultado por documento. Para textos longos, extraímos o parágrafo mais relevante.
// Só um conjunto limitado de termos da consulta participa da pontuação.
export function rankDocuments(portfolio, posts, q) {
  const terms=[...new Set(tokens(q))].slice(0,24);
  if (!terms.length) return [];
  const documents = [...portfolio,...articles(posts).map(p=>({
    kind:'Artigo', title:p.title, href:p.href, summary:p.description, body:p.content,
    terms:'artigo '+(p.tags||[]).join(' ')
  }))];
  // Em consultas compostas, uma menção genérica a “IA” ou “projeto” não
  // deve superar o assunto específico que o visitante procura.
  const weights = terms.map(t => ['ia','projeto','ab','empresa'].includes(t) ? .33 : 1);
  const sum = weights.reduce((a,b)=>a+b,0);
  const phrase = terms.join(' ');
  const ranked=[];
  for(const doc of documents) {
    const heading=tokens(doc.title), title=new Set(heading);
    const label=new Set(tokens(doc.terms||''));
    const base=terms.map(t=>title.has(t) ? 1 : label.has(t) ? .72 : 0);
    let best=0, passage='';
    const consider = (part, weight)=>{
      const text=excerpt(part);
      if(!text) return;
      const words=new Set(tokens(text));
      let total=0, matches=0;
      for(let i=0;i<terms.length;i++){
        const signal=Math.max(base[i],words.has(terms[i])?weight:0);
        if(signal) matches+=weights[i];
        total += signal*weights[i];
      }
      const relevance=(total*.65+matches*.35)/sum;
      if(relevance>best){best=relevance;passage=text}
    };
    consider(doc.summary,.63);
    if (doc.body && best<1) {
      for(const line of doc.body.split(/\n+/)) {
        // Uma pequena sobreposição preserva expressões que atravessam o limite.
        for(let offset=0; offset<line.length; offset+=320) {
          consider(line.slice(offset,offset+400),.5);
          if(offset+360>=line.length)break;
        }
      }
    }
    if (best===0) continue;
    const exact=heading.join(' ')===phrase;
    ranked.push({title:doc.title,href:doc.href,kind:doc.kind,text:passage,score:exact?1:best*.96});
  }
  const order=ranked.sort((a,b)=>b.score-a.score);
  const cutoff=Math.max(.18,(order[0]?.score||0)*.43);
  return order.filter(r=>r.score>=cutoff).slice(0,10);
}

export function searchMarkdown(results) {
  if(!results.length) return '# Busca no portfólio de Alexandre Belo\n\nNenhum trecho encontrado. Consulte o [índice público]('+origin+'/llms.txt).\n';
  return '# Busca no portfólio de Alexandre Belo\n\n'+results.map(r=>
    '## '+md(r.title)+'\n\n'+md(r.text)+'\n\nFonte · '+source(r)+'  \n'+r.kind+' · Relevância '+r.score.toFixed(3)
  ).join('\n\n')+'\n';
}

// RSS 2.0 usa datas RFC 822 e texto XML válido, inclusive em títulos e temas digitados no painel.
function xml(value) {
  return String(value).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
}
export function rss(posts) {
  const rows=articles(posts).slice(0,50);
  const items=rows.map(p=>{
    const url=xml(origin+p.href);
    const when=new Date(p.published_at+'T00:00:00-03:00').toUTCString();
    return '<item><title>'+xml(p.title)+'</title><link>'+url+'</link><guid isPermaLink="true">'+url+'</guid>'+
      '<pubDate>'+when+'</pubDate><description>'+xml(p.description)+'</description>'+
      (p.tags||[]).map(t=>'<category>'+xml(t)+'</category>').join('')+'</item>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'+
    '<title>Caderno AB · Alexandre Belo</title><link>'+origin+'/blog</link>'+
    '<description>Artigos de Alexandre Belo sobre inteligência artificial, automação e design de produto.</description>'+
    '<language>pt-BR</language><atom:link href="'+origin+'/feed.xml" rel="self" type="application/rss+xml"/>'+
    items.join('\n')+'</channel></rss>\n';
}

export function discoveryResponse(text, type, status=200) {
  return new Response(text,{status,headers:{
    'Link':'<'+origin+'/feed.xml>; rel="alternate"; type="application/rss+xml", <'+origin+'/llms.txt>; rel="help"; type="text/plain"',
    ...(status===503?{'Retry-After':'60'}:{}),
    'Content-Type':type+'; charset=utf-8',
    'Content-Language':'pt-BR',
    'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff',
    'X-Robots-Tag':'noindex, follow'
  }});
}
