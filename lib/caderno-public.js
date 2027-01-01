import { unstable_cache } from 'next/cache';
import seeds from '../public/blog/artigos.json';
import { publicRows, originalMatches } from './caderno-data.mjs';

const url=process.env.AB_CADERNO_URL?.trim();
const key=process.env.AB_CADERNO_PUBLISHABLE_KEY?.trim();
export const isOriginal=post=>originalMatches(post,seeds);
export const CATALOG_TAG='ab-caderno-live-v1';
const read=async()=>{
  const res=await fetch(url+'/rest/v1/rpc/ab_caderno_posts',{
    method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
    cache:'no-store',body:'{}',signal:AbortSignal.timeout(4500)
  });
  if(!res.ok)throw Error('Catálogo indisponível');
  return await res.json();
};
const latest=unstable_cache(read,['catalogo-publico-ab-v1',url||'local'],{tags:[CATALOG_TAG],revalidate:120});
export async function publicPosts(){
  // Só ambientes sem vínculo usam o acervo inicial. Uma edição retirada não pode reaparecer por falha de rede.
  if(!url&&!key)return publicRows(seeds);
  if(!url||!key)throw Error('Vínculo editorial incompleto');
  return publicRows(await latest());
}
