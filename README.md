# Petal & Stem

Loja virtual responsiva de uma floricultura. O código-fonte da interface fica em `frontend/src/`, e o TypeScript gera em `dist/` o JavaScript que roda no navegador. A loja não depende de bibliotecas JavaScript em tempo de execução. A API REST em Python fica em `backend/`.


**Demonstração local.** Inicie o servidor com os comandos da próxima seção e abra o [cliente REST](http://127.0.0.1:8000/cliente).

1. Clique em **Entrar ou criar conta** e entre com uma conta de cliente.
2. Em **Novo pedido**, escolha um buquê e uma data disponível. Use o código postal `97201` e clique em **Criar pedido demonstrativo**.
3. Mostre o JSON na tela. O campo `id` identifica o pedido, `status` começa em `recebido` e `total_cents` informa o total em centavos. Use o mesmo identificador em **Consultar pedido** para ler o registro salvo.
4. Abra a [documentação interativa](http://127.0.0.1:8000/docs) e localize `POST /api/pedidos`. Compare os itens enviados pelo formulário com o esquema da resposta HTTP 201. O [contrato JSON local](http://127.0.0.1:8000/openapi.json) também funciona sem acesso à internet.

## Backend Python — execução local

O projeto agora inclui uma API REST com **FastAPI e SQLite**, catálogo inicial,
criação e consulta de pedidos, atualização de estado e validação das entregas.
Inclui cadastro, login e logout com sessão em cookie HttpOnly. Cada cliente
acessa apenas seus pedidos; administradores gerenciam as etapas de todos eles.
O backend é organizado em `routes/`, `controllers/`, `queries/` e `schemas/`.
A loja e o cliente demonstrativo usam português do Brasil, inclusive datas,
nomes dos buquês e mensagens. Os valores continuam em dólares americanos (USD)
e a entrega ilustrativa mantém a área de Portland.
Requer Python 3.11 ou superior. Na pasta `Floriar`, execute:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

- **Cliente da API:** http://127.0.0.1:8000/cliente
- **Entrar ou cadastrar:** http://127.0.0.1:8000/conta.html
- **Documentação interativa:** http://127.0.0.1:8000/docs
- **Contrato OpenAPI JSON:** http://127.0.0.1:8000/openapi.json
- **Loja original:** http://127.0.0.1:8000/

O banco `backend/data/store.sqlite3` é criado automaticamente na primeira
inicialização. Os pedidos persistem após reiniciar o servidor. A página `/cliente`
consome a API e cria pedidos demonstrativos no banco. Na loja em `/`,
o carrinho local envia o pedido à API ao concluir a compra. Não há pagamento ou
entrega real em nenhum dos fluxos. Não é necessário iniciar o servidor Node para
usar a API e o cliente no navegador.

Cadastre sua conta em `/conta.html`. Para tornar uma conta administradora,
execute no terminal local (substituindo o e-mail pela conta cadastrada):

```powershell
.venv\Scripts\python.exe -m backend.create_admin --email seu-email@example.com --promote
```

Não há conta administrativa ou senha padrão. O catálogo e o carrinho local
continuam públicos; a criação e consulta de pedidos na API exigem login.
Se usar `npm run dev`, mantenha o backend na porta 8000. O servidor Node na
porta 4173 encaminha as requisições para a mesma API, com as mesmas contas e
pedidos. Se iniciar a API em outra porta, defina `PETAL_API_PORT` no terminal
do Node antes de executar `npm run dev`.

Veja [documentação do backend e exemplos JSON](backend/README.md) e
[diagramas do projeto](DIAGRAMAS.md).

Para testar o backend:

```powershell
.venv\Scripts\python.exe -m pip install -r requirements-test.txt
.venv\Scripts\python.exe -B -m unittest discover -s tests -p "test_*.py" -v
```

## Executar a loja localmente

```sh
npm ci
npm run dev
```

Abra **http://127.0.0.1:4173**. Para publicar a interface em outro serviço de hospedagem estática, execute `npm run build` e publique a pasta `dist/`. Os endereços dos produtos usam fragmentos de URL, como `/#bouquet/sunflower`, e podem ser salvos como favoritos sem regras de reescrita no servidor.

## Funcionalidades

- Página inicial com imagens florais originais, coleção da estação, atalhos por ocasião, história do estúdio, planejamento de assinaturas, perguntas sobre entregas e janelas com as políticas da loja.
- Páginas de cinco buquês, incluindo girassóis, com opções de cor e tamanho, descrição opcional do arranjo, cartão para presente e vaso de vidro opcional.
- Filtros combinados por ocasião, orçamento, cor e disponibilidade, além de um assistente em três etapas que sugere buquês dentro do orçamento.
- Consulta de entrega por código postal de Portland, com frete por buquê, prazos de preparo, dias de fechamento, limites de capacidade e agendamento para os próximos 30 dias.
- Carrinho salvo no navegador, com ajuste de quantidade, remoção de itens, edição de mensagens e datas de entrega, validação das datas salvas e finalização de pedidos demonstrativos.
- Planejamento de assinatura salvo no navegador. Salvar um plano apenas registra as preferências.
- Janelas operáveis pelo teclado, gerenciamento de foco, formulários com rótulos, indicador de foco visível, suporte à preferência por movimento reduzido, imagens responsivas e fontes hospedadas no próprio projeto.

## Limites do protótipo

A floricultura é fictícia. A história do estúdio, os preços em USD, os contatos, os horários, os produtos, a capacidade de atendimento e a área de entrega em Portland são ilustrativos. A finalização da compra salva um pedido demonstrativo na conta conectada. A loja funciona sem cobrança ou ativação de assinaturas. As escolhas do carrinho e do plano de assinatura ficam no navegador. Para operar comercialmente, seria preciso integrar estoque, cobertura e capacidade de entrega em tempo real, validação de endereços, cálculo de impostos, um serviço de pagamento que permita compras sem cadastro e o gerenciamento de pedidos e assinaturas. As políticas e os dados comerciais ilustrativos também precisariam ser substituídos.

As datas de entrega seguem o fuso de Portland (`America/Los_Angeles`), independentemente do fuso de quem visita a loja. O frete por buquê custa US$ 6 para os códigos postais 97201 e 97202 e US$ 9 para os códigos de 97203 a 97206. O prazo padrão de preparo é de dois dias. O buquê Espírito Livre exige cinco dias. A loja fecha aos domingos e às segundas-feiras. Para demonstrar o limite de capacidade, a agenda considera lotada a data de dez dias à frente quando ela cai em um dia de funcionamento. As datas salvas são verificadas novamente antes da revisão do pedido.

## Validação

```sh
npm run check
npm test
npx playwright test
```

Os testes no navegador usam o Microsoft Edge instalado (`channel: 'msedge'`). Eles cobrem o fluxo do carrinho, erros de entrega, datas vencidas, filtros, recomendações do assistente, fechamento de janelas pelo teclado, persistência do plano de assinatura, telas estreitas, carregamento de imagens, dados corrompidos no armazenamento local e verificações automatizadas das WCAG com o axe. O comando `node scripts/inspect-site.mjs` gera capturas para computador e celular em `.cache/`. As verificações automáticas de acessibilidade complementam a revisão manual.

## Imagens e tipografia

As imagens florais foram criadas com a ferramenta integrada **imagegen**, copiadas para `dist/assets/` e compactadas no formato WebP. Os arquivos originais foram preservados na pasta de geração.

| Arquivo | Conteúdo |
| --- | --- |
| `dist/assets/hero.webp` | Arranjo de jardim em vaso de terracota iluminado pelo sol |
| `dist/assets/studio.webp` | Bancada de trabalho da floricultura |
| `dist/assets/sunday-morning.webp` | Buquê em tons de creme e amarelo-manteiga |
| `dist/assets/garden-party.webp` | Buquê em tons de pêssego, rosa e coral |
| `dist/assets/softly-spoken.webp` | Buquê em tons de rosa-claro e malva |
| `dist/assets/wild-at-heart.webp` | Buquê em tons de bordô e ferrugem |
| `dist/assets/sunflower.webp` | Buquê de girassóis amarelos, margaridas e eucalipto |
| `dist/assets/*-detail.webp` | Fotos de cada buquê visto de cima |
| `dist/assets/*-small.webp` | Miniaturas otimizadas para diferentes tamanhos de tela |

As instruções usadas para gerar as imagens estão em [ARTWORK.md](ARTWORK.md). As fontes Cormorant Garamond e DM Sans são hospedadas no próprio projeto, com suas licenças SIL Open Font License em `dist/assets/`. O símbolo da flor e a ilustração botânica são arquivos SVG.

## Estrutura do código

- `dist/index.html` reúne a página inicial, a navegação e a estrutura das janelas.
- `dist/styles.css` define os estilos da loja e a adaptação a diferentes tamanhos de tela.
- `frontend/src/shop.ts` contém o catálogo demonstrativo, os preços, as regras para datas, os filtros e a validação dos dados.
- `frontend/src/app.ts` controla a navegação, os formulários, as janelas, o assistente de escolha, o carrinho e o armazenamento local.
- `.openai/hosting.json` identifica o projeto no Sites e configura a publicação dos arquivos estáticos.

Edite os módulos em `frontend/src/`. Rode `npm ci` para instalar o compilador e `npm run build` para gerar o JavaScript em `dist/`. O comando `npm run dev` compila antes de iniciar a prévia. Os arquivos JavaScript gerados são versionados para permitir a execução pelo FastAPI sem Node.js. Se estiver usando o FastAPI diretamente, rode `npm run build` depois de editar o TypeScript.
