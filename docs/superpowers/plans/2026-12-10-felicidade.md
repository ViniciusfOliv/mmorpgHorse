# Felicidade do cavalo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Feeding a horse raises its happiness. A happy or content horse earns more XP, and a happy one more Ouro, in AFK training only.

**Architecture:**
- The rule lives in the pure module `prototype/src/afk.js`, which receives the clock as a parameter, as the AFK clock already does. The food gains live in the item data (`data.js`).
- The bonus goes into `premio()` as an optional `bonus.fel`, applied after the base reward with the insignia rounding. Live and offline both pass through `premio()`, so neither PVP nor the gyms are touched.
- The save gains two additive fields per horse, without a new `SAVE_VERSION`, following the precedent of marcas, porte and genes.

**Tech Stack:** vanilla JS (IIFE modules on `window`/`globalThis`), Node test scripts, Playwright ui-test.

**Spec:** `docs/superpowers/specs/2026-12-09-felicidade-design.md`

## Global Constraints
- Range 0–100. A new horse, a foal and a horse from an old save start at 50. Excess above 100 is lost.
- Feno +10, Cenoura +20, Maçã +40. Aveia dourada leaves happiness unchanged. The XP of each food stays as today: 200 / 500 / 1200.
- Decay is −1 every 30 min of clock time (−48 per day), minimum 0. It is computed on demand from `felicidadeMin`, a stamp in minutes. A clock moved backwards never raises the value or rolls the stamp back.
- **Feliz** (80–100): +10% XP and +5% Ouro. **Contente** (40–79): +5% XP. Below 40 there is no bonus and no penalty.
- The bonus applies **only to AFK training**, live and offline. It never touches PVP, betting, the sala, Poder, gyms, `chaveConfig` or the measured offline chance.
- Offline uses the band at the start of the period, with no integration of the decay over the period.
- Rounding follows the insignias, `conta.js` `comBonusXp`/`comBonusOuro`: `xp + Math.round(xp*b)` and `ouro + Math.floor(ouro*b + 1e-9)`. Copy the formula; do not call the insignia code. Insignias do not enter AFK (decisoes.md:380).
- Nothing is random and nothing is sold for Gemas.
- Save: `felicidade` (integer 0–100) and `felicidadeMin` (number) per horse. Missing or broken values become 50 and "now".
  - No other field changes.
  - `save-referencia.json` is re-recorded on purpose, and its only diff is the two new fields.
- Equipment, insignia and the race: `corrida-referencia --check` and `conta-referencia --check` must stay unchanged.
- Fallback already agreed with the owner: if the full balance breaks E1 with every horse Feliz, remove the +5% Ouro and keep the XP bonus.
- Build only with `node prototype/build.mjs`. No new dependency. No paid generation. Commit on `feat/felicidade`, never on main, never push.
- New art: none. The heart reuses existing pixel icons, with states done in CSS. The ≤ 30-word ceiling of the Estábulo's first screen at 360×780 still holds.

## Review Focus
1. **Clock moved backwards or stamp in the future.** No rise, and the stamp is not lost. Pinned in Task 1 ("relógio para trás").
2. **Feeding a happy horse at 95.** It ends at 100, and the message says "+5", not "+10". Pinned in Task 1 (`ganho` is the real gain) and Task 3 (message).
3. **Old save, or a value corrupted to `"abc"`, `-5`, `250` or `NaN`.** The values become 50 / now, or are clamped to 0–100. Pinned in Task 3.
4. **Offline after 3 days away.** The bonus band is the one at the start of the period, not the one at the end. Pinned in Task 2.
5. **Max-level horse.** The owner decided on 2026-12-10 that it **can eat**: `usarComida` returns `{ok:true, xp:0, fel}` instead of refusing, and `comidaUsa` skips `applyXp`, so the message reads "+10 ♥ (já no nível máximo)". This is pinned in Task 1 and Task 3.

---

### Task 1: Felicidade rule in afk.js and gains in the data

