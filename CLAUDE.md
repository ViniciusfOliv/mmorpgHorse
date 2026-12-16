# CLAUDE.md — MMORPG Horse

Regras para o Claude neste repositório. Limite: 150 linhas. Material de consulta vai para `docs/` e aqui fica só o
caminho, entre crases (sem `@`, para não carregar à toa). Regras de arte: `.claude/rules/arte.md` (carrega sozinha
ao mexer nos arquivos de arte).

## 1. Projeto
- Jogo em pixel art de corrida de cavalos automática, com progressão RPG, elementos (Fogo/Água/Grama) e foco em PVP
  com apostas de moeda virtual. Plataformas: web, Google Play e Steam.
- Duas moedas: 🪙 Ouro (só se ganha jogando; é o que se aposta) e 💎 Gemas (compradas; cosméticos, VIP e vagas).
- Base web em HTML/CSS/JS puro, sem dependências, em `prototype/`. O protótipo vira o jogo, empacotado para Android;
  os módulos de regra (`sim.js`, `data.js`, `breed.js`, `gear.js`, `itens.js`, `ginasio.js`, `afk.js`, `forja.js`,
  `sala.js`, `conta.js`, `save.js`) vão para o servidor. Empacotador e servidor ainda a definir.
- Fonte da verdade: `docs/GDD.md`. Números reais: `docs/wiki.md` e `prototype/dist/wiki.html` (gerados do código pelo
  build; não editar). Medições de balanceamento: `docs/exemplos.md`. Fórmulas da simulação: topo de
  `prototype/src/sim.js`.

## 2. Fase atual: protótipo
Descobrir se a corrida automática + estratégia pré-corrida + aposta é divertida. Ainda sem servidor, contas ou
pagamento real. Cronograma, fases e checklist de lançamento: `docs/cronograma.md`.

## 3. Como trabalhar
- Responda em português do Brasil.
- O Claude conduz: escolhe e propõe o próximo passo e executa sozinho dentro da etapa aprovada (editar, testar,
  commitar no ramo da etapa). O Vinicius confirma só nos pontos de controle: plano de cada etapa, `git push`, merge
  na `main`, geração paga, mudança de regra de design ou de balanceamento, e apagar ou reescrever arquivo grande
  escrito à mão (exceção: `prototype/dist/`, que é gerado e sempre se regenera).
- Mudanças pequenas e incrementais; uma coisa de cada vez.
- Se algo for ambíguo e mudar o resultado, pergunte. Se houver padrão razoável, use-o e avise.
- Testes: durante a iteração, só os rápidos do que mudou (ex.: `sim-test`, `fx-test`, `mapa-test`, um bloco
  `UI_SO=`). No fim do ticket, `./scripts/check.sh` em segundo plano. Antes de dizer que terminou, mostre a saída do
  que rodou como prova.
- Ao final de cada tarefa, atualize a memória (seção 6).

## 4. Comandos do dia a dia
Tabela completa (referências de determinismo, conta, save, sala, fluidez, medidor): `docs/comandos.md`.

| Para quê | Comando | Tempo |
|---|---|---|
| Gerar o jogo e o wiki (`prototype/dist/`, `docs/wiki.md`) | `node prototype/build.mjs` | 1 s |
| Testes da simulação / do AFK e da forja | `node prototype/tools/sim-test.js` / `node prototype/tools/afk-test.js` | 3 s / 12 s |
| Efeitos da corrida / mapa dos ginásios | `node prototype/tools/fx-test.js` / `node prototype/tools/mapa-test.js` | 5 s / <1 s |
| Determinismo da corrida (sem `--check` regrava; só de propósito) | `node prototype/tools/corrida-referencia.mjs --check` | ~10 s |
| Balanceamento rápido / completo | `node prototype/tools/balance.js --quick` / `node prototype/tools/balance.js` | ~45 s / ~5 min |
| Interface, um bloco só (`--blocos` lista) | `UI_SO=bloco node prototype/tools/ui-test.mjs` | varia |
| Verificação completa (8 etapas; não toca nas capturas) | `./scripts/check.sh` | ~13 min |

- Mudou número de regra (status, skill, pista, peça, Poder, ginásio)? Rode também o `balance.js` completo: as metas
  M6, M9, P1, S1, A1 e as dos ginásios (G1, G2, G3, G5, G7) só contam nele.
- CI (`.github/workflows/check.yml`) roda o `check.sh` e o `balance.js` completo em cada envio para a `main` e em
  cada PR; falha se `prototype/dist/` ou `docs/wiki.md` não estiverem commitados em dia.
- Abrir o jogo: `prototype/dist/preview.html`. Produção: `prototype/dist/jogo.html` (sem DEV nem gancho de teste).
  Modo DEV: `preview.html?dev=1` ou `prototype/dist/jogo-dev.html` (save separado, gaveta "DEV").
- Capturas oficiais em `prototype/screens/` só mudam quando a interface muda de propósito.

