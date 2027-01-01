import { fileURLToPath } from 'node:url';
import { dirname, join, relative, extname } from 'node:path';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = dirname(fileURLToPath(import.meta.url));
const src = join(root,'dist'), dest = join(root, '..','public');
for (const check of [['check.mjs'], ['scripts/busca.mjs','--check']]) {
  execFileSync(process.execPath,check,{cwd:root,stdio:'inherit'});
}
// O Next continua servindo blog, estudos, APIs, sitemap e robots.
const assets = [];
for (const entry of readdirSync(src,{withFileTypes:true,recursive:true})) {
  if (!entry.isFile()) continue;
  const origin = join(entry.parentPath,entry.name);
  const path = relative(src,origin).replaceAll('\\','/');
  // Os dados e a visualização histórica de 2026 ficam no repositório.
  if (path==='activity.js'||path==='activity.css') continue;
  if (/^(server\/|\.openai\/|qa.*\.html|robots\.txt|sitemap\.xml)/.test(path)) continue;
  if (!/^(?:[\w-]+\.(?:js|css)|(?:index|caderno|decisoes)\.html|llms\.txt|(?:media|fonts)\/[\w./-]+\.(?:svg|bin|mp4|jpg|webp|woff|txt))$/.test(path)) throw Error('Recurso fora da lista pública: '+path);
  const target = join(dest,path==='index.html'?'ab-inicio.html':path);
  let data = readFileSync(origin);
  if(extname(path)==='.html')data=data.toString().replaceAll('href="index.html#','href="/#');
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,data);
  assets.push(path);
}
if (!assets.includes('index.html') || !assets.includes('media/filme.mp4')) throw Error('Portfólio incompleto');
console.log(assets.length+' arquivos públicos de Alexandre Belo');

import {publishPosts} from './caderno.mjs';
publishPosts(join(root,'..','conteudo','blog'),dest);
