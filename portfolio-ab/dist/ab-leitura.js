/* Caderno AB — acompanha o texto sem interceptar a rolagem ou o histórico. */
(() => {
  'use strict';
  const head = document.querySelector('.reading-nav, .abds-bar');
  const nav = document.querySelector('nav.contents, nav.abds-contents');
  const article = document.querySelector('main article');
  const end = document.querySelector('.end-nav, .abds-footer');
  if (!head || !nav || !article || !end || nav.classList.contains('ab-index')) return;
  const tools = nav.classList.contains('contents');
  const narrow = matchMedia('(max-width: 800px)');
  const create = (tag, cls, copy) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (copy) el.textContent = copy;
    return el;
  };

  // Usa os títulos e as âncoras existentes, sempre na ordem da leitura.
  const opening = article.querySelector('.abds-opening, #visao-geral');
  if (opening && !opening.id) opening.id = 'introducao';
  const targets = [...article.querySelectorAll('section[id]')];
  if (opening) targets.unshift(opening);
  if (!targets.length) return;
  const names = {introducao:'Introdução', fechamento:'Conclusão'};
  const labels = new Map([...nav.querySelectorAll('a[href^="#"]')].map(link => [link.hash.slice(1),link.textContent.trim()]));
  const list = create('ol','ab-index-list');
  list.id = 'ab-secoes';
  const links = targets.map(section => {
    const title = labels.get(section.id) || names[section.id] || section.querySelector('h2')?.textContent || section.id;
    const link = create('a','',title);
    link.href = '#' + section.id;
    section.classList.add('ab-destino');
    section.tabIndex = -1;
    const row = create('li');
    row.append(link);
    list.append(row);
    return link;
  });

  const toggle = create('button','ab-index-trigger');
  toggle.type = 'button';
  toggle.setAttribute('aria-controls', list.id);
  toggle.setAttribute('aria-expanded','false');
  const current = create('span','ab-index-current');
  const percentage = create('span','ab-index-value');
  percentage.setAttribute('aria-hidden', 'true');
  toggle.append(create('span','ab-index-title','Sumário'), current);
  nav.removeAttribute('aria-labelledby');
  nav.setAttribute('aria-label','Sumário do artigo');
  nav.replaceChildren(create('p','ab-index-title','Neste artigo'),toggle,percentage,list);
  nav.classList.add('ab-index');

  const progress = create('div','ab-read-line');
  progress.setAttribute('role','progressbar');
  progress.setAttribute('aria-label','Progresso de leitura');
  progress.setAttribute('aria-valuemin','0');
  progress.setAttribute('aria-valuemax','100');
  head.append(progress);

  const next = end.querySelector('a[href="decisoes.html"],a[href="caderno.html"]') || create('a');
  next.className = 'ab-read-more';
  next.href = tools ? 'decisoes.html' : 'caderno.html';
  next.setAttribute('rel','next');
  next.replaceChildren(create('span','ab-index-title','Continue lendo'),create('span','ab-read-headline',
    tools ? 'O que vem primeiro numa interface?' : '10 ferramentas de IA para quem desenha e desenvolve produtos.'));
  end.before(next);

  function setOpen(value) {
    toggle.setAttribute('aria-expanded', String(value));
    if (value) {
      if (narrow.matches && list.getBoundingClientRect().bottom > document.documentElement.clientHeight) {
        nav.scrollIntoView({block:'start',behavior:'instant'});
      }
      showSelected();
    }
  }
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  toggle.addEventListener('click', () => setOpen(!isOpen()));
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      event.preventDefault();
      setOpen(false);
      toggle.focus({preventScroll:true});
    }
    if (event.key === 'ArrowDown' && event.target === toggle) {
      event.preventDefault();
      setOpen(true);
      links[active].focus({preventScroll:true});
    }
  });
  list.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setOpen(false);
    // O navegador conserva o fragmento, o botão Voltar e os links em nova aba.
    document.getElementById(link.hash.slice(1))?.focus({preventScroll:true});
  });
  for (const type of ['pointerdown','focusin']) document.addEventListener(type,event => {
    if (isOpen() && !nav.contains(event.target)) setOpen(false);
  },{passive:true});
  let active = -1, percent = -1, lastTop = -1, pending = false;
  function showSelected() {
    if (active < 0 || (narrow.matches && !isOpen()) || list.matches(':focus-within')) return;
    const box = list.getBoundingClientRect(), row = links[active].getBoundingClientRect();
    if (row.top < box.top || row.bottom > box.bottom) {
      list.scrollTop += row.top - box.top - Math.max(0,(box.height-row.height)/2);
    }
  }
  function update() {
    pending = false;
    const top = Math.ceil(head.getBoundingClientRect().height);
    if (top !== lastTop) {
      document.body.style.setProperty('--read-top',top + 'px');
      lastTop = top;
    }
    const view = document.documentElement.clientHeight;
    const remaining = article.getBoundingClientRect().bottom - view;
    const scroll = Math.max(0,window.scrollY);
    const ratio = remaining <= 1 ? 1 : scroll/(scroll+remaining);
    const line = top + (narrow.matches ? toggle.offsetHeight : 0) + Math.min(120,view*.14);
    let pick = targets.length-1;
    if (remaining > 1) while (pick > 0 && targets[pick].getBoundingClientRect().top > line) pick--;
    progress.style.transform = 'scaleX(' + ratio + ')';
    const rounded = Math.floor(ratio*100);
    if (rounded !== percent) {
      percent = rounded;
      percentage.textContent = percent + '%';
      progress.setAttribute('aria-valuenow',String(percent));
    }
    if (pick !== active) {
      links[active]?.removeAttribute('aria-current');
      active = pick;
      links[active].setAttribute('aria-current','location');
      current.textContent = links[active].textContent;
      showSelected();
    }
  }
  function schedule(){
    if (!pending) {pending = true; requestAnimationFrame(update)}
  }
  narrow.addEventListener('change',()=>{setOpen(false);schedule()});
  for (const type of ['scroll','resize','pageshow','hashchange']) window.addEventListener(type,schedule,{passive:true});
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedule);
    observer.observe(article);
    observer.observe(head);
  }
  update();
})();
