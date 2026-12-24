# Refino da Expedição e dos ginásios, proposta A "Ilha viva" — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** aprovado pelo Vinicius em 2026-12-24 ("Sim, aprovo", pela sessão de coordenação), com E2 a E9 como recomendadas e a
E10 ajustada (baú cheio, não qualquer prêmio). As "Perguntas à parte" não foram aprovadas e continuam fora.

**Goal:** a Expedição vira o mapa da ilha com um cartão "Próximo desafio", e o caminho do desafio (time, duelo, resultado) cabe
em telas curtas com o botão principal sempre à vista. Nenhuma regra, preço, número, sorteio ou campo do save muda.

**Architecture:**
- **Entrega 1, o caminho do desafio (Tarefas 1 a 8):** preparo, duelo, insígnia, vitória e derrota novos, abertos pela Expedição
  e pela trilha de hoje. **Entrega 2, o mundo (Tarefas 9 a 18):** ilha e trilha em tela cheia, treino, bestiário e forja.
  Cada entrega tem ramo, revisão visual, `check.sh` e PR próprios, e pode ir ao ar sem a outra.
- As ações que gastam ou gravam (`desafia`, `afkColeta`, `afkComeca`, `forjaFaz`, `afk-comprar`, `afk-tirar`) **não mudam**. Muda o
  HTML dos `render*`, o desenho das cenas e o estado de interface (`ui.gym`, `ui.afk`, `ui.forja`, `ui.bestiario`, `ui.exp`),
  que não é gravado. Os nomes de ação de hoje (`data-acao`, `data-id`) ficam.
- As contas novas são puras: `ginasio.js` (o próximo desafio, o time sugerido, a causa da derrota) e `mapa.js` (os alvos de toque).
- Reaproveita `gavetaHtml` (folha e fixa), o PC em duas colunas do Haras, `Pasto.assa`/`Pasto.cena`, `Mapa.mundo`/`trilha`/`cena`.

