(() => {
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const data=[
  {
    "name": "Nexux Lend",
    "field": "Finanças descentralizadas",
    "focus": "Em qual rede estão os ativos e onde o crédito será usado?",
    "detail": "A escolha da rede muda a operação. O Nexux Lend reúne as opções de fornecer ativos, tomar empréstimos e transferir USDC. A conexão entre redes usa o protocolo CCTP da Circle.",
    "note": "O projeto aproxima conceitos de finanças descentralizadas de uma escolha cotidiana na interface. Origem, destino e valor precisam estar claros antes de qualquer confirmação."
  },
  {
    "name": "AB-LICI",
    "field": "Licitações públicas",
    "focus": "Quais editais merecem a atenção da equipe hoje?",
    "detail": "Quem trabalha com licitações precisa acompanhar oportunidades, conferir exigências e organizar prazos. O AB-LICI combina monitoramento, filtros e alertas para orientar essa triagem.",
    "note": "A leitura assistida por IA ajuda a localizar requisitos. A conferência final continua nas mãos de quem prepara a proposta, com o edital original como referência.",
    "system": "https://lici.alexandrebelo.com/"
  },
  {
    "name": "AB-GESTOR",
    "field": "Gestão de radares · Privado",
    "focus": "Como desenhar para quem acompanha uma operação de campo?",
    "detail": "A visão geral reúne o estado dos equipamentos. A equipe pode filtrar por cidade e localizar um radar por nome ou número de série antes de abrir seus detalhes.",
    "note": "A captura foi anonimizada para proteger os dados da operação. O sistema tem acesso restrito e não há link público para a plataforma."
  },
  {
    "name": "DoneFitt",
    "field": "Treino e alimentação",
    "focus": "O que vem depois desta série?",
    "detail": "Durante o treino, a próxima ação precisa estar à vista. O DoneFitt reúne o exercício, as repetições e a carga para que a pessoa consulte o plano e faça o registro entre as séries.",
    "note": "Fora da academia, a mesma jornada continua nas refeições. Treino e alimentação compartilham uma referência simples, o dia de hoje."
  },
  {
    "name": "Done Labs",
    "field": "Estúdio de produtos digitais",
    "focus": "Treino, alimentação e corrida.",
    "detail": "A página de apresentação reúne as marcas dos produtos em construção. O DoneFitt organiza o dia de treino e alimentação. O DoneRun leva o planejamento para a corrida."
  },
  {
    "name": "DoneRun",
    "field": "Corrida e desempenho",
    "focus": "Como encaixar o próximo treino na semana?",
    "detail": "Um plano de corrida precisa fazer sentido tanto na visão da semana quanto na hora de sair para correr. O DoneRun aproxima o planejamento da leitura de cada sessão."
  },
  {
    "name": "Master Mente",
    "field": "Saúde mental",
    "focus": "O que a recepção precisa ver para organizar o atendimento?",
    "detail": "A agenda apoia o trabalho da recepção. O prontuário acompanha a prática clínica, com acesso separado da administração. A distinção entre esses dois contextos orienta a experiência do produto."
  },
  {
    "name": "Valduga’s",
    "field": "Eventos e hospitalidade",
    "focus": "Como escolher um espaço antes da visita?",
    "detail": "O site apresenta a casa e ajuda o visitante a passar da exploração dos ambientes para uma conversa sobre o formato, a data e o tamanho do evento."
  },
  {
    "name": "B2B Soluções",
    "field": "Suprimentos corporativos",
    "focus": "Como organizar um pedido com várias categorias?",
    "detail": "O catálogo aproxima a busca de produtos da rotina de compras das empresas. É possível reunir itens de diferentes categorias em um pedido e encaminhá-lo para atendimento comercial."
  },
  {
    "name": "ZAQ Conservas",
    "field": "Alimentos e varejo",
    "focus": "Da receita à prateleira.",
    "detail": "Quem cozinha procura sugestões para usar o produto. Quem revende precisa conhecer o catálogo e falar com a marca. O site atende às duas jornadas."
  },
  {
    "name": "Dominet",
    "field": "Telecomunicações",
    "focus": "Tem internet no meu endereço?",
    "detail": "A decisão de contratação depende da cobertura. A página conecta a escolha do plano ao atendimento que verifica a disponibilidade para o endereço do visitante."
  },
  {
    "name": "RURAL",
    "field": "Gestão de fazendas",
    "focus": "Como acompanhar uma safra talhão por talhão?",
    "detail": "A RURAL apresenta o acompanhamento da produção por área e por atividade. Quem administra a fazenda pode começar pela lavoura ou pelo rebanho e conhecer as soluções para cada operação."
  },
  {
    "name": "AB-WOW",
    "field": "Acesso remoto",
    "focus": "Como chegar ao meu computador quando estou longe?",
    "detail": "A página apresenta o acesso remoto em três momentos. Primeiro a pessoa vincula o computador à conta. Depois pode despertá-lo e iniciar o acesso pelo dispositivo que tem em mãos.",
    "note": "O convite para o piloto distingue o pré-lançamento da experiência de uso."
  },
  {
    "name": "Elite Informática",
    "field": "Assistência técnica",
    "focus": "Meu equipamento parou. Qual serviço devo pedir?",
    "detail": "A página organiza os serviços de bancada por necessidade, da manutenção de computadores à melhoria de desempenho. A pessoa pode identificar o tipo de atendimento e pedir um orçamento."
  },
  {
    "name": "ZAQ · Linha de produtos",
    "field": "Alimentos e marca",
    "focus": "Qual corte combina com a receita que quero fazer?",
    "detail": "O visitante explora os produtos, conhece a história da família e encontra ideias de preparo. O catálogo fica disponível durante a visita.",
    "note": "Esta é a página de apresentação da marca. A central de links da ZAQ, também no portfólio, atende quem já procura contato ou revenda."
  }
];
const root=$('#projetos'), items=$$('.project'),list=$('.showcase');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const format=n=>String(n).padStart(2,'0');
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const search=$('.finder input'),filters=$$('[data-filter]');
const queryIndex=items.map((el,i)=>clean([el.textContent,data[i].name.replace(/[^\p{L}\d]/gu,''),data[i].field,el.querySelector('a')?.hostname||'',data[i].detail,data[i].note].join(' ')));
let category='';
function filter(){
  const tokens=clean(search.value).replace(/\binteligencia artificial\b/g,'ia').split(/\s+/);
  let total=0;
  items.forEach((el,i)=>{
    el.hidden=(category!==''&&el.dataset.kind!==category)||!tokens.every(t=>t==='ia'?/\b(?:ia|inteligencia artificial)\b/.test(queryIndex[i]):queryIndex[i].includes(t));
    if(!el.hidden)total++;
  });
  filters.forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===category));
  $('.total').textContent=format(total)+' / '+format(items.length);
  $('.empty').hidden=total>0;
}
filters.forEach(b=>{b.onclick=()=>{category=b.dataset.filter;filter()}});
search.oninput=filter;
$('.empty button').onclick=()=>{search.value='';category='';filter();search.focus()};
document.addEventListener('keydown',e=>{
  if(e.key!=='/'||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||e.target.matches('input,textarea,[contenteditable]')||$('dialog[open]'))return;
  e.preventDefault();root.scrollIntoView();search.focus({preventScroll:true});
});
$$('[data-mode]').forEach(b=>b.onclick=()=>{
  list.classList.toggle('original',b.dataset.mode==='imagem');
  $$('[data-mode]').forEach(btn=>btn.setAttribute('aria-pressed',b===btn));
});
// Raster de caracteres sobre a captura local. A imagem permanece um link de verdade.
const visible=new Set(),masters=new WeakMap(),frames=new WeakMap();
const sample=document.createElement('canvas'),read=sample.getContext('2d',{willReadFrequently:true});
const chars='.:~-=+!*x%#@';
function raster(el){
 const image=el.querySelector('img'),out=el.querySelector('canvas');
 if(!visible.has(el)||!image.naturalWidth||!el.clientWidth)return;
 const cols=Math.max(110,Math.min(225,Math.round(el.clientWidth/3.95))),rows=Math.round(cols*.5625*7/11);
 const base=document.createElement('canvas');
 base.width=cols*7;base.height=rows*11;
 const ctx=base.getContext('2d',{alpha:false});
 ctx.fillStyle='#141414';ctx.fillRect(0,0,base.width,base.height);
 sample.width=cols;sample.height=rows; read.fillStyle='#141414';read.fillRect(0,0,cols,rows);
 read.imageSmoothingQuality='high';
 {
    // A mesma área e o mesmo alinhamento de object-fit:cover no CSS.
    const w=Math.min(image.naturalWidth,image.naturalHeight*16/9),h=w*9/16;
    const alignment=parseFloat(getComputedStyle(image).objectPosition.split(' ')[1])/100;
    read.drawImage(image,(image.naturalWidth-w)/2,(image.naturalHeight-h)*alignment,w,h,0,0,cols,rows);
 }
 const src=read.getImageData(0,0,cols,rows).data;
 const luma=new Float32Array(cols*rows);
 for(let i=0;i<luma.length;i++)luma[i]=(.2126*src[i*4]+.7152*src[i*4+1]+.0722*src[i*4+2])/255;
 ctx.font='11px DM,monospace';ctx.textBaseline='top';
 const palette=Array.from({length:64},(_,i)=>'rgb('+[0,0,0].map(()=>Math.min(250,57+i*3.12)).join(',')+')');
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*cols+i,v=luma[k];
    const mid=((i?luma[k-1]:v)+(i<cols-1?luma[k+1]:v)+(j?luma[k-cols]:v)+(j<rows-1?luma[k+cols]:v))/4;
    const level=Math.pow(Math.max(0,Math.min(1,v+1.05*(v-mid))),.69);
    ctx.fillStyle=palette[Math.round(level*63)];
    const c=chars[Math.min(chars.length-1,Math.floor(level*(chars.length-.15)))];
    if(level>.17){ctx.fillStyle=palette[Math.min(26,Math.floor(28*level*level))];ctx.globalAlpha=.38;ctx.fillRect(i*7,j*11,7,11);ctx.fillStyle=palette[Math.round(level*63)];ctx.globalAlpha=1}
    ctx.fillText(c,7*i,11*j);
 }
 out.width=base.width;out.height=base.height;masters.set(el,base);reset(el);el.classList.add('encoded');
}
function reset(el){
 cancelAnimationFrame(frames.get(el));frames.delete(el);
 const original=masters.get(el);if(original)el.querySelector('canvas').getContext('2d').drawImage(original,0,0);
}
const view=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const el=entry.target;
    if(entry.isIntersecting){visible.add(el);raster(el)}
    else {visible.delete(el);cancelAnimationFrame(frames.get(el));frames.delete(el);masters.delete(el)}
  }
},{rootMargin:'420px 0px'});
const resizer=new ResizeObserver(entries=>entries.forEach(x=>raster(x.target)));
for(const el of $$('.preview')){
 const img=el.querySelector('img'),out=el.querySelector('canvas');
 img.addEventListener('load',()=>raster(el));
 view.observe(el);resizer.observe(el);
 let x=0,y=0,px=null,py=null;
 function stamp(){
    frames.delete(el);
    const g=out.getContext('2d'),range=out.width*.21;
    const d=px===null?0:Math.hypot(x-px,y-py);
    const steps=1+Math.ceil(d/(range*.5));
    g.save();g.globalCompositeOperation='destination-out';
    for(let i=1;i<=steps;i++){
       const cx=px===null?x:px+(x-px)*i/steps,cy=py===null?y:py+(y-py)*i/steps;
       const grad=g.createRadialGradient(cx,cy,range*.5,cx,cy,range);
       grad.addColorStop(0,'#000');grad.addColorStop(1,'#0000');
       g.fillStyle=grad;g.fillRect(cx-range,cy-range,range*2,range*2);
    }
    g.restore();px=x;py=y;
 }
 el.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||reduced.matches||list.classList.contains('original')||!masters.has(el))return;
    const box=el.getBoundingClientRect();x=(e.clientX-box.left)/box.width*out.width;y=(e.clientY-box.top)/box.height*out.height;
    if(!frames.has(el))frames.set(el,requestAnimationFrame(stamp));
 });
 el.addEventListener('pointerleave',()=>{reset(el);px=py=null});
}
document.fonts.ready.then(()=>visible.forEach(raster));
const dialog=$('#detalhes');
let opener,index=0;
function link(label,url,primary=true){
 const a=document.createElement('a');
 a.href=url;a.textContent=label;a.className='btn '+(primary?'solid':'clear');
 a.target='_blank';a.rel='noopener noreferrer';return a;
}
function openCase(i,button){
 const p=data[i],card=items[i],url=card.querySelector('a.preview')?.href;
 if(!dialog.open){opener=button;dialog.showModal()}
 index=i;dialog.dataset.project=card.id.slice(5);
 $('#case-meta').textContent=format(i+1)+' / '+p.field;
 $('#case-title').textContent=p.name;
 const img=$('.visual img');$('.visual').hidden=false;
 img.src=card.querySelector('img').src;img.alt=url?'Página inicial de '+p.name:'AB-GESTOR com dados ocultados'
 $('#case-copy').textContent=p.focus;
 $('.case-text').replaceChildren(...[p.detail,p.note].filter(Boolean).map(t=>{const el=document.createElement('p');el.textContent=t;return el}));
 const request=p.system?' e quero avaliar uma solução parecida para a minha equipe.':' no seu portfólio e gostaria de conversar.';
 const contact='https://wa.me/5564999271254?text='+encodeURIComponent('Oi, Alexandre! Vi o projeto '+p.name+request);
 const actions=$('.case-actions');
 if(!url){
  actions.replaceChildren(link('Conversar sobre o projeto',contact),link('Enviar e-mail','mailto:contato@alexandrebelo.com.br?subject='+encodeURIComponent(p.name),false));
 }else if(p.system){
  const ask=link('Quero algo assim ↗',contact);
  ask.setAttribute('aria-label','Quero algo assim para a minha equipe, pelo WhatsApp');
  actions.replaceChildren(ask,link('Visitar projeto',url,false),link('Entrar no sistema',p.system,false));
 }else{
  actions.replaceChildren(link('Visitar projeto',url),link('Falar comigo',contact,false));
 }
 $('.next-project').textContent='Próximo projeto / '+data[(i+1)%data.length].name;
 dialog.scrollTop=0;$('.dismiss').focus({preventScroll:true});
 document.dispatchEvent(new CustomEvent('ab:portfolio',{detail:{event:'project_open',name:card.id.slice(5)}}));
}
$$('[data-case]').forEach(btn=>btn.onclick=()=>openCase(Number(btn.dataset.case),btn));
$('.next-project').onclick=()=>openCase((index+1)%data.length);
$('.dismiss').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()});
dialog.onclose=()=>opener?.focus({preventScroll:true});
})();
