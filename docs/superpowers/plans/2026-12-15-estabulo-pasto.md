# Estábulo em pasto (P1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the Estábulo scene becomes the P1 pasture with every horse the player owns: the shown horse in front at 1,5×,
the others behind in depth, tap to swap. The Diária and the slot purchase become signs on the fence, and the two
blocks under the screen go away.

**Architecture:**
- `prototype/src/baia.js` gives way to a new draw-only module, `prototype/src/pasto.js` (`window.Pasto`, UMD). It has
  two halves:
  - a **pure, deterministic** half (`lugares`, `distribui`, `troca`, the horse box constants) that Node can `require`;
  - a **drawing** half (`assa`, `assaFundo`, `cena`), ported from what `baia.js` already does: bake per size, one
    light layer, life (clouds, birds), the palette snap. The stall itself goes.
- In `game.js` the vitrine keeps its contracts: `[data-vit]`, `[data-vit-info]`, `[data-vit-anuncio]`, `cv.__vit`,
  `ui.vit`/`vitMostrado`/`vitEscolhe`/`vitTroca`, `#t-estabulo`, and the bake in the warm-up step.
- On top of the canvas, HTML: one transparent button per non-front horse, the name plate, the mailbox (Diária), and the
  slot sign or the full-stable plate. The Diária panel and the purchase confirmation open over the card.
- The work follows spec §10a:
  - Tasks 1–6 build the prototype, with no official captures;
  - Task 7 is a hard **STOP** for the Fable review and 2 opinions;
  - Tasks 8–10 lock the result, write the guide exception, finish the tests, re-record the 2 captures and run `check.sh`.

