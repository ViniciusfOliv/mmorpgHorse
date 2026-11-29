# V1 — Engasgo na largada: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** tirar o engasgo de 0,1 a 0,4 s do 1º segundo de toda corrida, sem mudar nada do que se vê.

**Architecture:**
- Hoje o toque no "Largar!" faz, na hora (`createRaceView`, `prototype/src/game.js:6257`), três coisas:
  - recolore os moldes de todos os corredores (`SP.prepararCavalo`, l. 6425);
  - pré-desenha as camadas da região nos climas (`SP.prepararRegiao`, l. 6399);
  - põe na fila a região viva (`SP.prepararRegiaoViva`, l. 6406), que monta nos primeiros quadros.
- No perfil com a CPU 4× mais lenta, isso dá um quadro de **950 ms** logo depois do toque e quadros de 50 a 117 ms no
  1º segundo e meio.
- O conserto **aquece os mesmos caches durante a tela "Largar!"** (até 12 s de espera), em fatias pequenas, usando só o
  que a sala já mostra: os corredores, a pista e o clima inicial. No toque, `createRaceView` faz as mesmas chamadas de
  hoje e encontra o cache pronto. Se o jogador tocar antes de o aquecimento acabar, o que faltar é feito na hora, como
  hoje (nunca fica pior).

