import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { issue, readTags, articlePath, slugify, validSlug, renderMarkdown, documentText, brazilDate } from '../../../public/blog/gestao-core.mjs';

import {inputCommand,bodyJSON} from '../../../lib/caderno-input.mjs';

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
    const data=inputCommand({action:'publish',article});
    assert.deepEqual(data,{acao:'publish',alvo:null,versao:null,texto:article});
    const stable={'decisoes-de-interface':'/decisoes.html','ferramentas-de-ia':'/caderno.html'};
    assert.equal(articlePath(article.slug),stable[article.slug]||'/blog/'+article.slug+'.html');
  }
});
test('O rascunho aceita texto parcial e a publicação exige dados completos',()=>{
  const short={...articles[0],title:'',content:'## Introdução\n\nIA, código & criação.'};
  assert.deepEqual(inputCommand({action:'save',article:short}).texto,short);
  assert.throws(()=>inputCommand({action:'publish',article:short}),{status:400});
  const long={...articles[0],content:'São Paulo '.repeat(18000)};
  assert.deepEqual(inputCommand({action:'publish',article:long}).texto,long);
  for(const change of [{published_at:'2999-01-01'},{tags:['vírgula,']},{content:'a'.repeat(200001)}]){
    assert.throws(()=>inputCommand({action:'publish',article:{...long,...change}}),{status:400});
  }
});
test('Cada alteração em um registro existente exige sua versão',()=>{
  const id='10000000-0000-4000-8000-000000000001';
  for(const action of ['unpublish','discard']){
    for(const args of [{},{id},{id,revision:0},{id,revision:1.1},{id:'x',revision:1}]){
      assert.throws(()=>inputCommand({action,...args}),{status:400});
    }
    assert.deepEqual(inputCommand({action,id,revision:7}),{acao:action,alvo:id,versao:7,texto:null});
  }
});
test('O painel exige JSON válido, mesma origem e limite medido em bytes',async()=>{
  const origin='https://alexandrebelo.com.br';
  const req=(body='{"x":"ç"}',extra={})=>new Request(origin+'/api/caderno/editor',{
    method:'POST',body,headers:{origin,'content-type':'application/json; charset=utf-8',...extra}
  });
  assert.deepEqual(await bodyJSON(req(),10),{x:'ç'});
  for(const change of [{origin:'https://outro.example'},{'content-type':'text/plain'},{'sec-fetch-site':'cross-site'}]){
    await assert.rejects(bodyJSON(req('{}',change),12),{status:403});
  }
  await assert.rejects(bodyJSON(req(),9),{status:413});
  for(const body of ['','[1]','null','{'])await assert.rejects(bodyJSON(req(body),10),{status:400});
});
test('O editor valida data civil brasileira, identifica URL e impede colisão com rotas internas',()=>{
  assert.equal(brazilDate(Date.parse('2027-01-01T01:30:00Z')),'2026-12-31');
  assert.equal(slugify('  São João & Inovação em UX! '),'sao-joao-inovacao-em-ux');
  assert.deepEqual(readTags('Design, #IA, ia, UX, ,'),['Design','IA','UX']);
  for(const id of ['','./../a','admin','gestao','a//b','./a','a?b','a b','ABC','a'.repeat(91)]) {
    assert.ok(!validSlug(id));
    assert.equal(articlePath(id),'');
    assert.throws(()=>inputCommand({action:'publish',article:{...articles[0],slug:id}}),{status:400});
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

