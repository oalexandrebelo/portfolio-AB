import { timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase-admin';
import catalog from '../catalogo.json';
import { dashboard } from '../worker/painel.mjs';
import { connect, track } from './contadores.mjs';

const ids=new Set(catalog.map(p=>p.id));
let db;
const store=()=>db??=connect(supabaseAdmin.storage);
// A sondagem não cria buckets, não escreve dados e nunca devolve detalhes da infraestrutura.
export async function availability() {
  let enabled=false;
  try { enabled=await store().available(); } catch { /* O Analytics continua independente. */ }
  return Response.json({enabled},{headers:{
    'Cache-Control':'public, max-age=60',
    'Vercel-CDN-Cache-Control':'public, s-maxage=300, stale-while-revalidate=60',
    'X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff'
  }});
}
export const collect=request=>track(request,ids,store);
export async function report(request,html) {
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; img-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'"};
  const secret = process.env.BLOG_ADMIN_KEY;
  if(!secret) return new Response(null,{status:404,headers});
  const actual=Buffer.from(request.headers.get('authorization')||'');
  const expected=Buffer.from('Basic '+Buffer.from('admin:'+secret.trim()).toString('base64'));
  if(actual.length!==expected.length || !timingSafeEqual(actual,expected)) {
    headers['WWW-Authenticate']='Basic realm="Portfolio AB", charset="UTF-8"';
    return new Response(null,{status:401,headers});
  }
  try {
    const data=await store().report();
    if(!html)return Response.json(data,{headers});
    const days = Number(new URL(request.url).searchParams.get('dias'));
    return new Response(dashboard(data,catalog,days),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  } catch {
    return new Response('Contadores indisponíveis.',{status:503,headers});
  }
}