**Tech Stack:** JS puro (UMD), Canvas 2D, Playwright (`ui-test.mjs`), sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-11-29-fase-2-design.md` (ticket V1) e a medição `docs/auditoria/medicao-t17.md`.

## Global Constraints

- **Nada da simulação antes de pagar** (CLAUDE.md §8: "Resultado nunca é calculado/mostrado antes de a entrada ser
  paga"). O aquecimento só usa `L.racers`, `L.cond.weather`, `regiaoDaPista(L)` e `L.seed`; nunca `settle`, `L.sim`,
  nem os climas das viradas (que saem da simulação). As viradas continuam preparadas no toque, como hoje.
- **Sem mudar o que se vê:** as opções de desenho do aquecimento têm de gerar exatamente as mesmas chaves de cache que
  o `createRaceView` (incluindo `v.rastro = true`).
- O save não muda; nenhuma regra ou número de `data.js`/`sim.js` muda; sem dependências novas.
- Orçamento (guia §9): nenhuma fatia do aquecimento passa de ~8 ms na máquina normal. A tela "Largar!" e o seu relógio
  de 12 s não podem engasgar.
- Movimento reduzido: a região viva não é aquecida (como hoje, `createRaceView` não a usa com `reduced()`).
- `prototype/dist/` só pelo build (`node prototype/build.mjs`), e o `check.sh` completo antes de terminar.

## Review Focus

1. **Toque imediato no "Largar!"** (antes de o aquecimento acabar): a corrida abre e roda igual. Teste no bloco da
   Task 3 (larga com 0 ms de espera).
2. **Troca de cavalo na preparação** (`prepTrocar`, Poder ≤ o da sala): o cavalo novo também é aquecido, e o antigo não
   atrapalha. Teste na Task 3.
3. **Sair da tela "Largar!"** (Voltar, outra aba, a sala recriada por `buildLobby` em `game.js:1662`): o aquecimento
   para e não roda para uma sala velha. A chave do aquecimento é `L.seed` + uid do cavalo do jogador + clima inicial,
   não a identidade do objeto `L`. Teste na Task 2.
4. **Largada sozinha no zero do relógio** (`largar(L, true)`, com o jogo em outra tela): o aquecimento não roda fora
   da tela "Largar!". Coberto pelo bloco `preparacao` existente, que tem de continuar verde.
5. **Corrida pela aba escondida:** os `setTimeout` do aquecimento podem atrasar; nada quebra, o toque completa o que
   faltar.

---

### Task 1: as mesmas opções de desenho para o aquecimento e a corrida

**Files:**
- Modify: `prototype/src/game.js:6419-6428` (o `visuais` dentro de `createRaceView`)
- Modify: `prototype/src/sprites.js:1372-1384` (`prepararCavalo`) e o objeto exportado (l. ~3780)

**Interfaces:**
- Produces (game.js):
  - `visuaisDaCorrida(L: Lobby, q: number) -> object`, as opções visuais da raia `q`: `opcoesVisuais(r.horse,
    joqueiDoCorredor(L, q))` com `rastro: true`;
  - `opcoesCavaloCorrida(L: Lobby, q: number, v: object, clima: string) -> object`, que devolve
    `comVisuais({ palette, element, silks, clima }, v)`.

  O `createRaceView` passa a usar as duas (o mesmo resultado de hoje).
- Produces (sprites.js): `Sprites.passosCavalo(opts) -> Array<function(): void>`, um passo por quadro que
  `prepararCavalo` recoloriria (o mesmo laço). `prepararCavalo(opts)` passa a ser "roda todos os passos" e continua
  devolvendo o número de quadros. Sem moldes (`!moldsOk`): `[]`.

- [ ] **Step 1: Refatorar sem mudar nada** — extrair `visuaisDaCorrida`/`opcoesCavaloCorrida` e `passosCavalo`.
- [ ] **Step 2: Rodar o build e os blocos da corrida**
  - Run: `node prototype/build.mjs && UI_SO=corrida node prototype/tools/ui-test.mjs` e `UI_SO=corrida-8`.
  - Expected: OK, sem erros de console.
  - Restaurar as capturas: `git checkout -- prototype/screens`.
- [ ] **Step 3: Commit** — `git commit -m "separa as opções de desenho da corrida e os passos do recolorir do cavalo"`

### Task 2: aquecer durante a tela "Largar!"

**Files:**
- Modify: `prototype/src/game.js`: uma função nova perto de `createRaceView`, a chamada no fim do `renderLargada`
  (l. 6101) e a saída da tela em `go()`.
- Modify: `prototype/src/fx.js`, só se o `FX._stats` precisar declarar o campo novo.

**Interfaces:**
- Consumes: `visuaisDaCorrida`, `opcoesCavaloCorrida`, `Sprites.passosCavalo` (Task 1); `SP.prepararRegiao`,
  `SP.prepararRegiaoViva`, `regiaoDaPista`, `reduced()`.
- Produces: `aqueceLargada(L: Lobby) -> void` (game.js). Ele monta uma fila de passos e a roda em fatias por
  `setTimeout(0)`, com orçamento de **6 ms por fatia** (`performance.now()`).
  - A fila:
    1. `SP.prepararRegiao(regiaoDaPista(L), ['nublado', 'chuva', 'nevoa'])`, o mesmo argumento de `createRaceView`;
    2. se não for `reduced()`: `SP.prepararRegiaoViva(regiaoDaPista(L), [L.cond.weather])`, que já monta na própria
       fila;
    3. para cada raia `q`: os passos de `Sprites.passosCavalo(opcoesCavaloCorrida(L, q, visuaisDaCorrida(L, q),
       L.cond.weather))`, o jogador primeiro.
  - A chave é `L.seed + '|' + uid do cavalo do jogador + '|' + L.cond.weather`. Chamar de novo com a mesma chave não
    recomeça; com outra chave, a fila velha é descartada.
  - A fila para quando `ui.screen !== 'largada'` ou quando `ui.lobby.sim` existe.
  - Estado para os testes: `FX._stats.aquecimento = { chave, passos, feitos, pronto: boolean, maiorFatiaMs }`.

- [ ] **Step 1: Escrever o bloco `largada-aquecida` no `ui-test.mjs` (falha antes do código)**
  Na lista `BLOCOS`, depois de `preparacao`. Num contexto de 390×844:
  - abre uma sala;
  - espera `FX._stats.aquecimento.pronto === true` (até 8 s);
  - confere que `__galope.ui.lobby.sim` continua `null` e que o Ouro não mudou;
  - guarda `Sprites.cacheStats()`, toca em "Largar!" e confere que nenhum molde novo foi recolorido para o clima
    inicial no toque. Contador novo `cacheStats().moldes`, o `moldCache.size`, igual antes e depois, quando a corrida
    não tem virada de clima. A seed da sala vem do bloco, como nos blocos de corrida existentes.
- [ ] **Step 2: Rodar e ver falhar** — `UI_SO=largada-aquecida node prototype/tools/ui-test.mjs`; Expected: falha
  com "aquecimento" indefinido.
- [ ] **Step 3: Implementar `aqueceLargada`**, o contador `moldes` em `cacheStats` (`sprites.js:885`) e a chamada no
  `renderLargada`.
- [ ] **Step 4: Rodar e ver passar**, mais o `preparacao` e o `corrida`. Depois, `git checkout -- prototype/screens`.
- [ ] **Step 5: Commit** — `git commit -m "aquece os cavalos e a região durante a tela Largar"`

### Task 3: provar que nada mudou na tela e que o engasgo saiu

**Files:**
- Modify: `prototype/tools/ui-test.mjs` (o bloco `largada-aquecida`)
- Modify: `docs/auditoria/medicao-t17.md` (uma seção "Depois do V1") e `docs/memoria/bugs.md`/`ESTADO.md`

**Interfaces:**
- Consumes: `aqueceLargada`, `FX._stats.aquecimento`, `cacheStats().moldes` (Task 2).

- [ ] **Step 1: Ampliar o bloco com quatro conferências**
  - **Mesma imagem:**
    - a mesma sala (mesma seed), com `?quadro=` fixo, em dois contextos: um larga depois do aquecimento pronto, outro
      larga com 0 ms de espera;
    - o `#pista` dos dois tem de ser idêntico pixel a pixel (`toDataURL`);
    - um terceiro contexto, com o aquecimento desligado por um gancho `@teste` (`__galope.semAquecer = true`), também
      tem de dar a mesma imagem.
  - **Troca de cavalo:**
    - na preparação, `prepTrocar` para outro cavalo permitido;
    - a chave de `FX._stats.aquecimento` muda, e `pronto` volta a ficar `true`;
    - o toque não recolore molde novo.
  - **Saída da tela:** abre a sala, volta para Correr antes do fim; `FX._stats.aquecimento.feitos` para de crescer.
  - **Engasgo** (o teto folgado, que roda no CI):
    - com `Emulation.setCPUThrottlingRate` 4, o maior intervalo entre quadros do toque até 1,5 s depois;
    - tem de ficar **abaixo de 400 ms**. O antes foi 950 ms, medido em 2026-11-29 com `perfil-largada`;
    - teto folgado de propósito: o tempo de quadro varia com a máquina e o CI é Linux sem GPU.
