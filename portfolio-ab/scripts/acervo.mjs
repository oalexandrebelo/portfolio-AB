// O acervo inaugural viaja em uma migração versionada, sem depender de seed.sql.
import {readFile, readdir, writeFile} from 'node:fs/promises';
import {issue,documentText} from '../../public/blog/gestao-core.mjs';

const base=new URL('../../conteudo/blog/',import.meta.url);
const migration=new URL('../../supabase/migrations/20270101000200_acervo.sql',import.meta.url);
const names=(await readdir(base)).filter(n=>n.endsWith('.json')).sort();
if(!names.length)throw Error('O acervo está vazio.');
const items=[];
for(const name of names){
  const item=JSON.parse(await readFile(new URL(name,base),'utf8'));
  if(issue(item)||item.slug+'.json'!==name)throw Error('Artigo inválido em '+name);
  items.push(JSON.parse(documentText(item)));
}
const body=JSON.stringify(items,null,2);
const mark='$acervo_ab$';
if(body.includes(mark)||body.includes('\\u0000'))throw Error('Conteúdo incompatível com a migração.');
const sql=`-- Acervo inaugural. Não sobrescrever depois de aplicado.
with fonte as (
  select item, (item->>'published_at' || 'T12:00:00Z')::timestamptz as instante
  from jsonb_array_elements(${mark}
${body}
${mark}::jsonb) as t(item)
), novos as (
  insert into ab_caderno.documentos(article, edition, locked_slug, published_at, updated_at)
  select item, item, item->>'slug', instante, instante from fonte
  on conflict(locked_slug) do nothing
  returning id, revision, edition, published_at
)
insert into ab_caderno.historico(id,revision,article,author,action,recorded_at)
select id, revision, edition, null, 'publish', published_at from novos;
`;
if(process.argv[2]==='--create')await writeFile(migration,sql,{flag:'wx'});
else if(process.argv[2]!=='--check')throw Error('Informe --check ou --create.');
if(await readFile(migration,'utf8')!==sql)throw Error('O catálogo mudou. Reconcilie o acervo antes de ativar o banco. Preserve as migrações já aplicadas.');
console.log(items.length+' artigos conferidos na migração inicial.');
