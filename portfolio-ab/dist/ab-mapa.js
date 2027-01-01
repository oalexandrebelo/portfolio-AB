/* Visão da janela em escala. A medição dos textos só ocorre quando o
   conteúdo entra em cena ou sua geometria muda. Nenhuma captura é enviada. */
(() => {
  'use strict';
  const button = document.querySelector('.mini');
  const menu = document.querySelector('#mapa');
  const canvas = button?.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx || !menu) return;
  const desktop = matchMedia('(min-width:761px)');
  const links = [...menu.querySelectorAll('a[href^="#"]')];
  const anchors = links.map(link => document.getElementById(link.hash.slice(1)));
  const pin = document.querySelector('.pin');
  const intro = pin.querySelector('.intro');
  const select = pin.querySelector('.selection');
  const art = pin.querySelector('.universe');
  const mark = art.querySelector('.signature'), figure = art.querySelector('.neural');
  const width = canvas.width, height = canvas.height;
  const dark = '#15171e', paper = '#d5d6d8', blue = '#619aff';
  const layers = [...document.querySelectorAll('main > section,footer#contato')].map(root => ({
    root, floating: root.querySelector('.cap-art,.fixfaq'), boxes:null
  }));
  const areas = '.receipt,.preview,.screen,.ticket,.ab-ide,.ab-tools,#ab-tree,#ab-terminal,.gh-grid,.gh-projects button,.foot-paper,.btn,.controls,.display-mode,.finder,.filters,.barcode,.cap-legend,.footnav a,#briefing div';
  const texts = 'h1,h2,h3,p,blockquote,summary,.stepcount,.offername,.offerbody li,.receipt li,.rec-end,.rec-head,#briefing label,.reach>a:first-child';
  const thumbs = new WeakMap();
  const lines = document.createRange();
  let index = 0, progress = 0, raf = 0, geometryDirty = true;
  let positions = [], scaleX, scaleY, pageTop, viewport;
  const isDark = node => {
    const match = getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
    return match && match[3] !== '0' && Number(match[1]) < 128;
  };
  function imageFor(img) {
    if (!img?.naturalWidth || !img.naturalHeight) return null;
    const known = thumbs.get(img);
    if (known?.url === img.currentSrc) return known.thumb;
    const thumb = document.createElement('canvas');
    thumb.width = 90; thumb.height = 50;
    const brush = thumb.getContext('2d');
    brush.fillStyle = '#4f5360';
    brush.fillRect(0,0,90,50);
    brush.globalAlpha = .65;
    brush.filter = 'grayscale(1)';
    const ratio = Math.max(90 / img.naturalWidth, 50 / img.naturalHeight);
    const w = img.naturalWidth * ratio, h = img.naturalHeight * ratio;
    brush.drawImage(img, (90 - w) / 2, (50 - h) * .3, w, h);
    thumbs.set(img, {url:img.currentSrc,thumb});
    return thumb;
  }
  function measure(root, floating, base, black) {
    const boxes = [];
    for (const el of root.querySelectorAll(areas + ',' + texts)) {
      if (floating?.contains(el) || el.closest('[hidden]')) continue;
      if (el.matches(areas)) {
        const r = el.getBoundingClientRect();
        if (!r.height || !r.width) continue;
        let color = black && !el.closest('.foot-paper') ? '#606673' : '#777e8c';
        if(el.matches('.foot-paper')) color=paper;
        else if (el.matches('.ticket,.ab-ide,.screen,.barcode')) color = '#272a31';
        else if (el.matches('.receipt')) color = '#fff';
        else if (el.matches('.ab-tools,#ab-tree,#ab-terminal,.gh-grid')) color = '#454d60';
        else if (el.matches('[aria-pressed=true],.btn.solid')) color = '#2466f6';
        boxes.push({x:r.left,y:r.top-base,w:r.width,h:r.height,color,
          img:el.matches('.preview') ? el.querySelector('img') : null});
      } else {
        const strong = el.matches('h1,h2,h3,.stepcount,.offername');
        const inverse = !!el.closest('.ticket') || (black&&!el.closest('.foot-paper'));
        const color = el.matches('.stepcount,.now,.current h3') ? '#3578ff'
          : inverse ? (strong ? '#f8f9fc' : '#a8adb7') : (strong ? '#141822' : '#565b66');
        lines.selectNodeContents(el);
        for (const r of lines.getClientRects()) {
          if (r.width < 2 || r.height < 3) continue;
          boxes.push({x:r.left,y:r.top-base+r.height*.22,w:r.width,h:r.height*.54,color});
        }
      }
    }
    return boxes;
  }
  function rect(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x*scaleX,y*scaleY,w*scaleX,Math.max(.85,h*scaleY));
  }
  function drawBoxes(boxes,top) {
    for (const box of boxes) {
      const y = box.y + top;
      if (y >= viewport || y + box.h <= 0) continue;
      const img = imageFor(box.img);
      if (img) ctx.drawImage(img,box.x*scaleX,y*scaleY,box.w*scaleX,box.h*scaleY);
      else rect(box.x,y,box.w,box.h,box.color);
    }
  }
  function refreshGeometry() {
    viewport = innerHeight;
    scaleX = width / document.documentElement.clientWidth;
    scaleY = height / viewport;
    positions = anchors.map(el => el ? el.getBoundingClientRect().top + pageTop : 0);
    positions.push(document.documentElement.scrollHeight);
    for (const layer of layers) {
      const r = layer.root.getBoundingClientRect();
      layer.top = pageTop + r.top;
      layer.end = pageTop + r.bottom;
      layer.black = isDark(layer.root);
      layer.boxes = null;
    }
    geometryDirty = false;
  }
  function opening() {
    const r = intro.getBoundingClientRect();
    if (r.bottom > 0 && r.top < viewport) {
      const a = art.getBoundingClientRect();
      rect(a.left,a.top,a.width,a.height,dark);
      if (!intro.inert) drawBoxes(measure(intro,null,0,false),0);
      for (const layer of [mark,figure]) {
        if (!layer) continue;
        const img = layer === mark ? mark : layer.querySelector('img');
        const opacity = Number(layer.style.opacity || (layer === mark ? 1 : 0));
        if (!img?.naturalWidth || opacity < .05) continue;
        const b = layer.getBoundingClientRect();
        ctx.globalAlpha = opacity;
        ctx.drawImage(img,b.x*scaleX,b.y*scaleY,b.width*scaleX,b.height*scaleY);
        ctx.globalAlpha = 1;
      }
    }
    const s = select.getBoundingClientRect();
    if (s.bottom <= 0 || s.top >= viewport || select.style.opacity === '0') return;
    ctx.save();
    const circle = select.style.clipPath.match(/circle\(([.\d]+)px/);
    if (circle) {
      ctx.beginPath();
      ctx.ellipse(width/2,(s.top+s.height/2)*scaleY,Number(circle[1])*scaleX,Number(circle[1])*scaleY,0,0,Math.PI*2);
      ctx.clip();
    }
    rect(s.left,s.top,s.width,s.height,paper);
    if (!select.inert) drawBoxes(measure(select,null,0,false),0);
    ctx.restore();
  }
  const occupied = [...document.querySelectorAll('.gallerybar .display-mode,#projetos .finder,.controls, .ab-tools,.gh-heading a,.case-lici,.endhead .local')];
  function paint() {
    raf = 0;
    if (!desktop.matches || document.hidden) return;
    pageTop = scrollY;
    const keepClear = menu.hidden && occupied.some(el=>{
      const rect=el.getBoundingClientRect();
      return rect.right>document.documentElement.clientWidth-135&&rect.top<85&&rect.bottom>8;
    });
    if (button.classList.contains('clear-area')!==keepClear)button.classList.toggle('clear-area',keepClear);
    if (geometryDirty) refreshGeometry();
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,width,height);
    if (pageTop < (layers[0]?.top ?? 0)) opening();
    for (const layer of layers) {
      if (layer.end <= pageTop || layer.top >= pageTop + viewport) continue;
      const y = layer.top - pageTop;
      rect(0,y,document.documentElement.clientWidth,layer.end-layer.top,layer.black ? dark : paper);
      if (!layer.boxes) layer.boxes = measure(layer.root,layer.floating,y,layer.black);
      drawBoxes(layer.boxes,y);
      const sticky = layer.floating;
      if (sticky) {
        drawBoxes(measure(sticky,null,0,layer.black),0);
        const diagram = sticky.querySelector('canvas');
        if (diagram?.width && diagram.height) {
          const r = diagram.getBoundingClientRect();
          const size = Math.min(r.width,r.height);
          ctx.drawImage(diagram,(r.x+(r.width-size)/2)*scaleX,(r.y+(r.height-size)/2)*scaleY,size*scaleX,size*scaleY);
        }
      }
    }
    ctx.fillStyle = '#444a58';
    ctx.fillRect(0,height-4,width,4);
    ctx.fillStyle = blue;
    ctx.fillRect(0,height-4,Math.max(2,width*progress),4);
    if (!menu.hidden) {
      const cursor = Math.max(0,(pageTop + viewport*.3));
      links.forEach((link,i) => {
        const section = Math.max(1,positions[i+1]-positions[i]);
        const done = progress >= .999 || i < index ? 1 : i > index ? 0
          : Math.max(0,Math.min(1,(cursor-positions[i])/section));
        const value = done.toFixed(3);
        if (link.style.getPropertyValue('--lido') !== value) link.style.setProperty('--lido',value);
      });
    }
  }
  function request() {
    if (desktop.matches && !raf) raf = requestAnimationFrame(paint);
  }
  function invalidate() { geometryDirty = true; request(); }
  window.abMini = (idx,pct) => {
    index = idx;
    progress = Math.max(0,Math.min(1,pct));
    request();
  };
  const size = new ResizeObserver(invalidate);
  size.observe(pin);
  const changes = new MutationObserver(invalidate);
  for (const layer of layers) {
    size.observe(layer.root);
    changes.observe(layer.root,{subtree:true,attributes:true,attributeFilter:['hidden','open','aria-pressed']});
  }
  const trigger = document.querySelector('#accelerate');
  if (trigger) {
    let later;
    new MutationObserver(() => {
      clearTimeout(later);
      request();
      later = setTimeout(request, 800);
    }).observe(trigger,{attributes:true,attributeFilter:['aria-pressed']});
  }
  new MutationObserver(request).observe(menu,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('load',event => {
    if (event.target instanceof HTMLImageElement) request();
  },true);
  document.addEventListener('ab:scene',request);
  document.addEventListener('visibilitychange',request);
  window.addEventListener('resize',invalidate);
  window.addEventListener('pageshow',invalidate);
  desktop.addEventListener('change',invalidate);
  document.fonts.ready.then(invalidate);
  request();
})();
