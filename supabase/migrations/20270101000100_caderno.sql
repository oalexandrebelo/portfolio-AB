-- Blog isolado. A API recebe somente os privilégios dos procedimentos indicados.
-- O registro de editores é feito por um administrador após verificar o e-mail no Auth.
create schema ab_caderno;
revoke all on schema ab_caderno from public, anon, authenticated;
grant usage on schema ab_caderno to anon, authenticated;

create table ab_caderno.editores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  verified_email text not null unique check (verified_email = lower(verified_email))
);
create table ab_caderno.documentos (
  id uuid primary key default gen_random_uuid(),
  revision integer not null default 1 check(revision > 0),
  article jsonb not null,
  edition jsonb,
  locked_slug text unique,
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(article)='object'),
  check (locked_slug is null or locked_slug=article->>'slug'),
  check (edition is null or (locked_slug is not null and locked_slug=edition->>'slug')),
  check ((edition is not null)=(published_at is not null))
);
create index ab_editions_order on ab_caderno.documentos(published_at desc) where edition is not null;
create table ab_caderno.historico (
  id uuid not null,
  revision integer not null,
  article jsonb not null,
  author uuid,
  action text not null check(action in ('publish','unpublish')),
  recorded_at timestamptz not null default now(),
  primary key(id, revision)
);
alter table ab_caderno.editores enable row level security;
alter table ab_caderno.documentos enable row level security;
alter table ab_caderno.historico enable row level security;
revoke all on all tables in schema ab_caderno from public, anon, authenticated;

-- Nenhum papel de cliente tem acesso direto às tabelas, inclusive via Data API.
create function ab_caderno.autorizado() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from ab_caderno.editores e
    join auth.users u on u.id=e.user_id
    join auth.sessions s on s.user_id=e.user_id
    where e.user_id=auth.uid() and lower(u.email)=e.verified_email
      and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false)
      and (u.banned_until is null or u.banned_until<=now())
      and s.id=(auth.jwt()->>'session_id')::uuid
      and (s.not_after is null or s.not_after>now())
  );
$$;

create function ab_caderno.projecao() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(edition || jsonb_build_object('updated_at',published_at)
    order by edition->>'published_at' desc,published_at desc,locked_slug),'[]'::jsonb)
  from ab_caderno.documentos where edition is not null;
$$;

create function ab_caderno.ficha(d ab_caderno.documentos) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('id',d.id,'article',d.article,'revision',d.revision,
    'published',d.edition is not null,'dirty',d.article is distinct from d.edition,
    'updated_at',d.updated_at,'live_slug',d.locked_slug);
$$;

create function ab_caderno.biblioteca() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not ab_caderno.autorizado() then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(ab_caderno.ficha(d) order by d.updated_at desc,d.id),'[]'::jsonb)
    from ab_caderno.documentos d);
end;
$$;

