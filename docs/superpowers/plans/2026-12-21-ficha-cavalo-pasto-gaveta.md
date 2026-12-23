# Ficha do cavalo, proposta A (pasto com gaveta) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** escrito em 2026-12-21 e **aprovado pelo Vinicius em 2026-12-21**; em execução por subagentes (Opus implementa, Fable revisa). As decisões F1 a F12 já estão aprovadas na
recomendação (`docs/memoria/decisoes.md`, 2026-12-21). Nenhum código de `prototype/src` foi escrito.

**Goal:** a ficha do cavalo deixa de ser a baia escura com quatro abas expostas e passa a ser o cavalo vivo no pasto de
dia, uma placa só com a identidade e um menu de cinco ladrilhos (Pontos, Skills, Peças, Dados, Mais); cada ladrilho abre
uma gaveta com um assunto só. No PC, cena à esquerda e painel à direita. Nenhuma regra, preço, número ou campo do save muda.

**Architecture:**
- A tela continua sendo `montaria` (`renderMontaria`, `goMontaria`, o título `#t-montaria`, o estado `ui.montaria`). O que
  muda é a casca: a cabeça com o retrato na baia sai; entram a cena (`canvas[data-ficha-cena]`), a placa, os ladrilhos e a
  gaveta. O miolo de cada assunto (`montariaStatusHtml`, o bloco de skills, `montariaEquipHtml`, os dados da
  `montariaFichaHtml`) é reaproveitado dentro da gaveta.
- A cena usa o que o Estábulo já usa: `Pasto.assa`, `Pasto.lugares` (n = 1), `Pasto.cena`, `pastoCavalo`, `pastoDesenha`.
  Um desenhista novo, `drawFichaCena`, é a versão de um cavalo só do `drawVitrine`. As alturas da cena são degraus fixos,
  calculados sem ler a página, para o aquecimento poder assar antes.
- `ui.montaria.aba` passa a aceitar `null` (o menu, nenhuma seção aberta) e o id novo `'mais'`. Os ids de hoje ficam
  (`status`, `skills`, `equip`, `ficha`); só os rótulos mudam.
- **Uma gaveta só no jogo.** A gaveta da ficha é a peça genérica combinada com a sessão do Haras (`gavetaHtml`, classes
  `.gaveta*`; contrato em `haras-gaveta-contrato.md` e `ficha-gaveta-pedidos.md`, na pasta de notas da coordenação), no
  modo embutido: sem fundo escuro, sem prender o Tab, dentro do fluxo da página. Quem abre e fecha é o estado da ficha
  (`ui.montaria.aba`), não o `ui.gaveta` do modo que sobe por cima da tela. Quem chegar primeiro à `main` cria a peça; a
  outra sessão traz a `main` e usa a mesma.
- A ordem segue a das outras telas: Tarefas 1 a 6 fazem o protótipo, sem capturas oficiais; a Tarefa 7 é uma **parada**
  para a revisão visual do Fable; a Tarefa 8 fecha (capturas oficiais de propósito, GDD, memória, `check.sh`).

**Tech Stack:** HTML/CSS/JS sem dependências, Canvas 2D, Node (`prototype/tools/pasto-test.mjs`), Playwright
(`prototype/tools/ui-test.mjs`, `prototype/tools/fluidez.mjs`).

**Spec:** `docs/superpowers/specs/anexos/2026-12-21-ficha-cavalo-previa/estudo.md` (decisões F1 a F12, onde vai cada
função de hoje, linguagem comum com o Haras). A **prévia é a referência visual e de comportamento**: na mesma pasta,
`tela.html#a` (com `tela.css` e `tela.js`); as classes `.pv-*` dela viram `.ficha-*` no jogo. Capturas da tela de hoje e
medidas: `capturas/hoje-*` e `medidas-hoje.json`. Onde a prévia e este plano divergirem, vale o plano.

## O que muda para o jogador

1. Ao tocar no nome do cavalo no Estábulo, abre o cavalo grande no pasto, com a placa (nome, sexo, Ativa, estrelas, nível
   e XP, tipo, raridade, Poder) e cinco ladrilhos. A primeira tela cabe sem rolagem.
2. Cada ladrilho abre uma gaveta: Pontos, Skills, Peças, Dados (a aba "Ficha" de hoje, sem as ações) e Mais (tornar ativa,
   renomear, liberar). Os atalhos "Pontos" e "Equipar" do Estábulo, o balão do Rancho e o resultado já abrem na seção.
3. No celular, com a gaveta aberta, a cena encolhe (o cavalo continua inteiro) e as cinco seções viram ícones numa linha,
   com o nome só na ativa e o ✕ no fim.
