import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { issue, readTags, publication, slugify, validSlug, renderMarkdown, documentText, brazilDate } from '../../../public/blog/gestao-core.mjs';

const blog = fileURLToPath(new URL('../../../conteudo/blog/',import.meta.url));
const directory=process.env.AB_BLOG_DIR || blog;
const articles=readdirSync(directory).filter(name=>name.endsWith('.json'))
  .map(name=>JSON.parse(readFileSync(join(directory,name),'utf8')));

test('Os artigos publicados abrem, voltam ao arquivo original e têm destino de edição estável',()=>{
  assert.ok(articles.length>0);
  const ids=new Set();
  for(const article of articles) {
    assert.equal(issue(article),null);
    assert.ok(!ids.has(article.slug));
    ids.add(article.slug);
    assert.deepEqual(JSON.parse(documentText(article)),article);
    assert.ok(renderMarkdown(article.content).includes('<p>'));
    const data=publication(article,true);
    assert.equal(data.path,'conteudo/blog/'+article.slug+'.json');
    assert.equal(data.href,'https://github.com/oalexandrebelo/portfolio-AB/edit/main/'+data.path);
    assert.equal(data.prefill,false);
  }
});
test('A abertura de artigo novo preserva acentos, parágrafos e conteúdo longo',()=>{
  const short={...articles[0],content:'## Introdução\n\nIA, código & criação.'};
  const {href,body,prefill,path}=publication(short);
  assert.equal(prefill,true);
  assert.equal(new URL(href).searchParams.get('filename'),path);
  assert.equal(new URL(href).searchParams.get('value'),body);
  const long=publication({...short,content:'São Paulo '.repeat(18000)});
  assert.ok(long.href.length<500);
  assert.equal(new URL(long.href).searchParams.has('value'),false);
  assert.ok(JSON.parse(long.body).content.length===180000);
});
test('O editor valida data civil brasileira, identifica URL e impede colisão com rotas internas',()=>{
  assert.equal(brazilDate(Date.parse('2027-01-01T01:30:00Z')),'2026-12-31');
  assert.equal(slugify('  São João & Inovação em UX! '),'sao-joao-inovacao-em-ux');
  assert.deepEqual(readTags('Design, #IA, ia, UX, ,'),['Design','IA','UX']);
  for(const id of ['','./../a','admin','gestao','a//b','./a','a?b','a b','ABC','a'.repeat(91)]) {
    assert.ok(!validSlug(id));
    assert.throws(()=>publication({...articles[0],slug:id}));
  }
  assert.equal(issue({...articles[0],published_at:'2027-02-29'})[0],'published_at');
  assert.equal(issue({...articles[0],content:'\n\t '})[0],'content');
});
test('O Markdown preserva hierarquia, blocos, citações e destinos locais',()=>{
  const html=renderMarkdown('## Título\n\n**forte** e *itálico* e `trecho`\n\n> Fala\n\n- um\n- dois\n\n1. oi\n\n[mais](/blog) [a](#contato)\n\n```ts\nlet value = 1;\n```');
  for (const token of ['<h2>Título</h2>','<strong>forte</strong>','<em>itálico</em>','<code>trecho</code>','<blockquote>Fala</blockquote>','<ul>','<ol>','href="/blog"','href="#contato"','<pre><code>let value = 1;</code></pre>']) assert.ok(html.includes(token),token);
});
test('O conteúdo escrito não injeta HTML ativo na prévia nem no artigo publicado',()=>{
  assert.equal(renderMarkdown('<b>texto</b>'),'<p>&lt;b&gt;texto&lt;/b&gt;</p>');
  assert.equal(renderMarkdown('```\n<img src=x>\n```'),'<pre><code>&lt;img src=x&gt;</code></pre>');
  for (const url of ['javascript:alert','DATA:text/html,aaa','//outra.origem','/\\outra.origem','https://user@servidor/']) {
    assert.doesNotMatch(renderMarkdown('[texto]('+url+') ![imagem]('+url+')'),/<(?:a|img)\s/);
  }
  const escaped=renderMarkdown('![texto" x="y](/media/marca.svg)');
  assert.ok(escaped.includes('alt="texto&quot; x=&quot;y"'));
});

