# Expedição: a Ilha viva (o desafio, Entrega 1; o mapa, Entrega 2)

Estudo: `docs/superpowers/specs/2026-12-23-expedicao-ginasios-estudo.md`; plano:
`docs/superpowers/plans/2026-12-24-expedicao-ilha-viva.md`. Só telas: nenhuma regra, preço ou campo do save mudou.

## As telas (`game.js`)
- **Molde comum:** `expTelaHtml(cls, título, arena, corpo, barra, quadro, gaveta)`. Em pé, um embaixo do outro, com a barra
  (`.exp-acao`) presa acima das abas. No PC (`colunaFixa`), a arena e o quadro à esquerda; à direita, o corpo rola por dentro
  (`.exp-rola`) e a barra fica no fim. No celular deitado, a arena (no máximo 240 px) à esquerda.
- **Preparo** (`etapaDetalheHtml`, `.exp-preparo`): a faixa do rival (`ginRivalHtml`), o time (`etapaTimeHtml`) e "Desafiar · N"
  com o prêmio embaixo. A pista e os retratos do rival ficam na gaveta `gin-pista` (no PC, no quadro).
- **Duelo** (`renderDesafio`, `.exp-duelo`): a mesma tela do 1º ao último. `ginRecadoTxt` escreve o recado.
- **Resultado** (`ginResumoHtml`): `ui.gym.passo === 'insignia'` mostra antes a tela da insígnia; depois `ginVitoriaHtml` ou
  `ginDerrotaHtml`.
- **Voltar e Esc:** uma camada por vez; no duelo já pago, voltar leva ao resultado.

## O time
- `ui.gym.time` é a ordem dos duelos; `ui.gym.ordem`, a das linhas. `ginPoeTime(g, time)` grava as duas: use-a sempre que o time
  mudar por inteiro (abrir, "Sugerir", "Próximo", "Trocar o time"). Tocar numa linha mexe só em `time`.
- O motivo do time cheio sai uma vez, em `#gin-guia`, e as linhas apagadas apontam para ele com `aria-describedby`. A frase fica
  sempre no lugar (muda só o texto), para a lista não andar. O motivo da sala aberta continua na linha.

## As contas (`ginasio.js`, puras, com teste no `sim-test.js`)
- `proximo(progresso, hoje)`: o próximo desafio. `sugerir(cavalos, ginásio, n)`: Poder × 1,04 com vantagem, ÷ 1,04 com
  desvantagem, sem simular. `causaDerrota(resultado)`: 'elemento', 'folego', 'nivel' ou 'corrida', nesta ordem.

## A cena (`Mapa.cena`, `drawGinCena`)
- 256 × 160 pixels de arte, na menor escala inteira que cobre o palco; o que passa é cortado. `vis = { x0, x1, y1 }` diz a parte
  visível: o cavalo do jogador é posto dentro dela. As caixas vão em `data-treinador` e `data-nosso`, para o teste.
- Arena mais alta que 320 px (240 deitado) sobe a escala e corta o treinador pelo lado.

## Fluidez
- O aquecimento desenha a cena do próximo desafio (`cenaElenco`: os mesmos cavalos e roupas da tela).
- Abrir o preparo: 17 ms de CPU antes do refino, 21 a 23 agora (teto 30).
- Nunca use um caractere que não está nas fontes do jogo (ⓘ): a 1ª vez custa ~11 ms. Há a peça `.peca-i`.
- A chave do fundo do pasto ignora o XP (`semXp`): sem isso, voltar de um desafio assava o fundo de novo (~9 ms).

## Testes
- `exp-preparo`, `exp-duelo`, `exp-resultado`, `exp-voltar`, `exp-pc` e o bloco `ginasio`. `EXP_SHOTS=<pasta>` grava as capturas
  de conferência dos `exp-*`.

## Entrega 2: a ilha, a trilha e o Treino
- **Botões sobre o mapa:** `mapaAlvoHtml`, `.mapa-alvo--ginasio` na ilha e `.mapa-alvo--parada` na trilha, no lugar do desenho em
  qualquer densidade (1, 2 e 3 têm teste). O estado vai em `data-estado`: vencida, feita, proxima, revanche ou fechada.
- **Um toque escolhe, a barra age:** tocar num ginásio ou numa parada só troca o cartão da barra presa (`.exp-acao`); o botão da barra
  é o único que entra, desafia ou treina.
- **Enquadramento ao abrir (`expEnquadra`):** no celular a página rola até o ginásio de baixo sair inteiro, com a placa, de trás do
  cartão. O da vez manda: a 360 × 640 com o Fogo na vez os dois não cabem, e fica o Fogo. Na beira, o céu (`Mapa.CEU`) não escurece.
- **PC (`colunaFixa`, 1180 px ou mais):** o mapa à esquerda e, à direita, a lista (`ginLinhasHtml`, `.gin-item`) com a barra no fim. A
  gaveta vira a própria coluna, com o voltar no topo.
- **Treino** (`treinoArenaHtml`): os cavalos das vagas no pasto, a linha do baú, as vagas; detalhe da vaga e do baú em gaveta
  (`afk-vaga-N`, `afk-bau`). A escolha tem dois passos: oponente, depois cavalo e dificuldade.
- **Bestiário** em grade, com a ficha do oponente em gaveta (`best-<ginásio>-<etapa>`); **Forja** com o que tem e o que falta por material.
- **Custo:** `ambConta('expedicao')` mede a ilha (`ambienteMs()`), junto do Rancho, do Estábulo e do Haras.
- A cena `CENAS.expedicao` do `ambiente.js` não é mais usada pelo jogo; ficou para a amostra da animação (`arte-animacao-build.mjs`).
- **Testes:** `exp-telas`, `exp-treino`, `expedicao-mapa` (em série), `bestiario`, `forja`, `afk`, `entrada-treino`; peças novas na folha
  (`interface.html`, 4.21 e 4.22).
