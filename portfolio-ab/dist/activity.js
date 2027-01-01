(() => {
  'use strict';
  const root = document.getElementById('atividade');
  if (!root) return;
  // Captura de 31/12/2026. Colunas de domingo a sábado, valores de intensidade.
  // -1 preserva dias fora do ano ou do enquadramento. O total vem do cabeçalho.
  const weeks = [
    [-1,-1,-1,-1,0,0,0], [0,0,0,0,1,1,1], [2,1,1,1,1,1,1], [1,1,0,1,1,1,1], [1,1,0,0,1,1,1], [1,1,1,1,1,1,1],
    [1,1,1,1,1,1,1], [0,1,0,0,0,0,0], [0,0,0,1,1,0,0], [0,1,1,1,0,0,0], [1,1,1,1,1,1,1], [1,1,1,1,1,1,1],
    [1,1,1,1,1,1,1], [1,1,1,1,1,1,1], [1,1,1,1,1,1,1], [1,1,1,1,1,1,1], [1,1,1,1,0,0,0], [1,1,1,1,1,0,0],
    [0,1,1,1,0,1,0], [0,1,1,1,1,1,1], [0,1,1,0,1,1,1], [0,0,0,1,0,0,1], [1,1,1,1,1,1,1], [1,1,1,1,1,1,1],
    [1,1,1,1,1,1,1], [1,1,0,0,0,1,0], [1,1,0,1,1,1,1], [1,0,0,0,1,1,1], [1,1,1,1,1,1,1], [1,1,1,0,0,1,1],
    [1,1,1,1,1,1,1], [0,0,0,1,1,1,1], [1,1,0,1,1,0,0], [0,1,0,1,1,1,1], [1,1,0,0,0,0,0], [1,1,1,2,1,1,2],
    [3,1,1,1,1,3,4], [1,0,0,0,4,2,2], [1,1,0,0,0,1,2], [2,1,2,3,3,3,1], [1,2,3,1,1,2,3], [2,1,1,1,2,2,1],
    [1,1,1,1,1,0,0], [1,1,1,1,1,1,0], [0,1,1,1,2,1,0], [0,2,1,3,1,1,1], [1,1,1,1,1,1,0], [0,1,1,1,1,1,1],
    [1,1,1,1,1,2,1], [1,2,1,1,1,1,1], [1,1,1,2,1,1,1], [-1,-1,-1,-1,-1,-1,-1], [-1,-1,-1,-1,-1,-1,-1]
  ];
  // Índices em ordem de volume, conferidos com o calendário de autoria em Brasília.
  const byDate = new Map([["2026-01-08",{"3":8}],["2026-01-09",{"3":2}],["2026-01-25",{"7":3}],["2026-03-21",{"2":1,"8":2}],["2026-04-06",{"2":4}],["2026-04-07",{"2":3}],["2026-04-08",{"2":20}],["2026-04-10",{"2":1}],["2026-04-11",{"2":2}],["2026-05-19",{"2":6}],["2026-06-03",{"2":1}],["2026-09-19",{"2":1}],["2026-10-04",{"0":19}],["2026-10-05",{"0":3,"2":6}],["2026-10-06",{"0":3,"2":8}],["2026-10-07",{"0":24,"2":1}],["2026-10-08",{"0":21}],["2026-10-09",{"0":3}],["2026-10-10",{"0":46}],["2026-10-11",{"0":3}],["2026-10-12",{"0":5}],["2026-10-16",{"0":4,"4":6}],["2026-10-17",{"0":1,"4":1}],["2026-10-28",{"5":4}],["2026-10-30",{"5":3}],["2026-11-14",{"1":20,"6":3}],["2026-11-15",{"1":42}]]);

  const calendar = root.querySelector('#gh-calendar');
  const grid = root.querySelector('.gh-grid');
  const picker = root.querySelector('#gh-repo');
  const stats = [...root.querySelectorAll('[data-stat]')];
  const filterLabel = root.querySelector('.gh-pick');
  const period = root.querySelector('.gh-period');
  const caption = root.querySelector('#gh-active');
  const range = root.querySelector('#gh-range');
  const noData = root.querySelector('#gh-absent');
  const narrow = matchMedia('(max-width: 700px)');
  const medium = matchMedia('(max-width: 1120px)');
  const shortDay = new Intl.DateTimeFormat('pt-BR', {dateStyle:'short', timeZone:'UTC'});
  const longDay = new Intl.DateTimeFormat('pt-BR', {dateStyle:'full', timeZone:'UTC'});
  const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const levels = ['Fora da captura','Sem contribuições','Atividade baixa','Atividade moderada','Atividade alta','Atividade muito alta'];
  const names = [...root.querySelectorAll('.gh-projects li a')].map((link,id)=>{
    const name = link.firstElementChild.textContent;
    const count = link.querySelector('b').textContent;
    picker.add(new Option(name+' · '+count, String(id)));
    return name;
  });
  const fragment = document.createDocumentFragment();
  const days = [];
  const ticks = [];
  let selected, visible, view, filter, count, status;
  let cols, first;

  // A grade usa o mesmo domingo de origem que o calendário do perfil.
  // Ao trocar de período a coluna de origem é recalculada, sem duplicar dias.
  function cell(tag, name, row, label) {
    const el = document.createElement(tag);
    el.className = name;
    el.style.gridRow = row;
    if (label) {
      el.textContent = label;
      el.setAttribute('aria-hidden','true');
    }
    fragment.appendChild(el);
    return el;
  }
  ['Seg','Qua','Sex'].forEach((label,i)=>cell('span','gh-weekday',3+2*i,label));
  weeks.forEach((column,week)=>column.forEach((intensity,weekday)=>{
    const date = new Date(Date.UTC(2025,11,28+week*7+weekday));
    if (date.getUTCFullYear() !== 2026) return;
    const month = date.getUTCMonth();
    if (date.getUTCDate()===1) ticks.push({month,week,el:cell('span','gh-month',1,months[month])});
    const el = cell('button','gh-day',weekday+2);
    const iso = date.toISOString().slice(0,10);
    el.type = 'button';
    el.tabIndex = -1;
    el.dataset.index = String(days.length);
    const projects = byDate.get(iso) || {};
    days.push({el,month,week,date,intensity,projects,total:Object.values(projects).reduce((a,b)=>a+b,0)});
  }));
  grid.appendChild(fragment);
  const plural = n=>n===1 ? '1 commit' : n+' commits';
  const span = ()=>narrow.matches ? 3 : medium.matches ? 6 : 12;
  const within = month=>month>=first && month<first+cols;
  const current = ()=>visible.find(d=>d.el.tabIndex===0);
  const commits = day=>filter==='' ? day.total : day.projects[filter] || 0;
  const intensityOf = day=>{
    if (view==='contrib') return day.intensity;
    const n=commits(day);
    return n===0 ? 0 : n<=3 ? 1 : n<=10 ? 2 : n<=25 ? 3 : 4;
  };
  const detail = d=>view==='contrib' ? levels[d.intensity+1] : plural(commits(d));

  function read(day) {
    if (selected) selected.el.removeAttribute('data-current');
    selected=day;
    if (day) day.el.dataset.current='';
    caption.textContent=day ? shortDay.format(day.date)+' · '+detail(day) : status;
  }
  function arrange(month) {
    cols=span();
    first=Math.floor(month/cols)*cols;
    const last=first+cols-1;
    const startWeek=ticks[first].week;
    visible=days.filter(d=>within(d.month));
    const endWeek=visible[visible.length-1].week;
    grid.style.setProperty('--columns',String(endWeek-startWeek+1));
    const origin=visible.find(d=>d.month===month && intensityOf(d)>0) || visible.find(d=>intensityOf(d)>0) || visible[0];
    for (const {month:m,week,el} of [...ticks,...days]) {
      el.hidden=!within(m);
      if (!el.hidden) el.style.gridColumn=week-startWeek+2;
    }
    for(const d of days) d.el.tabIndex=d===origin?0:-1;
    period.hidden=cols===12;
    period.firstElementChild.disabled=first===0;
    period.lastElementChild.disabled=last===11;
    range.textContent=months[first]+' – '+months[last]+' 2026';
    noData.hidden=view!=='contrib' || last!==11;
    const name=filter===''?'Todos os repositórios':names[filter];
    if(view==='commits') {
      const periodTotal=visible.reduce((sum,d)=>sum+commits(d),0);
      status=name+' · '+plural(count)+(cols<12?' no ano, '+periodTotal+' no período':'');
    } else {
      status='Atividade no perfil em 2026';
    }
    grid.setAttribute('aria-label',status+', '+range.textContent);
    read(null);
  }

  function update(next,repo='') {
    view=next;
    filter=repo;
    count=0;
    let peak;
    for (const d of days) {
      count+=commits(d);
      const score=view==='contrib'?d.intensity:commits(d);
      if (!peak || score>peak.score) peak={month:d.month,score};
      d.el.dataset.level=String(intensityOf(d));
      d.el.setAttribute('aria-label',longDay.format(d.date)+', '+detail(d));
    }
    picker.value=view==='contrib'?'profile':filter;
    stats.forEach(b=>{
      b.disabled=false;
      b.setAttribute('aria-pressed',String(b.dataset.stat===view));
    });
    calendar.dataset.view=view;
    // Ao filtrar, abrir diretamente o período que contém o dia de maior atividade.
    arrange(peak.month);
  }
  function choose(day) {
    const active=current();
    if (active) active.el.tabIndex=-1;
    day.el.tabIndex=0;
    read(day);
  }
  function dayAt(target) {
    return target.matches('.gh-day') ? days[Number(target.dataset.index)] : null;
  }

  stats.forEach(b=>b.addEventListener('click',()=>update(b.dataset.stat)));
  picker.addEventListener('change',()=>update('commits',picker.value));
  period.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if (!button || button.disabled) return;
    arrange(first+Number(button.dataset.step)*cols);
    if (button.disabled) (button===period.firstElementChild ? period.lastElementChild : period.firstElementChild).focus({preventScroll:true});
  });
  grid.addEventListener('focusin',e=>{
    const day=dayAt(e.target);
    if(day) choose(day);
  });
  grid.addEventListener('focusout',()=>read(null));
  grid.addEventListener('pointerover',e=>{
    const day=dayAt(e.target);
    if (day && e.pointerType==='mouse') read(day);
  });
  grid.addEventListener('pointerleave',e=>{
    if (e.pointerType==='mouse') read(dayAt(document.activeElement));
  });
  grid.addEventListener('click',e=>{
    const day=dayAt(e.target);
    if (day) choose(day);
  });
  grid.addEventListener('keydown',e=>{
    const day=dayAt(e.target);
    if (!day || e.altKey || e.ctrlKey || e.metaKey) return;
    const i=Number(day.el.dataset.index);
    const next={ArrowLeft:i-7,ArrowRight:i+7,ArrowUp:i-1,ArrowDown:i+1,Home:0,End:days.length-1}[e.key];
    if (next===undefined) return;
    e.preventDefault();
    const target=days[Math.max(0,Math.min(days.length-1,next))];
    if (target.el===day.el) return;
    if (!within(target.month)) arrange(target.month);
    target.el.focus();
  });
  function resize() {
    if(span()===cols)return;
    const day=selected||current();
    arrange(day.month);
    choose(day);
  }
  for(const media of [medium,narrow])media.addEventListener('change',resize);
  update('contrib');
  filterLabel.hidden=false;
  calendar.hidden=false;
})();
