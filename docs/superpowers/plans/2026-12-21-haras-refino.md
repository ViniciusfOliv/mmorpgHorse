# Refino do Haras, proposta A "Piquete do casal" — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** esperando a aprovação do Vinicius. Ele escolheu a proposta A em 2026-12-21 ("Seguir com a A"). As decisões
H2 a H13 ainda não foram respondidas: o plano usa a recomendação de cada uma (tabela logo abaixo). Nenhum código de
`prototype/src` foi escrito.

**Goal:** o Haras vira uma tela só, sem rolagem no celular: os dois pais vivos, frente a frente no pasto de dia, o
"Potro previsto" logo abaixo e um botão verde com o preço dentro. Listas e detalhes saem da tela e passam a abrir em
gaveta. Nenhuma regra, preço, número, sorteio ou campo do save muda.

**Architecture:**
- A cena deixa de ser a imagem `cenas.haras` e passa a ser o pasto do Estábulo (`prototype/src/pasto.js`:
  `Pasto.assa` + `Pasto.cena`), com uma geometria nova e pura para dois cavalos de frente um para o outro (`Pasto.par`).
  O nascimento usa a geometria que já existe (`Pasto.lugares` com `n: 3`: o potro na frente, os pais no meio).
- A **gaveta** é uma peça nova e genérica do `game.js` (`ui.gaveta`, `gavetaHtml`), a mesma que a ficha do cavalo vai
  usar (`linguagem-comum-ficha-haras.md`, item 4): folha que sobe de baixo no celular, painel fixo da direita no PC.
- As ações que gastam (`cruzar`, `troca`, `troca-sim`), o `harasPair`, o `harasFoal` e as condições do `harasProblems`
  **não mudam**. Só muda o HTML que o `renderHaras` devolve, o desenho da cena e o estado de interface (`ui.haras`).
  Os nomes de ação e os atributos (`data-acao`, `data-kind`, `data-id`) de hoje ficam, para os outros testes do jogo
  continuarem achando os botões.
- Ordem: Tarefas 1 a 7 fazem a tela; a Tarefa 8 fecha as regressões e tira o que ficou sem uso; a Tarefa 9 é a
  revisão final do Fable, as capturas oficiais e o `check.sh`.

