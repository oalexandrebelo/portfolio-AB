import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {publicPosts} from '@/lib/caderno-public';
import {renderLanding} from '@/lib/caderno-render.mjs';

export const dynamic='force-dynamic';
export async function GET(){
  const [page,posts]=await Promise.all([
    readFile(join(process.cwd(),'public','ab-inicio.html'),'utf8'),
    publicPosts().catch(()=>null)
  ]);
  const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'Link':'</feed.xml>; rel="alternate"; type="application/rss+xml", </llms.txt>; rel="describedby"'};
  if(!posts)headers['X-AB-Catalog']='unavailable';
  return new Response(renderLanding(page,posts||[]),{headers});
}
