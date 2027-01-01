(() => {
  'use strict';
  const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const paused=()=>reduce.matches||document.body.classList.contains('paused');

  // Uma decisão por tela, com a mesma captura da galeria.
  for(const figure of all('.note-track figure')){
    const link=figure.querySelector('a');
    const card=$(link.hash),src=card.querySelector('.preview img');
    const open=document.createElement('button'),shot=new Image(),text=document.createElement('span');
    open.type='button';open.className='note-shot';
    open.setAttribute('aria-label','Detalhes de '+link.textContent.replace(/^Ver /,''));
    shot.alt='';shot.loading='lazy';shot.src=src.getAttribute('src');
    text.className='mono';text.textContent='Ver detalhes +';
    open.append(shot,text);open.onclick=()=>link.click();figure.append(open);
  }

  const titles=[
    'Prazo, falha de equipamento ou próxima série? Três decisões que orientaram as telas do AB-LICI, do AB-GESTOR e do DoneFitt.',
    'Onde uso cada ferramenta, o que confiro antes de aproveitar uma resposta e quando prefiro fazer a tarefa à mão.'
  ];
  all('#caderno .article-link').forEach((link,i)=>{
    // A versão publicada já inclui o resumo na resposta HTML.
    if(link.querySelector('.article-deck'))return;
    const h=link.querySelector('h2'),body=document.createElement('div');
    const p=document.createElement('p');p.className='article-deck';p.textContent=link.dataset.deck||titles[i]||'';
    h.replaceWith(body);body.append(h,p);
    const tag=document.createElement('span');
    tag.className='mono topic';
    tag.textContent=(link.dataset.index||String(i+1).padStart(2,'0'))+' / '+(link.dataset.tag||'Caderno AB');
    body.prepend(tag);
    const arrow=document.createElement('span');
    arrow.className='read-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='↗';
    link.append(arrow);
  });
  const clean=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const field=$('.faq-find input'),results=$('.faq-status output'),expand=$('.faq-status button');
  const faq=all('.questions details');
  const phrases=faq.map(d=>clean(d.textContent));
  const matchesTerm=(phrase,term)=>term==='ia'
    ? /\b(?:ia|inteligencia\s+artificial)\b/.test(phrase)
    : phrase.includes(term);
  function updateFaq(){
    const shown=faq.filter(d=>!d.hidden);
    results.value=shown.length===1?'1 pergunta':shown.length+' perguntas';
    $('#no-answer').hidden=shown.length>0;
    expand.hidden=shown.length===0;
    expand.textContent=shown.every(d=>d.open)?'Recolher todas':'Expandir todas';
  }
  field.addEventListener('input',()=>{
    const terms=clean(field.value).replace(/\binteligencia\s+artificial\b/g,'ia').split(/[^a-z0-9]+/).filter(Boolean);
    faq.forEach((d,i)=>d.hidden=!terms.every(t=>matchesTerm(phrases[i],t)));
    updateFaq();
    const area=$('#duvidas');
    if(area.getBoundingClientRect().top<-innerHeight*.25)area.scrollIntoView({block:'start'});
  });
  field.setAttribute('enterkeyhint','go');
  field.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.isComposing||event.repeat)return;
    const first=faq.find(d=>!d.hidden);
    if(!first)return;
    event.preventDefault();
    first.open=true;
    first.querySelector('summary').focus({preventScroll:true});
    first.scrollIntoView({block:'start'});
  });
  expand.onclick=()=>{
    const show=faq.some(d=>!d.hidden&&!d.open);
    for(const d of faq)if(!d.hidden)d.open=show;
    updateFaq();
    if($('#duvidas').getBoundingClientRect().top<-innerHeight*.25)$('#duvidas').scrollIntoView();
  };
  faq.forEach(el=>el.addEventListener('toggle',updateFaq));
  updateFaq();

  // A trama entre seções é criada exclusivamente com as palavras do portfólio.
  // Scroll e ponteiro movem o limite entre os dois fundos, sem loop em repouso.
  const paper='#f5f4ef', ink='#101116', gallery='#101115';
  const borders=[
    ['#projetos',paper,gallery,'NEXUX LEND   AB-LICI   AB-GESTOR   DONEFITT   PROJETOS   GO   '],
    ['#decisoes',gallery,paper,'PESQUISA   DADOS   ESCOLHA   IA   DESIGN   EXPERIÊNCIA   '],
    ['#entregas',paper,ink,'AB   PESQUISA   PROTÓTIPO   AGENTES   DADOS   CÓDIGO   TESTES   '],
    ['#contratar',ink,paper,'ALEXANDRE BELO   ANÁLISE   INTEGRAÇÃO   ESCOPO   PRAZO   '],
    ['#duvidas',paper,ink,'?   EQUIPE   MÉTODO   PRAZO   CÓDIGO   IA   PRODUTO   ?   '],
    ['#caderno',ink,paper,'BLOG   CADERNO AB   AUTOMAÇÃO   EXPERIÊNCIA   IA   FERRAMENTAS   '],
    ['#contato',paper,ink,'ALEXANDRE BELO   SUA EQUIPE   INTELIGÊNCIA ARTIFICIAL   AUTOMAÇÃO   '],
    ['.foot-paper',ink,paper,'ALEXANDRE BELO   CONTATO   AB   DESIGN DE PRODUTO   GOIÁS   BR   ']
  ];
  const scenes=new Map(),seen=new Set();
  let raf=0;
  function make(scene){
    const {canvas}=scene;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    const g=canvas.getContext('2d',{alpha:false});
    g.setTransform(ratio,0,0,ratio,0,0);
    g.font='12px DM,monospace';g.textBaseline='middle';g.textAlign='center';
    Object.assign(scene,{w,h,g,step:w/Math.ceil(w/8),yStep:h/Math.max(6,Math.round(h/13))});
  }
  function draw(scene){
    if(!scene.g||scene.w!==scene.canvas.clientWidth||scene.h!==scene.canvas.clientHeight)make(scene);
    const {canvas,g,step,yStep,w,h,start,end,copy,mouse}=scene;
    if(!g)return;
    const progress=paused()?.45:1-(canvas.getBoundingClientRect().top+h)/(innerHeight+h);
    const phase=progress*6.1;
    g.fillStyle=start;g.fillRect(0,0,w,h);
    for(let i=0;i<Math.round(w/step);i++){
      const x=step*i;
      const noise=Math.sin(i*87.61+5)*.048+Math.cos(i*.621+phase)*.041;
      const bend=mouse?Math.exp(-((x-mouse.x)**2)/4900)*(mouse.y/h-.5)*.88:0;
      const wave=Math.sin(i*.154+phase)*.097+Math.cos(i*.052-phase)*.078+Math.sin(i*.348-phase)*.052;
      const level=Math.round((.5+noise+wave+bend)*h/yStep);
      const edge=Math.max(0,level*yStep);
      g.fillStyle=end;g.fillRect(x-.3,edge,step+.7,h);
      for(let j=-5;j<5;j++){
        const pos=edge+(j+.5)*yStep;if(pos<0||pos>h)continue;
        const roll=Math.abs(Math.sin(i*73.83+j*24.54));
        const away=Math.abs(j+.5);
        if(away>1&&roll>.86/away)continue;
        g.fillStyle=roll>.988?'#4a82ff':j<0?end:start;
        g.globalAlpha=Math.max(.28,1-away*.135);
        const k=(i+Math.floor(progress*29)+j*19+copy.length*4)%copy.length;
        g.fillText(copy[k],x+step/2,pos);
      }
      g.globalAlpha=1;
    }
  }
  function paint(){raf=0;for(const s of seen)draw(s)}
  function schedule(){if(!raf&&seen.size)raf=requestAnimationFrame(paint)}
  document.addEventListener('ab:motion',schedule);
  const screen=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const scene=scenes.get(entry.target);
      if(entry.isIntersecting)seen.add(scene);
      else{
        seen.delete(scene);scene.mouse=null;scene.g=null;
        scene.canvas.width=1;scene.canvas.height=1;
      }
    }
    schedule();
  },{rootMargin:'150px'});
  for(const [id,start,end,copy] of borders){
    const strip=document.createElement('div'),canvas=document.createElement('canvas');
    strip.className='across';strip.setAttribute('aria-hidden','true');
    strip.style.setProperty('--above',start);strip.style.setProperty('--below',end);
    strip.append(canvas);$(id).before(strip);
    const scene={canvas,start,end,copy};
    scenes.set(canvas,scene);screen.observe(canvas);
    canvas.addEventListener('pointermove',e=>{
      if(paused()||e.pointerType==='touch')return;
      scene.mouse={x:e.offsetX,y:e.offsetY};schedule();
    });
    canvas.onpointerleave=()=>{scene.mouse=null;schedule()};
  }
  addEventListener('scroll',()=>{if(!paused())schedule()},{passive:true});
  addEventListener('resize',schedule);
  document.fonts.ready.then(()=>{for(const s of scenes.values())s.g=null;schedule()});

  const intro=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      intro.unobserve(entry.target);
      if(!paused()&&entry.boundingClientRect.top>=0)entry.target.classList.add('view-reveal');
    }
  },{rootMargin:'0% 0% -4% 0%'});
  all('.heading,.project,.notetop,.about h2,#entregas h2,.cap-list article,.offerhead,.ticket,.article-link,.fale,.caderno-title,.profile-links').forEach(el=>intro.observe(el));

  const plans=all('.offerlead button');
  plans.forEach(btn=>btn.addEventListener('click',()=>{
    if(paused())return;
    all('.offerbody li').forEach((el,i)=>{
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([{opacity:.15,translate:'0 9px'},{opacity:1,translate:'0 0'}],{duration:280,delay:i*44,fill:'backwards'});
    });
  }));

  for(const item of all('.article-link'))item.addEventListener('focus',()=>item.classList.remove('view-reveal'));

  // O título tipográfico ganha cor de acordo com a posição do leitor.
  const text=$('#lettering'),pen=text.getContext('2d');
  let pattern=null, tick=0,point=null;
  function hover(){
    tick=0;
    if(!text.width||!text.height)return;
    if(!pattern||pattern.width!==text.width||pattern.height!==text.height){
      pattern=document.createElement('canvas');pattern.width=text.width;pattern.height=text.height;
      pattern.getContext('2d').drawImage(text,0,0);
    }
    pen.clearRect(0,0,text.width,text.height);pen.drawImage(pattern,0,0);
    if(!point)return;
    const x=point.x*text.width,y=point.y*text.height;
    const halo=pen.createRadialGradient(x,y,0,x,y,text.width*.124);
    halo.addColorStop(0,'#1f6fff');halo.addColorStop(.42,'#78afff');halo.addColorStop(1,'#3975ff00');
    pen.save();pen.globalCompositeOperation='source-atop';pen.fillStyle=halo;pen.fillRect(0,0,text.width,text.height);pen.restore();
  }
  text.onpointermove=e=>{
    if(paused())return;
    point={x:e.offsetX/text.clientWidth,y:e.offsetY/text.clientHeight};
    if(!tick)tick=requestAnimationFrame(hover);
  };
  text.onpointerleave=()=>{point=null;if(!tick)tick=requestAnimationFrame(hover)};
})();
