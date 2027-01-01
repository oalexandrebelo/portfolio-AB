import {issue,brazilDate,documentText} from '../public/blog/gestao-core.mjs';

export class EditorialError extends Error {
  constructor(status,message){super(message);this.status=status}
}
function bad(message='Dados inválidos. Revise os campos do artigo.'){
  throw new EditorialError(400,message);
}

export function inputCommand(data){
  if(!data||typeof data!=='object'||Array.isArray(data))bad();
  const {action,id=null,revision=null,article}=data;
  if(!['save','publish','discard','unpublish'].includes(action))bad();
  if(id===null){
    if(revision!==null||!['save','publish'].includes(action))bad();
  }else if(typeof id!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
    ||!Number.isSafeInteger(revision)||revision<1||revision>2147483646)bad();
  const args={acao:action,alvo:id,versao:revision,texto:null};
  if(['save','publish'].includes(action)){
    if(!article||typeof article!=='object'||Array.isArray(article))bad();
    for(const [key,max] of Object.entries({title:150,description:320,content:200000,slug:90,published_at:10})){
      if(typeof article[key]!=='string'||article[key].length>max||article[key].includes('\0'))bad();
    }
    if(!Array.isArray(article.tags)||article.tags.length>10||
       article.tags.some(tag=>typeof tag!=='string'||!tag.trim()||tag.length>40||/[,\0]/.test(tag)))bad('Use até dez temas com no máximo 40 caracteres cada.');
    if(action==='publish'){
      const error=issue(article);
      if(error)bad(error[1]);
      if(article.published_at>brazilDate())bad('Escolha a data de hoje ou uma data anterior para publicar agora.');
    }
    args.texto=JSON.parse(documentText(article));
  }
  return args;
}

export async function bodyJSON(request,limit){
  if(request.headers.get('origin')!==new URL(request.url).origin||
     !/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')||
     !['same-origin',null].includes(request.headers.get('sec-fetch-site')))
    throw new EditorialError(403,'Reabra o painel no domínio oficial.');
  const reader=request.body?.getReader();
  if(!reader)bad();
  const chunks=[];
  let bytes=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>limit){await reader.cancel();throw new EditorialError(413,'Conteúdo acima do tamanho permitido.')}
    chunks.push(value);
  }
  try{
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!data||typeof data!=='object'||Array.isArray(data))bad();
    return data;
  }catch{bad('Não consegui ler os dados enviados.')}
}
