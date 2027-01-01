import {articlePath, brazilDate, documentText, issue, readTags, renderMarkdown, slugify, validSlug} from './gestao-core.mjs';

const $ = id => document.getElementById(id);
const keys = ['title','description','slug','published_at','tags','content'];
const prefix='ab.editor.v1:';
const byTime = (a,b)=>b.savedAt-a.savedAt;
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
const mobile=matchMedia('(max-width:860px)');
const query=new URLSearchParams(location.search);
const endpoint='/api/caderno/';
let user='', signedIn=false, busy=false, loginMode='login', configured=false, otpEnabled=false;
let rows=[], current=null, preview=false, slugLocked=false;
let modified=false, saving=null, saveTimer=0, stale=false;
let confirmation=null;

function status(message) {
  $('sync').textContent=message;
  $('syncMobile').textContent=message;
}
function notice(message='',success=false) {
  $('warning').classList.toggle('success',success);
  $('warning').hidden=!message;
  $('warning').textContent=message;
  $('conflictTools').hidden=!stale;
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

async function api(resource, body) {
  let response;
  try {
    response=await fetch(endpoint+resource,{
      credentials:'same-origin', cache:'no-store', redirect:'error',
      method:body?'POST':'GET', signal:AbortSignal.timeout(25000),
      headers:body?{'Content-Type':'application/json'}:{},
      body:body?JSON.stringify(body):undefined
    });
  } catch {
    throw new Error('Não consegui acessar o servidor. Verifique a conexão e tente de novo.');
  }
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data) {
    const error=new Error(typeof data?.error==='string'?data.error:'Não foi possível concluir a operação.');
    error.status=response.status;
    if(resource==='editor'&&[401,403].includes(response.status)) {
      lock('A sessão terminou ou você está sem acesso. Entre novamente.');
    }
    throw error;
  }
  return data;
}

