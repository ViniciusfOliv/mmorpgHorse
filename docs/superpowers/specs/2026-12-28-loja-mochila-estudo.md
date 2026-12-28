# Refino da Loja e da Mochila: estudo, propostas e prévia (2026-12-28)

Estado: **esperando a escolha do Vinicius.** Nada foi implementado no jogo e não há plano escrito. Nenhuma proposta muda regra de
design, preço, limite ou campo do save; o que mexe em comportamento decidido antes está marcado (decisão L4 e seção 8).

- Prévia navegável: `anexos/2026-12-28-loja-mochila-previa/index.html` (abrir no navegador; não depende do build). Ainda não foi
  publicada como artefato.
- Capturas de hoje (105 arquivos, fora do repositório):
  `C:\Users\Vinic\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_6085e0ab-2767-48a2-b483-4adc624ff388\loja-mochila-capturas\`
  (números em `medidas-hoje.json`, na mesma pasta). Nove delas, recomprimidas, estão em `anexos/2026-12-28-loja-mochila-previa/capturas/`.
- Faltam as opiniões de fora (dois revisores e o Gemini Pro), que nas telas anteriores entraram antes da escolha (seção 6).

## 1. O pedido

"Menu confuso e com muita informação." Do que ele já disse nas outras telas, vale aqui: fundo com cara de jogo de cavalos; informação em
menus, não toda exposta; clareza do que fazer e do resultado.

Fora do escopo: preços, limites do dia, o que cada item faz, a recompensa diária, a Forja e a seção Peças da ficha (já refinadas).

## 2. As telas de hoje (medido no jogo)

A aba Loja tem duas partes, "Comprar" e "Mochila". "Telas" é a altura da página dividida pela da janela. Nomes de captura sem a
extensão; todas existem em 360×640, 360×780, 390×844 e 1280×800, com a mochila vazia, média e cheia.

| Tela | 360×640 | 360×780 | 390×844 | 1280×800 | Palavras | Botões |
|---|---|---|---|---|---|---|
| Comprar (`hoje-01-comprar-*`) | 4,2 telas | 3,5 | 3,1 | 3,2 | 327 | 17 |
| Mochila vazia (`hoje-02-mochila-vazia-*`) | 5,1 | 4,2 | 3,6 | 3,7 | 386 | 2 |
| Mochila média (`hoje-02-mochila-media-*`) | 6,1 | 5,0 | 4,4 | 4,7 | 417 | 10 |
| Mochila cheia (`hoje-02-mochila-cheia-*`) | 7,3 | 6,0 | 5,4 | 5,6 | 559 | 11 |
| Usar: escolher o cavalo, 3 cavalos (`hoje-06-*`) | | 1,6 | | 1,75 | 56 | 4 |

Toques a partir de qualquer aba: comprar um item, 2 (aba Loja, "Comprar"); comprar uma peça, 3 e mais 1,5 tela de rolagem; usar um
Torrão, 5 (Loja, Mochila, Usar, cavalo, Confirmar); dar uma comida, 4 e mais rolagem.

### Problemas, do mais ao menos grave

1. **As duas telas são listas longas com tudo exposto.** Cada linha traz ícone, nome, quanto você tem, uma descrição de 1 a 3 linhas,
   preço, limite e botão. Na 1ª tela cabe **um** item inteiro (dois a 390×844). Capturas `hoje-01-comprar-media-360x780`,
   `hoje-02-mochila-cheia-360x780`.
2. **A cena da loja ocupa a 1ª tela.** O primeiro item começa em y = 417 de 780 (488 de 800 no PC). `hoje-01-comprar-media-360x780-1a-tela`.
3. **"Comprar" junta três lojas numa rolagem.** Itens do dia, depois as peças (5 tipos × 5 peças) e as pedras. As abas das peças são
   um segundo nível de abas, 1,5 tela abaixo das primeiras, e quebram palavra ao meio a 360 px ("Ferradura s", "Armadur a").
   `hoje-01-comprar-media-360x780`, `hoje-04-equip-*`.
4. **A mochila vazia é a tela mais cheia de texto por botão.** Lista 21 itens que o jogador não tem, cada um com de onde vem: 386
   palavras e 2 botões. `hoje-02-mochila-vazia-360x780`.
5. **A mochila fica escondida dentro da "Loja", e não é a mochila inteira.** Quem procura os próprios itens não espera achá-los numa
   loja. E dois tipos de coisa guardada não estão nela: as Pedras Negras (só um número sem rótulo no topo, ao lado do Ouro, com cara de
   segunda moeda) e as peças compradas (somem da loja com a frase "Equipe na seção Peças da ficha"). `hoje-05-comprou-peca-*`.
6. **"Usar" funciona de cinco jeitos.** Torrão, Estrela, Cupom e Manual trocam a tela inteira por passos; a comida abre os nomes dos
   cavalos dentro da linha, sem confirmação; a Aveia usa direto; o Pergaminho não tem botão, só uma frase; materiais, troféus, Selo e
   Pergaminho de reforja não dizem onde se gastam e não levam a lugar nenhum. `hoje-06` a `hoje-13`.
7. **O passo de escolher o cavalo é alto.** Mantém a cena no topo e usa os retratos grandes do Estábulo: três cavalos dão 1,6 tela, e o
   "Cancelar" fica fora da 1ª tela. `hoje-06-usar-torrao-cavalo-360x780`.
8. **Defeito de desenho:** a nota do Pergaminho de técnica cai numa coluna de uma palavra por linha (nove linhas). `hoje-02-mochila-cheia-360x780`.
9. **A compra de 2.000 de Ouro é um toque, igual à de 120.** Nenhuma compra confirma. O retorno é uma frase que estica a linha
   ("Comprou 1 Manual de doma. Agora você tem 2 na mochila."). `hoje-03-comprou-360x780`.
10. **Texto repetido nas peças.** "só no treino" e "(sorteio ao comprar)" em todos os 25 cartões, e o preço dentro do botão
    ("Comprar (250)"), diferente dos itens, que mostram a moeda ao lado. `hoje-04-equip-01-ferraduras-360x780`.
11. **A Rédea nova ocupa uma linha da vitrine sem estar à venda.** `hoje-01-comprar-media-360x780`.
12. **Ouro e Gemas:** as Gemas não existem em nenhuma tela (a loja delas é o bloco 6 do GDD). Hoje não há o que confundir, mas
    também não há lugar pensado para elas; o único risco atual é a Pedra Negra do topo parecer uma moeda.
13. **PC:** a mesma coluna de 520 px no meio de 1.280, com 3,2 a 5,6 telas de altura. `hoje-01-comprar-media-1280x800-1a-tela`.
14. **Fora da linguagem das telas novas** (placa de madeira, gaveta, botão verde, "voltar" que diz para onde).

### O que existe hoje e para que serve (nada pode se perder)

| # | O que existe | Para que serve | A | B | C |
|---|---|---|---|---|---|
| 1 | Troca "Comprar / Mochila" | separa vender de guardar | fica | fica | sai: a mochila abre pelo topo |
| 2 | Cena animada da loja | ambiente | faixa de 64 px | faixa de 64 px | faixa de 64 px |
| 3 | Aviso de Ouro reservado para a sala aberta | explica por que não dá para gastar tudo | no topo da lista | no topo da lista e no motivo do botão | idem B |
| 4 | Item à venda: nome, "tem N", o que faz | decidir a compra | linha; o texto abre no toque | cartão; o texto na ficha | cartão; o texto na ficha |
| 5 | Preço e botão "Comprar" de um toque | comprar | o preço é o botão | o preço é o botão | o preço é o botão |
| 6 | Limite do dia; Estrela a cada 7 dias | saber quanto ainda dá | "restam 2 hoje" na linha | quadradinhos + texto | quadradinhos; texto na ficha |
| 7 | Botão apagado com o motivo (Sem Ouro, Reservado, Limite, Mochila cheia) | saber por que não compra | o motivo no botão ("Faltam 500") | idem, e por extenso na ficha | idem B |
| 8 | Aviso da compra na linha | confirmar que comprou | aviso que sobe | aviso que sobe, com "Usar ›" | idem B |
| 9 | Linha da Rédea nova na loja (não se vende) | dizer de onde vem | sai da loja; fica na mochila | idem | idem |
| 10 | Abas das peças por tipo (5) e Pedras | escolher a prateleira | prateleira "Peças", com 5 ícones | idem | 5 ladrilhos; a lista abre numa gaveta |
| 11 | Peça: raridade, conjunto, bônus, linhas de farm, "só no treino" | decidir a compra | linha: raridade e bônus; o resto no rótulo da lista | cartão; o resto na ficha | idem B |
| 12 | Comparação com a peça do cavalo ativo | saber se melhora | "▲ 0,25" na linha | "▲ 0,25" no cartão e na ficha | idem B |
| 13 | Pedra Negra ×1 e ×5 | melhorar peças | prateleira "Pedras" | idem | prateleira na mesma tela |
| 14 | "Comprou X. Equipe na seção Peças da ficha." | dizer para onde a peça foi | aviso que sobe | aviso com "Equipar ›" | idem B |
| 15 | Mochila: os 6 itens de uso com quantidade | ver e usar | grupo "Para o cavalo" | filtro "Cavalo" | idem B |
| 16 | Mochila: comidas, com o ganho de felicidade | alimentar | no mesmo grupo | no mesmo filtro; o ganho na ficha | idem B |
| 17 | Mochila: materiais, incomuns, reforja, Selo | saber o estoque | grupo "Forja e peças", com "Ir ›" | filtro "Forja", com "Ir para a Forja ›" | idem B |
| 18 | Mochila: troféus (só os que tem) | coleção e forja | grupo "Troféus" | filtro "Troféus" | idem B |
| 19 | Item com 0: apagado, com "de onde vem" | saber como conseguir | recolhido em "O que você ainda não tem" | recolhido em "Ainda não tem: N"; a origem na ficha | idem B |
| 20 | Usar: escolher o cavalo, com o motivo no cavalo que não pode | aplicar o item | tela inteira, linhas de 60 px | na gaveta | na gaveta |
| 21 | Cupom: escolher a skill que sai | aplicar o Cupom | passo a mais, como hoje | passo a mais, na gaveta¹ | idem B¹ |
| 22 | Confirmação "gasto e sem volta", com a chance do Manual | evitar erro; o sorteio só depois | fica | fica, na gaveta | fica, na gaveta |
| 23 | Aviso do resultado do uso | saber o que aconteceu | aviso na lista | na gaveta, com o que sobrou | idem B |
| 24 | Comida: escolher o cavalo sem confirmação; Aveia direto | alimentar rápido | fica, pelo mesmo passo dos outros | fica, na gaveta | idem B |
| 25 | Nota do Pergaminho ("Use em Subir rank…") | dizer onde gasta | botão "Ir ›" | "Ir para Skills ›" | idem B |
| 26 | Pedras no topo, ao lado do Ouro | saber quantas tem | fica | fica, e também na mochila | sai do topo; fica na mochila e na prateleira |
| 27 | Atalhos fora da Loja: Alimentar (Estábulo), itens em Pontos e Skills (ficha) | usar sem ir à mochila | ficam | ficam | ficam |

¹ A prévia não desenha o passo da skill do Cupom; diz que ele existe.

## 3. Referências de fora (só estrutura de interface; nada de arte, tela ou nome copiado)

Páginas abertas e lidas (o conteúdo veio resumido pela ferramenta de leitura, não do HTML bruto).

| Fonte | Lição |
|---|---|
| [NN/g, revelação progressiva](https://www.nngroup.com/articles/progressive-disclosure/) | O essencial à vista, o resto numa segunda camada pedida pelo usuário; no máximo dois níveis. |
| [NN/g, folha que sobe](https://www.nngroup.com/articles/bottom-sheet/) | Serve para detalhe e ação curta depois de um toque; ✕ visível; não empilhar folhas; nada longo dentro. |
| [NN/g, abas](https://www.nngroup.com/articles/tabs-used-right/) | Poucas abas, rótulo de 1 ou 2 palavras numa linha só, a mais usada primeiro e já aberta. |
| [NN/g, cartões](https://www.nngroup.com/articles/cards-component/) | Itens iguais comparam melhor em grade ou lista regular, com cada campo sempre no mesmo lugar. |
| [NN/g, miniaturas em listas](https://www.nngroup.com/articles/mobile-list-thumbnail/) | Grade quando se escolhe pela imagem; lista quando é preciso ler. |
| [NN/g, estados vazios](https://www.nngroup.com/articles/empty-state-interface-design/) | Nunca deixar em branco: explicar como o conteúdo chega e dar o botão que leva até lá. |
| [NN/g, confirmação](https://www.nngroup.com/articles/confirmation-dialog/) | Não confirmar o rotineiro; confirmar o grave, ou acima de um valor; o botão diz o resultado. |
| [Google, tamanho do toque](https://support.google.com/accessibility/android/answer/7101858?hl=en) | Alvo de 48 × 48 dp, com 8 dp entre alvos. |
| [Brawl Stars, loja de abril de 2026](https://supercell.com/en/games/brawlstars/blog/release-notes/release-notes-april-2026/) | Loja em abas (no máximo 7); aba sem oferta some; tocar na oferta abre uma visão ampliada com a descrição. |
| [Pokémon GO, bolsa em grade](https://mein-mmo.de/en/pokemon-go-new-update-brings-more-order-to-inventory-raids-heres-whats-inside,922323) | A bolsa ganhou grade, alternável com a lista, com os itens agrupados por categoria com cabeçalho. |
| [AFK Arena, lojas](https://afk.guide/stores) | Um prédio, cinco lojas, cada uma com a sua moeda e o seu ciclo de renovação. |
| [StraySpark, inventário de que o jogador gosta](https://www.strayspark.studio/blog/inventory-crafting-system-players-enjoy) | 4 a 6 categorias; usar em poucos toques; nunca obrigar o jogador a fazer conta. |
| [Unity, lojas virtuais](https://docs.unity.com/en-us/services/solutions/virtual-shops) | Abas por tipo de moeda; o que não dá para pagar aparece apagado em vez de falhar depois do toque. |

Regras que aparecem em mais de uma fonte, e o que fazem aqui:
- **Lista longa vira poucas categorias** (4 a 7). Os 7 grupos da mochila viram 3, por finalidade.
- **A descrição sai da linha e vai para a ficha do item**, que abre no toque, numa camada só.
- **Grade para o que se reconhece pelo ícone (a mochila); cartão regular para o que tem preço e limite (a loja).**
- **Compra rotineira sem confirmação; só a cara confirma.**
- **Uma moeda por seção de loja.** Quando as Gemas vierem, prateleira própria, nunca misturada ao Ouro.
- **Vazio explica e leva.** O "de onde vem" continua, dentro da ficha.

Não abriram, e por isso não sustentam nada aqui: Game UI Database, as wikis Fandom (Genshin, Clash Royale, AFK Arena, Pokémon GO),
Material Design, Game8, Bulbapedia. **Lacuna:** nenhuma página lida descreve o botão "onde conseguir / ir para" de Genshin ou Honkai
Star Rail, nem loja e inventário de jogo em pixel art no celular; esses pontos se apoiam nas regras gerais da NN/g. O relatório
completo da pesquisa está na pasta de notas, em `loja-mochila-referencias.md`.

## 4. As três propostas

### Comum às três
- A cena da loja vira uma faixa de 64 px com o título; o primeiro item sobe de y = 417 para perto de 170.
- **O preço é o botão**: a moeda e o número no botão dourado; sem Ouro, o botão diz "Faltam 500".
- A mochila mostra **só o que o jogador tem**; o que falta fica recolhido, com a origem.
- Três finalidades no lugar de sete grupos: **Para o cavalo** (itens de uso e comidas), **Forja e peças** (materiais, incomuns,
  reforja, Selo), **Troféus**.
- Todo item tem um destino: "Usar" ou "Ir ›" para a tela onde é gasto (Forja, Skills, Peças).
- A Rédea nova sai da vitrine (não se vende); continua na mochila.
- Corrige os defeitos 3 (abas quebradas) e 8 (nota em coluna).
- Nenhuma regra muda: só Ouro na loja de itens, os mesmos limites, a confirmação antes de qualquer sorteio, a Rédea e o Lendário fora da venda.

### A · Arrumar (conservadora)
- **Ideia:** os mesmos lugares e os mesmos passos, com linhas enxutas.
- **Loja:** três prateleiras ("Itens", "Peças", "Pedras"); cada item numa linha de 60 px (ícone, nome, "tem 3 · restam 2 hoje", preço).
  Tocar no nome abre a descrição na própria linha.
- **Mochila:** três grupos que abrem e fecham, cada linha com "Usar" ou "Ir ›".
- **Usar:** tela inteira, como hoje, com os cavalos em linhas de 60 px.
- **A favor:** barata; quase nada novo para testar; resolve o tamanho (a Loja cai de 3,5 telas para menos de 1).
- **Contra:** continua sendo lista de texto; a mochila cheia ainda rola (27 linhas em três grupos); não muda a cara "de planilha".
- **Toques:** comprar 2; usar o Torrão 5 (iguais a hoje). **Tamanho:** pequeno. **Risco:** baixo.

### B · Vitrine e grade (recomendada)
- **Ideia:** a loja é uma vitrine de cartões; a mochila é uma grade de ícones; o texto mora na ficha do item, numa gaveta.
- **Loja:** prateleiras "Do dia", "Peças", "Pedras"; cartões de dois em dois, com ícone grande, quadradinhos do limite e o preço.
  Tocar no cartão abre a ficha (o que faz, de onde vem, onde usa); tocar no preço compra. Depois da compra, um aviso com "Usar ›".
- **Mochila:** grade de quatro por linha, ícone e contador; filtros "Tudo", "Cavalo", "Forja", "Troféus" com a contagem. A mochila
  cheia (28 tipos) cabe em pouco mais de uma tela. A Pedra Negra e "Peças guardadas ›" entram nela.
- **Usar:** a ficha do item leva ao uso na mesma gaveta: cavalo, confirmação, resultado. Material leva à Forja.
- **A favor:** é o que as referências recomendam para os dois casos; uma linguagem só para os cinco jeitos de usar; a gaveta já existe
  na ficha do cavalo e no Haras; liga a compra ao uso.
- **Contra:** o texto deixa de estar à vista (um toque para ler); como desenhada, usar pela mochila custa um toque a mais que hoje
  (decisão L5 resolve); as 25 peças não têm ícone próprio (a prévia usa o ícone do tipo com a cor da raridade).
- **Toques:** comprar 2; usar o Torrão 6 na prévia, 5 com a L5. **Tamanho:** médio. **Risco:** médio: a gaveta sobre a aba Loja
  precisa do "voltar" do Android e do foco do teclado, como no Haras.

### C · Mochila no topo (a mais ousada)
- **Ideia:** a mochila sai da Loja e vira um botão no topo, em todas as telas; a aba Loja fica só com a loja.
- **Loja:** três prateleiras numa tela só, sem rolar: "Treino do cavalo" (os quatro itens), "Peças" (cinco ladrilhos que abrem a
  lista do tipo numa gaveta), "Pedras Negras".
- **Mochila:** a grade da B, em tela própria, aberta de qualquer aba; aberta do Estábulo ou da ficha, o cavalo já vem escolhido.
- **A favor:** resolve de vez o problema 5 (a mochila escondida na loja); menos toques para usar; a loja inteira numa tela.
- **Contra:** mexe no cabeçalho do jogo inteiro, que a 360 px já corta o logo; o contador de pedras sai do topo; a mochila passa a
  existir sobre telas com outras gavetas (ficha, Haras, Expedição), e cada combinação precisa de regra e de teste; pede um ícone novo de mochila.
- **Toques:** comprar 2; usar o Torrão 5, ou 4 a partir do Estábulo. **Tamanho:** grande. **Risco:** alto.

## 5. Recomendação

**B, em duas entregas, cada uma jogável sozinha.**
1. **A mochila:** grade, filtros, ficha do item e o uso na gaveta. É onde está o maior ganho (de 6 telas para pouco mais de 1) e
   onde os cinco jeitos de usar viram um.
2. **A loja:** vitrine em cartões, prateleiras e a ficha da peça.

Por que não a A: resolve o tamanho, mas não a queixa. Continua uma lista de frases, só mais curta. Por que não a C agora: o ganho
dela sobre a B é a mochila alcançável de qualquer tela, e isso pode vir depois, por cima da B, sem refazer nada (a grade e a ficha são
as mesmas). O custo de mexer no cabeçalho de todas as telas não se paga antes de o Vinicius jogar a B e sentir se a mochila faz
falta fora da Loja.

## 6. Opiniões de fora

Ainda não consultadas. Nas telas anteriores foram dois revisores Fable, só leitura, com o mesmo briefing e sem ver a prévia, e o
Gemini Pro pelo navegador (que pede o login do Vinicius). Fica com a sessão principal decidir se roda antes de levar a ele.

## 7. Decisões para o Vinicius (a recomendada vem primeiro)

- **L1 · Estrutura:** B (vitrine e grade) · A (arrumar) · C (mochila no topo).
- **L2 · Onde mora a mochila:** na aba Loja, com a troca "Comprar | Mochila" · botão no topo (é a C).
- **L3 · Itens que você não tem:** recolhidos em "Ainda não tem: N" · sempre à vista, como hoje.
- **L4 · Confirmação de compra:** só a partir de 1.000 de Ouro (hoje, só a Estrela de treino, 2.000) · tudo em um toque, como hoje.
  Muda o "um toque por compra" da spec de itens para esse caso; precisa do sim dele.
- **L5 · Usar pela ficha do item:** os cavalos já vêm listados na ficha (5 toques, como hoje) · ficha e depois a escolha (6 toques; é o
  que a prévia desenha).
- **L6 · Pedra Negra e peças guardadas na mochila:** aparecem, só para ver e ir à ficha · ficam de fora, como hoje.
- **L7 · Rédea nova na vitrine:** sai (não se vende) · fica a linha de aviso, como hoje.
- **L8 · Lugar das Gemas:** nada aparece até a loja de Gemas existir; quando vier, prateleira própria, separada do Ouro · reservar já
  uma prateleira "em breve".
- **L9 · Cena da loja:** faixa de 64 px · inteira, como hoje · sai.
- **L10 · Entregas:** duas, começando pela mochila · tudo de uma vez.
- **L11 · PC:** duas colunas, a lista à esquerda e a ficha fixa à direita no lugar da gaveta · a coluna de 520 px, como hoje. A prévia
  não desenha o PC.

## 8. Ideias que exigem regra, save ou arte (à parte; nada foi gerado)

| Ideia | O que exige |
|---|---|
| Confirmar a compra cara (L4) | muda um comportamento da spec de itens; sem mudar preço nem limite |
| Marca de "novo" no item recém-ganho que dure entre sessões | campo novo no save (só na sessão, não precisa) |
| Ordenar ou favoritar itens | campo novo no save |
| Ícone próprio para cada uma das 25 peças | arte nova: geração paga ou pixel art à mão |
| Ícone de mochila para o topo (C) | peça nova de interface, desenhada por código (`interface-arte.mjs`), sem custo; a prévia usa o baú |
| Loja de Gemas | bloco 6 do GDD e a avaliação jurídica; fora deste refino |

## 9. Conferência da prévia e pendências

- `ferramentas/conferir.mjs` percorre as três propostas nos três momentos (comprar, mochila, ficha, cavalo, confirmação, resultado,
  peças, pedras, compra cara): sem erro de script, sem imagem quebrada, nada fora do aparelho, botões com 44 px ou mais. Saída da
  última rodada: "prévia sem problema".
- `ferramentas/capturar.mjs` refaz as capturas de hoje; `ferramentas/exportar-dados.mjs` refaz o catálogo da prévia a partir do `data.js`.
- O catálogo da prévia (36 itens, 25 peças, preços e limites) é o do jogo. As quantidades da mochila e a comparação das peças com
  "Brasa" são de exemplo. A prévia não sorteia nada.
- A prévia não desenha: o PC, o passo da skill do Cupom, o aviso de Ouro reservado, o teclado e o "voltar" do Android.
- Os testes que a implementação vai tocar: os blocos `itens`, `fluxo-loja`, `fluxo-capturas-itens`, `equipamento` e
  `fluxo-equipamento` do `ui-test.mjs`, e as capturas oficiais `final-09`, `final-20` e `final-21`; na C, também `abas-barra` e
  tudo o que mede o cabeçalho.
- Defeitos de hoje que existem com ou sem este refino: a nota do Pergaminho em coluna (problema 8) e as abas das peças quebrando
  palavra a 360 px (problema 3).
