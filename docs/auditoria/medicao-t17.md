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

*(a preencher com o texto do "Copiar resultado")*

## 5. O que decidir depois

- **D11:** o tamanho do `jogo.html` (2,6 MB) e o `dist/` no git, com a 1ª tela do celular na mão.
- Se a corrida de 8 cavalos no celular tiver muitos quadros lentos: um ticket na Fase 2 para achar os engasgos.
