import { randomUUID } from 'node:crypto';
import { isSameOriginPost, nowInBrazil, readEvent } from '../worker/metricas.mjs';

const bucket = 'portfolio-ab-contadores-v1';
const headers = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
const empty = status => new Response(null,{status,headers});
const shift = (end, days) => new Date(Date.parse(end + 'T12:00:00Z') - days*86400000).toISOString().slice(0,10);
const size = 500;

export function connect(storage) {
  let pending;
  const missingBucket = error => !!error && (String(error.statusCode ?? error.status) === '404'
    || /bucket not found/i.test(error.message));
  async function available() {
    if (pending) return !!(await pending);
    const {data,error}=await storage.getBucket(bucket);
    return error ? missingBucket(error) : data?.public === false;
  }
  async function provision() {
    const current = await storage.getBucket(bucket);
    if (current.error) {
      if (!missingBucket(current.error)) throw current.error;
      const created = await storage.createBucket(bucket, { public:false, fileSizeLimit:128, allowedMimeTypes:['application/json'] });
      if (created.error && !/exist|duplicate/i.test(created.error.message)) throw created.error;
    }
    const info = current.data || (await storage.getBucket(bucket)).data;
    if (info?.public !== false) throw Error('O armazenamento precisa ser privado');
    return storage.from(bucket);
  }
  const open = () => pending ??= provision().catch(err=>{pending=undefined;throw err});
  // Cada objeto representa um incremento. O sufixo é independente a cada escrita.
  // Duas funções concorrentes nunca sobrescrevem a contagem uma da outra.
  async function increment(event,key) {
    const db=await open();
    const {error}=await db.upload(nowInBrazil()+'/'+event+'.'+key+'.'+randomUUID()+'.json','1',{
      contentType:'application/json',upsert:false,cacheControl:'0'
    });
    if(error) throw error;
  }
  async function readDay(db,day) {
    const counts=new Map();
    for(let offset=0;;offset+=size) {
      const {data,error}=await db.list(day,{limit:size,offset,sortBy:{column:'created_at',order:'asc'}});
      if(error) throw error;
      for(const file of data) {
        const m=/^([a-z_]+)\.([a-z0-9-]+)\.[a-f0-9-]{36}\.json$/.exec(file.name);
        if(!m)continue;
        const id=m[1]+'.'+m[2];
        const row=counts.get(id)??{day,event:m[1],key:m[2],count:0};
        row.count++;counts.set(id,row);
      }
      if(data.length<size)break;
    }
    return [...counts.values()];
  }
  async function report() {
    const db=await open(),endDay=nowInBrazil(),startDay=shift(endDay,29);
    const {data,error}=await db.list('',{limit:1000,sortBy:{column:'name',order:'desc'}});
    if(error)throw error;
    const days=data.map(x=>x.name).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=startDay&&d<=endDay);
    const rows=[];
    for(let i=0;i<days.length;i+=4)rows.push(...(await Promise.all(days.slice(i,i+4).map(day=>readDay(db,day)))).flat());
    return {startDay,endDay,rows};
  }
  return {increment,report,available};
}

export async function track(request,keys,getStore) {
  if (request.method!=='POST')return empty(405);
  const url=new URL(request.url);
  if (!isSameOriginPost(request,url))return empty(403);
  if(url.search)return empty(400);
  if(request.headers.get('dnt')==='1'||request.headers.get('sec-gpc')==='1')return empty(204);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return empty(415);
  const {event,key,status}=await readEvent(request,keys);
  if(status)return empty(status);
  try {
    await getStore().increment(event,key);
    return empty(204);
  } catch (err) {
    console.error('Falha nos contadores do portfólio',String(err?.name||'storage'),Number(err?.status||err?.statusCode||0));
    return empty(503);
  }
}