## 5. Git
- `main` sempre funcionando. Um ramo por tarefa (`feat/...`, `fix/...`, `chore/...`); na nuvem, o ramo da sessão.
- Commits pequenos, mensagem no imperativo, em português ("adiciona inventário").
- `prototype/dist/` é versionado: sempre regenerar e commitar junto com as mudanças em `prototype/src/`.
- Nunca commitar segredos (`.env`, chaves, keystores). Ver `.gitignore`.
- Versões `MAIOR.MENOR.CORREÇÃO` + tag `vX.Y.Z`, a partir do MVP.

## 6. Memória do projeto
Na nuvem o contêiner é descartável: só sobrevive o que for commitado.
- Duas memórias. Fatos do projeto (estado, pendências, decisões, links de artefato, lições técnicas) vão para
  `docs/memoria/`. A memória automática guarda só como o Vinicius quer trabalhar e ponteiros curtos, sem diário de commits.
- Em andamento e próximos passos: `docs/memoria/ESTADO.md` (só o presente, < 100 linhas). Decisões (data · decisão · motivo):
  `docs/memoria/decisoes.md`. Consulte a parte que importa à tarefa e atualize ao final.
- Assets gerados: `docs/memoria/assets.md`. Sistemas e bugs: `docs/memoria/sistemas/<sistema>.md` e
  `docs/memoria/bugs.md`, quando houver conteúdo.

## 7. Ferramentas
Guia completo (subagentes, MCP, permissões, tokens): `docs/guia-ferramentas.md`.
- Geração paga (PixelLab, Canva, ElevenLabs) só com confirmação explícita antes; detalhes em `.claude/rules/arte.md`.
- Artefato do claude.ai (onde o Vinicius joga): publicar `prototype/dist/jogo.html`; para o DEV, publicar
  `prototype/dist/jogo-dev.html` como outro artefato (o artefato não repassa `?dev=1`).
- Skills em `.claude/skills/`: `/revisao-visual` (toda mudança visual), `/publicar-jogo` e `/fechar-ticket`.
  O `/code-review` segue o `REVIEW.md`.

## 8. Regras de design que não podem quebrar
- Ouro nunca é vendido, nem por dinheiro nem por Gemas. Vantagem paga (VIP, Gemas) só as da spec da loja, cada uma
  com teto em `data.js` e coberta por teste; item comprado com Gema nunca tem resultado sorteado (D1, 2026-11-26).
  Toda troca ou mercado novo respeita isso.
- Corrida determinística: mesma seed + configuração ⇒ mesmo resultado (servidor simula, cliente só anima). O
  `balance.js` verifica.
- Resultado nunca é calculado nem mostrado antes de pagar a entrada; a sala não se re-sorteia de graça; com páreo
  aberto, peça ou ponto que suba o Poder do cavalo ativo acima do que a sala viu não entra (o `ui-test.mjs`
  verifica). Na preparação (12 s) só troca para cavalo com Poder ≤ o da sala, e a troca não muda a sala (o páreo
  guarda o rank dos bots e os donos); no zero larga sozinha, com o jogo aberto ou não.
- Dado da Sorte e viradas de clima só pela RNG da seed (nada de `Math.random`).
- Potro só pela RNG da seed (`breed.js`); Mítico nunca nasce de cruzamento.
- Melhoria de peça e Pedra Negra do pódio só pela RNG da seed (`gear.js`); Lendário nunca à venda.
- Equipamento só vale no PVE (treino AFK): nunca entra no Poder, na sala nem na corrida do PVP ou dos ginásios.
- Reforja, linhas da peça forjada e Selo do campeão só pela RNG da seed (`gear.js`, `forja.js`, `itens.js`) e só
  depois de confirmar; o Selo só cai no 1º lugar de corrida valendo.
- Cupom de troca de skill e Manual de doma só sorteiam pela RNG da seed e só depois de confirmar (`itens.js`); a loja
  de itens só aceita Ouro; a Rédea nova nunca é vendida.
- Desafio de ginásio só é sorteado depois de pagar a entrada (Ouro), pela RNG da seed, e é gravado inteiro numa
  gravação só (`ginasio.js`); a tela só anima o que foi gravado. Revanche do líder: uma por dia em cada ginásio.
- Ginásios em sequência (Grama → Água → Fogo): cada um abre com a insígnia do anterior (`Ginasio.aberto`); fechado,
  o desafio é recusado antes de pagar.
- Bônus de insígnia é da conta e nunca entra no cálculo da corrida (offline fica como está; antes do online, passa a
  valer só no PVE, como o equipamento — D5).
- Todo sorteio novo (troca de skill, genética do potro, circuito) sai da seed.

## 9. Não faça
- Editar `prototype/dist/` à mão (também travado por regra `deny`).
- Adicionar dependências (npm etc.) sem perguntar: o protótipo é propositalmente sem deps.
- Rodar geração paga (PixelLab, ElevenLabs, Canva) sem confirmação explícita.
- Reorganizar `prototype/` na estrutura final (`src/ assets/ tests/ scripts/`) sem um plano aprovado: é um
  subprojeto próprio.
- Colar tokens ou chaves na conversa ou no código; use variáveis de ambiente.
