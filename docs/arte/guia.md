# Guia de arte — Galope Elemental

_Versão 1, 2026-11-20 (chat de direção de arte, branch `claude/direcao-de-arte`). Aprovação visual: Vinicius._

Todo asset novo (gerado por IA, desenhado por código ou montado na interface) é conferido contra este guia antes de
entrar no jogo. O que não cumprir uma regra volta para refazer, por mais barato que tenha sido. A pesquisa que embasa as
escolhas de ferramenta está em `docs/arte/ferramentas.md`; os custos em `docs/arte/custos.md`.

## 1. O problema que este guia resolve

As capturas de 2026-11-18 (`prototype/screens/final-06-corrida.png`, `final-02-estabulo.png`,
`final-26b-cena-desafio.png`) mostram quatro defeitos de coordenação:

1. **Escalas de pixel misturadas.** Na corrida, o cenário é desenhado com 1 pixel de arte = S pixels do aparelho
   (S = 4 num celular de densidade 2), mas o cavalo do molde sai em `round(k × 40 / 59)`, ou seja 3 pixels do aparelho:
   o pixel do cavalo é 3/4 do pixel da pista. Na tela de desafio o treinador (64 px, 56 de altura) fica uma vez e meia
   maior do que um humano ao lado de um cavalo deveria ser.
2. **Cenário genérico.** Céu de um tom, terra que parece ruído, arquibancada que se repete idêntica.
3. **Interface sem identidade.** Três fontes (Press Start 2P, Jersey 10 e a fonte 3×5 do canvas), painéis de CSS,
   Estábulo com meia tela vazia, rótulos cobrindo a pista.
4. **Marca borrada.** O logo é uma imagem do Canva reduzida (320×63, 64 cores, sem grade de pixel).

## 2. Pixel de arte e escala inteira

**Regra única: na tela, todo pixel de arte tem o mesmo tamanho, e esse tamanho é um número inteiro de pixels do
aparelho.** Nada é ampliado ou reduzido por fator não inteiro, nada é desenhado em "meia escala", e nenhum asset é
mostrado maior que o tamanho em que foi desenhado (se precisa ser maior, gera-se maior).

- **Escala `s`** (pixels do aparelho por pixel de arte): `s = max(1, round(L / 256))`, onde `L` é a largura da coluna
  do jogo em pixels do aparelho. A largura de arte é `floor(L / s)`; a sobra (até `s − 1` pixels do aparelho) vira
  margem, centrada.
  | Aparelho (largura CSS × densidade) | L | s | Largura de arte | 1 px de arte em CSS |
  |---|---|---|---|---|
  | 360 × 2 | 720 | 3 | 240 | 1,5 |
  | 393 × 2,75 | 1080 | 4 | 270 | 1,45 |
  | 412 × 2,625 | 1081 | 4 | 270 | 1,52 |
  | 360 × 3 | 1080 | 4 | 270 | 1,33 |
  | 480 × 1 (computador) | 480 | 2 | 240 | 2 |
- **Paisagem (computador, Steam, Steam Deck): grade de 640 × 360 px de arte** (regra do checklist da Steam em
  `docs/cronograma.md`, 2026-11-19): escala exata em 720p (×2), 1080p (×3), 1440p (×4) e 4K (×6); no Steam Deck
  (1280 × 800) fica 640 × 400 ×2, com mais pista na altura. Os mesmos assets servem aos dois formatos: em paisagem a
  tela mostra mais pista de lado (as camadas de 384 px repetem), a altura da cena de corrida (~330 px de arte) cabe nos
  360.
- **Largura de referência: 256 px de arte** (faixa aceita: 224 a 288). Tudo é desenhado para ler bem nessa largura; um
  aparelho mais largo mostra um pouco mais de pista, não um cavalo maior.
- **A mesma `s` vale para a tela inteira** (salvo as exceções escritas abaixo: a pista, a grade 2× do cenário parado e os
  tamanhos do pasto): canvas da corrida, cenas (desafio, estábulo), ícones, painéis, texto. Na
  interface HTML, o CSS recebe `--px: calc(s / devicePixelRatio * 1px)` e toda medida de arte é múltiplo de `--px`
  (bordas, cantos, ícones, alturas de botão). O `ui-test` confere em 2, 2,625 e 3 (a densidade 2,625 já mostrou
  emendas em `border-image`; por isso as molduras continuam em peças, não em `border-image`).
- **Exceção escrita (Grade 2, decisão do Vinicius em 2026-12-06): a pista da corrida tem grade própria.** É o único
  lugar do jogo com dois tamanhos de pixel em movimento na mesma tela (fora o pasto do Estábulo, exceção P1), e os dois
  continuam inteiros e sem suavização.
  - **Pista** (cavalos, cenário, piso, cercas e os efeitos do mundo: poeira, aura, anel, sombra, chuva, névoa): grade
    `sPista = s − 2`, nunca abaixo de 2 pixels do aparelho por pixel de arte (com `s ≤ 2`, `sPista = s`, e nada muda).
    Motivo: o cavalo do lote 96 (~116 px de arte de largura) é sempre 1:1 na grade de arte, e na grade da interface
    tomava mais de 40% da largura do celular; afastar a câmera não o diminui, a grade mais fina sim, sem perder nitidez.
    | Tela (CSS × densidade) | `s` (interface e HUD) | `sPista` | Cavalo na tela |
    |---|---|---|---|
    | 390 × 844 × 3 (celular) | 4 | 2 | 163 → 81 px de CSS |
    | 844 × 390 × 3 (celular deitado) | 3 | 2 | 122 → 81 px de CSS |
    | 1920 × 1080 × 1 | 3 | 2 | 366 → 244 px de CSS |
    | 1440 × 900 × 2 | 6 | 4 | 366 → 244 px de CSS |
    | 1280 × 800 × 1 | 2 | 2 | não muda |
  - **HUD e textos da pista** (placar de posição, barra de fôlego, minimapa, relógio/clima/piso, vento, selo
    CURVA/SUBIDA, "◀VOCÊ", "Nº" de quem chegou, setas de quem saiu da tela, balões de skill/GARRA!/CANSOU, faixa da
    skill, faixa e plaquinhas do Dado, faixa do lugar, FOTO DE CHEGADA, contagem): continuam na grade `s` da interface,
    do tamanho de sempre na tela. O **multiplicador do HUD** é `k = s / sPista` pixels da pista por pixel do HUD (2 no
    celular em pé; 1,5 em 3 → 2 e em 6 → 4; 1 quando as grades são iguais). O HUD é pintado direto no canvas visível,
    depois da cópia da pista, com a transformação inteira `s` e coordenadas inteiras (nunca reamostrado). O que vem do
    mundo (a caixa de cada cavalo, o focinho, a faixa da raia) é dividido por `k` e arredondado para o pixel do HUD, e
    todo o arranjo (balões que desviam, "◀VOCÊ" como obstáculo, faixas em cima ou no pé) é feito em pixels do HUD.
  - **Cenário no grão do mundo** (decisão B do Vinicius, 2026-12-07; substitui o "cenário no pixel da pista" do P0 do
    mesmo dia): as camadas de fundo (céu, nuvens, horizonte, meio, arquibancada, faixa de grama, cerquinha com o varal),
    a cerca de trás e a de dentro com a sombra dela, o piso e as divisórias das raias, as placas e o primeiro plano são
    desenhados com **pixel = `RaceFx.GRAO` = 2 px da pista** (o mesmo grão dos efeitos, abaixo). **O cavalo continua no
    pixel da pista (1).** Medidas na pista: a cerca de trás tem 16 px da pista (8 de arte × 2; era 8) contra ~86 do cavalo
    com jóquei, e a torcida da arquibancada fica com ~12 a 14 px por pessoa (era 6 a 7). Os mesmos assets servem: só o
    pixel do cenário dobra. No código: `mundo` do `Sprites.drawTrack` (o jogo manda `FX.GRAO`); `laneTop`, `laneH`, o HUD,
    o arco e a subida continuam medidos no pixel da pista.
  - **Céu e horizonte sempre na tela.** Presas ao topo da pista, as camadas no grão 2 pedem até ~125 pixels do cenário
    acima da pista para o horizonte; no PC deitado (1920 × 1080: 73) o céu e o horizonte saíam por cima. Quando o desenho
    do horizonte (a 1ª linha com 10% opaca) fica acima de 16 pixels do cenário do topo, ele desce até lá, com as nuvens e
    o sol (o sol vai por cima das nuvens, encostado nos morros e fora do HUD), e o meio desce até o desenho dele começar
    na metade da faixa entre esse céu e a faixa de grama (`Sprites.fundoNaTela`). Nada estica nem troca de ordem; o pé das
    camadas fica atrás da grama e da pista. Com céu bastante (o celular em pé), as camadas ficam no lugar de sempre.
  - **Placas do mundo** (distância, CURVA, SUBIDA/FIM, LARGADA, CHEGADA e o poste de chegada): continuam pintadas no
    cenário, atrás dos cavalos, no pixel do cenário (uma escala de pixel só por plano). Com o grão 2 a placa é a de
    sempre (Galmuri7, medidas de sempre) com o pixel dobrado, como a cerca. (No P0 de 2026-12-07, com o cenário no pixel
    da pista, a letra era a Galmuri11 Bold no tamanho nativo com as medidas ×1,6: continua no `drawTrack` para a pista
    sem o grão, `placaFonte: 'g11'`.)
  - **Grão dos efeitos do mundo** (P0 de 2026-12-07): pingos, respingos, folhas, névoa, aura de tipo, rastro, poeira e a
    hachura da subida usam `RaceFx.GRAO = 2` pixels da pista por pixel do efeito (a escala do cavalo de 96 px em relação
    à caixa 40 × 32 antiga). Com 1 px da pista, no celular eles ficavam com 0,67 px de CSS (some na tela).
  - **Relevo**: a subida (`hillLiftAt`, escala `k`) e o arco da curva (`arcoK` até `k`) sobem `k` vezes mais em pixels
    da pista: na tela, a mesma altura de antes (a do P0; com o cenário no grão 2 a amplitude não dobra). Os degraus são
    múltiplos do grão (`Sprites.passoGrao`): a cerca, o piso e os pés dos cavalos sobem juntos.
  - **Hachura da subida: não existe com a região** (pedido do Vinicius, 2026-12-08, "Remova esse serrilhado"). A
    listra diagonal de 1 célula (grão 2) no tom escuro do piso (`SC.dark` no clima: a cor do contato da sombra, ou o
    contorno `#2e222f` na chuva; ΔL* de −18 a −45 do chão) se tocava só pelas quinas e lia como uma escada de pixels
    escuros atravessando a pista. A subida é dita pelo **relevo** (a pista, a cerca e os cavalos sobem em degraus), pelas
    **linhas amarelas tracejadas** de início e fim, pela placa **SUBIDA/FIM** na cerca, pela etiqueta **▲SUBIDA** do HUD
    e pelo trecho amarelo do minimapa. Regra: nada de padrão diagonal de células soltas sobre o piso, e nunca o tom da
    sombra (1 ou 2 degraus abaixo do chão) como desenho do piso. `Sprites.hachuraDaSubida(piso, clima, comRegiao)` dá
    `null` com a região (o fx-test confere em todo piso e clima); sem ela (desenho por código), as listras brancas a 7%
    de antes (3 células a cada 10). Estudada e recusada: faixas largas 1 degrau acima na rampa do piso (ΔL* +12 a +17,5,
    30% da pista; disputa com as manchas claras e os cavalos, e some na areia no sol e na névoa).
    A linha **azul-clara tracejada** vertical é a marca de início/fim de **curva** (`#8fd3ff`), intencional, como a
    amarela da subida.
  - **Altura**: o que é medido "na tela" (a altura do HUD, o piso da raia, o teto da cena) vale `k` vezes em pixels da
    pista, e a cena ocupa na tela a mesma altura de antes. **Raia (decisão R3 do Vinicius, 2026-12-07):** de 13 × `k`
    (12 × `k` no compacto) até o teto **26 × (1 + (k − 1) / 2)** px da pista (`RaceFx.tetoRaia`): 39 no celular em pé e
    33 no PC 1920 × 1080 (eram 52 e 39, a raia de 26 da interface × `k`, alta demais para o cavalo de 96). O que a raia
    perde vira cenário acima da pista (o teto do topo sobe `n` × a perda; `RaceFx.raiasDaPista`), e o topo da pista fica
    num múltiplo do grão. O cenário não estica: o que sobra em cima é céu.
  - No código: `gradeDaPista` e `GRADE_PISTA` (`prototype/src/game.js`), `layout()` do `createRaceView` e `placaFonte`,
    `hillScale` e `grao` do `Sprites.drawTrack`. O seletor da gaveta DEV compara a −2 (a do jogo) com a −1 e com a antiga.
- **Exceção E1 (2026-12-09), grade 2× (spec do Rancho e do Estábulo): o cenário parado do Rancho e do Estábulo
  pode ser assado numa grade 2× mais fina.** É só o fundo que não se mexe: com a grade da interface `s`, a cena parada
  é desenhada uma vez com `s / 2` pixels do aparelho por pixel de arte e fica nítida, sem suavização. Cavalos, ícones, NPCs
  que andam e tudo o que anima continuam na grade normal `s`. Com a escala de aparelho (`gradeS`) ímpar a grade fina não
  entra: `s / 2` daria meio pixel de aparelho, e a cena inteira usa a grade normal.
- **Exceção E1 (2026-12-09): ícones de 16 px podem aparecer em 2×** (32 px de arte) nos botões do Estábulo e no
  retrato do NPC do balão de fala, sempre em múltiplo inteiro da grade `s` e sem suavização. Fora desses dois lugares, o ícone continua no
  tamanho nativo.
