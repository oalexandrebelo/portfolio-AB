import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publishPosts,readPosts} from '../../caderno.mjs';
import {fileURLToPath} from 'node:url';

const folder=fileURLToPath(new URL('../../../conteudo/blog/',import.meta.url));
const original=readPosts(folder);
const read=path=>readFileSync(path,'utf8');
const sample=original[0].post;

test('A edição de uma leitura mantém o endereço histórico e os links dos projetos',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'caderno-ab-'));
  try{
    const source=join(tmp,'fontes'), dest=join(tmp,'public');
    mkdirSync(source);mkdirSync(dest);
    const put=post=>writeFileSync(join(source,post.slug+'.json'),JSON.stringify(post));
    const media=new URL('../../dist/',import.meta.url);
    writeFileSync(join(dest,'ab-inicio.html'),read(new URL('index.html',media)));
    writeFileSync(join(dest,'llms.txt'),read(new URL('llms.txt',media)));
    const first=original.find(({file})=>file==='decisoes.html');
    assert.ok(first);
    put({...first.post,content:first.post.content+'\n\n## Notas de revisão\n\n[Contato](/#contato)'});
    put({...sample,slug:'artigo-de-verificacao',title:'Revisão <AB>',published_at:'2027-01-02'});
    publishPosts(source,dest);
    const revised=read(join(dest,'decisoes.html'));
    assert.match(revised,/href="#parte-\d+">Notas de revisão/);
    assert.match(revised,/href="\/#contato"/);
    const homepage=read(join(dest,'ab-inicio.html'));
    assert.match(homepage,/href="\/blog\/artigo-de-verificacao.html"/);
    assert.match(homepage,/Revisão &lt;AB&gt;/);
    assert.match(read(join(dest,'blog/artigo-de-verificacao.html')),/rel="canonical" href="https:\/\/alexandrebelo.com.br\/blog\/artigo-de-verificacao.html"/);
    assert.equal(JSON.parse(read(join(dest,'blog/artigos.json'))).length,2);
    assert.match(read(join(dest,'llms.txt')),/artigo-de-verificacao.html/);
    writeFileSync(join(source,'arquivo-incorreto.json'),JSON.stringify(sample));
    assert.throws(()=>readPosts(source),/Arquivo e endereço diferentes/);
  }finally{rmSync(tmp,{recursive:true,force:true})}
});
