# T17 — Linha de base de desempenho no aparelho

> Ticket T17 do `docs/auditoria/plano-fase-1.md` (DES-1). Sem mudança no código do jogo. Os números daqui servem para
> decidir a D11 (o tamanho do `jogo.html` e o `dist/` no git) e são o "antes" da Fase 2 (visual e interface).

## 1. O medidor

`node prototype/tools/medicao-aparelho.mjs [--saida X.html]` grava uma cópia do `prototype/dist/jogo.html` de produção
com um medidor pequeno colado logo depois do `<title>`. O jogo em si não muda, e a cópia nunca vai para o `dist/`.

- **1ª tela visível:** o que vier por último entre "o jogo montou a 1ª tela" (1º quadro com a tela dentro de `#tela`) e
  a 1ª pintura do navegador. Também anota quando a página termina de carregar.
- **Corrida:** enquanto a tela de corrida estiver aberta (`#app.app--corrida`), mede o intervalo entre quadros com um
  `requestAnimationFrame` próprio. No fim registra:
  - a média de quadros por segundo e a mediana, o p95 e o p99 do intervalo;
  - o pior quadro;
  - quantos quadros saíram lentos (mais de 33 ms, ou seja, abaixo de 30 por segundo) e quantos travaram (mais de 50 ms);
  - quantos cavalos correram, contando as linhas da "Ordem de chegada".

  Intervalos acima de 1 s (aba escondida) não entram; viram "pausas".
- **Aparelho:** tela, densidade, núcleos, memória, rede e navegador, quando o navegador informa.
- Um chip no canto de baixo mostra a 1ª tela e, na corrida, os quadros por segundo do momento. Tocando nele, o painel
  mostra o resultado e o botão "Copiar resultado".

Publicado como artefato à parte ("T17 medidor"), o medidor tem armazenamento próprio: o save do jogo de sempre não é
lido nem gravado. O progresso entra pelo código de progresso do T7.

## 2. Roteiro no celular (Vinicius)

1. No jogo de sempre: Perfil → "Mostrar código do progresso" → "Copiar".
2. Feche os outros apps. Abra o artefato do medidor no celular e anote se está em rede móvel ou no Wi-Fi.
3. Anote a "1ª tela" que o chip mostra.
4. Na escolha do 1º cavalo: "Tenho um código de progresso" → cole → "Conferir" → "Restaurar".
5. Corra valendo, na velocidade normal e sem "Pular", até sair uma corrida **com 8 cavalos**. As de 4 a 7 também servem
   de referência. Num save novo as 10 primeiras salas têm 4 ou 5 cavalos; o número sorteado de 4 a 8 só vem depois da
   20ª corrida, por isso o código de progresso.
6. Toque no chip → "Copiar resultado" e mande o texto, mais o modelo do celular.
7. Se der: feche e abra o medidor de novo e mande só a 1ª tela (com o jogo já em cache).

## 3. Referência no PC (2026-11-28)

Chromium sem janela (Playwright), tela de 390×844, densidade 2, arquivo local (sem rede), CPU reduzida pelo DevTools.
O "4× mais lenta" é o mesmo corte do `fluidez.mjs` para um celular simples.

**1ª tela (carga a frio, 3 vezes cada):**

| CPU | 1ª tela visível | jogo montou a tela | página carregada |
|---|---|---|---|
| normal | 208–248 ms | 62–90 ms | 328–367 ms |
| 4× mais lenta | 1.084–1.108 ms | 321–342 ms | 1.852–1.904 ms |
| 6× mais lenta | 2.048–2.068 ms | 616–649 ms | 3.539–3.716 ms |

A 1ª pintura vem bem depois de o jogo montar a tela: o tempo vai em ler os 2,5 MB do HTML (as imagens e fontes
embutidas) antes de pintar.

**Corrida (velocidade normal, até o resultado):**

| CPU | cavalos | duração | média | mediana / p95 / p99 | pior quadro | lentos / travadas |
|---|---|---|---|---|---|---|
| normal | 4–5 (save novo) | 52,3 s | 59,9 q/s | 16,7 / 16,7 / 16,8 ms | 100 ms | 1 / 1 |
| 4× mais lenta | 8 | 47,7 s | 56,7 q/s | 16,7 / 16,8 / 33,4 ms | 633 ms | 13 / 12 |

Com 8 cavalos e a CPU 4× mais lenta, a corrida fica a 60 quadros quase o tempo todo, mas tem uma dúzia de engasgos,
um deles de 0,6 s. O número do celular é o que vale; a referência só mostra onde olhar.

## 4. Resultado no celular

Medido pelo Vinicius em 2026-11-29, no artefato "T17 medidor", com o progresso dele importado pelo código do T7.

**Aparelho:** Android 10 no Chrome 158. O navegador esconde o modelo ("K"). Informa 10 núcleos e 8 GB. A tela tem
384×832 (janela de 384×655) e densidade 2,8. A rede era 4G, mas a página veio do cache (transferida: 0 MB).

**1ª tela:** visível em **792 ms** (o jogo montou a tela aos 756 ms; 1ª pintura aos 792 ms). A página só termina de
carregar aos 4.220 ms, mas a essa altura a tela já está à vista e respondendo. A carga a frio, pela rede, não foi
medida.

**Corrida inteira:** a corrida 16, com 7 cavalos, foi vista do começo ao fim. Ela durou 50 s, com 2.969 quadros:

| média | mediana / p95 / p99 | pior quadro | lentos / travadas |
|---|---|---|---|
| **59,4 q/s** | 16,7 / 16,8 / 16,9 ms | 160 ms | 5 / 5 |

Ou seja, 60 quadros por segundo o tempo todo, com 5 engasgos.

**Corridas puladas:** as corridas 1 a 15 (4 a 6 cavalos) foram puladas depois de 1 a 4 s. Por isso elas mostram só o
começo da corrida, e é lá que ficam os engasgos: **2 a 3 quadros travados no 1º segundo de toda corrida, de 92 a
409 ms**. A mediana fica em 16,7 ms em todas, e a média baixa (17 a 55 q/s) é efeito dos engasgos num trecho curto.

**Conclusões:**
- A corrida roda a 60 quadros num celular comum. O que aparece é um **engasgo na largada**: 0,1 a 0,4 s nos primeiros
  quadros de cada corrida. Ele bate com a referência do PC (pior quadro de 633 ms com a CPU 4× mais lenta).
- A 1ª tela sai em menos de 1 s com o cache. Os 2,6 MB do HTML não pesam na abertura de quem volta ao jogo.
- **O que ficou de fora:**
  - a corrida de 8 cavalos (a maior foi de 7 e não sorteou 8). Um cavalo a mais na mesma tela não deve mudar o quadro;
  - a 1ª abertura sem cache, pela rede.

## 5. O que decidir depois

- **D11:** o tamanho do `jogo.html` (2,6 MB) e o `dist/` no git. **Decidida em 2026-11-29: fica para o empacotamento do
  Play** (Vinicius).
  - O tamanho do HTML não atrasa a 1ª tela com o cache, então reduzir o HTML não é urgente.
  - O `dist/` no git (204 MiB de histórico) é uma questão de repositório, não de desempenho. Dá para decidir no
    empacotamento para o Play.
- **Engasgo na largada** (0,1 a 0,4 s no 1º segundo de toda corrida): candidato a ticket da Fase 2, para achar a causa
  e preparar o que for preciso antes da largada.

## 6. Depois do V1 (2026-11-29, ramo `fix/v1-engasgo-largada`)

**A causa:** no toque no "Largar!", o jogo recoloria os moldes de todos os corredores, em todos os climas da corrida, e
pré-desenhava a região. No perfil com a CPU 4× mais lenta, isso dava um quadro de 950 ms. Os primeiros quadros também
montavam a região viva.

**O conserto:** a tela "Largar!" prepara isso antes, em fatias de até 6 ms:
- os cavalos em todos os climas que mudam a cor do cavalo, o clima inicial primeiro;
- a região nos climas de paleta;
- a região viva no clima inicial.

Tudo sai do que a sala já mostra, sem a simulação. O cache dos moldes passou a ser limpo ao entrar na tela "Largar!",
não na corrida. Se o jogador tocar antes do fim, o que falta é feito na hora, como antes.

**PC, CPU 4× mais lenta, sala aquecida:**

| | maior quadro do toque até 1,5 s |
|---|---|
| antes | 950 ms |
| depois (bloco `largada-aquecida` do `ui-test`) | 183 a 217 ms |
| depois (perfil com o medidor, que pesa um pouco) | 233 a 267 ms |

Os quadros recoloridos no toque passaram a ser zero.

**O que sobra:** quadros de 50 a 83 ms espalhados no 1º meio segundo (CPU 4×), vindos de duas coisas:
- a região viva dos climas das viradas, que só se conhecem depois de pagar;
- o idle dos cavalos na contagem (`moldeIdle`/`fatia`, `sprites.js`).

Não entram neste ticket.

**Celular, com o V1 (Vinicius, 2026-11-30):** o mesmo aparelho da seção 4, no medidor republicado. Foram três corridas
vistas inteiras, sem pular.

| corrida | cavalos | duração / quadros | média | mediana / p95 / p99 | pior quadro | lentos / travadas |
|---|---|---|---|---|---|---|
| 1 | 7 | 51,5 s / 3.083 | 59,8 q/s | 16,7 / 16,8 / 16,8 ms | 117 ms | 1 / 1 |
| 2 | 5 | 48,6 s / 2.903 | 59,8 q/s | 16,7 / 16,8 / 16,9 ms | 83 ms | 3 / 2 |
| 3 | 6 | 53,7 s / 3.181 | 59,2 q/s | 16,7 / 16,8 / 17,4 ms | 125 ms | 10 / 8 |

- **O engasgo da largada sumiu como parada visível.** O pior quadro de cada corrida ficou entre 83 e 125 ms. Antes do V1,
  eram 92 a 409 ms só no 1º segundo de toda corrida.
- **A corrida inteira segue a 60 quadros.**
- **Onde caem os quadros lentos não foi medido.** O medidor não marca o momento de cada quadro, então as 8 travadas da
  corrida 3 podem vir:
  - do que sobra na largada (região viva das viradas, idle da contagem);
  - ou de outro ponto da corrida.
- **1ª tela sem cache:** 2.176 ms (1ª pintura aos 904 ms, página carregada aos 5.717 ms). A página veio pela rede: 1,3 MB
  transferidos no 4G, porque o artefato foi republicado. Isso cobre a 1ª abertura sem cache, que ficou de fora na seção 4.
  Não é efeito do V1.
