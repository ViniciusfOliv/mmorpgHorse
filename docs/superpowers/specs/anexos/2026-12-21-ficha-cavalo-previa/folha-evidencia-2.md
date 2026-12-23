# Folha de evidência — Revisor B (Fable, esforço alto, só leitura) — ficha do cavalo, 2026-12-21

Leu as capturas (cel 360, PC), `medidas-hoje.json`, `referencias.md`, `renderMontaria` (game.js 7059–7111), o retrato da
baia (game.js 944–960, 1096–1128), `pasto.js` (`escalas`, `pose`) e o CSS (145, 675–745, 1241–1268).

## 1. Problemas vistos (do mais grave ao menos)
1. **A 1ª tela não deixa fazer nada.** A 360 × 780 a cabeça ocupa 416 px e as abas começam em 578; sobra só "Pontos: sobram
   35 de 35" e meia linha de VEL. O atalho "Pontos" do Estábulo cai numa tela sem nenhum "+" inteiro. A página tem 1533 px.
   No PC é igual: abas em 642 de 800.
2. **A cabeça repete o cartão do Estábulo** (nome, Nv, raridade, estrelas, elemento, Poder) e fica fixa nas 4 abas.
3. **Quebra de cenário, e o cavalo encolhe.** Do pasto ensolarado para uma baia de tijolo escuro sobre fundo azul
   pontilhado. O "retrato grande" mostra o cavalo a ≈125 px de altura; no pasto ele tem ≈165 px.
4. **O cavalo da baia já se mexe** (respira, pisca, abana o rabo). O que falta é o que o pasto tem: escala maior, cenário
   claro e o gesto de pastar. Não é "ligar animação"; é trocar cena e escala.
5. **Status denso:** 45 controles, 18 botões "+", 13 ⓘ; siglas (VEL, ACE) onde o Estábulo do PC usa o nome inteiro. Torrão,
   Estrela, Redistribuir e a nota de genética sempre expostos.
6. **PC desperdiça a largura:** coluna de 520 px em 1280, enquanto o Estábulo usa cena + cartão ao lado.
7. **Texto antes da ação:** em Peças há 4 parágrafos e o 1º slot só aparece a ≈940 px; em Skills, a 1ª tela mostra só o
   título da skill de tipo.
8. **A aba "Ficha" dentro da ficha** mistura consulta (pelagem, pais) com ação destrutiva (Liberar) e esconde "Tornar ativa"
   na 4ª aba.
9. **"Voltar"** pequeno, sozinho numa faixa de ≈60 px no alto, longe do polegar.
10. **Miúdos:** XP "0 / 400" parece um buraco escuro; 4–5 ⓘ soltos na cabeça; em Skills, "Subir rank" e "Trocar"
    desalinhados com um vazio no cartão.

## 2. Propostas
**A. Cena + gaveta (cavalo no pasto, menu de 4).** Celular: barra 0–48; cena do pasto 48–273 (um cavalo, escala da frente),
"Voltar" em placa sobre a cena; faixa 273–345 (nome, Ativa, Nv + XP fino, Poder, raridade/estrelas/elemento, um ⓘ só); menu
2 × 2 em 345–530 (Pontos "35 livres", Skills "1/1 · rank I", Peças "2/5 · só AFK", Dados); linha "Tornar ativa · Renomear ·
Liberar" até ≈590. Zero rolagem. Tocar num azulejo sobe a gaveta de y≈200 até a barra de abas (≈516 px), com o cavalo ainda
visível. Pontos: seletor ×1/×5/×10 + 6 linhas de 52 px com um "+" cada, Sorte, "Distribuir sugerido"; "Itens de treino e
redistribuir" recolhido; a barra do rascunho vira o rodapé da gaveta. Peças: 5 slots; o slot troca o conteúdo da gaveta
("‹ Peças"). PC: cena à esquerda (≈640 px), painel fixo à direita (≈420 px) com o menu em cima e a seção embaixo; sem
gaveta. Prós: atende as quatro falas dele; 1ª tela resolve. Contras: gaveta é peça nova (foco, rolagem, voltar do
navegador). Custo M/G. Risco médio: os azulejos mantêm `data-acao="montaria-aba"`, mas "nenhuma seção aberta" é estado novo;
`.montaria-cabeca .linha-meta`, `.selo-nivel`, `.barra--xp` (17 usos nos testes) precisam continuar; `[data-n="5|10"]`
ganha um toque antes.

**B. Sem tela própria: tudo no Estábulo.** Os 5 atalhos do cartão abrem gavetas sobre o próprio pasto; a tela `montaria`
some. Prós: zero duplicação, cavalo vivo de graça, um nível a menos. Contras: mexe no Estábulo recém-refinado;
`montaria-voltar` (25 usos) e `montaria-cabeca` quebram. Custo G, risco alto.

**C. Abas enxutas (conservadora).** Mantém página e 4 abas; a cabeça cai para ≈150 px (faixa de pasto de ≈110 px + placa
com Nv/Poder); abas presas no topo; "Mais" recolhe o raro; seletor de passo. PC: duas colunas. Prós: custo P/M, risco
baixo, todo `data-acao` igual. Contras: continua "tudo exposto" por aba; cena pequena.

**D. Índice + telas cheias.** A ficha vira índice (cena + 4 linhas com resumo); cada seção é tela própria com cabeçalho de
56 px (mini cavalo, nome, Poder) e "Voltar". PC: lista à esquerda, detalhe à direita. Prós: muito espaço, sem sobreposição.
Contras: 3 níveis (Estábulo → ficha → seção); o cavalo some ao distribuir. Custo M, risco médio (histórico).

## 3. Recomendação
**A**, com gaveta alta de altura fixa e rolagem interna. Pelo nome abre o índice; por "Pontos"/"Equipar" abre já na seção.
**Não faria:** B agora; gaveta sobre gaveta; esconder "Tornar ativa" em "⋯"; tirar o rascunho de 2 toques; manter a baia de
tijolo; renomear `data-acao`; gesto de arrastar como único caminho; animar mais que o pasto.

## 4. Linguagem comum com o Haras
1. Fundo é cenário do Cerrado, nunca azul pontilhado. 2. Painel e gaveta em madeira/painel do cartão do Estábulo. 3. Celular:
cena em cima, gaveta embaixo, acima da barra de abas; PC: cena ≈60% e painel fixo à direita. 4. "Voltar" em placa no canto
superior esquerdo da cena, alvo de 48 px. 5. Um verde por tela; ouro para confirmar gasto; perigo só em Liberar. 6. Menu em
azulejos com ícone, nome inteiro e uma linha de resumo. 7. Um nível de gaveta; detalhe troca o conteúdo com "‹". 8. Um ⓘ
por bloco, não por campo.

## 5. Perguntas para o Vinicius
1. Pasto com um cavalo só como fundo (rec.) ou uma baia clara redesenhada?
2. Seletor ×1/×5/×10 com um "+" por status (rec.) ou manter os três botões por linha?
3. Abrir no índice pelo nome e direto na seção pelos atalhos (rec.)?
4. "Tornar ativa" à vista e "Liberar" dentro de Dados (rec.)?
5. Renomear a aba "Ficha" para "Dados" (rec.)?
6. O cavalo reagir ao toque (levanta a cabeça), sem regra nova (rec.)?
