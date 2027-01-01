(() => {
  'use strict';
  const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
  const still=matchMedia('(prefers-reduced-motion:reduce)');
  const paused=()=>still.matches||document.body.classList.contains('paused');
  const replay=$('#rever');
  const availability=()=>{replay.hidden=paused()};
  availability();
  document.addEventListener('ab:motion',availability);
  still.addEventListener('change',availability);
  replay.addEventListener('click',()=>{
    if(paused())return;
    history.pushState(null,'','#inicio');
    window.scrollTo({top:0,behavior:'instant'});
    const origin=document.activeElement;
    requestAnimationFrame(()=>{
      if(scrollY!==0||paused())return;
      document.dispatchEvent(new CustomEvent('ab:rever'));
      // A cena libera o título para o teclado após atualizar a posição de rolagem.
      requestAnimationFrame(()=>{
        if(scrollY!==0||document.activeElement!==origin)return;
        const start=$('#hero-title');
        start.tabIndex=-1;
        start.focus({preventScroll:true});
      });
    });
  });
  const serviceLinks=[null,0,1,1,2,2,null,null,null,null];
  const options=all('.offerlead button');
  const ask=$('#challenge');
  let suggested='';
  for (const [i,article] of all('.cap-list article').entries()){
    const service=article.querySelector('h3').textContent.split('/').at(-1).trim();
    const target=serviceLinks[i];
    const link=document.createElement('a');
    link.className='pedir-servico mono';link.textContent=target===null?'Consultar serviço ↗':'Ver proposta ↗';
    link.setAttribute('aria-label',link.textContent.replace(' ↗','')+' de '+service);
    link.href=target===null?'#contato':'#contratar';
    link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      if(target!==null)options[target].click();
      else if(!ask.value.trim()||ask.value===suggested){
        suggested='Tenho interesse em '+service.replace(/^./, c=>c.toLowerCase())+'.';
        ask.value=suggested;
      }
    });
    article.append(link);
  }

  // Leitura do código de barras em sincronia com o seletor de etapas.
  const bar=$('.barcode');
  bar.addEventListener('animationend',()=>bar.classList.remove('scan'));
  const scanner=new MutationObserver(()=>{
    if(paused())return;
    const bounds=bar.getBoundingClientRect();
    if(bounds.y<0||bounds.y>innerHeight)return;
    bar.classList.remove('scan');
    requestAnimationFrame(()=>bar.classList.add('scan'));
  });
  scanner.observe($('.stepcount>span'),{childList:true});
  $('.note-track').addEventListener('ab:note',event=>{
    if(paused())return;
    const shot=event.target.querySelector('.note-shot');
    shot.classList.add('reveal');
    shot.addEventListener('animationend',()=>shot.classList.remove('reveal'),{once:true});
    event.target.querySelector('.case-idea').animate([
      {opacity:0,transform:'translateX('+(event.detail.delta*18)+'px)'},{opacity:1,transform:'translateX(0)'}
    ],{duration:360,easing:'cubic-bezier(.22,.7,.14,1)'});
  });
  // Em vez de um carrossel automático, cada artigo tem uma gravura gerada localmente.
  // A máscara do desenho é amostrada uma vez. O gesto varre os glifos da gravura.
  const glyphs=' ·:+x*#%@';
  const entries=new Map();
  function engrave(index){
    const plate=document.createElement('canvas'), ctx=plate.getContext('2d',{willReadFrequently:true});
    const w=84,h=44;plate.width=w;plate.height=h;
    ctx.strokeStyle=ctx.fillStyle='white';ctx.lineCap='round';ctx.lineJoin='round';
    function line(path,weight=1.4,shade=1){
      ctx.globalAlpha=shade;ctx.lineWidth=weight;ctx.beginPath();
      path.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
    }
    function ring(x,y,r,shade){
      ctx.globalAlpha=shade;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
    }
    if(index===0){
      // Triagem de mensagens. Duas conversas, uma revisão.
      line([[22,5],[53,5],[53,15],[36,15],[35,20],[31,15],[22,15],[22,5]],1.7,.63);
      line([[27,10],[47,10]],1.3,.6);
      line([[37,20],[62,20],[62,33],[57,33],[56,39],[50,33],[31,33],[31,23]],1.85);
      line([[38,26],[47,26]],1.45,.65);line([[51,26],[53,28],[58,23]],1.6);
    }else if(index===1){
      // A hierarquia de uma tela, com cursor.
      line([[20,7],[61,7],[61,28]],1.8);line([[20,7],[20,36],[43,36]],1.8);
      line([[20,13],[61,13]],1.4,.65);line([[26,20],[40,20]],2.8,.88);
      line([[26,25],[36,25]],1.6,.55);line([[26,29],[39,29]],1.6,.55);
      line([[45,19],[46,36],[50,32],[55,38],[58,36],[53,30],[60,29],[45,19]],1.8);
    }else{
      // Um núcleo e dez ferramentas.
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5, x=42+Math.cos(a)*23,y=22+Math.sin(a)*16;
        line([[42+Math.cos(a)*10,22+Math.sin(a)*7],[x,y]],1.5,.62);
        ring(x,y,1.9,1);
      }
      ctx.globalAlpha=1;ctx.font='bold 11px monospace';ctx.fillText('IA',35,26);
    }
    const alpha=ctx.getImageData(0,0,w,h).data, cells=[];
    for(let i=0;i<w*h;i++){
      const shade=alpha[4*i+3]/255;
      if(shade>.045)cells.push([i%w,Math.floor(i/w),shade]);
    }
    return cells;
  }
  function paint(row,phase){
    const {canvas,cells,index}=row,ctx=canvas.getContext('2d');
    const w=canvas.width,h=canvas.height;
    if(!w||!h)return;
    const step=Math.min(w/72,h/51),mid=w/2,base=h/2;
    const inverted=index===1;
    ctx.fillStyle=inverted?'#1350d9':'#101624';ctx.fillRect(0,0,w,h);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold '+(step*1.69)+'px DM, monospace';
    ctx.fillStyle=inverted?'#4177ec':'#25334e';
    for(let x=mid% (step*4);x<w;x+=step*4)
      for(let y=base%(step*4);y<h;y+=step*4)ctx.fillText('·',x,y);
    for(const [x,y,v] of cells){
      const beam=Math.max(0,1-Math.abs(x-phase*92+4)/11);
      const key=Math.min(8,1+Math.floor(v*6.9+((x*7+y*5)%9)/8));
      ctx.fillStyle=beam>.18?'#fff':(inverted?(v>.7?'#fff':'#a2c2ff'):(v>.66?'#85b1ff':'#3366e8'));
      ctx.fillText(beam>.15?glyphs[(key+Math.floor(beam*9))%7+2]:glyphs[key],mid+(x-42)*step,base+(y-22)*step*1.12);
    }
  }
  function play(row){
    if(paused()||!row.visible)return;
    cancelAnimationFrame(row.frame);
    const start=performance.now();
    const run=time=>{
      const phase=paused()?1:Math.min(1,(time-start)/780);
      paint(row,phase);
      if(phase<1&&row.visible)row.frame=requestAnimationFrame(run);
    };
    row.frame=requestAnimationFrame(run);
  }
  const size=new ResizeObserver(batch=>{
    for(const {target,contentRect:r} of batch){
      const row=entries.get(target);
      const dpr=Math.min(devicePixelRatio||1,2.25);
      target.width=Math.round(r.width*dpr);target.height=Math.round(r.height*dpr);
      if(row.visible)paint(row,1);
    }
  });
  const io=new IntersectionObserver(batch=>{
    for(const item of batch){
      const row=entries.get(item.target);row.visible=item.isIntersecting;
      if(row.visible){
        row.cells??=engrave(row.index);
        paint(row,1);
      }else cancelAnimationFrame(row.frame);
    }
  },{rootMargin:'140px'});
  all('#caderno .article-link').forEach((link,index)=>{
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    const href=link.getAttribute('href');
    if(href.endsWith('/decisoes.html'))index=1;
    if(href.endsWith('/caderno.html'))index=2;
    if(href.endsWith('/automacao-com-ia.html'))index=0;
    const row={canvas,index,frame:0,visible:false};
    link.classList.add('glyph');link.prepend(canvas);entries.set(canvas,row);
    size.observe(canvas);io.observe(canvas);
    for(const event of ['pointerenter','focus'])link.addEventListener(event,()=>play(row));
  });
})();
