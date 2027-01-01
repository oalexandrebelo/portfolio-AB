import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { articlePath, issue, documentText } from '../public/blog/gestao-core.mjs';

import { discoveryHTML, renderLanding, renderPost } from '../lib/caderno-render.mjs';

const canonical='https://alexandrebelo.com.br';
const originals={
  'decisoes-de-interface':'8a68a328d02299db9e71a38bc460df273a3539089a176747d31eb9182293551a',
  'ferramentas-de-ia':'ab85e80580cacede1d38a302f77a40776da937ccd94800d0ce29ac4e2ef098cd'
};
const minutes=p=>Math.max(1,Math.ceil(p.content.trim().split(/\s+/).length/200));
export function readPosts(source) {
  return readdirSync(source).filter(n=>n.endsWith('.json')).map(n=>{
    const raw=readFileSync(join(source,n),'utf8');
    const post=JSON.parse(raw);
    const error=issue(post);
    if(error)throw Error(n+' · '+error.join(' / '));
    if(n!==post.slug+'.json')throw Error('Arquivo e endereço diferentes em '+n);
    const file=articlePath(post.slug).slice(1);
    const digest=originals[post.slug];
    // Os dois ensaios mantêm sua composição editorial até a primeira revisão.
    const designed=digest && digest===createHash('sha256').update(raw).digest('hex');
    return { post:JSON.parse(documentText(post)), file, designed };
  }).sort((a,b)=>b.post.published_at.localeCompare(a.post.published_at)||a.post.slug.localeCompare(b.post.slug));
}

export function articleHTML({post,file}) {
  return renderPost({...post,href:'/'+file,minutes:minutes(post)});
}

export function publishPosts(source, dest) {
  const rows=readPosts(source);
  const save=(file,body)=>writeFileSync(join(dest,file),body);
  const read=file=>readFileSync(join(dest,file),'utf8');
  mkdirSync(join(dest,'blog'),{recursive:true});
  const index=[];
  for(const row of rows){
    const {post,file,designed}=row;
    save(file,designed ? discoveryHTML(read(file)) : articleHTML(row));
    index.push({...post,href:'/'+file,minutes:minutes(post)});
  }
  save('blog/artigos.json',JSON.stringify(rows.map(r=>r.post)));
  save('blog/indice.json',JSON.stringify(index.map(({content,...meta})=>meta)));
  save('ab-inicio.html',renderLanding(read('ab-inicio.html'),index));
  save('llms.txt',read('llms.txt').split('## Páginas')[0]+'## Páginas\n\n- [Portfólio]('+canonical+'/)\n- [Caderno AB]('+canonical+'/blog)\n'+
    index.map(p=>'- ['+p.title+']('+canonical+p.href+')').join('\n')+'\n\n## Projetos'+read('llms.txt').split('## Projetos').at(-1));
}
