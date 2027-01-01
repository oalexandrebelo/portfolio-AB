import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import worker from '../dist/server/index.js';
const origin='https://portfolio.example';
const get=(path,options={})=>worker.fetch(new Request(origin+path,options),{METRICS_OWNER_EMAIL:'owner@example.invalid'});
for(const path of ['/','/decisoes.html','/caderno.html','/media/marca.svg','/media/inteligencia.webp','/robots.txt','/sitemap.xml','/llms.txt']){
 const r=await get(path);
 assert.equal(r.status,200,path);
 assert.deepEqual(Buffer.from(await r.arrayBuffer()),read('dist'+(path==='/'?'/index.html':path)));
 assert.equal((await get(path,{headers:{'if-none-match':r.headers.get('etag')}})).status,304);
}
assert.equal((await get('/index.html')).status,301);
for(const path of ['/server/index.js','/catalogo.json','/media/previas/ruralin.jpg','/.openai/hosting.json','/arte/github.json','/qa.html'])assert.equal((await get(path)).status,404,path);
for(const path of ['/insights','/api/metricas'])assert.equal((await get(path)).status,401,path);
const video=read('dist/media/filme.mp4');
for(const [range,start,end] of [['0-0',0,1],['1-983',1,984],['-256',video.length-256,video.length],[(video.length-13)+'-',video.length-13,video.length]]){
 const r=await get('/media/filme.mp4',{headers:{range:'bytes='+range}});
 assert.equal(r.status,206);
 assert.deepEqual(Buffer.from(await r.arrayBuffer()),video.subarray(start,end));
}
console.log('OK · páginas e mídias idênticas ao build · intervalos de vídeo · cache · proteção de rotas.');
