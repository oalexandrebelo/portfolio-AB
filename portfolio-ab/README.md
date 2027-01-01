# Alexandre Belo · Portfólio

O portfólio evoluiu a partir da versão 6 aprovada no Sites, revisão a6f9b081f6746b9b9ce82cf96514906b7b9dbc2c. A referência `release/portfolio-ab-v6` preserva a versão de origem. O diretório dist preserva a página e as duas leituras. A página inicial é servida como HTML pré-renderizado e os arquivos de apresentação são separados da aplicação Next. O conteúdo de app/page.tsx continua no histórico e no código. A regra de entrada em next.config.mjs aponta para o novo HTML antes de resolver os arquivos de rotas.

## Publicação e manutenção

Na raiz do repositório, com Node 24, execute `npm ci --include=dev --ignore-scripts`, `npm run test:portfolio` e `npm run build`. O prebuild executa preparar.mjs antes das verificações dos estudos. O script só transfere os arquivos de apresentação permitidos para public. Robots e sitemap são do Next. O endereço canônico é https://alexandrebelo.com.br/. A versão www redireciona para ele.

Dentro de portfolio-ab, use `node projeto.mjs adicionar ficha.json captura.jpg` para uma captura já conferida e sem dados sensíveis. A ficha segue catalogo.json. Para alterar uma entrada, edite o catálogo e execute `node projeto.mjs gerar`. Depois valide no diretório raiz. O AB-GESTOR tem apenas a imagem desfocada. O arquivo não contém o painel de origem.

## Métricas

O navegador respeita DNT e GPC antes de inicializar a medição. Web Analytics da Vercel conta visualizações. POST /api/metricas restringe a origem, o tamanho e as chaves. O endpoint não aceita texto livre, e-mail ou IP. A marca de tempo usa o dia civil de São Paulo. Não há identificador persistente de visitante.

A integração usa NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já configurados no servidor. Uma consulta leve a /api/metricas/estado verifica a conexão antes da coleta. O resultado fica em cache por cinco minutos na Vercel e não expõe detalhes da infraestrutura. Se a conexão estiver inativa, o navegador suspende os envios ao coletor, mantendo o Web Analytics. A primeira gravação abre o bucket privado portfolio-ab-contadores-v1 ou cria o bucket caso não exista. Cada incremento tem uma chave própria para impedir perda de contagens concorrentes. O painel soma os últimos 30 dias e não consulta o banco do blog. O armazenamento cresce com o número de eventos. A janela de consulta não remove objetos antigos. Se a conexão falhar o endpoint responde 503 e a apresentação segue disponível.

O painel /insights solicita o usuário admin e a chave de administração do blog já existente, apenas via HTTPS. A leitura JSON do mesmo relatório usa GET /api/metricas com a mesma autenticação. As prévias não precisam de chaves. Não coloque credenciais no repositório ou em URLs.

O Worker original e a migração D1 foram preservados para testes e reprodução da versão do Sites, sem dados de usuário. Para reproduzir o Worker, use um manifesto .openai/hosting.json próprio com d1 definido como DB e execute `node scripts/build.mjs`, `node scripts/validate-artifact.mjs` e `node scripts/smoke.mjs` dentro de portfolio-ab. A implantação da Vercel não exige esse manifesto.

## Gestão do Caderno AB

1. Acesse `/blog/gestao.html` no domínio em que deseja escrever. Use **Novo artigo** ou escolha um publicado na biblioteca. Os rascunhos ficam no navegador, separados por domínio. Exporte o JSON para mudar de dispositivo ou passar da prévia para produção.
2. Confira o título, o endereço, a descrição, a data e a leitura na prévia. A data serve para ordenar os textos. O site publica assim que o conteúdo chega à versão em produção.
3. Escolha **Publicar**. Siga as instruções do editor para copiar o conteúdo e abrir o GitHub. Confira o arquivo em `conteudo/blog/<slug>.json` antes de confirmar a alteração com uma conta autorizada. Para revisar primeiro, escolha outra branch no GitHub e abra uma solicitação de integração. Evite colocar informações privadas nos arquivos publicados.
4. Quando a alteração chegar à `main` e o deploy terminar, confira `/blog`, a leitura e a página inicial. Para desfazer, reverta o commit do artigo.

O editor funciona sem credenciais do banco. A Vercel executa `node portfolio-ab/preparar.mjs` na preparação do site. Esse comando valida os artigos, gera os índices do blog, inclui as três leituras mais recentes na página inicial e atualiza o material para mecanismos de busca. Edite os arquivos de origem em `conteudo/blog/`. Os dois textos originais mantêm as rotas `/decisoes.html` e `/caderno.html`. Uma edição conserva o endereço e usa o modelo editorial comum. Novos textos ficam em `/blog/<slug>.html`.

## Marca e atividade

O arquivo `portfolio-ab/dist/media/trajeto.bin` traz os pares de pontos do AB e da mão com o cérebro. Para reproduzi-lo a partir do pacote V11, execute `node portfolio-ab/arte/compactar-v11.mjs /caminho/para/assets/data/particles.bin` na raiz. O arquivo já gerado acompanha o código. O monograma do menu permanece fixo.

O gráfico histórico de atividade de 2026 fica apenas no repositório. A página direciona ao perfil no rodapé e o leitor de código só inicia sob demanda. As fontes dos artigos e os links da gestão editorial são independentes da exibição desse gráfico.

## Fluxo comercial

A página apresenta o processo de design, os projetos, os serviços de IA e a proposta. O recibo usa a mesma coleção de cinco etapas para o avanço por rolagem e por teclado. Cada opção de serviço em `index.html` reúne o texto, as cinco entregas e a frase usada no link para WhatsApp. Não inclua dados de clientes nessas frases.

O menu **Blog** abre `/blog`. A âncora `#caderno` mostra as três leituras mais recentes na página principal. A primeira visita sem âncora exibe a marca enquanto os recursos chegam. O movimento respeita a preferência de redução e pode ser interrompido com um toque, uma tecla ou a rolagem.
