import {articlePath, brazilDate, documentText, issue, publication, readTags, renderMarkdown, slugify, validSlug} from './gestao-core.mjs';

const $ = id => document.getElementById(id);
const keys = ['title','description','slug','published_at','tags','content'];
const prefix='ab.editor.v1:';
const byTime = (a,b)=>b.savedAt-a.savedAt;
const makeId = ()=>crypto.randomUUID();
const same = (a,b)=>a && b && documentText(a)===documentText(b);
const date = value => value ? value.split('-').reverse().join('/') : '';
const blank = ()=>({slug:'',title:'',description:'',tags:[],published_at:brazilDate(),content:''});
const readArticle = ()=>({
  title:$('title').value.trim(), description:$('description').value.trim(),
  slug:$('slug').value.trim(), published_at:$('published_at').value,
  tags:readTags($('tags').value), content:$('content').value
});
const canRead = d=>d && typeof d.id==='string' && d.article && keys.every(k=>k==='tags'
  ? Array.isArray(d.article.tags)&&d.article.tags.every(t=>typeof t==='string')
  : typeof d.article[k]==='string') && Number.isFinite(d.savedAt);
let catalog=[],draft={},posted=false,slugLocked=false,modified=false,preview=false;
let saveTimer, listTimer, openEpoch=0, listEpoch=0;
const query = new URLSearchParams(location.search);
const mobile = matchMedia('(max-width:860px)');

