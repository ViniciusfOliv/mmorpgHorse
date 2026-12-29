# Aba Correr e sala de largada (refino de 2026-12)

Plano `docs/superpowers/plans/2026-12-28-correr-sala-cartao-do-pareo.md` (proposta B, "Cartão do páreo"), em duas entregas: a sala e a
aba Correr; depois o resultado e o PC. Só interface: sorteio, prazo, cobrança e save continuam em `sala.js`, `sim.js`, `conta.js` e `save.js`.

## A aba Correr (`game.js`, `renderCorrer`)
- **"Quem corre"** (`.correr-quem`) e **"Quanto vale"** (`.correr-vale`). O "Trocar" abre a gaveta `correr-troca` e usa a ação `ativar` do
  Estábulo; não aparece com um cavalo só nem com sala aberta (aí quem troca é a sala).
- **`tetoDoPremio(entrada)`:** o maior 1º prêmio entre os tamanhos de campo que a próxima sala pode ter (`Sala.faixaDaSala`), por
  `RaceSim.payouts`, com o bônus de insígnia. É só conta: não monta sala, não sorteia, não grava.
- Abaixo de 720 px de altura o retrato vira o busto e os espaços encolhem, para "Procurar corrida" caber acima das abas a 360 × 640.

## A sala (`game.js`, `renderLargada`)
- **Ladrilhos:** `salaLadrilhosHtml(L)`, três botões que abrem as gavetas `sala-clima`, `sala-pista` e `sala-pote` (`salaGavetaHtml`). O tom
  do clima vem de `climaVeredito(elemento, clima)`, sempre com a palavra, nunca só a cor.
- **Miniatura do traçado:** `drawProfileCanvas` com `data-perfil="mini"` (72 × 26, sem legenda, largada nem chegada: `semMarcas` no `fx.js`).
- **Lista:** `racerRow`, na ordem das raias, nunca por força. `--f` é a largura da barra de Poder (50 a 100 %). `.corredores--baixa` com 7
  ou 8 corredores: linha de 34 px.
- **Troca:** gaveta `sala-troca`, com `prep-trocar`. Ao trocar, `prepTrocar` fecha a gaveta, devolve o foco e anuncia o novo clima.
- **Barra presa** (`.sala-barra`): fixa embaixo, por cima da gaveta (z-index 52), que acaba em cima dela (`--sala-barra` é a altura). O único
  nó que o tique troca é `[data-prep-s]`; a barra que esvazia é só CSS, a partir do tempo que já passou.
- **No zero com a gaveta aberta:** `go('corrida')` limpa `ui.gaveta`; a entrada sai uma vez.

## Medidas e testes
- A 360 × 640 nenhuma sala rola. O pior caso de altura é a de 6 (linha de 44 px abaixo de 700 px de altura), não a de 8, quando o ladrilho
  Pista pede dois status e cresce uma linha. O `sala-lista` mede esse caso, o nome de 16 letras e o respiro das gavetas.
- A gaveta da sala pode subir até logo abaixo do topo, para a da pista caber inteira. Uma regra comum de `.gaveta-corpo` zera o
  `padding-bottom`: gaveta nova destas telas precisa do seletor com `:not(.gaveta--embutida)`.
- Fica por fazer: em paisagem (844 × 390) a sala rola; uma barra de uma linha só resolveria.
- Blocos: `correr-teto`, `correr-trocar`, `sala-cartao`, `sala-lista`, `sala-gavetas`. `abreGavetaSala(page, id)` abre uma gaveta; use
  `contadorDaSala` (sem DEV) ou `seedDaSala` (com DEV) para achar uma sala de N corredores. A faixa e o botão DEV mudam as medidas.
