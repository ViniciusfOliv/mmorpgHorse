# Comandos do protótipo

Tabela completa, separada do `CLAUDE.md` (lá ficam só os do dia a dia). Todos rodam na raiz do repositório.

| Para quê | Comando | Tempo |
|---|---|---|
| Gerar o jogo e o wiki (`prototype/dist/`, `docs/wiki.md`) | `node prototype/build.mjs` | 1 s |
| Testes unitários da simulação | `node prototype/tools/sim-test.js` | 3 s |
| Testes do treino AFK e da forja | `node prototype/tools/afk-test.js` | 12 s |
| Testes dos efeitos da corrida (dados, skills, clima, vento, curvas, ambiente) e do desenho do mapa dos ginásios | `node prototype/tools/fx-test.js` / `node prototype/tools/mapa-test.js` | 5 s / <1 s |
| Testes dos moldes de cavalo (PNGs e âncoras gerados) | `node prototype/tools/moldes-test.mjs` | <1 s |
| Sala (pareamento, `sala.js`): testes em Node / as 200 salas do jogo no navegador contra `sala-referencia.json` | `node prototype/tools/sala-test.mjs` / `node prototype/tools/sala-referencia.mjs --check` | 2 s / 5 s |
| Determinismo da corrida (T12): 48 corridas e os 15 desafios de ginásio no Node e no navegador contra `corrida-referencia.json` (sem `--check` regrava; só de propósito, quando o motor ou um número de regra muda) | `node prototype/tools/corrida-referencia.mjs --check` | ~10 s |
| Liquidação do fim da corrida (T14, `conta.js`): 400 liquidações no jogo e no Node contra `conta-referencia.json` (gravada com o jogo de antes; regravar só de propósito) | `node prototype/tools/conta-referencia.mjs --check` | ~15 s |
| Saneamento e migração do save (T16, `save.js`): 1.424 saves (v1 a v10, lixo e campos estragados, jogo normal e DEV) no jogo e no Node contra `save-referencia.json` (gravada com o jogo de antes; regravar só de propósito) | `node prototype/tools/save-referencia.mjs --check` | ~10 s |
| Wiki: regerar (`--check` só confere) / testar (determinismo, cobertura, navegador) | `node prototype/tools/wiki.mjs` / `node prototype/tools/wiki-test.mjs` | <1 s / 2 s |
| Balanceamento rápido (falha se meta quebrar) | `node prototype/tools/balance.js --quick` | ~45 s |
| Balanceamento completo / corrida de exemplo | `node prototype/tools/balance.js [--exemplo]` | ~5 min |
| Fluidez: ms de CPU (trace) e de parede de cada troca de tela, sem freio de CPU (`--teto N` confere a CPU, `--arquivo X.html`, `--freio 4` para a parede de um celular simples; com freio, a CPU só vale no Windows) / interface em paralelo (o que o `check.sh` usa; não grava capturas; `UI_JOBS=N` processos por vez, padrão metade das CPUs lógicas, de 1 a 8) | `node prototype/tools/fluidez.mjs` / `node prototype/tools/ui-test-paralelo.mjs` | ~1,5 min / ~18 min |
| Medidor da entrada do jogo (palavras, ⓘ, botões principais à vista e contraste de cada tela da jornada do novato, e os dois sustos da sala e do treino; save vazio; grava `<rotulo>.json` e as capturas na pasta de saída, nunca no repositório) | `node prototype/tools/medir-entrada.mjs prototype/dist <pasta-de-saida> [rotulo]` | ~2 min |
| Medidor do aparelho (T17): cópia do `jogo.html` com um painel de 1ª tela e quadros por segundo de cada corrida, gravada fora do `dist/` (publicar como artefato à parte; o progresso entra pelo código do T7) | `node prototype/tools/medicao-aparelho.mjs [--saida X.html]` | <1 s |
| Teste de interface num processo só + capturas em `prototype/screens/` (`UI_SO=bloco` roda só esses e regrava só as capturas deles; `--blocos` lista) | `node prototype/tools/ui-test.mjs` | ~20 min |
| Verificação completa (8 etapas: build, simulação, efeitos, dist, moldes, wiki, balanço, UI; não toca nas capturas) | `./scripts/check.sh` | ~18 min |
| Playwright dos testes, uma vez por máquina (versão fixa só das ferramentas; o jogo não tem dependências) | `npm ci --prefix prototype/tools` | ~5 s |

## Variáveis do teste de interface

- `UI_SO=a,b`: o `ui-test.mjs` roda só esses blocos. Sem `SHOTS_DIR`, regrava em `prototype/screens/` só as capturas
  oficiais deles (um guarda recusa qualquer outra e acusa; as regravadas saem nas notas, `capturasOficiais`).