4. Pontos: um seletor ×1, ×5, ×10 e um "+" por status, no lugar de três botões por linha.
5. Com pontos no rascunho, trocar de seção, fechar, voltar ou trocar de cavalo pergunta antes de descartar.
6. Setas na cena trocam de cavalo sem voltar ao Estábulo. Tocar no cavalo faz ele pastar.
7. O "Voltar" vira "‹ Estábulo" (o nome de para onde volta), no canto de cima à esquerda da cena.

## Global Constraints

- Nenhuma regra, preço, número ou campo do save muda. `RS.*`, `travaPontos`, `rascunhoOk`, `botaoMaisInfo`,
  `motivoAtivar`, `motivoLiberar` e os handlers de gravação ficam como estão; a tela só os chama.
- CLAUDE.md §8 continua valendo na tela nova: com páreo aberto, ponto que suba o Poder da ativa acima do que a sala viu
  não entra (o "+" fica indisponível com o motivo, e o Confirmar travado mostra o motivo); nada é sorteado ao abrir ou
  trocar de seção; uso de item e subida de rank só depois de confirmar.
- Sem dependência nova. Sem geração paga: o cenário é o pasto que já existe.
- Não editar `prototype/dist/` à mão: `node prototype/build.mjs` e commitar `dist/` junto com `src/`.
- Seletores que os testes já usam e que **não mudam**: `#t-montaria`; `[data-acao="montaria-aba"][data-id="status|skills|equip|ficha"]`;
  `[data-acao="montaria-voltar"]`; `[data-acao="ponto-mais"][data-id][data-n]`; `pontos-sugerir`, `pontos-desfazer`,
  `pontos-confirmar`, `redistribuir`, `ativar`, `renomear`, `renomear-ok`, `renomear-nao`, `liberar`, `liberar-sim`,
  `liberar-nao`; a classe `.barra-acao` do rodapé dos pontos; `data-status` nas linhas dos status.
- Alvos de toque de 44 px no mínimo (voltar, setas, ✕, ladrilhos, ícones da tira, "+", seletor de passo).
- Rótulos exatos: ladrilhos e seções "Pontos", "Skills", "Peças", "Dados", "Mais"; voltar "‹ " + rótulo da aba de
  destino (o mesmo destino que `voltaDaSubtela` já usa: "‹ Estábulo", "‹ Rancho", "‹ Correr", "‹ Loja", "‹ Expedição");
  seletor "por toque" com "×1", "×5", "×10"; bloco recolhido "Itens de treino e redistribuir"; pergunta do rascunho
  "Descartar os N pontos do rascunho?" com "Descartar" e "Continuar".
- Código de teste dentro do jogo só entre `/*@teste:inicio*/` e `/*@teste:fim*/`, como no `drawVitrine`.
- Movimento reduzido: cavalo parado, gaveta sem animação.
- Commits pequenos, mensagem em português no imperativo. Sem push nem merge sem o sim do Vinicius.
- As capturas oficiais (`prototype/screens/`) só mudam na Tarefa 8.

## Fora deste plano

- A linha de cavalo de 64 px com busto vivo para pai e mãe (linguagem comum com o Haras): entra quando o componente do
  Haras existir na `main`; até lá, o `paiHtml` de hoje.
- O modo da gaveta que sobe por cima da tela (`ui.gaveta`, `gavetaAbre`, `gavetaFecha`, fundo, Tab preso): é do plano do
  Haras (Tarefa 3 de lá).
- A regra única do toque no cavalo (escolhe no Haras, reage na ficha) e a H5 do Haras seguem com o Vinicius.
- Cenário próprio e reação nova ao toque: pediriam arte paga (lista "À parte" do estudo).

## Review Focus

Condições que a spec deixa implícitas e que mais podem pegar o jogador; cada uma tem o teste na tarefa que é dona do código.

1. **Voltar do aparelho com a gaveta aberta e com rascunho.** Espera-se: aberta pelo menu, o voltar fecha a gaveta; aberta
   por atalho, volta para a origem; com rascunho, pergunta antes. (Tarefas 1 e 5)
2. **Janela baixa (320 × 568, 360 × 640) e texto de 16 letras.** Espera-se: os ladrilhos inteiros acima da barra de abas, o
   nome sem cortar a placa nem o selo da cena, a gaveta com pelo menos 200 px de corpo. (Tarefa 3)
3. **O cavalo some com a ficha aberta** (liberado, save de outra aba) ou é o único do estábulo. Espera-se: volta para a aba
   sem erro; sem setas com um cavalo só. (Tarefa 5)
