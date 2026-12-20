# Rancho (tela inicial) e Estábulo em cena — design

Data: 2026-12-09 · Decisões do Vinicius nesta data · Ramo: `feat/rancho-estabulo`

Base: relatório `../../../../reports/Interface fazenda e estábulo.md` (fora do repositório, na pasta do projeto) e as
páginas de exemplo "Exemplos: Rancho e Estábulo" (rodada 1) e "Exemplos 2: Rancho e Estábulo mais suaves" (rodada 2),
cópias em `research_notes/Interface fazenda e estábulo/exemplos*/`. Escolhidos: **Rancho A4 (de dia)** e **Estábulo E1**.

## 1. Por que

O Vinicius acha a interface pouco "jogo de cavalo", sem graça e com leitura demais. A auditoria confirmou:
nenhuma tela diz o que fazer agora; o Estábulo mostra um cavalo só e o estado em números e siglas; a Loja e a
Mochila têm 3–4 telas de rolagem; no PC o jogo é uma coluna estreita. A meta é uma casa (o Rancho) que se entende em
3 segundos, com os nossos cavalos vivos, e um Estábulo bonito que deixa as ações à mão — **sem mudar regra de jogo**.

## 2. Metas, não-metas, antimetas

- **Metas:** tela inicial Rancho; Estábulo em cena de baia; menos palavras na primeira tela (Rancho ≤ 20, Estábulo
  ≤ 30; hoje o Estábulo tem 38); cada ação principal em ≤ 3 toques como hoje; cara quente de madeira, luz e vida.
- **Não-metas (agora):** pôr do sol e noite como padrão (ficam para depois, como clima opcional); mapa visto de cima;
  Cuidados/Carinho (decidido 9/12: fica de fora); missões, decoração, prédios que evoluem com Ouro ou Gemas.
- **Antimetas (seria fracasso mesmo funcionando):** o Rancho virar um corredor obrigatório antes de correr; qualquer
  previsão de resultado antes de pagar a entrada (CLAUDE.md §8); a cena pesar no celular médio; o cavalo perder a
  leitura da pelagem por causa da luz.

## 3. Abordagens consideradas

| | Como | Troca | Decisão |
|---|---|---|---|
| A (lateral) | Diorama de lado com paralaxe, reaproveita cavalos 96, regiões e `ambiente.js` | 5 fachadas novas | **Escolhida, na variante A4** |
| B (de cima) | Mapa 3/4 tipo "Rosefield Ranch" | tudo novo, cavalo pequeno em 4 direções | descartada (cara e tira o cavalo grande) |
| C (enxuta) | Cartões sobre a cena do pasto | quase sem arte | descartada (vira "outro menu"); o Próximo e os selos dela entram no A4 |

Variantes do A testadas na rodada 2: A1 pixel fino, A2 mistura pintada (HD-2D), A3 orgânico vivo (sem exceção de
regra), **A4 mistura da casa** (escolhida). **Plano B: A3**, se a camada de luz do A4 pesar no celular médio.
Estábulo: **E1 baia do print** (escolhido) × E2 baia na grade do cavalo (descartado: volta o ar quadrado).

## 4. O que foi decidido (9/12)

1. **Barra de baixo:** Rancho · Estábulo · Correr · Expedição · Loja. O **Haras sai da barra** e passa a abrir pelo
   prédio do Haras no Rancho e pelo botão **Cruzar** do Estábulo. A tela do Haras em si não muda. No PC a barra é o
   trilho da esquerda (como nos exemplos). O Rancho é a tela que abre ao entrar no jogo (no lugar do Estábulo).
2. **Balão "Próximo" do peão** (NPC no canto, com retrato e uma frase curta e um botão), uma sugestão por vez, nesta
   ordem fixa, **só lendo o estado** (não muda regra; só abre a tela que já existe):
   resultado de corrida esperando → baú do treino com prêmio para coletar → recompensa do dia → pontos livres → revanche do líder →
   "Correr". Quando há páreo aberto, o balão não mostra nada sobre o resultado. *(20/12: a ordem nova, com a sala aberta
   e a Diária antes do baú, e os selos estão em §4a; D2, D11 e D12 do plano da etapa 2.)*
