# MMORPG Horse — GDD (rascunho v0.1)

> Fonte da verdade do design. Números reais do protótipo: `docs/wiki.md` (gerado do código). Exemplos de corrida e de potros: `docs/exemplos.md`. Decisões com data e motivo: `docs/memoria/decisoes.md`.

Status: **rascunho em construção**. Seções 1–7 escritas e aprovadas (status, tipos, estábulo e equipamentos já na regra do crescimento livre, 2026-11-13) (cada frente tem a spec em `docs/superpowers/specs/`); a seção 8 é o redesenho aprovado, em blocos; as seções 9+ estão pendentes. O caminho até o lançamento e o roteiro de evolução ficam em `docs/cronograma.md`.

## 1. Visão

Jogo em pixel art (web + Google Play + Steam) de corrida de cavalos com progressão estilo RPG e elementos estilo "monstros de tipo" (Fogo/Água/Grama). Foco em **PVP**: corridas entre jogadores apostando moeda virtual.

## 2. Pilares decididos

| Tema | Decisão |
|---|---|
| Jogabilidade da corrida | **Automática.** Estratégia acontece antes: escolher a montaria, os pontos e a aposta; na sala, a preparação de 12 s ainda deixa trocar de cavalo até o Poder dela (8.1, D2). O equipamento só vale no PVE (treino AFK). Servidor simula com *seed*; cliente só anima. |
| "MMO" | **Hub social**: cidade/estábulo compartilhado (chat, ranking, haras/guildas, mercado). Resto por menus. |
| Obter cavalos | **Cruzamento + Expedições PVE** (núcleo) + **pacotes de montaria** comprados só com moeda ganha jogando (nunca com Gemas: caixa de recompensa paga é vedada no Brasil para menores). |
| Monetização | **Duas moedas**: 🪙 Ouro (só ganho jogando, é apostável) / 💎 Gemas (compradas; cosméticos, VIP e vagas). **O Ouro nunca é vendido**, por dinheiro nem por Gemas; vantagens pagas só as listadas na spec da loja, com teto e teste (D1, 2026-11-26). Antes da loja real, avaliação jurídica sobre a classificação (o VIP dá +2% de Ouro no AFK). |
| PVP | Corridas de **4–8 jogadores**, entrada igual, pote (menos a taxa da casa de 10%) dividido conforme o campo: 4–5 corredores pagam 1º/2º (70/30), 6–7 pagam 1º/2º/3º (50/30/20) e 8 pagam 60/25/15. Bots completam vagas, com Poder de 93,5% a 104,5% do jogador; nas 10 primeiras salas do save (estreia) são 4–5 corredores mais leves (93% a 100,5%), em rampa até a 20ª (D9, 2026-11-25; números no wiki). **Espectadores apostam** (fase 2; em reavaliação pelo risco de classificação 18+, ver `docs/cronograma.md`). |
| Matchmaking | **Ligas por Rating de Poder do cavalo** + **MMR do jogador** dentro da liga (online; no protótipo a liga é só um rótulo e os rivais vêm pelo Poder do cavalo). Modo opcional **Copa Nivelada** (status normalizados). |

## 3. Status (1–150)

Sete atributos. Sem tática pré-corrida: a corrida é decidida por **status + terreno + sorte**. O
modelo existe para o jogador **ver por que um cavalo é melhor que outro**, montar a build e sentir a
progressão de nível, estrelas e raridade. Fórmulas e tabelas completas: `docs/wiki.md` (Status, Level e XP, Raridades).

| Atributo | O que faz |
|---|---|
| Velocidade (VEL) | Velocidade máxima na reta |
| Aceleração (ACE) | Largada e retomada na saída de curva e de subida |
| Manobra (MAN) | Quanto da velocidade segura nas curvas |
| Força (FOR) | Velocidade na subida, piso pesado (terra/areia) e disputa no pelotão |
| Estamina (EST) | Tamanho do tanque de fôlego e ritmo no meio e no sprint |
| Garra (GAR) | Força média da arrancada final, que acontece sempre (a de cada corrida varia pela seed); com mais Garra ela começa mais cedo e empurra mais |
| Sorte (SOR) | Chance de rolar um segundo dado no Dado da Sorte (não mexe nas skills, que ativam sempre); fora da corrida, a genética de Sorte melhora a cruza e o drop raro do AFK (D8, seção 6 e 8.3a); **só de nascimento**, fora do Poder |

**Nada cresce sozinho.** O status de um cavalo é a **base** (raridade + genética) mais os **pontos
comprados** pelo jogador, e só isso:
- **Base:** `início da raridade + 16·genética/31`. A genética vai de 0 a 31 por status, à mostra como
  nota (C, B, A, S), e vem só do nascimento. O início da faixa por raridade:

  | Raridade | Base nasce entre | Fator de pontos | Vagas de skill |
  |---|---|---|---|
  | Comum | 40 e 56 | ×1,00 | 1 + a do tipo |
  | Mágico | 44 e 60 | ×1,05 | 2 + a do tipo |
  | Raro | 49 e 65 | ×1,10 | 3 + a do tipo |
  | Lendário | 54 e 70 | ×1,15 | 4 + a do tipo |
  | Mítico | 60 e 76 | ×1,20 | 5 + a do tipo |
- **Pontos por nível:** cada nível dá pontos, e o jogador distribui todos na seção Pontos da ficha do cavalo e confirma.
  Nível 1 dá 0; a taxa é 2 por nível no nível 2 e sobe em linha reta até 6 no nível 50 (média 4). O total
  até o nível L é multiplicado pelo fator da raridade (tabela) e das **estrelas** (★ ×1 / ★★ ×1,09 /
  ★★★ ×1,22). Exemplos, Comum / Mítico: ★★ nível 11 = 25 / 31, nível 30 = 100 / 120, nível 50 = 213 / 256;
  ★ nível 50 = 196 / 235; ★★★ nível 50 = 239 / 286.
- **Custo por faixa, até 150:** num mesmo status, os 10 primeiros pontos custam 1 cada, do 11º ao 20º
  custam 2, do 21º ao 30º custam 3, e assim por diante (comprar 10 custa 10; 20, 30; 30, 60; 50, 150).
  A genética não entra no custo. O teto é um só, **150 em cada status**, igual para todas as raridades;
  ninguém chega lá (o pior caso, Mítico ★★★ nível 50 com os 10 torrões e tudo num status, dá 148). Isso substitui o
  limite de 34% e o teto por raridade: o custo crescente é o que impede "tudo em um status" de vencer
  (numa sonda, sem custo ele vencia 86% dos duelos; com custo, cinco builds diferentes ficaram entre 47%
  e 62%).
- **Sorte não recebe pontos:** fica com a base, de 40 a 76.
- **Mudar de ideia:** a primeira redistribuição de cada cavalo é grátis e devolve todos os pontos;
  as seguintes usam a **Rédea nova** (8.2). Com páreo aberto, a montaria ativa não redistribui.

A corrida é linear até 150: cada ponto rende parecido em qualquer status (num Raro nível 20, +10 pontos
valem de 9,6 a 11,0 p.p. de vitória nos seis status de corrida, maior ÷ menor = 1,15), então escolher
onde pôr os pontos é escolha de estilo. A **build equilibrada** é a mais forte; as inclinadas ficam
poucos pontos percentuais abaixo (spec 1b §15).

**Skills de vaga: ativam sempre e têm rank (2026-11-19).** Quando o gatilho acontece (largada, reta, curva,
subida, estamina baixa, reta final, Dado, clima), a skill de vaga **ativa sempre**, sem sorteio: raridade,
nível e Sorte não mudam a ativação (a raridade dá as vagas; na corrida a Sorte só vale no Dado, seção 4). Cada skill
tem um **rank, de I a V, por cavalo**: um fator único por rank multiplica só a parte de bônus do efeito
(duração e distância não crescem) e, no rank V, cada skill ganha um **marco** próprio. O rank sobe na aba
Skills com **Ouro + Pergaminhos de técnica** (8.2) e, do IV para o V, também **1 Selo do campeão** (seção 7), sem sorteio, sem falha e sem volta; com páreo aberto,
o cavalo ativo não sobe rank. O rank entra no Poder; Cupom, Manual e aprendizado por nível entram no rank I
(o Cupom perde o rank da skill que sai); os bots da sala usam a média arredondada dos ranks do cavalo do
jogador, e os oponentes dos ginásios têm rank fixo por etapa. Spec:
`docs/superpowers/specs/2026-11-19-skills-ranks-design.md`; a escala, os marcos, o custo e o texto de cada
skill por rank estão no wiki (Skills, "Rank das skills"), gerados do código.

