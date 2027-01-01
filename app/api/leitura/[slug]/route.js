import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { publicPosts, isOriginal } from '@/lib/caderno-public';
import { renderPost, discoveryHTML } from '@/lib/caderno-render.mjs';
import { validSlug } from '@/public/blog/gestao-core.mjs';

export const dynamic='force-dynamic';
export async function GET(req,{params}){
  const {slug}=await params;
  const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'};
  const unavailable=code=>new Response('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Caderno AB</title></head><body><main><h1>'+
    (code===404?'Artigo não encontrado.':'O artigo está temporariamente indisponível.')+'</h1><a href="/blog">Voltar ao Caderno AB</a></main></body></html>',
    {status:code,headers:{...headers,'X-Robots-Tag':'noindex',...(code===503?{'Retry-After':'60'}:{})}});
  if(!validSlug(slug))return unavailable(404);
  const posts=await publicPosts().catch(()=>null);
  if(!posts)return unavailable(503);
  const post=posts.find(p=>p.slug===slug);
  if(!post)return unavailable(404);
  if(isOriginal(post)){
    const filename=slug==='ferramentas-de-ia'?'caderno.html':'decisoes.html';
    const html=await readFile(join(process.cwd(),'public',filename),'utf8');
    return new Response(discoveryHTML(html),{headers});
  }
  return new Response(renderPost(post),{headers});
}
