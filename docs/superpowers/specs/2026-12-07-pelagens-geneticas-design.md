# Pelagens genéticas, onda 1 ("Mendel leve")

Design curto da onda 1 das pelagens, aprovada pelo Vinicius em 2026-12-07 a partir de dois estudos (A: genética,
sistema e catálogo; B: técnica de desenho). Ramo `feat/cavalos-96`. Só desenho e coleção: **a pelagem não entra em
status, Poder, sala, corrida nem preço**.

## 1. Intenção

Hoje a cor do potro é a média das cores dos pais (`hexMix`): todo cruzamento tende a um marrom-acinzentado, fora da
paleta do jogo, e não há o que descobrir. A onda 1 troca a média por **genes de verdade, em versão leve**: cada cavalo
tem 2 alelos por gene, um de cada pai; o que se vê (a pelagem) sai dos genes por regras fixas, sempre nas cores da
Resurrect 64. Recessivos ficam escondidos e reaparecem (dois castanhos podem dar um alazão ou um preto), o creme
"mistura" (palomino × palomino dá cremelo) e uma mutação rara traz cor nova.

**Fora desta onda:** padrões novos de branco (leopardo, oveiro, salpico, malacara), tordilho que clareia com o nível,
desenho próprio nas vistas de frente e de costas (só recebem a cor), listra de burro do gateado, previsão de % no Haras
e tabela de genes na tela. Nenhuma geração paga.

## 2. Genes

Oito genes com 2 alelos (um de cada pai) e o **tom** (0 claro, 1 médio, 2 escuro), que não é par: vem de um dos pais.
A frequência é a do "rebanho": vale para a mutação e para sortear o alelo que a cor não mostra nos cavalos antigos.

| Gene | Alelos (frequência) | O que faz |
|---|---|---|
| **E** Extensão | `E` 50% · `e` 50% | `e/e` = alazão (sem preto no pelo) |
| **A** Agouti | `A` 55% · `a` 45% | com `E`: `A` = castanho (preto só nas pontas) · `a/a` = preto |
| **C** Creme | `n` 90% · `C` 10% | dominância incompleta: 1 dose = palomino (alazão) ou baio (castanho); 2 doses = cremelo, perlino ou creme fumaça |
| **D** Dun | `n` 94% · `D` 6% | gateado (castanho), lobuno (preto), gateado ruivo (alazão); só a cor, sem listra |
| **G** Tordilho | `n` 95% · `G` 5% | cobre a cor de base; a fase é fixa pelo tom: escuro = ferro, médio = rodado, claro = claro |
| **Z** Prata | `n` 96% · `Z` 4% | só em castanho e preto: crina prateada (no preto, o corpo vira chocolate: "Prata") |
| **F** Crina clara | `F` 65% · `f` 35% | `f/f` em alazão = crina clara |
| **M** Encanto | `N` 85% · `m` 15% | `N/m` = crina na cor do elemento · `m/m` = pelagem na rampa do elemento |

Números em `GameData.PELAGEM` (`data.js`); regras em `prototype/src/genes.js` (módulo puro, sem DOM nem sorteio próprio).

**Herança** (`Genes.potro`): por gene, 1 alelo de cada pai (50/50). **Mutação:** 10% por gene; troca 1 dos 2 alelos
(50/50) por um sorteado nas frequências (pode cair o mesmo alelo). Tom: 10% de mutação (um dos 3, por igual); senão o
da égua ou o do garanhão (50/50).

**Precedência do que se vê** (`Genes.fenotipo(genes, elemento)`): tordilho (`G`) > encantada (`m/m`) > creme duplo >
creme simples (alazão e castanho) > dun > base (alazão / castanho / preto, pelo tom); a prata e a crina clara entram
por cima da base; a crina elemental (`N/m` ou `m/m`) vale em qualquer uma, tordilho incluído.

## 3. Sorteio e determinismo

Passo 11 do `breed.js`, **sequência própria** (os passos 1 a 10 não mudam):
`rng = mulberry32(hash2(seedBase >>> 0, 0x50454C00 + breedCounter))`, **sempre 42 chamadas**:

1. por gene, na ordem E, A, C, D, G, Z, F, M, 5 chamadas: alelo da égua (`< 0,5` ⇒ o 1º), alelo do garanhão, porta da
   mutação (`< 0,10`), qual alelo muda (`< 0,5` ⇒ o da égua) e o alelo novo (pelas frequências);
2. tom, 2 chamadas: porta da mutação (`< 0,10`) e o valor (com mutação `floor(u · 3)`; sem, `< 0,5` ⇒ o da égua).

O passo 8 (a antiga mistura de paleta) deixa de valer: a `palette` do potro passa a ser a **cor de livro** da pelagem
(`Genes.paletaDe`), sempre na Resurrect 64. A chamada de rng do passo 8 continua sendo consumida nas mesmas condições
de antes (os dois pais com paleta), para a sequência principal ficar idêntica.

