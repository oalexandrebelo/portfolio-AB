# Caderno AB · instalação do blog

Esta pasta prepara o projeto dedicado **portfolio-AB**. O GitHub aplica a estrutura e o acervo inicial quando a integração estiver habilitada. A criação do projeto, a confirmação da identidade do editor e a configuração da Vercel são decisões separadas. Este repositório não provisiona infraestrutura, não guarda senhas e não escolhe uma conta.

## Até a liberação da vaga

Mantenha `rev/editor-supabase` separada da `main`. Deixe as variáveis `AB_CADERNO_*` ausentes. Na prévia, o leitor usa os três arquivos públicos de `conteudo/blog/` e o painel mostra a tela de espera. A versão anterior em produção continua funcionando enquanto a branch não for incorporada.

### Verificação local

Na raiz do repositório, com Node 22 ou superior, execute

```sh
node portfolio-ab/preparar.mjs
node portfolio-ab/scripts/acervo.mjs --check
npm run test:portfolio
```

Para executar também o banco efêmero em memória, sem projeto na nuvem, use uma instalação local de PGlite 0.4.3. Um exemplo para sistemas com shell POSIX é

```sh
TEMP_PG="$(mktemp -d)"
npm install --prefix "$TEMP_PG" --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.4.3
PGLITE_ENTRY="$TEMP_PG/node_modules/@electric-sql/pglite/dist/index.js" node portfolio-ab/scripts/testar-banco.mjs
```

A suíte usa PostgreSQL com papéis locais e uma representação mínima do esquema Auth. Login real, emissão de sessão, PostgREST e entrega de e-mail dependem da ativação.

## Ativação futura

1. Confira a disponibilidade de um projeto **Free** na organização **AB** e o custo incremental de R$ 0. Se não houver vaga, mantenha o painel em espera. Reserve o projeto exclusivo **portfolio-AB** em São Paulo. Não pause nem reutilize outro projeto.
2. Atualize a branch com o estado mais recente da `main` e rode as verificações locais. Se novas leituras tiverem sido publicadas nesse intervalo, reconcilie o catálogo antes da troca. O comando `acervo.mjs --check` detecta divergências. A opção `--create` só cria o arquivo inicial quando ele ainda não existe. Após a primeira aplicação, registre qualquer mudança de estrutura em outra migração.
3. No projeto dedicado, em **Project Settings → Integrations → GitHub**, autorize apenas o repositório `oalexandrebelo/portfolio-AB`. Use o diretório `.`, a branch de produção `main` e **Deploy to production**. Deixe **Automatic branching** desligado. Confira as [instruções da integração](https://supabase.com/docs/guides/deployment/branching/github-integration).
4. Quando o corte estiver autorizado, incorpore a branch à `main`. A integração aplica as migrações em ordem. A primeira cria tabelas privadas, controle por sessão, papéis e funções RPC. A segunda transfere a edição inicial para o banco, sem substituir artigos que já têm o mesmo endereço. Não há dependência de `seed.sql`. O site continua com o acervo inicial enquanto a conexão estiver ausente.
5. Confira os logs do Supabase e execute [verificar.sql](operacao/verificar.sql) no SQL Editor do projeto dedicado. Para o acervo desta versão, espere zero editores, três documentos, três publicados, três eventos e os dois indicadores verdadeiros. Mantenha somente o esquema público de RPC disponível à Data API para esta integração. Nunca exponha `ab_caderno`.
6. Em Authentication, desligue o cadastro público e acessos anônimos. Mantenha o login por e-mail e senha. Quando houver um titular definido, confirme seu e-mail no Auth. Execute [habilitar-editor.sql](operacao/habilitar-editor.sql) no SQL Editor substituindo apenas ali o valor `null` de `escolhido` pelo e-mail entre aspas simples. O arquivo sem alteração recusa a execução. A rotina exige uma conta confirmada, ativa e exclusiva. Não registre o endereço no Git.
7. Configure as três variáveis juntas na Vercel, **somente em Production**, e publique a mesma revisão de código com a nova configuração. Deixe as prévias sem acesso ao banco real.

| Variável de servidor | Valor |
|---|---|
| `AB_CADERNO_URL` | URL HTTPS da API do projeto dedicado, sem barra final |
| `AB_CADERNO_PUBLISHABLE_KEY` | Chave publicável do mesmo projeto |
| `AB_CADERNO_EMAIL` | E-mail verificado e autorizado no passo anterior |

Nenhum segredo administrativo ou chave `service_role` é necessário no Caderno. O código por e-mail é opcional e vem desligado. Somente use `AB_CADERNO_OTP=1` depois de configurar a entrega sem custo e o modelo contendo `{{ .Token }}`. O acesso por senha independe desse recurso.

## Verificação após a conexão

- Em janela privada, confira o blog, os três endereços históricos e o bloqueio de `GET /api/caderno/editor` com HTTP 401.
- Entre em `/blog/gestao.html`. Grave um rascunho, reabra a sessão e confirme que o texto aparece apenas no painel. Os rascunhos antigos ficam no navegador de origem e só são enviados se o editor decidir importá-los.
- Com um texto autorizado para publicação, confira a prévia, publique, altere sem publicar e confirme que a edição pública permaneceu igual. Confira o novo texto em `/blog`, na página inicial, em `/feed.xml`, `/llms.txt`, `/sitemap.xml` e `/.well-known/search?q=termo`. Essa busca textual roda no próprio site.
- Abra a mesma revisão em duas abas e confirme que uma atualização desatualizada gera um aviso de conflito. Ao retirar uma leitura autorizada do ar, confira o HTTP 404 no endereço anterior e a ausência nos índices. O texto continua no painel até ser descartado.
- Encerre a sessão e confirme a volta ao estado sem acesso. Depois da ativação, publicar e retirar textos dispensa commit e nova implantação.

## Operação

O painel mantém o rascunho separado da edição pública. O primeiro envio ao ar fixa o endereço. A atualização exige a revisão lida pelo editor. Publicar ou retirar grava um evento de histórico e invalida o cache do catálogo. O prazo normal de revalidação é de 120 segundos.

Para suspender somente a gestão, remova `AB_CADERNO_EMAIL` e reimplante. Para revogação imediata retire a autorização do titular na tabela privada e encerre a sessão no Auth. Mantenha a URL e a chave publicável juntas para continuar lendo o banco. Retirar as duas variáveis volta ao acervo inicial e pode recolocar textos antigos no ar. Não faça isso como recuperação automática. Evite resetar a base. Preserve as edições e o histórico antes de qualquer manutenção.