**Tech Stack:** HTML/CSS/JS sem dependências, Canvas 2D, Node (`pasto-test.mjs`, `sim-test.js`), Playwright
(`prototype/tools/ui-test.mjs`, `fluidez.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-21-haras-refino-estudo.md` (§4 "Comum às três", §4 A, §5, §7, §9).
**Prévia (a referência visual e de texto):** `docs/superpowers/specs/anexos/2026-12-21-haras-previa/` — `previa.js`
(função `telaA` e as que ela chama) e `previa.css` (regras `.pa`, `.gaveta`, `.linha`, `.previsto`, `.acao`, `.nasc`).
Onde este plano não fixa um texto ou uma medida, vale o que a prévia mostra na proposta A. Linguagem comum com a ficha:
nota `linguagem-comum-ficha-haras.md` (v2) na pasta de notas da coordenação.

## O que muda para o jogador

1. O Haras abre com os dois cavalos no pasto, sem o fundo azul de painel. O seu cavalo já vem escolhido.
2. A lista de parceiros, a troca do seu cavalo e os detalhes abrem em gaveta (no PC, no painel da direita).
3. A "Calculadora" vira o cartão "Potro previsto": uma barra de raridade, três fichas de estrelas, elemento e skills.
4. O botão principal é verde, diz o preço ("Cruzar · 🪙 313") e fica sempre visível acima da barra de abas (hoje ele
   fica escondido atrás dela no celular).
5. Embaixo do botão, uma linha diz o que muda ("Gasta 1 cruza de Brasa (fica com 1) · vaga 3/4 → 4/4") ou por que
   ele está apagado.
6. O potro nasce no mesmo pasto, com uma revelação curta que dá para pular, e o cartão mostra onde ele caiu nas chances.
7. A confirmação da Troca passa a dizer o que se perde.

## Decisões assumidas (H2 a H13: a recomendação do estudo)

Se o Vinicius trocar alguma, a coluna da direita diz o que muda no plano.

| | Assumido | Se ele escolher outra coisa |
|---|---|---|
| **H2** | Troca = interruptor "Cruzar \| Troca" no palco, vermelho quando ligado, com fita de aviso e confirmação. **As opiniões divergem aqui** (o Gemini e um revisor preferem entrada separada). | Entrada separada: a Tarefa 5 troca o interruptor por um botão "Troca…" na gaveta "Qual cavalo seu?"; o resto fica. |
| **H3** | Estrelas já combinadas com a raridade (um número por estrela); a conta por extenso fica em Detalhes. | "Como hoje": a Tarefa 4 mostra a frase "se mantiver a raridade"; a `Breed.grauTotal` da Tarefa 1 sai. |
| **H4** | O cartão se chama "Potro previsto". | Só o título muda. |
| **H5** | Placa de madeira (`.estb-cartao`). | Papel creme: só CSS, na Tarefa 4. |
| **H6** | Nascimento com revelação curta (~1,5 s), pulável. | Cartão parado: a Tarefa 6 perde os passos da revelação. |
| **H7** | Botão principal do nascimento: "Ver a ficha". | Troca a ordem dos botões. |
| **H8** | Estábulo cheio: aviso com "Abrir vaga" (leva ao Estábulo) e "Usar a Troca". | Comprar a vaga ali exige revisão da regra da loja (fora deste plano). |
| **H9** | PC junto, em duas colunas. | Celular primeiro: a Tarefa 7 vira outro ticket. |
| **H10** | A confirmação da Troca diz o que se perde. | Só os nomes: encurta o texto da Tarefa 5. |
| **H11** | Faixa de três passos só enquanto falta escolher. | Sempre, ou nunca: uma condição na Tarefa 5. |
| **H12** | Cartão mais leve: sem silhueta quando o casal está completo, skills numa linha, a estrela mais provável em destaque. | Como na prévia: a silhueta volta ao cartão. |
| **H13** | Tocar no cavalo do pasto abre a troca daquele cavalo. | Só a plaquinha abre: a Tarefa 2 tira os botões sobre os cavalos. |

## Global Constraints

- Nenhuma regra, preço, número ou campo do save muda. `state` não ganha campo; só `ui` (que não é gravado).
- O potro sai só da RNG da seed, **depois de pagar e gravar** (`harasFoal` dentro de `cruzar` e `troca-sim`, como
  hoje). A tela mostra chances (`Breed.odds`, sem RNG), nunca o resultado. Nada de `Math.random`.
- O Mítico nunca aparece na barra de chances; Detalhes diz "Mítico não nasce de cruzamento".
- O potro previsto nunca mostra pelagem: é "?".
- Sem dependência nova. Sem geração paga (nenhuma arte nova: tudo sai do `pasto.js`, dos sprites e dos ícones que existem).
- `prototype/dist/` e `docs/wiki.md` nunca à mão: `node prototype/build.mjs`, e commit junto com o `prototype/src/`.
- Preços exibidos vêm de onde vêm hoje: `BRD.rentalPrice(h)`, `BR.ownRegistration` (50), `BR.exchange` (50).
- Alvo de toque de 44 px no mínimo; botão principal com 48 px de altura; contraste de texto ≥ 4,5:1.
- Movimento reduzido (`reduced()`): cavalos parados, sem revelação, gaveta sem deslize.
- Texto direto sobre a grama não: todo texto do palco fica em plaquinha, fita ou botão com fundo.
- Capturas oficiais (`prototype/screens/`) só na Tarefa 9, de propósito.
- Commits pequenos, em português, no imperativo, no ramo `claude/haras-refino-cb67f8`. Sem push, merge ou PR sem o Vinicius.
- Implementação com o Opus; a revisão final é do Fable, só leitura (`.claude/skills/revisao-visual/SKILL.md`, passos 7 e 8).
- Durante as tarefas, só os testes rápidos indicados em cada uma; o `./scripts/check.sh` roda uma vez, na Tarefa 9, em segundo plano.

## Review Focus

Entradas que o estudo não descreve e que mais provavelmente pegam um jogador. Cada linha tem o teste na tarefa dona.

1. **Sala aberta (`state.pending`)** ao entrar no Haras: botão apagado com o motivo, atalho "Ir ao páreo", nenhum débito (Tarefa 5).
2. **Estábulo com um cavalo só, ou nenhum com cruzas:** palco com um cavalo (ou vazio), aviso claro, sem erro de script; Troca sem cavalo do sexo oposto (Tarefas 2 e 5).
3. **Gaveta aberta quando algo muda por fora:** "voltar" do navegador, troca de aba do jogo, save adotado de outra aba (`adoptExternal`): a gaveta fecha, o foco não some, não sobra fundo escuro (Tarefa 3).
4. **Tela baixa (360×640) e nome comprido (20 letras):** a plaquinha não estoura, o botão principal continua inteiro acima das abas (Tarefas 2 e 7).
5. **Dois toques rápidos em "Cruzar" e toque durante a revelação:** um potro só, um débito só; o toque na revelação só pula a animação (Tarefa 6).

## Textos fixos

| Onde | Texto |
|---|---|
| Voltar | "‹ Rancho" ou "‹ Estábulo" (`ui.harasDe`) |
| Plaquinha vazia | "＋ Escolher parceira" / "＋ Escolher parceiro" (o sexo oposto ao do seu cavalo); linha de baixo: "toque aqui" |
| Plaquinha cheia, 2ª linha | "Nv N · cruzas ●●" · aluguel: "Nv N · aluguel 🪙 P" · na Troca: "Nv N · sai na troca" |
| Fita da Troca | "Na Troca os dois pais saem do estábulo" |
| Cartão vazio | "Escolha a parceira: as chances de raridade, estrelas, elemento e skills do potro aparecem aqui, antes de pagar." |
| Botão | "Cruzar · 🪙 P" · Troca: "Trocar os dois por um potro · 🪙 50" |
| Linha do que muda | "Gasta 1 cruza de A (fica com N)" + " e 1 de B" (parceiro seu) + " · vaga X/Y → X+1/Y" · Troca: "Os dois pais saem; o potro fica com a vaga de um deles." · sem par: "Falta escolher a parceira." |
| Confirmação da Troca | "**A (Nv n)** e **B (Nv n)** saem do estábulo para sempre e viram um potro de nível 1." + (se um deles ocupa uma vaga de `state.afk`) " O treino AFK deles para; o que renderam fica no baú." + (se um deles é a ativa) " O potro passa a ser a sua montaria ativa." Botões: "Sim, trocar" (perigo) e "Cancelar". |
| Avisos | "Termine o páreo aberto antes de cruzar." [Ir ao páreo] · "Estábulo cheio (X/Y): o potro precisa de uma vaga." [Abrir vaga] [Usar a Troca] · "Falta Ouro: você tem X e isto custa Y." · reserva: o `reservaTxt()` de hoje · "Nenhum cavalo seu pode cruzar agora (sem cruzas restantes)." [Usar a Troca] |
| Gavetas | "Qual cavalo seu?" · "Escolha a parceira de A" / "Escolha o parceiro de A" · "Detalhes do potro previsto" |
| Ordem | "Ordem: preço ⇅" / "Ordem: chance ⇅" |
| Nascimento | faixa "Nasceu X!"; cartão: "Onde caiu nas chances", "R · tinha P% de chance"; botões "Ver a ficha de X", "Tornar ativa" / "É a ativa ✓", "Cruzar de novo" |

Os textos das abas de Detalhes são os do `calcHtml` de hoje, redistribuídos (Tarefa 4).

---

### Task 1: As duas contas puras (`Pasto.par` e `Breed.grauTotal`)

**Files:**
- Modify: `prototype/src/pasto.js` (ao lado de `lugares`; exportar no objeto do fim)
- Modify: `prototype/src/breed.js` (ao lado de `odds`; exportar)
- Test: `prototype/tools/pasto-test.mjs`, `prototype/tools/sim-test.js`

**Interfaces:**
- Produces: `Pasto.par({ W, H, k }) -> { z, lugares: [esq, dir], ordem: [0, 1] }`. Cada lugar tem os mesmos campos
  dos de `Pasto.lugares` (`plano: 'frente'`, `cx`, `base`, `z`, `espelha`, `caixa`, `cabeca`, `pasta`). `esq.espelha
  === false` (olha para a direita), `dir.espelha === true`. O mesmo `z` nos dois: **o maior inteiro, de
  `escalas(k).frente` para baixo até `escalas(k).meio`, em que o casal cabe** (na escala da frente dois cavalos não
  cabem num celular de 360 px: a `CAIXA` tem 90 px de molde). Com `s = z / k`: `dmin = ceil(CABECA.dir * s + 2)` (as
  cabeças a 4 px de arte ou mais), `dmax = floor(min(round(W / 2), W - round(W / 2)) - CAIXA.dir * s)` (as caixas dentro da cena, também com `W`
  ímpar); o `z` cabe se `dmin <= dmax` **e** `base + CAIXA.topo * s >= 0` (o cavalo inteiro abaixo do topo da cena); se nem o do meio couber, fica o do meio com `d = dmin`. `d = clamp(round(W * 0.23), dmin, dmax)`;
  `cx = round(W / 2) ∓ d`. `base` = a do lugar da frente de `Pasto.lugares({ W, H, k, n: 1 })`. Determinística, sem estado.
- Produces: `Breed.grauTotal(f, m) -> { 1: p, 2: p, 3: p }` (somam 1). Para cada raridade com chance em
  `rarityOdds(f, m)`: acima da base (`min(order(f), order(m))`) soma em 1; abaixo, em 3; igual, reparte por
  `grauOdds(f, m)`. Não chama RNG, não muda `odds` nem `foal`.

- [ ] **Step 1: Testes que falham.** Em `pasto-test.mjs`, caso "par": para `W` em 240, 270, 300, 360, 480, 580 e `k` em 1, 2, 3, 4
  (com `H = 164`): as duas `caixa` cabem em `0..W`; as duas `cabeca` não se tocam (folga ≥ 4 px de arte); mesma `base` e
  mesmo `z`, com `escalas(k).meio <= z <= escalas(k).frente` e `z` máximo (com `z + 1` até a frente, o casal não
  caberia); `espelha` false/true; duas chamadas iguais devolvem JSON igual. Valores fixos: `W = 580, k = 2` dá
  `z = 3` (a escala da frente); `W = 240, k = 3` dá `z = 3`; `W = 270, k = 4` dá `z = 5`. Em `sim-test.js`, caso "grauTotal": soma 1
  (±1e-9); para um par em que `rarityOdds` só tem a raridade da base, `grauTotal` é igual a `grauOdds`; para os pares
  que o teste de `B.odds` já usa (linha ~1031), 20 000 `B.foal` com seeds seguidas dão a frequência de cada estrela a
  menos de 1,5 p.p. do `grauTotal`.
- [ ] **Step 2:** `node prototype/tools/pasto-test.mjs` e `node prototype/tools/sim-test.js` → falham por função inexistente.
- [ ] **Step 3:** implementar as duas funções e exportá-las.
- [ ] **Step 4:** os dois comandos passam. `node prototype/tools/corrida-referencia.mjs --check` continua passando.
- [ ] **Step 5:** `node prototype/build.mjs`; commit "adiciona a geometria do casal no pasto e as estrelas combinadas do potro".

### Task 2: O palco do casal

**Files:**
- Modify: `prototype/src/game.js` (`renderHaras` ~6480, `drawCenaAba`/`cavalosDoHaras` ~4418, `drawVitrine` como modelo
  ~4838, aquecimento do pasto ~4780, despacho de desenho das telas), `prototype/src/game.css` (bloco `/* haras */` ~1308)
- Modify: `prototype/src/pasto.js` (opção `semAnel` na `cena`; `CENAS` guarda 3 pastos em vez de 2)
- Test: `prototype/tools/ui-test.mjs` (bloco novo `haras-piquete`, incluído em `BLOCOS` na ordem em que aparece)

**Interfaces:**
- Consumes: `Pasto.par`, `Pasto.assa`, `Pasto.cena`, `pastoOpcoes`, `pastoCavalo`, `pastoDesenha`, `vivo`, `harasPair()`.
- Produces: `renderHaras()` devolve `<section class="tela tela--larga haras-tela" aria-labelledby="t-haras">` com
  `<div class="haras-palco">` (o pai do canvas) contendo: `h1#t-haras.sr[data-foco]` "Haras"; o botão
  `.haras-voltar[data-acao="haras-voltar"]` ("‹ Rancho" / "‹ Estábulo"); `<canvas data-haras-cena aria-hidden="true">`;
  as plaquinhas `button.haras-placa[data-lado="meu"|"par"]` e, sobre cada cavalo, `button.haras-toque[data-lado]`
  (transparente, mesmo destino da plaquinha, `tabindex="-1"` e `aria-hidden="true"`: o teclado usa a plaquinha).
  Nesta tarefa as plaquinhas ainda não abrem nada (a ação entra na Tarefa 3) e as caixas antigas (modo, listas,
  calculadora, barra) continuam abaixo do palco, funcionando.
- Produces: `drawHaras(cv)`: mede (`W` de 240 a 580 pela largura do palco; `H` = 164 px de arte no celular com janela
  de 700 px ou mais de altura, 132 abaixo disso; PC na Tarefa 7), assa o pasto, monta o `L` (`Pasto.par`) e desenha os
  cavalos do par a cada quadro (parados com `reduced()`). Sem parceiro, o lugar da direita mostra um **vulto** (a forma
  do 1º candidato de aluguel, ou do próprio cavalo, preenchida com a tinta do contorno a 45%) e um "?" em HTML.
  `harasVulto(h, vis, z) -> HTMLCanvasElement`, guardado por modelo.
- Produces (só nos builds de teste, entre `/*@teste:inicio*/` e `/*@teste:fim*/`): `cv.setAttribute('data-haras',
  JSON.stringify({ W, H, k, uids: [meu, par|null], vulto: bool, lugares: [{ cx, base, z, espelha, caixa }] }))`.
- Produces: `harasPasso()` no aquecimento, depois do passo do pasto: assa o pasto do Haras nas medidas da última cena
  (ou nas do Estábulo, na 1ª vez), para a troca de tela não assar no toque.

- [ ] **Step 1: Teste que falha** (`haras-piquete`, parte "palco", em 360×780 e 390×844, save com 3 cavalos):
  abrir o Haras pelo Rancho → existe `canvas[data-haras-cena]` e não existe `[data-cena-aba="haras"]`; `data-haras` tem
  `uids[0]` = a ativa e `vulto: true`; as duas caixas dentro de `0..W`; `.haras-voltar` diz "‹ Rancho" e tem ≥ 44 px;
  pelo Cruzar do Estábulo diz "‹ Estábulo". Escolhido um parceiro (pelas caixas antigas), `uids[1]` é ele e
  `vulto: false`. Dois quadros com 400 ms de intervalo diferem na região dos cavalos; com `reducedMotion: 'reduce'`
  são iguais. Review Focus 2: save com 1 cavalo → `uids` = [ele, null], sem erro no console. Review Focus 4: cavalo
  com nome de 20 letras em 360×640 → a plaquinha fica dentro do palco (`scrollWidth <= clientWidth`).
- [ ] **Step 2:** `node prototype/build.mjs && UI_SO=haras-piquete node prototype/tools/ui-test.mjs` → falha.
- [ ] **Step 3:** implementar o palco, o `drawHaras`, o vulto, o `harasPasso` e o CSS (`.haras-palco`, `.haras-placa`,
  `.haras-voltar`, `.haras-toque`; medidas da prévia: `previa.css`, `.pa .palco`, `.placa`, `.voltar`). No piquete a
  `Pasto.cena` recebe `semAnel: true` (nenhum dos dois está "em foco"); o anel só aparece sob o potro, no nascimento.
- [ ] **Step 4:** o bloco passa; `UI_SO=estabulo-pasto,rancho-metas node prototype/tools/ui-test.mjs` continua passando
  (o pasto do Estábulo não mudou e a 1ª ida a ele não assa de novo).
- [ ] **Step 5:** commit "põe o casal no pasto do Haras" (com o `prototype/dist/`).

### Task 3: A gaveta (peça comum) e as duas listas

**Files:**
- Modify: `prototype/src/game.js` (estado `ui.gaveta`; `go()`; o `keydown` do Esc ~2364; o `popstate` ~1423;
  `adoptExternal`; `renderHaras`; despacho de ações ~11077), `prototype/src/game.css`
- Test: `prototype/tools/ui-test.mjs` (bloco novo `haras-gaveta`; ajudante `harasEscolhe`)

**Interfaces:**
- Produces (genérico, sem "haras" no nome: a ficha do cavalo usa a mesma peça):
  - `ui.gaveta = null | { id: string, de: { acao: string, id: string|null } }` (`de`: o botão que abriu, para devolver o foco).
  - `gavetaHtml(id, titulo, corpoHtml, opts) -> string`, **pura**: não lê `ui.gaveta` nem outro estado; desenha o que
    recebe (quem decide se há gaveta é a tela que a chama). `opts.fixa` (PC, Tarefa 7): sem fundo e sem ✕.
    `opts.fechar = { acao, id }`: a ação do ✕ e do fundo; padrão `{ acao: 'gaveta-fechar' }`. Estrutura:
    `<div class="gaveta-fundo" data-acao="gaveta-fechar"></div><div class="gaveta" role="dialog" aria-labelledby="gaveta-t"
    data-gaveta="id"><div class="gaveta-cab"><h2 id="gaveta-t" tabindex="-1">…</h2><button class="gaveta-x"
    data-acao="gaveta-fechar" aria-label="Fechar">✕</button></div><div class="gaveta-corpo">…</div></div>`.
  - Nomes reservados para a ficha do cavalo, que **este plano não implementa** (nota `ficha-gaveta-pedidos.md`):
    `opts.embutida` (`.gaveta--embutida`: no fluxo, sem fundo, sem Tab preso), `opts.tira` (html no `.gaveta-cab`, antes
    do ✕), `opts.pe` (rodapé preso `.gaveta-pe`). O Haras não usa esses nomes para outra coisa, e o CSS da gaveta de
    folha fica sob `.gaveta:not(.gaveta--embutida)` para o modo embutido entrar depois sem desfazer regra.
  - `gavetaAbre(id, de)`, `gavetaFecha()` (redesenha e devolve o foco a `de` com `focusAction`).
  - Ações: `gaveta-abrir` (`data-id` = id da gaveta; `de` sai do próprio botão) e `gaveta-fechar`.
  - Fecha com: ✕ (44 px), toque no fundo, Esc, "voltar" do navegador (a gaveta aberta consome o `popstate` e a tela
    fica), `go()` para outra tela, save adotado de outra aba. Uma por vez: abrir outra troca o conteúdo.
  - Celular: `position: fixed`, de baixo, `max-height: 60vh` (`60dvh` onde existir), `z-index` acima da `.app-abas`
    (40), o corpo rola por dentro; o Tab não sai dela enquanto aberta. Ao abrir, o foco vai para o `h2`.
- Produces (Haras):
  - Gavetas `haras-meu` e `haras-parceiro`. As plaquinhas e os botões sobre os cavalos passam a ter
    `data-acao="gaveta-abrir"` com `data-id="haras-meu"` ou `"haras-parceiro"`.
  - `harasLinhaHtml(h, o) -> string`: linha de 64 px, `button.haras-linha` com `data-acao`, `data-kind`, `data-id` e
    `aria-pressed` **iguais aos dos cartões de hoje** (`haras-mine`; `haras-partner` + `data-kind="own"|"rent"`).
    Conteúdo: retrato pequeno (`portraitHtml(h, { selo: true, tamanho: 'pequeno' })`, parado), nome, sexo, raridade,
    estrelas, elemento; à direita `o.fim`.
  - `o.fim` em "Qual cavalo seu?": selo "Ativa" + "cruzas ●●" (pontinhos, com o número no texto alternativo), ou "sem
    cruzas" e a linha `aria-disabled`. Em parceiros: o preço (`ouroHtml`, com a classe de "caro" se
    `!podeGastar(preco)`) e a **mini previsão**: `harasMiniHtml(odds)` = barra de raridade pequena + a raridade mais
    alta com 1% ou mais e a chance dela ("Raro 62%").
  - Em `haras-parceiro`: as abas "Aluguel | Minhas" (`data-acao="haras-tab"`, como hoje; somem na Troca) e o botão
    `data-acao="haras-ord"` (`ui.haras.ord`: `'preco'` crescente, o padrão, ou `'chance'`: raridade mais alta primeiro,
    depois a chance dela).
  - Escolher uma linha grava em `ui.haras` como hoje **e fecha a gaveta** (no painel fixo do PC, não fecha).
  - Saem da tela as caixas "Sua montaria" e "Parceiro" (`.haras-sel`, `harasCardHtml`).