A cada nível ganho há 8% de chance de **aprender** uma skill nova, se
houver vaga (11% com a Insígnia da Grama, 8.6). Cada montaria também tem **sexo** (macho/fêmea), para o cruzamento.

## 4. Tipos, clima e Dado da Sorte

Três tipos: 🔥 Fogo, 💧 Água e 🌿 Grama. O tipo age só pela **skill de tipo** e pelo clima; ele não
soma pontos de status.

**Skill de tipo.** Todo cavalo tem a do seu tipo, em vaga própria, **sempre ativa** (sem sorteio) no
terço da pista que é do tipo; o terço é proporcional à distância. Ela **multiplica os dois status do
tipo** nesse terço (× (1 + m·P)); a força P cresce com nível e raridade, de forma diferente por tipo
(Comum nível 1 vale 1 nos três). A seção Skills da ficha mostra o ganho em pontos para o cavalo. Ela nunca troca.

| Tipo | Skill | Terço | Status multiplicados |
|---|---|---|---|
| 🔥 Fogo | Labareda | primeiro | Velocidade e Aceleração |
| 🌿 Grama | Raízes Firmes | do meio | Força e Manobra |
| 💧 Água | Maré Alta | último | Estamina e Garra |

Como a skill multiplica os status que o jogador comprou, investir no tipo tem sinergia: a build "forte
no tipo" fica em 48–53% contra as outras. A meta que vale é o **equilíbrio dos tipos** num campo misto
(cada tipo vence perto do justo, de 16,3% a 17,2%). As oito skills **gerais** servem a qualquer tipo; as
de um tipo só ele aprende (Fogo 2, Água 3, Grama 2). Skill que atrapalha rival fica fora por enquanto
(rever depois do teste fechado).

O triângulo (Fogo > Grama > Água > Fogo) age **só pelo clima** na corrida valendo; nos duelos de ginásio ele também vale como vantagem de elemento (8.6). O dono do clima ganha **+1,5 em cada status** de corrida (VEL, ACE, MAN, FOR e GAR; com a skill de clima do elemento ativa, de +3,5 no rank I a +4,7 no rank V: números no wiki; as 4 peças do conjunto do clima, suspensas, não acumulam com ela); o penalizado, −1,5. É uma soma fixa, não um percentual: vale o mesmo em qualquer nível (D3, 2026-11-25; o código guarda isso como m = 1,03 / 0,97, somado como (m − 1) × 0,5 ao status/100).

| Clima | Favorece | Penaliza | Efeito geral |
|---|---|---|---|
| ☀️ Sol | Fogo | Grama | gasto de estamina +4% |
| 🌧️ Chuva | Água | Fogo | todos −1,5% de velocidade |
| 🌫️ Névoa | Grama | Água | — |
| ☁️ Nublado | — | — | ninguém é favorecido |

**Dado da Sorte:** quando o líder cruza 1/3 e 2/3 da pista, todas as montarias rolam um dado de 1 a 100; a chance de rolar um segundo dado e ficar com o melhor é **(Sorte − 40)/40**, de 0 (Sorte 40) a 1 (Sorte 80 ou mais): a Sorte nasce entre 40 e 76, e a conta começa onde ela começa.
O maior dado vence (empate: só os empatados rolam de novo) e o clima vira o do tipo do vencedor; se já for esse, o clima segura.
Tudo sai da seed da corrida: a sorte vicia o dado, não o decide (um Mítico de genética 31 contra sete Comuns de genética 0 vence o Dado em 20,8%; o justo é 12,5%). A Sorte vale pouco na corrida (0,7 p.p. entre os extremos de genética), por desenho: o papel dela é a criação e o PVE (D8). O Dado Viciado não soma Poder (peso 0 desde a D8): só mexe no Dado.

**Mapa aleatório, sem extremos:** cada corrida sorteia pela seed uma pista de 1.400 a 2.000 m (de 50 em
50) dividida em 5 a 9 blocos de **reta** (Velocidade), **curva** (Manobra) ou **subida** (Força); o
primeiro e o último bloco são sempre reta. Toda pista tem curva e subida, e nenhum tipo de bloco passa
de metade da distância: assim o sorteio da pista não decide a corrida. Também sorteia o piso (grama,
terra ou areia) e o clima inicial.

**Iniciais:** Brasa (Fogo), Maré (Água) e Ipê (Grama) são Comuns de duas estrelas, nível 1, sem skill
de vaga, com a mesma soma de genética e a base de 45 a 52 em cada status. Cada um é forte nos dois status do seu tipo (Brasa em VEL e ACE,
Maré em EST e GAR, Ipê em MAN e FOR) e vence de 30% a 37% contra os outros dois (de 22% a 45% em
cada faixa de distância). No nível 25 caem na Prata (Poder 782–791).

## 5. Protótipo

`prototype/` contém o protótipo web (sprites, simulação e fluxo de aposta). Em 2026-11-10 ficou decidido que ele vira a base do jogo: a mesma base web empacotada para Android, com os módulos de regra indo para o servidor.

**Fluxo de telas.** O jogo abre no Rancho (etapa 2, A4, 2026-12-20; spec `docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md` §4a): a cena do rancho de borda a borda, com um prédio por destino (o portão da Pista abre Correr, ou a corrida que terminou; o Estábulo; o Haras; a placa da Expedição; o Treino; a caixa de correio da Diária; a Loja), até 3 cavalos na cerca e o balão "Próximo" do peão, que sugere uma coisa por vez, numa ordem fixa (a corrida terminada, a sala aberta, a recompensa do dia, o prêmio no baú, os pontos livres, a revanche do líder e, sem nada disso, correr). O jogo tem uma barra de 5 abas (Rancho, Estábulo, Correr, Expedição e Loja; a Loja vende também peças e Pedras Negras, com o selo "só AFK"), embaixo no celular e à esquerda no desktop (≥ 900 px), e um cabeçalho com o saldo (Ouro) e o botão Perfil (estatísticas, insígnias dos ginásios e "Recomeçar"). O Haras não está na barra: é uma subtela com Voltar, aberta pelo prédio do Rancho e pelo Cruzar do Estábulo. A recompensa diária (8.2a) abre no Rancho, pela caixa de correio ou pelo balão. O Estábulo tem uma lista de linhas (retrato pequeno com o nível e os pontos a distribuir, nome, raridade e estrelas, tipo e Poder; a ativa leva a plaquinha "Ativa" e a ordem nunca muda); tocar numa linha abre a ficha da Montaria, com o cavalo em retrato grande e quatro abas: Status, Skills, Peças (o equipamento, com o selo "só AFK") e Ficha. A aba Ficha guarda "Tornar ativa", renomear, liberar, porte, marcas, cruzas restantes e pais. A aba Status põe cada status numa linha, com +1/+5/+10, e prende a barra do Confirmar (com o Poder do rascunho) embaixo da tela. Botão indisponível mostra o motivo no toque. Largada, corrida e resultado são telas cheias, sem barra. A corrida PVP continua automática. A aba Expedição tem os três ginásios (8.6) e, embaixo, o bloco recolhido "Cavalos selvagens", com o selo "em breve" (a captura ainda não existe).

**Arte do protótipo.** Os cavalos usam moldes gerados no PixelLab (retrato, parado e galope de 9 quadros por estilo de crina), recoloridos na hora com a paleta de cada montaria; ícones também do PixelLab, logotipo e capa do Canva; pista, clima e interface por código. Na corrida, o Dado da Sorte, as skills, a Garra e o cansaço aparecem no próprio cavalo, e o clima e o vento (só visual) aparecem na pista. Detalhes: `docs/superpowers/specs/2026-11-08-visuais-design.md` e `docs/superpowers/specs/2026-11-09-corrida-viva-design.md`.