**Files:**
- Modify: `prototype/src/afk.js` (`K` and the exports; `usarComida` at ~457)
- Modify: `prototype/src/data.js:843-846` (field `fel` on feno 10, cenoura 20, maca 40; descriptions "Dá 200 de XP e +10 de felicidade a um cavalo.", etc.)
- Test: `prototype/tools/afk-test.js` (new section "felicidade")

**Interfaces:**
- Produces:
  - `AF.FEL = { inicial: 50, max: 100, passoMin: 30, feliz: 80, contente: 40 }`.
  - `AF.felAtual(cavalo, agoraMin) -> { valor:int, min:number }`. Applies the decay: `passos = floor((agoraMin - min)/30)` when `agoraMin >= min`. The new stamp is `min + passos*30`, which keeps the remainder. When `agoraMin < min`, it returns the value and stamp unchanged. Missing or invalid fields are treated as 50 and `agoraMin`.
  - `AF.felComer(cavalo, foodId, agoraMin) -> { valor, min, ganho }`. Decay first, then `+ G.ITEMS[id].fel`, clamped to 100. `ganho` is the real gain.
  - `AF.felFaixa(valor) -> 'feliz'|'contente'|'triste'`.
  - `AF.felBonus(valor) -> { xp, ouro }`: `{0.10,0.05}`, `{0.05,0}` or `{0,0}`.
  - `usarComida` keeps returning `{ ok, xp }`, now adding `fel: it.fel`.

- [ ] **Step 1: Failing tests.** In `afk-test.js`, section "felicidade", with `cav(...)` + `felicidade`/`felicidadeMin`:
  - `felAtual({felicidade:50, felicidadeMin:0}, 29)` → `{valor:50, min:0}`.
  - The same at `95` → `{valor:47, min:90}`.
  - `{felicidade:3, felicidadeMin:0}` at `600` → `{valor:0, min:600}`.
  - **relógio para trás:** `{felicidade:70, felicidadeMin:1000}` at `500` → `{valor:70, min:1000}`.
  - Missing fields at `123` → `{valor:50, min:123}`.
  - `felComer({felicidade:95, felicidadeMin:0}, 'feno', 0)` → `{valor:100, min:0, ganho:5}`.
  - Maçã from 50 at 0 → `valor 90, ganho 40`.
  - Feno from 50 after 30 min → `valor 59` (decay first).
  - `felFaixa(79) === 'contente'`, `felFaixa(80) === 'feliz'`, `felFaixa(40) === 'contente'`, `felFaixa(39) === 'triste'`.
  - `felBonus(100)` deep-equals `{xp:0.10, ouro:0.05}`; `felBonus(39)` deep-equals `{xp:0, ouro:0}`.
  - `usarComida('cenoura', cav, afk, 0)` → `{ok:true, xp:500, fel:20}`.
  - A horse at maxLevel with `'feno'` → `{ok:true, xp:0, fel:10}` (it can now eat for happiness only).
  - Aveia → `{ok:true, aveiaMin}` with no `fel`.
  - Every input is `congela`d to prove nothing is mutated.
- [ ] **Step 2:** `node prototype/tools/afk-test.js`. Expected: the new tests FAIL (`felAtual is not a function`).
- [ ] **Step 3:** Implement the functions above in `afk.js`, and `fel` in `data.js`.
- [ ] **Step 4:** `node prototype/tools/afk-test.js`. Expected: 0 failures (74 + the new ones).
- [ ] **Step 5:** Commit: "adiciona a regra da felicidade (ganho por comida e queda por tempo)".

### Task 2: Bonus in AFK training (live and offline)

**Files:**
- Modify: `prototype/src/afk.js`: `premio` (~188), `bonusDe` (~170) or a new `felDe(b)`.
- Modify: `prototype/src/game.js`: `afkBonus(uid)` (~4552); `afkAcerto` (~4592) for offline.
- Test: `prototype/tools/afk-test.js`.

**Interfaces:**
- Consumes: `AF.felAtual` and `AF.felBonus` (Task 1).
- Produces: `bonus.fel = { xp, ouro }`, optional, inside the bonus object that `premio`, `correr` and `offline` already receive.
  - Applied after the existing calculation: `out.xp = out.xp + Math.round(out.xp * fel.xp)`, on wins and losses; `out.ouro = out.ouro + Math.floor(out.ouro * fel.ouro + 1e-9)`.
  - No new RNG call, so the seed sequence is unchanged.
  - Invalid or negative values are treated as 0.