- **Exceção P1 (2026-12-16), tamanhos do pasto (spec do pasto §6): os cavalos do pasto do Estábulo têm até quatro
  tamanhos na mesma cena**, para dar profundidade. Com a grade da interface `k`, em pixels do aparelho por pixel do molde:
  o da frente `floor(1,5 k)`, até dois no meio `k`, o resto ao fundo em `k − 1` e `k − 2` (nunca abaixo de 1; com `k = 1`
  numa cena baixa, a frente fica em 1 para as orelhas não chegarem às tábuas da cerca). Todos inteiros e sem suavização;
  o pé de cada um sai da lei do horizonte (o menor mais alto). O fundo leva um véu de ar (7% e 17% de céu) e o contorno
  `2e222f` clareado (12% e 36%), como o celeiro e a serra. Cenário, ícones, plaquinhas e tábuas seguem na grade `k`.
- **Exceção P1 (2026-12-16), estendida ao Rancho (2026-12-20): os cavalos da cerca do Rancho usam um número inteiro de
  pixels do aparelho por pixel do molde** (`Rancho.escalas`), que em telas baixas é menor que o da grade do jogo: `k`
  quando a cena comporta o molde inteiro e `k − 1` (nunca abaixo de 1) quando não comporta. No PC com `k ≤ 2`, onde
  `k − 1` seria metade do cavalo ou menos, o cavalo fica em `k` e a cerca mostra 2 cavalos em vez de 3 (V3 da revisão de
  20/12). Sem suavização; o cenário segue na grade `k`.
- **Desenho em resolução de arte.** Cada quadro da corrida é desenhado num canvas fora da tela do tamanho da arte
  (ex.: 270 × 320) e copiado para o canvas visível com um único `drawImage` ampliado `s` vezes (`sPista` na pista da
  corrida), sem suavização. Nunca `fillRect(x × S, …)` em resolução do aparelho (a exceção é o HUD da pista, acima:
  transformação inteira e coordenadas inteiras, quando a pista é mais fina que a interface).
- **Câmera e paralaxe em pixel inteiro.** A posição de cada camada é arredondada para o pixel de arte antes de desenhar
  (cada camada tem o seu arredondamento; o tremor de 1 px entre camadas é aceito e esperado em pixel art).
- **O molde do cavalo define a escala:** 1 pixel do molde (64 × 64, já pago e aprovado) = 1 pixel de arte. Com 59 px de
  largura útil, o cavalo ocupa cerca de 23% da largura da tela em retrato (hoje, cerca de 22%).

## 3. Paleta fechada

**Paleta-mestra: Resurrect 64** (Kerrie Lake, 64 cores, lista pública em lospec.com/palette-list/resurrect-64). Teste
de 2026-11-20: os treinadores e os ícones do PixelLab quantizados para ela mantêm a leitura (o vermelho fica um pouco
mais quente). Uma lista de cores não é obra protegida; o crédito à autora vai na tela de créditos, por cortesia.

```
2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff
6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b fb6b1d f79617 f9c22b 7a3045
9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c
239063 1ebc73 91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65
0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff 45293f
6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454
f04f78 f68181 fca790 fdcbb0
```

- **Toda cor na tela sai dela**, inclusive pelagens (a recoloração dos moldes escolhe da paleta), sedas, efeitos,
  texto e interface. Fora da paleta só o que é do sistema (o teclado, o seletor de arquivo).
- **Cada região usa no máximo 32 cores** da mestra (lista no arquivo da região). Isso dá unidade a cada lugar sem
  perder a do jogo.
- **Papéis fixos** (os tokens do `game.css` passam a apontar para eles):
  | Papel | Cor | | Papel | Cor |
  |---|---|---|---|---|
  | contorno e tinta | `2e222f` | | texto claro | `c7dcd0` (destaque `ffffff`) |
  | fundo da interface | `313638` → `374e4a` → `547e64` | | ouro | `f79617` / `f9c22b` / `fbb954` |
  | madeira | `4c3e24` / `9e4539` / `cd683d` | | ganho / perda | `91db69` / `e83b3b` |
  | Fogo | `ea4f36` / `fb6b1d` / `f79617` | | Água | `4d65b4` / `4d9be6` / `8fd3ff` |
  | Grama | `239063` / `1ebc73` / `91db69` | | foco (acessibilidade) | `8ff8e2` |
  | Comum / Mágico / Raro | `9babb2` / `1ebc73` / `4d9be6` | | Lendário / Mítico | `f79617` / `905ea9` |
- **Rampas de sombra**: cada material tem 3 a 5 tons em ordem de valor; a sombra desce um degrau da rampa e puxa para
  o violeta (`45293f`, `694f62`), nunca para o preto.
- **Sem alfa parcial nos sprites**: pixel é opaco ou transparente (alfa 0 ou 255). Translucidez de efeito (névoa,
  véu de chuva) é feita por **troca de paleta** das camadas, pré-desenhadas por clima no início da corrida, ou por
  pontilhado em xadrez de 50%. O clarão do relâmpago é a única camada de tela inteira com alfa, por no máximo 0,3 s.
- **Exceção E1 (2026-12-09), luz e alfa parcial: uma camada de luz suave, com alfa parcial, por cena do Rancho e
  do Estábulo.** É a segunda exceção ao "sem alfa parcial" (a primeira é o clarão do relâmpago, que segue valendo). Só **uma** camada de luz
  por cena, por cima do cenário; as cores dela saem da Resurrect 64 (as mais próximas do tom de luz desejado) e as
  outras camadas continuam com alfa 0 ou 255. Os cavalos recebem **no máximo 40%** da tinta da luz, para a pelagem
  continuar legível. Não vale para sprite, ícone, texto nem para a corrida.

## 3a. Riqueza dentro da grade (só código)

_Caminho 1 da "arte mais rica", aprovado pelo Vinicius em 2026-12-01 pela folha antes|depois do jogo real. Nenhuma
imagem gerada: mais tons e mais textura na mesma grade, com as cores que a paleta já tem._

Técnicas aceitas, e o limite de cada uma:

- **Tons vizinhos da mesma rampa.** O detalhe usa o degrau de cima e o de baixo do material (a rampa do `luz.js`),
  nunca uma cor de outra família. No piso da corrida os tons saem do chão que o clima escolheu (V4), andando na rampa
  dele: a ordem de valor vale em todo clima. São de 3 a 5 tons conforme o piso e o clima (o chão no topo da rampa, como
  a areia no sol, não tem tom mais claro para usar).
- **Pontilhado ordenado (Bayer 4 × 4) só na borda das massas.** A mancha tem miolo e uma borda que some em
  pontilhado; nada de pontilhado cobrindo uma área inteira. Numa cena ampliada (a vitrine do Estábulo mostra a cena
  em 3×) o pontilhado fica graúdo: lá ele se limita à borda da luz e da sombra.
- **Textura com sentido de material**: sulcos e pedrinhas na terra, folhas e listras de corte na grama, ondas de
  vento na areia, veio no sentido da tábua, fios de palha na diagonal. Sempre com a luz de cima e da esquerda (§4).
- **Leitura do cavalo primeiro (integração, Regra 14).** No piso **não há mancha escura**: as manchas são só claras, e o
  escuro fica em detalhes de 1 px (riscos, grãos), que só entram quando o chão não tem 2 tons mais claros para usar.
  Com o chão claro do V4 (L* ≥ 67), a pior janela do tamanho do corpo do cavalo também fica clara; nenhum tom chega a
  menos de 20 de L* do contorno `2e222f`; os tons mais escuros que o chão não passam de 12% de nenhuma janela. O
  detalhe escuro fica 2 degraus abaixo do chão, nunca 1: 1 degrau é a cor da **sombra projetada** do cavalo, que assim
  não se confunde com nenhum tom do piso. A divisória das raias também não é nenhum tom do piso. O `fx-test` e o
  `arte-check` conferem tudo isso em todo piso e clima.
- **Desenhar uma vez.** O piso é um ladrilho de 256 px (as manchas não se repetem à vista no celular) cujo desenho é
  calculado uma vez por piso, em fatias (no aquecimento geral das telas e na tela "Largar!"); cada clima só troca as
  cores. A cerquinha com o varal é
  uma camada pré-desenhada por região e clima (§9: mais 1 camada, 1 ou 2 cópias por quadro). O retoque do Estábulo é
  feito no build. Nada disso roda a cada quadro.
- **Máscara por material no retoque de imagem pronta.** O retoque por código de uma cena (Estábulo: veio, palha, luz
  dos lampiões) escolhe o pixel pela cor do material **e** fica fora das caixas do manifesto (`animacao.json`,
  `retoque.fora`: sela, balde, arreio, placas, fardos). Onde a animação ambiente cicla cores (os lampiões), só entra a
  luz e o conjunto dos pixels que tremulam fica o mesmo. A sombra na palha é rala (1 pixel em 4, no máximo) e só a meio
  caminho entre dois lampiões. Ele só reusa cores que a cena já tem (a contagem de cores não sobe) e roda no build,
  fora do jogo. (A cena do Estábulo saiu do jogo com o pasto, P3 de 2026-12-16, e o retoque dela junto; a regra fica
  para o próximo retoque de imagem pronta.)
- **Camada de código com a paleta da região.** A cerquinha e o varal usam só cores da lista de 32 da região
  (`arte-paleta.mjs`); o `arte-check` confere as duas coisas (a lista com até 32, e a camada dentro dela). Objeto do
  plano da pista: sem contorno `2e222f`, borda no tom escuro da madeira (§5).
- **Cavalo em 3 tons no corpo.** Além do fio de luz e da sombra do molde, a pelagem ganha um plano de luz no dorso
  (2 px cheios e 1 em xadrez) e um plano de sombra na barriga (1 px cheio e 1 em xadrez), só nas massas (coluna com 5
  px ou mais de pelagem-base seguida: a base nunca some da coluna) e só a partir da borda da silhueta (um contorno de
  dentro, como a linha da coxa, não conta como borda). Patas, focinho e cauda ficam com o fio; com jóquei, sela e crina
  por cima sobra pouco dorso à vista e o plano é pequeno. O contorno e a silhueta não mudam.
- **Ícone com mais tons**: até 6 tons do material mais o contorno `2e222f` fechado, desenhado no mapa de código
  (`icones16-mapas.mjs`). Feito no do Ouro; os outros, um a um, quando valer.

Fica fora deste caminho: o céu. O pontilhado entre as faixas existe, mas a camada de nuvens de cada região é uma imagem
opaca que cobre o céu; céu mais rico depende dessa imagem.

## 3b. Marcas e pelagem do cavalo (técnica híbrida, 2026-12-06; manta, rosilho e pelagens genéticas, ondas 1 e 2, em 2026-12-07)

Vale para os moldes de 96 px (`prototype/assets/pixellab/novos96/`). Decisão e motivo em `docs/memoria/decisoes.md`
(2026-12-06 e 2026-12-07); código em `prototype/src/marcas.js` (seção "PELAGEM HÍBRIDA") e `prototype/src/genes.js`
(as cores); testes: `node prototype/tools/pelagem-test.mjs` e `node prototype/tools/genes-test.mjs`.