**Acabamento da interface (Visuais 2, parte 3a).** Cada componente é desenhado em camadas: as linhas (contorno de 2 px, bisel em três tons, sombra) saem de `box-shadow` do CSS, e peças pequenas de pixel (rebites, pregos, veio da placa, ⓘ) vão por cima como imagens `pixelated` em múltiplos de 2 px. Não há `border-image`: molduras inteiras mostraram linhas nas emendas em densidades como 2,625 (comum em Android). As peças são feitas à mão em mapas de texto (`prototype/tools/interface-arte.mjs`), com as cores dos tokens do `game.css`, e entram no build; a folha `prototype/dist/interface.html` mostra todos os componentes. As duas fontes (Press Start 2P, só em 8, 16 ou 24 px, e Jersey 10) vão embutidas no jogo em `data:` (subconjunto latino, licença OFL, `prototype/assets/fontes/`), com o Google Fonts de reserva. Spec: `docs/superpowers/specs/2026-11-14-interface-acabamento-design.md`.

**Tela da corrida e resultado (Visuais 2, parte 3c).** Embaixo da pista, uma faixa de ordem mostra todos os corredores na ordem do momento (a posição em creme, dourada no item do jogador, e o selo com o número da raia na cor da seda) e, numa segunda linha, o nome e a distância de quem vem logo à frente e logo atrás ("colado" quando a distância some); em tela baixa fica só a linha dos corredores. No Dado da Sorte, uma faixa grande na pista mostra "DADO DA SORTE" enquanto os dados giram e, quando eles param, o maior dado (o cavalo e o número), o efeito no clima e o número do jogador; ao mesmo tempo, a faixa de ordem mostra o número de cada corredor, com o do vencedor marcado. Quando o jogador cruza a linha, uma faixa com o lugar (VITÓRIA! em ouro, 2º e 3º em prata e bronze) fica cerca de 2,5 s antes do resultado; essas faixas descem para o pé da pista quando cobririam o cavalo do jogador, e "Pular" leva ao resultado na hora. O resultado mostra o pódio com o 1º lugar maior no centro, a manchete, entrada, prêmio, XP e saldo, os botões lado a lado e duas abas, Chegada (a ordem de chegada) e Momentos (os momentos da corrida); no caso comum (sem avisos de nível, skill ou Ouro), tudo isso até as abas cabe na primeira tela do celular. Spec: `docs/superpowers/specs/2026-11-15-tela-da-corrida-design.md`.

## 6. Estábulo e cruzamento

Spec completa e algoritmo: `docs/superpowers/specs/2026-11-06-cruzamento-design.md` (o código é `prototype/src/breed.js`). Números reais: `docs/wiki.md` (Cruzamento); potros de exemplo em `docs/exemplos.md` §4.

**Estábulo (D1, 2026-11-26):** começa com 2 vagas; compra com Ouro até 5 — a 3ª por 2.000, a 4ª por 10.000 e a 5ª por 50.000 (ajustáveis depois de simular o farm). As 2 vagas por Gemas e a 1 do VIP (total 8) vêm com a loja. Saves de antes ficam com as vagas que já tinham (até 8). Cada montaria tem nome, raridade + estrelas, tipo, sexo, nível e cruzamentos restantes (♂ 2 / ♀ 1). O selo da montaria mostra os pontos que ainda dá para distribuir. Uma delas é a ativa (a que corre). Liberar não devolve Ouro; a ativa e a última montaria não podem ser liberadas.

**Felicidade no Estábulo (2026-12-10):** o cartão do cavalo tem, na linha do nível, um rostinho (Feliz sorrindo,
Contente com a boca reta, Triste com a boca para baixo; desenhados por código) e uma barrinha cheia até o valor; o toque
mostra a faixa, o número e o bônus do treino. O Alimentar mostra o ganho de cada comida ("+10" com o rostinho feliz). Regra em
§8.3a. No Rancho (etapa 2): uma carinha sobre o cavalo.

**Estrelas (★/★★/★★★):** saem do cruzamento (regra abaixo), sobem com a Estrela de treino (8.2) e multiplicam os pontos por nível do potro (§3). O status do potro sai só da genética e da raridade; as estrelas não mexem nele.

**Haras:** o jogador escolhe uma montaria sua e um parceiro de sexo oposto: outra sua ou um reprodutor de aluguel (selvagens não Míticos). Aluguel = base da raridade (Comum 100 · Mágico 250 · Raro 600 · Lendário 1500) × estrelas (★ ×1 / ★★ ×1,25 / ★★★ ×1,5), arredondado. Dois seus: 50 Ouro. **Troca:** dois seus de sexos opostos, 50 Ouro, qualquer número de cruzamentos restantes; os dois pais somem e o potro ocupa a vaga de um deles. O cartão "Potro previsto" mostra as chances de raridade e de estrelas antes de pagar; a conta por extenso fica em "Detalhes". Resultado instantâneo (gestação com timer fica para depois).

**Chance de raridade do potro** (L = nível efetivo; interpolação linear entre lv1 e lv30; alvo fora de Comum–Lendário soma no limite):

| Pais | 1 abaixo | igual | 1 acima | 2 acima |
|---|---|---|---|---|
| mesma raridade, lv1 → lv30 | 45% → 30% | 54% → 65% | 1% → 4,5% | 0% → 0,5% |
| raridades diferentes, lv1 → lv30 | 35% → 20% | 50% → 50% | 15% → 29% | 0% → 1% |

A base é a menor raridade entre os pais. **Estrelas do potro:** se a raridade subiu, nasce ★; se desceu, ★★★; se igual, a base é 0,6·estrelas da égua + 0,4·estrelas do garanhão (arredondada) e o sorteio é desce/mantém/sobe = 25% → 10% / 55% → 50% / 20% → 40% (lv1 → lv30).

**Sorte dos pais (D8, 2026-11-26):** s = 0,6·genética de Sorte da égua/31 + 0,4·a do garanhão/31 (0 a 1); até **5·s p.p.** saem de "1 abaixo" para "1 acima" na raridade e de "desce" para "sobe" nas estrelas (nunca mais do que a coluna tem). Ex.: Raro × Raro no nível 30 com Sorte 31 nos dois: Lendário 5% → 10%. Mesmo sorteio pela seed; as tabelas acima são sem Sorte.

**Chances saturam no nível 30; a égua pesa 60%:** L = (0,6·nível da égua + 0,4·nível do garanhão) / 30, limitado a 1. **Mítico nunca nasce de cruzamento — só por despertar** (Lendário → Mítico, depois das expedições).

**Tipo, sexo e genética:** pais do mesmo tipo passam o tipo; diferentes, 50/50. Sexo 50/50. A genética é **metade herdada**: por status, 50% de chance de vir de um dos pais (sorteado), senão sai de 0 a 31. O potro nasce no nível 1, sem pontos comprados e com a primeira redistribuição grátis.

**Skills e Corcel:** a skill de tipo vem sempre, com o tipo. O potro herda cada skill de vaga dos pais compatível com o seu tipo com 35% de chance, até as vagas da raridade; completa até o mínimo de nascimento com skills sorteadas. A skill herdada nasce um rank abaixo do pai que a tem (o maior, se os dois têm; nunca abaixo do I) e a sorteada nasce no rank I, sem sorteio novo. Corcel é a montaria com todas as skills "de linha" da sua raridade; garante herança de skill:

| Raridade | Conjunto do Corcel | Skills garantidas |
|---|---|---|
| Comum | Arranque | dois Corcéis: garante até 2 · um só: até 1, com 50% de virar 2 — sempre limitado às candidatas (skills herdáveis dos pais) e às vagas da raridade do potro |
| Mágico | Arranque, Sprint | idem |
| Raro | + Drift | idem |
| Lendário | + Saída Rápida | idem |
| Mítico | + Arrancada Final | idem |

**Marcas e jóquei (só aparência, 2026-11-13):** spec em `docs/superpowers/specs/2026-11-12-cavalos-marcas-design.md`; números em `docs/wiki.md` (Marcas e jóquei). Cada cavalo tem 3 genes de marcas: cara (nenhuma, estrela, listra, frente branca), patas (0 a 4 meias brancas) e corpo (liso, malhado, pintado, ruão). O potro herda cada gene de um dos pais (égua ou garanhão, 50% cada) com 10% de mutação para um valor qualquer, pela RNG da seed (sequência própria, sem mexer no resto do potro). Marcas não entram em status, Poder, preço, skills nem na corrida. O jóquei é do jogador: padrão da seda (6) e cor do capacete (8), escolhidos no Perfil e valendo para todos os cavalos; o dos rivais sai da seed da sala. A raridade aparece em escada: Comum nada, Mágico brilho na crina, Raro brilho e 3 faíscas, Lendário brilho mais forte e 5 faíscas, Mítico igual ao Lendário e rastro de luz na corrida. **Onda 2 das pelagens (2026-12-07):** a cara ganha a malacara (a cara inteira branca) e o corpo ganha leopardo, oveiro e salpico (no fim das listas; os nomes de hoje são os de `docs/wiki.md`); a mutação do corpo segue pesos (liso 40, pampa 14, rosilho 14, manta 12, oveiro 8, salpico 6, leopardo 5) e cavalo sem marcas próprias nunca ganha um valor novo (spec `docs/superpowers/specs/2026-12-07-pelagens-geneticas-design.md` §10).