3. **Ir correr pelo Rancho:** pela **pista** (o portão) e pela **aba Correr**. O balão só diz "Correr" quando não há
   mais nada a sugerir.
4. **Alimentar entra; Cuidados não.** Alimentar é um **atalho** para o uso de comida que já existe na Mochila
   (`comidaUsa`, Feno/Cenoura/Maçã dão XP; Aveia dourada +1 h no próximo período fora): mostra as comidas que você tem
   com a quantidade; tocar dá ao cavalo da tela; o cavalo faz a animação de comer. Sem comida: botão apagado com
   "comida cai no treino". Mesmas mensagens e regras de hoje (`comidaMotivo`).
5. **Estábulo E1:** fachada de baia com telhado, ferradura, placa "Meu Estábulo", lampião, mural de medalhas e a
   plaquinha com o nome do cavalo na porta; o cavalo ativo olhando para fora; miniaturas dos outros cavalos para
   trocar; cartão de madeira com nome, sexo, Ativa, estrelas, nível e XP, elemento, raridade, as 6 barras **com o
   número ao lado** e o Poder; **5 botões** de ícone com o estado em 2 palavras: Treinar, Pontos, Cruzar, Equipar,
   Alimentar; o botão verde "Preparar para a corrida". Selo só quando há algo a fazer.
6. **Exceções de arte aprovadas** (entram no `docs/arte/guia.md`, nas duas cópias duplicadas do arquivo):
   - **§2:** cenário **parado** do Rancho e do Estábulo pode usar a grade 2× mais fina. Tudo o que joga (cavalos,
     ícones, pista, NPCs que andam) fica na grade do jogo.
   - **§3:** **uma** camada de luz suave (transparência parcial) por cima da cena; os cavalos recebem no máximo 40% da
     tinta da luz, para a pelagem continuar legível.
   - **§5:** contorno colorido nas construções do cenário, **mesmo sendo clicáveis** (hoje o §5 manda contorno `2e222f`
     em todo objeto com que se interage; esta é uma exceção nova, só para prédios do Rancho e a baia do Estábulo).
   - **§3:** a camada de luz é exceção nova ao "sem alfa parcial" (hoje só o relâmpago usa alfa na tela inteira).
   - **§2:** ícones de 16 px podem aparecer em 2× nos botões do Estábulo e no retrato do NPC do balão.
   - **Decisão de 23/11 (Nunito + azul):** a fonte fica; os painéis do Rancho e do Estábulo passam a madeira.

## 4a. O que mudou em 20/12 (o Vinicius aprovou o plano da etapa 2)

Vale o que está aqui quando contradiz §4.2, §9a ou §10. Plano: `docs/superpowers/plans/2026-12-20-rancho-a4.md` (D1 a D12).
- **Ordem do balão:** resultado esperando → **sala aberta** ("Sua sala está aberta", leva à aba Correr; não diz nada do
  resultado) → **recompensa do dia** → baú com prêmio → pontos livres → revanche do líder → "Correr". O balão não tem
  mais a palavra "PRÓXIMO".
- **Baú, pontos e revanche dão a vez depois de vistos:** o baú até o jogo ser aberto de novo; os pontos e a revanche
  até o estado deles mudar. Só na memória da tela, nada no save.
- **Selos:** o "!" vermelho só no lugar para onde o balão aponta; o Estábulo mostra "+N" com pontos livres; a aba
  Rancho não acende estando nela.