**Nomes.** Na interface e no wiki as pelagens têm o nome do desenho: **Pampa** (id `malhado`), **Manta** (id
`pintado`) e **Rosilho** (id `ruao`); da onda 2, **Leopardo**, **Oveiro**, **Salpico** (ids iguais aos nomes) e, na
cara, **Malacara**; as patas são **calçados** ("Sem calçados", "Calçado baixo traseiro", "Calçado
baixo nos quatro", "Calçado alto traseiro", "Calçado alto nos quatro"; não se escreve mais "N meias"). Os ids de
`GameData.MARCAS` e do save não mudam.

- **A marca é do corpo, não da tela.** Cada quadro tem um mapa do corpo tirado das juntas do esqueleto (o que o
  PixelLab devolveu no galope e no esforço; no parado e no retrato, juntas anotadas à mão em
  `prototype/tools/pelagem-anotacoes.json`). Todo pixel de pelagem tem uma coordenada no referencial do tronco
  (origem no quadril, eixo até o peito, unidade = o comprimento do tronco). A marca é desenhada nessa coordenada: não
  desliza com a sela nem "nada" quando o cavalo galopa. Meta medida: a malha se afasta do tronco no máximo 1,5 px nos
  24 quadros de galope e esforço (pampa, manta e a massa do rosilho; a divisa do rosilho com a cabeça e as canelas
  fica a até 1,5 px da linha das juntas).
- **Malha é desenho, não ruído.** As malhas do pampa são máscaras desenhadas à mão numa grade de 72 × 56 células
  (1 célula = 1/32 do tronco), lidas com interpolação; a semente do cavalo escolhe o desenho (A, B ou C) e o deforma
  um pouco (deslocamento, escala, borda, ondulação lenta). Desenho novo: acrescentar uma variante em `DESENHOS` e
  conferir nos 3 portes, nos 26 quadros. Regras da borda: sem pixel solto, sem furo de 1 px, sem ilha com menos de 8
  px; a malha não entra na cabeça, na canela nem na perna de lá; a borda de trás da malha da espádua se afasta da
  cilha (borda colada na cilha parece um corte reto).
- **Branco em 4 tons** da paleta-mestra: `ffffff` (luz), `c7dcd0`, `9babb2`, `7f708a`. O tom segue a luz da pelagem:
  parte do tom que a pelagem tem ali (base 0, sombra 1, sombra funda 2) e desce 1 degrau na borda de baixo/direita
  da malha, sob o jóquei e a sela e na barriga. O creme `f1e9d4` das marcas antigas (fora da paleta) não é mais usado
  nos moldes de 96.
- **Calçados por junta.** O branco da perna vai do casco até uma altura medida na própria perna (baixo: a metade de
  baixo da canela; alto: até pouco acima do jarrete/joelho), em qualquer pose. Tabela: 0 nenhum · 1 dois traseiros
  baixos · 2 quatro baixos · 3 dois traseiros altos · 4 quatro altos.
- **Perna de lá acinzentada.** O calçado da perna de longe fica 2 degraus abaixo do de perto (`TOM_LONGE`; o DEV da
  corrida solo compara com 1). É o que separa as duas pernas quando se cruzam.
- **Cascos e focinho.** Casco claro (a cor de detalhe do cavalo) só sob calçado, e o da perna de lá 1 degrau abaixo;
  casco escuro (`625565`) nas pernas sem calçado; focinho escuro (`3e3546`).
- **Manta (appaloosa).** Branco sobre a garupa, pendurado no dorso: uma máscara da mesma grade das malhas
  (`manta-A`, `B` ou `C` em `DESENHOS`; a semente escolhe e deforma um pouco; a semente 0 é a `A` sem deformar), com
  os mesmos 4 tons de branco e as mesmas regras de borda. As **pintas** são da cor da pelagem e nascem inteiras:
  cada uma é um carimbo de forma fixa (3 a 7 px, irregular, `FORMAS_PINTA`) preso a um ponto da máscara; ela só é
  desenhada se cabe toda dentro do branco (tenta os 4 pixels mais perto do ponto), sem encostar na borda da manta
  nem em outra pinta e sem deixar um pixel branco isolado; a pinta que isola um pedaço pequeno de branco sai inteira
  (o mesmo pós-passe do leopardo: nada de ilha). Pinta não é furo: fica a 1 px ou mais da borda. Se o jóquei ou a
  sela cobrem o ponto, a pinta some inteira (não aparece meia pinta). A manta não entra na cabeça, no pescoço nem na
  canela.
- **Pintas irregulares e borda suave (2026-12-07; manta e leopardo).** As formas das pintas e das rodas são
  **desenhadas à mão** e irregulares — ovais de cantos cortados, feijão, gota, a dupla (duas pintas encostadas) e os
  espelhos delas —: **nenhuma enche a própria caixa** (nada de retângulo cheio) e **nenhuma é a cruz "+" simétrica**.
  O carimbo fica centrado no ponto da pinta (a origem é o pixel da forma mais perto do centro dela). Os índices 0–6 de
  `FORMAS_PINTA` guardam o papel das formas de antes (a manta tem pontos postos à mão). **O branco em volta da pinta
  agora escurece, mas só no degrau** (substitui a regra "o branco em volta das pintas não escurece"): o pixel branco
  com 2 ou mais vizinhos em cruz na pinta — o canto cortado, o dente da dupla — ganha 1 tom intermediário, um branco
  mais escuro da paleta-mestra (`9babb2`/`7f708a` a partir do `ffffff`/`c7dcd0`). **Nunca o anel inteiro** (isso é
  pillow shading). O tom faz parte do carimbo: entra e sai com a pinta. Escolha pelo valor: **2 degraus** abaixo do
  branco do lugar nas pelagens escuras, **1 degrau** nas claras (palomino, baio, cremelo: base com luminância acima de
  0,5 — 2 degraus ficariam "sujos"), e o tom tem de ficar **entre** o branco do lugar e a pinta (mais claro que ela);
  sem lugar, nada (o cremelo fica sem). Constantes em `BORDA_SUAVE`. O rodado não leva borda suave; as manchas
  grandes (pampa, oveiro, salpico) também não.
- **Rosilho.** Não é textura: é a pelagem trocada de rampa. O corpo (tronco, pescoço, coxas e pernas até o
  jarrete/joelho) usa uma rampa neutra de 4 tons da paleta-mestra, no mesmo degrau de luz que a pelagem tinha ali;
  a cabeça (do focinho até a garganta) e as canelas ficam na cor de base. Rampas (luz, base, sombra, sombra funda):
  **rosilho** `ab947a` `966c6c` `694f62` `45293f` (pelagens quentes) e **azulego** `9babb2` `7f708a` `625565`
  `3e3546` (pelagem preta ou escura, luminância abaixo de 0,30, e pelagens frias, azul ≥ vermelho). Numa pelagem
  clara a rampa sobe um degrau (até `c7dcd0`/`ffffff`) para o corpo nunca ficar mais escuro que a cabeça
  (`rampaRuao`). **Divisa em franja de dentes, sem xadrez** (2026-12-07, no lugar da faixa de 3 px em xadrez de
  1 px): na garganta e acima do jarrete/joelho a cor de base avança sobre o rosilho em dentes de 2 px de largura e
  0 a 3 px de altura, numa ordem fixa presa ao osso (`DENTES_ROSILHO`: é desenho, não ruído), dentro do mesmo
  membro; depois os pedaços pequenos passam para o lado vizinho. Meta medida: xadrez (células 2 × 2 alternadas) em
  no máximo 6‰ dos pixels de pelagem no galope (medido: 0,6 a 1,3‰, o mesmo do cavalo liso) e nenhum pixel solto na
  divisa. Sem salpicos: o rosilho é tom, não textura. Calçado, cara, casco e focinho são desenhados por cima, iguais
  aos de um cavalo liso.
- **Cor por genes (2026-12-07).** O cavalo com `genes` (potro novo) não é pintado pela `palette`: usa a **receita**
  da pelagem (`Genes.fenotipo` → `opts.pelagem`), sempre com cores da Resurrect 64 — a rampa do corpo de 4 tons
  (luz, base, sombra, sombra funda), a cor da crina, as pontas e, no tordilho médio, o rodado. A tabela das rampas
  está em `Genes.RAMPAS` e na spec `docs/superpowers/specs/2026-12-07-pelagens-geneticas-design.md` §5. Pelagem
  nova = uma linha nessa tabela e uma regra no `fenotipo`; nunca uma cor fora da paleta-mestra, nunca uma máscara
  por cor. Cavalo sem `genes` (catálogo, rival, save antigo) continua pintado pela `palette`, idêntico ao de antes
  (`pelagem-antigos.mjs --check`).
- **Pontas.** São um "calçado" na cor das pontas, nas 4 pernas, pela mesma junta e pelo mesmo rótulo de perna dos
  calçados brancos: do casco até pouco acima do jarrete/joelho (no tordilho, só a canela), no degrau de luz que a
  pelagem tem ali. O calçado branco fica por cima; se ele chega a menos de 0,25 do alto das pontas
  (`PONTAS_FOLGA`), as pontas daquela perna não aparecem (não sobra uma tira escura entre o branco e o corpo). Num
  rosilho com pontas, a perna inteira da divisa do rosilho para baixo é ponta. Sem pixel de ponta solto.
- **Rodado (tordilho médio).** Rodas claras **inteiras**: cada uma é um carimbo de forma fixa (5 a 9 px, irregular,
  `FORMAS_RODA`), 1 degrau acima do tom do corpo e de um tom só, preso a um ponto fixo do referencial do tronco
  (grade com tremor, pela semente do cavalo: `rodasDe`). A roda só é desenhada se cabe toda na pelagem do corpo, a
  1 px ou mais de outra roda; se o jóquei, a sela, uma marca branca ou as pontas cobrem o lugar, ela some inteira.
  Nunca uma roda de 1 px, nunca pontilhado em xadrez. Fica fora da cabeça e da parte de baixo das pernas; o rosilho
  cobre o rodado.
- **Cara:** estrela e listra como antes; a frente é a faixa do chanfro (junto ao perfil da frente da cabeça). A
  **malacara** (onda 2) é a zona da cara inteira branca, com o focinho rosado `fca790`; é também a cara do oveiro e
  do salpico. Pedaço da cara com menos de 8 px solto do resto sai; furo de 1 px na beira fecha.
- **Leopardo (onda 2).** O corpo inteiro nos 4 brancos (menos o fim das canelas) com pintas da cor da pelagem: os
  mesmos carimbos inteiros da manta (`FORMAS_PINTA`), numa grade com tremor pela semente (`leopardoDe`). A pinta do
  tronco é presa ao **referencial rígido do tronco**, não ao (U, V): perto das pernas o (U, V) é puxado pelos ossos
  delas e a pinta andaria. Pinta só num pedaço de branco de 24 px ou mais, nunca num filete entre contornos; a pinta
  que isola branco sai inteira. Meta medida: cada pinta a até 1,5 px do lugar (semente 0), todas inteiras. As pintas
  somem e voltam inteiras quando o branco do quadro não as comporta (como as rodas do rodado), com a borda suave
  junto.
- **Oveiro (onda 2).** Branco **horizontal**: uma malha no flanco (desde a garupa) e outra no pescoço, de borda
  recortada (`OVEIROS`, 3 desenhos; semente 0 = A sem deformar). Nunca cruza o dorso (é o que o separa do pampa, que
  cruza), **pernas escuras** (na coxa e na perna o branco só fecha furo de 1 px) e cara branca.
- **Salpico (onda 2).** Branco **de baixo para cima**: as 4 pernas inteiras com cascos claros, a coxa e o braço da
  ponta para baixo, a barriga e o peito abaixo de uma linha desenhada (`SALPICOS`, 3 alturas), e a cara branca. A
  divisa da barriga fica a até 1,5 px do lugar. A limpeza da borda vê o calçado como branco (sem faixa escura na
  perna).
- **Correção à mão quando o automático erra.** Onde o rótulo de perna de um quadro sai errado (pernas que se cruzam,
  cascos encostados, contorno da cauda), corrige-se por retângulo na tabela `correcoes` do `pelagem-anotacoes.json` e
  regrava-se o dado (`node prototype/tools/pelagem-dados.mjs`). Não se retoca o PNG do molde para isso.
- **Custo.** O mapa do corpo é calculado uma vez por molde e quadro; o molde pintado, uma vez por cavalo e quadro
  (§9: nada disso roda por quadro de tela).
- **Vistas de frente e de costas (cena do desafio; 2026-12-09).** As vistas do Meshy (64 × 64) não têm esqueleto: as
  marcas entram por uma **máscara por região feita à mão**, por molde e por vista (`Marcas.VISTAS` e
  `Marcas.camadaVista`; só os 3 moldes ligados têm tabela), com os mesmos códigos e as mesmas cores do perfil. Pintas
  inteiras de `FORMAS_PINTA` em grade de 5 px, escolhidas no mapa parado (não piscam com o idle); pampa em **faixas que
  cruzam o dorso**; rosilho como no perfil (cabeça e canelas na cor de base); calçados por perna, com a perna de longe
  **1 tom** abaixo (no perfil são 2); o tom do branco segue a sombra do molde **sem o pontilhado do 3D** (moda 3 × 3);
  rodas do rodado em grade de 6 px; estrela de 3 px em L; de costas a cara não aparece. O jóquei (seda e pele), o olho
  (1 × 2 px, só de frente) e as orelhas dessas vistas saem da mesma tabela, por ferramenta
  (`arte-desafio-ancoras.mjs` e depois `arte-desafio-moldes.mjs`): não se retoca o PNG da vista à mão.

## 4. Perspectiva e luz

- **Vista lateral**, cavalos correndo da esquerda para a direita. O chão da pista é visto de leve de cima (as raias se
  empilham: a de cima é a mais distante), **sem diminuir o tamanho** com a distância. Desenha-se de trás para a frente:
  céu → horizonte → meio → arquibancada → cerca de trás → pista e cavalos (da raia de cima para a de baixo) → cerca da
  frente → primeiro plano → efeitos → texto.
- **Luz do sol de cima e da esquerda** (de trás do cavalo, a uns 45°). Brilho nas bordas de cima e da esquerda,
  sombra embaixo e à direita. Sombra no chão: elipse achatada de 2 tons sob os cascos, deslocada 2 px para a direita.
  Vale para os assets gerados (o prompt pede "light from the upper left") e para os de código.
- **Perspectiva atmosférica em 3 degraus**: horizonte (contraste baixo, cores puxadas para o céu), meio (contraste
  médio), plano da pista (contraste cheio). O primeiro plano pode ser mais escuro que a pista, para emoldurar.
- **Horário-padrão**: tarde clara. Os climas mudam a paleta das camadas (sol: quente; nublado: dessaturado; chuva: frio
  e escuro; névoa: claro e lavado), não o desenho.

## 5. Contorno

- **Personagens, cavalos, jóqueis, objetos com que se interage e ícones**: contorno de 1 px fechado na cor `2e222f`.
  Nunca preto puro, nunca 2 px. Na borda iluminada o contorno pode clarear para o tom escuro da própria rampa
  (contorno seletivo), desde que a silhueta continue fechada.
- **Cenário: sem contorno.** Separação por valor e cor. Objetos do plano da pista (placas, poste da chegada, cerca)
  podem ter contorno de 1 px no tom mais escuro da sua rampa.
- **Exceção E1 (2026-12-09): contorno colorido nas construções do cenário, mesmo sendo clicáveis.** Só os prédios
  do Rancho e a baia do Estábulo: o contorno de 1 px sai no tom escuro do vizinho, em vez do `2e222f` que a regra acima manda para todo objeto com que se interage. Personagens, cavalos e ícones seguem
  com `2e222f`; o cenário que não é construção segue sem contorno.
- **Interface**: contorno externo de 1 px `2e222f` e bisel de 1 px (claro em cima e à esquerda, escuro embaixo e à direita).

## 6. Fonte

**Refino de 2026-11-23 (escolha do Vinicius, opção "Nunito + azul"):** a interface em HTML passou para a **Nunito**
(The Nunito Project, OFL 1.1; subconjunto latino em WOFF2 do @fontsource/nunito 5.1.0, embutido no build): ExtraBold
(800) nos títulos, saldo e números, SemiBold (600) no resto, nos mesmos tamanhos da escala (`--t-*`: 12, 10 e 8 × `--px`).
A Galmuri deixava as telas com cara de "coisa antiga". Junto veio o tom azul dos painéis (`--noite` 323353, `--painel`
3e3546, `--painel-2` 484a77, `--painel-3` 4d65b4, `--linha` 4d9be6, texto branco), todo da Resurrect 64. **A Galmuri
continua no canvas da corrida** (balões, HUD do céu, placas, contagem), pelo atlas de glifos; a tabela abaixo vale para ele.

**Exceção E1 (2026-12-09):** a fonte fica como na decisão de 23/11 (Nunito + azul), sem mudança; os painéis do
Rancho e do Estábulo passam a **madeira** (a rampa de madeira da paleta, §3), em vez do azul dos outros painéis.

**No canvas da corrida: Galmuri** (Minseo Lee, licença OFL 1.1 sem nome reservado; github.com/quiple/galmuri). Três
tamanhos da mesma grade e da mesma autora, desenhados pixel a pixel, com Bold de verdade e o português inteiro
(á à â ã é ê í ó ô õ ú ü ç, maiúsculas acentuadas, º e ª do "1º lugar"). Comparação com Jersey, Micro 5, m5x7, Pixel
Operator e Press Start 2P em `docs/arte/fontes-comparacao.png` (renderizadas no tamanho nativo, alfa binário, ampliadas 3×).

| Uso | Fonte | Tamanho (px de arte) | Maiúscula | Entrelinha |
|---|---|---|---|---|
| Títulos, saldo, números grandes, botões principais | Galmuri11 Bold | 12 | 11 | 16 |
| Narração, nomes, botões de texto | Galmuri11 | 12 | 11 | 14 |
| Texto secundário da interface (vizinhos, horários, legendas) | Galmuri9 | 10 | 9 | 14 |
| Texto pequeno na pista (balões, "VOCÊ", HUD do céu) e legendas | Galmuri7 | 8 | 7 | 10 |

- **Sai**: Press Start 2P, Jersey 10 e a fonte 3×5 do canvas.
- Só nos tamanhos da tabela, sem ampliar. Para um título maior (tela inicial, placa de vitória) usa-se a Galmuri14
  (maiúscula de 14) ou letras desenhadas como arte (o logo), nunca a fonte ampliada.
- **Subconjunto latino** (os arquivos originais têm 2,6 a 4,6 MB por causa do coreano; com `pyftsubset` ficam em poucos
  KB). No canvas, um atlas por tamanho gerado no build (PNG + JSON de larguras).
- Texto claro sobre escuro tem sombra de 1 px `2e222f` embaixo e à direita, nunca contorno de 4 lados (engrossa e embola
  os acentos). Entrelinha com folga de 2 px acima da maiúscula, para o acento.
- Crédito e licença OFL das duas fontes (Nunito e Galmuri) na tela de créditos (exigência da licença).

## 7. Tamanhos por categoria (em pixels de arte, mostrados 1:1)

| Categoria | Quadro | Medidas | Observação |
|---|---|---|---|
| Cavalo com jóquei (corrida, galope de 9 quadros) | 64 × 64 | ~59 × 41 úteis (esguio 52 × 41, robusto 62 × 47) | moldes atuais; recoloridos na paleta |
| Cavalo parado e retrato | 64 × 64 | ~60 × 52 úteis | mesmos moldes; o retrato aparece 1:1 (96 px CSS a 1,5) |
| Personagem de corpo inteiro na cena (treinador, jóquei a pé) | 32 × 48 | 38 a 42 de altura | o cavalo parado tem ~52 px até as orelhas (≈ 2,3 m): 1 m ≈ 23 px, e uma pessoa de 1,75 m ≈ 40 px. Os treinadores de hoje têm 58 a 64 px: 1,5 vez grandes demais |
| Busto para diálogo e cartões | 64 × 64 | | gerado à parte, no mesmo estilo; não é o corpo ampliado |
| Ícone de interface | 16 × 16 | | os de 32 × 32 de hoje são refeitos em 16 (não reduzidos) |
| Ícone na pista (balão de skill, clima) | 8 × 8 | | |
| Objeto de cenário (placa, poste, torre, barraca) | até 64 × 96 | | no plano da pista, mesma escala dos cavalos |
| Camada de paralaxe | 384 de largura (emenda invisível nas pontas), altura livre | | mais larga que a tela (≤ 288): basta uma cópia e meia por quadro. Na Grade 2 a tela tem 560 a 585 px da pista: as cópias alternam direta e espelhada (período 768; P0 de 2026-12-07), e nada de luz ou texto que denuncie o espelho na arte nova das camadas |
| Painel 9-fatias | cantos 8 × 8, bordas de 1 a 4 px | | peças recortadas por script, cantos nunca esticados |
| Botão | altura mínima = 48 px CSS em pixels de arte, arredondada para cima | | 32 px de arte a 1,5 CSS; 36 a 1,33 |
| Raia | 20 a 24 de altura | | o cavalo (41 a 47) ocupa duas raias; raias de baixo cobrem as de cima. Na pista da Grade 2 (cavalo de 96): 13 × k até 26 × (1 + (k − 1) / 2) px da pista (R3, §2) |

## 8. Efeitos e texto na pista

**A faixa das raias** (do pé da cerca de trás ao topo da cerca da frente) é do jogo, não do texto. Nela entram só:
1. o **marcador do jogador** (seta pequena com "VOCÊ" sobre o seu cavalo; um só);
2. **no máximo 2 balões de skill ao mesmo tempo**, de uma linha, ícone 8 × 8 + nome curto, presos ao cavalo, por ~1,5 s;
3. **efeitos presos ao cavalo** (poeira, rastro do elemento, linhas de velocidade, brilho do contorno), sempre atrás do
   cavalo ou em volta dele, nunca sobre o jóquei.

Todo o resto sai da pista:
- **No céu** (faixa reservada de ~24 px no topo): tempo, posição, clima, minimapa e as faixas grandes (Dado da Sorte,
  lugar na chegada). O céu não tem jogo; a faixa do Dado nunca desce para as raias.
- **Abaixo da pista** (HTML): ordem dos corredores, distâncias, narração.
- **No cenário**: placas de distância e "CURVA" são objetos pintados na cerca de trás, não etiquetas flutuantes.
- **Fora da tela**: quem sai pela borda vira uma seta de 5 × 9 na borda, na altura da raia, com a cor da seda, e ao
  lado dela a distância até o jogador ("+12 m" à frente, "–8 m" atrás, Galmuri7 numa plaquinha escura). Refino de
  2026-11-23, pedido do Vinicius: sem os metros não dava para saber quão longe estava a disputa.

Efeitos: desenhados em pixels de arte, com cores da paleta e quadros inteiros (sem rotação nem escala suave), presos à
grade. Partículas são retângulos de 1 a 2 px **do grão** (na pista da Grade 2, o grão é 2 px da pista: §2). Nada de
`Math.random` (hashes da seed e do tempo, como hoje).

**Auras de tipo ao vivo** (escolha do Vinicius em 2026-12-08 sobre os esboços procedurais; substituem as tiras do
PixelLab): Fogo A "chaminhas", Água A "molhado e gotas" e Grama v1 "trilha que brota" são **partículas desenhadas na hora**
em `FX.drawTypeAura` (`fx.js`, `AURA_VIVA`), sem imagem. Regras:
- **posição tirada do molde**: contorno, anel e juntas do quadro atual (`Sprites.auraDoCavalo`, `formaAura`,
  `formaAuraEm`, `pousosAura`); vale nos 3 portes, em toda pelagem e na ponte de postura (os quadros `ponte-*`);
- **grão 2, cores da Resurrect 64, alfa binário**: cada partícula é célula inteira; as células vão para uma grade e saem em
  corridas por linha, **um `fillStyle` por cor** (`fillRect` agrupado). Fogo e Água presos ao grão do cavalo, Grama ao do
  mundo (a trilha fica no chão enquanto o cavalo anda);
- **determinismo**: índice da partícula + relógio da corrida (hash, ciclo de 24 quadros a 15 q/s), nada de `Math.random`;
  a velocidade de deriva segue a velocidade real na pista;
- **intensidade**: menor no cruzeiro, maior no esforço, interpolada pela ponte (`FX.nivelPostura`);
- **Fogo**: ~70 chamas por ciclo nascendo no contorno de cima de cavalo e jóquei (gota de 4/3/2/1 células, miolo
  `fbff86`→`f9c22b`, ponta `fb6b1d`→`b33831`, encolhem e escurecem indo para trás e um pouco para cima) e borda de 1
  célula tremulando na metade de cima;
- **Água**: ~96 gotas por ciclo (metade 2×2, metade 1×2) da garupa, crina, ponta da cauda e cascos de apoio, com risco de
  borrifo na saída, arco com queda e respingo no chão; **brilhos** brancos de 1–2 células no dorso, garupa e pescoço
  (só pelagem, nunca jóquei, sela, contorno nem pernas), na camada da frente;
- **Grama**: tufos de 4–5 células a cada pisada, que tombam para trás e murcham, e trilha verde-clara (`cddf6c`) no chão
  que some atrás; sem faixa escura, nunca acima de 6 células do chão nem sobre as pernas;
- **ordem**: camada de trás de **todos** os cavalos antes do primeiro cavalo; a camada da frente (brilhos da água) logo
  depois do próprio cavalo, antes do VOCÊ e dos cavalos seguintes; nunca sobre jóquei, sela, VOCÊ ou outro cavalo;
- **orçamento** (§9): no máximo **150 partículas por quadro** no total e 50 por cavalo; `FX.cotasAura` divide a cota pelos
  cavalos com aura (LOD: com muitos cavalos cada um recebe menos, a proporção entre os tipos fica);
- **movimento reduzido**: o contorno estático de antes (desenho por código, sem partícula).
O `fx-test` confere paleta, grão, determinismo, agrupamento por cor, brilhos só na pelagem, teto da grama, fogo no contorno,
intensidade cruzeiro < ponte < esforço, orçamento com 8 cavalos, movimento reduzido e a ordem da pista.
h `claude/direcao-de-arte`). Aprovação visual: Vinicius._