**Genes dos pais** (`Genes.genesDe`): os do cavalo, se tiver; senão os fixos do modelo do catálogo
(`GameData.PELAGEM.catalogo`, pelo `templateId` ou pelo `id`); senão a **leitura da paleta** (`Genes.lerPaleta`): a cor
vai para a mais próxima da Resurrect 64, é classificada por claridade, croma e matiz (CIELAB) e vira genes; o alelo que
a cor não mostra sai do hash da chave do cavalo (uid ou id), sempre igual. O Encanto é lido sem alelo escondido: crina
natural = `N/N`, crina na cor de um elemento = `N/m`, corpo na cor de um elemento = `m/m`. Sem paleta: genes do rebanho
pelo hash. A leitura nunca é gravada.

## 4. Save

Campo novo **opcional** `mount.genes = { E: [a, b], A, C, D, G, Z, F, M, tom }`, só nos potros nascidos a partir desta
versão; `palette` continua sendo gravada (a cor de livro). Entra no `sanitize` do `save.js` como `marcas` e `porte`
entraram, **sem versão nova**: válido, é copiado (alelos na ordem do gene); ausente ou inválido, o campo não existe.

- Save antigo carrega e se desenha idêntico: **cavalo sem `genes` é desenhado pela `palette` para sempre**; os genes
  dele só são lidos na hora de cruzar.
- Os 15 do catálogo têm genes fixos à mão, coerentes com a cor de hoje, numa tabela à parte
  (`GameData.PELAGEM.catalogo`): o objeto do modelo não muda (ele é copiado para cada rival e para a sala), então
  catálogo, rivais e montarias vindas do catálogo continuam desenhados pela paleta de sempre.

## 5. Desenho (só paleta, crina e pontas)

`Genes.receitaDe(cavalo)` devolve a receita só para quem tem `genes` próprios; o `game.js` a passa ao `drawHorse`
(`opts.pelagem`). Nenhuma máscara nova:

- **rampa do corpo** em 4 tons (luz, base, sombra, sombra funda), da tabela `Genes.RAMPAS`;
- **crina**: uma cor (os 4 tons saem da rampa dela, como hoje);
- **pontas** = "calçado" da cor das pontas nas 4 pernas, pela mesma junta e pelo mesmo rótulo de perna dos calçados
  (`Marcas.camadaPelagem`), do casco até pouco acima do jarrete/joelho (tordilho: só a canela); o calçado branco fica
  por cima, e na perna em que ele chega a menos de 0,25 do alto das pontas (`PONTAS_FOLGA`) elas não aparecem; num
  rosilho com pontas, a perna inteira da divisa do rosilho para baixo é ponta;
- **rodado** (tordilho médio): carimbos inteiros de 4 a 8 px, 1 degrau acima do tom que a pelagem tem ali (um tom só
  por carimbo: o mais comum sob ele), presos a pontos fixos do (U, V) do tronco numa grade hexagonal com tremor (por
  semente do cavalo), a 1 px ou mais um do outro, fora das marcas brancas, das pontas e da parte de baixo das pernas.
  Nunca 1 px, nunca xadrez; o rosilho cobre o rodado;
- **focinho** rosado nos cremes duplos.

Calçados, cara, pampa, manta e rosilho continuam por cima de qualquer cor.

| Pelagem | Corpo (luz · base · sombra · funda) | Crina | Pontas |
|---|---|---|---|
| Castanho claro | `e6904e` `cd683d` `9e4539` `6e2727` | `2e222f` | pretas |
| Castanho | `cd683d` `9e4539` `6e2727` `45293f` | `2e222f` | pretas |
| Castanho zaino | `9e4539` `6e2727` `45293f` `45293f` | `2e222f` | pretas |
| Alazão claro | `e6904e` `cd683d` `9e4539` `6e2727` | `9e4539` | — |
| Alazão | `ea4f36` `b33831` `6e2727` `45293f` | `6e2727` | — |
| Alazão tostado | `9e4539` `6e2727` `45293f` `45293f` | `45293f` | — |
| … de crina clara (`f/f`) | a do alazão | `fbb954` | — |
| Preto | `625565` `3e3546` `2e222f` `2e222f` | `2e222f` | — |
| Palomino / escuro | `fdcbb0` `fbb954` `e6904e` `cd683d` / `fbb954` `e6904e` `cd683d` `9e4539` | `ffffff` | — |
| Baio / escuro | as do palomino | `2e222f` | pretas |
| Cremelo | `ffffff` `ffffff` `fdcbb0` `fca790` | `ffffff` | — (focinho `fca790`) |
| Perlino, Creme fumaça | `ffffff` `ffffff` `fdcbb0` `fca790` | `fdcbb0` | creme (`fdcbb0` `fdcbb0` `fca790` `e6904e`) |
| Gateado | `c7dcd0` `ab947a` `966c6c` `694f62` | `2e222f` | pretas |
| Lobuno | `9babb2` `7f708a` `625565` `3e3546` | `2e222f` | pretas |
| Gateado ruivo | `fbb954` `e6904e` `cd683d` `9e4539` | `9e4539` | ruivas (`cd683d` `9e4539` `6e2727` `45293f`) |
| Prata (preto + `Z`) | `966c6c` `694f62` `45293f` `2e222f` | `c7dcd0` | — |
| … prateado (castanho, baio, gateado, lobuno + `Z`) | a da pelagem | `c7dcd0` | chocolate (`966c6c` `694f62` `45293f` `2e222f`) |
| Tordilho ferro | `7f708a` `625565` `3e3546` `2e222f` | `3e3546` | pretas (só a canela) |
| Tordilho rodado | `9babb2` `7f708a` `625565` `3e3546` + rodas `c7dcd0` `9babb2` `7f708a` `625565` | `625565` | cinza (`7f708a` `625565` `3e3546` `2e222f`) |
| Tordilho claro | `ffffff` `ffffff` `c7dcd0` `9babb2` | `c7dcd0` | cinza-claras (`c7dcd0` `c7dcd0` `9babb2` `7f708a`) |
| Encantada (fogo) clara / média / escura | base `e83b3b` / `ae2334` / `7a3045` (rampa carmim) | `f79617` | — |
| Encantada (água) | base `4d9be6` / `4d65b4` / `484a77` (rampa azul) | `8fd3ff` | — |
| Encantada (grama) | base `92a984` / `547e64` / `374e4a` (rampa musgo) | `91db69` | — |
| Crina elemental (`N/m`) | a da pelagem | fogo `f79617` · água `8fd3ff` · grama `91db69` | as da pelagem |

