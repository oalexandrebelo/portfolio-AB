-- Uso manual no projeto dedicado, após confirmar a titularidade no Supabase Auth.
-- Informe o e-mail somente no editor SQL. Não salve esse valor no Git.
do $ativar$
declare
  escolhido text := null;
  titular uuid;
begin
  escolhido := lower(btrim(escolhido));
  if coalesce(escolhido,'')='' then
    raise exception 'Defina o e-mail verificado da conta editorial.';
  end if;
  select id into strict titular from auth.users
    where lower(email)=escolhido and email_confirmed_at is not null
      and deleted_at is null and not coalesce(is_anonymous,false)
      and (banned_until is null or banned_until<=now());
  if exists(select 1 from ab_caderno.editores where user_id<>titular) then
    raise exception 'Já existe um editor. Revise o acesso anterior antes de substituí-lo.';
  end if;
  insert into ab_caderno.editores(user_id,verified_email) values(titular,escolhido)
    on conflict(user_id) do update set verified_email=excluded.verified_email;
end
$ativar$;
