# Decisões

Formato: **decisão** — motivo. A mais nova fica no topo. O detalhe de cada frente está na spec dela
(`docs/superpowers/specs/`) e o design no `docs/GDD.md`; aqui fica o *quando* e o *porquê*.

## Índice das decisões que ainda regem o jogo
Os números são linhas deste arquivo. As seções `##` logo abaixo vão de 2026-11-26 para trás. A partir de 2026-11-25
(fluidez), as decisões estão em lista no fim do arquivo, da mais velha para a mais nova.
- D1 a D9, decididas uma a uma pelo Vinicius: linha 89. Implementações: D1 vagas 44, D2 preparação 59,
  D3 e D5 37, D4 ginásios 68, D6 ramos 18, D7 CI 1539, D8 Sorte 51, D9 salas 82.
- D11, tamanho do `jogo.html` e `dist/` no git até o empacotamento do Play: 1551.
- Fase 2 (V1 a V9): plano em `docs/superpowers/specs/2026-11-29-fase-2-design.md`. V2 a V7: 1552 a 1560.
- Entrada P1 (D1 a D15 de 2026-12-21 e V1 a V7 de 2026-12-22; outra série, não confundir com as acima): no fim do arquivo.
- Grade 2 das corridas: 1561. Treino AFK fechado a 70 % exatos: 1589 (a regra original está em 31).
- Estábulo E1: de 1590 em diante. Felicidade: de 1600 em diante.
- Steam no escopo: 703. Engine fica web: 711. Redesenho dos cavalos e da economia em blocos: 1387.
- CLAUDE.md enxuto (Bloco B): 1631.

## 2026-11-26 — D6: fluidez integrada; os outros ramos ficam (Vinicius: "Integrar" e "Confirmo")
- `claude/fluidez` entrou por merge (4 conflitos de "manter os dois"; `dist/` regenerado). Medição `fluidez.mjs` (CPU 4×
  mais lenta), main → integrado, em ms: Expedição 601 → 55; viagem ao ginásio 504 → 41; Haras 378 → 104; Desafiar 171 → 96;
  Estábulo 134 → 70; voltar da ficha 132 → 68; voltar do Perfil 128 → 63. `check.sh` com 85 blocos (+ `fluidez`).
- `salas-economia` fica como referência (a D9 saiu dele); `nifty-newton` guardado (arte paga); os 21 integrados não são
  apagados. Estado de cada ramo em `docs/auditoria/recuperacao-ramos.md`.

## 2026-11-26 — Texto de Gemas/VIP aplicado no CLAUDE.md §1 e §8 (Vinicius: "Sim, aplique")
- Sai "Gemas nunca viram Ouro, direta ou indiretamente" e "Gema nunca acelera o que paga Ouro"; entra: **o Ouro nunca é
  vendido**, por dinheiro nem por Gemas; vantagens pagas (VIP e Gemas) só as listadas na spec da loja, com teto em
  `data.js` e teste; item comprado com Gema nunca tem resultado sorteado. GDD §2, §8.2 e §8.3 acompanham.
- Motivo: o VIP da D1 dá +2% de Ouro no AFK. Risco registrado: avaliação jurídica antes da loja real (bloco 6).

## 2026-11-26 — Treino AFK com o jogo fechado rende 70% (Vinicius: "Pode implementar")
Spec: `docs/superpowers/specs/2026-11-26-afk-offline-70.md`; medição em `docs/auditoria/medicao-farm-vagas.md`.
- Regra dele: o rendimento depende do cavalo (vitórias por hora), e o jogo aberto tem de render mais que o fechado.
  Os dois rendiam igual; agora o offline conta **70% das corridas** (`AFK.ritmoOffline`): Ouro, XP, drops e vitórias.
- Preços das vagas do estábulo mantidos (2.000 · 10.000 · 50.000) depois da medição.

## 2026-11-26 — D3 e D5 aplicadas (só texto; Vinicius: "+1,5 em cada status" e "Sim, assim")
- **D3:** o clima é soma fixa: o dono ganha **+1,5 em cada status** de corrida (−1,5 o penalizado; com a skill de clima,
  +3,5 a +4,7). A sala ("Clima inicial Sol: +1,5 em cada status para Fogo"), o cartão do inicial ("Sol (+1,5)"), o GDD §4,
  o wiki e o comentário do `TUNING` deixaram de dizer "+3%"/"×1,03" como se fosse percentual. Nenhum resultado muda.
- **D5:** `CLAUDE.md` §8 e GDD §8.6: bônus de insígnia nunca entra no cálculo da corrida; offline fica como está; antes do
  online, os bônus passam a valer só no PVE, como o equipamento.

## 2026-11-26 — D1 (vagas) implementada: 2 de início, até 5 pelo Ouro (Vinicius: "Pode implementar")
Spec: `docs/superpowers/specs/2026-11-26-d1-vagas.md`. `ECONOMY.breeding`: `stableSlotsStart: 2`, `stableSlotsMax: 5`,
`stableSlotPrices: [2000, 10000, 50000]` (regra em `Breed.precoVaga`), `stableSlotsLegado: 8`.
- Preços altos de propósito: *"Como o ouro farmado AFK será maior a cada cavalo… Depois simulamos o farm e ajustamos"*.
- Saves com mais vagas **ficam com elas** (até 8, o máximo antigo); save sem o campo (v1/v2) conta as 3 de antes.
- As 2 vagas por Gemas e a do VIP ficam para quando a loja existir (texto do §8 sobre Gemas/VIP ainda pede o "sim").

## 2026-11-26 — D8 implementada: Sorte na cruza e no AFK, Dado Viciado fora do Poder (Vinicius: "Pode implementar")
Spec: `docs/superpowers/specs/2026-11-26-d8-sorte.md`. A Sorte vira o status da criação e do PVE; na corrida segue só no Dado.
- Conta a **genética** de Sorte (0–31), não o número: cada raridade tem o efeito inteiro, e um Comum serve de criador.
- **Cruza:** até **5 p.p.** (`ECONOMY.breeding.sortePP`) de "1 abaixo"/"desce" para "1 acima"/"sobe", com a égua pesando
  60%. Mesma rng, só os limites mudam; Mítico segue sem nascer. Raro × Raro nv 30 com Sorte 31: Lendário 5% → 10%.
- **AFK:** até **+15%** de drop raro (`AFK.sorteRaro`, `Afk.sorteRaro`), igual ao teto do bestiário.
- **Dado Viciado:** peso do gatilho `dice` 0,2 → 0; as 200 salas de referência ficaram iguais.

## 2026-11-26 — D2 implementada: preparação com relógio (Vinicius: "Pode implementar")
Spec: `docs/superpowers/specs/2026-11-26-d2-preparacao.md`. 12 s (`ECONOMY.preparacaoS`) para trocar de cavalo na sala,
só para Poder ≤ o da sala; "Largar!" larga na hora; no zero larga sozinha.
- O relógio **sempre corre** (fora da sala e com o jogo fechado): no servidor a sala larga para todos no mesmo instante.
- O **treino também** tem relógio: é onde se aprende a trocar sem perder Ouro.
- Sala aberta em save antigo ganha os **12 s cheios** ao reaparecer: nenhum save perde a sala.
- O páreo guarda o rank dos bots e os donos (`P.rank`, `P.donos`): sem isso, trocar de cavalo mudaria os rivais.
- Também em 2026-11-26: ginásios renomeados para **Grama, Água e Fogo** (Vinicius: "Nome dos ginásios").

## 2026-11-26 — D4 implementada: ginásios em sequência e mais difíceis (Vinicius: "Pode implementar")
Spec: `docs/superpowers/specs/2026-11-26-d4-ginasios-sequencia.md`. Regra em `ginasio.js` (`aberto`, `anterior`,
`'ginasio-fechado'`), números em `GYM_NUMEROS` (`data.js`).
- Ordem Capoeira → Remanso → Fornalha; abre com a insígnia do anterior; save com etapa vencida continua aberto.
- "Mais oponentes" = **times maiores** nas mesmas 5 etapas ("Times maiores"); níveis 2–10, 14–26 e 30–42 como partida
  ("Pode, ajusto jogando").
- **Fornalha de Mágicos, não Raros** ("Fornalha de Mágicos"): medido, com Raros só um time de Raros vencia (Comum nunca,
  Mágico até 18%). Escada final: Comum → Mágico → Mágico mais alto.
- **O AFK segue a dificuldade da fase** (Vinicius: "A dificuldade do farm AFK segue a fase escolhida, alguém com cavalo
  fraco deve escolher uma fase inicial"): as fases herdam nível e raridade do ginásio; a Difícil ganhou teto de nível 45.
- Metas: G1–G7 medem o "justo" (cavalo da raridade da casa); GS nova (informativa) mostra o salto; E4 no nível da
  Lendária com a raridade da casa. Rebaseadas ao medido, com o motivo no código: G2 (Recruta da Capoeira fica
  informativa), G3 com vantagem até 90%, G5 só na G1, G6 piso 12%, E2 até 60%.

## 2026-11-25 — D9 implementada: salas justas e estreia (Vinicius: "Aprovo, implemente")
Spec: `docs/superpowers/specs/2026-11-25-d9-salas-justas.md`. Regra em `sala.js` (`faixaDaSala`), números em
`ECONOMY.sala`. Estreia nas salas 1–10 (4–5 corredores, alvo 93–100,5%, teto = alvo × 1,005), rampa até a 20ª, normal
93,5–104,5% depois. O teto vale sobre o alvo do rival, como a medição da nuvem simulou (e não sobre o Poder do jogador,
como a 1ª versão da spec dizia). Metas novas ES1–ES3 no `balance.js` (carreira do inicial com o `Sala.montar` de
verdade); a referência das 200 salas foi regravada de propósito, com mais casos nas 25 primeiras salas.

## 2026-11-25 — Auditoria da Fase 0 e decisões D1–D9 (Vinicius, uma a uma, na sessão local)
Detalhe, alternativas e impactos: `docs/auditoria/decisoes-produto.md`. Nada disso está implementado ainda.
- **Coordenação:** a sessão local coordena ("Esta sessão coordena"); o chat da coordenação na nuvem deixa de decidir.
- **D1 Loja:** cosméticos, VIP e Gemas; **o Ouro nunca é vendido**. VIP (comprável com muito Ouro ou com Gemas): +5% de XP,
  +2% de Ouro no AFK, +1 vaga, cruza mais rápida ("Vip vai ser da forma que falei"). Estábulo: **2 vagas grátis + 3 por
  Ouro + 2 por Gemas + 1 do VIP = 8**. Muda a regra "Gemas nunca viram Ouro" do `CLAUDE.md` §8 — texto novo proposto no
  documento, a aplicar com o "sim" dele. Saves com mais vagas ficam com elas.
- **D2 Preparação** (GDD §8.1): relógio de 12 s, troca só para Poder ≤ o da sala, botão "Largar agora" ("Aprovo assim").
- **D3 Clima:** fica a soma fixa (+1,5 em cada status); só o texto muda ("Sim, só o texto").
- **D4 Ginásios em sequência** Capoeira → Remanso → Fornalha, **mais difíceis** (mais oponentes, mais distância de nível,
  raridade Comum → Mágico → Raro). Substitui o "não trazer" da entrada de 2026-11-25 sobre o branch esquecido.
- **D5 Insígnias:** hoje "não entra no cálculo da corrida"; antes do online, bônus só no PVE.
- **D6 Ramos:** `youthful-maxwell` na `main` (feito); `salas-economia` é a base da D9; `nifty-newton` guardado (arte paga).
- **D7 Playwright:** `prototype/tools/package.json`, 1.64.1 fixo (feito no T3).
- **D8 Sorte:** melhora a cruza e os drops do AFK (pela seed, com teto); continua nas viradas de clima; Dado Viciado sai do Poder.
- **D9 Salas justas:** primeiro `sala.js` sem mudar comportamento (T15), depois estreia D + faixa 93,5–104,5%.
- **Feito:** T1 (texto em LF, `.gitattributes`), T2 (caminhos com "/" no `pixellab-portes.mjs`) e T3 na `main`
  (`5a15a684`), com o `check.sh` completo OK no Windows (8 etapas, 17 min).

## 2026-11-24 — Animação ambiente (etapas 4 e 5) e mapa dos ginásios (blocos A e B) aprovados (Vinicius: "Aprovados")
- Aprovados: as regiões vivas na corrida (etapa 5), as trilhas animadas (etapa 4), o mapa-múndi com a viagem e a trilha
  que se pinta (bloco A) e a cena de desafio com as vistas Meshy (bloco B). A junção dos dois ramos é feita no ramo da
  animação; com o check completo OK, a coordenação integra na `main` e republica os oficiais.

## 2026-11-24 — Desempenho no celular, correção das subidas e spec do mapa (Vinicius)
- **Correção das subidas na `main`** (e157f3f5, avanço direto; check completo OK, desenho por quadro 1,79 ms) e
  oficiais republicados (jogo v17, DEV v15, wiki v14, testadores v3). Causa: hachura das subidas por `createPattern`
  (~19 preenchimentos/quadro) que no S24 FE custava 4 ms em média e até 28 ms; agora tira pré-desenhada.
- **No S24 FE, no ritmo da tela, a corrida com as regiões vivas passa:** 119 FPS, 1% low 69, 1 quadro lento em 7.138.
  Os soluços das rodadas travadas vinham da trava de 60 do spike numa tela de 120 Hz.
- **Sem trava de 60 FPS por enquanto** ("faça o melhor por enquanto"); a trava para bateria volta perto do lançamento,
  com método melhor que o acumulador do spike v3.
- **Spec do mapa dos ginásios aprovada**; o plano vem do chat do mapa.

## 2026-11-24 — Meshy para as vistas da cena de desafio; etapa 0 da animação aprovada (Vinicius: "Prossiga")
- **Bake-off da cena de desafio:** Meshy (3D renderizado em pixel art) venceu — única ferramenta que dá frente e costas
  com o mesmo traço; PixelLab inpaint fraco, Gemini com ganho pequeno (~US$ 0,16), Canva bom só para variar o fundo.
- **Lote Meshy, um modelo por molde (12)**, começando por refazer a crina de folhas do Ipê; teto de 360 créditos;
  imagens de entrada com cores puras por papel para a recoloração continuar valendo.
- **Animação ambiente:** etapa 0 (integração visual P1) aprovada; casco **meio-termo (~1,4×)** como padrão, com a
  caixa do DEV para comparar; segue a etapa 1.

## 2026-11-24 — Cena de desafio: arena 0 e todas as ferramentas (Vinicius)
- **Arena 0** (a aberta) para a cena de desafio; **nome com a cor da raridade** nas placas.
- **"Qualidade: a cena tem de fazer sentido e ficar boa; use todos os meios"** — Meshy AI (pago), Canva Pro (pago),
  Gemini e PixelLab liberados para um teste em cada (bake-off no chat do mapa), cada gasto com o "sim" dele; chaves só
  pelo fluxo de credencial; tudo passa pelo guia de integração e entra em `assets.md` (declaração de IA da Steam).
- A vista de frente pelo PixelLab falhou (os 16 candidatos saíram de lado); o oponente fica de lado (molde
  espelhado, sem custo) até o bake-off achar coisa melhor — Meshy (3D renderizado nas vistas) é a aposta.

## 2026-11-24 — Mapa, referências e cena de desafio (decisões do Vinicius)
- **Ilha B** é o mapa-múndi; o mapa **pintado** continua o principal; um exemplo de mapa **montado** (Map Workshop/tiles)
  só se sair barato (até ~15 gerações sem perguntar de novo).
- **As referências de estilo vieram da página inicial do PixelLab** — por não serem nossas, ficam só como alvo de
  comparação, nunca como `style_image`; a âncora de estilo é a ilha B e os nossos assets aprovados (coordenação).
- **Cena de desafio do ginásio no layout clássico das batalhas de RPG de criaturas:** oponente de frente ao fundo,
  nosso cavalo de costas em primeiro plano, bases de chão, cenário vivo — só a convenção de layout; arte e interface
  são nossas (`docs/arte/guia.md`). Pede cavalos em vista de costas e 3/4 de frente: amostra com 1 molde primeiro, com
  confirmação de créditos. Fica com a frente dos ginásios (`claude/mapa-ginasios`).

## 2026-11-24 — Animação ambiente e mapa dos ginásios na `main`
- Avanço direto para 77ba27e4 depois do `check.sh` completo da coordenação; o bloco de custo da cena de desafio
  (`fluxo-capturas-ginasio`) roda na fase em série do teste de interface, com a régua de 1,2 ms mantida (medir tempo com
  4 processos em paralelo é ruído).

## 2026-11-23 — Animação ambiente, amostra (entrega 1)
- **Animação ambiente por código primeiro, PixelLab só onde o código não fica natural** — ciclo de cor (mar, rio, lava,
  brilhos), deformação por pixel inteiro (capim, folhas, placas, torcida) e partículas na paleta custam zero de arte e
  cabem no orçamento; comer e cavar (a cabeça até o chão, a pata no ar) ficam para o piloto pago, que espera confirmação.
- **Um vento cosmético só, com rajadas que atravessam a cena da esquerda para a direita** — capim, coqueiros,
  bandeirolas, biruta, placa e poeira reagem à mesma função, em ordem: o movimento parece um vento, não vários loops.
- **No máximo uma atualização pesada por quadro (agenda) e imagem achatada composta num tique de 12 q/s** — o pico do
  quadro fica no custo de uma só (de 6,8 ms para ≤ 0,8 ms no contêiner); 1–2 quadros de atraso não se veem.
- **Idle do cavalo montado do mapa de papéis do molde** — respiração (barriga 1 px), piscar, cauda, orelha e cabeça
  saem das âncoras e dos papéis, para qualquer pelagem; o olho precisa virar âncora no JSON de cada molde (a busca
  automática não separa o olho das linhas da cara do robusto-folhas).
- **Na Fornalha, o pico da esquerda vira vulcão por código** (cratera, fios de lava, fumaça, bombas) — a arena gerada
  não tem vulcão; dá para desligar e comparar, e o `/v2/vfx` fica de reserva se o Vinicius não gostar.
- **Integração do personagem antes de animar mais coisa** (pedido da coordenação, guia `docs/arte/integracao.md`,
  2026-11-24) — o plano ganhou a etapa 0 com os P1 só de código; as etapas de animação vêm depois.
- **Pelagem em 4 tons por sombreado de código, não pelos crus** (2026-11-24) — medido: os crus dos moldes têm quase só
  2 tons de pelagem (vermelho claro e escuro) e os quadros do idle vêm planos; o sombreado pela silhueta e pela luz de
  cima e da esquerda é o mesmo em todos os quadros, e eles batem entre si.
- **Cata-vento do Planalto: fundo pelo PixelLab, rotor por código** (2026-11-24) — as pás pintadas eram assimétricas
  (6 braços) e não ficariam bonitas girando; o `/inpaint` (1 geração; o Pro custaria 10–20) refez o fundo depois que a
  entrada veio sem as pás (com elas, o modelo as repintava), e o rotor de treliça é rasterizado na grade em 24 ângulos.
- **Sombra de contato feita do próprio chão** (um degrau mais escuro da cor que está sob os cascos, miolo dois degraus,
  borda em pontilhado, 2 px para a direita) — o primeiro passo para o personagem não parecer colado por cima do fundo.
- **"Mais movimento" é a versão do jogo, com a vegetação e a água mexendo sempre** (Vinicius, 2ª rodada, 2026-11-23) —
  substitui a decisão anterior (atual como principal); a anterior fica só na amostra para comparar.
- **No comer do PixelLab, os fiapos de capim soltos da boca são apagados por código** (peças desconectadas do corpo de
  até 60 px) — as refações com outras seeds não resolveram e gastariam além do teto; o corpo é sempre a maior peça.
- **Pré-assar os loops periódicos (coqueiros, copas, capim, bandeiras, torcida) no início da tela** — em tempo real o
  Litoral fica no limite do orçamento (≈ 2 ms no celular médio); com os quadros prontos, o custo vira um `drawImage`.
- **A versão atual é a principal; a "mais movimento" fica como opção para comparar** (Vinicius, 2026-11-23; trocada
  pela de cima na 2ª rodada) — as duas na mesma página com um seletor por cena, ambas no orçamento.
- **Comer e cavar dos cavalos pelo PixelLab, o resto do idle por código** (piloto de 6 gerações, 2026-11-23) — o
  `animate-with-text-v3` a partir do molde em cores de papel baixa a cabeça até o capim e pateia de forma natural, e os
  quadros voltam aos papéis (servem a qualquer pelagem); piscar, cauda, orelha, respiração e aceno o código já faz.
- **Na amostra do Litoral a arquibancada fica mais à direita (168 em vez de 60)** — na largada ela cobre o mar; só na
  amostra, para o mar e o farol aparecerem nas duas versões.

## 2026-11-24 — Cena de desafio, comparação de ferramentas
- **Recomendação: Meshy 3D para as vistas de frente e de costas** — um modelo 3D por cavalo dá todas as vistas com o
  mesmo traço (o "padrão só" que o Vinicius pediu), renderizado já no tamanho final e passado pelo nosso pós-processo;
  o PixelLab não virou a pose (generate-with-style-v2) e o template horse saiu com outro traço. Falta subir o contraste
  de valor contra o chão (Regra 14) e decidir se o molde de lado da corrida também vem do 3D.
- **Inpaint do PixelLab no chão ajuda pouco** (terra escura que parece buraco); o contato por código fica.
- **Canva só como referência de fundo**: o conector devolve prévias; o tamanho cheio exige exportar no Canva.

## 2026-11-24 — Mapa dos ginásios, bloco A (implementação)
- O ciclo de cor do mapa-múndi a 8 passos/s e a névoa a 3 passos/s (por bloco de 2 × 2). · No laço do jogo (~14 q/s) cada
  quadro juntava o trabalho de vários; assim o desenho cai de ~1,4 para ~0,9 ms sem placa de vídeo, sem perda visível.
- A viagem troca de tela por relógio; um toque antes da troca é ignorado e, depois dela, acaba a animação e segue. · Não
  depende de o canvas estar visível e não prende o jogador na íris.
- A trilha lembra, na sessão, a última etapa que mostrou; ao voltar depois de vencer, pinta desse ponto até o novo.
  Recarregar mostra a trilha pronta. · Nada vai para o save (spec: só desenho).
- O ciclo de cor das trilhas saiu do código desta frente. · O fundo animado das trilhas é da frente 1 (combinado).

## 2026-11-24 — Lote do Meshy: um modelo por molde, a partir dos papéis
- Cada molde vira um modelo 3D gerado da imagem em cores puras por papel; o render devolve os papéis (formato dos moldes) e
  o jogo recolore. · A recoloração do jogo continua valendo e o lote cai de ~360 para ~330 créditos para 11 moldes.
- A crina sai cheia (sem pontas de folha ou chama) a ~54 px; aceito pelo Vinicius ao aprovar seguir com os 10. · O formato
  da crina vem da malha.
- Nos moldes, os papéis nem sempre são anatômicos (no esguio-chamas, crina e cauda usam "detalhe" e a manta usa "crina");
  o render segue os papéis do molde, não a anatomia. · Assim a vista 3D pinta igual ao molde de lado.

## 2026-11-24 — Cena de desafio, rodada 2 da comparação (versão 10)
- Meshy 2º cavalo (Ipê robusto) aprovado e feito (30 créditos): o porte sai bem, o estilo da crina não. · Mostrar se dá para
  ter 1 modelo 3D por porte e recolorir. · Conclusão: cor sim (com modelo feito de imagem com cores puras por papel), formato da
  crina não; o lote de ~90 créditos só vale se o Vinicius aceitar crina com o mesmo formato por porte.
- Fundos do Canva exportados em tamanho cheio e usados como arena na cena (botões Canva 1/2). · Comparar de verdade.
- Gemini: a geração de imagem exige a API nativa e o cabeçalho `x-goog-api-key`; a via compatível com OpenAI recusa. ·
  Chave fica só no segredo do ambiente, nunca no código.

## 2026-11-24 — Cena de desafio, retorno à versão 5
- **Um padrão só de cavalo**: andando ou parado, o mesmo desenho do molde (o trote é o passo de 1 px), e o oponente é o
  próprio molde espelhado — pedido do Vinicius ("mantenha um padrão").
- **A arena é só fundo; os jogadores pisam num piso em perspectiva** (por código, abaixo do horizonte da imagem) — ele
  pediu os jogadores "dentro do cenário", não por cima. Pela escala inteira, a distância aparece pela posição, o corte na
  borda e a sombra, não por tamanho.
- **`generate-with-style-v2` não vira a pose**: o "de frente" no estilo do molde saiu de lado (10 gerações perdidas).

## 2026-11-24 — Mapa dos ginásios, rodada 2 (frente 2)
- **Ilha B, ginásios Fogo s9921, Água s9932 e Capoeira refeita s9953** (escolhas do Vinicius).
- **Referências do Vinicius (vitrine do PixelLab) só como alvo de comparação, nunca como `style_image`** — não são
  nossas; a âncora de estilo passa a ser a ilha B e os nossos assets aprovados.
- **Mapa pintado é o principal; o mapa de peças fica só como exemplo** — com peças standard de 16 px, a grade aparece
  e as rampas variam entre conjuntos (a rocha saiu verde num e laranja noutro).
- **Cena de desafio na direção de batalha de RPG de criaturas** (pedido do Vinicius): só a convenção de layout do
  gênero; arte e interface nossas (guia de arte). O de costas sai bem com `generate-with-style-v2` no estilo do molde; as
  8 direções do template horse pedem frente e lado como referência (422 sem a frente), então vieram pela descrição e
  com outro traço.

## 2026-11-24 — Mapa dos ginásios, piloto pago (frente 2)
- **Ilha pintada pelo Pixen (1 geração) e não pelo Pro (15 por imagem em 256 × 384)** — o Pixen já fez os mapas das
  trilhas; com 1 geração por tentativa, 4 seeds cabem no teto. O Pixflux partindo do mapa por código quase não mudou a
  imagem e fica descartado.
- **Ginásios como objetos 64 × 64 assentados por código** (sombra de contato pela troca de paleta do chão, luz da
  esquerda) — atende ao pedido do Vinicius de nada parecer "PNG por cima do fundo". O da Capoeira veio com a mata em
  volta e foi recortado em oval; se for o escolhido, vale refazer.

## 2026-11-24 — Mapa dos ginásios, amostra v1 (frente 2)
- **Amostra por código primeiro, com a arte já paga nas trilhas** — o mapa-múndi não existia; desenhado por código ele
  mostra as interações (névoa, transições, trilha) sem gastar, e as máscaras de água e lava saem exatas para o ciclo de
  cor. A arte final do mapa-múndi pode vir de um piloto pago, só com a confirmação do Vinicius.
- **Névoa só visual** — as três trilhas continuam abertas desde o começo (spec dos ginásios); a névoa afina a cada etapa
  vencida e some com a insígnia.
- **Cavalo ao lado do tablado, virado para o oponente** — 1:1 ele tem ~60 px; na pista, cobria o oponente.
- **Transição em escala inteira (1×→2×→3×) + íris na cor do elemento**, no pixel mostrado — guia §2 (sem zoom borrado).

## 2026-11-24 — Como usar o PixelLab (pergunta do Vinicius)
- **Produção pela API v2 com scripts versionados** (dry-run, `--gerar`, `--teto`, `--reprocessar`), com a chave
  injetada pelo proxy da sessão — não pelo MCP: cada geração fica reprodutível, com custo controlado e registrada em
  `assets.md` (declaração de IA da Steam). Dentro da API, usar sempre o recurso que der o melhor resultado para cada
  asset (objetos, animação por referência, VFX, tilesets/mapas), avaliado em piloto pequeno antes do lote. O MCP fica
  só como opção de exploração local. Chave nunca no código nem na conversa.

## 2026-11-23 — Próximas frentes visuais, na ordem do Vinicius
- **Ordem:** 1) animação ambiente (cenários e cavalos com movimento), 2) mapa-múndi e caminho dos ginásios, 3) tela
  inicial, 4) inventário — recomendação da coordenação, aprovada ("pode seguir na ordem que sugeriu"). Base: a pesquisa
  em `docs/arte/referencias-2026-11-23.md`.
- **Qualidade sempre, tudo natural e fluido; avisar se for preciso outro programa ou engine** (Vinicius). Avaliação da
  coordenação: a web aguenta (teste de engine); o Aseprite só agrega com retoque manual, que o fluxo só com IA não tem
  — fica como opção se algum quadro precisar.
- **Cada frente começa com uma amostra jogável para o Vinicius ver**, depois spec, plano e implementação. A animação
  ambiente está no chat próprio (`claude/animacao-ambiente`); os ajustes do lote 1 (câmera, skills resumidas, gênero,
  selvagens escondidos) em `claude/ajustes-1`.

