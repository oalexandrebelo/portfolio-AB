// Interface exclusiva do titular. Apenas eventos permitidos e contagens por dia entram aqui.
export function dashboard({startDay,endDay,rows},projects,period){
  const days=[7,14,30].includes(period)?period:30;
  const date=i=>new Date(Date.parse(endDay+'T00:00:00Z')-864e5*i).toISOString().slice(0,10);
  const range=Array.from({length:days},(_,i)=>date(days-i-1));
  const first=days===30?startDay:range[0];
  const recent=rows.filter(r=>r.day>=first && r.day<=endDay);
  const count=(e,key,day)=>recent.reduce((n,r)=>n+(r.event===e && (!key||r.key===key) && (!day||r.day===day)?r.count:0),0);
  const number=x=>x.toLocaleString('pt-BR');
  const fmt=d=>d.split('-').reverse().join('/');
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const peak=Math.max(1,...range.map(day=>count('page_view',null,day)));
  const ranking=projects.map(p=>[esc(p.name),count('project_open',p.id),count('project_link',p.id)]).sort((a,b)=>b[1]+b[2]-a[1]-a[2]);
  const ref={ia:'Assistentes de IA',busca:'Buscadores',social:'Redes sociais',github:'GitHub',direto:'Direto ou sem origem',outros:'Outros sites'};
  const sum=(title,event,labels)=>{
    const data=Object.entries(labels).map(([id,name])=>[name,count(event,id)]).sort((a,b)=>b[1]-a[1]);
    const m=Math.max(1,...data.map(v=>v[1]));
    return '<section><h2>'+title+'</h2>'+data.map(([label,n])=>`<div class="line"><span>${label}</span><b>${number(n)}</b><i style="width:${n/m*100}%"></i></div>`).join('')+'</section>';
  };
  const series=range.map(day=>{const n=count('page_view',null,day);return `<div tabindex="0" aria-label="${fmt(day)}, ${n} visualizações"><i style="height:${n*100/peak}%"></i><span>${fmt(day).slice(0,5)} · ${n}</span></div>`}).join('');
  const top=ranking[0],actions=top[1]+top[2];
  const note=actions?`${top[0]} está entre os projetos com mais interações. Teve ${top[1]} aberturas de detalhes e ${top[2]} cliques de saída.`:'Ainda não há cliques nos projetos neste período.';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Métricas do portfólio · Alexandre Belo</title>
  <style>
  @font-face{font-family:Inter;src:url(/fonts/Inter_400Regular.woff)}@font-face{font-family:DM;src:url(/fonts/DMMono_400Regular.woff)}
  *{box-sizing:border-box}body{max-width:1280px;margin:auto;padding:2rem 5%;color:#13151b;background:#f5f4ef;font:1rem/1.5 Inter,sans-serif;letter-spacing:-.02em}
  header,nav,.line{display:flex;align-items:center;justify-content:space-between;gap:.8em}header{border-bottom:1px solid #c4c4c1;padding-bottom:1.4rem}a{color:inherit}header a{display:flex;align-items:center;gap:1rem;text-decoration:none}
  nav a{font:14px DM,monospace;text-decoration:none;padding:.65rem}a[aria-current]{background:#16171b;color:white;border-radius:4px}
  h1,h2{line-height:1.12;font-weight:400;letter-spacing:-.05em}h1{font-size:clamp(2.6rem,6.2vw,6rem);margin:3rem 0 1rem}h2{font-size:1.7rem;margin:0 0 1.4rem}
  .grid,.stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2rem 7vw}.stats{grid-template-columns:repeat(4,1fr);gap:1rem;margin:2rem 0}
  .stats b{display:block;font-size:clamp(2rem,4vw,4rem);letter-spacing:-.06em;color:#184fd6;font-weight:400}
  .chart{display:flex;align-items:stretch;gap:.5%;height:140px;margin-top:3rem}.chart div{flex:1;position:relative;display:flex;align-items:end;background:#e7e7e5}
  .chart i{background:#1555ea;width:100%}.chart span{display:none;position:absolute;bottom:100%;left:50%;transform:translateX(-50%);background:#121212;color:white;padding:6px;white-space:nowrap;z-index:1}.chart div:is(:hover,:focus) span{display:block}.chart div:first-child span{left:0;transform:none}.chart div:last-child span{right:0;left:auto;transform:none}
  .line{position:relative;border-bottom:1px solid #d5d4ce;padding:.85rem 0}.line i{position:absolute;left:0;bottom:-1px;height:2px;background:#195bf5}b{font-weight:400;font-variant-numeric:tabular-nums}
  p{color:#50525a;max-width:78ch}section{padding-top:2.2rem;border-top:1px solid #bbb;margin-top:2.2rem}
  table{border-collapse:collapse;width:100%}th,td{padding:.7em 0;text-align:right;border-bottom:1px solid #d7d7d1;font-weight:400}th:first-child,td:first-child{text-align:left;overflow-wrap:anywhere}
  @media(max-width:680px){.grid{display:block}.stats{grid-template-columns:1fr 1fr}header{flex-wrap:wrap}nav a{font-size:13px}table{font-size:.93rem}}
  </style></head><body>
  <header><a href="/"><img src="/media/marca.svg" width="55" alt="AB"> Portfólio</a><nav aria-label="Período">${[7,14,30].map(n=>`<a href="?dias=${n}" ${n===days?'aria-current="page"':''}>${n} dias</a>`).join('')}</nav></header>
  <main><h1>Métricas do portfólio</h1><p>${fmt(first)} a ${fmt(endDay)} · Horário de Brasília · Painel privado</p>
  <div class="stats">${[['page_view','Páginas vistas'],['project_open','Detalhes abertos'],['project_link','Cliques de saída¹'],['contact_click','Cliques de contato']].map(([id,s])=>'<div><b>'+number(count(id))+'</b>'+s+'</div>').join('')}</div>
  <div class="chart" aria-label="Visualizações por dia">${series}</div><div class="line"><span>${fmt(first)}</span><span>${fmt(endDay)}</span></div>
  <section><h2>Interesse por projeto</h2><p>${note}</p><table><thead><tr><th>Projeto</th><th>Detalhes</th><th>Saídas¹</th></tr></thead><tbody>${ranking.map(([n,a,b])=>`<tr><td>${n}</td><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></section>
  <div class="grid">
  ${sum('Origem das entradas','arrival',ref)}
  ${sum('Canais de contato','contact_click',{whatsapp:'WhatsApp',briefing:'Mensagem preparada',email:'E-mail'})}
  ${sum('Páginas vistas','page_view',{inicio:'Portfólio',decisoes:'Decisões de interface',caderno:'Ferramentas de IA'})}
  ${sum('Seções vistas','section_view',{projetos:'Projetos',sobre:'Sobre',atividade:'GitHub',codigo:'Código',entregas:'Serviços',contratar:'Proposta',contato:'Contato',caderno:'Blog'})}
  ${sum('Busca na galeria','search',{resultado:'Com resultados',vazio:'Sem resultado'})}
  ${sum('Trocas de visualização','preview_mode',{ascii:'ASCII',imagem:'Original'})}
  ${sum('Carregamento · LCP','performance',{'lcp-bom':'Até 2,5 segundos','lcp-medio':'De 2,5 a 4 segundos','lcp-ruim':'Acima de 4 segundos'})}
  ${sum('Estabilidade visual · CLS','performance',{'cls-bom':'Até 0,10','cls-medio':'De 0,10 a 0,25','cls-ruim':'Acima de 0,25'})}
  </div><section><h2>Como ler os dados</h2><p>¹ Os cliques indicam intenção. A página de destino e o envio da mensagem dependem do visitante. Cada acesso conta, inclusive os do proprietário. Não identifico pessoas ou sessões.</p><p>Entradas usam a categoria do site de origem quando disponível. Navegações internas não entram nessa conta. Assistentes sem referência podem aparecer como acesso direto. Cada seção conta uma vez por carregamento após 750 ms visível.</p><p>Os indicadores de desempenho contam amostras de navegadores compatíveis ao sair da página. DNT e GPC desativam a coleta. Datas anteriores à instalação aparecem sem contagem.</p></section>
  </main></body></html>`
}
