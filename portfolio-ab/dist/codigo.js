(() => {
  'use strict';
  const root = document.getElementById('codigo');
  const trigger = document.getElementById('abrir-codigo');
  const dismiss = document.getElementById('fechar-codigo');
  if (!root || !trigger || !dismiss || typeof root.showModal !== 'function') {
    if (trigger) trigger.hidden = true;
    return;
  }

  const $ = selector => root.querySelector(selector);

  const panel = $('.inner');
  const toolbar = document.createElement('div');
  toolbar.className = 'ab-lab-toolbar';
  const label = $('.ab-source-intro .label');
  if (label) toolbar.append(label);
  root.prepend(toolbar);
  toolbar.append(dismiss);
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', root.id);
  dismiss.autofocus = true;

  // Keep deep links addressable without moving the document to a hidden target.
  const route = '#' + root.id;
  let installed = false;
  function openLab() {
    if (root.open) return;
    root.showModal();
    panel.scrollTop = 0;
    if (!installed) {
      installReader();
      installed = true;
    }
  }
  function visitLab() {
    if (location.hash !== route) {
      window.history.pushState({ ...window.history.state, abLab: true }, '', route);
    }
    openLab();
  }
  function followHash() {
    if (location.hash === route) openLab();
    else if (root.open) root.close();
  }
  trigger.addEventListener('click', visitLab);
  dismiss.addEventListener('click', () => root.close());
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    if (event.target.closest('a')?.getAttribute('href') !== route) return;
    event.preventDefault();
    event.stopPropagation();
    visitLab();
  }, true);
  function outside(event) {
    const box = root.getBoundingClientRect();
    return event.target === root && (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom);
  }
  let outsideStart = false;
  root.addEventListener('pointerdown', event => { outsideStart = outside(event) });
  root.addEventListener('click', event => {
    if (outsideStart && outside(event)) root.close();
    outsideStart = false;
  });
  root.addEventListener('close', () => {
    if (root.open || location.hash !== route) return;
    if (window.history.state?.abLab) window.history.back();
    else window.history.replaceState(window.history.state, '', location.pathname + location.search);
  });
  window.addEventListener('popstate', followHash);
  window.addEventListener('hashchange', followHash);
  followHash();

  // Do not build the file tree, observe the editor or read source until the first visit.
  function installReader() {
    const tree = $('#ab-tree'), treeToggle = $('#ab-tree-toggle'), tabs = $('#ab-open');
    const viewer = $('#ab-source'), code = $('#ab-code'), status = $('#ab-file-info');
    const query = $('#ab-file-query'), results = $('#ab-results');
    const term = $('#ab-terminal'), termToggle = $('#ab-term-toggle'), cmd = $('#ab-cmd'), log = $('#ab-log');
    const map = $('.ab-map'), canvas = $('.ab-map canvas'), thumb = $('.ab-map i');
    const small = matchMedia('(max-width:700px)');
    const textNode = (tag, text, className) => {
      const el = document.createElement(tag);
      el.textContent = text;
      if (className) el.className = className;
      return el;
    };
    const setExpanded = (btn, el, visible) => {
      el.hidden = !visible;
      btn.setAttribute('aria-expanded', String(visible));
    };
    const wrap = textNode('button','');
    wrap.id = 'ab-wrap-lines';
    wrap.type = 'button';
    wrap.title = 'Quebrar linhas longas';
    wrap.setAttribute('aria-label',wrap.title);
    const wrapIcon = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const wrapPath = document.createElementNS(wrapIcon.namespaceURI,'path');
    wrapIcon.setAttribute('class','ico');
    wrapIcon.setAttribute('viewBox','0 0 20 20');
    wrapIcon.setAttribute('aria-hidden','true');
    wrapPath.setAttribute('d','M2 4h16M2 9h13a3 3 0 0 1 0 6h-4m2.5-2.5L11 15l2.5 2.5M2 15h5');
    wrapIcon.append(wrapPath);
    wrap.append(wrapIcon);
    status.after(wrap);
    let manualWrap;
    function updateWrap() {
      const enabled = manualWrap ?? (small.matches || lines.some(line => line.length > 450));
      wrap.setAttribute('aria-pressed',String(enabled));
      viewer.classList.toggle('ab-wrap',enabled);
      map.hidden = enabled;
    }
    wrap.onclick = () => {
      const y = viewer.getBoundingClientRect().top;
      const first = [...code.children].find(el => el.getBoundingClientRect().bottom >= y);
      manualWrap = !viewer.classList.contains('ab-wrap');
      updateWrap();
      if (first) viewer.scrollTop = Math.max(0,first.offsetTop - 16);
    };
    small.addEventListener('change',updateWrap);
    // Only files in this page's directory and the three public monograms are readable.
    const base = new URL('.', document.baseURI);
    const files = new Set(['index.html', 'decisoes.html', 'caderno.html']);
    document.querySelectorAll('script[src],link[rel="stylesheet"][href]').forEach(el => {
      const url = new URL(el.src || el.href, document.baseURI);
      const name = url.pathname.split('/').pop();
      if (/^[a-z0-9_.-]+\.(js|css)$/i.test(name) && new URL(name, base).href === url.origin + url.pathname) {
        files.add(name);
      }
    });
    const media = ['media/ab.svg','media/marca.svg','media/negativo.svg'];
    media.forEach(path => files.add(path));
    const paths = [...files], cache = new Map(), positions = new Map();
    const nav = new Map(), openTabs = new Map();
    const kinds = {js:['JS','JavaScript'],css:['#','CSS'],html:['<>','HTML'],svg:['◇','SVG']};
    const extension = file => file.split('.').pop();
    const initial = files.has('entrada.js') ? 'entrada.js' : 'index.html';
    let active = '', lines = [], fetching = false, request = 0;
    updateWrap();
    const fileLabel = (el, file, full = false) => {
      const ext = extension(file);
      const badge = textNode('span', kinds[ext][0], 'ab-format ab-' + ext);
      badge.setAttribute('aria-hidden', 'true');
      el.append(badge, full ? file : file.split('/').pop());
    };

    function group(parent, id, name, visible) {
      const toggle = textNode('button', name);
      const content = document.createElement('div');
      content.id = 'ab-' + id + '-list';
      toggle.id = 'ab-' + id + '-toggle';
      toggle.setAttribute('aria-controls', content.id);
      toggle.onclick = () => setExpanded(toggle, content, content.hidden);
      setExpanded(toggle, content, visible);
      parent.append(toggle, content);
      return content;
    }
    function addEntry(parent, file) {
      const btn = document.createElement('button');
      fileLabel(btn, file);
      btn.onclick = () => {
        if (small.matches) setExpanded(treeToggle, tree, false);
        openFile(file);
        if (small.matches) viewer.focus({preventScroll:true});
      };
      parent.append(btn);
      nav.set(file, btn);
    }
    const directory = group(tree, 'root', 'portfolio-ab', true);
    paths.filter(file => !file.includes('/')).forEach(file => addEntry(directory, file));
    const icons = group(directory, 'media', 'media', false);
    media.forEach(file => addEntry(icons, file));
    setExpanded(treeToggle, tree, !small.matches);
    small.addEventListener('change', () => setExpanded(treeToggle, tree, !small.matches));
    treeToggle.onclick = () => setExpanded(treeToggle, tree, tree.hidden);

    function ensureTab(file) {
      if (openTabs.has(file)) return;
      const button = document.createElement('button');
      button.id = 'ab-tab-' + paths.indexOf(file);
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', 'false');
      button.setAttribute('aria-controls', viewer.id);
      button.tabIndex = -1;
      fileLabel(button, file);
      button.onclick = () => openFile(file);
      tabs.append(button);
      openTabs.set(file, button);
    }
    [initial,'negocio.js','negocio.css','entrada.css'].filter(f => files.has(f)).forEach(ensureTab);
    tabs.onkeydown = e => {
      const list = [...openTabs.keys()];
      const i = list.indexOf(active);
      const to = {ArrowLeft:(i-1+list.length)%list.length,ArrowRight:(i+1)%list.length,Home:0,End:list.length-1}[e.key];
      if (typeof to !== 'number') return;
      e.preventDefault();
      const file = list[to];
      openFile(file);
      openTabs.get(file).focus({preventScroll:true});
    };

    // Source is inserted exclusively as text nodes. No template, script or SVG is executed.
    const tokens = {
      js: /(\/\/.*|\/\*.*?(?:\*\/|$))|((?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60))|(\b(?:class|function|export|import|async|await|const|let|var|new|try|catch|throw|finally|for|of|in|while|if|else|switch|case|return|break|continue|true|false|null|undefined|typeof|this)\b)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*(?=\s*\())/g,
      css: /(\/\*.*?(?:\*\/|$))|("[^"]*"|'[^']*')|(@[\w-]+|[\w-]+(?=\s*:))|(#[\da-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|em|rem|vh|vw|%|s|ms)?\b)|([.\w-]+(?=\())|([.#][\w-]+)/g,
      html: /(<!--.*?(?:-->|$))|("[^"]*"|'[^']*')|([\w:-]+(?==))|(\b\d+\b)|(&\w+;)|(<\/?[\w:-]+|\/?>)/g
    };
    const colors = ['ab-com','ab-val','ab-key','ab-num','ab-fn','ab-tag'];
    function renderSource(ext) {
      const pattern = tokens[ext] || tokens.html;
      const fragment = document.createDocumentFragment();
      lines.forEach((line, n) => {
        const el = textNode('span','','ab-line');
        el.dataset.line = String(n+1);
        let at = 0;
        if (line.length <= 1800) {
          for (const found of line.matchAll(pattern)) {
            if (found.index > at) el.append(line.slice(at, found.index));
            const category = found.slice(1).findIndex(v => v !== undefined);
            el.append(textNode('span',found[0],colors[category]));
            at = found.index + found[0].length;
          }
        }
        if (at < line.length) el.append(line.slice(at));
        fragment.append(el);
      });
      code.replaceChildren(fragment);
    }

    // The miniature is derived from the occupied columns in each source line.
    function syncMap() {
      if (!map.clientWidth || !lines.length) return;
      const h = map.clientHeight;
      const size = Math.max(12, h * viewer.clientHeight / viewer.scrollHeight);
      const fraction = viewer.scrollTop / Math.max(1, viewer.scrollHeight - viewer.clientHeight);
      thumb.style.height = size + 'px';
      thumb.style.transform = 'translateY(' + fraction*(h-size) + 'px)';
    }
    function paintMap() {
      if (!map.clientWidth) return;
      canvas.width = 100;
      canvas.height = map.clientHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx || !lines.length) return;
      const step = canvas.height / lines.length;
      lines.forEach((line,i) => {
        ctx.fillStyle = /\b(?:function|const|class)\b/.test(line) ? '#709bd7' : '#797f88';
        for (const part of line.slice(0,90).matchAll(/\S+/g)) {
          ctx.fillRect(5 + part.index, Math.floor(i*step), part[0].length, Math.max(1, Math.floor(step*.68)));
        }
      });
      syncMap();
    }
    function scrub(e) {
      const y = e.clientY - map.getBoundingClientRect().top;
      const scale = (y-thumb.offsetHeight/2) / Math.max(1,map.clientHeight-thumb.offsetHeight);
      viewer.scrollTop = scale*(viewer.scrollHeight-viewer.clientHeight);
    }
    map.onpointerdown = e => {
      if (e.button !== 0) return;
      map.setPointerCapture(e.pointerId);
      scrub(e);
    };
    map.onpointermove = e => { if (map.hasPointerCapture(e.pointerId)) scrub(e) };
    viewer.addEventListener('scroll', syncMap, {passive:true});
    if ('ResizeObserver' in window) new ResizeObserver(paintMap).observe(map);
    else window.addEventListener('resize', paintMap);
    document.fonts.ready.then(syncMap);

    function read(file) {
      if (!files.has(file)) return Promise.reject(new Error('Arquivo desconhecido'));
      if (!cache.has(file)) {
        const url = new URL(file === 'index.html' ? './' : file, base);
        const promise = fetch(url, {mode:'same-origin',redirect:'error'}).then(async response => {
          if (!response.ok) throw new Error('Falha de leitura');
          const source = await response.text();
          if (extension(file) !== 'html' && /^\s*<(?:!doctype html|html)/i.test(source)) throw new Error('Arquivo ausente');
          return source.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
        }).catch(err => { cache.delete(file); throw err });
        cache.set(file,promise);
      }
      return cache.get(file);
    }
    async function openFile(file) {
      if (!files.has(file)) return;
      if (file === active && (fetching || lines.length)) return;
      if (active && lines.length) positions.set(active,[viewer.scrollLeft,viewer.scrollTop]);
      const current = ++request;
      active = file;
      fetching = true;
      lines = [];
      ensureTab(file);
      for (const [name,btn] of openTabs) {
        btn.setAttribute('aria-selected', String(name === file));
        btn.tabIndex = name === file ? 0 : -1;
      }
      for (const [name,btn] of nav) btn.setAttribute('aria-current', String(name === file));
      if (media.includes(file)) setExpanded($('#ab-media-toggle'),icons,true);
      const tab = openTabs.get(file);
      const offset = tab.getBoundingClientRect().left - tabs.getBoundingClientRect().left;
      if (offset < 0) tabs.scrollLeft += offset;
      else if (offset + tab.offsetWidth > tabs.clientWidth) tabs.scrollLeft += offset + tab.offsetWidth - tabs.clientWidth;
      viewer.setAttribute('aria-labelledby',tab.id);
      viewer.setAttribute('aria-busy','true');
      status.textContent = 'Lendo arquivo…';
      code.textContent = '';
      paintMap();
      try {
        const source = await read(file);
        if (current !== request) return;
        lines = source;
        updateWrap();
        const ext = extension(file);
        renderSource(ext);
        viewer.scrollTo(...(positions.get(file) || [0,0]));
        status.textContent = kinds[ext][1] + ' · ' + lines.length + (lines.length===1 ? ' linha' : ' linhas');
        paintMap();
      } catch {
        if (current !== request) return;
        status.textContent = 'Leitura indisponível';
        const retry = textNode('button','  Tentar novamente');
        retry.onclick = () => openFile(file);
        code.replaceChildren('  Não foi possível ler ' + file + '.\n',retry);
      } finally {
        if (current === request) {
          fetching = false;
          viewer.setAttribute('aria-busy','false');
        }
      }
    }
    function bringIntoView(target) {
      const viewport = panel.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      if (rect.top >= viewport.top && rect.bottom <= viewport.bottom) return;
      panel.scrollTop += rect.top - viewport.top - Math.max(0, (panel.clientHeight - rect.height) / 2);
    }
    openFile(initial);
    let filtered = [], cursor = 0;
    root.querySelectorAll('[data-arquivo]').forEach(b=>b.addEventListener('click',async()=>{
      await openFile(b.dataset.arquivo);
      if (!root.open || active !== b.dataset.arquivo) return;
      bringIntoView($('.ab-ide'));
      viewer.focus({preventScroll:true});
    }));
    function hideResults() {
      results.hidden = true;
      query.value = '';
      query.setAttribute('aria-expanded','false');
      query.removeAttribute('aria-activedescendant');
    }
    function highlight(index) {
      if (!filtered.length) return;
      cursor = (index+filtered.length) % filtered.length;
      const row = results.children[cursor];
      for (const item of results.children) item.setAttribute('aria-selected',String(item===row));
      query.setAttribute('aria-activedescendant',row.id);
      const y = row.offsetTop;
      if (y < results.scrollTop) results.scrollTop = y;
      if (y + row.offsetHeight > results.scrollTop + results.clientHeight) results.scrollTop = y + row.offsetHeight - results.clientHeight;
    }
    function choose(file) {
      hideResults();
      openFile(file);
      viewer.focus({preventScroll:true});
    }
    function showResults() {
      if (small.matches) setExpanded(treeToggle,tree,false);
      const needle = query.value.trim().toLowerCase();
      filtered = paths.filter(file => file.toLowerCase().includes(needle));
      query.setAttribute('aria-expanded','true');
      query.removeAttribute('aria-activedescendant');
      results.replaceChildren();
      results.hidden = false;
      filtered.forEach((file,i) => {
        const el = document.createElement('div');
        el.setAttribute('role','option');
        el.id = 'ab-found-' + i;
        fileLabel(el,file,true);
        el.onpointerdown = e => { if (e.pointerType === 'mouse') e.preventDefault() };
        el.onpointermove = e => { if (e.pointerType === 'mouse' && i !== cursor) highlight(i) };
        el.onclick = () => choose(file);
        results.append(el);
      });
      if (!filtered.length) results.append(textNode('div','Nenhum arquivo encontrado.'));
      highlight(0);
    }
    query.onfocus = showResults;
    query.onclick = () => { if (results.hidden) showResults() };
    query.oninput = showResults;
    query.onkeydown = e => {
      if (e.key === 'Tab') { hideResults(); return }
      if (e.key === 'Escape' && !results.hidden) {
        e.preventDefault();
        e.stopPropagation();
        hideResults();
        return;
      }
      if (!['ArrowDown','ArrowUp','Enter'].includes(e.key) || e.isComposing) return;
      e.preventDefault();
      if (results.hidden) showResults();
      if (e.key === 'Enter') { if (filtered.length) choose(filtered[cursor]); return }
      highlight(cursor + (e.key === 'ArrowUp' ? -1 : 1));
    };
    function closeOutside(e) {
      if (!results.hidden && !e.target.closest('.ab-locator')) hideResults();
      if (!tree.hidden && small.matches && !tree.contains(e.target) && !treeToggle.contains(e.target)) setExpanded(treeToggle,tree,false);
    }
    root.addEventListener('pointerdown',closeOutside);
    root.addEventListener('focusin',closeOutside);
    root.addEventListener('close', () => {
      hideResults();
      if (small.matches) setExpanded(treeToggle,tree,false);
    });

    // This command interpreter is a fixed set of local read operations.
    const commands = [];
    let past = 0, previousFind = '', previousLine = -1;
    function print(message,echo=false) {
      log.append(textNode('div',message,echo?'ab-echo':''));
      while (log.childElementCount > 40) log.firstElementChild.remove();
      log.scrollTop = log.scrollHeight;
      bringIntoView(term);
    }
    function find(needle) {
      if (!needle) { print('Uso: find texto'); return }
      if (!lines.length) { print('Abra um arquivo antes de buscar.'); return }
      const key = needle.toLowerCase(), matches = [];
      lines.forEach((line,i) => { if (line.toLowerCase().includes(key)) matches.push(i) });
      code.querySelector('.ab-match')?.classList.remove('ab-match');
      if (!matches.length) { print('Nenhuma ocorrência em ' + active + '.'); return }
      const id = active + '/' + key;
      if (id !== previousFind) previousLine = -1;
      previousFind = id;
      const found = matches.find(n => n > previousLine) ?? matches[0];
      previousLine = found;
      const line = code.children[found];
      line.classList.add('ab-match');
      let column = lines[found].toLowerCase().indexOf(key);
      const walker = document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (column >= node.length) { column -= node.length; continue }
        const range = document.createRange();
        range.setStart(node,column);
        range.setEnd(node,column+1);
        const rect = range.getBoundingClientRect(), frame = viewer.getBoundingClientRect();
        viewer.scrollTop += rect.top - frame.top - viewer.clientHeight*.32;
        viewer.scrollLeft += rect.left - frame.left - viewer.clientWidth*.33;
        break;
      }
      print(active + ' · linha ' + (found+1) + ' · ' + (matches.indexOf(found)+1) + '/' + matches.length);
    }
    function run(raw) {
      const input = raw.trim();
      if (!input) return;
      const [verb,...parts] = input.split(/\s+/);
      const arg = parts.join(' ');
      if (commands.at(-1) !== input) commands.push(input);
      if (commands.length>40) commands.shift();
      past = commands.length;
      print('~/ab ❯ ' + input,true);
      switch (verb) {
        case 'ls': print(paths.join('   ')); break;
        case 'cat':
          if (!files.has(arg)) print('Escolha um arquivo da lista de ls.');
          else { openFile(arg); print('No leitor — ' + arg) }
          break;
        case 'find': find(arg); break;
        case 'clear': log.replaceChildren(); break;
        case 'help':
          print('ls            lista os arquivos\ncat nome      abre o arquivo no leitor\nfind texto    procura no arquivo atual. Repita para avançar.\nclear         limpa este painel');
          break;
        default: print('Comando indisponível. Digite help para ver as opções.');
      }
    }
    $('#ab-command').onsubmit = e => { e.preventDefault(); run(cmd.value); cmd.value = '' };
    $('#ab-shortcuts').onclick = e => { if (e.target.tagName==='BUTTON') run(e.target.textContent) };
    cmd.onkeydown = e => {
      if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      past = Math.max(0,Math.min(commands.length,past + (e.key === 'ArrowUp' ? -1 : 1)));
      cmd.value = commands[past] || '';
    };
    function toggleTerminal(shortcut) {
      const show = term.hidden;
      setExpanded(termToggle,term,show);
      if (shortcut) (show ? cmd : termToggle).focus({preventScroll:true});
    }
    setExpanded(termToggle,term,false);
    termToggle.onclick = () => {
      toggleTerminal(false);
      if (!term.hidden) bringIntoView(term);
    };
    root.addEventListener('keydown',e => {
      if (e.key==='/' && e.target.tagName==='INPUT') e.stopPropagation();
      if (e.key==='Escape') {
        e.stopPropagation();
        if (!tree.hidden && small.matches) {
          e.preventDefault();
          setExpanded(treeToggle,tree,false);
          treeToggle.focus({preventScroll:true});
        }
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.isComposing || e.defaultPrevented || e.repeat) return;
      const key = e.key.toLowerCase();
      if (!['k','j'].includes(key) || !root.open) return;
      e.preventDefault();
      if (key==='k') {
        query.focus({preventScroll:true});
        if (results.hidden) showResults();
        query.select();
        bringIntoView($('.ab-tools'));
      } else {
        toggleTerminal(true);
        bringIntoView(term.hidden ? termToggle : term);
      }
    });
  }
})();