4. **Girar ou redimensionar com a ficha aberta, e movimento reduzido.** Espera-se: a cena refeita no tamanho novo, sem
   canvas esticado; cavalo parado com movimento reduzido. (Tarefa 2)
5. **Páreo aberto na montaria ativa.** Espera-se: "+" e "Tornar ativa" indisponíveis com o motivo logo abaixo, na gaveta e
   na placa, e o Confirmar travado com o motivo no rodapé. (Tarefas 3 e 4)

---

### Task 1: Estado e navegação da ficha (menu, cinco seções, entrada híbrida, voltar)

**Files:**
- Modify: `prototype/src/game.js` (`MONTARIA_ABAS`, `montariaAbaValida`, `goMontaria`, os casos `'montaria'`,
  `'montaria-aba'` e `'montaria-voltar'` do tratador de ações, `voltaDaSubtela`, `montariaFichaHtml`)
- Test: `prototype/tools/ui-test.mjs` (bloco novo `ficha-menu`, ajudante `fichaDe`)

**Interfaces:**
- Produces:
  - `MONTARIA_ABAS`: `[{id:'status',rotulo:'Pontos'}, {id:'skills',rotulo:'Skills'}, {id:'equip',rotulo:'Peças'} (só com GEAR_ON), {id:'ficha',rotulo:'Dados'}, {id:'mais',rotulo:'Mais'}]`.
  - `goMontaria(uid, aba)`: `aba === null` abre no menu (`ui.montaria.aba = null`); id inválido continua virando `'status'`.
    `ui.montaria` ganha `peloMenu` (bool: a seção foi aberta a partir do menu), `passo: 1`, `recolhe: false`, `sair: null`.
  - ação `montaria-aba` aceita `mais`; ação nova `montaria-fechar` (volta ao menu, com as mesmas limpezas do `montaria-aba`).
  - `montariaDadosHtml(m)` (a lista de dados e a linhagem, mais Liga, XP em número, e os ⓘ de raridade, estrelas e liga
    que saem da cabeça; "Cruzas restantes" em pontinhos cheios e vazios, com "N de M" no texto alternativo; pai e mãe
    continuam com o `paiHtml` de hoje) e `montariaMaisHtml(m)` (o bloco de ações de hoje: Tornar ativa, Renomear, Liberar, com o campo,
    a confirmação e os motivos). `montariaFichaHtml` deixa de existir.
  - `fichaVoltarRotulo()`: `'‹ ' + rótulo da aba ui.tab` (de `ABAS`).
- Consumes: nada de outras tarefas.

- [ ] **Passo 1: escrever o bloco `ficha-menu` (falhando)**, registrado em `BLOCOS` logo depois de `estabulo-acoes`. Asserções:
  - pelo nome no cartão do Estábulo: `#t-montaria` existe, nenhum `[data-ficha-secao]`, e os ladrilhos
    `[data-acao="montaria-aba"]` têm os ids, nesta ordem, `status, skills, equip, ficha, mais` (sem `equip` se `GEAR_ON` for falso) e os rótulos da lista acima;
  - por `[data-acao="estb-pontos"]`: `[data-ficha-secao="status"]` existe; por `[data-acao="estb-equipar"]`: `[data-ficha-secao="equip"]`;
  - `[data-acao="montaria-fechar"]` leva de volta ao menu, com o foco no ladrilho da seção fechada;
  - `history.back()` com a seção aberta pelo menu fecha a seção e continua na ficha; aberta por `estb-pontos`, volta ao Estábulo com o foco em `estb-pontos`;
  - `[data-acao="montaria-voltar"]` tem o texto "‹ Estábulo" e volta ao Estábulo com o foco no nome do cavalo (como hoje);
  - em Dados, a linha das cruzas tem os pontinhos com `aria-label` "N de M" igual a `m.breedLeft`; não há `ativar`, `renomear` nem `liberar`; em Mais há os três (com `ativar` só no cavalo que não é o ativo).
- [ ] **Passo 2: rodar** `UI_SO=ficha-menu node prototype/tools/ui-test.mjs` — esperado: falha (seletores novos não existem).
- [ ] **Passo 3: implementar** o estado e as ações acima. O caso `'montaria'` chama `goMontaria(id, null)`; os outros cinco
  chamadores ficam como estão. O voltar do aparelho: se `ui.montaria.aba && ui.montaria.peloMenu`, fecha a seção; senão,
  `voltaDaSubtela()`. Nesta tarefa a casca ainda pode ser a de hoje (cabeça + corpo): os ladrilhos entram no lugar das
  sub-abas e a seção aberta ganha `data-ficha-secao`.
