function serve(request, file){
  const [mime, length, etag,bytes] = file;
  const headers=new Headers({'Content-Type':mime,'Cache-Control':'private, max-age=0, must-revalidate','ETag':etag,'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});
  if(request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers});
  let start=0, end=length-1,status=200;
  if(mime==='video/mp4'){
    headers.set('Accept-Ranges','bytes');
    const range=request.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/);
    if(range&&(range[1]||range[2])){
      if(range[1]){
        start=Number(range[1]);
        if(range[2])end=Math.min(end,Number(range[2]));
      }else start=Math.max(0,length-Number(range[2]));
      if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+length}});
      headers.set('Content-Range','bytes '+start+'-'+end+'/'+length);
      status=206;
    }
  }
  headers.set('Content-Length',String(end-start+1));
  if(request.method==='HEAD')return new Response(null,{headers,status});
  // Decodificação sob demanda. Um trecho do filme não exige carregar o filme inteiro.
  const n=Math.floor(start/3);
  const b64=bytes().slice(4*n,Math.ceil((end+1)/3)*4);
  const raw=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(b64):decode(b64);
  return new Response(raw.subarray(start-3*n,end-3*n+1),{headers,status});
}
function decode(b64){
  const text=atob(b64),arr=new Uint8Array(text.length);
  for(let i=0;i<text.length;i++)arr[i]=text.charCodeAt(i);
  return arr;
}
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    const path=url.pathname;
    if(path==='/api/metricas')return metrics(request,env);
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    if(path==='/insights'||path==='/insights/'){
      const authorized=await metrics(new Request(request.url,{headers:request.headers}),env);
      const headers={'Cache-Control':'private, no-store','Content-Type':'text/html;charset=UTF-8','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
      if(!authorized.ok){
        const msg=authorized.status===503?'Métricas indisponíveis no momento.':'Painel privado do proprietário.';
        return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Métricas · AB</title><p>'+msg+'</p><a href="/">Voltar ao portfólio</a></html>',{status:authorized.status,headers});
      }
      return new Response(request.method==='HEAD'?null:dashboard(await authorized.json(),catalogue,Number(url.searchParams.get('dias'))),{headers});
    }
    if(path==='/index.html')return Response.redirect(new URL('/'+url.search,url),301);
    const key=path==='/'?'/index.html':path;
    if(Object.hasOwn(files,key))return serve(request,files[key]);
    return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Página não encontrada · AB</title><main><h1>Página não encontrada.</h1><a href="/">Voltar ao portfólio</a></main></html>',{status:404,headers:{'Content-Type':'text/html;charset=UTF-8'}});
  }
};