- `SHOTS_DIR=pasta`: as capturas vão para lá, nunca para `prototype/screens/` (o `check.sh` e o paralelo usam).
- `UI_JOBS=N`: processos ao mesmo tempo na fase paralela do `ui-test-paralelo.mjs`. Padrão: metade das CPUs lógicas,
  de 1 a 8 (6 numa máquina de 12). O CI fixa 4 no `check.yml`.
- `UI_REGUA_FATOR=2`: réguas de tempo e de custo em dobro. Só o CI usa.
- `UI_FASE2_ESPERA=arquivo`: a fase em série do paralelo só começa quando o arquivo existir. O `check.sh` usa para rodar
  as etapas 2 a 7 durante a fase paralela e deixar a máquina livre para a fase em série.
- `UI_ENGASGO_INIT='window.__GALOPE_SEM_AQUECER = true'` com `UI_SO=largada-engasgo`: prova que o bloco do engasgo
  pega a volta do engasgo (sem o aquecimento, a mediana passa de 600 ms de CPU contra o teto de 200).
- `UI_FLUIDEZ_INIT='script'` com `UI_SO=fluidez`: um script posto em cada página do bloco `fluidez` antes da carga, só
  para provar que o teto em CPU pega uma troca lenta. Exemplo (gasta CPU no toque na aba Estábulo; a troca vai de ~29
  para ~100 ms de CPU, contra o teto de 58):
  `UI_FLUIDEZ_INIT='document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-acao=aba][data-id=estabulo]")) { let x = 0; for (let i = 0; i < 3e7; i++) x += Math.sqrt(i); window.__gasto = x } }, true)' UI_SO=fluidez node prototype/tools/ui-test.mjs`

## CI: o motivo da falha sem login

O log de um run do GitHub Actions só abre com login. Quando o `check.sh` ou o `balance.js` falha no CI, o passo
"Motivo da falha (anotação)" roda `scripts/anota-falha.sh` sobre a saída gravada e publica uma anotação `::error::`
com a etapa (título) e o trecho do último `PROBLEMAS:` (ou as últimas 40 linhas). Ela aparece no resumo do run e na
API pública, sem login:
`curl -s https://api.github.com/repos/DONO/REPO/check-runs/ID/annotations` (o ID do job sai de
`https://api.github.com/repos/DONO/REPO/actions/runs/RUN/jobs`). Conferir o formato aqui:
`scripts/anota-falha.sh arquivo-de-log [nome]`.

## Tempos do `check.sh` (máquina local, Ryzen 5 5600G, 12 CPUs lógicas)

- 2026-12-18, antes: 1.315 s (~22 min). Interface 1.123 s: fase paralela 508 s com 4 por vez e fase em série 614 s,
  depois das etapas 1 a 7 (192 s).
- 2026-12-18, depois: 1.055 s (~18 min). A interface começa depois do build e corre junto com as etapas 2 a 7; fase
  paralela 433 s com 6 por vez, fase em série 619 s (13 blocos, com o `largada-engasgo` novo).
- O que segura o tempo agora: a fase em série (~10 min, 13 blocos que medem tempo) e o bloco `ginasio` (290 a 390 s
  sozinho, o caminho crítico da fase paralela).

## Quando rodar o quê

- Mudou número de regra (status, skill, pista, peça, Poder, ginásio)? Rode também o `balance.js` completo: as metas
  M6, M9, P1, S1 e A1 só contam nele (no `--quick`, que o `check.sh` usa, são só informação), e as dos ginásios G1,
  G2, G3, G5 e G7 só rodam nele.
- CI: `.github/workflows/check.yml` roda o `check.sh` e o `balance.js` completo em cada envio para a `main` e em cada
  PR (Linux); também falha se `prototype/dist/` ou `docs/wiki.md` não estiverem commitados em dia.
- Capturas oficiais em `prototype/screens/` só mudam quando a interface muda de propósito (rodar `ui-test.mjs` direto
  e commitar as imagens).

## Abrir o jogo

- Local: `prototype/dist/preview.html` no navegador. O `prototype/dist/jogo.html` é o build de produção: sai sem modo
  DEV e sem gancho de teste (o build falha se sobrar algum).
- Modo DEV: `preview.html?dev=1` ou o build de teste `prototype/dist/jogo-dev.html` (liga sozinho, sem query); save
  separado (`galope-elemental:dev`) e gaveta "DEV" para montar cavalo, itens e condições da corrida.
- Artefato do claude.ai (onde o Vinicius joga): publicar `prototype/dist/jogo.html`; para o modo DEV, publicar
  `prototype/dist/jogo-dev.html` como outro artefato (o artefato não repassa `?dev=1`).