- [ ] **Passo 4: `fichaDe(pg, uid, { menu })` no ui-test:** sem `menu`, abre a ficha e toca no ladrilho `status` (os 64
  usos de hoje continuam chegando na seção de pontos); com `menu: true`, para no menu.
- [ ] **Passo 5: rodar** `UI_SO=ficha-menu,estabulo-acoes,build,skills-aba node prototype/tools/ui-test.mjs` — esperado: verde.
- [ ] **Passo 6: commit** — "abre a ficha no menu e separa Dados de Mais".

### Task 2: A cena do pasto na ficha

**Files:**
- Modify: `prototype/src/pasto.js` (o limite do cache de cenas assadas), `prototype/src/game.js` (`render`, `hydrate`,
  o `resize`, os passos do aquecimento; funções novas abaixo)
- Test: `prototype/tools/pasto-test.mjs`, `prototype/tools/ui-test.mjs` (bloco novo `ficha-cena`), `prototype/tools/fluidez.mjs`

**Interfaces:**
- Produces:
  - `pasto.js`: constante `CENAS_MAX = 4` (era 2 fixo no `assa`): Estábulo, ficha fechada, ficha aberta e uma de folga.
  - `fichaAlturas(larg, alt, css)` (pura): `{ fechada, aberta }` em pixels de arte. Celular (`larg < 900`): `aberta = 150`;
    `fechada` = o maior de `[300, 250, 190]` cuja altura em CSS cabe em `alt − 50 − 62 − 212` (topo, barra de abas, placa e
    ladrilhos), ou 190. De 900 px para cima: `fechada = aberta =` a altura que o Estábulo usa no PC (`PASTO_H_PC`, pela janela).
  - `fichaCenaHtml(m)`: o palco com `<canvas class="ficha-cena" data-ficha-cena aria-hidden="true">` e, por cima, o voltar,
    as setas (Tarefa 5), o selo "Nome · Poder" (só com seção aberta no celular) e o botão de toque (Tarefa 6).
  - `drawFichaCena(cv)`: como o `drawVitrine`, com um cavalo só (`Pasto.lugares({ W, H, k, n: 1 })`), sem plaquinha, sem
    botões de cavalo, sem marcas. Guarda o item em `cv.__ficha` com `troca(m)`, `refaz()`, `draw(t)` e `L`. Entre os
    marcadores de teste, põe `data-arte`, `data-uid` e `data-pasto` (JSON com `W`, `H`, `k`, `uids`, `lugares`).
  - `fichaPasso()`: passo do aquecimento que assa as duas cenas da ficha (`Pasto.assa`) e monta os quadros do pastar do
    cavalo ativo; entra em `aquecePassos` depois do passo do pasto.
- Consumes: `ui.montaria.aba` (Tarefa 1) para escolher `fechada` ou `aberta`.

- [ ] **Passo 1: `pasto-test.mjs` (falhando):** assar cinco medidas diferentes e conferir `Pasto.guardados() === 4`; assar de novo a 2ª medida não conta como assada nova.
- [ ] **Passo 2: bloco `ficha-cena` (falhando).** Asserções, a 360 × 780 @2, 390 × 844 @2 e 1280 × 800:
  - o canvas existe e `data-pasto` tem `uids` com um uid só, o do cavalo da ficha, e um lugar;
  - celular fechado: `H` é 300 a 780 e a 844 de altura; a 360 × 640, 250; a 320 × 568, 190; celular com seção aberta: `H = 150`;
  - a caixa do cavalo (`lugares[0].caixa` do `data-pasto`) fica inteira dentro do canvas nos dois estados;
  - sem rolagem horizontal; no menu, a página não rola (altura do documento ≤ a da janela) a 360 × 780 e 390 × 844;
  - redimensionar de 360 × 780 para 780 × 360 e de volta: `data-arte` acompanha e o canvas não fica esticado (largura CSS = `W × css`);
  - com `prefers-reduced-motion`, dois quadros com 1 s de diferença são iguais pixel a pixel;
  - voltar ao Estábulo e abrir a ficha de novo não assa cena nova (contador de assadas igual).
