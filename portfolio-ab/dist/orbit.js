/* Coordenadas em pixels CSS. Cada fonte gera uma única textura de caracteres. */
(() => {
  'use strict';
  const q = s=>document.querySelector(s);
  const story=q('.story'), pin=q('.pin'), intro=q('.intro'), panel=q('.universe');
  const c=q('#orbit'), ctx=c.getContext('2d',{alpha:false});
  const mark=q('.signature'),art=q('.neural'), copy=q('.copy'), header=q('.top'), selected=q('.selection');
  const hold=q('#accelerate'), pause=q('#pause'), sound=q('#sound');
  const mobile=matchMedia('(max-width:760px) and (orientation:portrait), (max-width:620px)');
  const less=matchMedia('(prefers-reduced-motion:reduce)');
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const smooth=t=>(t=clamp(t),t*t*(3-2*t));
  const range=(x,a,b)=>smooth((x-a)/(b-a));
  const tau=Math.PI*2;
  let seed=8003;
  function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
  let w,h,dpr,progress=0,grow=0,boost=0,pressed=false,mode=false;
  let clock=0,prev=0,raf=0,paused=less.matches,onscreen=true,px=0,py=0,mx=0,my=0,drawOnce=true;
  const words=[
    'ALEXANDRE BELO   /   DESIGN E ENGENHARIA   *   ',
    'DESIGN DE PRODUTO   +   PESQUISA DE UX   +   ',
    'NEXUX LEND   /   AB-LICI   /   AB-GESTOR   /   DONEFITT   /   ',
    'PESQUISA   :   DESIGN   :   CÓDIGO   :   ',
    'ALEXANDRE BELO   —   DESIGN E TECNOLOGIA   /   ',
    'DESIGN E ENGENHARIA  <>  ALEXANDRE BELO  <>  ',
    'INTERFACE   —   DADOS   —   INTELIGÊNCIA   —   '
  ];
  const codes='...:++/..01::#*+=%/{}-.:*.', font='DM, monospace';
  const particles=Array.from({length:1650},()=>[rnd(),rnd()*tau,rnd(),rnd()]);
  const atlas=document.createElement('canvas'), look=new Map(), stream=[];
  function printAtlas(){
    const letters=Array.from(new Set([...words.join('')+codes]));
    atlas.width=letters.length*38;atlas.height=124;
    const a=atlas.getContext('2d');
    a.font='48px '+font;a.textAlign='center';a.textBaseline='middle';
    letters.forEach((ch,i)=>{
      look.set(ch,i*38);
      a.fillStyle='#f8f7f3';a.fillText(ch,i*38+19,31);
      a.fillStyle='#518fff';a.fillText(ch,i*38+19,93);
    });
  }
  // A profundidade logarítmica mantém quase constante o número de caracteres por volta.
  const rows=27;
  for(let row=0;row<rows;row++){
    const main=row%5!==1 && row%5!==4;
    const scale=main?(row%3===0?1.07:1):.83;
    const n=Math.round(212/scale);
    const sentence=words[(row*3+1)%words.length];
    const arc=rnd()*tau, split=rnd(), rot=(rnd()-.5)*1.4;
    const line=[];
    for(let i=0;i<n;i++){
      const a=i/n*tau;
      let char=sentence[(i+row*13)%sentence.length];
      const t=.49+.36*Math.sin(a*2+arc)+.22*Math.cos(3*a+rot*5);
      const dropout=rnd();
      const text=main?t>-.08:t>.31;
      if(!text||dropout<.018)char=codes[Math.floor(rnd()*codes.length)];
      if(char===' '||(!text&&rnd()>.61))continue;
      const blue=(char==='*'&&main)||(row%6===1&&i>n*split&&i<n*split+19);
      line.push({i,a,char,blue,alpha:clamp((main?.92:.65)+t*.27-rnd()*.20,.14,1)*(text?1:.52),
        sz:scale*(text?1:.57),jitter:text?0:(rnd()-.5)*.026});
    }
    stream.push({line,rot});
  }
  printAtlas();
  document.fonts.ready.then(()=>{printAtlas();requestDraw()});
  // Um SVG único permanece imóvel. A interação muda de cena, sem girar a órbita.
  let chosen=false, mix=0, pressStart=null;
  const figure=()=>Math.max(mix, range(progress,.135,.295));
  const glow=art.querySelector('canvas'),g=glow.getContext('2d');
  const samples=[];
  fetch('media/luz.bin').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(buf=>{
    const data=new DataView(buf);
    for(let i=0;i+6<buf.byteLength;i+=7){
      samples.push([data.getUint16(i,true)/65535*880,data.getUint16(i+2,true)/65535*880,data.getUint8(i+4)/255,data.getUint8(i+6)/255]);
    }
    requestDraw();
  }).catch(()=>{ /* O desenho principal funciona independentemente da camada de luz. */ });
  function neural(){
    const reveal=figure(),fade=range(progress,.39,.615);
    mark.style.opacity=1-range(reveal,0,.63);
    art.style.opacity=range(reveal,.18,1)*(1-fade);
    if(reveal<.18||fade>=1)return;
    const pull=boost*.69+fade*.63+(1-reveal)*.65;
    art.style.transform='translate(-50%,-50%) translate('+mx*6+'px,'+(my*6+Math.sin(clock*.92)*2.8)+'px) scale('+(1+grow*.15+fade+.05*boost)+')';
    art.firstElementChild.style.opacity=1-.85*boost;
    g.clearRect(0,0,880,880);
    if(!samples.length)return;
    g.fillStyle='#d6eeff';
    const scan=440+380*Math.sin(clock*.73);
    for(const [x,y,z,s] of samples){
      const weight=Math.max(0,1-Math.abs(scan-y+x*.14-45)/68);
      const fleck=Math.max(0,Math.sin(s*65+clock*(1+z)*2.1));
      const energy=weight*.78+fleck*fleck*.63+pull;
      if(energy<.12)continue;
      const angle=s*tau+clock*.25, length=pull*(25+z*z*340);
      const tx=x+Math.cos(angle)*length+mx*12*(z-.45);
      const ty=y+Math.sin(angle)*length+my*12*(z-.45);
      const size=(1.15+z*2+pull)*Math.min(1,energy+.34);
      g.globalAlpha=Math.min(1,energy);
      g.fillRect(tx,ty,size,size);
    }
  }
  function draw(){
    const landscape=!mobile.matches;
    const pw=landscape?w*(.5+.5*grow):w;
    const ph=landscape?h:h*(.475+.525*grow);
    const cx=pw/2,cy=ph/2;
    const unit=Math.min(pw,ph);
    const zoom=(1+1.75*range(progress,.38,.69)+1.95*range(progress,.68,.93))*(1+.68*boost);
    const shrink=landscape?1:1.06;
    const base=unit*(.197+.177*figure()-.192*range(progress,.41,.78))*shrink*zoom;
    const dx=mx*unit*.034,dy=my*unit*.034;
    const visible=Math.hypot(cx,cy)*1.36;
    const spin=clock*.048+progress*1.56;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.globalAlpha=1;ctx.fillStyle='#101113';ctx.fillRect(0,0,pw+2,ph+2);
    const bx=cx+dx,by=cy+dy;
    const shade=ctx.createRadialGradient(bx,by,unit*.14,bx,by,unit*.84);
    shade.addColorStop(0,'#0b142b');shade.addColorStop(.53,'#0b0f18');shade.addColorStop(1,'#0a0b0e');
    ctx.fillStyle=shade;ctx.fillRect(0,0,pw+2,ph+2);
    // Os pontos avançam mais devagar para preservar o ponto de fuga.
    for(const [s,theta,b,v] of particles){
      const z=(s+clock*.004+progress*.35)%1;
      const r=unit*(.151+z*z*.93), angle=theta+spin*(.3+b);
      const x=bx+r*Math.cos(angle),y=by+r*Math.sin(angle);
      if(x<0||y<0||x>pw||y>ph)continue;
      if(boost>.08&&r<unit*.12*(1+boost*2))continue;
      ctx.fillStyle=v>.85?'#599bff':'#fbfaf2';ctx.globalAlpha=(.15+b*.58)*clamp(8*z);
      const size=(.58+v*.99)*clamp(unit/570,.8,1.5);
      ctx.fillRect(x,y,size,size);
    }
    const factor=mobile.matches?1.24:1.06;
    const amp=.048+boost*.045;
    for(let j=0;j<rows;j++){
      const z=j/(rows-1), {line,rot}=stream[j];
      const r0=base*Math.exp(j*.068);
      if(r0>visible*1.25)break;
      const advance=spin*(.58+z*.87)+clock*.014*rot+rot*1.7;
      const falloff=(.96-.33*figure())*clamp((j+1.6)/4,.34,1);
      const tilt=.082*Math.sin(z*7+clock*.07);
      const offX=dx*(1-1.8*z)+unit*.043*Math.sin(z*5.2-1.3)*Math.sin(z*3.2);
      const offY=dy*(1-1.8*z)+unit*.04*Math.cos(z*6+.4)*Math.sin(z*3.2);
      for(const e of line){
        const a=e.a+advance;
        const ca=Math.cos(a),sa=Math.sin(a);
        const wave=2*a+z*8-clock*.075;
        const rr=r0*(1+amp*Math.sin(wave)+.021*Math.sin(3*a+z*11)+e.jitter+.018*e.a/tau);
        const x=cx+offX+rr*(ca+tilt*sa),y=cy+offY+rr*sa;
        const sz=rr*(.032+.009*grow)*e.sz*factor;
        if(x< -sz||x>pw+sz||y< -sz||y>ph+sz)continue;
        const edgeFade=1-(.63+.33*(1-grow))*range(Math.abs(y-cy)/cy,.655,.91);
        const alpha=e.alpha*falloff*edgeFade*(1-.48*range(z,.22,.82));
        const blue=e.blue||(j%6===3&&Math.sin(e.a*4+z*6+clock*.37)>.34)||(boost>.08&&((e.i+j*4)%39)<boost*7);
        if(sz<3.8||alpha<.09){
          ctx.setTransform(dpr,0,0,dpr,0,0);
          ctx.fillStyle=blue?'#4379f1':'#f4f3ed';ctx.globalAlpha=alpha;ctx.fillRect(x,y,1,1);
        }else{
          const slope=amp*2*Math.cos(wave)+.063*Math.cos(3*a+z*11);
          const turn=a+Math.PI/2-slope+tilt*ca*ca;
          const co=Math.cos(turn)*dpr*sz/48,si=Math.sin(turn)*dpr*sz/48;
          ctx.setTransform(co,si,-si,co,dpr*x,dpr*y);
          ctx.globalAlpha=alpha;
          ctx.drawImage(atlas,look.get(e.char),blue?62:0,38,62,-19,-31,38,62);
        }
      }
    }
    ctx.globalAlpha=1;
    neural();
  }
  function schedule(){
    if(!raf&&!document.hidden&&onscreen)raf=requestAnimationFrame(frame);
  }
  function requestDraw(){drawOnce=true;schedule()}
  function frame(now){
    raf=0;
    if(!onscreen||document.hidden)return;
    const delta=Math.min(.06,(now-prev)/1000);
    if(!drawOnce&&delta<(pressed?.016:.032)){schedule();return}
    prev=now;
    if(!paused){
      const target=chosen||pressed?1:0;
      mix+=(target-mix)*(1-Math.exp(-delta*9.3));
      if(Math.abs(target-mix)<.002)mix=target;
      const scatter=pressed&&pressStart!==null?range(now-pressStart,440,1120):0;
      boost+=(scatter-boost)*(1-Math.exp(-delta*5));
      if(!pressed&&boost<.001)boost=0;
      clock+=delta*(1+boost*2.6);
      mx+=(px-mx)*.075;my+=(py-my)*.075;
    }
    draw();
    drawOnce=false;
    if(!paused)schedule();
    if(mix>0&&mix<1)document.dispatchEvent(new Event('ab:scene'));
  }
  function size(){
    w=intro.clientWidth;h=intro.clientHeight;
    dpr=clamp(Math.sqrt(3300000/(w*h)),1,Math.min(window.devicePixelRatio||1,2));
    c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);c.style.width=w+'px';c.style.height=h+'px';
    drawOnce=true;sync();
  }
  function sync(){
    const y=-story.getBoundingClientRect().top;
    const rangeY=q('.mark').offsetTop;
    mode=document.body.classList.contains('short');
    progress=mode?0:clamp(y/Math.max(1,rangeY));
    grow=range(progress,0,.30);
    const fade=range(progress,0,.19);
    intro.inert=progress>.18;
    q('.how').inert=!mode&&progress<.64;
    selected.style.setProperty('--print',mode?1:range(progress,.68,.998));
    copy.style.opacity=1-fade;
    copy.style.translate=(-fade*40)+'px 0';
    q('.scroll').style.opacity=1-fade;
    q('.transport').style.opacity=1-fade;
    panel.style.left=mobile.matches?'0':50*(1-grow)+'%';
    panel.style.top=mobile.matches?52.5*(1-grow)+'%':'0';
    const iris=range(progress,.51,.93)*Math.hypot(w,h)*.505;
    selected.style.opacity=mode||iris>0?'1':'0';
    selected.style.clipPath=mode||progress>.93?'none':'circle('+iris+'px at 50% 50%)';
    selected.inert=!mode&&progress<.69;
    selected.firstElementChild.style.opacity=mode?1:range(progress,.63,.89);
    selected.firstElementChild.style.transform=mode?'none':'translateY('+((1-range(progress,.64,.97))*48)+'px)';
    header.classList.toggle('scrolled',y>32);
    const isOn=y<=(mode?intro.clientHeight:rangeY*.95)&&y>=-h;
    if(isOn!==onscreen){
      onscreen=isOn;drawOnce=true;
      if(!onscreen){resetPress();boost=0;chosen=false;mix=0;hold.setAttribute('aria-pressed','false');q('#hold span').textContent='Revelar o cérebro'}
    }
    if(onscreen&&(!mode||!paused||drawOnce))requestDraw();
  }
  let scrollFrame=0;
  addEventListener('scroll',()=>{
    if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;sync()});
  },{passive:true});
  hold.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const box=hold.getBoundingClientRect();
    px=(e.clientX-box.left)/box.width*2-1;py=(e.clientY-box.top)/box.height*2-1;
  });
  function choose(state){
    chosen=state;hold.setAttribute('aria-pressed',String(state));
    q('#hold span').textContent=state?'Voltar à marca':'Revelar o cérebro';
    if(paused)mix=Number(chosen);
    requestDraw();
    document.dispatchEvent(new Event('ab:scene'));
  }
  document.addEventListener('click',e=>{if(e.target.closest('a[href="#inicio"]'))choose(false)});
  function resetPress(){pressed=false;pressStart=null}
  hold.addEventListener('pointerleave',()=>{px=py=0});
  hold.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    pressStart=performance.now();pressed=true;
    hold.setPointerCapture(e.pointerId);
  });
  hold.addEventListener('pointerup',e=>{
    if(!e.isPrimary)return;
    if(pressStart!==null&&(paused||performance.now()-pressStart<390))choose(!chosen);
    resetPress();
  });
  hold.addEventListener('pointercancel',resetPress);
  hold.addEventListener('lostpointercapture',resetPress);
  hold.addEventListener('click',e=>{if(!e.detail&&!e.pointerType)choose(!chosen)});
  window.addEventListener('blur',resetPress);
  hold.addEventListener('blur',resetPress);
  function renderState(){
    const title=paused?'Reproduzir animação':'Pausar animação';
    pause.title=title;pause.setAttribute('aria-label',title);
    pause.innerHTML=paused?'<svg class="ico"><use href="#play"/></svg>':'<svg class="ico" viewBox="0 0 24 24"><path d="M8 6v12M16 6v12" stroke-width="3" stroke-linecap="butt"/></svg>';
    if(paused)mix=Number(chosen);
    document.body.classList.toggle('paused',paused);
    document.dispatchEvent(new Event('ab:motion'));
    requestDraw();
  }
  pause.onclick=()=>{paused=!paused;boost=0;pressed=false;renderState()};
  let audio,gain,active=false;
  function volume(){
    if(!audio||!gain)return;
    gain.gain.setTargetAtTime(active&&!document.hidden ? .046 : 0,audio.currentTime,.15);
  }
  sound.onclick=async()=>{
    if(!audio){
      try{
        audio=new AudioContext();
        gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination);
        [110,164.81,220.2,277.18,329.63,440.5].forEach((f,i)=>{
          const o=audio.createOscillator(),amp=audio.createGain();
          o.frequency.value=f;amp.gain.value=.42/(1+i*.6);o.connect(amp).connect(gain);
          const lfo=audio.createOscillator(), depth=audio.createGain();
          lfo.frequency.value=.06+i*.017;depth.gain.value=.72*amp.gain.value;
          lfo.connect(depth).connect(amp.gain);lfo.start();o.start();
        });
      }catch{sound.hidden=true;return}
    }
    await audio.resume();active=!active;volume();sound.setAttribute('aria-pressed',String(active));
    q('.sound-state').textContent=active?'Com som':'Sem som';
  };
  document.addEventListener('visibilitychange',()=>{volume();if(!document.hidden)requestDraw()});
  less.addEventListener('change',()=>{
    paused=less.matches;
    if(paused){pressed=false;boost=0;mx=my=0}
    renderState();layout();
  });
  function layout(){
    document.body.classList.toggle('short',less.matches||innerHeight<(mobile.matches?695:560)||innerWidth<350);
    size()
  }
  addEventListener('resize',layout);addEventListener('pageshow',layout);
  new ResizeObserver(size).observe(pin);
  layout();renderState();
})();