- **Diária:** o cartão abre no lugar do balão, com botões de 44 px; não abre sozinho.
- **Carinha:** só no cavalo Triste, sem moldura.
- **Revisão do Fable (20/12, aceita pelo Vinicius: V1 a V4):** no Rancho, o aviso "O relógio zerou…" não aparece quando
  o balão já diz "Sua corrida terminou!" (o balão é o aviso); o balão é o de fala creme da prévia (retrato por fora,
  rabicho, "▶" no botão verde de 44 px); no PC com DPR 1 e a cena estreita, 2 cavalos no tamanho cheio em vez de 3
  menores; a cena não tem camada do céu no tamanho do aparelho (a 1ª tela cabe nos 16 MB do guia). O portão da Pista com
  a corrida pronta abre a corrida, como a aba Correr; a placa de cada prédio também abre o prédio; com pontos livres o
  Estábulo mostra só o "+N", sem o "!".

## 5. Como fica (resumo)

**Rancho (A4):** céu e serra ao fundo (camadas de região que já existem), pista com arquibancada e portão "Pista";
no meio, Estábulo (celeiro), Haras, placa da trilha "Expedição", caixa de correio "Diária"; na frente, os cavalos do
jogador na cerca (até 3 em idle; o ativo com o nome), o picadeiro "Treino" com o baú e o peão, a vendinha "Loja" com
o lojista. Vida barata: moinho, nuvens, pássaros, grama, fumaça. Selos "+4" e "!" só quando há ação. Toque no prédio
inteiro abre a tela que já existe. Mesma cena no celular em pé (360×780) e no PC (1280×800).

**Estábulo (E1):** como no item 4.5. No PC a cena ocupa o centro e o cartão fica à direita; no celular, cena em cima,
cartão e botões embaixo.

## 6. Arte

- **Do jogo, reaproveitada:** cavalos 96 (parado, idle, gestos e comer), camadas de região, arquibancada, ícones
  16×16, retratos dos treinadores (o peão e o lojista provisórios), `ambiente.js`.
- **Nova:** 5 fachadas (Estábulo, Haras, Expedição, Loja/vendinha, portão da pista), a baia do E1 (fachada, interior,
  mural, parede de arreios), kit de madeira em 9 fatias, ícone da aba Rancho, ícones de Alimentar e de Pontos ("+"),
  NPC peão e lojista próprios.
- **Como gerar:** PixelLab (já usamos) e/ou Retro Diffusion em pixel fino, acabamento em código (§10 do guia).
  **Geração paga só com confirmação explícita do Vinicius**, com orçamento antes (estimativa do relatório: bem abaixo
  de US$70–110). Registro de IA por asset em `docs/arte/declaracao-ia.md` (exigência da Steam).
- Até a arte nova chegar, os blocos desenhados por código dos exemplos servem de marcador.

## 7. Desempenho e acessibilidade

- Orçamento do guia §9 (≤ 2 ms de JS por quadro, ≤ 300 chamadas de desenho, fundo assado uma vez por clima, animação
  ~14 qps, pausa com a aba oculta). Medir a camada de luz com CPU 4× mais lenta (`fluidez.mjs`) **antes** de fechar a
  arte; se passar do teto, cai para o A3.
- Troca de tela dentro dos tetos atuais do `fluidez.mjs` (Rancho no teto do Estábulo, 130 ms).
- Todo prédio, cavalo e botão clicável é um botão HTML real sobre o canvas, ≥ 44×44 px; texto sempre sobre placa
  de fundo sólido (contraste ≥ 4,5:1); `prefers-reduced-motion` mostra o quadro parado.

## 8. Ordem de entrega (cada etapa com jogo e DEV republicados para teste manual e aprovação)

1. **Estábulo E1** com arte provisória por código + Alimentar (atalho) + regras do guia atualizadas.
2. **Rancho A4** com marcadores + barra nova (Haras fora) + balão Próximo.
3. **Arte final** (geração paga, depois de aprovada) entrando no lugar dos marcadores, prédio por prédio.
4. (Depois, opcional) clima de pôr do sol e noite; hora real.

