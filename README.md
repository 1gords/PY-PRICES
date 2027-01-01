# Tracker de preços do Paraguai

**Site:** https://1gords.github.io/PY-PRICES/

Site que mostra as ofertas das lojas do Paraguai, em dólar e em real, com histórico e avisos. **Cada card é uma oferta de uma loja só, com o link direto dela.**
Os preços vêm do [Compras Paraguai](https://www.comprasparaguai.com.br). O GitHub faz tudo sozinho e de graça: lê os preços a cada 6 horas, salva e atualiza o site.

## A tela
- **Fundo:** silhueta do mapa do Paraguai e uma luz suave que segue o mouse. Com "reduzir movimento" ligado no aparelho, só essa luz anda.
- **Banner:** placa de vidro com o título em letras de vidro, com o total de ofertas e lojas. Ao rolar, o título passa para a barra de cima.
- **Barra de cima:** botão do menu, há quanto tempo os preços foram lidos ("ATT HÁ 3H"; toque para ver detalhes e erros) e o dólar. Toque no dólar para trocar a cotação ou digitar a sua.
- **Menu lateral:** produtos acompanhados (com o menor preço de cada um), catálogo e backup. No PC ele fica fixo e pode ser recolhido nos ícones; no celular abre por cima.
- **Filtros:** painel preso embaixo. Recolhido, mostra um resumo do que está filtrado.

## As duas abas
- **Catálogo:** todas as ofertas das categorias escolhidas (perfumes, celulares, TVs, tablets, periféricos, peças de PC, roupas, tênis e acessórios). Lido 1 vez por dia; a leitura completa leva entre 1 e 5 horas, porque o robô respeita o limite de velocidade do site. Se parar no meio, continua de onde estava. O mesmo produto aparece uma vez para cada loja.
- **Acompanhados:** o que você escolheu, com gráfico, preço-alvo e avisos. Lidos a cada 6 horas.

O link de cada oferta abre o anúncio daquela loja no Compras Paraguai, que tem o botão "Ver no site da loja". **Copiar** leva nome, loja, preço e esse link.

## Marcas
O menu **Marca** mostra só as marcas que existem no grupo ou na categoria aberta, com a quantidade de ofertas. Funciona nas duas abas.

O site não informa a marca de cada anúncio, então ela é achada pelo **nome do produto**. Anúncio sem marca conhecida no nome fica em **Marca não identificada**. Para acrescentar uma marca, edite a lista em `public/marcas.js`.

## Lojas confiáveis
- Toque na ☆ ao lado do nome da loja, ou no botão **Lojas confiáveis**, que mostra a lista com busca.
- As ofertas delas ganham o selo **Loja confiável**. **Filtrar por loja** e **Apenas lojas confiáveis** valem nas duas abas.
- A lista fica salva só naquele navegador.

## Usar no PC
- **Ligar:** dois cliques em `abrir.bat`. Ele abre a tela (http://127.0.0.1:5010) e lê os acompanhados a cada 6 horas e o catálogo 1 vez por dia, enquanto a janela preta estiver aberta. Se ficou desligado por mais de 6 horas, lê assim que ligar.
- **Desligar:** feche a janela preta.
- **Ler os preços agora:** abra o PowerShell nesta pasta e rode `.venv\Scripts\python scraper.py` (cerca de 2 minutos).
- **Ler o catálogo agora:** `.venv\Scripts\python catalogo.py` (pula o que já foi lido nas últimas 20 horas). Só com o `abrir.bat` desligado, para não ler em dobro.
- **Rodar os testes:** `.venv\Scripts\python test_scraper.py` `.venv\Scripts\python test_catalogo.py` e `node test_tela.js` (este precisa do Node instalado)

Instalar do zero em outro PC: `python -m venv .venv` e depois `.venv\Scripts\python -m pip install -r requirements.txt`.

## Escolher as categorias do catálogo
Edite `config/catalogo.json`. Cada categoria é `"endereço": "nome na tela"`. O endereço é o que vem depois de comprasparaguai.com.br na página da categoria (`/drone/` → `"drone"`).

## Escolher os produtos acompanhados
1. No site, marque **Acompanhar** nos produtos que quiser. Desmarque para tirar.
2. Toque em **Enviar**, na barra de baixo. O GitHub abre um pedido já preenchido.
3. Toque em **Create**. Em uns 5 minutos os produtos aparecem na aba Acompanhados.

- É preciso estar conectado no GitHub com a conta dona do repositório. Pedidos de outras pessoas são ignorados.
- A lista é uma só, para todos os aparelhos. O que foi marcado e ainda não foi enviado fica só naquele navegador.
- Tirar um produto apaga o histórico dele. O limite é de 200 itens.
- Quem faz a mudança é o `acompanhar.py`; a resposta aparece no próprio pedido, na aba Issues.

### Preço-alvo
Na aba Acompanhados, abra **Histórico e preço-alvo**, escreva o valor em **Meu alvo US$** e toque em **Enviar**. Apagar o valor tira o alvo. O robô só usa o alvo depois do envio.

### Direto no arquivo
Edite `config/targets.json`. Cada item de `targets` é uma destas formas:

- **Por endereço:** `{ "category_id": "tvs", "product_url": "https://www.comprasparaguai.com.br/...", "target_usd": 300 }` (é o que o site cria)

- **Por busca:** `{ "category_id": "celulares", "search_term": "iphone 17 pro 256gb", "target_usd": 1000 }`
- **Por categoria do site:** `{ "category_id": "drones", "category_url": "https://www.comprasparaguai.com.br/drone/", "limit": 3 }`

Regras importantes:
- Todas as palavras da busca precisam estar no endereço do produto. Escreva como o site escreve e **confira o nome que apareceu na tela**: "redmi note 15 pro" pode trazer o "Pro Plus".
- O produto escolhido na primeira leitura fica fixo, para o histórico não misturar modelos. Para trocar, mude o texto da busca.
- `target_usd` (opcional) é o preço que dispara aviso. `category_id` precisa existir em `categories`.
- `"watched": false` (opcional) continua lendo o item, mas sem avisos.
- Uma busca ou categoria traz o produto com **todas as lojas**; cada loja vira um card, e o alvo vale para o menor preço entre elas.
- `alerts_config`: liga e desliga os avisos (`enabled`), a queda (`price_drop`) e o alvo (`target_reached`). `cooldown_days` é por quantos dias não repetir um aviso igual ou pior.

## Como roda na nuvem
Já está publicado em https://github.com/1gords/PY-PRICES, em repositório **público** (é o que deixa tudo grátis). Qualquer pessoa pode ver o código, a lista de produtos e os preços-alvo, então nunca escreva senha, chave ou dado pessoal nos arquivos.

- **Acompanhar:** aba [Actions](https://github.com/1gords/PY-PRICES/actions). "Acompanhados" e "Catálogo" rodam sozinhos; o GitHub pode atrasar um pouco os horários.
- **Ler agora:** Actions → Acompanhados (ou Catálogo) → **Run workflow**.
- **Editar no PC:** rode `git pull` antes, porque o robô também salva no repositório. Depois de editar, envie com `git push`.
- **O ramo principal precisa ser o `main`:** os horários automáticos só funcionam no ramo principal.

Não precisa mais deixar o `abrir.bat` ligado.

## Avisos no Telegram ou Discord (opcional)
Em **Settings → Secrets and variables → Actions → New repository secret**, crie (nunca escreva esses valores nos arquivos):

| Nome | O que é |
|---|---|
| `DISCORD_WEBHOOK_URL` | Endereço criado em: canal do Discord → Editar → Integrações → Webhooks |
| `TELEGRAM_BOT_TOKEN` | Código que o @BotFather dá ao criar um bot |
| `TELEGRAM_CHAT_ID` | Número da sua conversa com o bot |

Só avisa de item acompanhado, e só quando o menor preço **cai** em relação à última leitura ou **chega no preço-alvo**. O alvo avisa uma vez, e de novo só se o preço subir e voltar. Em "Atualizado há…", no topo do site, aparece se cada canal está ligado.

## O que é cada arquivo
| Arquivo | Para que serve |
|---|---|
| `scraper.py` | O robô que lê o site, compara com a leitura anterior e avisa |
| `notifier.py` | Monta e envia os avisos do Telegram e do Discord |
| `catalogo.py` | O robô que lê as categorias inteiras |
| `acompanhar.py` | Muda a lista de acompanhados com o pedido enviado pelo site |
| `test_scraper.py`, `test_catalogo.py` | Testes dos robôs, sem internet |
| `config/catalogo.json` | Categorias do catálogo |
| `config/targets.json` | Sua lista de produtos acompanhados |
| `public/data/` | Os preços guardados (escrito pelos robôs; não editar) |
| `public/index.html`, `style.css`, `app.js`, `catalogo.js` | A tela |
| `public/icones/` | Ícones do menu (Google Material Symbols, licença Apache 2.0) e mapa do Paraguai (Natural Earth, domínio público) |
| `scr/` | Ícones desenhados pelo Lucas, usados na primeira versão do menu |
| `public/marcas.js` | Lista de marcas e a função que acha a marca pelo nome |
| `test_tela.js` | Testes das contas da tela |
| `buscar_catalogo.sh`, `salvar_catalogo.sh` | Trazem e enviam o catálogo do ramo `dados` do GitHub |
| `.github/workflows/` | Os despertadores do GitHub: `scraper.yml` (acompanhados), `catalogo.yml` (catálogo), `acompanhar.yml` (muda a lista quando você envia) e `publicar.yml` (atualiza o site) |
| `local.py` | Roda tudo no PC: tela + leitura a cada 6 horas |
| `abrir.bat` | Atalho que liga o `local.py` e abre a tela |

## Bom saber
- **Onde ficam os dados na nuvem:** no próprio repositório. Os acompanhados ficam no ramo `main`; o catálogo fica num ramo separado, `dados`, que guarda só a versão mais nova.
- "Maior queda" e "Só os que baixaram" mostram mudanças dos últimos 7 dias.
- Nos campos de preço, `1.200` é mil e duzentos. Em "Meu dólar", `5.659` é cinco reais e sessenta e seis centavos.
- Se um aviso falhar no envio, ele vai na rodada seguinte.
- O dólar vem da AwesomeAPI. Se ela falhar, vem do Banco Central, que só tem o comercial; o turismo fica com o último valor e a data ao lado.
- Acompanhar uma oferta do catálogo segue só aquela loja, e o histórico começa do zero.
- Foto que falta ou não abre vira um ícone, sem atrapalhar o resto.
- O catálogo não manda avisos e não tem gráfico: guarda o preço antes da última mudança e o menor já visto.
- No catálogo, preços muito baixos podem ser erro de cadastro do site; não há filtro para eles ali.
- A variação ▼/▲ é a última mudança de preço daquela oferta, mostrada por 7 dias.
- Oferta que some da página do produto conta como "indisponível".
- Se a leitura de um produto falhar, os dados anteriores ficam na tela com o selo **DADO ANTIGO**.
- Antes do início do acompanhamento, o histórico é o menor preço de cada mês segundo o site. Valores absurdos (menos da metade do normal) são descartados.
- Às vezes o site mistura outro produto na lista (já apareceu um controle de Xbox entre celulares). Por isso o robô ignora ofertas abaixo da metade do preço típico; uma promoção real tão grande também seria ignorada. Confirme antes de comprar.
- Se o site pedir calma (erro 429), o robô espera e fica mais lento. Se recusar o acesso (erro 403), ele **não tenta contornar**: registra o erro e mantém os dados antigos. O navegador reserva (Playwright) só entra se a página vier vazia.
- As fontes da tela vêm do Google Fonts. Sem elas, o site usa as do próprio aparelho.
- R$ é só a conversão do dólar, sem imposto nem frete.