**Portes (só aparência, 2026-11-13):** spec em `docs/superpowers/specs/2026-11-13-cavalos-portes-design.md`; números em `docs/wiki.md` (Portes). Cada cavalo tem um porte, o corpo do desenho: esguio (pernas longas e finas, pescoço comprido), padrão (equilibrado) ou robusto (mais baixo e largo, crina farta), iguais nos três elementos. O potro herda o porte de um dos pais (50% cada) com 10% de mutação para um dos três, pela RNG da seed (sequência própria, separada das marcas). Porte não entra em status, Poder, preço, skills, aluguel nem na corrida. Os iniciais são todos padrão. São 12 moldes (3 portes × 4 estilos de crina).

## 7. Equipamentos (só PVE: treino AFK)

> **Voltou em 2026-11-23 como equipamento de PVE (bloco B do AFK).** As peças **só valem no treino AFK** (8.3a):
> **nunca** entram no Poder, no pareamento, na sala nem na corrida do PVP ou dos ginásios, e os bots não têm peças.
> Por isso não há trava com páreo aberto: equipar, tirar, melhorar e reforjar ficam liberados sempre. No `game.js`,
> `GEAR_ON` liga as telas e `GEAR_PVP` (desligado) guarda o caminho antigo. Spec:
> `docs/superpowers/specs/2026-11-23-afk-drops-design.md` (§5.6, §5.7 e §5.9); números no wiki (Equipamento, Treino).

Cada montaria usa um **set de 5 peças**, de um **inventário compartilhado**. As peças vêm da **Loja** (Ouro), dos
**drops do treino AFK** e da **Forja**; melhoram de +0 a +10 com **Pedras Negras**. Sem durabilidade e sem limite de
vagas (por enquanto). Na ficha do cavalo, a seção **Peças** traz o selo "só no Treino", o total que as peças somam no treino e as
linhas de cada peça.

**Principal de corrida (só no duelo do AFK), pelo slot:** Ferraduras: Velocidade · Sela: Estamina · Estribos: Manobra ·
Testeira: Aceleração · Armadura: Força. Vale o valor da raridade mais **0,2 por nível de melhoria**; a soma das peças é
arredondada para o status inteiro. Calibrado pela meta E4 (`docs/exemplos.md` §5b).

| Raridade | Principal | Linhas de farm | Preço | Venda (25%) |
|---|---|---|---|---|
| Comum | +0,75 | 0 | 100 | 25 |
| Mágico | +1 | 1 | 250 | 63 |
| Raro | +1,25 | 2 | 600 | 150 |
| Lendário | +1,75 | 3 | (não se vende) | — |

**Linhas de farm (no lugar do secundário antigo).** Cada linha sorteia, pela seed, o **tipo** (material, XP, drop
raro, troféu, Ouro do treino; sem repetir na mesma peça) e o **valor** dentro da faixa da raridade (tabela no wiki). O
farm do cavalo é a soma das linhas das peças equipadas e soma ao bônus do bestiário. Peças de antes das linhas ganharam
as suas pela seed do save e pelo número da peça (sempre as mesmas).

Peças Comum e Mágica são soltas; Raro e Lendário vêm em **conjuntos** (Sol, Chuva, Névoa), um por ginásio (Fogo:
Sol · Água: Chuva · Grama: Névoa). Conta-se o maior número de peças equipadas do mesmo conjunto; os bônus acumulam:

| Peças | Bônus (só no treino AFK) |
|---|---|
| 3 | +10% em todas as linhas de farm |
| 4 | O bônus do clima do conjunto sobe de 1,03 para 1,07 quando a montaria é do elemento favorecido por ele |
| 5 | A montaria ignora a penalidade de clima |

**Melhoria (+0 a +10).** Cada tentativa gasta Pedras Negras e tem chance de sucesso decrescente. A partir de +6, falhar
faz a peça **cair um nível**. A pedra é paga e o resultado sorteado pela seed antes de ser mostrado, e o sorteio não se
repete ao recarregar.

| De → para | +0→1 | +1→2 | +2→3 | +3→4 | +4→5 | +5→6 | +6→7 | +7→8 | +8→9 | +9→10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Chance | 100% | 90% | 80% | 70% | 60% | 50% | 40% | 35% | 30% | 25% |
| Pedras por tentativa | 1 | 1 | 1 | 1 | 1 | 1 | 2 | 2 | 2 | 2 |
| Se falhar | nada | nada | nada | nada | nada | nada | cai p/ +5 | cai p/ +6 | cai p/ +7 | cai p/ +8 |

**Loja e venda.** Uma aba por slot (1 Comum, 1 Mágica e 3 Raras, uma de cada conjunto) e uma aba de Pedras (×1 por 40
de Ouro, ×5 por 200). Comprar não equipa. Só a peça **comprada na loja** vende de volta (25% do preço da raridade, com
"Desfazer" até sair da tela); a que caiu no treino ou saiu da forja **não tem preço de venda** (só "Descartar"), para o
treino não virar Ouro por fora do teto da meta E1. Lendário nunca é vendido.

**Pedra Negra.** Vem da Loja, dos drops do treino e da Forja. A Pedra do pódio do PVP **continua desligada**.

**Forja (aba Expedição).** Receitas fixas, sem chance de falhar; o jogador escolhe o ginásio (os materiais e o
conjunto) e o tipo da peça. Só as linhas de farm são sorteadas, pela seed, depois de confirmar.

| Forjar | Custo |
|---|---|
| Peça Comum | 10 materiais do ginásio + 100 de Ouro |
| Peça Mágica | 25 materiais + 3 incomuns + 300 de Ouro |
| Peça Rara do conjunto do ginásio | 60 materiais + 10 incomuns + 1 troféu do ginásio + 800 de Ouro |
| Peça Lendária do conjunto do ginásio | 120 materiais + 20 incomuns + 3 troféus + **2 Selos do campeão** + 3.000 de Ouro |
| Pedra Negra | 8 materiais + 30 de Ouro |
| Pergaminho de reforja | 15 materiais **de qualquer ginásio** (somados) + 1 incomum de qualquer um + 150 de Ouro |

"Materiais" é a soma dos dois materiais comuns do ginásio (gastos meio a meio); o troféu é de qualquer oponente dele.
O Pergaminho gasta primeiro do material que o jogador tem mais.

**Reforja.** Na peça, "Reforjar" sorteia de novo **uma linha escolhida** (tipo e valor; o tipo não repete o das outras
linhas). Gasta 1 **Pergaminho de reforja** e Ouro, que cresce a cada reforja **na mesma peça** e nunca volta: 100 · 150 ·
230 · 340 · 510… (100 × 1,5ⁿ, arredondado para 10). O sorteio sai da seed do save, do número da peça e do número de
reforjas dela, só depois de confirmar (recarregar não muda). Com **1 Selo do campeão** junto, a linha **mantém o tipo** e
o valor sai da **metade de cima** da faixa.

**Selo do campeão (só PVP).** Cai **só para o 1º lugar de corrida valendo**, 10% pela seed da sala na liquidação. Nunca
no treino, no AFK, na loja nem por Gemas. Usos: a subida do rank IV → V de uma skill (1 Selo, além do Ouro e dos
Pergaminhos de técnica), a reforja garantida e a forja da Lendária (2 Selos). Até 99 na mochila.

**Depois (fora do protótipo):** durabilidade e reparo · limite de vagas no inventário · peça Mítica · mercado entre
jogadores · cosméticos por Gemas · desmanche · transferência de peças entre contas.

## 8. Redesenho aprovado em 2026-11-10 (blocos 2 a 7: do bloco 4 já entraram os itens de treino e a loja por Ouro, e os ginásios da Expedição estão no jogo; o resto não está implementado)