- [ ] **Step 2: Rodar o bloco** — Expected: OK nas quatro.
- [ ] **Step 3: Medir de novo no PC**
  - Rodar o medidor do T17 e o perfil com a CPU 4× mais lenta, antes e depois;
  - anotar em `medicao-t17.md`, seção "Depois do V1": o pior quadro do 1º segundo e o tempo próprio que sobrar;
  - se ainda sobrar um engasgo acima de 100 ms, anotar a causa (o candidato é o idle da contagem, `moldeIdle`/`fatia`
    em `sprites.js:1792`) como próximo passo, sem fazer.
- [ ] **Step 4: `./scripts/check.sh` completo** — Expected: "VERIFICAÇÃO COMPLETA: OK".
- [ ] **Step 5: Atualizar a memória e a doc**
  - `ESTADO.md`: V1 feito no ramo;
  - `bugs.md`: a seção "Desempenho da corrida";
  - o `dist/`, regenerado pelo build.
- [ ] **Step 6: Commit** — `git commit -m "prova o aquecimento da largada: mesma imagem e sem engasgo"`
- [ ] **Step 7: Publicar o medidor de novo** (`node prototype/tools/medicao-aparelho.mjs`, no mesmo artefato) para o
  Vinicius medir no celular. A aprovação dele vem antes de qualquer envio à `main`.