function notice(message='') {
  $('warning').hidden=!message;
  $('warning').textContent=message;
}
function problem(message,key) {
  notice(message);
  if(key) {
    setPreview(false);
    if (['slug','tags','published_at'].includes(key)) $('meta').open=true;
    $(key).focus({preventScroll:true});
  }
  $('warning').scrollIntoView({block:'center'});
}
function listLocal() {
  const items=[];
  try {
    for(let i=0;i<localStorage.length;i++) {
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix)) continue;
      try {
        const d=JSON.parse(localStorage.getItem(key));
        if (canRead(d) && key===prefix+d.id) items.push(d);
      } catch { /* Um rascunho ilegível não deve esconder os demais. */ }
    }
  } catch { notice('Armazenamento local indisponível. Use Baixar JSON para guardar uma cópia.'); }
  return items.sort(byTime);
}
function storageIssue() {
  $('sync').textContent='Falha ao salvar';
  notice('Não consegui salvar neste navegador. Baixe o JSON para preservar o texto antes de trocar de artigo.');
}
function save(force=false) {
  clearTimeout(saveTimer);
  if (!modified && !force) return true;
  const article=readArticle();
  if (!modified && !draft.savedAt && same(article,draft.base)) {
    $('sync').textContent='Sem alterações';
    return true;
  }
  try {
    if (draft.savedAt) {
      const concurrent=JSON.parse(localStorage.getItem(prefix+draft.id));
      if (!concurrent || concurrent.rev!==draft.rev) {
        draft.id=makeId();
        notice('O rascunho mudou em outra aba. Mantive sua versão em uma cópia separada.');
      }
    }
    const next={...draft,article,rev:makeId(),savedAt:Date.now()};
    localStorage.setItem(prefix+next.id,JSON.stringify(next));
    draft=next;
    modified=false;
    $('sync').textContent='Salvo neste navegador';
    $('kind').textContent='Rascunho local';
    $('discard').hidden=false;
    drawLibrary();
    return true;
  } catch { storageIssue(); return false; }
}
function resize(target) {
  if (CSS.supports('field-sizing','content')) return;
  // Ao recalcular um texto longo, mantenha a altura do documento até concluir a medição.
  document.body.style.minHeight=document.body.scrollHeight+'px';
  target.style.height='auto';
  target.style.height=(target.scrollHeight+2)+'px';
  document.body.style.removeProperty('min-height');
}
function layout() {
  if (preview) return;
  for(const id of ['title','description','content']) resize($(id));
}
function count() {
  const words=($('content').value.match(/\S+/g)||[]).length;
  const result=words.toLocaleString('pt-BR')+(words===1?' palavra':' palavras')+' · '+Math.ceil(words/200)+' min';
  $('stats').textContent=result;
  return result;
}
function showRoute() {
  const slug=$('slug').value.trim();
  const path=articlePath(slug);
  const live=path && catalog.some(item=>item.slug===slug);
  const link=$('routePath');
  $('articleRoute').hidden=!path;
  $('routeStatus').textContent=live?(posted?'Versão publicada':'Endereço já em uso'):'Após a publicação';
  link.textContent=path;
  if (live) link.setAttribute('href',path);
  else link.removeAttribute('href');
}
function setPreview(show) {
  const changed=preview!==show;
  preview=show;
  $('editor').hidden=show;
  $('preview').hidden=!show;
  $('read').setAttribute('aria-pressed',String(show));
  $('write').setAttribute('aria-pressed',String(!show));
  if (show) {
    const article=readArticle();
    $('previewTitle').textContent=article.title||'Sem título';
    $('previewDescription').textContent=article.description;
    $('previewMeta').textContent=[date(article.published_at),count()].filter(Boolean).join('  ·  ');
    $('previewTags').textContent=article.tags.map(t=>'#'+t).join('   ');
    $('previewBody').innerHTML=renderMarkdown(article.content);
    for (const link of $('previewBody').querySelectorAll('a')) {
      link.target='_blank';
      link.rel='noopener noreferrer';
    }
  } else layout();
  if(changed) window.scrollTo(0,0);
}
function showLibrary(open) {
  open=mobile.matches && open;
  document.body.classList.toggle('open',open);
  $('openLib').setAttribute('aria-expanded',String(open));
  $('workspace').inert=open;
  $('backdrop').hidden=!open;
  if(open) $('closeLib').focus();
  else if (mobile.matches) $('openLib').focus({preventScroll:true});
}
function openArticle(article=blank(),base=null,local=null) {
  if(!save()) return false;
  openEpoch++;
  clearTimeout(saveTimer);
  draft=local||{id:makeId(),base,article,savedAt:0};
  modified=false;
  posted=!!draft.base;
  slugLocked=posted || article.slug!==slugify(article.title);
  notice();
  for (const k of keys) $(k).value=k==='tags'?article.tags.join(', '):article[k];
  $('slug').readOnly=posted;
  $('slug').title=posted?'Para usar outro endereço, duplique o artigo.':'';
  $('kind').textContent=local?'Rascunho local':posted?'Publicado':'Novo artigo';
  $('sync').textContent=local?'Salvo neste navegador':posted?'Sem alterações':'Salvamento local automático';
  $('discard').hidden=!local;
  $('prepare').disabled=false;
  $('meta').open=!article.content;
  setPreview(false);
  count();
  drawLibrary();
  showLibrary(false);
  window.scrollTo(0,0);
  return true;
}
function edit() {
  modified=true;
  clearTimeout(saveTimer);
  $('sync').textContent='Salvando…';
  $('kind').textContent='Em edição';
  saveTimer=setTimeout(()=>save(),440);
}
function entry(article,caption,active,click) {
  const button=document.createElement('button');
  const small=document.createElement('small');
  button.type='button';
  button.className='entry';
  button.textContent=article.title||'Sem título';
  button.setAttribute('aria-current',String(active));
  small.textContent=caption;
  button.append(small);
  button.addEventListener('click',click);
  return button;
}
function drawLibrary() {
  showRoute();
  const items=listLocal();
  $('countDraft').textContent='('+items.length+')';
  $('drafts').replaceChildren();
  if(!items.length) $('drafts').textContent='Os textos em edição ficam aqui.';
  for(const d of items) {
    const label=new Date(d.savedAt).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
    $('drafts').append(entry(d.article,label,d.id===draft.id,()=>{
      if (d.id===draft.id && modified) { save(); showLibrary(false); return; }
      const fresh=listLocal().find(v=>v.id===d.id);
      if(fresh) openArticle(fresh.article,fresh.base,fresh);
      else drawLibrary();
    }));
  }
  $('countLive').textContent='('+catalog.length+')';
  $('published').replaceChildren();
  if (!catalog.length) $('published').textContent=$('published').getAttribute('aria-busy')==='true'?'Carregando…':'Nenhum artigo disponível. Use ↻ para atualizar.';
  for(const post of catalog) {
    $('published').append(entry(post,date(post.published_at),!draft.savedAt&&draft.base?.slug===post.slug,()=>openArticle(post,post)));
  }
}
async function fetchList() {
  const response=await fetch('/blog/artigos.json',{cache:'no-store',signal:AbortSignal.timeout(9000)});
  if(!response.ok) throw Error('Falha ao carregar a lista de artigos.');
  const data=await response.json();
  if (!Array.isArray(data)||data.some(a=>issue(a))) throw Error('A lista de artigos está incompleta.');
  return data;
}
async function refresh(initial=false) {
  const seq=++listEpoch;
  const current=openEpoch;
  $('published').setAttribute('aria-busy','true');
  $('refresh').disabled=true;
  try {
    const data=await fetchList();
    if(seq!==listEpoch) return;
    catalog=data;
    if(initial && current===openEpoch && !modified && !draft.savedAt && query.has('artigo')) {
      const article=catalog.find(a=>a.slug===query.get('artigo'));
      if(article) openArticle(article,article);
    }
  } catch {
    if(seq===listEpoch) notice('Não consegui consultar os textos publicados. Continue o rascunho local e atualize a lista antes de publicar.');
  } finally {
    if(seq===listEpoch) {
      $('published').setAttribute('aria-busy','false');
      $('refresh').disabled=false;
      drawLibrary();
    }
  }
}
function format(action) {
  const field=$('content');
  let a=field.selectionStart,b=field.selectionEnd;
  const full=field.value;
  const blocks={heading:'## ',bullets:'- ',quote:'> '};
  const marks={bold:'**',italic:'*',code:'`',link:'['};
  let text,start,end;
  if (blocks[action]) {
    a=full.lastIndexOf('\n',Math.max(-1,a-1))+1;
    if (field.selectionStart===0) a=0;
    if (b>a && full[b-1]==='\n') b--;
    const tail=full.indexOf('\n',b);
    b=tail===-1?full.length:tail;
    const lines=full.slice(a,b).split('\n');
    const prefix=blocks[action];
    const clear=lines.every(line=>line.startsWith(prefix));
    text=lines.map(l=>clear?l.slice(prefix.length):prefix+l).join('\n');
    start=b===a?a+text.length:a;
    end=a+text.length;
  } else {
    const mark=marks[action];
    const selected=full.slice(a,b)||(action==='link'?'texto do link':'texto');
    text=mark+selected+(action==='link'?'](https://)':mark);
    start=a+mark.length;
    end=start+selected.length;
    if(action==='link'&&b>a) { start=end+2; end=start+8; }
  }
  if(full.length-(b-a)+text.length>field.maxLength) return problem('O texto já atingiu o limite do editor.','content');
  field.focus({preventScroll:true});
  field.setRangeText(text,a,b,'end');
  field.setSelectionRange(start,end);
  field.dispatchEvent(new Event('input',{bubbles:true}));
}
function download() {
  const article=readArticle();
  const url=URL.createObjectURL(new Blob([documentText(article)],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;
  a.download=(validSlug(article.slug)?article.slug:'rascunho')+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function importFile() {
  const file=$('inputFile').files[0];
  $('inputFile').value='';
  if(!file) return;
  try {
    if(file.size>1500000) throw Error();
    const incoming=JSON.parse(await file.text());
    const candidate={id:'import',savedAt:0,article:incoming};
    if(!canRead(candidate)||incoming.tags.join(', ').length>500||incoming.tags.some(t=>t.includes(','))||
      keys.some(k=>k!=='tags'&&$(k).maxLength>0&&incoming[k].length>$(k).maxLength)) throw Error();
    const article=JSON.parse(documentText(incoming));
    const existing=catalog.find(a=>a.slug===article.slug);
    if(openArticle(article,existing||null)) {
      edit();
      save();
      if(existing) notice('Este endereço já existe. Confira o texto antes de enviar uma atualização ou duplique para criar outro artigo.');
    }
  } catch {
    showLibrary(false);
    problem('Selecione um arquivo JSON compatível com o Caderno AB, de até 1,5 MB.');
  }
}
async function prepare() {
  const article=readArticle();
  const error=issue(article);
  if(error) return problem(error[1],error[0]);
  const saved=save();
  const epoch=openEpoch;
  const base=draft.base;
  $('prepare').disabled=true;
  try {
    const latest=await fetchList();
    if(epoch!==openEpoch) return;
    if(!same(article,readArticle())) return problem('O texto mudou durante a conferência. Revise e tente novamente.');
    catalog=latest;
    drawLibrary();
    const existing=catalog.find(a=>a.slug===article.slug);
    if (base && (!same(existing,base) || base.slug!==article.slug))
      return problem('A versão publicada mudou. Seu rascunho está preservado. Baixe uma cópia e compare com a versão atual antes de continuar.');
    if (!base && existing) return problem('Já existe um artigo neste endereço. Escolha outro para criar um texto novo.','slug');
    if (same(article,existing)) return problem('Este artigo já está publicado com o mesmo conteúdo.');
    const transfer=publication(article,!!existing);
    $('json').value=transfer.body;
    $('filePath').textContent=transfer.path;
    $('publishTitle').textContent=existing?'Preparar atualização':'Preparar publicação';
    $('howToPaste').textContent=existing?'Selecione todo o conteúdo do arquivo e substitua pela cópia.':transfer.prefill?
      'Confira o texto sugerido no endereço. Se o arquivo vier vazio, cole a cópia.':'Cole o conteúdo no novo arquivo.';
    $('go').href=transfer.href;
    $('manual').open=false;
    $('copyState').textContent=saved?'':'Falha ao salvar neste navegador. Guarde uma cópia do JSON.';
    if (saved) notice();
    $('publishDialog').showModal();
  } catch {
    problem('Não consegui conferir a última versão no blog. Baixe o JSON e tente de novo quando a conexão voltar.');
  } finally { if(epoch===openEpoch) $('prepare').disabled=false; }
}

$('editor').addEventListener('input',e=>{
  const input=e.target;
  if(!keys.includes(input.id)) return;
  if (input.id==='slug') slugLocked=!!input.value;
  if (input.id==='title' && !slugLocked) $('slug').value=slugify(input.value);
  if (input.id==='slug'||input.id==='title') showRoute();
  if(input.tagName==='TEXTAREA') resize(input);
  if(input.id==='content') count();
  edit();
});
$('meta').addEventListener('toggle',layout);
$('write').onclick=()=>setPreview(false);
$('read').onclick=()=>setPreview(true);
$('prepare').onclick=prepare;
$('copy').onclick=async()=>{
  try {
    await navigator.clipboard.writeText($('json').value);
    $('copyState').textContent='Copiado. Agora abra o GitHub.';
  } catch {
    $('manual').open=true;
    $('json').focus();
    $('json').select();
    $('copyState').textContent='Selecione Copiar no seu dispositivo ou pressione Ctrl ou ⌘ + C.';
  }
};
$('publishDialog').onclose=()=>{ $('go').removeAttribute('href'); $('json').value=''; };
$('save').onclick=()=>save(true);
$('create').onclick=()=>{if(openArticle()) $('title').focus()};
$('refresh').onclick=()=>refresh();
$('duplicate').onclick=()=>{
  const a=readArticle();
  a.title=a.title.slice(0,141)+' (cópia)';
  a.slug=slugify(a.title);
  a.published_at=brazilDate();
  if(openArticle(a)) {
    edit();save();
    $('title').focus();
    $('title').select();
  }
};
$('download').onclick=download;
$('import').onclick=()=>$('inputFile').click();
$('inputFile').onchange=importFile;
$('discard').onclick=()=>{
  if (!save()) return;
  $('discardBody').textContent='O rascunho “'+(draft.article.title||'Sem título')+'” será removido deste navegador. O blog publicado permanece igual.';
  $('deleteDialog').showModal();
};
$('deleteDraft').onclick=()=>{
  $('deleteDialog').close();
  try {
    const data=JSON.parse(localStorage.getItem(prefix+draft.id));
    if (data && data.rev!==draft.rev) return problem('O rascunho mudou em outra aba. Reabra a versão mais recente antes de descartar.');
    localStorage.removeItem(prefix+draft.id);
    const base=draft.base && catalog.find(a=>a.slug===draft.base.slug);
    openArticle(base||blank(),base||null);
  } catch { problem('Não foi possível descartar o rascunho deste navegador.'); }
};
for(const button of document.querySelectorAll('[data-close]')) button.onclick=()=>button.closest('dialog').close();
$('formats').onclick=e=>{
  const btn=e.target.closest('[data-fmt]');
  if(btn) format(btn.dataset.fmt);
};
$('openLib').onclick=()=>showLibrary(true);
$('closeLib').onclick=$('backdrop').onclick=()=>showLibrary(false);
mobile.addEventListener('change',()=>showLibrary(false));
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')) return;
  if(e.key==='Escape' && document.body.classList.contains('open')) return showLibrary(false);
  if(!(e.ctrlKey||e.metaKey)||e.altKey) return;
  const key=e.key.toLowerCase();
  if(key==='s') { e.preventDefault(); save(true); }
  const action={b:'bold',i:'italic',k:'link'}[key];
  if(action && e.target===$('content')) { e.preventDefault();format(action); }
});
window.addEventListener('resize',layout);
window.addEventListener('pagehide',()=>save());
document.addEventListener('visibilitychange',()=>{if(document.hidden) save()});
window.addEventListener('beforeunload',e=>{ if(!save()) { e.preventDefault();e.returnValue=true; } });
window.addEventListener('storage',e=>{
  if(e.key===null||e.key.startsWith(prefix)) {
    clearTimeout(listTimer);
    listTimer=setTimeout(drawLibrary,100);
  }
});
openArticle();
refresh(true);
document.fonts.ready.then(layout);

