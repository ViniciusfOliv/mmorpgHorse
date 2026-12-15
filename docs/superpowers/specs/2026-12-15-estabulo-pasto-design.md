# Estábulo em pasto (P1): design

Status: draft, waiting for the builder check and the owner's approval.
Date: 2026-12-15.
Previous mockup: `research_notes/Interface fazenda e estábulo/exemplos-3/index.html`, variant P1. This is outside the repo, next to `mmorpgHorse/`.
Base design: `docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md`.

## 1. Why
The approved Estábulo E1, now in `main`, shows one horse inside a closed stall, with mini portraits on the left and two blocks below the screen: the Diária line and the "Suas montarias" list with "Expandir estábulo".

The owner (Vinicius) wants the screen to feel like a place where **all of his horses live together**:
- an open pasture, not a cramped one;
- each horse shown whole;
- the selected horse in front, the others behind it.

He also wants to drop the lower blocks ("não precisamos mais da parte de baixo").

He saw P1 (meadow with the barn in the background) and P2 (open field) and chose **P1** on 2026-12-10. He also said the current phone version "está boa também", so the stall is not a defect. P1 is a deliberate change of direction.

## 2. Goals, non-goals, anti-goals
**Goals**
- The Estábulo scene becomes the P1 pasture with **all** the player's horses (2 to 5 slots; old saves up to 8).
- The selected horse stands in front, whole. The others stand behind it in depth. Tapping a horse in the pasture selects it.
- The screen has no lower blocks. The Diária and slot buying move into the scene as signs.
- The Estábulo's first screen keeps the E1 rules: ≤ 30 words at 360×780, nothing behind the tab bar, targets ≥ 44 px, contrast as in E1.

**Non-goals**
- Changing the card, the 5 actions, "Preparar para a corrida" or the happiness face and bar. They stay exactly as they are in `main`.
- Changing any gameplay rule or price. The slot keeps the price `stableSlotPrices` and the limit `stableSlotsMax` from `data.js`.
- The Rancho (A4), which is stage 2. Its horses at the fence stay separate from the pasture.
- New paid art. Everything is drawn by code, like the stall (`baia.js`), unless the owner approves a budget later.

**Anti-goals** (failure even if it "works")
- The switch to the Estábulo gets slower than today. It is already about 2× main: 98 vs 50 ms with the machine idle, over the 130 ms ceiling under load.
- Horses overlapping each other's heads, or cropped by the edges.
- A busy, cluttered scene with 8 horses.
- Losing a way to buy a slot or to collect the Diária.

## 3. Constraints
- **Art guide `docs/arte/guia.md`:** RESURRECT64 palette, the grid, and the E1 exceptions already approved (fine grid for static scenery, one soft light layer, coloured outlines, icons at 2×).
  - **New exception, approved by the owner on 2026-12-10:** the horse in front is drawn at **1.5×** the normal sprite. It goes into the guide as an exception, written like the others.
- **Visual rule:** this change goes through study, a review by Fable at high effort, sources and 2 opinions before the final proposal. Fable is back on 2026-12-16.
- **Frame budget:** the existing guide §9 limits apply, the same ones `baia.js` meets: memory ≤ 16 MB per screen, JS ≤ 2 ms per frame.
  - The fluidez ceiling for the Estábulo switch (`TETO_FLUIDEZ.estabulo`) stays as it is.
  - Target: the switch at most as slow as today's E1, preferably faster.
- **Determinism:** nothing about the pasture changes save, race or seed. The positions of the horses in the pasture are a pure function of the order of `state.mounts` and the selected horse, with no randomness.
- Build only with `node prototype/build.mjs`; no dependencies; commit on a `feat/...` branch.

## 4. Approaches considered
| | What | Trade-off | Decision |
|---|---|---|---|
| P1 | Meadow with a low fence, the barn small in the background, hills and trees | Still reads as "your stable"; loses the lantern's warm light | **chosen** |
| P2 | Open field with a pond and an ipê tree, no building | The airiest and cheapest, but turns into scenery | discarded |
| Keep E1 | The current stall | Already approved and in `main`; shows one horse at a time | stays until P1 ships |

## 5. What the owner decided (2026-12-10)
1. **Pasture P1.** The selected horse stands in front, whole, with a gold ring on the grass and the name plate on a stake. The others stand behind it in depth.
2. **Front horse at 1.5×.** This is a guide exception.
3. **Removed:** the "Recompensa…" line (`diariaCartaoHtml`) and the "Suas montarias" block (`montariasHtml`) with "Expandir estábulo".
4. **Diária:** a small sign or mailbox on the pasture fence. It shows a badge when there is a reward to collect, and tapping it opens the Diária. It stays there until the Rancho exists.
5. **Buying a slot:** a "+ vaga · 2.000" sign on the fence, with the real price from `precoVaga()`. It appears only when a slot can still be bought. Tapping it runs the existing `expandir` action, same rules, notices and confirmation.
6. **Order:** felicidade first (done, in `main` as `aaf47a59`), then the pasture.