> Aprovado em conversa com o Vinicius, parte por parte. Entra em blocos, cada um com spec própria em
> `docs/superpowers/specs/`. **O bloco 1 (status, tipo e pistas sem extremos) está implementado desde
> 2026-11-11 e o 1b (crescimento livre) desde 2026-11-13**, e já são a regra das seções 3, 4, 6 e 7. Do bloco 4, os itens de
> treino, a mochila, a loja por Ouro (8.2) e a recompensa diária (8.2a) estão no jogo, e os ginásios da Expedição (8.6) também. Enquanto um bloco não é implementado, vale o que
> as seções 3 a 7 e o `docs/wiki.md` descrevem. Os números saem de simulação e ficam na spec de cada bloco.

### 8.1 Preparação (bloco 2)
- **Preparação com relógio (no jogo desde a D2, 2026-11-26; spec `docs/superpowers/specs/2026-11-26-d2-preparacao.md`):**
  a sala abre, a pista aparece e o jogador tem 12 segundos (`ECONOMY.preparacaoS`) para trocar de cavalo com um toque, na
  própria sala. No zero a corrida larga sozinha; o relógio corre fora da sala e com o jogo fechado (ao voltar, o
  cabeçalho avisa que a sala largou sozinha e o valor da entrada; a colocação aparece na corrida, que fica na aba
  Correr; D10, 2026-12-21). O treino também tem relógio. Trocar de ferradura fica de fora: o equipamento não vale no PVP.
- **A entrada do jogo (Entrada P1, decisões D1 a D15 de 2026-12-21 e V1 a V7 de 2026-12-22; plano
  `docs/superpowers/plans/2026-12-20-entrada-p1.md`):** só textos e telas, nenhum número muda.
  - **1ª tela:** os três iniciais de uma vez, numa carta curta (nome, elemento, lema, "Fortes: X e Y", "Bom" e "Ruim"
    de clima); o resto fica em "Ver detalhes". Nenhum vem marcado: o botão começa em "Toque num cavalo" e vira
    "Escolher <nome>". "Ajustes" no topo abre as Animações.
  - **Aba Correr (Cartão do páreo, 2026-12-28):** "Quem corre" (o cavalo, com "Trocar") e "Quanto vale" (cada entrada com "1º leva
    até N", o maior 1º prêmio que a próxima sala pode pagar). Junto do botão, para todos: "Ao procurar, a sala abre e larga em 12 s.
    A entrada (E) sai na largada e não dá para desistir." Os três avisos do novato, o pote e o Dado estão em "Como funciona ›".
  - **Sala (Cartão do páreo, 2026-12-28):** cabe numa tela a 360 × 640 com até 8 corredores. Três ladrilhos (clima, com "bom" ou
    "ruim" para o cavalo; pista, com a distância e o que ela pede; prêmio), a lista de quem corre na ordem das raias, com o Poder
    em número e barra, e a barra presa com o relógio e "Largar agora · −50". Tocar num ladrilho abre uma gaveta com o detalhe; o
    "Trocar" da sua linha abre os seus cavalos com o clima para cada um. O botão do topo é "‹ Sair · larga e cobra". No treino
    gratuito, o ladrilho diz "Treino, sem entrada" e a gaveta, "Rende metade do XP e de 10 a 30 de Ouro." (V4).
  - **Fora da sala:** a aba Correr diz que a sala do Páreo nº N larga sozinha em N s e cobra a entrada mesmo com o
    jogador fora, com "Voltar à sala"; nas outras abas um chip no lugar do logo conta o tempo e o valor. Depois da
    largada sozinha, o chip diz "Sala largou" e leva à corrida já paga; na aba Correr a frase "Sua sala do Páreo nº N
    largou sozinha (−50 de Ouro)." vem com "Ver a corrida" como botão principal e "Procurar corrida" embaixo (V3; no
    treino, sem o valor).
  - **Treino AFK:** enquanto mede a chance de vitória, a vaga diz que o jogo precisa ficar aberto alguns segundos e que,
    antes disso, ela não rende com o jogo fechado; "Coletar tudo" fica numa linha no topo quando o baú tem prêmio.
  - **Resultado:** o bloco "Como foi a corrida" diz só fatos gravados na simulação: os climas da corrida e a distância
    para o cavalo à frente (ou ao 2º, para quem venceu; ou ao último lugar com prêmio). Na subida de nível, "+N pontos
    livres" com o botão "Distribuir", que abre a ficha na seção Pontos.
- **Limite:** o cavalo escolhido não pode ter Poder acima do que a sala viu. Nada é re-sorteado.
- **Ferradura de tração:** família nova, reduz a perda em terra e areia.

### 8.2 Itens de treino e as duas lojas (blocos 4 e 6)
A Gema compra cosméticos, VIP e vagas (D1, 2026-11-26). O Ouro nunca é vendido, por dinheiro nem por Gemas; as vantagens
pagas são só as listadas na spec da loja, cada uma com teto em `data.js` e coberta por teste. Item comprado com Gema
nunca tem resultado sorteado. **VIP** (com Gemas ou muito Ouro): +5% de XP, +2% de Ouro no treino AFK, +1 vaga no
estábulo e cruza mais rápida; preço e duração na spec da loja.

**No jogo desde a frente de itens (spec `docs/superpowers/specs/2026-11-16-itens-loja-diaria-design.md`):** os cinco
itens de treino, a mochila e a loja por Ouro. Cada item é de uso único, vale para um cavalo, pede confirmação e não tem
volta. Na loja, a compra é de um toque; a de 1.000 de Ouro ou mais (hoje, só a Estrela de treino) pede confirmação
(L4, 2026-12-28). Os números ficam juntos em `GameData.ITEMS` (`prototype/src/data.js`), para ajustar depois de jogar.

| Item | O que faz | Por Ouro ou jogando (no jogo) | Por Gemas (bloco 6) |
|---|---|---|---|
| Torrão de açúcar | 1 ponto a mais para distribuir, para sempre; até 10 por cavalo | loja: 120 de Ouro, 2 por dia; diária: 2º dia | não |
| Estrela de treino | sobe 1 estrela (não passa de ★★★) | loja: 2.000 de Ouro, 1 a cada 7 dias; diária: 7º dia a cada 4 calendários | não |
| Rédea nova | redistribui os pontos; a primeira de cada cavalo é grátis | jogando: 7º dia da diária e a 1ª vitória sobre cada líder de ginásio (8.6); depois também missões; **nunca por Ouro** | sim |
| Cupom de troca de skill | uma skill das vagas sai e entra outra, sorteada entre as que o cavalo pode aprender | loja: 250 de Ouro, 1 por dia; diária: 6º dia | sim, skill escolhida numa lista |
| Manual de doma | tentativa na hora: 35% de chance de aprender uma skill; o manual é gasto mesmo se não aprender | loja: 200 de Ouro, 1 por dia; diária: 4º dia | sim, garante aprender |
| Pergaminho de técnica (2026-11-19) | sobe o rank de uma skill, junto com Ouro (seção 3); não se usa pela mochila | jogando: pódio de corrida valendo e 1ª vitória em etapas dos ginásios (8.6); **nunca por Ouro** | não |
| Acelerador de cruza · vaga extra de estábulo (2 por Gemas, além das 5 pelo Ouro; +1 do VIP) · redefinir cruzas · mudar aparência | — | não | sim |

- **Mochila:** até 99 de cada item; a Rédea nova tem o teto dela, 999. Fica na aba **Loja**, parte Mochila:
  uma grade com o que o jogador tem, com os filtros Tudo, Cavalo, Forja e Troféus, e o que falta recolhido em "Ainda não
  tem". Tocar num item abre a ficha dele (o que faz, de onde vem, onde usa), e o uso acontece ali; Torrão e Estrela também se usam na ficha do cavalo (seção Pontos), Manual e Cupom na seção Skills.
- **Loja, parte Comprar:** três prateleiras (Do dia, com os itens; Peças; Pedras). Cada produto é um cartão: o preço é o botão da
  compra e o resto abre a ficha. A Rédea nova não aparece, porque não se vende.
- **Loja de itens:** só Ouro, e nunca gasta o Ouro guardado para a entrada da sala aberta. Ordem fixa: Torrão, Manual,
  Cupom, Estrela. O limite do dia volta a zero quando o dia muda; o da Estrela conta 7 dias desde a última compra.
- **Pergaminho de técnica:** só se ganha jogando. Cai no pódio de corrida **valendo** (nunca em treino), sorteado pela
  seed da sala na liquidação do prêmio, e vem no prêmio da 1ª vitória de algumas etapas dos ginásios (a revanche não dá).
  Nunca na loja, nunca na diária, nunca por Gemas. É gasto, com Ouro, só ao subir rank, na seção Skills da ficha. Chances, quantidades
  e custo de cada rank: wiki (Skills, "Rank das skills").