- [ ] **Step 1: Failing tests.**
  - `premio(id, true, seed, {fel:{xp:0.10, ouro:0.05}})` vs. the same without `fel`: xp is `base + Math.round(base*0.10)`, ouro is `base + floor(base*0.05+1e-9)`, and items, pedras and peças are identical.
  - Loss: xp gets +10% and ouro stays 0.
  - `fel:{xp:-1}` → same as no `fel`.
  - `offline(...)` with `fel` Feliz vs. without: total xp and ouro are the sum of the per-race premios with the bonus, and the corrida count is the same.
  - "faixa no início" (game-level, Step 3): `afkFelBonus(m, inicioMin)` uses `felAtual(m, inicioMin)`. Test the pure part: horse `{felicidade:85, felicidadeMin:0}`; at `inicioMin 0` the band is feliz; at `inicioMin + 3 days` it would be triste. The offline call receives the bonus computed at `inicioMin`.
- [ ] **Step 2:** Run afk-test. Expected: FAIL on the `fel` assertions.
- [ ] **Step 3:** Implement in `premio`. In game.js:
  - Live `afkBonus(uid)` adds `fel: AF.felBonus(AF.felAtual(m, agoraMin()).valor)`.
  - Offline in `afkAcerto` computes `fel` with `felAtual(m, <start of the period being settled>)`, using the same start `AF.offline` receives.
- [ ] **Step 4:** Run:
  - `node prototype/tools/afk-test.js`;
  - `node prototype/tools/corrida-referencia.mjs --check`;
  - `node prototype/tools/conta-referencia.mjs --check`.

  Expected: 0 failures and both references OK, with no change.
- [ ] **Step 5:** Commit: "aplica o bônus da felicidade só no treino AFK".

### Task 3: Save, new horses and feeding

**Files:**
- Modify: `prototype/src/save.js`:
  - `sanitizeMount` (~306): receives `agora`, plus the fields.
  - `instanceFromTemplate` (~121): third param `agoraMin`.
  - `novo` (~181).
  - `sanitize` (~356): pass `ctx.agoraMin(base)`.
- Modify: `prototype/src/game.js`:
  - `harasFoal` (~5551);
  - DEV creations (~1696, ~2083, ~2108);
  - the `instanceFromTemplate` wrapper (~705);
  - `comidaUsa` (~5238): apply `AF.felComer` and append to the message.
- Modify: `prototype/tools/save-referencia.json` (re-recorded).
- Test: the afk-test section "save felicidade", loading `save.js` in Node as `save-referencia.mjs` does, plus `save-referencia.mjs --check`.

**Interfaces:**
- Consumes: `AF.FEL`, `AF.felComer`.
- Produces: every horse in the saneado state has `felicidade` (integer 0–100) and `felicidadeMin` (finite number).

- [ ] **Step 1: Failing tests** (sanear with a fixed `agoraMin`):
  - A horse without fields → `50` / `agora`.
  - `felicidade: "abc" | NaN` → 50.
  - `-5` → 0; `250` → 100; `72.6` → 72 (floor, as `num`).
  - `felicidadeMin: "x" | Infinity` → `agora`.
  - A valid `felicidadeMin` greater than `agora` is kept (clock moved backwards).
  - The other fields of the horse are deep-equal to the sanitize result before this change. Compare against `save-referencia.json` before re-recording.
  - `novo(...)` gives 50 and `agora`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - In `comidaUsa`, in the same branch that applies the XP: `var f = AF.felComer(m, id, agoraMin()); m.felicidade = f.valor; m.felicidadeMin = f.min;`.
  - Message: `m.name + ' ganhou ' + fmt(xp) + ' de XP e +' + f.ganho + ' ♥'`. If `f.ganho === 0`, show `' (felicidade já no máximo)'`. At max level (`r.xp === 0`), skip `applyXp` and the XP text: `m.name + ' ganhou +' + f.ganho + ' ♥ (já no nível máximo)'`.
  - All of it goes inside the same `gravaGasto`, so a failed write rolls everything back (FALHA_SALVAR is still shown).
