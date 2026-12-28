# Loja e Mochila (refino de 2026-12)

Plano `docs/superpowers/plans/2026-12-28-loja-mochila-vitrine-e-grade.md` (proposta B), em duas entregas: a
Mochila e a vitrine da parte Comprar. Só interface, fora a confirmação da compra cara (L4): preços, limites, sorteios e uso continuam em `itens.js`, `afk.js` e `forja.js`.

## A Mochila (`game.js`, `renderMochila`)
- **Cabeça:** `.loja-faixa`, 64 px, com uma tira da cena da Loja (`FAIXA_Y` é a 1ª linha mostrada; mais larga
  que a arte, continua espelhada) e o par Comprar | Mochila.
- **Grade:** `mochGradeHtml`. `MOCH_IDS` é a ordem; `itemFin(id)` diz o filtro (cavalo, forja, trofeu). Cada `.moch-cel` abre a gaveta
  `item:<id>`. A Pedra Negra é o id `pedra` (lê `state.pedras`, não é item do catálogo). Troféu que falta nunca aparece.
  Os 5 troféus de um ginásio têm o mesmo ícone: a célula leva o nome curto do oponente (`mochNome`). Nenhum outro item repete ícone,
  e o bloco `moch-grade` acusa se um novo repetir.
- **Estado:** `ui.moch = { fin, falta, de }`; `de` é a célula que recebe o foco ao voltar da Forja ou da ficha. Nada vai para o save.
- **Ficha e uso:** a mesma gaveta, desenhada por `mochGavetaHtml` conforme `ui.item.passo`: `cavalo` (a ficha), `skill` (Cupom),
  `confirma`, `fim`. `itemOnde(id)` decide a ação. As comidas usam no toque do cavalo, sem confirmar, como no Alimentar.
  O uso pela ficha do cavalo (`origem: 'ficha'`) continua com `itemPassoHtml`; os dois dividem `itemPassoMiolo`.
- **PC (≥ 1180 px):** `.loja-tela--pc`, a grade com 6 por linha e a ficha no painel fixo de 440 px.

## A vitrine (`game.js`, `renderLoja`)
- **Casca:** `lojaCascaHtml` serve às duas partes (a faixa, o corpo, a gaveta e, no PC, as duas colunas).
- **Prateleiras:** `ui.loja = { prat, slot }` (não gravado; volta a "Do dia" ao trocar de aba, fica ao voltar de uma subtela). A ação
  `loja-tab` aceita `itens`, `pecas`, `pedras` ou um dos 5 tipos de peça. Com `GEAR_ON` desligado, só os itens, sem prateleiras.
- **Cartão:** `lojaCartaoHtml`. O preço é o botão da compra (`lojaPrecoHtml`); o resto abre a ficha. Sem poder comprar, o botão diz o
  motivo curto e o toque diz a frase inteira: `itemSituacao` (limite, mochila, Ouro) e `ouroSituacao` (só o Ouro) dão os dois textos.
- **Ficha:** a do item é a da Mochila com "Comprar" no rodapé; a da peça é `pecaFichaHtml` (gaveta `peca:<id>`).
- **Aviso da compra:** `ui.lojaMsg`, desenhado por `lojaBrindeHtml` por cima da vitrine, com "Usar" ou "Equipar". Sai no próximo toque.
- **Compra cara (L4):** de `LOJA_CONFIRMA_DE` (1.000) para cima, `lojaPergunta` abre a gaveta `compra:<ação>:<id>`. Só o botão dentro da
  gaveta confirma: no PC o cartão continua ao alcance, e um toque duplo nele comprava sem perguntar.
- **Toque duplo no preço** compra um só (`lojaComprou`, 400 ms). Antes comprava dois.
- **Save de outra aba:** a Loja se redesenha no lugar, com o aviso, em vez de ir para o Rancho.

## O voltar e o Esc
- `syncHistory` põe uma guarda no histórico também numa aba, enquanto houver folha aberta (`folhaAberta()`). O `history.back()` que a
  solta é assíncrono: até o `popstate` dele nada entra no histórico, e aí o jogo confere de novo o que a tela pede. Sem isso, fechar e
  reabrir rápido deixava a folha sem guarda. O painel fixo do PC não tem guarda.
- Esc volta um passo do uso (`mochEsc`) e depois fecha a ficha; o voltar do aparelho fecha tudo de uma vez. Nenhum dos dois gasta nada.

## Testes
`moch-voltar`, `moch-grade`, `moch-ficha`, `moch-usar`, `moch-pc`, `loja-vitrine`, `loja-compra`, `loja-pecas`, `loja-pc`; as regras de cada item continuam no bloco `itens`.
