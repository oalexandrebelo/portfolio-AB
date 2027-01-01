// AB V11 · cada ponto tem uma origem no SVG e um destino na mão ou no cérebro.
// O SVG original permanece inteiro no repouso. Só a camada de luz se transforma.
(() => {
  'use strict';
  const clamp=t=>Math.max(0, Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const segment=(v,a,b)=>ease((v-a)/(b-a));
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const still=()=>reduced.matches||document.body.classList.contains('paused');
  const tau=Math.PI*2;
  let points=null;
  const ready=fetch('media/trajeto.bin',{priority:'low'}).then(async res=>{
    if(!res.ok) return;
    const view=new DataView(await res.arrayBuffer());
    if(view.byteLength!==28000*11)return;
    const data=new Float32Array(28000*9);
    for(let n=0,j=0;n<view.byteLength;n+=11,j+=9){
      for(let i=0;i<4;i++)data[j+i]=view.getUint16(n+2*i,true)/65535-.5;
      const z=view.getUint8(n+8)/255,seed=view.getUint8(n+10)/255;
      data[j+4]=z;
      data[j+5]=view.getUint8(n+9)/255;
      data[j+6]=seed;
      data[j+7]=Math.cos(seed*tau*7)*(.18+z*.47);
      data[j+8]=Math.sin(seed*tau*7)*(.18+z*.47);
    }
    points=data;
  }).catch(()=>{points=null});
  const inks=['#4176ff','#659aff','#9abaff','#e1f1ff'];
  function layer(panel,logo) {
    const canvas=panel.querySelector('canvas'),img=panel.querySelector('img'),g=canvas.getContext('2d');
    let scale=.53;
    const size=()=>{if(canvas.clientWidth)scale=logo.clientWidth/canvas.clientWidth};
    const observer=new ResizeObserver(size);observer.observe(logo);observer.observe(canvas);size();
    let clear=false;
    return (t,time,x=0,y=0,burst=0)=>{
      const start=segment(t,0,.13);
      const finish=segment(t,.78,.995);
      logo.style.opacity=1-start;
      if(!points||!g){
        logo.style.opacity=1-segment(t,0,.65);
        img.style.opacity=segment(t,.14,.9);
        return;
      }
      img.style.opacity=finish*(1-.96*burst);
      if(t<=0||finish===1&&burst===0&&still()){
        if(!clear)g.clearRect(0,0,880,880);
        clear=true;return;
      }
      clear=false;
      g.clearRect(0,0,880,880);
      const amount=segment(t,.09,.96),flight=4*amount*(1-amount),wave=Math.sin(time*.68);
      const shift=flight*.092+burst*.79;
      const count=finish>.999&&burst<.01?2000:(innerWidth<760?9500:window.devicePixelRatio>1.35?28000:17500);
      const bright=17500/count;
      g.globalCompositeOperation='lighter';
      for(let i=0;i<count*9;i+=9){
        const z=points[i+4], l=points[i+5], s=points[i+6];
        const u=clamp(amount+flight*(.19*(s-.5)+.2*z-.04));
        const dx=points[i]*scale*(1-u)+points[i+2]*u;
        const dy=points[i+1]*scale*(1-u)+points[i+3]*u;
        const depth=(z-.36)*u;
        const tx=440+880*(dx+shift*points[i+7]+depth*(x*.055+.007*wave));
        const ty=440+880*(dy+shift*points[i+8]+depth*y*.06);
        const flicker=.5+.5*Math.sin(26*s+time*(1+2*z));
        const alpha=finish>.999&&burst<.01 ? .5*flicker*flicker : (1-.8*finish+burst*.5)*(.4+.6*flicker)*Math.min(1,.67*bright);
        g.globalAlpha=clamp(alpha*start);
        g.fillStyle=inks[(l*2.95+s*.98)|0];
        const r=(1.1+1.75*s+.57*z+flight*.62)*Math.min(1.28,Math.sqrt(bright));
        g.fillRect(tx,ty,r,r);
      }
    };
  }
  const hero=layer(document.querySelector('.neural'),document.querySelector('.signature'));
  window.trajetoAB={hero, ready};
  const scene=document.querySelector('#sobre .screen');
  const panel=layer(scene,scene.querySelector('.base-ab'));
  const choices=Array.from(document.querySelectorAll('.segments button'));
  const line=document.querySelector('.meaning');
  const captions=[
    'AB são as minhas iniciais. A órbita azul me lembra que um produto continua mudando depois que chega às mãos de quem usa.',
    'Os mesmos pontos desenham a marca, a mão e o cérebro. É como trabalho com você. Cada conversa me ajuda a ligar uma necessidade a uma decisão de projeto.',
    line.textContent
  ];
  let raf=0,value=1,to=1,from=1,start=0;
  function draw(now){
    const p=still()?1:clamp((now-start)/990);
    value=from+(to-from)*ease(p);
    panel(value,now/1000);
    raf=p<1?requestAnimationFrame(draw):0;
  }
  function set(index){
    choices.forEach((item,i)=>item.setAttribute('aria-pressed',String(index===i)));
    line.textContent=captions[index];
    scene.querySelector('.plate-count').textContent='0'+(index+1)+' / 03';
    if(raf)cancelAnimationFrame(raf);
    from=value;to=[0,.17,1][index];start=performance.now();
    draw(start);
  }
  choices.forEach((item,i)=>item.addEventListener('click',()=>set(i)));
  ready.then(()=>{if(!raf)panel(value,0)});
})();
