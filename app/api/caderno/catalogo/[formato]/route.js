import {publicPosts} from '@/lib/caderno-public';
import {publicIndex} from '@/lib/caderno-data.mjs';

export const dynamic='force-dynamic';
export async function GET(req,{params}){
  const {formato}=await params;
  if(!['artigos','indice'].includes(formato))return new Response(null,{status:404});
  const posts=await publicPosts();
  return Response.json(formato==='indice'?publicIndex(posts):posts.map(({slug,title,description,tags,published_at,content})=>({slug,title,description,tags,published_at,content})),{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
