-- Somente leitura no SQL Editor do projeto dedicado. Não imprime sessões, textos nem e-mails.
select
  (select count(*) from ab_caderno.editores) as editores,
  (select count(*) from ab_caderno.documentos) as documentos,
  jsonb_array_length(public.ab_caderno_posts()) as publicados,
  (select count(*) from ab_caderno.historico) as eventos,
  has_function_privilege('anon','public.ab_caderno_posts()','execute') as consulta_publica,
  not has_function_privilege('anon','public.ab_caderno_editor()','execute')
    and not has_function_privilege('anon','public.ab_caderno_write(text,uuid,integer,jsonb)','execute')
    and not has_table_privilege('anon','ab_caderno.documentos','select')
    and not has_table_privilege('authenticated','ab_caderno.documentos','select') as acesso_restrito;