Pontas pretas: `625565` `3e3546` `2e222f` `2e222f`.

## 6. Rosilho

A divisa do rosilho (garganta e meio das pernas) deixa de ser uma faixa de 3 px em xadrez de 1 px e vira a **franja em
dentes** do estudo B: dentes de 2 px de largura e 0 a 3 px de altura, numa sequência fixa presa ao osso (desenho, não
ruído), limpa de pixel solto. Meta: xadrez ≤ 6‰ dos pixels de pelagem e nenhum pixel solto. Sem os salpicos do protótipo
(o rosilho continua sendo tom, não textura). Todo pixel com rótulo de perna (a zona dos calçados) fica na cor de base.
Vale para todo rosilho, com ou sem genes: os 4 rosilhos do catálogo mudam só nessa faixa.

## 7. Nomes na interface

A ficha da Montaria, o Haras e a placa da vitrine do Estábulo mostram o nome da pelagem (`Genes.nomeDe`), que sai dos
genes do cavalo ou, nos antigos, da leitura deles: "Castanho", "Castanho zaino", "Alazão tostado", "Palomino", "Baio
escuro", "Tordilho rodado", "Prata", "Castanho prateado", "Alazão de crina clara", "Encantada (fogo)", "Encantada clara
(água)", com " de crina de fogo/água/grama" quando a crina é elemental. Sem % de previsão e sem tabela de genes. No modo
DEV, a corrida solo ganha o seletor "Pelagem" (só desenho, no clone), e "Aplicar" na gaveta apaga os genes do cavalo (a
cor escolhida à mão vale pela `palette`). O wiki ganha a seção "Pelagens (cor)".

## 8. Testes

- `prototype/tools/genes-test.mjs` (novo, no `check.sh`): cruzas exatas (castanho `E/e A/a` × igual = 56,25 / 25 /
  18,75%; palomino × palomino = 25 / 50 / 25), a taxa de mutação medida, o determinismo e o número de chamadas do
  passo 11, a leitura dos 15 do catálogo, o save, as cores na Resurrect 64, as pontas, o rosilho com pontas e "cavalo
  sem genes se desenha igual" (pixel a pixel contra `pelagem-antigos-referencia.json`, gravada com o commit anterior;
  `pelagem-antigos.mjs --check` confere o mesmo no `check.sh`).
- `pelagem-test`: o rodado (carimbos inteiros de 4 a 8 px, presos ao corpo, sem xadrez) e o rosilho novo (xadrez ≤ 6‰,
  0 soltos).
- `sim-test`: o potro de sempre nos passos 1 a 10 (as impressões digitais de antes, tirando `palette` e `genes`).

## 9. Decisões da implementação (a confirmar)

- A fase do tordilho pelo tom (2 ferro, 1 rodado, 0 claro) e o tom herdado de um dos pais (50/50), não a média.
- Tordilho antes da encantada: um tordilho `m/m` só mostra a crina do elemento.
- Os genes do catálogo ficam numa tabela à parte (`GameData.PELAGEM.catalogo`), não no modelo, para a sala e a corrida
  não mudarem um byte.
- O nome da pelagem de um cavalo antigo sai da leitura da cor dele; numa cor misturada pelo `hexMix` pode não bater
  com o olho.
- Potro de pai sem `palette` também nasce com a cor de livro (antes copiava a do outro pai ou sorteava uma).