- Produces (teste): `harasEscolhe(pg, { mine, kind, id })` em `ui-test.mjs`: abre a gaveta se a linha não está visível e clica nela.

- [ ] **Step 1: Teste que falha** (`haras-gaveta`, 360×780): tocar na plaquinha vazia abre `[data-gaveta="haras-parceiro"]`;
  foco no `h2`; altura da gaveta ≤ 60% da janela; `.gaveta-x` ≥ 44×44; a lista tem uma linha por `rentalList` e cada
  linha tem 64 px (±2) de altura, preço e mini previsão; "Ordem" alterna e a 1ª linha passa a ser a de maior raridade
  provável; aba "Minhas" lista só os de sexo oposto com cruzas. Tocar numa linha: gaveta fecha,
  `__galope.ui.haras.partner` é ela, foco na plaquinha do par. Fecha por ✕, por Esc, pelo fundo e por
  `page.goBack()` (a tela continua `haras`); em todos, `.gaveta-fundo` some. Tocar no cavalo da esquerda abre
  `haras-meu`. Review Focus 3: com a gaveta aberta, tocar numa aba do jogo fecha a gaveta e troca de tela; outra página grava o
  save (como o caso `gravacao-outra-aba` do bloco `gravacao2`) e, quando esta o adota (`adoptExternal`), a gaveta
  fecha sem erro e sem fundo escuro sobrando.
