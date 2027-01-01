(() => {
  'use strict';
  const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const instant=()=>reduced.matches||document.body.classList.contains('short');

  const fmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const clock=()=>{$('.local time').textContent=fmt.format(new Date())};
  clock();setInterval(clock,1000);
  const emit=(event,fields)=>document.dispatchEvent(new CustomEvent('ab:portfolio',{detail:{event,...fields}}));
  const menu=$('.menu'),mapButton=$('.mini'),map=$('#mapa'),bar=$('.quick'),story=$('.story');
  const sections={inicio:'Início',processo:'Processo',projetos:'Projetos',decisoes:'Decisões',sobre:'Sobre',entregas:'Serviços',codigo:'Código',contratar:'Contratar',duvidas:'Dúvidas',caderno:'Blog',atividade:'GitHub',contato:'Contato'};
  const ids=Object.keys(sections);
  ids.forEach((id,index)=>{
    let a=document.createElement('a');a.href='#'+id;a.textContent=sections[id];
    const n=document.createElement('span');n.textContent=String(index+1).padStart(2,'0');a.append(n);map.append(a);
  });
  const nav=$$('#main-links a,#mapa a'),figs=$$('.receipt li'),caps=$$('.cap-list article');
  function close(){menu.setAttribute('aria-expanded','false');mapButton.setAttribute('aria-expanded','false');map.hidden=true}
  menu.onclick=()=>menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true'));
  mapButton.onclick=()=>{map.hidden=!map.hidden;mapButton.setAttribute('aria-expanded',String(!map.hidden));if(!map.hidden)map.querySelector('a[aria-current]')?.focus({preventScroll:true})};
  document.addEventListener('click',e=>{if(!e.target.closest('.menu,.mini,#mapa'))close()});
  document.addEventListener('focusin',e=>{if(!e.target.closest('.dock,.mini,#mapa'))close()});
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!map.hidden)mapButton.focus();else if(menu.getAttribute('aria-expanded')==='true')menu.focus();close()});
  let anim=0;
  function stop(){cancelAnimationFrame(anim);anim=0}
  for(const ev of ['wheel','touchstart','keydown'])addEventListener(ev,stop,{passive:true});
  function go(id){
    const el=document.getElementById(id);
    if(!el)return;
    stop();close();
    const top=Math.max(0,Math.min(scrollY+el.getBoundingClientRect().top-(id.startsWith('obra-')?113:0),document.documentElement.scrollHeight-innerHeight));
    const start=scrollY,time=performance.now(),speed=instant()?0:id==='processo'?1360:Math.abs(top-start)>innerHeight*3?0:540;
    const move=now=>{
      const t=speed?Math.min(1,Math.max(0,(now-time)/speed)):1;
      scrollTo(0,start+(top-start)*t*t*(3-2*t));
      if(t<1)anim=requestAnimationFrame(move);
      else {
        anim=0;
        const dest=id==='processo'?$('#how-title'):el.querySelector('h1,h2,h3');
        if(dest){dest.tabIndex=-1;requestAnimationFrame(()=>dest.focus({preventScroll:true}))}
      }
    };move(time);
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');if(!a)return;
    const h=a.getAttribute('href');
    if(!h)return;
    if(!h.startsWith('#')){
      if(a.closest('.project'))emit('project_link',{name:a.closest('.project').id,destination:a.hostname});
      else if(a.hostname==='wa.me'||a.protocol==='mailto:')emit('contact_click',{channel:a.hostname||'email'});
      return;
    }
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
    e.preventDefault();
    if(h.startsWith('#obra-')){$('.empty button').click()}
    if(location.hash!==h)history.pushState(null,'',h);
    go(h.slice(1));emit('nav_click',{target:h.slice(1)});
  });
  $$('#main-links a:not(.home-link)').forEach(a=>{
     const name=a.textContent;let tick;
     a.setAttribute('aria-label',name);
     a.addEventListener('pointerenter',e=>{
       if(instant()||e.pointerType!=='mouse')return;
       let i=0;clearInterval(tick);
       tick=setInterval(()=>{
        a.textContent=name.slice(0,i)+name.slice(i).replace(/./g,()=>'+.AB/010*#'[Math.floor(Math.random()*10)]);
        if(i++>=name.length){clearInterval(tick);a.textContent=name}
       },30);
     });
     a.onpointerleave=()=>{clearInterval(tick);a.textContent=name};
  });
  const title=$('#how-title'),summary=$('.how p:not(.mono)');
  const chapters=[
    ['Ainda dá tempo de participar','?', 'Para quem analisa um edital, a primeira dúvida é o prazo. Acompanhei a triagem para entender o que a equipe procura antes de ler os requisitos.'],
    ['O prazo vem primeiro','.', 'Coloquei a data de encerramento na lista de oportunidades. A equipe pode descartar logo de início os editais que já fecharam.'],
    ['O que vale a leitura','?', 'Com o prazo em aberto, a equipe precisa decidir se o edital é relevante. Os filtros separam as oportunidades por interesse.'],
    ['O que o edital exige','?', 'A IA ajuda a localizar exigências no documento. O trecho de origem continua disponível para quem vai preparar a proposta.'],
    ['Participar ou passar','?', 'Antes de decidir, a equipe confere o trecho no edital original. É aqui que a triagem termina e começa a preparação da proposta.']
  ];
  const marker=$('.mark'),pin=$('.pin'),slip=$('.slip'),receipt=$('.receipt');
  const count=$('.stepcount'),digits=count.querySelector('span'),caseLink=$('.case-lici');
  const controls=document.createElement('div');
  controls.className='stage-rail mono';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Etapas do AB-LICI');
  count.removeAttribute('aria-hidden');
  digits.setAttribute('aria-hidden','true');
  count.append(controls);
  title.setAttribute('aria-live','polite');
  title.setAttribute('aria-atomic','true');
  let manualStep=0;
  const space=()=>Math.max(1,story.offsetHeight-pin.offsetHeight-marker.offsetTop);
  function jumpToStep(i){
    stop();manualStep=i;
    if(!instant()){
      const progress=i===figs.length-1 ? .97 : (i+.15)/figs.length;
      const top=scrollY+marker.getBoundingClientRect().top+space()*progress;
      scrollTo({top,behavior:'instant'});
    }
    requestUpdate();
  }
  const choices=figs.map((li,i)=>{
    const choice=document.createElement('button');
    choice.type='button';
    choice.textContent=String(i+1).padStart(2,'0');
    choice.setAttribute('aria-controls','how-title');
    choice.setAttribute('aria-label','Etapa '+(i+1)+', '+li.querySelector('div').firstChild.textContent);
    choice.onclick=()=>jumpToStep(i);
    choice.onkeydown=event=>{
      const keys={ArrowRight:Math.min(figs.length-1,i+1),ArrowLeft:Math.max(0,i-1),Home:0,End:figs.length-1};
      if(!Object.hasOwn(keys,event.key))return;
      event.preventDefault();
      const index=keys[event.key];
      choices[index].focus({preventScroll:true});jumpToStep(index);
    };
    controls.append(choice);
    return choice;
  });
  const buttons=figs.map((li,i)=>{
    const b=choices[i].cloneNode(false);
    b.setAttribute('aria-label','Ler '+li.querySelector('div').firstChild.textContent);
    b.onclick=()=>{choices[i].focus({preventScroll:true});jumpToStep(i)};
    li.appendChild(b);return b;
  });

  // Offset de cada linha no papel, medido após a composição das fontes.
  // O motor não assume que linhas de texto tenham altura uniforme.
  let geometry=null,printed=-1,previousCut=-1;
  function paperGeometry(){
    const height=receipt.offsetHeight;
    const stops=figs.map(li=>Math.max(0,height-li.offsetTop-li.offsetHeight));
    return {stops,header:Math.max(0,height-figs[0].offsetTop+6)};
  }
  function focusable(node,hidden,n){
    if(hidden===node.inert)return;
    if(hidden&&node.contains(document.activeElement))choices[n].focus({preventScroll:true});
    node.inert=hidden;
  }
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  function printStep(p,n,manual){
    if(!geometry)geometry=paperGeometry();
    const {stops,header}=geometry, last=stops.length-1;
    const local=p*stops.length-n;
    const from=stops[n],to=n===last?0:stops[n+1];
    const amount=n===last?ease(local/.68):ease((local-.26)/.74);
    // Ao chegar pela âncora, a primeira linha está legível. Cada botão
    // mantém seu destino mesmo ao inverter a rolagem no meio da impressão.
    const distance=manual?0:p<0?from+(header-from)*ease(-p/.19):from+(to-from)*amount;
    const cut=Math.round(distance*2)/2;
    if(cut!==previousCut){
      receipt.style.translate='0 '+cut+'px';
      const ratio=stops[0]>0?1-cut/stops[0]:1;
      slip.style.setProperty('--feed',Math.max(0,Math.min(1,ratio)).toFixed(4));
      previousCut=cut;
    }
    const complete=manual||cut===0;
    const visible=stops.findLastIndex(stop=>cut<=stop+.5);
    const state=complete?last+2:visible+1;
    if(state!==printed){
      figs.forEach((li,i)=>focusable(li,i>visible,n));
      focusable(caseLink,!complete,n);
      printed=state;
    }
  }
  function openCase(id){
    const target=document.getElementById(id);if(!target)return;
    if(target.hidden)$('#projetos .empty button').click();
    const invoker=document.activeElement;
    target.querySelector('.case-btn').click();
    if(invoker&&invoker!==document.body)$('#detalhes').addEventListener('close',()=>invoker.focus({preventScroll:true}),{once:true});
  }
  $('.case-lici').onclick=()=>openCase('obra-lici');
  $('.note-track').addEventListener('click',e=>{
    const a=e.target.closest('a');if(!a||e.metaKey||e.ctrlKey||e.shiftKey)return;
    e.preventDefault();e.stopPropagation();openCase(a.hash.slice(1));
  });
  function showStage(n){
    const [message,end,body]=chapters[n],dot=document.createElement('span');
    dot.className='dot';dot.textContent=end;
    title.replaceChildren(message,dot);summary.textContent=body;
    digits.textContent=String(n+1).padStart(2,'0');
    if(phase>=0&&!instant()&&!document.body.classList.contains('paused')){
      const direction=n>phase?1:-1;
      for(const item of [title,summary,digits]){
        item.getAnimations().forEach(anim=>anim.cancel());
        const distance=item===digits?'.33em':'8px';
        const offset=(direction<0?'-':'')+distance;
        item.animate([{opacity:.5,transform:'translateY('+offset+')'},{opacity:1,transform:'none'}],{duration:250,easing:'cubic-bezier(.22,.7,.2,1)'});
      }
    }
    figs.forEach((li,i)=>{
      li.classList.toggle('next',i>n);li.classList.toggle('now',i===n);
      choices[i].setAttribute('aria-pressed',String(n===i));
      buttons[i].setAttribute('aria-pressed',String(n===i));
    });
    phase=n;
  }
  const layerNav=$('.camadas');
  const layerButtons=caps.map((article,i)=>{
    const b=document.createElement('button');
    b.type='button';b.textContent=String(i+1).padStart(2,'0');
    b.setAttribute('aria-label',article.querySelector('h3').textContent);
    const jump=()=>{
      stop();
      const line=innerHeight*(innerWidth<=760?.51:.42);
      scrollTo({top:scrollY+article.getBoundingClientRect().top-line+2,behavior:instant()?'instant':'smooth'});
    };
    b.onclick=jump;layerNav.appendChild(b);
    const head=article.querySelector('h3');
    const h=document.createElement('button');h.type='button';h.append(...head.childNodes);head.append(h);
    h.onclick=jump;
    return b;
  });
  // A marca é amostrada em caracteres sobre dez planos isométricos.
  const blueprint=$('#diagram'),ink=blueprint.getContext('2d'),logo=new Image();
  blueprint.width=1024;blueprint.height=1024;
  const layers=document.createElement('canvas');layers.width=99;layers.height=55;
  let mask,drawn=-1;
  // Desenho da camada selecionada na mesma malha da marca.
  const words=['AB','IA','PT / EN','DADOS','UI','API','CMS','SEO','LCP','GIT'];
  const letters=words.map(word=>{
    const plane=document.createElement('canvas');plane.width=69;plane.height=47;
    const brush=plane.getContext('2d');
    brush.textBaseline='middle';brush.textAlign='center';brush.fillStyle='#fff';
    brush.font='bold '+(word.length<4?20:15)+'px monospace';
    brush.fillText(word,34,24,54);return brush.getImageData(0,0,69,47).data;
  });
  logo.onload=()=>{
     const ctx=layers.getContext('2d');ctx.drawImage(logo,0,0,99,55);mask=ctx.getImageData(0,0,99,55).data;
     drawn=-1;requestUpdate();
  };logo.src='media/negativo.svg';
  function diagram(t){
    const frame=Math.round(t*125);
    if(drawn===frame)return;drawn=frame;
    const a=.60,cs=Math.cos(a),sn=Math.sin(a);
    ink.clearRect(0,0,1024,1024);ink.font='13px DM,monospace';ink.textAlign='center';
    const active=Math.round(9*t);
    for(let l=0;l<10;l++){
      const row=9-l,on=row===active;
      const base=804-l*60+(row>active?36:row<active?-36:0);
      for(let j=0;j<=46;j++)for(let i=0;i<=68;i++){
        const edge=!j||j===46||!i||i===68;
        const glyph=on&&l<9&&letters[row][(j*69+i)*4+3]>96;
        if(!edge&&!glyph&&l<9&&(!on||j%4!==0||i%4!==0))continue;
        const u=(i-34)*10.8,v=(j-23)*11.6;
        const x=512+u*cs-v*sn,y=base+(u*sn+v*cs)*.46;
        let symbol=edge?'+':'.',color=on?'#558eff':edge?'#979797':'#555555';
        if(l===9&&!edge){
           const mx=Math.floor((i-7)*99/55),my=Math.floor((j-8)*55/31);
           if(mask&&mx>=0&&mx<99&&my>=0&&my<55&&mask[(my*99+mx)*4+3]>80){
             color=on?'#81acff':'#f6f6f6';symbol='#';
           }else if(j%3===0&&i%3===0)symbol='·';else continue;
        }
        if(on&&edge){ink.fillStyle='#437cfb';ink.fillRect(x-3,y-3,7,5)}
        if(glyph){symbol='#';color='#a6c9ff'}
        ink.fillStyle=color;ink.fillText(symbol,x,y);
      }
    }
    ink.font='17px DM,monospace';ink.fillStyle='#75a5ff';ink.fillText('0'+String(active+1).padStart(2,'0'),36,264+active*60);
  }
  let current='',phase=-1,cap=-1,task=0;
  function update(){
    const y=scrollY,h=innerHeight,span=document.documentElement.scrollHeight-h;
    const all=ids.map(key=>$('#'+key).getBoundingClientRect().top);
    const idx=span-y<6?ids.length-1:Math.max(0,all.findLastIndex(n=>n<h*.30));
    if(current!==ids[idx]){
      current=ids[idx];
      nav.forEach(a=>{
        const id=a.hash.slice(1),parent={processo:'inicio',atividade:'codigo',decisoes:'projetos',contratar:'contato',duvidas:'contato'}[current];
        if(id===(a.closest('#mapa')?current:parent||current))a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
      });
    }
    bar.classList.toggle('hide',all.at(-1)<h*.85||current==='inicio'||current==='projetos');
    if(innerWidth>760)window.abMini?.(idx,y/Math.max(1,span));
    const manual=instant();
    const progress=manual?1:Math.min(1,-all[ids.indexOf('processo')]/space());
    const stage=manual?manualStep:Math.max(0,Math.min(figs.length-1,Math.floor(progress*figs.length)));
    if(stage!==phase)showStage(stage);
    printStep(progress,stage,manual);
    if(all[ids.indexOf('entregas')]<h*1.2&&all[ids.indexOf('codigo')]>-50){
      const ys=caps.map(x=>x.getBoundingClientRect().top);
      const anchor=(innerWidth<=760?.51:.42)*h;
      const n=ys.reduce((best,y,i)=>Math.abs(y-anchor)<Math.abs(ys[best]-anchor)?i:best,0);
      const t=n/(caps.length-1);
      if(cap!==n){
        cap=n;layerButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===n)));caps.forEach((el,i)=>el.classList.toggle('current',i===n));
        $('.cap-legend span').textContent=caps[n].querySelector('h3').textContent;
      }
      diagram(t);
    }
  }
  function requestUpdate(){if(!task)task=requestAnimationFrame(()=>{task=0;update()})}
  addEventListener('scroll',requestUpdate,{passive:true});
  addEventListener('resize',requestUpdate);addEventListener('pageshow',requestUpdate);
  new ResizeObserver(requestUpdate).observe(document.body);
  const measurePaper=new ResizeObserver(()=>{geometry=null;requestUpdate()});
  [receipt,...figs].forEach(el=>measurePaper.observe(el));
  requestUpdate();
  let num=0;
  function note(delta){
    const cards=$$('.note-track figure');num=(num+delta+cards.length)%cards.length;
    cards.forEach((n,i)=>n.hidden=i!==num);$('#notepos').textContent='0'+(num+1)+' / 03';
  }
  $('#prevnote').onclick=()=>note(-1);$('#nextnote').onclick=()=>note(1);
  $('.controls').addEventListener('keydown',e=>{if(e.key==='ArrowLeft')note(-1);if(e.key==='ArrowRight')note(1)});
  let startX=0;$('.note-track').ontouchstart=e=>startX=e.touches[0].clientX;
  $('.note-track').ontouchend=e=>{const diff=e.changedTouches[0].clientX-startX;if(Math.abs(diff)>70)note(diff<0?1:-1)};
  const plans=$$('.offeractions button'),first=$$('.offerbody li').map(el=>el.textContent),lead=$('.offerintro').textContent;
  const second=['Diagnóstico da experiência','Revisão dos fluxos críticos','Ajustes de interface','Integrações e migração de dados','Monitoramento e novas versões'];
  plans.forEach((btn,i)=>btn.onclick=()=>{
     plans.forEach(b=>b.setAttribute('aria-pressed',b===btn));
     $('.offername').firstChild.textContent=btn.textContent;
     $('.offername').classList.remove('changed');requestAnimationFrame(()=>$('.offername').classList.add('changed'));
     $('.offerintro').textContent=i?'Para equipes que já têm um produto e precisam corrigir um fluxo, conectar sistemas ou atender a um novo público.':lead;
     $$('.offerbody li').forEach((li,j)=>li.textContent=(i?second:first)[j]);
     $('.offeractions a').href='https://wa.me/5564999271254?text='+encodeURIComponent('Oi, Alexandre! Quero '+(i?'melhorar um produto que já está no ar.':'criar um produto.'));
  });
  $('#briefing').onsubmit=e=>{
    e.preventDefault();const input=$('#challenge'),s=input.value.trim();
    if(!s){input.focus();return}
    window.open('https://wa.me/5564999271254?text='+encodeURIComponent('Olá, Alexandre! '+s),'_blank','noopener,noreferrer');
    emit('contact_click',{channel:'briefing'});
  };
  const reel=$('#reel'),clip=$('#reel video');
  $('#watch').onclick=()=>{reel.showModal();clip.currentTime=0;clip.play().catch(()=>{clip.controls=true})};
  $('#reel button').onclick=()=>reel.close();reel.onclose=()=>clip.pause();
  $('.usage').onclick=()=>$('#uso').showModal();
  const link=(text,path)=>{const a=document.createElement('a');a.textContent=text;a.href=path;return a};
  const video=$('video'), screen=$('.screen'),play=$('.play-film');
  play.onclick=async()=>{
    screen.classList.add('playing');video.controls=true;
    try{await video.play()}catch{
      screen.classList.remove('playing');play.hidden=true;
      const file=link('Abrir filme','media/filme.mp4');file.className='play-film mono';screen.append(file);
    }
  };
  video.onended=()=>{screen.classList.remove('playing');video.controls=false;video.currentTime=0};
  new IntersectionObserver(es=>{if(!es[0].isIntersecting&&!video.paused)video.pause()}).observe(screen);
  $('.copy-mail').onclick=async()=>{
    const out=$('.copied'),mail=$('.reach a');
    try{await navigator.clipboard.writeText(mail.textContent);out.textContent='Copiado'}
    catch{window.getSelection().selectAllChildren(mail);out.textContent='E-mail selecionado'}
    setTimeout(()=>out.textContent='',2500);
  };
  function ascii(){
    const out=$('#lettering'), label=$('.ascii-type span');
    const cols=Math.round(Math.min(390,out.clientWidth/3.1)),rows=Math.round(cols*.082);
    if(cols<230){out.parentElement.classList.remove('ready');out.width=0;return}
    const buffer=document.createElement('canvas');buffer.width=cols;buffer.height=rows;
    const b=buffer.getContext('2d');b.font='700 '+(cols*.11)+'px Inter,sans-serif';
    b.textBaseline='alphabetic';const metrics=b.measureText(label.textContent);
    b.setTransform(cols/metrics.width,0,0,(rows-2)/(metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent),0,1);
    b.fillText(label.textContent,0,metrics.actualBoundingBoxAscent);
    const alpha=b.getImageData(0,0,cols,rows).data;
    out.width=cols*7;out.height=rows*11;
    const g=out.getContext('2d');g.font='bold 11px DM,monospace';g.textBaseline='top';
    const letters='AB#/.X0%*+';
    for(let i=0;i<cols*rows;i++){
      if(alpha[i*4+3]<42)continue;
      g.fillStyle=i%cols>cols*.937?'#77aaff':'#ffffff';g.globalAlpha=alpha[i*4+3]/255;
      g.fillText(letters[(i*13+Math.floor(i/cols))%letters.length],i%cols*7,Math.floor(i/cols)*11);
    }
    out.parentElement.classList.add('ready');
  }
  document.fonts.ready.then(()=>{new ResizeObserver(ascii).observe($('.ascii-type'));ascii()});
})();
