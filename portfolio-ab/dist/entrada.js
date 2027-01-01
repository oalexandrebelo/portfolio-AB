// Abertura AB. Somente a marca, as fontes do título e a interface entram na contagem.
(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  document.addEventListener('ab:rever',()=>run(true));
  if(root.dataset.abStart)run(false);
  function run(replay){
    if(document.getElementById('ab-entrada'))return;
    if(replay)root.dataset.abStart='1';
    const nav = performance.getEntriesByType('navigation')[0];
    const budget = replay ? 1600 : 1700 - (performance.now() - (nav?.responseStart || 0));
    const controller = new AbortController();
    const {signal} = controller;
    let screen, timer, closing = false;
    function skip() {
      controller.abort();
      clearTimeout(timer);
      delete root.dataset.abStart;
      screen?.remove();
    }
    // Nenhum gesto é consumido. A própria página recebe o toque, tecla ou rolagem.
    for (const type of ['keydown','pointerdown','touchstart','wheel','scroll','pagehide','hashchange']) {
      window.addEventListener(type, skip, {passive:true, capture:true, signal});
    }
    reduced.addEventListener('change', skip, {signal});
    document.addEventListener('visibilitychange', skip, {signal});
    try { sessionStorage.setItem('ab:entrada:1','1'); } catch {}
    if ((!replay && (location.hash || scrollY)) || reduced.matches || document.hidden || budget <= 0) return skip();
    timer = setTimeout(skip, budget);

    // Desenho único, limitado a 1 MP. Só a escala do campo muda, o SVG é independente.
    function compose(canvas) {
      const size = Math.min(1000, Math.ceil(canvas.clientWidth * Math.min(2, devicePixelRatio || 1)));
      if (!size) return;
      canvas.width = canvas.height = size;
      const g = canvas.getContext('2d');
      if (!g) return;
      g.scale(size / 640, size / 640);
      g.translate(320, 320);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const glyphs = '.:+.*/+..::#=..*';
      const label = 'ALEXANDRE BELO  +  INTELIGÊNCIA ARTIFICIAL  +  ';
      for (let band = 0; band < 8; band++) {
        const radius = 118 + band * 23;
        const full = band === 2;
        const count = full ? label.length * 2 : Math.floor(radius * .49);
        g.font = (full ? '14' : '12') + 'px monospace';
        for (let n = 0; n < count; n++) {
          const a = 2 * Math.PI * n / count - Math.PI / 2;
          const t = Math.sin(a * 3 - band * .55);
          const blue = t > .5 || band === 1;
          g.fillStyle = blue ? '#5394ff' : '#f5f4ef';
          g.globalAlpha = full ? .96 : (.58 + t * .33) * (1 - band * .105);
          if (full) {
            g.save();
            g.rotate(a + Math.PI / 2);
            g.fillText(label[n % label.length], 0, -radius);
            g.restore();
          } else {
            g.fillText(glyphs[(band * 13 + n * 7) % glyphs.length], radius * Math.cos(a), radius * Math.sin(a));
          }
        }
      }
    }

    function mount() {
      if (signal.aborted) return;
      const base = getComputedStyle(root, '::before');
      if (base.content === 'none' || base.visibility === 'hidden' || base.display === 'none') return skip();
      screen = document.createElement('div');
      screen.id = 'ab-entrada';
      if(replay)screen.className='ab-replay';
      screen.setAttribute('aria-hidden', 'true');
      const canvas = document.createElement('canvas');
      const label = document.createElement('div');
      label.className = 'ab-contagem';
      label.textContent = replay?'Alexandre Belo':'Carregando';
      label.dataset.passos = '00 / 03';
      screen.append(canvas, label);
      document.body.append(screen);
      delete root.dataset.abStart;
      if (window.CSS?.registerProperty) screen.classList.add('ab-iris');
      compose(canvas);

      let count = 0;
      function finish() {
        if (signal.aborted || closing) return;
        label.dataset.passos = '0' + (++count) + ' / 03';
        if (count < 3) return;
        closing = true;
        const layer = getComputedStyle(canvas);
        const scale = layer.transform.match(/^matrix\(([\d.]+)/);
        canvas.style.setProperty('--ab-escala', scale ? scale[1] : '1');
        canvas.style.setProperty('--ab-luz', layer.opacity);
        screen.addEventListener('animationend', event => {
          if (event.animationName === 'ab-desvela') skip();
        }, {signal});
        screen.classList.add('ab-aberto');
      }
      const logo = new Image();
      logo.src = 'media/negativo.svg';
      const type = Promise.allSettled([
        document.fonts.load('16px Inter'), document.fonts.load('italic 16px Bodoni')
      ]);
      const ready = new Promise(resolve => {
        if (nav?.domContentLoadedEventStart || document.readyState === 'complete') resolve();
        else document.addEventListener('DOMContentLoaded', resolve, {once:true, signal});
      });
      for (const task of [logo.decode(), type, ready]) task.then(finish, finish);
    }
    function start() {
      // Se o navegador não oferecer alguma das APIs de desenho, priorize a página.
      try { mount(); } catch { skip(); }
    }
    if (document.body) start();
    else document.addEventListener('readystatechange', start, {once:true, signal});
  }
})();
