// Integração local com o PostgreSQL do PGlite. Cada execução cria e descarta um
// banco em memória. As tabelas mínimas de Auth só representam estados da sessão.
// Não há servidor Supabase, validação de JWT, envio de e-mail nem dados reais.
// Execute com node portfolio-ab/scripts/testar-banco.mjs após instalar
// @electric-sql/pglite localmente, ou informe o caminho absoluto em PGLITE_ENTRY.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, test } from 'node:test';

const entry = process.env.PGLITE_ENTRY;
const { PGlite } = await import(entry ? pathToFileURL(resolve(entry)).href : '@electric-sql/pglite');
const migration = new URL('../../supabase/migrations/20270101000100_caderno.sql', import.meta.url);
const db = await PGlite.create();
const editor = {
  sub: '10000000-0000-4000-8000-000000000001',
  session_id: '20000000-0000-4000-8000-000000000001',
};
const visitante = {
  sub: '10000000-0000-4000-8000-000000000002',
  session_id: '20000000-0000-4000-8000-000000000002',
};
const post = {
  slug: 'leitura-de-contratos', title: 'Como conferir uma proposta?',
  description: 'Revise cada dado junto à sua fonte.',
  content: 'Comece pelo prazo de entrega.', tags: ['Contratos'], published_at: '2025-12-30',
};
const invalid = { code: '22023' };
const denied = { code: '42501' };