**Tech Stack:** HTML/CSS/JS with no dependencies, Canvas 2D, Node (`pasto-test.mjs`), Playwright (`prototype/tools/ui-test.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md`. The chosen mockup is outside the repo:
`research_notes/Interface fazenda e estábulo/exemplos-3/`. Use `js/pasto.js` for `assa`/`cena`/`chao`/`folha`, and
`js/pagina.js` `LAYOUT.cel3`/`cel8`/`pc5` for the starting slot table. The P1 captures are in `capturas/p1-*.png`.

## Global Constraints

**Owner decisions, verbatim from the spec (§5.1–§5.8):**

> 1. **Pasto P1 (2026-12-10).** O selecionado fica inteiro na frente, com um anel dourado na grama e a plaquinha com o nome numa estaca. Os outros ficam atrás, em profundidade.
> 2. **Cavalo da frente em 1,5× (2026-12-10).** É uma exceção ao guia.
> 3. **Saem (2026-12-10):**
>    - a linha "Recompensa…" (`diariaCartaoHtml`);
>    - o bloco "Suas montarias" (`montariasHtml`), com o "Expandir estábulo";
>    - as miniaturas da esquerda (`estb-mini`, `drawEstbMini`).
> 4. **Diária (2026-12-10):** vira uma caixa de correio pequena na cerca do pasto. Ela tem um selo quando há prêmio para pegar, e o toque abre a Diária. Fica ali até o Rancho existir. Os estados estão no §9a.
> 5. **Comprar vaga (2026-12-10 e 2026-12-15):** uma placa "+ vaga · 2.000" na cerca, com o preço real de `precoVaga()`. Ela aparece só quando ainda existe vaga para comprar (`precoVaga() != null`).
>    - O toque **pede confirmação**, com um painel pequeno: "Comprar 1 vaga por 2.000 de Ouro?", e os botões Comprar e Cancelar.
>    - Comprar roda a ação `expandir` que já existe, com as mesmas regras, o mesmo preço e `gravaGasto`.
>    - Sem Ouro, ou com a reserva do páreo travando, o toque mostra o motivo de hoje ("Falta Ouro…" ou `reservaTxt()`) e não compra.
>    - Hoje o "Expandir" cobra no toque; a confirmação é nova e vale só na placa.
> 6. **Ordem (2026-12-10):** primeiro a felicidade, que já está na `main` em `aaf47a59`, depois o pasto.
> 7. **Troca de seleção (2026-12-15): os dois cavalos trocam de lugar.**
>    - Tocar num cavalo o traz para a frente, e o que estava na frente vai para o lugar exato dele. Os outros não se mexem: fica fácil achar um cavalo de novo, e só dois cavalos mudam.
>    - O fundo só é assado de novo quando um dos dois está no plano do fundo.
>    - Os lugares iniciais seguem a ordem de `state.mounts`, com o cavalo mostrado na frente.
>    - A troca não muda `state.mounts` nem o save; vale só para a tela. Ao voltar para a aba, a cena recomeça do jeito inicial.
> 8. **Marcas na cena (2026-12-15).** Elas substituem o que só existia em "Suas montarias":
>    - uma fitinha "Ativa" sobre o cavalo ativo, mesmo quando ele não é o da frente; o cartão continua mostrando Ativa ou Tornar ativa;
>    - um balãozinho "+" sobre cada cavalo com pontos livres;
>    - a contagem de vagas, como "3/4", na placa de vaga; com o estábulo cheio, uma plaquinha só com "5/5".
>
>    Nada disso põe palavras novas na primeira tela, porque são números e ícones. O leitor de tela ouve o texto completo.

**Diária, verbatim from the spec (§9a):**

> - A placa da Diária está sempre na cerca.
> - O **selo** aparece só quando dá para resgatar (`IT.diariaEstado(...).pode`). Isso vale também com a mochila cheia; nesse caso o painel explica, como hoje.
> - O toque abre um painel sobre a área do cartão:
>   - com prêmio, o mesmo conteúdo do cartão grande de hoje: dia n/7, o prêmio, "Ver os 7 dias", Resgatar e o motivo de mochila cheia;
>   - sem prêmio, a linha de hoje: "Recompensa: amanhã X" ou "volte amanhã".
> - Depois de Resgatar, o painel continua aberto e mostra a linha de amanhã.
> - O painel fecha com Fechar, com toque fora ou com Esc, e o foco volta para a placa.
> - O painel aberto não conta nas 30 palavras da primeira tela, porque é o jogador quem o abre, como o painel da comida.

**Spec §10 (owner to check, adopted as written):**
- The mailbox sits on the **right side** of the fence.
- When the stable is full (`precoVaga() == null`), the "+ vaga" sign goes away and only the plate "5/5"
  (`mounts.length/stableSlots`) stays.

**Project rules:**
- **No rule or save change.**
  - The slot keeps using `stableSlotPrices` and `stableSlotsMax` (`data.js`), through the existing `expandir` action and `gravaGasto`.
  - These pass without re-recording: `balance.js --quick`, `save-referencia --check`, `corrida-referencia --check` and `conta-referencia --check`.
- **Determinism.**
  - The pasture touches no save, race or seed.
  - Slots depend only on the order of `state.mounts` and on the swaps made on the screen.
  - No `Math.random`: the only "chance" in the drawing is a fixed hash, as in `baia.js`.
- **First screen at 360×780:**
  - **≤ 30 words**, counted by the `palavrasNaTela` method of `estabulo-metas` (ruling T7-A);
  - nothing behind the tab bar; the "Preparar para a corrida" button fully above it;
  - every clickable a real `<button>` with a target **≥ 44×44 px**;
  - text contrast **≥ 4,5:1**, the same as E1.
- **Kept as on `main`:**
  - the card, the 5 actions, "Preparar para a corrida" (never calls `startLobby`), and the face and happiness bar;
  - the `indisponivel(motivo)` pattern; every action re-checks its condition.
- **Art (`docs/arte/guia.md`):**
  - Resurrect 64 only; the E1 exceptions (fine grid on the still scenery, one soft light layer, colored outline, 2× icons);
  - horses receive at most `LUZ_CAVALO = 0.4` of the light;
  - everything else at alpha 0 or 255;
  - horses use the game's sprites with the real coats (`SP.drawHorse`, `comVisuais`/`opcoesVisuais`);
  - no paid art.
- **Frame budget (guide §9), with 8 horses:**
  - ≤ 2 ms of JS per frame (the rulers use `UI_REGUA_FATOR` on CI);
  - ≤ 16 MB of image per screen;
  - per frame, at most 1 front and 4 middle horses animated;
  - back horses baked.
- **Tab-switch speed:**
  - `TETO_FLUIDEZ.estabulo` stays **130** (do not raise any ceiling);
  - target (§2 antimeta, §8): the switches to the Estábulo are **no slower than E1** (the `main` build), preferably faster;
  - the bake never lands inside the measured switch.
- **Workflow:**
  - Build only with `node prototype/build.mjs`; `prototype/dist/` is committed with `src/`.
  - Stage with `git add -A -- . ':!prototype/tools/servir-dist.mjs' ':!.claude/launch.json'`, the owner's fixed command.
  - Commits are in Portuguese, imperative, and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.
- **Official captures and `check.sh`:**
  - Tasks 1–9 run the ui-test **only with `UI_SO=…`** (temporary folder); never `node prototype/tools/ui-test.mjs` alone.
  - The official captures and `./scripts/check.sh` belong to Task 10 only.
  - Follow the project memory rules: no waiting for CI, and check.sh only at the end.

## Review Focus

1. **The horse count changes on another tab.** Buying a slot and breeding a 6th horse, releasing back to 5, or a
   save adopted from another tab can flip `cheio` (n > 5).
   - Expected: on return, the pasture has each uid exactly once and back horses only for n ≥ 6.
   - The new bake is queued in the warm-up (`pastoPasso`), not done inside the switch.
   - Test: Task 3, test 9.
2. **The shown or active horse changes elsewhere** (ficha, starting room, Haras), or the shown horse is released.
   - Expected: `vitMostrado()` falls back as today, and the pasture rebuilds its initial layout around it.
   - No stale uid, no empty slot.
   - Test: Task 3, test 10.
3. **The price changes between opening the confirmation and tapping Comprar** (another tab bought a slot).
   - Expected: the player never pays a price other than the one the panel showed.
   - Comprar refuses, nothing is spent, and the panel shows the new price.
   - Test: Task 5, test 8.
4. **Horses with the same name** (the `fluidez` save: 8 copies of the starter).
   - Expected: each horse button has its own accessible name ("Nome #N, …").
   - Test: Task 3, test 6.
5. **Overlapping touch areas** with 8 horses at 360×640@2 (back horses drawn small).
   - Expected: every button is ≥ 44×44 px, and at the center of each button `elementFromPoint` returns that button or
     the button of a horse further in front.
   - Test: Task 3, test 7.

## File structure

| File | Responsibility |
|---|---|
| `prototype/src/pasto.js` (new) | Draw-only module `window.Pasto`. Pure half: `lugares`, `distribui`, `troca`, `escalas`, `CAIXA`, `CABECA`. Drawing half: `assa`, `assaFundo`, `cena`, `grade`, `guardados`, `LUZ_CAVALO`, `LUZ_TINTAS`, `VEU_FUNDO`. |
| `prototype/src/baia.js` | Deleted in Task 3 (its helpers move to `pasto.js` in Task 2). |
| `prototype/tools/pasto-casos.mjs` (new) | The scene sizes and horse counts to test, plus `problemasDosLugares(L, caso)`. Used by `pasto-test.mjs` and the ui-test. |
| `prototype/tools/pasto-test.mjs` (new) | Node test of the pure half. Run by `check.sh`, step 5. |
| `prototype/src/game.js` | The vitrine becomes the pasture; the signs, panels and actions; the warm-up step; the removed blocks. |
| `prototype/src/game.css` | Placement of the horse buttons, plate, mailbox, slot sign, panels. Removes `.estb-minis`/`.estb-letreiro` rules. |
| `prototype/build.mjs` | `SCRIPTS`: `src/baia.js` → `src/pasto.js`. |
| `prototype/tools/arte-check.mjs` | `CATRACA_ALFA`: `'baia.js'` → `'pasto.js'` with the measured count. |
| `prototype/tools/ui-test.mjs`, `ui-test-paralelo.mjs` | Block `estabulo-baia` → `estabulo-pasto`; `estabulo-vitrine`, `estabulo-metas`, Diária/slot/regression rewrites. |
| `scripts/check.sh` | One line for `pasto-test.mjs`. |
| `docs/arte/guia.md` | The 1,5× exception (Task 8). |

---

## Phase 1: prototype (no official captures)

### Task 1: the pure slot function and its Node test

**Files:**
- Create: `prototype/src/pasto.js` (pure half only; the drawing half comes in Task 2)
- Create: `prototype/tools/pasto-casos.mjs`
- Create: `prototype/tools/pasto-test.mjs`
- Modify: `scripts/check.sh`, step 5 (after `pelagem-antigos`, before `arte-check`)

**Interfaces:**
- Produces (`pasto.js`, UMD like `baia.js`: `module.exports` in Node, `window.Pasto` in the browser; no `document` in
  the pure half):
  - `Pasto.escalas(k: int) -> { frente, meio, fundo }`: device px per mold px.
    - `frente = 2 * k`: the E1 horse, `kz = 2k`.
    - `meio = Math.round(4 * k / 3)`.
    - `fundo = Math.max(1, Math.round(2 * k / 3))`.
    - All are integers. This is the builder's §11 answer for "pixels inteiros".
  - `Pasto.CAIXA = { esq, dir, topo }`: the horse box for a horse facing right, in mold px, relative to the hoof centre
    `(cx, base)`, so the box is `x ∈ [cx + esq, cx + dir]`, `y ∈ [base + topo, base]`. Use the union over every model
    and porte, without the rarity effect, rounded outward. Start values come from `baia.js`
    `CAVALO_W 224 / CAVALO_H 192` at 2×, halved. Task 3 test 11 pins them against `SP.horseBox`.
  - `Pasto.CABECA = { esq, dir, topo, fundo }`: the head sub-box in the same units.
    - Start: the part of `CAIXA` right of `dir - 36` and above `topo + 44`.
    - Task 3 test 11 pins that the `parado` nose of every model (`SP.anchorsFor(el, k, 'parado', porte).nose`) falls inside.
    - Mirrored horses mirror both boxes.
  - `Pasto.lugares({ W, H, k, n }) -> L`. W and H are scene art px; k is device px per art px; n is 1–8.
    - `L.z`: `Pasto.escalas(k)`.
    - `L.cheio`: `n > 5`.
    - `L.lugares[]`: length n, each `{ plano: 'frente'|'meio'|'fundo', cx, base, z, espelha, caixa: {x,y,w,h},
      cabeca: {x,y,w,h} }`.
      - `cx` and `base` are integer art px.
      - `caixa` and `cabeca` are in art px; `caixa = CAIXA × z / k`, mirrored when `espelha`.
    - Order of `L.lugares`:
      - index 0 is the front;
      - then the middle slots by `cx` ascending;
      - then the back slots by `cx` ascending.
      - This is the Tab order (spec §6) and the fill order of `distribui`.
    - Planes by n:
      - 1 front;
      - `min(n − 1, 4)` middle (2 on each side of the front);
      - `max(0, n − 5)` back.
    - `L.ordem[]`: the indices back to front (base ascending; ties by index), with the front last.
    - Slot geometry is a table of fractions of W and H per plane, with `cheio` raising the back band (spec §6: "o fundo
      sobe e o céu encurta").
      - Start from the mockup's `LAYOUT.cel3`/`cel8`/`pc5`, rescaled to the front size `2k`.
      - The table is tuned during Phase 1 and locked in Task 8.
  - `Pasto.distribui(uids: string[], frente: string) -> string[]`: the slot → uid table. `frente` goes in slot 0; the
    others fill slots 1… in the order of `uids` (the order of `state.mounts`).
  - `Pasto.troca(atrib: string[], uid: string) -> string[]`: a new array with `uid` and `atrib[0]` swapped. If `uid` is
    already in slot 0 or absent, it returns an equal copy.
- Produces (`pasto-casos.mjs`):
  - `CASOS`: every `{ nome, W, H, k }` of `[{360x780@3: 270×288 k4}, {360x640@2: 240×240 k3}, {1280x800: 580×357 k2},
    {240×316 k3}, {270×240 k4}, {580×286 k2}, {580×400 k2}]`, × `n` from 1 to 8.
  - `problemasDosLugares(L, caso) -> string[]`: an empty array means OK. It checks the invariants (a)–(h) of Step 1.

- [ ] **Step 1: Write the failing test** `prototype/tools/pasto-test.mjs`. It uses `require('../src/pasto.js')` the
  way `sala-test.mjs` uses its modules, and prints `pasto-test: N casos, 0 falhas` as its last line.

```js
// for every caso of CASOS: problemasDosLugares(Pasto.lugares(caso), caso) is [] — the invariants are:
// (a) L.lugares.length === n; plane counts: 1 frente, min(n-1,4) meio, max(0,n-5) fundo; L.cheio === (n > 5)
// (b) z integers >= 1; z.frente === 2k; z.frente > z.meio >= z.fundo; |z.meio - 4k/3| <= 0.5; z.fundo === 1 || |z.fundo - 2k/3| <= 0.5
// (c) every caixa inside [0, W] x [0, H] (whole horses, spec §9)
// (d) no other caixa intersects the cabeca of lugares[0] (spec §9: "nenhum cavalo cobre a cabeça do da frente")
// (e) for every a drawn after b in L.ordem: caixa(a) ∩ cabeca(b) = ∅ (antimeta "cobrindo a cabeça de outro")
// (f) L.ordem is a permutation of 0..n-1, base ascending, ends with 0
// (g) lugares[1..] sorted by plane rank (meio before fundo), then cx ascending
// (h) cx, base integers
// determinism: JSON.stringify(Pasto.lugares(c)) identical on two calls
// distribui(['m1','m2','m3'], 'm2') -> ['m2','m1','m3']; distribui(u, u[0]) keeps the order of u
// troca: for every j in 1..n-1, troca(a, a[j]) differs from a in exactly slots 0 and j; troca(a, a[0]) deep-equals a;
//        troca(a, 'nao-existe') deep-equals a; the input array is not mutated
// escalas: k=4 -> {8,5,3}; k=3 -> {6,4,2}; k=2 -> {4,3,1}; k=1 -> {2,1,1}
```

- [ ] **Step 2: Run it to see it fail.** Run `node prototype/tools/pasto-test.mjs`. Expected: FAIL (`Cannot find module '../src/pasto.js'`).
- [ ] **Step 3: Implement** the pure half of `pasto.js` and `pasto-casos.mjs` with the interfaces above. The header
  comment documents the API, as `baia.js` does.
- [ ] **Step 4: Run it to see it pass.** Run `node prototype/tools/pasto-test.mjs`. Expected: last line `pasto-test: 56 casos, 0 falhas`.
- [ ] **Step 5: Wire it into `check.sh`, step 5.** Use the same form as the lines around it:
  `node prototype/tools/pasto-test.mjs > "$SHOTS_DIR/pasto.txt" || { cat "$SHOTS_DIR/pasto.txt"; exit 1; }` and
  `tail -n 1 "$SHOTS_DIR/pasto.txt"`, with a one-line comment naming the spec.
- [ ] **Step 6: Commit** with message `adiciona a função de lugares do pasto e o teste dela`.

### Task 2: the pasture drawing (`assa`, `assaFundo`, `cena`)

**Files:**
- Modify: `prototype/src/pasto.js` (drawing half; `baia.js` stays untouched until Task 3)
- Modify: `prototype/build.mjs`: add `src/pasto.js` to `SCRIPTS` before `src/game.js`; `baia.js` stays until Task 3
- Modify: `prototype/tools/arte-check.mjs`: add `'pasto.js'` to `CATRACA_ALFA` with the measured count, plus a
  comment like the one for `baia.js`
- Test: `prototype/tools/ui-test.mjs`: new block `estabulo-pasto` (in `BLOCOS` right after `estabulo-baia`);
  `ui-test-paralelo.mjs`: `DURACOES['estabulo-pasto']: 15`, and the description in the time-sensitive list, like
  `estabulo-baia`

**Interfaces:**
- Consumes: `Pasto.lugares` (Task 1).
- Produces:
  - `Pasto.grade(s) -> 2 | 1`: the same rule as `Baia.grade`.
  - `Pasto.LUZ_CAVALO = 0.4`.
  - `Pasto.LUZ_TINTAS`: palette colors only.
  - `Pasto.VEU_FUNDO = 0.24`: the mockup's veil for back horses.
  - `Pasto.assa({ W, H, g, regiao?, cheio }) -> P`:
    - `P = { W, H, g, cheio, ceu, nuvens, fundo, luz, geo }`.
    - `geo = { horY, cercaY, anel: [rx, ry], plaquinha: [x, y], correio: [x, y], vaga: [x, y] }`, in art px.
    - Layers: sky, Cerrado hills from `regiao` (`nuvens`, `horizonte`, `meio`, as `baiaRegiao` passes them), the small
      barn on the hill, trees, the low fence, the grass, the ring, and the stake of the name plate.
    - The mockup recipe is `js/pasto.js assa/chao`. Only the barn of `TI.estabulo` is used, at small scale; the stall
      interior is not.
    - Every layer is palette-snapped (`pixeliza`) with alpha 0/255, except `luz`.
    - Memory follows E1 ruling T2-B: `ceu` and `luz` at art resolution, the rest at `W·g × H·g`.
    - Cache key `W|H|g|cheio|região pronta`, at most 2 entries, as in `Baia.assa`.
  - `Pasto.assaFundo(P, L, k, desenha(ctx, lugar, i)) -> { cv, x, y } | null`:
    - the back horses on one device-resolution canvas cropped to the union of their `caixa`;
    - each horse is drawn by the callback, then veiled toward `#c7dcd0` by `VEU_FUNDO` and snapped to Resurrect 64;
    - the result has no partial alpha;
    - `null` when `L` has no back slot.
  - `Pasto.cena(ctx, P, t, o)` draws one whole frame in device pixels.
    - `o = { k, parado, L, fundo: assaFundo result | null, cavalos(ctx2, t), marcas: [{ x, y, tipo: 'ativa'|'pontos' }],
      entra: dx }`.
    - Draw order (back to front, `source-over` only, no `destination-over`): sky, clouds and birds (life; none with
      `parado`), `P.fundo`, the `o.fundo` canvas, the ring under `L.lugares[0]`, then the horses.
    - Horses: `o.cavalos` draws the middle and front horses into a horse layer cropped to the union of their `caixa`.
      That layer gets `LUZ_CAVALO` of `P.luz` with `source-atop` and is composited once.
    - Then the light layer, then the marks.
    - Marks: a ribbon for `ativa` and a "+" balloon for `pontos`, drawn by code in the palette, with no text.
    - `entra` is the slide of the front horse, in art px: 16 → 0 in 4 steps over 160 ms. The caller passes it; it is 0
      with reduced motion.
  - `Pasto.guardados() -> int`.

- [ ] **Step 1: Write the failing block `estabulo-pasto`** (360×780 @2, `jogo-teste.html`, `window.Pasto`). Port the
  layer checks of `estabulo-baia` that still apply:

```js
// 1. Pasto.grade(4)=2, grade(3)=1, grade(2)=2, grade(1)=1; LUZ_CAVALO === 0.4; every LUZ_TINTAS in RESURRECT64
// 2. for g in [1,2], cheio in [false,true], W=270, H=288: P = Pasto.assa(...): fundo is W*g x H*g; ceu and luz W x H;
//    every still layer (ceu, nuvens, fundo): alpha only 0/255 and every opaque pixel in RESURRECT64
// 3. memory: sum of width*height*4 of P's canvases + the largest assaFundo canvas (8 horses, k=4) <= 16 MB
// 4. cache: Pasto.guardados() <= 2 after 3 different sizes; same args twice -> same object (===)
// 5. geo: plaquinha, correio and vaga inside [0,W]x[0,H]; correio x > W/2 (spec §10: right side of the fence)
// 6. assaFundo with 3 back slots: alpha only 0/255, every opaque pixel in RESURRECT64; with 0 back slots -> null
// 7. Pasto.cena with parado: two calls give identical pixels (determinism); with !parado at t=1 and t=2 the sky band differs
```

- [ ] **Step 2: Run it to see it fail.** Run `node prototype/build.mjs && UI_SO=estabulo-pasto node prototype/tools/ui-test.mjs`.
  Expected: FAIL (`Pasto.assa` is not a function).
- [ ] **Step 3: Implement the drawing half.**
  - Move the helpers from `baia.js` by copying them (`pixeliza`, `contorno`, `spr`, `poe`, `ret`, `pol`, `elp`, `lin`,
    `grad`, `gradR`, `rgba`, the palette and `lut`). `baia.js` is deleted in Task 3.
  - Port the mockup's `chao`, `colina`, `ceuCv`, fence, tree and barn.
  - Set `CATRACA_ALFA['pasto.js']` to the count `arte-check` reports, with the comment.
- [ ] **Step 4: Run it to see it pass.** Run `node prototype/build.mjs && node prototype/tools/arte-check.mjs && UI_SO=estabulo-pasto,estabulo-baia node prototype/tools/ui-test.mjs`.
  Expected: OK.
- [ ] **Step 5: Commit** with message `desenha o pasto do Estábulo por código (pasto.js)`.

### Task 3: the vitrine becomes the pasture, with all the horses and the swap

**Files:**
- Modify: `prototype/src/game.js`:
  - `vitrineHtml`, `vitTroca`, `estbPoeNaCena`, `drawVitrine`;
  - renames: `baiaMedidas`→`pastoMedidas`, `baiaAltura`→`pastoAltura`, `baiaPasso`→`pastoPasso`,
    `baiaRegiaoChegou`→`pastoRegiaoChegou`, `baiaUlt`→`pastoUlt`, `baiaOpcoes`→`pastoOpcoes`, `baiaRegiao`→`pastoRegiao`;
  - removes `estbMinisHtml`, `estbMiniAVista`, `drawEstbMini`, `ESTB_MINI`, `ESTB_MINIS_FIM`, `ESTB_LETREIRO`, the
    `'estb-mini'` case, and the `[data-estb-mini]` drawing hook;
  - adds the `'pasto-cavalo'` case, and `ui.pasto` reset in `go()` next to `ui.estbComida`.
- Modify: `prototype/src/game.css`: the horse buttons and the plate; remove the `.estb-minis` and `.estb-letreiro`
  rules. The h1 gets `.sr`.
- Delete: `prototype/src/baia.js`. Remove it from `build.mjs` `SCRIPTS` and from `CATRACA_ALFA`.
- Test: `ui-test.mjs`:
  - delete the block `estabulo-baia` (its layer checks now live in `estabulo-pasto`), and remove it from `BLOCOS`,
    `DURACOES` and the descriptions;
  - rewrite the block `estabulo-vitrine`; its mini and list parts become the horse-button parts below.

**Interfaces:**
- Consumes: `Pasto.lugares/distribui/troca/escalas/assa/assaFundo/cena` (Tasks 1–2).
- Produces (later tasks and the ui-test rely on these names):
  - `ui.pasto: { uids: string[] } | null`.
    - `pastoAtrib()` returns it.
    - It recomputes `Pasto.distribui(state.mounts uids, vitMostrado().uid)` when it is null, when its uid set differs
      from `state.mounts`, or when `uids[0] !== vitMostrado().uid`.
    - `go()` sets it to null on every screen change (spec §5.7: back to the initial layout).
  - `pastoRotulo(m) -> string`: `m.name + ' #' + uidNum(m.uid)` + `', ativa'` when active + `', 1 ponto livre'` /
    `', N pontos livres'` when `RS.freePoints(m) > 0`. The " #N" is added to the spec example for duplicate names
    (Review Focus 4, E1 ruling W6).
  - HTML inside `.vit-palco`:
    - `canvas.vit-cena[data-vitrine]`;
    - `<h1 class="titulo titulo--tela sr" id="t-estabulo" tabindex="-1" data-foco>Meu Estábulo</h1>` (see Task 7, gap G1);
    - `span.estb-plaquinha[data-vit-nome]`;
    - `<div class="pasto-cavalos">` with one `<button type="button" class="pasto-cavalo" data-acao="pasto-cavalo"
      data-id="uid" aria-label="pastoRotulo(m)">` per slot 1…n−1, in slot order (= Tab order). They have no visible
      text. Their `left/top/width/height` are inline px of the slot `caixa`, grown to ≥ 44×44 CSS px around its center.
      The `z-index` is by `L.ordem` (front-most wins).
  - The `'pasto-cavalo'` action, for a uid not in slot 0:
    - `ui.pasto.uids = Pasto.troca(...)`;
    - `vitEscolhe(uid)`;
    - `vitTroca(dir)`, where `dir` is −1 if the tapped slot's `cx` < the front `cx`, else 1;
    - the focus stays on the same slot button, which now names the horse that left the front;
    - nothing is saved.
  - `cv.__vit.troca(m)` swaps two horses.
    - It re-runs `Pasto.assaFundo` only when one of the two slots is `fundo` (spec §5.7).
    - It sets `o.entra` for the slide (0 with `reduced()`).
  - The warm-up step `pastoPasso` bakes `Pasto.assa` for `pastoUlt` with `cheio = state.mounts.length > 5`.
  - When `cheio` flips outside the Estábulo (any path that changes `state.mounts.length`), push `pastoPasso` onto
    `aqueceFila` the way `baiaRegiaoChegou` does.
  - Test-build attributes on the canvas (`/*@teste:inicio*/…/*@teste:fim*/`), replacing `data-baia`/`data-cavalo`/
    `data-uid`:
    - `data-pasto`: JSON of `{ W, H, k, uids, lugares: [{ plano, cx, base, z, caixa, cabeca }] }`;
    - `data-uid`: the front uid;
    - `data-marcas`: JSON of `[{ uid, ativa, pontos }]`.
    - `data-arte` keeps `"LxA zK"`.
    - The `vitrineOcupa` hook measures the front horse as before.

- [ ] **Step 1: Write the failing tests** in the rewritten `estabulo-vitrine`. Use `SAVE_3A` plus saves with 1, 5 and 8
  horses built with the `fluidez` method; cases at 360×780@3, 360×640@2 and 1280×800@1.

```js
// 1. n horses -> data-pasto.lugares.length === n and n-1 .pasto-cavalo buttons; no .estb-mini, no ul.estb-minis
// 2. initial layout = Pasto.distribui(state.mounts uids, shown uid); data-uid === shown uid
// 3. tap .pasto-cavalo of slot j: uids[0] and uids[j] swapped, every other slot equal; state.mounts and the saved
//    string unchanged; card (.estb-nome), [data-vit-nome] and [data-vit-anuncio] name the new front horse;
//    document.activeElement is still the button of slot j; the screen was not re-rendered (a marker on [data-vit] survives)
// 4. keyboard: Tab from the card's previous focusable reaches the buttons in slot order; Enter on one does test 3
// 5. go to Correr and back: layout is the initial one again (spec §5.7)
// 6. aria-label of each button === pastoRotulo of its horse (name #N, ", ativa", ", N pontos livres"); with the
//    8-copies save all 7 labels are distinct
// 7. every .pasto-cavalo >= 44x44 CSS px; for each button, elementFromPoint at its center is that button or a
//    button whose slot comes later in L.ordem; at 360x640@2 with 8 horses too
// 8. problemasDosLugares(data-pasto, {W,H,k,n}) is [] in every case (the real W,H of each size, not only CASOS)
// 9. Review Focus 1: on Correr, push a 6th mount through the hook, wait for window.__galope.aquecido(), wrap
//    Pasto.assa with a counter that records calls that miss the cache (return value !== previous for that key), and
//    return to the Estábulo: 1 back slot, each uid once, and 0 cache-missing Pasto.assa calls during the switch
// 10. Review Focus 2: release the shown horse through the hook (state change + render): layout rebuilt around
//     vitMostrado(), no stale uid
// 11. for every model and porte (the 15 of the portes test): SP.horseBox (no rarity) at 'parado' fits inside
//     Pasto.CAIXA, and SP.anchorsFor(el, k, 'parado', porte).nose falls inside Pasto.CABECA
// 12. reduced motion: tap swaps with no .vit--entra-* class and o.entra 0; two frames 1 s apart are identical
```

- [ ] **Step 2: Run them to see them fail.** Run `node prototype/build.mjs && UI_SO=estabulo-vitrine node prototype/tools/ui-test.mjs`.
  Expected: FAIL at 1 (no `.pasto-cavalo`).
- [ ] **Step 3: Implement.**
  - `drawVitrine` keeps E1's structure: `assa()` from the cache, `item.troca`, `item.refaz`, `item.draw`, and the
    cost through `ambConta('estabulo', t0)`.
  - Its `cavalos(ctx2, t)` draws the middle horses at `z.meio` and the front horse at `z.frente` with `cavaloParado`.
    Middle horses drop `vis.raridade` (no sparks behind the front).
  - Then delete `baia.js` and its entries.
- [ ] **Step 4: Run them to see them pass.**
  - Run: `node prototype/build.mjs && node prototype/tools/arte-check.mjs && node prototype/tools/pasto-test.mjs && UI_SO=estabulo-vitrine,estabulo-pasto,estabulo-acoes node prototype/tools/ui-test.mjs`.
  - Expected: OK. In `estabulo-acoes`, only the clicks on `.estb-mini` may fail; replace them with
    `.pasto-cavalo[data-id=…]` in this task.
- [ ] **Step 5: Commit** with message `troca a baia pelo pasto com todos os cavalos no Estábulo`.

### Task 4: the Diária mailbox and panel

**Files:**
- Modify: `prototype/src/game.js`:
  - `renderEstabulo` no longer calls `diariaCartaoHtml()` at the bottom;
  - the new mailbox and panel;
  - the cases `diaria-abrir` and `diaria-fechar`;
  - the `diaria-resgatar` focus target;
  - Esc and outside tap.
- Modify: `prototype/src/game.css`
- Test: `ui-test.mjs` block `itens`, the Diária parts (~16 references). Rewrite them to open the panel first and
  keep every check of content, refusal, full backpack, other-tab write, failed write, reduced motion and "Ver os 7
  dias". The checks that the card sits above "Suas montarias" (l. ~3417) are deleted.

**Interfaces:**
- Consumes: `diariaCartaoHtml()` (kept as is; it becomes the panel body), `IT.diariaEstado`, `hojeDia`,
  `geo.correio` (Task 2), `estbPoeNaCena`.
- Produces:
  - `ui.diariaAberta: boolean`. It is reset in `go()`.
  - `estbCorreioHtml() -> string`, placed via `--estb-correio-x/-y`:
    - `<button type="button" class="estb-correio" data-acao="diaria-abrir" aria-expanded="…" aria-controls="estb-diaria">`;
    - visible text `Diária`, plus `<span class="estb-selo" aria-hidden="true">` only when `IT.diariaEstado(state.diaria, hojeDia()).pode`;
    - `.sr` text `, recompensa pronta para resgatar` when `pode`.
  - `estbDiariaPainelHtml() -> string`, rendered inside `[data-vit]` over `[data-vit-info]` only when `ui.diariaAberta`:
    - `<section class="estb-painel estb-diaria" id="estb-diaria" role="dialog" aria-label="Recompensa do dia">` + `diariaCartaoHtml()` inner +
      `<button type="button" class="btn" data-acao="diaria-fechar">Fechar</button>`.
  - `diaria-resgatar` keeps its logic; after success, `ui.diariaAberta` stays true (spec §9a) and the focus goes to
    `.diaria-linha` inside the panel, as today.
  - Closing (`diaria-fechar`, Esc, or a pointerdown outside the panel and outside the mailbox) sets
    `ui.diariaAberta = false`, then `rerenderKeepScroll()`, then `focusAction('diaria-abrir')`.

- [ ] **Step 1: Write the failing tests** (new case group in `itens`, at 360×780@3):

```js
// 1. mailbox .estb-correio always present; .estb-selo present iff diariaEstado(...).pode (fresh save: yes; after
//    resgate: no; backpack full of the day's item: yes, and the panel shows the .diaria-motivo)
// 2. tap: #estb-diaria[role=dialog] visible over the card's box (its rect intersects .estb-cartao's), with
//    .diaria--grande content (dia n / 7, prêmio, "Ver os 7 dias", Resgatar) when pode, else .diaria-linha with
//    /^Recompensa: (amanhã .+|volte amanhã)$/
// 3. Resgatar: state like today's test (gold, itens, diaria), panel still open showing the .diaria-linha of tomorrow
// 4. Fechar, Esc and a tap on the scene each close it; after each, document.activeElement is .estb-correio
// 5. with the panel open, palavrasNaTela is not checked (spec §9a); with it closed, the first screen still has no
//    .diaria section outside the panel
// 6. the tab dot of Estábulo (line ~2506) still follows pode
```

- [ ] **Step 2: Run them to see them fail.** Run `node prototype/build.mjs && UI_SO=itens node prototype/tools/ui-test.mjs`. Expected: FAIL at 1.
- [ ] **Step 3: Implement** the mailbox, the panel, the close paths, and the rewrite of the old Diária checks.
- [ ] **Step 4: Run them to see them pass.**
  - Run: `UI_SO=itens,estabulo-vitrine node prototype/tools/ui-test.mjs`.
  - Expected: OK, except the height limits of `itens-diaria-altura`; Task 9 handles those.
- [ ] **Step 5: Commit** with message `leva a Diária para a caixa de correio do pasto`.

### Task 5: the slot sign with confirmation, and the marks on the scene

**Files:**
- Modify: `prototype/src/game.js`:
  - `renderEstabulo` without `montariasHtml()`; delete `montariasHtml` and `vitLinhaOpc`, and the `'vitrine'` case;
  - the slot sign and the confirmation panel;
  - the cases `vaga-placa` and `vaga-cancelar`;
  - `expandir` gets the price check and the focus;
  - marks into `Pasto.cena` (`o.marcas`).
- Modify: `prototype/src/game.css`
- Test: `ui-test.mjs` blocks `reserva`, `gravacao2`, `aviso`, `fluxo` (expandir part l. ~15655–15700) and `celular`
  (`confere('Expandir…')` l. ~12480/12547). They open the sign and click `[data-acao="expandir"]` in the panel; same
  checks of gold, slots, reserve message and failed write.

**Interfaces:**
- Consumes: `precoVaga()`, `podeGastar`, `reservaTxt()`, `state.stableSlots`, `BR.stableSlotsMax`, `indisponivel`,
  `geo.vaga` (Task 2), `RS.freePoints`, `state.activeId`.
- Produces:
  - `estbVagaHtml() -> string`, placed via `--estb-vaga-x/-y`. Use the first case that applies:
    - **`precoVaga() == null`:** `<p class="estb-vagas">` with `<span aria-hidden="true">N/S</span>` and
      `<span class="sr">N de S vagas ocupadas</span>`.
    - **Otherwise:** `<button type="button" class="estb-vaga" data-acao="vaga-placa" data-preco="P" aria-expanded="…" aria-controls="estb-vaga-painel">`
      with:
      - visible `+ vaga · ` + `fmt(P)`;
      - a `<span class="estb-vaga-n" aria-hidden="true">N/S</span>`;
      - `.sr` `. N de S vagas ocupadas`;
      - `+ indisponivel(motivo)`, where `motivo` is the current `montariasHtml` logic:
        `'Falta Ouro para expandir o estábulo.'`, or `reservaTxt() + '.'` when gold ≥ price but the reserve blocks.
  - `ui.vagaConfirma: boolean`. It is reset in `go()`.
  - `estbVagaPainelHtml()`, when `ui.vagaConfirma`:
    - `<section class="estb-painel estb-vaga-painel" id="estb-vaga-painel" role="dialog" aria-label="Comprar vaga">`;
    - `<p>Comprar 1 vaga por ` + `fmt(P)` + ` de Ouro?</p>`;
    - `<button class="btn btn--ouro" data-acao="expandir" data-preco="P">Comprar</button>`;
    - `<button class="btn" data-acao="vaga-cancelar">Cancelar</button>`.
  - `vaga-placa` opens only when there is no motive; otherwise the standard motive shows and nothing opens.
  - `expandir` behaves as today when there is no `data-preco`. When `data-preco` is present and differs from
    `precoVaga()`, it refuses: no charge, the panel re-renders with the new price, and
    `motivoVivo('O preço da vaga mudou para ' + fmt(novo) + ' de Ouro.')`.
  - After a purchase or Cancelar, `ui.vagaConfirma = false` and the focus goes to `.estb-vaga` (or `.estb-vagas` if
    now full). Esc and an outside tap close the panel like the Diária.
  - Marks: `o.marcas` is built per frame-independent state change (in `item.troca` and `refaz`), not per frame.
    - `{ tipo: 'ativa' }` above the `caixa` top of the horse whose uid is `state.activeId`;
    - `{ tipo: 'pontos' }` above every horse with `RS.freePoints(m) > 0`;
    - both may stack; they are drawn on every plane, the front included.

- [ ] **Step 1: Write the failing tests** (new group in `estabulo-vitrine`, plus the rewrites above):

```js
// 1. gold 5000, 3 horses, 4 slots: .estb-vaga visible text matches /^\+ vaga · 2\.000/ (price from
//    precoVaga via the hook, not hard-coded) and .estb-vaga-n === '3/4'; no .montarias, no #t-montarias, no "Suas montarias"
// 2. tap: #estb-vaga-painel with text "Comprar 1 vaga por 2.000 de Ouro?" (fmt of the real price), buttons Comprar and Cancelar
// 3. Cancelar: gold and stableSlots unchanged, saved string unchanged, panel gone, focus on .estb-vaga
// 4. Comprar: gold -= price, stableSlots += 1 (gravaGasto: the saved state matches), panel gone, sign shows N/S+1
// 5. gold below the price: sign has aria-disabled, tap shows "Falta Ouro para expandir o estábulo." and no panel
// 6. pending room with fee reserving gold: tap shows the reservaTxt() + "." sentence and no panel, nothing spent
// 7. stableSlots at BR.stableSlotsMax: no .estb-vaga, .estb-vagas shows "N/S" (and "5/5" when the save has 5/5)
// 8. Review Focus 3: open the panel, then through the hook raise stableSlots by 1 (as another tab would) without
//    re-render; Comprar: nothing spent, panel re-rendered with the new price
// 9. marks: data-marcas lists ativa only for state.activeId, also when the active is not in front; pontos for each
//    horse with freePoints > 0; a pixel probe finds the ribbon's palette color in the box above that horse's caixa
// 10. palavrasNaTela at 360x780@3 with SAVE_3A and the m2 shown: <= 30 (the ribbon and "+" add no words)
```

- [ ] **Step 2: Run them to see them fail.** Run `node prototype/build.mjs && UI_SO=estabulo-vitrine node prototype/tools/ui-test.mjs`. Expected: FAIL at 1.
- [ ] **Step 3: Implement** the sign, the panel, the price guard, the marks, and the rewrites of `reserva`,
  `gravacao2`, `aviso`, `fluxo` (expandir) and `celular` (the two `confere` lines and the "Tornar ativa na lista"
  checks, which become "no `.montarias` on the Estábulo").
- [ ] **Step 4: Run them to see them pass.** Run `UI_SO=estabulo-vitrine,reserva,gravacao2,aviso,fluxo,celular node prototype/tools/ui-test.mjs`.
  Expected: OK, except the height limits in `celular`; Task 9 handles those.
- [ ] **Step 5: Commit** with message `põe a placa de vaga com confirmação e as marcas no pasto`.

### Task 6: first-screen goals and the §8 measurements

**Files:**
- Test: `ui-test.mjs` block `estabulo-metas`:
  - `espera` counts `{ 'estb-nome': 1, 'estb-ativar': 1, 'pasto-cavalo': n−1, 'estb-acao': 5, 'estb-verde': 1 }`;
  - the contrast list drops `.estb-letreiro` and adds `.estb-correio`, `.estb-vaga`, `.estb-vagas`;
  - new cases with 5 and 8 horses.
- Modify: `prototype/src/game.css`, `prototype/src/game.js` (`pastoAltura`), but only if the checks fail. Cut sky
  first; never shrink a touch target or a font below guide §8b.

**Interfaces:**
- Consumes: everything from Tasks 3–5.
- Produces: the measurement table that Task 7 hands over.

- [ ] **Step 1: Write the failing checks.**

```js
// at 360x780 @3 and @2; saves: new player, SAVE_3A with m2 shown, 5 horses, 8 horses (8 copies):
// 1. palavrasNaTela(pg).visivel <= 30
// 2. .estb-verde bottom <= .app-abas top, no scroll
// 3. every visible button in [data-vit] and .estb-verde >= 44x44
// 4. contrast >= 4.5 for .estb-plaquinha, .estb-correio, .estb-vaga, .estb-vagas, .estb-nome, .estb-num,
//    .estb-acao-rotulo, .estb-acao-estado, .estb-verde
// 5. 1280x800 @1: the card is right of canvas.vit-cena with no overlap; nothing wider than the window
// 6. 360x640 @2 with 8 horses: problemasDosLugares of data-pasto is []; nothing cut or overlapped
// 7. frame cost with 8 horses (5 animated): ambMs.estabulo por60 <= 2 ms × REGUA_FATOR at 360x780@3 (method of the old
//    estabulo-baia ruler: median of 40 presented frames)
```

- [ ] **Step 2: Run them to see them fail or pass.** Run `node prototype/build.mjs && UI_SO=estabulo-metas node prototype/tools/ui-test.mjs`.
  Fix CSS and `pastoAltura` until they pass.
- [ ] **Step 3: Measure the tab switch against E1.**
  - Build E1: `git show main:prototype/dist/jogo-dev.html > "<scratchpad>/e1-dev.html"`.
  - Run alternately, twice each: `node prototype/tools/fluidez.mjs --arquivo "<scratchpad>/e1-dev.html" --rodadas 9 --json`
    and `node prototype/tools/fluidez.mjs --rodadas 9 --json`.
  - Expected: for `estabulo`, `ficha-voltar` and `perfil-voltar`, the branch median ≤ the E1 median in both pairs,
    and every value ≤ 130.
  - If not, first prove the bake came from the warm-up (a `Pasto.assa` counter during the switch). Then look at
    `assaFundo` and the marks. Do not raise a ceiling.
- [ ] **Step 4: Measure the frame and memory.**
  - The `estabulo-pasto` and `estabulo-metas` notes: per-frame JS por60, forced-raster frame ms, layer MB, with 3 and
    8 horses, at 360×780@3.
  - The `ambiente` block's Estábulo line, for comparison with E1's 0,057–0,064 ms por60.
  - Write the table (`main` vs branch for each number) into the task report.
- [ ] **Step 5: Run** `UI_SO=estabulo-metas,estabulo-vitrine,estabulo-pasto,estabulo-acoes,icones,ambiente node prototype/tools/ui-test.mjs`.
  Expected: OK.
- [ ] **Step 6: Commit** with message `fecha as metas da primeira tela do pasto e mede a troca`.

## Phase 2: checkpoint

### Task 7: STOP — Fable review + 2 opinions

No code. The executor **stops here and reports to the main session**, and does not start Task 8 until the main
session relays the owner's verdict. This is spec §10a step 2 and the visual rule in memory: study, Fable at high
effort, sources, 2 opinions.

- [ ] **Step 1: Prototype captures.** Write them to the scratchpad, never to `prototype/screens/`. Use a throwaway
  Playwright script in the scratchpad, `jogo-teste.html`, with the hooks of the ui-test.
  - 360×780@3 with 1, 3, 5 and 8 horses.
  - 360×640@2 with 5 and 8 horses.
  - 1280×800@1 with 5 horses.
  - Reduced motion, 8 horses.
  - Diária panel open with a prize, and the slot confirmation open.
  - One before/after of a swap that involves a back horse.
- [ ] **Step 2: Report to the main session:**
  - the commit range;
  - the capture paths;
  - Task 6's measurement table (E1 vs branch);
  - the open decisions below, for the Fable review and the 2 opinions.
- [ ] **Step 3: STOP.** Wait for the verdict. The review output becomes Task 8's adjustment list.

**Open decisions to put in front of the reviewers (plan decisions on spec gaps):**
- **G1.** The "Meu Estábulo" sign had nowhere to go (the stall beam left).
  - The h1 stays for the screen reader and the focus, but is visually hidden (`.sr`). That frees the 2 words that
    "Diária" and "vaga" use, keeping the worst case at 30.
- **G2.** The **ribbon** "Ativa" is drawn as an icon with no visible word. The spec says the marks add no words;
  "Ativa" is in the button's accessible name.
- **G3 (owner, 2026-12-15).** The E1 gym-insignia mural moves to the wall of the barn in the background ("Sim, mural no celeiro"): same medals per insignia won, drawn small on the barn, part of the baked scenery (bake key includes the mural, as in E1). The lantern leaves with the stall.
- **G4.** Middle and back horse sizes are integer device px per mold px.
  - The formulas: `round(4k/3)` and `max(1, round(2k/3))`.
  - The ratios: 5/8 at 360@3 (target 2/3), exactly 2/3 and 1/3 at 360@2, 3/4 and 1/4 on PC.
- **G5.** Horses beside the front may be mirrored so their heads stay clear (slot table field `espelha`).
- **G6.** Horse button names add " #N" to the spec example (duplicate names).
- **G7.** The confirmation refuses when the price changed since it opened (Review Focus 3).
- **G8.** The embedded image `telas/estabulo` (unused since E1) is not removed here.

## Phase 3: lock, guide, tests, captures

### Task 8: apply the review and lock the layout; the guide exception

**Files:**
- Modify: `prototype/src/pasto.js` (slot table), `game.js`/`game.css`, as the review asks
- Modify: `prototype/tools/pasto-test.mjs`: a lock snapshot
- Modify: `docs/arte/guia.md`. The file holds **two copies** of the guide (a known issue; E1 Task 1): write the text
  in both, after the item "Exceção E1 (2026-12-09): ícones de 16 px…" (l. ~121 and ~583).

**Interfaces:**
- Consumes: the verdict from Task 7.
- Produces: the final `Pasto.lugares` table; `PASTO_TRAVA`, a literal in `pasto-test.mjs` of `cx, base, z, espelha`
  per slot for the 3 named sizes × n 1…8.

- [ ] **Step 1: Write the failing lock test.** In `pasto-test.mjs`, assert that `Pasto.lugares` deep-equals
  `PASTO_TRAVA` for each named case. Paste the literal from the reviewed version. Run it: it fails until the
  adjustments are in.
- [ ] **Step 2: Apply each adjustment from the review.** Re-run the blocks it touches, using the lists of Tasks 3–6.
- [ ] **Step 3: Run** `node prototype/tools/pasto-test.mjs`. Expected: OK, including `PASTO_TRAVA`.
- [ ] **Step 4: Write the guide exception** (§2, both copies). Use one item marked `Exceção P1 (2026-12-10)`:
  - in the Estábulo pasture the horses appear in three sizes, and nowhere else:
    - the front one at 2 art px per mold px (the E1 stall size, 1,5× the middle one);
    - the middle ones at 2/3 of that;
    - the back ones at 1/3, baked with the scenery, lighter by palette snap, with no partial alpha;
  - each size is rounded to a whole number of device px per mold px (`Pasto.escalas`), so every horse falls on whole
    screen pixels.
- [ ] **Step 5: Run** `node prototype/build.mjs && UI_SO=estabulo-metas,estabulo-vitrine,estabulo-pasto,estabulo-acoes node prototype/tools/ui-test.mjs`.
  Expected: OK.
- [ ] **Step 6: Commit** with message `trava os lugares do pasto e escreve a exceção 1,5× no guia`.

### Task 9: the remaining regressions and the heights

**Files:**
- Test: `ui-test.mjs`: every block that still references `.montarias`, `.montaria-linha`, `#t-montarias`,
  `"Suas montarias"`, `.diaria--*` outside the panel, `.estb-mini`, `data-acao="vitrine"`, `vit-na-cena`,
  `data-estb-mini` or `canvas.retrato` on the Estábulo.
  - Check with `grep`. At plan time these were: `acabamento`, `celular`, `selo`, `selo-teto`, `build-nivel1`,
    `crescimento`, `texto`, `marcas`, `portes`, `icones`, `fluxo-saves`, `fluxo-cruzamento`, `fluxo-capturas-itens`,
    `fluxo-sem-icones`, `estabulo-acoes`, `fluidez`.
  - Also the constants `CENA_ESTABULO`/`ESTABULO_96` (l. ~247–263) and the limits that use them (`itens`,
    `acabamento`, `celular`).

**Interfaces:**
- Consumes: the final screen (Task 8).
- Produces: the suite green without lost coverage. Each removed check either gets an equivalent on the new element
  or a one-line comment saying why it no longer applies.

- [ ] **Step 1: List the failures.** Run `node prototype/build.mjs && UI_SO=<the blocks above, comma-separated> node prototype/tools/ui-test.mjs`.
  Save the output in the scratchpad.
- [ ] **Step 2: Rewrite each check.** Equivalents:
  - a list row's "Tornar ativa" absence → no `.montarias` on the Estábulo;
  - the "N/S vagas" title → `.estb-vaga-n` or `.estb-vagas`;
  - the portraits of the 8 horses in `fluidez` → 7 `.pasto-cavalo` buttons and `data-pasto.lugares.length === 8`
    on the 2nd frame after the switch;
  - the old `.estb-mini` clicks → `.pasto-cavalo`.
- [ ] **Step 3: Recalibrate the heights.**
  - Measure the Estábulo document height on E1 (`main` build) and on the branch, with `SAVE_3A` and `SAVE_3B_6`
    (Diária redeemed, 360×780 @2).
  - Write the new `CENA_ESTABULO` and `ESTABULO_96`, with a comment saying where the numbers came from.
  - The limits stay derived from them.
- [ ] **Step 4: Run** the same `UI_SO` list plus `itens,estabulo-metas,estabulo-vitrine,estabulo-pasto,ambiente`.
  Expected: OK. The `fluidez` timing passes, or the Task 6 comparison is re-run and attached.
- [ ] **Step 5: Commit** with message `reescreve as conferências antigas do Estábulo para o pasto`.

### Task 10: full run, the two captures, check.sh and memory

**Files:**
- Modify: `prototype/dist/*` (build only), `prototype/screens/final-02-estabulo.png`,
  `prototype/screens/final-22-diaria.png`, `docs/memoria/ESTADO.md`, `docs/memoria/decisoes.md`

- [ ] **Step 1: Fast checks.**
  - Run: `node prototype/build.mjs && node prototype/tools/pasto-test.mjs && node prototype/tools/moldes-test.mjs && node prototype/tools/arte-check.mjs && node prototype/tools/save-referencia.mjs --check && node prototype/tools/corrida-referencia.mjs --check && node prototype/tools/conta-referencia.mjs --check && node prototype/tools/balance.js --quick`.
  - Expected: all OK, and `git status` shows no `prototype/dist` diff after the build.
- [ ] **Step 2: Official captures, on purpose.**
  - Run `node prototype/tools/ui-test.mjs` (no `UI_SO`).
  - Keep only the captures this branch changed (E1 ruling T8-A: compare with a run of the branch base `aaf47a59`
    outside the repo). Expected: `final-02-estabulo` and `final-22-diaria`.
  - Restore every other file in `prototype/screens/` and list it in the report.
- [ ] **Step 3: Run `./scripts/check.sh`.** Expected: all 8 steps OK, with the `pasto-test` line in step 5. If only
  timing blocks fail on a loaded machine, re-run those blocks next to a `main` run, report the ratio, and do not touch
  the ceilings.
- [ ] **Step 4: Update memory.**
  - `ESTADO.md`: the Estábulo is a pasture (branch `feat/estabulo-pasto`), and the owner's manual test is pending.
  - `decisoes.md`: one line `- 2026-12-15 · **Estábulo em pasto (P1)**: …` with:
    - the 3 planes and the integer scales;
    - the swap of two horses;
    - the Diária and slot signs on the fence with confirmation;
    - the blocks removed;
    - G1–G8 as decided at the checkpoint;
    - the measured numbers (words, switch ms vs E1, por60).
- [ ] **Step 5: Commit** with message `regrava as capturas do Estábulo em pasto e a memória`.

## Self-Review

- **Spec coverage:**
  - §1/§2 goals → Tasks 3–6.
  - Antimetas:
    - slower switch → Task 6 Step 3, Task 10;
    - head covered or cut → Task 1 (d)(e)(c) and Task 3 tests 8 and 11;
    - 8 horses cluttered → Task 7 review;
    - losing purchase or Diária → Tasks 4, 5 and 9.
  - §3: guide → Tasks 2 and 8; budget → Tasks 2 and 6; determinism → Task 1 and Task 2 test 7.
  - §5: 5.1 and 5.7 → Task 3; 5.2 → Tasks 1, 3 and 8 (guide); 5.3 → Tasks 3 (minis), 4 (Diária) and 5 (list);
    5.4 → Task 4; 5.5 and 5.8 → Task 5; 5.6 is already done on `main`.
  - §6 sizes, Tab order, buttons, transition → Tasks 1 and 3.
  - §7 art → Task 2. §8 → Tasks 3 and 6. §9 → Tasks 1, 3, 4, 5, 6 and 9 (the 2 captures in 10).
  - §9a → Task 4. §10 → Global Constraints and Task 5 test 7. §10a → phase order and Task 7. §11 → Tasks 1, 3 and 8 (G4, G8).
- **Review Focus:** 1 → Task 3 test 9; 2 → Task 3 test 10; 3 → Task 5 test 8; 4 → Task 3 test 6; 5 → Task 3 test 7.
- **Names across tasks:**
  - `Pasto.lugares/distribui/troca/escalas/assa/assaFundo/cena/grade/guardados/CAIXA/CABECA/LUZ_CAVALO/VEU_FUNDO`;
  - `problemasDosLugares`, `CASOS`, `PASTO_TRAVA`;
  - `ui.pasto`, `pastoAtrib`, `pastoRotulo`, `pastoMedidas`, `pastoAltura`, `pastoPasso`, `pastoUlt`;
  - `ui.diariaAberta`, `ui.vagaConfirma`;
  - actions `pasto-cavalo`, `diaria-abrir`, `diaria-fechar`, `vaga-placa`, `vaga-cancelar`, `expandir`;
  - classes `.pasto-cavalo`, `.estb-correio`, `.estb-selo`, `.estb-vaga`, `.estb-vaga-n`, `.estb-vagas`, `.estb-painel`;
  - blocks `estabulo-pasto`, `estabulo-vitrine`, `estabulo-metas`.
- **Proportion:** about 2,5× the spec's 176 lines; the code blocks are test assertions only, and no function body is written.
