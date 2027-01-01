(() => {
  'use strict';
  const calendar = document.querySelector('#atividade .gh-calendar');
  if (!calendar) return;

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
  const grid = calendar.querySelector('.gh-grid');
  const tip = calendar.querySelector('.gh-tip');
  const format = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' });
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const levels = ['Sem dados na captura', 'Sem contribuições', 'Atividade baixa', 'Atividade moderada', 'Atividade alta', 'Atividade muito alta'];
  const fragment = document.createDocumentFragment();
  const days = [];

  // A primeira semana de cada trimestre ocupa as colunas 0, 13, 26 e 39.
  // As quebras responsivas preservam as datas, o foco e a ordem de leitura.
  function place(node, week, row, month) {
    const quarter = Math.floor(month / 3);
    node.style.setProperty('--week', week);
    node.style.setProperty('--row', row);
    node.style.setProperty('--quarter', quarter);
    node.style.setProperty('--half', Math.floor(quarter / 2));
    fragment.appendChild(node);
  }
  function axis(text, kind) {
    const node = document.createElement('span');
    node.textContent = text;
    node.className = kind;
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
  for (let quarter = 0; quarter < 4; quarter++) {
    ['Seg', 'Qua', 'Sex'].forEach((text, i) => {
      place(axis(text, 'gh-weekday gh-band-' + quarter), 0, 3 + 2 * i, quarter * 3);
    });
  }
  weeks.forEach((column, week) => column.forEach((level, weekday) => {
    const date = new Date(Date.UTC(2025, 11, 28 + week * 7 + weekday));
    if (date.getUTCFullYear() !== 2026) return;
    const month = date.getUTCMonth();
    if (date.getUTCDate() === 1) place(axis(months[month], 'gh-month'), week, 1, month);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gh-day';
    button.tabIndex = days.length ? -1 : 0;
    button.dataset.index = days.length;
    button.dataset.level = level;
    button.dataset.date = date.toISOString().slice(0, 10);
    button.setAttribute('aria-label', format.format(date));
    button.setAttribute('aria-description', levels[level + 1]);
    place(button, week, weekday + 2, month);
    days.push(button);
  }));
  grid.appendChild(fragment);
  const section = document.getElementById('atividade');
  const stats = [...section.querySelectorAll('[data-stat]')];
  const repos = [...section.querySelectorAll('[data-repo]')];
  const label = section.querySelector('#gh-active');
  const info = section.querySelector('#gh-info');
  const key = section.querySelector('.gh-key');
  const captured = days.map(d => Number(d.dataset.level));
  let repo = null;
  function update(view, filter) {
    hide();
    const contributions = view === 'contrib';
    repo = filter;
    let count = 0;
    days.forEach((day, i) => {
      const projects = byDate.get(day.dataset.date) || {};
      const value = filter === null ? Object.values(projects).reduce((a,b)=>a+b,0) : projects[filter] || 0;
      count += value;
      const level = contributions ? captured[i] : value===0?0:value<=3?1:value<=10?2:value<=25?3:4;
      day.dataset.level = String(level);
      day.setAttribute('aria-description', contributions ? levels[level+1] : value + (value===1?' commit':' commits'));
    });
    repos.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.repo===filter)));
    stats.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stat===view && !filter)));
    key.lastElementChild.hidden = key.lastElementChild.previousElementSibling.hidden = !contributions;
    calendar.dataset.view = view;
    const name = filter === null ? 'Todos os repositórios' : repos[filter].querySelector('span').textContent;
    label.textContent = contributions ? '8.048 contribuições no último ano' : name+' · '+count+' commits';
    info.textContent = contributions ? 'Perfil em 31/12/2026. O recorte não mostra os dias de 20 a 31 de dezembro.' : filter===null ?
      'Selecione um repositório para filtrar os commits por dia. Horário de Brasília.' :
      'Toque no repositório selecionado outra vez para ver o total de commits.';
  }
  stats.forEach(b=>b.onclick=()=>update(b.dataset.stat,null));
  repos.forEach(b=>b.onclick=()=>update('commits',repo===b.dataset.repo?null:b.dataset.repo));
  calendar.hidden = false;
  let current = days[0];
  let shown = null;
  update("commits",null);

  function hide() {
    if (shown) shown.removeAttribute('aria-describedby');
    shown = null;
    tip.hidden = true;
  }
  function show(button) {
    if (button === shown) return;
    hide();
    shown = button;
    tip.firstElementChild.textContent = button.getAttribute('aria-label');
    tip.lastElementChild.textContent = button.getAttribute('aria-description');
    tip.hidden = false;
    button.setAttribute('aria-describedby', 'gh-tip');
    const left = button.offsetLeft + (button.offsetWidth - tip.offsetWidth) / 2;
    tip.style.left = Math.max(0, Math.min(left, grid.clientWidth - tip.offsetWidth)) + 'px';
    tip.style.top = button.offsetTop + 'px';
  }
  function select(button) {
    current.tabIndex = -1;
    current = button;
    current.tabIndex = 0;
    show(button);
  }
  grid.addEventListener('focusin', event => {
    if (event.target.matches('.gh-day')) select(event.target);
  });
  grid.addEventListener('focusout', hide);
  grid.addEventListener('pointerover', event => {
    if (event.pointerType === 'mouse' && event.target.matches('.gh-day')) show(event.target);
  });
  grid.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') hide();
  });
  grid.addEventListener('click', event => {
    if (event.target.matches('.gh-day')) select(event.target);
  });
  grid.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !event.target.matches('.gh-day')) return;
    const i = Number(event.target.dataset.index);
    const next = { ArrowLeft: i - 7, ArrowRight: i + 7, ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: days.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    days[Math.max(0, Math.min(days.length - 1, next))].focus();
  });
  document.addEventListener('keydown', event => { if (shown && event.key === 'Escape') hide(); });
  document.addEventListener('pointerdown', event => { if (shown && !grid.contains(event.target)) hide(); });
  window.addEventListener('resize', hide, { passive: true });
})();