**Tech Stack:** HTML/CSS/JS sem dependências, Canvas 2D, Node (`sim-test.js`, `mapa-test.js`), Playwright (`ui-test.mjs`, `fluidez.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-23-expedicao-ginasios-estudo.md` (§2, §4 "Comum às três", §4 A, §7, §8).
**Prévia (referência visual e de texto):** `docs/superpowers/specs/anexos/2026-12-23-expedicao-ginasios-previa/`, proposta A:
`previa.js` (`ilha`, `trilha`, `parada`, `preparo`, `duelo`, `fim`, `porque`, `treino`, `gavEscolher`, `bestiario`, `forja`, `gaveta`) e
`previa.css`. Onde o plano não fixa texto ou medida, vale a prévia. As quantidades de treino, bestiário e forja dela são inventadas.

## O que muda para o jogador

1. **Entrega 1:** o time já vem montado e o "Desafiar" está sempre à vista. Entre os duelos há uma tela só. A insígnia tem o
   momento dela. A vitória leva ao próximo oponente com um toque, e a derrota diz o porquê e o que tentar.
2. **Entrega 2:** a aba abre na ilha, de borda a borda, com o próximo desafio num cartão e três ladrilhos (Treino, Bestiário,
   Forja). A trilha também ocupa a tela. O treino mostra os cavalos no pasto e o baú no topo.

## Decisões (E1 a E10 confirmadas em 2026-12-24)

| | Decidido | Se mudar depois |
|---|---|---|
| **E1** | **A, Ilha viva. Decidido.** | — |
| **E2** | Duas entregas, o caminho do desafio primeiro. | Uma só: as Tarefas 8 e 18 viram uma. |
| **E3** | Time já preenchido, com "Sugerir". **Ordem corrigida:** Poder já com os 4% do elemento (nota abaixo). | Vazio: a Tarefa 2 não preenche. Lembrar o último entre sessões exige save. |
| **E4** | Insígnia em tela própria, antes do resultado. | No topo do resultado: a Tarefa 4 perde um passo. |
| **E5** | Rival como "1º cavalo", "2º cavalo". | Como hoje: a Tarefa 3 mantém os nomes. Nomes próprios: texto novo no catálogo. |
| **E6** | Derrota diz o motivo e uma dica. | Só o placar: a Tarefa 4 tira duas linhas. |
| **E7** | "Pular para o resultado" menor, embaixo de "Largar". | Do mesmo tamanho: só CSS. |
| **E8** | "Treino", sem "AFK", nas telas. | "Treino AFK": a Tarefa 16 perde um passo. |
| **E9** | "Cavalos selvagens · em breve" sai até existir. | Fica: um ladrilho apagado na Tarefa 10. |
| **E10** | A aba Expedição acende com a revanche livre (como hoje) ou com o **baú cheio**: quando a coleta de agora já perderia item (`Object.keys(afkPrevia().perdidos).length > 0`, a mesma conta do aviso de perda na coleta: o que passa do teto do item na mochila, `ITEMS[id].cap`). Sem número nem regra novos. | Só a revanche: a Tarefa 16 perde um passo. |

**A correção da E3.** O estudo dizia "elemento primeiro, depois Poder". Medido em 2026-12-24 com `Ginasio.dueloCfg` (cavalos dos três
elementos, níveis de −12 a +4 em volta da etapa, contra Grama 3, Água 3 e Fogo 3; 150 corridas por cavalo; 156 pares com 8 pontos ou mais
de diferença): essa ordem escolhe o cavalo que mais vence em 91% dos pares; só Poder, em 83%; **Poder × 1,04 com vantagem e ÷ 1,04 com
desvantagem, em 99%**. Exemplo contra Água 3: um cavalo de Grama nível 8 (com vantagem) vence 3%; um de Água nível 24, 31%. O jogo
não simula nada para sugerir: usa só o Poder e o elemento, que já estão na tela. O número vem de `GYM.vantagem`.

## Global Constraints

- Nenhuma regra, preço, número ou campo do save muda. `state` não ganha campo; só `ui`.
- O desafio só é sorteado depois de pagar, em `desafia`, numa gravação só. Antes disso a tela nunca simula nem dá chance de vitória.
- Nunca dizer quantos duelos faltam nem quantos serão (Ruling 22). Pode dizer "2º duelo". Isso vale para `aria-label` também.
- Nada de `Math.random` nem `Date` nos módulos de regra. Bônus de insígnia, equipamento e Poder continuam como estão.
- Sem dependência nova. Sem geração paga: toda a arte sai do que já está no pacote.
- `prototype/dist/` e `docs/wiki.md` só por `node prototype/build.mjs`, no mesmo commit do `prototype/src/`.
- Alvo de toque ≥ 44 px; botão principal ≥ 48 px; contraste de texto ≥ 4,5:1. Texto sobre cena sempre em placa.
- Botão apagado: `indisponivel(motivo)`, com o motivo escrito logo abaixo; a ação confere de novo.
- Uma camada por vez: Esc e o "voltar" do Android fecham a gaveta; sem gaveta, voltam uma tela.
- A aba Expedição (tela raiz) **não usa gaveta de folha**: em tela raiz o "voltar" sairia do jogo.
- Movimento reduzido (`reduced()`): cenas paradas, sem viagem, sem gaveta deslizando.
- `noticeHtml()` e o aviso de armazenamento continuam aparecendo em toda tela que hoje os mostra.
- Capturas oficiais só nas Tarefas 8 e 18. Nas outras, `SHOTS_DIR` numa pasta temporária.
- Todo bloco novo do `ui-test.mjs` entra em `BLOCOS` (na ordem do arquivo) e em `DURACOES` (`ui-test-paralelo.mjs`); os que medem ms, em `EM_SERIE`.
- Blocos de tempo de desenho (`expedicao-mapa`, `fluxo-capturas-ginasio`, `ambiente`, `fluidez`) falham com a máquina ocupada: repetir sozinhos, um por vez, antes de concluir algo.
- Ramos `feat/expedicao-desafio` e `feat/expedicao-mundo`. Commits pequenos, em português, no imperativo. Sem push, PR ou merge sem o Vinicius.
- Implementação com o Opus; revisão final do Fable, só leitura (`/revisao-visual`, passos 7 e 8).

## Review Focus

1. **Toque duplo** em "Desafiar", "Largar" ou no fim da corrida: um débito só, e o 2º toque não passa a tela que acabou de abrir (Tarefas 3 e 4).
2. **Muitos cavalos (20) e tela baixa (360 × 640):** "Desafiar" à vista desde a abertura e depois de rolar (Tarefa 2).
3. **Sala aberta:** o cavalo preso não entra na sugestão; com um cavalo só, motivo claro e nenhum débito (Tarefa 2).
4. **Redesenho automático do treino** (a corrida acaba a cada minuto) com a gaveta aberta: a gaveta, a rolagem e o foco ficam (Tarefa 12).
5. **Celular de densidade 3:** a arte de 256 pixels dá 341 px de CSS e não cobre 360 nem 390: a beira tem de ser preenchida (Tarefa 9).

## Onde vai cada função de hoje

| Hoje | Passa a ficar | Tarefa |
|---|---|---|
| Abrir ginásio pelo cartão ou pelo mapa | alvo sobre a ilha; lista no PC e quando falta a arte do mapa | 10 |
| Motivo do ginásio fechado | tocar no ginásio fechado: o cartão mostra o motivo e "Ir para a vez" | 10 |
| "N de 5 vencidos", insígnia, "Revanche hoje/amanhã" | alvo (rótulo), estandarte do mapa, lista do PC, cartão | 10 |
| Frase de abertura da aba e cena no topo | saem; a ilha é a cena, e o cartão diz o que fazer | 10 |
| Etapas da trilha, estados, busto, entrada, cavalos e nível | paradas do mapa e cartão da parada; lista no PC | 11 |
| Ponto fraco e bônus da insígnia na trilha | placa do ginásio, com o botão "Bônus" (gaveta) | 11 |
| "Treinar (AFK)" contra um vencido | "Treinar aqui" no cartão da parada | 11 |
| Viagem mapa ↔ trilha; pista que se pinta depois de vencer | iguais, no mapa grande | 10 e 11 |
| Adversário (cavalos, nível, estrelas, elemento, Poder) | faixa do rival; retrato e estrelas na gaveta "Rival e pista" | 2 |
| Pista da casa, ponto fraco | gaveta "Rival e pista" (ⓘ); no PC, exposta sob a arena | 2 e 6 |
| Entrada e prêmio (1ª vitória ou revanche) | botão e linha embaixo dele | 2 |
| Montar e ordenar o time; cavalo preso; time cheio | linhas de 64 px, com "1º", "2º" | 2 |
| Recusas (Ouro, reserva, mochila cheia, sala) | motivo sob o "Desafiar" (`ginMotivoTxt`, igual) | 2 |
| Tela de desafio e cartão entre duelos | uma tela de duelo | 3 |
| Vantagem, fôlego, faixa da vitória | tela do duelo | 3 |
| "Pular", "Pular tudo" na corrida | "Pular" igual; "Pular tudo" igual | 3 |
| Resumo: duelos, Ouro, itens, XP, nível, skill aprendida | resultado; os duelos em "Ver os duelos" | 4 |
| Insígnia conquistada, próxima etapa | tela da insígnia; botão "Próximo" | 4 |
| "Tentar de novo" com o mesmo time | "Trocar o time" (abre com o mesmo time) | 4 |
| "Volte amanhã" da revanche perdida | igual, na derrota | 4 |
| Cartão "Treino AFK", Bestiário, Forja na aba | ladrilhos | 10 |
| Resumo "Enquanto você estava fora" | placa no topo do Treino, com "Entendi" | 12 |
| Baú: coletar, lista, perda, XP retido, resultado da coleta | placa do baú; lista, avisos e confirmação na gaveta "Baú" | 12 |
| Vagas: estado, corrida em curso, medição, última corrida, vitórias, sorte | linha (nome, oponente, barra); o resto na gaveta da vaga | 12 |
| Assistir, trocar, tirar | gaveta da vaga | 12 |
| Abrir vaga por Ouro | linha com botão próprio e preço, sem confirmação, como hoje | 12 |
| Assistir na tela de corrida, "Outra vaga", "Voltar ao treino" | iguais | 12 |
| Escolher oponente, dificuldade, vaga, cavalo | dois passos | 13 |
| Bestiário: bônus, marcos, coleção "Visto/Obtido/???", página completa | grade, coleção e gaveta do oponente | 14 |
| Forja: ginásio, peça, receitas, estoque, confirmação, resultado | grade, "tem / precisa", confirmação na barra | 15 |
| "Cavalos selvagens · em breve" | sai (E9) | 10 |

## Textos fixos

| Onde | Texto |
|---|---|
| Voltar | "‹ Ginásio da Água" (preparo), "‹ Ilha" (trilha), "‹ Expedição" / "‹ Rancho" / "‹ Estábulo" (Treino, por `ui.tab`), "‹ Expedição" (Bestiário, Forja), "‹ Treino" (escolha, passo 1), "‹ Oponentes" (passo 2) |
| Time | "Seu time: 2 de 3" · "Sugerir" · "O 1º abre o duelo. Quem vence continua, um pouco mais cansado." |
| Desafiar | "Desafiar · 🪙 45"; embaixo: "Vencendo: 🪙 180 + Torrão. Perdendo, a entrada não volta." (o prêmio sai de `ginPremioTxt` ou `ginRevPremioTxt`) |
| Duelo | "2º duelo" · "Entrada paga. Sargento Correnteza aceitou o desafio." · "Brasa venceu por 12 m. Entra o 2º cavalo do rival." · "O 1º cavalo do rival venceu por 8 m. Entra Ipê." · "Largar" / "Largar o próximo duelo" · "Pular para o resultado" |
| Insígnia | "Mestre Aguaceiro entregou a insígnia" · nome · bônus · "Vale para a conta toda" · "Ginásio do Fogo aberto" (se `GN` abrir um) · "Receber" |
| Vitória | "Vitória!" · "Prêmio 180 − entrada 45" com o saldo · "Próximo: Tenente Cacimba ›" / "Voltar à trilha" |
| Derrota | "Não foi desta vez" · "Brasa perdeu por 3 m" (até 5 m: ", foi por pouco") · causa e dica (Tarefa 4) · "Trocar o time" · "Treinar" · "Voltar à trilha" |
| Cartão da ilha | "Próximo desafio · 3 de 5" / "Revanche de hoje" · "Montar o time ›" · "Tudo vencido por hoje. As revanches voltam amanhã." |
| Cartão da parada | vencida: "Vencido. Agora serve de treino para os seus cavalos." · fechada: "Fechado: vença Cabo Goteira antes." · feita: "A revanche de hoje já foi. Volte amanhã." |

---

# Entrega 1 · O caminho do desafio (ramo `feat/expedicao-desafio`)

### Task 1: As três contas puras do desafio

**Files:**
- Modify: `prototype/src/ginasio.js` (e o objeto exportado)
- Test: `prototype/tools/sim-test.js` (junto dos testes de ginásio, ~2601 a 3012)

**Interfaces — Produces:**
- `Ginasio.proximo(progresso, hoje) -> { gymId, etapa, revanche } | null`: o 1º de `GYM_ORDER` com `aberto` e etapa < 5; senão o 1º
  com a revanche livre em `hoje` (etapa 4, `revanche: true`); senão `null`.
- `Ginasio.sugerir(cavalos, gymId, n) -> [uid]`, com `cavalos: [{ uid, element, poder }]` (só os livres). Ordena por
  `poder × (1 + GYM.vantagem)` com vantagem contra o elemento do ginásio, `÷` com desvantagem; empate: a ordem recebida. Devolve até `n`.
- `Ginasio.causaDerrota(resultado) -> 'elemento' | 'folego' | 'nivel' | 'corrida' | null` (`null` se venceu): lê só o último duelo gravado.
  Na ordem: `vantagem === -1`; `folegoA < 1`; nível do seu cavalo menor que o do rival (`cfg.racers`); senão `'corrida'`.
- Nenhuma muda as entradas nem chama a RNG.

- [ ] **Step 1: Testes que falham.** `proximo`: tudo zerado → Grama 0; Grama 5 e Água 2 → Água 2; tudo 5, revanche da Grama feita hoje e as
  outras livres → Água 4 `revanche: true`; todas feitas → `null`. `sugerir` na Água: `[{a, agua, 777}, {b, grama, 673}, {c, grama, 762}]`, n 2 → `['c', 'a']` (762 × 1,04 > 777; 777 fica à frente
  de 673 × 1,04 = 700); n 3 → `['c','a','b']`; lista vazia → `[]`; empate mantém a ordem. `causaDerrota`: um caso por causa, com resultado montado à mão, e um real do `resolver`.
- [ ] **Step 2:** `node prototype/tools/sim-test.js` → falha por função inexistente.
- [ ] **Step 3:** implementar e exportar.
- [ ] **Step 4:** o comando passa (inclusive "ginasio.js é puro"); `node prototype/tools/corrida-referencia.mjs --check` passa.
- [ ] **Step 5:** `node prototype/build.mjs`; commit "adiciona as contas do próximo desafio, do time sugerido e da derrota".

### Task 2: O preparo numa tela

**Files:**
- Modify: `prototype/src/game.js` (`etapaDetalheHtml` e as partes ~4039–4181; `ginasio-etapa`, `ginasio-time` ~11378; `drawGinCena` ~5665; `MOTIVO_ONDE` ~390), `prototype/src/game.css` (~958–1001)
- Test: `prototype/tools/ui-test.mjs` (bloco novo `exp-preparo`; ajudante `ginEscala`)

**Interfaces:**
- Consumes: `Ginasio.sugerir`, `ginConfere`, `ginMotivoTxt`, `gavetaHtml`, `Mapa.cena`.
- Produces: `etapaDetalheHtml(id, i)` devolve `<section class="tela tela--larga exp-tela exp-preparo" aria-labelledby="t-etapa">` com, na ordem:
  - `.gin-arena`: `canvas[data-cena]` (a arena, o rival com o 1º cavalo dele e o 1º do seu time), o botão `.exp-voltar[data-acao="ginasio-voltar"]` e o `h1#t-etapa`
    (`sr`, `data-foco`, "Revanche: " quando for). A cena sai do catálogo e do time, nunca de um resultado; `folA` e `folB` valem 1. `drawGinCena`
    passa a aceitar `a: null` (time vazio: sem cavalo nem placa sua). O canvas é reaproveitado entre redesenhos do mesmo preparo, como o da ficha (`__ficha`, ~2602);
  - `.gin-rival`: busto, nome, "Ponto fraco: X", uma ficha por cavalo ("1º · Nv 20 · 819") e o botão "1.200 m ⓘ" (`gaveta-abrir`, `data-id="gin-pista"`);
  - `.gin-time-cab`: "Seu time: N de M" e o botão `ginasio-sugerir`;
  - `ul.gin-time`: `ginLinhaHtml(m, o)`, botão de 64 px com `data-acao="ginasio-time"`, `data-id`, `aria-pressed`, retrato pequeno parado, nome, Poder, nível, elemento, ▲ Vantagem ou ▼ Desvantagem
    (texto e forma, não só cor) e a posição. Presa ou time cheio: `indisponivel(motivo)`;
  - `.barra-acao.exp-acao`, presa acima das abas (a mesma conta de `bottom` da `.haras-acao`): o botão verde `ginasio-desafiar` e a linha do prêmio ou o motivo.
- Produces: `ginTimeSugerido(id, i) -> [uid]` (`Ginasio.sugerir` com `ginLivres()` e `RS.powerRating`), chamado ao abrir a etapa e em `ginasio-sugerir`.
- Produces: gaveta `gin-pista` com o título "Rival e pista": os cavalos com retrato e estrelas, `ginPistaTxt`, `ginFracoTxt`.
- Produces (teste): `ginEscala(pg, uids)`: tira quem está no time e põe `uids` na ordem.
- Rolagem: é a da página; a barra fica presa. Janela com menos de 700 px: a `.gin-arena` tem 150 px de CSS, presa no rival.

- [ ] **Step 1: Teste que falha** (`exp-preparo`, 360 × 780 e 390 × 844, densidades 1 e 3): com 3 cavalos na Água 3, o time abre igual a `Ginasio.sugerir`; o
  botão está inteiro acima da `.app-abas` com `scrollY` 0 e diz a entrada; tirar e pôr muda a ordem; "Sugerir" refaz; time vazio → `aria-disabled` e "Escolha pelo menos 1 cavalo."; o ⓘ abre
  a gaveta com a frase da pista. Trocar o 1º do time troca o cavalo da cena sem recriar o canvas. Nenhum texto fala em chance.
  Review Focus 2: 20 cavalos em 360 × 640 → botão visível no topo e no fim da rolagem, e a 1ª linha inteira visível sem rolar. Review Focus 3: sala aberta → o ativo fora do time e apagado com `GIN_SALA_TXT`; só um
  cavalo e preso → `GIN_SO_UM_TXT`, clique forçado não muda `gold` nem `gymCounter`. Falta de Ouro, reserva e mochila cheia: o texto de `ginMotivoTxt`. Movimento reduzido: dois quadros iguais.
- [ ] **Step 2:** `node prototype/build.mjs && UI_SO=exp-preparo SHOTS_DIR=$(mktemp -d) node prototype/tools/ui-test.mjs` → falha.
- [ ] **Step 3:** implementar (`previa.css`: `.cena`, `.rival`, `.faixa-t`, `.lh`, `.acao`, `.btn-g`).
- [ ] **Step 4:** o bloco passa. **Step 5:** commit "refaz o preparo do desafio com o time sugerido".

### Task 3: Uma tela só para o duelo

**Files:**
- Modify: `prototype/src/game.js` (`renderDesafio` ~5820, `ginDueloTxt` ~4269, `ginDueloVer` ~4281, `ginCartaoTxt` ~4311, `ginCenaHtml` ~5636, `ginDueloAcabou` ~5846; tirar `renderEntreDuelos`, `ginTemCartao`, `ginasio-proximo` e `'entreduelos'` de
  ~861, 911, 1404, 1427, 1451, 1495, 2576, 8432, 11447), `prototype/src/game.css` (~1002, 1128–1164)
- Test: `ui-test.mjs` (bloco novo `exp-duelo`)

**Interfaces:**
- Produces: `renderDesafio()` mostra o duelo `ui.gym.ver.k`: a chapa "Nº duelo", a cena, o recado (`ginRecadoTxt(R, k) -> string`: a entrada paga em k = 0; o
  resultado do duelo k − 1 nos outros), os dois lados (nome, nível, barra de fôlego com o número, vantagem) e a barra: `ginasio-comecar` (verde) e `ginasio-pular-tudo` (menor, 44 px).
- `ginDueloAcabou()`: há duelo k + 1 → `ginDesafio(k + 1)`, com o recado em `motivoVivo`; senão → `ginPulaTudo()`.
- `ginRivalTxt(b) -> '1º cavalo'` (b + 1): usado na cena, no duelo e em "Ver os duelos". No clone da cfg em `ginDueloVer`, `racers[1].horse.name` recebe esse texto, para a corrida e a narração dizerem o mesmo; a conferência que já existe
  (vencedor e metros iguais aos gravados) continua sendo a guarda. `R` e a cfg gravada não mudam.
- `GIN_GUARDA_MS = 400`: nas telas `desafio` e de resultado, clique com `event.detail >= 2` até 400 ms depois de a tela abrir é ignorado. Teclado (`detail` 0) e toque simples valem.
- "Voltar" do Android no duelo pago: vai ao resultado, como hoje (Ruling 23).

- [ ] **Step 1: Teste que falha** (`exp-duelo`, 360 × 780): save em que o desafio tem 3 ou mais duelos. Depois de "Desafiar": `#t-desafio`, "1º duelo", "Entrada paga"; o texto da tela inteira, com os `aria-label`, não casa com
  `/de \d+ duelos|faltam|último/i`. Depois do 1º duelo: a mesma tela com "2º duelo", os metros de `res.duelos[0]` e o fôlego de `res.duelos[1]`. Nenhum `.tela--entreduelos`. O rival é "2º cavalo" na tela e na etiqueta da corrida. `goBack()` → resultado.
  Review Focus 1: `dblclick` em "Desafiar" → um débito e a tela do 1º duelo, sem corrida aberta. O save gravado é o mesmo antes e depois de assistir.
- [ ] **Step 2:** `UI_SO=exp-duelo` → falha. **Step 3:** implementar.
- [ ] **Step 4:** `UI_SO=exp-duelo,exp-preparo` passam; `corrida-referencia.mjs --check` passa. **Step 5:** commit "junta a cena e o cartão dos duelos numa tela".

### Task 4: Insígnia, vitória e derrota

**Files:**
- Modify: `prototype/src/game.js` (`ginResumoHtml` ~4227, `ginDueloHtml`, `ginasio-resumo` ~11422, `voltaDaSubtela` ~1532), `prototype/src/game.css` (~1118)
- Test: `ui-test.mjs` (bloco novo `exp-resultado`)

**Interfaces:**
- Consumes: `Ginasio.causaDerrota`, `Ginasio.proximo`, `ginTimeSugerido`.
- `ui.gym.passo = 'insignia' | null`: `'insignia'` quando `R.insignia` e ela ainda não foi recebida. `ginResumoHtml(R)` escolhe entre `ginInsigniaHtml(R)`, `ginVitoriaHtml(R)` e `ginDerrotaHtml(R)`. "Receber" é `ginasio-resumo` com `data-id="insignia"`; Esc e o "voltar" fazem o mesmo.
- Vitória: título `h1#t-resumo`; saldo (`R.ouro − R.entrada`, com a conta embaixo); itens e pergaminhos com ícone; uma linha por cavalo com `+XP`, "subiu para o nível N", "aprendeu S" ou "não correu"; `<details class="gin-duelos">` "Ver os duelos". Botão principal `ginasio-resumo` `data-id="proximo"`:
  abre o preparo de `Ginasio.proximo` (o mesmo ginásio ou o que acabou de abrir) com o time sugerido. Sem etapa nova, o principal é "Voltar à trilha".
- Derrota: `ginCausaTxt(R)`, uma frase de fato, sem prometer causa: "Correu em desvantagem: Fogo vence Grama." · "Largou com 80% do fôlego." · "Nível 16 contra 20." · "O rival foi mais rápido desta vez."
  `ginDicaTxt(R)`: o 1º cavalo de `ginTimeSugerido` que não correu → "Leve X: tem vantagem de elemento aqui." ou "Leve X: tem mais Poder."; senão, com vaga no time e cavalo livre de fora → "Leve mais cavalos: você correu com 1 de 3."; senão "Treine o time e volte. O cavalo também ganha XP quando perde."
  Botões: "Trocar o time" (`denovo`: o mesmo time, como hoje), "Treinar" (`afk-abrir`; só com algum oponente já vencido) e "Voltar à trilha" (`trilha`). Revanche perdida: sem "Trocar o time", com "Volte amanhã para tentar de novo."

- [ ] **Step 1: Teste que falha** (`exp-resultado`, 360 × 780): (a) vitória de soldado: saldo certo, "Próximo" com o nome da etapa seguinte e inteiro à vista, um toque abre o preparo dela com o time; (b) vitória do líder da Grama: primeiro a insígnia com o bônus e "Ginásio da Água aberto", depois a vitória, e "Próximo: Recruta Orvalho"; (c) líder do Fogo com tudo vencido: sem "Próximo";
  (d) derrota: causa igual a `causaDerrota`, a dica nunca cita cavalo preso nem um que já correu, "Trocar o time" abre com o mesmo time; (e) revanche vencida e perdida; (f) derrota na 1ª etapa do jogo: sem "Treinar"; (g) subiu de nível e aprendeu skill: os dois textos. Em todos, o `state` não muda depois de `desafia`.
  Review Focus 1: toque duplo no "Pular para o resultado" não aciona "Próximo". Recarregar no resultado abre o jogo com o progresso novo.
- [ ] **Step 2:** `UI_SO=exp-resultado` → falha. **Step 3:** implementar (`previa.css`: `.insig`, `.ganhos`, `.g-linha`, `.chapa`).
- [ ] **Step 4:** passa, com `exp-duelo` e `exp-preparo`. **Step 5:** commit "refaz a insígnia, a vitória e a derrota do ginásio".

### Task 5: Voltar, Esc e foco

**Files:**
- Modify: `prototype/src/game.js` (ouvinte novo ao lado do da Diária ~1650; `voltaDaSubtela`)
- Test: `ui-test.mjs` (bloco novo `exp-voltar`)

**Interfaces:**
- Produces: um ouvinte de Esc para `ginasio`, `afk`, `bestiario`, `forja` e `desafio`: respeita `e.defaultPrevented`, ignora com `saveBloqueado`, gaveta aberta, `viagemSegura()` ou foco no painel DEV; faz o mesmo que o "voltar" do aparelho naquela tela. O trecho do painel DEV fica entre as marcas `@dev`, como no ouvinte da ficha.
- Ordem das camadas: ⓘ ou gaveta → passo da insígnia → resultado → trilha → aba. No preparo: gaveta → trilha → aba.
- Foco: do preparo, na etapa; do resultado, na etapa da vez; da gaveta, no botão que a abriu.

- [ ] **Step 1: Teste que falha** (`exp-voltar`, `jogo.html` e `preview.html`): com a gaveta aberta no preparo, um Esc fecha só ela; o 2º volta à trilha; o 3º à Expedição; o 4º não faz nada. O mesmo com `page.goBack()`, conferindo que o jogo não sai da página. Na insígnia, um Esc mostra a vitória. Esc no meio da viagem não trava (`data-viagem` termina vazio). O Esc que fecha o ⓘ não volta a tela.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=producao-fechar,haras-gaveta,ficha-rascunho,ajuda`.
- [ ] **Step 5:** commit "faz o Esc voltar uma camada nas telas da Expedição".

### Task 6: PC, telas baixas e celular deitado (Entrega 1)

**Files:**
- Modify: `prototype/src/game.css`, `prototype/src/game.js` (`harasFixa` vira `colunaFixa()`, com o Haras e a Expedição usando a mesma)
- Test: `ui-test.mjs` (bloco novo `exp-pc`)

**Interfaces:**
- Com `colunaFixa()` (≥ 1180 px): `.exp-tela--pc`, grade `minmax(0, 1fr) 440px` até 1120 px, com as mesmas medidas da `.haras-tela--pc`. Esquerda: a arena e, embaixo, a pista exposta (o ⓘ some); no resultado, os duelos abertos. Direita: o resto, rolando por dentro, com a barra presa no fim.
- De 900 a 1179 px: uma coluna. Altura ≤ 500 px (deitado): cena à esquerda, texto e botões à direita, como a `.tela--desafio` de hoje.

- [ ] **Step 1: Teste que falha** (`exp-pc`): em 1280 × 800, preparo, duelo, insígnia, vitória e derrota sem rolagem da página, com o botão principal visível, inclusive com 20 cavalos (só a lista rola); em 1000 × 800, uma coluna; em 780 × 360 e 320 × 568, botão principal visível e sem rolagem lateral (`checkOverflow`).
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=haras-pc`. **Step 5:** commit "arruma o desafio em duas colunas no PC e em telas baixas".

### Task 7: Regressões da Entrega 1

**Files:**
- Modify: `ui-test.mjs` (`ginasio`, `ginasio-corrida`, `fluxo-capturas-ginasio`, `acabamento`, `itens`, `gravacao`, `expedicao-mapa`, `entrada-metas`), `fluidez.mjs` (~48–54), `medir-entrada.mjs`, `folha-interface.mjs` (4.23 e 4.24), `wiki.mjs` (~350–357), `wiki-test.mjs` (~381)
- Modify: `game.js`, `game.css` (o que ficou sem uso)

- [ ] **Step 1:** `UI_SO=ginasio,ginasio-corrida,fluxo-capturas-ginasio,acabamento,itens,gravacao,expedicao-mapa,entrada-metas` em segundo plano; anotar o que falha.
- [ ] **Step 2:** trocar só o caminho: `ginEscala` no lugar dos toques no time vazio, `#t-desafio` no lugar de `#t-cartao`. O que cada bloco **confere** não muda: débito, uma gravação só, outra aba, recusas, revanche por dia, mochila cheia, corrida refeita igual, 44 px. Conferência que perdeu o objeto é listada no commit, com o motivo.
- [ ] **Step 3:** no `fluidez.mjs`, o passo "time" troca um cavalo já escolhido; sai o passo que não existe mais; os tetos não sobem. A cena do preparo é medida por `data-ms` contra a `REGUA_QUADRO`, no `fluxo-capturas-ginasio`.
- [ ] **Step 4:** atualizar os textos do wiki; tirar o que não tem uso (`grep` em `prototype/` antes de cada remoção): `etapaAdversarioHtml`, `etapaPistaHtml`, `etapaPremioHtml`, `.gin-cartao*`, `.tela--entreduelos`.
- [ ] **Step 5:** os blocos do Step 1, os cinco `exp-*`, `node prototype/tools/fluidez.mjs --teto 30` e `wiki-test.mjs` passam. Os de tempo, um por vez. Commit "ajusta os testes e o wiki ao desafio novo".

### Task 8: PARADA — revisão e fechamento da Entrega 1

- [ ] **Step 1:** revisão do Fable (só leitura): antes (`capturas/hoje-03`, `06` a `13`), depois e prévia, em 360 × 780, 390 × 844 (densidade 3) e 1280 × 800; mais as "Global Constraints" e o "Review Focus". Aplicar o que vale; o resto vai para o `ESTADO.md` com o motivo.
- [ ] **Step 2:** `node prototype/tools/ui-test.mjs` em segundo plano regrava as capturas oficiais; só as de ginásio podem mudar.
- [ ] **Step 3:** `./scripts/check.sh` em segundo plano. Nenhum número de regra mudou, então o `balance.js` completo fica com o CI.
- [ ] **Step 4:** GDD §8.6 (só a descrição das telas), `ESTADO.md` (< 100 linhas), `decisoes.md` (E1 a E7 como ficaram), `docs/memoria/sistemas/expedicao.md` (criar). Commit "fecha o caminho do desafio".
- [ ] **Step 5:** mostrar as capturas e a saída dos testes ao Vinicius e pedir o sim para push, PR, merge e publicação.

---

# Entrega 2 · O mundo (ramo `feat/expedicao-mundo`, a partir da `main` com a Entrega 1)

### Task 9: O mapa de borda a borda e os alvos de toque

**Files:**
- Modify: `prototype/src/mapa.js`, `prototype/src/game.js` (`drawMapaMundo` ~5461, `drawMapaTrilha` ~5539, `drawGinCena`), `prototype/src/game.css`
- Test: `prototype/tools/mapa-test.js`, `ui-test.mjs` (`expedicao-mapa`)

**Interfaces — Produces:**
- `Mapa.alvoGinasio(el) -> { x, y, w, h }` (a mesma caixa do `ginasioEm`) e `Mapa.alvoParada(i) -> { x, y, w, h }` (`PARADAS[i]`, 40 × 58), em pixels de arte.
- `mapaAlvoHtml(alvo, L, attrs, rotulo) -> string`: `button.mapa-alvo` em porcentagem do canvas, no mínimo 44 × 44 px de CSS, sem depender da arte ter carregado. Os ouvintes de clique dos dois canvas saem; o canvas vira `aria-hidden`, e a descrição (`mapaMundoTxt`) fica num `<p class="sr">`.
- `mapaBeira(palco, img)`: um `canvas.mapa-beira` atrás, desenhado **uma vez** (ao montar e ao mudar o tamanho), com as colunas da borda da imagem espelhadas e um degrau mais escuras (`Mapa.escurecer`), para cobrir o que passa dos 256 pixels de arte. Serve a ilha, a trilha e a arena.
- Altura: o palco tem a do canvas (384 de arte). A página rola quando não cabe, com o cartão preso embaixo; ao abrir, `mostraInteiro` leva até o alvo da vez, sem animação.
- **Custo:** o motor já desenha a arte inteira por quadro; o mapa maior só muda a ampliação feita pelo CSS. Sem camada animada nova, sem mais quadros por segundo (~14 q/s; 60 só na viagem e na pintura da pista).

- [ ] **Step 1: Teste que falha.** `mapa-test.js`: o centro de cada `alvoGinasio` cai no próprio `ginasioEm`; os três não se cruzam; os cinco `alvoParada` não se cruzam nem saem de 256 × 384. `expedicao-mapa`: em 360 e 390 com densidades 1, 2 e 3 e em 1280 × 800, cada alvo tem ≥ 44 px e cobre o ginásio desenhado (±2 px); Tab passa pelos três na ordem de
  `GYM_ORDER`; Enter abre. Review Focus 5: a beira cobre o palco inteiro (nenhum pixel do fundo da página nas bordas). `data-ms` do mundo e da trilha abaixo da `REGUA_QUADRO` de hoje; a beira não é redesenhada em 3 s. Movimento reduzido: um desenho só.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** `node prototype/tools/mapa-test.js` e `UI_SO=expedicao-mapa` (sozinho) passam. **Step 5:** commit "põe botões de verdade e a beira no mapa".

### Task 10: A ilha é a tela

**Files:**
- Modify: `prototype/src/game.js` (`renderExpedicao` ~3959, `ginasioCartaoHtml`, `afkCartaoHtml`, `ginasio-abrir` ~11367), `prototype/src/game.css` (~917–957)
- Test: `ui-test.mjs` (bloco novo `exp-ilha`)

**Interfaces:**
- `ui.exp = null | { sel: gymId | null }`: o ginásio fechado que foi tocado; zera ao trocar de tela.
- `renderExpedicao()`: `h1#t-expedicao` (`sr`, `data-foco`), o palco com os alvos (`ginasio-abrir`), `expCartaoHtml()` e `expLadrilhosHtml()`, os dois na barra presa.
- `expCartaoHtml()`: com `sel` (fechado), "Ginásio da Água", o `ginFechadoTxt` e "Ir para a vez" (`exp-vez`); senão, `Ginasio.proximo`: busto, "Próximo desafio · N de 5" ou "Revanche de hoje", nome, ginásio e `exp-proximo` (abre o preparo direto, com o time sugerido; o voltar dele leva à trilha). Sem próximo: a frase da tabela.
- `expLadrilhosHtml()`: `afk-abrir` (com o número de `afkBauLinhasN`), `bestiario-abrir`, `forja-abrir`. Abrem sempre, como hoje, também para o novato.
- `ginLinhasHtml()`: os três ginásios em linha, com insígnia, progresso e revanche; à vista no PC (os alvos do mapa ficam fora do Tab) e no celular só quando `temMapaMundo()` é falso.
- Tocar num ginásio aberto faz a viagem de hoje. Fechado não navega nem viaja: mostra o cartão e fala o motivo em `motivoVivo`.
- Saem a cena da aba, a frase de abertura, a lista de cartões e os selvagens (E9).

- [ ] **Step 1: Teste que falha** (`exp-ilha`, 360 × 780, 390 × 844 e 360 × 640): novato → "Próximo desafio · 1 de 5", "Recruta Broto", botão e ladrilhos inteiros acima das abas sem rolar; um toque chega ao preparo com o time feito. Água fechada: o cartão muda, a tela não; "Ir para a vez" volta. Tudo vencido: revanche; revanches feitas: a frase.
  Baú com 5 linhas → "5" no ladrilho, com texto para leitor de tela. Os três ladrilhos abrem e voltam com o foco neles. Sem a arte (`__MAPA_MUNDO` apagado): a lista aparece e funciona. Movimento reduzido: sem viagem. "Voltar" do Android no meio da viagem: sem íris presa.
- [ ] **Step 2:** falha. **Step 3:** implementar (`previa.css`: `.mapa`, `.cartao`, `.ladrilhos`, `.lad`). **Step 4:** passa, com `exp-voltar`. **Step 5:** commit "faz da ilha a tela da Expedição".

### Task 11: A trilha em tela cheia

**Files:**
- Modify: `prototype/src/game.js` (`trilhaTelaHtml` ~4022, `trilhaEtapaHtml`, `trilhaMapaHtml`), `prototype/src/game.css`
- Test: `ui-test.mjs` (bloco novo `exp-trilha`)

**Interfaces:**
- `ui.gym.sel` (0 a 4): a parada escolhida; ao abrir, a da vez (com a insígnia, a 4). Alvo: `ginasio-parada`, `data-id=i`, `aria-pressed`, rótulo "Tenente Cacimba, a vez". Tocar só escolhe.
- `ginParadaHtml(id, i)`, na barra presa: busto, papel, nome, a linha do estado e o botão: `ginasio-etapa` com `aria-current="step"` (próxima, "Montar o time ›"; revanche, "Revanche ›"), `afk-treinar` ("Treinar aqui", de vencida, feita e revanche) ou `ginasio-vez` (fechada, "Ir para a vez"). A linha da próxima traz a entrada, o prêmio, os cavalos e o nível.
- Placa do ginásio no canto: nome, progresso, "Ponto fraco" e "Bônus" (gaveta `gin-insignia`: `ginBonusTxt` e se já vale).
- PC: a lista das cinco paradas à direita, com os mesmos dados.

- [ ] **Step 1: Teste que falha** (`exp-trilha`, 360 × 780, 390 × 844 e 360 × 640): Água 2 → a parada 3 escolhida e inteira à vista; tocar na 1 mostra "Vencido" e "Treinar aqui", que abre a escolha com o oponente certo; tocar na 5 mostra "Fechado: vença … antes." e "Ir para a vez"; revanche livre, feita. Depois de vencer e voltar, `data-anda` vai a 1 e a 0. Esc: gaveta, depois ilha. Um 2º toque durante a viagem não abre outra tela.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `exp-ilha` e `expedicao-mapa`. **Step 5:** commit "faz da trilha a tela do ginásio".

### Task 12: O Treino no pasto

**Files:**
- Modify: `prototype/src/game.js` (`renderAfk` ~6359, `afkVagaHtml`, `afkBauHtml`, `afkMostraPerda`, `afkPinta` ~6023, `afk-tirar`, `afk-coletar*`; `focusAction` ~12127; `harasPasso` como modelo do aquecimento; a lista do `Pasto.solta` ~2564), `prototype/src/pasto.js` (`CENAS` guarda mais uma), `prototype/src/game.css`
- Test: `ui-test.mjs` (bloco novo `exp-treino`)

**Interfaces:**
- `drawTreino(cv)`: o pasto com os cavalos das vagas (`Pasto.lugares` com `n` de 1 a 5, sem anel); sem nenhum, o pasto vazio. O canvas é reaproveitado entre redesenhos. Custo em `ambMs.treino`, com o teto do Haras. `treinoPasso` no aquecimento.
- Topo: voltar, a placa do resumo (`afkResumoHtml`, igual), a placa do baú: "Baú: 5 prêmios", "Ver" (gaveta `afk-bau`) e "Coletar tudo" (`afk-coletar`). Baú vazio: "Enche enquanto os cavalos treinam".
- Gaveta `afk-bau`: a lista, os avisos e a confirmação. Coletar com perda abre a gaveta com o foco em "Cancelar". O resultado da coleta aparece na placa.
- Linha da vaga (`.afk-vaga[data-vaga]`): retrato, nome, "contra X", estado, a barra; toca e abre a gaveta `afk-vaga-<i>`: medição e chance, corrida em curso, última corrida, vitórias, sorte, "Assistir", "Trocar", "Tirar". `afkPinta` atualiza a linha e a gaveta. Vaga livre: `afk-escolher`. Vaga à venda: botão próprio com o preço (a linha não é botão).
- "Tirar" fecha a gaveta e põe o foco na vaga. Se a vaga esvazia por fora, a gaveta fecha.
- `focusAction` ignora `.gaveta-fundo`: hoje, num redesenho, o foco no ✕ vai para o fundo e se perde (`haras.md`). Aqui o redesenho é automático, então passa a importar.
- PC: o painel da direita é a gaveta fixa com as vagas; vaga e baú trocam o conteúdo, com "‹ Vagas".

- [ ] **Step 1: Teste que falha** (`exp-treino`, 360 × 780): duas vagas ocupadas, a 1ª linha e "Coletar tudo" na 1ª tela; a gaveta traz os textos de `afkMedicaoHtml` e `afkUltimaTxt`; Assistir, Trocar e Tirar funcionam e gravam como hoje; comprar vaga debita o preço de `podeComprarVaga`. Coleta sem perda, com perda (confirma e cancela), XP retido com sala aberta, XP de cavalo que saiu. Resumo de fora.
  Review Focus 4: com a gaveta aberta e rolada e o foco no ✕, avançar o relógio até a corrida acabar → mesma gaveta, rolagem e foco. Aberto pelo Rancho e pelo Estábulo: o voltar diz e leva para lá. Outra aba grava: a gaveta fecha. 5 vagas no pasto, em 360 e 390, sem cavalo cortado. Movimento reduzido: pasto parado, barras andando.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=afk,entrada-treino,haras-gaveta,estabulo-pasto`. **Step 5:** commit "refaz o Treino com o pasto, o baú no topo e a gaveta da vaga".

### Task 13: Escolher o treino em dois passos

**Files:** Modify: `game.js` (`afkEscolhe` ~6384, `afkEscolhaHtml` ~6415, `voltaDaSubtela`), `game.css`; Test: `ui-test.mjs` (bloco novo `exp-treino-escolha`)

**Interfaces:**
- `ui.afk.escolha` ganha `passo: 1 | 2`, `aba: gymId` e `vagaFixa: bool` (veio de uma vaga). Continua uma tela, não uma gaveta: na prévia era gaveta, mas a lista é longa e haveria duas camadas.
- Passo 1: abas dos ginásios e os cinco oponentes (os não vencidos, apagados com o motivo); tocar (`afk-esc-fase`) vai ao 2. "Treinar aqui" abre direto no 2.
- Passo 2: cavalos em linhas de 64 px com a vantagem e "Hoje na vaga N: sai de lá"; as três dificuldades com "Faltam N vitórias"; sem `vagaFixa` e com mais de uma vaga, a escolha da vaga, dizendo quem sai dela; a barra com "Começar o treino" e o resumo da escolha. O cavalo já marcado é o de hoje (o ocupante, ou o 1º solto).
- Voltar: 2 → 1 → Treino.

- [ ] **Step 1: Teste que falha:** da vaga 2 livre, dois toques e "Começar" gravam a mesma vaga, fase e cavalo que hoje; da trilha com todas as vagas ocupadas, a vaga aparece com "sai de lá" antes de gravar; dificuldade fechada não entra nem com clique forçado; cavalo de outra vaga muda de vaga; nenhum oponente vencido → motivo; Esc e "voltar" descem um passo por vez; "Começar" à vista em 360 × 640.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `UI_SO=afk,exp-treino`. **Step 5:** commit "divide a escolha do treino em dois passos".

### Task 14: Bestiário

**Files:** Modify: `game.js` (`renderBestiario` ~6494), `game.css`; Test: `ui-test.mjs` (`bestiario`)

**Interfaces:** abas (`bestiario-gym`); a linha do bônus da conta com ⓘ para a regra; grade de cinco oponentes com a barra até o próximo marco ("31 de 100 vitórias"; no fim, "Completo"); a Coleção, com "Visto", "Obtido" e "???" como hoje; "Página completa". Tocar num oponente abre a gaveta `best-<g>-<i>`: vitórias, os marcos com o prêmio de cada um, o que ele deixa e
"Treinar aqui" (só vencido). Item não visto continua "???" também na gaveta.

- [ ] **Step 1: Teste que falha:** com 31 vitórias a barra vai a 31%; os textos de bônus batem com `afkBonusTxt`; a gaveta não revela nome de item não visto; oponente não vencido abre sem "Treinar aqui"; Esc fecha a gaveta e depois volta; a grade inteira cabe na 1ª tela a 360 × 780.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit "refaz o Bestiário em grade".

### Task 15: Forja

**Files:** Modify: `game.js` (`renderForja` ~6593, `forjaCustoTxt`), `prototype/src/forja.js`, `game.css`; Test: `prototype/tools/afk-test.js`, `ui-test.mjs` (`forja`)

**Interfaces:**
- `Forja.precisa(rec, gym, mochila, ouro) -> [{ id, qualquer: bool, tem, precisa }]`: leitura pura dos mesmos números que `Forja.pode` confere (materiais comuns somados, incomum, troféus, Selo, Ouro; `qualquerGinasio`). Não muda `pode` nem `forjar`.
- `ui.forja.rec`: a receita escolhida (padrão `'comum'`). Seis receitas em grade (`forja-receita`), com "Dá para fazer" ou "Falta material"; as peças por ícone (`forja-slot`; somem em Pedra e Pergaminho); "tem / precisa" linha a linha; a barra com `forja-fazer` ("Forjar · 🪙 N") e o motivo do `Forja.pode`. Peça: `forja-confirmar` / `forja-cancelar` na barra, com "O sorteio só acontece depois de confirmar." O resultado (`U.msg`) aparece acima da lista e em `motivoVivo`.

- [ ] **Step 1: Teste que falha.** `afk-test.js`: para as seis receitas e três mochilas (vazia, no limite exato, um a menos de cada item), "todas as linhas com `tem >= precisa`" é igual a `Forja.pode(...).ok`. `forja`: gasto e saída iguais aos de hoje para a mesma seed; trocar de ginásio, peça ou receita cancela a confirmação; toque duplo em "Forjar" não confirma sozinho; Pedra Negra sem confirmação, como hoje.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passam, com `UI_SO=forja,reforja,equipamento`. **Step 5:** commit "mostra o que tem e o que falta na Forja".

### Task 16: PC, telas baixas, "Treino" e o aviso da aba

**Files:** Modify: `game.css`, `game.js` (`appAbasHtml` ~2650; textos com "AFK"), `data.js` (só frases de descrição de item, ~835–858); Test: `ui-test.mjs` (`exp-pc`, `rancho-barra`)

- E8: "Treino AFK" vira "Treino" em todo texto que o jogador vê. Ficam os nomes internos, o modo DEV, e o selo "só AFK" das peças vira "só no Treino". Nenhum número de `data.js` muda.
- E10: o ponto da aba Expedição acende com `ginAlgumaRevanche()` ou `afkBauCheio()` (`Object.keys(afkPrevia().perdidos).length > 0`; o XP de cavalo que saiu não conta), menos com a própria aba aberta. Só o ponto; o balão do Rancho não muda.

- [ ] **Step 1: Teste que falha:** em 1280 × 800, ilha, trilha, Treino, escolha, Bestiário e Forja em duas colunas, sem rolagem da página e com o botão principal visível; em 1000 × 800, uma coluna; em 780 × 360 e 320 × 568, sem rolagem lateral e com o botão alcançável. Nenhum "AFK" no texto das telas de produção. Ponto da aba: revanche; baú com prêmio que ainda cabe (apagado); baú com um item acima do teto (aceso); os dois; nenhum; aba aberta.
- [ ] **Step 2:** falha. **Step 3:** implementar. **Step 4:** passa, com `haras-pc` e `UI_SO=rancho-proximo,texto`. **Step 5:** commit "arruma a Expedição no PC e chama o treino de Treino".

### Task 17: Regressões, custo e limpeza da Entrega 2

**Files:** Modify: `ui-test.mjs` (`ginasio`, `afk`, `entrada-treino`, `entrada-metas`, `acabamento`, `fluxo-abas`, `rancho-chegadas`, `estabulo-acoes`, `ambiente`, `fluxo-capturas-ginasio`), `ui-test-paralelo.mjs`, `fluidez.mjs`, `medir-entrada.mjs`, `folha-interface.mjs`, `wiki.mjs`, `wiki-test.mjs`, `arte-embutida.mjs` (~287), `game.js`, `game.css`

- [ ] **Step 1:** rodar esses blocos em segundo plano e anotar o que falha. Trocar só o caminho; o que cada um confere fica.
- [ ] **Step 2:** `expedicao-mapa` entra em `EM_SERIE`: ele mede ms e hoje roda na fase paralela, o que explica a falha com a máquina ocupada. A régua não sobe.
- [ ] **Step 3:** `fluidez.mjs`: os caminhos novos (ilha, viagem, trilha, preparo, treino, gaveta da vaga), com os tetos de hoje. O aquecimento perde a cena da aba e ganha o pasto do Treino; medir `aqueceTelas` antes e depois.
- [ ] **Step 4:** tirar o que ficou sem uso, com `grep` antes: `ginasioCartaoHtml`, `trilhaEtapaHtml`, `afkCartaoHtml`, `selvagensBlocoHtml`, a cena `expedicao` do pacote e do `AMB_ABA`, as regras `.ginasio-cartao*`, `.etapa*`, `.selvagens-*`, e as entradas mortas do `MOTIVO_ONDE`.
- [ ] **Step 5:** todos os blocos do Step 1 e os `exp-*` passam; `fluidez.mjs --teto 30`, `mapa-test.js`, `afk-test.js`, `wiki-test.mjs` e `arte-check.mjs` passam. Commit "ajusta os testes à ilha viva e tira as telas antigas".

### Task 18: PARADA — revisão e fechamento da Entrega 2

- [ ] **Step 1:** revisão do Fable como na Tarefa 8, com todas as telas da Expedição, em 360, 390 (densidade 3) e 1280, e um vídeo curto da ilha e da viagem.
- [ ] **Step 2:** capturas oficiais de propósito (`final-10-expedicao`, `final-24-expedicao-ginasios` e as que mostram treino, bestiário e forja). Qualquer outra que mudar é defeito.
- [ ] **Step 3:** `./scripts/check.sh` em segundo plano.
- [ ] **Step 4:** GDD, `ESTADO.md`, `decisoes.md` (E8 a E10), `sistemas/expedicao.md`. Commit "fecha a ilha viva".
- [ ] **Step 5:** pedir ao Vinicius o teste num Android de verdade ("voltar" com a gaveta aberta; fluidez da ilha) e o sim para push, PR, merge e publicação.

## Riscos

1. **Os testes dos ginásios são muitos** (o bloco `ginasio` tem ~230 linhas presas às telas de hoje). As Tarefas 7 e 17 são grandes; o perigo é afrouxar uma conferência ao trocar o caminho.
2. **Mapa grande no celular simples:** o desenho por quadro não muda, mas a ampliação de uma área maior só se mede num aparelho de verdade (Tarefa 18).
3. **Botões sobre o mapa** em densidades diferentes: por isso a Tarefa 9 vem antes das telas e testa 1, 2 e 3.
4. **Outros refinos no mesmo `game.js`:** trazer a `main` antes de cada entrega; os números de linha deste plano são de `e57e0bac`.
5. **Entre as entregas** convivem o desafio novo e a ilha e a trilha antigas: funciona, mas a linguagem fica misturada.

## Perguntas à parte (exigem regra, save ou arte paga; nada disto está no plano)

- Pedir confirmação ao abrir uma vaga de treino (1.000 a 20.000 de Ouro)? Hoje compra no 1º toque; o plano mantém. É um passo novo num gasto.
- "Mesmo time de novo", pagando direto da derrota: regra de gasto nova.
- Lembrar o último time entre sessões: campo novo no save.
- Ganho por hora na vaga: conta nova a partir da chance medida (na prévia o número é inventado).
- Laterais próprias da ilha e das trilhas (1 + 3 artes) no lugar da beira espelhada; treinador reagindo à vitória e à derrota (15 personagens): geração paga, custo a estimar antes, ou pixel art à mão.
- A opinião do Gemini Pro continua opcional (precisa do login do Vinicius) e não bloqueia o plano.