- [ ] **Passo 3: `fluidez.mjs`:** acrescentar em `TROCAS`, depois de `ficha`: `['ficha-secao', 'abrir Pontos pelo menu', '[data-acao="montaria-aba"][data-id="status"]', '[data-ficha-secao="status"]', 'troca']` e `['ficha-fechar', 'fechar a gaveta', '[data-acao="montaria-fechar"]', '.ficha-menu', 'troca']`; a troca `ficha-voltar` passa a partir do menu.
- [ ] **Passo 4: implementar.** `render()` só chama `Pasto.solta()` quando a tela não é `estabulo` nem `montaria`.
  `hydrate` desenha `canvas[data-ficha-cena]`. O `resize` trata `canvas[data-ficha-cena]` como trata `canvas[data-vitrine]`.
  Abrir ou fechar a seção troca a altura da cena sem refazer a tela inteira quando der (`cv.__ficha.troca`).
- [ ] **Passo 5: rodar** `node prototype/tools/pasto-test.mjs`, `UI_SO=ficha-cena,estabulo-pasto,estabulo-vitrine node prototype/tools/ui-test.mjs` e `node prototype/tools/fluidez.mjs --teto 30` — esperado: verde, com `ficha`, `ficha-secao`, `ficha-fechar` e `ficha-voltar` abaixo de 30 ms de CPU.
- [ ] **Passo 6: se alguma troca da ficha passar de 30 ms mesmo com o aquecimento:** a cena fechada passa a usar as medidas do Estábulo (`pastoUlt`: a mesma cena assada) e a aberta vira um corte da mesma cena (o canvas preso embaixo num palco de 150 px de arte, com `overflow: hidden`). Registrar a escolha em `docs/memoria/decisoes.md`.
- [ ] **Passo 7: commit** — "desenha o cavalo da ficha no pasto".

### Task 3: Placa, ladrilhos e gaveta (celular e PC)

**Files:**
- Modify: `prototype/src/game.js` (`renderMontaria`, `gavetaHtml`), `prototype/src/game.css` (bloco "Gaveta", da peça comum, e bloco novo "Ficha do cavalo: pasto com gaveta"; as regras `.montaria-cabeca` e `.retrato-palco` da ficha saem se nada mais as usar)
- Test: `prototype/tools/ui-test.mjs` (bloco novo `ficha-layout`; blocos `celular`, `areasegura`, `acabamento`, `texto` ajustados)

**Interfaces:**
- Consumes: Tarefas 1 e 2; a peça `gavetaHtml` se ela já estiver na `main` (trazer a `main` antes de começar a tarefa).
- Produces (a peça comum, criada aqui só se ainda não existir; se existir, entram só os `opts` que faltarem):
  - `gavetaHtml(id, titulo, corpoHtml, opts)`: pura (não lê `ui.gaveta`); devolve `section.gaveta[data-gaveta="<id>"]` com
    `.gaveta-cab` (o `h2` do título e o `button.gaveta-x`, 44 px), `.gaveta-corpo` (rola por dentro) e, se houver,
    `.gaveta-pe`. `opts`:
    - `embutida: true` — sem `.gaveta-fundo`, sem prender o Tab, sem posição fixa (classe `.gaveta--embutida`): a tela dá a altura;
    - `tira: html` — no lugar do título à vista (o `h2` fica só para o leitor de tela), a linha de seções dentro do `.gaveta-cab`, antes do ✕;
    - `pe: html` — o rodapé preso `.gaveta-pe`, fora da rolagem do corpo;
    - `fechar: { acao, id }` — a ação do ✕ (padrão: `gaveta-fechar`); a ficha passa `montaria-fechar`, por causa do rascunho;
    - `fixa` — do Haras (painel da direita no PC, sem ✕); a ficha não usa.
- Produces (HTML de `renderMontaria`):
  - `section.tela.tela--larga.ficha-tela` (com `.ficha-tela--aberta` quando há seção), `aria-labelledby="t-montaria"`;
  - `.ficha-palco` (a cena) e `.ficha-painel` (o resto);
  - a placa: `article.estb-cartao.ficha-placa` com o `h1#t-montaria` (nome, sexo, `#n`, selo "Ativa" ou o botão
    `ativar` com o motivo embaixo), estrelas, nível e barra de XP, tipo, raridade e "Poder N" com o ⓘ do Poder;
  - o menu: `div.estb-acoes.ficha-menu` com cinco `button.estb-acao[data-acao="montaria-aba"]` (ícone, rótulo, uma linha
    de estado: "N livres" ou "em dia", "X de Y", "X de 5", "linhagem", "ações"; o selo "+N" em Pontos com `pontosQueCabem(m) > 0`);
  - a gaveta: `div.ficha-secao[data-ficha-secao="<id>"]` com `gavetaHtml(id, rótulo, corpo, { embutida: true, tira, pe, fechar: { acao: 'montaria-fechar' } })`.
    No celular e até 1179 px, `tira` é a `.ficha-tira`: os cinco `montaria-aba` em ícones de 44 px, com o nome só na
    ativa; de 1180 px para cima não há `tira` (o título da seção e o ✕, com os ladrilhos ainda à vista acima). `pe` é a
    `.barra-acao` dos pontos, só em Pontos com rascunho. O Esc fecha a seção pela mesma ação do ✕;
  - de 1180 px para cima (`ESTB_COLUNA`, como o Estábulo): duas colunas, cena à esquerda e painel de 440 px à direita; sem
    seção aberta, o painel mostra o resumo dos seis status (a lista `.estb-barras` do cartão do Estábulo). De 900 a 1179 px:
    uma coluna, como no celular.
