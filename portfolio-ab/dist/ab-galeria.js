(() => {
  'use strict';
  const dialog = document.getElementById('detalhes');
  const cards = [...document.querySelectorAll('#projetos .project[id^="obra-"]')];
  if (!dialog || !cards.length || dialog.querySelector('.case-pager')) return;
  const find = selector => dialog.querySelector(selector);
  const caption = find('.caption'), close = find('.dismiss'), nextAtEnd = find('.next-project');
  const visual = find('.visual'), title = find('#case-title'), meta = find('#case-meta');
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)');
  const routes = new Map(cards.map(el => ['#projeto-' + el.id.slice(5), el]));
  const button = el => el.querySelector('.case-btn[data-case]');
  const visible = () => cards.filter(el => !el.hidden);
  const name = el => button(el).getAttribute('aria-label').replace(/^Detalhes de /, '');
  const pad = n => String(n).padStart(2, '0');
  const address = () => '#projeto-' + dialog.dataset.project;
  let current, sequence = 0, timer;
  const pager = document.createElement('div');
  pager.className = 'case-pager mono';
  pager.innerHTML = '<div role="group" aria-label="Projetos da seleção"><button type="button" aria-keyshortcuts="ArrowLeft">Anterior</button><span class="case-count"></span><button type="button" aria-keyshortcuts="ArrowRight">Próximo</button></div><span class="case-live" role="status" aria-atomic="true"></span>';
  caption.before(pager);
  const [previous, next] = pager.querySelectorAll('button');
  const count = find('.case-count'), live = find('.case-live');
  pager.append(close);
  const share = document.createElement('button');
  share.className = 'case-share';
  share.type = 'button';
  share.textContent = 'Copiar link';
  share.setAttribute('aria-label', 'Copiar link da ficha no portfólio');
  caption.append(share);
  const manual = document.createElement('input');
  manual.type = 'text';
  manual.className = 'case-url';
  manual.readOnly = true;
  manual.setAttribute('aria-label','Link da ficha para copiar');
  manual.hidden = true;
  caption.after(manual);
  share.addEventListener('click', async () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = address();
    const token = sequence;
    try {
      await navigator.clipboard.writeText(url.href);
      if (token !== sequence || !dialog.open) return;
      manual.hidden = true;
      share.textContent = 'Copiado';
      live.textContent = 'Link da ficha de ' + title.textContent + ' copiado.';
      clearTimeout(timer);
      timer = setTimeout(() => {share.textContent = 'Copiar link'}, 2100);
    } catch {
      if (token !== sequence || !dialog.open) return;
      manual.value = url.href;
      manual.hidden = false;
      manual.focus();
      manual.select();
      live.textContent = 'Link selecionado. Use a opção de copiar do dispositivo.';
    }
  });

  // O gerador da galeria mantém a imagem, os destinos e o evento de abertura.
  // Passamos pelo mesmo botão usado na grade para cada mudança de projeto.
  function move(delta) {
    const list = visible(), i = list.indexOf(current);
    if (i < 0 || list.length < 2 || !dialog.open) return;
    const destination = list[(i + delta + list.length) % list.length];
    const focus = document.activeElement;
    button(destination).click();
    if (focus === previous || focus === next || focus === nextAtEnd) {
      (delta < 0 ? previous : next).focus({preventScroll:true});
    }
    if (!prefersReduced.matches && typeof visual.animate === 'function') {
      for (const el of [visual, title]) {
        el.getAnimations().forEach(animation => animation.cancel());
        el.animate([{opacity:0, transform:'translateX(' + delta*16 + 'px)'}, {opacity:1,transform:'translateX(0)'}], {
          duration:300, easing:'cubic-bezier(.22,.72,.15,1)'
        });
      }
    }
  }
  previous.onclick = () => move(-1);
  next.onclick = nextAtEnd.onclick = () => move(1);
  dialog.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented ||
        e.target.closest('input,textarea,[contenteditable]')) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (!e.repeat) move(e.key === 'ArrowLeft' ? -1 : 1);
  });
  let start;
  visual.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.pointerType === 'mouse') { start = null; return; }
    start = {x:e.clientX,y:e.clientY,id:e.pointerId};
    visual.setPointerCapture(e.pointerId);
  });
  visual.addEventListener('lostpointercapture', () => { start = null; });
  visual.addEventListener('pointerup', e => {
    if (e.pointerId !== start?.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy)*1.6) move(dx < 0 ? 1 : -1);
  });

  document.addEventListener('ab:portfolio', e => {
    if (e.detail?.event !== 'project_open' || !dialog.open) return;
    const hash = address(), card = routes.get(hash);
    if (!card) return;
    const list = visible(), i = list.indexOf(card), total = list.length;
    if (i < 0) return;
    const switching = !!current;
    current = card;
    sequence++;
    clearTimeout(timer);
    manual.hidden = true;
    share.textContent = 'Copiar link';
    meta.textContent = meta.textContent.replace(/^\d+\s*\/\s*/, '');
    count.textContent = pad(i+1) + ' / ' + pad(total);
    pager.style.setProperty('--case-progress', (i+1)/total);
    live.textContent = title.textContent + ', projeto ' + (i+1) + ' de ' + total + '.';
    nextAtEnd.hidden = previous.hidden = next.hidden = total === 1;
    if (total > 1) {
      const before = name(list[(i+total-1)%total]), after = name(list[(i+1)%total]);
      previous.setAttribute('aria-label','Anterior, ' + before);
      next.setAttribute('aria-label','Próximo, ' + after);
      nextAtEnd.textContent = 'Próximo projeto / ' + after;
    }
    if (location.hash === hash) return;
    // Uma única entrada no histórico para a ficha, mesmo após várias trocas.
    if (switching) history.replaceState(history.state, '', hash);
    else history.pushState({...history.state, abFicha:true}, '', hash);
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    current = null;
    sequence++;
    if (!routes.has(location.hash)) return;
    if (history.state?.abFicha) history.back();
    else {
      const target = routes.get(location.hash);
      history.replaceState(history.state, '', '#' + target.id);
      target.scrollIntoView({block:'center',behavior:'instant'});
      button(target).focus({preventScroll:true});
    }
  });
  function syncRoute() {
    const target = routes.get(location.hash);
    if (!target) {
      if (dialog.open) dialog.close();
      return;
    }
    if (dialog.open && target === current) return;
    if (target.hidden) document.querySelector('#projetos .empty button').click();
    if (!dialog.open) target.scrollIntoView({block:'center',behavior:'instant'});
    button(target).click();
  }
  window.addEventListener('popstate', syncRoute);
  window.addEventListener('hashchange', syncRoute);
  if (document.readyState === 'complete') syncRoute();
  else document.addEventListener('DOMContentLoaded', syncRoute, {once:true});
})();