Todo asset novo (gerado por IA, desenhado por código ou montado na interface) é conferido contra este guia antes de
entrar no jogo. O que não cumprir uma regra volta para refazer, por mais barato que tenha sido. A pesquisa que embasa as
escolhas de ferramenta está em `docs/arte/ferramentas.md`; os custos em `docs/arte/custos.md`.

## 1. O problema que este guia resolve

As capturas de 2026-11-18 (`prototype/screens/final-06-corrida.png`, `final-02-estabulo.png`,
`final-26b-cena-desafio.png`) mostram quatro defeitos de coordenação:

1. **Escalas de pixel misturadas.** Na corrida, o cenário é desenhado com 1 pixel de arte = S pixels do aparelho
   (S = 4 num celular de densidade 2), mas o cavalo do molde sai em `round(k × 40 / 59)`, ou seja 3 pixels do aparelho:
   o pixel do cavalo é 3/4 do pixel da pista. Na tela de desafio o treinador (64 px, 56 de altura) fica uma vez e meia
   maior do que um humano ao lado de um cavalo deveria ser.
2. **Cenário genérico.** Céu de um tom, terra que parece ruído, arquibancada que se repete idêntica.
3. **Interface sem identidade.** Três fontes (Press Start 2P, Jersey 10 e a fonte 3×5 do canvas), painéis de CSS,
   Estábulo com meia tela vazia, rótulos cobrindo a pista.
4. **Marca borrada.** O logo é uma imagem do Canva reduzida (320×63, 64 cores, sem grade de pixel).

## 2. Pixel de arte e escala inteira

**Regra única: na tela, todo pixel de arte tem o mesmo tamanho, e esse tamanho é um número inteiro de pixels do
aparelho.** Nada é ampliado ou reduzido por fator não inteiro, nada é desenhado em "meia escala", e nenhum asset é
mostrado maior que o tamanho em que foi desenhado (se precisa ser maior, gera-se maior).

- **Escala `s`** (pixels do aparelho por pixel de arte): `s = max(1, round(L / 256))`, onde `L` é a largura da coluna
  do jogo em pixels do aparelho. A largura de arte é `floor(L / s)`; a sobra (até `s − 1` pixels do aparelho) vira
  margem, centrada.
  | Aparelho (largura CSS × densidade) | L | s | Largura de arte | 1 px de arte em CSS |
  |---|---|---|---|---|
  | 360 × 2 | 720 | 3 | 240 | 1,5 |
  | 393 × 2,75 | 1080 | 4 | 270 | 1,45 |
  | 412 × 2,625 | 1081 | 4 | 270 | 1,52 |
  | 360 × 3 | 1080 | 4 | 270 | 1,33 |
  | 480 × 1 (computador) | 480 | 2 | 240 | 2 |
- **Paisagem (computador, Steam, Steam Deck): grade de 640 × 360 px de arte** (regra do checklist da Steam em
  `docs/cronograma.md`, 2026-11-19): escala exata em 720p (×2), 1080p (×3), 1440p (×4) e 4K (×6); no Steam Deck
  (1280 × 800) fica 640 × 400 ×2, com mais pista na altura. Os mesmos assets servem aos dois formatos: em paisagem a
  tela mostra mais pista de lado (as camadas de 384 px repetem), a altura da cena de corrida (~330 px de arte) cabe nos
  360.
- **Largura de referência: 256 px de arte** (faixa aceita: 224 a 288). Tudo é desenhado para ler bem nessa largura; um
  aparelho mais largo mostra um pouco mais de pista, não um cavalo maior.
- **A mesma `s` vale para a tela inteira** (salvo as exceções escritas abaixo: a pista, a grade 2× do cenário parado e os
  tamanhos do pasto): canvas da corrida, cenas (desafio, estábulo), ícones, painéis, texto. Na
  interface HTML, o CSS recebe `--px: calc(s / devicePixelRatio * 1px)` e toda medida de arte é múltiplo de `--px`
  (bordas, cantos, ícones, alturas de botão). O `ui-test` confere em 2, 2,625 e 3 (a densidade 2,625 já mostrou
  emendas em `border-image`; por isso as molduras continuam em peças, não em `border-image`).