function loginMessage(message='') {
  $('loginAlert').textContent=message;
  $('loginAlert').hidden=!message;
}
function mode(next) {
  if(!otpEnabled)next='login';
  loginMode=next;
  const verify=next==='verify';
  $('email').readOnly=verify;
  $('passField').hidden=$('password').disabled=next!=='login';
  $('codeField').hidden=$('code').disabled=!verify;
  $('password').value=$('code').value='';
  $('signIn').textContent=verify?'Confirmar código':next==='otp'?'Enviar código':'Entrar';
  $('loginHint').textContent=verify
    ?'Digite o código recebido. Se o e-mail trouxe apenas um link, volte e use sua senha.'
    :next==='otp'?'Use o e-mail autorizado para receber um código de acesso.'
    :'Entre para escrever, revisar e publicar no blog de Alexandre Belo.';
  $('alternate').hidden=!configured||!otpEnabled;
  $('alternate').textContent=verify?'Voltar':next==='otp'?'Usar senha':'Receber um código por e-mail';
  loginMessage();
}
function lock(message='') {
  signedIn=false;
  clearTimeout(saveTimer);
  if($('confirmDialog').open) $('confirmDialog').close();
  showLibrary(false);
  $('desk').hidden=true;
  $('gate').hidden=false;
  $('retry').hidden=configured;
  $('login').hidden=!configured;
  mode('login');
  loginMessage(message);
}
async function getRows() {
  const {items}=await api('editor');
  if(!Array.isArray(items)) throw Error('Não consegui abrir a biblioteca.');
  return items;
}
async function enter(session) {
  if(!configured||session.authenticated!==true||session.configured===false)
    throw Error('Não foi possível confirmar a sessão editorial.');
  const account=session.email||'Conta editorial';
  const recover=modified&&user===account&&!!session.email;
  const fresh=await getRows();
  rows=fresh;
  user=account;
  signedIn=true;
  $('identity').textContent=account;
  $('published').setAttribute('aria-busy','false');
  $('gate').hidden=true;
  $('desk').hidden=false;
  if(recover) {
    const online=rows.find(row=>row.id===current?.id);
    if(current&&online?.revision!==current.revision) {
      stale=true;
      problem('O texto mudou durante sua ausência. Salve uma cópia para comparar as duas versões.');
    } else if(!stale) {
      status('Edição recuperada');
      schedule();
    }
    drawLibrary();
  } else {
    const slug=query.get('artigo');
    select(slug?rows.find(row=>row.live_slug===slug||row.article.slug===slug):null);
  }
  layout();
}
async function start() {
  configured=otpEnabled=signedIn=false;
  $('gate').hidden=false;
  $('desk').hidden=true;
  $('waiting').hidden=true;
  $('backToBlog').hidden=false;
  $('alternate').hidden=true;
  $('access-label').textContent='Acesso editorial';
  $('retry').hidden=true;
  $('login').hidden=true;
  $('loginHint').textContent='Verificando seu acesso…';
  loginMessage();
  try {
    const session=await api('session');
    configured=session.configured===true;
    otpEnabled=configured&&session.otp===true;
    if(!configured) {
      $('access-label').textContent='Painel editorial em preparação';
      $('loginHint').textContent='A edição de textos ainda não está disponível. Você pode ler os artigos sobre inteligência artificial, automação e design de produto no blog.';
      $('waiting').hidden=false;
      $('backToBlog').hidden=true;
      return;
    }
    if(session.authenticated===true) return await enter(session);
    lock();
    if(otpEnabled&&session.login==='otp') mode('otp');
  } catch(error) {
    if(!configured||![401,403].includes(error.status)) {
      $('loginHint').textContent='Não foi possível abrir o painel.';
      $('retry').hidden=false;
      loginMessage(error.message);
    } else {
      lock(error.message);
    }
  }
}
$('retry').onclick=start;
$('alternate').onclick=()=>{
  if(!configured||!otpEnabled)return;
  mode(loginMode==='login'?'otp':'login');
  ($('email').value&&loginMode==='login'?$('password'):$('email')).focus();
};
$('login').onsubmit=async event=>{
  event.preventDefault();
  if($('signIn').disabled||!configured||signedIn||(!otpEnabled&&loginMode!=='login'))return;
  const email=$('email').value.trim();
  const action=loginMode;
  const body={action,email};
  if(action==='login') body.password=$('password').value;
  if(action==='verify') body.token=$('code').value.trim();
  $('signIn').disabled=$('alternate').disabled=true;
  $('email').disabled=true;
  $('signIn').setAttribute('aria-busy','true');
  $('retry').hidden=true;
  loginMessage();
  try {
    const session=await api('session',body);
    if(otpEnabled&&session.sent) {
      mode('verify');
      $('code').focus();
    }else if(session.authenticated) {
      await enter(session.email?session:{...session,email});
    }else throw Error('Não consegui confirmar seu acesso.');
  } catch(error) {
    loginMessage(error.message);
    if(!signedIn&&error.status!==401&&error.status!==403)$('retry').hidden=false;
  } finally {
    $('password').value=$('code').value='';
    $('signIn').disabled=$('alternate').disabled=$('email').disabled=false;
    $('signIn').removeAttribute('aria-busy');
  }
};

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
  } catch { notice('Não consegui consultar os rascunhos antigos deste navegador.'); }
  return items.sort(byTime);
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
  const article=readArticle();
  const path=articlePath(article.slug);
  const live=path&&rows.find(item=>item.published&&item.live_slug===article.slug);
  const link=$('routePath');
  $('articleRoute').hidden=!path;
  $('routeStatus').textContent=live?(current?.id===live.id?'Versão publicada':'Endereço já em uso'):'Após a publicação';
  link.textContent=path;
  if(live)link.setAttribute('href',path);
  else link.removeAttribute('href');
  $('snippetPath').textContent='alexandrebelo.com.br'+(path||'/blog');
  $('snippetTitle').textContent=(article.title||'Título do artigo')+' | Caderno AB';
  $('snippetDescription').textContent=article.description||'Escreva um resumo com a resposta principal.';
  let hint='A busca pode exibir um trecho diferente.';
  if(!article.description)hint='Responda à pergunta do leitor já na primeira frase.';
  else if(article.description.length>160)hint='Priorize a resposta nas primeiras linhas. O resumo pode aparecer cortado.';
  $('snippetHint').textContent=article.description.length+' caracteres no resumo. '+hint;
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
  else if (mobile.matches&&signedIn&&$('closeLib').closest('aside').contains(document.activeElement)) $('openLib').focus({preventScroll:true});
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
function describe() {
  $('kind').textContent=modified?'Em edição':!current?'Novo artigo'
    :current.published?(current.dirty?'Publicado · revisão salva':'Publicado'):'Rascunho';
  $('slug').readOnly=!!current?.live_slug;
  $('slug').title=current?.live_slug?'Duplique o artigo para usar outro endereço.':'';
  $('unpublish').hidden=!current?.published;
  $('discard').hidden=!current||current.published&&!current.dirty&&!modified;
  $('prepare').textContent=current?.published?'Atualizar':'Publicar';
  $('prepare').setAttribute('aria-label',current?.published?'Publicar atualização':'Publicar artigo');
  $('prepare').disabled=stale;
}
function select(item=null, article=item?.article||blank()) {
  clearTimeout(saveTimer);
  current=item;
  modified=false;
  stale=false;
  slugLocked=!!item?.live_slug||article.slug!==slugify(article.title);
  for(const key of keys)$(key).value=key==='tags'?article.tags.join(', '):article[key];
  notice();
  describe();
  status(item?'Salvo na nuvem':'Salvamento automático');
  $('meta').open=!article.content;
  setPreview(false);
  count();
  drawLibrary();
  showLibrary(false);
  window.scrollTo(0,0);
}

