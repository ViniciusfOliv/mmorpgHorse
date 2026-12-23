# Haras (a tela de cruzamento, refino de 2026-12)

Estudo `docs/superpowers/specs/2026-12-21-haras-refino-estudo.md` (proposta A, "Piquete do casal"); plano
`docs/superpowers/plans/2026-12-21-haras-refino.md`. A tela só mostra chances (`Breed.odds`, `Breed.grauTotal`, sem
RNG). O potro continua saindo de `harasFoal`, pela RNG da seed, depois de pagar e gravar; nada da tela vai para o save.

## Como a tela é montada (`game.js`, `renderHaras`)
- **Palco** (`.haras-palco`): o pasto assado por código (`Pasto.assa`/`Pasto.cena`, com `semAnel`) e o casal frente a
  frente. `drawHaras` desenha; `harasMedidas` e `harasAltura` dão a grade e a altura; `harasLugares` põe o casal acima
  das plaquinhas com `Pasto.par` (mesma escala inteira para os dois, da frente até o meio; teto de 72 px de arte por
  lado no palco largo). Sem parceiro, o lugar dele é um vulto pontilhado (`harasVulto`, pixels opacos, por causa do teto
  de alfa do `arte-check`). Sobre o canvas: `‹ Rancho`, o interruptor `Cruzar | Troca` (`.haras-modo`), as plaquinhas
  (`button.haras-placa[data-lado="meu"|"par"]`) e os botões transparentes sobre os cavalos (`.haras-toque`). Na Troca,
  uma fita vermelha embaixo da cena.
- **Cartão "Potro previsto"** (`harasPrevistoHtml`, placa `.estb-cartao`): barra de raridade com legenda, três fichas
  de estrelas (a de maior chance em destaque) e uma linha com elemento, skills e Corcel. `harasRaridades` é a conta
  única dos inteiros que somam 100 (com "<1%"): serve o cartão, a mini previsão das listas, a aba Chances e o cartão
  do nascimento. O Mítico nunca entra na barra.
- **Barra de ação** (`harasAcaoHtml`, `.haras-acao`, presa acima das abas): o botão verde com o preço dentro, a linha
  do que muda, os avisos com atalho ("Abrir vaga", "Usar a Troca", "Ir ao páreo") e a confirmação da Troca, que diz o
  que se perde. `harasProblemas(P)` devolve `[{cod, txt}]` para a tela; `harasProblems(P)` (as frases antigas) continua
  sendo a guarda das ações `cruzar`, `troca` e `troca-sim`. Botão apagado sempre tem motivo visível.
- **Gavetas** (ver abaixo): `haras-meu`, `haras-parceiro` (abas Aluguel | Minhas, ordem por preço ou chance, linhas
  `.haras-linha` com `data-acao="haras-mine"`/`"haras-partner"`) e `haras-detalhes` (abas Chances | Herança |
  Aparência; Chances tem três títulos, "Raridade", "Estrelas" e "O que move as chances", com frases simples; o
  contêiner mantém a classe `calc`).
- **Nascimento** (`ui.haras.nasc`, preenchido por `harasNasce` só depois de o `gravaGasto` dar certo): o potro entre os
  pais, uma escala inteira menor que eles (`Pasto.trio`; na Troca os pais são clones), vulto até 0,7 s, clarão, cor, e
  o cartão aos 1,5 s, no toque (`haras-pular`) ou na hora com movimento reduzido. `harasNascHtml`: a faixa
  "Nasceu X!", "Onde caiu nas chances" com
  a marca na raridade que saiu, de onde veio cada skill, e os botões "Ver a ficha", "Tornar ativa", "Cruzar de novo".
- **PC** (`harasFixa()`, largura ≥ 1180): grade `minmax(0, 1fr) 440px`; à direita o painel fixo, sempre aberto (lista
  de parceiros por padrão; "‹ Parceiros" volta de Meu cavalo e de Detalhes), sem fundo escuro nem Tab preso. De 900 a
  1179 px: uma coluna com a gaveta de folha.
- **Telas baixas** (altura < 700 px): palco com cerca de 198 px de CSS e o cartão sem a linha de fichas; o casal cabe
  sem rolar em 360×640 e 320×568. No nascimento a página pode rolar; o topo do cartão aparece sem rolar.

## A gaveta (peça comum com a ficha do cavalo, unida em 2026-12-22)
Uma `gavetaHtml(id, titulo, corpoHtml, opts)` pura e um conjunto de regras `.gaveta*` (`game.css`, logo antes da ficha).
A raiz é sempre `<section class="gaveta" data-gaveta=id>`, e o título, `h2#gaveta-t-<id>`. Três modos, pelas `opts`:
- **folha** (sem opção; o Haras até 1179 px): `role="dialog"`, `aria-modal`, `.gaveta-fundo`, Tab preso; fecha por ✕, fundo,
  Esc, "voltar", troca de tela e save adotado de outra aba; o foco volta a quem abriu. Guarda de 400 ms contra o toque
  duplo, ao abrir e ao fechar.
- **`fixa`** (o painel do Haras no PC): `role="region"`, sem fundo, sem ✕; `voltar` é o texto do botão que volta à lista.
- **`embutida`** (a ficha): no fluxo da tela, sem fundo nem Tab preso; o estado é da `ui.montaria`.
Em qualquer modo: `fechar = { acao, id }`, `tira` e `pe` (o Haras não usa os dois últimos).
`ui.gaveta = null | { id, de }`, `gavetaAbre`, `gavetaFecha`, `gavetaFoco` e as ações `gaveta-abrir`/`gaveta-fechar` são só da
folha e da fixa; para achá-las na tela, `gavetaEl()` e `gavetaTitulo()`, que nunca pegam a embutida. `gavetaCorpo()` vale nos
três modos (o `rerenderKeepScroll` guarda a rolagem por ele). No CSS, o que é da folha e da fixa fica sob
`.gaveta:not(.gaveta--embutida)`, e o da ficha, sob `.gaveta--embutida`. As duas subidas são diferentes de propósito:
`gaveta-sobe` na folha, `ficha-sobe` no `.ficha-secao` que envolve a embutida.

