(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const planos = $$('.offerlead [data-objetivo]');
  const projeto = $('#proof-project');
  const leitura = $('#proof-reading');
  const contexto = $('#proof-context');
  const referencias = {
    atender: {
      projeto: 'mente',
      descricao: 'Agenda para organizar o atendimento da recepção.',
      artigo: '/blog/automacao-com-ia.html'
    },
    analisar: {
      projeto: 'lici',
      descricao: 'Leitura assistida de editais com conferência no documento de origem.',
      artigo: '/decisoes.html'
    },
    integrar: {
      projeto: 'nexux',
      descricao: 'Uma interface para operações de crédito em diferentes redes.',
      artigo: '/caderno.html'
    }
  };
  const cards = new Map($$('#projetos .project').map(card => [card.id, card]));
  const artigos = new Map($$('#caderno .article-link').map(link => [
    link.getAttribute('href'), link.querySelector('h2').textContent
  ]));
  const selecionarPlano = () => planos.find(plano => plano.getAttribute('aria-pressed') === 'true');

  function mostrarReferencia(plano) {
    const referencia = referencias[plano.dataset.objetivo];
    const card = cards.get('obra-' + referencia.projeto);
    const detalhes = card.querySelector('.case-btn');
    const nome = detalhes.getAttribute('aria-label').replace(/^Detalhes de /, '');
    const titulo = artigos.get(referencia.artigo);
    projeto.href = '#' + card.id;
    projeto.textContent = 'Projeto · ' + nome;
    contexto.textContent = referencia.descricao;
    leitura.href = titulo ? referencia.artigo : '/blog';
    leitura.textContent = titulo ? 'Ler · ' + titulo : 'Ler no Caderno AB';
  }

  for (const plano of planos) plano.addEventListener('click', () => mostrarReferencia(plano));
  mostrarReferencia(selecionarPlano());
  if (Object.values(referencias).some(({artigo}) => !artigos.has(artigo))) {
    fetch('/blog/indice.json', { signal: AbortSignal.timeout(4500) })
      .then(response => response.ok ? response.json() : [])
      .then(indice => {
        if (!Array.isArray(indice)) return;
        for (const item of indice) {
          if (typeof item?.href === 'string' && typeof item.title === 'string') artigos.set(item.href, item.title);
        }
        mostrarReferencia(selecionarPlano());
      })
      .catch(() => {});
  }

  projeto.setAttribute('aria-haspopup', 'dialog');
  projeto.setAttribute('aria-controls', 'detalhes');
  projeto.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const card = cards.get(projeto.hash.slice(1));
    const detalhes = card.querySelector('.case-btn');
    event.preventDefault();
    event.stopPropagation();
    if (card.hidden) $('#projetos .empty button').click();
    detalhes.click();
    const ficha = $('#detalhes');
    if (ficha.open) ficha.addEventListener('close', () => projeto.focus({ preventScroll: true }), { once: true });
  });

  for (const card of cards.values()) {
    const preview = card.querySelector('a.preview');
    const nome = card.querySelector('.case-btn').getAttribute('aria-label').replace(/^Detalhes de /, '');
    if (preview) preview.setAttribute('aria-label', 'Visitar ' + nome + ' em nova aba');
    for (const trigger of card.querySelectorAll('button[data-case]')) {
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls', 'detalhes');
    }
  }

  const exemplo = $('#trecho');
  const examinar = $('#examinar');
  const perguntas = $$('.ex-tabs button');
  const trechos = $$('.ex-page mark');
  const respostas = [
    ['Até quando posso participar?', 'Até as 14h de 27 de março, no horário de Brasília.', 0],
    ['Que documento devo anexar?', 'A declaração de capacidade técnica.', 2],
    ['Por onde envio a proposta?', 'Pelo portal eletrônico de compras.', 1]
  ];

  function escolherPergunta(index) {
    const [pergunta, resposta, trecho] = respostas[index];
    perguntas.forEach((botao, i) => botao.setAttribute('aria-pressed', String(i === index)));
    trechos.forEach((marca, i) => marca.classList.toggle('sel', i === trecho));
    $('#ex-pergunta').textContent = pergunta;
    $('#ex-resposta').textContent = resposta;
  }

  perguntas.forEach((botao, i) => botao.addEventListener('click', () => escolherPergunta(i)));
  examinar.addEventListener('click', () => {
    escolherPergunta(0);
    exemplo.returnValue = '';
    exemplo.showModal();
    exemplo.scrollTop = 0;
  });
  $('#fechar-trecho').addEventListener('click', () => exemplo.close());
  exemplo.addEventListener('close', () => {
    if (exemplo.returnValue !== 'plano') examinar.focus({ preventScroll: true });
  });
  $('#levar-plano').addEventListener('click', () => {
    const analisar = $('[data-objetivo="analisar"]');
    exemplo.close('plano');
    analisar.click();
    if (location.hash !== '#contratar') history.pushState(null, '', '#contratar');
    $('#contratar').scrollIntoView();
    analisar.focus({ preventScroll: true });
  });

  const mapa = $('#mapa');
  const mini = $('.mini');
  const menu = $('.menu');
  const abrirMapa = $('#mapa-menu');
  const compacto = matchMedia('(max-width:760px) and (orientation:portrait), (max-width:620px)');
  const fecharMapa = document.createElement('button');
  fecharMapa.type = 'button';
  fecharMapa.className = 'mapa-voltar';
  fecharMapa.textContent = 'Fechar mapa';
  mapa.append(fecharMapa);

  abrirMapa.addEventListener('click', event => {
    event.stopPropagation();
    if (menu.getAttribute('aria-expanded') === 'true') menu.click();
    if (mapa.hidden) mini.click();
    if (!mapa.contains(document.activeElement)) mapa.querySelector('a')?.focus();
  });

  fecharMapa.addEventListener('click', () => {
    if (!mapa.hidden) mini.click();
    menu.focus({ preventScroll: true });
  });

  mapa.addEventListener('keydown', event => {
    if (event.key === 'Escape' && compacto.matches) {
      event.preventDefault();
      fecharMapa.click();
      return;
    }
    if (!event.target.matches('a') || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const links = Array.from(mapa.querySelectorAll('a'));
    const indice = links.indexOf(event.target);
    const destinos = { ArrowUp: indice - 1, ArrowDown: indice + 1, Home: 0, End: links.length - 1 };
    event.preventDefault();
    links[Math.max(0, Math.min(links.length - 1, destinos[event.key]))]?.focus();
  });

  new MutationObserver(() => abrirMapa.setAttribute('aria-expanded', String(!mapa.hidden)))
    .observe(mapa, { attributeFilter: ['hidden'] });
  compacto.addEventListener('change', () => {
    if (!mapa.hidden) mini.click();
  });
})();
