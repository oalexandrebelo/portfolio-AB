// Verificação estática e local. Não contata os sites públicos nem o sistema privado.
import assert from 'node:assert/strict';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {resolve, dirname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
import {gerar, lerJpeg} from './projeto.mjs';

const dir = fileURLToPath(new URL('./dist/',import.meta.url));
const ler = caminho => readFileSync(resolve(dir, caminho), 'utf8');
const home = ler('index.html'), blog = ler('caderno.html'), js = ler('galeria.js');
const catalogo = JSON.parse(ler('../catalogo.json'));
const total = catalogo.length;
const contar = (texto, regex) => [...texto.matchAll(regex)].length;
const trecho = (texto, regex, nome) => {
  const m = texto.match(regex);
  assert(m, 'Bloco ausente: ' + nome);
  return m[0];
};

// Símbolo original estático, sem camadas animadas.
assert.match(home, /class="brand"[^>]*><img src="media\/marca.svg"/);
assert.match(home, /class="signature" src="media\/negativo\.svg"/);
assert(!/animateTransform|<animate\b|@keyframes/i.test(ler('media/marca.svg')+ler('media/negativo.svg')));
assert(!/mark\.style\.(?:transform|rotate)/.test(ler('orbit.js')));
for (const page of [blog,ler('decisoes.html')])assert(page.includes('src="ab-leitura.js"'));
for (const module of ['ab-mapa','ab-galeria','dobras'])assert(home.includes('src="'+module+'.js"'));
assert(!home.includes('ab-orbit')&&!ler('orbit.js').includes('updateOrbit'));
assert(!/ruralin/i.test(home+js+JSON.stringify(catalogo)));
assert(catalogo.some(p=>p.id==='rural'));
assert(home.indexOf('id="projetos"')<home.indexOf('id="entregas"'));
assert(!/id="atividade"|href="#atividade"|src="activity.js"|href="activity.css"/.test(home));
assert(home.includes('id="abrir-codigo"') && home.includes('<dialog id="codigo"'));
assert(home.indexOf('id="contato"')>home.indexOf('id="caderno"'));
assert(home.includes('href="/blog">Blog</a>') && home.includes('id="challenge"'));
assert(!home.includes('Vamos conversar?'));
for(const file of ['entrada','negocio'])assert(home.includes('src="'+file+'.js"')&&home.includes('href="'+file+'.css"'));
assert.equal(statSync(resolve(dir,'media/trajeto.bin')).size,28000 * 11);
assert(home.includes('src="trajeto.js"') && home.includes('href="#contratar"'));
const daily=JSON.parse(ler('../arte/dias.json')).daily;
const source=JSON.parse(ler('../arte/github.json'));
const commits=Object.entries(source.public_by_repo).filter(([,repo])=>repo.year_2026).sort(([,a],[,b])=>b.year_2026-a.year_2026);
const shown=new Map(JSON.parse(ler('activity.js').match(/const byDate = new Map\((.*)\);/)[1]));
assert.equal(Object.keys(daily).length,365);
assert.equal(commits.length,9);
assert(home.includes('href="https://github.com/oalexandrebelo"'));
for (const [date,sample] of Object.entries(daily)) {
  const values=shown.get(date)??{};
  assert.equal(Object.values(values).reduce((n,x)=>n+x,0),sample.total);
  for(const [key,n] of Object.entries(values))assert.equal(sample.repositories[commits[key][0]],n);
}
for(const [id,[name,r]] of commits.entries()){
  const totalRepo=[...shown.values()].reduce((n,x)=>n+(x[id]||0),0);
  assert.equal(totalRepo,r.year_2026);
  assert.ok(name.startsWith('oalexandrebelo/'));
}
assert.equal(Object.values(daily).reduce((total,d)=>total+d.total,0),source.public_commits_2026);
const esperado = gerar(catalogo, home, js);
assert(esperado.home === home, 'A galeria HTML diverge do catálogo. Execute node projeto.mjs gerar.');
assert(esperado.galeria === js, 'Os dados do diálogo divergem do catálogo. Execute node projeto.mjs gerar.');
assert(total >= 12);
assert.deepEqual(catalogo.slice(0,4).map(p => p.name), ['Nexux Lend','AB-LICI','AB-GESTOR','DoneFitt']);
const galeria = trecho(home, /<section\b[^>]*\bid="projetos"[^>]*>[\s\S]*?<\/section>/, 'projetos');
assert(galeria.includes('Portfólio / ' + total + ' projetos'));
assert(galeria.includes('>' + total + ' / ' + total + '</span>'));
for (const controle of ['data-filter=""','data-filter="produto"','data-filter="web"','data-mode="ascii"','data-mode="imagem"','type="search"']) {
  assert(galeria.includes(controle), 'Controle de galeria ausente: ' + controle);
}
const cartoes = [...galeria.matchAll(/<article class="project [^"]*"[\s\S]*?<\/article>/g)];
const detalhes = JSON.parse(trecho(js, /^const data=\[[\s\S]*?^\];/m, 'dados da galeria').slice('const data='.length, -1));
assert.equal(cartoes.length, total);
assert.equal(detalhes.length, total);
for (const [i, p] of catalogo.entries()) {
  const cartao = cartoes[i][0];
  assert.equal(detalhes[i].name, p.name);
  assert(cartao.includes('id="obra-' + p.id + '"') && cartao.includes('data-kind="' + p.type + '"'), p.name);
  assert(cartao.includes('class="case-btn mono" data-case="' + i + '"'), p.name);
  assert.equal(contar(cartao, /<canvas aria-hidden="true"><\/canvas>/g), 1);
  const imagem = p.id === 'gestor' ? 'media/previas/gestor-difuso.jpg' : 'media/previas/' + p.id + '.jpg';
  assert(cartao.includes('src="' + imagem + '"'), imagem);
  lerJpeg(resolve(dir, imagem));
  if (p.id === 'gestor') {
    assert(!('url' in p || 'system' in p));
    assert(!existsSync(resolve(dir, 'media/previas/gestor.jpg')), 'Não publique a versão anterior do painel.');
    assert(js.includes("img.src=card.querySelector('img').src"), 'O diálogo deve usar a mesma imagem protegida da prévia.');
    assert(!/href=/.test(cartao));
    assert(cartao.includes('class="preview" data-case="2"') && p.note.includes('anonimizada') && cartao.includes('Acesso privado'));
  } else {
    const links = [...cartao.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1].replaceAll('&#39;', "'").replaceAll('&amp;', '&'));
    assert.deepEqual(links, [p.url, p.url], p.name);
  }
}
const dialogo = trecho(home, /<dialog id="detalhes"[\s\S]*?<\/dialog>/, 'diálogo de projetos');
for (const seletor of ['case-title','case-meta','case-copy','case-text','case-actions','visual','dismiss','next-project']) {
  assert(dialogo.includes(seletor) && js.includes(seletor), 'Diálogo incompleto: ' + seletor);
}
assert(js.includes('dialog.showModal()') && js.includes('dialog.close()'));
assert(home.includes('src="galeria.js"') && home.includes('src="ui.js"'));
const etapas = trecho(home, /<div class="receipt mono">[\s\S]*?<\/ol>/, 'etapas');
assert.deepEqual([...etapas.matchAll(/<div>([^<]+)<small>/g)].map(m=>m[1]),['Empatia','Definição','Ideação','Prototipagem','Teste']);
assert(!etapas.includes('AB-LICI'));
assert.equal(contar(etapas, /<li\b/g), 5, 'Plano de trabalho');
const entregas = trecho(home, /<section id="entregas"[\s\S]*?<\/section>/, 'entregas');
assert.equal(contar(entregas, /<article\b/g), 10, 'Entregas');
const faq = trecho(home, /<section [^>]*id="duvidas"[\s\S]*?<\/section>/, 'perguntas');
assert.equal(contar(faq, /<details\b/g), 18, 'Perguntas');
assert.equal(contar(faq, /<summary\b/g), 18, 'Resumos das perguntas');
assert(home.includes('href="caderno.html"') && blog.includes('href="/blog"') && ler('decisoes.html').includes('href="/blog"'));
const sumario = trecho(blog, /<nav class="contents"[\s\S]*?<\/nav>/, 'sumário do blog');
const ferramentas = [...blog.matchAll(/<section class="article-tool" id="([^"]+)"/g)];
assert.equal(ferramentas.length, 10);
for (const [,id] of ferramentas) assert(sumario.includes('href="#' + id + '"'), 'Sumário: ' + id);
assert.equal(contar(blog, /<a class="source-link" href="https:\/\//g), 10, 'Fontes do blog');

// Referências relativas, fragmentos e IDs das páginas, arquivos de estilo, scripts e imagens.
const paginas = new Map([['index.html',home],['caderno.html',blog],['decisoes.html',ler('decisoes.html')]]);
const recursos = new Set();
function verificar(origem, ref) {
  if (/^(?:https:|mailto:|tel:|data:)/i.test(ref)) return;
  assert(!/^(?:[a-z]+:|\/\/)/i.test(ref), 'Destino inesperado: ' + ref);
  if(ref==='/blog'){assert(existsSync(resolve(dir,'../../app/blog/page.tsx')));return}
  if(/^\/(?:favicon\.ico|favicon\.svg|apple-touch-icon\.png|site\.webmanifest)(?:\?ab=\d+)?$/.test(ref)){
    assert(statSync(resolve(dir,'../../public',ref.slice(1).split('?')[0])).size>0,ref);
    return;
  }
  const [caminho, id] = ref.split('#');
  const arquivo = caminho ? resolve(dir,dirname(origem),decodeURIComponent(caminho.split('?')[0])) : resolve(dir,origem);
  assert(arquivo.startsWith(dir) && !arquivo.slice(dir.length).startsWith(sep), 'Fora da pasta pública: ' + ref);
  const info = statSync(arquivo);
  assert(info.isFile() && info.size > 0, 'Arquivo vazio: ' + ref);
  if (id) assert(ler(arquivo).includes('id="' + decodeURIComponent(id) + '"'), origem + ' → ' + ref);
  recursos.add(arquivo.slice(dir.length));
}
for (const [origem, markup] of paginas) {
  const ld=JSON.parse(markup.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert(ld['@graph'].some(e=>e['@type']===(origem==='index.html'?'ProfilePage':'BlogPosting')));
  assert(markup.includes('src="medir.js"'));
  const ids = [...markup.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size, 'IDs duplicados em ' + origem);
  for (const [,refs] of markup.matchAll(/\saria-(?:labelledby|describedby|controls)="([^"]+)"/g)) {
    for (const id of refs.split(/\s+/)) assert(ids.includes(id), origem + ' → #' + id);
  }
  for (const [,ref] of markup.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)) verificar(origem,ref);
}
for (const arquivo of recursos) {
  if (arquivo.endsWith('.css')) {
    for (const [,ref] of ler(arquivo).matchAll(/url\(\s*['"]?([^)'"]+?)['"]?\s*\)/g)) verificar(arquivo,ref);
  } else if (arquivo.endsWith('.js')) {
    const codigo = ler(arquivo);
    new Script(codigo,{filename:arquivo});
    for (const [,ref] of codigo.matchAll(/['"](media\/[a-zA-Z0-9_./-]+\.\w+)['"]/g)) verificar(arquivo,ref);
  }
}
console.log('OK · ' + total + ' projetos · ' + total + ' capturas JPEG · AB-GESTOR privado · diálogo · 5 etapas · 10 entregas · 18 perguntas · blog com 10 ferramentas · referências locais.');
