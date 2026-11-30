# Estudo Saúde — projeto educacional

Aplicação de estudo com frontend estático, API REST em Node.js/Express, MySQL e cálculo didático executado em Python. A API do Node chama o script Python; não há um segundo servidor Flask nem arquivos `server.js` duplicados.

> **Aviso:** a calculadora é apenas educacional. Não é dispositivo médico e não deve ser usada para decidir, preparar ou administrar tratamento. Verifique prescrição, unidades, concentração e protocolos com profissionais habilitados.

## Requisitos

- Node.js 18 ou superior
- Python 3.10 ou superior
- MySQL 8 (ou versão compatível)
- Navegador moderno; câmera QR requer HTTPS (ou localhost) e permissão

## Configuração local

1. Crie o banco e as tabelas executando `database/schema.sql` no MySQL.
2. Crie um usuário MySQL próprio para a aplicação, em vez de usar `root`, e conceda acesso apenas ao banco `estudo_saude`.
3. Em `backend/`, copie `.env.example` para `.env` e informe os dados da conexão. O backend carrega esse arquivo automaticamente com `dotenv`.
4. Instale o conector Python de MySQL para importar o catálogo oficial:

   ```sh
   python -m pip install -r python-engine/requirements.txt
   ```
   O importador lê as variáveis do arquivo `backend/.env`.
5. Importe os registros de medicamentos da Anvisa para MySQL (o CSV oficial é baixado pelo script):

   ```sh
   cd backend
   npm run import:anvisa -- --dry-run
   npm run import:anvisa
   ```

   Na cópia da fonte testada em 1/11/2026, havia 228.869 linhas: 36.443 chaves de registro distintas pelo importador, das quais 12.452 estavam ativas; havia 21.223 nomes de produto distintos no total e 8.602 entre os ativos. São registros de produtos, não princípios ativos únicos; as quantidades mudam quando a Anvisa atualiza o CSV. A importação inclui registros ativos e inativos, sem deduplicar por princípio ativo; assim a pesquisa pode mostrar a situação regulatória. A contagem de produtos não significa 10 mil princípios ativos e não é conteúdo clínico. A importação é repetível e atualiza os registros por chave estável.
6. Instale e inicie a API:

   ```sh
   cd backend
   npm install
   DB_HOST=127.0.0.1 DB_USER=estudo_saude_app DB_PASSWORD='sua-senha' DB_NAME=estudo_saude npm start
   ```

   No Windows PowerShell, também pode configurar as variáveis `$env:DB_HOST`, `$env:DB_USER`, `$env:DB_PASSWORD` e `$env:DB_NAME` antes de `npm start`.
7. Sirva `frontend/` por um servidor estático (por exemplo, `python3 -m http.server 5500` dentro da pasta `frontend`) e abra `http://localhost:5500`. Na tela Medicamentos, configure a URL base da API Node (local: `http://localhost:3000`).
8. Confirme `GET http://localhost:3000/api/health`. A câmera QR funciona em HTTPS ou localhost; conceda permissão ao navegador.

## Rotas

- `GET /api/health` — estado da API e conexão MySQL
- `GET /api/medications` — lista de medicamentos educacionais cadastrados
- `GET /api/medicines/stats` — totais do catálogo e horário da última importação
- `GET /api/medicines/search?q=paracetamol&limit=20` — pesquisa o catálogo importado da Anvisa
- `GET /api/medicines/qr?code=...` — consulta código de QR/código de barras previamente validado em `medicine_barcodes`
- `GET /api/user/:id` e `POST /api/user/score` — temporariamente desativados (HTTP 503) para proteger dados e pontuações. Para reativá-los com segurança, é necessário implementar autenticação individual, controle de acesso por usuário e proteção contra abuso.
- `POST /api/calculate-infusion` — calcula vazão; JSON com `dose` (mcg/kg/min), `weight` (kg), `drug_mg` (mg) e `volume_ml` (mL), todos maiores que zero

## Execução rápida com Docker

1. Copie `.env.example` para `.env` e altere as duas senhas.
2. Na raiz do projeto execute `docker compose up --build -d`.
3. Abra `http://localhost:3000`.
4. Para importar o CSV da Anvisa, execute `docker compose --profile import run --rm importer`.

MySQL guarda os dados em volume persistente `mysql_data`. A primeira inicialização cria o schema. Não use `docker compose down -v` se quiser preservar o banco. O serviço `importer` mantém o CSV público baixado em `database/data/` para reutilizá-lo nas execuções; esse arquivo grande é ignorado pelo Git.

## Catálogo e QR