- [ ] **Step 2:** `node prototype/build.mjs && UI_SO=haras-gaveta node prototype/tools/ui-test.mjs` → falha.
- [ ] **Step 3:** implementar a gaveta genérica, as duas listas e o CSS (`.gaveta*`, `.haras-linha`, `.haras-mini`;
  medidas em `previa.css`: `.gaveta`, `.linha`, `.minibar`).
- [ ] **Step 4:** `UI_SO=haras-gaveta,haras-piquete` passam (a parte "palco" passa a escolher o parceiro com o `harasEscolhe`).
- [ ] **Step 5:** commit "troca as listas do Haras por gavetas".

### Task 4: O cartão "Potro previsto" e a gaveta de Detalhes

**Files:**
- Modify: `prototype/src/game.js` (`calcHtml` ~6414 vira três funções; `renderHaras`), `prototype/src/game.css`
- Test: `prototype/tools/ui-test.mjs` (bloco `haras-piquete`, parte "previsto"; ajudante `harasDetalhes`)

**Interfaces:**
- Consumes: `Breed.odds`, `Breed.grauTotal`, `pctRound`, `gavetaHtml`.
- Produces: `harasPrevistoHtml(P) -> string`: `<section class="estb-cartao haras-previsto" aria-labelledby="t-previsto">`
  com `h2#t-previsto` "Potro previsto" e, com o casal completo, o botão "Detalhes ›" (`gaveta-abrir`,
  `data-id="haras-detalhes"`). Miolo com o casal completo: **uma** barra de raridade segmentada (só raridades com
  chance; o Mítico não entra) com legenda ("Comum 38% · Mágico 51% · Raro 11%", inteiros somando 100 pelo `pctRound`,
  "<1%" quando for o caso); três fichas de estrelas com `grauTotal` (`pctRound`), a de maior chance com a classe
  `haras-ficha--top`; uma linha de fichas: elemento ("Fogo" ou "Fogo ou Água"), "pode herdar N skills" / "sem skill
  para herdar", e o Corcel quando houver. Sem o casal: o quadro "?" (`.haras-vulto-q`, só CSS) e o texto do cartão vazio.