- **Cupom e Manual** não se usam no cavalo ativo com a sala aberta, e o sorteio sai da seed do save (recarregar a
  página não muda o resultado). A skill de tipo nunca troca. A skill que entra fica no rank I; no Cupom, o rank da que
  sai é perdido (a confirmação avisa). O aprendizado por nível continua com 8% por nível (11% com a Insígnia da Grama, 8.6).

Gemas também caem de graça, em pouca quantidade, por missões.

### 8.2a Recompensa diária (frente de itens)
- **Calendário de 7 dias, com prêmios fixos e sem sorteio:** 60 de Ouro · 1 Torrão · 100 de Ouro · 1 Manual · 150 de
  Ouro · 1 Cupom · 200 de Ouro e 1 Rédea nova. A cada 4 calendários completos, o 7º dia também dá 1 Estrela de treino
  (o 28º resgate é o primeiro).
- **Uma vez por dia, só de abrir o jogo** e tocar em Resgatar; não pede corrida. **Não zera:** quem falta um dia continua
  de onde parou. Um jogo novo já começa com o dia 1 para resgatar.
- **Onde:** um cartão no topo do Estábulo (e um ponto na aba Estábulo enquanto há prêmio). Depois do resgate, o cartão
  vira uma linha com o prêmio de amanhã.
- **Mochila cheia** daquele item (99, ou 999 Rédeas): o resgate espera e o cartão diz por quê.
- **O dia é a data do aparelho.** Cada registro guarda o seu último dia: a diária, o do último resgate; a loja, o da
  última compra; a Estrela, o da última Estrela. Voltar o relógio para antes desse dia não libera aquele registro;
  adiantar libera a diária e os limites da loja. Quem mexe no relógio do aparelho consegue resgates e compras a mais
  (por exemplo: último resgate no dia 90; pondo o relógio em 91, 92 … 100, são 10 resgates no mesmo dia real). Sem
  servidor não há como impedir; fica aceito até o online.
- **Por calendário:** 510 de Ouro, mais Torrão, Manual e Cupom (570 de Ouro pelo preço da loja) e a Rédea nova.

### 8.3 Ouro, circuito e aluguel (blocos 4 e 5)
- **O Ouro entra devagar** (prêmio de corrida, recompensa diária — no jogo, 8.2a —, prêmios dos ginásios — no jogo, 8.6 —, circuito, aluguel, missões,
  venda de peça) **e sai por muitas portas:** entrada, registro de cruza que cresce com a raridade, taxa por
  tentativa de melhoria, itens de treino e a Estrela de treino, que sobe estrela (no jogo, 8.2), vagas com preço
  crescente, ração (bônus de XP) e, no futuro, despertar,
  taxa do mercado e inscrição em copas.
- **Cruza demora de 12 a 24 horas;** a égua fica ocupada.
- **Treino AFK (no jogo desde 2026-11-23; substitui o "circuito ocioso"):** seção 8.3a.
- **Aluguel:** o cavalo fica no haras da vila por 4, 8 ou 12 horas e volta com Ouro conforme a
  qualidade. Com servidor, o aluguel passa a ser entre jogadores.
- **Um trabalho por vez:** cada cavalo corre valendo, fica de aluguel ou cruza (o treino AFK é à parte: só o cavalo
  ativo com a sala aberta para de treinar).
- Vantagem paga no treino AFK e no aluguel só a listada na spec da loja, com teto (D1: o VIP dá +2% de Ouro no AFK).

### 8.3a Treino AFK (implementado em 2026-11-23: vagas, drops, baú, offline, bestiário, forja e equipamento de PVE)
Spec: `docs/superpowers/specs/2026-11-23-afk-drops-design.md`; regras em `prototype/src/afk.js`; números em
`GameData.AFK` (`prototype/src/data.js`) e no wiki (seção "Treino"); medições em `docs/exemplos.md` §5b.
- **O que é:** os cavalos correm sozinhos, um duelo atrás do outro, contra oponentes de ginásio **já vencidos**, e
  rendem XP, um pouco de Ouro e drops. O jogador assiste (as corridas são reais, ao vivo) ou coleta depois (offline).
  O PVP valendo continua sendo o centro: o Ouro do AFK por hora fica abaixo de 25% do do PVP (meta E1).
- **Caminho (refeito em 2026-12-27; na tela o nome é só "Treino"):** Expedição → Treino (vagas e baú) → oponente → cavalo e
  dificuldade; ou, na trilha do ginásio, a parada de um oponente vencido traz "Treinar aqui". O Bestiário e a Forja ficam ao lado.
- **Fases e dificuldades:** as 15 etapas dos ginásios × Normal, Difícil (oponente 12 níveis acima, prêmio ×2) e
  Lendária (25 acima, até o nível 45, prêmio ×4). A Difícil libera com 50 vitórias AFK na Normal da mesma etapa; a
  Lendária, com 50 na Difícil. A corrida é um duelo nas regras do ginásio (vantagem de elemento, largada Nublada, pista
  da casa, Dado da Sorte), sem cansaço, contra um cavalo da etapa em rodízio fixo. O treino nunca dá insígnia, Rédea,
  itens da 1ª vitória, prêmio de revanche, Torrão, Estrela, Manual, Cupom nem Pergaminho de técnica.
- **Vagas:** até 5 (a 1ª grátis; 1.000 · 3.000 · 8.000 · 20.000 de Ouro); um cavalo ocupa no máximo uma. O cavalo
  ativo para de treinar enquanto a sala do PVP está aberta (a vaga fica guardada) e volta quando ela fecha. Cavalo que
  sai do estábulo deixa a vaga; o que ele rendeu fica no baú.
- **Ganho:** na vitória, XP para o cavalo que correu (40 × (1 + 0,15 × etapa) × dificuldade), Ouro (0,3 a 1,2 por
  vitória × dificuldade: a fração vira Ouro inteiro pela seed) e os drops: material do ginásio sempre, e às vezes
  material incomum, Pedra Negra, comida (Feno, Cenoura, Maçã: XP e felicidade para um cavalo; Aveia dourada: +1 h no próximo
  período fora), peça de equipamento, Pergaminho de reforja e o troféu do oponente. Na derrota, 30% do XP e 25% do
  material. Os materiais e o incomum de cada ginásio só caem nele. Todo drop sai da seed da corrida.
- **Baú:** tudo cai num baú único; "Coletar tudo" passa de uma vez (o XP vai para cada cavalo ao coletar). Item acima
  do teto da mochila (999; troféus e Pergaminho de reforja, 99) se perde, e a tela avisa antes e pede confirmação.
- **Ao vivo e offline:** com a tela do treino aberta, cada vaga corre de verdade, no tempo do duelo (~75 s; o
  resultado sai da seed e é gravado antes de aparecer). Fora dela (outra tela, jogo fechado) o jogo usa a **chance
  medida**: 2.400 duelos simulados aos poucos para aquele cavalo naquela fase, guardados até o cavalo mudar; as
  corridas do tempo fora (minutos ÷ duração média × **0,7**: fora da tela o treino corre em 70% do ritmo e tudo rende
  70%, decisão de 2026-11-26; até 8 h, 12 h com a Aveia e o bestiário) são decididas pela seed
  contra essa chance e rolam os mesmos drops. O ganho esperado é o mesmo nos dois modos (meta E3). O relógio é o do
  aparelho; relógio para trás não rende.
- **Bestiário:** uma página por ginásio (oponentes com marcos de 10, 100 e 1.000 vitórias, materiais, peças do
  conjunto e troféus, vistos e obtidos). Bônus da conta, só no AFK: +1% de drop raro por oponente com 100 vitórias,
  +2% de XP por oponente com 1.000, +2% de chance de troféu por troféu, +1 h de limite offline por página completa.
- **Sorte do cavalo (D8, 2026-11-26):** a vaga soma até +15% ao drop raro (15% × genética de Sorte/31; genética 16:
  ~+8%), junto das peças e do bestiário, ao vivo e no offline.