## 6. How it looks
**Phone (360×780), with the scene on top:** the same areas as E1. Scene on top, card + actions + green button below, and everything above the tab bar.
```
[logo]              [pedras] [ouro] [capacete]
  céu · serra · nuvens
  ── celeiro pequeno no morro ──      [Diária ✉ •]
  ═══ cerca baixa ══════ [+ vaga · 2.000] ═══
     🐴(meio)        🐴(meio)
        🐎  (frente, 1,5×, anel dourado)   [BRASA]
[ cartão de madeira: nome, sexo, Ativa, estrelas, Nv, elemento, raridade, rosto+barra, Poder, 6 status ]
[ Treinar ][ Pontos ][ Cruzar ][ Equipar ][ Alimentar ]
[        Preparar para a corrida        ]
[ abas ]
```
**PC (1280×800):** the scene in the centre and the card on the right, as in E1.

**Depth.** There are three planes. The bottom row is drawn as an inline numbered list so the "front" and "middle" labels read correctly; their sizes come from the mockup.
- **Front:** the selected horse at 1.5×, animated.
- **Middle:** 1×, animated with little motion (idle).
- **Back:** 0.5×, drawn still as part of the scenery, lightened by snapping to the palette, with no partial alpha.

The order and the slots in each plane are fixed by the horse's index in `state.mounts`, skipping the selected one. With 2–3 horses everyone sits in front or middle; the back plane is used only when needed.

**Selection.** Tapping a horse in the pasture selects it, the same as the mini portraits do today. It moves to the front, and the card, placa and `vitAnuncioTxt` change. Keyboard and screen-reader users get an equivalent: a hidden list of horses, or buttons with the same names over the scene, in the same order. This replaces the mini portraits and their hint.

**Removed:** the left column of mini portraits (`estb-mini`, `drawEstbMini`), the Diária card and the "Suas montarias" block. "Tornar ativa" stays on the card.

## 7. Art
- **Scenery:** drawn by code in the style of `baia.js`, with layers baked once per size (sky, hills, barn, fence, grass) and painted per frame.
  - Reuse what fits from `baia.js`: the bake per size, the soft light, the life (clouds, birds).
  - The stall itself goes. Whether `baia.js` becomes `pasto.js` or the stall stays as a separate module is left to the builder (§11).
- **Region:** the hills come from the Cerrado region layers that the stall already uses (`baiaRegiao`).
- **Horses:** the game's own sprites (`SP.drawHorse` with their real coats, `comVisuais`), not the recoloured placeholders from the mockup.
- **New exception (1.5×):** the front horse lands on whole device pixels. The builder chooses how, e.g. drawing it at grade `k*3/2` when `k` is even, or rounding to the nearest integer grade. The guide records the rule.
- **Signs:** Diária (a mailbox with a badge) and "+ vaga" (a wooden sign) are drawn by code in the palette, with HTML text over them for readability and touch, like the E1 letreiro.

## 8. Performance
- Back-plane horses are baked into the static layer and redrawn only when the list of horses or the selected horse changes.
- At most 1 front horse and up to 4 middle horses are animated per frame.
- The bake must not land inside the measured tab switch, the same lesson as E1 (warm-up step, `baiaPasso`).
- Measure with `fluidez.mjs` and the ui-test rulers already used for the stall: per-frame cost, memory, and the switch at CPU 4×. Report next to main and next to E1.

## 9. Tests (minimum)
- Pure layout function (positions per plane for 1–8 horses):
  - no front-horse head overlaps;
  - every horse is fully inside the scene at 360×780@3, 360×640@2 and 1280×800;
  - the result is deterministic.
- ui-test, Estábulo:
  - tapping a horse in the pasture selects it;
  - the hidden list or buttons work by keyboard;
  - the Diária sign has a badge only when `IT.diariaEstado(...).pode`, and the Diária opens;
  - "+ vaga" appears only when `precoVaga() != null` and runs `expandir`;
  - ≤ 30 words; nothing behind the bar; the `icones` rule and contrast pass.
- Regressions:
  - the old Estábulo ui-test assertions that relied on the mini portraits, the Diária card and "Suas montarias" are rewritten, with no coverage lost: Diária collection, slot purchase and the reservation notice;
  - official captures `final-02-estabulo` and `final-22-diaria` are re-recorded on purpose.

## 10. Minor calls I made (owner, please check)
- **The mini portraits go.** The pasture does their job.
- **The Diária is a mailbox on the right side of the fence**, as in the Rancho A4 design ("caixa de correio Diária"), so both scenes match.
- **Tapping the Diária** opens the same content as today's large card, as a panel over the card area. It closes by tapping outside it or with Esc.
- **"+ vaga" on a full stable:** with 5/5, or legacy 6–8, the sign doesn't appear. The rule ("Expandir" doesn't show when it can't buy) is the same as today.
- **Phone with 6–8 horses:** the sky gets shorter, as in the mockup.

## 11. Left to the builder
- Whether `baia.js` becomes `pasto.js` or the two coexist. If the stall goes, decide about its tests, and about the embedded image `telas/estabulo`, which E1 already flagged as unused.
- The exact positions and spacing of each plane, within §9.
- How to land the 1.5× horse on whole pixels.
