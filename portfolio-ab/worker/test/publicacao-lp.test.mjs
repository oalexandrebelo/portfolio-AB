import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import config from '../../../next.config.mjs';
import * as closed from '../../../app/api/editorial-indisponivel/route.js';

const read = name => readFileSync(new URL('../../dist/'+name, import.meta.url), 'utf8');
test('As rotas de gestão antigas são isoladas antes dos arquivos estáticos', async () => {
  const { beforeFiles } = await config.rewrites();
  for (const route of ['/blog/gestao.html','/blog/gestao.css','/blog/gestao.js','/blog/admin/:path*','/api/caderno/editor/:path*','/api/caderno/session/:path*','/api/blog/posts/:path*']) {
    assert.equal(beforeFiles.find(r=>r.source===route)?.destination, '/api/editorial-indisponivel', route);
  }
  for(const method of ['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS']) {
    const res=await closed[method]();
    assert.equal(res.status,404);
    assert.match(res.headers.get('cache-control'),/no-store/);
    assert.equal(await res.text(),'');
  }
  assert.equal(beforeFiles.find(r=>r.source==='/blog/indice.json')?.destination, '/api/caderno/catalogo/indice');
});
test('A LP aponta para páginas públicas, sem controles locais de edição', () => {
  const home=read('index.html');
  const ui=read('ui.js'), refino=read('refino-lp.js');
  for(const key of ['trecho','hero-filme','levar-plano','proof-project','proof-reading','hours-year','mapa-menu']) {
    assert.equal(home.split('id="'+key+'"').length,2,key);
  }
  assert.doesNotMatch(home+refino+ui, /chatgpt\.site|\/#ler\/|caderno-local|painel\.mjs|gestao\.html|ab\.caderno\.local/);
  for (const key of ['mente','lici','nexux']) {
    assert.ok(home.includes('id="obra-'+key+'"'));
    assert.ok(refino.includes("'"+key+"'"));
  }
  assert.match(home,/edital fictício/);
  assert.match(home,/id="share-hours" disabled/);
});

test('O link do blog tem uma única seta nas folhas de estilo ativas', () => {
  const styles = [...read('index.html').matchAll(/<link rel="stylesheet" href="([\w-]+\.css)"/g)]
    .map(match => read(match[1])).join('\n');
  const arrows = styles.match(/#main-links\s+a\[href="\/blog"\]::?(?:before|after)\s*\{[^}]*content\s*:\s*['"]↗['"]/g);
  assert.equal(arrows?.length, 1);
});