- **Felicidade do cavalo (2026-12-10; spec `docs/superpowers/specs/2026-12-09-felicidade-design.md`):** cada cavalo tem
  felicidade de 0 a 100 (cavalo novo, potro e save antigo: 50). Comer sobe: Feno +10, Cenoura +20, Maçã +40 (teto 100,
  o excedente se perde; a Aveia não mexe). Cai 1 a cada 30 min de relógio (−48 por dia, mínimo 0), calculada sob demanda
  do carimbo do cavalo; relógio para trás não sobe. **Feliz** (80–100): +10% de XP e +5% de Ouro; **Contente** (40–79):
  +5% de XP; abaixo de 40 nada (sem castigo). **Só no treino AFK** (ao vivo e offline), como o equipamento: nunca no PVP,
  na aposta, na sala, no Poder nem nos ginásios. No offline vale a faixa do início do período (sem integrar a queda).
  O XP extra é arredondado como o das insígnias; o Ouro extra entra antes do arredondamento com fração do Ouro da
  corrida (o Ouro de uma corrida é de 0 a 5: o arredondamento para baixo das insígnias daria sempre +0). Cavalo no
  nível máximo pode comer: ganha só a felicidade (com 100, a comida é recusada e não é gasta). Dar comida a um cavalo
  acerta antes o treino AFK parado (o tempo fora já passado conta com a faixa de antes da comida). Nada sorteado; nada vendido por Gemas (a comida só cai no treino).
- **Bloco B (implementado em 2026-11-23):** o equipamento vale só aqui (principal de corrida e linhas de farm), com a
  loja de peças, a **Forja**, a reforja e o Selo do campeão: seção 7. Os oponentes da Difícil correm com 5 Mágicas +3
  e os da Lendária com 5 Raras +5 do conjunto do ginásio.

### 8.4 Mercado entre jogadores (bloco 7, com servidor)
Só em Ouro, no modelo do Black Desert: sem troca direta, mercado anônimo, preço dentro de faixa e taxa
da casa. O Ouro nunca é vendido por Gemas: ele é o que se aposta.

### 8.5 Crescimento livre (bloco 1b, implementado em 2026-11-13)
Spec e medições: `docs/superpowers/specs/2026-11-12-crescimento-livre-design.md`; a regra de status está na seção 3.
- **Nada cresce sozinho:** cada nível dá pontos e o jogador distribui todos. A raridade define a base e o
  fator dos pontos por nível; as estrelas também multiplicam.
- **Custo por faixa até 150:** +1 no custo a cada 10 pontos no mesmo status; sem limite de 34% e sem teto
  por raridade. A física da corrida é linear até 150, para que nenhum ponto deixe de render.
- **Sorte só de nascimento** (sem pontos), com o Dado em (Sorte − 40)/40; a genética dela melhora a cruza e o drop raro do AFK (D8). A **skill de tipo multiplica** os
  dois status do tipo no seu terço.
- **Bots e "Distribuir sugerido":** a mesma build por pesos (seis status de corrida com peso 1 e × 1,2 nos
  dois do tipo). É a mais forte medida contra as inclinadas (51–55% no duelo direto), então distribuir
  melhor não basta para vencer o bot da sua liga. O botão preenche o rascunho com todos os pontos que
  sobram; o jogador ainda confirma. Os grupos +1, +5 e +10 e o botão somem quando nenhum ponto cabe.
- **Poder sem equipamento:** `2,5·VEL + 2,0·ACE + 2,2·MAN + 2,4·FOR + 2,4·EST + 1,5·GAR`, mais 14 por
  peso de gatilho de skill × o fator do rank dela, 20·(nível − 1)/49 e 28·ordem da raridade/4. Ligas: Bronze 0 · Prata 710 · Ouro 800 ·
  Platina 890 · Diamante 980 · Lenda 1070.
- **Redistribuir:** a primeira é grátis em cada cavalo; as seguintes usam a Rédea nova (8.2), que vem no 7º
  dia da recompensa diária (8.2a) e da 1ª vitória sobre cada líder de ginásio (8.6) e, depois, das missões; **nunca por Ouro**. A ativa não
  redistribui com páreo aberto.
- **Equipamento suspenso** (seção 7).
- **Save v6:** a migração devolve todos os pontos (aviso único no Estábulo), dá a redistribuição grátis a
  cada cavalo, zera as Rédeas e guarda peças e Pedras. A sala aberta continua: mantém seed, mapa, nomes
  e sedas, e o Poder dela segue a regra do retrato; os bots podem mudar de nível.
- **Explicações na tela:** cada status, nota, estrela, raridade, skill de tipo, rank das skills, Poder, liga, clima, piso
  e Dado ganham uma explicação curta (mouse no computador, toque no celular); o texto é o mesmo do wiki.

### 8.6 Ginásios (Expedição; implementados em 2026-11-18; online no bloco 7)
Spec aprovada pelo Vinicius: `docs/superpowers/specs/2026-11-17-ginasios-design.md` (com as notas da execução no fim). Os
números ficam em `GameData.GYM` e `GameData.GYMS` (`prototype/src/data.js`) e as regras em `prototype/src/ginasio.js`; as
tabelas completas estão no wiki ("Ginásios da Expedição"). Os números saíram de simulação (metas G1 a G9 do `balance.js`):
ninguém jogou ainda.
- **Três ginásios em sequência (D4, 2026-11-26; spec `docs/superpowers/specs/2026-11-26-d4-ginasios-sequencia.md`):** Grama
  (líder Dona Capineira) → Água (líder Mestre Aguaceiro) → Fogo (líder Capitã Labareda). Cada um só
  abre depois de vencer o líder do anterior (quem já venceu alguma etapa de um ginásio continua com ele aberto); fechado, o
  cartão e o mapa mostram o cadeado e o motivo, e o desafio é recusado antes de pagar.
- **Trilha:** 4 soldados e o líder, de baixo para cima. As etapas abrem em ordem; etapa vencida fica marcada e não se
  repete. Cada ginásio é mais forte que o anterior (as cinco etapas, da 1ª ao líder):

  | Ginásio | Oponentes | Cavalos por etapa | Níveis | Entradas | Ouro da 1ª vitória |
  |---|---|---|---|---|---|
  | 1º Grama | Comuns | 1 · 1 · 2 · 2 · 3 | 2 · 4 · 6 · 8 · 10 | 10 · 15 · 20 · 25 · 50 | 50 · 75 · 100 · 125 · 250 |
  | 2º Água | Mágicos | 1 · 2 · 2 · 3 · 3 | 14 · 17 · 20 · 23 · 26 | 25 · 35 · 45 · 55 · 110 | 100 · 140 · 180 · 220 · 450 |
  | 3º Fogo | Mágicos | 2 · 2 · 3 · 3 · 3 | 30 · 33 · 36 · 39 · 42 | 40 · 55 · 70 · 85 · 170 | 160 · 220 · 280 · 340 · 700 |

  Itens da 1ª vitória iguais nos três: Torrão de açúcar no Soldado 2, Manual de doma no Soldado 4, Rédea nova e Cupom de
  troca de skill no líder (com a insígnia). As três trilhas vencidas de primeira dão +2.630 de Ouro líquido. As etapas do Soldado 2, do Soldado 4
  e do líder também dão **Pergaminhos de técnica** na 1ª vitória (quantos: wiki); a revanche não dá. As skills de vaga dos
  oponentes têm rank fixo por etapa, sem sorteio (hoje os cavalos-base deles não têm skill de vaga).
- **Os cavalos do adversário** são fixos e não acompanham o jogador: a genética do cavalo inicial do elemento (Brasa, Maré
  ou Ipê) com a raridade da casa, 2 estrelas, no nível da etapa, com os pontos distribuídos como os dos bots. Medido: a
  raridade pesa mais que o nível — um time de Comuns no nível do líder vence 48% na Grama, 6% na Água e 1% no
  Fogo (meta GS do `balance.js`); um time de Mágicos no nível do líder vence ~49% na Água e no Fogo.
- **Pista da casa** (1.200 m, a mesma em todas as etapas do ginásio): Fogo em terra (subida 650 m, curva 350 m,
  subida 200 m); Água em areia (curva 100 m, subida 250 m, reta 250 m, curva 200 m, subida 400 m); Grama em grama
  (subida 800 m, reta 50 m, curva 350 m). O duelo começa Nublado; o Dado da Sorte é o de sempre e pode virar o clima.
- **O time:** no máximo o tamanho do time do adversário (1, 1, 2, 2 e 3 cavalos), na ordem que o jogador escolhe; pode
  levar menos. O preparo já abre com um time sugerido (o maior Poder, contando os 4% da vantagem de elemento) no topo da
  lista; "Sugerir" o refaz, e o jogador troca à vontade. Com uma sala de corrida aberta (valendo ou treino), o cavalo ativo fica fora do time.