- **Exceção escrita (Grade 2, decisão do Vinicius em 2026-12-06): a pista da corrida tem grade própria.** É o único
  lugar do jogo com dois tamanhos de pixel em movimento na mesma tela (fora o pasto do Estábulo, exceção P1), e os dois
  continuam inteiros e sem suavização.
  - **Pista** (cavalos, cenário, piso, cercas e os efeitos do mundo: poeira, aura, anel, sombra, chuva, névoa): grade
    `sPista = s − 2`, nunca abaixo de 2 pixels do aparelho por pixel de arte (com `s ≤ 2`, `sPista = s`, e nada muda).
    Motivo: o cavalo do lote 96 (~116 px de arte de largura) é sempre 1:1 na grade de arte, e na grade da interface
    tomava mais de 40% da largura do celular; afastar a câmera não o diminui, a grade mais fina sim, sem perder nitidez.
    | Tela (CSS × densidade) | `s` (interface e HUD) | `sPista` | Cavalo na tela |
    |---|---|---|---|
    | 390 × 844 × 3 (celular) | 4 | 2 | 163 → 81 px de CSS |
    | 844 × 390 × 3 (celular deitado) | 3 | 2 | 122 → 81 px de CSS |
    | 1920 × 1080 × 1 | 3 | 2 | 366 → 244 px de CSS |
    | 1440 × 900 × 2 | 6 | 4 | 366 → 244 px de CSS |
    | 1280 × 800 × 1 | 2 | 2 | não muda |
  - **HUD e textos da pista** (placar de posição, barra de fôlego, minimapa, relógio/clima/piso, vento, selo
    CURVA/SUBIDA, "◀VOCÊ", "Nº" de quem chegou, setas de quem saiu da tela, balões de skill/GARRA!/CANSOU, faixa da
    skill, faixa e plaquinhas do Dado, faixa do lugar, FOTO DE CHEGADA, contagem): continuam na grade `s` da interface,
    do tamanho de sempre na tela. O **multiplicador do HUD** é `k = s / sPista` pixels da pista por pixel do HUD (2 no
    celular em pé; 1,5 em 3 → 2 e em 6 → 4; 1 quando as grades são iguais). O HUD é pintado direto no canvas visível,
    depois da cópia da pista, com a transformação inteira `s` e coordenadas inteiras (nunca reamostrado). O que vem do
    mundo (a caixa de cada cavalo, o focinho, a faixa da raia) é dividido por `k` e arredondado para o pixel do HUD, e
    todo o arranjo (balões que desviam, "◀VOCÊ" como obstáculo, faixas em cima ou no pé) é feito em pixels do HUD.
  - **Cenário no grão do mundo** (decisão B do Vinicius, 2026-12-07; substitui o "cenário no pixel da pista" do P0 do
    mesmo dia): as camadas de fundo (céu, nuvens, horizonte, meio, arquibancada, faixa de grama, cerquinha com o varal),
    a cerca de trás e a de dentro com a sombra dela, o piso e as divisórias das raias, as placas e o primeiro plano são
    desenhados com **pixel = `RaceFx.GRAO` = 2 px da pista** (o mesmo grão dos efeitos, abaixo). **O cavalo continua no
    pixel da pista (1).** Medidas na pista: a cerca de trás tem 16 px da pista (8 de arte × 2; era 8) contra ~86 do cavalo
    com jóquei, e a torcida da arquibancada fica com ~12 a 14 px por pessoa (era 6 a 7). Os mesmos assets servem: só o
    pixel do cenário dobra. No código: `mundo` do `Sprites.drawTrack` (o jogo manda `FX.GRAO`); `laneTop`, `laneH`, o HUD,
    o arco e a subida continuam medidos no pixel da pista.
  - **Céu e horizonte sempre na tela.** Presas ao topo da pista, as camadas no grão 2 pedem até ~125 pixels do cenário
    acima da pista para o horizonte; no PC deitado (1920 × 1080: 73) o céu e o horizonte saíam por cima. Quando o desenho
    do horizonte (a 1ª linha com 10% opaca) fica acima de 16 pixels do cenário do topo, ele desce até lá, com as nuvens e
    o sol (o sol vai por cima das nuvens, encostado nos morros e fora do HUD), e o meio desce até o desenho dele começar
    na metade da faixa entre esse céu e a faixa de grama (`Sprites.fundoNaTela`). Nada estica nem troca de ordem; o pé das
    camadas fica atrás da grama e da pista. Com céu bastante (o celular em pé), as camadas ficam no lugar de sempre.
  - **Placas do mundo** (distância, CURVA, SUBIDA/FIM, LARGADA, CHEGADA e o poste de chegada): continuam pintadas no
    cenário, atrás dos cavalos, no pixel do cenário (uma escala de pixel só por plano). Com o grão 2 a placa é a de
    sempre (Galmuri7, medidas de sempre) com o pixel dobrado, como a cerca. (No P0 de 2026-12-07, com o cenário no pixel
    da pista, a letra era a Galmuri11 Bold no tamanho nativo com as medidas ×1,6: continua no `drawTrack` para a pista
    sem o grão, `placaFonte: 'g11'`.)
  - **Grão dos efeitos do mundo** (P0 de 2026-12-07): pingos, respingos, folhas, névoa, aura de tipo, rastro, poeira e a
    hachura da subida usam `RaceFx.GRAO = 2` pixels da pista por pixel do efeito (a escala do cavalo de 96 px em relação
    à caixa 40 × 32 antiga). Com 1 px da pista, no celular eles ficavam com 0,67 px de CSS (some na tela).
  - **Relevo**: a subida (`hillLiftAt`, escala `k`) e o arco da curva (`arcoK` até `k`) sobem `k` vezes mais em pixels
    da pista: na tela, a mesma altura de antes (a do P0; com o cenário no grão 2 a amplitude não dobra). Os degraus são
    múltiplos do grão (`Sprites.passoGrao`): a cerca, o piso e os pés dos cavalos sobem juntos.
  - **Hachura da subida: não existe com a região** (pedido do Vinicius, 2026-12-08, "Remova esse serrilhado"). A
    listra diagonal de 1 célula (grão 2) no tom escuro do piso (`SC.dark` no clima: a cor do contato da sombra, ou o
    contorno `#2e222f` na chuva; ΔL* de −18 a −45 do chão) se tocava só pelas quinas e lia como uma escada de pixels
    escuros atravessando a pista. A subida é dita pelo **relevo** (a pista, a cerca e os cavalos sobem em degraus), pelas
    **linhas amarelas tracejadas** de início e fim, pela placa **SUBIDA/FIM** na cerca, pela etiqueta **▲SUBIDA** do HUD
    e pelo trecho amarelo do minimapa. Regra: nada de padrão diagonal de células soltas sobre o piso, e nunca o tom da
    sombra (1 ou 2 degraus abaixo do chão) como desenho do piso. `Sprites.hachuraDaSubida(piso, clima, comRegiao)` dá
    `null` com a região (o fx-test confere em todo piso e clima); sem ela (desenho por código), as listras brancas a 7%
    de antes (3 células a cada 10). Estudada e recusada: faixas largas 1 degrau acima na rampa do piso (ΔL* +12 a +17,5,
    30% da pista; disputa com as manchas claras e os cavalos, e some na areia no sol e na névoa).
    A linha **azul-clara tracejada** vertical é a marca de início/fim de **curva** (`#8fd3ff`), intencional, como a
    amarela da subida.
  - **Altura**: o que é medido "na tela" (a altura do HUD, o piso da raia, o teto da cena) vale `k` vezes em pixels da
    pista, e a cena ocupa na tela a mesma altura de antes. **Raia (decisão R3 do Vinicius, 2026-12-07):** de 13 × `k`
    (12 × `k` no compacto) até o teto **26 × (1 + (k − 1) / 2)** px da pista (`RaceFx.tetoRaia`): 39 no celular em pé e
    33 no PC 1920 × 1080 (eram 52 e 39, a raia de 26 da interface × `k`, alta demais para o cavalo de 96). O que a raia
    perde vira cenário acima da pista (o teto do topo sobe `n` × a perda; `RaceFx.raiasDaPista`), e o topo da pista fica
    num múltiplo do grão. O cenário não estica: o que sobra em cima é céu.
  - No código: `gradeDaPista` e `GRADE_PISTA` (`prototype/src/game.js`), `layout()` do `createRaceView` e `placaFonte`,
    `hillScale` e `grao` do `Sprites.drawTrack`. O seletor da gaveta DEV compara a −2 (a do jogo) com a −1 e com a antiga.
- **Exceção E1 (2026-12-09), grade 2× (spec do Rancho e do Estábulo): o cenário parado do Rancho e do Estábulo
  pode ser assado numa grade 2× mais fina.** É só o fundo que não se mexe: com a grade da interface `s`, a cena parada
  é desenhada uma vez com `s / 2` pixels do aparelho por pixel de arte e fica nítida, sem suavização. Cavalos, ícones, NPCs
  que andam e tudo o que anima continuam na grade normal `s`. Com a escala de aparelho (`gradeS`) ímpar a grade fina não
  entra: `s / 2` daria meio pixel de aparelho, e a cena inteira usa a grade normal.
- **Exceção E1 (2026-12-09): ícones de 16 px podem aparecer em 2×** (32 px de arte) nos botões do Estábulo e no
  retrato do NPC do balão de fala, sempre em múltiplo inteiro da grade `s` e sem suavização. Fora desses dois lugares, o ícone continua no
  tamanho nativo.
- **Exceção P1 (2026-12-16), tamanhos do pasto (spec do pasto §6): os cavalos do pasto do Estábulo têm até quatro
  tamanhos na mesma cena**, para dar profundidade. Com a grade da interface `k`, em pixels do aparelho por pixel do molde:
  o da frente `floor(1,5 k)`, até dois no meio `k`, o resto ao fundo em `k − 1` e `k − 2` (nunca abaixo de 1; com `k = 1`
  numa cena baixa, a frente fica em 1 para as orelhas não chegarem às tábuas da cerca). Todos inteiros e sem suavização;
  o pé de cada um sai da lei do horizonte (o menor mais alto). O fundo leva um véu de ar (7% e 17% de céu) e o contorno
  `2e222f` clareado (12% e 36%), como o celeiro e a serra. Cenário, ícones, plaquinhas e tábuas seguem na grade `k`.
- **Exceção P1 (2026-12-16), estendida ao Rancho (2026-12-20): os cavalos da cerca do Rancho usam um número inteiro de
  pixels do aparelho por pixel do molde** (`Rancho.escalas`), que em telas baixas é menor que o da grade do jogo: `k`
  quando a cena comporta o molde inteiro e `k − 1` (nunca abaixo de 1) quando não comporta. No PC com `k ≤ 2`, onde
  `k − 1` seria metade do cavalo ou menos, o cavalo fica em `k` e a cerca mostra 2 cavalos em vez de 3 (V3 da revisão de
  20/12). Sem suavização; o cenário segue na grade `k`.
- **Desenho em resolução de arte.** Cada quadro da corrida é desenhado num canvas fora da tela do tamanho da arte
  (ex.: 270 × 320) e copiado para o canvas visível com um único `drawImage` ampliado `s` vezes (`sPista` na pista da
  corrida), sem suavização. Nunca `fillRect(x × S, …)` em resolução do aparelho (a exceção é o HUD da pista, acima:
  transformação inteira e coordenadas inteiras, quando a pista é mais fina que a interface).
- **Câmera e paralaxe em pixel inteiro.** A posição de cada camada é arredondada para o pixel de arte antes de desenhar
  (cada camada tem o seu arredondamento; o tremor de 1 px entre camadas é aceito e esperado em pixel art).
- **O molde do cavalo define a escala:** 1 pixel do molde (64 × 64, já pago e aprovado) = 1 pixel de arte. Com 59 px de
  largura útil, o cavalo ocupa cerca de 23% da largura da tela em retrato (hoje, cerca de 22%).

## 3. Paleta fechada

**Paleta-mestra: Resurrect 64** (Kerrie Lake, 64 cores, lista pública em lospec.com/palette-list/resurrect-64). Teste
de 2026-11-20: os treinadores e os ícones do PixelLab quantizados para ela mantêm a leitura (o vermelho fica um pouco
mais quente). Uma lista de cores não é obra protegida; o crédito à autora vai na tela de créditos, por cortesia.

```
2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff
6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b fb6b1d f79617 f9c22b 7a3045
9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c
239063 1ebc73 91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65
0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff 45293f
6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454
f04f78 f68181 fca790 fdcbb0
```

- **Toda cor na tela sai dela**, inclusive pelagens (a recoloração dos moldes escolhe da paleta), sedas, efeitos,
  texto e interface. Fora da paleta só o que é do sistema (o teclado, o seletor de arquivo).
- **Cada região usa no máximo 32 cores** da mestra (lista no arquivo da região). Isso dá unidade a cada lugar sem
  perder a do jogo.
- **Papéis fixos** (os tokens do `game.css` passam a apontar para eles):
  | Papel | Cor | | Papel | Cor |
  |---|---|---|---|---|
  | contorno e tinta | `2e222f` | | texto claro | `c7dcd0` (destaque `ffffff`) |
  | fundo da interface | `313638` → `374e4a` → `547e64` | | ouro | `f79617` / `f9c22b` / `fbb954` |
  | madeira | `4c3e24` / `9e4539` / `cd683d` | | ganho / perda | `91db69` / `e83b3b` |
  | Fogo | `ea4f36` / `fb6b1d` / `f79617` | | Água | `4d65b4` / `4d9be6` / `8fd3ff` |
  | Grama | `239063` / `1ebc73` / `91db69` | | foco (acessibilidade) | `8ff8e2` |
  | Comum / Mágico / Raro | `9babb2` / `1ebc73` / `4d9be6` | | Lendário / Mítico | `f79617` / `905ea9` |
- **Rampas de sombra**: cada material tem 3 a 5 tons em ordem de valor; a sombra desce um degrau da rampa e puxa para
  o violeta (`45293f`, `694f62`), nunca para o preto.
- **Sem alfa parcial nos sprites**: pixel é opaco ou transparente (alfa 0 ou 255). Translucidez de efeito (névoa,
  véu de chuva) é feita por **troca de paleta** das camadas, pré-desenhadas por clima no início da corrida, ou por
  pontilhado em xadrez de 50%. O clarão do relâmpago é a única camada de tela inteira com alfa, por no máximo 0,3 s.