- O importador oficial é `database/imports/import_anvisa_medicines.py`; a fonte é o arquivo público `DADOS_ABERTOS_MEDICAMENTOS.csv` da [Anvisa](https://dados.anvisa.gov.br/dados/), atualizado pela própria agência.
- O CSV apresenta registros de produtos, nome, princípio ativo, classe terapêutica, empresa e situação. Não inclui necessariamente posologia, indicações clínicas detalhadas nem códigos GTIN/QR; o projeto não inventa esses dados.
- O leitor lê QR, EAN/UPC, Code 128 e Data Matrix, com câmera ou imagem. A decodificação não prova autenticidade nem identifica medicamento automaticamente: uma embalagem só é relacionada ao catálogo quando houver associação validada em `medicine_barcodes`. Nunca use o leitor como confirmação para administrar medicamento.
- `medications` mantém os resumos educativos manuais existentes; `anvisa_medicines` é o catálogo regulatório importado e separado.

## Atlas anatômicos

`frontend/atlas.html` usa uma interface imersiva adaptada para celular: cena escura em tela cheia, seleção na lista ou por toque, enquadramento, isolamento, ocultação/restauração e ajuste de transparência. Atualmente há 11 malhas selecionáveis de seis tipos de órgão (parede cardíaca, cinco lobos pulmonares, fígado, estômago, pâncreas e dois rins); a cena não é um inventário completo e não inclui, por exemplo, baço ou rede vascular completa. Os modelos BodyParts3D são de referência masculina, simplificados, com atribuição/licença CC BY-SA 2.1 Japão descritas em `frontend/models/ATRIBUICAO.md`. `frontend/atlas-ossos.html` é um esquema 3D feito de formas geométricas aproximadas e organiza informações em 16 grupos; não modela 206 ossos individualmente. `frontend/atlas-ossos-detalhado.html` oferece, por opção explícita, uma malha NIH 3D (3DPX-016838, My Segmenter, CC BY 4.0; 9,2 MiB). O arquivo é carregado sob demanda para preservar a página leve, mas é uma malha única sem seleção por osso. Nenhum dos atlas é validado para diagnóstico, planejamento ou decisão clínica.

### Fisiologia em movimento (animação didática no tempo)

`frontend/atlas-animado-3d.html` reutiliza as 11 malhas existentes do BodyParts3D (licença e atribuição em `frontend/models/ATRIBUICAO.md`) e movimenta a parede cardíaca e os cinco lobos pulmonares por alteração de escala. Possui seleção, controles de velocidade, pausa e câmera lenta. O movimento é ilustrativo e não representa movimento anatômico ou simulação fisiológica validada. É uma demonstração 3D ao longo do tempo, não um corpo completo: não adiciona novos órgãos nem prevê funções reais. Depende de WebGL e bibliotecas 3D externas; quando indisponível, a página leve em Canvas 2D é uma alternativa.

`frontend/atlas-cardiorrespiratorio.html` acrescenta uma página independente com dois módulos interativos em Canvas 2D: ciclo cardíaco e condução elétrica esquemática; mecânica respiratória e zoom conceitual da troca alveolar. Aqui, “4D” significa uma ilustração 2D animada ao longo do tempo — não é reconstrução anatômica 3D/4D, imagem médica nem simulação clínica. Os controles alteram apenas o ritmo visual. A página sinaliza os sistemas planejados que ainda não têm simulação e mantém intactos os atlas 3D existentes. Referências científicas e limitações estão indicadas na própria página.

## Hospedagem

O GitHub pode armazenar o código e publicar o frontend estático via GitHub Pages; ele **não executa** a API Node nem o MySQL. O frontend hospedado deve apontar para uma API Node pública em HTTPS, e `CORS_ORIGIN` deve incluir o domínio exato dessa página. Para que todos os recursos funcionem publicamente, publique API e banco em serviços próprios, configure as variáveis secretas e permita no CORS apenas o domínio do frontend. Nunca envie `.env`, senhas ou dados pessoais para o repositório.


## Instalar no celular (PWA)

Depois que as alterações forem integradas à `main` e o workflow **Publicar app web instalável** terminar com sucesso, abra no celular a página do GitHub Pages do projeto:

`https://horaquytsume.github.io/estudo-saude-fullstack/`

- **Android:** abra o link no Chrome e escolha **Instalar app** (ou **Adicionar à tela inicial**) no menu do navegador.
- **iPhone:** abra o link no Safari, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.

O pacote é um PWA: não é um APK nem um app publicado na Play Store/App Store. O shell e os arquivos estáticos podem ser mantidos em cache para abrir offline depois da primeira visita. **Consultas do catálogo Anvisa e resolução de códigos QR precisam de uma API Node.js e banco MySQL hospedados, acessíveis por HTTPS**; o GitHub Pages publica apenas a interface. A URL da API pode ser configurada na aba Remédios. A câmera QR depende de HTTPS e permissão do dispositivo. Não são armazenadas respostas de API no cache offline.

## Testes automáticos

A CI executa testes unitários da calculadora Python e testes HTTP do backend (com banco mockado em Node), valida a carga do schema em MySQL 8.4, constrói as imagens Docker e faz um smoke test da API contra MySQL. Esses testes não validam o conteúdo clínico, as formas do atlas, todos os navegadores, desempenho sob carga nem a segurança completa; não use o software para tratamento.
