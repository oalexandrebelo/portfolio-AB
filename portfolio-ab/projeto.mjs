// Uso: node projeto.mjs gerar
//      node projeto.mjs adicionar ficha.json captura.jpg
import { existsSync, readFileSync, writeFileSync, renameSync, rmSync, statSync, linkSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {execFileSync} from 'node:child_process';

const raiz = fileURLToPath(new URL('.', import.meta.url));
const arquivo = nome => resolve(raiz, nome);
const ler = nome => readFileSync(arquivo(nome), 'utf8');
const previa = id => 'media/previas/' + (id === 'gestor' ? 'gestor-difuso' : id) + '.jpg';
const imagem = id => 'dist/' + previa(id);
const serializar = valor => JSON.stringify(valor, null, 2);
const campos = ['name', 'url', 'type', 'field', 'desc', 'focus', 'detail', 'note', 'frame'];
const existentes = ['id', 'system', ...campos];
function exigir(ok, mensagem) {
  if (!ok) throw new Error(mensagem);
}
function slug(texto) {
  return texto.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function objeto(valor, permitidos) {
  exigir(valor && typeof valor === 'object' && !Array.isArray(valor), 'A ficha deve conter um objeto JSON.');
  for (const chave of Object.keys(valor)) {
    exigir(permitidos.includes(chave), 'Campo desconhecido na ficha: ' + chave);
    const texto = valor[chave];
    exigir(typeof texto === 'string' && texto.trim() && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\p{Cs}]/u.test(texto),
      'Texto inválido no campo ' + chave + '.');
  }
}
function destino(endereco) {
  exigir(typeof endereco === 'string' && /^https:\/\/[^/?#]/i.test(endereco)
    && !/[\s\\]/u.test(endereco) && !/^https:\/\/[^/?#]*@/i.test(endereco),
    'O endereço deve ser HTTPS, sem espaços ou credenciais.');
  let url;
  try { url = new URL(endereco); } catch { throw new Error('Endereço de projeto inválido.'); }
  exigir(url.protocol === 'https:' && url.hostname && !url.username && !url.password,
    'O endereço deve ser HTTPS e não conter credenciais.');
  return url;
}
// Ignorar âncoras e parâmetros de campanha para detectar o mesmo projeto.
function chaveUrl(endereco) {
  const url = destino(endereco);
  url.hostname = url.hostname.replace(/^www\./, '').replace(/\.$/, '');
  url.pathname = url.pathname.replace(/\/+$/, '');
  url.hash = '';
  for (const chave of [...url.searchParams.keys()]) {
    if (/^(?:utm_.*|gclid|fbclid)$/i.test(chave)) url.searchParams.delete(chave);
  }
  url.searchParams.sort();
  return url.href;
}
function unico(conjunto, valor, rotulo) {
  exigir(!conjunto.has(valor), rotulo + ' em duplicidade: ' + valor);
  conjunto.add(valor);
}
export function validar(catalogo) {
  exigir(Array.isArray(catalogo) && catalogo.length >= 12, 'O catálogo deve preservar pelo menos 12 projetos.');
  const nomes = new Set(), ids = new Set(), urls = new Set();
  for (const p of catalogo) {
    objeto(p, existentes);
    for (const campo of ['id', 'name', 'field', 'desc', 'focus', 'detail']) {
      exigir(p[campo], 'Falta o campo ' + campo + ' na ficha.');
    }
    exigir(['web', 'produto'].includes(p.type), 'Use web ou produto no campo type.');
    exigir(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id) && p.id.length <= 180, 'Identificador inválido: ' + p.id);
    exigir(!p.frame || ['topo','centro','base'].includes(p.frame), 'Escolha topo, centro ou base para frame.');
    unico(nomes, slug(p.name), 'Nome');
    unico(ids, p.id, 'Identificador');
    if (p.id === 'gestor') {
      exigir(p.name === 'AB-GESTOR' && !p.url && !p.system, 'AB-GESTOR deve continuar privado.');
    } else {
      unico(urls, chaveUrl(p.url), 'URL');
      if (p.system) unico(urls, chaveUrl(p.system), 'URL');
    }
  }
  exigir(ids.has('gestor'), 'O projeto AB-GESTOR deve permanecer no catálogo.');
}
function novaFicha(nomeArquivo) {
  const ficha = JSON.parse(readFileSync(nomeArquivo, 'utf8'));
  objeto(ficha, campos);
  for (const chave of Object.keys(ficha)) ficha[chave] = ficha[chave].trim();
  const id = slug(ficha.name || '');
  exigir(id, 'Informe um nome que permita formar um identificador.');
  ficha.url = destino(ficha.url).href;
  return { id, ...ficha };
}

// Leitura dos cabeçalhos JPEG, sem recodificar a captura. Não substitui um decodificador.
export function lerJpeg(caminho) {
  const info = statSync(caminho);
  exigir(info.isFile() && info.size <= 16 * 1024 * 1024, 'A captura precisa ser um arquivo JPEG de até 16 MiB.');
  const b = readFileSync(caminho);
  const erro = 'JPEG ausente, inválido ou incompleto: ' + caminho;
  exigir(b.length > 20 && b.readUInt16BE(0) === 0xffd8 && b.readUInt16BE(b.length - 2) === 0xffd9, erro);
  let quadro = false, i = 2;
  while (i + 4 < b.length) {
    exigir(b[i++] === 0xff, erro);
    while (b[i] === 0xff) i++;
    const marcador = b[i++];
    exigir(i + 2 <= b.length, erro);
    const tamanho = b.readUInt16BE(i);
    exigir(tamanho >= 2 && i + tamanho < b.length - 2, erro);
    if ([0xc0, 0xc1, 0xc2].includes(marcador)) {
      exigir(tamanho >= 11, erro);
      const altura = b.readUInt16BE(i + 3), largura = b.readUInt16BE(i + 5);
      exigir(altura * largura > 0 && altura * largura <= 64000000, erro);
      quadro = true;
    }
    if (marcador === 0xda) {
      exigir(quadro && tamanho >= 8, erro);
      return b;
    }
    i += tamanho;
  }
  throw new Error(erro);
}

const entidades = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapar = texto => texto.replace(/[&<>"']/g, c => entidades[c]);
function cartao(p, i) {
  const nome = escapar(p.name), privado = p.id === 'gestor';
  const link = privado ? '' : `href="${escapar(p.url)}" target="_blank" rel="noopener noreferrer"`;
  const titulo = `<span class="mono">${String(i + 1).padStart(2, '0')}</span>${nome}`;
  const abertura = privado ? `<button class="preview" data-case="${i}" aria-label="Conhecer o projeto privado ${nome}">`
    : `<a class="preview" ${link} aria-label="Abrir projeto ${nome} em nova aba">`;
  return `    <article class="project ${privado ? 'protected' : ''}" id="obra-${p.id}" data-kind="${p.type}" data-frame="${p.frame || 'centro'}">
      ${abertura}
        <img loading="lazy" decoding="async" src="${previa(p.id)}" alt="${privado ? 'Painel AB-GESTOR desfocado, com menu lateral, indicadores e tabela de equipamentos' : 'Página inicial de ' + nome}">
        <canvas aria-hidden="true"></canvas>${privado ? '<span class="private mono">Acesso privado</span>' : ''}
      </${privado ? 'button' : 'a'}>
      <div class="credit"><h3>${privado ? `<button data-case="${i}">${titulo}</button>` : `<a ${link}>${titulo}</a>`}</h3>
        <button class="case-btn mono" data-case="${i}" aria-label="Detalhes de ${nome}">Detalhes <span>+</span></button>
      </div>
      <p>${escapar(p.desc)}</p>
    </article>`;
}
// A estrutura externa, os filtros e o comportamento da galeria continuam editáveis.
function trocar(texto, padrao, gerar, nome) {
  const ocorrencias = [...texto.matchAll(padrao)];
  exigir(ocorrencias.length === 1, 'Esperava uma ocorrência de ' + nome + '. Revise a estrutura antes de gerar.');
  return texto.replace(padrao, gerar);
}
export function gerar(catalogo, html, js) {
  validar(catalogo);
  const total = catalogo.length;
  const blocos = catalogo.map(cartao).join('\n');
  const home = trocar(html, /<section\b[^>]*\bid="projetos"[^>]*>[\s\S]*?<\/section>/g, secao => {
    secao = trocar(secao, /(<p class="label mono">[^]*?Portfólio\s*\/\s*)\d+( projetos<\/p>)/g,
      (_, antes, depois) => antes + total + depois, 'contagem do portfólio');
    secao = trocar(secao, /(<span class="total"[^>]*>)\s*\d+\s*\/\s*\d+\s*<\/span>/g,
      (_, antes) => antes + total + ' / ' + total + '</span>', 'total da busca');
    return trocar(secao, /(<div class="showcase">)[\s\S]*?(\n  <\/div>\s*<div class="empty")/g,
      (_, antes, depois) => antes + '\n' + blocos + depois, 'galeria');
  }, 'seção #projetos');
  const dados = catalogo.map(({name, field, focus, detail, note, system}) => ({name, field, focus, detail, note, system}));
  const json = serializar(dados).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const galeria = trocar(js, /^const data=\[[\s\S]*?^\];/gm, () => 'const data=' + json + ';', 'const data');
  return { home, galeria };
}

// Valida tudo antes da gravação e prepara os arquivos na mesma partição.
// Uma mudança concorrente interrompe a operação em vez de sobrescrever o trabalho.
function salvar(mudancas) {
  const fila = mudancas.filter(item => item.antes !== item.depois);
  const preparados = [], aplicados = [];
  try {
    for (const item of fila) {
      item.tmp = item.nome + '.' + process.pid + '.tmp';
      writeFileSync(item.tmp, item.depois, {flag:'wx'});
      preparados.push(item);
    }
    for (const item of fila) {
      if (item.antes === undefined) {
        linkSync(item.tmp, item.nome); // Não substituir uma captura já existente.
      } else {
        exigir(readFileSync(item.nome, 'utf8') === item.antes, 'Arquivo alterado durante a geração: ' + item.nome);
        renameSync(item.tmp, item.nome);
      }
      aplicados.push(item);
    }
  } catch (erro) {
    for (const item of aplicados.reverse()) {
      if (item.antes === undefined) rmSync(item.nome);
      else if (readFileSync(item.nome, 'utf8') === item.depois) writeFileSync(item.nome, item.antes);
    }
    throw erro;
  } finally {
    for (const item of preparados) rmSync(item.tmp, {force:true});
  }
}
function executar(args) {
  const [comando, ficha, captura] = args;
  const adicionar = comando === 'adicionar';
  exigir(adicionar ? args.length === 3 : comando === 'gerar' && args.length === 1,
    'Uso: node projeto.mjs gerar | node projeto.mjs adicionar ficha.json captura.jpg');
  const fonte = ler('catalogo.json'), catalogo = JSON.parse(fonte);
  validar(catalogo);
  const novo = adicionar ? novaFicha(ficha) : null;
  if (novo) catalogo.push(novo);
  const html = ler('dist/index.html'), js = ler('dist/galeria.js');
  const {home, galeria} = gerar(catalogo, html, js);
  for (const p of catalogo) {
    if (p !== novo) lerJpeg(arquivo(imagem(p.id)));
  }
  const mudancas = [];
  if (novo) {
    const nome = arquivo(imagem(novo.id));
    exigir(!existsSync(nome), 'Já existe uma captura em ' + nome);
    mudancas.push({ nome, depois: lerJpeg(captura) });
    mudancas.push({ nome: arquivo('catalogo.json'), antes: fonte, depois: serializar(catalogo) + '\n' });
  }
  mudancas.push({ nome: arquivo('dist/galeria.js'), antes: js, depois: galeria },
    { nome: arquivo('dist/index.html'), antes: html, depois: home });
  salvar(mudancas);
  for (const script of ['scripts/busca.mjs']) {
    execFileSync(process.execPath,[arquivo(script)],{cwd:raiz,stdio:'inherit'});
  }
  console.log((novo ? 'Adicionado ' + novo.name + '. ' : '') + 'Galeria gerada com ' + catalogo.length + ' projetos.');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { executar(process.argv.slice(2)); }
  catch (erro) { console.error('Falha ao gerar o portfólio:', erro.message); process.exitCode = 1; }
}