## 2026-11-23 — Tudo na `main` (decisão do Vinicius)
- **AFK, ajustes do lote 1 e build dos testadores integrados e oficiais republicados** ("pode integrar tudo na main e
  republicar") — avanço direto de 29f65fd para 100e438, depois de o `check.sh` completo passar nesse commit.

## 2026-11-23 — Ajustes de interface, lote 1 (pedidos do Vinicius; ramo `claude/ajustes-1`, a partir de `claude/afk`)
- **Câmera da corrida centrada no jogador; afasta só para caber quem está a até 30 m (à frente ou atrás)** — pedido do
  Vinicius ("focar no meu cavalo e afastar quando os outros se distanciam"); a do refino centrava o meio do grupo e o
  jogador andava pela tela. Quem passa de 30 m não força zoom e fica pela seta com os metros (no piso, ~2,5 px/m numa tela
  de 240, os cavalos ainda se separam). Escala de 12 px/m de perto, sem piso fixo: o piso sai do limite.
- **Zoom pelos metros por pixel de arte, não por degraus de `s`** — o buffer segue ampliado por `s` inteiro e os cavalos
  1:1 (guia §2); trocar `s` no meio da corrida mudaria o layout das raias e pediria uma transição que pisca. O pedido
  aceitava as duas formas ("e/ou").
- **Suavização com velocidade mínima** (`CAMERA.vMin`) — a exponencial sozinha deixava o rival de trás 1–2 px cortado
  por segundos; o `ui-test` pegou. Afasta mais rápido (~0,2 s) do que aproxima (~0,6 s): ninguém sai da tela ao se
  afastar e a volta é calma.
- **`CAMERA.cauda` = 62 px** — medido: o rabo do molde robusto fica 62 px atrás do focinho (esguio 49), 2 px à frente.
- **Skills em resumo: `GameData.SKILLS[id].resumo` (sem números, até 30 letras)** — os números mudam com o rank e já
  estão no texto completo; o resumo diz o que a skill faz. Skill de tipo: o resumo é o efeito em pontos; Garra: onde a
  arrancada começa.
- **O nome da skill é o gatilho** (botão com a peça ⓘ depois dele, como o nome dos status) na aba Skills e no resultado;
  na escolha do Cupom o nome já é o botão da ação, então o gatilho é um "ⓘ" ao lado. Mouse (só com `hover: hover`) e
  foco: balão por cima, sem mexer na tela e sem pegar o mouse; toque/clique: abre embaixo (`aria-expanded`), como os ⓘ;
  Esc esconde. O balão fica sempre no DOM, ligado por `aria-describedby`.
- **Símbolo do sexo depois do nome e antes do #N** ("Brasa ♂ #1"), num `span role="img"` com "macho"/"fêmea"; a linha
  do Estábulo diz o sexo no nome acessível. A palavra "Macho"/"Fêmea" continua só na aba Ficha.
- **Cavalos selvagens: só o título num botão `disabled` com o selo "em breve"** — sem retratos (a vitrine animada era o
  que fazia a `final-10-expedicao.png` mudar a cada rodada); a lista `WILD_SHOWCASE` fica no `game.js` porque o wiki a lê.

## 2026-11-23 — Build dos testadores (`dist/jogo-teste.html`, pedido do Vinicius)
- **Terceiro build, só para testes rápidos de outras pessoas, sem o modo DEV**: evolução ×10 (XP da corrida, do ginásio e
  do AFK; as comidas não, porque o texto delas diz o valor), iniciais Raros com genética 22 (nota A) em todos os status,
  rivais da sala Mágicos com um só Raro e Poder entre 90% e 96% do cavalo ativo (o rival acima do alvo perde pontos
  livres e, se preciso, genética). Save próprio (`galope-elemental:teste-rapido`). Bloco `RAPIDO` do `game.js` dentro de
  `@dev` (o build tira da produção; `jogo.html` não muda). Os ginásios seguem como estão.

## 2026-11-23 — AFK: correções da revisão da coordenação e merge da `main`
- **Relógio da vaga (defeito grave corrigido):** "Tirar" + "Começar treino" largava e creditava outra corrida na hora.
  Agora a vaga vazia **guarda o relógio** (`inicioMin`), `Afk.ocupar` usa o maior entre agora, o relógio da vaga de
  destino e o da vaga de onde o cavalo veio, e o `sanear` não zera o relógio da vaga vazia.
- **Chance do offline com a configuração trocada:** `ultima` guarda a `chave` medida; se o cavalo mudou (peça, nível,
  skill) e a medida nova não terminou, o offline usa o **menor** entre a chance antiga e a parcial da medida em curso (0
  sem amostra) — `Afk.chanceOffline`. Um conjunto de peças não vale mais em várias vagas offline.
- **Acerto offline não perde o resto:** o relógio anda só o tempo das corridas contadas (`Afk.relogioAposOffline`); só
  quando o período passa do limite offline ele vem para agora.
- **Vaga assistida com a aba escondida:** ao voltar à aba, a corrida assistida fecha e o tempo dela entra no acerto.
- **Pergaminho de reforja na forja:** aceita os 15 materiais **somados de qualquer ginásio** e o incomum de qualquer um
  (flag `qualquerGinasio`), gastando primeiro do que o jogador tem mais — como a spec diz (decisão da coordenação).
- **Reforja sem Selo pode sortear de novo o mesmo tipo da linha rerrolada**; só não repete o das outras linhas
  (confirmado pela coordenação).
- **Merge da `main` (29f65fd) no `claude/afk`:** a arte da `main` manda no visual (Nunito, painéis azuis, moldura); as
  telas do AFK, da forja e das peças usam as mesmas classes e tokens e se adaptaram sem mudança de regra. Conflitos só em
  `ESTADO.md` (ficaram os dois registros), `dist/` (regenerado) e capturas (regeneradas).
- Números calibrados já registrados: amostra 2.400 e Ouro × 0,15 (bloco A, abaixo e `docs/exemplos.md` §5b); `main`
  0,75 · 1 · 1,25 · 1,75 e `plusStep` 0,2 (bloco B, abaixo e §5b).

## 2026-11-23 — AFK, execução do bloco B (decisões do construtor; o design não muda)
- **Principal das peças recalibrado para o PVE (meta E4):** Comum 0,75 · Mágico 1 · Raro 1,25 · Lendário 1,75, e +0,2 por
  nível de melhoria (eram 2 · 2 · 3 · 4 e +0,5 quando a peça valia no PVP). O status é inteiro, então a soma das peças é
  arredondada. Com isso o nível 45 com 5 Raras +7 vence o líder da Lendária dentro de 40–60% e, sem peças, de 15–35%.
- **Conjunto de 3 peças: +10% em todas as linhas de farm** (o bônus antigo de skill e Sorte saiu: era de PVP); 4 peças:
  clima 1,07; 5: sem penalidade de clima — os dois só no duelo do AFK (`entry.pve`).
- **Peça que caiu no treino ou saiu da forja não tem preço de venda** (só "Descartar"): senão o AFK viraria Ouro por fora
  do teto da E1. Só a peça comprada na loja vende de volta (25%).
- **Sem trava de peça com páreo aberto:** como a peça não entra no Poder, equipar, tirar, melhorar e reforjar ficam
  liberados sempre. As telas do PVP (Correr, largada, cabeça da Montaria, Estábulo) não mostram mais o resumo das peças.
- **A sub-aba se chama "Peças"** (e não "Equipamento"): com 4 sub-abas a palavra não cabia numa linha a 360 px.
- **`GEAR_PVP` (desligado) guarda o caminho antigo** (peças no Poder, na sala e nos bots; Pedra do pódio), em vez de
  apagar o código; `Gear.botGear` e `Gear.ratingPts` saíram.
- **Forja:** todas as receitas usam os materiais do ginásio escolhido na tela (a do Pergaminho "de qualquer ginásio" vale
  em qualquer um); se um dos dois materiais não cobre a metade, o resto sai do outro; o troféu gasto é o que o jogador tem
  mais. Peça pede confirmação (as linhas são sorteadas ao confirmar); Pedra e Pergaminho forjam direto. Seed das linhas:
  `hash2(seedBase, 0x464F0000 + forjaCounter)`.
- **Seed da reforja com dois hashes:** `hash2(hash2(seedBase, 0x52460000 + nº do uid), rerolls)`, no lugar de
  `uid × 1000 + rerolls` do plano (que colidiria depois de 1.000 reforjas e disputaria faixa com outros sais).
- **Reforja sem Selo:** o tipo novo não repete o das outras linhas, mas pode sair o mesmo de antes (como no plano).
- **`ITEMS.selo` entrou já na B3** (a forja da Lendária precisa dele); ícone em código (medalha com fitas), sem créditos.
- **O teste de interface do Selo no resultado troca o sorteio por um que sempre cai** (a regra dos 10% só para o 1º
  lugar está no `sim-test.js`): achar uma sala com vitória e Selo pela seed levaria dezenas de corridas.
- **Um commit só para o bloco B:** as tarefas B1 a B5 mexem nos mesmos arquivos e foram fechadas juntas.

## 2026-11-23 — AFK, execução do bloco A (decisões do construtor; o design não muda)
- **`faseId` usa o id do ginásio do catálogo** (`fogo:2:dificil`, e não `fornalha:2:dificil` como no exemplo do plano):
  é o id que o `GameData.GYMS` e o progresso do save já usam.
- **A vantagem de elemento do AFK é a do ginásio (`GYM.vantagem`, hoje 4%)**, e não um número próprio: a spec diz "nas
  regras do duelo de ginásio" e cita 3%, que era o valor antigo; a corrida AFK chama o mesmo `Ginasio.dueloCfg`.
- **Amostra da chance medida: 2.400 duelos (a spec partia de 400).** Com 400, só 25 de 30 configurações ficam a menos de
  3 p.p. da referência de 5.000 (a conta do desvio de uma proporção dá o mesmo: ±2,5 p.p. perto de 50%); com 1.600, 43
  de 45 no `balance.js` (95,6%, no limite da E3); com 2.400, 44 de 45. São ~1,5 s num computador, feitos em fatias.
- **Ouro do AFK: a tabela de partida × 0,15** (0,3 · 0,45 · 0,6 · 0,75 · 1,2 por vitória, × dificuldade). Com a de
  partida o cavalo típico de nível 50 tirava ~2.440 de Ouro por hora no líder da Lendária com o máximo de +Ouro (teto
  da E1: 450); agora o teto absoluto medido é 367.
- **E2 e E3, como foram medidas** (a spec não fixava): em `docs/exemplos.md` §5b. A segunda parte da E2 ("1 ou 2 degraus
  abaixo em metade dos casos") deu 44% e fica como informação até a B2: os oponentes da Difícil e da Lendária ainda não
  têm as peças que a E4 vai calibrar.
- **Para o Vinicius (não mudei regra):** o XP do AFK por hora é de 2 a 15 vezes o do PVP com os números de partida;
  os oponentes são fracos para um cavalo Raro; o prêmio quase não cresce com a etapa. Números em `docs/exemplos.md` §5b.
- **A medição em fatias soma as durações em décimos de segundo inteiros** (a E5 achou a diferença entre fatias).
- **Relógio do treino na tela (A7):** a corrida ao vivo é gravada ao largar (contador + ganho, antes de aparecer) e a
  vaga só larga a seguinte quando o tempo real do duelo passa; o tempo fora da tela do treino (outra tela do jogo, aba
  escondida, jogo fechado) é sempre acertado pela chance medida. "Assistir" anima a corrida em curso no tempo real do
  duelo; x2 e "Voltar ao treino" não adiantam o treino.
- **Vaga sem a chance medida não rende fora da tela** (a spec diz que o offline usa a última chance completa): a medição
  leva ~10 s com o jogo aberto e o resumo avisa quando isso aconteceu.
- **A Aveia dourada só é gasta quando o período fora passa do limite sem ela** (uma ida rápida a outra tela não a consome).
- **O resumo "Enquanto você estava fora" aparece para paradas de 10 min ou mais**; ao abrir o jogo, ele abre na tela do
  treino. Paradas menores são creditadas no baú sem aviso.
- **Coleta com perda pede um segundo toque** ("Coletar e perder" / "Cancelar"): a spec pede que a tela avise antes.
- **Ícones dos itens do AFK em código** (18 mapas 16×16, `icones-afk.mjs`); os 15 troféus usam uma taça por ginásio.
- **Vaga vazia não tem início** (`inicioMin` 0): o save saneado é o mesmo em qualquer hora; o relógio da vaga começa
  quando um cavalo entra.
- **A vaga guarda a última chance completa** (`ultima`): o offline usa essa enquanto a medida nova (o cavalo mudou) não
  termina, como a spec pede; trocar o cavalo ou a fase da vaga zera as duas.
- **XP de cavalo preso na sala aberta fica no baú** ao coletar (o resto sai), pela regra da sala: nada sobe o Poder do
  cavalo ativo acima do que a sala viu.
- **Bônus de insígnia não entra no AFK** (nem o +3% de Ouro nem o +3% de XP): o AFK tem os bônus dele (peças e
  bestiário).
- **Peça solta (Comum ou Mágica) só cai na Normal**, Rara na Difícil (1%) e na Lendária (2%), Lendária só na Lendária
  (0,2%): a leitura literal da tabela do §5.4. Das soltas, 30% saem Mágicas (número de partida, `drops.peca.normal.magica`).
- **"Drop raro" (bônus das peças e do bestiário) multiplica incomum, Pedra, peça e comida**, como na lista do §5.7; o
  Pergaminho de reforja e o troféu ficam fora (o troféu tem o bônus dele). O teto de 60% do incomum vale antes do bônus.
- **Quantidade com fração (bônus de material e de Ouro):** a parte inteira e mais 1 com chance igual à fração, pela seed
  — o valor esperado fica exato, e +3% de Ouro vale alguma coisa mesmo com 2 de Ouro por vitória.
- **Na derrota, o material é `floor(quantidade × 25%)`**, como a spec manda: na Normal isso é sempre 0 (1 a 3 × 25%), na
  Difícil 0 a 1 e na Lendária 1 a 3.
- **A Pedra Negra que cai não é item da mochila:** vai para o saldo de Pedras que o save já tem (`pedras` no prêmio).
- **Troféus:** `trofeu-<ginásio>-<etapa>`, com o nome "<objeto> do <oponente>" (os 15 objetos em `GameData.AFK.trofeus`).
- **Os itens do AFK entram em `GameData.ITEMS` com `grupo`**; `GameData.ITENS_USO` lista os seis de antes (as telas e os
  testes que enumeravam o catálogo passaram a usar essa lista).
- **Seed da corrida AFK: `hash2(hash2(seedBase, 0x41460000 + vaga), contador)`**; o offline decide a corrida k com a
  mesma seed que a corrida ao vivo de mesmo contador usaria (o contador segue de onde parou).
- **Os oponentes dos ginásios não têm skill de vaga hoje** (são os iniciais): o rank 3 e o rank 5 da Difícil e da
  Lendária ficam prontos, mas só o nível (e, no bloco B, as peças) deixa essas dificuldades mais fortes.

## 2026-11-23 — AFK: revisão do Vinicius (spec e plano atualizados)
- **Treinar pelo ginásio:** Expedição → ginásio → os oponentes já vencidos com "Treinar (AFK)".
- **Drop exclusivo por ginásio pesa de verdade:** a peça Rara (e a Lendária) do conjunto só se forja com o incomum e os
  troféus do ginásio do conjunto.
- **Peças com linhas de farm sorteadas pela seed** (Mágico 1, Raro 2, Lendário 3), no lugar do atributo fixo por slot.
- **Pergaminho de reforja:** rerrola uma linha escolhida; Ouro crescente na mesma peça (100 × 1,5^n), sem voltar a zero.
- **Selo do campeão, só do 1º lugar no PVP valendo (10%):** passa a ser exigido no rank IV → V das skills (muda o custo
  da spec das skills), garante a reforja (mantém o tipo, valor na metade de cima — chamada da coordenação, já que a
  reforja é de uma linha só) e forja a Lendária de conjunto (2 Selos).
- Plano: `docs/superpowers/plans/2026-11-23-afk-drops.md` (blocos A e B, B5 novo).

## 2026-11-23 — Conteúdo PVE: corrida AFK, itens e rancho (decisões do Vinicius, design em andamento)
- **Corrida AFK com drops (estilo Idleon/Taskbar Hero), itens mais variados (raros, bestiário, quantidades por ação) e
  equipamento com status só de PVE** entram em design juntos, porque compartilham os drops — propostas do Vinicius. O
  equipamento suspenso volta valendo só no PVE (AFK e expedição), nunca no PVP, o que mantém o PVP justo.
- **O AFK é para assistir enquanto joga e também para coletar offline** — escolha do Vinicius.
- **O Ouro continua vindo principalmente do PVP**; o AFK rende sobretudo material (proposta da coordenação, para a
  aposta continuar sendo o centro).
- **O rancho (fazenda estilo Stardew/Albion, com comidas, casas e trabalhadores) fica só como ideia por enquanto** —
  escolha do Vinicius; se voltar, começa como tela de gestão.

## 2026-11-22 — Integração da arte, etapa 8 (créditos e limpeza): a direção de arte fecha
- **Créditos no Perfil** (botão "Créditos" na seção "Sobre o jogo"): quem fez o jogo e a arte, a fonte e a paleta, com o
  texto de `docs/arte/creditos.md`; "Licença da fonte" abre o texto inteiro da SIL OFL 1.1 (`window.__OFL`, do
  `OFL-galmuri.txt`) num painel que rola — a licença tem de acompanhar a fonte embutida. Uma vista do Perfil
  (`ui.perfilVer`): o "Voltar" e o voltar do aparelho voltam ao Perfil com o foco no botão. Autor escrito como
  "Vinicius" (o nome para a loja ainda a confirmar). Bloco `creditos` novo no `ui-test`.
- **Saíram do repositório os assets substituídos** (ficam no histórico do git): `assets/icons/` (32×32 e `raw/`),
  `assets/pixellab/treinadores/` (64×64 e `escolhas.json`), `assets/marca/logo.png` (Canva) e `docs/capa.png`. Os testes e
  o wiki leem os finais de `assets/arte/`; `pixellab-treinadores.mjs` e os lotes de ícones do `pixellab-moldes.mjs` avisam
  que foram substituídos; `arte-treinadores.mjs`, `arte-icones*.mjs` dizem como recuperar a referência antiga se for
  preciso gerar de novo. O CLAUDE.md aponta as ferramentas novas.

## 2026-11-22 — Integração da arte, etapa 7 (marca)
- **O logo do Canva saiu**: a tela inicial mostra o logo desenhado na grade (emblema 10 + letreiro em duas linhas,
  125×38) em 2× quando a coluna tem 274 pixels de arte ou mais, senão 1×; o cabeçalho, o letreiro pequeno 1:1.
- **Letreiro pequeno novo para o cabeçalho** (`letreiro-mini.png`, 67×22, letras de 8 px à mão no `arte-letreiro.mjs`,
  sem custo): o de 12 px (32 de altura em duas linhas) não cabia nos 48 px de CSS do cabeçalho com a grade 1,5 e o de
  uma linha (152 de largura) não cabia ao lado do saldo a 360 px. Os outros PNGs da marca não mudaram.
- Ícone 512, destaque 1024×500 e capa são das lojas: ficam em `assets/arte/marca/` para a etapa de lançamento.

## 2026-11-22 — Integração da arte, etapa 6 (cenas das abas e mapas das trilhas)
- **Cena 256×160 no topo de Estábulo, Haras, Loja e Expedição** (`window.__TELAS.cenas`, com as 24 linhas de baixo em
  pontilhado Bayer assado no build), em canvas 1:1 na grade, cortando as laterais numa coluna mais estreita; a placa do
  título sobe 40 pixels de arte por cima da borda, como na prévia aprovada. No Estábulo, o cavalo ativo parado e
  respirando no meio da baia. Correr fica sem cena (a corrida é a cena dela).
- **Mapa 256×384 da trilha antes da lista de etapas** (a lista, com os bustos, continua sendo os botões e o texto
  acessível): caminho tracejado (aceso até a etapa da vez), tablados em ouro nas vencidas, ouro claro na da vez, e o
  oponente de pé (corpo 32×48) em cada parada; tocar numa parada toca no botão do cartão dela. O canvas tem um nome com
  o estado de cada etapa.
- **Limites de altura rebaseados:** o Estábulo ganha a parcela da cena (196 px a 360×780) nos limites das specs 3b §2 e
  itens §8; a trilha agora rola o mínimo até a etapa da vez também quando ela é o líder.

## 2026-11-22 — Integração da arte, etapa 5 (treinadores, bustos e arenas)
- **Cena do desafio sobre a arena do ginásio** (`window.__ARENAS`, 256×160): mostra 256×128 (sem as 32 linhas de cima do
  céu) e, numa coluna mais estreita, corta as laterais por igual (mínimo 160). O oponente no corpo de ~40 px (quadro
  32×48) ao lado do cavalo dele, do outro lado do picadeiro; o seu cavalo na frente; tudo 1:1 na grade. O jogo anota
  `data-arte` e `data-treinador` no canvas (o `ui-test` confere por eles). Sem a arena, fundo liso de painel.
- **Bustos 64×64 nos cartões da trilha** (coluna à esquerda, 1:1). Com eles o cartão do líder cresce e a revanche a
  360×780 passa a rolar 6 px (rebaseado). O cabeçalho do duelo na corrida ficou sem busto (mexeria na altura da cena).
- `window.__TREINADORES` agora é `{ id: { corpo, busto } }`, dos finais em `assets/arte/treinadores/finais/`; a pasta
  antiga `assets/pixellab/treinadores/` sai na limpeza da etapa 8.

## 2026-11-22 — Integração da arte, etapa 4 (ícones) e a `main`
- **Direção de arte (etapas 1 e 2) e skills com ranks juntas na `main`** (pedido do Vinicius): a `main` foi juntada no
  ramo (conflitos no CSS dos ranks, passado para a Galmuri9, no balão/brilho do rank V, levado à paleta, e na memória),
  `check.sh` completo OK e a `main` avançou sem reescrever nada (dc847ef).
- **Ícones finais 1:1 na grade**: o jogo e o wiki usam `assets/arte/icones/` (16×16 de código e 24×24 do Pro), cada um no
  tamanho nativo × `--px`, `pixelated`, sem o halo borrado de antes (`window.__ICONES_TAM` diz o tamanho). A casa do
  ícone das abas tem 24 de altura para os rótulos alinharem. **A pista fica com os 8 × 8 em código** (o RaceFx não recebe
  mais PNG: os de 16/24 não encolhem). A pasta antiga `assets/icons/` (32×32) sai na limpeza da etapa 8.
- **A medalha de raridade (24 px) só na ficha do cavalo e na escolha inicial**; nas listas e tabelas a pílula leva só o
  nome na cor da raridade — com a medalha, cada linha crescia ~30 px. A lista de 6 cavalos cresce 14 px (o ícone de
  elemento a 16 × `--px`), rebaseada no `ui-test`.

## 2026-11-22 — Integração da arte, etapa 2 (corrida: 2.1 a 2.5)
- **A corrida é desenhada num canvas na resolução de arte** (S = 1) e copiada com um `drawImage` ampliado pela mesma `s`
  da interface; cavalos 1:1 (2.1).
- **Texto do canvas só na Galmuri, no tamanho nativo** (2.2): atlas de glifos com alfa binário gerado uma vez no Chromium
  (`fonte-glifos.mjs`), o mesmo no jogo e nos testes. Galmuri7 nos balões, etiquetas, placas e HUD pequeno; Galmuri11
  Bold nas faixas grandes; **a contagem 3-2-1 em Galmuri14** (entrou no atlas: o guia proíbe ampliar a fonte).
- **Cenário da corrida pelas camadas da região** (2.3): a pista sorteada escolhe a região (`regioes.json`, "pistas");
  os ginásios usam a região da arena (Fornalha no Sertão, Remanso no Litoral, Capoeira no Cerrado). Posições e paralaxe
  como na amostra aprovada; a arquibancada é um objeto a cada 2600 px da paralaxe 0,75. O horizonte vai com a névoa da
  distância assada no build. A pista, as cercas e as placas continuam de código, agora na Resurrect 64 (a terra é a da
  amostra). Sem as imagens (Node, ou antes de carregarem), o cenário por código de antes.
- **Câmera a 12 px de arte por metro e galope a 21 quadros do molde por segundo a 17 m/s** (2.4, guia §8a): cabem
  ~22 m de pista na tela de retrato, então quase sempre há cavalos fora; **quem sai da tela vira uma seta de 5 × 9 na
  borda**, na altura da raia e na cor da seda, sem os metros (guia §8). A foto de chegada continua a mesma (câmera parada
  com a linha a 62% da tela); nela o cavalo do jogador pode sair da tela por um instante, como antes.
- **Margem de baixo da pista 22 px de arte** (era 14), tirados do teto do topo (minTop + 62): o capim do primeiro plano
  aparece sem a cena crescer.
- **Clima por troca de paleta** (2.5, guia §3; a conta da amostra): nublado, chuva e névoa trocam as cores das camadas,
  do céu, da faixa de grama, do piso e das cercas, pré-desenhadas na largada (~25 ms). Névoa com véu em pontilhado de
  50%. Com o cenário da região, a natureza do `fx.js` sai **sem véus nem tintas de tela inteira** (chuva, nublado, névoa)
  e **sem os raios de sol translúcidos** (a luz do sol está na paleta, como na amostra); pingos, respingos, folhas,
  poeira e calor em cores sólidas da mestra. Só o relâmpago tem alfa.
- **Efeitos e HUD na mestra:** todas as cores do `fx.js` levadas à Resurrect 64 (misturas feitas na hora passam por
  `naMestra`); painéis do HUD sólidos com bisel (linha em cima, sombra embaixo); a raia do jogador só com os tracejados
  em ouro, sem o véu; a subida com hachura sólida de 1 px. **Ficam com alfa, de propósito:** o esmaecer dos balões e o
  pulso do contorno de skill (são fades no tempo, não véus de cor).
- **Paisagem:** a grade já dá 640 × 360 em 1280 × 720 (s = 2); a cena ocupa a coluna do jogo (560 × 235 ali), com mais
  pista de lado. Não mudou o layout da tela de corrida.

## 2026-11-21 — Skills com 100% e ranks entram na `main`
- **Integrar a `claude/skills-ranks` na `main` e republicar os três artefatos oficiais** — pedido do Vinicius ("integra
  na main e republica os oficiais"), depois de testar o build da branch. A `main` (direção de arte) foi juntada na branch
  antes (conflito só em `ESTADO.md` e `decisoes.md`); no resultado, `./scripts/check.sh` passou inteiro (201 / 129 / 173
  testes, 989 conferências do wiki, 111 metas rápidas, 73 blocos de interface) e a `main` avançou sem reescrever nada
  (merge `97d99df`). O `balance.js` completo (344 metas) tinha passado na branch antes do merge; a `main` só trouxe arte
  e ferramentas, sem número de regra. Oficiais: jogo na versão 13, DEV na 11 e wiki na 10.

## 2026-11-21 — Integração da arte, etapa 1b (paleta e cavalos 1:1 fora da corrida)
- **Cores da interface pelos papéis do guia** (fundo `2e222f`, painéis `313638`/`374e4a`, destaque `165a4c`, linha
  `547e64`, texto `c7dcd0`, ouro `f9c22b`). Os painéis são mais claros que o verde-escuro de antes: Fogo `f79617`, Água
  `8fd3ff`, perda `f68181`, Mítico com texto branco e alguns botões com fundo mais escuro, para passar de 4,5:1.
- **Cor do cavalo trocada pela mais próxima da Resurrect 64 na hora de recolorir** (CIELAB), sem mudar o save; sombra,
  tom 2 da seda e manta nunca caem na cor da base.
- **Cavalo 1:1 em todo retrato** (guia §7): o retrato grande mostra mais baia, não um cavalo maior. **No pódio, o 1º não
  é mais ampliado**: destaque pelo degrau, holofote e ouro.

## 2026-11-21 — Integração da arte, etapa 1a (interface na Galmuri)
- **Ordem nova da etapa 1** (aprovada pelo Vinicius): 1a interface, 1b paleta e cavalos 1:1 fora da corrida; a grade da
  corrida, o texto do canvas e os cavalos 1:1 na corrida vão junto com a etapa 2 (a pista de hoje é da grade grossa).
- **Grade da interface: `s = min(floor(L / 240), floor(A / 300))`** (L e A: largura da coluna e altura da tela em
  pixels do aparelho), no lugar do `round(L / 256)` do guia: a densidade 3 dava 234 px de arte e o rótulo "Expedição"
  não cabia; deitado, a letra ficava grande demais para a altura.
- **Galmuri9 é o texto corrido padrão**; a 11 fica para nomes, botões e títulos, a 7 para legendas (rótulos das abas,
  dono e nível na tabela de chegada, dono no pódio, "Genética"). Com a 11 em tudo, as telas cresciam até 11%.
- **Limites de altura do `ui-test` remedidos com a fonte nova** (Status 1.502, Skills 1.555, Correr 886, linhas da
  chegada a 1280 até 82 px, Status com itens +170): a Galmuri é mais larga que a Jersey; a folga de 4% continua.

## 2026-11-20 — Direção de arte: marca (etapa 7)
- **Letreiro "GALOPE ELEMENTAL" desenhado à mão em código, letra por letra** (`arte-letreiro.mjs`): a IA erra letras.
  Emblema do PixelLab Pro (escolhido o 10) ao lado; ícone do app Pro 128×128 (escolhido o 03) ampliado 4×.
- **Destaque do Play e capa compostos pela própria cena da corrida** (`arte-capa.mjs` captura a amostra no modo
  `?captura=`): ficam no estilo exato do jogo e são refeitos sem custo quando a arte muda. Saem em RGB sem alfa.

## 2026-11-20 — Direção de arte: cenas das abas e mapas das trilhas (etapa 6)
- **Cada aba ganha uma cena 256×160 numa faixa no topo, com a placa do título por cima da borda de baixo** (a lista e os
  botões continuam iguais); no Estábulo, o cavalo ativo parado na cena, 1:1. Escolhas: Estábulo 3, Haras 3, Loja 1,
  Expedição 3.
- **A trilha do ginásio vira mapa visto de cima** (256×384, só o terreno); caminho, paradas e os oponentes de pé (corpo
  32×48 da etapa 5) por código, de baixo para cima. Mapas: Fornalha 9841, Remanso 9852, Capoeira 9862.

## 2026-11-20 — Direção de arte: treinadores (etapa 5)
- **Oponentes dos ginásios em corpo de ~40 px (quadro 32×48) e busto 64×64, pelo Pro do PixelLab com a arte escolhida de
  referência** — a escala dos cavalos 1:1; a altura sai do tamanho do quadro pedido (48 para adultos, 36 para a criança).
- **Ginásios ao ar livre** (o Vinicius: "use cenário aberto nos ginásios"): a cena do desafio passa a 256×160 com uma arena
  aberta por ginásio (uma imagem só, chão e fundo no mesmo ângulo), na paleta da região mais próxima; parede + piso
  separados não casaram. Escolhidas: Fornalha 1, Remanso 0, Capoeira 2. Os tablados de código viram a sombra dos cavalos.
- **00 e 00 para todos** (escolha do Vinicius): poses neutras, de frente, coerentes entre si. Recruta Broto: corpo refeito
  (08, 33 px), porque no quadro de 48 a criança saía mais alta que os adultos.

## 2026-11-20 — Direção de arte: ícones (etapa 4, parte dos assets)
- **Ícones em dois tamanhos: simples em 16×16 desenhados em código; complexos em 24×24 pelo modo Pro do PixelLab** —
  decisão do Vinicius depois do piloto: em 16×16 nem o `/resize` nem o Pixen ficaram bons, e o `/resize` também falhou em
  24×24; o Pro (64 candidatos por 10 gerações, paleta travada, o ícone atual e os de código como referência) acertou.
- **O Pro corta os 64 candidatos de uma folha com a grade fora do lugar: o script remonta a folha e separa os ícones**
  (`separarFolha`) — sem isso cada quadro vinha cortado e com pedaços dos vizinhos.
- **Variações de cor por troca de rampa em código** (ligas, raridades, pódio) — uma geração serve a várias.
- **Raridade tinge o medalhão inteiro, não só os detalhes azuis** — pedido do Vinicius: as cinco pareciam iguais (cavalo
  branco com pontos coloridos). Insígnias dos três elementos têm sempre o anel dourado (a da grama troca o anel por código).

## 2026-11-20 — Direção de arte: regiões de corrida (etapa 3)
- **5 regiões aprovadas pelo Vinicius**: Cerrado, Várzea, Planalto, Sertão e Litoral, cada uma com paleta de 32 cores; a
  interface fica por código ("manter por código").
- **Na Retro Diffusion, pedir sempre a versão sem a remoção de fundo junto** (`return_non_bg_removed`, sem custo a mais)
  — a remoção apagou vegetação três vezes; a mata da várzea veio da versão sem remoção, com o céu tirado por código.
- **Recarga de US$ 5 na Retro Diffusion feita pelo Vinicius** depois de comparar as duas ferramentas; a RD fica para as
  faixas de vegetação e as emendas, o PixelLab para o resto.
- **Correções pedidas pelo Vinicius**: arquibancada do Sertão com torcida e mata da Várzea mais baixa para a lagoa aparecer.

## 2026-11-20 — Direção de arte: amostra aprovada e plano em etapas
- **Amostra da corrida aprovada (versão 2)** — "aprovado, pode fazer o plano em etapas".
- **Plano em 9 etapas** (`docs/superpowers/plans/2026-11-20-direcao-de-arte.md`): ferramentas → fundação no jogo →
  corrida → regiões → interface e ícones → treinadores → cenas e mapas → marca → fechamento. As que tocam
  `prototype/src/` esperam as skills com ranks entrarem na `main`; os assets pagos podem vir antes.
- **Paisagem e Steam na grade de 640 × 360** (guia §2), alinhada à regra da Steam do checklist (2026-11-19).

## 2026-11-20 — Direção de arte: retorno do Vinicius sobre a amostra
- **A interface de hoje fica; o padrão novo só troca pixel, paleta e fonte** — "a interface do anterior me parece
  melhor": a versão 1 da amostra simplificou demais (sem pote, estamina, vento, minimapa, células da ordem, vizinhos e
  horários na narração) e encolheu o texto. Narração e nomes passam para Galmuri11 (guia §6, §8b).
- **Corrida em "velocidade máxima" na tela: câmera a 12 px de arte por metro e galope a 21 quadros/s** — "no 1x parece
  bem lento"; a pista e a distância continuam as mesmas (guia §8a). O resto da amostra foi aprovado.

## 2026-11-20 — Direção de arte: amostra da corrida (execução)
- **Guia aprovado pelo Vinicius; gasto da amostra autorizado (até 200 gerações do PixelLab e a conta da Retro Diffusion,
  US$ 5)** — resposta dele em 2026-11-20. Chave da RD salva pelo formulário seguro da sessão (`X-RD-Token`).
- **Camadas de cenário: a melhor ferramenta por camada + emenda da RD** — no piloto, a RD Core ganhou no cerrado e no
  capim, o PixelLab Pixen nas chapadas, a RD Plus só na emenda nativa; a `seam_tiling` da RD emenda qualquer uma.
- **Chão da pista por código** — as texturas geradas saíram listradas e com ruído.
- **Quadro de estilo (50 gerações) cortado da amostra** — o piloto já fixou o visual; economiza a cota.
- **Arquibancada como objeto espaçado (a cada ~1.000 px de paralaxe), não camada repetida** — o diagnóstico apontou a
  repetição.
- **Galmuri embutida em subconjunto latino (TTF de ~25 KB cada)** — os originais têm 2,6–4,6 MB por causa do coreano.

## 2026-11-20 — Direção de arte: propostas do guia (aprovadas em 2026-11-20)
- **Uma escala de pixel para tudo: 1 pixel do molde do cavalo = 1 pixel de arte = `s` pixels do aparelho (inteiro),
  com a largura de arte perto de 256** — hoje o cavalo sai a 3/4 do pixel da pista; os moldes já pagos ditam a escala.
- **Paleta fechada Resurrect 64, até 32 cores por região** — testada nos treinadores e ícones atuais, que mantêm a leitura.
- **Fonte única Galmuri (11 Bold, 9 e 7; OFL)** — única família verificada com vários tamanhos na mesma grade, Bold e
  português completo com º e ª; saem Press Start 2P, Jersey 10 e a 3×5.
- **Canva sai da arte; logo e capa na grade de pixel (PixelLab + composição por código)** — o logo borrado veio de
  imagem grande reduzida.
- **Camadas de cenário: Retro Diffusion (`tile_x` + paleta) contra PixelLab, decidido num piloto pequeno** — a RD entrega
  a camada sem emenda e na paleta a US$ 0,06; o PixelLab precisa de uma pintura extra por emenda.
- **Efeitos por código, texto fora das raias** (só o "VOCÊ" e até 2 balões nelas) — determinismo e desempenho; o resto
  vai para o céu e para baixo da pista.

## 2026-11-20 — Direção de arte (decisões do Vinicius)
- **Visual com qualidade e desempenho em 100%, sem nada improvisado por ser mais barato; a ferramenta é a melhor para
  cada tipo de asset (PixelLab, outra IA ou software)** — pedido do Vinicius. O diagnóstico da coordenação: escalas de
  pixel misturadas, cenário por código genérico, interface sem identidade (três fontes) e logo borrado.
- **Só IA por enquanto, sem pixel artist contratado** — escolha do Vinicius; o acabamento é por código e a aprovação
  visual é dele.
- **Chat próprio de direção de arte** (`claude/direcao-de-arte`, Opus em esforço alto): pesquisa das ferramentas, guia
  de arte (`docs/arte/guia.md`), estimativa de custo antes de gastar, amostra da tela da corrida refeita no padrão
  final (`prototype/arte/`, artefato novo) e, aprovada a amostra, o plano para o jogo inteiro.

## 2026-11-19 — Marcos menores, Garra sem falhar e faixas rebaseadas (decisões do Vinicius, no chat de implementação)
- **Os três marcos menores** ("usa os três marcos menores") — Saída Rápida 7 s, Chama Final 11 s e Arrancada Final ×1,01
  até a chegada, no rank V (a spec dizia 8 s, 12 s e ×1,02).
- **A Garra também é 100%: a arrancada final sai sempre, e o status decide o quanto** ("Garra deve ser 100% também, com o
  status modificando o quanto ela afeta") — antes era um sorteio de 50% a 72%. Mais Garra: começa antes e empurra mais.
- **A força da Garra varia a cada corrida, pela seed, de 0 a 2× a média do status** (o Vinicius escolheu "Força variável"
  entre quatro opções) — o sorteio da Garra era a maior fonte de incerteza da corrida. Com força fixa, medido: favorito do
  Poder 69,2% (meta 35–55%), um degrau de raridade 97–99%, +10 num status 18 p.p. Com a força variável: favorito 51,1%.
  Números: força média = 0,19 × n(Garra) (era 0,02 + 0,26 × n com a chance; a média esperada ficou parecida), fator
  sorteado uma vez na montagem do corredor (`garraSpread` 1); o evento `garra` traz `forca`. A Arrancada Final deixou de
  dar chance: soma 2,8 p.p. na força (rank I). `RaceSim.VERSION` 4.1.0. Se errado: `garraSpread` menor dá uma Garra mais
  constante e uma corrida mais previsível (0 = força fixa).
- **Faixas rebaseadas ao medido** ("rebaseia as faixas"), todas no `balance.js`, com o valor antigo no comentário:
  bônus de clima do inicial 45–68 → 45–73; M4 um degrau 72–88 → 72–95; M5 ★★★ × ★ 65–75 → 61–75 e ★★ × ★ 55–64 →
  52–64; M9 15,3–18,0 → 15,0–18,3; G2 quatro níveis acima ≥ 70 → ≥ 60 e abaixo ≤ 35 → ≤ 46; G3 com vantagem ≤ 85 → ≤ 87;
  S5 (rank V ÷ rank I) teto 2,2× → 2,4×. Motivo: sem o cara ou coroa da ativação e da Garra, quem é melhor vence um pouco
  mais nos confrontos diretos de um degrau e um pouco menos nos de estrelas e de nível; a escala do rank sozinha passou
  de ~1,6× a ~1,8×. As metas de previsibilidade (P2, M8) e as de justiça entre tipos e status (M1, M9, A1, P1) não
  precisaram de folga além dessas.
- **Faixas de vitória do ginásio: apertada até 4 m e normal até 12 m (eram 1 e 8 m)** (construtor) — com a força da Garra
  variando, as chegadas entre cavalos iguais ficaram mais espalhadas e só ~5% caíam em "apertada"; com 4 e 12 m cada
  faixa volta a ter 15% ou mais (meta G6). A perda de fôlego de cada faixa não mudou.
- **Fôlego de Montanha no rank I: gasta 70% menos (×0,30)** (construtor) — para a razão do rank V caber; do rank IV em
  diante bate no piso de ×0,05.

## 2026-11-19 — Skills com 100% e ranks: o que o construtor decidiu (chat de implementação, `claude/skills-ranks`)
Spec `docs/superpowers/specs/2026-11-19-skills-ranks-design.md`, plano `docs/superpowers/plans/2026-11-19-skills-ranks.md`.
Build de teste desta branch (modo DEV, artefato novo; os oficiais não foram tocados): https://claude.ai/artifact/77SCN1gGcMb9DjMcUXwfkQ
(versão 1, build do commit que fecha o teste de interface; é o `prototype/dist/jogo-dev.html` com outro título).
- **Valores base do rank 1 (recalibração, só a parte de bônus; medição do `balance.js --skills`, 8.000 pares por skill)** —
  Arranque ×1,108 de aceleração · Sprint ×1,04 · Drift +1,3% · Saída Rápida ×1,32 e ×1,045 · Fôlego de Montanha ×0,40 ·
  Segundo Ar 10% e ×1,03 · Arrancada Final +10 p.p. e +2 p.p. · clima +0,04 (×1,03 → ×1,07) · Chama Final ×1,04 · Canto da
  Iara ×1,04 e ×0,80 · Nascente 4,5% · Casco Firme +1,2% · Dado Viciado sem valor base (teto 60 a 100). O rank 1 das 14
  skills fica de 4,7 a 10,4 p.p. (S1: 3 a 13). O Drift e o Arranque ficaram abaixo do de antes (12,7 e 12,4) de propósito:
  com mais base, o rank 5 passava de 20 p.p.
- **(Resolvido no mesmo dia: ver a entrada acima.) Três marcos não fechavam a S5 (rank 5 de 1,4× a 2,2× o rank 1) só com a base** — Saída Rápida
  2,46×, Arrancada Final 2,51× e Chama Final 2,30×, medidos em dois níveis de base cada. O marco de duração multiplica o
  efeito inteiro (8 s contra 6 s; 12 s contra 9,5 s), e o ×1,02 até a chegada vale ~6,6 p.p. sozinho, quase o rank 1 da
  skill. Com Saída Rápida 7 s, Chama Final 11 s e Arrancada Final ×1,01, as 58 metas das skills passam (2,08×, 2,07× e
  2,06×). O código está com os marcos da spec (as três metas falham no `balance.js` completo) até ele escolher.
- **(Resolvido no mesmo dia: ver a entrada acima.) Sete metas antigas do modelo saíram da faixa por pouco no `balance.js` completo** — M4 dois
  degraus no nível 50 (Raro × Comum 93,7% e Mítico × Raro 93,5%; piso 94), M5 ★★ × ★ Mítico 64,4% (teto 64; no modo
  rápido 66,3%), M6 `inc:acel` no nível 11 44,6% (piso 45) e a maior build no nível 50 62,7% (teto 62), M9 no Lendário
  50 (Fogo 18,0% no teto, Grama 15,2%; faixa 15,3 a 18). Causa provável: sem o sorteio, a raridade não dá mais vantagem
  de ativação (antes 35% a 75%), e toda skill pesa sempre. Valor base de skill não resolve; as saídas são rebasear as
  faixas ao medido ou recalibrar o TUNING. Por isso o `check.sh` para na etapa 7 (as três do modo rápido).
- **O Dado Viciado continua isento do S1 e da razão do S5** (rank 1: 0,2 p.p.; rank 5: 1,4 p.p.) — o dado extra só mexe
  na virada do clima; os tetos (20 p.p. e 2× a mediana) valem para ele. A spec pedia recalibrar "inclusive o Dado
  Viciado", mas não há valor base que o leve a 3 p.p. Se errado: o dado extra precisa de outro efeito (regra nova).
- **Marco das skills de clima: nos 15 s depois de o clima mudar, o cavalo segura o multiplicador reforçado inteiro
  (×1,03 + reforço), como se o clima ainda fosse o dele** — a spec dizia "o reforço continua"; só a parte do reforço em
  cima de um clima contrário quase não se sentiria. Se o clima voltar a ser o dele, o prazo acaba.
- **Os oponentes dos ginásios não têm skill de vaga (as bases são os iniciais), então o "rank fixo por etapa" fica
  gravado (`rank` 1, 1, 1, 2, 2) e sem efeito hoje** — vale quando algum oponente ganhar skill.
- **A skill que um dos pais tem, mas que o potro só ganhou no sorteio para completar o mínimo, nasce no rank 1** — é a
  letra da spec (herdada = rank do pai − 1; sorteada = 1).
- **Pergaminho do pódio com a mochila em 99 não entra (o resultado diz "Mochila cheia"); nos ginásios o desafio não abre
  sem espaço, como os outros itens** — o pódio não tem como esperar. O sal do sorteio é `0x50450000 + lugar`, com a seed da sala.
- **O bônus de 3 peças do conjunto virou `setBonus.skillEffect` 0,05 (o fator do rank × 1,05, `entry.skillScale`)** — como
  a spec manda; segue suspenso com o equipamento.
- **O teste do plano que esperava `hillDrainMult × 0,7` no Fôlego de Montanha estava trocado** (o ×0,7 é o marco do Casco
  Firme) — os testes seguem a tabela de marcos da spec.
- **Na tela:** "Ativa sempre: …" no lugar de "Quando: …"; a ficha diz "2 de 3 vagas · rank III, I"; o resultado diz
  "skills rank II" (o rank médio, o mesmo dos bots) no lugar da chance; o balão e a faixa do jogador trazem o rank em
  romano a partir do II e ficam dourados no V. O "skills sempre ativam" do DEV saiu; entrou o rank por skill.
- **`balance.js`: S1, S5 e S6 saem de uma medição própria (`rank`, 8.000 pares; `--skills [N]` roda só ela em ~2 min e
  `--skilltune` troca valores para ajuste)**; a seção 10 passou a conferir que a skill ativa em 100% das corridas.
- **Teste de interface:** seeds fixas trocadas onde o desfecho mudou com a simulação 4.0.0 (resultado: 74 e 9; faixa do
  lugar: 9 e 249); o teto de `fillRect` por quadro foi de 4.500 para 4.700 (mediu 4.523) e a altura de referência da aba
  Skills de 1.426 para 1.551 px (a interface mudou de propósito).

## 2026-11-19 — O jogo também vai para a Steam (decisão do Vinicius)
- **Steam entra no escopo, junto com web e Google Play** — escolha do Vinicius. Caminho recomendado: a mesma base web
  num build Electron + steamworks.js (é o que jogos em JS como Vampire Survivors e CrossCode fazem no PC). Comparação
  com Defold, LÖVE, GameMaker, MonoGame/FNA, Heaps, Godot e Unity em `docs/teste-engine.md` §8: todos exigiriam
  reescrever o cliente e portar o `sim.js`, e nenhum ganharia visual no aparelho medido. Se consoles entrarem no
  escopo, planejar uma versão nativa só do cliente depois do lançamento, como Vampire Survivors fez com a Unity. O que
  a Steam pede da base web (paisagem, controle, overlay, compras pela Steam) ficou no checklist do `docs/cronograma.md`.

## 2026-11-19 — Teste de engine: fica web (o Vinicius pode vetar)
- **A base web continua: não migrar para Godot** — o pior caso do lançamento (12 cavalos com clima, partículas,
  explosões de skill, parallax, câmera com zoom e tremida) rodou no celular do Vinicius, na WebView do app do Claude, a
  119,6 FPS numa tela de 120 Hz. O 1% low foi de 82,4, o p99 de 8,5 ms e o JS de 3,2 ms por quadro. O critério fixado
  antes do teste era ≥ 55 no 1% low. Na resolução nativa e com 20 cavalos o resultado foi o mesmo. O Godot custaria 2 a
  4 meses, o artefato como meio de teste e o risco de a corrida do cliente divergir do `sim.js` do servidor. Relatório
  em `docs/teste-engine.md`.
- **A corrida trava em 60 FPS em tela de 120 Hz, com um acumulador no ritmo da tela** (o do spike v3) — o limitador
  simples (pular a batida que chega antes de 13 ms) gerou quadros de 25 ms e reprovou a fase 2 sem o jogo atrasar nada.
- **Antes do lançamento: uma rodada longa (60 s, travada em 60) no celular e a bateria num Android fraco** — a primeira
  rodada de 60 s teve 4,5% de quadros acima de 20 ms, e a bateria não repetiu isso. Se um aparelho fraco não passar, as
  alavancas, sem reescrita, são: escala 3× ou 2×, menos camadas de clima em tela cheia e um desenhador WebGL2 da pista.
  O Godot só volta se o aparelho-alvo ficar abaixo de 45 no 1% low até em escala 1×.

## 2026-11-19 — Qualidade primeiro, teste de engine e skills com 100% (decisões do Vinicius)
- **A qualidade vem sempre primeiro: se Godot (ou Unity) for melhor em visual, FPS e jogabilidade, migramos** — pedido
  do Vinicius. Unity foi descartada na análise (pesada para 2D pixel art, licença, depende do editor, não dá para
  verificar no contêiner); a comparação é web × Godot 4, decidida por **evidência**: um teste de carga da corrida no
  pior caso visual, medido no celular dele, num chat próprio (`claude/teste-engine`, relatório em `docs/teste-engine.md`).
  O redesenho das skills segue em paralelo porque as regras vão para o servidor em qualquer engine.
- **Skills de vaga passam a ativar sempre (100%) quando o gatilho acontece, e ganham ranks** (ideia do Vinicius, nos
  moldes das fadas do Black Desert) — a skill que falha por sorte tirava valor da estratégia pré-corrida; o rank dá
  progressão clara. Spec em andamento.
- **O rank sobe com Ouro + um item ganho jogando (opção B)** — escolha do Vinicius entre só Ouro (A), Ouro + item (B) e
  uso em corrida (C): obriga a correr valendo e faz o Ouro pesar, sem deixar quem acumula Ouro subir tudo de uma vez.
- **Chats por frente:** este é a coordenação (decisões, specs, planos, revisão, memória); a implementação das skills vai
  para um chat próprio com o Fable 5.2 depois da spec e do plano aprovados; o teste de engine roda num chat com Opus em
  esforço alto.

## 2026-11-18 — Integração da tela de desafio e do Recomeçar do DEV na `main` (decisão do Vinicius)
- **Integrar na `main` e republicar o jogo e o DEV oficiais** ("sim, integra na main e republica") — por fast-forward;
  o código é o mesmo que passou na verificação completa (53e4ced; depois dele só mudou a memória); o wiki não mudou e
  não foi republicado.

## 2026-11-18 — A tela de desafio do ginásio (a "Cena 2", com a arte do PixelLab)
- **Antes de cada duelo de ginásio, uma tela de desafio: o oponente e o cavalo dele em cima, à direita, o seu cavalo
  embaixo, à esquerda, com as placas, o fundo do ginásio e a vantagem de elemento; "Começar duelo" e "Pular tudo"** — o
  Vinicius pediu "imagem do oponente e um cavalo do lado, do tipo dele, 2D, parecido com Pokémon", escolheu a maquete
  "Cena 2" e aprovou o PixelLab ("2 - pixel lab", depois "2 - sim" para o gasto). Os cavalos são os de verdade do duelo
  (os moldes do jogo, parados e respirando); o oponente é uma figura 64×64 por etapa. É só desenho: a tela abre depois de
  pagar (tudo já gravado) e mostra só o que o cartão e a tela do duelo já mostram (Ruling 22).
- **A tela de desafio vem antes de cada duelo, não dentro do cartão entre duelos** (controlador) — a proposta era pôr a
  cena no cartão, mas o cartão tem de caber sem rolar a 360×640 e em paisagem (testado); com a cena ele passaria. Custa um
  toque a mais por duelo (cartão → "Próximo duelo" → desafio → "Começar duelo"). Se errado: o cartão ganha uma cena menor e
  o desafio fica só antes do 1º duelo.
- **A arte: 15 oponentes, 36 gerações do PixelLab no total (piloto da Capitã Labareda, 4; os outros dois líderes, 4 cada;
  os 12 soldados, 2 cada), todos de frente, no mesmo estilo; o Vinicius escolheu a Labareda (a 3ª) e o controlador
  escolheu os outros 14** (pela leitura em tamanho pequeno e pela pose de frente) — a escolha fica em
  `prototype/assets/pixellab/treinadores/escolhas.json` (trocar uma é mudar um número) e o build embute só as escolhidas
  (+33 KB no jogo). Cada ginásio tem o seu tema de roupa (Fornalha: farda vermelha; Remanso: marinheiro azul; Capoeira:
  vaqueiro e guarda verde) e as patentes na roupa (recruta sem divisa, cabo 1, sargento 3, tenente de oficial).
- **A cena: 160×112 pixels de arte em escala inteira (1 a 3, a que cabe sem rolar), os cavalos a 1,5× (o quadro de 36 px
  vira 54) e o oponente a 1×; em paisagem a cena vai à esquerda e o resto à direita** (controlador) — cabe a 360×640, a
  780×360 e no computador; o teste confere a escala, as placas, os textos e que a arte do oponente foi desenhada.

## 2026-11-18 — Recomeçar pela escolha do cavalo também no modo DEV (pedido do Vinicius)
- **No build de teste (DEV), o "Recomeçar com outro inicial" do Perfil passa a fazer o mesmo que no jogo: apaga o perfil
  de teste e volta à escolha do cavalo inicial (Brasa, Maré ou Ipê)** — o Vinicius pediu "opção nos 2 artefatos para
  reiniciar e começar da escolha do cavalo"; no jogo o botão já existia (Perfil → "Recomeçar com outro inicial"), no DEV
  ele voltava direto à Brasa. O "Zerar perfil de teste" da gaveta continua voltando à Brasa (atalho de teste). Uma marca
  em `galope-elemental:dev:escolha` segura a escolha se a página recarregar antes de escolher (sem ela, a abertura do DEV
  criaria a Brasa); o "Escolher" apaga a marca. O teste `fluxo-dev` confere a escolha, o recarregar e o Ouro infinito
  depois da escolha. Se errado: a mudança é só do modo DEV (o jogo de produção sai sem esse código).

## 2026-11-18 — Integração dos pedidos do dia na `main` e os cavalos na curva (decisões do Vinicius)
- **Os cavalos não "fazem a curva": ficam só subindo com o arco da pista** (o Vinicius escolheu a opção 1 de três
  maquetes: só o arco; os cavalos inclinam com a pista; inclinam e fecham para dentro) — o arco já dá a ideia da curva.
  Se mudar de ideia: inclinar cada cavalo pela inclinação do arco sob ele é só desenho.
- **Integrar na `main` a corrida 50% mais longa, as informações da aba Skills e a curva com as pontas mais altas**
  ("3 - sim") — por fast-forward, com a verificação completa rodada na `main` antes do envio; os artefatos oficiais (jogo,
  DEV e wiki) republicados com o build da integração.
- **A arte do oponente e do cavalo dele na tela de desafio do ginásio ("Cena 2") sai do PixelLab** ("2 - pixel lab") —
  começa pelo piloto da Capitã Labareda (até 4 gerações); os outros dois líderes e os 12 soldados só depois de o
  Vinicius aprovar o piloto e confirmar o gasto.

## 2026-11-18 — Curva visível na pista: as pontas mais altas (escolha do Vinicius)
- **Na corrida, a curva aparece como um arco preso à tela: o meio da tela fica onde está e as duas pontas sobem, até 20
  px de arte no centro de uma curva cheia (as arquibancadas sobem 10/6 disso)** — o Vinicius viu duas maquetes (o meio
  mais alto e as pontas mais altas) e escolheu "por enquanto as pontas é o melhor". O arco antigo (6 px, puxando a pista
  inteira para cima) parecia a pista deslocada em curva longa. A intensidade continua a de `FX.curveOffset` (entra e sai
  da curva em rampa de 120 m); a forma nova é `FX.curveOffsetTela(curvas, m, cam)` = −20·k·u², com k a intensidade no
  centro da tela e u a posição na tela (−1 a 1). Cavalos, sombras e caixas de toque sobem junto com a pista. Em paisagem,
  onde quase não sobra céu, o arco encolhe (`lay.arcoK`; ~4 px). É só desenho: a simulação e o resultado não mudam. Se
  errado: muda um número (`FX.CURVA.tela`) ou volta ao arco antigo.
- **O teste `fluxo-curvas` confere a forma, não um número fixo** (controlador) — a pista sobe nas pontas (≥ 60% da
  borda esperada em 80% das colunas), o meio fica no lugar (≤ 1 px), o cavalo do jogador e a etiqueta "VOCÊ" sobem o
  mesmo que a pista sob eles, e a borda mínima é 4 px (a mesma exigência de antes). Se errado: o teste deixa passar um
  arco torto em alguma tela que ele não mede.

## 2026-11-18 — Corrida mais longa na tela (pedido do Vinicius)
- **A corrida na tela ficou 25% mais longa: de 20–34 s para 25–42,5 s em x1, conforme a distância** ("aumente um pouco a
  duração das corridas, estão muito rápidas") — mudou só a velocidade da animação (`TELA_S_MIN` e `TELA_S_MAX` no
  `game.js`); a simulação, o resultado, o balanço e o relógio da corrida no HUD são os mesmos. O "um pouco" virou 25% por
  decisão do controlador; os dois números ajustam a duração sem tocar em mais nada. Um duelo de ginásio passou de 30,5 s
  para 36,1 s em x1 e de 17,9 s para 20,5 s em x2. Com a corrida mais lenta, o teste da narração do bloco `corrida`
  passou a falhar por acaso: em x2 frases a 0,1 s uma da outra caíam no mesmo quadro e a Garra do rival com dono já
  chegava escondida; o teste agora volta a x1 depois da conferência de 2 s em x2 (só na tela que confere essa frase), e a
  verificação completa passou a levar ~11 min. No mesmo dia, um segundo pedido ("adicione um pouco mais de tempo") levou
  a mais +20%: de 25–42,5 s para 30–51 s (50% acima do original); o duelo passou a 42,1 s em x1 e 23,5 s em x2.

## 2026-11-18 — A aba Skills explica quando cada skill ativa (pedido do Vinicius)
- **A aba Skills da montaria mostra a chance de cada skill ativar com a conta (raridade + nível + Sorte, teto 95%), o
  "Quando" de cada skill (o gatilho, com os números da corrida; na arrancada final, o ponto da pista deste cavalo) e um
  quadro da Garra (onde começa, a chance e a força; com a Arrancada Final, os números se ela ativar)** — o Vinicius pediu
  essas informações "de acordo com o cavalo", atualizadas quando ele melhora. Os números saem do `sim.js` (`skillChance` e
  a função nova `garraInfo`, que usa as contas da corrida e a Garra da Maré Alta quando a arrancada começa no terço dela);
  um teste confere em 2.400 corridas que a Garra sai na frequência e no ponto que a tela diz. Se errado: é texto de tela.
- **A base do limite de altura da aba Skills nos testes passou de 1.145 px (antes da 3a) para 1.426 px (a medida com as
  informações novas), com a mesma folga de 4%** (controlador) — as informações pedidas ocupam ~280 px a mais no cavalo do
  teste; os textos foram encurtados antes. Se errado: a aba fica mais comprida no celular; dá para recolher o quadro da
  Garra num "Como funciona".

## 2026-11-18 — Integração dos ginásios da Expedição na `main` (decisão do Vinicius)
- **Integrar a `claude/nifty-newton-e8u133` na `main` antes de jogar** (o Vinicius escolheu a opção 1 de "integrar na
  `main`, abrir um pull request ou manter a branch") — a frente passou pela revisão final e pela verificação completa; a
  lista "A confirmar com o Vinicius (gosto, ginásios)" e as decisões da execução (abaixo) viram ajustes por cima da
  `main`. Feito por fast-forward, com a verificação completa rodada na `main` antes do envio.

## 2026-11-18 — Ginásios da Expedição — decisões da execução (o controlador decidiu sozinho; a confirmar)
Nada aqui foi decidido pelo Vinicius. Cada linha é uma decisão que o controlador tomou durante as 8 tarefas (as "Rulings"
de `.superpowers/sdd/2026-11-17-ginasios/rulings.md`, na ordem): **decisão** — motivo — custo se estiver errada. O que é
gosto e espera a palavra dele está em `ESTADO.md` ("A confirmar com o Vinicius (gosto, ginásios)"); o que mudou em relação
à spec está nas "Notas da execução", no fim dela.
- **(R1) Os testes das regras fixam por número só a forma do catálogo** (3 ginásios, 5 etapas, times de 1, 1, 2, 2 e 3,
  entradas e prêmios); os números da calibração são lidos do catálogo — assim calibrar não mexe em teste. Se errado: um
  número digitado errado no catálogo passa sem um teste apontar.
- **(R2) Os testes de tela chegam ao resumo por um só ajudante** — quando os duelos entraram na tela, só ele mudou. Se
  errado: nada no jogo.
- **(R3) O dia da revanche estragado no save é gravado já consertado ao abrir o jogo**, como na recompensa diária. Se
  errado: uma gravação a mais ao abrir.
- **(R4) A vitrine "Cavalos selvagens" continua na aba Expedição, embaixo dos ginásios.** Se errado: tirar é uma linha.
- **(R5) As faixas do cansaço são fechadas embaixo e abertas em cima** (com os limites finais, exatamente 1 m já é
  "normal" e 8 m já é "folgada") — a spec deixava o número exato do limite sem dono. Se errado: uma vitória exatamente no
  limite cansa 10 pontos a mais ou a menos.
- **(R6) Detalhes da regra do acerto:** ele recebe o dia de hoje e o tamanho do time, e o sorteio de cada duelo tem um sal
  próprio do ginásio. Se errado: nada na tela.
- **(R7) O acerto só paga um desafio que a regra deixaria fazer** (a etapa certa, a revanche livre hoje); em qualquer
  outro caso não dá nem XP — com o progresso velho de outra aba, daria XP em dobro. Se errado: um desafio certo recusado
  apareceria como falha nos testes.
- **(R8) Metas G2 e G3 ajustadas pela medição:** 4 níveis abaixo vence no máximo 35% (era 25%); com o ponto fraco, de 60%
  a 85% (era até 80%); em desvantagem, no máximo 35% (era 25%) — num duelo de 1 contra 1 a sorte de uma corrida pesa mais.
  Se errado: um desafiante 4 níveis abaixo vence o soldado até 1 vez em 3, e não 1 em 4.
- **(R9, trocada pela R11) O time de referência das metas** mudou durante a calibração. Se errado: nada; ver R11.
- **(R10) O que a calibração podia mexer:** os níveis (4, 8, 12, 16 e 20) ficaram os que o Vinicius aprovou; a vantagem
  ficou no menor valor redondo entre 3% e 5% que fecha as metas. Se errado: são números do catálogo.
- **(R11) Todos os cavalos dos soldados e dos líderes são o cavalo inicial do elemento** (Brasa, Maré ou Ipê), mudando só
  o nível, as estrelas e os pontos — os Comuns selvagens têm forças muito diferentes (o Lambari vale uns 7 níveis a menos
  que a Maré) e um ginásio ficava bem mais fácil que outro. Se errado: todos os cavalos de um ginásio têm o mesmo nome e
  desenho (nome e aparência próprios estão na lista de gosto).
- **(R12) Os limites do cansaço foram medidos de novo para cada faixa acontecer pelo menos 15% das vezes.** Se errado: uma
  das faixas aparece pouco.
- **(R13) A vantagem de elemento é de cerca de 4%** e o status continua inteiro (arredondado), então ela anda em degraus de
  1 ponto (cerca de 2 pontos nos cavalos de hoje); o texto para o jogador diz "cerca de 4%". Se errado: 3% e 4% dão o mesmo
  resultado em parte dos níveis.
- **(R14) As faixas do cansaço ficam em 1 m e 8 m** (apertada: menos de 1 m; normal: de 1 a menos de 8 m; folgada: 8 m ou
  mais) — entre cavalos parecidos a chegada é colada ou distante; com 5 m e 20 m a vitória "normal" ficava em só 6% a 7% dos primeiros duelos. Se
  errado: dois números do catálogo; estão na tabela que o Vinicius viu.
- **(R15) Com o save na versão 8, os testes que representam "a versão atual" e "uma versão mais nova" andaram um número**
  (7 → 8 e 8 → 9). Se errado: nada; são valores de teste.
- **(R16) Os três ícones de insígnia saíram da lista de "reservados"** e aparecem no jogo (já estavam pagos desde
  2026-11-12). Se errado: nada; são listas.
- **(R17) Ao abrir a trilha, a tela rola na hora o mínimo para a etapa que se pode tocar aparecer inteira** — com etapas de
  ~127 px, a próxima ficava escondida embaixo. Se errado: o Vinicius prefere ver primeiro o topo; desfazer é tirar uma
  chamada.
- **(R18) O sorteio de skill ao subir de nível num desafio tem um sal próprio** (20.000.000 + contador · 4 + posição no
  time), e cada cavalo do time tem o seu sorteio. Se errado: trocar o sal muda quais skills saem em saves de teste.
- **(R19) O teste "o detalhe da etapa não tem Desafiar" virou "tem exatamente um Desafiar"** — o botão entrou nessa tela
  de propósito. Se errado: nada.
- **(R20) No resumo, distância abaixo de 1 m aparece como "por menos de 1 m", e cada duelo traz "Você venceu" ou "Você
  perdeu"** — com os cavalos do adversário usando o nome do inicial, "Brasa × Brasa — Brasa vence" não diria quem ganhou.
  Se errado: é texto; está na lista de gosto.
- **(R21) Com qualquer sala de corrida aberta (valendo ou treino), o cavalo ativo fica fora do time;** o Ouro reservado
  continua sendo só o da sala valendo — a regra do projeto vale para todo páreo aberto. Se errado: quem tem uma sala de
  treino aberta precisa correr ou fechar o treino antes de usar aquele cavalo no ginásio.
- **(R22) A tela nunca diz quantos duelos o desafio terá** ("Duelo 2", não "Duelo 2 de 3") — num 2 contra 2, "de 3" já diz
  que o desafio foi ao terceiro duelo, e o jogo não mostra resultado antes da hora. Se errado: é um texto.
- **(R23) O "Voltar" do aparelho durante um duelo ou num cartão vale como "Pular tudo"** (vai ao resumo): o desafio já
  está gravado, e o resumo é onde o jogador vê o que ganhou. Se errado: troca-se o destino para a trilha.
- **(R24) Os metros de um duelo na tela são truncados para baixo** (7,6 m aparece como 7 m; abaixo de 1 m, "menos de 1
  m") — arredondando, a tela dizia "Vitória apertada (1 m)", e apertada é menos de 1 m. Se errado: o número mostrado fica
  até 1 m menor; é texto.
- **(R25) Quatro testes de "nada apareceu antes de pagar" ficaram mais fortes:** agora falham também se aparecer um duelo
  ou um cartão. Se errado: nada.
- **(R26) O módulo dos ginásios passou a responder qual é o prêmio de hoje da revanche** (a mesma função que paga), e a
  cópia dessa conta na tela saiu — uma fonte só para o prêmio mostrado e o pago. Se errado: nada; é uma exportação.
- **(R27) Com a insígnia, a trilha rola até a revanche livre de hoje, como rolava até a etapa próxima;** com a revanche de
  hoje feita (nada para tocar), fica no topo. Se errado: nada; é a mesma regra da R17.
- **(R28) O texto "de onde vem" do Torrão, da Rédea nova, do Cupom e do Manual passou a citar os ginásios** (é o texto da
  Mochila, da linha da Rédea na Loja e do wiki) — os quatro são prêmio de alguma etapa ou do rodízio da revanche, e o texto
  antigo dizia que só vinham da loja e da diária. Só texto, nenhuma regra. Se errado: quatro frases do catálogo.
- **(R29) "Corra ou feche a sala primeiro" virou "Corra essa corrida primeiro"** ("Está na sala aberta. Corra essa corrida
  primeiro." e "Seu único cavalo está na sala aberta. Corra essa corrida primeiro.") — o jogo não tem como fechar uma sala
  sem correr; a frase vinha da spec (§5), que ganhou uma nota no fim. Se errado: é texto.
- **(R30) O que a revisão final apontou e fica como está:** prever o resultado pelo console do navegador (a seed está no
  save; vale também para corrida e itens, e só o servidor fecha); adiantar o relógio para ganhar mais revanches (a regra é
  a da diária); um dia de revanche no futuro mostra "Volte amanhã" por muitos dias (só com o relógio mexido); save
  adulterado (o saneamento deixa coerente); o +3% de Ouro incide sobre o prêmio inteiro, com a entrada de volta (está na
  spec; anotado para o servidor); o resumo se perde ao recarregar (a spec manda); as capturas não foram comparadas uma a
  uma. Foram para a lista do Vinicius o balanço do líder (um cavalo sozinho vence o líder em cerca de 2% das vezes) e para
  as pendências do `ESTADO.md` o tempo do toque em "Desafiar" num celular fraco. Se errado: cada item se desfaz sozinho; nenhum cria Ouro nem muda regra.

Além das Rulings, na Tarefa 8 (documentos), decididas por quem a executou:
- **(Tarefa 8) A folha da interface ganhou o cartão de ginásio, a trilha, a linha do time e o cartão entre duelos
  (seções 4.21 a 4.24), e um teste confere que o markup de cada estado na folha é o mesmo que o jogo desenha** — sem isso,
  a folha podia ficar diferente do jogo sem ninguém ver (o teste achou duas diferenças na hora: o "1º" do jogo passa pelo
  desenho do ordinal, e o cavalo ativo leva a plaquinha "Ativa"). Se errado: um teste a mais no bloco `acabamento`.
- **(Tarefa 8) As cinco capturas novas (`final-24` a `final-28`) saem de um bloco próprio do teste de interface,
  `fluxo-capturas-ginasio`, com o jogo de verdade (sem a faixa DEV) e o desafio do Sargento Candeeiro da Tarefa 6** (três
  duelos e vitória); a do duelo é o 1º duelo no meio da corrida, com os dois cavalos na tela. Se errado: trocar a cena é
  mexer só nesse bloco.

## 2026-11-17 — Ginásios da Expedição (decisões do Vinicius)
Conversa de desenho; spec aprovada em `docs/superpowers/specs/2026-11-17-ginasios-design.md` (as decisões do controlador
estão na seção 19 dela e valem com a aprovação).
- **Antes do líder há soldados, cada um mais forte que o anterior, com força fixa** — eles não acompanham o nível do
  jogador: o caminho é uma régua que só se passa evoluindo os cavalos.
- **Trilha por ginásio, de baixo para cima, com o líder no topo** — cabe no celular e não pede arte nova; o mapa da região
  fica para quando houver mais ginásios.
- **Prêmio cheio uma vez; depois da insígnia, 1 revanche por dia com o líder, com prêmio pequeno** — dá motivo para voltar
  sem virar fábrica de Ouro.
- **Duelo de time: quem vence fica, quem perde sai; perde o lado que ficar sem cavalos** — já estava no GDD §8.6.
- **Quem vence chega cansado, e o cansaço depende de quão apertada foi a vitória** (ideia dele): pouca distância na chegada,
  mais cansaço.
- **Três ginásios de uma vez: Fogo, Água e Grama** — com dois, um elemento ficava de fora.
- **Entrada pequena em Ouro por desafio** — a corrida tem sorte; sem custo, dava para insistir até passar.
- **O ginásio tem ponto fraco: o elemento que o vence leva vantagem**, pela vantagem direta no duelo (3% nos status, só nos
  ginásios), com pista própria em cada um — escolhido entre quatro formas depois de ver a medição: com a casa a favor do
  ginásio, um desafiante de outro elemento no mesmo nível vencia só 12% a 22% dos duelos. (A calibração passou a vantagem
  para cerca de 4%: ver as decisões da execução, 2026-11-18.)
- **Aprovou os números de partida e a spec** ("Sim"), incluindo o time do jogador limitado ao tamanho do time do
  adversário. Os números finais saem da calibração e a tabela é mostrada a ele antes das telas. (A tabela dos números
  calibrados foi mostrada a ele em 2026-11-17, antes das telas; é a fonte dos números do GDD §8.6.)

## 2026-11-17 — Teste de interface em paralelo (controlador)
- **Integrado na `main` em 2026-11-17 por decisão do Vinicius** ("Sim, pode integrar na main") — com o `check.sh` em OK
  na árvore integrada. Só o teste em paralelo entrou; o desenho dos ginásios ficou na branch da sessão, esperando a
  aprovação dele.
- **O `check.sh` roda o teste de interface em paralelo: um processo por bloco, 4 por vez, e os blocos que medem tempo
  depois, um por vez** — a verificação levava ~16 min e roda uma vez por tarefa; ficou em ~8. Nenhum teste saiu nem
  ficou mais fraco: os 68 blocos rodados um a um registram as mesmas 1.277 medições da rodada antiga. Se errado: o
  `check.sh` volta ao jeito antigo trocando uma linha.
- **Bloco que falha de vez em quando em paralelo vai para a fase em série; não se afrouxa limite nem se repete o bloco
  sozinho** — repetir esconderia defeito de verdade. Se errado: a fase em série cresce e o ganho diminui.
- **A meta de ~5 min não fechou e ficou assim por ora** — chegar lá pede dividir o bloco `itens` e encurtar os blocos que
  medem tempo; é trabalho à parte. Se errado: 3 minutos a mais por verificação.
- **O implementador foi parado no meio (a interrupção de uma pergunta ao Vinicius parou o agente); o controlador revisou
  o que estava escrito, rodou as provas e commitou** — o código estava completo e a harness não deixa relançar agente sem
  o Vinicius pedir. Se errado: a revisão independente desta mudança não aconteceu; pode ser pedida depois.

## 2026-11-17 — Integração da frente de itens, loja e diária na `main` (decisão do Vinicius)
- **Integrar a `claude/itens-loja-diaria` na `main` antes de jogar** (resposta "1" ao menu de fechamento, com "continue o
  resto") — como nas frentes anteriores: o que ele achar jogando vira ajuste por cima da `main`. Feito por fast-forward
  (`ccc40de` → `3a73b63`), com o `check.sh` em OK na `main` já integrada; os artefatos oficiais foram republicados (jogo
  na versão 8, DEV na 6, wiki na 7). A lista "A confirmar com o Vinicius (gosto, itens)" do `ESTADO.md` continua aberta.
- **Ordem do que vem depois, confirmada por ele:** primeiro acelerar o teste de interface (a verificação completa subiu
  para ~16 min), depois o desenho dos ginásios.

## 2026-11-17 — Itens, mochila, loja e recompensa diária — decisões da execução (controlador)
Tudo abaixo é do controlador (nada foi decidido pelo Vinicius). Plano em `docs/superpowers/plans/2026-11-16-itens-loja-diaria.md`.
O que é gosto e espera a palavra dele está em `ESTADO.md` ("A confirmar com o Vinicius (gosto, itens)"). Cada linha:
decisão — motivo — custo se estiver errada. A decisão dele sobre o ritmo (testes da parte mexida na rodada de correção)
está na seção seguinte.
- **(controlador) Os torrões entram nos pontos para distribuir em todo lugar do jogo que conta esses pontos** — cada tela
  monta o cavalo do seu jeito, e a tarefa de uso conferiu uma por uma. Se errado: o Torrão não daria ponto em alguma tela.
- **(controlador) Dois grupos de testes mudaram o valor esperado, por consequência da spec:** os que fixavam o save na
  versão 6 (agora 7) e os que contam os pontos da barra de abas (agora esperam o ponto do Estábulo quando há prêmio, o caso
  de todo jogo novo). Não é afrouxar teste: são os valores novos. Se errado: nada.
- **(controlador) O teste antigo "o catálogo de itens das versões 1 a 3 não existe" virou dois com a mesma intenção**
  (nenhum item antigo existe; nenhum item novo tem bônus de status nem raridade), porque o catálogo novo usa o mesmo nome
  (`GameData.ITEMS`). Se errado: renomear o catálogo é uma busca e troca.
- **(controlador) O número que separa os sorteios de item dos outros sorteios da seed é `0x49540000`** — o do plano caía em
  cima dos sorteios de aprendizado por nível e de sala. Se errado: nada na tela.
- **(controlador) O wiki descreveu a loja e a diária antes de as telas existirem na branch**; no fim conferi o texto contra o
  jogo pronto e acertei o que faltava. Se errado: o wiki da branch ficou alguns commits à frente do jogo.
- **(controlador) O "pular dias" do modo DEV só existe no save de teste**; o build de produção falha se o nome aparecer no
  jogo. Se errado: nada na tela.
- **(controlador) Num save da versão 7, dado de dia ou de limite estragado nunca libera compra nem resgate:** vale "já
  resgatou hoje" e "limite do dia gasto". O save que vem da versão 6 começa zerado e com a diária liberada — "na dúvida, não
  libera". Se errado: um save estragado espera um dia (7, na Estrela) para comprar e resgatar.
- **(controlador) O limite do dia na loja se lê "Restam N de M hoje"** — "0 de 2 hoje" ao lado de "Limite de hoje" se lia
  como "comprei 0 de 2". Se errado: é um texto.
- **(controlador) A ordem da loja é fixa e vem do catálogo (Torrão, Manual, Cupom, Estrela), não do preço** — mudar um
  preço não pode embaralhar a loja. Se errado: uma lista de ordem a mais no catálogo.
- **(controlador) O botão fica "Mochila cheia" com 99, e a explicação de cada item é a linha de descrição do produto, sem
  botão ⓘ** — menos um toque. Se errado: o ⓘ é um padrão que já existe no jogo.
- **(controlador) O ícone da Rédea nova fica como está e vai para a lista de gosto** — os cinco ícones são desenho em
  código, sem créditos. Se errado: redesenhar um desenho de 16×16.
- **(controlador) A linha de autoria de cada commit é a da sessão que o fez:** os commits dos ajudantes (`90c5a2f`,
  `634173a`, `73954ec`, `76216c0` e o da onda final de correção) levam a linha que a sessão de cada um indica; os do
  controlador levam a dele. O histórico já enviado não é reescrito por isso — reescrever pede um envio forçado. Se errado:
  linhas de autoria diferentes na mesma branch.
- **(controlador) Com um uso de item aberto, o save que chega de outra aba não leva ao Estábulo:** a tela fica, é desenhada
  de novo e confere tudo outra vez — só assim o Confirmar pode recusar com o motivo. Se errado: voltar ao jeito antigo é
  uma linha.
- **(controlador) Os limites de altura do Estábulo com prêmio para resgatar valem em todos os dias do calendário,
  inclusive o 7º com a Estrela;** ficam de fora só o cartão com o resgate travado (mochila em 99 ou 999 Rédeas) e o cartão
  com os 7 dias abertos — são raros ou abertos pelo jogador, e o motivo tem de caber inteiro. Se errado: mais um caso de
  altura para apertar.
- **(controlador) No cartão grande da diária, o "N / 7" abre a linha do prêmio e o prêmio vai só em texto, sem ícone** — a
  360 px o ícone fazia o prêmio mais longo quebrar em 3 linhas e passar do limite de altura. Se errado: é o arranjo de um
  cartão; está na lista de gosto.
- **(controlador) Todas as frases velhas do GDD achadas na revisão final foram corrigidas, e só elas** (o pior caso de 146
  que virou 148 com os torrões; a barra de 5 abas; a parte de peças escondida na Loja; as estrelas que sobem com a Estrela
  de treino; o título e o aviso da seção 8; a 8.3; a fonte da Rédea na 8.5) — o GDD é a fonte da verdade e não podia dizer
  4 abas nem que a Rédea só vem da gaveta DEV. Se errado: frases de documento.
- **(controlador) O dia que vira com o jogo aberto atualiza a tela sem relógio rodando:** ao voltar à aba, ou no primeiro
  toque, se o dia mudou desde o último desenho, a tela é desenhada de novo (e esse toque não vale: o jogador vê a tela do
  dia novo e toca de novo). Nunca na corrida nem no resultado — antes, uma aba aberta de um dia para o outro mostrava o
  cartão de ontem e recusava a compra com um motivo falso. Se errado: um toque perdido na virada do dia; desfazer são
  poucas linhas.
- **(controlador) O relógio para trás é conferido registro a registro** (a diária pelo último resgate, a loja pela última
  compra, a Estrela pela última Estrela), como o plano definiu; em vez de amarrar a loja à diária, a frase dos documentos foi
  acertada — amarrar não fecharia nada que o relógio para a frente já não abra. Se errado: quem volta o relógio entre as
  duas datas compra o que compraria adiantando.
- **(controlador) Um dia ou limite estragado no progresso salvo é gravado já consertado ao abrir o jogo** — assim o
  bloqueio dura um dia, como a decisão do "dado de dia estragado" dizia; antes, ele se renovava a cada abertura até alguma
  ação gravar. Se errado: uma gravação a mais ao abrir um progresso estragado.
- **(controlador) O que a revisão final achou e não quebra regra fica registrado em `bugs.md`, sem conserto nesta frente**
  (o "Voltar" do aparelho com um item aberto pela Mochila, frases e conferências repetidas entre `game.js` e `itens.js`,
  esperas fixas no teste de interface e casos provados certos sem teste) — nenhum perde Ouro nem item. Se errado: cada um é
  um conserto pequeno depois.
- **(controlador) O teste do wiki que fixava "o pior caso fica em 146" passou a exigir 148 com os 10 torrões** — é o
  número que a revisão final mandou corrigir, não um teste afrouxado. Se errado: nada, é o valor novo.
- **(controlador) O que a revisão final viu e deixou de fora, por não ser desta frente, ficou assim:** andar o relógio dia
  a dia e o relógio adiantado por engano viraram frases nas pendências do relógio (`ESTADO.md`); abrir um jogo antigo sobre
  um progresso novo virou aviso no `ESTADO.md`; progresso adulterado e sorteio previsível para quem lê a seed só se fecham
  com o servidor; os números da economia são de partida, para o Vinicius ajustar jogando. Se errado: nada na tela.
- **(controlador) O `CLAUDE.md` ganhou o `itens.js` na lista dos módulos de regra, a regra dos sorteios de item na seção 8
  e os tempos reais da verificação** — são fatos da frente, tirados da spec aprovada; nenhum subagente mexeu no arquivo.
  Se errado: três linhas de instrução para acertar.
- **(controlador) A spec ganhou uma nota no fim da seção 9** dizendo que a tela também se atualiza ao voltar à aba ou no
  primeiro toque depois da virada do dia, e que o relógio para trás é conferido registro a registro — a spec aprovada
  dizia outra coisa nos dois pontos, e quem a ler depois precisa saber o que o jogo faz. Se errado: apagar a nota.
- **(controlador) Desfiz uma linha da onda final de correção em vez de abrir uma segunda onda:** ela passava a gravar
  "0 torrões" no potro logo depois do cruzamento (um campo que já vale 0 sem ela), e o teste antigo do cruzamento, que
  compara o registro do potro com o calculado pelas regras, falhou na verificação completa. Voltar ao que estava revisado
  foi a menor mudança; nenhum teste mudou (commit `fb10d22`). Se errado: o potro fica sem esse campo até o jogo ser
  reaberto, como era antes.

## 2026-11-17 — Ritmo do trabalho (decisão do Vinicius)
Ele perguntou por que às vezes demora. Causas medidas: o `check.sh` passou de ~6 para ~12 min (o teste de interface
cresceu a cada parte) e rodava inteiro em toda rodada de correção; cada tarefa passa por implementador, revisor e
correções; as tarefas rodam uma de cada vez; e a máquina da sessão reiniciou três vezes no dia.
- **Em rodada de correção rodam só os testes da parte mexida; o `check.sh` inteiro roda uma vez por tarefa e no fim da
  frente** — economiza ~12 min por rodada. Se errado: uma regressão de uma correção só aparece no check seguinte.
- **Depois da frente de itens, loja e diária: acelerar o teste de interface** (blocos em paralelo), para o `check.sh`
  voltar a ~5 min — vale para tudo que vier depois.
- **A revisão de cada tarefa continua** — tirar seria o maior ganho e o maior risco.

## 2026-11-16 — Itens, mochila, loja e recompensa diária (decisões do Vinicius)
Spec em `docs/superpowers/specs/2026-11-16-itens-loja-diaria-design.md` (aprovada por ele); branch `claude/itens-loja-diaria`.
- **A primeira entrega junta itens, mochila, loja e recompensa diária; os ginásios vêm depois, em desenho próprio** — um
  ciclo completo (ganha, compra, guarda, usa), e os ginásios usam os itens como prêmio.
- **Entram os cinco itens do GDD §8.2** (Torrão de açúcar, Estrela de treino, Rédea nova, Cupom de troca de skill, Manual
  de doma) — já estavam aprovados desde 2026-11-10.
- **Só Ouro; a Gema e a loja de Gemas ficam para o bloco próprio** — a Gema ainda não existe no jogo.
- **Diária em calendário de 7 dias, prêmios fixos, que não zera ao faltar um dia, resgatada só de abrir o jogo** —
  prende sem frustrar; sem sorteio.
- **Telas: Loja como 5ª aba (Comprar e Mochila), cartão da diária no topo do Estábulo, item também na ficha do cavalo**
  — escolhida entre três esboços.
- **Manual de doma: tentativa na hora, com chance alta** (35% nos números de partida) — resposta imediata; muda a forma
  do GDD, que dizia "aumenta a chance de aprender".
- **Estrela de treino: na loja, cara e 1 por semana; também no 7º dia a cada 4 calendários** — o grande gasto de Ouro.

## 2026-11-16 — Itens, loja e diária: decisões da spec (controlador)
Ficam na seção 17 da spec; o Vinicius as leu na aprovação e pode trocar qualquer uma.
- **Números de partida:** Torrão 120 de Ouro (2 por dia, até 10 por cavalo), Manual 200 (1 por dia), Cupom 250 (1 por
  dia), Estrela 2.000 (1 a cada 7 dias); diária 60 · Torrão · 100 · Manual · 150 · Cupom · 200 + Rédea. Motivo: o Ouro
  quase não entra hoje (o jogador mediano perde 10% da entrada por corrida), então a diária (510 por calendário) é a
  fonte; a primeira Estrela comprada só com ela sai em cerca de 28 dias. Se errado: são números num só lugar do `data.js`.
- **A Rédea nova não vai à loja; vem no 7º dia da diária** — o GDD diz "nunca por Ouro".
- **Com a sala aberta, Cupom e Manual ficam bloqueados no cavalo ativo; Torrão e Estrela não** — os dois primeiros
  mudam as skills, e a corrida já sorteada usa o cavalo como ele está; os outros só dão pontos, que já têm trava.
- **A estrela ganha por item vale para a cruza, e a skill vinda de item vale na herança** — uma estrela é uma estrela;
  não mexe no `breed.js`. Se errado: campo à parte para a estrela de treino.
- **O Cupom troca qualquer skill das vagas** — o save não guarda a origem da skill.
- **O Estábulo de 3 cavalos deixa de caber numa tela** (40 px a mais com a diária resgatada, 110 com prêmio).
- **Relógio do aparelho:** voltar a data não libera resgate; adiantar libera, aceito até existir servidor.
- **Proteção contra save de versão mais nova entra nesta frente** (bloqueio com o botão Recarregar), porque o save sobe
  para a versão 7.
- **Regras num módulo próprio (`itens.js`)**, puro, para ir ao servidor com os outros; **ícones dos itens desenhados em
  código**, sem créditos.

## 2026-11-16 — Galope fica como está (decisão do Vinicius)
- **O galope dos cavalos não muda por enquanto** — ele pediu um teste de pernas mais intensas e abertas, viu a página
  de comparação (https://claude.ai/artifact/JUTm5mf3SwbvgDENeVAEeA) e preferiu seguir para passos mais importantes. O
  teste mostrou ganho moderado com os quadros de hoje; ir além pede quadros novos (2c, com créditos). Medidas e receita em
  `docs/memoria/sistemas/galope.md`.
- **Próximas frentes pedidas por ele no mesmo dia:** recompensa diária, loja, inventário de itens e começo dos ginásios,
  na frente da preparação com relógio e do empacotamento (ordem do GDD §8.7).

## 2026-11-16 — Integração da frente de interface da Visuais 2 na `main` (decisão do Vinicius)
- **A `claude/visuais-2` (3a, 3b e 3c) entrou na `main` antes do teste no artefato** — escolha do Vinicius depois da
  revisão final limpa da 3c e do `check.sh` OK; depois da 3a e da 3b ele tinha preferido manter o branch para jogar antes.
  As listas "A confirmar com o Vinicius (gosto, 3a)", "(gosto, 3b)" e "(gosto, 3c)" do `ESTADO.md` continuam abertas e
  viram ajustes por cima da `main`. Integração por fast-forward, com o `check.sh` OK em cima da `main` já integrada; jogo,
  DEV e wiki republicados com esse build (e9460f4).

## 2026-11-16 — Visuais 2, parte 3c: tela da corrida (decisões do Vinicius)
Spec em `docs/superpowers/specs/2026-11-15-tela-da-corrida-design.md` (aprovada por ele).
- **Faixa de ordem embaixo da pista** — todos os corredores em ordem e o nome de quem está logo à frente e logo atrás; não
  cobre a pista e mostra quem saiu da tela.
- **Dado da Sorte: faixa grande com o resultado na pista e os números na faixa de ordem** — sai a faixa de números a decifrar.
- **Chegada: faixa com o lugar do jogador; resultado numa tela, com as abas Chegada e Momentos.**
- **Pódio: só o 1º lugar maior, no centro** — os três maiores não cabem lado a lado a 360 px.
- Do controlador, na revisão da spec (o revisor mediu o jogo): em tela baixa (< 700 px de altura) a faixa de ordem tem uma
  linha, a narração uma frase em uma linha e o número do Dado toma o lugar da posição; as três frases de enfeite embaixo da
  manchete do resultado saem (fica a que explica o pódio sem prêmio); a tabela "Ordem de chegada" passa a 2 linhas de texto
  por corredor; "resultado numa tela" vale para o caso sem aviso de nível, skill ou Ouro.

## 2026-11-16 — Visuais 2, parte 3c: decisões da execução (controlador)
Tudo abaixo é do controlador (nada foi decidido pelo Vinicius). Plano em `docs/superpowers/plans/2026-11-16-tela-da-corrida.md`.
O que é gosto e espera a palavra dele está em `ESTADO.md` ("A confirmar com o Vinicius (gosto, 3c)").
- **(controlador) A faixa "CLIMA: X" que aparecia depois do Dado saiu** — a faixa nova do Dado já diz o efeito no clima;
  ficam o clarão leve da virada, o clima no painel do topo e o aviso para o leitor de tela. Se errado: sobra uma variável parada no código, que a revisão pega.
- **(controlador) Os itens da faixa de ordem não mostram o nome do cavalo, nem em tela larga** (a spec deixava a escolha) —
  a linha dos vizinhos, logo embaixo, já traz os nomes. Se errado: acrescentar o nome é uma mudança pequena.
- **(controlador) Em paisagem (altura até 500 px) a faixa de ordem fica na linha dos controles** e não soma altura à tela —
  se errado: a faixa fica apertada ao lado dos controles.
- **(controlador) O estouro antigo em paisagem com 7 ou 8 corredores não se corrige na 3c** (os controles saem da janela; já
  era assim antes, e a faixa de ordem não piora) — mexer nisso é mexer no desenho da pista, e a 3c mira o celular em pé.
  Custo: quem joga deitado com sala cheia continua rolando para ver os controles. Fica como pendência no `ESTADO.md`.
- **(controlador) Distância que arredonda a 0 vira "colado"** na linha dos vizinhos ("À frente: Ipê colado") — "+0 m" lia
  como defeito. Se errado: é uma palavra.
- **(controlador) O Dado guarda o suspense até os dados pararem:** enquanto giram, a faixa grande mostra só o dado e "DADO DA
  SORTE", centralizados e grandes, e a faixa de ordem fica sem números; o vencedor, os números, a frase da narração (a do Dado
  e a da virada de clima que ele causa), o clima do painel, o clarão e o aviso para o leitor de tela aparecem juntos, na
  revelação. Com movimento reduzido nada espera. A chuva e a névoa desenhadas na pista também esperam (decisão seguinte) —
  nada na tela pode adiantar o que a pista ainda não mostrou. Custo se errado: por ~1 s a faixa mostra um título no lugar do
  resultado, e a narração do Dado chega ~1 s depois do instante do evento.
- **(controlador) A chuva e a névoa desenhadas na pista também esperam a revelação do Dado** (emenda a anterior, que as deixava
  seguir a simulação): a pista desenha o clima mostrado, o mesmo do painel; a velocidade dos cavalos continua a da simulação,
  que já conta o clima novo — começar a chover com o título "DADO DA SORTE" ainda girando entregava o resultado que a faixa e
  a narração guardam. Custo se errado: durante um Dado, o enfeite do clima atrasa ~1 s em relação à simulação.
- **(controlador) O bloco "menu" do teste de interface fixa o `seedBase` do save novo** — as capturas oficiais 03, 04, 10 e 11
  (saldo e XP depois de uma corrida) saíam de um sorteio a cada rodada, e o CLAUDE.md §4 pede que as capturas oficiais só
  mudem quando a interface muda. Custo se errado: essas quatro capturas ficam presas a uma seed.
- **(controlador) A `final-10-expedicao.png` continua mudando a cada rodada pelos quadros de animação dos retratos** (faíscas
  e "idle" no relógio real); não se congela na 3c — a seed fixa mirava o saldo e o XP, que pararam de mudar, e congelar a
  animação muda a aparência da captura ou pede um gancho novo. Custo se errado: quem regravar as capturas vê essa mudar sem
  a interface ter mudado (anotado nas pendências do `ESTADO.md`).
- **(controlador) A falha intermitente do bloco "resultado" do teste de interface foi corrigida na mesma onda** — um
  `check.sh` que falha de vez em quando deixa de valer como verificação. A causa era o `seedBase` sorteado do perfil DEV
  novo: a skill aprendida ao subir de nível sai dele, e com uma skill a mais a sala da seed 12 mudava; o bloco agora fixa o
  `seedBase` e só larga com a sala da seed armada. Custo se errado: 10 minutos de teste a mais nesta onda.
- **(controlador) A faixa do Dado e a faixa do lugar ficam em cima, logo abaixo do painel; quando ali cobririam o cavalo do
  jogador, vão para o pé da pista** (sobre o gramado e a cerca). A posição é escolhida uma vez por Dado (e na chegada, quando
  o jogador cruza a linha) e não muda enquanto a faixa está na tela, só se a tela for redimensionada; as duas faixas nunca
  se sobrepõem. A faixa pode cobrir o alto de um rival na raia 1, nunca o cavalo do jogador — o cavalo da raia 1 sobe acima
  do próprio painel, então nenhuma posição em cima o livra. Custo: com o jogador nas raias de cima, as faixas aparecem
  embaixo, longe do painel.
- **(controlador) "VOCÊ TIROU N" fica na mesma linha da frase do clima quando cabe** — a faixa ocupa menos pista.
- **(controlador) A faixa do lugar, do 4º para baixo, usa o creme do texto do painel** (a spec dizia "a cor do painel", que é
  a do fundo da faixa). Se errado: é uma cor.
- **(controlador) Na tabela da chegada, a linha de baixo (dono · nível · skills) só quebra entre os pedaços** — "Nv 14" e
  "skills 46%" nunca se partem; a 360 px pode ocupar duas linhas, e a linha da tabela continua com até 70 px. Cortar o nome
  do dono com reticências esconderia dado. Se errado: é uma regra de CSS.
- **(controlador) O fim da corrida espera a faixa do lugar sumir (2,5 s) antes de ir ao resultado; "Pular" continua
  imediato** (proposta do executor, aceita na revisão) — sem isso, quem chega em último via a faixa só ~1,5 s.
- **(controlador) Código:** `FX.stripOrder`, da faixa de números antiga, saiu junto com os testes dele (nada no jogo o usava;
  volta do git se precisar); `FX.nomeEmLinhas` devolve o nome em maiúsculas, porque a fonte desenhada na pista só tem
  maiúsculas (nada muda na tela); o rodapé dos commits do plano é o da sessão.

## 2026-11-15 — Visuais 2, parte 3b: decisões da execução (controlador)
Tudo abaixo é do controlador (nada foi decidido pelo Vinicius).
- **(controlador) Meta do Status: documento ≤ 1.470 px** (medido ~1.455: 1.450 a 1.457 conforme a densidade) (a conversa dizia ~1.100, a spec 1.200) — a cabeça com o retrato grande se
  repete em cima e a spec §2 manda a §5 vencer. Meta nova: com as abas no topo, as 7 linhas de status inteiras visíveis (169–583 px;
  `.app-abas` em 724). O Status caiu de 1.902 para ~1.455 px (−24%).
- **(controlador) "Poder A → B" do rascunho na barra presa, não no topo** — a lista não pula sob o dedo no 1º toque.
- **(controlador) Barra presa:** por ~400 ms ao aparecer não pega toque (o 2º toque rápido cai no +N de baixo, não em
  Desfazer/Confirmar); por ~400 ms depois do 1º toque no Confirmar os botões dela não pegam toque (o toque duplo não grava sem
  ler o aviso). Teclado não é afetado; o foco de teclado nunca fica atrás da barra.
- **(controlador) "Genética" no topo da aba Status**, ao lado dos pontos; o custo "·N" fica embaixo do valor, na mesma linha do grid.
- **(controlador) Estábulo: linha de 3 linhas de texto** (nome / raridade + estrelas / tipo + Poder), ~96 px (a spec dizia ~88);
  selo "Ativa" como plaquinha na borda de cima; a ordem nunca muda.
- **(controlador) `history.scrollRestoration = 'manual'` no jogo todo** — o Voltar devolve o foco e a rolagem à linha do cavalo;
  um reload abre no topo, como o boot já fazia.
- **(controlador) Ficha:** retrato grande na escala 6 (as abas cabem com 97 px de folga); "+N" no canto de baixo à direita (em
  cima cobria a cabeça); "Tornar ativa" some na ativa (o texto "Esta já é a montaria ativa." saiu) e fica dourado nas outras;
  trocar de aba fecha o campo de renomear e a confirmação de liberar, como o rascunho; rótulos "Sexo:", "Cruzas restantes: N",
  "Pais:".
- **(controlador) Pais reconhecidos pelo `uid`** ("(fora do estábulo)" com uid nulo ou fora do estábulo, mesmo com nome igual ao
  de um cavalo presente).
- **(controlador) Motivo no toque:** `aria-disabled` nos 7 botões das telas da 3b; região viva `#motivo-vivo` fora da tela para o
  leitor anunciar; Liberar e Tornar ativa recusam já no clique.
- **(controlador) Ordinal com ".sr º" em todo o jogo, menos na faixa de eventos da corrida** (o .sr ali causava rolagem lateral; o
  anúncio do jogador já vai pelo `#anuncio`) — rever na 3c.
- **(controlador) Pendências para a onda final / depois:** nome acessível da linha do Estábulo sem o "+N"; contorno da plaquinha
  "Ativa" nas cores forçadas; Corcel na linha "Sexo:" e "+N" do retrato grande sem contexto para o leitor de tela.

## 2026-11-15 — Visuais 2, parte 3b: Estábulo e montaria no celular (decisões do Vinicius)
Spec em `docs/superpowers/specs/2026-11-15-estabulo-montaria-celular-design.md` (aprovada por ele).
- **Aba Status em linha única com +1/+5/+10** — um toque soma, como hoje; a aba cai de 1.940 para até 1.200 px a 360 px.
- **Estábulo em lista de linhas; "Tornar ativa" só na ficha** — cerca de 6 cavalos por tela; tocar na linha abre a ficha.
- **Ficha com retrato grande e uma 3ª aba "Ficha"** (ações, porte, marcas, cruzas, pais) — o cavalo em destaque e as abas
  na primeira tela.
- Do controlador, na revisão da spec: meta do Status 1.200 px (não 1.100: a cabeça com o retrato grande se repete); se
  retrato e abas brigarem, as abas vencem; barra do Confirmar = a `.barra-acao` sticky de hoje; o motivo de botão
  indisponível aparece abaixo do grupo dele, um por vez; pais reconhecidos pelo `uid`.

## 2026-11-14 — Visuais 2, parte 3 (interface): divisão e 3a (controlador, sob delegação)
O Vinicius pediu "Decida sozinho a divisão e pode começar". Spec em `docs/superpowers/specs/2026-11-14-interface-acabamento-design.md`.
- **Parte 3 em três: 3a acabamento, 3b estábulo e montaria no celular, 3c tela da corrida** — o acabamento define as peças
  que as outras usam; a 3b mexe nas telas que o 1b reescreveu (as mais compridas); a corrida é a mais independente.
  "Celular" vira regra das três (spec 3a §7), e a 3b é a que corta rolagem.
- **Acabamento em camadas: linhas por sombra do CSS e peças pequenas de pixel (rebites, pregos, veio, ⓘ) por cima** —
  num teste descartável, molduras inteiras por `border-image` mostraram linhas nas emendas na densidade 2,625 (comum em
  Android), mesmo com bordas em múltiplos de 8 px; as camadas ficaram nítidas. Um kit do PixelLab gastaria créditos e
  teria o mesmo problema das emendas.
- **Peças de pixel feitas à mão em mapas de texto, com as cores dos tokens do `game.css`** — sem IA, sem custo, e a paleta
  não diverge.
- **Fontes dentro do jogo (subconjunto latino, OFL), com o Google Fonts de reserva** — o app Android sem rede cairia na
  fonte do sistema.
- **Press Start 2P só em 8, 16 ou 24 px** — 12 regras usavam 11–12 px (e 5 outras o teste achou a mais) e borravam a
  fonte. Destino: foram para **16 px** `.status .valor` (já estava), `.poder b`, o saldo do cabeçalho (`.app-topo .ouro` e
  `.pedras`), `.montaria-cabeca .titulo small`, `.montaria .cavalo-nome small` e `.nota-genetica`; foram para a **Jersey 10**
  (`--t-s`, `--t-m` ou o tamanho em volta) `.nivel`, `.build-topo .pontos-livres`, `.build-nome`, `.build-mais`,
  `.inicial .contador`, `.badge-ativa`, `.tag-voce`, `.levelup b`, `.status dt`, `.selo-nivel`, `.pontos-livres--selo`,
  `.raia--mini` e `.ajuda`. Regra de escolha: número ou letra curta fica em 16 px; frase, rótulo ou selo que quebraria ou
  cobriria o retrato vai para a Jersey.
- **Folha da interface publicada para o Vinicius depois da Tarefa 3, e não antes** — publicada com as telas já mudadas
  (na branch `claude/visuais-2`) e republicada depois da Tarefa 5, sem esperar resposta. Antes da T3 a folha mostraria o
  visual antigo, e a branch ainda não está na `main`. Links: folha https://claude.ai/artifact/YF8h6twHtSK6SRpvnC2UoR
  (versão 3, a final) e build de teste https://claude.ai/artifact/Jx3fxnrdzCEGiQGjqV7rch (versão 9, a final). O gosto é dele; se ele quiser
  outro rumo, a execução para.
- **Trabalho na `claude/visuais-2`, avançada até a `main`** — é a branch da frente visual que ele pediu em 2026-11-12.
- **Decisões da execução da 3a (controlador, sob delegação):**
  - **`.chip` sem `clip-path`** — o ⓘ dentro do chip tem alvo de 44 px, maior que o chip; o corte recortaria o alvo de toque (desvio da spec §4.10). O chip fica só com o contorno e o bisel por sombra.
  - **O botão apertado desce 2 px também com movimento reduzido** (saiu o `mov-reduzido` do apertado) — como pede a spec §7: é feedback de toque, não animação.
  - **Mapa do ⓘ redesenhado** — o da Tarefa 1 lia como "H" em 14 px.
  - **Barra de abas com uma coluna por aba** — antes eram 5 colunas fixas para 4 abas (a Loja está suspensa), e com as abas em botão a 5ª aparecia como um buraco.
  - **A velocidade escolhida da corrida (ouro) segue a mesma receita do botão ouro** — apertada desce 2 px e a sombra encolhe; desabilitada fica com o bisel escuro também no topo (o seletor dela vencia `.btn:active` e `.btn:disabled`; corrigido na Tarefa 5, com checagem no `ui-test`).
  - **`.montaria--ativa` no lugar de `.caixa--destaque`** (spec §4.2) — a classe já marca o lugar e evita mexer no markup.
  - **A folha da interface não simula o modo de cores forçadas** — simular repetiria as regras do `@media`; o `ui-test` emula o modo de verdade (`forcedColors`).
  - **Retrato em linha anda 4px para a direita (revisão final):** a moldura de madeira do retrato avança 6px e encostava no rebite do canto (4–10px) no cartão da Montaria ativa e na cabeça da Montaria em tela larga; `.cavalo-cabeca > .retrato` ganhou `margin: 0 -4px 0 4px` (o texto fica onde estava, altura igual) e em tela estreita (coluna) volta a `0`. Correr segue em 834px (limite 834).
  - **Ponto de aviso da aba Correr** a `top: 2px` (ficava no bisel claro). **Teste de altura** ganhou Correr (802, medida na `main` 7fe5124) e Skills da ativa (1145): limite 1,04 vezes cada.
  - **Os estados de demonstração da folha (`.foco-demo`, `.apertado-demo`) entram como seletores extras** nas mesmas regras de `:focus-visible` e `:active`, sem regra copiada.

## 2026-11-14 — Integração dos blocos 1 e 1b na `main` (decisão do Vinicius)
- **A `claude/cavalos-v3` entrou na `main` antes do teste no artefato** — escolha do Vinicius depois da revisão final
  limpa e do `check.sh` OK; o plano era jogar antes. Os pontos de calibração do 1b (spec §15, lista no `ESTADO.md`)
  continuam abertos e viram ajustes por cima da `main`. A `claude/visuais-2` já estava contida e também sai da lista.

## 2026-11-13 — Decisões delegadas pelo Vinicius ("Prossiga, decida sozinho o melhor para o jogo")
- **Spec do bloco 1b (crescimento livre) aprovada como está** — é o próximo passo do roteiro (antes de integrar o bloco 1
  na `main` e antes da parte 3 da Visuais 2, que mexe nas mesmas telas). Ficam valendo as escolhas da spec que estavam
  para a revisão dele: skill de tipo que multiplica os dois status do tipo; Loja e Equipamento escondidos com as peças
  guardadas; Pedra Negra do pódio parada; a ativa não redistribui com páreo aberto; Rédea nova só pela gaveta DEV até os
  ginásios; aviso único da migração; +5/+10 somam exatamente N ou ficam desabilitados.
- **A equilibrada continua a build mais forte (spec 1b §15)** — mudar a regra (custo que para de subir, bônus por
  concentrar) fica para depois de o Vinicius jogar; o bot e o "Distribuir sugerido" são a equilibrada com leve
  inclinação no tipo.
- **O jóquei do jogador continua o mesmo ao "Recomeçar com outro inicial"** — é a identidade do jogador (escolha do
  Perfil), como a opção de animações; entra junto com o bloco 1b, que já mexe no `game.js`.
- **Ícones: selo de liga só onde a liga já aparece; medalhão de raridade nas peças fica para quando o equipamento voltar**
  — com o 1b o equipamento fica suspenso e as telas de peças somem.
- **Parte 2c (animações) espera a confirmação de créditos do Vinicius** — o `CLAUDE.md` exige confirmação explícita para
  geração paga; o 1b não gasta nada.
- **Execução do 1b (controlador, sob delegação; decisões de design; o detalhe está no ledger e na spec):**
  - **Os grupos +1/+5/+10 e o "Distribuir sugerido" somem quando nenhum ponto cabe** (nível 1, ou o que sobra não paga o próximo
    ponto de nenhum status); ficam desabilitados, com o motivo, só quando algum N cabe e outro não — entre um nível e outro o
    estado "tudo cinza" seria o normal, e 18 rótulos "indisponível" atrapalham o leitor de tela. Spec §11 emendada.
  - **O selo do Estábulo mostra o orçamento de pontos** ("sobram X", o mesmo número do topo da aba Status) enquanto algum ponto
    cabe; antes contava pontos de status, número que divergia do topo.
  - **A sala aberta migrada para a v6 mantém seed, mapa, nomes, ordem e sedas, mas os bots podem mudar de nível** — a spec manda
    recalcular o Poder da sala pela regra do retrato (R16); acontece uma vez, só para quem migra com páreo aberto.
  - **A skill de tipo mostra dois números quando os ganhos dos dois status diferem** (por exemplo Velocidade +12, Aceleração +9).
  - **Sala e "Distribuir sugerido" não re-sorteiam nada:** o teste do bloco build continua conferindo os rivais da sala, por ser regra do `CLAUDE.md` §8.
  - **O texto do custo diz "sobe a cada 10 pontos no mesmo status"**, tirado do `costStep` do código (o wiki-test confere), e não "cada ponto custa mais que o anterior".

## 2026-11-13 — Portes (parte 2b): revisão final, decisões do Vinicius
Correções em `prototype/src/sprites.js` (`corBrilho`) e `prototype/tools/moldes-test.mjs` (`formaComAceitos`); specs da 2a (§3, §5) e da 2b (§4, §6) emendadas. A escala dos retratos, também decidida aqui, está na seção abaixo.
- **O brilho das raridades foi corrigido na 2b: a cor se ajusta ao contraste com a crina — decisão do Vinicius** — a cor clareada fixa sumia em 14 combinações do catálogo (a pior, Mágico na crina laranja do Tição, 0,005 de luminância). O brilho é um reflexo claro: a clareada de 35% fica sempre que já muda a luminância da crina em 0,05 no alfa de pico; só onde não muda, vale a clareada ou a escurecida, a de maior diferença, indo até 65% se nenhuma chega a 0,05. As 60 combinações do catálogo ficam ≥ 0,05 (a menor, Lendário na crina da Faísca, 0,052, na clareada): 46 seguem na clareada como na 2a, 13 passam à escurecida e o Mítico no Mandacaru, à clareada de 45%. O matiz continua o da raridade e o rastro do Mítico segue na clareada. (A 1ª versão desta correção usava sempre a de maior diferença, e 46 das 60 viravam faixa escura; ajustada no mesmo dia: o pedido era consertar onde o brilho sumia, não escurecer o que já aparecia.)
- **Meias que se juntam ou se partem (5 de 24 retratos/parados) e a zona da cara que pulsa no galope (5 moldes) ficam para a 2c — decisão do Vinicius** — a 2c refaz as animações de todos os portes; até lá seguem medidas no `moldes-test` (`PENDENTES_2A`), sem afrouxar regra.
- **Aceitos pelo Vinicius: o retrato do robusto-folhas com 3 pernas e as 5 frestas de 1 px entre cauda e anca no parado do robusto-ondas** — escolha dele na revisão final, com o valor medido fixado em `ACEITOS_NA_FOLHA`; as frestas estavam escondidas atrás do "fora da paleta" aceito na folha (o teste da forma só olhava o 1º defeito) e agora o teste revalida com o defeito aceito neutralizado.

## 2026-11-13 — Portes (parte 2b): decisões da execução
Detalhes das gerações em `docs/memoria/assets.md`; spec em `docs/superpowers/specs/2026-11-13-cavalos-portes-design.md`.
- **Mestres aprovados na folha com o esguio parado e o robusto aceitos como estão** — o esguio parado (seed 3101) mostra 2 pernas e o robusto guiado reprova em proporção e forma, mas ambos leem bem na folha; refazer gastaria mais sem ganho visível.
- **Robusto gerado guiado pelo mestre padrão** — pedido sozinho, o robusto saiu quase igual ao padrão (proporções contra o padrão de 0,965 a 1,075 nas tentativas escolhidas das duas rodadas sem guia, seeds 3103 e 4103); partir do padrão aprovado separa o corpo. O robusto aceito é o guiado pelo padrão (refação 2), que pela medida automática saiu 1,056 (altura) e 0,817 (espessura) contra o padrão, reprovado, e foi aceito na folha.
- **Teto do lote subiu de 90 para 130 e depois 170, por decisão do Vinicius** — a refação dos mestres, o piloto e as 7 versões restantes passaram do previsto; cada subida foi confirmada antes de gastar. **Total: 155 gerações.**
- **Versões de padrão e robusto partem do mestre (`init_image`); as do esguio saem sem guia** — no piloto o esguio com guia não manteve o corpo do mestre (focinho 10 a 13 px fora), então o esguio perde a garantia de "mesmo corpo" entre elementos.
- **A classificação das cores foi corrigida offline, sem gastar, em duas rodadas** — seda que pintava o corpo no galope; crina e jóquei do robusto (cores naturais no cru, achadas pela forma); capacete separado por contorno vira seda; canela e focinho do robusto classificados como crina voltam à pelagem-sombra e ao detalhe.
- **A escala dos retratos sai do molde mais alto dos 12 e todos os portes descem juntos — decisão do Vinicius (2026-11-13, na revisão final)** — os 3 portes ficam proporcionais no cartão em qualquer zoom; decidir o passo por molde deixava o robusto (o retrato mais alto) menor que o padrão, e tolerar mais corte cortaria a cabeça do robusto (14% em k = 4). Com zoom de 125% (k = 4), todos ficam um passo menores que antes da 2b, o padrão também; a spec §4 (que pedia o padrão do tamanho de hoje) foi emendada.

## 2026-11-13 — Portes: classificação das cores corrigida sem gastar (tarefa 6a)
Código em `prototype/tools/moldes-lib.mjs` (`corrigirGrupo`, com o diagnóstico nos comentários) e `--manter-escolhas` no `pixellab-portes.mjs`; crus e escolhas de antes no commit 8037a97.
- **A sombra roxa escura da pelagem (314–330°, muito saturada) volta à pelagem quando encosta mais nela do que no jóquei, decidida por cor no grupo de quadros** — a faixa magenta é da sombra da seda; numa pelagem carmim ou castanho-arroxeada ela pintava o corpo com a cor da seda no galope (padrao-ondas, robusto-ondas, robusto-folhas).
- **Cru de cores naturais (grupo sem nenhum pixel da família crina): crina e cauda achadas pela forma (manchas escuras grossas presas no alto do cavalo) e seda que caiu na família da pelagem devolvida ao jóquei** — o robusto guiado pelo padrão com força 35 saiu com cores naturais (crina preta, às vezes da cor do contorno) e as versões herdaram pelo init_image; só cor não separa.
- **`--reprocessar --manter-escolhas`: reprocessa sem trocar o desenho já visto na folha** — com a classificação nova, outras seeds passaram a passar (esguio-folhas, robusto-chamas e robusto-ondas trocariam de parado); a etapa grava a seed que seria escolhida (`mantida`), para o Vinicius decidir.
- **A regra "laranja (25–38°) conta como fora da paleta, máx. 2%" não mudou** — é o que ainda reprova a forma do padrao-ondas e de parte dos robustos (sombra laranja da seda e da manta no cru); mudar é decisão de desenho.

## 2026-11-13 — Visuais 2, parte 2b (portes): desenho
Conversa com o Vinicius. Spec em `docs/superpowers/specs/2026-11-13-cavalos-portes-design.md`, aguardando a revisão dele.
- **O porte é um gene herdado, como as marcas (só aparência)** — escolha do Vinicius; dá mais variedade e não amarra a cara do cavalo ao balanceamento (a outra opção era o porte sair da genética de status).
- **Três portes inspirados em raças brasileiras: esguio, padrão e robusto, iguais nos três elementos** — dito pelo Vinicius; o cruzamento mistura elementos, então o gene precisa valer em qualquer um.
- **O padrão também é gerado de novo (9 desenhos novos, os de hoje saem)** — escolha do Vinicius; os três portes saem com a mesma receita, todos com as 4 pernas separadas (fecha o limite das meias) e cada elemento com a sua crina no galope.
- **Um corpo-mestre por porte, com as versões de Fogo, Água e Grama partindo dele** — escolha do Vinicius; garante o mesmo corpo do porte em qualquer elemento e barateia as refações.
- **Galope: ≥ 2 pernas em todo quadro** (sai o "≥ 3 em todo quadro e 4 em pelo menos 5 dos 9"; retrato e parado seguem com 4) — na vista de lado as pernas se cruzam no galope; os galopes dos mestres parecem bons e reprovavam só por isso; decidido pelo Vinicius na folha dos mestres.

## 2026-11-13 — Visuais 2, parte 2a pronta (marcas, jóquei e raridade)
Regra em `docs/GDD.md` §6; números no wiki (seção "Marcas e jóquei").
- **As zonas de cara e pernas são calculadas pelas regras de `prototype/src/marcas.js` (cara: raio de 0,19 × largura útil a partir do focinho, cortado em `nose.y + 1`; pernas: componentes 4-conexas partidas no vão entre cascos)** — as regras da spec original falhavam nos moldes reais: na cara, a zona derivava no galope e pegava o pescoço; nas pernas, os grupos de colunas juntavam pernas vizinhas.
- **O brilho da crina usa a cor da raridade clareada (a mesma do rastro do Mítico)** — o verde do Mágico sumia na crina verde dos cavalos de Grama (Capim, Mandacaru); a luminância do brilho sobre a crina passou de 0,034–0,041 para 0,061–0,064. (Substituída na 2b: a cor passou a se ajustar ao contraste com a crina.)
- **O limite das 3 e 4 meias (pernas encostadas contam como uma, 2 a 4 pernas por quadro) fica aceito até os moldes da 2b** — não mexer no código das pernas agora; os moldes novos separam as 4 pernas e ganham teste de contagem de meias.
- **Os 15 cavalos do catálogo têm marcas fixas, e o rival da sala usa as do modelo dele** — o mesmo cavalo tem a mesma cara em qualquer corrida; só o jóquei do rival varia, pela seed da sala.
- **Cavalo sem marcas válidas (save antigo, alugado) vale pelas do modelo do catálogo, ou pelas calculadas do identificador** — nunca muda de aparência entre sessões e o save não precisa de versão nova.
- **A raridade é um efeito por cima do cavalo (brilho na crina, faíscas, rastro), não pintura no molde** — não multiplica os moldes recoloridos e liga e desliga com movimento reduzido.
- **A ficha e o Haras mostram "Marcas: …" (só o que existe, ou "Marcas: nenhuma")** — o jogador escolhe reprodutores sabendo o que o potro pode herdar.

## 2026-11-12 — Visuais 2, parte 2 (cavalos): divisão e desenho da 2a
Spec da 2a em `docs/superpowers/specs/2026-11-12-cavalos-marcas-design.md`.
- **Cavalos em três subpartes: 2a em código (marcas, jóquei, raridade), 2b portes no PixelLab, 2c animações** — o que é grátis primeiro; as animações saem uma vez só, para todos os portes.
- **Cada porte novo traz a sua crina e cauda** — crina separada do porte multiplicaria as gerações.
- **Jóquei é do jogador, escolha livre no Perfil, vale para todos os cavalos; bots sorteiam pela seed da sala** — identidade do jogador; a cor da seda continua mostrando a raia.
- **Marcas em três genes (cara, patas, corpo), herdados de um dos pais pela seed, 10% de mutação; só aparência** — muitas combinações com regra simples.
- **Raridade em escada (Mágico brilho na crina → Mítico com rastro), sem usar o contorno da skill** — o contorno já significa skill ativa.
- **Marcas por zonas calculadas no molde, não por máscaras à mão nem pelo PixelLab** — sem créditos e funciona sozinho para os portes da 2b.

## 2026-11-12 — Visuais 2: ícones, cavalos e interface (branch `claude/visuais-2`)
Conversa com o Vinicius. Spec da parte 1 em `docs/superpowers/specs/2026-11-12-icones-design.md`.
- **Três partes, cada uma com spec, plano e execução: ícones, cavalos, interface** — o pedido inteiro era grande demais para uma spec; os ícones são os mais baratos e independentes.
- **Interface por último, depois do bloco 1b implementado** — mexe nas mesmas telas (Status, Skills) que o 1b muda.
- **Branch criada da `claude/cavalos-v3`** — a frente visual entra depois do bloco 1; da `main`, daria conflito no `game.js` e no `fx.js`.
- **Cavalos novos para variedade entre cavalos, raridade visível e animações novas** — escolha do Vinicius; os retratos maiores ficaram de fora.
- **58 ícones com a mesma receita dos 16 de hoje; folha aprovada pelo Vinicius antes de entrar nas telas; teto de 100 gerações da cota** — a receita já foi testada e combina com o que existe.
- **Cada ginásio tem o foco num elemento (Fogo, Água, Grama); as insígnias seguem esse foco** — dito pelo Vinicius; vale para o desenho dos ginásios.
- **Refação dos ícones começa pela descrição (cor por extenso), não pela seed** — o PixelLab ignorava a cor do tema.
- **Estrela vazia em cinza-claro (#a9b5ae), não cinza-escuro** — sumia no painel.

## 2026-11-12 — crescimento livre: rodadas 2 e 3 da calibração (a revisar na spec)
O Vinicius pediu os quatro ajustes sugeridos depois da rodada 1 ("Pode incluir os quatro"). Números e
motivos na spec `docs/superpowers/specs/2026-11-12-crescimento-livre-design.md`.
- **Seis status valendo como foco** — na rodada 1, Aceleração e Garra rendiam pouco (A1 8,6 p.p.) e as builds inclinadas nelas ficavam em 37–49%.
- **Pontos por nível crescentes (2 → 6), com o mesmo total no 50** — com a taxa fixa, dez níveis no topo davam só +16 de status e o M3 40→50 tinha 2 p.p. de folga.
- **Sorte só de nascimento; 2º dado = (Sorte − 40)/40** — ponto na Sorte não valia nada (A1 0,1 p.p.).
- **Corridas mais curtas por uma escala de tempo inteira (×1,067)** — subir só a velocidade base desmontava os iniciais.
- **Skill de tipo multiplica os dois status do tipo** (decisão da calibração, a confirmar) — com efeito próprio, investir no tipo rendia menos e a build "forte no tipo" não passava de 43%.
- **Bot × 1,2 no tipo, não × 1,3** (decisão da calibração) — com 1,3 o M6 do Raro 50 reprovava.
- **Custo continua subindo a cada 10 pontos (rodada 3, pedida pelo Vinicius, testou 12 e 15)** — inclinar perde ~5% dos pontos com qualquer degrau; degrau maior afiou a corrida e piorou o domínio da equilibrada.
- **Equilibrada fica como a build mais forte; metas apertadas = pior caso de 4 seeds + ~1 p.p.** (M6 até 62/64/67%, inclinadas ≥ 45%) — tirar o domínio pede mudar a regra (custo que para de subir ou retorno por concentrar); fica para depois do teste no artefato.

## 2026-11-12 — crescimento livre e ginásios (desenho aprovado; a implementar)
Conversa com o Vinicius; regras em `docs/GDD.md` §8.5 e §8.6. A calibração e a spec vêm depois.
- **Crescimento 100% por pontos (abordagem A)** — liberdade de build; também acaba com o ponto que perdia o efeito quando o crescimento automático alcançava o teto.
- **Custo por faixa: +1 a cada 10 pontos num status, no lugar do limite de 34%** — sonda: sem regra, "tudo em Velocidade" vencia 86%; com "até 10 custa 1, depois sempre 2" ainda vencia 63%; com o custo subindo sempre, cinco builds ficaram entre 47% e 62%.
- **Escala até 150, sem teto por raridade** — o custo crescente já impede chegar ao máximo; com 200 as barras ficariam com dois terços vazios.
- **Raridade define nascimento e pontos por nível; estrelas multiplicam os pontos com valores menores** — se multiplicassem todo o crescimento com 1 / 1,2 / 1,5, três estrelas venceriam quase sempre.
- **Redistribuição: a primeira de cada cavalo é grátis; depois, Rédea nova, ganha jogando ou por Gemas e nunca por Ouro** — vendida pelos dois, a Gema substituiria Ouro (regra do `CLAUDE.md` §8).
- **Equipamento sem status por enquanto, escondido, peças guardadas** — tira uma variável do balanço enquanto o crescimento muda; validar depois, talvez como cosmético.
- **Ginásios: 2 básicos de dificuldade comum na Expedição primeiro; os online (Fogo, Água, Grama e o trono) são extras do bloco 7** — conteúdo offline para o teste fechado.
- **Insígnias com bônus de conta pequenos (% de Ouro, % de XP, % de skill nova)** — não mexem na corrida, então o Poder e o PVP ficam limpos.

## 2026-11-11 — cavalos v3, bloco 1 (status, tipo e pista; implementado)
Spec: `docs/superpowers/specs/2026-11-10-cavalos-v3-status-e-tipo-design.md`. As seis primeiras saíram da calibração por simulação e diferem do que foi dito na conversa (o Vinicius pode vetar).
- **R16: a sala aberta guarda o retrato dos pontos (`pending.alloc`, como já guarda o do equipamento) e o Poder da sala nunca fica abaixo do Poder com que a ativa corre** — tirar peça, distribuir pontos e recarregar subia o Poder da sala e refazia os rivais (re-sorteio de graça); o piso também desfaz o retrato rebaixado à mão. Sala aberta antes disso usa os pontos atuais uma vez.
- **Tabela de raridade nova: nasce de 40–56 (Comum) a 60–76 (Mítico), tetos de 80 a 100** — com os números antigos uma raridade acima vencia de 89% a 96% e não sobrava espaço para a build; agora vence cerca de 84%.
- **Equipamento com cerca de metade dos valores e +0,5 por melhoria** — a distância entre raridades caiu de 8 para 5 pontos; o conjunto Raro +10 continua valendo pouco mais de um degrau.
- **Estrelas valem 1 / 1,2 / 1,5** (na conversa, 1 / 1,25 / 1,5) — recomendação da calibração; com eles três estrelas vencem uma em 71–73% e duas vencem uma em 59–61%.
- **No máximo 34% dos pontos livres num mesmo status** — sem limite, "tudo em Velocidade" ou "tudo em Força" vencia até 72% dos duelos.
- **As três skills de tipo não rendem o mesmo; a meta é o equilíbrio dos tipos (M9)** — Força vale tanto quanto Velocidade; com rendimentos iguais a Grama vencia 20,5% e a Água 14,2% num campo de seis.
- **Pistas sem extremos entram no bloco 1, não no 2** — as metas dos iniciais só fecham com a regra nova de pista.
- **Os bots do jogo usam a genética do catálogo; genética sorteada só nos cavalos sintéticos das medições** — a spec dizia as duas coisas (§2 × §7).
- **Estrelas fora da faixa são presas a 1–3; ausente ou não numérico vale 2** — save adulterado ou antigo nunca quebra a conta.
- **Molde fixo da pista depois de 60 sorteios falhos: reta 15%, curva 30%, reta 10%, subida 30%, reta 15%** — respeita a regra de nenhum tipo passar de metade.
- **O bot para no teto ao encher o status do tipo; ligas 0 / 810 / 910 / 1.010 / 1.110 / 1.220** — ponto acima do teto não rende; o inicial de nível 1 começa na Bronze.
- **Metas 3 e 3c rebaseadas (65–85% e 75–93%)** — a Velocidade pesa menos de propósito, então o especialista vence mais na pista dele; em pista sorteada quem vigia é a M6.
- **Durações aceitas: curta 88–104 s, longa 116–138 s** — em volta dos 96 e 127 s da calibração.
- **No `--quick`, M6, M9, P1, S1 e A1 são só informação; contam como meta no `balance.js` completo** — o `check.sh` fica rápido; mudança de número pede o completo.
- **Sala aberta na migração v4 → v5 sobrevive com a mesma seed e a entrada reservada, mas a pista e os rivais são refeitos pelas regras novas** — o save v4 não guarda a pista; acontece uma vez por save.
- **Montaria cujo modelo saiu do catálogo (Pangaré) fica no save, sem modelo e com a própria paleta; o Neutro converte por `hash2(seedBase, nº do uid) % 3`, em qualquer versão de save** — ninguém perde cavalo, e a conversão não usa a RNG do jogo.
- **Saves v1 e v2 recriam o inicial pelo catálogo novo (Comum ★★)** — esses saves não têm o que migrar.
- **O ícone do Neutro virou o das skills gerais (`el-geral.png`)** — reaproveita a arte, sem geração nova.
- **Na vaga da skill de tipo, a força aparece como "Intensidade ×N"** — "Força" já é o nome de um status.
- **Com páreo aberto, distribuir pontos no cavalo ativo só vale se o Poder não passar do que a sala viu** — a mesma regra das peças: não dá para abrir a sala fraco e ficar forte.

## 2026-11-10 — redesenho dos cavalos e da economia (desenho aprovado, a construir em blocos)
Resumo completo no `docs/GDD.md` §8. Tudo decidido em conversa com o Vinicius, parte por parte.
- **Crescimento híbrido:** automático pela genética e um ponto livre por nível para a build — mantém o forte do cavalo visível e dá escolha ao jogador; só com pontos livres todos iriam para Velocidade.
- **Genética visível (C a S por status) no lugar do "potencial" escondido** — o jogador precisa ver por que um cavalo é melhor que outro.
- **Estrelas multiplicam os pontos livres e sobem com item raro de treino** — é o "cavalo bem cuidado"; um cavalo de uma estrela deixa de ser fraco para sempre.
- **Iniciais passam a Comuns, com o mesmo total de pontos** — a escada fica mais longa e a diferença entre eles vem só do tipo.
- **Skill de tipo para todo cavalo, em vaga própria, sempre ativa no terço da pista que é do tipo** — medição de 6.000 corridas: a Brasa vencia 67% das pistas curtas e 11% das longas, e a skill dela rendia 4,5 pontos contra 8 das outras; ligar a skill a um momento que toda pista tem tira a sorte do terreno.
- **Sai o bônus fixo do tipo (+8) e sai o Neutro, por enquanto** — +8 de Força rendia mais que +8 de Estamina; o Neutro vencia metade do justo.
- **Skill que atrapalha rival fica fora** — o valor dela depende de quantos rivais há e de que tipo, e cada skill nova reabriria o balanço; rever depois do teste fechado.
- **Pistas sem extremos e preparação com relógio de 12 segundos** (ideia do Vinicius, para parecer partida online): trocar de cavalo e de ferradura com um toque, com Poder até o da sala.
- **A Gema compra tempo, espaço, conveniência e aparência; nunca poder nem Ouro** — o Vinicius precisa de receita na loja, e a regra "Gemas nunca viram Ouro" fica de pé.
- **Ouro nunca é vendido por Gemas; mercado entre jogadores só em Ouro, com servidor** — o Vinicius propôs mercado em Gemas com venda de Ouro; como o Ouro é o que se aposta, isso tornaria a ficha de aposta comprável com dinheiro (cassino social, classificação 18 anos, risco pela Lei 14.790/2023 e pelo precedente Big Fish). Ele escolheu manter a regra.
- **Item de Gema tem resultado garantido; a versão sorteada é a ganha jogando ou por Ouro** — item pago com resultado sorteado é caixa de recompensa.
- **Gemas também caem de graça, em pouca quantidade, por missões.**
- **Cruza de 12 a 24 horas, circuito ocioso que rende mais para cavalos de Poder maior, e aluguel de cavalo** — cada cavalo tem um trabalho por vez; estábulo grande e bem cuidado rende mais.
- **Ração (bônus de XP) no lugar de cansaço** — o mesmo gasto recorrente de Ouro, sem punir quem joga muito.
- **Ordem dos blocos:** status e tipo, pista e preparação, empacotamento, itens e gastos de Ouro, tempo e estábulo ativo, loja de Gemas, online — os dois primeiros mudam o save e a sensação da corrida, então vêm antes dos testadores.

## 2026-11-10 — empacotamento (em pausa: volta como bloco 3)
- **O nome do jogo é "Galope Elemental", agora definitivo** (escolha do Vinicius, depois de avaliar nomes em inglês) — a ficha do Play é traduzida por idioma, então a marca fica em português e a descrição vai no idioma de cada loja; o logotipo e a capa já existem. Identificador previsto para o Play: `com.galopeelemental.game` (não pode mudar depois da primeira publicação).
- **Durante o teste fechado o jogo existe só dentro do aplicativo** (escolha do Vinicius) — os arquivos vão dentro do pacote, funciona sem rede desde a primeira abertura e ninguém joga fora do teste.
- **Ordem das frentes** (trocada no mesmo dia pelo redesenho acima): o empacotamento vira o bloco 3; tutorial e som entram junto dele; expedições depois do teste fechado. A pergunta sobre usar o Capacitor ficou sem resposta.

## 2026-11-10 — pente fino
- **Primeira versão do Play: teste fechado com o jogo offline, lançamento público só com PVP** (escolha do Vinicius) — o teste fechado (12 testadores, 14 dias) é exigido antes da produção e o app pode mudar entre um e outro; assim o retorno de jogadores chega cedo e o jogo só estreia ao público com o pilar do design.
- **O protótipo vira o jogo final** (escolha do Vinicius): a mesma base web, empacotada para Android, com os módulos de regra (`sim.js`, `data.js`, `breed.js`, `gear.js`) indo para o servidor — é o caminho mais curto até o teste fechado e aproveita os testes que já existem; reescrever num motor custaria meses.
- **`claude/pente-fino` integrada na `main`** (aprovado pelo Vinicius), levando junto os visuais, a corrida viva e o wiki.
- **Pacote de balanceamento com medição pareada** (velocidade, curva, subida, 10 skills, gatilho de estamina baixa em 30%, skill de clima ×1,08) — o ganho de uma skill ia de 0,05 a 16,2 p.p. de vitória; ficou entre 4,8 e 11,9.
- **Pesos do Poder refeitos** (Velocidade e Força pesam mais; conjunto de 3 peças vale 3 pontos) — o Poder errava até 10,5 p.p. por montaria; agora no máximo 3,8.
- **Metas novas no `balance.js`** (S1 por skill, A1 por status, P1 e P2 do Poder, Em1 de emoção) — vigiam o que antes ninguém media.
- **Entrada da sala aberta fica reservada e sala aberta nunca é trocada antes de correr** — dava para re-sortear a sala gastando o Ouro, ou trocando um treino por sala valendo.
- **Gasto só vale se a gravação der certo** — com o armazenamento cheio, recarregar desfazia a corrida já vista.
- **`jogo.html` de produção sem modo DEV, sem gancho de teste e sem o CSS deles; o build falha se sobrar** — `?dev=1` ligava Ouro infinito no jogo do jogador.
- **Pedra Negra do pódio sorteada por lugar; prêmios com porcentagens inteiras** (4 corredores a 100: 252 + 108) — os lugares saíam amarrados e o ponto flutuante errava 1 de Ouro.
- **Resultado da corrida leva `simVersion` e `tuningHash`** — um servidor poderá auditar corridas antigas depois de um rebalanceamento.
- **Desenho da corrida com hachura, serras e texto guardados prontos, escala de trabalho menor em tela densa e laço parado fora da corrida** — as subidas triplicavam o custo do quadro; o desenho ficou idêntico pixel a pixel.
- **Nada de minificador feito à mão no build** — tirar comentário por expressão regular quebra código em silêncio; fica para o empacotador da tecnologia final.
- **Seed secreta, validação das entradas e seeds por domínio ficam para o servidor** (`docs/cronograma.md`) — no cliente o save é editável de qualquer jeito.
- **Peça Rara e Lendária do mesmo conjunto seguem com o mesmo nome** — é decisão do GDD §7, não erro.
- **149 arquivos sem uso apagados e documentos encurtados; o checklist de lançamento virou `docs/cronograma.md`** — pedido do Vinicius ("não deixe informações demais"). O `comparativo.html` fica enquanto houver arte de molde pendente.
- **Ainda não é hora de publicar no Play** — faltam tecnologia final, empacotamento, documentos legais, conta e teste fechado.

## 2026-11-09 — corrida viva, modo DEV e wiki
- **Wiki gerado do código** (`docs/wiki.md`, `prototype/dist/wiki.html`) — uma chave nova sem tradução quebra o build, para o wiki nunca mentir.
- **Build de teste `jogo-dev.html` liga o modo DEV sozinho** — o artefato do claude.ai não repassa `?dev=1`.
- **Modo DEV com save separado (`galope-elemental:dev`)** — testar sem tocar no save real; Ouro infinito só em memória.
- **Única mudança do DEV na simulação: `config.dev.skillsAlways`** — o determinismo da corrida real não muda.
- **Skills visíveis na pista** (balão preso à raia, contorno na cor do elemento) — dá para ver quem ativou sem ler o rodapé.
- **Dado da Sorte na pista** (um dado por cavalo, o maior brilha, "↻" em quem desempatou) — a faixa ordena por desempate e depois pelo número.
- **Natureza só visual** (vento pela seed, folhas, respingos, calor e poeira por piso) — o vento não entra na regra.
- **Opção "Animações" no Perfil** — respeita o sistema sem deixar a chuva parada.
- **Curvas vizinhas viram uma só no desenho** (a simulação continua por bloco) — duas coladas pareciam um ziguezague falso.
- **Efeitos em segundos reais por um fator `escala`** — em x1 a simulação anda ~4× o tempo real.
- **Galope de corrida de ondas, folhas e lisa guiado pelo quadro de chamas** — crina própria por estilo não passou nos critérios e ficou pendente.
- **O ui-test serve `prototype/dist/` por http local** — em `file://` o localStorage às vezes sumia e o `check.sh` oscilava.

## 2026-11-08 — menu de abas e visuais
- **Menu de abas antes das expedições e dos visuais** (escolha do Vinicius) — a rolagem única não comportava as telas novas.
- **5 abas (Estábulo, Correr, Expedição, Haras, Loja) e Perfil no cabeçalho; Equipamento vira sub-aba da Montaria** — uma tela por assunto.
- **A corrida PVP continua automática; a batalha de expedição terá modo automático e manual** (escolha do Vinicius).
- **Cavalos com moldes do PixelLab recoloridos no jogo** — arte melhor sem gerar um sprite por cavalo.
- **Cores naturais e classificação local, sem paleta forçada** — com `color_image` o PixelLab pintava tudo num tom só.
- **Escala inteira única para todos os estilos** — pixels nítidos e cavalos do mesmo tamanho.
- **Ícones do PixelLab; logotipo e capa do Canva** — marca sem custo avulso.
- **Script de geração com dry-run por padrão e `--teto`** — cota só com confirmação.
- **Bônus de 4 peças do conjunto: ×1,10 → ×1,07** — a skill de clima volta a valer mais que o conjunto.
- **Branches já mescladas não podem ser apagadas pela sessão** (o proxy bloqueia) — fica para o Vinicius no GitHub.

## 2026-11-06 — núcleo v2, cruzamento e equipamentos
- **Redesign em 6 subprojetos** (núcleo → cavalos e cruzamento → equipamentos → expedições → montarias → economia) — a ordem segue as dependências.
- **7 atributos (entram Manobra e Sorte) e 5 raridades** — cada trecho do mapa tem um atributo dono; a raridade define teto, vagas e chance de skill.
- **Tática e "Disposição do dia" removidas** — corrida = status + terreno + RNG; a única sorte é o Dado da Sorte, visível.
- **Elementos agem só pelo clima** (Fogo > Grama > Água > Fogo) — uma regra em vez de três tabelas.
- **Mapa aleatório em blocos, sem pistas fixas** (ideia do Vinicius) — nenhum tipo de montaria fica sem pista.
- **Skills aprendidas por nível** (8% por nível até lotar as vagas) — dá valor ao nível e ao cruzamento.
- **Pacotes de montaria só com moeda ganha jogando; Gemas só para cosméticos e passe** — a Lei 15.211/2025 veda caixa de recompensa paga em jogo de acesso provável por menores, e pacote pago também furaria "Gemas nunca viram Ouro".
- **Grau (★ a ★★★) dentro da raridade** — variação de qualidade sem criar uma 6ª raridade.
- **Status do potro sorteados na faixa do grau, não herdados** (pedido do Vinicius); as chances saturam no nível 30 e a égua pesa 60%.
- **Mítico fora do cruzamento** (só por despertar, depois das expedições).
- **Haras com reprodutores de aluguel e Troca; estábulo com vagas limitadas** — seguram a inflação de cavalos.
- **5 slots de equipamento com status dono; conjuntos por clima com bônus de 3, 4 e 5 peças** — cria a escolha antes da corrida.
- **Melhoria +0 a +10 com queda a partir de +6** (o Vinicius pediu chances menores); sorteio só pela seed.
- **Loja com Ouro; Pedra Negra só no pódio de corrida valendo; Lendário fora da loja até as expedições.**
- **Trava parcial com páreo aberto** — dá para trocar de conjunto pela previsão do clima, não para abrir a sala fraco e equipar forte.
- **Save migrado a cada versão em vez de chave nova** — não perder o Ouro do jogador.
- **`game.js` não será dividido agora** — o que sobrevive para a tecnologia final são os módulos puros (`sim.js`, `breed.js`, `gear.js`, `data.js`).
- **Testes unitários no `check.sh` e snapshot dos 3 potros de exemplo** — qualquer chamada de RNG a mais derruba o teste.

## 2026-11-05 — regras de trabalho
- **Uma conversa principal e uma branch por frente** — a principal integra na `main` e escolhe modelo e esforço por tarefa.
- **Design em `docs/GDD.md`; `CLAUDE.md` enxuto; memória versionada em `docs/memoria/`** — sessões na nuvem rodam em contêiner descartável.
- **`prototype/dist/` versionado** — abre o jogo sem rodar o build.
- **Protótipo sem dependências** (Playwright já instalado para os testes) — nada para instalar.
- **Não reorganizar `prototype/` antes de escolher a tecnologia final.**
- **Prêmios nunca crescentes por colocação; sem Ouro para a entrada, a sala vira treino** — correções do primeiro pente fino.
- **Pilares do GDD §2 aprovados** — corrida automática por seed, duas moedas (Gemas nunca viram Ouro), PVP de 4 a 8 com pote, ligas por Poder.
- **Nome do projeto "MMORPG Horse"; título do jogo "Galope Elemental"** (provisório até 2026-11-10, quando virou definitivo).
- **2026-11-13 · Explicações curtas ("ⓘ") em `GameData.HELP`; `STATS[k].desc` passa a ser o mesmo texto · o jogo e o wiki mostram uma frase só por conceito; no toque o texto abre embaixo do rótulo (`aria-expanded`, `role="note"`), sem re-renderizar a tela.**
- **2026-11-23 · A interface em HTML passa da Galmuri para a Nunito (SemiBold no texto, ExtraBold nos títulos), com os painéis no tom azul da Resurrect 64 · o Vinicius achou a Galmuri com cara de "coisa antiga" e escolheu "Nunito + azul" entre 5 variantes; a Galmuri continua no canvas da corrida (atlas de glifos), onde o pixel 1:1 importa.**
- **2026-11-23 · O ícone de Força passa a 16×16 (redesenhado da versão Pro de 24) · os 7 status no mesmo tamanho; o braço de 24 desalinhava a linha.**
- **2026-11-23 · Cenas das abas num painel com a moldura das caixas; fundo da página em pontilhado discreto (eram tábuas) · a cena solta parecia deslocada do fundo, e as tábuas no azul pareciam azulejo; escolha do Vinicius numa prévia com 3 fundos.**
- **2026-11-23 · Câmera da corrida de 4 a 12 px/m, enquadrando o jogador e os rivais a até 45 m, com a escala e o deslocamento suaves; o cenário rola pelo que a câmera andou (sem salto no zoom) · a 12 px/m fixos os cavalos saíam logo da tela e a disputa sumia. Só apresentação: a simulação não muda.**
- **2026-11-23 · A seta de quem está fora da tela volta a mostrar os metros até o jogador ("+12 m"/"–8 m") · a etapa 2.4 tirou de propósito (guia: "sem metros"), mas sem eles não dava para saber quão longe estava a disputa; pedido do Vinicius.**
- **2026-11-23 · O nome de autor nos créditos fica "Vinicius" · confirmado pelo Vinicius; era o último pendente dos créditos antes de publicar.**

## 2026-11-24 · animação ambiente, etapa 0 (integração visual P1)
- 2026-11-24 · Pelagem em 4 tons calculada na recoloração (`Sprites.sombreiaPelagem`, índices 16–19), sem mudar o formato dos moldes (o plano previa cinza × 17) · os 4 tons saem de sombreado por código de qualquer jeito; evita regerar e re-testar os 12 PNGs.
- 2026-11-24 · LUT de clima por degrau de rampa (`Luz.lutCondicao`), no lugar da mistura com tinta + cor mais próxima · a antiga fundia metade dos tons (nublado 64 → 32 cores, névoa → 22); a nova funde 5 e 14 dentro das rampas.
- 2026-11-24 · Figuras (cavalos) numa LUT mais branda que a do fundo (chuva −1 em vez de −2; névoa não muda) · em −2 o cavalo some na pista escura; a figura fica à frente e ainda escurece junto.
- 2026-11-24 · Rampa oliva com `#313638` entre o contorno e `#4c3e24` · o castanho da Grama tinha a sombra na cor do contorno (3 tons); ganha o 4º.
- 2026-11-24 · Leitura por valor pelo degrau do piso das raias (−1, 0, +1) escolhido por tabela, sem clarear na escada sol → nublado → chuva · é o remédio do guia que serve a todas as pelagens de uma vez; um degrau único para todos os climas piorava o sol na grama.
- 2026-11-24 · Casco sem patinar só na gaveta DEV ("galope casado"); a cadência natural continua · casar exige ~36 q/s (a reprodução é ~2× comprimida); muda o visual do galope, então é decisão do Vinicius.
- 2026-11-24 · Poeira e pousos medidos dos moldes na carga (`passadaDe`), não gravados no JSON · mesmo resultado, sem regerar os JSONs; testado no fx-test.
- 2026-11-24 · Casco: opção C (meio-termo) como padrão do jogo; natural, meio e casada na gaveta DEV · escolha do Vinicius ("Prossiga", pela coordenação).
- 2026-11-24 · Pré-assado por estado quantizado da peça (Deforma.preassado), não por quadros de tempo com vento fixo · quadros por tempo matariam a rajada que atravessa a tela e só os coqueiros passariam de 2 MB; por estado, cada peça segue o seu vento, com teto de memória.
- 2026-11-24 · O motor (ambiente.js) entra no build do jogo só quando o jogo o usar (etapas 2–3) · evita ~60 KB sem uso no jogo.html.
- 2026-11-24 · Olho dos moldes gravado por ferramenta própria (moldes-olho.mjs) sobre os JSONs de hoje · o --reprocessar dos portes precisa dos mestres crus (fora do repositório); o gerador já grava o olho nos próximos.
- 2026-11-24 · Idle do jogo liga por opts.anima ('cena' com os gestos do PixelLab) só nas cenas grandes (Estábulo, desafio, largada) · o retrato pequeno não comporta a cabeça do comer, e os cards ficam leves.

- 2026-11-24 · Etapa 5 antes da 4 · a coordenação mandou adiantar as regiões na corrida enquanto a spec do mapa espera o Vinicius.
- 2026-11-24 · Região viva por região e clima, com as máscaras tiradas das cores do sol e a deformação lendo a camada já na paleta do clima · as mesmas cores da camada parada, sem trocar paleta a cada passo; o que é comum aos climas (geometria dos coqueiros, degraus do mar, rotor) fica guardado uma vez.
- 2026-11-24 · Montagem aos poucos (um passo por tarefa, na contagem da largada); até ficar pronta, a pista usa as camadas paradas · montar tudo na largada custava 170–250 ms num quadro só.
- 2026-11-24 · O mar do Litoral na corrida repete a cada 8 s (48 passos guardados) e os coqueiros usam estados mais grossos (8 fases) · cortou o custo do Litoral de 0,38 para 0,27 ms por quadro; o corte das ondas a cada 8 s coincide com a volta da crista.
- 2026-11-24 · Cenário das corridas na gaveta DEV (persistente, como a cadência) · para o Vinicius ver as 5 regiões e os testes medirem cada uma; só desenho, não entra na sala.
- 2026-11-24 · Mapas das trilhas: a cena desenha direto no buffer do mapa (sem cópia), refaz a imagem num tique de 8 q/s e a correnteza do rio é de riscos esparsos, não o rio inteiro em ciclo de cor · o ciclo no rio todo ficava artificial e custava acima do teto; assim água 0,105, fogo 0,113 e grama 0,286 ms por quadro (teto 0,35).
- 2026-11-24 · A cena do mapa recebe a imagem e a máscara do caminho de quem chama (`{ imagem, caminho }`) · o mapa é da frente 2; com a máscara, peixe, brasas e fumaça nunca nascem em cima da trilha.
- 2026-11-24 · Junção do mapa dos ginásios no ramo da animação: a cena do desafio é a do `mapa.js` (a arena antiga da Fornalha animada sai do motor) e os cavalos dela respiram pelo idle, não pelo balanço de 1 px da figura inteira · pedido da coordenação; o idle das vistas (respiração, piscar, orelha, crina, cauda) já existia e o balanço somado a ele dobrava o movimento.
- 2026-11-24 · Bloco `fluxo-capturas-ginasio` na fase em série do `ui-test-paralelo` (régua de 1,2 ms mantida) · mede ms por quadro com `performance.now()`; na fila paralela passava da régua por carga (até a cena sem idle deu 1,07 com 4 processos), e a regra do próprio executor é rodar sozinho bloco de tempo medido que falha em paralelo.

## 2026-11-25 — O que trazer do branch esquecido `claude/nifty-newton-e8u133` (decisão do Vinicius: "Faça os dois, com a tabela de economia junto")
- **Não trazer:** Garra v2 e skills niveladas (refeitas na frente skills-ranks, com a Garra de força variável escolhida
  por ele), ginásios em sequência (a spec do mapa mantém as três trilhas abertas), mapa da Expedição antigo, arte dele e
  figura do treinador na cena (substituídos pelo mapa-múndi vivo e pela cena com as vistas Meshy).
- **Trazer, refeito sobre a `main`:** (1) estreia mais leve + salas mais justas na aba Correr, com a tabela de economia
  do Ouro junto — medido na `main` (sintético, 3000 salas): o inicial vence 6,5% (justo 17,6%) com rivais de 91,5–111,5%;
  com 93,5–104,5%, 13,2%. Chat `Salas justas + tabela de economia` (Opus alto, `claude/salas-economia`), que para na
  spec para aprovação antes de mudar regra. (2) Fluidez das trocas de tela: `fluidez.mjs` + desenho adiado fora da tela.
  Chat `Fluidez das trocas de tela` (Fable 5.2 alto, `claude/fluidez`).
- **Ideias de retenção que estavam só nesse branch (nada aprovado):** objetivo do dia e da semana; liga semanal em
  grupos de 30 que zera toda semana; "Hall dos cavalos" de maior Poder como vitrine; torneio da semana; missões do dia;
  linhagem; álbum; limite diário só como bônus dos primeiros pódios, nunca cortando o pote. Rank entre jogadores reais
  depende do servidor. Pergunta que ficou sem resposta: como é o dia do jogador (uma sentada de 10–15 min, várias
  visitas de 2 min ou sem limite).
## 2026-11-25 · fluidez das trocas de tela (ramo `claude/fluidez`)
- 2026-11-25 · A fluidez do ramo antigo (`claude/nifty-newton-e8u133`) foi reimplementada, não trazida por merge · o mapa antigo (as `<img>` reaproveitadas, o fundo da cena pintado uma vez) não existe mais; da ideia ficaram a ferramenta (`fluidez.mjs`), o bloco `fluidez` do `ui-test` e o desenho adiado dos retratos.
- 2026-11-25 · O cache dos moldes recoloridos só é limpo ao entrar e ao sair da corrida (era a cada troca de tela) · repintar todos os cavalos a cada troca era a maior parte do tempo dela; os caches têm teto em bytes e o registro do idle passou a tirar só o animador mais antigo (teto de 16).
- 2026-11-25 · O que cada tela monta uma vez (imagens, cena de cada aba, mapa-múndi, trilhas, arenas, idle dos cavalos do Haras) é montado adiantado, um passo por vez, em tempo ocioso depois da carga ("aquecimento") · caía inteiro no 1º toque (0,1 a 0,5 s no celular simples). Só nos menus; nunca na corrida, na sala, nos duelos ou no meio da viagem. Quem toca antes do passo monta na hora, como antes.
- 2026-11-25 · O quadro do instante 0 da cena das abas, do mapa-múndi e das trilhas fica guardado e é só copiado no 1º desenho da tela · o 1º desenho sempre pediu o instante 0 (e o laço segue do relógio depois); a imagem é a mesma de antes, fora as partículas (fumaça, brasas), que no quadro guardado ficam como estavam quando ele foi feito.
- 2026-11-25 · Mapa-múndi, trilha e cena de desafio em canvas na resolução de arte, ampliados pelo CSS (`image-rendering: pixelated`) · eles só copiam um buffer de arte inteiro; a cópia ampliada (256 × 384 → ~1000 × 1500) a cada quadro era metade do custo. Capturas iguais pixel a pixel em 4 densidades. A cena das abas NÃO: o cavalo dela (efeito de raridade, sombra) não sai igual desenhado a 1× e ampliado.
- 2026-11-25 · Os estados do idle das cenas são pintados em fatias de 4 por tarefa depois do 1º desenho (eram até 64 de uma vez, dentro dele) · segurava a troca de tela do Haras e da cena de desafio.
- 2026-11-25 · A medição de fluidez usa um "save de quem já joga" (8 montarias) e espera o aquecimento acabar; `--sem-aquecer` mede o toque logo depois da carga · o save DEV novo tem um cavalo só e escondia o custo dos retratos; a viagem ao ginásio é medida pelo pior intervalo entre quadros da animação, não pelo 2º quadro.
- 2026-11-25 · Bloco `fluidez` no `check.sh` (pela fase em série do `ui-test-paralelo`), com teto por troca perto de 2× o medido · ~1 min a mais na verificação; pega a volta de qualquer um dos custos de antes (que eram de 2 a 9 vezes maiores).
- 2026-11-26 · T4 (D7): CI no GitHub Actions em Linux (`.github/workflows/check.yml`), em cada envio para a main e em cada PR, com o `check.sh` e, num job à parte, o `balance.js` completo; o CI também falha se `prototype/dist` ou `docs/wiki.md` não estiverem commitados em dia · pedido do Vinicius ("Push na main e PR"); o Playwright vem do `prototype/tools/package.json` (1.64.1), o mesmo da máquina local.
- 2026-11-27 · No CI, as réguas de custo por quadro do `ui-test` (mapa-múndi e cena de desafio, 1,2 ms) valem em dobro (`UI_REGUA_FATOR=2` no workflow); aqui continuam 1,2 ms · na 1ª execução o mapa-múndi custou 1,213 ms no GitHub (aqui ~0,4 ms): a máquina de lá é ~3× mais lenta e roda 4 blocos juntos; o resto do `check.sh` (84 blocos, fluidez incluída) e o balanço completo passaram (escolha do Vinicius: "Folga só no CI").
- 2026-11-27 · T5 (PER-1): antes de gravar por cima um save migrado ou um de que o `sanitize` tirou cavalo ou peça, o texto original vai para `SAVE_KEY + ':pre-v<N>'` (uma cópia por versão, a mais recente; o jogo nunca a lê) e o Estábulo avisa uma vez o que ficou de fora · pedido do Vinicius ("Pode implementar"); o formato do save não muda.
- 2026-11-27 · T6 (PER-2): sem armazenamento (`STORAGE_OK` falso), um aviso de perda fica à vista no topo das telas com casca e na escolha do 1º cavalo, sem botão de fechar; não aparece nas telas cheias (corrida, desafio, resultado) · pedido do Vinicius ("Pode implementar"); parágrafo e não faixa fixa, para não reposicionar cabeçalho e abas.
- 2026-11-27 · T8/T9 (grupo C, só texto): GDD alinhado ao código (Google Play + Steam; pilar sem equipamento no PVP e com a preparação; pote por tamanho do campo; MMR marcado como online; Loja e aba Peças com "só AFK"; bloco "Cavalos selvagens — em breve") e memória/comentários em dia · pedido do Vinicius ("Pode fazer"); nenhuma regra ou número do jogo muda.
- 2026-11-27 · T10 (COR-5): o evento `skill` do RaceSim traz o `skillId` (vaga e tipo) e o balão (`fx.js`) acha a skill por ele; a busca pelo texto fica só para eventos sem o id · pedido do Vinicius ("Pode fazer", grupo D); resultado das corridas igual, `RaceSim.VERSION` e `tuningHash` mantidos (o evento só ganhou um campo), hashes de referência do `sim-test` regerados.
- 2026-11-27 · T11 (COR-1, COR-6): com a sala aberta, a dica "Clima ruim para o seu elemento" acrescenta "ou troque abaixo para um cavalo seu de outro elemento (Poder até N)" quando há cavalo não penalizado pelo clima que cabe no Poder da sala; o valor do VENTO no HUD passa à cor apagada (`texto2`) e a descrição da pista diz "Vento (só cenário)" · pedido do Vinicius ("Pode fazer", grupo D); nenhuma regra muda.
- 2026-11-27 · T12 (INF-6): referência do determinismo em `prototype/tools/corrida-referencia.json`, conferida pelo `corrida-referencia.mjs --check` no `check.sh` (48 corridas com 4–8 corredores, os 4 climas, as 15 skills, Dados e fôlego/statMul, e os 15 desafios de ginásio; hash do resultado inteiro, no Node e no Chromium) · pedido do Vinicius ("Pode fazer", grupo D); regravar só de propósito, quando o motor ou um número de regra muda (como a `sala-referencia.json`).
- 2026-11-27 · T13 (CAV-1): na ficha, pai e mãe que ainda estão no estábulo aparecem com o nome atual e o `#n` (como na lista do Estábulo); fora do estábulo, o nome gravado no nascimento com "(fora do estábulo)" · pedido do Vinicius ("Pode fazer"); o save e o formato dos pais não mudam.
- 2026-11-27 · T14 (grupo F): a liquidação do fim da corrida (Ouro do treino e do PVP com a insígnia de Fogo, XP com a de Água, skill do nível com a de Grama, Pergaminho e Selo do pódio, estatísticas, fim do páreo, vaga AFK do ativo) e o XP saem do `game.js` para o módulo puro `prototype/src/conta.js`; a tabela do Ouro do treino vai para `ECONOMY.trainingGold` · pedido do Vinicius ("Fechar a Fase 1 antes", "Pode fazer"); nada muda: 400 liquidações gravadas com o jogo de antes batem no jogo e no Node (`conta-referencia.mjs --check`, no `check.sh`).
- 2026-11-27 · T16 (grupo F): o saneamento e a migração do save (`sanitize`, `sanitizeMount`, `sanitizeGear`, `validSkills`) e o save novo (`newState`) saem do `game.js` para o módulo puro `prototype/src/save.js` (`Save.sanear` devolve o save e o descarte; `Save.novo`). O relógio, a seed sorteada de um save novo e o modo DEV entram pelo `ctx`; a leitura e a gravação no armazenamento, a cópia :pre-v<N>, o aviso de descarte e o bloqueio de save mais novo ficam no `game.js`. Motivo: o save vai para o servidor com as outras regras. Prova: 1.424 saves (`save-referencia.json`, gravada com o jogo de antes) iguais no jogo e no Node, no `check.sh`. O descarte de um save que não é objeto continua o do saneamento anterior, como antes (o jogo só o lê com state).
- 2026-11-27 · T7 (grupo B, PER-3): o progresso pode ser exportado e restaurado em texto (o código do progresso: `GALOPE1.` + o save em base64 + uma soma de conferência), no Perfil e na escolha do 1º cavalo; restaurar passa pela checagem de versão mais nova e pelo mesmo `sanitize`, mostra um resumo, pede confirmação e guarda o progresso de antes em `:antes-importar`. Decisão A do Vinicius: restaurar um código antigo "volta no tempo" (recupera a entrada de uma corrida perdida); aceito enquanto o jogo é offline, porque editar o armazenamento já permite o mesmo. No online, o progresso mora no servidor e a importação sai ou vira uma migração única da conta. Spec: `docs/superpowers/specs/2026-11-27-t7-exportar-importar.md`.
- 2026-11-29 · D11 (DES-1): o tamanho do `jogo.html` (2,6 MB) e o `prototype/dist/` no git ficam como estão até o empacotamento do Play. Motivo: o T17 mediu, num Android comum, a 1ª tela em 0,8 s (com cache) e a corrida a 59,4 q/s; o tamanho não atrasa a abertura, e o `dist/` no git pesa no repositório, não no jogo. Com o T17, a Fase 1 está concluída.
- 2026-11-30 · V2 (HUD da corrida): versão A, escolhida pelo Vinicius entre 4 versões fotografadas no jogo real (hoje, A essencial grande, B coluna, C minimapa baixo). Lugar e estamina numa placa só com friso de ouro, da largura do minimapa logo embaixo (30% da tela, 64–120 px de arte); clima, piso, relógio e velocidade numa placa pequena à direita; o vento (só cenário) como ícone, sem placa. O layout compacto fica como estava. No cabeçalho, só o ícone e o nome do clima ("Clima: " para o leitor de tela), com 2 linhas até 480 px. Motivo: o essencial (lugar e fôlego) com mais peso e o que não muda nada com menos; o clima cortava a 360 px.
- 2026-11-30 · V3 (balões, Dado e placas): abordagem B (arranjo das caixas da pista com memória do quadro anterior) e, numa prévia do jogo real, a plaquinha B (dados extras na fonte 3×5, na cor do texto, depois do traço; a caixa do vencedor inclui o halo e as faíscas) e as placas D (CURVA na cerca a cada 80 m, eram 40; nenhuma placa de curva com o topo sob o HUD). Motivo: legibilidade sem tirar informação (a C, só "+N", escondia os dados) e menos placas repetidas; os eventos e as durações não mudam.
- 2026-11-30 · V4 (clima legível): abordagem A + C, pela folha antes|depois do jogo real. A: poeira mais escura que o piso, reta da areia branca no minimapa, pingos e névoa da frente por baixo das etiquetas. C: o degrau de leitura do piso passa a mirar o chão claro (L* >= 67, degraus 0/+1/+2 depois da LUT do clima), porque os moldes têm contorno, sombra e jóquei escuros e o critério antigo (diferença contra a pelagem-base) não previa o que se vê. Efeito aceito: a terra fica laranja-clara no sol e no nublado e quase branca na névoa; a pista não escurece com o clima (só o céu e o cenário). Chuva na grama e na terra fica abaixo da meta (20 e 22 de 25); +3 fecharia, a decidir.
- 2026-12-01 · V5 (vitrine do cavalo): versão A, escolhida pelo Vinicius ("quero ver o cavalo grande e navegar entre eles") numa prévia de 3 versões do jogo real (https://claude.ai/artifact/XQpW8xDoEmbfYdLFD8gfBb). A cena do Estábulo vira a vitrine: cavalo em 3×, setas ◀ ▶ nos cantos de baixo e deslizar, contador sob a placa do título (no canto direito cobria as orelhas), placa com nome/Nv/raridade/estrelas/elemento/Poder, "Ver ficha" e "Tornar ativa" (a ação de sempre, mesmas regras). Navegar só mostra; o cavalo mostrado (`ui.vit`) é só da interface, nunca entra no save, e volta à ativa quando ela muda ou o cavalo sai. Tocar na linha da lista leva o cavalo à vitrine (a ficha passa a ficar a dois toques; padrão da prévia, o Vinicius pode pedir a linha abrindo a ficha direto). Cena de 212–230 px de arte (faixa de chão para as setas não cobrirem o cavalo); limite de altura do Estábulo no ui-test subiu de propósito. Entrada no Estábulo ~6 ms mais lenta (CPU 4×).
- 2026-12-01 · V6 (correção dos moldes, CAV-5): o Vinicius escolheu fazer **os 11 itens grátis** ("Faça os 11 itens grátis do V6"), pela folha de antes e depois dos 32 aceitos do `ACEITOS_NA_FOLHA`, e **não gerar nada** no PixelLab. Por código (`moldes-lib.mjs`, 10 itens): (1) o laranja do cru (25–38°) que termina no jóquei conta como seda, como o magenta já contava, e só o que fica fora do jóquei conta como "fora da paleta" (6 itens; nenhum pixel muda); (2) quadro com jóquei e sem pele ganha a pele do rosto, o cinza pequeno da cabeça (`peleDoRosto`; 3 itens: esguio-folhas parado, robusto-ondas corrida e galope); (3) no quadro com mais de 4 buracos, cada buraco é pintado com o papel dos 4 vizinhos, e a pintura só vale se não sobrar nenhum (`fecharFrestas`; 1 item: os 5 do parado do robusto-ondas). Por escolha de tentativa já paga (1 item): o galope do robusto-ondas passa da seed 3506 para a 3606, que não varia no comprimento do corpo (a 3506 variava 9 px). Motivo: os 11 saem sem custo e sem mudar o corpo de nenhum cavalo (só o rosto do jóquei em 10 PNGs, 5 pixels na anca em 1 e o galope de um molde); os outros 21 (pernas, "mesmo corpo" do esguio, galope do esguio-chamas e do robusto-folhas, proporções do robusto, esguio-lisa da seed 3101) pedem desenho novo, mudam cavalos que os jogadores já têm e as tentativas pagas de 2026-11-13 não passaram: ficam aceitos. A regra das frestas ficou limitada de propósito (só acima de 4, e só se fechar tudo): fechar toda fresta mexeria em outros 9 quadros de 7 moldes aprovados, e um vão aberto de verdade continua reprovando. Efeito colateral medido e registrado no `PENDENTES_2A`: com o galope 3606, as 3 estrelas de 1 px do robusto-ondas somem e a zona da cara dele passa a variar 21 % (o limite é 20 %).
- 2026-12-01 · V6, o gesto "cavar com jóquei" do esguio-folhas entra junto (Vinicius: "Pode incluir o gesto"): os 9 quadros de `idle/esguio-folhas-parado-cavar-s8111-*` foram gerados em 2026-11-24 a partir do parado antigo, sem pele, e o rosto do jóquei ficava cinza (quadro 0) ou vazado (quadros 1 a 8: o PixelLab devolveu o cinza do rosto como transparência) enquanto o gesto tocava antes da largada. Corrigido sem geração, no `--reprocessar` do `arte-animacao-piloto.mjs`: quadro com jóquei que veio sem pele ganha a pele do rosto pelo `peleDoRosto` e pelo `peleNoVaoDoRosto` (o vão de até 4 px fechado dos dois lados por jóquei ou contorno, na cabeça; o vão entre o braço e a crina não conta). Motivo: sem isso, o rosto corrigido no parado sumia durante o gesto. Só esses 9 PNGs de `idle/` mudaram (5 a 7 pixels cada); o quadro 0 fica igual ao parado do molde. O `--reprocessar` do idle passou a reconhecer o cru pelo pedido sem o 1º quadro, porque o molde de partida (o parado do esguio-folhas e do robusto-ondas) foi corrigido por código depois da geração; sem isso os dois gestos sairiam do `escolhas-joquei.json`.
- 2026-12-01 · Arte mais rica, **caminho 1** ("mais riqueza dentro da mesma grade, de graça, só código"): aprovado pelo Vinicius pela folha antes|depois de uma cópia do jogo real, ramo `feat/arte-rica`. Entram: (1) o piso da corrida (grama, terra, areia) num ladrilho de 256 px em 5 tons vizinhos da rampa do chão, com manchas de borda pontilhada, sulcos, pedrinhas, folhas e ondas; (2) a cerquinha de madeira com o varal de bandeirolas atrás da cerca de trás, com as cores da lista de 32 de cada região; (3) o retoque da cena do Estábulo (veio, palha, luz dos lampiões) com máscara por material, feito no build; (4) o cavalo com plano de luz no dorso e de sombra na barriga (`sombreiaPelagem`); (5) o ícone do Ouro com 6 tons. **Fica fora o pontilhado do céu** (a camada de nuvens das regiões é opaca e o cobre). Decisões de implementação: os 5 tons do piso saem do chão que o V4 escolhe para o clima, andando na rampa dele (levar cada tom pela LUT trocava a ordem de valor na grama com chuva), e um tom escuro com L* < 35 não é usado; a mancha escura nunca fecha (até 40% dos pixels), para a pior janela do tamanho do corpo do cavalo ficar a menos de 6 de L* do chão; os planos do cavalo só nas massas (coluna de pelagem ≥ 6 px), senão comiam a base nas patas; o retoque do Estábulo só reusa cores da cena (35 cores antes e depois) e roda no build, não no jogo. Motivo do cuidado com a largada: na prévia o 1º quadro subiu 110 a 140 ms com a CPU 4× mais lenta; agora o desenho do ladrilho é feito em fatias na tela "Largar!" e cada clima só troca 5 cores (medido com a CPU 4×: o ladrilho de um clima custava 22 ms na `main`, no 1º quadro e em cada virada; no ramo o toque gasta ~1 a 5 ms com o piso e a virada 0,1 ms; engasgo do toque 217 ms contra 233 na `main`, teto 400). Regras novas no `docs/arte/guia.md` §3a; testes no `fx-test`, `moldes-test`, `arte-check` e nos blocos `largada-aquecida` e `clima-camadas`.
- 2026-12-02 · Arte mais rica, revisão independente do ramo `feat/arte-rica` (o que mudou em relação à linha de cima): (1) **o piso não tem mais mancha escura** — as manchas escuras levavam a pior janela do tamanho do corpo do cavalo a L* 63 com o chão em 68 (e a 50 na chuva), e o teste aceitava "a menos de 6 do chão", que passava por construção; agora as manchas são só claras, o escuro fica em detalhes de 1 px que só entram quando o chão não tem 2 tons mais claros, e o teste exige a janela clara (L* ≥ 67) sempre que o chão é claro e no máximo 12% de tons escuros por janela (8% se o tom for uma cor de pelagem); o piso passa a ter de 3 a 5 tons conforme o piso e o clima, não "5 tons"; (2) o detalhe escuro fica 2 degraus abaixo do chão, nunca 1, que é a cor da **sombra projetada** do cavalo (a elipse sumia sobre a mancha); (3) a divisória das raias era a cor das manchas claras: agora é a 1ª candidata que não é nenhum tom do piso (`Sprites.corDaDivisoria`); (4) o plano de luz do cavalo acendia pelagem sob contornos de dentro (linha da coxa, da espádua): agora a borda é a da silhueta (contorno e depois o vazio) e a coluna precisa de 5 px de pelagem-base seguida — com jóquei, sela e crina o plano ficou pequeno (de 15 a 40 px no retrato), e é isso mesmo; (5) Estábulo: o halo tinha um buraco na caixa do lampião (agora a luz entra ali sem mudar o conjunto de pixels que tremulam) e a "sombra entre as luzes" escurecia metade da palha (agora só uma faixa rala a meio caminho); o retoque saiu do `ambiente.js` para `prototype/tools/retoque-estabulo.js` (não vai no jogo); (6) o desenho do piso entra no aquecimento geral das telas (ginásio, AFK e largada em 2º plano não passam pela tela "Largar!"), a fila da tela "Largar!" faz o piso do clima inicial, depois os cavalos, depois os outros climas, e os ladrilhos têm um mapa próprio (o `tileCache` é esvaziado acima de 60 peças). Motivo: achados da revisão, cada um com teste que falhava antes.
- 2026-12-03 · V7 (pendências do celular): o canvas da corrida fica como está no desktop (2240×1080 em 1280×800 a 2×), decisão do Vinicius ("Deixar como está") pela medição: a cópia ampliada custa 0,6 ms por quadro (5 ms com CPU 4×, perto dos 3,5–4,5 ms dos celulares); trocar pelo canvas do tamanho da arte com `image-rendering: pixelated` tiraria a cópia e ~10 MB, mas mexe em ~8 testes que leem os pixels da pista. A barra de abas passou a crescer com o `--px` (`--abas-alt`), o que muda as capturas oficiais em densidade 2 (a barra de 56 para ~63 px, com o rótulo inteiro).
- 2026-12-06 · **Grade 2**: as corridas do jogo normal (corrida, treino AFK, duelo de ginásio e a corrida solo do DEV) passam a desenhar a pista numa grade 2 degraus mais fina que a da interface, nunca abaixo de 2 pixels do aparelho por pixel de arte (`gradeDaPista`, `GRADE_PISTA = 2` no `game.js`): celular 390×844@3 de 4 para 2 (cavalo de ~163 para ~81 px de CSS), 1920×1080@1 de 3 para 2, 1440×900@2 de 6 para 4, 1280×800@1 fica em 2. Decisão do Vinicius ("Grade 2"), depois de testar as três opções no seletor do DEV · o cavalo do lote 96 (molde 128×96, ~116 px de arte de largura) é sempre 1:1 na grade de arte e ficava grande demais na tela; afastar a câmera não o diminui, a grade mais fina sim, sem perder nitidez. Junto: (1) o HUD e os textos da pista continuam na grade da interface, pintados direto no canvas visível com transformação inteira (multiplicador `k = sInterface / sTela`: 2, 1,5 ou 1), para ficarem do tamanho de sempre; as placas do mundo saem ampliadas `round(k)` vezes na camada da pista; (2) a cena ocupa na tela a mesma altura de antes (raia de 13 a 26 e teto da cena vezes `k`; o que sobra em cima é céu, o cenário não estica); (3) o seletor do DEV fica para comparar: "−2 (padrão do jogo)", "−1" e "Normal (antiga)", e o padrão do DEV e da corrida solo passa a ser −2. Exceção escrita no guia de arte §2 (era "a mesma `s` vale para a tela inteira"). Simulação, regras, resultados e save não mudam.
- 2026-12-06 · **Pelagem híbrida em produção** (ramo `feat/cavalos-96`): a técnica que o Vinicius aprovou pelo protótipo (malhas desenhadas + mapa do corpo pelo esqueleto) passa a desenhar as marcas dos 3 moldes de 96 px. **Só o desenho muda**: os ids de `GameData.MARCAS` (cara, patas, corpo), a herança, o save, a simulação e os resultados são os de antes (`sim-test`, `fx-test`, `moldes-test`, `cavalos96-test` e `mapa-test` com a mesma saída de antes). Como funciona: cada quadro tem um **mapa do corpo** tirado das juntas do esqueleto pedido ao PixelLab (galope e esforço; no parado e no retrato, juntas anotadas à mão em `prototype/tools/pelagem-anotacoes.json`); cada pixel de pelagem ganha a coordenada (U, V) no referencial do tronco (quadril → peito), que não muda quando o cavalo se mexe. O que não depende da pelagem vem pronto do build: `node prototype/tools/pelagem-dados.mjs` grava `prototype/assets/pixellab/novos96/pelagem.json` (juntas por quadro, pose de repouso e o rótulo de perna de cada pixel de canela e casco; 78 quadros, 67 KB), e a `arte-embutida.mjs` o embute no molde. Sem geração e sem custo.
- 2026-12-06 · Pelagem híbrida, **as quatro decisões do Vinicius**: (1) **perna de lá** — o calçado da perna de longe fica `TOM_LONGE = 2` degraus abaixo do de perto (acinzentado); o valor é configurável (1 ou 2, `Sprites.pernaDeLa`) e a corrida solo do DEV tem o seletor "Perna de lá: 2 degraus (padrão) / 1 degrau" para comparar (o valor entra na chave do cache e volta a 2 ao sair da corrida solo). (2) **Calçados** (`marcas.patas`, mesmos ids): 0 nenhum · 1 dois traseiros baixos · 2 quatro baixos · 3 dois traseiros altos · 4 quatro altos (baixo = a metade de baixo da canela; alto = até pouco acima do jarrete/joelho); o calçado é cortado pela junta da perna, não pelas 3 linhas de baixo. (3) **"malhado" vira pampa** (tobiano): 3 desenhos de malhas (A = o decalque das malhas que o PixelLab gerou; B = manta na garupa + mancha da espádua ao peito; C = malhas pequenas), escolhidos e deformados pela semente do cavalo (deslocamento, escala, borda e ondulação), com borda limpa (sem pixel solto, furo ou ilha); **"pintado" e "ruão" continuam com o desenho de antes**, agora presos ao tronco (não deslizam mais com a sela). (4) **Cara**: estrela e listra como antes, com o branco novo; **"frente" vira a faixa do chanfro** (os pixels da cara junto ao perfil da frente da cabeça) — ficou boa nos 3 portes; se o perfil não for achado num quadro, cai na cara toda, como antes.
- 2026-12-06 · Pelagem híbrida, **cores**: o branco das marcas sai do creme `#f1e9d4` (fora da paleta) para **4 tons da Resurrect 64** (`ffffff`, `c7dcd0`, `9babb2`, `7f708a`), seguindo a luz da pelagem (sombra do molde, borda de baixo/direita da malha, sombra do jóquei e da barriga). **Cascos e focinho** (o papel "detalhe") deixam de ter uma cor só: casco claro (a cor de detalhe do cavalo) só sob calçado — o da perna de lá 1 degrau abaixo —, casco escuro (`625565`) nas outras pernas e focinho escuro (`3e3546`). Vale também para o cavalo sem marca nenhuma (cascos e focinho escuros).
- 2026-12-06 · Pelagem híbrida, **correções à mão** (tabela `correcoes` do `pelagem-anotacoes.json`, por retângulo; o build falha se uma correção não muda nenhum pixel): padrão galope 0 (a "meia suja": a canela de trás de perto saía como de longe) e galope 4; parado e retrato do padrão e retrato do esguio (pernas de longe que o casco encostado juntava às de perto); esguio esforço 5 e retrato (contorno da cauda rotulado como perna). **Espádua da variante A redesenhada**: a borda de trás acompanhava a cilha e no esguio e no robusto parecia um corte reto; agora se afasta da cilha na diagonal da linha 20 da máscara para baixo (muda um pouco também no padrão: a ponta fica mais à frente). **Estados sem esqueleto**: parado e retrato usam juntas anotadas à mão (o ócio e o pódio reaproveitam o dado do parado, com 1 px de folga); as vistas de frente e de costas (cena de desafio) não têm o dado e seguem como antes. **Exceção**: o parado do esguio tem as canelas só de contorno e sem cascos (defeito do molde), e fica sem calçado, como já era.
- 2026-12-06 · Pelagem híbrida, **custo e testes**: a pintura de um quadro (mapa do corpo incluído) custa ~1,3 ms no Node sem cache nenhum (8 pampas × 25 quadros = 200 quadros em ~260 ms); no jogo o mapa do corpo é guardado por molde/quadro e o molde pintado por cavalo/quadro (chave com paleta, marcas, semente e perna de lá), como já era. No navegador (Chromium, celular 390×844 @3), pintar a frio os 200 moldes de uma largada de 8 cavalos (8 × 24 quadros de galope e esforço + o parado) leva 174–255 ms, contra 123–128 ms do desenho de antes (+0,25 a +0,6 ms por molde; com a CPU 4× mais lenta, 760–1.094 ms contra 565–577); esse custo cai no aquecimento da tela "Largar!" e fica no cache. Largando sem esperar o aquecimento, nos 90 primeiros quadros o pior quadro foi de 10,9 ms (antes 10,3) e, com a CPU 4× mais lenta, 49,8 ms (antes 38,5), com a mesma mediana (1,7 e 8,3 ms). O `jogo.html` cresce ~104 KB (2,49 → 2,59 MB). `ui-test-paralelo` antes e depois: 86 blocos ok e os mesmos 11 que já falhavam no ramo, com as mesmas mensagens. Teste novo `node prototype/tools/pelagem-test.mjs` (14 testes, ~3 s; entra no `check.sh` junto do `moldes-test`): dado em dia com o build; desvio das malhas em relação ao tronco nos 24 quadros de galope e esforço dos 3 portes ≤ 1,5 px no desenho aprovado (semente 0: padrão 0,86, esguio 0,58, robusto 0,46 px) e ≤ 2 px nas outras sementes (a malha pequena da variante C, meio escondida sob o jóquei, chega a 1,97 px); 0 trocas de perna; 0 pixels soltos, furos ou ilhas; todas as cores na Resurrect 64 (3 pelagens × marcas × sol/chuva/noite × perna de lá 1 e 2).
- 2026-12-07 · **Manta (appaloosa) no lugar do pintado** (ramo `feat/cavalos-96`; pedido do Vinicius depois de aprovar o mock das pelagens): o id `pintado` de `marcas.corpo` passa a desenhar a **manta** nos moldes de 96 px, com a mesma técnica híbrida do pampa (máscara canônica na grade 72×56 do tronco, lida pelo mapa do corpo de cada quadro): branco sobre a garupa, pendurado no dorso, nos 4 tons de branco que já existiam (mesma regra de luz e de borda do pampa). Três desenhos em `DESENHOS` (`manta-A`, a do mock aprovado; `manta-B`, maior, vai até o meio do dorso; `manta-C`, pequena, só no alto da garupa); a semente do cavalo escolhe o desenho e o deforma um pouco, e a **semente 0 é sempre a `manta-A` sem deformar**. As **pintas** são da cor da pelagem e **nascem inteiras**: cada uma é um carimbo de forma fixa (`FORMAS_PINTA`, 2 a 6 px; nada em forma de cruz, que lia como símbolo) preso a um ponto da máscara (`MANTAS`); só é desenhada se cabe toda no branco, sem tocar a borda da manta nem outra pinta e sem deixar pixel branco isolado; coberta pelo jóquei ou pela sela, some inteira. Com a semente, 1 em 6 pintas some, as outras podem andar 1 célula e 1 em 4 troca de forma. Bolsos de pelagem com menos de 8 px entre a manta e o contorno são fechados com branco. Por quê: os pontos escuros de 1 px de antes eram ruído preso à tela ("nadavam" no galope) e não liam como pelagem nenhuma. **As variantes B e C são desenho meu** (o mock só define a A): ficam para o Vinicius confirmar ou pedir outro traço.
- 2026-12-07 · **Rosilho no lugar do ruão**: o id `ruao` deixa de espalhar pelos brancos num padrão fixo (xadrez forte) e passa a **trocar a rampa da pelagem**: o corpo (tronco, pescoço, coxas e pernas até o jarrete/joelho) usa 4 tons neutros da Resurrect 64, no mesmo degrau de luz que a pelagem tinha em cada pixel (luz, base, sombra, sombra funda; o contraluz não muda); a cabeça (do focinho à garganta) e as canelas ficam na cor de base. Rampas do mock aprovado: **rosilho** `ab947a` `966c6c` `694f62` `45293f` e **azulego** `9babb2` `7f708a` `625565` `3e3546`. Regra de escolha (`rampaRuao`): pelagem preta/escura (luminância < 0,30) ou fria (azul ≥ vermelho) → azulego; as outras → rosilho; se a base da rampa for igual ou mais escura que a pelagem (pelagens claras), a rampa sobe um degrau (até `c7dcd0`/`ffffff`), para o corpo nunca ficar mais escuro que a cabeça. **Transição suave:** uma faixa de 3 px (`FAIXA_ROSILHO`) em xadrez de 1 px na garganta e acima do jarrete/joelho (`TAU_ROSILHO = 1,35` na perna), dentro do mesmo membro; em nenhum outro lugar há pontilhado. Pedaços de ruão com menos de 8 px encostados na cor de base voltam à base (sem pixel solto). Calçado, cara, casco e focinho vão por cima, iguais aos de um cavalo liso. 4 índices novos na paleta do molde (28 a 31; códigos 10 a 13 da camada). **Fica para o Vinicius confirmar:** o mock só mostra castanho → rosilho e preto → azulego; a regra para as outras pelagens é generalização minha (ex.: baio médio `e6904e` → corpo `ab947a`; baio claro e tordilho `9babb2` → corpo `c7dcd0` com luz branca, quase branco, com a cabeça e as canelas na cor da pelagem; no elenco do jogo, Maré e Garoa são tordilhos ruões e Jequitibá e Iara caem no azulego).
- 2026-12-07 · **Nomes da interface, sem mudar ids nem save**: `GameData.MARCAS`, `marcas.corpo`/`marcas.patas` e o save ficam como estão (`malhado`, `pintado`, `ruao`; patas 0 a 4). Mudam só os nomes à vista: **Pampa**, **Manta** e **Rosilho** (`MARCA_NOMES`, `CORPO_ROT`, wiki) e os calçados, que deixam de ser "N meias": **"Sem calçados", "Calçado baixo traseiro", "Calçado baixo nos quatro", "Calçado alto traseiro", "Calçado alto nos quatro"** (`CALCADO_ROT` no `game.js`: seletor da gaveta DEV, cujo rótulo passa de "Meias" para "Calçados", e linha "Marcas:" da ficha e do Haras, em minúsculas; mesma lista no `wiki.mjs`). A corrida solo do DEV ganhou 3 pelagens de conferência ("Manta + 2 calçados baixos", "Rosilho", "Rosilho + 4 calçados altos"). A camada antiga (`camadaMarcas`, moldes sem dado de pelagem e vistas de frente/costas) não mudou: é reserva.
- 2026-12-07 · Manta e rosilho, **testes e medidas**: `pelagem-test` passa de 14 para **24 testes**. Manta (24 quadros de galope e esforço, semente 0): desvio máximo em relação ao tronco **padrão 0,45 px, esguio 0,24 px, robusto 0,79 px** (meta 1,5; outras sementes até 1,06, meta 2); pinta mais longe do ponto dela 1,46 px (meta 1,5); 7 a 13 pintas à vista por quadro; 0 pixels soltos, furos ou ilhas (9 sementes × 26 quadros × 3 portes); manta só em tronco, coxa e perna. Rosilho: desvio da massa em relação ao tronco **padrão 0,36 px, esguio 0,48 px, robusto 0,84 px**; divisa a 0,00 px da linha das juntas nos 3 portes (meta 1,5; 2,5 no parado e no retrato); cor de base dentro do corpo em até 4,7 % dos pixels (meta 8 %); 0 pixels soltos ou ilhas; o degrau de luz segue o sombreado da pelagem. Manta e rosilho com calçados/cara: os pixels de calçado, casco, cara e focinho são idênticos aos de um cavalo liso com as mesmas marcas (0 troca de perna). Cores 28 a 31 na Resurrect 64. Custo no Node, com o mapa do corpo já guardado (como no jogo): a pintura de um quadro leva ~0,87 ms na manta, igual ao pampa (~0,86), e ~0,62 ms no rosilho (liso com calçados: ~0,53); o custo do pampa não mudou. `jogo.html` +16 KB (2,59 → 2,61 MB). `pelagem.json` não mudou. Sem mudança de simulação, gameplay ou save: sim-test 220/0, fx-test 196/0, moldes-test 255/0, cavalos96-test 26/26 e mapa-test 15/15 com a saída igual byte a byte à de antes; referências de corrida (63), conta (400), save (1.424) e sala (200) conferem; wiki-test ok; `ui-test-paralelo` antes e depois: 86 blocos ok e os mesmos 11 que já falhavam no ramo (itens, ginasio-corrida, escala, ambiente, resultado, portes, acabamento, celular, estabulo-vitrine, fluxo-moldes, fluxo-pequeno), com as mesmas mensagens; o bloco `marcas` passa com os textos novos.
- 2026-12-07 · **Pelagens genéticas, onda 1 ("Mendel leve")** (ramo `feat/cavalos-96`; aprovada pelo Vinicius a partir dos estudos A, genética, e B, desenho; spec `docs/superpowers/specs/2026-12-07-pelagens-geneticas-design.md`): a cor do potro deixa de ser a média das cores dos pais (`hexMix`, que tendia a um marrom fora da paleta) e passa a sair de **genes**. Oito genes de 2 cópias, uma de cada pai: E (extensão), A (agouti), C (creme, dominância incompleta), D (dun, só a cor), G (tordilho), Z (prata), F (crina clara) e M (Encanto: 1 cópia pinta a crina na cor do elemento, 2 pintam o corpo na rampa do elemento); mais o **tom** (claro, médio, escuro), que vem de um dos pais. Frequências do estudo A e mutação de 10% por gene em `GameData.PELAGEM`; regras em `prototype/src/genes.js` (módulo novo, puro, sem DOM e sem sorteio próprio). O que se vê sai dos genes por regra fixa (tordilho > encantada > creme duplo > creme simples > dun > base pelo tom; prata e crina clara por cima), sempre nas cores da Resurrect 64. **Só desenho e coleção: não entra em status, Poder, sala, preço nem corrida.** O tordilho **não** clareia com o level: a fase é fixa pelo tom (escuro = ferro, médio = rodado, claro = claro).
- 2026-12-07 · Pelagens genéticas, **determinismo e save**: os genes saem no **passo 11** do `breed.js`, numa sequência própria (`mulberry32(hash2(seedBase >>> 0, 0x50454C00 + breedCounter))`, sempre 42 chamadas: 5 por gene e 2 do tom). Os passos 1 a 10 não mudam: a chamada de rng do passo 8 (a antiga mistura) continua sendo consumida nas mesmas condições, só o valor deixou de ser usado; a `palette` do potro é agora a **cor de livro** da pelagem (`Genes.paletaDe`). Campo novo e **opcional** `mount.genes`, só nos potros novos, saneado no `save.js` como `marcas` e `porte`, **sem versão nova**. **Cavalo sem `genes` é desenhado pela `palette` para sempre** (save antigo, catálogo, rivais): os genes dele só são lidos na hora de cruzar (`Genes.genesDe`: os do cavalo → os fixos do modelo, por `templateId` ou `id` → a leitura da cor, com o alelo escondido pelo hash da chave → o rebanho pelo hash). Os 15 do catálogo têm genes fixos à mão, coerentes com a cor de hoje, numa **tabela à parte** (`GameData.PELAGEM.catalogo`) e não dentro do modelo: o objeto do modelo é copiado para cada rival e para a sala, e um campo novo nele mudaria as referências de sala e de corrida. Nenhuma referência (corrida 63, conta 400, save 1.424, sala 200) mudou nem foi regravada. No `sim-test`, o retrato dourado do potro foi atualizado (cor de livro e genes) e as duas impressões de 200 e 400 potros passaram a ser tiradas **sem `palette` e sem `genes`**: o `breed.js` do commit 18f80bbe dá o mesmo número com a `palette` apagada (1811489321), o que prova que os passos 1 a 7, 9 e 10 não mudaram.
- 2026-12-07 · Pelagens genéticas, **desenho** (só paleta, crina e pontas; nenhuma máscara nova, nenhuma geração): o cavalo com `genes` é pintado pela **receita** da pelagem (`Genes.receitaDe` → `opts.pelagem` do `drawHorse`): rampa do corpo de 4 tons, cor da crina, **pontas** (o "calçado" na cor das pontas nas 4 pernas, pela mesma junta e pelo mesmo rótulo de perna dos calçados: castanho, baio, gateado e lobuno com pontas pretas; chocolate nos prateados; cinza nos tordilhos, só na canela) e o **rodado** do tordilho médio (carimbos inteiros de 4 a 8 px, 1 degrau acima do tom do corpo e de tom único por carimbo, presos a pontos fixos do tronco numa grade com tremor por semente; nunca 1 px, nunca xadrez). Calçado, cara, pampa, manta e rosilho valem por cima de qualquer cor; o calçado branco que chega a menos de 0,25 do alto das pontas esconde as pontas daquela perna; num rosilho com pontas, a perna inteira da divisa para baixo é ponta (sem faixa de cor de base no meio). **Rosilho:** a faixa de 3 px em xadrez da divisa (garganta e pernas) virou a **franja em dentes** do estudo B (dentes de 2 px de largura e 0 a 3 px de altura, em ordem fixa presa ao osso, limpa de pedaço pequeno): vale para todo rosilho, inclusive os 4 do catálogo (Maré, Garoa, Jequitibá, Iara), que mudam só nessa faixa (11 a 83 px por quadro); os outros 11 do catálogo ficam idênticos, pixel a pixel.
- 2026-12-07 · Pelagens genéticas, **interface**: a ficha da Montaria ("Pelagem: …", antes do porte), as duas linhas dos pais na Calculadora do Haras e a placa da vitrine do Estábulo mostram o **nome** da pelagem (`Genes.nomeDe`): "Castanho zaino", "Alazão de crina clara", "Tordilho rodado", "Encantada clara (água)", "Preto de crina de fogo"… Sem previsão em % e sem tabela de genes. O wiki ganhou a seção "Pelagens (cor)". No modo DEV a corrida solo ganhou o seletor "Pelagem" (22 cores de teste, só no clone), e "Aplicar" na gaveta apaga os genes do cavalo (a cor escolhida à mão vale pela `palette`).
- 2026-12-07 · Pelagens genéticas, **decisões tomadas na implementação, a confirmar com o Vinicius**: (1) a fase do tordilho pelo tom (2 ferro, 1 rodado, 0 claro); (2) o tom do potro é o de um dos pais (50/50), não a média; (3) o tordilho vem antes da encantada (um tordilho `m/m` só mostra a crina do elemento); (4) na leitura da cor de um cavalo antigo o Encanto não tem alelo escondido (crina natural = `N/N`, crina de elemento = `N/m`, corpo de elemento = `m/m`); (5) o rosilho ficou sem os salpicos do protótipo (continua sendo tom, não textura); (6) o nome de um cavalo antigo sai da leitura da cor dele e pode não bater com o olho numa cor misturada pelo `hexMix`; (7) potro de pai sem `palette` também nasce com a cor de livro (antes copiava a do outro pai ou sorteava uma); (8) o nome com crina de elemento é "… de crina de fogo/água/grama".
- 2026-12-07 · Pelagens genéticas, **testes e medidas**: `genes-test.mjs` novo (19 testes, no `check.sh`), `pelagem-antigos.mjs --check` novo (25 cavalos sem genes iguais, pixel a pixel, ao desenho do commit 18f80bbe; no `check.sh`), `pelagem-test` de 24 para **28 testes**. Cruzas exatas: castanho `E/e A/a` × igual = **56,25% castanho · 25% alazão · 18,75% preto**; palomino × palomino = **25% alazão · 50% palomino · 25% cremelo**. Mutação medida em 200.000 potros de pais puros: o alelo novo aparece em 10% × a frequência dele (E 5,03% · A 4,51% · C 0,99% · D 0,61% · G 0,46% · Z 0,39% · F 3,51% · M 1,47%; tom 6,70%); no rebanho, 25,15% dos potros têm algum alelo mutado e em 14,00% a mutação mudou a pelagem. População do rebanho pelas frequências: castanho 37,77% · alazão 15,79% · preto 10,80% · tordilho 9,75% · baio 9,50% · gateado 4,98% · palomino 3,97% · gateado ruivo 2,08% · encantada 2,03% · lobuno 1,54% · prata 0,92% · perlino 0,53% · cremelo 0,22% · creme fumaça 0,13%; crina de elemento em 25,50% e pelagem encantada em 2,25%. 125 nomes e 121 receitas distintas. Desenho: xadrez do rosilho no galope **20,5‰ → padrão 0,9‰, esguio 1,3‰, robusto 0,6‰** (igual ao do mesmo cavalo liso; meta 6‰), 0 pixels soltos na divisa; rodado com 1,8 / 1,3 / 1,2‰ de xadrez, 19 a 36 rodas à vista por quadro, a roda mais longe do ponto dela a 1,55 px, 18.916 rodas conferidas, todas inteiras (os pixels sem vizinho da mesma cor sobem de ~2,7‰ para ~7‰ no rodado: são restos da sombra do corpo entre as rodas, não rodas de 1 px); pontas com no mínimo 82 px por quadro de galope e 0 soltos; num rosilho com pontas, 0 pixels de perna na cor de base. Custo no Node, com o mapa do corpo guardado: ~0,46 ms por quadro pintado no castanho com pontas (liso sem genes: ~0,47), ~0,74 no rodado, ~0,96 no rosilho com pontas; nada disso roda por quadro de tela. `jogo.html` +41 KB (2,61 → 2,65 MB). Sem mudança de simulação, gameplay ou versão do save: sim-test 220/0, fx-test 196/0, moldes-test 255/0, cavalos96-test 26/26, mapa-test 15/15, afk-test 73/0, sala-test 8/0, wiki-test ok (1.090 conferências) e as referências de corrida, conta, save e sala iguais às de antes. `ui-test-paralelo` (97 blocos): 85 ok e os mesmos 11 que já falhavam no ramo (itens, ginasio-corrida, escala, ambiente, resultado, portes, acabamento, celular, estabulo-vitrine, fluxo-moldes, fluxo-pequeno), com as mesmas mensagens; o `largada-aquecida` passou do teto (433 ms contra 400) na rodada em paralelo, com a máquina ocupada por outros testes, e passa sozinho. A linha da pelagem deixa a placa da vitrine ~24 px mais alta no celular (no bloco `itens`, que já falhava pela altura do Estábulo, a medida foi de 1.508 para 1.532 px contra o limite de 1.395).
- 2026-12-07 · **Pelagens, onda 2: leopardo, oveiro, salpico e malacara** (ramo `feat/cavalos-96`; escopo aprovado pelo Vinicius; spec `docs/superpowers/specs/2026-12-07-pelagens-geneticas-design.md` §10). **Feita com o Opus, por falta de cota do Fable; o Fable revisa em 9/12.** Quatro valores novos no FIM das listas de `GameData.MARCAS`: `cara` ganha `malacara`; `corpo` ganha `leopardo`, `oveiro` e `salpico`. Ids antigos no mesmo lugar, save válido sem versão nova. A mutação do corpo passa a sortear por **pesos** (`MARCAS.pesos.corpo`; `Breed.marcaMutada`): liso 40, pampa 14, rosilho 14, manta 12, oveiro 8, salpico 6, leopardo 5; cara e patas seguem uniformes. Tigrado fora. Cavalo sem marcas próprias (`marcasDoId`) só sorteia os valores antigos (`MARCAS.antigas`): nenhum cavalo existente muda. Nomes na interface: **Leopardo, Oveiro, Salpico e Malacara** (`MARCA_NOMES`, `CARA_ROT`, `CORPO_ROT`, wiki); a corrida solo do DEV ganhou as 4 pelagens de conferência. Desenho só com os 4 brancos de sempre e o focinho rosado `fca790` (índice 40): leopardo = corpo branco com pintas inteiras da cor da pelagem, presas ao referencial rígido do tronco; oveiro = 2 malhas horizontais (flanco e pescoço) sem cruzar o dorso, pernas escuras, cara branca; salpico = branco de baixo para cima (pernas, barriga e peito) e cara branca; malacara = a cara inteira branca.
- 2026-12-07 · Onda 2, **determinismo e testes**: os sorteios do passo 9 do `breed.js` não mudaram (2 por gene, mesma sequência); só o valor de uma mutação de cara ou de corpo pode ser outro. As impressões de 400 e 200 potros do `sim-test` **não foram regravadas**: o teste refaz as marcas pela regra da onda 1 (`marcasOnda1`) sobre os mesmos sorteios, confere a regra nova e a impressão antiga bate. Nenhuma referência mudou (corrida 63, conta 400, save 1.424, sala 200; `pelagem-antigos --check` com os 25 cavalos iguais). `pelagem-test` 28 → **38** (desvio de cada pinta do leopardo × tronco na semente 0: padrão 1,15 · esguio 1,07 · robusto 1,10 px; malhas do oveiro 1,17 · 0,71 · 0,52; divisa do salpico 1,23 · 0,47 · 0,95; outras sementes até 1,64; 0 soltos, furos ou ilhas; 0 trocas de perna; xadrez de 0,6 a 2,8‰). `genes-test` 19 → **23** (os pesos exatos numa grade de 99.000 sorteios; em 100.000 potros, o corpo mutado sai liso 40,13% · pampa 14,21% · rosilho 13,43% · manta 12,44% · oveiro 8,75% · salpico 6,00% · leopardo 5,03%). `sim-test` 220/0 (os testes de marcas passaram a contar os pesos e os valores antigos), `wiki-test` confere os nomes e os pesos; fx-test 196/0, moldes-test 255/0, cavalos96-test 26/26, mapa-test 15/15, afk-test 73/0, sala-test 8/0 e arte-check iguais aos de antes. `ui-test-paralelo` (97 blocos): 86 ok e só os 11 que já falhavam no ramo (itens, ginasio-corrida, escala, ambiente, resultado, portes, acabamento, celular, estabulo-vitrine, fluxo-moldes, fluxo-pequeno); o `largada-aquecida` passou. Custo: ~2 ms por quadro pintado nos padrões novos (nada disso roda por quadro de tela). `jogo.html` +26 KB (2,65 → 2,68 MB). **A confirmar com o Vinicius:** a piscada das pintas do leopardo (como as rodas do rodado); a "cabeça branca" do salpico ser a cara da malacara; o tamanho das malhas do oveiro (variantes B e C são desenho meu); as pintas presas ao referencial rígido do tronco.
- 2026-12-07 · **Pintas irregulares + borda suave** (ramo `feat/cavalos-96`; escolha do Vinicius, "Irregulares + borda suave", pela recomendação consolidada das análises A e B). **Feita com o Opus, por falta de cota do Fable; entra na revisão do Fable em 9/12.** (1) `FORMAS_PINTA` (3 a 7 px; 18 formas: 9 desenhos + os espelhos) e `FORMAS_RODA` (5 a 8 px, teto 9; 14 formas: 7 + espelhos) viram bibliotecas desenhadas à mão (`carimboDe`): ovais de cantos cortados, feijão, gota, a dupla; nenhuma enche a caixa, nenhuma é a cruz "+" (eram retângulos cheios). O espelho sai do mesmo sorteio da forma (mais entradas na lista): nenhuma chamada de rng nova. O carimbo passa a ficar centrado no ponto (a origem é o pixel da forma mais perto do centro; antes o ponto prendia o canto de cima à esquerda). Os índices 0–6 guardam o papel das formas de antes (os pontos da manta são postos à mão); 8 pontos das mantas andaram 1 célula para não encostar em outra pinta nem na beira (lista no comentário de `MANTAS`). (2) **Borda suave só no leopardo e na manta** (`bordaSuave`, `BORDA_SUAVE`): 1 tom do branco (um branco mais escuro da Resurrect 64) no pixel branco com 2+ vizinhos em cruz na pinta, nunca o anel inteiro; 2 degraus nas pelagens escuras, 1 nas claras (base com luminância > 0,5: palomino, baio, cremelo), sempre mais claro que a pinta (o cremelo fica sem); sai do `pinta` final do quadro, então entra e sai com ela. O `sprites.js` manda os 4 tons da pelagem (`opc.tons`) — também para o cavalo sem genes (palette). **Substitui a regra do guia §3b "o branco em volta das pintas não escurece".** (3) Rodado: só as formas novas, sem borda suave. (4) Manta: o pós-passe do leopardo (`tirarIlhas`: a pinta que isola branco com menos de `MIN_ILHA` px sai inteira) e, **decisão tomada na implementação, a confirmar**, a pinta da manta tenta os 4 pixels mais perto do ponto (`MANTA_TENTATIVAS`, como `LEOPARDO.tentativas`): com só o mais perto, as formas maiores deixavam 16% das pintas de fora. Medidas (galope e esforço, sementes 0–6, antes → depois): leopardo 33,7/38,5/51,3 → 30,5/34,5/48,1 pintas por quadro (padrão/esguio/robusto), 3,8 → 4,6 px; manta 9,1/6,9/8,6 → 8,6/7,0/9,0, 3,4 → 4,7 px; rodado 23,5/25,6/30,3 → 20,7/21,9/26,9 rodas, 5,8 → 6,5 px; sumiço dentro do limite (≤ 22%). Cavalos antigos: só os 6 com manta mudam (w-faisca, w-mandacaru, w-fogareu, o rival w-faisca-b2, os potros m3 e m31); `pelagem-antigos-referencia.json` regravado só neles. Fora: borda das manchas grandes, vistas de frente e de costas.
- 2026-12-07 · **P0 de cenário e clima na escala do cavalo de 96 px (só desenho; ramo `feat/cavalos-96`).** Feito com o Opus por falta de cota do Fable, com revisão do Fable em 9/12. Nada muda na simulação, no resultado, no ritmo, nas regras nem no save, nem o efeito do clima na corrida (referências de corrida, conta, save e sala iguais). **Clima:** (1) grão dos efeitos do mundo `RaceFx.GRAO = 2` px da pista: pingos, respingos, folhas, névoa, rastro, poeira e aura de tipo (no celular, 0,67 → 1,33 px de CSS; no PC, 2 → 4); (2) aura de tipo no grão 2, centrada entre a traseira e o focinho do molde, chão nos cascos (`RaceFx.auraNoCavalo`; ~2/3 do corpo do cavalo de 122 px, era ~1/3); (3) céu de dia no nublado e na chuva: LUT própria do céu no `luz.js` (`ceu-nublado` 0, `ceu-chuva` −1, tinta neutra-fria), L* do céu no celular 36 → 66 (nublado) e 26 → 51 (chuva), nenhuma faixa abaixo de 35 (era #323353, L* 23); (4) sol acima da faixa das nuvens e fora da caixa do HUD (`Sprites.solNoCeu`; no céu baixo do PC, por cima das nuvens e à direita do HUD); (5) névoa em bancos altos (miolo de ≥ 8 grãos, 50% atrás dos cavalos e 25% na frente, bordas de 25%), sólidos da paleta; (6) chuva no orçamento do guia §9: até 110 pingos + 22 respingos (eram 240 + ~43), pingos em segmentos de 3 grãos; no celular 2.205 → 1.479 fillRect e JS 2,20 → 2,04 ms por quadro (PC 2,17 → 1,87). **Cenário:** (7) placas no pixel da pista (Galmuri11 nativa com k > 1, medidas ×1,6, contorno de 1 px; saiu o `placaK`, que no PC fazia um 3º tamanho de pixel); (8) hachura da subida no grão 2 (listra diagonal legível; era chuvisco cinza); (9) subida (`hillLiftAt`, escala k) e arco da curva (`arcoK` até k) com a altura de antes na tela, em degraus de round(k) px (com degraus de 1 px o pior quadro passava do teto de chamadas: 422 drawImage; agora 258, antes 296); (10) camadas de fundo e primeiro plano alternando cópia direta e espelhada (período 768): colunas iguais a 384 px de distância no celular 68–86% → 0% (o rotor do planalto, a fumaça do sertão, as pétalas e as nuvens vivas acompanham); (11) céu alto do celular: as 4 faixas esticam até 3× e mais 2 faixas da mesma camada de nuvens acima, mais lentas (sem arte nova). **Ficam para o Vinicius decidir (mocks no scratchpad, nada implementado):** escala do mundo (A atual, B cenário no grão 2, C cenário ×3 como aproximação de arte refeita) e altura das raias (R1 atual 13–26 × k, R3 meio-termo, R2 fixa de 26). 0 geração e US$ 0. **Revisar com o Fable em 9/12.**
- 2026-12-07 · **Decisões B e R3 do Vinicius aplicadas: cenário no grão 2 e raia mais baixa (só desenho; ramo `feat/cavalos-96`).** Aprovadas pelo Vinicius em 2026-12-07 pelos mocks do P0 (`cenario-clima-p0/decisao-*.png`). **Feito com o Opus; revisão do Fable em 9/12.** Nada muda na simulação, no resultado, no ritmo, nas regras, no save nem no efeito do clima na corrida (corrida 63, conta 400, save 1.424 e sala 200 iguais à referência). **B:** camadas de fundo, cerca de trás e de dentro (com a sombra), piso, divisórias, placas e primeiro plano desenhados com pixel = `RaceFx.GRAO` = 2 px da pista (`Sprites.drawTrack`, opção `mundo`); o cavalo fica no pixel 1. Cerca de trás 7 → 14 px da pista (postes 6 → 12) contra ~86 do cavalo com jóquei; torcida 6–7 → 12–14 px. Placas: a Galmuri7 e as medidas de sempre no pixel 2 (no P0 eram a Galmuri11 nativa ×1,6 no pixel 1; o mock B somava as duas e dava placas de 3,2×). **Efeitos colaterais resolvidos:** (1) no PC 1920 × 1080 o céu e o horizonte saíam pelo topo (lt = 73 pixels do cenário acima da pista; o horizonte pedia até 128): `Sprites.fundoNaTela` desce o horizonte (com nuvens e sol) até o desenho dele (1ª linha com 10% opaca, `topoOpaco`) ficar a 16 do topo e o meio até começar na metade da faixa entre esse céu e a grama; nunca sobem, não esticam; no celular em pé (lt 206) nada muda; o sol vai por cima das nuvens, encostado nos morros e fora do HUD (`solBaixo`); (2) a curva e a subida mantêm a amplitude de tela do P0 (medidas no pixel da pista, não no do cenário), em degraus múltiplos do grão (`Sprites.passoGrao`), e os pés dos cavalos seguem o mesmo degrau. **R3:** raia de 13 × k (12 × k no compacto) até 26 × (1 + (k − 1) / 2) (`RaceFx.tetoRaia`, `RaceFx.raiasDaPista`): celular 52 → 39, PC 37 → 33 (o teto de 39 não era atingido no PC); o que a raia perde vira cenário (topo da pista: celular 322 → 412, PC 118 → 146), o topo num múltiplo do grão. Consequências: o teto da subida no PC passou de 19 a 36 px da pista (tinha espaço; é a altura de tela de antes) e o nome da skill nos balões vai em 1 linha quando a raia tem menos de 26 px do HUD (360 × 780 @2: 22). Balões no aperto: sem nenhum lugar livre na faixa da raia (pelotão junto numa tela estreita) o balão ficava por cima do "◀VOCÊ"; agora vai para o lugar livre do ◀VOCÊ e das faixas mais perto, mesmo cruzando a caixa de outro cavalo (marcado `aperto`), e sai do quadro só se nem isso houver (os degraus de 2 px mudaram o pelotão em 1 px, o que bastou para o bloco `skills` cair nesse caso na chegada a 390 × 844 @1). Orçamento: pior quadro do teto (1280 × 800, chuva + ventania, subidas e curvas) 258 → 243 drawImage e 4.636 → 4.270 fillRect; JS por quadro igual ou menor (celular reta 2,34 → 1,96 ms). Testes: fx-test 209 → 214; ui-test ajustados de propósito: `corrida` (linhas do balão seguem a regra da raia), `fluxo-curvas` (cerca de 16 px; degraus do grão) e `skills` (o balão no aperto pode cruzar outro cavalo, nunca o ◀VOCÊ, em no máximo 10% dos quadros; a falha passou a mostrar um exemplo). Folhas antes × depois no scratchpad (`cenario-b-r3/`). **Revisar com o Fable em 9/12.**
- 2026-12-07 · **Ponte de 5 quadros com ação sobreposta na troca cruzeiro ↔ esforço (só desenho; ramo `feat/cavalos-96`).** Aprovada pelo Vinicius em 2026-12-07. **Feita com o Opus; revisão do Fable em 9/12.** Nada muda na simulação, no resultado, no ritmo, nas regras nem no save (referências de corrida 63, conta 400, save 1424 e sala 200 iguais); a decisão do modo (mínimo de 0,7 s, histerese) é a mesma, só o desenho espera. (1) **Sincronia:** a troca começa quando a fase do ciclo chega à suspensão (q = 9); a ponte ocupa as fases 9, 10, 11, 0 e 1 e devolve o ciclo de destino na fase 2. (2) **Ponte gerada no build** (`prototype/tools/ponte-postura.mjs`, chamada pelo `arte-embutida.mjs`), 5 quadros por sentido e por porte, embutidos com os moldes como os outros (`ponte-ida-k`, `ponte-volta-k`, âncoras, juntas e rótulos das patas no `pelagem.json` embutido, para o `mapaCorpo` e as pelagens casarem); deformação pelos índices de papel guiada pelo esqueleto (17 ossos, só aritmética IEEE, determinística), escala inteira, sem subpixel. Ação sobreposta: corpo 0,12/0,32/0,55/0,78/0,94; pescoço e cabeça na frente (0,25 → 1); jóquei atrás (0 → 0,88); na volta o jóquei sobe primeiro e a cabeça fica baixa até o fim. (3) **Cadência** interpolada pelo nível do corpo (`RaceFx.nivelPostura`) entre a do cruzeiro e a do esforço; sem degrau de 16 %. (4) **Ida e volta rápidas** (`RaceFx.posturaGalope`): reverter no meio volta pela ponte a partir do quadro atual (salto máximo de nível 0,5); reversão tardia termina a ida e volta na suspensão seguinte; nunca trava. (5) **Limpeza** por regra de vizinhança (R1 furo de 1 px entre pelagem, R2 grupos soltos < 8 px, R3 pelagem encostada no vazio vira contorno); zero mudança nos 24 quadros de origem. Resíduo: 0 pixel solto, 0 costura; 0 a 7 furos por quadro (as fontes já têm até 6); 1 a 3 px do contorno do rosto ou da mão do jóquei encostados na crina ficam com o cavalo. **Medidas** (maior salto por quadro na troca, antes → depois, focinho/cabeça/jóquei): esguio ida 13/11/10 → 3/3/4, volta 16/16/11 → 5/4/4; padrão ida 13/11/10 → 4/3/4, volta 15/14/11 → 4/5/3; robusto ida 14/10/4 → 5/2/3, volta 18/12/6 → 5/5/3 (o ciclo natural já salta 4 a 6 px no focinho, então ≤ 3 px em tudo não é possível sem arte nova). Atraso: até 11 quadros esperando a suspensão (~0,45 s) + 5 da ponte (~0,2 s). Memória: +10 canvases por cavalo e clima (~+3,8 MB por clima com 8 cavalos); teto do `moldCache` 40 → 56 MB e do cache de corpo 84 → 112 entradas; `dist` +83 KB. drawImage por quadro igual. Testes: fx-test 214 → 223, cavalos96 26 → 31. Evidências (GIFs lado a lado, câmera lenta, folhas de resíduo) no scratchpad (`postura-ponte/`).
- 2026-12-08 · **Piloto PixelLab no Cerrado: escolha cega do Vinicius (2026-12-08), só desenho; ramo `feat/cavalos-96`.** **Feito com o Opus; revisão do Fable em 9/12.** O fundo (horizonte e meio) e o piso atuais ficam; entram a **arquibancada s9102** e as **auras de tipo em tira** do PixelLab (nenhuma geração nova: são as 59 gerações do piloto, já pagas). (1) Arquibancada: `cerrado/arquibancada.png` passa a sair de `camadas/arquibancada-pixellab-s9102.png` (processada por `tools/arte-piloto-cerrado.mjs` a partir de `assets/arte/raw/piloto-cerrado/`): torcida um degrau mais clara (legível no nublado, ainda na paleta da região), base sem retalhos (chão escuro sob o deck, mato nas colunas), torcida viva só fora dos pilares e da escada (`animacao.json` → `exclui`). (2) Auras de fogo, água e grama viram uma tira animada cada (`assets/arte/auras/*.png` + `auras.json`, embutidas pelo `arte-embutida.mjs` em `window.__AURAS`), desenhadas com um `drawImage` por cavalo em `FX.drawTypeAura`; quadro = `floor(t × fps) mod n` (nada de `Math.random`); paleta R64, alfa binário, escala inteira no grão 2. Fogo com rastro 35% mais curto e ponta afinada, bolas menores e um degrau mais escuras; teto de altura por tipo (fogo 14, água 16, grama 11 px de arte acima do chão; grama abaixo da metade da altura da sela) e nada abaixo de 2 px do chão. (3) Ordem: as auras de **todos** os cavalos são desenhadas antes de qualquer cavalo (`game.js`, dois passos), então nunca cobrem patas, jóquei nem outro cavalo (medido: 0 px). Movimento reduzido e tira ainda carregando caem no desenho em código de antes. Nada muda na simulação, no resultado, no save nem nas regras (referências de corrida, conta, save e sala iguais). Motivo: escolha cega do Vinicius entre o piloto e o jogo atual.
- 2026-12-08 · **Sem a hachura escura da subida (pedido do Vinicius em 2026-12-08: "Remova esse serrilhado"; só desenho; ramo `feat/cavalos-96`).** **Feito com o Opus; revisão do Fable em 9/12.** O serrilhado era a hachura diagonal da subida (`Sprites.drawTrack`): com a região, 1 célula do grão 2 por linha, deslocada 1 célula a cada linha, no `SC.dark` do piso no clima (grama no sol `#165a4c`, o contato da sombra; na chuva o contorno `#2e222f`; ΔL* de −18 a −45 do chão): células escuras ligadas só pelas quinas, uma escada atravessando a pista. Estudo no jogo (celular 390×844@3 e PC 1920×1080, sol e chuva): **V1 sem hachura** × **V2 faixas largas de 3 células, 1 degrau acima na rampa do piso** (ΔL* +12 a +17,5; 30% da pista; disputa com as manchas claras e os cavalos e some na areia no sol e na névoa). Entrou a **V1**: a subida continua dita pelo relevo em degraus, pelas linhas amarelas de início/fim, pela placa SUBIDA/FIM na cerca, pelo ▲SUBIDA do HUD e pelo minimapa. `Sprites.hachuraDaSubida(piso, clima, comRegiao)` (null com a região; sem ela, a hachura branca a 7% de antes). A linha azul-clara tracejada vertical da captura é a marca de início/fim de curva (`#8fd3ff`), intencional: fica. Nada muda na simulação, no resultado, no save nem nas regras (referências de corrida 63, conta 400, save 1424 e sala 200 iguais). fx-test 229 → 230.
- 2026-12-08 · **Auras de tipo ao vivo: Fogo A, Água A e Grama v1 (escolha do Vinicius sobre os esboços procedurais; só desenho; ramo `feat/cavalos-96`).** **Feito com o Opus; revisão do Fable em 9/12.** Entram, no lugar das tiras do PixelLab da linha de cima (aposentadas: fora do build e de `window.__AURAS`; os brutos ficam em `assets/arte/raw/piloto-cerrado/`): **Fogo A "chaminhas"** (~70 chamas por ciclo do contorno de cima de cavalo e jóquei, gota de 4/3/2/1 células, miolo `fbff86`→`f9c22b`, ponta `fb6b1d`→`b33831`, borda de 1 célula tremulando), **Água A "molhado e gotas"**, discreta (brilhos brancos de 1–2 células no dorso, garupa e pescoço na camada da frente, nunca no jóquei, sela, contorno ou pernas; gotas da garupa, crina, cauda e cascos de apoio com borrifo, arco e respingo) e **Grama v1 "trilha que brota"** (tufos de 4–5 células por pisada que tombam e murcham, trilha verde-clara presa ao chão; sem faixa escura). **Ajuste da Água pedido para o celular**: de ~70 para ~96 gotas por ciclo e metade delas 2×2 (o esboço tinha 1×1/1×2), para ser reconhecível em 390×844@3 sem ficar pesada. Como funciona: partículas desenhadas na hora em `FX.drawTypeAura` (`fillRect` agrupado por cor numa grade de células do grão 2), posições do contorno, anel e juntas do quadro atual do molde (`Sprites.auraDoCavalo`/`formaAura`/`pousosAura`, também na ponte), hash do índice + relógio (sem `Math.random`), deriva pela velocidade real na pista, intensidade menor no cruzeiro e maior no esforço, interpolada pela ponte. Ordem: camada de trás antes de todos os cavalos, brilhos logo depois do próprio cavalo (antes do VOCÊ). Orçamento: ≤ 150 partículas por quadro no total e 50 por cavalo (`FX.cotasAura`). Movimento reduzido: o contorno estático de antes. Medido (celular 390×844@3, CPU 4×, 8 cavalos com aura): partículas máx. 135; `drawImage` máx. 249 → 242; `fillRect` máx. 1888 → ~2550; JS das auras 0,2 → ~1,75 ms/quadro; quadro mediano ~24 → ~25,5 ms. Nada muda na simulação, no resultado, no save nem nas regras (referências de corrida, conta, save e sala iguais). fx-test 230 → 235.
- 2026-12-08 · **Pódio em busto, passada medida nos pixels e foto de chegada C híbrida (decisões do Vinicius sobre as prévias de 2026-12-08; só desenho e interface).** **Feito com o Opus; revisão do Fable em 9/12.** (1) **Pódio em busto** (ramo `fix/ui-falhas`): o 1º inteiro, o 2º e o 3º em busto (sem 30 % da traseira, 62 % da altura), o 3º espelhado; tudo em ≤ 224 px de arte, 1:1, sem sobreposição, altura igual; o canvas deixa de passar do painel (336 em 328 a 360 px). O teste `resultado` confere caixas, busto, espelho, cores e largura. (2) **Passada do galope de novo medida nos pixels** (`passadaDe`; a do projeto fica só como informação): o casco na cadência casada do DEV patina 1,3–1,7 px por troca de quadro em 12 s (era 3,4–3,6 com a do esqueleto). O `escala` agora usa o número real de quadros do molde, conta as transições que pulava e mede 12 s; o limite foi de 1,5 para **2,0** porque a média oscila com a fase da corrida (janelas de 2,5 s vão de 0,5 a 2,8; 6 s, 1,6; 12 s, 1,35–1,71): 2,0 separa a passada certa (≤ 1,8) da errada (≥ 3,3). (3) **Foto de chegada, versão C híbrida** (ramo `feat/foto-chegada`): o quadro em t = finishTimes do 1º, redesenhado da simulação sem HUD (também com a corrida pulada); nada muda no resultado, na simulação nem no save, e a imagem não é guardada. Na corrida assistida, congela ≤ 0,4 s com visor e "CLIQUE!" (clarão e câmera lenta ficam; com movimento reduzido, nada). No resultado da sala, a chave "Pódio | Foto" (≥ 44 px, aria-pressed), abrindo na Foto com chegada < 0,10 s ou o jogador no lance; legenda creme fora da imagem; linha vermelha no focinho com < 0,10 s; placa CHEGADA inteira; escala inteira; desenhada uma vez (~6 ms). **Perguntas em aberto, com o padrão:** a foto é a do vencedor; sem álbum; sem baixar a imagem; ginásio e AFK depois.
- 2026-12-09 · **Foto de chegada: correções da revisão A2 (escolha do Vinicius: "foto e marcas primeiro"; só desenho).** (1) **Focinho do quadro desenhado** (9.1): `Sprites.narizQuadro` mede nos pixels do quadro a ponta do focinho (galope e esforço; a âncora do robusto em esforço errava 1–2 px) e `fotoDe` põe cada cavalo por ela; em 350 chegadas < 0,10 s o 2º à frente do 1º caiu de 7 para 0 e o focinho do 1º fica na linha em 334 de 334 (as 16 de 0,00 s mostram empate de pixel: o resultado dá um vencedor; fica como está). (2) **Linha** (9.2, mock B): 2 px `#e83b3b` com contorno `#2e222f` e ▼ no topo. (3) **Placa CHEGADA** (9.4): com menos de U(20) de poste, a placa sai do `drawTrack` (`chegadaDepois`) e é desenhada depois dos cavalos, no alto, pelo 1º lugar livre (normal à direita/à esquerda da linha, metade à direita/à esquerda, ≥ 4 px da borda do ▼, sem encostar em cavalo; nenhum: sem placa). (4) **"FOTO DE CHEGADA" e CLIQUE!** (9.6): lugar por colisão (`lugarFoto`: esquerda sob o HUD, centro, direita, pé do visor; evita os 3 primeiros, a placa, "Nº" e "◀VOCÊ"; margem 18 fora do canto do visor). (5) **`FOTO_CHEGADA.linha` 0,62 → 0,72** (9.3): pista vazia à direita 38 → 28 %. Fica para depois: alinhar o quadro congelado do CLIQUE! (salto de até 5 px), o clarão parado e cavalos do 4º para trás sob a etiqueta. Testes: bloco `foto-chegada` com o focinho de 288 quadros contra os pixels, a ordem oficial dos focinhos e a placa inteira/fora da linha/fora de cavalo. Conferência: `scratchpad/foto-correcoes` (artefato "Foto de chegada: conferência antes e depois").
- 2026-12-09 · **Marcas nas vistas de frente e de costas da cena do desafio (decisão do Vinicius sobre a prévia de 9/12: versão A; só desenho).** **Revoga o "sem marcas nas vistas"** da 1ª versão da cena (spec 2026-11-24-mapa-ginasios §4): a ativa (de costas) e o oponente (de frente) passam a mostrar as marcas e a pelagem genética do cavalo. Nada muda na simulação, no resultado, nas regras nem no save. **Como:** as vistas do Meshy (64 × 64) não têm esqueleto nem rótulo de perna, então a camada é uma **máscara por região feita à mão**, por molde e por vista — a tabela `Marcas.VISTAS` (cabeça em polígono, pernas em caixas com a altura dos calçados, faixas do pampa, elipses da manta e do oveiro, linha do salpico) e `Marcas.camadaVista`, que devolve os mesmos códigos da `camadaPelagem` (as cores são as do perfil). Só os 3 moldes ligados (`-lisa`) têm tabela; os outros 9 estilos continuam sem marcas na vista. **Regras de desenho:** pintas do leopardo e da manta inteiras (`FORMAS_PINTA`), em grade de 5 px com tremor 1,2 (a versão A), escolhidas no mapa parado e só recortadas no quadro do idle (não piscam); **pampa em faixas que cruzam o dorso** (no lugar das elipses da prévia); **rosilho fiel ao perfil** (cabeça e canelas na cor de base); calçados por perna (1 e 3 só as de trás); **perna de longe 1 tom abaixo** (`VISTA_TOM_LONGE = 1`; no perfil continuam 2); **o branco sem o pontilhado de sombra do 3D** (o tom é a moda dos vizinhos em 3 × 3); estrela de 3 px em L; de costas a marca da cara não aparece; a caixa das orelhas conta como cabeça com 1 px de folga (o gesto da orelha não troca de cor). **Rodado: entrou**, com as rodas em grade de 6 px (a de 7 da prévia quase não se lia); as **pontas** entraram como estavam. **Junto (C, D, E), por ferramenta, sem geração:** o Meshy tinha entregue pedaços do jóquei com papel de cavalo (rosto e nuca como pelagem nos 3 portes; no esguio, o tronco como pelagem e as pernas como crina) — a tabela diz onde (`joquei.pele`, `.seda`, `.sedaCrina`) e o `arte-desafio-moldes.mjs` grava pele (8) e seda (7) nos 6 PNGs; o `arte-desafio-ancoras.mjs` passou a ignorar essas caixas, e com isso as **orelhas** (e a crina) deixam de cair no jóquei (esguio de frente e de costas, padrão de frente); o **olho** (1 × 2 px, só de frente) vem da tabela, entra na âncora e é desenhado como contorno: o idle de frente volta a piscar. Os papéis do bakeoff não mudam; rodar as duas ferramentas de novo dá os mesmos bytes. **Fora desta entrega:** subir o cavalo do jogador na cena (as 13 linhas de baixo continuam fora do quadro; é cenário). **Custo:** pintar um estado do idle de uma vista com marcas passa de ~0,1 ms para ~0,55 a 0,8 ms (Chromium no PC: rosilho 0,54, pampa com calçados 0,68, leopardo 0,79; no Node, 0,5 a 0,9); o cavalo liso não muda (o caminho de antes, byte a byte) e o redesenho com o estado guardado continua em ~0,07 ms; no jogo cada estado é pintado uma vez por cavalo (até 96 guardados, 64 aquecidos em fatias de 4), nada roda por quadro de tela. **Fluidez (mesmo dia):** a 1ª versão refazia tudo a cada estado do idle (regiões, branco pela geometria, pintas) e a troca "Desafiar → cena de desafio" passou do teto (o aquecimento da cena pinta até 64 estados por cavalo logo depois do toque). Correção sem mudar um pixel (72.576 camadas com a mesma impressão digital antes e depois): a parte fixa de cada cavalo e vista fica guardada (`fixosVista`, 16 cavalos; `Marcas.vistaContas` conta), as regiões e o branco pela geometria são calculados só onde há pelagem, o filtro do tom revê só a vizinhança do que mudou e usa rascunhos do módulo, e o `sprites.js` aquece a camada em tempo ocioso depois da carga dos moldes (`aqueceVistas`). A camada caiu de ~0,63 para ~0,11 ms por estado no Node. **Testes:** `pelagem-test` +12 (camada e pintura das vistas), `moldes-test` +2 (jóquei, orelhas e olho nos assets), `ui-test` bloco novo `vistas-marcas` (no jogo montado: leopardo ≠ liso com branco puro, cada marca muda o desenho, a seda e a pelagem não se misturam, o idle não faz as pintas piscarem).
- 2026-12-09 · **Treino AFK fechado rende 70 % exatos (decisão do Vinicius: opção A; ramo `fix/afk-70`).** Defeito achado na pesquisa da entrada: depois de contar 70 % das corridas (`ritmoOffline`, spec afk-offline-70), `relogioAposOffline` andava o relógio da vaga só o tempo dessas corridas (70 % do tempo fora); menos de 1 s depois o `afkTick` via os 30 % restantes como uma 2ª ausência e contava de novo (3 h: 94 + 28 corridas, ~90 % do ritmo cheio, e o resumo trocava de número). Agora o relógio anda `corridas × duração / ritmoOffline` (o tempo fora que essas corridas representam); sobra para a próxima só menos de uma corrida. Abaixo de 8 h o offline passa a render ~22 % menos que antes do conserto (de ~90 % para os 70 % da regra); acima do limite nada muda. O save não muda (só o que se ganha fora daqui em diante). `afk-test` 73 → 74 (o teste do relógio reescrito no ritmo 0,7 e um novo: 3 h contam uma vez só, 6 visitas de 1 h somam os 70 %).
- 2026-12-09 · **Estábulo E1 (etapa 1)** (ramo `feat/rancho-estabulo`; spec e plano de 2026-12-09; só interface e desenho, nada muda na simulação, nas regras nem no save). (1) A cena da baia passa a ser **desenhada por código** em `prototype/src/baia.js` (no lugar da imagem da Retro Diffusion). (2) A grade 2× mais fina só entra com escala par do aparelho (360 px @3 e PC sim; 360 px @2 não). (3) Luz numa camada só; o cavalo recebe 40 % dela (`LUZ_CAVALO`). (4) Miniaturas só mostram; "Tornar ativa" fica no cartão. (5) Setas, contador e deslizar da vitrine saem. (6) Status do cartão por ícone + barra + número no celular (o nome fica para o leitor de tela; no PC aparece), pela meta de 30 palavras na 1ª tela. (7) Diária e lista de montarias abaixo da 1ª tela até a etapa 2. (8) O Voltar do treino aberto pelo Estábulo volta ao Estábulo. (9) O mural mostra as insígnias de ginásio conquistadas. **Medido no código final:** 1ª tela a 360 × 780 com 29 palavras visíveis (jogador novo) e 30 (outro cavalo no palco / 6 cavalos); pela contagem literal da auditoria (que conta texto atrás da barra de abas) 32–34; o jogo antigo (79e30fcf) tinha 37 literais / 34 visíveis. Troca para o Estábulo a CPU 4× (`fluidez.mjs --teto 130`): mediana 94–97 ms (pior 109–110), volta da ficha 94; teto 130 mantido. Cena: 6,8–6,9 ms por quadro com raster forçado a 360 × 780 @3; camadas assadas 12,4 MB a 580 × 400 (pior caso do PC) e 4,56 MB a 270 × 316 (limite 16 MB). `ambienteMs` do Estábulo (bloco `ambiente` do ui-test, `notes.ambiente.ms.estabulo`, 1000 × 800): 0,064 ms a 60 q/s (0,318 por desenho) com a máquina livre em 10/12; 0,104 (0,524) na rodada de 10/12 com a máquina carregada. Botão verde acima da barra de abas: @3 termina em 714,6 px (barra em 722,7; cena 270 × 288 de arte); @2 em 708 (barra em 717; cena 240 × 240, o mínimo). Motivo: spec do Estábulo E1 aprovada pelo Vinicius.
- 2026-12-09 · **Estábulo E1: composição da cena só na abertura do cavalo, sem tela auxiliar** — o orçamento do quadro: desenhar uma tela que muda a cada quadro dentro de outra forçava o raster síncrono.
- 2026-12-09 · **Estábulo E1: camada de luz e céu assados na resolução da arte** — regra dos 16 MB de memória das camadas.
- 2026-12-09 · **Estábulo E1: Cruzar abre o Haras com o cavalo do palco já escolhido**, quando o Haras o aceita — um toque a menos para o caso comum.
- 2026-12-09 · **Estábulo E1: Alimentar é atalho para o `comidaUsa` da Mochila** com o cavalo do palco (a Aveia sem cavalo); sem animação de comer nesta etapa; com 100 comidas ou mais o botão mostra só o número — mesmas regras, XP e mensagens da Mochila; a animação depende de arte para os cavalos de 96 px.
- 2026-12-09 · **Estábulo E1: a meta de palavras conta só o visível** (texto atrás das barras opacas não conta); sem faixa vazia na 1ª tela — o que o jogador lê é o que pesa (a confirmar pelo Vinicius).
- 2026-12-09 · **Estábulo E1: no PC, coluna à direita a partir de 1180 px e altura da cena acompanhando a janela** (286–400 px de arte: 357 a 1280 × 800, 341 a 1366 × 768; 900–1179 px empilhado como o celular); mudar só a altura da janela só refaz a cena com mouse — no celular a barra do navegador muda a altura o tempo todo.
- 2026-12-09 · **Estábulo E1: avisos desenhados dentro da 1ª tela** (entre a cena e o cartão; no PC no alto da coluna da direita), fora do cálculo da altura da cena — o aviso não pode sumir abaixo da dobra nem encolher a cena.
- 2026-12-09 · **Estábulo E1: limites de altura dos testes rederivados**: `CENA_ESTABULO = 469 + 106`, `LISTA_TITULO = 39` — a tela nova mudou as alturas medidas.
- 2026-12-10 · **Estábulo E1: capturas oficiais — só as que este ramo mudou** (regra T8-A): `final-02-estabulo`, `final-22-diaria`, `final-03b-montaria-status`, `final-08-haras`, `final-23-ficha-itens` e `marcas-perfil-celular` (iguais nas duas rodadas do ramo e diferentes da rodada da base 79e30fcf). As outras 34 que mudam numa rodada do `ui-test.mjs` derivaram de trabalho visual anterior nunca regravado (desde `dd7199ae`) ou só pela fase da animação, e ficaram como estavam. **Fluidez com a máquina carregada (10/12):** o bloco `fluidez` do ui-test deu Estábulo 143/142 ms, volta da ficha 141/135, volta do Perfil 139/130 (teto 130) contra 74/79/75 da `main` na mesma hora; no `check.sh` 145/145/142 e, de novo, 156/162/152 contra 79/83/77 da `main` logo depois (razão ramo/`main` ~1,9–2,0 em todas as rodadas, a mesma da máquina livre); na mesma rodada as trocas que o ramo não mexe subiram ~45 % sobre a rodada de 10/12 com a máquina livre (desafio 76 → 124), quando o ramo deu 98/91/90 e a base 50/52/51. Tetos mantidos; a medição com a máquina livre fica para o Vinicius/CI.
- 2026-12-10 · **Felicidade do cavalo** (spec `docs/superpowers/specs/2026-12-09-felicidade-design.md`, aprovada pelo
  Vinicius; plano `docs/superpowers/plans/2026-12-10-felicidade.md`): 0–100 por cavalo, 50 no novo/potro/save antigo;
  Feno +10, Cenoura +20, Maçã +40 (Aveia nada; teto 100); −1 a cada 30 min (carimbo `felicidadeMin`, relógio para trás
  não sobe); Feliz 80–100 +10% XP e +5% Ouro, Contente 40–79 +5% XP, abaixo nada. Só no treino AFK (ao vivo e offline,
  faixa do início do período). Save: dois campos aditivos sem versão nova; `save-referencia.json` regravado (os 1.424
  saneados sem os dois campos dão os hashes antigos); `corrida-referencia` e `conta-referencia` sem mudança.
- 2026-12-10 · **Felicidade: cavalo no nível máximo pode comer** (decisão do Vinicius): ganha só a felicidade, sem XP;
  a mensagem diz "(já no nível máximo)". Antes a comida era recusada no nível máximo.
- 2026-12-10 · **Felicidade: arredondamento** — o XP extra segue o das insígnias (`xp + round(xp × 0,10)`); o Ouro extra
  NÃO usa o floor das insígnias: o Ouro de uma corrida AFK é 0–5 e `floor(5 × 0,05) = 0` zeraria o bônus. O +5% multiplica
  o Ouro da fase antes do arredondamento com fração que já existe (mesmo sorteio u[3], valor esperado exato, nenhuma
  chamada nova da rng).
- 2026-12-10 · **Felicidade: E1 passou com todo cavalo Feliz** — `balance.js` completo (372 metas): Ouro do AFK por hora
  com +55% das peças e +5% da felicidade, máximo 383,1 no nível 50 e teto absoluto 385,7, abaixo de 450 (25% do PVP). O
  +5% de Ouro fica (o plano B, tirar o Ouro, não foi preciso).
- 2026-12-10 · **Felicidade: o carimbo de um save sem ele vale o "agora" de cada carga até a 1ª gravação** — por isso 4
  comparações do ui-test (adulterado-v5, ginasio-migracao, aba velha do ginásio, potro do cruzamento) deixam o
  `felicidadeMin` de fora (o potro confere que é um número perto do agora). `check.sh` deste ramo: falhou só no `fluidez`
  (Estábulo 139 / ficha-voltar 141 / perfil-voltar 138 ms, teto 130), com a base `feat/rancho-estabulo` medida em seguida
  na mesma máquina dando 142 / 147 / 149 — carga da máquina, não deste ramo (o `ambiente` que falhou uma vez passou ao
  repetir).
- 2026-12-10 · **Felicidade, revisão final:** (I1) dar comida a um cavalo acerta antes o treino AFK parado (`afkAcerto`,
  como o `prepTrocar` e o `openLobby`): sem isso, 8 h paradas de um cavalo Triste contariam como Feliz depois de 3 Maçãs;
  (I2) no nível máximo com felicidade 100 a comida é recusada ("<nome> já está no nível máximo e feliz.") e não é gasta;
  a mensagem da comida em palavras ("ganhou 200 de XP, +10 de felicidade e subiu para o nível 5"), sem ♥ solto para o
  leitor de tela; o anúncio da cena diz "felicidade contente".
- 2026-12-10 · **Felicidade: rostinho + barrinha no lugar do coração** (pedido do Vinicius): na linha do nível do cartão,
  um botão só (44 × 44 de toque, mesmo aria-label e mesmo aviso) com o rostinho da faixa (16 × 16 de arte, desenhado por
  código com cores da Resurrect 64 e contorno; as faixas diferem pela forma dos olhos e da boca) e uma barrinha `.barra`
  cheia até o valor (Feliz verde `--grama`, Contente `--ouro`, Triste cinza `#9babb2`). As comidas mostram "+10" com o
  rostinho feliz (o leitor de tela ouve "mais 10 de felicidade"). Sem arte gerada.
- 2026-12-15 · CLAUDE.md enxuto (Bloco B, aprovado pelo Vinicius): limite de 150 linhas, sem ênfase em negrito; §3 com
  os pontos de controle (o Claude conduz, o Vinicius confirma plano, push, merge, gasto e regra) e o ritmo de testes
  (rápidos na iteração, `check.sh` no fim do ticket); tabela completa de comandos em `docs/comandos.md`; regras de arte
  em `.claude/rules/arte.md` (carrega por `paths:`); §8 compactado sem mudar o sentido.
- 2026-12-16 · Pasto, perguntas da revisão do Fable (Vinicius: "Sim, todas"): P1 volta aos tamanhos da maquete (frente
  25% menor, até 2 no meio, o resto pequeno ao fundo; muda a spec §6); P2 a 360×640@2 a frente fica 1,33× o meio; P3 a
  imagem `telas/estabulo` sai num commit próprio; P4 o botão verde diz "Preparar com <ativa>" quando outro cavalo está
  na frente; P5 as capturas oficiais são regravadas de uma vez no fim do pasto. Correções da tarefa 8 no `progress.md`
  do pasto e resumo no ESTADO.md.
- 2026-12-16 · Pasto, estudo de profundidade e movimento do Fable (Vinicius: "Sim, todas"): entra na tarefa 8 a versão
  mínima (profundidade amarrada ao horizonte, ar e sombra no fundo, e o pastar desenhado por código, sem geração paga);
  o gesto raro no fundo pode vir logo depois; o passo fica para depois e só no PC; a paralaxe fica de fora. Spec §6: meio
  até 2, o resto no fundo em até dois tamanhos, "+" no dorso, "+" e tábuas como obstáculo, pastar por agenda fixa sem
  sorteio e parado com movimento reduzido. §8: no máximo 1 da frente e 2 do meio animados por quadro, fundo assado,
  quadros do pastar gerados no aquecimento, laço a 2 quadros por segundo enquanto aquece. Estudo em
  `../reports/estudo-profundidade/estudo.md`.
- 2026-12-16 · Pasto, tarefa 8 (escolhas do executor, sem mudar regra de design; o Vinicius confere na revisão): (1) os
  lugares saem de uma busca determinística com cache por tamanho, sem tabela congelada; o `pasto-test` trava as
  posições nos 3 tamanhos de aparelho (`PASTO_TRAVA`) e exige que neles a busca não relaxe; nos tamanhos raros a busca
  afrouxa a folga do horizonte e, no último caso (240×300 k1), aceita placa sobre corpo como penalidade; (2) com `k = 1`
  numa cena baixa a frente fica em 1 (em 2 as orelhas chegavam às tábuas); (3) a sombra do pasto é centrada (vista
  `'pasto'` do `sprites.js`; as outras cenas não mudam); (4) o da frente, se for a ativa, não leva a fita (o cartão já
  diz "Ativa"), só o "+"; (5) a cena ambiente de lampiões, o retoque e a imagem `telas/estabulo` saem do build e os PNG
  ficam em `assets/` (P3); (6) o aquecimento roda vários passos na mesma folga do navegador (G10).
- 2026-12-16 · Pasto, tarefas 9 e 10: a altura do Estábulo deixa de ser um teto em px somado de parcelas da cena e da
  lista (`CENA_ESTABULO`, `ESTABULO_96`, `LISTA_TITULO` saíram do `ui-test`) e passa à regra da spec §2 ("nada atrás da
  barra de abas"): o botão verde acima da barra na 1ª tela e a página com a mesma altura com 3 e 6 cavalos e com a
  Diária aberta ou resgatada. Motivo: o pasto tem altura fixa, e os 833 px a 360×780 @2 são o espaço da barra fixa. O
  selo "+N" dos botões do pasto passa a usar os pontos que cabem (`pontosQueCabem`), o mesmo número do Pontos do cartão.
- 2026-12-17 · Pasto, barra de fichas (pedido do Vinicius depois do teste; escolheu a V3 da prévia): as fichas dos
  cavalos ficam sobre o céu, na ordem de `state.mounts`, e a barra vira a lista acessível ("Cavalos do estábulo"); os
  botões da cena ficam só para o toque. Motivo: ordem fixa e o da frente incluído. A coluna lateral e a faixa nova
  foram rejeitadas pelas duas opiniões do Fable (cobrem cavalos ou empurram o verde para trás da barra de abas). Adendo
  na spec do pasto, §6.
- 2026-12-18 · O engasgo da largada sai do `largada-aquecida` para o bloco `largada-engasgo`, na fase em série, e passa a medir a maior tarefa da página em tempo de CPU (o `tdur` do trace), mediana de 3 largadas, com teto de 200 ms × `UI_REGUA_FATOR` (antes: o maior intervalo entre quadros em tempo de parede, teto de 400) · O tempo de parede somava o freio de 4× e qualquer preempção: o engasgo de hoje já fica em ~90 ms de CPU, ou ~360 a 400 ms de parede, e com carga dava 433, 650 e 667 ms. A mesma tarefa em CPU dá 76 ms com a máquina livre e 85 com a CPU toda ocupada. E o teste antigo não pegava a regressão que existe para pegar: sem o aquecimento, o quadro de mais de 1,5 s cruzava o fim da janela e ficava de fora (passava com 17 ms). Agora, sem o aquecimento, a mediana dá 633 ms de CPU e o teste falha. Junto: o `UI_SO` regrava só as capturas oficiais dos blocos escolhidos (um guarda recusa as outras); o paralelo usa metade das CPUs lógicas (CI: 4); o `check.sh` roda as etapas 2 a 7 durante a fase paralela da interface. Tempo: de 1.315 s para 1.055 s.
- 2026-12-20 · O bloco `fluidez` passa a conferir o tempo de CPU da thread principal da página (o `tdur` do trace; numa troca, a soma do toque ao 2º quadro; numa viagem, a maior tarefa), como o `largada-engasgo`, com teto por troca de 20 a 78 ms × `UI_REGUA_FATOR` (2× a mediana livre, como antes e como o `largada-engasgo`, nunca abaixo do teto antigo de parede ÷ 4; Estábulo 58, ficha-voltar 56); o CI anota o motivo da falha (`scripts/anota-falha.sh`, `::error::`) · O CI da `main` (#39, #40) e um `check.sh` local falharam no `fluidez` com o jogo igual: o Estábulo deu 142 ms de parede (teto 130) e o ficha-voltar 131. Com a CPU toda ocupada de propósito (um laço de conta em cada CPU), a parede vai a 176–184 e 206–222 ms; em CPU, o Estábulo fica em 29 livre e 28–30 ocupada (ficha-voltar: 28 livre e 32–41 ocupada). Mas com a máquina carregada de verdade (o Chrome do dia a dia), o `check.sh` deu Estábulo 47 ms de CPU (1,6×) e 344 de parede (2,4×): a folga de 1,3× testada antes não bastava, e o teto voltou a ~2×. Uma troca lenta de propósito falha (Estábulo +~70 ms de CPU: 100 contra 58); a pequena (+~13: 42) passa. O log do run só abre com login; a anotação sai na API pública. O Estábulo mais leve (cena na resolução de arte, ~8 de 25 ms) fica como proposta: muda o desenho do pasto.
- 2026-12-20 · **Rancho A4 (etapa 2), plano aprovado** com as 12 recomendações: Haras fora da barra (prédio e Cruzar, subtela com Voltar); balão do peão com "sala aberta" em 2º e a Diária antes do baú, sem a palavra "PRÓXIMO"; baú, pontos e revanche dão a vez depois de vistos; um "!" só, no alvo do balão; Diária só no Rancho, no lugar do balão; carinha só no cavalo Triste; casca azul até a etapa 3; todas as capturas regravadas no fim. Motivo: as duas opiniões do Fable concordaram, e com sala aberta o jogo trava cruzar, tornar ativa e o ginásio (o balão mandaria para portas fechadas). Spec §4a.
- 2026-12-20 · **Rancho A4, revisão do Fable (Tarefa 11): o Vinicius aceitou as 4 recomendações** ("Sim, todas"). V1: no Rancho, o aviso "O relógio zerou…" não aparece quando o balão já diz "Sua corrida terminou!"; nas outras telas fica como está. V2: o balão volta ao creme da prévia aprovada (rabicho, retrato fora, "▶" no botão, botão verde de 44 px). V3: a DPR 1 entre 900 e ~1200 px de largura, pula o "cavalo menor" (D8) e vai a 2 cavalos em tamanho cheio. V4: só se a memória da 1ª tela não fechar em 16 MB, tirar primeiro a camada do céu no tamanho do aparelho; exceção no guia só depois de avisar · O aviso cobria o balão no PC e repetia a colocação que o balão não diz; o balão escuro lia como uma segunda barra e não era o aprovado; o cavalo pela metade a DPR 1 ficava da altura do peão. Veredito completo na pasta de notas das sessões (`rancho-a4-tarefa11-veredito.md`).
- 2026-12-20 · **Rancho A4 pronto no ramo `feat/rancho-a4`** (Tarefas 12 a 14, sem push): a revisão aplicada (B1 a B3, C1 a C13, V1 a V4), a trava `RANCHO_TRAVA` e as capturas oficiais regravadas de propósito (D7; 3 novas: `final-00-rancho`, `final-00b-rancho-proximo`, `final-desktop-rancho`). Medido: 1ª tela a 360 × 780 @3 com 13,98 MB (teto 16, sem a camada do céu do aparelho, V4); 17 a 19 palavras na 1ª tela (meta 20); a troca para a aba Rancho 21 ms de CPU (teto 58) e o prédio do Haras 24 ms (teto 78); o laço vivo 0,088 ms por quadro a 60 q/s (teto 0,35). Nenhum teto subiu. Motivo: fechar a etapa 2 com a revisão do Fable e os números à vista antes do merge.
- 2026-12-21 · Os blocos `fluidez` e `largada-engasgo` medem a CPU (o `tdur` do trace) **sem o freio de CPU** do Chromium; o `fluidez` confere que mediu sem freio e, com uma troca acima do teto, põe a tabela de todas (CPU/parede) no texto do problema; tetos mantidos; `fluidez.mjs --freio N` mostra a parede de um celular simples · CI #42 (`1685d93f`): a troca `rancho` deu 119 ms de "CPU" com 108 de parede (teto 116), contra 26 de CPU e 117 de parede aqui. No Linux o freio (`Emulation.setCPUThrottlingRate`) para a thread com um sinal cujo tratador gira (`devtools_cpu_throttler.cc`: `while (Acquire_Load(&suspended_)) { }`), e o giro conta como CPU dela (~4× a de verdade); no Windows não conta, e os tetos foram medidos aqui. Sem freio, aqui: rancho 21–34, Estábulo 22–27 ms (com freio, na mesma hora, 38 e 37); provas: Estábulo com CPU gasta de propósito 82 contra 58, largada sem aquecimento 403 contra 200. O mesmo CI falhou no `afk-abrir`: o 1º tique do laço (1 s depois de abrir) larga a corrida ao vivo e soma 1 no contador; o teste lia antes dele e, no CI, leu depois (260 em vez de 259). Agora espera a largada e confere 259 do tempo fora e 260 da ao vivo. Ramo `fix/ci-rancho`.
- 2026-12-21 · **Entrada P1 (entrada do jogo, prioridade 1): o Vinicius aprovou D1 a D15 na recomendação** (plano
  `docs/superpowers/plans/2026-12-20-entrada-p1.md`, onde estão os textos exatos). Só textos e telas; nenhum número de
  regra muda. Motivo geral: o novato chegava à 1ª corrida sem saber que a sala larga sozinha e cobra, e as telas da
  entrada tinham palavras e ⓘ demais (medidos pela régua `entrada-medidor`).
  - D1 · os três iniciais de uma vez, numa carta curta — o carrossel mostrava um cavalo por vez.
  - D2 · nenhum inicial vem marcado; o botão começa em "Toque num cavalo" — a Brasa pré-marcada puxava a escolha.
  - D3 · raridade, estrelas, Poder, status e o resto vão para "Ver detalhes" — a carta fica com o que decide a escolha.
  - D4 · "Ajustes" na 1ª tela abre só as Animações — é a única opção que já funciona sem save.
  - D5 · os três avisos fixos na aba Correr antes da 1ª corrida — zero toque a mais e nenhum relógio correndo.
  - D6 · os textos dos avisos ("A sala larga sozinha em 12 s e cobra a entrada." e os outros dois) — o 1º ensina o susto
    antes de ele acontecer.
  - D7 · resumo de 3 linhas na sala; as dicas e a conta do pote a um toque — a sala tinha 150 a 190 palavras.
  - D8 · "Sair sem cancelar" e "Larga sozinha em N s (−50 de Ouro)" — "Sair… cobra 50" era lido como "sair cobra".
  - D9 · a contagem fora da sala: frase na aba Correr e chip no lugar do logo nas outras abas — o relógio corre fora e o
    jogador não sabia.
  - D10 · depois da largada sozinha, o chip "Sala largou" sem a colocação; muda a frase do GDD §8.1 — o aviso antigo
    contava o resultado antes da corrida.
  - D11 · os textos da medição do treino ("Medindo a chance de vitória…") — "rival" era termo novo e "10 s" uma promessa
    que um celular lento não cumpre.
  - D12 · "Coletar tudo" numa linha no topo do Treino — o botão ficava fora da 1ª tela.
  - D13 · "Como foi a corrida", só com fatos gravados na simulação, e o botão "Distribuir" na subida de nível — "por
    que" prometia uma causa que a tela não calcula, e o texto antigo apontava uma aba que não existe.
  - D14 · contraste: só a cor do texto muda (ouro claro, branco e cinza claro sobre o azul; "Liga Bronze" `#e6904e`) —
    vários textos ficavam abaixo do AA.
  - D15 · uma etapa só, em três blocos, com uma parada para a revisão — o contraste mexe em quase toda captura, e três
    entregas seriam três rodadas de capturas e de `check.sh`.
- 2026-12-22 · **Entrada P1, revisão do Fable: o Vinicius aprovou os ajustes A1 a A15 e as escolhas V1 a V7 na
  recomendação** (veredito na pasta de notas da sessão; aplicados na Tarefa 13).
  - V1 · as sedas vermelha (`#e83b3b`) e rosa (`#f04f78`) ficam como **exceção de contraste**: o número da raia, a 16 px
    no celular, chega a 4,10 e 4,40 (nenhuma cor de texto da paleta chega a 4,5). Motivo: passam de 3:1 e a raia também
    se lê pela posição e pelo nome; escurecer as sedas é arte e veste o jóquei. O conserto (número sobre placa escura)
    vai para a prioridade 2. Está anotado nos testes M12 e `acabamento`.
  - V2 · telas baixas (360 × 640, 320 × 568) aceitas com "Procurar corrida" fora da 1ª tela, mantendo os três avisos —
    já era assim na `main`; compactar fica para a prioridade 2.
  - V3 · na aba Correr, depois da largada sozinha: "Sua sala do Páreo nº N largou sozinha (−50 de Ouro).", "Ver a
    corrida" como botão principal e "Procurar corrida" embaixo; o chip sai dessa aba — sem isso, a corrida não vista se
    perdia.
  - V4 · a sala de treino diz "Rende metade do XP e de 10 a 30 de Ouro." — "Rende XP" escondia que o treino rende menos.
  - V5 · o chip fica com a 2ª linha curta ("−50 ▶") — a linha inteira estourava as palavras do Estábulo e cortava a
    320 px; o leitor de tela ouve o valor inteiro.
  - V6 · o piso só no ícone na linha da pista — o nome fica para o leitor de tela e no ⓘ.
  - V7 · salas de 6 a 8 corredores com ~113 palavras aceitas — a meta de 105 vale para a sala de estreia; cada corredor
    é informação.
- 2026-12-21 · Refino do Haras: proposta A, "Piquete do casal" (os dois pais no pasto, potro previsto embaixo, listas e
  detalhes em gaveta) — escolha do Vinicius entre A, B e C; é a única que atende aos quatro pedidos dele e a que os dois
  revisores e o Gemini Pro indicaram. A gaveta é a mesma peça da ficha do cavalo. Estudo:
  `docs/superpowers/specs/2026-12-21-haras-refino-estudo.md`; plano: `docs/superpowers/plans/2026-12-21-haras-refino.md`.
- 2026-12-22 · Refino do Haras implementado (ramo `claude/haras-refino-cb67f8`): as decisões H2 a H13 ficaram como o
  plano assumiu, pela recomendação do estudo; o Vinicius aprovou o plano em 2026-12-21 sem trocar nenhuma. H2: Troca
  num interruptor "Cruzar | Troca" no palco, vermelho quando ligado, com fita e confirmação. H3: estrelas já combinadas
  com a raridade no cartão (`Breed.grauTotal`); a aba Chances mostra o total e o caso "se mantiver a raridade". H4:
  "Potro previsto". H5: placa de madeira. H6: nascimento com revelação de ~1,5 s, pulável. H7: botão principal "Ver a
  ficha". H8: estábulo cheio avisa com "Abrir vaga" e "Usar a Troca" (não vende vaga ali). H9: PC junto, em duas
  colunas. H10: a confirmação da Troca diz o que se perde. H11: a faixa de três passos só enquanto falta escolher.
  H12: cartão sem silhueta com o casal completo. H13: tocar no cavalo abre a troca dele. Sistema em
  `docs/memoria/sistemas/haras.md`.
- 2026-12-22 · Haras, decisões tomadas na execução (o plano não cobria): o casal usa a mesma escala inteira, da frente
  até o meio, porque a da frente não cabe dois cavalos em 360 px (ficam 17 a 25% menores que na prévia); no palco largo
  a distância do casal tem teto de 72 px de arte por lado; no nascimento a conta é `Pasto.trio` (os três lugares padrão
  escondiam um dos pais); em janela baixa o palco tem ~198 px de CSS, porque "nada cobre os cavalos" vale mais que a
  altura fixa; no celular a barra de ação encosta no fundo; no nascimento em tela baixa a página pode rolar (o cartão
  do potro tem tamanho variável); no PC, três avisos empilhados podem rolar; avisos na tela com os textos novos e
  `harasProblems` com as frases antigas como guarda das ações que gastam; sem cavalo que possa cruzar, o cartão diz "As
  chances do potro aparecem aqui quando houver um casal."
- 2026-12-22 · A gaveta nasce nos dois ramos (Haras e ficha do cavalo) com a mesma assinatura; a ficha entra primeiro
  na `main` e o Haras une as duas depois — combinado pela coordenação para não travar nenhuma das duas frentes; o
  risco é o git aceitar as duas funções sem conflito (`docs/memoria/sistemas/haras.md`).
- 2026-12-22 · As duas gavetas viraram uma: a marcação, o id do título e o nome do ✕ ("Fechar <título>") são os da ficha; a
  folha e o painel fixo do Haras são modos dela. O cache do pasto foi a cinco cenas — o Estábulo e a ficha usam três e o Haras mais uma
  (no PC, duas), e com quatro não sobrava folga para a que muda de tamanho.
- 2026-12-22 · No nascimento, o potro sai uma escala inteira abaixo da dos pais, e os pais na maior que cabe: o potro
  entre eles, na frente das pernas quando falta largura, sem cobrir cabeça nem tronco e sem nada sob a faixa ou o Voltar —
  escolha do Vinicius: o potro (Nv 1) saía maior que os pais, e não há arte de potro; o anel dourado encolhe com ele
  (`Pasto.trio`).
- 2026-12-21 · Ficha do cavalo, F1: **proposta A, "pasto com gaveta"** (Vinicius: "Seguir com a A") — o cavalo no pasto de
  dia do Estábulo, uma placa só com a identidade e cinco ladrilhos (Pontos, Skills, Peças, Dados, Mais); cada ladrilho abre
  uma gaveta e, no PC, a seção fica no painel da direita. Motivo: atende ao pedido dele (fundo de corrida de cavalos,
  informação em menus, cavalo com o movimento do pasto), a 1ª tela cabe sem rolagem (780 px contra 1.533) e é a escolha de
  dois dos três pareceres de fora. B (painel fixo) e C (ficha dentro do Estábulo) ficam descartadas por ora. F2 a F12
  ainda sem resposta; estudo e prévia em `docs/superpowers/specs/anexos/2026-12-21-ficha-cavalo-previa/estudo.md`.
- 2026-12-21 · Ficha do cavalo, **F2 a F12 aprovadas na recomendação** (Vinicius: "Aceito todas"). Detalhe e motivo de cada
  uma em `docs/superpowers/specs/anexos/2026-12-21-ficha-cavalo-previa/estudo.md`:
  - F2 · pelo nome do cavalo a ficha abre no menu; pelos atalhos "Pontos" e "Equipar" do Estábulo abre na seção — tira o
    toque a mais sem sujar a 1ª tela.
  - F3 · Pontos com seletor ×1/×5/×10 e um "+" por status — 18 botões viram 9; Desfazer e Confirmar em dois toques ficam.
  - F4 · o cenário é o pasto de dia do Estábulo — já existe; nada de arte paga.
  - F5 · "Tornar ativa" na placa quando o cavalo não é o ativo; "Renomear" e "Liberar" em Mais — ação frequente à vista, a
    sem volta guardada.
  - F6 · a seção de aparência e linhagem se chama "Dados" — "Ficha" repetia o nome da tela.
  - F7 · setas para trocar de cavalo dentro da ficha, já nesta etapa.
  - F8 · com rascunho de pontos, sair da seção pergunta antes de descartar — hoje descarta em silêncio.
  - F9 · tocar no cavalo faz ele pastar, com a animação que já existe.
  - F10 · "‹ Estábulo" no canto de cima à esquerda é o formato único de voltar das telas filhas; o rótulo diz de onde a
    pessoa veio (linguagem comum com o Haras, v2).
  - F11 · no celular, a gaveta aberta mostra as cinco seções em ícones ao lado do ✕ — troca de assunto sem fechar
    (sugestão do Gemini).
  - F12 · o custo do próximo ponto aparece ao lado do "+" quando passa de 1 — só interface; a regra do custo não muda.
- 2026-12-21 · Ficha do cavalo: plano de implementação aprovado (`docs/superpowers/plans/2026-12-21-ficha-cavalo-pasto-gaveta.md`),
  execução por subagentes (Opus implementa, Fable revisa). A gaveta é a peça comum com o Haras (`gavetaHtml`), no modo
  embutido — para não nascerem duas gavetas no jogo.
- 2026-12-22 · Ficha do cavalo, decisões da execução do plano (tomadas pelo Claude; o Vinicius pode rever):
  - "‹ Estábulo" numa ficha aberta por atalho devolve o foco ao atalho (`ui.montaria.entrada`), não ao nome.
  - A meta "até 12 controles" conta só dentro da ficha (`.ficha-tela`); com a casca do app ela não fechava com a prévia.
  - A meta "os 7 status numa tela" caiu: Pontos rola dentro da gaveta.
  - Liga fica só em Dados. A 360 × 640 a cena fechada é a de 190 px.
  - Sair pela barra de abas do app ou pelo Perfil descarta o rascunho sem perguntar (navegação do app).
  - Toque no cavalo: um 2º toque durante o pastar é ignorado; sem os moldes o botão some; enquanto os quadros são
    montados o botão existe e não responde; no PC o pastar continua ao abrir ou fechar a seção.
  - Altura da cena: a reserva de placa + ladrilhos acompanha a largura (a 320 × 568 a cena é a de 250 px); no PC a
    conta é `alt − 80`.
  - Consertos visuais de defeito claro (faixa vazia a 320, seta colada no voltar, cavalo sob o selo, "‹" em pixel,
    placa que crescia no PC) entraram sem perguntar um a um.
- 2026-12-22 · Ficha do cavalo, revisão visual (Tarefa 7): o Vinicius aceitou as dez recomendações. Peças abre pelos
  slots, com "Como funciona" recolhido; a pergunta de descartar diz "Manter rascunho"; "Torrões: N de 10" com a letra
  de antes; "Sugerido" na linha do "por toque"; "sobram N" também no rodapé; uma coluna de 900 a 1179 px, com o miolo
  da gaveta até 560 px; o ⓘ de cada status fica; o bloco recolhido de Pontos só aparece com o que usar; a sobra em
  celular alto fica; o motivo do "Liberar" indisponível aparece embaixo do botão.
- 2026-12-22 · Haras: os textos de Detalhes › Chances passam para as frases simples da prévia (títulos "Raridade", "Estrelas"
  e "O que move as chances"; "Nível dos pais" no lugar de "Nível efetivo"; "ponto" no lugar de "p.p.") — escolha do
  Vinicius ("Sim, troque"); só texto, nenhuma conta muda. O que a prévia não cobria e ficou: o total das estrelas
  contando subir e descer de raridade, a Sorte 31 de genética nos dois pais e a frase para pais de raridades diferentes
  ("Se o potro nascer Comum, a menor raridade dos pais"). O que a prévia tinha e saiu: "(só por despertar)" na frase do
  Mítico, que fica "Mítico não nasce de cruzamento." — o despertar não existe no jogo (já tinha saído em `cd932840`).
  O "até" da frase antiga da Sorte ficou ("até +1,7 ponto"), embora a prévia não o tivesse: com pais Lendários ou ★★★
  não há para onde subir, e sem ele a frase prometeria o que não acontece.

## 2026-12-24 · Expedição e ginásios: proposta A, Ilha viva (E1)
- **Decisão do Vinicius** (pela sessão de coordenação; palavras dele: "A, Ilha viva"): a aba Expedição vira o mapa da ilha com o cartão
  "Próximo desafio". Só a E1 foi decidida; E2 a E10 seguem a recomendação do estudo até ele confirmar, junto com o plano
  (`docs/superpowers/plans/2026-12-24-expedicao-ilha-viva.md`).
- **Time sugerido (E3), correção do estudo:** a ordem "elemento primeiro, depois Poder" escolhe o cavalo que mais vence em 91% dos
  pares medidos; Poder × 1,04 com vantagem e ÷ 1,04 com desvantagem (`GYM.vantagem`), em 99% (156 pares, 150 corridas por cavalo,
  contra Grama 3, Água 3 e Fogo 3). O plano usa a segunda. Não é regra nova: só ordena a sugestão, sem simular.
- **Plano aprovado (2026-12-24, "Sim, aprovo"):** E2 a E9 como recomendadas. **E10 ajustada:** a aba acende com a revanche ou com o
  baú cheio (a coleta de agora já perderia item, `afkPrevia().perdidos`), porque com qualquer prêmio ficaria acesa quase sempre.
- **Entrega 1, como ficou (E1 a E7):** duas entregas, o desafio primeiro (E2); o preparo abre com o time sugerido no topo da lista,
  na ordem dele, e a ordem das linhas só muda ao abrir e no "Sugerir", para nada pular debaixo do dedo (E3); insígnia em tela própria,
  com "Receber" (E4); rival como "Nº cavalo" em toda tela do desafio, inclusive em "Rival e pista" (E5); derrota com motivo e dica,
  sem o ícone do dado, porque não foi sorte (E6); "Pular para o resultado" menor, embaixo de "Largar" (E7).
- **Revisão visual da Entrega 1 (Fable, pela coordenação):** o motivo do time cheio aparece uma vez só; o cavalo do jogador fica inteiro
  na cena em qualquer altura; a sobra de altura do duelo é repartida por igual. O caractere "ⓘ" saiu do botão da pista: não está nas
  fontes do jogo, e o navegador gastava ~11 ms na 1ª abertura procurando outra. No lugar, a peça de pixel (`.peca-i`).
- **Entrega 2, como ficou (E8 a E10; 2026-12-27):** "Treino", sem "AFK", em tudo o que o jogador lê; os nomes internos e o modo DEV
  ficam, e o selo das peças é "só no Treino" (E8). "Cavalos selvagens · em breve" saiu até existir (E9). A aba acende com a revanche
  livre ou com o baú cheio, menos quando ela está aberta (E10).
- **Capturas oficiais iguais a cada vez:** nelas, a seed do save novo é fixa (só no `ui-test`, só ao gravar em `prototype/screens/`), e
  com `?quadro=` a ilha e a trilha não andam as brasas, a fumaça e as folhas. Era isso que mudava uns 3 pixels em `final-25-trilha`:
  as partículas andavam pelo tempo real mesmo com o quadro parado. O que está em corrida ou em viagem ainda varia.
- **`expedicao-mapa` roda em série** no `ui-test-paralelo`: mede tempo por quadro, e em paralelo falhava pela carga.

## 2026-12-28 · Loja e Mochila: proposta B, vitrine e grade
- **Direção (escolha do Vinicius):** a Mochila vira grade com três filtros e a Loja vira vitrine. Estudo e plano:
  `docs/superpowers/specs/2026-12-28-loja-mochila-estudo.md` e `docs/superpowers/plans/2026-12-28-loja-mochila-vitrine-e-grade.md`.
- **Plano aprovado ("Sim, aprovo"):** L2, L3 e L5 a L11 como recomendadas. **L4 (confirmar compra de
  1.000 de Ouro ou mais) aprovada no mesmo dia** ("Sim, quero a confirmação nas compras caras"): a compra é cara e um toque errado
  custa muito. No jogo desde a Entrega 2 (`LOJA_CONFIRMA_DE` no `game.js`); hoje só pega a Estrela de treino. Abaixo disso, um toque.
- **L1 a L3, L5, L6, L10 e L11, no jogo (Entrega 1):** duas entregas, a Mochila primeiro; o que falta fica recolhido em "Ainda não tem"; o cavalo se
  escolhe já na ficha do item; a Pedra Negra aparece na grade (só para ver e ir a Peças).
- **L7 a L9 e L11, no jogo (Entrega 2):** a Rédea nova saiu da vitrine (não se vende; a ficha dela na Mochila diz de onde vem); nada
  de Gemas aparece; a cena da Loja virou a faixa de 64 px; no PC, a vitrine à esquerda e a ficha fixa à direita.
- **Toque duplo no preço compra um só** e a compra feita em outra aba atualiza a Loja no lugar (antes, o jogo ia para o Rancho).
- **O resultado do uso fica na ficha até fechar**, também no último item ("Era o último."). Motivo: fechando sozinha, o jogador não lia o
  que o Cupom ou o Manual sortearam. O botão "Usar outro" poupa reabrir a ficha.
- **O save de outra aba é adotado ao escolher o cavalo**, não ao abrir a ficha: olhar um item não grava nada.

## 2026-12-28 · Correr, sala e resultado: proposta B, cartão do páreo
Estudo `docs/superpowers/specs/2026-12-28-correr-sala-estudo.md`; plano `docs/superpowers/plans/2026-12-28-correr-sala-cartao-do-pareo.md`,
com o texto inteiro das decisões C1 a C22 no topo.
- **C1, proposta B:** escolhida pelo Vinicius. **C2 a C22 aprovadas com o plano** ("Sim, aprovo"), como recomendadas. Nenhuma muda regra;
  R1 a R3 (o relógio, os 12 s e a entrada antes da sala) ficam como estavam.
- **No jogo desde a Entrega 1 (a sala e a aba Correr):** C3 (teto do prêmio em cada entrada), C4 e C5 (trocar de cavalo em gaveta), C6
  (barra de Poder: o mais forte cheia, o mais fraco metade), C7 e C8 (sem raridade; tocar no rival não abre nada), C9 (avisos em "Como
  funciona ›"), C14 (nº do páreo na gaveta da pista), C17 (frase de compromisso para todos), C18 ("‹ Sair · larga e cobra"), C19
  ("Trocar" na sua linha), C20 (lista baixa com 7 ou 8) e C21 no celular (mapa na gaveta, miniatura no ladrilho).
- **Ficam para a Entrega 2:** C10 a C13 e C22 (o resultado), C15 e o resto da C21 (o PC em duas colunas, com o mapa aberto).
- **O teto é 158, 315 e 788 nas dez primeiras salas**, e não 157, 315 e 787 como dizia o plano: a sobra do arredondamento vai para o 1º
  lugar (`RaceSim.payouts`). A tela usa a conta do jogo, então mostra o que se paga de verdade.
