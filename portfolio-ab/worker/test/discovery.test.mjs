import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import catalog from '../../catalogo.json' with { type: 'json' };
import { readPosts } from '../../caderno.mjs';
import { publicRows } from '../../../lib/caderno-data.mjs';
import {
  portfolioData, llmsText, rss, searchQuery, rankDocuments, searchMarkdown, discoveryResponse
} from '../../../lib/ab-discovery.mjs';

const home = readFileSync(new URL('../../dist/index.html', import.meta.url),'utf8');
const index = portfolioData(home, catalog);
const rows = readPosts(fileURLToPath(new URL('../../../conteudo/blog/',import.meta.url)));
const posts = publicRows(rows.map(row=>row.post));

test('A busca usa o conteúdo visível do portfólio e ordena perguntas de compra por pertinência', () => {
  for(const [kind,count] of [['Pergunta',18],['Serviço',10],['Projeto',catalog.length]]) {
    assert.equal(index.filter(row=>row.kind===kind).length,count);
  }
  for(const [q,href] of [
    ['Quem é Alexandre Belo?', '/#sobre'],
    ['Como contratar Alexandre Belo?', '/#contato'],
    ['Como funciona um projeto de IA?', '/#processo'],
    ['CHATBOT', '/#entregas'],
    ['Quanto custa um projeto de inteligência artificial?', '/#duvidas'],
    ['A IA pode atender pelo WhatsApp?', '/#duvidas'],
    ['Licitacoes', '/#obra-lici'],
    ['AB-GESTOR', '/#obra-gestor'],
    ['O que automatizar primeiro com IA?', '/blog/automacao-com-ia.html']
  ]) {
    const hits=rankDocuments(index,posts,q);
    assert.equal(hits[0]?.href,href,q);
    assert.ok(hits.every((h,i)=>h.score>0 && h.score<=1 && (!i||hits[i-1].score>=h.score)));
    assert.match(searchMarkdown(hits),/Fonte · .*\(https:\/\/alexandrebelo.com.br\//);
  }
  assert.ok(rankDocuments(index,posts,'IA').length<=10);
  assert.deepEqual(rankDocuments(index,posts,'conteudoinexistente'),[]);
  assert.match(searchMarkdown([]),/Nenhum trecho/);
});

test('Feed, llms.txt e busca refletem a publicação atual e a retirada de um artigo sem links de gestão', () => {
  const article={
    ...posts[0],title:'Gestão & operações <AB>',description:'Exemplo para A & B',
    content:'Tarefa curta. '.repeat(75)+'A planilha contém um exemplo de palíndromo.',
    slug:'caso-novo',href:'/blog/caso-novo.html',tags:['IA & design']
  };
  const links = extra => [llmsText(index,extra),rss(extra),searchMarkdown(rankDocuments(index,extra,'palindromo'))];
  const [llms,feed,results]=links([article,...posts]);
  assert.match(results,/palíndromo/);
  assert.match(llms,/\.well-known\/search\?q=\{query\}/);
  assert.match(feed,/Gestão &amp; operações &lt;AB&gt;/);
  assert.match(feed,/<category>IA &amp; design<\/category>/);
  assert.equal(feed.match(/<item>/g).length,posts.length+1);
  for (const body of [llms,feed,results]) assert.ok(body.includes(article.href));
  const bad=[...posts,{...article,status:'draft'},{...article,href:'/blog/gestao.html'},{...article,href:'//example.com/'}];
  for (const body of links(bad)) {
    assert.ok(!body.includes(article.href));
    assert.doesNotMatch(body,/gestao\.html|example\.com|palíndromo/);
  }
  assert.deepEqual(rankDocuments(index,[],'palindromo'),[]);
  for(const p of posts) {
    assert.ok(llmsText(index,posts).includes(p.href));
    assert.ok(rss(posts).includes(p.href));
  }
});

test('GET rejeita consultas repetidas e longas antes da busca e entrega Markdown com UTF-8', async () => {
  const query=text=>searchQuery(new URLSearchParams(text));
  for(const raw of ['','q=++','q=a&q=b','q=ab%00cd','q='+'x'.repeat(241)]) assert.equal(query(raw),null);
  assert.equal(query('q=an%C3%A1lise+de+editais'),'análise de editais');
  const result=discoveryResponse('ação','text/markdown');
  assert.equal(result.headers.get('content-type'),'text/markdown; charset=utf-8');
  assert.equal(result.headers.get('cache-control'),'private, no-store');
  assert.equal(await result.text(),'ação');
});