- O passo de item (`itemPassoHtml`), a confirmação do rank (`rankPassoHtml`) e os avisos (`ui.itemMsg`) aparecem dentro do corpo da gaveta, como hoje aparecem no lugar da sub-aba.

- [ ] **Passo 1: bloco `ficha-layout` (falhando).** Asserções:
  - 360 × 780, 390 × 844, 360 × 640 e 320 × 568, no menu: sem rolagem horizontal; o fim do `.ficha-menu` acima do topo da
    barra de abas; no máximo 12 controles na tela (contados como em `medidas-hoje.json`); nenhum `.caixa` azul na ficha;
  - com cada seção aberta: voltar, setas, ✕, ícones da tira e "+" com 44 px ou mais; o `.gaveta-corpo` com 200 px ou mais e rolando por dentro; nada atrás da barra de abas; nenhum `.gaveta-fundo` na ficha; o Esc fecha a seção e devolve o foco ao ladrilho dela (com rascunho, mostra a pergunta da Tarefa 5);
  - 1280 × 800: `.ficha-palco` à esquerda e `.ficha-painel` com 440 px (±4) à direita; a página não rola; sem seção, `.estb-barras` com seis linhas;
  - nome de 16 letras ("Abcdefghijklmnop"): a placa e o selo da cena não passam da largura da tela;
  - páreo aberto na ativa de outro cavalo: o `ativar` da placa fica `aria-disabled` e o motivo aparece logo abaixo dele;
  - Skills, Peças, Dados e Mais abertas a 360 px: sem rolagem horizontal.
- [ ] **Passo 2: rodar** `UI_SO=ficha-layout node prototype/tools/ui-test.mjs` — esperado: falha.
- [ ] **Passo 3: implementar** a casca nova e o CSS, portando da prévia (`tela.css`: `.pv-palco`, `.pv-placa`, `.pv-menu`, `.pv-abas`/`.pv-aba`, `.pv-tira`, `.pv-chip`, `.pv-voltar`, `.pv-seta`, `.pv-resumo`), com os tokens do jogo e sem cor nova. O visual da gaveta (`.pv-gaveta*` na prévia) vai para as classes `.gaveta*` da peça comum, não para classes da ficha.
- [ ] **Passo 4: rodar** `UI_SO=ficha-layout,ficha-menu,ficha-cena,celular,areasegura,acabamento,texto node prototype/tools/ui-test.mjs` — ajustar nos blocos antigos só os seletores da casca que saiu (`.montaria-cabeca`, `.subabas`) e as medidas que eram da baia; esperado: verde.
- [ ] **Passo 5: commit** — "troca a casca da ficha pela placa, pelos ladrilhos e pela gaveta".

### Task 4: Pontos com seletor de passo e um "+" por status

**Files:**
- Modify: `prototype/src/game.js` (`montariaStatusHtml`, `redistribuirHtml`/`itensStatusHtml` só no invólucro, o tratador de ações), `prototype/src/game.css`
- Test: `prototype/tools/ui-test.mjs` (ajudante novo `pontoMais`; blocos `build`, `nivel-pontos`, `selo-teto`, `build-nivel1`, `fluxo-build-teste`, `itens`)

