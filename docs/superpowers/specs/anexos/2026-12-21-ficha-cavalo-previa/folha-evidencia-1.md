# Folha de evidência — Revisor A (Fable, esforço alto, só leitura) — ficha do cavalo, 2026-12-21

Base: capturas de 360, 390 e PC; `renderMontaria`, `montariaStatusHtml`, `hydrate`, `drawStall`, `pasto.js`, `game.css`.
Não rodou o jogo: o movimento foi julgado pelo código.

## 1. Problemas vistos (do mais grave ao menos)
1. **A tarefa fica abaixo da dobra.** A 360 × 780 a cabeça tem 416 px e as abas começam em 578; sobram ~70 px de conteúdo
   acima da barra do app, e o primeiro "+1" aparece cortado. No PC, cabeça de 478 px e abas em 642 de 800.
2. **A cabeça repete o Estábulo** (nome, nível, raridade, estrelas, elemento, Poder já estão no cartão de madeira).
3. **Tudo exposto.** Status: 45 controles, 18 "+N" (`BUILD_PASSOS = [1,5,10]`, game.js 6865) e 13 ⓘ, em 1533 px. Itens,
   Redistribuir e nota de rodapé na mesma rolagem.
4. **Fundo do cavalo.** `drawStall` (game.js 1031) pinta a parede com `C.painel2`, o mesmo azul-escuro dos painéis, sobre
   chão oliva. O cavalo tem ~122 px de largura, contra ~165 px no pasto: é menor justamente na tela dele. Os selos "Nv 14" e
   "+35" cobrem o chão.
5. **O cavalo já se mexe, mas pouco.** O retrato usa `idle: true`, sem o gesto de pastar (`Pasto.pose`/`Pasto.pasta`). O
   pedido é trazer a cena do pasto, não "ligar animação".
6. **PC desperdiçado.** `.tela { max-width: 520px }` deixa ~280 px vazios de cada lado; o Estábulo usa cena + painel.
7. **Rascunho some sem aviso.** Trocar de aba zera `ui.montaria.rascunho` (game.js 10416).
8. **Peças: texto antes da ação.** Três parágrafos antes do primeiro slot; nenhum slot cabe na 1ª tela, e o atalho
   "Equipar" cai em texto.
9. **Ações mal guardadas.** "Liberar" (destrutivo) ao lado de "Renomear", com o mesmo peso; "Tornar ativa" na 4ª aba. A aba
   "Ficha" tem o nome da tela.
10. **Skills no celular.** "Subir rank" e "Trocar" empilham soltos à direita; no PC ficam alinhados.
11. **"Voltar"** gasta ~60 px numa linha só dele.
12. **Não se troca de cavalo dentro da ficha.**

## 2. Propostas
Lugar de cada função (vale para A, B e C): cena = cavalo e nível; placa = nome, sexo, #n, "Ativa", Poder e fio de XP (tocar
nela abre raridade, estrelas, elemento, liga e os ⓘ); Status = 7 linhas, "sobram N de M", "Distribuir sugerido", barra de
rascunho, motivos de trava, e um bloco recolhido "Itens e redistribuir" (Torrão, Estrela, Redistribuir); Skills = linhas
curtas que expandem (efeito de agora e do próximo rank, custo, Subir rank, Trocar), Manual de doma no pé; Peças = 5 slots em
grade, selo "só AFK", bônus e conjunto numa linha, texto num ⓘ; Dados (a aba "Ficha" de hoje, mesmo `data-id`); "⋯ Ações" =
Tornar ativa, Renomear, Liberar com confirmação.
Pontos (todas): seletor de passo ×1/×5/×10 e um "+" de 48 px por linha: de 18 botões para 6.
Movimento (A, B e C): a cena do `pasto.js` com um cavalo só, na escala da frente; parado em movimento reduzido.

**A — Cena em cima, painel de menu embaixo (uma seção por vez, sempre aberta).** Celular: cena de 48 a 268 px ("Voltar" e
"⋯" por cima, placa na base); menu de 4 ícones de 268 a 324 (nome só no ativo); seção de 324 a 716, onde cabem os 7 status
sem rolar. PC: cena de ~580 px à esquerda e painel de ~440 px à direita, sem rolagem de página. Prós: tarefa na 1ª tela;
mesmo desenho do Estábulo; `montaria-aba` e `ponto-mais` continuam. Contras: cena menor que na B. Custo M. Risco médio: 24
usos de `ponto-mais` com `data-n` no `ui-test` precisam escolher o passo antes; `Pasto.solta()` roda ao sair do Estábulo
(game.js 2501), então o pasto seria assado de novo na troca de tela (olhar a fluidez); capturas `final-03*` regravadas.

**B — O cavalo é o menu (só cena e botões; cada um abre uma gaveta).** Celular: cena de 48 a 470 px, placa de 470 a 560,
cinco placas de 560 a 716 (Pontos +35, Skills, Peças, Dados, Ações). A gaveta sobe até ~200 px, com a cabeça do cavalo à
vista. PC: cena + painel lateral, que troca de menu para seção. Prós: o mais fiel a "informação por menus"; cavalo grande.
Contras: um toque a mais vindo pelo nome; conteúdo longo em gaveta. Custo M/G. Risco: estado novo "nenhuma aba aberta";
testes que tocam no nome e esperam Status quebram.

**C — A ficha mora no Estábulo.** Sem tela nova: os atalhos do cartão abrem gavetas sobre o pasto. Prós: uma tela a menos; o
cavalo é o próprio do pasto. Contras: cartão do Estábulo fica carregado. Custo G. Risco alto: 84 menções a `t-montaria` no
`ui-test`, histórico, e 6 chamadas de `goMontaria` (Rancho, resultado).

**D — Caderno.** Faixa fixa de 72 px (retrato vivo pequeno, nome, Poder, XP) e páginas de uma tela, sem cena. Custo P/M,
risco baixo. Contras: não resolve o fundo nem o cavalo vivo.

## 3. Recomendação
**A**, com o menu "⋯" e, se o Vinicius quiser, a entrada pelo nome com o painel recolhido (da B).
**Não faria:** C agora; só repintar a baia; empilhar gavetas ou passar de 2 níveis; tirar o Confirmar em 2 toques ou os
motivos de trava; deixar "Liberar" à vista; arte paga.

## 4. Linguagem comum com o Haras
1. Fundo é cenário claro do jogo; azul-escuro só dentro de painel. 2. Celular: cena em cima, painel embaixo; PC: cena à
esquerda, painel de ~440 px à direita, sem coluna de 520. 3. Uma seção por vez; menu de ícones com nome só no ativo.
4. "Voltar" sobre a cena, canto superior esquerdo, alvo de 48 px. 5. Verde = seguir; ouro = gastar ou confirmar; destrutivo
só dentro do "⋯", com confirmação. 6. Todo gasto mostra antes → depois e pede Confirmar. 7. Texto explicativo vai para o ⓘ.
8. Cavalo sempre vivo e na escala do pasto.

## 5. Perguntas para o Vinicius
1. Tocar no nome abre já em Status (rec.) ou só cavalo e menu?
2. Seletor ×1/×5/×10 com um "+" por linha (rec.) ou os três botões?
3. Cenário: o pasto do Estábulo (rec., sem arte nova) ou uma baia clara redesenhada?
4. Renomear a aba "Ficha" para "Dados" (rec.)?
5. Avisar antes de descartar o rascunho ao trocar de seção (rec.) ou manter o rascunho?
6. Setas para trocar de cavalo dentro da ficha: agora ou depois (rec. depois)?