- Produces: gaveta `haras-detalhes` com abas `data-acao="haras-det-aba"` (`ui.haras.detAba`: `'chances'` |
  `'heranca'` | `'aparencia'`), montadas por `harasDetChancesHtml(P)`, `harasDetHerancaHtml(P)`,
  `harasDetAparenciaHtml(P)`. Elas levam **todo** o conteúdo do `calcHtml` de hoje, com as mesmas frases:
  Chances = uma linha por raridade com barra, "Mítico não nasce de cruzamento", as estrelas por extenso ("se mantiver
  a raridade…"), "Nível efetivo" e a frase da Sorte (`harasSorteTxt`); Herança = elemento, "Pode herdar: …", Corcel,
  "Genética: metade herdada…"; Aparência = as duas linhas dos pais (classe `marcas-linha`, como hoje) e "Porte do potro: …".
  O contêiner das abas mantém a classe `calc` (os outros blocos do `ui-test` procuram por ela).
- Produces (teste): `harasDetalhes(pg, aba) -> texto` em `ui-test.mjs` (abre a gaveta na aba e devolve o texto).
- Sai da tela a caixa "Calculadora".

- [ ] **Step 1: Teste que falha:** sem parceiro, o cartão tem o texto vazio e nenhum "%". Com `m1` × `w-faisca`: a
  legenda soma 100 e bate com `require('../src/breed.js').odds` arredondado pelo mesmo critério; nenhuma menção a
  "Mítico" no cartão; as três fichas de estrelas somam 100 e batem com `grauTotal`; exatamente uma tem
  `haras-ficha--top`. `harasDetalhes(pg, 'chances')` contém "Mítico não nasce de cruzamento" e "Nível efetivo";
  `'heranca'` contém "metade herdada"; `'aparencia'` tem 2 `.marcas-linha` e "Porte do potro". Nada no cartão nem
  nas abas fala de pelagem do potro.
- [ ] **Step 2:** `UI_SO=haras-piquete` → falha na parte "previsto".
- [ ] **Step 3:** implementar o cartão, as três abas e o CSS (`.haras-previsto`, `.haras-barra`, `.haras-ficha`;
  `previa.css`: `.previsto`, `.barra-rar`, `.ficha`, `.det`).
- [ ] **Step 4:** `UI_SO=haras-piquete,haras-gaveta` passam.
- [ ] **Step 5:** commit "troca a calculadora do Haras pelo cartão do potro previsto".

### Task 5: A barra de ação, os avisos e a Troca

**Files:**
- Modify: `prototype/src/game.js` (`harasProblems` ~6371, `renderHaras`, casos `haras-mode`, `troca`, `troca-nao`,
  ações novas), `prototype/src/game.css` (`.barra-acao` ~327)
- Test: `prototype/tools/ui-test.mjs` (bloco novo `haras-acao`)

**Interfaces:**
- Produces: `harasProblemas(P) -> [{ cod, txt }]` com `cod` em `'pareo' | 'sem-meu' | 'sem-par' | 'cheio' | 'ouro' |
  'reserva' | 'cruzas' | 'troca-aluguel'`, nas **mesmas condições** de hoje. `harasProblems(P)` continua existindo e
  devolve `harasProblemas(P).map(txt)` com as frases de hoje: é o que as ações `cruzar` e `troca-sim` conferem.
- Produces: `harasAcaoHtml(P) -> string`: `<div class="barra-acao haras-acao">` com, nesta ordem: os avisos
  (`.aviso` com botões; textos e atalhos na tabela "Textos fixos"; `'sem-par'` e `'cruzas'` não viram aviso), o botão
  e a linha do que muda (`<p class="motivo">`).
  - Cruzar: `button.btn.btn--grande.estb-verde[data-acao="cruzar"]`, com moeda e preço dentro quando há par; apagado
    com `disabled` quando há problema.
  - Troca: `button.btn.btn--grande.btn--perigo[data-acao="troca"]`; confirmado, vira o grupo `.confirma` de hoje com o
    texto novo (H10), "Sim, trocar" (`troca-sim`) e "Cancelar" (`troca-nao`).
- Produces: o interruptor `.haras-modo` (dois `button[data-acao="haras-mode"]`, `data-id="cruzar"|"troca"`,
  `aria-pressed`) no canto de cima à direita do palco; com a Troca ligada ganha `haras-modo--perigo` e o palco mostra
  a fita. A faixa de passos (`.haras-passos`, "Seu cavalo · Parceira · Cruzar", só leitura, `aria-hidden`) aparece
  só enquanto `!P.partner`.
- Produces: ações `haras-pareo` (`go('correr')`), `haras-vaga` (`go('estabulo')` e foco na placa de vaga) e
  `haras-usar-troca` (o mesmo que `haras-mode` com `troca`).
- Produces (CSS): a `.haras-acao` gruda em `bottom: calc(var(--abas-alt) + env(safe-area-inset-bottom, 0px))` enquanto
  a barra de abas fica embaixo, e em `bottom: 0` quando ela vira o trilho da esquerda (a mesma quebra que a
  `.barra-acao--pontos` usa, `game.css` ~722 e ~742). Hoje a barra do Haras gruda em `bottom: 0`, atrás das abas (§9
  do estudo). As outras telas com `.barra-acao` (a inicial e os pontos da ficha) não mudam.

- [ ] **Step 1: Teste que falha** (`haras-acao`, 360×780): sem par, botão apagado e motivo "Falta escolher a
  parceira."; com `m1` × `w-faisca`, o botão diz "Cruzar" e o preço de `rentalPrice`, o motivo tem "fica com" e "vaga
  3/4 → 4/4" (os números do save do teste), e o retângulo do botão fica inteiro acima do topo da `.app-abas`.
  Estábulo cheio: aviso com "Abrir vaga" e "Usar a Troca"; "Usar a Troca" liga a Troca (`haras-modo--perigo`, fita).
  Ouro insuficiente: aviso "Falta Ouro" com os dois números. Troca com `m1` × `m2` (a ativa é o `m1`, com um deles no
  treino AFK): o botão é de perigo; a confirmação nomeia os dois com o nível, tem "treino AFK" e "montaria ativa";
  "Cancelar" volta. Review Focus 1: com sala aberta, aviso com "Ir ao páreo", botão apagado, clicar no botão (forçado)
  não muda `state.gold` nem `state.mounts.length`; "Ir ao páreo" abre Correr. Review Focus 2: save sem cavalo com
  cruzas → aviso com "Usar a Troca"; Troca sem cavalo do sexo oposto → gaveta "Minhas" com o texto de lista vazia.
- [ ] **Step 2:** `UI_SO=haras-acao` → falha.
- [ ] **Step 3:** implementar. As caixas antigas "Modo" e a barra antiga saem.
- [ ] **Step 4:** `UI_SO=haras-acao,haras-piquete,haras-gaveta` passam; `UI_SO=inicial,nivel-pontos` (as outras telas
  com `.barra-acao`) continuam passando.
- [ ] **Step 5:** commit "refaz a barra de ação do Haras e põe o botão acima das abas".

### Task 6: O nascimento

**Files:**
- Modify: `prototype/src/game.js` (`harasResultHtml` ~6470, `renderHaras`, `drawHaras`, casos `cruzar`, `troca-sim`,
  `haras-ativar`, `haras-denovo`), `prototype/src/game.css`
- Test: `prototype/tools/ui-test.mjs` (bloco novo `haras-nasce`)

**Interfaces:**
- Produces: `ui.haras.nasc = null | { uid, pais: [cloneA, cloneB], troca: bool, odds, t0, revelado: bool }`, preenchido
  em `cruzar` e `troca-sim` **depois** de `gravaGasto` dar certo (os clones dos pais são tirados antes de a Troca
  removê-los; `odds` é o `Breed.odds` do par, guardado para o cartão). `ui.haras.result` continua sendo o uid do potro.
  Nada disto vai para o save.
- Produces: com `nasc`, o `drawHaras` usa `Pasto.lugares({ W, H, k, n: 3 })`: o potro no lugar da frente, com o anel;
  os pais nos dois do meio (na Troca também: são os clones). Revelação: de 0 a 0,7 s o potro é vulto (`harasVulto`);
  de 0,7 a 0,9 s o clarão (`.haras-brilho`, em degraus); depois a cor. `ui.haras.nasc.revelado` vira `true` aos 1,5 s,
  no toque no palco (`data-acao="haras-pular"`) ou na hora, com `reduced()`.
- Produces: `harasNascHtml(nasc) -> string`: a faixa "Nasceu X!" no palco; o cartão (`.estb-cartao.haras-previsto`)
  com nome, sexo, raridade, estrelas, a barra de raridade do par com a marca na raridade que saiu ("Raro · tinha 11% de
  chance"), fichas (elemento, "Nv 1", cruzas, porte), as skills com a origem ("do elemento", "da mãe", "do pai", "dos
  dois pais", "nova": comparando com as skills dos clones) e a linha de pelagem e marcas com contraste ≥ 4,5:1; os
  botões: "Ver a ficha de X" (verde; `data-acao="haras-ficha"`: abre a ficha do potro com `ui.montariaSobre =
  'haras'`, e o `voltaDaSubtela` ganha o caso que devolve ao Haras, como já faz com `ui.perfilSobre`), "Tornar ativa" (`haras-ativar`, como hoje; "É a ativa ✓" e apagado quando já é) e "Cruzar de novo"
  (`haras-denovo`). O cartão e os botões ficam fora da vista (`visibility: hidden`, sem foco) até `revelado`.

- [ ] **Step 1: Teste que falha** (`haras-nasce`, 360×780): `m1` × `w-faisca`, clicar "Cruzar": logo depois do clique
  `state.mounts.length` subiu 1, `state.gold` desceu o preço e o save gravado já tem o potro (antes de a revelação
  acabar); o cartão fica visível em até 2 s; a raridade marcada na barra é a do potro e a chance escrita é a do
  `Breed.odds` do par; "Ver a ficha" abre a ficha do potro e o Voltar dela mostra o Haras. Com `reducedMotion`, o
  cartão está visível no 1º quadro. Review Focus 5: dois cliques seguidos em "Cruzar" (sem esperar) → um potro e um
  débito; um toque no palco durante a revelação → cartão visível e nada mais muda no `state`. Troca `m1` × `m2`: os
  dois saem de `state.mounts`, o potro é a ativa, o palco ainda mostra três cavalos (`data-haras.uids` com os uids dos
  clones) e o cartão diz que os dois deixaram o estábulo. "Cruzar de novo" volta ao piquete sem parceiro.
- [ ] **Step 2:** `UI_SO=haras-nasce` → falha.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `UI_SO=haras-nasce,haras-acao,haras-piquete,haras-gaveta` passam; `node prototype/tools/sim-test.js` passa.
- [ ] **Step 5:** commit "mostra o nascimento do potro no pasto do Haras".

### Task 7: PC em duas colunas e telas baixas

**Files:**
- Modify: `prototype/src/game.css`, `prototype/src/game.js` (`drawHaras`: a altura; `renderHaras`: o painel fixo)
- Test: `prototype/tools/ui-test.mjs` (bloco novo `haras-pc`)

**Interfaces:**
- Consumes: `ESTB_COLUNA` (1180), `gavetaHtml(..., { fixa: true })`.
- Produces: `harasFixa() -> boolean` (`window.innerWidth >= ESTB_COLUNA`). Com ela, a `.haras-tela` é uma grade
  `minmax(0, 1fr) 440px`: à esquerda o palco, o cartão e a barra de ação; à direita o painel, **sempre aberto**: a
  lista de parceiros por padrão, ou a gaveta pedida (`haras-meu`, `haras-detalhes`), com um botão "‹ Parceiros" para
  voltar à lista. Sem fundo escuro, sem ✕ na lista padrão, sem prender o Tab. No nascimento: palco e botões à
  esquerda, cartão à direita.
- Produces: a altura do palco no PC cabe com o cartão e a barra em 1280×800 sem rolar a página (a lista rola por
  dentro do painel). De 900 a 1179 px: uma coluna larga, como o celular, com a gaveta de folha.
- Produces: em janela com menos de 700 px de altura (celular), palco de 132 px de arte e o cartão sem a linha de fichas
  de elemento e skills (ela continua em Detalhes).

- [ ] **Step 1: Teste que falha** (`haras-pc`): em 1280×800, a lista de parceiros está visível sem clicar em nada, à
  direita do palco; escolher uma linha não fecha o painel; não há `.gaveta-fundo`; "Detalhes ›" troca o painel e
  "‹ Parceiros" volta; `document.documentElement.scrollHeight <= innerHeight`. Em 1000×800: sem painel fixo, a
  plaquinha abre a gaveta de folha. Em 360×640 (Review Focus 4): o botão principal inteiro acima das abas, sem rolagem
  de página com o casal completo, plaquinha com nome de 20 letras sem estourar. Nascimento em 1280×800: cartão à direita.
- [ ] **Step 2:** `UI_SO=haras-pc` → falha.
- [ ] **Step 3:** implementar (`previa.css`: as regras sob `.pc .pa`).
- [ ] **Step 4:** os cinco blocos `haras-*` passam.
- [ ] **Step 5:** commit "arruma o Haras em duas colunas no PC e em telas baixas".

### Task 8: Regressões e limpeza

**Files:**
- Modify: `prototype/tools/ui-test.mjs` (blocos que usam o Haras: `fluxo-cruzamento`, `gravacao2`, `estabulo-acoes`,
  `estabulo-metas`, `rancho-barra`, `marcas`, `portes`, `selo`, `icones`, `acabamento`, `crescimento-jogo`, `ambiente`,
  e a captura `final-08-haras`), `prototype/tools/fluidez.mjs` e `prototype/tools/medir-entrada.mjs` (só se o seletor
  `#t-haras` deixar de servir)
- Modify: `prototype/src/game.js`, `prototype/src/game.css` (tirar o que ficou sem uso)
- Modify: `prototype/tools/arte-embutida.mjs`, `prototype/tools/arte-animacao-build.mjs` (a cena `haras` sai do pacote)

**Interfaces:**
- Consumes: `harasEscolhe`, `harasDetalhes`.

- [ ] **Step 1:** rodar `UI_SO=fluxo-cruzamento,gravacao2,estabulo-acoes,estabulo-metas,rancho-barra,marcas,portes,selo,icones,acabamento,crescimento-jogo,ambiente node prototype/tools/ui-test.mjs`
  e anotar o que falha (esperado: cliques em linhas que agora ficam dentro de gaveta; `.haras-card`; `.calc`; a cena
  `haras` do bloco `ambiente`).
- [ ] **Step 2:** trocar os cliques diretos por `harasEscolhe`, as leituras de `.calc` por `harasDetalhes`, e
  `.haras-card` por `.haras-linha`. O que cada bloco **confere** não muda (selo "Nv 12" na linha da Brasa, sem "Nv" nas
  etiquetas, "metade herdada", duas linhas de marcas, porte do potro, três grupos de estrelas em Detalhes › Chances, o
  desenho do `w-faisca`, o foco no `#t-haras` ao abrir pelo Cruzar com `ui.haras.mine` certo). No `ambiente`, a cena do
  Haras passa a ser medida pelo `canvas[data-haras-cena]`, com o mesmo teto de custo por quadro do Estábulo.
- [ ] **Step 3:** tirar do jogo o que não tem mais uso: `harasCardHtml`, `calcHtml`, `harasResultHtml`,
  `cavalosDoHaras`, o ramo `haras` do `drawCenaAba` e do `AMB_ABA`, as regras `.haras-sel`, `.haras-card*`, `.calc-*`
  que sobraram, e a imagem `cenas.haras` do pacote (`arte-embutida.mjs`, `arte-animacao-build.mjs`). Antes de apagar
  cada um: `grep` no `prototype/` inteiro sem nenhum outro uso.
- [ ] **Step 4:** os 12 blocos do Step 1 e os cinco `haras-*` passam; `node prototype/tools/fluidez.mjs --teto 30`
  passa (a troca "prédio do Haras" incluída); `node prototype/tools/fx-test.js` e `node prototype/tools/pasto-test.mjs` passam.
- [ ] **Step 5:** `node prototype/build.mjs`; commit "ajusta os testes ao Haras novo e tira a tela antiga".

### Task 9: Revisão final, capturas e fechamento (parada)

**Files:**
- Modify: `prototype/screens/` (só as capturas do Haras), `docs/memoria/ESTADO.md`, `docs/memoria/decisoes.md`,
  `docs/memoria/sistemas/haras.md` (criar: como a tela é montada, a gaveta, onde estão os testes), `docs/GDD.md` (só se
  o texto do §6 descrever a tela antiga)

- [ ] **Step 1: Revisão do Fable** (subagente, esforço alto, só leitura): compara o antes
  (`docs/superpowers/specs/anexos/2026-12-21-haras-previa/capturas/atual-*.png`) com o depois (capturas novas em
  360×780, 390×844 e 1280×800 de: piquete vazio, casal completo, gaveta de parceiros, Detalhes nas três abas, Troca
  com a confirmação, estábulo cheio, sala aberta, nascimento antes e depois da revelação) e com a prévia da proposta A.
  Confere também a seção "Global Constraints" e os cinco itens do "Review Focus". Devolve uma lista de achados com gravidade.
- [ ] **Step 2:** aplicar os achados que valem, cada um com o teste rápido do bloco dele; os que ficam de fora vão
  para "pendências" no `ESTADO.md` com o motivo.
- [ ] **Step 3:** regravar as capturas oficiais de propósito: `node prototype/tools/ui-test.mjs` (sem `UI_SO`, em
  segundo plano). Só as do Haras podem mudar (`git status prototype/screens`); qualquer outra que mudar é defeito a investigar.
- [ ] **Step 4:** `./scripts/check.sh` em segundo plano e, por o `breed.js` ter ganho uma função, `node
  prototype/tools/balance.js --quick`. Guardar a saída dos dois como prova.
- [ ] **Step 5:** atualizar a memória do projeto (`ESTADO.md` com menos de 100 linhas; `decisoes.md` com as decisões
  H2 a H13 como ficaram), commit "fecha o refino do Haras", e mostrar ao Vinicius as capturas finais, a saída dos
  testes e o pedido de `git push` e PR (ponto de controle dele).

## Fora deste plano

- Potro com sprite de potro, interior do haras, "de quem veio cada status", compra de vaga dentro do Haras (§8 do
  estudo: pedem arte paga, campo novo no save ou revisão de regra).
- O celeiro vermelho do pasto contra a baia de madeira do prédio "Haras" no Rancho (§9 do estudo).
- A ficha do cavalo usar a gaveta: é o ticket da sessão da ficha, que usa a mesma `gavetaHtml` em modo embutido (sem
  `ui.gaveta`). Combinado entre as duas sessões (notas `haras-gaveta-contrato.md` e `ficha-gaveta-pedidos.md`): se o
  Haras chegar primeiro à `main`, a ficha traz a `main` e acrescenta os `opts` dela; se a ficha chegar primeiro, a
  Tarefa 3 daqui parte da `gavetaHtml` que já existir e acrescenta `ui.gaveta`, `gavetaAbre`, `gavetaFecha`, o fundo, o
  Tab preso e `opts.fixa`, sem mudar a assinatura.