- **Pagar:** a entrada é só em Ouro e não usa o Ouro reservado da sala aberta. O desafio só é simulado depois de pago, com
  a seed do save, e a entrada, o resultado, o Ouro, o XP, os itens e o progresso são gravados juntos. Se o prêmio tem um
  item e a mochila já está cheia dele, o "Desafiar" fica apagado antes de pagar.
- **Duelos:** o 1º cavalo de cada lado corre contra o 1º do outro; quem perde sai, quem vence fica e enfrenta o próximo.
  Perde o lado que ficar sem cavalos. Antes de cada duelo, uma **tela do duelo** (uma só desde 2026-12-24; antes eram a tela
  de desafio e o cartão entre duelos): a arena do ginásio com o treinador, o cavalo dele e o seu; a chapa "Nº duelo"; um recado
  com o que acabou de acontecer e quem entra; os dois lados (cavalo, nível, fôlego e a vitória que o cansou; no seu, também a
  vantagem de elemento) e os botões "Largar" e, menor, "Pular para o resultado". Os cavalos do rival são o "1º cavalo", o "2º
  cavalo" e o "3º cavalo". Cada duelo passa na tela de corrida, com 2 raias. A tela só mostra o que já se sabe do duelo
  seguinte, nunca o resultado nem quantos duelos faltam.
- **Fim do desafio:** a insígnia, quando vem, tem uma tela própria ("Receber"), antes do resultado. A vitória mostra o Ouro, os
  itens, o XP, os duelos e "Próximo: X", que abre o preparo da etapa seguinte. A derrota diz por quanto o cavalo perdeu, o que
  pesou (desvantagem de elemento, fôlego ou nível) e uma dica verdadeira para o estábulo de agora.
- **Cansaço:** quem vence larga o duelo seguinte com menos fôlego (o tanque de estamina abaixo de cheio: corre igual no
  começo e cansa mais cedo). Vale para os dois lados, e ao fim do desafio todo cavalo volta inteiro.

  | Vitória | Distância na chegada | Fôlego perdido |
  |---|---|---|
  | Apertada | menos de 4 m | 25% |
  | Normal | de 4 m a menos de 12 m | 15% |
  | Folgada | 12 m ou mais | 5% |

  Os descontos somam a cada vitória seguida, até no máximo 50% do fôlego.
- **Ponto fraco do ginásio:** Água vence Fogo, Fogo vence Grama e Grama vence Água. Num duelo de ginásio, o cavalo cujo
  elemento vence o do adversário corre com os seis status de corrida **cerca de 4%** maiores (o status é um número
  inteiro: nos cavalos de hoje, cerca de 2 pontos em cada um). Isso vale cerca de 3 a 4 níveis. Fora do ginásio nada muda.
- **XP:** cada cavalo do time ganha 50 de XP por duelo vencido e 15 por duelo perdido; quem não correu não ganha. Na
  derrota só se perde a entrada, e dá para tentar de novo na hora.
- **Revanche do líder:** depois da insígnia, 1 tentativa por dia em cada ginásio (vencendo ou perdendo), com entrada de
  50 de Ouro. O prêmio de cada vitória segue um rodízio fixo, sem sorteio, contado por ginásio: 100 de Ouro · 1 Torrão de
  açúcar · 100 de Ouro · 1 Manual de doma · 100 de Ouro · 1 Cupom de troca de skill, e recomeça. A primeira já fica livre
  no dia em que a insígnia é conquistada. Relógio para trás não libera; dia estragado no save conta como "já tentou hoje".
  O ponto na aba Expedição avisa quando há revanche livre ou quando o baú do Treino está cheio (coletar agora já perderia item).
- **Insígnias:** cada líder dá uma, para sempre. O bônus é da conta e não entra na simulação da corrida:
  - Insígnia do Fogo: +3% de Ouro nos prêmios das corridas valendo (arredondado para baixo; o prêmio do ginásio não
    leva esse bônus);
  - Insígnia da Água: +3% de XP para os cavalos, nas corridas e nos duelos (arredondado);
  - Insígnia da Grama: +3 pontos na chance de aprender skill ao subir de nível (de 8% para 11%).

  A insígnia ganha num desafio vale dali em diante. As insígnias aparecem na aba Expedição e no Perfil.
- **O que a simulação mediu** (3.000 desafios por caso; o time do jogador é o cavalo inicial do elemento, repetido até o
  tamanho do time do adversário, no nível da etapa):
  - do mesmo elemento do ginásio, vence de 46% a 51% dos desafios; com o elemento do ponto fraco, de 70% a 78%; com o
    elemento que o ginásio vence, de 17% a 32%;
  - 4 níveis acima, vence de 73% a 82%; 4 níveis abaixo, de 16% a 33%;
  - contra o líder, um cavalo sozinho 4 níveis acima vence só cerca de 2% das vezes (sem o cansaço, venceria 42% a 44%):
    o time importa;
  - **tempo de corrida** (o relógio da própria corrida, não o tempo que você espera): um duelo dura cerca de 1 min 20 s, e
    o desafio do líder, em média, uns 6 minutos (são de 3 a 5 duelos, cerca de 4,7 em média; 3 só raramente);
  - **tempo na tela** (o que você espera assistindo): a corrida passa mais rápido que o relógio dela. Um duelo leva cerca de
    42 s em x1 e 24 s em x2 (medido em 2026-11-18, depois de a corrida na tela ficar 50% mais longa, em dois passos a
    pedido do Vinicius; antes eram 30 s e 18 s); um desafio do líder de 5 duelos, cerca de 3 min 30 s em x1 e 2 min em x2,
    sem contar o tempo parado nos cartões.
- **Com servidor (bloco 7):** o +3% de Ouro sobre prêmios pagos por outros jogadores cria Ouro do nada; isso tem de ser
  revisto antes do online.
- **Regra das insígnias (D5, 2026-11-25):** bônus de insígnia é da conta e nunca entra no cálculo da corrida (offline
  ficam como estão; antes do online, passam a valer só no PVE, como o equipamento).
- **Online (extra, bloco 7):** quatro ginásios dominados por jogadores (Fogo, Água, Grama e um acima dos
  três), desafiáveis pelo trono. Riscos a tratar na spec: um jogador segurar o trono para sempre
  (proposta: um conjunto por liga e temporadas) e conluio entre contas.

### 8.7 Ordem dos blocos
1. Status e tipo (implementado) · 1b. Crescimento livre · 2. Preparação · 3. Empacotamento e início do teste fechado · 4. Itens de
treino e gastos de Ouro · 5. Tempo e estábulo ativo (cruza com relógio, circuito, aluguel, missões,
tela de cruza com os dois pais e a faixa do potro) · 6. Loja de Gemas (sem compra real no teste
fechado) · 7. Online.

## 8a. Arte (direção aprovada em 2026-11-20)

Fonte da verdade da arte: `docs/arte/guia.md` (grade de pixel, escala inteira, paleta Resurrect 64, fonte Galmuri,
texto na pista, movimento e orçamento de desempenho). Plano em etapas: `docs/superpowers/plans/2026-11-20-direcao-de-arte.md`.
Assets prontos e aprovados (ainda fora do jogo; a integração é a parte de código das etapas 1, 2, 4, 5, 6 e 7):
- **Corrida:** 5 regiões com camadas em paralaxe (`prototype/assets/arte/<regiao>/`), cavalos 1:1, câmera de 12 px/m.
- **Ícones:** 34 de 24×24 e 40 de 16×16 (`prototype/assets/arte/icones/`).
- **Ginásios:** 15 treinadores em corpo de ~40 px e busto 64×64, 3 arenas abertas 256×160 para a cena do desafio.
- **Telas:** cena 256×160 no topo de cada aba (no Estábulo, com o cavalo ativo) e o mapa de cada trilha de ginásio.
- **Marca:** letreiro desenhado em código, emblema, ícone do app 512, destaque do Play 1024×500 (`prototype/assets/arte/marca/`).
Créditos e declaração de IA: `docs/arte/creditos.md` e `docs/arte/declaracao-ia.md`.

## 9+. Seções pendentes

Expedições (fora os ginásios, 8.6) · Tecnologia final do servidor e do empacotamento · Anti-trapaça · PVP assíncrono e ranqueada (propostas em `docs/cronograma.md`).
