# Refino de Correr, sala e resultado, proposta B "Cartão do páreo" — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** esperando o sim do Vinicius. Ele escolheu a proposta em 2026-12-28 ("B, Cartão do páreo", pela sessão de coordenação).
As decisões abaixo entram como recomendadas e precisam da confirmação dele junto com o plano. Nenhuma é mudança de regra: R1, R2 e
R3 ficam como estão. Nada foi implementado.

## Decisões assumidas (uma por linha; ★ = muda o uso)

- C1 · Proposta B, "Cartão do páreo". **Decidido pelo Vinicius.**
- C2 · Duas entregas: 1ª a sala e a aba Correr; 2ª o resultado e o PC.
- ★ C3 · Cada entrada mostra o teto do prêmio **da faixa de salas do jogador**: "1º leva até 315" nas salas 1 a 10, "até 432" depois (entrada 100). Mudou depois dos revisores: "até 432" para o novato era isca.
- ★ C4 · Botão "Trocar" na aba Correr abre os seus cavalos ali mesmo (só sem sala aberta; usa o "tornar ativa" do Estábulo).
- C5 · Na sala, a troca de cavalo abre uma gaveta com o Poder, o clima para cada cavalo e o motivo de quem não entra.
- C6 · Barra de Poder na lista de rivais, com o número ao lado. O mais forte da sala com a barra cheia, o mais fraco com metade.
- C7 · A raridade sai da linha do rival. O dono e o nível ficam.
- C8 · Tocar no rival não abre nada.
- C9 · Os três avisos do novato vão para "Como funciona ›", que passa a aparecer para todos.
- C10 · Resultado: o Ouro líquido grande e o recibo pequeno. Na derrota o "−100" fica grande, na cor de perda.
- C11 · Sem prêmio, o palco continua abrindo no pódio dos outros.
- C12 · Chegada e momentos: gaveta com duas abas no celular e coluna ao lado no PC.
- ★ C13 · O segundo botão do resultado vira "Voltar para Correr", **embaixo** do "Correr de novo" e não ao lado. Mudou depois dos revisores: lado a lado, um toque errado compromete a entrada.
- C14 · O número do páreo sai da 1ª tela da sala e fica na gaveta da pista.
- C15 · PC em duas colunas.
- C16 · Opiniões de fora: feitas com dois revisores; o Gemini ficou de fora.
- ★ C17 (nova) · Frase de compromisso na aba Correr, para todos: "Ao procurar, a sala abre e larga em 12 s. A entrada (100) sai na largada e não dá para desistir." O botão continua "Procurar corrida".
- ★ C18 (nova) · O botão de sair da sala diz "‹ Sair · larga e cobra" (hoje "Sair sem cancelar").
- ★ C19 (nova) · Na sala, "Trocar" fica dentro da sua linha na lista (some o bloco "Sua estratégia").
- C20 (nova) · Com 7 ou 8 corredores a lista fica baixa (linha de 34 px): a sala cabe sem rolar a 360×640.
- ★ C21 (nova) · O mapa do traçado sai da 1ª tela da sala no celular e vai para a gaveta da pista; o ladrilho Pista mostra a miniatura do traçado como atalho. No PC o mapa fica aberto.
- C22 (nova) · "Correr de novo" diz "entrada 100 · larga em 12 s".
- R1, R2, R3 · Sem mudança de regra: o relógio começa quando a sala abre, dura 12 s e a entrada é escolhida antes da sala.

**Goal:** a sala passa a caber numa tela e a se ler em poucos segundos: três ladrilhos (clima, pista, prêmio), a lista de quem corre e
a barra fixa com o relógio. A aba Correr vira duas escolhas com nome ("Quem corre", "Quanto vale"). O resultado vira um placar.
Nenhuma regra, número, sorteio, prazo ou campo do save muda.

**Architecture:**
- **Entrega 1, a sala e a aba Correr (Tarefas 1 a 8). Entrega 2, o resultado e o PC (Tarefas 9 a 14).** Cada entrega tem ramo,
  revisão visual, `check.sh` e parada própria, e pode ir ao ar sem a outra.
- As ações que pagam, sorteiam ou gravam **não mudam**: `procurar`, `treino`, `largar`, `denovo`, `voltar`, `tier`, `ativar`,
  `prep-trocar`, `resultado-pontos`; nem `startLobby`, `openLobby`, `prepCompleta`, `prepTick`, `prepVence`, `prepTrocar`, `largar`,
  `Conta.liquidar`. Muda o HTML de `renderCorrer`, `renderLargada` e `renderResultado` e o estado de interface (`ui.gaveta`), que
  não é gravado. Os nomes de ação de hoje (`data-acao`, `data-id`) ficam.
- Nenhum módulo de regra é tocado (`data.js`, `sala.js`, `sim.js`, `conta.js`, `save.js`). A conta do teto do prêmio é de
  interface e fica no `game.js`: lê `Sala.faixaDaSala`, `ECONOMY.payoutSplitFor`, `ECONOMY.houseFee` e `Conta.comBonusOuro`.
- Reaproveita `gavetaHtml` (folha no celular, fixa ou embutida no PC), `ui.gaveta`, `colunaFixa()`, `indisponivel(motivo)`,
  `focusAction`, `rerenderKeepScroll`, `drawProfileCanvas`, `conditionChips`, `climaHints`, `salaEstado()`.

