# Refino da Loja e da Mochila, proposta B "Vitrine e grade" — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** esperando o sim do Vinicius. Ele escolheu a proposta B em 2026-12-28 ("B, Vitrine e grade", pela sessão de coordenação).
As decisões L2 a L11 entram como recomendadas e precisam da confirmação dele junto com o plano. A L4 é decisão de regra à parte.
**Aprovadas em 2026-12-28:** L2, L3 e L5 a L11 ("Sim, aprovo") e, depois, a L4 ("Sim, quero a confirmação nas compras caras"; recebida
pela sessão de coordenação). A Tarefa 13 entra na Entrega 2.

**Goal:** a Mochila vira uma grade de ícones com três filtros, e a Loja uma vitrine de cartões em três prateleiras. O texto de cada
item sai da lista e vai para a ficha dele, numa gaveta, que também leva ao uso. Nenhuma regra, preço, limite, sorteio ou campo do save muda.

**Architecture:**
- **Entrega 1, a Mochila (Tarefas 1 a 8):** grade, filtros, ficha do item e o uso pela ficha. **Entrega 2, a Loja (Tarefas 9 a 15):**
  cabeça em faixa, prateleiras, cartões dos itens, das peças e das pedras. Cada entrega tem ramo, revisão visual, `check.sh` e PR
  próprios, e pode ir ao ar sem a outra.
- As ações que gastam ou gravam **não mudam**: `item-comprar`, `comprar`, `comprar-pedra`, `usaItem`, `comidaUsa`, `sobeRank`. Muda
  o HTML dos `render*` e o estado de interface (`ui.lojaParte`, `ui.loja`, `ui.item`, `ui.comida`, `ui.gaveta`), que não é gravado.
  Os nomes de ação de hoje (`data-acao`, `data-id`) ficam.
- Nenhum módulo de regra é tocado (`data.js`, `itens.js`, `gear.js`, `afk.js`, `forja.js`, `save.js`). Os dois mapas novos (a
  finalidade de cada grupo e onde cada item se usa) são texto de interface e ficam no `game.js`.
- Reaproveita `gavetaHtml` nos três modos (folha no celular, fixa no PC), `colunaFixa()` e as duas colunas do Haras, `itemIconeHtml`,
  `indisponivel(motivo)`, `motivoVivo`, `focusAction`.