**Interfaces:**
- Consumes: `ui.montaria.passo` e `ui.montaria.recolhe` (Tarefa 1).
- Produces:
  - ação `ponto-passo` (`data-n` em `BUILD_PASSOS`): grava `ui.montaria.passo` e redesenha; os três botões ficam num
    grupo "Pontos por toque", com `aria-pressed` no escolhido;
  - cada linha tem **um** `button[data-acao="ponto-mais"][data-id=k][data-n=<passo>]` com o texto "+N"; o título, o
    `aria-label` e o motivo de indisponível vêm de `botaoMaisInfo(m, r, k, passo, livres)`, como hoje. O tratador
    `ponto-mais` não muda;
  - o custo do próximo ponto ("·N") aparece à vista só quando N > 1; a frase para o leitor de tela fica sempre;
  - ação `ficha-recolhe`: abre e fecha o bloco "Itens de treino e redistribuir (N)" (`aria-expanded`), que guarda os itens
    de treino, o Redistribuir e a nota de genética e custo. Abre sozinho quando `ui.montaria.confirmaRedist`, quando há
    passo de item da ficha aberto, ou quando a ficha foi aberta pela Rédea nova (o foco vai para o Redistribuir, como hoje);
  - `pontoMais(pg, k, n)` no ui-test: toca no passo `n` se não estiver escolhido e depois no "+" do status `k`.

- [ ] **Passo 1: ajustar o bloco `build` (falhando):** 6 botões `ponto-mais` e 3 `ponto-passo` (9 controles de compra, eram 18); o passo escolhido continua depois de somar um ponto; com 3 pontos livres e o passo ×10, todos os "+" ficam `aria-disabled` com "Faltam pontos" no título; o "·2" aparece na linha que passou de 10 pontos comprados e não aparece nas outras; o Redistribuir só fica visível com o bloco aberto.
- [ ] **Passo 2: trocar** os cliques diretos em `[data-acao="ponto-mais"]...[data-n="N"]` do ui-test por `pontoMais` (42 usos).
- [ ] **Passo 3: rodar** `UI_SO=build node prototype/tools/ui-test.mjs` — esperado: falha.
- [ ] **Passo 4: implementar.**
- [ ] **Passo 5: rodar** `UI_SO=build,nivel-pontos,selo-teto,build-nivel1,fluxo-build-teste,itens node prototype/tools/ui-test.mjs` — esperado: verde.
- [ ] **Passo 6: commit** — "põe o seletor de passo e um mais por status nos pontos".

### Task 5: Rascunho protegido e troca de cavalo dentro da ficha

**Files:**
- Modify: `prototype/src/game.js` (tratador de ações, `voltaDaSubtela`, `montariaStatusHtml` no rodapé, `fichaCenaHtml`)
- Test: `prototype/tools/ui-test.mjs` (blocos novos `ficha-rascunho` e `ficha-troca`)

**Interfaces:**
- Consumes: Tarefas 1 a 4.
- Produces:
  - `ui.montaria.sair = { acao, id } | null`. Com `rascunhoSoma(M.rascunho) > 0`, as ações `montaria-aba` (para outra
    seção), `montaria-fechar`, `montaria-voltar`, `ficha-cavalo` e o voltar do aparelho não saem: gravam `sair` e o rodapé
    dos pontos mostra "Descartar os N pontos do rascunho?" com `ficha-sair-sim` ("Descartar") e `ficha-sair-nao`
    ("Continuar"). "Descartar" zera o rascunho e executa a ação guardada; "Continuar" limpa `sair`. Trocar de aba na
    barra do app continua descartando sem perguntar, como hoje;
  - ação `ficha-cavalo` (`data-id` `-1` ou `1`): o cavalo anterior ou o próximo na ordem de `state.mounts`, dando a volta;
    mantém a seção aberta se ela existir para o cavalo novo; zera o resto do estado como o `goMontaria`. As setas não
    aparecem com um cavalo só. O `aria-label` diz o nome do cavalo de destino.

- [ ] **Passo 1: bloco `ficha-rascunho` (falhando):** somar 2 pontos; tocar em Skills mostra a pergunta e a seção não muda; "Continuar" mantém os 2 pontos; tocar de novo e "Descartar" abre Skills com o rascunho nulo; repetir para ✕, "‹ Estábulo", a seta e `history.back()`; sem rascunho, nenhuma pergunta.
- [ ] **Passo 2: bloco `ficha-troca` (falhando):** com dois cavalos, a seta da direita troca o texto do `#t-montaria` e o `data-uid` da cena; duas vezes volta ao primeiro; a seção aberta continua aberta; com um cavalo só, nenhuma seta; liberar o cavalo aberto (em Mais) volta ao Estábulo sem erro no console.
- [ ] **Passo 3: rodar** os dois blocos — esperado: falha. **Passo 4: implementar. Passo 5: rodar** `UI_SO=ficha-rascunho,ficha-troca,ficha-menu,build` — esperado: verde.
- [ ] **Passo 6: commit** — "pergunta antes de descartar o rascunho e troca de cavalo na ficha".

### Task 6: Tocar no cavalo faz ele pastar