**Tech Stack:** HTML/CSS/JS sem dependências, Playwright (`ui-test.mjs`, `medir-entrada.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-28-correr-sala-estudo.md` (§2, §4 "Comum às três", §4 B, §6, §7).
**Prévia (referência visual e de texto):** `docs/superpowers/specs/anexos/2026-12-28-correr-sala-previa/`, proposta B: `previa.js`
(`B.correr`, `B.sala`, `B.resultado`, `ladrilhos`, `linhaRival`, `placar`, `gaveta`) e `previa.css`. Onde o plano não fixa texto ou
medida, vale a prévia. **Diferenças:** a prévia não desenha o treino, o estado sem Ouro, a sala vista de fora nem a skill nova no
resultado; nesses casos vale o texto de hoje. Na prévia a barra de Poder usa uma escala de exemplo; vale a da Tarefa 4.

## O que muda para o jogador

1. **Entrega 1:** na aba Correr ele escolhe o cavalo ("Trocar", sem ir ao Estábulo) e a entrada, vendo quanto o 1º pode levar e
   lendo, em uma frase, que a sala larga em 12 s e não dá para desistir. Na sala, três ladrilhos respondem "o clima é bom para mim?",
   "que pista é?" e "quanto vale?"; a lista mostra os rivais com o Poder desenhado; "Trocar" está na linha dele. Nada rola.
2. **Entrega 2:** o resultado abre com o lugar e o Ouro líquido grandes; "Correr de novo" cabe na 1ª tela; chegada e momentos ficam
   a um toque. No PC, sala e resultado usam duas colunas.

## Decisões (para o Vinicius confirmar com o plano)

| | O que o plano faz | Se ele preferir o outro |
|---|---|---|
| **C1** | **Proposta B. Decidido.** | — |
| **C2** | Duas entregas, a sala e a aba Correr primeiro. | Uma só: as Tarefas 8 e 14 viram uma. |
| **C3 ★** | Teto da faixa de salas do jogador ("até 315" nas salas 1 a 10; "até 432" depois). | Faixa "de 252 a 432": troca o texto na Tarefa 1. Sem prêmio na entrada, como hoje: a Tarefa 1 perde um passo. |
| **C4 ★** | "Trocar" na aba Correr, em gaveta. | Só pelo Estábulo, como hoje: a Tarefa 2 não é feita. |
| **C5** | Troca na sala em gaveta, com o clima de cada cavalo. | Botões na tela, como hoje: a Tarefa 5 vira só a mudança de lugar. |
| **C6** | Barra de Poder (cheia = o mais forte da sala; metade = o mais fraco) com o número. | Diferença em número para o seu cavalo ("−43"), como pediu o revisor A: troca um passo da Tarefa 4. Só o número, como hoje: idem. |
| **C7** | A raridade sai da linha do rival. | Fica: a linha volta a ter mais um ícone (Tarefa 4). |
| **C8** | Tocar no rival não abre nada. | Gaveta com o cavalo dele: tarefa nova, fora deste plano. |
| **C9** | Avisos do novato atrás de "Como funciona ›" (a frase de compromisso fica à vista). | Sempre à vista para o novato, como hoje: a Tarefa 1 mantém `tresAvisosHtml` na tela. |
| **C10** | Líquido grande, recibo pequeno; "−100" na cor de perda. | Derrota em tom neutro (revisor A): uma linha de CSS na Tarefa 9. |
| **C11** | Sem prêmio, o palco abre no pódio. | Abre na foto (revisor B): troca `abaDoPalco`, sem mexer em regra; um passo a mais na Tarefa 9. |
| **C12** | Chegada e momentos em gaveta (celular) e coluna (PC). | Dobras na página: é a proposta A. |
| **C13 ★** | "Voltar para Correr", embaixo do "Correr de novo". | Link "‹ Correr" no topo (revisor A), ou lado a lado como na 1ª prévia: só o HTML da Tarefa 9. "Sair" para o Rancho: troca o destino. |
| **C14** | Nº do páreo na gaveta da pista. | Na placa, como hoje: custa uns 40 px na sala. |
| **C15** | PC em duas colunas. | Coluna de 520 px, como hoje: as Tarefas 12 e 13 não são feitas. |
| **C17 ★** | Frase de compromisso para todos; o botão continua "Procurar corrida". | Botão "Entrar na corrida · 100" (revisor B): troca o rótulo e dezenas de seletores do `ui-test`; tarefa a mais. |
| **C18 ★** | "‹ Sair · larga e cobra". | "‹ Sair · a sala continua" (1ª prévia) ou "Sair sem cancelar" (hoje): só o texto. |
| **C19 ★** | "Trocar" dentro da sua linha. | Botão "Trocar de cavalo" embaixo da lista: a sala de 8 volta a rolar 54 px a 360×640. |
| **C20** | Lista baixa com 7 ou 8 corredores. | Linha de 44 px sempre: rola 54 px a 360×640 com 8. |
| **C21 ★** | Mapa na gaveta da pista no celular, com a miniatura do traçado no ladrilho; aberto no PC. | Mapa sempre à vista: a sala volta a rolar (uns 190 px a mais) e a troca de cavalo sai da 1ª tela. |
| **C22** | "Correr de novo" com "entrada 100 · larga em 12 s". | "entrada 100, paga na largada" (1ª prévia): só o texto. |

## Sala com 8 corredores (medido na prévia, proposta B)

| Aparelho | Como estava na prévia escolhida | Com "Trocar" na linha (C19) | Com C19 e a lista baixa (C20) |
|---|---|---|---|
| 360×640 | rola 102 px | rola 54 px | **não rola** (488 de 488 px) |
| 360×780 e PC | não rola | não rola | não rola |

Sobra zero a 360×640: a Tarefa 4 testa esse caso no jogo e aceita rolagem de até 8 px, com a barra fixa sempre à vista.

## O mapa do traçado (avaliação pedida)

Cabe um atalho visível, e ele está na prévia: o ícone do ladrilho **Pista** vira a miniatura do traçado (72×20 px), desenhada pelo
mesmo `drawProfileCanvas` sem a legenda; tocar no ladrilho abre a gaveta com o mapa inteiro, a distância, o piso, o traçado em
porcentagens e as dicas. Não pede arte nova. Os dois revisores chegaram à mesma saída sem ver a prévia. No PC o mapa fica aberto
na coluna da esquerda. O que se perde no celular: o mapa grande à vista durante os 12 s (hoje ele ocupa cerca de 330 px, e é por
isso que a troca de cavalo fica na 3ª tela).

## Toques, antes e depois

| Fluxo | Hoje | Depois |
|---|---|---|
| Correr com o cavalo e a entrada de sempre (a partir da aba Correr) | 2 (Procurar, Largar) | 2 |
| Trocar de cavalo antes de procurar | 4 (aba Estábulo, cavalo, Tornar ativa, aba Correr) | 2 (Trocar, cavalo) |
| Trocar de cavalo na sala | 1, depois de rolar duas telas | 2 (Trocar, cavalo), sem rolar |
| Ver o mapa da pista na sala (celular) | 0, rolando | 1 (ladrilho Pista) |
| Ver a conta do pote | 1 (dobra) | 1 (ladrilho Prêmio) |
| Correr de novo | 1, rolando a 360×640 | 1, sem rolar |
| Ver a ordem de chegada | 0 a 1 (aba) | 1 (celular); 0 (PC) |

## Global Constraints

- **§8 do `CLAUDE.md`, intocado.** O resultado nunca é calculado nem mostrado antes de pagar; a sala não se re-sorteia de graça; na
  preparação só troca para cavalo com Poder até o da sala, e a troca não muda a sala; no zero larga sozinha, com o jogo aberto ou
  não; nada de `Math.random`.
- Nada do que a sala mostra pode sair de simulação: ladrilhos, lista, barra de Poder e gavetas leem só `ui.lobby` (a sala montada:
  `cond`, `racers`, `fee`, `pot`) e `state`. Nenhuma ordenação por força, nenhum "favorito", nenhuma chance.
- Abrir, fechar ou trocar de gaveta não chama `persist()`, não mexe em `state.pending` e não adia o prazo (`P.prazo`).
- `prototype/dist/` só pelo `node prototype/build.mjs`, commitado junto com `prototype/src/`.
- Sem dependência nova, sem arte nova, sem geração paga.
- Textos em português do Brasil; alvos de toque com 44 px ou mais; nada informado só por cor (o ladrilho do clima leva a palavra).
- `prefers-reduced-motion`: a barra do relógio não anima; o número continua.
- Cada tarefa: teste que falha, código, o bloco passa com `UI_SO=`, commit. `check.sh` só na tarefa de fechamento.

## Quais testes provam que nada do resultado aparece antes de pagar

Já existem e têm de continuar passando sem afrouxar nenhuma conferência (só os seletores de botão mudam):

| Teste | O que prova |
|---|---|
| `ui-test` bloco `fluxo` ("sala de largada: voltar não re-sorteia, e nada de resultado antes de pagar") | Com a sala aberta, `ui.lobby.sim` está vazio; sair, recarregar e voltar dá a mesma `seed` e o mesmo `counter`, e o Ouro não muda. |
| `ui-test` bloco `preparacao` | Recarregar mantém a sala; a troca só aceita Poder até o da sala e não muda a sala; no prazo vencido larga sozinha e cobra a entrada uma vez. |
| `ui-test` bloco `entrada-resultado`, passo 4 | O bloco do resultado ("Como foi") não existe na sala nem na corrida. |
| `ui-test` bloco `entrada-fora` | Fora da sala, a largada cobra a entrada uma vez; voltar abre a mesma sala. |
| `ui-test` blocos `fluxo-abas` e `reserva` | Voltar não re-sorteia; a sala rebaixada a treino é a mesma sala, sem re-sorteio. |
| `node prototype/tools/sala-test.mjs` e `sala-referencia.mjs --check` | A montagem da sala não mudou (as 200 salas de referência). |
| `conta-referencia.mjs --check` e `corrida-referencia.mjs --check` | O acerto de Ouro e a corrida não mudaram. |

Novos, deste plano:

| Bloco novo | O que prova |
|---|---|
| `sala-cartao` (Tarefa 3) | Com a sala aberta: `ui.lobby.sim` vazio; a tela não tem `.placar`, `.palco`, `.como-foi` nem lugar ("1º de") fora do ladrilho do prêmio; os números do ladrilho Prêmio são iguais à tabela do pote (`fee`, nº de corredores, `houseFee`, `payoutSplitFor`). |
| `sala-lista` (Tarefa 4) | A lista está na ordem das raias (não por Poder); a largura de cada barra é função só do Poder mostrado; não há texto de chance, favorito ou posição. |
| `sala-gavetas` (Tarefas 5 e 6) | Abrir e fechar cada gaveta, e trocar de cavalo, não muda `seed`, `counter`, `racers` dos rivais, `state.gold` nem o prazo; com a gaveta aberta no zero, a sala larga, a gaveta fecha e a entrada é cobrada uma vez. |
| `correr-teto` (Tarefa 1) | O teto mostrado na entrada é igual à conta feita no teste a partir de `G.ECONOMY` e da faixa da próxima sala; mostrar o teto não cria `state.pending` nem `ui.lobby`; o número é o mesmo antes e depois de abrir e fechar a gaveta de troca. |
| `resultado-placar` (Tarefa 9) | O placar só existe na tela de resultado, depois de `Conta.liquidar`; líquido = prêmio pago − entrada, igual a `state.gold` depois − antes. |

## Review Focus

- Qualquer leitura de `ui.lobby.sim`, `ui.result` ou chamada de `S.simulate`/`Conta.liquidar` dentro de `renderCorrer`,
  `renderLargada` ou das gavetas da sala é defeito grave.
- A gaveta não pode atrasar nem esconder a largada: relógio à vista com ela aberta; fecha sozinha em `largar`.
- `prepTick` continua sem `render()`: a barra do relógio é CSS a partir do prazo.
- Treino, sem Ouro e sala vista de fora: os mesmos textos e estados de hoje, sem "−100" onde não há entrada.
- Leitor de tela: o ladrilho do clima diz o veredito em texto; trocar de cavalo anuncia o novo veredito; o relógio continua
  anunciando só nos 5 s finais.
- 360×640 com 8 corredores, 360×780, 1280×800, e 844×390 (paisagem) sem nada cortado.

## Onde vai cada função de hoje

| Hoje | Depois |
|---|---|
| Aba Correr: cartão do cavalo com XP, liga e ⓘ | "Quem corre": retrato, nome, elemento, nível, Poder, liga e "Trocar". XP e os ⓘ ficam na ficha do cavalo. |
| Aba Correr: três botões "Entrada" | "Quanto vale": cada botão com a entrada e "1º leva até N". |
| Aba Correr: três avisos do novato (`tresAvisosHtml`) | Gaveta "Como funciona", para todos; a frase de compromisso fica na tela. |
| Aba Correr: "Treino gratuito", aviso sem Ouro, sala vista de fora (`salaForaHtml`) | Iguais a hoje. |
| Sala: placa com o nº do páreo | Topo com "‹ Sair", o nome da pista e o Ouro; o nº do páreo no título da gaveta da pista. |
| Sala: resumo (`salaResumoHtml`) e fichas de condição (`conditionChips`) | Três ladrilhos. As fichas de condição vão para as gavetas do clima e da pista. |
| Sala: mapa (`.perfil`), traçado em porcentagens, dicas (`climaHints`), dobras `dicas` e `pote` (`ui.salaDobras`) | Gavetas "clima", "pista" e "pote"; no PC, o mapa aberto na coluna esquerda. `ui.salaDobras` sai. |
| Sala: "Sua estratégia" com o retrato e os botões de troca (`prepTrocaHtml`) | "Trocar" na sua linha abre a gaveta de troca; o retrato grande sai. |
| Sala: linha do rival com dono, cavalo, raridade, nível, Poder (`racerRow`) | Linha de 44 px (34 px com 7 ou 8): raia, cavalo, dono e nível, elemento, Poder com barra. |
| Sala: barra fixa com a frase do relógio e "Largar! (−100 Ouro)" (`prepRelogioHtml`) | Barra fixa: "Larga sozinha em N s" com barra que esvazia, e "Largar agora · −100". |
| Resultado: palco e as abas "Pódio" e "Foto" | Iguais. |
| Resultado: três linhas de dinheiro e dois saldos | Placar: lugar e líquido grandes, recibo pequeno; o saldo só no topo. |
| Resultado: "Como foi" (`comoFoiHtml`), XP, nível, skill nova, brindes | Uma frase, a barra de XP e as faixas, na mesma ordem. |
| Resultado: abas "Chegada" e "Momentos" (`resultado-aba`) | Gaveta "Ver chegada e momentos ›" com as duas abas (celular); coluna à direita (PC). |
| Resultado: "Correr de novo" e "Voltar" | "Correr de novo" (principal) e, embaixo, "Voltar para Correr". As ações `denovo` e `voltar` são as mesmas. |
| Resultado: nota do Dado da Sorte no rodapé | Vai para "Como funciona" e para a gaveta do clima. |

## Defeitos de hoje que o plano corrige

- "Procurar corrida" fora da 1ª tela para o novato a 360×640 (y = 654).
- "Correr de novo" cortado na 1ª tela a 360×640 e a 1280×800.
- A coluna "Prêmio" da ordem de chegada cortada a 360 px ("PRÊ", sem valores).
- A barra fixa da sala tapando metade do mapa na 1ª tela.
- O ⓘ da liga sozinho numa linha na aba Correr do novato.

## Textos fixos

- Aba Correr: "Quem corre" · "Trocar" · "Quanto vale" · "1º leva até {N}" · "Ao procurar, a sala abre e **larga em 12 s**. A entrada
  ({E}) sai na largada e **não dá para desistir**." · "Como funciona ›" · "Procurar corrida".
- Sala, topo: "‹ Sair" com "larga e cobra" em letra pequena (treino: "larga sozinha"); `aria-label` de hoje, que já diz o custo.
- Ladrilhos: "Clima" · "{clima}" · "bom p/ {cavalo}", "ruim p/ {cavalo}" ou "neutro" · "Pista" · "{distância} m" · "pede {A}, {B}" ou
  "equilibrada" · "Prêmio" · "1º {N}" · "2º {N} · 3º nada" ou "2º {N} · 3º {N}" (treino: "Treino" e "sem entrada").
- Lista: "Quem corre" · "{n} na raia · Poder" · selo "VOCÊ" · "Trocar".
- Barra fixa: "Larga sozinha em {s} s" · "Largar agora · −{E}" (treino: "Largar treino").
- Gaveta de troca: "Trocar de cavalo" · "Só entra cavalo com Poder até o da sala ({P}). Rivais, pista e clima não mudam." · por
  cavalo: "{clima}: bom", "ruim" ou "não muda nada" · motivo de quem não entra, o de `prepMotivo`.
- Resultado: "{lugar}º" com "de {n}" · "+{líquido}" ou "−{líquido}" · "prêmio {P} − entrada {E}" ou "sem prêmio · entrada {E}" ·
  "Correr de novo" com "entrada {E} · larga em 12 s" (sem Ouro: o texto de treino de hoje) · "Voltar para Correr" · "Ver chegada e
  momentos ›".

---

# Entrega 1 · A sala e a aba Correr (ramo `feat/correr-sala-cartao`, cortado da `main`)

### Task 1: Aba Correr em dois blocos, com o teto do prêmio e a frase de compromisso

**Files:** `prototype/src/game.js` (`renderCorrer`, `tresAvisosHtml`; função nova `tetoDoPremio(entrada)`), `prototype/src/game.css`,
`prototype/tools/ui-test.mjs` (bloco novo `correr-teto`; adaptar `entrada-correr`), `prototype/dist/`.

**Interfaces — Produces:** `tetoDoPremio(entrada)` → inteiro: o maior 1º prêmio entre os tamanhos de campo possíveis na próxima
sala do jogador (`Sala.faixaDaSala(contador da próxima sala)` dá `nMin` e `nMax`; para cada `n`,
o 1º prêmio pela mesma conta que hoje monta a tabela do pote da sala: `entrada × n × (1 − houseFee) × payoutSplitFor(n)[0]`, com o
mesmo arredondamento), passado por `Conta.comBonusOuro` com o bônus da conta. Pura: não
sorteia, não grava. `.correr-quem`, `.correr-vale`, `[data-teto]` em cada botão de entrada.

- [ ] Step 1: Teste que falha (bloco novo `correr-teto`). Save novato (sala 1): os três botões mostram "1º leva até 157", "315" e
  "787"; save com `counter` ≥ 21: "216", "432" e "1.080"; o teste refaz a conta a partir de `G.ECONOMY` e `Sala.faixaDaSala` e
  compara. Depois de ler o teto, `state.pending` e `ui.lobby` continuam vazios. A frase de compromisso existe para novato e
  veterano. A 360×640, novato, "Procurar corrida" inteiro acima da barra de abas.
- [ ] Step 2: Rodar `UI_SO=correr-teto node prototype/tools/ui-test.mjs` e ver falhar.
- [ ] Step 3: Implementar. "Quem corre" (ainda sem o "Trocar", que é a Tarefa 2) e "Quanto vale"; os avisos do novato saem da
  tela e entram na gaveta "como" (`gavetaHtml`), aberta pelo link "Como funciona ›", com a nota do Dado da Sorte. "Treino
  gratuito", o aviso sem Ouro e `salaForaHtml` não mudam.
- [ ] Step 4: `UI_SO=correr-teto,entrada-correr,entrada-fora,entrada-ajustes` passa. Em `entrada-correr`, trocar a conferência dos
  três avisos à vista pela da frase de compromisso mais a gaveta.
- [ ] Step 5: Commit ("põe o teto do prêmio e a frase de compromisso na aba Correr").

### Task 2: "Trocar" na aba Correr

**Files:** `game.js` (`renderCorrer`; corpo novo `correrTrocaHtml()`), `game.css`, `ui-test.mjs` (bloco novo `correr-trocar`), `dist/`.

**Interfaces — Produces:** gaveta `correr-troca` com um botão por cavalo que pode correr, cada um com `data-acao="ativar"` e o
`data-id` do cavalo (a ação de hoje, sem código novo de regra).

- [ ] Step 1: Teste que falha. Com dois cavalos e sem sala aberta: "Trocar" abre a gaveta; tocar no outro cavalo muda
  `state.activeId`, fecha a gaveta, o foco vai para "Trocar" e "Quem corre" mostra o novo cavalo. Com sala aberta
  (`state.pending`), o botão "Trocar" não aparece e a ação `ativar` continua recusando. Com um cavalo só, "Trocar" não aparece.
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar; cavalo que não pode correr (potro, em cruza, em expedição) aparece apagado com
  o motivo (`indisponivel`). - [ ] Step 4: `UI_SO=correr-trocar,estabulo-acoes` passa. - [ ] Step 5: Commit.

### Task 3: Os três ladrilhos e as gavetas de clima, pista e pote

**Files:** `game.js` (`renderLargada`, `salaResumoHtml`, `conditionChips`, `climaHints`, `dobraHtml`, `drawProfileCanvas`;
funções novas `salaLadrilhosHtml(L)`, `salaGavetaHtml(L, qual)`), `game.css`, `ui-test.mjs` (bloco novo `sala-cartao`; adaptar
`entrada-sala`, `dica-clima`, `ambiente`, `aura`, `fluxo-curvas`), `dist/`.

**Interfaces — Produces:** `.ladrilho[data-ladrilho="clima|pista|premio"]`, `[data-tom="bom|ruim|neutro"]` no do clima; gavetas
`sala-clima`, `sala-pista`, `sala-pote` em `ui.gaveta`; `<canvas class="perfil perfil--mini">` no ladrilho Pista. `ui.salaDobras` sai.

- [ ] Step 1: Teste que falha (`sala-cartao`): os três ladrilhos existem; o do clima tem o veredito em texto e em `data-tom`
  para um cavalo de Fogo na Chuva (ruim), no Sol (bom) e no Nublado (neutro); os números do ladrilho Prêmio batem com a tabela do
  pote para 4, 6 e 8 corredores; cada ladrilho abre a sua gaveta e o ✕ a fecha; a gaveta da pista tem `.perfil`, o nº do páreo, o
  traçado e as dicas; `ui.lobby.sim` vazio; nada de `.placar`, `.palco` ou `.como-foi`. Treino: ladrilho "Treino · sem entrada".
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar. O conteúdo das gavetas é o HTML de hoje (fichas de condição, dicas, conta do
  pote), sem reescrever texto. A miniatura chama `drawProfileCanvas` num canvas de 72×20, sem legenda.
- [ ] Step 4: `UI_SO=sala-cartao,entrada-sala,dica-clima,ambiente,aura,fluxo-curvas,preparacao` passa. Nos blocos antigos, onde o
  teste lia `.sala-resumo`, a dobra ou `.perfil` direto na tela, passa a abrir a gaveta antes (celular) ou a ler a coluna (PC,
  depois da Tarefa 12). Nenhuma conferência de conteúdo é removida.
- [ ] Step 5: Commit.

### Task 4: A lista "Quem corre"

**Files:** `game.js` (`racerRow`, `renderLargada`), `game.css`, `ui-test.mjs` (bloco novo `sala-lista`; adaptar `entrada-sala`,
`marcas`, `portes`, `skills`, `ranks`, `icones`, `crescimento`, `escala`), `dist/`.

**Interfaces — Produces:** `.corredor` (uma por corredor, na ordem das raias), `.corredor.voce`, `.forca[style*="--f"]`,
`.corredores--baixa` com 7 ou 8 corredores.

- [ ] Step 1: Teste que falha (`sala-lista`): uma linha por corredor, na ordem de `L.racers`; cada linha com raia, cavalo, dono,
  nível, elemento e Poder; sem raridade; a barra do mais forte com 100%, a do mais fraco com 50%, as outras proporcionais ao
  Poder mostrado; a linha do jogador com o selo "VOCÊ". Sala de 8 a 360×640: a lista tem a classe baixa, a página rola no máximo
  8 px e a barra fixa está inteira à vista. Sala de 5: linha com 44 px ou mais. Nenhum texto de chance ou favorito.
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar (a sala de 8 do teste sai de uma seed fixa que dê 8 corredores, como no bloco
  `corrida-8`). - [ ] Step 4: `UI_SO=sala-lista,entrada-sala,marcas,portes,skills,ranks,icones,crescimento,escala` passa.
- [ ] Step 5: Commit.

### Task 5: "Trocar" na sua linha e a gaveta de troca

**Files:** `game.js` (`prepTrocaHtml`, `prepMotivo`, `renderLargada`; `prepTrocar` só ganha o fecho da gaveta e o foco),
`game.css`, `ui-test.mjs` (bloco novo `sala-gavetas`; adaptar `preparacao`, `entrada-sala`), `dist/`.

**Interfaces — Produces:** botão `.corredor.voce [data-acao="gaveta-abrir"][data-id="sala-troca"]`; na gaveta, um botão por cavalo com
`data-acao="prep-trocar"` (a ação de hoje) ou a linha apagada com o motivo de `prepMotivo`; em cada um, o veredito do clima.

- [ ] Step 1: Teste que falha: "Trocar" na linha abre a gaveta; cavalo com Poder acima do da sala aparece apagado com o motivo;
  trocar para um cavalo de Água na Chuva muda o ladrilho do clima para "bom", fecha a gaveta, leva o foco para "Trocar" e anuncia
  o novo veredito (`aria-live`); `seed`, `counter`, os rivais, `state.gold` e `P.prazo` não mudam; sem outro cavalo, não há botão
  "Trocar". O bloco "Sua estratégia" não existe mais.
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar. O estado da gaveta fica em `ui.gaveta` para sobreviver ao
  `rerenderKeepScroll`. - [ ] Step 4: `UI_SO=sala-gavetas,preparacao,entrada-sala` passa. - [ ] Step 5: Commit.

### Task 6: A barra fixa, o relógio em barra e a gaveta no zero

**Files:** `game.js` (`prepRelogioHtml`, `renderLargada`, `largar`: fecha `ui.gaveta` antes de `go('corrida')`), `game.css`,
`ui-test.mjs` (`sala-gavetas`, `preparacao`, `largada-aquecida`, `largada-engasgo`, `gravacao`, `treino`, `fluxo-equipamento`), `dist/`.

**Interfaces — Produces:** `.sala-barra` com `.relogio` (`[data-prep-s]` continua sendo o único nó que o `prepTick` troca) e
`.relogio-barra` animada por CSS a partir do tempo que falta (`animation-duration` e `animation-delay` negativa calculados no
render); botão `data-acao="largar"` com o texto "Largar agora · −{E}". Com a gaveta aberta, a barra fixa fica por cima dela.

- [ ] Step 1: Teste que falha: a barra fixa não cobre nenhum ladrilho nem linha (o conteúdo acaba acima dela); o relógio aparece
  com a gaveta aberta; `prepTick` não redesenha a tela (o mesmo nó de `.ladrilho` antes e depois de 2 s); com o relógio ligado e o
  prazo vencido com a gaveta da pista aberta, a tela vai para a corrida, `ui.gaveta` fica vazio e a entrada sai uma vez; com
  `__GALOPE_SEM_RELOGIO` e na sala sem prazo, a barra fica cheia e parada; com movimento reduzido, sem animação; treino: "Largar
  treino", sem "−".
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar. - [ ] Step 4: os blocos da lista passam; onde o teste clicava em
  `name: /^Largar/`, o seletor continua valendo. - [ ] Step 5: Commit.

### Task 7: Regressões, limpeza e medidas da Entrega 1

**Files:** `ui-test.mjs` (os blocos que abrem a sala: `fluxo`, `fluxo-abas`, `fluxo-cruzamento`, `fluxo-dado`, `fluxo-dev`,
`fluxo-pequeno`, `fluxo-desktop`, `entrada-metas`, `itens`, `ginasio`, `acabamento`, `texto`, `celular`, `areasegura`, `ajuda`),
`game.js` e `game.css` (apagar o que ficou sem uso: `.sala-resumo`, dobras da sala, `ui.salaDobras`, CSS de "Sua estratégia"),
`prototype/tools/medir-entrada.mjs` (os seletores da sala e da aba Correr), `dist/`.

- [ ] Step 1: Rodar cada bloco da lista sozinho e anotar os que falham por seletor.
- [ ] Step 2: Adaptar só o seletor ou o passo de abrir a gaveta; nenhuma conferência de regra é afrouxada (ver "Quais testes provam").
- [ ] Step 3: `node prototype/tools/sala-test.mjs`, `sala-referencia.mjs --check`, `conta-referencia.mjs --check`,
  `corrida-referencia.mjs --check`: todos iguais (nenhum módulo de regra foi tocado).
- [ ] Step 4: `medir-entrada.mjs` antes e depois, numa pasta fora do repositório. Meta: sala com 90 palavras ou menos (hoje 160) e
  sem rolar a 360×640 com até 8 corredores; aba Correr do novato com o botão principal na 1ª tela.
- [ ] Step 5: Commit.

### Task 8: PARADA — revisão e fechamento da Entrega 1

- [ ] Step 1: Revisão visual (`/revisao-visual`, Fable, esforço alto) nas telas a 360×640, 360×780, 1280×800 e 844×390, contra a prévia.
- [ ] Step 2: Capturas oficiais refeitas de propósito: `final-04-correr.png`, `final-05-largada.png`, `final-19-tracado.png`
  (passa a ser a sala com a gaveta da pista aberta), `final-desktop-correr.png` e `final-desktop-tracado.png` (esta fica como
  está até a Tarefa 12, se a sala do PC ainda for de uma coluna).
- [ ] Step 3: `./scripts/check.sh` em segundo plano; mostrar a saída.
- [ ] Step 4: Memória: `docs/memoria/ESTADO.md`, `docs/memoria/decisoes.md` (C1 a C22) e `docs/memoria/sistemas/` (arquivo novo
  `correr.md`: a sala, as gavetas, o teto do prêmio).
- [ ] Step 5: **Parar.** Avisar a coordenação com as capturas, as medidas e a saída do `check.sh`. Push, PR e merge só com o sim do Vinicius.

---

# Entrega 2 · O resultado e o PC (ramo `feat/resultado-placar`, cortado da `main` depois da Entrega 1)

### Task 9: O placar do resultado

**Files:** `game.js` (`renderResultado`, `comoFoiHtml`; função nova `placarHtml(L, R)`), `game.css`, `ui-test.mjs` (bloco novo
`resultado-placar`; adaptar `resultado`, `entrada-resultado`, `nivel-pontos`, `selo`, `skills`), `dist/`.

**Interfaces — Produces:** `.placar` com `.placar-lugar` e `.placar-ouro` (`.mais` ou `.menos`), recibo em `<small>`; botões
`data-acao="denovo"` e `data-acao="voltar"` empilhados (`.acoes--pilha`).

- [ ] Step 1: Teste que falha: vitória (1º de 4, entrada 100): "1º", "de 4", "+152", "prêmio 252 − entrada 100"; sem prêmio:
  "−100" e "sem prêmio · entrada 100"; o líquido é igual à diferença de `state.gold` antes e depois; o saldo aparece uma vez (no
  topo); treino: o Ouro do treino, sem entrada; "Correr de novo" e "Voltar para Correr" inteiros na 1ª tela a 360×640 e a
  1280×800, um embaixo do outro; a faixa de nível, a skill nova e os brindes continuam aparecendo; o placar não existe em
  nenhuma outra tela.
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar. - [ ] Step 4: `UI_SO=resultado-placar,resultado,entrada-resultado,nivel-pontos,selo,skills,foto-chegada` passa. - [ ] Step 5: Commit.

### Task 10: Chegada e momentos em gaveta, com a coluna "Prêmio" consertada

**Files:** `game.js` (`renderResultado`, a tabela de chegada e a lista de momentos), `game.css`, `ui-test.mjs` (bloco novo
`resultado-detalhes`; adaptar `resultado`, `entrada-resultado`, `fluxo-dado`), `dist/`.

**Interfaces — Produces:** link `data-acao="gaveta-abrir" data-id="resultado-detalhes"`; na gaveta, as abas de hoje (`resultado-aba`).

- [ ] Step 1: Teste que falha: o link abre a gaveta na aba "Chegada"; a 360 px, o cabeçalho "Prêmio" e todos os valores estão
  inteiros (largura do texto ≤ a da célula); a linha do jogador mostra o prêmio pago (com o bônus da insígnia), as dos rivais o da
  tabela; "Momentos" troca de aba dentro da gaveta; o clima da corrida aparece no título.
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar. - [ ] Step 4: os blocos passam. - [ ] Step 5: Commit.

### Task 11: "Correr de novo" e "Voltar para Correr"

**Files:** `game.js` (`renderResultado`), `ui-test.mjs` (`resultado-placar`; adaptar os blocos que clicam em "Voltar" no resultado:
`fluxo`, `fluxo-cruzamento`, `fluxo-dado`, `entrada-metas`, `acabamento`, `itens`, `ginasio` onde for o resultado do PVP), `dist/`.

- [ ] Step 1: Teste que falha: "Correr de novo" com "entrada 100 · larga em 12 s" (sem Ouro: o texto de treino); tocar abre a
  sala nova com a mesma entrada, como hoje; "Voltar para Correr" leva à aba Correr; o foco inicial do resultado não cai no
  "Correr de novo" (um Enter ou toque duplo no fim da corrida não abre outra sala).
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar. - [ ] Step 4: os blocos passam. - [ ] Step 5: Commit.

### Task 12: PC, a sala em duas colunas

**Files:** `game.js` (`renderLargada`), `game.css`, `ui-test.mjs` (bloco novo `sala-pc`; adaptar `fluxo-desktop`, `fluxo-curvas`,
`acabamento`), `dist/`.

- [ ] Step 1: Teste que falha, a 1280×800: à esquerda os ladrilhos e o mapa aberto com o traçado e as dicas (gaveta embutida,
  sem fundo); à direita a lista, o relógio e "Largar agora"; nada rola com 8 corredores; os ladrilhos do clima e do prêmio
  continuam abrindo as suas gavetas; a 900 px de largura ou menos, volta a uma coluna.
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar com `colunaFixa()`. - [ ] Step 4: os blocos passam. - [ ] Step 5: Commit.

### Task 13: PC, o resultado e a aba Correr em duas colunas

**Files:** `game.js` (`renderResultado`, `renderCorrer`), `game.css`, `ui-test.mjs` (bloco novo `resultado-pc`; adaptar `fluxo-desktop`), `dist/`.

- [ ] Step 1: Teste que falha, a 1280×800: resultado com o palco e o placar à esquerda e a ordem de chegada aberta à direita,
  com "Momentos" numa dobra; sem o link da gaveta; "Correr de novo" na 1ª tela. Aba Correr: "Quem corre" à esquerda, "Quanto
  vale" e o botão à direita.
- [ ] Step 2: Ver falhar. - [ ] Step 3: Implementar. - [ ] Step 4: os blocos passam. - [ ] Step 5: Commit.

### Task 14: PARADA — revisão e fechamento da Entrega 2

- [ ] Step 1: Regressões: todos os blocos que chegam ao resultado (`resultado`, `entrada-resultado`, `foto-chegada`, `fluxo*`,
  `gravacao`, `gravacao2`, `producao`, `selo`, `selo-teto`, `nivel-pontos`) sozinhos; as quatro referências com `--check`.
- [ ] Step 2: Revisão visual (`/revisao-visual`, Fable, esforço alto).
- [ ] Step 3: Capturas oficiais refeitas de propósito: `final-07-resultado.png`, `final-desktop-tracado.png`,
  `final-desktop-correr.png` e, se mudarem, `final-05-largada.png` e `final-12-dado.png`.
- [ ] Step 4: `./scripts/check.sh` em segundo plano; mostrar a saída. Memória atualizada (`ESTADO.md`, `sistemas/correr.md`).
- [ ] Step 5: **Parar.** Avisar a coordenação. Push, PR e merge só com o sim do Vinicius.

---

## Riscos

- **Sobra zero na sala de 8 a 360×640.** A medida é da prévia; no jogo as fontes e as margens podem dar alguns pixels a mais. A
  Tarefa 4 mede no jogo; se passar de 8 px, a saída é reduzir o ladrilho de 84 para 76 px (o texto cabe em duas linhas).
- **Gaveta dentro de uma tela com relógio.** Conteúdo em gaveta, com 12 s, é conteúdo que pouca gente lê (revisor A). Por isso o
  veredito do clima, a distância, o que a pista pede e os prêmios ficam nos ladrilhos, e o texto genérico vai para "Como funciona".
- **Toque acidental em "Largar agora"** ao fechar uma gaveta: o ✕ da gaveta fica no topo, longe do botão. Se a revisão acusar,
  a barra fixa ignora toques por 300 ms depois do fecho.
- **"Voltar" do Android com a gaveta aberta na sala:** fecha a gaveta, não sai da sala (o comportamento de `gavetaHtml` nas outras
  telas). Precisa de teste num Android de verdade, como nas outras gavetas.
- **Muitos blocos do `ui-test` leem a sala** (cerca de 40 tocam o resumo, a lista ou os botões). A Tarefa 7 existe para isso; o
  risco é de tempo, não de regra.
- **A barra de Poder pode ser lida como "favorito"** (revisor A). O número fica ao lado e nenhum texto fala de chance; se o
  Vinicius preferir, a C6 troca a barra pela diferença em número.
- **Testes de tempo por quadro** (`ambiente`, `marcas-corrida`, `portes-corrida`) falham com a máquina ocupada: repetir sozinhos.

## Fora do plano

- Qualquer mudança de regra: quando o relógio começa (R1), a duração (R2), a entrada escolhida dentro da sala (R3), pausar o
  relógio com a gaveta aberta.
- A corrida animada, o som (V8), o tutorial (V9), arte nova.
- Tocar no rival para ver o cavalo dele (C8) e a proposta C (portão de largada).
- As outras sobras da Entrada P1 que não são destas telas (número da raia sobre placa escura, "medindo" no Treinar, logo cortado).
- A sala dos ginásios e a da Expedição (usam telas próprias); só entram se quebrarem por CSS compartilhado.