**Tech Stack:** HTML/CSS/JS sem dependências, Playwright (`ui-test.mjs`, `fluidez.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-28-loja-mochila-estudo.md` (§2, §4 "Comum às três", §4 B, §7, §8).
**Prévia (referência visual e de texto):** `docs/superpowers/specs/anexos/2026-12-28-loja-mochila-previa/`, proposta B: `previa.js`
(`telaB`, `gradeMoch`, `cartaoItem`, `cartaoPeca`, `cartaoPedra`, `gavMiolo`, `brinde`) e `previa.css`. Onde o plano não fixa texto ou
medida, vale a prévia. **Uma diferença:** na prévia a ficha tem o botão "Usar" e só depois a lista de cavalos; no plano os cavalos já
vêm na ficha (L5).

## O que muda para o jogador

1. **Entrega 1:** a Mochila mostra só o que ele tem, em ícones com contador, e cabe em pouco mais de uma tela mesmo cheia (hoje são 6).
   Tocar num item abre a ficha: o que faz, de onde vem, onde usa e os cavalos para usar ali mesmo. Material e troféu levam à Forja.
2. **Entrega 2:** a Loja abre com os quatro itens do dia em cartões, o preço no botão, sem rolar. Peças e Pedras ficam cada uma na sua
   prateleira. Depois de comprar, um aviso oferece "Usar ›".

## Decisões (para o Vinicius confirmar com o plano; a L1 já está decidida)

| | O que o plano faz | Se ele preferir o outro |
|---|---|---|
| **L1** | **Proposta B, Vitrine e grade. Decidido.** | — |
| **L2** | A Mochila continua dentro da aba Loja, na troca "Comprar \| Mochila". | Botão no topo de todas as telas: é a proposta C, outro plano, por cima deste. |
| **L3** | O que ele ainda não tem fica recolhido em "Ainda não tem: N". | Sempre à vista: a Tarefa 2 abre a lista por padrão. |
| **L4** | **Decisão de regra, à parte.** Compra de 1.000 de Ouro ou mais pede confirmação (hoje, só a Estrela de treino, 2.000). Muda o "um toque por compra" da spec de itens. | **Aprovada em 2026-12-28:** a Tarefa 13 é feita. |
| **L5** | Na ficha do item, os cavalos já vêm listados: usar custa os mesmos toques de hoje. | Botão "Usar" e depois a lista: um toque a mais; a Tarefa 4 troca a ordem. |
| **L6** | A Pedra Negra e "Peças guardadas ›" aparecem na Mochila, só para ver e ir à ficha. | Ficam de fora: a Tarefa 2 perde um passo. |
| **L7** | A Rédea nova sai da vitrine da Loja (não se vende). Continua na Mochila, com de onde vem. | Fica a linha de aviso: a Tarefa 10 a mantém embaixo dos cartões. |
| **L8** | Nada de Gemas aparece até a loja delas existir. Quando vier, prateleira própria. | Prateleira "em breve": um botão apagado na Tarefa 9. |
| **L9** | A cena da Loja vira uma faixa de 64 px no topo. | Inteira: só o CSS da Tarefa 2 e da 9. Sair: idem. |
| **L10** | Duas entregas, a Mochila primeiro. | Uma só: as Tarefas 8 e 15 viram uma. |
| **L11** | No PC, duas colunas: a grade ou a vitrine à esquerda e a ficha fixa à direita. | Coluna de 520 px, como hoje: as Tarefas 6 e 12 não são feitas. |

## Toques, antes e depois (a partir de outra aba; a troca de aba conta)

| Fluxo | Hoje | Depois |
|---|---|---|
| Comprar um item | 2 | 2 |
| Comprar a Estrela de treino | 2 | 3 (com a L4) |
| Comprar uma peça | 3, e rolar 1,5 tela | 4 (3 se for ferradura), sem rolar |
| Comprar Pedra Negra | 3, e rolar 1,5 tela | 3, sem rolar |
| Usar Torrão, Estrela ou Manual | 5 | 5 |
| Usar o Cupom | 6 | 6 |
| Dar uma comida | 4, e rolar | 4 |
| Usar a Aveia dourada | 3, e rolar | **4** (um a mais: ela passa pela ficha) |
| Usar a Rédea nova | 4 | 4 |
| Pergaminho: chegar a Skills do cavalo | não há caminho | 4 |
| Material ou troféu: chegar à Forja | não há caminho | 4 |
| Comprar e usar em seguida | 6 | 5 (pelo "Usar ›" do aviso) |

Nenhum uso passa dos 5 toques de hoje, fora o Cupom, que já tinha 6. O único fluxo que piora é a Aveia (de 3 para 4).

## Global Constraints

- Nenhuma regra, preço, limite ou campo do save muda. `state` não ganha campo; só `ui`.
- A loja de itens só aceita Ouro. A Rédea nova e a peça Lendária nunca aparecem com preço. Nada de Gemas em tela nenhuma.
- Cupom e Manual só sorteiam depois do "Confirmar", em `usaItem`. A ficha e a confirmação dizem o que o item faz e a chance, nunca o resultado.
- Com páreo aberto, item que suba o Poder do cavalo ativo continua recusado, com o motivo do `Itens.podeUsar`.
- Toda ação confere de novo com o estado atual (outra aba, dia virado), como hoje. O botão nunca é a única trava.
- Sem dependência nova. Sem geração paga: as peças usam o ícone do tipo com a moldura da raridade.
- `prototype/dist/` e `docs/wiki.md` só por `node prototype/build.mjs`, no mesmo commit do `prototype/src/`.
- Alvo de toque ≥ 44 px; botão principal ≥ 48 px; contraste de texto ≥ 4,5:1.
- Botão apagado: `indisponivel(motivo)`, com o motivo por extenso na ficha.
- Uma camada por vez: Esc e o "voltar" do Android fecham a gaveta; sem gaveta, na aba Loja, o Esc não faz nada e o "voltar" faz o de hoje.
- No máximo uma gaveta aberta. A confirmação e o resultado trocam o conteúdo da mesma gaveta; nunca abrem outra por cima.
- Movimento reduzido (`reduced()`): a gaveta e o aviso aparecem sem deslizar; a faixa da cena fica parada.
- Leitor de tela: cada célula da grade é um botão com o nome por extenso ("3 Torrões de açúcar"); os filtros têm `aria-pressed`; a
  compra e o uso continuam anunciados pela região viva.
- `noticeHtml()` e o aviso de armazenamento continuam aparecendo na aba Loja.
- Abrir a Loja, trocar de parte, de prateleira ou de filtro e abrir a ficha: cada um em 30 ms de CPU ou menos (`fluidez.mjs --teto 30`).
- Blocos novos do `ui-test.mjs`: sem depender de animação nem de relógio. Save injetado, dia fixo, e a foto só depois de a gaveta
  pousar (`gavetaPousa`); o que mede quadro roda com o relógio parado (lição do `exp-ilha`). Cada bloco entra em `BLOCOS` e em `DURACOES`.
- Capturas oficiais só nas Tarefas 8 e 15. Nas outras, `SHOTS_DIR` numa pasta temporária.
- Ramos `feat/mochila-grade` e `feat/loja-vitrine`, cada um a partir da `main`. Commits pequenos, em português, no imperativo. Sem
  push, PR ou merge sem o Vinicius.
- Implementação com o Opus; revisão final do Fable, só leitura (`/revisao-visual`).

## Review Focus

1. **"Voltar" do Android com a gaveta aberta na aba Loja:** fecha a gaveta e o jogo continua aberto (Tarefa 1). É o ponto mais frágil.
2. **Toque duplo** no preço, no cavalo ou no "Confirmar": uma compra só, um uso só (Tarefas 4 e 10).
3. **Oito cavalos e tela baixa (360 × 640):** a lista de cavalos rola por dentro da gaveta, e o ✕ fica à vista (Tarefa 4).
4. **Dia virando com a tela aberta:** os quadradinhos do limite e os botões se atualizam; a ficha aberta também (Tarefa 10).
5. **Mochila cheia de verdade (36 tipos, contadores de 3 dígitos):** nada estoura a célula a 360 px (Tarefa 2).

## Onde vai cada função de hoje

| Hoje | Passa a ficar | Tarefa |
|---|---|---|
| Troca "Comprar / Mochila" | igual, sobre a faixa da cena | 2 e 9 |
| Cena animada da Loja | faixa de 64 px, com o título | 2 (Mochila) e 9 (Comprar) |
| Aviso de Ouro reservado para a sala aberta | no topo da prateleira, e por extenso na ficha do item | 9 e 10 |
| Item à venda: nome, "tem N", o que faz | cartão (nome, limite, "tem N"); o que faz, na ficha | 10 |
| Preço e "Comprar" de um toque | o preço é o botão, de um toque | 10 |
| "Restam 2 de 2 hoje"; Estrela "disponível / de novo em N dias" | quadradinhos e texto curto no cartão; por extenso na ficha | 10 |
| Botão apagado: Sem Ouro, Reservado, Limite de hoje, Mochila cheia | o mesmo motivo no botão ("Faltam 500", "Amanhã", "Em 7 dias", "Mochila cheia", "Reservado"); por extenso na ficha | 10 |
| Aviso da compra na linha | aviso que sobe, com "Usar ›"; a região viva anuncia igual | 10 |
| Linha da Rédea nova na loja | sai; a Rédea fica na Mochila, com a origem na ficha (L7) | 10 |
| Abas das peças por tipo e "Pedras" | prateleiras "Peças" (com 5 ícones de tipo) e "Pedras" | 9 e 11 |
| Peça: raridade, conjunto, bônus, linhas de farm, "só no treino" | cartão (nome, bônus, comparação); o resto na ficha da peça | 11 |
| "+0,25 VEL em relação à equipada" | "▲ 0,25" no cartão; por extenso na ficha | 11 |
| "Comprou X. Equipe na seção Peças da ficha." | aviso com "Equipar ›" | 11 |
| Pedra Negra ×1 e ×5 | dois cartões na prateleira "Pedras", com "Você tem N" | 11 |
| Mochila: itens de uso e comidas | filtro "Cavalo" | 2 |
| Mochila: materiais, incomuns, reforja, Selo | filtro "Forja", com a Pedra Negra e "Peças guardadas ›" (L6) | 2 |
| Mochila: troféus (só os que tem) | filtro "Troféus" | 2 |
| Item com 0, apagado, com "de onde vem" | "Ainda não tem: N", recolhido; a origem na ficha | 2 e 3 |
| Ganho de felicidade da comida | na ficha | 3 |
| Usar: escolher o cavalo, com o motivo no que não pode | lista de cavalos dentro da ficha, com o motivo na linha | 4 |
| Cupom: escolher a skill que sai, com o ⓘ | segundo passo, na mesma gaveta | 4 |
| Confirmação "gasto e sem volta", com a chance do Manual | terceiro passo, na mesma gaveta | 4 |
| Aviso do resultado do uso | último passo da gaveta, com o que sobrou | 4 |
| Comida sem confirmação; Aveia direto | iguais, pela ficha | 4 |
| Rédea: leva ao Redistribuir da ficha | igual, pela lista de cavalos | 4 |
| Nota do Pergaminho ("Use em Subir rank…") | "Ir para Skills": a lista de cavalos leva à seção Skills de cada um | 4 |
| Pedras no topo, ao lado do Ouro | fica | — |
| Alimentar (Estábulo), itens em Pontos e Skills (ficha do cavalo) | ficam como estão | — |

## Defeitos de hoje que o plano corrige

- As abas das peças quebram palavra a 360 px ("Ferradura s", "Armadur a"): viram cinco ícones de tipo com o nome no `aria-label` (Tarefa 11).
- A nota do Pergaminho cai numa coluna de uma palavra por linha: a nota sai; o destino vira botão na ficha (Tarefa 4).

## Textos fixos

| Onde | Texto |
|---|---|
| Filtros | "Tudo 13" · "Cavalo 9" · "Forja 4" · "Troféus 0" (o número é quantos tipos ele tem) |
| Mochila vazia | "Mochila vazia" · "Itens vêm da Loja, da recompensa diária, dos ginásios e do treino." · botão "Ir às compras" |
| Filtro vazio | Cavalo: "Nada para os cavalos ainda." · Forja: "Nenhum material ainda. Eles caem no treino." · Troféus: o texto de hoje ("Nenhum troféu ainda. Cada oponente vencido no treino pode deixar o dele, raramente.") |
| Recolhido | "Ainda não tem: 12" |
| Ficha do item | título: o nome · "Você tem 3" / "Você não tem" · o que faz (`ITEMS[id].desc`) · "De onde vem" (`origem`) · "Onde usa" (o mapa da Tarefa 3) |
| Usar | "Em qual cavalo?" · "Usar em Brasa?" · "O item é gasto e não tem volta." · "Cancelar" · "Confirmar" · "Sobram 2." |
| Destinos | "Ir para a Forja ›" · "Ir para Peças ›" · "Skills de qual cavalo?" |
| Prateleiras | "Do dia" · "Peças" · "Pedras" |
| Cartão | "restam 2 hoje" · "resta 1 hoje" · "volta amanhã" · "1 a cada 7 dias" · "volta em 3 dias" · "tem 3" |
| Aviso da compra | "+1 Torrão de açúcar · agora tem 4" · "Usar ›" · "Ferradura com Cravos guardada" · "Equipar ›" |
| Peças | "só valem no treino" · "▲ 0,25 comparado com Brasa" · "igual à sua" · "slot vazio" · "Comprar não equipa. A peça fica guardada na ficha." |
| Confirmação (L4) | "Comprar Estrela de treino?" · "Sobram 24.000 de Ouro" · "Agora não" · o preço no botão |

---

# Entrega 1 · A Mochila (ramo `feat/mochila-grade`)

### Task 1: A gaveta em aba raiz fecha com o "voltar" do aparelho

**Files:**
- Modify: `prototype/src/game.js` (`syncHistory` e o ouvinte de `popstate` ~1418–1432; `gavetaAbre`, `gavetaFecha` ~1637–1652)
- Test: `prototype/tools/ui-test.mjs` (bloco novo `moch-voltar`)

**Por que vem primeiro:** hoje a guarda do histórico só existe em subtela (`isRoot`). A Loja é aba raiz: sem isto, o "voltar" do Android
com a ficha aberta sairia do jogo. Foi por isso que a ilha da Expedição não usa gaveta de folha.

**Interfaces — Produces:**
- Com uma folha aberta numa tela raiz, existe uma guarda no histórico; ao fechar a folha por qualquer caminho (✕, fundo, Esc, `go()`,
  save de outra aba), a guarda sai sem disparar outro "voltar" (`ignorePop`). Em subtela nada muda.
- O painel fixo do PC não é folha e não ganha guarda.

- [ ] **Step 1: Teste que falha** (`moch-voltar`, em `jogo.html` e `preview.html`, 360 × 780): uma gaveta de teste aberta na aba Loja
  (até a Tarefa 3, pelo gancho `__galope`); `page.goBack()` fecha a gaveta, a URL e o jogo continuam; um 2º `goBack()` faz o mesmo que
  hoje faz na aba sem gaveta. Abrir e fechar pelo ✕ dez vezes não deixa entrada sobrando no histórico (`history.length` igual).
  Trocar de aba com a gaveta aberta fecha a gaveta e não volta sozinho.
- [ ] **Step 2:** `node prototype/build.mjs && UI_SO=moch-voltar SHOTS_DIR=$(mktemp -d) node prototype/tools/ui-test.mjs` → falha.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** o bloco passa, com `UI_SO=producao-fechar,haras-gaveta,exp-voltar,ficha-rascunho,fluxo-abas` (quem já usa a guarda).
- [ ] **Step 5:** commit "faz o voltar do aparelho fechar a gaveta também nas abas".

### Task 2: A grade e os filtros

**Files:**
- Modify: `prototype/src/game.js` (`lojaMochilaHtml` ~8320, `mochilaAfkHtml` ~7019, `renderLoja` ~8330, `cenaAbaHtml` ~4580), `prototype/src/game.css` (~382–429, ~1245)
- Test: `ui-test.mjs` (bloco novo `moch-grade`)

**Interfaces:**
- Produces: `MOCH_FIN = [['cavalo', …], ['forja', …], ['trofeu', …]]` e `itemFin(id)`: sem `grupo` ou `comida` → `cavalo`; `trofeu` →
  `trofeu`; o resto → `forja`.
- Produces: `ui.moch = { fin: 'tudo', falta: false }` (não gravado; volta ao padrão ao sair da aba Loja).
- Produces: `lojaMochilaHtml()` devolve, na ordem: `.moch-filtros` (4 botões `data-acao="moch-fin"`, `aria-pressed`, numa linha só a
  360 px); `.moch-grade` (4 por linha; cada célula é um `button.moch-cel` de 76 px com `data-acao="gaveta-abrir"`,
  `data-id="item:<id>"`, o ícone a 48 px, o contador e `aria-label` por extenso); o botão `moch-falta` e a grade dos que faltam
  (silhueta, "?"); com a L6, a célula da Pedra Negra (lê `state.pedras`) e a linha "Peças guardadas: N ›".
- A cabeça da parte Mochila usa a faixa de 64 px (`cenaAbaHtml(aba, titulo, { faixa: true })`). A parte Comprar fica como está até a Tarefa 9.
- Troféus continuam só os que ele tem; nunca entram em "Ainda não tem".

- [ ] **Step 1: Teste que falha** (`moch-grade`; saves vazio, médio e cheio; 360 × 640, 360 × 780, 390 × 844): cheia, a página tem no
  máximo 1,6 tela a 360 × 780; a 1ª célula começa acima de y = 200; os 4 filtros cabem numa linha e os números batem com o save; cada
  filtro mostra só os grupos dele; contador "999" não estoura a célula (`checkOverflow`); vazia, aparece o texto e "Ir às compras"
  leva à parte Comprar; "Ainda não tem" abre e fecha; nenhum troféu sem ter aparece. Com 36 tipos, todas as células ≥ 44 px.
- [ ] **Step 2:** falha. **Step 3:** implementar (`previa.css`: `.grade`, `.cel`, `.chips--cabe`, `.mais-falta`, `.faixa`).
- [ ] **Step 4:** o bloco passa. **Step 5:** commit "mostra a mochila em grade, com três filtros".

### Task 3: A ficha do item

**Files:**
- Modify: `game.js` (função nova `itemFichaHtml`; `renderLoja`; o `case 'gaveta-abrir'` ~11310), `game.css`
- Test: `ui-test.mjs` (bloco novo `moch-ficha`)

**Interfaces:**
- Produces: `ITEM_ONDE`, o mapa de onde cada item se usa: `cavalo` (Torrão, Estrela, Cupom, Manual, comidas), `redea` (leva ao
  Redistribuir), `skills` (Pergaminho), `direto` (Aveia), `forja` (materiais, incomuns, troféus), `pecas` (Pergaminho de reforja, Pedra
  Negra), `varios` (Selo: Skills, Forja e reforja, só texto).
- Produces: `itemFichaHtml(id)`: o corpo da gaveta `item` com o ícone a 48 px, "Você tem N", `desc`, e uma lista "De onde vem" / "Onde
  usa" / (se vende) "Na loja: restam 2 hoje"; nas comidas, o ganho de felicidade (`comidaFelHtml`). O rodapé é da Tarefa 4.
- A gaveta é folha no celular. Abrir pela célula; fechar devolve o foco à célula (`focusAction`).
- Item que ele não tem: a mesma ficha, com "Você não tem" e, se vende, o botão "Comprar na Loja ›" (leva à parte Comprar).

- [ ] **Step 1: Teste que falha** (`moch-ficha`): para um item de cada destino do `ITEM_ONDE`, a ficha mostra o `desc` e a `origem` do
  catálogo sem mudar uma letra; o ✕ tem 44 px e está à vista a 360 × 640; fechar devolve o foco à célula; a ficha de um item que
  falta não tem botão de usar; o Tab dá a volta dentro da gaveta; a região do fundo fecha.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit "abre a ficha do item numa gaveta".

### Task 4: Usar pela ficha

**Files:**
- Modify: `game.js` (`itemPassoHtml` ~8486, `itemPasso`, `itemVolta` ~8518–8531; `case 'item-usar'`, `'item-cavalo'`, `'item-skill'`,
  `'item-confirmar'`, `'item-cancelar'` ~11401–11470; `'comida-usar'`, `'comida-dar'`, `'comida-cancelar'` ~12145–12170;
  `MOTIVO_ONDE` ~390), `game.css`
- Test: `ui-test.mjs` (bloco novo `moch-usar`)

**Interfaces:**
- Consumes: `usaItem`, `comidaUsa`, `motivoUso`, `motivoUsoSkill`, `comidaMotivo`, `confirmaTxt`, `podeRedistribuir`. Nenhuma muda.
- Produces: com origem `mochila`, o passo de `ui.item` é desenhado **dentro** da gaveta `item`, e não no lugar da tela:
  - passo `cavalo` (o inicial, já na ficha, L5): `ul.item-cavalos`, uma linha de 60 px por cavalo (retrato pequeno, nome, nível,
    elemento, "ativa"), `data-acao="item-cavalo"`; quem não pode, `indisponivel(motivo)` com o motivo na linha;
  - passo `skill` (Cupom): as skills das vagas, como hoje, com o ⓘ;
  - passo `confirma`: `confirmaTxt`, "Cancelar" e "Confirmar" lado a lado no rodapé;
  - passo `fim`: o texto do resultado (o de `ui.itemMsg`), "Sobram N" e "Fechar". Com 0 sobrando, a ficha fecha e a célula some.
- Comida: tocar no cavalo usa na hora (`comidaUsa`), sem confirmação, e a gaveta mostra o resultado. Aveia: botão "Usar" no rodapé.
- Rédea: tocar no cavalo leva ao Redistribuir da ficha dele, como hoje. Pergaminho: "Skills de qual cavalo?", e o toque abre a ficha
  do cavalo na seção Skills. Materiais e troféus: "Ir para a Forja ›". Reforja e Pedra: "Ir para Peças ›" (ficha do cavalo ativo, seção Peças).
- Ao voltar de onde o "Ir" levou, a tela é a aba Loja, na parte Mochila (`voltaDaSubtela` com `ui.tab === 'loja'`).
- A origem `ficha` (botões de item em Pontos e Skills da ficha do cavalo) **não muda**.
- Guarda do toque duplo: a de `GAVETA_GUARDA_MS`, e o `usaItem` conferindo de novo.

- [ ] **Step 1: Teste que falha** (`moch-usar`, 360 × 640 e 360 × 780): Torrão em 5 toques a partir de outra aba, contados no teste;
  o save muda uma vez só com toque duplo no cavalo e no "Confirmar"; Cupom: a skill escolhida some das vagas e `itemCounter` sobe 1 só
  depois do "Confirmar" (antes dele, o save é idêntico); Manual: a confirmação mostra "35%" e nenhuma skill; comida: sem confirmação,
  XP e felicidade como hoje; Aveia: "Usar" some com 0; cavalo ativo com páreo aberto apagado com o motivo; Rédea abre o Redistribuir;
  "Ir para a Forja ›" abre a Forja e o "voltar" retorna à Mochila; com 8 cavalos a 360 × 640 a lista rola por dentro e o ✕ fica à
  vista (Review Focus 3); outra aba que gasta o item: a ficha aberta se redesenha com "Você não tem".
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=itens,ranks,estabulo-acoes` (as outras portas de uso).
- [ ] **Step 5:** commit "usa o item pela ficha, sem sair da mochila".

### Task 5: Esc, foco e leitor de tela

**Files:**
- Modify: `game.js` (o ouvinte de Esc da folha ~1655; `focusAction` ~12497), `game.css`
- Test: `ui-test.mjs` (acréscimo ao `moch-voltar`)

**Interfaces:**
- Ordem das camadas: ⓘ da skill → passo do uso (volta um passo) → ficha → nada. Um Esc, uma camada. O "voltar" do aparelho fecha a
  gaveta inteira, em qualquer passo.
- Foco: ao abrir, no título da gaveta; a cada passo, no título do passo; ao fechar, na célula; se a célula sumiu (acabou o item), no
  filtro aberto.
- Os filtros andam com as setas, como as subabas de hoje.

- [ ] **Step 1: Teste que falha:** na confirmação, Esc volta à lista de cavalos, outro Esc fecha a ficha, o 3º não faz nada;
  `page.goBack()` na confirmação fecha tudo e nada é gasto; depois de usar o último Torrão o foco está no filtro; nenhum elemento
  focável fica atrás do fundo da gaveta; a árvore de acessibilidade da célula lê "3 Torrões de açúcar".
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=ajuda,haras-gaveta`. **Step 5:** commit "acerta Esc e foco na mochila".

### Task 6: PC e telas baixas (Entrega 1)

**Files:** Modify: `game.css`, `game.js` (`renderLoja`). Test: `ui-test.mjs` (bloco novo `moch-pc`)

**Interfaces:**
- Com `colunaFixa()`: `.loja-tela--pc`, a grade à esquerda (6 por linha) e, à direita, o painel fixo de 440 px (`gavetaHtml` com
  `fixa`), com as medidas do Haras. Sem item escolhido, o painel diz "Toque num item para ver o que ele faz."; o item escolhido fica
  marcado na grade (`aria-pressed`). O uso acontece no painel.
- Abaixo disso: uma coluna, com a folha. Celular deitado (altura ≤ 500 px): a folha ocupa a altura toda, com o corpo rolando.

- [ ] **Step 1: Teste que falha** (`moch-pc`): em 1280 × 800 a mochila cheia não rola a página, o painel mostra a ficha sem fundo
  escuro e o uso completo do Torrão acontece nele; em 1000 × 800, folha; em 780 × 360 e 320 × 568, ✕ à vista e sem rolagem lateral.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=haras-pc,exp-pc`. **Step 5:** commit "arruma a mochila em duas colunas no PC".

### Task 7: Regressões, custo e limpeza da Entrega 1

**Files:** Modify: `ui-test.mjs` (os três blocos `itens` ~4087, ~14636, ~14683; `fluxo-capturas-itens` ~23979; `acabamento`; `texto`;
`fluxo-pequeno`; `fluxo-desktop`), `ui-test-paralelo.mjs` (`DURACOES`), `fluidez.mjs` (~64–65), `folha-interface.mjs`, `wiki.mjs`,
`wiki-test.mjs`, `game.js`, `game.css`

- [ ] **Step 1:** rodar esses blocos em segundo plano e anotar o que falha.
- [ ] **Step 2:** trocar só o caminho (célula e ficha no lugar de `.item-linha--mochila` e do "Usar" da linha). O que cada bloco
  **confere** não muda: uma gravação por uso, o sorteio só depois de confirmar, outra aba, recusas, tetos, 44 px. Conferência que
  perdeu o objeto é listada no commit, com o motivo.
- [ ] **Step 3:** `fluidez.mjs`: o passo "Loja → Mochila" fica; entra "Mochila → ficha do item". Os tetos não sobem.
- [ ] **Step 4:** atualizar os textos do wiki; tirar o que ficou sem uso, com `grep` em `prototype/` antes: `mochilaAfkHtml`,
  `AFK_GRUPOS`, `.item-linha--mochila`, `.item-nota-uso`, `.comida-cavalos`, `.item-lista--afk`, a parte de origem `mochila` do
  `itemPassoHtml`. O `itemLinhaHtml` fica (a Loja ainda o usa até a Tarefa 10).
- [ ] **Step 5:** os blocos do Step 1 e os `moch-*` passam; `node prototype/tools/fluidez.mjs --teto 30` e `wiki-test.mjs` passam.
  Commit "ajusta os testes e o wiki à mochila em grade".

### Task 8: PARADA — revisão e fechamento da Entrega 1

- [ ] **Step 1:** revisão do Fable (só leitura): antes (as capturas `hoje-02`, `hoje-06` a `hoje-13` do estudo), depois e prévia, em
  360 × 640, 360 × 780, 390 × 844 (densidade 3) e 1280 × 800; mais as "Global Constraints" e o "Review Focus". Aplicar o que vale;
  o resto vai para o `ESTADO.md` com o motivo.
- [ ] **Step 2:** capturas oficiais de propósito: `final-21-mochila.png` (muda) e `final-21b-mochila-ficha.png` (nova). Qualquer
  outra que mudar é defeito; em especial `final-20-loja.png`, `final-09-loja.png` e `final-23-ficha-itens.png` não mudam nesta entrega.
- [ ] **Step 3:** `./scripts/check.sh` em segundo plano. Nenhum número de regra mudou, então o `balance.js` completo fica com o CI.
- [ ] **Step 4:** GDD §8.2 (só a descrição das telas), `ESTADO.md` (< 100 linhas), `decisoes.md` (L1 a L3, L5, L6), `docs/memoria/sistemas/loja.md` (criar). Commit "fecha a mochila em grade".
- [ ] **Step 5:** mostrar as capturas e a saída dos testes ao Vinicius e pedir o teste num Android de verdade (o "voltar" com a ficha
  aberta) e o sim para push, PR, merge e publicação.

---

# Entrega 2 · A Loja (ramo `feat/loja-vitrine`, a partir da `main` com a Entrega 1)

### Task 9: A faixa e as prateleiras

**Files:** Modify: `game.js` (`renderLoja` ~8330, `lojaEquipHtml` ~8632, `LOJA_TABS` ~8591, o `case 'loja-tab'` ~11498), `game.css`.
Test: `ui-test.mjs` (bloco novo `loja-vitrine`)

**Interfaces:**
- A parte Comprar passa a usar a faixa de 64 px da Tarefa 2 (L9).
- Produces: `ui.loja = { prat: 'itens' | 'pecas' | 'pedras', slot, msg }` (não gravado). A ação `loja-tab` continua: os ids dos cinco
  tipos de peça escolhem o tipo dentro de "Peças"; os ids novos `itens`, `pecas` e `pedras` escolhem a prateleira.
- Produces: `.loja-prats`, três botões numa linha só ("Do dia", "Peças", "Pedras"), `aria-pressed`. Com `GEAR_ON` desligado só existe
  "Do dia" e a linha de prateleiras não aparece.
- Entrar na aba abre em "Do dia"; voltar de uma subtela aberta a partir da Loja mantém a prateleira (como hoje mantém a parte).
- `reservaHtml()` fica no topo da prateleira aberta.

- [ ] **Step 1: Teste que falha** (`loja-vitrine`; 360 × 640, 360 × 780, 390 × 844): o 1º produto começa acima de y = 200; as três
  prateleiras cabem numa linha, sem quebrar palavra; trocar de prateleira não rola a página; com `GEAR_ON` falso (o caminho do bloco
  `fluxo-loja`), nenhuma prateleira de equipamento e `comprar` não faz nada; o aviso de reserva aparece com sala aberta.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit "separa a loja em três prateleiras".

### Task 10: Os cartões dos itens

**Files:** Modify: `game.js` (`lojaProdutoHtml` ~8305, `lojaLimiteHtml` ~8297, `lojaMotivo` ~8283, `lojaComprarHtml` ~8313,
`LOJA_ROTULO` ~8249, o `case 'item-comprar'` ~11331), `game.css`. Test: `ui-test.mjs` (bloco novo `loja-compra`)

**Interfaces:**
- Consumes: `Itens.podeComprar`, `Itens.comprar`, `ouroLivre`, `itemFichaHtml` (Tarefa 3). Nenhuma regra muda.
- Produces: `lojaProdutoHtml(id)` devolve `article.loja-cartao` com: o botão de cima (`gaveta-abrir`, `item:<id>`: ícone a 48 px e
  nome); a linha do limite (um quadradinho por compra possível, cheio ou vazio, `aria-hidden`, e o texto curto, com "tem N"); e o
  botão do preço (`data-acao="item-comprar"`, a moeda e o número; apagado, mostra o motivo curto com `indisponivel(lojaMotivo(...))`).
  Dois cartões por linha; os quatro itens cabem na 1ª tela a 360 × 640.
- Produces: `.loja-brinde`, o aviso que sobe por cima da lista depois da compra, sem empurrar nada: o texto e "Usar ›" (abre a
  ficha do item, já com os cavalos). Some no próximo toque. `motivoVivo` anuncia como hoje.
- Na ficha aberta pela Loja, o rodapé tem "Comprar · 🪙 120" (a mesma ação) acima da lista de cavalos.
- A Rédea nova não aparece na vitrine (L7).

- [ ] **Step 1: Teste que falha** (`loja-compra`): os rótulos dos quatro botões para Ouro de sobra, sem Ouro, reservado, limite do
  dia, Estrela comprada há 3 dias e mochila com 99: batem com `Itens.podeComprar`; a compra continua de um toque e muda o save uma vez
  com toque duplo; o aviso aparece, não muda a altura da página e "Usar ›" abre a ficha; virar o dia (o gancho do dia) com a tela e
  com a ficha abertas repõe os quadradinhos (Review Focus 4); outra aba que compra: o cartão se atualiza; nenhum cartão da Rédea; os
  quatro cartões inteiros na 1ª tela a 360 × 640.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=itens,reserva`. **Step 5:** commit "mostra os itens da loja em cartões".

### Task 11: Peças e Pedras

**Files:** Modify: `game.js` (`produtoHtml` ~8614, `pedraProdutoHtml`, `lojaStatsTxt`, `lojaDiffTxt`, `lojaBotaoHtml`, `lojaEquipHtml`;
os `case 'comprar'` e `'comprar-pedra'` ~11502–11540), `game.css`. Test: `ui-test.mjs` (bloco novo `loja-pecas`)

**Interfaces:**
- Produces: `.loja-tipos`, cinco botões de ícone (`data-acao="loja-tab"`, o id do tipo, `aria-label` com o nome, `aria-pressed`).
- Produces: `produtoHtml(def)` devolve `article.loja-cartao` com: o botão de cima (`gaveta-abrir`, `peca:<id>`: o ícone do tipo num
  ladrilho com a moldura da cor da raridade, e o nome); "+1 VEL · ▲ 0,25" (a comparação com a peça do cavalo ativo, de `lojaDiffTxt`,
  em forma e texto, não só cor); o botão do preço, no padrão da Tarefa 10 (sai o "Comprar (250)").
- Produces: `pecaFichaHtml(def)`: raridade, tipo, conjunto, o bônus, a comparação por extenso, as linhas de farm ("sorteadas ao
  comprar"), "Vale só no treino; não entra no Poder nem na corrida" e, no rodapé, o botão de comprar e "Comprar não equipa. A peça
  fica guardada na ficha."
- Produces: o aviso da compra da peça com "Equipar ›" (a ficha do cavalo ativo, seção Peças); o da pedra, com o total.
- "Pedras": dois cartões (×1 e ×5) e "Você tem N" no topo.
- As linhas de farm continuam sorteadas no `comprar`, pela seed, como hoje.

- [ ] **Step 1: Teste que falha** (`loja-pecas`): os cinco tipos cabem numa linha a 360 px e nenhum texto quebra palavra; para cada
  tipo, cinco cartões com o preço do catálogo; a comparação bate com `lojaDiffTxt` para slot vazio, igual e melhor; comprar muda o
  save uma vez, a peça entra em `state.items` sem equipar, com o mesmo sorteio de linhas de antes (seed fixa, comparado com a `main`);
  "Equipar ›" abre a seção Peças e o "voltar" retorna à prateleira "Peças", no mesmo tipo; nenhuma peça Lendária na vitrine; pedra ×5
  soma 5.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=equipamento,fluxo-equipamento,valor-peca`. **Step 5:** commit "mostra peças e pedras em cartões, com a ficha da peça".

### Task 12: PC e telas baixas (Entrega 2)

**Files:** Modify: `game.css`, `game.js`. Test: `ui-test.mjs` (bloco novo `loja-pc`)

**Interfaces:** com `colunaFixa()`, a vitrine à esquerda (3 cartões por linha) e o painel fixo da Tarefa 6 à direita, com a ficha do
item ou da peça; sem escolha, "Toque num produto para ver o que ele faz." O preço continua comprando no cartão.

- [ ] **Step 1: Teste que falha** (`loja-pc`): em 1280 × 800, as três prateleiras sem rolar a página; a ficha no painel, sem fundo
  escuro; em 1000 × 800, folha; em 780 × 360 e 320 × 568, o preço à vista e sem rolagem lateral.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=moch-pc,haras-pc`. **Step 5:** commit "arruma a loja em duas colunas no PC".

### Task 13: Confirmar a compra cara (L4, aprovada em 2026-12-28)

**Files:** Modify: `game.js` (constante `LOJA_CONFIRMA_DE = 1000`; os `case` de compra), `game.css`. Test: acréscimo ao `loja-compra`.
Modify: `docs/superpowers/specs/2026-11-16-itens-loja-diaria-design.md` (uma nota na §6), `docs/GDD.md` e `prototype/tools/wiki.mjs`
(onde dizem "um toque por compra") e `docs/memoria/decisoes.md` (28/12/2026; motivo: compra cara, toque errado custa muito).

**É decisão de regra separada:** muda o "um toque por compra" da spec de itens para compras de 1.000 de Ouro ou mais (hoje, só a
Estrela de treino). Preço, limite e o que o item faz não mudam.

**Interfaces:** o toque no preço de um produto de 1.000 ou mais abre a gaveta `compra` ("Comprar Estrela de treino?", "Sobram N de
Ouro", "Agora não" e o preço no botão); só o 2º toque chama a ação de compra de hoje. Abaixo de 1.000, um toque, como hoje.

- [ ] **Step 1: Teste que falha:** tocar no preço da Estrela não muda o save e abre a confirmação; "Agora não", Esc e "voltar" fecham
  sem gastar; o botão do preço compra uma vez com toque duplo; o Torrão continua de um toque; nenhuma peça (a mais cara custa 600) pede confirmação.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit "pede confirmação na compra de 1.000 de Ouro ou mais".

### Task 14: Regressões, custo e limpeza da Entrega 2

**Files:** Modify: `ui-test.mjs` (`itens`, `equipamento` ~3669, `fluxo-equipamento` ~22942, `fluxo-capturas-itens`, `fluxo-loja`
~24243, `reserva` ~739, `acabamento`, `texto`, `fluxo-abas`, `fluxo-pequeno`, `fluxo-desktop`), `ui-test-paralelo.mjs`, `fluidez.mjs`,
`medir-entrada.mjs`, `folha-interface.mjs`, `wiki.mjs`, `wiki-test.mjs`, `game.js`, `game.css`

- [ ] **Step 1:** rodar esses blocos em segundo plano e anotar o que falha. Trocar só o caminho; o que cada um confere fica.
- [ ] **Step 2:** `fluidez.mjs`: "aba Loja" fica; entram "Loja → Peças", "Loja → Pedras" e "Loja → ficha do produto". Os tetos não
  sobem. A faixa da cena não pode custar mais que a cena inteira de hoje (`data-ms` contra a `REGUA_QUADRO`, no bloco `ambiente`).
- [ ] **Step 3:** tirar o que ficou sem uso, com `grep` antes: `itemLinhaHtml` e `.item-linha*` (se a escolha de uso da ficha do
  cavalo não usar mais), `.produto*`, `.loja-grade`, `.abas--loja`, `.item-compra*`, `.item-preco`, `.item-limite`, as entradas mortas
  do `MOTIVO_ONDE`.
- [ ] **Step 4:** todos os blocos do Step 1, os `moch-*` e os `loja-*` passam; `fluidez.mjs --teto 30`, `wiki-test.mjs` e
  `arte-check.mjs` passam. Commit "ajusta os testes à vitrine e tira as listas antigas".

### Task 15: PARADA — revisão e fechamento da Entrega 2

- [ ] **Step 1:** revisão do Fable como na Tarefa 8, com a Loja e a Mochila inteiras, em 360 × 640, 360 × 780, 390 × 844 (densidade
  3) e 1280 × 800.
- [ ] **Step 2:** capturas oficiais de propósito: `final-20-loja.png` e `final-09-loja.png` (mudam) e `final-20b-loja-pecas.png`
  (nova). `final-21-mochila.png` e `final-21b-mochila-ficha.png` só mudam se a cabeça da tela mudou; qualquer outra é defeito.
- [ ] **Step 3:** `./scripts/check.sh` em segundo plano.
- [ ] **Step 4:** GDD §8.2, `ESTADO.md`, `decisoes.md` (L4 como ficou, L7 a L11), `sistemas/loja.md`. Commit "fecha a vitrine da loja".
- [ ] **Step 5:** mostrar as capturas e a saída dos testes ao Vinicius e pedir o sim para push, PR, merge e publicação.

## Riscos

1. **O "voltar" do Android numa aba raiz** (Tarefa 1) mexe no histórico que todas as telas usam. O teste roda no Chromium; num Android
   de verdade só o Vinicius confere. **Saída prevista se falhar:** a ficha deixa de ser folha e vira painel preso embaixo da grade
   (`gavetaHtml` no modo `embutida`), sem histórico; o conteúdo é o mesmo e só as Tarefas 3 e 5 mudam.
2. **Os testes de itens são muitos** (três blocos `itens`, mais `equipamento`, `fluxo-loja` e `fluxo-capturas-itens`; 67 linhas presas
   aos seletores de hoje). As Tarefas 7 e 14 são grandes; o perigo é afrouxar uma conferência ao trocar o caminho.
3. **Entre as entregas** a aba Loja fica com a Mochila nova e o Comprar antigo, com cabeças de alturas diferentes. Funciona, mas a
   linguagem fica misturada até a Entrega 2.
4. **Ícone a 48 px:** a arte dos itens tem 16 pixels; a 3× fica inteira, mas em densidades quebradas (2,625) pode borrar. A Tarefa 2
   confere nas densidades 1, 2 e 3, como a ilha.
5. **A Aveia dourada ganha um toque** (de 3 para 4). É o único fluxo que piora; se incomodar, ela ganha um botão "Usar" direto na célula.
6. **Outros refinos no mesmo `game.js`:** trazer a `main` antes de cada entrega; os números de linha deste plano são de `c40b1d60`.
7. **As 25 peças com o mesmo ícone do tipo:** só a cor da moldura e o nome distinguem. Ícone próprio é arte nova (fora do plano).

## Fora do plano (exigem regra, save ou arte; nada disto é feito)

- Marca de "novo" no item recém-ganho que dure entre sessões: campo novo no save.
- Ordenar ou favoritar itens: campo novo no save.
- Ícone próprio para cada uma das 25 peças: geração paga ou pixel art à mão.
- Mochila alcançável de qualquer tela, por um botão no topo (proposta C): outro plano, por cima deste.
- Loja de Gemas: bloco 6 do GDD e a avaliação jurídica.
- As opiniões de fora (dois revisores e o Gemini Pro, que pede o login do Vinicius) continuam opcionais e não bloqueiam o plano.
