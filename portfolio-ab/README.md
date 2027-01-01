# Alexandre Belo · Portfólio

A base publicada é a versão 6 aprovada no Sites, revisão a6f9b081f6746b9b9ce82cf96514906b7b9dbc2c. O diretório dist preserva a página e as duas leituras. A página inicial é servida como HTML pré-renderizado e os arquivos de apresentação são separados da aplicação Next. O conteúdo de app/page.tsx continua no histórico e no código. A regra de entrada em next.config.mjs aponta para o novo HTML antes de resolver os arquivos de rotas.

## Publicação e manutenção

Na raiz do repositório, com Node 24, execute `npm ci --include=dev --ignore-scripts`, `npm run test:portfolio` e `npm run build`. O prebuild executa preparar.mjs antes das verificações dos estudos. O script só transfere os arquivos de apresentação permitidos para public. Robots e sitemap são do Next. O endereço canônico é https://alexandrebelo.com.br/. A versão www redireciona para ele.

Dentro de portfolio-ab, use `node projeto.mjs adicionar ficha.json captura.jpg` para uma captura já conferida e sem dados sensíveis. A ficha segue catalogo.json. Para alterar uma entrada, edite o catálogo e execute `node projeto.mjs gerar`. Depois valide no diretório raiz. O AB-GESTOR tem apenas a imagem desfocada. O arquivo não contém o painel de origem.

## Métricas

O navegador respeita DNT e GPC antes de inicializar a medição. Web Analytics da Vercel conta visualizações. POST /api/metricas restringe a origem, o tamanho e as chaves. O endpoint não aceita texto livre, e-mail ou IP. A marca de tempo usa o dia civil de São Paulo. Não há identificador persistente de visitante.

A integração usa NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já configurados no servidor. Uma consulta leve a /api/metricas/estado verifica a conexão antes da coleta. O resultado fica em cache por cinco minutos na Vercel e não expõe detalhes da infraestrutura. Se a conexão estiver inativa, o navegador suspende os envios ao coletor, mantendo o Web Analytics. A primeira gravação abre o bucket privado portfolio-ab-contadores-v1 ou cria o bucket caso não exista. Cada incremento tem uma chave própria para impedir perda de contagens concorrentes. O painel soma os últimos 30 dias e não consulta o banco do blog. O armazenamento cresce com o número de eventos. A janela de consulta não remove objetos antigos. Se a conexão falhar o endpoint responde 503 e a apresentação segue disponível.

O painel /insights solicita o usuário admin e a chave de administração do blog já existente, apenas via HTTPS. A leitura JSON do mesmo relatório usa GET /api/metricas com a mesma autenticação. As prévias não precisam de chaves. Não coloque credenciais no repositório ou em URLs.

Em /blog, as duas leituras estáticas do Caderno AB aparecem junto às publicações do banco e continuam acessíveis sem ele. Os links para a página inicial fazem uma navegação completa para carregar o HTML do portfólio.

O Worker original e a migração D1 foram preservados para testes e reprodução da versão do Sites, sem dados de usuário. Para reproduzir o Worker, use um manifesto .openai/hosting.json próprio com d1 definido como DB e execute `node scripts/build.mjs`, `node scripts/validate-artifact.mjs` e `node scripts/smoke.mjs` dentro de portfolio-ab. A implantação da Vercel não exige esse manifesto.
