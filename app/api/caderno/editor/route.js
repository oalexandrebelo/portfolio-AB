import { revalidateTag } from 'next/cache';
import { authorized, reply, failure } from '@/lib/caderno-api';
import { CATALOG_TAG } from '@/lib/caderno-public';
import { bodyJSON, inputCommand, EditorialError } from '@/lib/caderno-input.mjs';

export const dynamic='force-dynamic';
function rpcError(error){
  if(['PT409','23505'].includes(error.code)){
    const reason=error.message==='slug_in_use'?'Este endereço já está em uso. Escolha outro.':
      error.message==='slug_locked'?'Para usar outro endereço, duplique o artigo.':
      'A versão do artigo mudou. Reabra o rascunho atualizado antes de continuar.';
    throw new EditorialError(409,reason);
  }
  if(error.code==='42501')throw new EditorialError(403,'Acesso editorial indisponível.');
  if(error.code?.startsWith('22'))throw new EditorialError(400,'Confira os campos do artigo.');
  throw Error('Falha na gravação');
}
export async function GET(req){
  let session;
  try{
    const login=await authorized(req);
    session=login.session;
    const {data,error}=await login.db.rpc('ab_caderno_editor');
    if(error)rpcError(error);
    return reply({items:data},200,session);
  }catch(e){return failure(e,session)}
}
export async function POST(req){
  let session;
  try{
    const raw=await bodyJSON(req,1400000);
    const login=await authorized(req);
    session=login.session;
    const input=inputCommand(raw);
    const {data,error}=await login.db.rpc('ab_caderno_write',input);
    if(error)rpcError(error);
    if(['publish','unpublish'].includes(input.acao))revalidateTag(CATALOG_TAG,{expire:0});
    return reply({item:data},200,session);
  }catch(e){return failure(e,session)}
}
