// Funções puras compartilhadas entre o editor e os artigos públicos.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escape(text) {
  return text.replace(/[&<>"']/g, c => entities[c]);
}

export function slugify(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g,'-').slice(0,90).replace(/^-|-$/g,'');
}

export function brazilDate(epoch = Date.now()) {
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Sao_Paulo'}).format(epoch);
}

export function readTags(text) {
  const seen = new Set();
  return text.split(',').map(t=>t.trim().replace(/^#/, '').trim()).filter(t=>{
    const id=t.toLocaleLowerCase('pt-BR');
    if (!t || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function validSlug(slug) {
  return typeof slug==='string' && slug.length<=90 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
    && !['admin', 'gestao', 'artigos', 'api'].includes(slug);
}

// Os ensaios da primeira edição mantêm os links compartilhados antes do blog.
export function articlePath(slug) {
  if (!validSlug(slug)) return '';
  if (slug==='decisoes-de-interface') return '/decisoes.html';
  if (slug==='ferramentas-de-ia') return '/caderno.html';
  return '/blog/'+slug+'.html';
}

export function issue(a) {
  if (!a || typeof a!=='object') return ['title','Arquivo inválido.'];
  if (typeof a.title!=='string' || !a.title.trim() || a.title.length>150) return ['title','Informe um título de até 150 caracteres.'];
  if (!validSlug(a.slug)) return ['slug','Escolha outro endereço com até 90 caracteres, usando letras minúsculas, números e hífens.'];
  if (typeof a.description!=='string' || !a.description.trim() || a.description.length>320) return ['description','Escreva um resumo de até 320 caracteres.'];
  if (!Array.isArray(a.tags) || a.tags.length>10 || a.tags.some(t=>typeof t!=='string'||!t.trim()||t.length>40||t.includes(',')))
    return ['tags','Use até 10 temas, com até 40 caracteres cada.'];
  const date=new Date(a.published_at+'T12:00:00Z');
  if (typeof a.published_at!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(a.published_at)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==a.published_at)
    return ['published_at','Informe uma data válida.'];
  if (typeof a.content!=='string' || !a.content.trim() || a.content.length>200000) return ['content','Escreva o texto. O limite é de 200 mil caracteres.'];
  return null;
}

export function documentText({slug,title,description,published_at,tags,content}) {
  return JSON.stringify({slug,title,description,published_at,tags,content},null,2)+'\n';
}

export function publication(article, editing = false) {
  const error=issue(article);
  if (error) throw new Error(error[1]);
  const repo='https://github.com/oalexandrebelo/portfolio-AB/';
  const path='conteudo/blog/'+article.slug+'.json';
  const body=documentText(article);
  const url=new URL(repo+(editing?'edit/main/'+path:'new/main'));
  if (!editing) url.searchParams.set('filename',path);
  const simple=url.href;
  // O editor de arquivos existentes do GitHub requer colar o conteúdo.
  if (!editing && body.length<1800) url.searchParams.set('value',body);
  const prefill=url.href.length<=1800 && url.searchParams.has('value');
  return {path,body,href:prefill?url.href:simple,prefill};
}

function safeUrl(raw,image) {
  if (!raw || raw.length>2048 || /[\s\\\u0000-\u001F\u007F]/.test(raw)) return false;
  if (raw[0]==='/') return raw[1]!=='/';
  if (raw[0]==='#') return !image;
  if (/^mailto:/i.test(raw)) return !image && !/%(?:0a|0d)/i.test(raw);
  if (!/^https?:\/\//i.test(raw)) return false;
  try {
    const parsed=new URL(raw);
    return !parsed.username && !parsed.password && (!image || parsed.protocol==='https:');
  } catch { return false; }
}

// Lexer limitado por linha. Nenhum fragmento digitado é usado como HTML.
function inline(text, depth = 0, allowLink = true) {
  if (depth>3) return escape(text);
  const tokens=/\\([\\*`!#\[\]()_])|`([^`\n]+)`|(!?)\[([^\]\n]{0,500})\]\(([^\s()\n]{1,2048})\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|(?:\b|(?<!\w))_([^_\n]+)_(?!\w)/g;
  let out='', cursor=0;
  for(const match of text.matchAll(tokens)) {
    out+=escape(text.slice(cursor,match.index));
    cursor=match.index+match[0].length;
    const [whole,literal,code,bang,label,target,bold,italics,underscore]=match;
    if (literal) out+=escape(literal);
    else if (code) out+='<code>'+escape(code)+'</code>';
    else if (target) {
      const image=bang==='!';
      if (!safeUrl(target,image) || !allowLink) out+=escape(whole);
      else if (image) out+='<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+escape(target)+'" alt="'+escape(label)+'">';
      else {
        const rel=/^https?:/i.test(target)?' target="_blank" rel="noopener noreferrer"':'';
        out+='<a href="'+escape(target)+'"'+rel+'>'+inline(label||target,depth+1,false)+'</a>';
      }
    } else if (bold) out+='<strong>'+inline(bold,depth+1,allowLink)+'</strong>';
    else out+='<em>'+inline(italics||underscore,depth+1,allowLink)+'</em>';
  }
  return out+escape(text.slice(cursor));
}

export function renderMarkdown(markdown) {
  if(typeof markdown!=='string') return '';
  const lines=markdown.replace(/\r\n?/g,'\n').split('\n');
  const out=[],paragraph=[];
  let list='',fence=null,quote=[];
  function flushText() {
    if (paragraph.length) { out.push('<p>'+inline(paragraph.join(' '))+'</p>'); paragraph.length=0; }
    if (quote.length) { out.push('<blockquote>'+quote.map(line=>inline(line)).join('<br>')+'</blockquote>'); quote=[]; }
  }
  function closeList() {
    if (list) out.push('</'+list+'>');
    list='';
  }
  function flush() { flushText(); closeList(); }
  function pre() {
    out.push('<pre><code>'+escape(fence.join('\n'))+'</code></pre>');
    fence=null;
  }
  for(const raw of lines) {
    const line=raw.trim();
    if (fence) { if (/^```\s*$/.test(line)) pre(); else fence.push(raw); continue; }
    if (line.startsWith('```')) { flush(); fence=[]; continue; }
    if (!line) { flush(); continue; }
    const heading=/^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      const tag='h'+Math.max(2,heading[1].length);
      out.push('<'+tag+'>'+inline(heading[2])+'</'+tag+'>');
      continue;
    }
    if (/^(?:-{3,}|\*{3,})$/.test(line)) { flush(); out.push('<hr>'); continue; }
    const item=/^(?:([-*+])|(\d{1,8})\.)\s+(.+)$/.exec(line);
    if (item) {
      flushText();
      const type=item[1]?'ul':'ol';
      if (list!==type) {
        closeList();
        list=type;
        out.push(type==='ol'&&item[2]!=='1'?'<ol start="'+item[2]+'">':'<'+type+'>');
      }
      out.push('<li>'+inline(item[3])+'</li>');
      continue;
    }
    closeList();
    if (line.startsWith('>')) {
      if (paragraph.length) flushText();
      quote.push(line.slice(1).trimStart());
    } else {
      if (quote.length) flushText();
      paragraph.push(line);
    }
  }
  if(fence) pre();
  flush();
  return out.join('\n');
}