**Files:**
- Modify: `prototype/src/pasto.js` (`poseToque`), `prototype/src/game.js` (`drawFichaCena`, `fichaCenaHtml`, tratador de ações)
- Test: `prototype/tools/pasto-test.mjs`, `prototype/tools/ui-test.mjs` (bloco `ficha-cena`)

**Interfaces:**
- Produces:
  - `Pasto.poseToque(dt)` (pura; `dt` em segundos desde o toque): devolve a mesma forma do `Pasto.pose` — `{ u: 0.35 }` de 0
    a 0,14 s, `{ u: 0.7 }` até 0,28 s, `{ u: 1, m }` até 3,72 s (com `m = 1` quando `Math.floor(dt * 2.2) % 4 === 1`),
    `{ u: 0.7 }` até 3,86 s, `{ u: 0.35 }` até 4 s e `null` depois (e para `dt < 0`);
  - `cv.__ficha.toque()`: marca o instante; o `draw` usa `poseToque` enquanto ela não for `null` e o `Pasto.pose(0, 'frente', t, l.pasta)` no resto do tempo;
  - `button.ficha-toque[data-acao="ficha-toque"]` sobre o cavalo, com `aria-label` "Fazer <nome> pastar". Não faz nada com
    movimento reduzido, sem o lugar da cabeça baixa livre (`l.pasta`) ou sem os quadros do pastar prontos.

- [ ] **Passo 1: `pasto-test.mjs` (falhando):** `poseToque(-1) === null`, `poseToque(0.05).u === 0.35`, `poseToque(0.2).u === 0.7`, `poseToque(2).u === 1`, `poseToque(3.8).u === 0.7`, `poseToque(3.95).u === 0.35`, `poseToque(4) === null`; `m` só é 1 com `u === 1`.
- [ ] **Passo 2: `ficha-cena` (falhando):** depois do toque, um quadro a 2 s difere do quadro em pé na região da cabeça; com movimento reduzido, o toque não muda o quadro.
- [ ] **Passo 3: implementar. Passo 4: rodar** `node prototype/tools/pasto-test.mjs` e `UI_SO=ficha-cena node prototype/tools/ui-test.mjs` — esperado: verde.
- [ ] **Passo 5: commit** — "faz o cavalo da ficha pastar ao toque".

### Task 7: PARADA — revisão visual (skill `/revisao-visual`, passos 7 e 8)

**Files:** nenhum de código antes da revisão; os ajustes entram em commits próprios.

- [ ] **Passo 1:** `node prototype/build.mjs` e capturas da ficha (menu e cada seção, com e sem rascunho) em 360 × 780, 390 × 844, 320 × 568, 1280 × 800 e 1024 × 768, numa pasta temporária (`SHOTS_DIR`), lado a lado com a prévia.
- [ ] **Passo 2:** dois revisores independentes (Fable, só leitura) com as capturas, a prévia e o `estudo.md`; folhas de evidência na pasta de notas.
- [ ] **Passo 3:** publicar o `jogo-dev.html` no artefato DEV para o Vinicius jogar, e trazer a ele as divergências dos revisores como decisões numeradas.
- [ ] **Passo 4:** aplicar o que ele aprovar, com os testes de cada ajuste.

### Task 8: Fechamento

**Files:**
- Modify: `docs/GDD.md` (as menções à ficha: "aba Status" vira "Pontos", "aba Ficha" vira "Dados" e "Mais"; linhas perto de 198 e 330), `docs/memoria/ESTADO.md`, `docs/memoria/decisoes.md`; Create: `docs/memoria/sistemas/ficha.md`
- Modify: `prototype/screens/` (só as capturas que mostram a ficha: `final-03-montaria`, `final-03b-montaria-status`, `final-03c-montaria-skills`, `final-23-ficha-itens` e as outras que o `ui-test` completo mostrar diferentes por causa aprovada)
- Modify: `prototype/dist/`, `docs/wiki.md` (gerados)

- [ ] **Passo 1:** `node prototype/build.mjs`; rodar o `ui-test` completo uma vez para regravar as capturas e conferir, uma a uma, que só mudaram as que mostram a ficha; listar ao Vinicius qualquer outra antes de commitar.
- [ ] **Passo 2:** `./scripts/check.sh` em segundo plano — esperado: as 8 etapas verdes; colar a saída no relatório.
- [ ] **Passo 3:** GDD e memória; `docs/memoria/sistemas/ficha.md` com a estrutura da tela, os seletores estáveis e as alturas da cena.
- [ ] **Passo 4:** pedir ao Vinicius o sim para o push, o PR, o merge e a publicação dos dois artefatos.