## Testes
- Contas puras: `node prototype/tools/pasto-test.mjs` (`Pasto.par`, `Pasto.trio`) e `node prototype/tools/sim-test.js`
  (`Breed.grauTotal`).
- Interface (`ui-test.mjs`): `haras-piquete` (palco, vulto, cartão), `haras-gaveta` (gaveta e listas; a peça única com a ficha), `haras-acao`
  (botão, avisos, Troca), `haras-nasce` (pagar, gravar, revelar; toque duplo), `haras-pc` (duas colunas, telas baixas,
  densidades altas). Blocos antigos que passam pela tela: `fluxo-cruzamento`, `gravacao2`, `estabulo-acoes`, `marcas`,
  `portes`, `selo`, `icones`, `acabamento`, `crescimento-jogo`, `ambiente`.
- Ajudantes: `abreHaras`, `harasEscolhe(pg, { mine, kind, id })`, `harasDetalhes(pg, aba)`, `capHaras` (capturas de
  conferência na pasta de `HARAS_SHOTS`, fora do repositório).
- Cuidado: `UI_SO=fluxo-cruzamento` sem `SHOTS_DIR` regrava a captura oficial `final-08-haras.png`.

## O que ficou de fora
Sprite de potro e interior do haras (arte paga), comprar vaga dentro do Haras (regra da loja), o celeiro vermelho do
pasto contra a baia do prédio "Haras" no Rancho. Decisões que esperam o Vinicius: `docs/memoria/ESTADO.md`.

## Achados menores em aberto (revisão final de 2026-12-22; nenhum mexe em Ouro ou save)
- Rolagem curta: celular de 700 a 740 px de altura com densidade 3 (casal 7 a 18 px; nascimento 21 a 41 px); coluna
  única baixa (1024×600 rola ~130 px; o cartão fica inteiro acima da barra no fim); no PC, 34 px com o aviso geral da
  tela (`noticeHtml` não liga `haras-tela--cheia`, que hoje sai de uma regex sobre o HTML da barra).
- Modo DEV: a barra sobe 64 px e cobre a base do cartão; o botão DEV fica por cima da lista da gaveta. Só no DEV.
- Gaveta: a página rola por trás da folha com a roda do mouse; em tela raiz o "voltar" sairia do jogo (nenhuma tela
  raiz usa a folha hoje); falta um caso da gaveta no bloco `producao` (`jogo.html`); em 320×568 um clique automático
  logo depois de abrir caiu fora da linha (não investigado); num redesenho com o foco no ✕ da folha, o foco se perde
  até o próximo Tab (`focusAction` acha primeiro o `.gaveta-fundo`); com foco de teclado numa linha fora da vista, o
  redesenho rola a lista até ela (sem teste no Haras; conferir num Android que o toque não faz isso).
- Chances: com pais de raridades diferentes, "subir" e "descer" não dizem em relação a quê; "se descer" aparece com pais
  Comuns e "se subir" com Lendários, casos que não acontecem.
- Fluidez: abrir o Haras custa ~5 ms de CPU a mais que o antigo (2026-12-22, medidas alternadas na mesma máquina: 38 e 39
  contra 33 e 33; meta 30, teto do `ui-test` 78).
- Memória: o cache do pasto guarda 5 cenas (`CENAS_MAX`); falta medir os MB com ele cheio em 360×780 a 3× e no PC.
- Cartão: a linha de fichas passa 2 a 4 px da área útil em 360 px com "Água ou Grama"; a ficha "Corcel" não explica o
  que é.
- Nascimento: no PC sobra madeira vazia abaixo do cartão; em 390×844 a 3× os pais descem duas escalas em relação ao
  casal (6 para 4: em 5 não há base que livre o Voltar e a cabeça); com a grade em 1 (360 px a 1×) vale a reserva e o
  potro sai do tamanho dos pais; em PC logo abaixo de 1280 px a 1× (1265×800) os pais ficam 51 px de arte acima do
  potro, mais ao fundo que em 1280 (nada coberto; nenhum teste trava essa faixa).
- Código: `HARAS_H`, `HARAS_FAIXA`, `HARAS_TOPO`, `HARAS_PLACA` e outras repetem medidas do CSS; `HARAS_CASCO` copia
  o `PE` privado do `pasto.js`; `harasRevela` refaz no DOM o que `renderHaras` produz com `revelado`.
- Testes: o `TRONCO` do `pasto.js` foi medido à mão e o `pasto-test` o copia (falta conferir contra o sprite, como
  `CAIXA` e `CABECA`); o `pasto-test` do `par` não confere a simetria; o bloco
  `ambiente` mede o custo do Haras sem parceiro; "potro liberado" tira o potro do estado à mão; faltam casos de coluna
  única baixa e de 320×568 com aviso; nenhum confere a animação de entrada da gaveta; o alto contraste só tem teste dos botões ligados.
- Arte: `prototype/arte/animacao-amostra.html` e `prototype/spike/engine.html` ficaram fora de sincronia com a saída
  da cena `cavalos`; o painel do piloto (idle por código contra os quadros pagos) saiu da amostra, os PNG continuam.