- **Exceção E1 (2026-12-09), luz e alfa parcial: uma camada de luz suave, com alfa parcial, por cena do Rancho e
  do Estábulo.** É a segunda exceção ao "sem alfa parcial" (a primeira é o clarão do relâmpago, que segue valendo). Só **uma** camada de luz
  por cena, por cima do cenário; as cores dela saem da Resurrect 64 (as mais próximas do tom de luz desejado) e as
  outras camadas continuam com alfa 0 ou 255. Os cavalos recebem **no máximo 40%** da tinta da luz, para a pelagem
  continuar legível. Não vale para sprite, ícone, texto nem para a corrida.

## 3a. Riqueza dentro da grade (só código)

_Caminho 1 da "arte mais rica", aprovado pelo Vinicius em 2026-12-01 pela folha antes|depois do jogo real. Nenhuma
imagem gerada: mais tons e mais textura na mesma grade, com as cores que a paleta já tem._

Técnicas aceitas, e o limite de cada uma:

- **Tons vizinhos da mesma rampa.** O detalhe usa o degrau de cima e o de baixo do material (a rampa do `luz.js`),
  nunca uma cor de outra família. No piso da corrida os tons saem do chão que o clima escolheu (V4), andando na rampa
  dele: a ordem de valor vale em todo clima. São de 3 a 5 tons conforme o piso e o clima (o chão no topo da rampa, como
  a areia no sol, não tem tom mais claro para usar).
- **Pontilhado ordenado (Bayer 4 × 4) só na borda das massas.** A mancha tem miolo e uma borda que some em
  pontilhado; nada de pontilhado cobrindo uma área inteira. Numa cena ampliada (a vitrine do Estábulo mostra a cena
  em 3×) o pontilhado fica graúdo: lá ele se limita à borda da luz e da sombra.
- **Textura com sentido de material**: sulcos e pedrinhas na terra, folhas e listras de corte na grama, ondas de
  vento na areia, veio no sentido da tábua, fios de palha na diagonal. Sempre com a luz de cima e da esquerda (§4).
- **Leitura do cavalo primeiro (integração, Regra 14).** No piso **não há mancha escura**: as manchas são só claras, e o
  escuro fica em detalhes de 1 px (riscos, grãos), que só entram quando o chão não tem 2 tons mais claros para usar.
  Com o chão claro do V4 (L* ≥ 67), a pior janela do tamanho do corpo do cavalo também fica clara; nenhum tom chega a
  menos de 20 de L* do contorno `2e222f`; os tons mais escuros que o chão não passam de 12% de nenhuma janela. O
  detalhe escuro fica 2 degraus abaixo do chão, nunca 1: 1 degrau é a cor da **sombra projetada** do cavalo, que assim
  não se confunde com nenhum tom do piso. A divisória das raias também não é nenhum tom do piso. O `fx-test` e o
  `arte-check` conferem tudo isso em todo piso e clima.
- **Desenhar uma vez.** O piso é um ladrilho de 256 px (as manchas não se repetem à vista no celular) cujo desenho é
  calculado uma vez por piso, em fatias (no aquecimento geral das telas e na tela "Largar!"); cada clima só troca as
  cores. A cerquinha com o varal é
  uma camada pré-desenhada por região e clima (§9: mais 1 camada, 1 ou 2 cópias por quadro). O retoque do Estábulo é
  feito no build. Nada disso roda a cada quadro.
- **Máscara por material no retoque de imagem pronta.** O retoque por código de uma cena (Estábulo: veio, palha, luz
  dos lampiões) escolhe o pixel pela cor do material **e** fica fora das caixas do manifesto (`animacao.json`,
  `retoque.fora`: sela, balde, arreio, placas, fardos). Onde a animação ambiente cicla cores (os lampiões), só entra a
  luz e o conjunto dos pixels que tremulam fica o mesmo. A sombra na palha é rala (1 pixel em 4, no máximo) e só a meio
  caminho entre dois lampiões. Ele só reusa cores que a cena já tem (a contagem de cores não sobe) e roda no build,
  fora do jogo. (A cena do Estábulo saiu do jogo com o pasto, P3 de 2026-12-16, e o retoque dela junto; a regra fica
  para o próximo retoque de imagem pronta.)
- **Camada de código com a paleta da região.** A cerquinha e o varal usam só cores da lista de 32 da região
  (`arte-paleta.mjs`); o `arte-check` confere as duas coisas (a lista com até 32, e a camada dentro dela). Objeto do
  plano da pista: sem contorno `2e222f`, borda no tom escuro da madeira (§5).
- **Cavalo em 3 tons no corpo.** Além do fio de luz e da sombra do molde, a pelagem ganha um plano de luz no dorso
  (2 px cheios e 1 em xadrez) e um plano de sombra na barriga (1 px cheio e 1 em xadrez), só nas massas (coluna com 5
  px ou mais de pelagem-base seguida: a base nunca some da coluna) e só a partir da borda da silhueta (um contorno de
  dentro, como a linha da coxa, não conta como borda). Patas, focinho e cauda ficam com o fio; com jóquei, sela e crina
  por cima sobra pouco dorso à vista e o plano é pequeno. O contorno e a silhueta não mudam.
- **Ícone com mais tons**: até 6 tons do material mais o contorno `2e222f` fechado, desenhado no mapa de código
  (`icones16-mapas.mjs`). Feito no do Ouro; os outros, um a um, quando valer.

Fica fora deste caminho: o céu. O pontilhado entre as faixas existe, mas a camada de nuvens de cada região é uma imagem
opaca que cobre o céu; céu mais rico depende dessa imagem.

## 3b. Marcas e pelagem do cavalo (técnica híbrida, 2026-12-06; manta, rosilho e pelagens genéticas, ondas 1 e 2, em 2026-12-07)

Vale para os moldes de 96 px (`prototype/assets/pixellab/novos96/`). Decisão e motivo em `docs/memoria/decisoes.md`
(2026-12-06 e 2026-12-07); código em `prototype/src/marcas.js` (seção "PELAGEM HÍBRIDA") e `prototype/src/genes.js`
(as cores); testes: `node prototype/tools/pelagem-test.mjs` e `node prototype/tools/genes-test.mjs`.