- [ ] **Step 4:** Run `node prototype/build.mjs`, then `node prototype/tools/save-referencia.mjs`, then `git diff prototype/tools/save-referencia.json`. Expected: only lines with `felicidade`/`felicidadeMin`. Run `--check` → OK. Run afk-test → 0 failures.
- [ ] **Step 5:** Commit: "grava a felicidade no save e no Alimentar".

### Task 4: Heart on the Estábulo card

**Files:**
- Modify: `prototype/src/game.js`:
  - `estbCartaoHtml` (~2994, meta row ~3009);
  - the food buttons in `estbComidaHtml` (~3064) and `mochilaAfkHtml` (~5264);
  - `vitAnuncioTxt` (~3073);
  - action `estb-fel`.
- Modify: `prototype/src/game.css` (`.estb-fel` and three states).
- Test: `prototype/tools/ui-test.mjs` (Estábulo blocks).

**Interfaces:**
- Consumes: `AF.felAtual`, `AF.felFaixa`, `AF.felBonus`.
- Produces: `<button class="estb-fel" data-act="estb-fel" data-fel="feliz|contente|triste" aria-label="Felicidade: Contente, 62 de 100">`.
  - The heart is the pixel icon already used in Cruzar. Its states are CSS only: full red, half, and grey.
  - Tapping shows the notice in the Estábulo's existing notice slot: "Contente · 62/100 · +5% de XP no treino". The other bands read "Feliz · … · +10% de XP e +5% de Ouro no treino" and "Triste · … · alimente para ganhar bônus".
  - The food buttons show "+10 ♥" / "+20 ♥" / "+40 ♥" next to the quantity.
  - `vitAnuncioTxt` gains ", feliz" / ", contente" / ", triste".

- [ ] **Step 1: Failing ui-test assertions** in the existing Estábulo block:
  - The heart exists, at least 44×44 px.
  - `data-fel` matches the save. Inject 85 / 50 / 10 via `__galope` or a prepared save → feliz / contente / triste.
  - The aria-label carries the number.
  - Tapping shows the text above.
  - Food buttons show "+10 ♥".
  - The word count at 360×780 is still ≤ 30.
  - The `icones` rule passes.
- [ ] **Step 2:** Run only the Estábulo blocks, with the ui-test block filter. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Rerun the blocks. Expected: PASS.
- [ ] **Step 5:** Commit: "mostra a felicidade no cartão do Estábulo".

### Task 5: Balance, docs and final verification

**Files:**
- Modify: `prototype/tools/balance.js`: E1 at ~1535 and ~1569 multiplies `(1 + ouroMax)` by `(1 + 0.05)` (every horse Feliz). Read the 0.05 from `AF.felBonus(100).ouro`, not a literal.
- Modify:
  - `docs/GDD.md`: §8.3a Treino AFK and §6 Estábulo;
  - `docs/memoria/decisoes.md`;
  - `docs/memoria/ESTADO.md`.
- The wiki is regenerated by the build (do not edit `docs/wiki.md` or `dist` by hand).

- [ ] **Step 1:** Run `node prototype/tools/balance.js`. Expected: "Todas as … metas passaram".
  - If E1 fails: remove the +5% Ouro by setting `felBonus` Feliz to `{xp:0.10, ouro:0}`, update the tests in Tasks 1–2 and the Task 4 text, record a `Ruling:` line, and rerun.
- [ ] **Step 2:** Docs:
  - GDD: rule, ranges, AFK only, offline band at the start.
  - decisoes: the line with the numbers, the E1 result, the max-level case, and the insignia-style rounding.
  - ESTADO: done and what is left (the Rancho face is stage 2).
- [ ] **Step 3:** Run `node prototype/build.mjs`, then `./scripts/check.sh`. Expected: everything passes. Timing blocks (largada-aquecida, fluidez) that fail only under machine load: rerun once and report next to main.
- [ ] **Step 4:** Commit: "fecha a felicidade: balanço, GDD e memória".