function drawLibrary() {
  showRoute();
  const drafts=rows.filter(row=>!row.published||row.dirty);
  const live=rows.filter(row=>row.published);
  const open=id=>transition(()=>{
    const item=rows.find(row=>row.id===id);
    if(item) select(item);
  });
  $('countDraft').textContent='('+drafts.length+')';
  $('drafts').replaceChildren();
  if(!drafts.length)$('drafts').textContent='Os textos em edição ficam aqui.';
  for(const item of drafts){
    const when=new Date(item.updated_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
    $('drafts').append(entry(item.article,(item.published?'Revisão · ':'')+when,current?.id===item.id,()=>open(item.id)));
  }
  $('countLive').textContent='('+live.length+')';
  $('published').replaceChildren();
  if(!live.length)$('published').textContent='Nenhuma publicação.';
  for(const item of live){
    const label=item.dirty?'Com revisão em rascunho':date(item.article.published_at);
    $('published').append(entry(item.article,label,current?.id===item.id&&!item.dirty,()=>open(item.id)));
  }
  const old=listLocal();
  $('legacy').hidden=!old.length;
  $('legacyEntries').replaceChildren();
  for(const d of old) {
    $('legacyEntries').append(entry(d.article,'Importar cópia ↗',false,()=>confirmImport(d.article)));
  }
}

function replaceRow(item) {
  rows=rows.filter(row=>row.id!==(item?.id||current?.id));
  if(item)rows.unshift(item);
  current=item;
}
async function mutate(action,article) {
  const body={action};
  if(current) {
    body.id=current.id;
    body.revision=current.revision;
  }
  if(article)body.article=article;
  const {item}=await api('editor',body);
  if(!item&&!(item===null&&action==='discard'))throw Error('Não consegui confirmar a alteração. Atualize a biblioteca.');
  if(item&&(!item.id||!item.article||!Number.isInteger(item.revision)))throw Error('Resposta incompleta. Atualize a biblioteca.');
  return item;
}

function handleError(error) {
  if(!signedIn)return;
  showLibrary(false);
  if(error.status===409&&current)stale=true;
  if(stale) {
    status('Revisão pendente');
    modified=true;
    describe();
    problem(error.message+' Salve uma cópia para preservar seu texto ou recarregue a versão mais recente.');
  }else{
    if(modified)status('Não salvo');
    problem(error.message+(modified?' O texto continua aberto. Tente salvar novamente ou baixe o JSON.':''));
  }
}
function schedule(){
  clearTimeout(saveTimer);
  if(!stale&&signedIn&&!busy)saveTimer=setTimeout(save,950);
}
function edit(){
  modified=true;
  describe();
  if(stale)return;
  status('Em edição');
  schedule();
}
// Um único pedido por vez. Se o autor continuar digitando, a resposta
// atualiza a revisão, sem escrever nos campos que ele acabou de alterar.
function save() {
  clearTimeout(saveTimer);
  if(!signedIn||stale)return Promise.resolve(false);
  if(saving)return saving;
  if(!modified)return Promise.resolve(true);
  document.body.classList.add('saving');
  saving=(async()=>{
    try{
      while(modified&&signedIn&&!stale) {
        const article=readArticle();
        status('Salvando…');
        const item=await mutate('save',article);
        replaceRow(item);
        modified=!same(article,readArticle());
        drawLibrary();
        describe();
      }
      status('Salvo na nuvem');
      notice();
      return true;
    }catch(error){
      clearTimeout(saveTimer);
      handleError(error);
      return false;
    }finally{
      document.body.classList.remove('saving');
      saving=null;
    }
  })();
  return saving;
}
async function transition(task,flush=true) {
  if(!signedIn||busy)return;
  if(stale&&flush){
    showLibrary(false);
    $('warning').scrollIntoView({block:'center'});
    return;
  }
  busy=true;
  clearTimeout(saveTimer);
  const caller=document.activeElement;
  $('desk').inert=true;
  $('desk').setAttribute('aria-busy','true');
  try {
    if(saving&&!await saving)return;
    if(flush&&modified&&!await save())return;
    if(signedIn)await task();
  }catch(error){handleError(error)}
  finally {
    busy=false;
    $('desk').inert=false;
    $('desk').removeAttribute('aria-busy');
    if(signedIn&&mobile.matches&&document.body.classList.contains('open'))$('closeLib').focus();
    else if(signedIn&&document.activeElement===document.body&&caller?.isConnected&&$('desk').contains(caller)){
      caller.focus({preventScroll:true});
    }
  }
}

function ask(title,body,action,callback,{path='',danger=false}={}) {
  if(!signedIn||busy||$('confirmDialog').open)return;
  $('confirmTitle').textContent=title;
  $('confirmBody').textContent=body;
  $('confirmPath').textContent=path;
  $('confirmPath').hidden=!path;
  $('confirmAction').textContent=action;
  $('confirmAction').className='button '+(danger?'danger':'blue');
  confirmation=callback;
  $('confirmDialog').showModal();
}
$('confirmAction').onclick=()=>{
  const accept=confirmation;
  $('confirmDialog').close();
  if(accept)accept();
};
$('confirmDialog').onclose=()=>{confirmation=null};
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>$('confirmDialog').close();

function prepare(){
  const article=readArticle();
  const error=issue(article);
  if(error)return problem(error[1],error[0]);
  if(article.published_at>brazilDate())return problem('Escolha a data de hoje ou uma data anterior para publicar agora.','published_at');
  if(current?.published&&!modified&&!current.dirty)return problem('A última versão já está no ar.');
  if(rows.some(row=>row.id!==current?.id&&row.live_slug===article.slug)) {
    return problem('Escolha outro endereço. Já existe um artigo publicado com este identificador.','slug');
  }
  const update=current?.published;
  ask(update?'Publicar atualização?':'Publicar agora?',
    '“'+article.title+'” ficará disponível imediatamente. A data do artigo não agenda a publicação.',
    update?'Publicar atualização':'Publicar agora',()=>transition(async()=>{
      if(!same(article,readArticle()))throw Error('O texto mudou durante a revisão. Confira a prévia antes de publicar.');
      const item=await mutate('publish',article);
      replaceRow(item);
      select(item);
      notice('Artigo publicado. ',true);
      const link=document.createElement('a');
      link.className='inline-link';
      link.textContent='Abrir artigo ↗';
      link.href=articlePath(item.live_slug);
      link.target='_blank';
      link.rel='noopener noreferrer';
      $('warning').append(link);
    }),{path:articlePath(article.slug)});
}
function unpublish(){
  if(!current?.published)return;
  ask('Retirar do ar?','O artigo sairá do blog público e continuará na biblioteca como rascunho.',
    'Retirar do ar',()=>transition(async()=>{
      const item=await mutate('unpublish');
      replaceRow(item);
      select(item);
      notice('Artigo retirado do ar e mantido como rascunho.',true);
    }),{path:articlePath(current.live_slug),danger:true});
}
function discard(){
  if(!current)return;
  const live=current.published;
  ask(live?'Descartar revisão?':'Excluir rascunho?',live?
    'A versão publicada continuará no ar. As mudanças em rascunho serão descartadas.':
    'O rascunho “'+(readArticle().title||'Sem título')+'” será excluído da nuvem.',
    live?'Descartar revisão':'Excluir rascunho',()=>transition(async()=>{
      const item=await mutate('discard');
      replaceRow(item);
      select(item);
      notice(live?'Versão publicada restaurada.':'Rascunho excluído.',true);
    },false),{danger:true});
}
function reloadRows(){
  const id=current?.id;
  return transition(async()=>{
    rows=await getRows();
    select(rows.find(row=>row.id===id));
  },!stale);
}
function newSlug(article){
  const base=validSlug(article.slug)?article.slug:slugify(article.title);
  if(!base)return '';
  const exists=value=>rows.some(r=>r.live_slug===value||r.article.slug===value);
  let next=base, index=1;
  while(!validSlug(next)||exists(next)){
    const suffix='-'+(++index);
    next=base.slice(0,90-suffix.length).replace(/-+$/,'')+suffix;
  }
  return next;
}
function copy(article,duplicate=false) {
  const next=JSON.parse(documentText(article));
  if(duplicate) {
    next.title=next.title.slice(0,141)+' (cópia)';
    next.slug=slugify(next.title);
    next.published_at=brazilDate();
  }
  next.slug=newSlug(next);
  select(null,next);
  edit();
  return save();
}
function confirmImport(article){
  if(!canRead({article,id:'local',savedAt:0})||article.tags.join(', ').length>500||
    article.tags.some(t=>t.includes(','))||keys.some(k=>k!=='tags'&&$(k).maxLength>0&&article[k].length>$(k).maxLength)) {
    showLibrary(false);
    return problem('Este texto não é compatível com o Caderno AB. Confira os campos do arquivo JSON.');
  }
  ask('Importar para a nuvem?','Uma cópia de “'+(article.title||'Sem título')+'” será salva como um novo rascunho. Os outros textos serão preservados.',
    'Importar cópia',()=>transition(()=>copy(article)));
}
async function importFile() {
  const file=$('inputFile').files[0];
  $('inputFile').value='';
  if(!file)return;
  try {
    if(file.size>1500000)throw Error();
    confirmImport(JSON.parse(await file.text()));
  }catch{
    showLibrary(false);
    problem('Selecione um arquivo JSON compatível com o Caderno AB, de até 1,5 MB.');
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
$('editor').addEventListener('input',e=>{
  const input=e.target;
  if(!keys.includes(input.id)) return;
  if (input.id==='slug') slugLocked=!!input.value;
  if (input.id==='title' && !slugLocked) $('slug').value=slugify(input.value);
  if (['description','slug','title'].includes(input.id)) showRoute();
  if(input.tagName==='TEXTAREA') resize(input);
  if(input.id==='content') count();
  edit();
});
$('meta').addEventListener('toggle',layout);
$('write').onclick=()=>setPreview(false);
$('read').onclick=()=>setPreview(true);
$('prepare').onclick=prepare;

$('save').onclick=()=>save();
$('create').onclick=async()=>{
  await transition(()=>select());
  if(signedIn&&!busy&&!modified&&!current)$('title').focus();
};
$('refresh').onclick=()=>{
  if(stale)return $('restore').click();
  reloadRows();
};
$('duplicate').onclick=()=>transition(()=>copy(readArticle(),true));
$('download').onclick=download;
$('import').onclick=()=>$('inputFile').click();
$('inputFile').onchange=importFile;
$('discard').onclick=discard;
$('unpublish').onclick=unpublish;
$('keepCopy').onclick=()=>transition(()=>copy(readArticle(),true),false);
$('restore').onclick=()=>ask('Recarregar o artigo?','As mudanças que ainda não foram salvas serão perdidas. Baixe o JSON se quiser guardar esta versão.',
  'Recarregar',reloadRows,{danger:true});
async function logout(){
  await api('session',{action:'logout'});
  select();
  rows=[];
  user='';
  $('email').value='';
  $('identity').textContent='';
  $('drafts').replaceChildren();
  $('published').replaceChildren();
  $('legacyEntries').replaceChildren();
  $('previewBody').replaceChildren();
  $('previewTitle').textContent=$('previewDescription').textContent=$('previewTags').textContent='';
  lock();
  $('email').focus();
}
$('logout').onclick=async()=>{
  if(modified||saving){
    if(!await save()){
      if(signedIn) ask('Sair sem salvar?', 'A última alteração não chegou ao servidor. Cancele e baixe uma cópia do JSON para preservar o texto.',
        'Sair sem salvar',()=>transition(logout,false),{danger:true});
      return;
    }
  }
  await transition(logout);
};
$('formats').onclick=e=>{
  const btn=e.target.closest('[data-fmt]');
  if(btn) format(btn.dataset.fmt);
};
$('openLib').onclick=()=>showLibrary(true);
$('closeLib').onclick=$('backdrop').onclick=()=>showLibrary(false);
mobile.addEventListener('change',()=>showLibrary(false));
document.addEventListener('keydown',e=>{
  if(!signedIn||busy||document.querySelector('dialog[open]')) return;
  if(e.key==='Escape' && document.body.classList.contains('open')) return showLibrary(false);
  if(!(e.ctrlKey||e.metaKey)||e.altKey) return;
  const key=e.key.toLowerCase();
  if(key==='s') { e.preventDefault(); save(); }
  const action={b:'bold',i:'italic',k:'link'}[key];
  if(action && e.target===$('content')) { e.preventDefault();format(action); }
});
window.addEventListener('resize',layout);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&modified&&!busy&&signedIn)save();
});
window.addEventListener('beforeunload',e=>{
  if(modified||saving||busy){e.preventDefault();e.returnValue=true}
});
window.addEventListener('storage',e=>{
  if(signedIn&&(e.key===null||e.key.startsWith(prefix)))drawLibrary();
});
window.addEventListener('pageshow',e=>{
  if(e.persisted){
    lock();
    start();
  }
});
start();
document.fonts.ready.then(layout);