**Nomes.** Na interface e no wiki as pelagens têm o nome do desenho: **Pampa** (id `malhado`), **Manta** (id
`pintado`) e **Rosilho** (id `ruao`); da onda 2, **Leopardo**, **Oveiro**, **Salpico** (ids iguais aos nomes) e, na
cara, **Malacara**; as patas são **calçados** ("Sem calçados", "Calçado baixo traseiro", "Calçado
baixo nos quatro", "Calçado alto traseiro", "Calçado alto nos quatro"; não se escreve mais "N meias"). Os ids de
`GameData.MARCAS` e do save não mudam.

- **A marca é do corpo, não da tela.** Cada quadro tem um mapa do corpo tirado das juntas do esqueleto (o que o
  PixelLab devolveu no galope e no esforço; no parado e no retrato, juntas anotadas à mão em
  `prototype/tools/pelagem-anotacoes.json`). Todo pixel de pelagem tem uma coordenada no referencial do tronco
  (origem no quadril, eixo até o peito, unidade = o comprimento do tronco). A marca é desenhada nessa coordenada: não
  desliza com a sela nem "nada" quando o cavalo galopa. Meta medida: a malha se afasta do tronco no máximo 1,5 px nos
  24 quadros de galope e esforço (pampa, manta e a massa do rosilho; a divisa do rosilho com a cabeça e as canelas
  fica a até 1,5 px da linha das juntas).
- **Malha é desenho, não ruído.** As malhas do pampa são máscaras desenhadas à mão numa grade de 72 × 56 células
  (1 célula = 1/32 do tronco), lidas com interpolação; a semente do cavalo escolhe o desenho (A, B ou C) e o deforma
  um pouco (deslocamento, escala, borda, ondulação lenta). Desenho novo: acrescentar uma variante em `DESENHOS` e
  conferir nos 3 portes, nos 26 quadros. Regras da borda: sem pixel solto, sem furo de 1 px, sem ilha com menos de 8
  px; a malha não entra na cabeça, na canela nem na perna de lá; a borda de trás da malha da espádua se afasta da
  cilha (borda colada na cilha parece um corte reto).
- **Branco em 4 tons** da paleta-mestra: `ffffff` (luz), `c7dcd0`, `9babb2`, `7f708a`. O tom segue a luz da pelagem:
  parte do tom que a pelagem tem ali (base 0, sombra 1, sombra funda 2) e desce 1 degrau na borda de baixo/direita
  da malha, sob o jóquei e a sela e na barriga. O creme `f1e9d4` das marcas antigas (fora da paleta) não é mais usado
  nos moldes de 96.
- **Calçados por junta.** O branco da perna vai do casco até uma altura medida na própria perna (baixo: a metade de
  baixo da canela; alto: até pouco acima do jarrete/joelho), em qualquer pose. Tabela: 0 nenhum · 1 dois traseiros
  baixos · 2 quatro baixos · 3 dois traseiros altos · 4 quatro altos.
- **Perna de lá acinzentada.** O calçado da perna de longe fica 2 degraus abaixo do de perto (`TOM_LONGE`; o DEV da
  corrida solo compara com 1). É o que separa as duas pernas quando se cruzam.
- **Cascos e focinho.** Casco claro (a cor de detalhe do cavalo) só sob calçado, e o da perna de lá 1 degrau abaixo;
  casco escuro (`625565`) nas pernas sem calçado; focinho escuro (`3e3546`).
- **Manta (appaloosa).** Branco sobre a garupa, pendurado no dorso: uma máscara da mesma grade das malhas
  (`manta-A`, `B` ou `C` em `DESENHOS`; a semente escolhe e deforma um pouco; a semente 0 é a `A` sem deformar), com
  os mesmos 4 tons de branco e as mesmas regras de borda. As **pintas** são da cor da pelagem e nascem inteiras:
  cada uma é um carimbo de forma fixa (3 a 7 px, irregular, `FORMAS_PINTA`) preso a um ponto da máscara; ela só é
  desenhada se cabe toda dentro do branco (tenta os 4 pixels mais perto do ponto), sem encostar na borda da manta
  nem em outra pinta e sem deixar um pixel branco isolado; a pinta que isola um pedaço pequeno de branco sai inteira
  (o mesmo pós-passe do leopardo: nada de ilha). Pinta não é furo: fica a 1 px ou mais da borda. Se o jóquei ou a
  sela cobrem o ponto, a pinta some inteira (não aparece meia pinta). A manta não entra na cabeça, no pescoço nem na
  canela.
- **Pintas irregulares e borda suave (2026-12-07; manta e leopardo).** As formas das pintas e das rodas são
  **desenhadas à mão** e irregulares — ovais de cantos cortados, feijão, gota, a dupla (duas pintas encostadas) e os
  espelhos delas —: **nenhuma enche a própria caixa** (nada de retângulo cheio) e **nenhuma é a cruz "+" simétrica**.
  O carimbo fica centrado no ponto da pinta (a origem é o pixel da forma mais perto do centro dela). Os índices 0–6 de
  `FORMAS_PINTA` guardam o papel das formas de antes (a manta tem pontos postos à mão). **O branco em volta da pinta
  agora escurece, mas só no degrau** (substitui a regra "o branco em volta das pintas não escurece"): o pixel branco
  com 2 ou mais vizinhos em cruz na pinta — o canto cortado, o dente da dupla — ganha 1 tom intermediário, um branco
  mais escuro da paleta-mestra (`9babb2`/`7f708a` a partir do `ffffff`/`c7dcd0`). **Nunca o anel inteiro** (isso é
  pillow shading). O tom faz parte do carimbo: entra e sai com a pinta. Escolha pelo valor: **2 degraus** abaixo do
  branco do lugar nas pelagens escuras, **1 degrau** nas claras (palomino, baio, cremelo: base com luminância acima de
  0,5 — 2 degraus ficariam "sujos"), e o tom tem de ficar **entre** o branco do lugar e a pinta (mais claro que ela);
  sem lugar, nada (o cremelo fica sem). Constantes em `BORDA_SUAVE`. O rodado não leva borda suave; as manchas
  grandes (pampa, oveiro, salpico) também não.
- **Rosilho.** Não é textura: é a pelagem trocada de rampa. O corpo (tronco, pescoço, coxas e pernas até o
  jarrete/joelho) usa uma rampa neutra de 4 tons da paleta-mestra, no mesmo degrau de luz que a pelagem tinha ali;
  a cabeça (do focinho até a garganta) e as canelas ficam na cor de base. Rampas (luz, base, sombra, sombra funda):
  **rosilho** `ab947a` `966c6c` `694f62` `45293f` (pelagens quentes) e **azulego** `9babb2` `7f708a` `625565`
  `3e3546` (pelagem preta ou escura, luminância abaixo de 0,30, e pelagens frias, azul ≥ vermelho). Numa pelagem
  clara a rampa sobe um degrau (até `c7dcd0`/`ffffff`) para o corpo nunca ficar mais escuro que a cabeça
  (`rampaRuao`). **Divisa em franja de dentes, sem xadrez** (2026-12-07, no lugar da faixa de 3 px em xadrez de
  1 px): na garganta e acima do jarrete/joelho a cor de base avança sobre o rosilho em dentes de 2 px de largura e
  0 a 3 px de altura, numa ordem fixa presa ao osso (`DENTES_ROSILHO`: é desenho, não ruído), dentro do mesmo
  membro; depois os pedaços pequenos passam para o lado vizinho. Meta medida: xadrez (células 2 × 2 alternadas) em
  no máximo 6‰ dos pixels de pelagem no galope (medido: 0,6 a 1,3‰, o mesmo do cavalo liso) e nenhum pixel solto na
  divisa. Sem salpicos: o rosilho é tom, não textura. Calçado, cara, casco e focinho são desenhados por cima, iguais
  aos de um cavalo liso.
- **Cor por genes (2026-12-07).** O cavalo com `genes` (potro novo) não é pintado pela `palette`: usa a **receita**
  da pelagem (`Genes.fenotipo` → `opts.pelagem`), sempre com cores da Resurrect 64 — a rampa do corpo de 4 tons
  (luz, base, sombra, sombra funda), a cor da crina, as pontas e, no tordilho médio, o rodado. A tabela das rampas
  está em `Genes.RAMPAS` e na spec `docs/superpowers/specs/2026-12-07-pelagens-geneticas-design.md` §5. Pelagem
  nova = uma linha nessa tabela e uma regra no `fenotipo`; nunca uma cor fora da paleta-mestra, nunca uma máscara
  por cor. Cavalo sem `genes` (catálogo, rival, save antigo) continua pintado pela `palette`, idêntico ao de antes
  (`pelagem-antigos.mjs --check`).
- **Pontas.** São um "calçado" na cor das pontas, nas 4 pernas, pela mesma junta e pelo mesmo rótulo de perna dos
  calçados brancos: do casco até pouco acima do jarrete/joelho (no tordilho, só a canela), no degrau de luz que a
  pelagem tem ali. O calçado branco fica por cima; se ele chega a menos de 0,25 do alto das pontas
  (`PONTAS_FOLGA`), as pontas daquela perna não aparecem (não sobra uma tira escura entre o branco e o corpo). Num
  rosilho com pontas, a perna inteira da divisa do rosilho para baixo é ponta. Sem pixel de ponta solto.
- **Rodado (tordilho médio).** Rodas claras **inteiras**: cada uma é um carimbo de forma fixa (5 a 9 px, irregular,
  `FORMAS_RODA`), 1 degrau acima do tom do corpo e de um tom só, preso a um ponto fixo do referencial do tronco
  (grade com tremor, pela semente do cavalo: `rodasDe`). A roda só é desenhada se cabe toda na pelagem do corpo, a
  1 px ou mais de outra roda; se o jóquei, a sela, uma marca branca ou as pontas cobrem o lugar, ela some inteira.
  Nunca uma roda de 1 px, nunca pontilhado em xadrez. Fica fora da cabeça e da parte de baixo das pernas; o rosilho
  cobre o rodado.
- **Cara:** estrela e listra como antes; a frente é a faixa do chanfro (junto ao perfil da frente da cabeça). A
  **malacara** (onda 2) é a zona da cara inteira branca, com o focinho rosado `fca790`; é também a cara do oveiro e
  do salpico. Pedaço da cara com menos de 8 px solto do resto sai; furo de 1 px na beira fecha.
- **Leopardo (onda 2).** O corpo inteiro nos 4 brancos (menos o fim das canelas) com pintas da cor da pelagem: os
  mesmos carimbos inteiros da manta (`FORMAS_PINTA`), numa grade com tremor pela semente (`leopardoDe`). A pinta do
  tronco é presa ao **referencial rígido do tronco**, não ao (U, V): perto das pernas o (U, V) é puxado pelos ossos
  delas e a pinta andaria. Pinta só num pedaço de branco de 24 px ou mais, nunca num filete entre contornos; a pinta
  que isola branco sai inteira. Meta medida: cada pinta a até 1,5 px do lugar (semente 0), todas inteiras. As pintas
  somem e voltam inteiras quando o branco do quadro não as comporta (como as rodas do rodado), com a borda suave
  junto.
- **Oveiro (onda 2).** Branco **horizontal**: uma malha no flanco (desde a garupa) e outra no pescoço, de borda
  recortada (`OVEIROS`, 3 desenhos; semente 0 = A sem deformar). Nunca cruza o dorso (é o que o separa do pampa, que
  cruza), **pernas escuras** (na coxa e na perna o branco só fecha furo de 1 px) e cara branca.
- **Salpico (onda 2).** Branco **de baixo para cima**: as 4 pernas inteiras com cascos claros, a coxa e o braço da
  ponta para baixo, a barriga e o peito abaixo de uma linha desenhada (`SALPICOS`, 3 alturas), e a cara branca. A
  divisa da barriga fica a até 1,5 px do lugar. A limpeza da borda vê o calçado como branco (sem faixa escura na
  perna).
- **Correção à mão quando o automático erra.** Onde o rótulo de perna de um quadro sai errado (pernas que se cruzam,
  cascos encostados, contorno da cauda), corrige-se por retângulo na tabela `correcoes` do `pelagem-anotacoes.json` e
  regrava-se o dado (`node prototype/tools/pelagem-dados.mjs`). Não se retoca o PNG do molde para isso.
- **Custo.** O mapa do corpo é calculado uma vez por molde e quadro; o molde pintado, uma vez por cavalo e quadro
  (§9: nada disso roda por quadro de tela).
- **Vistas de frente e de costas (cena do desafio; 2026-12-09).** As vistas do Meshy (64 × 64) não têm esqueleto: as
  marcas entram por uma **máscara por região feita à mão**, por molde e por vista (`Marcas.VISTAS` e
  `Marcas.camadaVista`; só os 3 moldes ligados têm tabela), com os mesmos códigos e as mesmas cores do perfil. Pintas
  inteiras de `FORMAS_PINTA` em grade de 5 px, escolhidas no mapa parado (não piscam com o idle); pampa em **faixas que
  cruzam o dorso**; rosilho como no perfil (cabeça e canelas na cor de base); calçados por perna, com a perna de longe
  **1 tom** abaixo (no perfil são 2); o tom do branco segue a sombra do molde **sem o pontilhado do 3D** (moda 3 × 3);
  rodas do rodado em grade de 6 px; estrela de 3 px em L; de costas a cara não aparece. O jóquei (seda e pele), o olho
  (1 × 2 px, só de frente) e as orelhas dessas vistas saem da mesma tabela, por ferramenta
  (`arte-desafio-ancoras.mjs` e depois `arte-desafio-moldes.mjs`): não se retoca o PNG da vista à mão.

## 4. Perspectiva e luz

- **Vista lateral**, cavalos correndo da esquerda para a direita. O chão da pista é visto de leve de cima (as raias se
  empilham: a de cima é a mais distante), **sem diminuir o tamanho** com a distância. Desenha-se de trás para a frente:
  céu → horizonte → meio → arquibancada → cerca de trás → pista e cavalos (da raia de cima para a de baixo) → cerca da
  frente → primeiro plano → efeitos → texto.
- **Luz do sol de cima e da esquerda** (de trás do cavalo, a uns 45°). Brilho nas bordas de cima e da esquerda,
  sombra embaixo e à direita. Sombra no chão: elipse achatada de 2 tons sob os cascos, deslocada 2 px para a direita.
  Vale para os assets gerados (o prompt pede "light from the upper left") e para os de código.
- **Perspectiva atmosférica em 3 degraus**: horizonte (contraste baixo, cores puxadas para o céu), meio (contraste
  médio), plano da pista (contraste cheio). O primeiro plano pode ser mais escuro que a pista, para emoldurar.
- **Horário-padrão**: tarde clara. Os climas mudam a paleta das camadas (sol: quente; nublado: dessaturado; chuva: frio
  e escuro; névoa: claro e lavado), não o desenho.

## 5. Contorno

- **Personagens, cavalos, jóqueis, objetos com que se interage e ícones**: contorno de 1 px fechado na cor `2e222f`.
  Nunca preto puro, nunca 2 px. Na borda iluminada o contorno pode clarear para o tom escuro da própria rampa
  (contorno seletivo), desde que a silhueta continue fechada.
- **Cenário: sem contorno.** Separação por valor e cor. Objetos do plano da pista (placas, poste da chegada, cerca)
  podem ter contorno de 1 px no tom mais escuro da sua rampa.
- **Exceção E1 (2026-12-09): contorno colorido nas construções do cenário, mesmo sendo clicáveis.** Só os prédios
  do Rancho e a baia do Estábulo: o contorno de 1 px sai no tom escuro do vizinho, em vez do `2e222f` que a regra acima manda para todo objeto com que se interage. Personagens, cavalos e ícones seguem
  com `2e222f`; o cenário que não é construção segue sem contorno.
- **Interface**: contorno externo de 1 px `2e222f` e bisel de 1 px (claro em cima e à esquerda, escuro embaixo e à direita).

## 6. Fonte

**Refino de 2026-11-23 (escolha do Vinicius, opção "Nunito + azul"):** a interface em HTML passou para a **Nunito**
(The Nunito Project, OFL 1.1; subconjunto latino em WOFF2 do @fontsource/nunito 5.1.0, embutido no build): ExtraBold
(800) nos títulos, saldo e números, SemiBold (600) no resto, nos mesmos tamanhos da escala (`--t-*`: 12, 10 e 8 × `--px`).
A Galmuri deixava as telas com cara de "coisa antiga". Junto veio o tom azul dos painéis (`--noite` 323353, `--painel`
3e3546, `--painel-2` 484a77, `--painel-3` 4d65b4, `--linha` 4d9be6, texto branco), todo da Resurrect 64. **A Galmuri
continua no canvas da corrida** (balões, HUD do céu, placas, contagem), pelo atlas de glifos; a tabela abaixo vale para ele.

**Exceção E1 (2026-12-09):** a fonte fica como na decisão de 23/11 (Nunito + azul), sem mudança; os painéis do
Rancho e do Estábulo passam a **madeira** (a rampa de madeira da paleta, §3), em vez do azul dos outros painéis.

**No canvas da corrida: Galmuri** (Minseo Lee, licença OFL 1.1 sem nome reservado; github.com/quiple/galmuri). Três
tamanhos da mesma grade e da mesma autora, desenhados pixel a pixel, com Bold de verdade e o português inteiro
(á à â ã é ê í ó ô õ ú ü ç, maiúsculas acentuadas, º e ª do "1º lugar"). Comparação com Jersey, Micro 5, m5x7, Pixel
Operator e Press Start 2P em `docs/arte/fontes-comparacao.png` (renderizadas no tamanho nativo, alfa binário, ampliadas 3×).

| Uso | Fonte | Tamanho (px de arte) | Maiúscula | Entrelinha |
|---|---|---|---|---|
| Títulos, saldo, números grandes, botões principais | Galmuri11 Bold | 12 | 11 | 16 |
| Narração, nomes, botões de texto | Galmuri11 | 12 | 11 | 14 |
| Texto secundário da interface (vizinhos, horários, legendas) | Galmuri9 | 10 | 9 | 14 |
| Texto pequeno na pista (balões, "VOCÊ", HUD do céu) e legendas | Galmuri7 | 8 | 7 | 10 |

- **Sai**: Press Start 2P, Jersey 10 e a fonte 3×5 do canvas.
- Só nos tamanhos da tabela, sem ampliar. Para um título maior (tela inicial, placa de vitória) usa-se a Galmuri14
  (maiúscula de 14) ou letras desenhadas como arte (o logo), nunca a fonte ampliada.
- **Subconjunto latino** (os arquivos originais têm 2,6 a 4,6 MB por causa do coreano; com `pyftsubset` ficam em poucos
  KB). No canvas, um atlas por tamanho gerado no build (PNG + JSON de larguras).
- Texto claro sobre escuro tem sombra de 1 px `2e222f` embaixo e à direita, nunca contorno de 4 lados (engrossa e embola
  os acentos). Entrelinha com folga de 2 px acima da maiúscula, para o acento.
- Crédito e licença OFL das duas fontes (Nunito e Galmuri) na tela de créditos (exigência da licença).

## 7. Tamanhos por categoria (em pixels de arte, mostrados 1:1)

| Categoria | Quadro | Medidas | Observação |
|---|---|---|---|
| Cavalo com jóquei (corrida, galope de 9 quadros) | 64 × 64 | ~59 × 41 úteis (esguio 52 × 41, robusto 62 × 47) | moldes atuais; recoloridos na paleta |
| Cavalo parado e retrato | 64 × 64 | ~60 × 52 úteis | mesmos moldes; o retrato aparece 1:1 (96 px CSS a 1,5) |
| Personagem de corpo inteiro na cena (treinador, jóquei a pé) | 32 × 48 | 38 a 42 de altura | o cavalo parado tem ~52 px até as orelhas (≈ 2,3 m): 1 m ≈ 23 px, e uma pessoa de 1,75 m ≈ 40 px. Os treinadores de hoje têm 58 a 64 px: 1,5 vez grandes demais |
| Busto para diálogo e cartões | 64 × 64 | | gerado à parte, no mesmo estilo; não é o corpo ampliado |
| Ícone de interface | 16 × 16 | | os de 32 × 32 de hoje são refeitos em 16 (não reduzidos) |
| Ícone na pista (balão de skill, clima) | 8 × 8 | | |
| Objeto de cenário (placa, poste, torre, barraca) | até 64 × 96 | | no plano da pista, mesma escala dos cavalos |
| Camada de paralaxe | 384 de largura (emenda invisível nas pontas), altura livre | | mais larga que a tela (≤ 288): basta uma cópia e meia por quadro. Na Grade 2 a tela tem 560 a 585 px da pista: as cópias alternam direta e espelhada (período 768; P0 de 2026-12-07), e nada de luz ou texto que denuncie o espelho na arte nova das camadas |
| Painel 9-fatias | cantos 8 × 8, bordas de 1 a 4 px | | peças recortadas por script, cantos nunca esticados |
| Botão | altura mínima = 48 px CSS em pixels de arte, arredondada para cima | | 32 px de arte a 1,5 CSS; 36 a 1,33 |
| Raia | 20 a 24 de altura | | o cavalo (41 a 47) ocupa duas raias; raias de baixo cobrem as de cima. Na pista da Grade 2 (cavalo de 96): 13 × k até 26 × (1 + (k − 1) / 2) px da pista (R3, §2) |

## 8. Efeitos e texto na pista

**A faixa das raias** (do pé da cerca de trás ao topo da cerca da frente) é do jogo, não do texto. Nela entram só:
1. o **marcador do jogador** (seta pequena com "VOCÊ" sobre o seu cavalo; um só);
2. **no máximo 2 balões de skill ao mesmo tempo**, de uma linha, ícone 8 × 8 + nome curto, presos ao cavalo, por ~1,5 s;
3. **efeitos presos ao cavalo** (poeira, rastro do elemento, linhas de velocidade, brilho do contorno), sempre atrás do
   cavalo ou em volta dele, nunca sobre o jóquei.

Todo o resto sai da pista:
- **No céu** (faixa reservada de ~24 px no topo): tempo, posição, clima, minimapa e as faixas grandes (Dado da Sorte,
  lugar na chegada). O céu não tem jogo; a faixa do Dado nunca desce para as raias.
- **Abaixo da pista** (HTML): ordem dos corredores, distâncias, narração.
- **No cenário**: placas de distância e "CURVA" são objetos pintados na cerca de trás, não etiquetas flutuantes.
- **Fora da tela**: quem sai pela borda vira uma seta de 5 × 9 na borda, na altura da raia, com a cor da seda, e ao
  lado dela a distância até o jogador ("+12 m" à frente, "–8 m" atrás, Galmuri7 numa plaquinha escura). Refino de
  2026-11-23, pedido do Vinicius: sem os metros não dava para saber quão longe estava a disputa.

Efeitos: desenhados em pixels de arte, com cores da paleta e quadros inteiros (sem rotação nem escala suave), presos à
grade. Partículas são retângulos de 1 a 2 px **do grão** (na pista da Grade 2, o grão é 2 px da pista: §2). Nada de
`Math.random` (hashes da seed e do tempo, como hoje).

**Auras de tipo em tira** (piloto PixelLab no Cerrado, escolha cega do Vinicius em 2026-12-08): Fogo, Água e Grama são
tiras animadas do PixelLab `/vfx` (8 quadros, 10–12 q/s), quantizadas na Resurrect 64 com alfa binário e ajustadas por
código em `prototype/tools/arte-piloto-cerrado.mjs` (finais em `prototype/assets/arte/auras/` + `auras.json`). Regras:
- **um `drawImage` por cavalo**, escala inteira = o grão (2), o pé da tira no meio entre garupa e focinho, na linha dos
  cascos; o quadro é ⌊t · fps⌋ mod n, só do relógio da corrida (nada de sorteio); funciona com qualquer âncora (3 portes,
  galope, esforço e a ponte de postura);
- **teto e piso**: nada acima de 14 (Fogo), 16 (Água) ou 11 (Grama) pixels do efeito sobre os cascos (28/32/22 px da
  pista; a sela fica a ≥ 45) e nada a mais de 2 abaixo deles. A Grama teve as folhas rebaixadas (subiam 67);
- **ordem**: a tela desenha **todas** as auras antes do primeiro cavalo: patas, cascos e jóquei ficam por cima, e onde a
  aura de uma raia de baixo encosta no cavalo de cima ela fica atrás dele;
- **Fogo**: rastro 35% mais curto e com a ponta afinada (meia altura +1 px a cada 3 colunas); as bolas nos cascos 1 px
  menores de cada lado e um degrau menos brilhantes; o branco do miolo vira amarelo;
- **movimento reduzido**, tira ainda carregando ou tipo sem tira: o desenho por código de antes (o contorno no chão).
O `fx-test` confere o caminho da tira, o teto contra a sela dos moldes e a ordem da pista.

Clima no cenário (P0 de 2026-12-07): no nublado e na chuva o **céu continua de dia** (LUT própria do céu no `luz.js`,
`ceu-nublado` 0 degrau e `ceu-chuva` −1, tinta neutra-fria: cinzas da paleta com L* ≥ 35; a LUT do clima levava o azul a
#323353, um céu de noite). O **sol** fica acima da faixa das nuvens e fora da caixa do HUD. A **névoa** é de bancos altos
(miolo de ≥ 8 grãos em pontilhado de 50% atrás dos cavalos e de 25% na frente deles, bordas de 25%, sólidos da paleta),
não uma linha fina. No céu alto do
celular em pé, as 4 faixas esticam até 3× e mais duas faixas da mesma camada de nuvens passam acima, mais lentas.

## 8a. Movimento da corrida

- **Câmera centrada no jogador** (ajustes 1, 2026-11-23, pedido do Vinicius; substitui a "câmera que enquadra a
  disputa" do refino do mesmo dia, que centrava o meio do grupo): o meio do corpo do jogador fica no meio da tela; a
  escala é **12 px de arte por metro** com o grupo junto e **afasta só o necessário** para caber, inteiro, quem está a até
  **30 m** dele, à frente ou atrás (o piso sai do limite: ~2,5 px/m numa tela de 240); quem passa de 30 m não força mais
  zoom e aparece pela seta da borda com os metros. Muda suave e sem saltos (`RaceFx.camSuaviza`: afasta com meia-vida de
  ~0,2 s, aproxima com ~0,6 s, e chega ao alvo; no máximo 8% por quadro a 60 q/s). **Escala inteira mantida:** o buffer
  continua na resolução de arte ampliado por `s` inteiro e os cavalos e o cenário seguem 1:1; o zoom muda só quantos
  metros cabem num pixel de arte (por isso não há degraus de `s`, que trocariam o layout das raias e borrariam a troca).
  O cenário rola pelo que a câmera andou na escala do quadro (sem salto quando a escala muda). Abaixo, a conta de 12
  px/m, que vale de perto:
- **Escala visual de perto: 12 px de arte por metro** (a do jogo era 2 a 2,5). A 16 m/s o chão passa a ~190 px/s,
  quase uma tela por segundo: os cavalos parecem em velocidade máxima e o cenário passa rápido. Só a tela muda: a pista
  continua com os mesmos metros e a corrida com o mesmo tempo (pedido do Vinicius, 2026-11-20).
- **Galope a ~2,3 passadas por segundo**: 21 quadros por segundo no ciclo de 9 do molde (x2 dobra os dois).
- **Troca de postura cruzeiro ↔ esforço com ponte** (aprovada pelo Vinicius em 2026-12-07; só desenho). O modo continua
  decidido como antes (`RaceFx.modoGalope`: 97 % / 94 % da máxima da raia, Garra, mínimo de 0,7 s); o desenho
  (`RaceFx.posturaGalope`) espera a fase chegar à **suspensão (q = 9)** e passa por **5 quadros-ponte**, presos às fases
  9, 10, 11, 0 e 1, antes de seguir o outro ciclo na fase 2. Os quadros saem do build (`prototype/tools/ponte-postura.mjs`,
  chamado pela `arte-embutida.mjs`), nunca a cada desenho: deformação dos **papéis** do molde guiada pelas 22 juntas da
  pelagem (interpoladas e gravadas no quadro novo, então o mapa do corpo e as marcas casam), com o jóquei como peça rígida
  (gira até 18° em volta do quadril e vai ao centróide interpolado). **Ação sobreposta** (corpo / pescoço e cabeça /
  jóquei, 0 = cruzeiro, 1 = esforço): ida 0,12/0,25/0 · 0,32/0,5/0,15 · 0,55/0,75/0,4 · 0,78/0,92/0,65 · 0,94/1/0,88 (a
  cabeça lidera, o jóquei atrasa); volta 0,88/0,9/0,75 · 0,68/0,78/0,45 · 0,45/0,7/0,2 · 0,22/0,5/0,05 · 0,06/0,22/0 (o
  jóquei se ergue primeiro; a cabeça sobe por último, porque nas fases 9 a 11 o próprio esforço já a ergue ~7 px). A
  cadência vai do ritmo de um ciclo ao do outro pelo nível do corpo (sem o degrau de ~16 % da troca seca). Reversão no
  meio da ponte: desfaz pelo quadro do outro sentido naquela fase ou volta direto ao ciclo de origem, se nenhum dos 3
  níveis pula mais que 0,5; senão termina a ponte e volta na próxima suspensão. **Limpeza** por vizinhança: costura de
  1 px entre pelagem (vazio com pelagem dos dois lados) vira pelagem; grupo solto com menos de 8 px sai (pixel e traço de
  rédea soltos); pelagem encostada no vazio ganha contorno. A linha do lombo escondida pelo jóquei é a reta entre as
  colunas vizinhas. **O que sobrou** (folha `folha-ponte-<porte>.png` das evidências): 0 a 7 furos de 1 px por quadro,
  como nos quadros-fonte (até 6); 0 pixels soltos; 0 costuras; 1 a 3 px do contorno do rosto ou da mão do jóquei que
  encostam na crina ficam com o cavalo (não vão com o jóquei). Medidas (salto por quadro na troca, antes → depois):
  focinho 13–18 → 3–5 px (o próprio galope chega a 4–6), topo da cabeça 10–16 → 2–5, topo do jóquei 4–11 → 3–4.
- Paralaxe (fração da câmera): nuvens 0,04 (mais um vento lento), horizonte 0,1, meio 0,3, arquibancada 0,75, pista 1,
  primeiro plano 1,25. Partículas de poeira acompanham (rastro mais longo que hoje).

## 8b. Interface

**A estrutura da interface de hoje fica** (Visuais 2, partes 3a a 3c: cabeçalho com o pote, HUD com lugar, estamina,
vento, clima, tempo, velocidade e minimapa, faixa de ordem em células com o número da raia na cor da seda, linha dos
vizinhos, narração com horário e chip da raia, botões grandes). O padrão novo troca o pixel (`--px`), a paleta e a
fonte, não o que a tela mostra nem onde (decisão do Vinicius, 2026-11-20, ao comparar a amostra).

## 8c. Pódio e foto de chegada (decisão do Vinicius, 2026-12-08)

**Pódio em busto:** o 1º inteiro no centro; o 2º e o 3º só em busto (a frente do cavalo, sem 30 % da traseira, 62 % da
altura), o 3º espelhado, olhando para o centro. Tudo em 224 pixels de arte no máximo, 1:1 na grade da interface, sem
nada se sobrepor e com a altura de antes (`RaceFx.bustosPodio`).

**Foto de chegada (versão C híbrida), só na sala (corrida valendo e treino; ginásio e AFK depois):** o quadro da pista
**sem HUD** no instante em que o 1º cruza a linha, redesenhado da simulação (existe também com a corrida pulada), na grade
da pista do aparelho e em escala inteira, sem suavização. A linha de chegada fica a 62 % da largura e a janela pega o 1º e o
2º inteiros (da cabeça aos cascos), com a placa CHEGADA inteira. Com o 1º e o 2º a menos de 0,10 s, uma linha vermelha de
1 px no focinho do 1º. A legenda é uma faixa creme **fora** da imagem: "Vencedor vence · 2º +0,02 s" (com dois nomes
iguais, o chip da raia na frente). No palco do resultado, a chave "Pódio | Foto" (≥ 44 px, `aria-pressed`) no canto de
cima; abre na Foto com a chegada apertada (< 0,10 s) ou o jogador no lance, senão no Pódio; a foto fica por cima do
pódio, do mesmo tamanho (a página não cresce), e é desenhada uma vez só (~6 ms). Na corrida assistida, o clique: o quadro
fica parado até 0,4 s com o visor (quatro cantos) e "CLIQUE!" na fonte pixel; o clarão e a câmera lenta de antes ficam.
Com movimento reduzido, nada congela e nada pisca a mais. Regra e limiar: `RaceFx.fotoChegada` e `FOTO_CHEGADA`.

## 9. Orçamento de desempenho (por quadro, celular médio, 60 qps)

| Item | Limite |
|---|---|
| Canvas de trabalho | resolução de arte (~270 × 320); 1 cópia ampliada para a tela |
| Camadas de fundo | pré-desenhadas no início da corrida (uma por clima); ≤ 8 camadas, ≤ 2 `drawImage` cada |
| Cavalos | atlas por corrida (8 cavalos × 10 quadros de 64 × 64, recoloridos uma vez); ≤ 3 desenhos por cavalo (sombra, cavalo, brilho pré-assado) |
| Texto | atlas da fonte; ≤ 120 glifos por quadro; texto parado é assado na camada |
| Partículas | ≤ 150 por quadro (pingos de chuva contam; na chuva da pista, até 110 pingos + 22 respingos: o `fx-test` confere) |
| Chamadas de desenho | ≤ 300 por quadro em resolução de arte (hoje: até 3.905 em resolução do aparelho) |
| JavaScript | ≤ 2 ms por quadro; nenhum objeto novo por quadro no laço da corrida |
| Memória de imagem | ≤ 16 MB por tela |
| Peso por região | ≤ 150 KB de PNG (camadas + objetos), embutidos pelo build |
| Atlas | ≤ 1024 × 1024 cada; PNG + JSON de recortes (serve à web e ao Godot) |

## 10. Acabamento por código (todo asset gerado passa por aqui)

1. **Gerar no tamanho final.** Pixel falso (imagem grande reduzida) é reprovado. Se a ferramenta desenhou pixels
   maiores, usa-se o "unzoom" dela ou detecção da grade, nunca uma redução qualquer.
2. **Quantizar** para a paleta da região (cor mais próxima em CIELAB, sem pontilhado automático).
3. **Alfa binário** (≥ 128 opaco, o resto transparente) e recorte da caixa útil.
4. **Contorno** conforme a seção 5.
5. **Emenda** das camadas de paralaxe (a ponta direita encaixa na esquerda).
6. **Conferência automática** (`prototype/tools/arte-check.mjs`, a criar): cores ∈ paleta, alfa binário, tamanho do
   quadro, grade 1:1 (sem blocos 2 × 2 repetidos), emenda das camadas.
7. **Folha de contato** com o asset ao lado dos vizinhos de cena, na escala do jogo, para a aprovação do Vinicius.
8. **Registro** em `docs/memoria/assets.md` (ferramenta, prompt, parâmetros, seed, custo, uso) e script reprodutível
   (dry-run por padrão, `--gerar`, `--teto N`).
