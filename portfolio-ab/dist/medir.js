// Contadores agregados. Não há identificadores de visitante nem leitura dos campos de texto.
(() => {
  'use strict';
  if (navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl||location.protocol!=='https:') return;
  const page=document.querySelector('meta[name="ab:page"]')?.content;
  if (!page) return;
  const insights=document.createElement("script");
  insights.src="/_vercel/insights/script.js";insights.defer=true;
  document.head.append(insights);
  let enabled;
  let failed=false;
  function send(event,key) {
    if (!key || failed) return;
    // Guarda eventos só em memória até saber se o serviço privado está ativo.
    enabled ??= fetch('/api/metricas/estado',{mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer'})
      .then(r=>r.ok ? r.json() : null).then(d=>d?.enabled===true).catch(()=>false);
    enabled.then(ok=>{
      if(ok && !failed) post(event,key);
    });
  }
  function post(event,key) {
    fetch('/api/metricas',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({event,key}),keepalive:true,cache:'no-store',mode:'same-origin',
      referrerPolicy:'origin',credentials:'omit'}).then(r=>{if(r.status>=500) failed=true}).catch(()=>{failed=true});
  };
  function source(){
    if (!document.referrer) return 'direto';
    let name;
    try{name=new URL(document.referrer).hostname.toLowerCase()}catch{return 'outros'}
    if (name===location.hostname) return '';
    if (/(^|\.)(chatgpt\.com|chat\.openai\.com|claude\.ai|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|grok\.com)$/.test(name)) return 'ia';
    if (/(^|\.)(google\.([a-z]{2,3})(\.[a-z]{2})?|bing\.com|search\.yahoo\.com|duckduckgo\.com|ecosia\.org|search\.brave\.com)$/.test(name)) return 'busca';
    if (/(^|\.)(linkedin\.com|instagram\.com|facebook\.com|x\.com|t\.co|youtube\.com|threads\.net|wa\.me)$/.test(name)) return 'social';
    if (/(^|\.)github\.com$/.test(name)) return 'github';
    return 'outros';
  }
  function start(){
    send('page_view',page);
    send('arrival',source());
    document.addEventListener('ab:portfolio',({detail})=>{
      if (!detail) return;
      const {event,target,channel,name}=detail;
      if(event==='nav_click')send(event,target);
      if(event==='project_open'||event==='project_link')send(event,name?.replace(/^obra-/,''));
      if(event==='contact_click')send(event,channel==='wa.me'?'whatsapp':channel);
    });
    document.addEventListener('click',e=>{
      const button=e.target.closest('[data-mode]');
      if(button)send('preview_mode',button.dataset.mode);
      const a=e.target.closest('a');
      if(!a)return;
      if(a.closest('.case-actions')&&a.protocol==='https:'&&a.hostname!=='wa.me')send('project_link',a.closest('dialog')?.dataset.project);
      if(page!=='inicio' && (a.protocol==='mailto:' || a.hostname==='wa.me'))send('contact_click',a.protocol==='mailto:'?'email':'whatsapp');
    });
    let searchTimer;
    document.querySelector('.finder input')?.addEventListener('input',e=>{
      clearTimeout(searchTimer);
      if(e.target.validity.valid && e.target.matches(':not(:placeholder-shown)'))searchTimer=setTimeout(()=>{
        send('search',document.querySelector('.project:not([hidden])')?'resultado':'vazio');
      },650);
    });
    if(page==='inicio' && 'IntersectionObserver' in window){
      const viewed=new Set(), timers=new Map();
      const io=new IntersectionObserver(entries=>{
        for(const {target,isIntersecting} of entries){
          clearTimeout(timers.get(target));
          if(!isIntersecting||viewed.has(target.id))continue;
          timers.set(target,setTimeout(()=>{
            if(document.hidden)return;
            viewed.add(target.id);io.unobserve(target);send('section_view',target.id);
          },750));
        }
      },{rootMargin:'-20% 0px -20% 0px'});
      document.querySelectorAll('#projetos,#sobre,#entregas,#codigo,#contratar,#caderno,#atividade,#contato').forEach(el=>io.observe(el));
    }
    // LCP e maior janela de deslocamentos de layout. Uma faixa por carregamento.
    if(!window.PerformanceObserver)return;
    let lcp=null,cls=0,total=0,first=-Infinity,last=-Infinity,reported=false;
    const observers=[];
    function observe(type,fn){
      if(!PerformanceObserver.supportedEntryTypes?.includes(type))return false;
      const o=new PerformanceObserver(list=>list.getEntries().forEach(fn));
      o.observe({type,buffered:true}); observers.push([o,fn]);return true;
    }
    observe('largest-contentful-paint',entry=>{lcp=entry.startTime});
    const layout=observe('layout-shift',e=>{
      if(e.hadRecentInput)return;
      if(e.startTime-last>=1000 || e.startTime-first>=5000){first=e.startTime;total=0}
      last=e.startTime;total+=e.value;cls=Math.max(total,cls);
    });
    function report(){
      if(reported)return; reported=true;
      for(const [o,fn] of observers){o.takeRecords().forEach(fn);o.disconnect()}
      if(lcp!==null)send('performance','lcp-'+(lcp<=2500?'bom':lcp<=4000?'medio':'ruim'));
      if(layout)send('performance','cls-'+(cls<=.1?'bom':cls<=.25?'medio':'ruim'));
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden)report()});
    addEventListener('pagehide',report,{once:true});
  }
  if(document.prerendering)document.addEventListener('prerenderingchange',start,{once:true});else start();
})();