before(async () => {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (
      id uuid primary key, email text, email_confirmed_at timestamptz,
      deleted_at timestamptz, banned_until timestamptz, is_anonymous boolean default false
    );
    create table auth.sessions (
      id uuid primary key, user_id uuid references auth.users(id), not_after timestamptz
    );
    create function auth.jwt() returns jsonb language sql stable as $$
      select nullif(current_setting('request.jwt.claims',true),'')::jsonb
    $$;
    create function auth.uid() returns uuid language sql stable as $$
      select (auth.jwt()->>'sub')::uuid
    $$;
  `);
  await db.exec(await readFile(migration, 'utf8'));
  for (const [user, email] of [[editor, 'editor@example.test'], [visitante, 'visitante@example.test']]) {
    await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [user.sub, email]);
    await db.query('insert into auth.sessions(id,user_id) values ($1,$2)', [user.session_id, user.sub]);
  }
  await db.query('insert into ab_caderno.editores(user_id,verified_email) values ($1,$2)', [editor.sub, 'editor@example.test']);
});
after(() => db.close());

// Cada chamada executa como o papel de cliente, em transação própria. O caso
// autenticado sem sessão é distinto do visitante anônimo, sem EXECUTE no editor.
function asClient(user, sql, params = []) {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(user ?? {})]);
    await tx.exec(user === null ? 'set local role anon' : 'set local role authenticated');
    return (await tx.query(sql, params)).rows[0]?.value;
  });
}
const published = (user = null) => asClient(user, 'select public.ab_caderno_posts() as value');
const library = user => asClient(user, 'select public.ab_caderno_editor() as value');
const allowed = user => asClient(user, 'select public.ab_caderno_allowed() as value');
const write = (user, action, doc, article) => asClient(user,
  'select public.ab_caderno_write($1,$2,$3,$4) as value',
  [action, doc?.id ?? null, doc?.revision ?? null, article ? JSON.stringify(article) : null]);
async function refused(user) {
  assert.equal(await allowed(user), false);
  await assert.rejects(library(user), denied);
  await assert.rejects(write(user, 'publish', null, post), denied);
}

test('Os três conjuntos privados têm RLS e não podem ser lidos diretamente pelos clientes', async () => {
  const tables = await db.query(`
    select tablename, rowsecurity from pg_tables where schemaname='ab_caderno' order by tablename
  `);
  assert.deepEqual(tables.rows.map(t => t.tablename), ['documentos', 'editores', 'historico']);
  assert.ok(tables.rows.every(t => t.rowsecurity));
  for (const table of ['editores', 'documentos', 'historico']) {
    for (const user of [null, visitante, editor]) {
      await assert.rejects(asClient(user, 'select count(*) as value from ab_caderno.' + table), denied);
    }
  }
  assert.deepEqual(await published(), []);
  await assert.rejects(allowed(null), denied);
  await assert.rejects(library(null), denied);
  await assert.rejects(write(null, 'save', null, post), denied);
});

test('Só o editor verificado com sessão própria e ativa pode acessar e alterar a biblioteca', async () => {
  assert.equal(await allowed(editor), true);
  await refused({});
  await refused({ sub: editor.sub });
  await refused({ sub: editor.sub, session_id: visitante.session_id });
  await refused(visitante);
  await db.query("update auth.sessions set not_after=now()-interval '1 hour' where id=$1", [editor.session_id]);
  await refused(editor);
  await db.query('update auth.sessions set not_after=null where id=$1', [editor.session_id]);
  await db.query('update auth.users set email_confirmed_at=null where id=$1', [editor.sub]);
  await refused(editor);
  await db.query("update auth.users set email='outro@example.test',email_confirmed_at=now() where id=$1", [editor.sub]);
  await refused(editor);
  await db.query("update auth.users set email='editor@example.test',banned_until=now()+interval '1 day' where id=$1", [editor.sub]);
  await refused(editor);
  await db.query('update auth.users set banned_until=null,deleted_at=now() where id=$1', [editor.sub]);
  await refused(editor);
  await db.query('update auth.users set deleted_at=null, is_anonymous=true where id=$1', [editor.sub]);
  await refused(editor);
  await db.query('update auth.users set is_anonymous=false where id=$1', [editor.sub]);
  assert.equal(await allowed(editor), true);
  assert.deepEqual(await library(editor), []);
});

test('Rascunho incompleto permanece privado e pode ser descartado sem publicação', async () => {
  const empty = { slug: '', title: '', description: '', content: '', tags: [], published_at: '' };
  const draft = await write(editor, 'save', null, empty);
  assert.equal(draft.revision, 1);
  assert.equal(draft.published, false);
  assert.equal(draft.dirty, true);
  assert.deepEqual((await library(editor))[0], draft);
  assert.deepEqual(await published(), []);
  await assert.rejects(write(editor, 'publish', draft, empty), invalid);
  assert.equal(await write(editor, 'discard', draft), null);
  assert.deepEqual(await library(editor), []);
  await assert.rejects(write(editor, 'save', draft, post), { code: 'PT409', message: 'revision' });
});

test('Publicação atômica, edição privada, conflito, restauração, retirada e histórico', async () => {
  const draft = await write(editor, 'save', null, post);
  const first = await write(editor, 'publish', draft, post);
  assert.equal(first.id, draft.id);
  assert.equal(first.revision, 2);
  assert.equal(first.live_slug, post.slug);
  assert.equal(first.published, true);
  assert.equal(first.dirty, false);
  const live = await published();
  assert.equal(live.length, 1);
  assert.ok(Number.isFinite(Date.parse(live[0].updated_at)));
  assert.deepEqual(live, [{ ...post, updated_at: live[0].updated_at }]);
  const edit = { ...post, title: 'Revise a fonte de cada dado', content: 'Nova versão da proposta.' };
  const saved = await write(editor, 'save', first, edit);
  assert.equal(saved.published && saved.dirty, true);
  assert.deepEqual(saved.article, edit);
  for (const user of [null, visitante, editor]) assert.deepEqual(await published(user), live);
  await assert.rejects(write(editor, 'publish', first, post), { code: 'PT409', message: 'revision' });
  await assert.rejects(write(editor, 'publish', null, post), { code: 'PT409', message: 'slug_in_use' });
  await assert.rejects(write(editor, 'save', saved, { ...edit, slug: 'alterado' }), { code: 'PT409', message: 'slug_locked' });
  assert.deepEqual(await library(editor), [saved]);
  const restored = await write(editor, 'discard', saved);
  assert.deepEqual(restored.article, post);
  assert.equal(restored.dirty, false);
  assert.deepEqual(await published(), live);
  const revision = await write(editor, 'save', restored, edit);
  const second = await write(editor, 'publish', revision, edit);
  assert.equal(second.revision, 6);
  const updated = await published();
  assert.deepEqual(updated, [{ ...edit, updated_at: updated[0].updated_at }]);
  const other = await write(editor, 'save', second, { ...edit, title: 'Ainda em revisão' });
  const offline = await write(editor, 'unpublish', other);
  assert.equal(offline.published, false);
  assert.equal(offline.article.title, 'Ainda em revisão');
  assert.deepEqual(await published(), []);
  await assert.rejects(write(editor, 'unpublish', offline), { code: 'PT409', message: 'not_live' });
  assert.equal(await write(editor, 'discard', offline), null);
  assert.deepEqual(await library(editor), []);
  const history = await db.query(
    'select revision,article,author,action from ab_caderno.historico where id=$1 order by revision', [first.id]);
  assert.deepEqual(history.rows, [
    { revision: 2, article: post, author: editor.sub, action: 'publish' },
    { revision: 6, article: edit, author: editor.sub, action: 'publish' },
    { revision: 8, article: edit, author: editor.sub, action: 'unpublish' },
  ]);
});

test('A API rejeita endereço reservado, data futura e campos fora do contrato', async () => {
  for (const changes of [{ slug: 'gestao' }, { slug: '' }, { published_at: '2999-01-01' },
    { content: '  ' }, { content: '\n\t' }, { tags: ['x,y'] }, { tags: [' '] }, { tags: [5] }, { extra: 'fora do contrato' }]) {
    await assert.rejects(write(editor, 'publish', null, { ...post, ...changes }), invalid);
  }
  assert.deepEqual(await published(), []);
  assert.deepEqual(await library(editor), []);
});

const loadSQL = path => readFile(new URL('../../supabase/'+path,import.meta.url),'utf8');
test('A autorização administrativa falha sem escolha explícita e só aceita um titular confirmado',async()=>{
  const sql=await loadSQL('operacao/habilitar-editor.sql');
  await assert.rejects(db.exec(sql),{code:'P0001'});
  const nominate=email=>db.exec(sql.replace('escolhido text := null;', "escolhido text := '"+email+"';"));
  await assert.rejects(nominate('ausente@example.test'),{code:'P0002'});
  await assert.rejects(nominate('visitante@example.test'),{code:'P0001'});
  await nominate('Editor@example.test');
  assert.equal(await allowed(editor),true);
  assert.equal(await allowed(visitante),false);
});
test('A carga inicial preserva os artigos, o histórico e as mudanças editoriais ao ser repetida',async()=>{
  const sql=await loadSQL('migrations/20270101000200_acervo.sql');
  await db.exec(sql);
  const live=await published();
  assert.equal(live.length,3);
  for(const {updated_at,...article} of live){
    const original=JSON.parse(await readFile(new URL('../../conteudo/blog/'+article.slug+'.json',import.meta.url),'utf8'));
    assert.deepEqual(article,original);
    assert.equal(new Date(updated_at).toISOString(),original.published_at+'T12:00:00.000Z');
  }
  const review=await loadSQL('operacao/verificar.sql');
  const check=async()=>(await db.query(review)).rows[0];
  const before=await check();
  assert.equal(before.consulta_publica,true);
  assert.equal(before.acesso_restrito,true);
  assert.equal(Number(before.publicados),3);
  const [first,second]=await library(editor);
  const updated=await write(editor,'publish',first,{...first.article,title:'Uma edição posterior'});
  const removed=await write(editor,'unpublish',second);
  const state=await check();
  assert.equal(Number(state.eventos),Number(before.eventos)+2);
  await db.exec(sql);
  assert.deepEqual(await check(),state);
  const visible=await published();
  assert.equal(visible.find(a=>a.slug===updated.live_slug).title,updated.article.title);
  assert.equal(visible.some(a=>a.slug===removed.live_slug),false);
});
