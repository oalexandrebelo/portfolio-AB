import { articlePath, issue } from '../public/blog/gestao-core.mjs';

export function publicRows(rows) {
  if (!Array.isArray(rows)) throw new Error('Catálogo editorial inválido');
  return rows.map(row=>{
    const {slug,title,description,tags,content,published_at}=row;
    const article={slug,title,description,tags,content,published_at};
    if (issue(article)) throw new Error('Edição publicada inválida');
    const date=row.updated_at || published_at+'T12:00:00.000Z';
    return {...article, href:articlePath(slug), updated_at:new Date(date).toISOString(),
      minutes:Math.max(1,Math.ceil(content.trim().split(/\s+/).length/200))};
  }).sort((a,b)=>b.published_at.localeCompare(a.published_at)||b.updated_at.localeCompare(a.updated_at)||a.slug.localeCompare(b.slug));
}

export function publicIndex(posts) {
  return posts.map(({content,...index})=>index);
}

export function originalMatches(post, seeds) {
  return ['decisoes-de-interface','ferramentas-de-ia'].includes(post.slug) &&
    seeds.some(raw=>['slug','title','description','published_at','content'].every(k=>post[k]===raw[k])
      &&JSON.stringify(post.tags)===JSON.stringify(raw.tags));
}
