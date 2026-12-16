# REVIEW.md — orientação para o /code-review

Responda em português do Brasil. Aponte só erros de correção: código que dá resultado errado, quebra, ou fere uma
regra de design. Cada achado diz o arquivo, a linha e o cenário concreto que falha.

## O que procurar

- Bugs de lógica, de estado e de borda (valor nulo, lista vazia, save antigo, troca de aba no meio da corrida).
- Regras do §8 do `CLAUDE.md`, que não podem quebrar:
  - todo sorteio sai da RNG da seed (corrida, clima, Dado da Sorte, potro, peça, forja, selo, cupom, manual,
    ginásio); `Math.random` em regra de jogo é erro;
  - corrida determinística: mesma seed e configuração dão o mesmo resultado; nada que dependa de relógio, ordem de
    objeto ou da tela entra na simulação;
  - nada é sorteado, calculado ou mostrado antes de pagar a entrada; a sala não se re-sorteia de graça;
  - Ouro nunca é vendido, nem por dinheiro nem por Gemas; item comprado com Gema nunca tem resultado sorteado;
    vantagem paga só dentro dos tetos de `data.js`;
  - equipamento e bônus de insígnia nunca entram no Poder, na sala nem na corrida do PVP ou dos ginásios;
  - ginásio fechado recusa o desafio antes de cobrar.
- `prototype/dist/` e `docs/wiki.md` regenerados (`node prototype/build.mjs`) e commitados junto com toda mudança em
  `prototype/src/`. Edição à mão em `prototype/dist/` é erro.
- Dependência nova (npm etc.) sem pedido é erro: o protótipo é sem dependências.
- Segredo no código (chave, token, `.env`).

## O que não apontar

- Estilo, nomes, formatação, comentários ou ordem de código.
- Sugestão de abstração, refatoração ou camada nova.
- Arquivos gerados em `prototype/dist/` linha a linha; confira só se estão em dia com o `src/`.