## 9. Testes

- `ui-test.mjs`: Rancho abre primeiro; cada prédio abre a tela certa; barra com 5 abas e o Haras acessível pelo
  prédio e pelo Cruzar; ordem do Próximo com estados montados; nada de resultado com páreo aberto; Alimentar dá o
  mesmo XP e as mesmas mensagens que o Usar da Mochila; contagem de palavras da primeira tela (Rancho ≤ 20,
  Estábulo ≤ 30); alvos ≥ 44 px; sem imagem quebrada.
- `fluidez.mjs`: troca para Rancho e Estábulo dentro do teto; custo por quadro da cena.
- `balance.js`, save e corrida de referência iguais (nada de regra muda).

## 9a. Respostas do Vinicius à leitura de construtor (9/12)

- **Baú:** o peão avisa "Tem prêmio no baú!" sempre que o baú do treino AFK tiver algo para coletar (o baú não tem
  limite; não existe "baú cheio"). *(20/12, D11: depois de visto, o baú dá a vez até o jogo ser aberto de novo; o "!" e
  o baú aberto e brilhando continuam na cena. D2: a recompensa do dia vem antes do baú no balão.)*
- **Diária:** a caixa de correio do Rancho abre o **cartão da diária por cima da cena** (pega e fecha); o cartão sai do
  Estábulo. Mesmas regras de hoje (`IT.diariaEstado`).
- **Miniaturas do Estábulo:** só **mostram** o cavalo na cena; quando ele não é o ativo, o cartão ganha um botão pequeno
  "Tornar ativa" (com as recusas de hoje, `motivoAtivar`); tocar no nome abre a ficha completa.

## 10. Decisões menores (do autor, 9/12; o Vinicius pode trocar)

*(20/12: os selos e o resultado esperando ficaram como em §4a. D12: o "!" só no prédio para onde o balão aponta, e as
abas ganham o ponto da pendência delas. Com páreo aberto, o balão diz "Sua sala está aberta" e leva à aba Correr.)*

- **Haras** vira tela `'sub'` (no `SCREEN_KIND`) com Voltar para a origem (Rancho ou Estábulo); a tela do Haras não
  muda.
- **Treinar** abre a tela do treino AFK; **Pontos** abre a ficha na sub-aba Status; **Equipar** abre a ficha na sub-aba
  Equipamento, com o estado "só treino" (o equipamento só vale no PVE, §8).
- **"Preparar para a corrida"** abre a **aba Correr** (não abre a sala direto), para a entrada ser vista antes de pagar.
- **Alimentar** dá a comida ao **cavalo mostrado** na cena (a Aveia dourada não tem cavalo, como hoje); o aviso da comida
  (`ui.comidaMsg`) passa a aparecer também no Estábulo.
- **"Resultado esperando"** é o `ui.pareoPronto` (corrida já paga e simulada): o balão só diz "Sua corrida terminou",
  nunca a colocação. Com páreo aberto (`state.pending`), o balão não fala da corrida.
- **Selos das abas:** a diária passa a acender o Rancho; o Estábulo acende só com pontos livres.
- **Telas que hoje voltam ao Estábulo** (entrada no jogo, fim da tela Inicial, importar código, gaveta DEV, recuos do
  `go()`, `ui.tab` inicial) passam a abrir o Rancho.
- **Testes que vão mudar junto:** os do `ui-test.mjs` que supõem o Estábulo como 1ª tela, o Haras como aba ou a diária
  no Estábulo; no `fluidez.mjs`, a rota do Haras, a espera pela 1ª tela e o teto novo `rancho`. As capturas oficiais
  em `prototype/screens/` serão regravadas de propósito.

## 11. Deixado para quem constrói

Posições exatas e tamanhos em pixels, a frase de cada estado do balão (curta, ≤ 6 palavras), qual idle cada cavalo
faz, a forma do kit de madeira — seguindo as páginas de exemplo.
