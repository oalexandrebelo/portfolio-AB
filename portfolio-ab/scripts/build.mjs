import {readFileSync as read,writeFileSync as write,mkdirSync, readdirSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {extname} from 'node:path';
import {compileMetrics} from '../worker/compilar-metricas.mjs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const project=JSON.parse(read('catalogo.json','utf8'));
const manifest=JSON.parse(read('.openai/hosting.json','utf8'));
if(manifest.static||manifest.d1!=='DB')throw new Error('Este build requer o binding D1.');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.woff':'font/woff','.bin':'application/octet-stream','.txt':'text/plain; charset=utf-8','.md':'text/markdown; charset=utf-8','.xml':'application/xml; charset=utf-8'};
const paths=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).replaceAll('\\','/').slice(5)).filter(p=>!p.startsWith('server/')&&!p.startsWith('.openai/')).sort();
const table=paths.map(p=>{
 const type=types[extname(p)];
 if(!type||/^qa|^\.|\.map$|ruralin/i.test(p))throw new Error('Recurso inesperado '+p);
 const data=read('dist/'+p);
 const etag='"'+createHash('sha256').update(data).digest('hex').slice(0,24)+'"';
 return JSON.stringify('/'+p)+':['+JSON.stringify(type)+','+data.length+','+JSON.stringify(etag)+',()=>'+JSON.stringify(data.toString('base64'))+']';
});
const code=[
 'const files={'+table.join(',\n')+'};',
 'const catalogue='+JSON.stringify(project.map(({id,name})=>({id,name})))+';',
 compileMetrics(read('worker/metricas.mjs','utf8'),project),
 read('worker/painel.mjs','utf8'),
 read('worker/respostas.mjs','utf8')
].join('\n');
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
write('dist/server/index.js',code);
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Worker ESM · '+paths.length+' arquivos públicos · '+code.length+' caracteres.');