create function ab_caderno.alterar(acao text, alvo uuid, versao integer, texto jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  row_doc ab_caderno.documentos;
  stamp timestamptz := clock_timestamp();
begin
  if not ab_caderno.autorizado() then raise insufficient_privilege; end if;
  if acao is null or acao not in ('save','publish','discard','unpublish') then raise invalid_parameter_value; end if;
  if alvo is not null then
    select * into row_doc from ab_caderno.documentos where id=alvo for update;
    if not found or row_doc.revision is distinct from versao then
      raise sqlstate 'PT409' using message='revision';
    end if;
  elsif versao is not null or acao not in ('save','publish') then raise invalid_parameter_value;
  end if;
  if acao in ('save','publish') then
    if texto is null or jsonb_typeof(texto)<>'object' or
      not (texto ?& array['slug','title','description','content','tags','published_at']) or
      texto - array['slug','title','description','content','tags','published_at'] <> '{}'::jsonb or
      exists(select 1 from jsonb_each(texto) t where t.key<>'tags' and jsonb_typeof(t.value)<>'string')
      or length(texto->>'slug')>90 or length(texto->>'title')>150 or length(texto->>'description')>320
      or length(texto->>'content')>200000 or length(texto->>'published_at')>10
      or jsonb_typeof(texto->'tags')<>'array' or jsonb_array_length(texto->'tags')>10
      or exists(select 1 from jsonb_array_elements(texto->'tags') t where jsonb_typeof(t)<>'string' or length(t#>>'{}')>40
          or (t#>>'{}') !~ '[^[:space:]]' or position(',' in (t#>>'{}'))>0)
    then raise invalid_parameter_value; end if;
    if row_doc.locked_slug is not null and row_doc.locked_slug<>texto->>'slug' then
      raise sqlstate 'PT409' using message='slug_locked';
    end if;
    if acao='publish' and (
      texto->>'slug' !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or texto->>'slug' in ('admin','gestao','artigos','api')
      or texto->>'title' !~ '[^[:space:]]' or texto->>'description' !~ '[^[:space:]]' or texto->>'content' !~ '[^[:space:]]'
      or texto->>'published_at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or to_char((texto->>'published_at')::date,'YYYY-MM-DD')<>texto->>'published_at'
      or (texto->>'published_at')::date>(now() at time zone 'America/Sao_Paulo')::date
    ) then raise invalid_parameter_value; end if;
    row_doc.article:=texto;
    if acao='publish' then
      row_doc.edition:=texto;
      row_doc.locked_slug:=texto->>'slug';
      row_doc.published_at:=stamp;
    end if;
  elsif acao='discard' then
    if row_doc.edition is null then
      delete from ab_caderno.documentos where id=alvo;
      return null;
    end if;
    row_doc.article:=row_doc.edition;
  else
    if row_doc.edition is null then raise sqlstate 'PT409' using message='not_live'; end if;
    insert into ab_caderno.historico(id,revision,article,author,action)
      values (alvo,versao+1,row_doc.edition,auth.uid(),acao);
    row_doc.edition:=null;
    row_doc.published_at:=null;
  end if;
  if alvo is null then
    insert into ab_caderno.documentos(article,locked_slug,edition,published_at,updated_at)
      values(row_doc.article,row_doc.locked_slug,row_doc.edition,row_doc.published_at,stamp)
      returning * into row_doc;
  else
    update ab_caderno.documentos set revision=versao+1,article=row_doc.article,edition=row_doc.edition,
      locked_slug=row_doc.locked_slug,published_at=row_doc.published_at,updated_at=stamp where id=alvo
      returning * into row_doc;
  end if;
  if acao='publish' then
    insert into ab_caderno.historico(id,revision,article,author,action)
      values(row_doc.id,row_doc.revision,row_doc.edition,auth.uid(),acao);
  end if;
  return ab_caderno.ficha(row_doc);
exception when unique_violation then raise sqlstate 'PT409' using message='slug_in_use';
end;
$$;

-- Fronteira PostgREST. Os invocadores anônimos podem ler somente a projeção pública.
create function public.ab_caderno_posts() returns jsonb
language sql stable security invoker set search_path='' as $$ select ab_caderno.projecao(); $$;
create function public.ab_caderno_allowed() returns boolean
language sql stable security invoker set search_path='' as $$ select ab_caderno.autorizado(); $$;
create function public.ab_caderno_editor() returns jsonb
language sql stable security invoker set search_path='' as $$ select ab_caderno.biblioteca(); $$;
create function public.ab_caderno_write(acao text, alvo uuid, versao integer, texto jsonb) returns jsonb
language sql volatile security invoker set search_path='' as $$ select ab_caderno.alterar(acao,alvo,versao,texto); $$;
revoke all on all functions in schema ab_caderno from public, anon, authenticated;
revoke all on function public.ab_caderno_posts(),public.ab_caderno_allowed(),public.ab_caderno_editor(),
  public.ab_caderno_write(text,uuid,integer,jsonb) from public, anon, authenticated;
grant execute on function public.ab_caderno_posts(),ab_caderno.projecao() to anon,authenticated;
grant execute on function public.ab_caderno_allowed(),ab_caderno.autorizado(),
  public.ab_caderno_editor(),ab_caderno.biblioteca(),
  public.ab_caderno_write(text,uuid,integer,jsonb),ab_caderno.alterar(text,uuid,integer,jsonb) to authenticated;
notify pgrst, 'reload schema';
