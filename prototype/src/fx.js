/*
 * MMORPG Horse — efeitos da corrida (protótipo descartável): window.RaceFx.
 *
 * Só apresentação. Nada daqui volta para a simulação (RaceSim): a tela lê o resultado pronto e
 * desenha por cima. Sem Math.random e sem estado sorteado: tudo é função do tempo de simulação
 * (simT; na natureza, o tempo real da tela), do índice (corredor ou partícula) e de hashes fixos da
 * seed. O módulo tem duas partes, nesta ordem:
 *
 * ============================== FUNÇÕES PURAS ===============================
 * Sem DOM e sem canvas; testadas no Node por tools/fx-test.js.
 *
 *   RaceFx.timeline(sim, racers, escala) -> [{ kind, t0, t1, racer, ... }] ordenada por t0 (estável).
 *     Uma lista de efeitos montada UMA vez por corrida a partir de sim.events. Hoje:
 *       'dado' { t0: ev.t, t1: ev.t + 2.4·escala, racer: winner, winner, rolls (cópia), changed,
 *                weather, escala, frase }   — um por evento 'dado'. frase = o efeito, como na narração: o trecho
 *                de ev.text depois de ' — ' ('o sol abre!', 'o clima segura!'…).
 *       'skill' { t0: ev.t, t1, racer, skillId, icon, clima, element, cavalo, nome, nomeCurto, rank (1..5, do evento), silks, raia,
 *                escala } — um por
 *                evento 'skill'. t1 = t0 + duração do efeito real da simulação (durationS; ou o
 *                tempo para o cavalo andar distanceM pelos frames; ou até sair do bloco se
 *                blockScoped; sem duração, o mínimo), limitada a [1.5, 7]·escala. A skill é achada
 *                pelo trecho ' ativou <Nome>!' do texto do evento entre as skills do cavalo
 *                (racers[i].horse.skills). element = o da skill; no desenho, 'geral' usa o elemento do
 *                cavalo (campo cavalo). clima = 'sol'|'chuva'|'nevoa' (do trigger weather:*) para o ícone.
 *                silks e raia (1..n) vêm de racers e servem ao balão (borda e número na cor da raia).
 *       'skill' com typeSkill: true — um por evento de skill de TIPO (ev.typeSkill, entrada no terço): o
 *              balão (e a faixa central do jogador) dessa entrada. skillId/nome = GameData.TYPE_SKILLS do corredor
 *              (achada pelo id de sim.racerInfo[i].typeSkill; sem id, pelo elemento do cavalo), nomeCurto = o
 *              `short` do catálogo, element = o tipo, icon = 'chama' | 'folha' | 'onda', from/to = o terço (m),
 *              t1 = t0 + 1.5·escala. Corredor sem racerInfo.typeSkill: nenhum item. A tela não usa esse item
 *              para contorno nem rastro: o efeito do terço inteiro é a drawTypeAura (pela typeZone).
 *       'garra' { t0: ev.t, t1: finishTime + 0.6, racer, icon, element, silks, raia, escala }   — um por evento 'garra'.
 *       'cansou' { t0: ev.t, t1: t0 + 1.5·escala, racer, silks, raia, escala }   — um por evento 'cansou'.
 *     Balão, faixa central do jogador e "CANSOU" duram 1.5·escala a partir de t0 (BALAO.dur).
 *     escala (padrão 1) = segundos de simulação por segundo real em x1. As janelas do Dado (2,4 s,
 *     câmera lenta de 0,8 s, giro de 0,4 s, novo giro até 0,64 s) estão em "segundos de
 *     apresentação": com escala 1 são segundos de simulação; a tela passa a sua escala de
 *     reprodução (sim.duration / duração real alvo, ~3,6–4,8). Em segundos reais (x1): câmera lenta
 *     ~2 s, giro ~1 s, novo giro até 0,6 s, brilho do vencedor ~2 s e faixa ~3,6 s (spec §5).
 *
 *   RaceFx.skillIcon(skill) -> 'vel'|'ace'|'folego'|'curva'|'subida'|'dado'|'clima'|'garra' (os itens de skill de
 *     tipo usam 'chama' | 'folha' | 'onda', desenhados como os outros ícones de 8×8)
 *     Primeira chave presente em skill.effect, nesta ordem: speedMult→vel, accelMult→ace,
 *     staminaRestore→folego, drainMult(<1)→folego, curveBonus→curva, hillBonus→subida,
 *     hillDrainMult→subida, extraDice→dado, weatherBonus→clima, garraBoostBonus→garra,
 *     garraBoostBonus→garra; nenhuma (ou sem skill) ⇒ 'vel'.
 *   RaceFx.nomeCurto(nome, short) -> texto do balão: o nome inteiro em maiúsculas se couber em 12
 *     letras; senão o campo opcional `short` do catálogo (data.js), ou, sem ele, o nome cortado
 *     em palavras inteiras seguidas de "." na última que sobrar.
 *   RaceFx.nomeEmLinhas(nome, larguraMax, linhasMax, curto) -> [linha] (maiúsculas; spec 3c §5): o nome inteiro numa
 *     linha se couber em larguraMax pixels de arte (a tela usa BALAO.textoMax); senão em duas, quebrando entre palavras
 *     (as linhas mais equilibradas que caibam); com linhasMax < 2 (raia estreita demais) ou sem quebra que caiba,
 *     [nomeCurto(nome, curto)] (curto = o short do catálogo).
 *   RaceFx.typeZone(typeSkill, pos) -> fração (0..1) já percorrida do terço [from, to) da skill de tipo
 *     (sim.racerInfo[i].typeSkill = { id, name, from, to }, metros fracionários) no metro pos, ou null fora
 *     dele, sem skill de tipo ou com dado torto (from/to não numéricos, to ≤ from, pos inválido).
 *   RaceFx.typeSkillOf(sim, i, horse) -> { el, id, name, short, from, to } | null: a skill de tipo do corredor i,
 *     resolvida como no item da timeline (terço de sim.racerInfo[i].typeSkill; elemento e nome curto do catálogo
 *     pelo id, ou pelo elemento do cavalo). A tela usa o mesmo el para a aura (uma fonte só).
 *   RaceFx.ELEM -> cores claras dos elementos (balão, contorno, aura e terços do minimapa).
 *   RaceFx.iconeDe(item) -> nome do ícone desenhado: item.icon, mas 'clima' vira 'sol'|'gota'|'nevoa'
 *     pelo trigger da skill (weather:sol, weather:chuva, weather:nevoa).
 *
 *   RaceFx.setIconImages(mapa) -> troca o cache de ícones PNG ({ nome: imagem já carregada }); {} esvazia.
 *   RaceFx.iconImage(nome) -> a imagem do cache ou null.
 *   RaceFx.iconNameOf(item) -> nome do ícone PNG de um item de balão: 'sk-tipo-<elemento>' (skill de tipo),
 *     'sk-<skillId>', 'cl-<clima>', ou null (Garra, cansou, sem id: ficam com o ícone em código).
 *   RaceFx.drawIconPng(ctx, nome, x, y, lado, S) -> boolean: desenha o PNG em lado·S px (sem suavização)
 *     só se estiver no cache e lado·S >= 16; senão não desenha nada e devolve false (quem chama usa o
 *     desenho em código de sempre). Só desenho: a simulação não depende disso.
 *
 *   RaceFx.skillBannerLayout(texto, artW, S, temImg, textW) -> { fs, icone, x, w, h, iconX, iconDy, textX, textDy }:
 *     geometria (em px lógicos) da faixa de skill do jogador no centro da pista; textW(str, escala) mede o texto.
 *     fs = 2 se couber (contando o ícone, quando ele vai ser desenhado), senão 1; se nem assim couber com
 *     ícone, o ícone sai. icone = temImg && 8·fs·S >= 16 (mesma guarda do drawIconPng): só então a largura
 *     8·fs + 2 é reservada. Sem ícone é a faixa de sempre (w = textW + 8, h = 5·fs + 6). x é a borda esquerda
 *     da caixa; iconX = x + 4; textX é o centro do texto; iconDy/textDy são os recuos verticais dentro da caixa.
 *
 *   RaceFx.slowFactor(tl, simT, reduced) -> 0.4 dentro de [t0, t0 + 0.8·escala] de cada 'dado'
 *     ([t0, t0 + 0.4·escala] se reduced), senão 1. A tela usa slowK = min(slowK, slowFactor).
 *
 *   RaceFx.diceState(item, simT, reduced, racer) -> { fase, brilho, dourado, tempo, reduced }
 *     racer = índice do corredor (padrão: item.racer, o vencedor). Com d = (simT − t0) / escala:
 *       'gira'   em [0, 0.4)              (pulada se reduced)
 *       'regira' em [0.4, 0.64)           só para rolls[racer].rerolls > 0 (pulada se reduced)
 *       'mostra' até 2.4                   'fim' fora de [t0, t1)
 *     brilho (0..1) só do vencedor: pulsa em [0.64, 2.4] (fixo em 1 se reduced, desde t0);
 *     dourado = o vencedor já foi revelado (plaquinha dourada). tempo = segundos reais desde t0
 *     em x1 (a câmera lenta descontada): é o relógio das animações do dado e das faíscas.
 *
 *   RaceFx.diceLabels(roll) -> { marca, best: '87', outros: ['42'] }  (outros = os demais dados, na
 *     ordem rolada; marca '↻' quando houve desempate: a simulação reescreve dice/best de quem empatou
 *     no topo e o valor empatado não fica no evento, então o número mostrado é o da nova rolagem).
 *   RaceFx.badgeSize(roll)  -> { w, h } em pixels de arte do retângulo da plaquinha (com a pontinha).
 *   RaceFx.diceRevealed(item, simT, reduced) -> boolean: o vencedor do Dado já foi revelado (reduced, ou
 *     d = (simT − t0)/escala >= DADO.regira: os dados pararam; o mesmo instante da plaquinha dourada).
 *   RaceFx.bannerLayout(item, racers, lay, me, embaixo) -> caixa da faixa grande do Dado em pixels de arte
 *     ({ x, y, w, h, linhas, fs, ... posições }); lay = layout da tela da corrida ({ artW, artH, hudH }); me = índice do
 *     jogador. linhas (maiúsculas): 'MAIOR DADO: <nome do cavalo> <best>', a frase, e 'VOCÊ TIROU <best do
 *     jogador>' só quando o vencedor não é o jogador (sempre o best: com dois dados ou desempate, o que valeu).
 *     Centrada, logo abaixo do painel do topo (y = hudH + 2) ou, com embaixo (a tela decide, para não cobrir o cavalo
 *     do jogador), encostada na borda de baixo da pista (y + h = artH − 2), do mesmo tamanho; o nome e o número em escala fs = 2 se a linha 1
 *     couber na pista, senão 1; o "VOCÊ TIROU" ao lado da frase quando cabe, senão numa linha embaixo.
 *   RaceFx.layoutBadges(rects, W, H, fixos) -> rects (cópias, mesma ordem): cada um preso a
 *     [0, W] × [0, H] e, na ordem do y desejado, deslocado na vertical (para cima no empate) até não
 *     sobrepor os já colocados nem os fixos (obstáculos que não se movem e não voltam, como a
 *     etiqueta "◀VOCÊ"), com 1 px de folga. Sem altura para empilhar, vai para o lado. Unidade livre.
 *
 *   RaceFx.wind(seed) -> { intensity: 'calmo'|'brisa'|'ventania', dir: 1 | -1 }   (vento, só visual)
 *     Hash próprio da seed (sal fixo; não chama nenhum fluxo de números da simulação): calmo 35 %,
 *     brisa 40 %, ventania 25 %; dir (1 = para a direita) por outro hash. O modo DEV pode forçar (L.dev.wind).
 *   RaceFx.rainSlant(wind) -> dx por dy dos pingos (calmo 0,12 · brisa 0,35 · ventania 0,75, com o sinal de dir).
 *   RaceFx.NATUREZA (tetos por tela), RaceFx.RAIN (velocidade, cores), RaceFx.SOMBRA_NUVEM (cor das sombras).
 *
 *   RaceFx.curveRuns(curves) -> [[a, b], …] (cópias): as sequências de curva do DESENHO — junta os intervalos
 *     [a, b] (metros; cond.curves, um por bloco 'curva') em que a é o b do anterior (|Δ| < 1e-6). A simulação
 *     continua por bloco; o mapa, o minimapa, a pista lateral e as placas tratam blocos de curva colados como
 *     uma curva só. Não muta a entrada; null ⇒ [].
 *   RaceFx.trackPath(blocks) -> { pts: [[x, y], …], ms: [metros de cada ponto], giroTotal (graus),
 *                                 segs: [{ type, i0, i1 }], distance, bbox: { x0, y0, x1, y1, w, h } }
 *     O traçado visto de cima, em metros e coordenadas de tela (x para a direita, y para baixo). Um ponto a
 *     cada ~10 m (cada bloco em passos iguais; as pontas dos blocos são pontos). Rumo inicial 0° (para a
 *     direita); reta e subida em linha reta; cada SEQUÊNCIA de blocos 'curva' colados (como curveRuns) gira no
 *     sentido anti-horário (na tela) clamp(comprimento da sequência / 150 × 90, 45, 180) graus, distribuídos
 *     por metro (cada passo de comprimento d gira g·d/L; meio giro antes e meio depois de cada passo).
 *     giroTotal = soma dos giros das sequências. segs: um por bloco, com os índices dos pontos das pontas.
 *   RaceFx.pathAt(path, m) -> [x, y] no metro m (interpolado; preso entre a largada e a chegada).
 *   RaceFx.curveOffset(curves, m) -> px de arte, por SEQUÊNCIA [a, b] (intervalos colados da lista, em ordem,
 *     contam como um só): −6 × sen(π/2 × min(1, (m − a)/R, (b − m)/R)), R = min((b − a)/2, CURVA.rampa = 120 m)
 *     — o mesmo −6·sen(πu) de sempre até 240 m; numa curva mais longa o arco fica inteiro no meio (platô).
 *     0 fora e nas pontas. É a INTENSIDADE da curva (−curveOffset/6, de 0 a 1, com a rampa de entrada e saída);
 *     o desenho usa curveOffsetTela.
 *   RaceFx.curveOffsetTela(curves, m, cam) -> px de arte: o arco da pista NA TELA (escolha do Vinicius em
 *     2026-11-18, "as pontas mais altas"): com cam = { c: metro no meio da tela, meia: meia largura da tela em
 *     metros }, −CURVA.tela × k × u², u = (m − c)/meia preso a −1..1 e k = −curveOffset(curves, c)/CURVA.arco
 *     (a intensidade no meio da tela). O meio da tela fica onde está e as pontas sobem até CURVA.tela px; numa
 *     curva longa o arco fica na tela o tempo todo. 0 sem cam ou com o meio da tela fora de curva. A pista
 *     lateral (Sprites.drawTrack) sobe −round(curveOffsetTela) por coluna; a tela soma o mesmo no y dos cavalos
 *     (as duas recebem curveRuns(cond.curves) e o mesmo cam).
 *   RaceFx.CURVA = { arco: 6, arquibancada: 10, rampa: 120, tela: 20, … } (arco: a escala da intensidade;
 *     arquibancada/arco: quanto a arquibancada sobe a mais que a pista; rampa: metros da entrada e da saída;
 *     tela: pixels de arte que as pontas da tela sobem; giros do traçado).
 *
 *   RaceFx.CAMERA, camZoomAlvo, camEsquerda, camSuaviza: a câmera da corrida (ajustes 1, 2026-11-23, pedido do
 *     Vinicius): centrada no jogador (o meio do corpo no meio da tela; o focinho CAMERA.nariz px à direita), perto
 *     (CAMERA.max px de arte por metro) e afastando para caber os rivais a até CAMERA.limite metros, à frente (o focinho
 *     até Wa − CAMERA.frente) ou atrás (a cauda, CAMERA.cauda px atrás do focinho, a partir de CAMERA.borda); quem passa
 *     do limite não força mais zoom e aparece pela seta da borda. Os cavalos e o cenário continuam 1:1 na grade de arte
 *     (escala inteira do guia §2): o zoom muda só quantos metros cabem num pixel de arte.
 *     camZoomAlvo(pos, me, Wa) -> px de arte por metro; camEsquerda(p, ppm, Wa) -> metro da borda esquerda;
 *     camSuaviza(atual, alvo, dt) -> a escala do quadro, aproximando o alvo em escala logarítmica (meia-vida
 *     ln2/CAMERA.kAfasta ao afastar, ln2/CAMERA.kAproxima ao aproximar, e pelo menos CAMERA.vMin por segundo, para
 *     chegar ao alvo): sem saltos.
 *
 * ================================= DESENHO ==================================
 * Canvas 2D em pixel art (x, y em px do canvas; S = px por pixel de arte). Precisa de window.Sprites
 * (fonte 3×5). Nenhuma imagem: dados, plaquinhas e faíscas saem de fillRect.
 *
 *   RaceFx.drawDice(ctx, x, y, S, roll, estado, isWinner, simT, cor) -> texto desenhado ('' no giro)
 *     (x, y) = canto do retângulo de badgeSize. 'gira'/'regira': cubo de 9×9 girando (4 quadros) e
 *     quicando; 'mostra': plaquinha com o best (precedido de "↻" se houve desempate) e, depois de um
 *     traço, os outros dados menores (fonte 3×5), na cor do texto (V3, versão B); borda na cor da raia (cor). Vencedor revelado: plaquinha dourada, halo pulsando com o brilho e
 *     faíscas em volta (omitidas em reduced).
 *   RaceFx.drawDiceBanner(ctx, item, racers, lay, S, simT, reduced, me, embaixo, caixa) -> caixa (bannerLayout) ou null fora de
 *     [t0, t1). caixa (opcional) = o bannerLayout já calculado pela tela no quadro (com os mesmos argumentos). Faixa grande do Dado (spec 3c §6): contorno --sombra, friso --ouro e bisel de 1 pixel de arte; ícone
 *     do dado (ui-dado) e do clima (cl-<weather>) em PNG quando no cache. Antes da revelação (diceRevealed falso)
 *     a mesma caixa só com o ícone do dado e "DADO DA SORTE", centrados (escala 2 quando cabe)
 *     (_stats.faixaDadoLinhas = ['DADO DA SORTE']); depois,
 *     as linhas de bannerLayout. Não pisca nem desliza: só troca o conteúdo na revelação. Marca _stats.faixaDado.
 *   RaceFx.lugarLayout(texto, lay, topo, embaixo, base) -> { texto, fs, acento, x, y, w, h, tx, ty, tw } em pixels de
 *     arte: a faixa do lugar na chegada (spec 3c §7), texto em escala 3 se couber na pista (senão 2, senão 1), a
 *     mesma altura para qualquer texto (o acento reservado), centrada; y = topo, ou com embaixo y + h = base (padrão
 *     artH − 2). A tela decide topo, embaixo e base (Ruling 14).
 *   RaceFx.drawPlaceBanner(ctx, B, cor, S) -> B: a moldura da faixa do Dado com o friso e o texto na cor do lugar.
 *     Parada (aparece e some sem animação). Marca _stats.faixaLugar = o texto e faixaLugarCaixa = { x, y, w, h }.
 *
 *   RaceFx.balloonSize(item, pilha, linhas) -> { w, h } em pixels de arte do corpo do balão (altura 11; com linhas de
 *     nomeEmLinhas em duas, BALAO.h2; a pontinha de 3 px fica à esquerda, fora de w). pilha > 0 é a versão compacta
 *     (chip + ícone), que ignora as linhas.
 *   RaceFx.drawBalloon(ctx, x, y, S, item, simT, pilha, linhas) -> true se desenhou. (x, y) = canto do corpo. linhas
 *     (opcional) = o texto do balão de skill (nomeEmLinhas); sem elas, o nome curto numa linha.
 *     Preso à raia do cavalo (a tela põe à frente do focinho): borda e pontinha na cor da seda, chip
 *     com o número da raia, ícone de 8×8 (por código, no estilo dos ícones de status) e o nome curto
 *     na cor do elemento; Garra dourada; cansou cinza ("CANSOU"). Entra subindo 2 px, some em
 *     1.5·escala. pilha 0..2: 0 = o mais novo (texto + pontinha); os outros crescem para a frente.
 *   RaceFx.glow(item, simT, reduced) -> { cor, alpha } | null: brilho do contorno da silhueta
 *     (a tela desenha Sprites.drawHorseSilhouette atrás do cavalo, 1 px de arte nas 4 direções).
 *   RaceFx.drawSkillAura(ctx, box, item, simT, reduced) -> true se está ativo. box = { x, y, w, h, S }
 *     em px do canvas. Linhas de vento atrás para vel/ace/Garra; "+" verde para folego; faíscas nos
 *     cascos para curva. Em reduced não desenha nada (são partículas); o contorno vem do glow.
 *
 *   RaceFx.drawTypeAura(ctx, elemento, x, y, escala, t, reduzido) -> true se desenhou (conta em _stats.auras).
 *     Aura da skill de tipo enquanto o cavalo está no terço (a tela chama quando typeZone ≠ null, fora da
 *     contagem, ANTES do anel dourado e do cavalo: nada cobre o cavalo, o jóquei, o número da raia ou os balões).
 *     (x, y) = canto do sprite em px do canvas (o de Sprites.drawHorse), escala = px do canvas por pixel de arte,
 *     t = relógio em segundos de apresentação (a tela passa simT / escala de reprodução + 0,37·raia). Só
 *     fillRect de cor sólida em pixels de arte inteiros; nada de alfa, gradiente, arco, Math.random ou Date
 *     (tremor das chamas pelo hash). Sempre um contorno parado no chão em volta dos cascos: Fogo e Água = anel de
 *     4 retângulos na cor do elemento; Grama = faixa de raiz marrom-escura com 2 realces claros curtos e as pontas
 *     subindo (5 retângulos; o verde sumiria no gramado). Cores da Grama (AURA.grama) escolhidas pelo contraste
 *     com todos os pisos (o fx-test confere). Fora do reduzido, por cima dele: Fogo = 5 chamas que nascem nos cascos e ficam para
 *     trás + 2 brasas; Grama ("Raízes Firmes") = raiz marrom dominante — 3 raízes que se esticam pelo chão
 *     para trás descendo em degrau, com a ponta clara, uma para a frente e 3 que agarram para cima entre as patas — e 4 folhas claras
 *     de 2×2 com sombra escura e um pixel verde, subindo atrás; Água = onda alta atrás
 *     do casco de trás (crista que sobe e desce, espuma), marolas e gotas. No máximo 30 fillRect (AURA.max).
 *     Elemento sem skill de tipo (neutro, geral, desconhecido): false, nada desenhado.
 *     Ao vivo (escolha do Vinicius em 2026-12-08; aposentou as tiras do PixelLab): com viva = { forma (Sprites.auraDoCavalo
 *     do quadro que vai ser desenhado), vChao (px do canvas por segundo de t que o chão anda sob o cavalo), taxa (fase do
 *     galope, no ciclo do código, por segundo de t), nivel (0 cruzeiro … 1 esforço; a ponte no meio), cam (px que a câmera
 *     andou: a grama presa ao chão), max (a cota de partículas, cotasAura), semente (a raia) } e fora do reduzido, a aura
 *     são partículas no grão das auras (célula = 2 px do molde): Fogo A (chaminhas do contorno de cima, borda que tremula),
 *     Água A (gotas da garupa, da crina, da cauda e dos cascos em apoio, risco, arco e respingo no chão) e Grama v1 (tufo
 *     por pisada e trilha clara presa ao chão). Só fillRect de cor sólida da R64 agrupados por cor; conta em
 *     _stats.aurasVivas, _stats.particulasAura e _stats.auraRects; viva.usadas = as partículas da camada de trás.
 *   RaceFx.drawTypeAuraFrente(ctx, elemento, viva, t, reduzido) -> partículas: a camada da frente, logo depois do próprio
 *     cavalo (só a Água: os brilhos do pelo molhado, no topo do dorso, da garupa e do pescoço, nunca no jóquei, na sela ou
 *     no contorno); dentro da mesma cota (viva.max − viva.usadas).
 *   RaceFx.cotasAura(lista) -> [cota]: lista[j] = é o cavalo do jogador; o jogador até AURA_VIVA.porCavalo (50), os rivais
 *     dividem o resto de AURA_VIVA.orcamento (150 partículas por quadro, guia §9) por igual.
 *   RaceFx.drawNature(ctx, o) — natureza por clima, função de o.t (segundos reais), do índice e da seed
 *     (nada sorteado com estado). o = { weather, wind, t, W, H, P, laneTop, trackBottom, reduced, seed,
 *     cam, camada, lift, surface }: W×H e P em px do canvas; cam = px que a câmera andou (respingos presos ao chão);
 *     surface = piso ('grama'|'terra'|'areia'; tom e alfa do calor por piso, RaceFx.CALOR);
 *     lift(px) = quanto o chão sobe naquela coluna (relevo da subida); camada 'tras' (antes dos cavalos:
 *     calor, respingos, névoa do fundo), 'frente' (depois: véus, sol, pingos, relâmpago, sombras, folhas)
 *     ou omitida (as duas, nessa ordem).
 *       sol: véu quente, brilho em degraus, 3 raios de luz (alfa até 0,15) descendo do sol e faixas de
 *            calor ondulando sobre a pista, traço branco-azulado de miragem (somem em reduced).
 *       chuva: pingos inclinados pelo vento (rainSlant), em dois tons; respingos só em [laneTop,
 *            trackBottom]; relâmpago raro (nunca em reduced). Em reduced: 40 % da velocidade e metade
 *            dos pingos e respingos — anda, nunca congela.
 *       névoa: véu claro e 3 bancos atrás; a camada da frente é drawFogFront. As duas andam com o vento. Com a
 *            paleta da região, cada banco é um miolo em pontilhado de 50% (NATUREZA.nevoaMiolo × P) com bordas de 25%
 *            (nevoaBorda × P) e as pontas em degrau ("pílula"), no grão P (P0 de 2026-12-07: era uma faixa de 2 + 6 + 2).
 *       nublado: véu, sombras de nuvem e nuvens do topo levadas pelo vento.
 *       folhas (e poeira no tempo seco) no sentido do vento: calmo 0, brisa até 10, ventania até 18 por
 *            tela (metade em reduced, e a 40 % da velocidade). Folha de 3×2 px de arte com 1 px mais
 *            escuro, girando em 4 quadros (RaceFx.FOLHA). Nuvens e névoa: ×0,5 / ×1 / ×2,2.
 *     Tetos por tela em NATUREZA (pingos 110, respingos 22, ~2600 fillRect no pior caso): com as folhas da
 *     ventania, ≤ 150 partículas por quadro (guia §9). Na corrida, P = RaceFx.GRAO (2 px da pista por pixel de efeito).
 *   RaceFx.GRAO — o grão do mundo: pixels da pista por pixel de efeito (2: o cavalo do lote 96 tem o dobro da caixa 40×32
 *     para a qual os efeitos foram desenhados). A tela passa GRAO como P da natureza e S da poeira, do rastro, das
 *     partículas de skill e da aura de tipo. O cenário da corrida (camadas, cerca, piso e placas) também é desenhado no
 *     grão (Sprites.drawTrack, o.mundo; decisão B do Vinicius, 2026-12-07); o cavalo fica no pixel da pista.
 *   RaceFx.tetoRaia(kH) -> o teto da altura da raia (px da pista): 26 × (1 + (kH − 1) / 2) (R3, 2026-12-07).
 *   RaceFx.raiasDaPista({ artH, hudH, hudHP, kH, n, compact, grao }) -> { lane, top, bottom, minTop, laneR1 }: a altura da
 *     raia e o topo da pista na tela da corrida (o layout do game.js); o topo num múltiplo de grao.
 *   RaceFx.auraNoCavalo(an, x, feetY, grao) -> { x, y, escala }: onde a aura de tipo vai em volta do cavalo: o meio da
 *     caixa da aura (x 23, entre a garupa 8 e o focinho 38 do desenho antigo) no meio entre an.rear e an.nose, a linha do
 *     chão (AURA.chao) terminando nos cascos (feetY), cada pixel da aura com grao pixels da pista. Sem âncoras: o meio da
 *     caixa antiga.
 *   RaceFx.bustosPodio(W, k, g1, caixas) -> [busto do 2º, busto do 3º]: o pódio em busto da tela de resultado (decisão de
 *     2026-12-08): { corte, w, h, x, espelhado } em px do canvas, múltiplos de k; cada busto sem PODIO_BUSTO.traseira da
 *     caixa (30%) e com PODIO_BUSTO.altura dela (62%), centrado do seu lado do 1º (g1 = { x, w }), nunca dentro da caixa
 *     do 1º nem fora do canvas (se não couber, corta mais da traseira); o 3º espelhado.
 *   RaceFx.fotoChegada(ordem, tempos, eu) -> { vencedor, segundo, dif, apertada, noLance, aba, linha }: a foto de chegada
 *     (decisão de 2026-12-08, versão C híbrida). dif = 2º − 1º nos centésimos; apertada = dif < FOTO_CHEGADA.apertada (0,10
 *     s); noLance = o jogador no top 2 com essa diferença; aba = 'foto' (apertada ou no lance) ou 'podio'; linha = a linha
 *     vermelha no focinho do 1º. FOTO_CHEGADA = { apertada, congelaS (0,4 s de clique na corrida), linha (0,62 da largura) }.
 *   RaceFx.drawFogFront(ctx, o) — faixas de névoa na frente dos cavalos (só weather 'nevoa').
 *   RaceFx.drawTrackMap(ctx, path, box, opts) -> { largada: [x, y], chegada: [x, y], enc } (pixels de arte)
 *     Mapa da pista (sala de largada): o traçado em escala única para caber em box = { x, y, w, h, P } (pixels
 *     de arte; P = pixels do canvas por pixel de arte), linha de opts.linha (2 ou 3) pixels de arte em pixels
 *     inteiros; retas na cor opts.piso, curvas e subidas na cor do tipo (GameData.BLOCK_TYPES); largada =
 *     quadrado claro com borda escura, chegada = xadrez com borda; opts.fundo pinta a caixa antes.
 *     opts.tercos = [{ from, to, cor }] (metros): faixa fina por baixo da linha (linha + 2, 1 pixel de arte
 *     para cada lado), na cor de cada trecho.
 *   RaceFx.drawMiniMap(ctx, path, posM, cores, me, box) -> [{ racer, x, y, tam, contorno }] (pixels de arte)
 *     Minimapa do HUD: os três terços das skills de tipo (TYPE_SKILLS.zone × D, Fogo, Grama, Água na ordem da
 *     pista) numa faixa fina na cor de cada tipo por baixo do traçado (linha 2) e um ponto por cavalo no metro
 *     posM[j] na cor cores[j] — 2×2 com borda escura (não some sobre a linha da mesma cor); o seu (me) 3×3 com
 *     contorno claro, por cima. box = { x, y, w, h, P, piso, fundo }. Marca _stats.minimapa e _stats.tercos.
 *   RaceFx.drawHoofDust(ctx, x, y, S, t, surface, reduced) -> nº de nuvenzinhas (0 fora de terra/areia):
 *     (x, y) = âncora rear do cavalo no chão; a nuvenzinha nasce atrás (x − 1 px de arte) e vai até x − 9,
 *     com o alfa cheio até a metade da vida; tom e alfa por piso (RaceFx.POEIRA), na areia com 1 px de
 *     borda mais escura. 3 por cavalo, 1 em reduced. A tela não chama na chuva.
 *
 *   RaceFx._stats = { dados, faixaDado, faixaDadoLinhas, faixaDadoCaixa, baloes, particulas, msQuadro, quadros, placas, faixaSkill, caixasBaloes, caixasCavalos,
 *                     caixasEtiquetas, faixaLugar, faixaLugarCaixa, natureza, ventoHud, minimapa, auras, tipoAuras, tercos, climaPista }
 *     faixaDado = a faixa grande do Dado foi desenhada no quadro; faixaDadoLinhas = as linhas dela ([] sem faixa);
 *     faixaDadoCaixa = { x, y, w, h } dela em pixels de arte (null sem faixa); faixaLugar = o texto da faixa do lugar
 *     desenhada no quadro ('' se não há) e faixaLugarCaixa = a caixa dela (null sem faixa).
 *     auras = auras de skill de tipo desenhadas no quadro (drawTypeAura; não entram em particulas);
 *     tipoAuras = [{ racer, element }] dessas auras (a tela anota); tercos = trechos pintados no minimapa (3).
 *     natureza = { pingos, respingos, relampago, raios, calor, nevoa, nevoaFrente, sombras, folhas, poeiraCascos }
 *     do quadro (não entra em particulas, que é só dos efeitos de skill e do Dado); ventoHud = 'icone' |
 *     '' (desde o V2 o vento do HUD é sempre ícone; era 'texto' nas telas largas) (o selo de vento que a tela desenhou no HUD); minimapa = true se o minimapa foi desenhado.
 *     climaPista = o clima que a tela usou para desenhar a pista no quadro (chuva, névoa...; '' antes de desenhar).
 *     faixaSkill = texto da faixa central desenhada no quadro ('' se não há); caixasBaloes = [{ racer,
 *     kind, tipo, texto, pilha, x, y, w, h, y0, y1 }] dos balões posicionados (tipo = skill de tipo; texto = o nome
 *     no balão de texto, as linhas juntas com espaço, '' nos compactos) (pixels de arte; y0..y1 = faixa vertical da
 *     raia) e caixasCavalos = [{ racer, x, y, w, h }] dos cavalos visíveis; caixasEtiquetas = [{ racer, x, y, w, h }] das
 *     etiquetas de quem está fora da tela (com a setinha). A tela anota os quatro.
 *     Contadores do quadro atual (zerados por beginFrame) para o ui-test: dados desenhados, faixa
 *     visível, balões, partículas, e placas = [{ racer, numero, vencedor, fase }]
 *     (a tela anota o que desenhou). msQuadro = média do tempo de desenho dos últimos 60 quadros
 *     (endFrame(ms), medido pela tela com performance.now()); quadros = quadros medidos. msQuadro conta só o
 *     JavaScript do desenho (a rasterização do canvas vem depois e costuma custar mais): intervalo =
 *     { med, p95, n } dos intervalos reais entre os últimos 60 quadros (endFrame(ms, agora), agora = o
 *     relógio do requestAnimationFrame; pausas acima de 1 s ficam fora), calculado ao ler.
 *   RaceFx.beginFrame(), RaceFx.endFrame(ms, agora), RaceFx.resetStats(tudo) (tudo: também as médias).
 *
 * UMD: no browser vira window.RaceFx (carregar depois de sprites.js); no Node, module.exports.
 */
(function (root) {
  'use strict';

  // ===========================================================================
  // Constantes (segundos de apresentação; ver escala no topo)
  // ===========================================================================
  var DADO = {
    dur: 2.4,          // plaquinhas e faixa ficam até t0 + 2.4 (brilho do vencedor ~2 s reais)
    lento: 0.4,        // velocidade da corrida na câmera lenta
    janela: 0.8,       // câmera lenta em [t0, t0 + 0.8]
    janelaReduzida: 0.4,
    gira: 0.4,         // cubo girando em [t0, t0 + 0.4)
    regira: 0.64,      // quem teve desempate gira de novo até t0 + 0.64 (e aí o vencedor é revelado)
    pulso: 0.8         // período do brilho do vencedor (segundos reais)
  };
  var BALAO = {
    dur: 1.5,          // balão, faixa central do jogador e "CANSOU": t0 .. t0 + 1.5
    efeitoMin: 1.5,    // contorno/efeito da skill: [1.5, 7]
    efeitoMax: 7,
    garraFim: 0.6,     // a Garra segue até finishTime + 0.6
    sobe: 2,           // pixels de arte que o balão sobe ao entrar
    textoMax: 60,      // largura (pixels de arte) do nome numa linha do balão: a das 12 letras do nomeCurto (Galmuri7)
    h2: 23             // altura do balão com o nome em duas linhas (o de uma linha tem 13): 4 + 7 + 3 + 7 + 2
  };
  var EPS = 1e-6;
  // etapa 2.2 da direção de arte: o texto da pista é a Galmuri7 (maiúscula de 7 e 3 pixels para o acento acima dela);
  // os textos grandes (o nome de quem venceu o Dado, a faixa do lugar, a faixa da skill) são a Galmuri11 Bold
  var FONTE = 'g7', FONTE_G = 'g11';
  var PLACA_H = 11, PONTA_H = 2, GAP = 1;
  var MARCA = '\u21bb', MARCA_W = 6;   // "↻" (a Galmuri não tem: glifo de 5 colunas da fonte 3×5 do Sprites) + 1 de espaço

  // na paleta-mestra (Resurrect 64), pelos papéis do guia §3 (os mesmos tokens do game.css desde a etapa 1b)
  var COR = {
    tinta: '#2e222f', texto: '#c7dcd0', texto3: '#9babb2', painel: '#313638', sombra: '#2e222f',
    ouro: '#f9c22b', ouroClaro: '#fbff86', ouroEscuro: '#f79617', palha2: '#4c3e24', faisca: '#ffffff',
    ganho: '#91db69', cinza: '#9babb2', cinzaClaro: '#c7dcd0', fundoCinza: '#3e3546'
  };
  // cores dos elementos para o balão e o contorno (os tokens do jogo)
  var ELEM = { fogo: '#f79617', agua: '#8fd3ff', grama: '#91db69', neutro: '#c7dcd0' };

  // ===========================================================================
  // Utilidades
  // ===========================================================================
  function hexRgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    var A = hexRgb(a), B = hexRgb(b), o = '#';
    for (var i = 0; i < 3; i++) {
      var v = Math.max(0, Math.min(255, Math.round(A[i] + (B[i] - A[i]) * t)));
      o += (v < 16 ? '0' : '') + v.toString(16);
    }
    return o;
  }
  // a cor da paleta-mestra mais próxima (Sprites.naMestra; sem o Sprites, a própria): para as misturas feitas na hora
  function pal(hex) { var S = sp(); return S && S.naMestra ? S.naMestra(hex) : hex; }
  function rgba(hex, a) { var v = hexRgb(hex); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a.toFixed(3) + ')'; }
  function lum(hex) { var v = hexRgb(hex); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; }
  function frac(x) { return x - Math.floor(x); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function snap(v, P) { return Math.round(v / P) * P; }   // grade de pixels de arte
  // hash inteiro -> [0, 1) (o mesmo misturador do sprites.js): vento e natureza
  function hash(n) {
    n = n | 0;
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    n = n ^ (n >>> 16);
    return (n >>> 0) / 4294967296;
  }
  // Sprites (fonte pixel): no browser, window.Sprites; no Node, carregado só se alguém pedir
  var spNode = null;
  function sp() {
    if (root && root.Sprites) return root.Sprites;
    if (!spNode && typeof module !== 'undefined' && module.exports) {
      try { spNode = require('./sprites.js'); } catch (e) { spNode = null; }
    }
    return spNode;
  }
  // largura em pixels de arte: dígitos têm sempre 3 colunas (+1 de espaço)
  function numW(s) { return textW(String(s)); }
  function textW(s, fonte) { var S = sp(); return S ? S.measureText(s, 1, fonte || FONTE) : Math.max(0, String(s).length * 5 - 1); }
  // altura da maiúscula e o espaço do acento acima dela, por fonte (Galmuri7: 7 e 3; Galmuri11 Bold: 11 e 4)
  function capDe(fonte) { var S = sp(); return S && S.alturaFonte ? S.alturaFonte(fonte || FONTE) : 7; }
  function acentoDe(fonte) { return (fonte || FONTE) === FONTE_G ? 4 : 3; }

  // ===========================================================================
  // Funções puras
  // ===========================================================================
  function copiaRolls(rolls) {
    var out = [];
    for (var i = 0; i < (rolls || []).length; i++) {
      var r = rolls[i];
      out.push({ racer: r.racer, dice: (r.dice || []).slice(), best: r.best, rerolls: r.rerolls | 0 });
    }
    return out;
  }

  // catálogo de skills: window.GameData no browser; data.js no Node (carregado só se alguém pedir)
  var gdNode = null;
  function gameData() {
    if (root && root.GameData) return root.GameData;
    if (!gdNode && typeof module !== 'undefined' && module.exports) {
      try { gdNode = require('./data.js'); } catch (e) { gdNode = null; }
    }
    return gdNode;
  }
  function skillsCatalogo() { var g = gameData(); return g ? g.SKILLS : {}; }

  // ---- skills ---------------------------------------------------------------------------------
  var ICON_ORDEM = [
    ['speedMult', 'vel'], ['accelMult', 'ace'], ['staminaRestore', 'folego'], ['drainMult', 'folego'],
    ['curveBonus', 'curva'], ['hillBonus', 'subida'], ['hillDrainMult', 'subida'], ['extraDice', 'dado'],
    ['weatherBonus', 'clima'], ['garraBoostBonus', 'garra']
  ];
  function skillIcon(skill) {
    var ef = skill && skill.effect;
    if (!ef) return 'vel';
    for (var k = 0; k < ICON_ORDEM.length; k++) {
      var chave = ICON_ORDEM[k][0];
      if (ef[chave] == null) continue;
      if (chave === 'drainMult' && !(ef.drainMult < 1)) continue;   // gastar mais não é fôlego
      return ICON_ORDEM[k][1];
    }
    return 'vel';
  }

  var CURTO_MAX = 12;
  function nomeCurto(nome, short) {
    var n = String(nome || '').toUpperCase();
    if (n.length <= CURTO_MAX) return n;
    if (short) return String(short).toUpperCase();
    var ws = n.split(' '), out = '';
    for (var i = 0; i < ws.length; i++) {      // palavras inteiras; a última que sobra vira abreviatura com "."
      var tent = out ? out + ' ' + ws[i] : ws[i];
      if (tent.length <= CURTO_MAX) { out = tent; continue; }
      var sobra = CURTO_MAX - (out ? out.length + 1 : 0) - 1;
      if (sobra >= 2) out = (out ? out + ' ' : '') + ws[i].slice(0, sobra) + '.';
      break;
    }
    out = out.replace(/ \S{1,2}$/, '');          // não termina em "de", "da"…
    return out || n.slice(0, CURTO_MAX);
  }

  // Nome da skill no balão (spec 3c §5), em maiúsculas: inteiro numa linha se couber em larguraMax (pixels de arte);
  // senão em duas, quebrando entre palavras (a quebra de linhas mais equilibradas que caibam); com linhasMax < 2 (raia
  // estreita demais para duas linhas) ou sem quebra que caiba, [nomeCurto(nome, curto)] — curto é o short do catálogo
  function nomeEmLinhas(nome, larguraMax, linhasMax, curto) {
    var n = String(nome || '').toUpperCase();
    if (textW(n) <= larguraMax) return [n];
    var ws = n.split(' '), melhor = null;
    for (var k = 1; linhasMax >= 2 && k < ws.length; k++) {
      var a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' '), m = Math.max(textW(a), textW(b));
      if (m <= larguraMax && (!melhor || m < melhor.m)) melhor = { m: m, linhas: [a, b] };
    }
    return melhor ? melhor.linhas : [nomeCurto(nome, curto)];
  }

  // a skill do evento: o texto é '<rótulo> ativou <Nome>!'; casa só esse trecho (o rótulo pode ter o nome
  // de outra skill, como um cavalo chamado "Sprint"). Em empate de trechos, a de nome mais longo.
  // T10 (COR-5): o evento traz o skillId desde o RaceSim de 2026-11-27; a busca pelo texto "ativou <nome>!" fica só para
  // eventos antigos, sem o id
  function acharSkill(horse, ev, catalogo) {
    if (ev && ev.skillId && catalogo && catalogo[ev.skillId]) return catalogo[ev.skillId];
    var texto = ev && ev.text;
    var melhor = null, ids = (horse && horse.skills) || [];
    for (var k = 0; k < ids.length; k++) {
      var s = catalogo && catalogo[ids[k]];
      if (s && String(texto).indexOf(' ativou ' + s.name + '!') >= 0 && (!melhor || s.name.length > melhor.name.length)) melhor = s;
    }
    return melhor;
  }

  function blocoDe(blocks, pos) {
    for (var i = 0; i < (blocks || []).length; i++) if (pos < blocks[i].to) return blocks[i];
    return blocks && blocks.length ? blocks[blocks.length - 1] : null;
  }

  // duração (em segundos de simulação) do efeito real da skill; instantâneo ⇒ 0 (o mínimo vale)
  function duracaoSkill(sim, ev, sk) {
    var ef = (sk && sk.effect) || {};
    // rank V: o marco pode mudar a duração (durationS) ou valer até a chegada (untilFinish)
    var m5 = sk && sk.rank5 && rankDe(ev.rank) >= 5 ? sk.rank5 : null;
    if (m5 && m5.untilFinish) { var fimM = sim && sim.finishTimes && sim.finishTimes[ev.racer]; return fimM != null ? fimM - ev.t : BALAO.efeitoMax; }
    if (m5 && m5.durationS && (ef.durationS || !ef.distanceM && !ef.blockScoped)) return m5.durationS;
    if (ef.durationS) return ef.durationS;
    var frames = sim && sim.frames, dt = (sim && sim.dt) || 0.1;
    if (!frames || !frames.length || (!ef.distanceM && !ef.blockScoped)) return 0;
    var i0 = Math.max(0, Math.min(frames.length - 1, Math.round(ev.t / dt)));
    var p0 = frames[i0].pos[ev.racer], alvo;
    if (ef.distanceM) alvo = p0 + ef.distanceM;
    else {
      var b = blocoDe(sim.conditions && sim.conditions.blocks, p0);
      alvo = b ? b.to : p0;
    }
    for (var f = i0; f < frames.length; f++) if (frames[f].pos[ev.racer] >= alvo) return frames[f].t - ev.t;
    var fim = sim.finishTimes && sim.finishTimes[ev.racer];
    return fim != null ? fim - ev.t : BALAO.efeitoMax;
  }

  // ---- skill de tipo ---------------------------------------------------------------------------
  var ICONE_TIPO = { fogo: 'chama', grama: 'folha', agua: 'onda' };
  // a skill de tipo de um corredor: o terço vem da simulação (racerInfo[i].typeSkill) e o nome curto e o
  // elemento, do catálogo (GameData.TYPE_SKILLS, achado pelo id; sem id conhecido, pelo elemento do cavalo)
  function tipoDoCorredor(sim, i, horse) {
    var info = sim && sim.racerInfo && sim.racerInfo[i] && sim.racerInfo[i].typeSkill;
    if (!info) return null;
    var g = gameData(), cat = (g && g.TYPE_SKILLS) || {}, el = null;
    for (var k in cat) if (Object.prototype.hasOwnProperty.call(cat, k) && cat[k].id === info.id) el = k;
    if (!el && horse && cat[horse.element]) el = horse.element;
    if (!el) return null;
    return { el: el, id: cat[el].id, name: info.name || cat[el].name, short: cat[el].short, from: info.from, to: info.to };
  }
  // fração percorrida do terço [from, to) no metro pos, ou null fora dele (ou sem skill de tipo)
  function typeZone(ts, pos) {
    if (!ts) return null;
    var a = ts.from, b = ts.to;
    if (typeof a !== 'number' || typeof b !== 'number' || !isFinite(a) || !isFinite(b) || !(b > a)) return null;
    if (typeof pos !== 'number' || !(pos >= a) || !(pos < b)) return null;
    return (pos - a) / (b - a);
  }

  // a frase do efeito de um Dado, a mesma da narração: o trecho do texto do evento depois de ' — '
  // ("🎲 Brasa tirou 86 — o sol abre!" -> 'o sol abre!'); sem o traço, ''
  function fraseDoDado(txt) {
    var s = String(txt || ''), k = s.indexOf(' \u2014 ');
    return k < 0 ? '' : s.slice(k + 3);
  }

  function timeline(sim, racers, escala) {
    var e = escala > 0 ? escala : 1;
    var out = [];
    var evs = (sim && sim.events) || [];
    var catalogo = skillsCatalogo();
    for (var k = 0; k < evs.length; k++) {
      var ev = evs[k];
      if (ev.type === 'dado') {
        out.push({
          kind: 'dado', t0: ev.t, t1: ev.t + DADO.dur * e, racer: ev.winner, winner: ev.winner,
          rolls: copiaRolls(ev.rolls), changed: !!ev.changed, weather: ev.weather, escala: e,
          frase: fraseDoDado(ev.text)
        });
      } else if (ev.type === 'skill' && ev.typeSkill) {
        // skill de tipo: sempre ativa no terço; o item é só o balão (e a faixa do jogador) da entrada. A aura
        // do terço inteiro é a drawTypeAura, que a tela chama pela posição (typeZone).
        var rT = racers && racers[ev.racer], hT = rT && rT.horse;
        var tp = tipoDoCorredor(sim, ev.racer, hT);
        if (!tp) continue;
        out.push({
          kind: 'skill', typeSkill: true, t0: ev.t, t1: ev.t + BALAO.efeitoMin * e, racer: ev.racer, skillId: tp.id,
          icon: ICONE_TIPO[tp.el] || 'vel', clima: '', element: tp.el, cavalo: (hT && hT.element) || tp.el,
          nome: tp.name, nomeCurto: nomeCurto(tp.name, tp.short), from: tp.from, to: tp.to,
          silks: (rT && rT.silks) || null, raia: ev.racer + 1, escala: e
        });
      } else if (ev.type === 'skill') {
        var r = racers && racers[ev.racer], horse = r && r.horse;
        var sk = acharSkill(horse, ev, catalogo);
        var dur = Math.max(BALAO.efeitoMin * e, Math.min(BALAO.efeitoMax * e, duracaoSkill(sim, ev, sk)));
        var trig = sk && sk.trigger && String(sk.trigger).indexOf('weather:') === 0 ? String(sk.trigger).slice(8) : '';
        out.push({
          kind: 'skill', t0: ev.t, t1: ev.t + dur, racer: ev.racer, skillId: sk ? sk.id : null, icon: skillIcon(sk), clima: trig,
          element: sk ? sk.element : (horse && horse.element) || 'neutro', cavalo: (horse && horse.element) || 'neutro',
          nome: sk ? sk.name : '', nomeCurto: nomeCurto(sk ? sk.name : '', sk && sk.short),
          rank: rankDe(ev.rank),
          silks: (r && r.silks) || null, raia: ev.racer + 1, escala: e
        });
      } else if (ev.type === 'garra') {
        var fim = sim.finishTimes && sim.finishTimes[ev.racer];
        out.push({
          kind: 'garra', t0: ev.t, t1: (fim != null ? fim : ev.t + BALAO.dur * e) + BALAO.garraFim, racer: ev.racer,
          icon: 'garra', element: (racers && racers[ev.racer] && racers[ev.racer].horse.element) || 'neutro',
          silks: (racers && racers[ev.racer] && racers[ev.racer].silks) || null, raia: ev.racer + 1, escala: e
        });
      } else if (ev.type === 'cansou') {
        out.push({ kind: 'cansou', t0: ev.t, t1: ev.t + BALAO.dur * e, racer: ev.racer,
          silks: (racers && racers[ev.racer] && racers[ev.racer].silks) || null, raia: ev.racer + 1, escala: e });
      }
    }
    // ordem por t0, estável (o sort do motor nem sempre é)
    var idx = out.map(function (it, q) { return q; });
    idx.sort(function (a, b) { return (out[a].t0 - out[b].t0) || (a - b); });
    return idx.map(function (q) { return out[q]; });
  }

  function slowFactor(tl, simT, reduced) {
    if (!tl) return 1;
    for (var k = 0; k < tl.length; k++) {
      var it = tl[k];
      if (it.kind !== 'dado') continue;
      var e = it.escala || 1, j = (reduced ? DADO.janelaReduzida : DADO.janela) * e;
      if (simT >= it.t0 - EPS && simT - it.t0 <= j + EPS) return DADO.lento;
    }
    return 1;
  }

  // segundos reais (em x1) desde t0, descontando a câmera lenta
  function tempoReal(d, reduced) {
    var j = reduced ? DADO.janelaReduzida : DADO.janela;
    if (d <= j) return d / DADO.lento;
    return j / DADO.lento + (d - j);
  }

  function diceState(item, simT, reduced, racer) {
    var red = !!reduced;
    var e = item.escala || 1, d = (simT - item.t0) / e;
    var j = racer == null ? item.racer : racer;
    if (d < -EPS || simT >= item.t1 - EPS * e) return { fase: 'fim', brilho: 0, dourado: false, tempo: 0, reduced: red };
    var roll = item.rolls && item.rolls[j];
    var desempate = !!(roll && roll.rerolls > 0);
    var fase;
    if (red) fase = 'mostra';
    else if (d < DADO.gira - EPS) fase = 'gira';
    else if (desempate && d < DADO.regira - EPS) fase = 'regira';
    else fase = 'mostra';
    var tempo = tempoReal(Math.max(0, d), red);
    var brilho = 0, dourado = false;
    if (j === item.winner) {
      if (red) { brilho = 1; dourado = true; }
      else if (d >= DADO.regira - EPS) {
        dourado = true;
        var r0 = tempoReal(DADO.regira, false);
        brilho = 0.5 + 0.5 * Math.cos(2 * Math.PI * (tempo - r0) / DADO.pulso);
        brilho = Math.max(0, Math.min(1, brilho));
      }
    }
    return { fase: fase, brilho: brilho, dourado: dourado, tempo: tempo, reduced: red };
  }

  function diceLabels(roll) {
    var dice = (roll && roll.dice) || [], best = roll ? roll.best : 0, outros = [], tirou = false;
    for (var i = 0; i < dice.length; i++) {
      if (!tirou && dice[i] === best) { tirou = true; continue; }
      outros.push(String(dice[i]));
    }
    return { marca: roll && roll.rerolls > 0 ? MARCA : '', best: String(best), outros: outros };
  }

  // [borda 1][2][↻ 5 + 1 se desempate][best][2]  e, com outros dados: [traço 1][2][o1][3][o2]…[2]  [borda 1]
  // V3, versão B (escolha do Vinicius, 2026-11-30): os outros dados na fonte 3×5 (menores que o melhor), na cor do texto
  function extraW(s) { var SP = sp(); return SP ? SP.measureText(String(s), 1, null) : String(s).length * 4 - 1; }
  function badgeSize(roll) {
    var L = diceLabels(roll), w = numW(L.best) + 6 + (L.marca ? MARCA_W : 0);
    if (L.outros.length) {
      w += 5;
      for (var i = 0; i < L.outros.length; i++) w += extraW(L.outros[i]) + (i ? 3 : 0);
    }
    return { w: w, h: PLACA_H + PONTA_H };
  }

  // V3: a caixa que a plaquinha ocupa de verdade, relativa ao canto dela (dx, dy ≤ 0): a comum é a do badgeSize; a do
  // vencedor dourado inclui o halo (1 px em volta) e as faíscas, que giram numa elipse de raios w/2 + 3 e PLACA_H/2 + 3
  // em volta do meio da placa, com a cruz de 3 px (até 4 px para fora de cada lado)
  function badgeBounds(roll, ouro, reduzido) {
    var bs = badgeSize(roll);
    if (!ouro) return { dx: 0, dy: 0, w: bs.w, h: bs.h };
    if (reduzido) return { dx: -1, dy: -1, w: bs.w + 2, h: bs.h + 1 };   // sem faíscas: só o halo
    var x0 = -4, y0 = -4, x1 = bs.w + 5, y1 = Math.max(bs.h, PLACA_H + 5);
    return { dx: x0, dy: y0, w: x1 - x0, h: y1 - y0 };
  }

  // o vencedor do Dado já aparece? (movimento reduzido: desde t0; senão, quando os dados param: d >= DADO.regira, a
  // mesma condição da plaquinha dourada do diceState)
  function diceRevealed(item, simT, reduced) {
    if (reduced) return true;
    return (simT - item.t0) / (item.escala || 1) >= DADO.regira - EPS;
  }

  // ---- faixa grande do Dado da Sorte (spec 3c §6), em pixels de arte ----
  // Caixa: contorno --sombra (1), friso --ouro (1) e bisel (1) = borda 3; folga 3 dos lados e 2 em cima e embaixo.
  // Linha 1: ícone do dado, "MAIOR DADO:" e o nome + número em escala fs (2 se couber na pista, senão 1), alinhados
  // embaixo. Linha 2: ícone do clima e a frase; "VOCÊ TIROU N" ao lado (depois de " · ") quando cabe, senão numa
  // linha 3. Acento em cima de uma linha pede 3·escala de folga acima dela; cedilha, 1·escala embaixo.
  var ROTULO = 'DADO DA SORTE';   // a faixa antes da revelação (os dados ainda girando)
  var FAIXA = { borda: 3, folgaX: 3, folgaY: 2, gap: 2, icone: 8, gapIcone: 2, pre: 'MAIOR DADO:', gapPre: 3, sep: ' \u00b7 ', margem: 2 };
  function marcasTexto(s) {
    var n = String(s).normalize ? String(s).normalize('NFD') : String(s);
    return { cima: /[\u0300-\u0303]/.test(n), baixo: /\u0327/.test(n) };
  }
  function bannerLayout(item, racers, lay, me, embaixo) {
    var F = FAIXA, rolls = item.rolls || [], w = item.winner, rw = rolls[w] || { best: 0 };
    var r = racers && racers[w], nome = r && r.horse && r.horse.name ? r.horse.name : 'RAIA ' + (w + 1);
    var nn = (nome + ' ' + rw.best).toUpperCase(), frase = String(item.frase || '').toUpperCase();
    var eu = me != null && me >= 0 && me !== w && rolls[me] ? 'VOC\u00ca TIROU ' + rolls[me].best : '';
    var linhas = [F.pre + ' ' + nn, frase];
    if (eu) linhas.push(eu);
    var A = lay.artW, ic = F.icone + F.gapIcone, preW = textW(F.pre), fraseW = textW(frase), sepW = textW(F.sep);
    var euW = eu ? textW(eu) : 0, maxIn = A - 2 * F.margem - 2 * (F.borda + F.folgaX);
    function l1W(f) { return ic + preW + F.gapPre + textW(nn, f); }
    var fonteNome = l1W(FONTE_G) <= maxIn ? FONTE_G : FONTE, fs = fonteNome === FONTE_G ? 2 : 1;
    var juntas = !!eu && ic + fraseW + sepW + euW <= maxIn;
    var inW = Math.max(l1W(fonteNome), ic + textW(ROTULO), ic + fraseW + (juntas ? sepW + euW : 0), eu && !juntas ? ic + euW : 0);
    var bw = inW + 2 * (F.borda + F.folgaX), x = Math.round((A - bw) / 2), y = lay.hudH + 2;
    var cx = x + F.borda + F.folgaX, cy = y + F.borda + F.folgaY;
    // linha 1
    var capN = capDe(fonteNome), capP = capDe(FONTE);
    var m1 = marcasTexto(nn), h1 = Math.max(F.icone, capN), y1 = cy + (m1.cima ? acentoDe(fonteNome) : 0);
    var t1 = y1 + Math.floor((h1 - capN) / 2), fim = Math.max(y1 + h1, t1 + capN + (m1.baixo ? 2 : 0));
    var L = {
      x: x, y: y, w: bw, h: 0, linhas: linhas, fs: fs, fonteNome: fonteNome, juntas: juntas, nome: nn, frase: frase, eu: eu,
      l1: { icone: { x: cx, y: y1 + Math.floor((h1 - F.icone) / 2) }, pre: { x: cx + ic, y: t1 + capN - capP }, nome: { x: cx + ic + preW + F.gapPre, y: t1 } }
    };
    // linha 2 (ícone de 8 e o texto de 7 no meio dele: o acento sobe 3 acima da linha)
    var m2 = marcasTexto(juntas ? frase + eu : frase), y2 = fim + F.gap + (m2.cima ? acentoDe() : 0);
    L.l2 = { icone: { x: cx, y: y2 }, texto: { x: cx + ic, y: y2 } };
    if (juntas) { L.l2.sep = { x: cx + ic + fraseW, y: y2 }; L.l2.eu = { x: cx + ic + fraseW + sepW, y: y2 }; }
    fim = y2 + Math.max(F.icone, capP);
    if (eu && !juntas) {
      var m3 = marcasTexto(eu), y3 = fim + F.gap + (m3.cima ? acentoDe() : 0);
      L.l3 = { x: cx + ic, y: y3 };
      fim = y3 + capP + (m3.baixo ? 2 : 0);
    }
    L.h = fim + F.folgaY + F.borda - y;
    // embaixo (a tela decide, um lugar por Dado): a mesma caixa encostada na borda de baixo da pista, com a margem
    // de cima (2); tudo desce junto
    if (embaixo) {
      var dy = lay.artH - 2 - L.h - y;
      L.y += dy;
      [L.l1.icone, L.l1.pre, L.l1.nome, L.l2.icone, L.l2.texto, L.l2.sep, L.l2.eu, L.l3].forEach(function (p) { if (p) p.y += dy; });
    }
    return L;
  }

  function sobrepoe(a, b) {
    return a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;
  }

  // prev (opcional, V3): { chave: dy } do quadro anterior (chave = rects[i].j; dy = y final − y desejado, já preso à
  // tela). Sem isso, quem desvia depende de quem está mais à esquerda, e duas plaquinhas trocavam de lugar quando os
  // cavalos passavam um pelo outro
  function layoutBadges(rects, W, H, fixos, prev) {
    var out = [], i, k;
    for (i = 0; i < rects.length; i++) {
      var c = {}, src = rects[i];
      for (k in src) if (Object.prototype.hasOwnProperty.call(src, k)) c[k] = src[k];
      c.x = Math.max(0, Math.min(W - c.w, c.x));
      c.y = Math.max(0, Math.min(H - c.h, c.y));
      out.push(c);
    }
    var ordem = out.map(function (r, q) { return q; });
    ordem.sort(function (a, b) { return (out[a].y - out[b].y) || (out[a].x - out[b].x) || (a - b); });
    var postos = [];
    for (i = 0; fixos && i < fixos.length; i++) {
      var f = fixos[i];
      if (f && f.w > 0 && f.h > 0) postos.push({ x: f.x, y: f.y, w: f.w, h: f.h });
    }
    function livre(x, y, w, h) {
      if (x < 0 || y < 0 || x + w > W || y + h > H) return false;
      var cand = { x: x, y: y, w: w, h: h };
      for (var p = 0; p < postos.length; p++) if (sobrepoe(cand, postos[p])) return false;
      return true;
    }
    // memória (V3): 1º quem não desviou no quadro anterior (ou não tem memória) fica no lugar desejado, se livre; 2º quem
    // desviou volta para casa se ela ficou livre, senão repete o mesmo desvio (dy) se ali estiver livre; o resto, o arranjo
    // de sempre. Assim ninguém troca de lugar com a vizinha, e a plaquinha segue o cavalo (o desvio é relativo)
    var feitas = {};
    function temDesvio(r) { return prev && r.j != null && Object.prototype.hasOwnProperty.call(prev, r.j) && prev[r.j]; }
    for (var o0 = 0; prev && o0 < ordem.length; o0++) {
      var r0 = out[ordem[o0]];
      if (temDesvio(r0) || !livre(r0.x, r0.y, r0.w, r0.h)) continue;
      postos.push(r0); feitas[ordem[o0]] = true;
    }
    for (var o1 = 0; prev && o1 < ordem.length; o1++) {
      var r1 = out[ordem[o1]];
      if (feitas[ordem[o1]] || !temDesvio(r1)) continue;
      var y1 = livre(r1.x, r1.y, r1.w, r1.h) ? r1.y : r1.y + prev[r1.j];
      if (!livre(r1.x, y1, r1.w, r1.h)) continue;
      r1.y = y1; postos.push(r1); feitas[ordem[o1]] = true;
    }
    for (var o = 0; o < ordem.length; o++) {
      if (feitas[ordem[o]]) continue;
      var r = out[ordem[o]], y0 = r.y, x0 = r.x;
      if (!livre(r.x, r.y, r.w, r.h)) {
        // alturas candidatas: logo acima / logo abaixo de cada já colocado, e as bordas
        var ys = [0, H - r.h], xs = [x0], p;
        for (p = 0; p < postos.length; p++) {
          ys.push(postos[p].y - r.h - GAP, postos[p].y + postos[p].h + GAP);
          xs.push(postos[p].x - r.w - GAP, postos[p].x + postos[p].w + GAP);
        }
        var melhor = null;
        // 1) só na vertical
        for (p = 0; p < ys.length; p++) {
          if (!livre(x0, ys[p], r.w, r.h)) continue;
          var dy = Math.abs(ys[p] - y0);
          if (!melhor || dy < melhor.custo || (dy === melhor.custo && ys[p] < melhor.y)) melhor = { x: x0, y: ys[p], custo: dy };
        }
        // 2) sem altura para empilhar: também para o lado (deslocar na horizontal custa o dobro)
        if (!melhor) {
          ys.push(y0);
          for (var a = 0; a < xs.length; a++) for (p = 0; p < ys.length; p++) {
            var xx = Math.max(0, Math.min(W - r.w, xs[a]));
            if (!livre(xx, ys[p], r.w, r.h)) continue;
            var custo = 2 * Math.abs(xx - x0) + Math.abs(ys[p] - y0);
            if (!melhor || custo < melhor.custo) melhor = { x: xx, y: ys[p], custo: custo };
          }
        }
        if (melhor) { r.x = melhor.x; r.y = melhor.y; }
      }
      postos.push(r);
    }
    return out;
  }

  // ---- vento (só visual) -----------------------------------------------------------------------
  // Hash próprio da seed, com sal fixo: não chama nenhum fluxo de números da simulação (RaceSim).
  var SAL_VENTO = 0x5f1e7a, SAL_DIRECAO = 0x51ed270b, SAL_NATUREZA = 0x3a7e11;
  var VENTOS = ['calmo', 'brisa', 'ventania'];
  // por intensidade: inclinação da chuva (dx por dy), fator de velocidade de nuvens e névoa, velocidade
  // das folhas (pixels de arte por segundo)
  var VENTO = {
    calmo:    { chuva: 0.12, nuvem: 0.5, folha: 0 },
    brisa:    { chuva: 0.35, nuvem: 1, folha: 22 },
    ventania: { chuva: 0.75, nuvem: 2.2, folha: 52 }
  };
  function wind(seed) {
    var s = Number(seed), u = isFinite(s) ? s >>> 0 : 0;
    var a = hash(u ^ SAL_VENTO), b = hash(Math.imul(u, 0x2c1b3c6d) ^ SAL_DIRECAO);
    return { intensity: a < 0.35 ? 'calmo' : a < 0.75 ? 'brisa' : 'ventania', dir: b < 0.5 ? 1 : -1 };
  }
  // vento válido (padrão: calmo, para a direita)
  function ventoOk(w) {
    return { intensity: w && VENTOS.indexOf(w.intensity) >= 0 ? w.intensity : 'calmo', dir: w && w.dir < 0 ? -1 : 1 };
  }
  function rainSlant(w) { var v = ventoOk(w); return VENTO[v.intensity].chuva * v.dir; }

  // ---- traçado de cima e curvas na pista (só visual) ----------------------------------------------
  // CURVA.arco: pixels de arte que a cerca e as raias sobem no meio de uma curva (pista lateral);
  // CURVA.arquibancada: quanto a arquibancada sobe no mesmo ponto; CURVA.rampa: metros da entrada (e da
  // saída) até o arco inteiro numa curva longa. giro*: graus por curva (traçado).
  // CURVA.tela: pixels de arte que as pontas da tela sobem no meio de uma curva (curveOffsetTela; 2026-11-18)
  var CURVA = { arco: 6, arquibancada: 10, rampa: 120, tela: 20, giroPor150m: 90, giroMin: 45, giroMax: 180, passoM: 10 };
  function giroCurva(len) { return Math.max(CURVA.giroMin, Math.min(CURVA.giroMax, len / 150 * CURVA.giroPor150m)); }

  // Sequências de curva para o DESENHO: junta os intervalos [a, b] em que a é o b do anterior (|Δ| < EPS).
  // A simulação continua por bloco (cond.curves); o mapa, a pista lateral e as placas usam as sequências.
  function curveRuns(curves) {
    var out = [];
    if (!curves) return out;
    for (var i = 0; i < curves.length; i++) {
      var a = curves[i][0], b = curves[i][1], u = out[out.length - 1];
      if (u && Math.abs(a - u[1]) < EPS) u[1] = b;
      else out.push([a, b]);
    }
    return out;
  }

  // Caminho visto de cima, em metros e em coordenadas de tela (x para a direita, y para baixo): rumo
  // inicial 0° (para a direita); reta e subida seguem em linha reta; cada SEQUÊNCIA de blocos 'curva'
  // colados (como curveRuns) gira no sentido anti-horário (na tela) giroCurva(comprimento da sequência)
  // graus, distribuídos por metro: cada passo de comprimento d gira g·d/L (meio giro antes e meio depois do
  // passo, então os pontos das pontas giram meio passo). Um ponto a cada ~10 m (cada bloco em passos
  // iguais, as pontas dos blocos sempre são pontos); segs continua um por bloco.
  function trackPath(blocks) {
    var lista = blocks || [];
    // 1ª passada: a sequência de curvas de cada bloco 'curva' (comprimento total) e o giro total
    var seqDe = [], atual = null, fimAnt = 0, giro = 0, i, b, a, len;
    for (i = 0; i < lista.length; i++) {
      b = lista[i]; a = b.from != null ? b.from : fimAnt; len = b.to - a;
      seqDe.push(null);
      if (!(len > 0)) continue;
      if (b.type === 'curva') {
        if (!(atual && Math.abs(a - atual.fim) < EPS)) { if (atual) giro += giroCurva(atual.len); atual = { len: 0, fim: a }; }
        atual.len += len; atual.fim = b.to; seqDe[i] = atual;
      } else if (atual) { giro += giroCurva(atual.len); atual = null; }
      fimAnt = b.to;
    }
    if (atual) giro += giroCurva(atual.len);
    var pts = [[0, 0]], ms = [0], segs = [], th = 0, x = 0, y = 0, fim = 0;
    for (i = 0; i < lista.length; i++) {
      b = lista[i]; a = b.from != null ? b.from : fim; len = b.to - a;
      if (!(len > 0)) continue;
      var passos = Math.max(1, Math.round(len / CURVA.passoM)), d = len / passos;
      var sq = seqDe[i], g = sq ? giroCurva(sq.len) * len / sq.len : 0, gp = g / passos, i0 = pts.length - 1;
      for (var k = 0; k < passos; k++) {
        th += gp / 2;
        var r = th * Math.PI / 180;
        x += Math.cos(r) * d; y -= Math.sin(r) * d;
        th += gp / 2;
        pts.push([x, y]); ms.push(k === passos - 1 ? b.to : a + d * (k + 1));
      }
      fim = b.to;
      segs.push({ type: b.type, i0: i0, i1: pts.length - 1 });
    }
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var q = 0; q < pts.length; q++) {
      x0 = Math.min(x0, pts[q][0]); x1 = Math.max(x1, pts[q][0]);
      y0 = Math.min(y0, pts[q][1]); y1 = Math.max(y1, pts[q][1]);
    }
    return { pts: pts, ms: ms, giroTotal: giro, segs: segs, distance: fim, bbox: { x0: x0, y0: y0, x1: x1, y1: y1, w: x1 - x0, h: y1 - y0 } };
  }

  // ponto [x, y] do traçado no metro m (interpolado entre os pontos; preso entre a largada e a chegada)
  function pathAt(path, m) {
    var pts = path.pts, ms = path.ms, n = pts.length;
    if (!(m > ms[0])) return pts[0].slice();
    if (m >= ms[n - 1]) return pts[n - 1].slice();
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var md = (lo + hi) >> 1; if (ms[md] <= m) lo = md; else hi = md; }
    var u = (m - ms[lo]) / (ms[hi] - ms[lo]);
    return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * u, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * u];
  }

  // deslocamento vertical (pixels de arte, negativo = para cima) da cerca, das raias e dos cavalos no
  // metro m, por SEQUÊNCIA de curva [a, b] (intervalos colados da lista, em ordem, contam como um só, como
  // curveRuns): −6·sen(π/2 · min(1, (m − a)/R, (b − m)/R)), R = min((b − a)/2, CURVA.rampa) — igual a
  // −6·sen(π·u) até 240 m; numa curva longa o arco fica inteiro no meio (platô). 0 fora e nas pontas.
  function curveOffset(curves, m) {
    if (!curves) return 0;
    for (var i = 0; i < curves.length; i++) {
      var a = curves[i][0], b = curves[i][1];
      if (!(m >= a && m <= b)) continue;
      var j = i;
      while (i > 0 && Math.abs(curves[i - 1][1] - a) < EPS) { i--; a = curves[i][0]; }
      while (j + 1 < curves.length && Math.abs(curves[j + 1][0] - b) < EPS) { j++; b = curves[j][1]; }
      if (!(m > a && m < b)) return 0;
      var R = Math.min((b - a) / 2, CURVA.rampa);
      return -CURVA.arco * Math.sin(Math.PI / 2 * Math.min(1, (m - a) / R, (b - m) / R));
    }
    return 0;
  }

  // O arco da pista NA TELA (escolha do Vinicius, 2026-11-18: "as pontas mais altas"): enquanto o meio da tela está numa
  // curva, a cerca, as raias e os cavalos sobem −CURVA.tela·k·u² pixels de arte, u = posição na tela (−1 na ponta
  // esquerda, 0 no meio, 1 na direita), k = a intensidade da curva no meio da tela (curveOffset normalizado: a mesma
  // rampa de entrada e de saída). cam = { c: metro no meio da tela, meia: meia largura da tela em metros }.
  function curveOffsetTela(curves, m, cam) {
    if (!cam || !(cam.meia > 0) || !curves || !curves.length) return 0;
    var k = -curveOffset(curves, cam.c) / CURVA.arco;
    if (!(k > 0)) return 0;
    var u = Math.max(-1, Math.min(1, (m - cam.c) / cam.meia));
    return -CURVA.tela * k * u * u;
  }

  // ===========================================================================
  // Tela de resultado: pódio em busto (decisão do Vinicius, 2026-12-08)
  // ===========================================================================
  // O 1º inteiro; o 2º e o 3º só em busto: sem os 30% de trás da caixa e com 62% da altura dela, cortado na linha do
  // degrau. Tudo em px do canvas, múltiplos de k (os pixels de arte ficam inteiros, 1:1).
  var PODIO_BUSTO = { traseira: 0.30, altura: 0.62 };
  // bustosPodio(W, k, g1, caixas) -> [busto do 2º, busto do 3º] (null sem o lugar): W = largura do canvas; g1 = { x, w },
  // a caixa do 1º; caixas = [caixa do 2º, caixa do 3º] ({ w, h }). Cada busto = { corte (o que sai da traseira), w, h, x,
  // espelhado (o 3º, olhando para o vencedor) }, centrado no espaço do seu lado do 1º e preso nele: nunca entra na caixa
  // do 1º nem sai do canvas; se não couber, perde mais da traseira.
  function bustosPodio(W, k, g1, caixas) {
    k = Math.max(1, k | 0);
    return [0, 1].map(function (i) {
      var b = caixas && caixas[i];
      if (!b) return null;
      var de = i === 0 ? 0 : Math.ceil((g1.x + g1.w) / k) * k, ate = i === 0 ? Math.floor(g1.x / k) * k : Math.floor(W / k) * k;
      var cabe = Math.max(0, ate - de);
      var corte = Math.round(b.w * PODIO_BUSTO.traseira / k) * k, w = b.w - corte;
      if (w > cabe) { w = Math.floor(cabe / k) * k; corte = b.w - w; }
      var x = Math.round(((de + ate) / 2 - w / 2) / k) * k;
      x = Math.max(de, Math.min(ate - w, x));
      return { corte: corte, w: w, h: Math.max(k, Math.round(b.h * PODIO_BUSTO.altura / k) * k), x: x, espelhado: i === 1 };
    });
  }

  // Foto de chegada (decisão do Vinicius, 2026-12-08: versão C híbrida). apertada: a diferença (s) abaixo da qual a
  // chegada é "no lance" (a foto abre primeiro e ganha a linha vermelha no focinho do 1º); congelaS: o máximo que a
  // corrida assistida fica parada no clique; linha: onde fica a linha de chegada na foto (fração da largura)
  var FOTO_CHEGADA = { apertada: 0.10, congelaS: 0.4, linha: 0.72 };   // linha a 72 % (era 62 %: 38 % de pista vazia à direita; conferido em 2026-12-09)
  // fotoChegada(ordem, tempos, eu) -> { vencedor, segundo, dif, apertada, noLance, aba, linha }: o que a tela de resultado
  // mostra da chegada. dif = tempo do 2º menos o do 1º em segundos, nos centésimos da tabela (null com um só corredor);
  // apertada = dif < FOTO_CHEGADA.apertada; noLance = o jogador (eu) no 1º ou no 2º com essa diferença abaixo do limiar
  // (fica contido na apertada: a regra escrita como o Vinicius pediu); aba = 'foto' se apertada ou noLance, senão
  // 'podio'; linha = desenhar a linha vermelha no focinho do 1º (a mesma condição da apertada)
  function fotoChegada(ordem, tempos, eu) {
    var v = ordem && ordem.length ? ordem[0] : null, s2 = ordem && ordem.length > 1 ? ordem[1] : null;
    var cent = function (x) { return Math.round(x * 100) / 100; };
    var dif = v == null || s2 == null ? null : cent(Math.max(0, tempos[s2] - tempos[v]));
    var apertada = dif != null && dif < FOTO_CHEGADA.apertada;
    var noLance = dif != null && (eu === v || eu === s2) && cent(Math.max(0, tempos[eu] - tempos[v])) < FOTO_CHEGADA.apertada && apertada;
    return { vencedor: v, segundo: s2, dif: dif, apertada: apertada, noLance: noLance, aba: apertada || noLance ? 'foto' : 'podio', linha: apertada };
  }

  // ===========================================================================
  // Estatísticas do quadro (ui-test e teste de desempenho)
  // ===========================================================================
  // natureza: contadores do quadro (drawNature, drawFogFront, drawHoofDust); NÃO entram em particulas
  // (que conta só os efeitos de skill e do Dado: o ui-test de movimento reduzido exige particulas = 0)
  function novaNatureza() {
    return { pingos: 0, respingos: 0, relampago: 0, raios: 0, calor: 0, nevoa: 0, nevoaFrente: 0, sombras: 0, folhas: 0, poeiraCascos: 0 };
  }
  var stats = { dados: 0, faixaDado: false, faixaDadoLinhas: [], faixaDadoCaixa: null, baloes: 0, particulas: 0, msQuadro: 0, quadros: 0, placas: [], faixaSkill: '', caixasBaloes: [], caixasCavalos: [], caixasEtiquetas: [],
    faixaLugar: '', faixaLugarCaixa: null, natureza: novaNatureza(), ventoHud: '', minimapa: false, auras: 0, aurasVivas: 0, particulasAura: 0, auraRects: 0, tipoAuras: [], tercos: 0, climaPista: '', camadas: [],
    ordemContato: [], cascoCoberto: null, cascoJogador: null };
  var JANELA_MS = 60, amostras = [], somaMs = 0, intervalos = [], ultimoQuadro = null;
  // intervalo real entre quadros (mediana e p95 da janela), calculado só quando alguém lê
  Object.defineProperty(stats, 'intervalo', { enumerable: true, get: function () {
    if (!intervalos.length) return { med: 0, p95: 0, n: 0 };
    var v = intervalos.slice().sort(function (a, b) { return a - b; }), n = v.length;
    return { med: v[Math.floor(n * 0.5)], p95: v[Math.min(n - 1, Math.floor(n * 0.95))], n: n };
  } });
  function beginFrame() {
    stats.dados = 0; stats.faixaDado = false; stats.faixaDadoLinhas = []; stats.faixaDadoCaixa = null; stats.baloes = 0; stats.particulas = 0; stats.placas = []; stats.faixaSkill = ''; stats.caixasBaloes = []; stats.caixasCavalos = []; stats.caixasEtiquetas = [];
    stats.faixaLugar = ''; stats.faixaLugarCaixa = null; stats.natureza = novaNatureza(); stats.ventoHud = ''; stats.minimapa = false; stats.auras = 0; stats.aurasVivas = 0; stats.particulasAura = 0; stats.auraRects = 0; stats.tipoAuras = []; stats.tercos = 0; stats.climaPista = ''; stats.camadas = [];
    stats.ordemContato = []; stats.cascoCoberto = null; stats.cascoJogador = null;
  }
  function endFrame(ms, agora) {
    if (agora != null && isFinite(agora)) {
      if (ultimoQuadro != null && agora > ultimoQuadro && agora - ultimoQuadro <= 1000) {
        intervalos.push(agora - ultimoQuadro);
        if (intervalos.length > JANELA_MS) intervalos.shift();
      }
      ultimoQuadro = agora;
    }
    if (!(ms >= 0) || !isFinite(ms)) return;
    amostras.push(ms); somaMs += ms;
    if (amostras.length > JANELA_MS) somaMs -= amostras.shift();
    stats.msQuadro = somaMs / amostras.length;
    stats.quadros++;
  }
  function resetStats(tudo) {
    beginFrame();
    if (tudo) { amostras = []; somaMs = 0; stats.msQuadro = 0; stats.quadros = 0; intervalos = []; ultimoQuadro = null; }
  }

  // ===========================================================================
  // Desenho
  // ===========================================================================
  // Dado de 9×9 em 4 quadros (frente, quina, outra face, quina ao contrário).
  // o contorno · w face clara · h luz · s face na sombra · d base · p pinta · r pinta vermelha
  var CUBO_COR = { o: COR.tinta, w: '#ffffff', h: '#ffffff', s: '#b2ba90', d: '#ab947a', p: '#2e222f', r: '#e83b3b' };
  var CUBO = [
    ['.ooooooo.', 'ohhhhhhho', 'owpwwwpwo', 'owwwwwwwo', 'owwwpwwwo', 'owwwwwwwo', 'owpwwwpwo', 'ossssssso', '.ooooooo.'],
    ['..ooooo..', '.owwwsso.', '.owpwsso.', '.owwwspo.', '.owwwsso.', '.owwwpso.', '.owwwsso.', '.odddddo.', '..ooooo..'],
    ['.ooooooo.', 'ohhhhhhho', 'owwwwwpwo', 'owwwwwwwo', 'owwwrwwwo', 'owwwwwwwo', 'owpwwwwwo', 'ossssssso', '.ooooooo.'],
    ['..ooooo..', '.osswwwo.', '.osswwwo.', '.opswrwo.', '.osswwwo.', '.osswwwo.', '.osswwwo.', '.odddddo.', '..ooooo..']
  ];

  // volatil: números que trocam a cada quadro (o Dado girando), fora do cache de texto do Sprites
  // fonte: 'g7' (padrão), 'g11', ou null para a fonte 3×5 (só o "↻", que a Galmuri não tem)
  function texto(ctx, s, x, y, S, color, volatil, fonte) {
    var SP = sp();
    if (SP) SP.drawText(ctx, s, x, y, { scale: S, color: color, volatil: volatil, fonte: fonte === undefined ? FONTE : fonte });
  }

  function drawDice(ctx, x, y, S, roll, estado, isWinner, simT, cor) {
    if (!roll || !estado || estado.fase === 'fim') return '';
    var w = badgeSize(roll).w;
    var tempo = estado.tempo != null ? estado.tempo : (simT || 0);
    function R(dx, dy, ww, hh, col) { ctx.fillStyle = col; ctx.fillRect(x + dx * S, y + dy * S, ww * S, hh * S); }
    stats.dados++;

    if (estado.fase === 'gira' || estado.fase === 'regira') {
      var q = Math.floor(Math.max(0, tempo) * 14) % 4;
      var pulo = Math.round(Math.abs(Math.sin(tempo * Math.PI * 3)) * (estado.fase === 'regira' ? 3 : 2));
      var cx = Math.floor((w - 9) / 2), mapa = CUBO[q];
      R(cx + 2, 9, 5, 1, COR.sombra);   // sombra no chão
      for (var ry = 0; ry < 9; ry++) for (var rx = 0; rx < 9; rx++) {
        var ch = mapa[ry].charAt(rx);
        if (ch !== '.') R(cx + rx, ry - pulo, 1, 1, CUBO_COR[ch]);
      }
      return '';
    }

    var L = diceLabels(roll);
    var ouro = !!isWinner && (estado.dourado == null ? true : !!estado.dourado);
    var b = ouro ? (estado.brilho != null ? estado.brilho : 1) : 0;
    var borda = ouro ? COR.ouroEscuro : (cor || COR.texto);
    var fundo = ouro ? pal(mix(COR.ouro, COR.ouroClaro, b)) : COR.painel;
    var tBest = ouro ? COR.tinta : COR.texto, tOutros = ouro ? COR.tinta : COR.texto;   // V3 B: na cor do texto (era cinza)
    if (ouro && b > 0.35) R(-1, -1, w + 2, PLACA_H + 2, COR.ouroClaro);   // halo (aceso na metade de cima do pulso; sem alfa)
    R(0, 0, w, PLACA_H, borda);
    R(1, 1, w - 2, PLACA_H - 2, fundo);
    var bx = 3;
    if (L.marca) {
      texto(ctx, L.marca, x + bx * S, y + 3 * S, S, ouro ? COR.palha2 : COR.ouroClaro, false, null);
      bx += MARCA_W;
    }
    texto(ctx, L.best, x + bx * S, y + 2 * S, S, tBest, true);
    if (L.outros.length) {
      var sx = bx + numW(L.best) + 2;
      R(sx, 1, 1, PLACA_H - 2, borda);
      var ox = sx + 3;
      for (var i = 0; i < L.outros.length; i++) {
        texto(ctx, L.outros[i], x + ox * S, y + 4 * S, S, tOutros, true, null);   // 3×5, embaixo, alinhada à base do melhor
        ox += extraW(L.outros[i]) + 3;
      }
    }
    // pontinha para o cavalo
    var mx = Math.floor(w / 2);
    R(mx - 1, PLACA_H, 3, 1, borda);
    R(mx, PLACA_H + 1, 1, 1, borda);
    // faíscas do vencedor (posição = função do tempo e do índice)
    if (ouro && !estado.reduced) {
      var ccx = w / 2, ccy = PLACA_H / 2, rxx = w / 2 + 3, ryy = PLACA_H / 2 + 3;
      for (var k = 0; k < 6; k++) {
        var ph = frac(tempo * 1.8 + k * 0.41);
        if (ph >= 0.7) continue;
        var ang = k * Math.PI / 3 + tempo * 1.4;
        var px = Math.round(ccx + Math.cos(ang) * rxx), py = Math.round(ccy + Math.sin(ang) * ryy);
        if (ph < 0.25) {
          R(px - 1, py, 3, 1, COR.faisca); R(px, py - 1, 1, 3, COR.faisca); R(px, py, 1, 1, '#ffffff');
        } else {
          R(px, py, 1, 1, COR.faisca);
        }
        stats.particulas++;
      }
    }
    return L.best;
  }

  // bisel da faixa do Dado: os mesmos tons do bisel das caixas do HTML (--brilho-08 em cima e à esquerda,
  // --escuro-25 embaixo e à direita) sobre o fundo do painel
  var BISEL_LUZ = '#374e4a', BISEL_SOMBRA = '#2e222f';   // um tom acima e um abaixo do painel, na mestra
  // moldura das faixas grandes da pista (a do Dado e a do lugar): contorno --sombra, friso na cor pedida e bisel, numa
  // caixa B = { x, y, w, h } em pixels de arte. Parada: nada aqui depende do tempo (nem pisca nem desliza)
  function moldura(ctx, B, S, friso) {
    function R(ax, ay, w, h, col) { ctx.fillStyle = col; ctx.fillRect(ax * S, ay * S, w * S, h * S); }
    R(B.x, B.y, B.w, B.h, COR.sombra);
    R(B.x + 1, B.y + 1, B.w - 2, B.h - 2, friso);
    R(B.x + 2, B.y + 2, B.w - 4, B.h - 4, COR.painel);
    R(B.x + 2, B.y + 2, B.w - 4, 1, BISEL_LUZ); R(B.x + 2, B.y + 3, 1, B.h - 6, BISEL_LUZ);
    R(B.x + 2, B.y + B.h - 3, B.w - 4, 1, BISEL_SOMBRA); R(B.x + B.w - 3, B.y + 3, 1, B.h - 6, BISEL_SOMBRA);
  }
  function drawDiceBanner(ctx, item, racers, lay, S, simT, reduced, me, embaixo, caixa) {
    if (!item || !lay) return null;
    if (diceState(item, simT, reduced, item.winner).fase === 'fim') return null;
    var B = caixa || bannerLayout(item, racers, lay, me, embaixo);
    moldura(ctx, B, S, COR.ouro);
    stats.faixaDado = true;
    stats.faixaDadoCaixa = { x: B.x, y: B.y, w: B.w, h: B.h };
    if (!diceRevealed(item, simT, reduced)) {
      // dados girando (Ruling 13): a caixa já no tamanho e no lugar finais, só com o ícone do dado e "DADO DA SORTE"
      // (nada do vencedor), centrados na caixa, em escala 2 quando cabe
      var F = FAIXA, livre = B.w - 2 * (F.borda + F.folgaX), fr = F.icone + F.gapIcone + textW(ROTULO, FONTE_G) <= livre ? FONTE_G : FONTE;
      var rw = textW(ROTULO, fr), gw = F.icone + F.gapIcone + rw, gh = Math.max(F.icone, capDe(fr));
      var gx = B.x + Math.round((B.w - gw) / 2), gy = B.y + Math.round((B.h - gh) / 2);
      drawIconPng(ctx, 'ui-dado', gx * S, (gy + Math.floor((gh - F.icone) / 2)) * S, 8, S);
      texto(ctx, ROTULO, (gx + F.icone + F.gapIcone) * S, (gy + Math.floor((gh - capDe(fr)) / 2)) * S, S, COR.ouro, false, fr);
      stats.faixaDadoLinhas = [ROTULO];
      return B;
    }
    // ícones em PNG (sem imagem ou pequenos demais, o espaço fica vazio: o resto não muda)
    drawIconPng(ctx, 'ui-dado', B.l1.icone.x * S, B.l1.icone.y * S, 8, S);
    drawIconPng(ctx, 'cl-' + item.weather, B.l2.icone.x * S, B.l2.icone.y * S, 8, S);
    texto(ctx, FAIXA.pre, B.l1.pre.x * S, B.l1.pre.y * S, S, COR.texto);
    texto(ctx, B.nome, B.l1.nome.x * S, B.l1.nome.y * S, S, COR.ouroClaro, false, B.fonteNome);
    texto(ctx, B.frase, B.l2.texto.x * S, B.l2.texto.y * S, S, COR.texto);
    if (B.l2.eu) {
      texto(ctx, FAIXA.sep, B.l2.sep.x * S, B.l2.sep.y * S, S, COR.texto3);
      texto(ctx, B.eu, B.l2.eu.x * S, B.l2.eu.y * S, S, COR.ouro);
    } else if (B.l3) {
      texto(ctx, B.eu, B.l3.x * S, B.l3.y * S, S, COR.ouro);
    }
    stats.faixaDadoLinhas = B.linhas.slice();
    return B;
  }

  // Faixa do lugar na chegada (spec 3c §7): o texto ('VITÓRIA!', '2º LUGAR'…) em escala fs = 3 se a caixa couber na
  // pista (margem 2 dos lados), senão 2, senão 1; a moldura da faixa do Dado (borda 3) e folga 6 dos lados e 2 em cima e
  // embaixo. A altura reserva o acento (2·fs) para qualquer lugar ter a mesma caixa; o texto fica centrado nela.
  // Centrada na largura, com y = topo; com embaixo, encostada em base (padrão: o pé da pista, artH − 2).
  var LUGAR = { borda: 3, folgaX: 6, folgaY: 2, margem: 2 };
  function lugarLayout(texto, lay, topo, embaixo, base) {
    // a Galmuri11 Bold se couber na pista (margem 2 dos lados), senão a Galmuri7 (fs fica: 2 e 1)
    var F = LUGAR, t = String(texto || '').toUpperCase(), fonte = textW(t, FONTE_G) + 2 * (F.borda + F.folgaX) <= lay.artW - 2 * F.margem ? FONTE_G : FONTE;
    var tw0 = textW(t, fonte), fs = fonte === FONTE_G ? 2 : 1, cap = capDe(fonte), ac = acentoDe(fonte);
    var w = tw0 + 2 * (F.borda + F.folgaX), h = 2 * (F.borda + F.folgaY) + ac + cap, acento = marcasTexto(t).cima;
    var y = embaixo ? (base != null ? base : lay.artH - F.margem) - h : topo, x = Math.round((lay.artW - w) / 2);
    return { texto: t, fs: fs, fonte: fonte, acento: acento, x: x, y: y, w: w, h: h, tw: tw0,
      tx: x + F.borda + F.folgaX, ty: y + F.borda + F.folgaY + ac };
  }
  // desenha a faixa B (lugarLayout) com o friso e o texto na cor do lugar; parada (aparece e some, sem animação, com ou
  // sem movimento reduzido). Marca _stats.faixaLugar e faixaLugarCaixa
  function drawPlaceBanner(ctx, B, cor, S) {
    moldura(ctx, B, S, cor);
    texto(ctx, B.texto, B.tx * S, B.ty * S, S, cor, false, B.fonte);
    stats.faixaLugar = B.texto;
    stats.faixaLugarCaixa = { x: B.x, y: B.y, w: B.w, h: B.h };
    return B;
  }

  // ---------------------------------------------------------------------------
  // Skills: ícones de 8×8 por código (no estilo dos ícones de status do jogo: # = pixel aceso)
  // ---------------------------------------------------------------------------
  var ICONES = {
    vel:    ['........', '#...#...', '.#...#..', '..#...#.', '..#...#.', '.#...#..', '#...#...', '........'],
    ace:    ['....##..', '...##...', '..##....', '.######.', '....##..', '...##...', '..##....', '.#......'],
    folego: ['........', '.##.##..', '#######.', '#######.', '.#####..', '..###...', '...#....', '........'],
    curva:  ['..####..', '.#....#.', '......#.', '....#.#.', '...###..', '....#...', '........', '........'],
    subida: ['........', '...##...', '..####..', '..#.##..', '.#..###.', '.#.#####', '########', '........'],
    dado:   ['.######.', '#......#', '#.#..#.#', '#......#', '#..##..#', '#......#', '#.#..#.#', '.######.'],
    clima:  ['..#..#..', '#..##..#', '.######.', '.######.', '#.####.#', '..####..', '.#....#.', '........'],
    garra:  ['...#..#.', '..#..#..', '..#..#.#', '.#..#..#', '.#..#.#.', '#..#..#.', '#..#.#..', '........'],
    sol:    ['#..#..#.', '.#.##.#.', '..####..', '#.####.#', '#.####.#', '..####..', '.#.##.#.', '#..#..#.'],
    nevoa:  ['........', '.##.##..', '#######.', '........', '.######.', '........', '######..', '........'],
    gota:   ['...#....', '...#....', '..###...', '.#####..', '.#####..', '.#####..', '..###...', '........'],
    // skills de tipo: chama (Labareda), folha (Raízes Firmes), onda (Maré Alta)
    chama:  ['...#....', '..##....', '..###.#.', '.####.#.', '.######.', '########', '.######.', '..####..'],
    folha:  ['.....###', '...#####', '..######', '.######.', '.####.#.', '.##.##..', '.#.#....', '#.......'],
    onda:   ['........', '..###...', '.#...#..', '#..#..#.', '..###..#', '.......#', '##..##..', '..##..##']
  };
  function desenhaIcone(ctx, nome, x, y, S, cor) {
    var rows = ICONES[nome] || ICONES.vel;
    ctx.fillStyle = cor;
    for (var ry = 0; ry < 8; ry++) {
      var rx = 0, linha = rows[ry];
      while (rx < 8) {
        if (linha.charAt(rx) !== '#') { rx++; continue; }
        var r0 = rx;
        while (rx < 8 && linha.charAt(rx) === '#') rx++;
        ctx.fillRect(x + r0 * S, y + ry * S, (rx - r0) * S, S);
      }
    }
  }

  // cor do elemento para desenhar: skill geral (ou elemento sem cor) usa o elemento do cavalo
  function corElemento(item) {
    var el = item.element;
    if (el === 'geral' || !ELEM[el]) el = item.cavalo && ELEM[item.cavalo] ? item.cavalo : 'neutro';
    return ELEM[el] || ELEM.neutro;
  }
  function textoBalao(item) {
    if (item.kind === 'garra') return 'GARRA!';
    if (item.kind === 'cansou') return 'CANSOU';
    return comRank([item.nomeCurto || nomeCurto(item.nome)], item)[0];
  }
  // Rank da skill de vaga no balão (o evento 'skill' da simulação traz rank 1..5): em algarismo romano a partir do II,
  // colado no fim do nome ("ARRANQUE III"); o rank I não aparece. A skill de tipo não tem rank.
  var ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V'];
  function rankDe(x) { return typeof x === 'number' && x % 1 === 0 && x >= 1 && x <= 5 ? x : 1; }
  function rankRomano(rank) { var r = rankDe(rank); return r >= 2 ? ROMANOS[r] : ''; }
  function comRank(linhas, item) {
    var rm = item && item.kind === 'skill' && !item.typeSkill ? rankRomano(item.rank) : '';
    if (!rm || !linhas || !linhas.length) return linhas;
    var out = linhas.slice();
    out[out.length - 1] = out[out.length - 1] + ' ' + rm;
    return out;
  }
  // O texto do balão de uma skill, em linhas: o nome (nomeEmLinhas) com o rank no fim da última linha.
  function linhasBalao(item, larguraMax, linhasMax) {
    return comRank(nomeEmLinhas(item.nome, larguraMax, linhasMax, item.nomeCurto), item);
  }
  // rank máximo: o balão fica dourado e o brilho do cavalo também (o marco da skill está valendo)
  function rankMax(item) { return !!item && item.kind === 'skill' && !item.typeSkill && rankDe(item.rank) >= 5; }
  // Balão preso à raia do cavalo: à frente do focinho, com chip do número e borda na cor da seda.
  // Altura 11 (cabe duas vezes na raia de 26 px); pilha > 0 vira só o chip + ícone (cresce para a frente).
  var BAL_H = 13, BAL_ICONE_X = 9;   // 4 + 7 da letra + 2 (o acento cabe nos 3 de cima)
  function iconeDe(item) {
    if (item.kind === 'cansou') return 'gota';
    if (item.icon === 'clima') return item.clima === 'chuva' ? 'gota' : item.clima === 'nevoa' ? 'nevoa' : 'sol';
    return item.icon || 'vel';
  }
  // Ícones PNG (window.__ICONES carregados em Image pelo game.js): cache { nome: imagem }
  var iconImgs = {};
  function setIconImages(mapa) { iconImgs = {}; if (mapa) for (var k in mapa) if (Object.prototype.hasOwnProperty.call(mapa, k) && mapa[k]) iconImgs[k] = mapa[k]; }
  function iconImage(nome) { return nome && Object.prototype.hasOwnProperty.call(iconImgs, nome) ? iconImgs[nome] : null; }
  function iconNameOf(item) {
    if (!item) return null;
    return item.typeSkill ? 'sk-tipo-' + item.element : item.skillId ? 'sk-' + item.skillId : item.clima ? 'cl-' + item.clima : null;
  }
  function drawIconPng(ctx, nome, x, y, lado, S) {
    var img = iconImage(nome);
    if (!img || !(lado * S >= 16) || !ctx.drawImage) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x, y, lado * S, lado * S);
    return true;
  }
  // fs: 2 = Galmuri11 Bold, 1 = Galmuri7 (textW(texto, fs) mede na fonte do fs); o ícone de 8 sempre 1:1 (nada ampliado)
  function skillBannerLayout(texto, artW, S, temImg, textW) {
    function medida(fs, comIcone) {
      var skW = comIcone ? 8 + 2 : 0;
      return { fs: fs, icone: comIcone, skW: skW, w: textW(texto, fs) + 8 + skW };
    }
    function icoOk() { return !!temImg && 8 * S >= 8; }
    var m = medida(2, icoOk());
    if (m.w > artW - 6) {
      m = medida(1, icoOk());
      if (m.w > artW - 6 && m.icone) m = medida(1, false);
    }
    var fs = m.fs, cap = capDe(fs === 2 ? FONTE_G : FONTE), h = Math.max(cap + 3 + acentoDe(fs === 2 ? FONTE_G : FONTE), m.icone ? 8 + 4 : 0), x = Math.round(artW / 2 - m.w / 2);
    return {
      fs: fs, fonte: fs === 2 ? FONTE_G : FONTE, icone: m.icone, x: x, w: m.w, h: h,
      iconX: x + 4, iconDy: Math.floor((h - 8) / 2),
      textX: Math.round(artW / 2) + Math.round(m.skW / 2), textDy: h - 3 - cap
    };
  }
  // linhas (opcional, do nomeEmLinhas): o texto do balão de skill; sem elas, o de sempre numa linha
  function balloonSize(item, pilha, linhas) {
    if (pilha > 0) return { w: BAL_ICONE_X + 8 + 2, h: BAL_H };
    var ls = linhas && linhas.length ? linhas : [textoBalao(item)];
    return { w: BAL_ICONE_X + 8 + 2 + Math.max.apply(null, ls.map(textW)) + 3, h: ls.length > 1 ? BALAO.h2 : BAL_H };
  }

  // (x, y) = canto do corpo do balão em px do canvas; a pontinha (1..2 px à esquerda) aponta para o cavalo. Com o nome em
  // duas linhas (linhas, do nomeEmLinhas) o balão tem BALAO.h2 de altura e o chip, o ícone e a pontinha vão para o meio
  function drawBalloon(ctx, x, y, S, item, simT, pilha, linhas) {
    if (!item) return false;
    var e = item.escala || 1, dur = BALAO.dur * e, age = simT - item.t0;
    if (age < -EPS || age >= dur - EPS * e) return false;
    var d = age / e;                                   // segundos reais em x1
    var ls = !pilha && linhas && linhas.length ? linhas : [textoBalao(item)];
    var sz = balloonSize(item, pilha, ls), w = sz.w, h = sz.h, meio = Math.floor((h - BAL_H) / 2);
    var alpha = d > BALAO.dur - 0.4 ? Math.max(0, (BALAO.dur - d) / 0.4) : 1;
    if (pilha > 0) alpha *= 0.9;
    var sobe = Math.round(Math.min(1, d / 0.4) * BALAO.sobe);
    var y0 = y + (BALAO.sobe - sobe) * S;              // entra 2 px mais baixo e sobe até o lugar
    var cansou = item.kind === 'cansou', garra = item.kind === 'garra';
    var seda = item.silks || COR.texto3;
    var r5 = rankMax(item);
    var cor = cansou ? COR.cinza : garra || r5 ? COR.ouro : corElemento(item);
    var fundo = cansou ? COR.fundoCinza : r5 ? pal(mix(COR.painel, COR.ouroEscuro, 0.45)) : COR.painel;
    var txt = cansou ? COR.cinzaClaro : r5 ? COR.ouroClaro : pal(mix(cor, '#ffffff', 0.35));
    var prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    function R(dx, dy, ww, hh, col) { ctx.fillStyle = col; ctx.fillRect(x + dx * S, y0 + dy * S, ww * S, hh * S); }
    if (r5) R(-2, -2, w + 4, h + 4, COR.ouro);          // rank V: moldura dourada por fora do contorno
    R(-1, -1, w + 2, h + 2, COR.sombra);                // contorno escuro por fora da seda
    R(0, 0, w, h, seda);
    R(1, 1, w - 2, h - 2, fundo);
    R(1, 1, 7, h - 2, seda);                            // chip com o número da raia
    texto(ctx, String(item.raia || ''), x + (item.raia > 9 ? 1 : 1) * S, y0 + (4 + meio) * S, S, lum(seda) > 0.5 ? COR.tinta : COR.texto);
    if (!drawIconPng(ctx, iconNameOf(item), x + BAL_ICONE_X * S, y0 + (2 + meio) * S, 8, S)) desenhaIcone(ctx, iconeDe(item), x + BAL_ICONE_X * S, y0 + (2 + meio) * S, S, txt);
    // as linhas a cada 10 px: 7 da letra e 3 entre elas, para a descendente da linha de cima e o acento da de baixo
    for (var li = 0; !pilha && li < ls.length; li++) texto(ctx, ls[li], x + (BAL_ICONE_X + 10) * S, y0 + (4 + 10 * li) * S, S, txt);
    if (!pilha) {                                      // pontinha para o cavalo (na cor da seda)
      R(-3, 5 + meio, 3, 3, COR.sombra); R(-2, 5 + meio, 2, 3, seda); R(-1, 4 + meio, 1, 5, seda); R(-2, 6 + meio, 1, 1, seda);
    }
    ctx.globalAlpha = prev;
    stats.baloes++;
    return true;
  }

  // Brilho do contorno da silhueta: { cor, alpha } enquanto a skill/Garra dura, senão null. Quem desenha
  // é a tela (Sprites.drawHorseSilhouette, atrás do cavalo, deslocada 1 px de arte nas 4 direções).
  // Em reduced o brilho fica fixo (sem pulsar).
  function glow(item, simT, reduced) {
    if (!item || (item.kind !== 'skill' && item.kind !== 'garra')) return null;
    var e = item.escala || 1;
    if (simT < item.t0 - EPS || simT >= item.t1 - EPS * e) return null;
    var d = (simT - item.t0) / e, sai = (item.t1 - simT) / e;
    var amp = Math.max(0, Math.min(1, d / 0.15, sai / 0.3));
    var pulso = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(d * 2 * Math.PI / 0.7);
    // rank V: o contorno brilha em ouro e um pouco mais forte
    if (rankMax(item)) return { cor: pal(mix(COR.ouro, '#ffffff', 0.3)), alpha: amp * (0.7 + 0.3 * pulso) };
    return { cor: pal(mix(corElemento(item), '#ffffff', 0.25)), alpha: amp * (0.55 + 0.4 * pulso) };
  }

  // Efeitos de movimento enquanto a skill (ou a Garra) dura. box = caixa do cavalo em px do canvas + S.
  // O contorno é a silhueta (glow). Em reduced não desenha nada (vento, "+" e faíscas são partículas).
  function drawSkillAura(ctx, box, item, simT, reduced) {
    if (!item || !box || (item.kind !== 'skill' && item.kind !== 'garra')) return false;
    var e = item.escala || 1;
    if (simT < item.t0 - EPS || simT >= item.t1 - EPS * e) return false;
    if (reduced) return true;
    var S = box.S, cor = corElemento(item), claro = pal(mix(cor, '#ffffff', 0.45));
    var d = (simT - item.t0) / e;
    var amp = Math.max(0, Math.min(1, d / 0.15, ((item.t1 - simT) / e) / 0.3));
    var prev = ctx.globalAlpha;
    function R(ax, ay, ww, hh, col, a) {
      ctx.globalAlpha = prev * amp * a; ctx.fillStyle = col; ctx.fillRect(ax * S, ay * S, ww * S, hh * S);
    }
    var bx = Math.round(box.x / S), by = Math.round(box.y / S), bw = Math.round(box.w / S), bh = Math.round(box.h / S);
    var tipo = item.kind === 'garra' ? 'vel' : item.icon, k, ph;
    if (tipo === 'vel' || tipo === 'ace') {            // linhas de vento atrás do cavalo
      for (k = 0; k < 5; k++) {
        ph = frac(d * 1.9 + k * 0.37);
        var ly = by + 4 + Math.round(((k * 7) % 5) / 4 * (bh - 12)), len = 6 + (k % 3) * 3;
        R(bx + 3 - Math.round(ph * 22) - len, ly, len, 1, claro, 0.85 * (1 - ph));
        stats.particulas++;
      }
    } else if (tipo === 'folego') {                    // "+" verdes subindo
      for (k = 0; k < 3; k++) {
        ph = frac(d * 0.9 + k * 0.33);
        var px = bx + Math.round(bw * (0.3 + 0.2 * k)), py = by + Math.round(bh * 0.55) - Math.round(ph * 16);
        R(px - 1, py, 3, 1, COR.ganho, 1 - ph); R(px, py - 1, 1, 3, COR.ganho, 1 - ph);
        stats.particulas++;
      }
    } else if (tipo === 'curva') {                     // faíscas nos cascos
      for (k = 0; k < 6; k++) {
        ph = frac(d * 3 + k * 0.29);
        if (ph > 0.6) continue;
        var sx = bx + Math.round(bw * (0.25 + 0.45 * ((k * 5) % 3) / 2)) - Math.round(ph * 6);
        var sy = by + bh - 4 - Math.round(ph * 7);
        R(sx, sy, 1, 1, COR.faisca, 1 - ph);
        R(sx - 1, sy, 1, 1, '#fbb954', 0.6 * (1 - ph));
        stats.particulas++;
      }
    }
    if (rankMax(item)) {                               // rank V: estrelinhas douradas subindo em volta do cavalo
      for (k = 0; k < 4; k++) {
        ph = frac(d * 1.3 + k * 0.25);
        var gx = bx + Math.round(bw * (0.15 + 0.7 * ((k * 3) % 4) / 3)), gy = by + 2 + Math.round((bh - 8) * ((k * 5) % 4) / 3) - Math.round(ph * 4);
        R(gx - 1, gy, 3, 1, COR.ouro, 0.7 * (1 - ph)); R(gx, gy - 1, 1, 3, COR.ouro, 0.7 * (1 - ph)); R(gx, gy, 1, 1, COR.faisca, 1 - ph);
        stats.particulas++;
      }
    }
    ctx.globalAlpha = prev;
    return true;
  }

  // ---------------------------------------------------------------------------
  // Skill de tipo: aura do terço inteiro (chamas nos cascos, folhas e raízes por baixo, onda atrás).
  // Pixels de arte relativos ao canto do sprite (0..39 × 0..31, cascos na linha AURA.chao = Sprites.FOOT_Y);
  // a tela desenha ANTES do cavalo e do anel dourado do jogador, então nada cobre o cavalo, o jóquei, o
  // número da raia nem os balões. Só fillRect de cor sólida (nada de alfa, gradiente ou arco).
  // ---------------------------------------------------------------------------
  var AURA = {
    chao: 31, max: 30,
    fogo: { cerne: '#fbff86', ponta: '#ea4f36' },
    // Grama: cores escolhidas pelo contraste contra os pisos (gramado, terra, areia, com as faixas claras e
    // escuras): a raiz escura passa de 3:1 em todos; o realce e a folha são mais claros que o gramado
    grama: { raiz: '#2e222f', raizClara: '#fdcbb0', folha: '#fbff86', sombra: '#45293f' },
    agua: { fundo: '#4d9be6', espuma: '#ffffff', gota: '#8fd3ff' }
  };
  // contorno no chão, em volta dos cascos (o que fica em movimento reduzido), parado: Fogo e Água = anel de
  // 4 retângulos na cor do elemento; Grama = faixa de raiz marrom-escura (2 px) com dois realces claros e as
  // pontas subindo (5 retângulos) — o verde do elemento sumiria no gramado
  function auraContorno(R, elemento) {
    var g = AURA.chao, c = AURA.grama, cor = ELEM[elemento];
    if (elemento === 'grama') {
      R(7, g + 1, 26, 2, c.raiz);
      R(10, g + 1, 4, 1, c.raizClara); R(23, g + 1, 5, 1, c.raizClara);
      R(5, g - 1, 2, 3, c.raiz); R(33, g - 1, 2, 3, c.raiz);
      return;
    }
    R(8, g - 1, 24, 1, cor); R(8, g + 2, 24, 1, cor);
    R(6, g, 2, 2, cor); R(32, g, 2, 2, cor);
  }
  // Fogo: 5 chamas que nascem nos cascos da frente e ficam para trás (até ~16 px atrás do cavalo),
  // encolhendo; cada uma com base larga, ponta estreita, miolo amarelo e uma faísca vermelha; 2 brasas
  function auraFogo(R, t) {
    var g = AURA.chao, c = AURA.fogo, k, ph;
    for (k = 0; k < 5; k++) {
      var u = t * 1.5 + k / 5;
      ph = frac(u);
      var tremor = hash(k * 977 + Math.floor(t * 9) * 131 + Math.floor(u) * 7);
      var x = 28 - Math.round(ph * 44), h = Math.max(3, Math.round((1 - ph) * 7 + 2 + tremor * 2));
      R(x, g - h + 3, 4, h - 2, ELEM.fogo);                   // corpo (base larga)
      R(x + 1, g - h + 1, 2, 2, ELEM.fogo);                   // ponta estreita
      if (h >= 5) R(x + 1, g - h + 4, 2, h - 4, c.cerne);     // miolo
      R(x + (tremor < 0.5 ? 1 : 2), g - h, 1, 1, c.ponta);    // faísca na ponta
    }
    for (k = 0; k < 2; k++) {
      ph = frac(t * 1.1 + k * 0.5);
      if (ph > 0.7) continue;
      R(2 - k * 10 - Math.round(ph * 8), g - 9 - Math.round(ph * 8), 1, 1, c.cerne);
    }
  }
  // Grama ("Raízes Firmes"): a raiz marrom é o desenho dominante. Por cima da faixa do contorno: 3 raízes que
  // saem dos cascos de trás e se esticam pelo chão para trás descendo em degrau (crescem e encolhem, cada uma
  // com a ponta clara), uma
  // para a frente e 3 que agarram para cima entre as patas; e 4 folhas claras de 2×2 com sombra escura
  // embaixo e um pixel verde do elemento, subindo em espiral atrás do cavalo
  function auraGrama(R, t) {
    var g = AURA.chao, c = AURA.grama, k, ph;
    for (k = 0; k < 3; k++) {          // cada raiz desce em degrau (dois trechos) e tem a ponta clara
      var cresce = 0.5 + 0.5 * Math.sin(t * 1.7 + k * 2.1);
      var a = 2 + k + Math.round(cresce * 3), b = 2 + Math.round(cresce * 6), ry = g + 1 + (k === 2 ? 1 : 0);
      R(6 - a, ry, a, 1, c.raiz);
      R(6 - a - b, ry + 1, b + 1, 1, c.raiz);
      R(5 - a - b, ry + 1, 1, 1, c.raizClara);
    }
    R(35, g + 1, 2 + Math.round((0.5 + 0.5 * Math.sin(t * 2.3)) * 4), 1, c.raiz);
    var xs = [13, 18, 24];
    for (k = 0; k < 3; k++) {
      var h = 1 + Math.round((0.5 + 0.5 * Math.sin(t * 2.6 + k * 1.9)) * 3);
      R(xs[k], g - h + 1, 1, h, c.raiz);
    }
    for (k = 0; k < 4; k++) {
      ph = frac(t * 0.8 + k / 4);
      if (ph > 0.85) continue;
      var fx = 3 - k * 3 - Math.round(ph * 12) + Math.round(Math.sin(ph * 2 * Math.PI + k) * 3);
      var fy = g - 4 - Math.round(ph * 18), q = (Math.floor(t * 5) + k) % 2;
      R(fx, fy + 2, 2, 1, c.sombra);
      R(fx, fy, 2, 2, c.folha);
      R(fx + q, fy + 1 - q, 1, 1, ELEM.grama);
    }
  }
  // Água: uma onda alta que corre atrás do casco de trás (crista subindo e descendo e se curvando para o
  // cavalo, espuma), marolas que ficam para trás e 3 gotas
  function auraAgua(R, t) {
    var g = AURA.chao, c = AURA.agua, k, ph;
    var b = Math.round(Math.sin(t * 5)), o = Math.round(frac(t * 1.2) * 4);
    R(-18, g - 2, 24, 3, c.fundo);
    R(-11, g - 5, 14, 3, ELEM.agua);
    R(-6, g - 8 + b, 10, 3, ELEM.agua);
    R(-3, g - 11 + b, 7, 3, ELEM.agua);
    R(1, g - 13 + b, 5, 2, ELEM.agua);                        // a crista se curva para o cavalo
    R(-1, g - 12 + b, 3, 1, c.espuma);
    R(4, g - 14 + b, 3, 1, c.espuma);
    R(-6, g - 9 + b, 3, 1, c.espuma);
    R(-11, g - 6, 4, 1, c.espuma);
    R(-17, g - 3, 4, 1, c.espuma);
    R(-26 - o, g - 1, 6, 2, ELEM.agua);
    R(-33 - o, g, 5, 1, c.fundo);
    for (k = 0; k < 3; k++) {
      ph = frac(t * 1.5 + k / 3);
      if (ph > 0.8) continue;
      R(5 - k * 4 - Math.round(ph * 9), g - 14 + b - Math.round(Math.sin(ph * Math.PI) * 5), 1, 1, c.gota);
    }
  }
  var AURA_DESENHO = { fogo: auraFogo, grama: auraGrama, agua: auraAgua };
  // onde a aura vai em volta do cavalo (P0 de 2026-12-07; antes, a caixa 40×32 inteira presa à sela, 1:1, ficava com um
  // terço do corpo do cavalo do lote 96): o meio dela (AURA_MEIO, entre a garupa 8 e o focinho 38 do desenho antigo) no meio
  // entre a garupa e o focinho do cavalo, a linha do chão nos cascos e cada pixel dela com grao pixels da pista.
  // an = âncoras em pixels de arte relativas ao canto do sprite (Sprites.anchorsFor); x = canto do sprite e feetY = a linha
  // logo abaixo dos cascos, em px do canvas (a pista com S = 1)
  var AURA_MEIO = 23;
  function auraNoCavalo(an, x, feetY, grao) {
    var g = grao > 0 ? Math.max(1, Math.round(grao)) : GRAO;
    var meio = an && an.rear && an.nose ? (an.rear[0] + an.nose[0]) / 2 : AURA_MEIO;
    return { x: Math.round(x + meio - AURA_MEIO * g), y: feetY - (AURA.chao + 1) * g, escala: g };
  }
  // (x, y) = canto do sprite em px do canvas (o mesmo de Sprites.drawHorse), escala = px do canvas por pixel
  // de arte, t = relógio (segundos de apresentação; a tela soma um deslocamento por raia). Em reduzido, só o
  // contorno. true se desenhou (e conta em _stats.auras); elemento sem skill de tipo: false, nada desenhado.
  // Auras de tipo AO VIVO (escolha do Vinicius em 2026-12-08, a partir dos esboços procedurais: Fogo A "chaminhas", Água A
  // "molhado e gotas" — os dois discretos — e Grama v1 "trilha que brota"; aposentam as tiras do PixelLab). Partículas
  // desenhadas a cada quadro no grão das auras (célula = 2 px do molde = FX.GRAO px da pista), a partir da forma do quadro
  // do molde que está na tela (Sprites.auraDoCavalo: silhueta, anel em volta dela, topo do pelo, juntas, cascos em apoio).
  // Nada sorteado com estado: cada partícula i nasce no laço de AURA_VIVA.N quadros do esboço (15 q/s) pelo hash dela e da
  // raia, e a idade sai do relógio; o ponto de onde nasce é a forma do quadro do molde de quando nasceu (a fase do galope
  // menos a idade × a cadência). O que fica no ar anda para trás em relação ao cavalo (escala pela velocidade do chão); o
  // que toca o chão (respingo, tufo, trilha) fica preso a ele, na velocidade real da pista (viva.vChao). Intensidade: o
  // ganho vai do cruzeiro ao esforço pelo nível da postura (0 a 1; a ponte fica no meio). Cada célula é pintada numa grade
  // (a última por cima, como nos esboços) e a grade sai em fillRect agrupados por cor, com as células vizinhas da mesma cor
  // numa linha juntas. Orçamento (guia §9): ≤ AURA_VIVA.orcamento partículas por quadro somando todos os cavalos
  // (cotasAura: o jogador até porCavalo; os rivais dividem o resto por igual, com a densidade das emissões reduzida na
  // mesma proporção). Contam como partícula: chaminha, gota, respingo, brilho, tufo e terrão; a borda das chamas e a trilha
  // da grama são faixas (fillRect, sem contar).
  var AURA_VIVA = {
    qps: 15, N: 24,
    esq: 66, dir: 14, cima: 26, baixo: 4,
    orcamento: 150, porCavalo: 50, chaoRef: 6,
    fogo: { np: 72, vida: [6, 12], vx: [1.6, 3.2], vy: [0.4, 1.1], menor: 0.15, ganho: [0.75, 1.15], esperado: 34, borda: 0.42, borda2: 0.55 },
    // Água: no esboço (72 gotas de 1 célula) ficou sutil demais no celular — 96 gotas por laço, metade delas de 2 × 2, as
    // pequenas em gota de 1 × 2, risco de 4 células ao soltar, respingo de 5 e brilho um pouco mais frequente
    agua: { np: 96, vida: [7, 13], vx: [1.6, 3.4], vy: [0.6, 1.6], grav: 0.28, grande: 0.5, brilho: [0.64, 0.58], ganho: [0.75, 1.15], esperado: 50 },
    grama: { vida: 10, trilha: 46, ganho: [0.85, 1.2], esperado: 24 }
  };
  // as cores (Resurrect 64): índice na grade → hex
  var COR_VIVA = ['', '#fbff86', '#f9c22b', '#f79617', '#fb6b1d', '#e83b3b', '#b33831', '#6e2727', '#ffffff', '#8fd3ff', '#4d9be6', '#91db69', '#cddf6c'];
  var V_AM = 1, V_OU = 2, V_LJ = 3, V_LR = 4, V_VM = 5, V_VE = 6, V_BR = 7, V_BC = 8, V_AC = 9, V_AZ = 10, V_VC = 11, V_VL = 12;
  // a chaminha por tamanho: [dx, dy, papel] (0 = ponta, para trás e para cima; 1 = corpo; 2 = núcleo)
  var CHAMA = [null,
    [[0, 0, 1]],
    [[-1, -1, 0], [0, 0, 2], [1, 0, 1], [0, 1, 1]],
    [[-1, -1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 2], [0, -1, 1], [-1, 0, 1]],
    [[-2, -2, 0], [-1, -1, 1], [0, -1, 1], [-1, 0, 1], [0, 0, 2], [1, 0, 1], [0, 1, 1], [1, 1, 2], [2, 1, 1], [1, 2, 1], [0, 2, 1], [-2, 0, 0], [0, -2, 0]]];
  // [ponta, corpo, núcleo] conforme a chaminha envelhece: o núcleo de fbff86 a f9c22b… e a ponta de fb6b1d a b33831
  var CHAMA_COR = [[V_LR, V_OU, V_AM], [V_VM, V_LJ, V_OU], [V_VE, V_LR, V_LJ], [V_VE, V_VM, V_LR], [V_BR, V_VE, V_VM]];
  var TUFO_ALT = [2, 3, 4, 5, 5, 5, 4, 3, 2, 1], TUFO_LAMINAS = [[-3, -2], [-1, 0], [1, -1], [3, -2]];
  var GW = (AURA_VIVA.esq + 64 + AURA_VIVA.dir + 3) & ~3, GH = AURA_VIVA.cima + 48 + AURA_VIVA.baixo;
  var grade = new Uint8Array(GW * GH), grade32 = new Uint32Array(grade.buffer), corridas = new Int32Array(GW * GH), porCor = new Int32Array(GW * GH), contaCor = new Int32Array(COR_VIVA.length), baseCor = new Int32Array(COR_VIVA.length);
  var gX = 0, gY = 0, gCel = 2, gR0 = 0, gR1 = -1, gC0 = 0, gC1 = -1;
  function gradeInicia(x0, y0, cel) { gX = x0; gY = y0; gCel = cel; gR0 = GH; gR1 = -1; gC0 = GW; gC1 = -1; }
  // pinta a célula (x, y) (células a partir do canto da grade do cavalo; fração arredonda)
  function pinta(x, y, cor) {
    var c = Math.round(x) + AURA_VIVA.esq, r = Math.round(y) + AURA_VIVA.cima;
    if (c < 0 || r < 0 || c >= GW || r >= GH) return;
    grade[r * GW + c] = cor;
    if (r < gR0) gR0 = r; if (r > gR1) gR1 = r; if (c < gC0) gC0 = c; if (c > gC1) gC1 = c;
  }
  function vazia(x, y) {
    var c = Math.round(x) + AURA_VIVA.esq, r = Math.round(y) + AURA_VIVA.cima;
    return c < 0 || r < 0 || c >= GW || r >= GH || !grade[r * GW + c];
  }
  // a grade para o canvas: as corridas de células iguais numa linha, agrupadas por cor (um fillStyle por cor); limpa a grade
  function gradeDesenha(ctx) {
    if (gR1 < 0) return 0;
    var nC = 0, r, c, i, k, W4 = GW >> 2, c4a = gC0 >> 2, c4b = gC1 >> 2;
    for (k = 0; k < contaCor.length; k++) contaCor[k] = 0;
    for (r = gR0; r <= gR1; r++) {
      // de 4 em 4 células (a grade é quase toda vazia); a linha volta a zero no caminho
      for (var c4 = c4a; c4 <= c4b; c4++) {
        if (!grade32[r * W4 + c4]) continue;
        var cFim = (c4 << 2) + 3;
        for (c = c4 << 2; c <= cFim; c++) {
          var v = grade[r * GW + c];
          if (!v) continue;
          var c0 = c;
          while (c + 1 < GW && grade[r * GW + c + 1] === v) { c++; }
          corridas[nC++] = (v << 26) | (r << 16) | (c0 << 8) | (c - c0 + 1);
          contaCor[v]++;
          if (c > cFim) { c4 = c >> 2; cFim = (c4 << 2) + 3; }
        }
      }
      grade.fill(0, r * GW + (c4a << 2), r * GW + Math.min(GW, (c4b << 2) + 4 + GW));
    }
    // por cor (contagem): um fillStyle por cor, as corridas dela em seguida
    var soma = 0;
    for (k = 1; k < contaCor.length; k++) { baseCor[k] = soma; soma += contaCor[k]; }
    for (i = 0; i < nC; i++) { var cor = corridas[i] >>> 26; porCor[baseCor[cor]++] = corridas[i]; }
    var ant = 0;
    for (i = 0; i < nC; i++) {
      var q = porCor[i], cq = q >>> 26;
      if (cq !== ant) { ctx.fillStyle = COR_VIVA[cq]; ant = cq; }
      ctx.fillRect(gX + (((q >>> 8) & 255) - AURA_VIVA.esq) * gCel, gY + (((q >>> 16) & 1023) - AURA_VIVA.cima) * gCel, (q & 255) * gCel, gCel);
    }
    stats.auraRects += nC;
    return nC;
  }
  // ruído de valor 2D (suave, sem estado) e o ruído que corre (duas oitavas), como os esboços
  function hash3(a, b, s) { return hash(Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 1442695041)); }
  function ruido(X, Y, s) {
    var ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash3(ix, iy, s), b = hash3(ix + 1, iy, s), c = hash3(ix, iy + 1, s), d = hash3(ix + 1, iy + 1, s);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }
  function corre(X, Y, s) { return ruido(X, Y, s) * 0.65 + ruido(X * 2 + 3.1, Y * 2 + 1.7, s + 11) * 0.35; }
  function hp(i, k, sem) { return hash(Math.imul(i + 1, 2654435761) ^ Math.imul(k + 7, 40503) ^ Math.imul(sem + 3, 2246822519)); }
  // os sorteios fixos de cada partícula (vida, nascimento, ponto, velocidades…) por raia, calculados uma vez: hpTab(sem)[i·10 + k]
  var HP_N = 128, hpTabs = {};
  function hpTab(sem) {
    var T = hpTabs[sem];
    if (T) return T;
    T = new Float32Array(HP_N * 10);
    for (var i = 0; i < HP_N; i++) for (var k = 0; k < 10; k++) T[i * 10 + k] = hp(i, k, sem);
    return (hpTabs[sem] = T);
  }
  // a borda das chamas muda no ritmo dos esboços (15 q/s): por raia, a última borda calculada (forma e quadro do esboço)
  // é repetida enquanto os dois não mudam
  var bordaMemo = {};
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  // cotas por cavalo: lista[j] = true se é o do jogador. O jogador fica com até porCavalo; os rivais dividem o resto
  function cotasAura(lista) {
    var A = AURA_VIVA, n = lista.length, eu = lista.indexOf(true), out = [];
    var minha = eu >= 0 ? Math.min(A.porCavalo, A.orcamento) : 0, rivais = n - (eu >= 0 ? 1 : 0);
    var cada = rivais ? Math.min(A.porCavalo, Math.floor((A.orcamento - minha) / rivais)) : 0;
    for (var j = 0; j < n; j++) out.push(lista[j] ? minha : cada);
    return out;
  }
  function spViva() { var SP = sp(); return SP && SP.formaAuraEm ? SP : null; }
  // a camada de trás (antes de todos os cavalos). Devolve as partículas desenhadas
  function auraViva(ctx, el, V, t) {
    var A = AURA_VIVA, P = A[el], f = V.forma, G = f.G, cel = f.cel, SP = spViva();
    var u = t * A.qps, nv = clamp01(+V.nivel || 0), g = P.ganho[0] + (P.ganho[1] - P.ganho[0]) * nv;
    var max = V.max >= 0 ? V.max : A.porCavalo, sem = V.semente | 0, n = 0;
    var vg = (+V.vChao > 0 ? V.vChao : 0) / (cel * A.qps);                                     // células do chão por quadro do esboço
    var kv = Math.max(0.6, Math.min(1.4, vg / A.chaoRef));
    var ritmo = +V.taxa > 0 ? V.taxa * f.F / f.GF / A.qps : 0;                                  // quadros do molde por quadro do esboço
    var dens = Math.min(1, max / P.esperado), N = A.N, T = hpTab(sem), i, k;
    // (forma.em e forma.pousos: os mesmos dados sem o Sprites, para os testes no Node)
    function forma(idade) { return ritmo > 0 ? (f.em ? f.em(idade * ritmo) : SP ? SP.formaAuraEm(f, idade * ritmo) : G) || G : G; }
    if (el === 'grama') {
      // presa ao chão do mundo: a grade no grão do mundo (a coluna 0 numa célula inteira do chão)
      var cam = +V.cam || 0, wc = Math.round((f.ox + cam) / cel), gx0 = Math.round(wc * cel - cam), dx0 = (f.ox - gx0) / cel;
      gradeInicia(gx0, f.oy, cel);
      var chao = G.chao, x1 = -1, xr = 1e9;
      for (i = 0; i < G.cascos.length; i++) { x1 = Math.max(x1, G.cascos[i]); xr = Math.min(xr, G.cascos[i]); }
      if (x1 < 0) { x1 = Math.round(G.cw * 0.55); xr = Math.round(G.cw * 0.3); }
      // trilha verde clara que se desfaz para trás (sem a faixa escura do esboço). No jogo o gramado já tem pintas 91db69:
      // a linha da trilha vai no tom mais claro (cddf6c) e as pintas de cima no 91db69
      // cheia entre os cascos no chão e se desfazendo nas Lt células atrás do casco de trás
      var Lt = Math.round(P.trilha * g);
      for (var x = x1; x >= xr - Lt; x--) {
        var kk = Math.max(0, xr - x) / Lt, wx = (wc + x) / 3;
        if (ruido(wx, 0.5, 31) > 0.25 + 0.7 * kk) pinta(x, chao, V_VL);
        if (ruido(wx, 2.5, 32) > 0.55 + 0.45 * kk) pinta(x, chao - 1, V_VC);
      }
      // um tufo por pisada (os pousos do ciclo, Sprites.pousosAura): cresce, deita para trás com o vento e murcha
      // a vida do tufo encolhe quando o chão corre mais que o dos esboços (6 células por quadro): ele fica nos mesmos ~60
      // células atrás do casco em vez de sumir longe do cavalo; a forma (cresce, deita, murcha) segue a idade relativa
      var vida = P.vida * g * Math.max(0.5, Math.min(1, A.chaoRef / Math.max(vg, 1e-6)));
      if (ritmo > 0 && (SP || f.pousos)) for (var fq = 0; fq < f.F && n < max; fq++) {
        var ps = f.pousos ? f.pousos(fq) : SP.pousosAura(f, fq);
        if (!ps.length) continue;
        var d0 = ((f.fase - fq) % f.F + f.F) % f.F;
        for (var vez = 0; n < max; vez++) {
          var a = (d0 + vez * f.F) / ritmo;
          if (a >= vida) break;
          for (var h = 0; h < ps.length && n < max; h++) {
            var tx = ps[h] + dx0 - vg * a, sd = fq * 7 + h * 13 + sem, ai = Math.floor(a * 10 / vida);
            if (hp(sd, 4, sem) > Math.min(1, g) * dens) continue;   // no cruzeiro (e no corte do orçamento) pula alguns tufos
            var alt = TUFO_ALT[Math.min(ai, 9)], deita = ai >= 4 ? 1 : 0;
            for (var l = 0; l < 4; l++) {
              var ldx = TUFO_LAMINAS[l][0], hh = alt + TUFO_LAMINAS[l][1];
              for (var yy = 0; yy < hh; yy++) {
                var topo = yy === hh - 1;
                pinta(tx + ldx - (deita && yy >= 2 ? 1 : 0), chao - yy, topo ? ((sd + ldx + 3) % 3 === 0 ? V_AM : V_VL) : yy === 0 ? V_VC : V_VL);
              }
            }
            n++;
            if (ai <= 1 && n < max) { pinta(tx - 2 - ai, chao - 2 - ai, V_VL); pinta(tx + 2, chao - 3, V_VC); n++; }
          }
        }
      }
      gradeDesenha(ctx);
      return n;
    }
    gradeInicia(f.ox, f.oy, cel);
    if (el === 'fogo') {
      // a borda de 1 célula que tremula na metade de cima (a chaminha nasce do corpo)
      var uq = Math.floor(u), bm = bordaMemo[sem];
      if (!bm || bm.G !== G || bm.uq !== uq) {
        bm = bordaMemo[sem] || (bordaMemo[sem] = { G: null, uq: 0, n: 0, c: new Int16Array(1024) });
        bm.G = G; bm.uq = uq; bm.n = 0;
        for (i = 0; i < G.anel.length && bm.n < 1021; i += 2) {
          var bx = G.anel[i], by = G.anel[i + 1];
          if (corre(bx / 1.5 + uq * 40 / 24, by / 3 + uq * 16 / 24, 5) > P.borda) {
            var baixo = !G.m[(by + 1) * G.cw + bx] && corre(bx / 1.5 + uq * 40 / 24, (by + 1) / 3 + uq * 16 / 24, 6) > P.borda2;
            bm.c[bm.n++] = bx; bm.c[bm.n++] = by; bm.c[bm.n++] = baixo ? 1 : 0;
          }
        }
      }
      for (i = 0; i < bm.n; i += 3) pinta(bm.c[i], bm.c[i + 1], V_LR);
      for (i = 0; i < bm.n; i += 3) if (bm.c[i + 2] && vazia(bm.c[i], bm.c[i + 1] + 1)) pinta(bm.c[i], bm.c[i + 1] + 1, V_VM);
      var PN = Math.min(HP_N, Math.round(P.np * (g > 1 ? g : Math.sqrt(g)) * dens));
      for (i = 0; i < PN && n < max; i++) {
        var vidaF = P.vida[0] + Math.floor(T[i * 10 + 1] * (P.vida[1] - P.vida[0] + 1));
        var s = Math.floor(i * N / PN) + Math.floor(T[i * 10 + 9] * 3), idade = ((u - s) % N + N) % N;
        if (idade >= vidaF) continue;
        var Gb = forma(idade), ne = Gb.nEmite;
        if (!ne) continue;
        var e = Math.floor(T[i * 10 + 2] * ne) * 2, x0 = Gb.anel[e], y0 = Gb.anel[e + 1];
        var vx = -(P.vx[0] + T[i * 10 + 3] * (P.vx[1] - P.vx[0])) * kv, vy = -(P.vy[0] + T[i * 10 + 4] * (P.vy[1] - P.vy[0]));
        var px = x0 + vx * idade, py = y0 + vy * idade, kq = idade / vidaF;
        var tam = kq < 0.2 ? 4 : kq < 0.45 ? 3 : kq < 0.75 ? 2 : 1;
        if (T[i * 10 + 5] < P.menor) tam = Math.max(1, tam - 1);
        var pal = CHAMA_COR[Math.min(4, Math.floor(kq * 5))], forma1 = CHAMA[tam];
        for (k = 0; k < forma1.length; k++) pinta(px + forma1[k][0], py + forma1[k][1], pal[forma1[k][2]]);
        n++;
      }
    } else {
      var PA = Math.min(HP_N, Math.round(P.np * (g > 1 ? g : Math.sqrt(g)) * dens)), ch = G.chao, gr = P.grav;
      for (i = 0; i < PA && n < max; i++) {
        var vidaA = P.vida[0] + Math.floor(T[i * 10 + 1] * (P.vida[1] - P.vida[0] + 1));
        var sA = Math.floor(i * N / PA) + Math.floor(T[i * 10 + 9] * 3), id = ((u - sA) % N + N) % N;
        if (id >= vidaA) continue;
        var Ga = forma(id), np2 = Ga.gotas.length >> 1;
        if (!np2) continue;
        var ea = Math.floor(T[i * 10 + 2] * np2) * 2, ax = Ga.gotas[ea], ay = Ga.gotas[ea + 1];
        var avx = -(P.vx[0] + T[i * 10 + 3] * (P.vx[1] - P.vx[0])) * kv, avy = -(P.vy[0] + T[i * 10 + 4] * (P.vy[1] - P.vy[0]));
        var gx = ax + avx * id, gy = ay + avy * id + gr * id * id / 2;
        if (gy >= ch) {
          // tocou o chão: o respingo, preso a ele, por 2 quadros do esboço
          var aL = ay >= ch ? 0 : (-avy + Math.sqrt(avy * avy + 2 * gr * (ch - ay))) / gr;
          if (id - aL < 2) {
            var sx = ax + avx * aL - vg * (id - aL);
            pinta(sx - 2, ch, V_AC); pinta(sx - 1, ch, V_BC); pinta(sx + 1, ch, V_BC); pinta(sx + 2, ch, V_AC); pinta(sx, ch - 1, V_AC);
            n++;
          }
          continue;
        }
        if (id <= 1) { pinta(gx, gy, V_BC); pinta(gx + 1, gy, V_AC); pinta(gx + 2, gy, V_AZ); pinta(gx + 3, gy, V_AZ); }   // borrifo: risco
        else if (T[i * 10 + 6] < P.grande && id / vidaA < 0.6) { pinta(gx, gy, V_BC); pinta(gx + 1, gy, V_AC); pinta(gx, gy + 1, V_AC); pinta(gx + 1, gy + 1, V_AZ); }
        else { pinta(gx, gy, (i + Math.floor(id)) % 3 ? V_BC : V_AC); pinta(gx, gy + 1, V_AZ); }
        n++;
      }
    }
    gradeDesenha(ctx);
    return n;
  }
  // a camada da frente (logo depois do próprio cavalo): os brilhos do pelo molhado da Água, 1 a 2 células brancas que
  // piscam no topo do dorso, da garupa e do pescoço — só em células de pelagem ou crina, longe do jóquei e da sela e
  // nunca no contorno (Sprites.formaAura, brilho). Devolve as partículas (brilhos) desenhadas; os outros tipos, 0
  function drawTypeAuraFrente(ctx, elemento, viva, t, reduzido) {
    if (!ctx || reduzido || elemento !== 'agua' || !viva || !viva.forma) return 0;
    var A = AURA_VIVA, f = viva.forma, B = f.G.brilho, cel = f.cel, u = (isFinite(t) ? t : 0) * A.qps;
    var nv = clamp01(+viva.nivel || 0), lim = A.agua.brilho[0] + (A.agua.brilho[1] - A.agua.brilho[0]) * nv;
    var max = Math.max(0, (viva.max >= 0 ? viva.max : A.porCavalo) - (viva.usadas | 0)), n = 0, run = -1, ry = -1, rx1 = -1;
    ctx.fillStyle = COR_VIVA[V_BC];
    function fecha() { if (run >= 0) { ctx.fillRect(f.ox + run * cel, f.oy + ry * cel, (rx1 - run + 1) * cel, cel); stats.auraRects++; run = -1; } }
    for (var i = 0; i < B.length && n < max; i += 2) {
      var x = B[i], y = B[i + 1], aceso = corre(x / 2, y / 2 + u / 2, 61 + (viva.semente | 0)) > lim;
      // o brilho de 2 células ao longo do dorso: a célula à esquerda de uma acesa também acende
      var prox = i + 2 < B.length && B[i + 3] === y && B[i + 2] === x + 1 && corre((x + 1) / 2, y / 2 + u / 2, 61 + (viva.semente | 0)) > lim;
      if (!aceso && !prox) continue;
      if (run >= 0 && ry === y && rx1 === x - 1) rx1 = x;
      else { fecha(); run = x; rx1 = x; ry = y; }
      if (aceso) n++;
    }
    fecha();
    stats.particulasAura += n;
    viva.usadas = (viva.usadas | 0) + n;
    return n;
  }
  function drawTypeAura(ctx, elemento, x, y, escala, t, reduzido, viva) {
    var desenho = AURA_DESENHO[elemento];
    if (!ctx || !desenho || !Object.prototype.hasOwnProperty.call(AURA_DESENHO, elemento)) return false;
    var S = escala > 0 ? escala : 1, tt = isFinite(t) ? t : 0;
    if (!reduzido && viva && viva.forma && viva.forma.G) {
      var n = auraViva(ctx, elemento, viva, tt);
      viva.usadas = n;
      stats.auras++; stats.aurasVivas++; stats.particulasAura += n;
      return true;
    }
    function R(dx, dy, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x + dx * S, y + dy * S, w * S, h * S); }
    auraContorno(R, elemento);
    if (!reduzido) desenho(R, tt);
    stats.auras++;
    return true;
  }

  // ===========================================================================
  // Natureza: sol, chuva, névoa, nublado, vento, folhas e poeira (spec §7)
  // ===========================================================================
  // Tetos por tela: a densidade é em pixels de arte (independe do DPR) e para em telas grandes.
  // Grão do mundo (P0 de cenário e clima, 2026-12-07): o cavalo do lote 96 (~116 × 86 px de arte na caixa de 128 × 96)
  // tem o dobro da caixa 40 × 32 para a qual os efeitos do mundo foram desenhados, e a Grade 2 deixou o pixel da pista com
  // 2 px do aparelho no celular em pé (0,67 px de CSS). A tela passa GRAO como o pixel dos efeitos do mundo (o P da
  // natureza, o S da poeira, do rastro, das partículas de skill e da aura de tipo): retângulos de 2 px da pista (guia §8:
  // partículas de 1 a 2 px), 4 px do aparelho no celular (1,33 px de CSS, o tamanho da grade 4 de antes).
  var GRAO = 2;
  // Raias e topo da pista (layout da tela da corrida; decisão R3 do Vinicius, 2026-12-07). kH = pixels da pista por pixel
  // do HUD. O teto da raia era 26 × kH (a raia de 26 px da interface): com o cavalo de 96 a raia ficava alta demais (celular
  // 52, PC 39). R3: teto de 26 × (1 + (kH − 1) / 2) (celular 39, PC 33); o piso (13 × kH, 12 × kH no compacto) fica. O que
  // a raia perde vira cenário acima da pista (a cena fica da mesma altura: o teto do topo sobe n × o que a raia perdeu).
  // O topo fica num múltiplo do grão do mundo (GRAO): o cenário, desenhado no grão, encosta na pista sem meia linha
  function tetoRaia(kH) { return Math.round(26 * (1 + ((kH > 1 ? kH : 1) - 1) / 2)); }
  // o = { artH, hudH, hudHP, kH, n, compact, grao? } (pixels da pista, menos hudH, do HUD) -> { lane, top, bottom, minTop, laneR1 }
  function raiasDaPista(o) {
    var kH = o.kH > 0 ? o.kH : 1, n = o.n, compact = !!o.compact, g = o.grao > 1 ? Math.round(o.grao) : 1;
    // embaixo da pista, o capim do primeiro plano (drawTrackFront): 22 de arte, 8 no compacto
    var bottom = compact ? 8 : 22;
    var faixaCena = compact ? 12 : 30;   // o mínimo de cenário entre o HUD e a pista
    var minTop = o.hudHP + faixaCena;
    var raiaMin = Math.round((compact ? 12 : 13) * kH);
    // a raia de antes (R1: até 26 × kH) e a de agora (R3), nunca abaixo do piso
    var laneR1 = Math.min(Math.max(Math.floor((o.artH - bottom - minTop) / n), raiaMin), Math.round(26 * kH));
    var lane = Math.max(raiaMin, Math.min(laneR1, tetoRaia(kH)));
    // o teto do topo: a cena inteira tem na tela, no máximo, a altura que tinha na grade da interface (HUD + cenário + 62 +
    // capim, vezes kH), mais o que as raias perderam para o R3 (a cena não encolhe: sobra cenário em cima)
    var topMax = Math.round((o.hudH + faixaCena + 62 + bottom) * kH) - bottom + n * (laneR1 - lane);
    var top = Math.max(minTop, Math.min(o.artH - bottom - n * lane, topMax));
    if (top % g) top = top - (top % g) >= minTop ? top - (top % g) : top + g - (top % g);
    return { lane: lane, top: top, bottom: bottom, minTop: minTop, laneR1: laneR1, faixaCena: faixaCena };
  }
  // Tetos por tela em unidades de P (W/P × H/P). Orçamento do guia §9 (≤ 150 partículas por quadro, os pingos contam):
  // pingos + respingos + folhas da ventania = 110 + 22 + 18 = 150 (eram 240 + 48 + 18 = 306, com pingos de 1 px).
  var NATUREZA = {
    pingosMax: 110, pingoArea: 1000,           // 1 pingo a cada 1000 P² (com P = GRAO: 1 a cada 4000 px² de arte), no máximo 110
    respingosMax: 22, respingoArea: 240,       // vagas de respingo no chão da pista (cada uma acende ~30 % do tempo)
    respingoVagas: 160,
    folhas: { calmo: 0, brisa: 10, ventania: 18 },  // folhas + poeira no ar (metade em reduced)
    poeiraCasco: 3,                            // nuvenzinhas por cavalo (1 em reduced)
    linhasMax: 50,                             // faixas por raio/brilho (o passo cresce em telas grandes)
    retangulosMax: 2600,                       // teto de fillRect por chamada (conferido no fx-test)
    // névoa com volume (P0 de 2026-12-07; era uma faixa de 2 + 6 + 2 px): bancos de miolo em pontilhado de 50% e bordas
    // de 25%, em unidades de P (com P = GRAO, o miolo da frente tem 16 px de pista e o banco inteiro 28)
    nevoaMiolo: { frente: 8, tras: 10 }, nevoaBorda: 3
  };
  var RAIN = {
    vel: 1.5,                                  // alturas de tela por segundo (× 0,8–1,25 por pingo)
    velReduzida: 0.4,                          // em reduced: 40 % da velocidade e metade dos pingos
    relampago: 11,                             // período do relâmpago (s); nunca em reduced
    corLonge: 'rgba(182,204,240,0.50)', corPerto: 'rgba(222,238,255,0.78)',
    corRespingo: 'rgba(220,235,255,0.70)', corVeu: 'rgba(16,26,52,0.26)', corClarao: 'rgba(230,240,255,0.22)'
  };
  var SOMBRA_NUVEM = 'rgba(10,20,40,0.06)';
  // folha voando: 3×2 px de arte com 1 px mais escuro (talo/sombra), 4 quadros girando por função do tempo
  // ('l' = cor da folha, 'd' = a mesma mais escura); espelhada quando o vento sopra para a esquerda
  var FOLHA = {
    cores:   ['#91db69', '#fbb954', '#e6904e', '#a2a947', '#d5e04b'],
    escuras: ['#676633', '#676633', '#9e4539', '#676633', '#a2a947'],
    quadros: [['ll.', '.ld'], ['.ll', 'dl.'], ['lld', '...'], ['.dl', 'll.']]
  };
  // Tom e alfa por piso, para o sol não sumir no pontilhado claro do piso (contraste medido no navegador):
  // calor = traço da miragem; poeira = miolo (cor, alfa) e, na areia, 1 px de borda mais escura
  // (o creme antigo dava a mesma cor do pontilhado claro do piso: o traço da miragem é branco-azulado)
  // com o cenário da região (o.paleta), o clima já está na troca de paleta das camadas (guia §3): a natureza sai sem véus
  // nem tintas de tela inteira, nas cores sólidas da mestra; névoa em pontilhado de 50%; só o relâmpago tem alfa
  var PALETA_NAT = {
    pingoLonge: '#8fd3ff', pingoPerto: '#c7dcd0', respingo: '#c7dcd0', calor: '#c7dcd0', nevoa: '#c7dcd0', grao: '#694f62', graoPiso: { grama: '#4c3e24', terra: '#6e2727', areia: '#9e4539' },   // V4: grão escuro, por piso
    folhas: ['#91db69', '#fbb954', '#e6904e', '#a2a947', '#d5e04b'], folhasEscuras: ['#239063', '#cd683d', '#9e4539', '#676633', '#a2a947']
  };
  var CALOR = { areia: 'rgba(220,238,255,0.50)', terra: 'rgba(220,238,255,0.40)', grama: 'rgba(240,255,224,0.24)' };
  // poeira dos cascos na mestra, sem alfa: a nuvenzinha some (deixa de ser desenhada) na segunda metade da vida
  var POEIRA = {
    // V4 (clima legível): a poeira é MAIS ESCURA que o piso (era creme e sumia no pontilhado claro da areia e da terra)
    terra: { cor: '#6e2727', borda: null },
    areia: { cor: '#9e4539', borda: null }
  };

  function semente(seed) { var s = Number(seed); return Math.floor(hash((isFinite(s) ? s >>> 0 : 0) ^ SAL_NATUREZA) * 65536); }
  // passo vertical das faixas: base·P, maior em telas grandes (no máximo linhasMax faixas)
  function passo(total, P, base) { return Math.max(base * P, Math.ceil(total / NATUREZA.linhasMax / P) * P); }
  // o mesmo sol do Sprites.drawTrack (canto de cima, à direita)
  function solPos(c) { return { x: Math.round(c.W * 0.82), y: Math.round(Math.max(10 * c.P, (c.top - 22 * c.P) * 0.25)) }; }
  function rgbaN(r, g, b, a) { return 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')'; }

  // ---- camada de trás (antes dos cavalos): coisas do chão ----
  // faixas de calor ondulando sobre a pista (sol; nunca em reduced)
  function calor(c) {
    var ctx = c.ctx, P = c.P, alt = c.bot - c.top;
    if (alt < 8 * P) return;
    var seg = Math.max(7 * P, Math.ceil(c.W / 80 / P) * P), faixas = [0.12, 0.38, 0.66];
    ctx.fillStyle = c.paleta ? PALETA_NAT.calor : CALOR[c.piso] || CALOR.grama;
    for (var b = 0; b < faixas.length; b++) {
      var y0 = c.top + snap(alt * faixas[b], P), deriva = mod(c.t * (5 + 3 * b) * P, seg);
      for (var x = deriva - seg; x < c.W; x += seg) {
        var dy = Math.round(Math.sin(x / (9 * P) + c.t * 3.2 + b * 1.7) * 1.4) * P - (c.lift ? c.lift(x) : 0);
        if (c.paleta) ctx.fillRect(snap(x, P) + 2 * P, y0 + dy, P, P);   // um brilho de 1 px
        else ctx.fillRect(snap(x, P), y0 + dy, 5 * P, P);
        stats.natureza.calor++;
      }
    }
  }
  // respingos no chão da pista: só na faixa [laneTop, trackBottom], presos ao chão (cam)
  function respingos(c) {
    var ctx = c.ctx, P = c.P, alt = c.bot - c.top;
    if (alt < 6 * P) return;
    var linhas = Math.max(1, Math.floor((alt - 5 * P) / P));
    var vagas = Math.min(NATUREZA.respingoVagas, Math.round((c.W / P) * (alt / P) / NATUREZA.respingoArea));
    var span = c.W + 20 * P, lento = c.red ? RAIN.velReduzida : 1, n = 0;
    ctx.fillStyle = c.paleta ? PALETA_NAT.respingo : RAIN.corRespingo;
    for (var j = 0; j < vagas && n < NATUREZA.respingosMax; j++) {
      if (c.red && (j & 1)) continue;
      var per = (0.45 + 0.4 * hash(c.sd + j * 7 + 900)) / lento;
      var u = c.t / per + hash(c.sd + j * 7 + 901), ph = frac(u);
      if (ph >= 0.3) continue;
      var cyc = Math.floor(u);
      var px = snap(mod(hash(c.sd + j * 13 + cyc * 7919) * span - c.cam, span) - 10 * P, P);
      var py = c.top + 4 * P + Math.floor(hash(c.sd + j * 11 + cyc * 104729) * linhas) * P;   // até trackBottom − 2P
      if (c.lift) py -= c.lift(px);                        // no relevo da subida, o chão sobe junto
      if (ph < 0.12) {          // gota batendo: coroa baixa e o anel no chão
        ctx.fillRect(px - P, py - P, P, P); ctx.fillRect(px + P, py - P, P, P);
        ctx.fillRect(px, py - 2 * P, P, P); ctx.fillRect(px - P, py, 3 * P, P);
      } else {                  // gotinhas abrindo
        ctx.fillRect(px - 2 * P, py - P, P, P); ctx.fillRect(px + 2 * P, py - P, P, P);
        ctx.fillRect(px - P, py - 3 * P, P, P); ctx.fillRect(px + P, py - 3 * P, P, P);
      }
      n++;
    }
    stats.natureza.respingos += n;
  }
  // pontilhado sólido na grade do grão P (células de P × P): densidade 2 = xadrez de 50%, 4 = 25% (uma célula em quatro,
  // em zigue-zague). Em cache por P, densidade e cor; a tela cresce quando precisa. null sem canvas (Node)
  var pontCache = {};
  function pontilhado(P, dens, cor, w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var per = 4 * P, k = P + '|' + dens + '|' + cor, e = pontCache[k];
    if (e && e.c.width >= w + per && e.c.height >= h + per) return e;
    var W = Math.max(w + per, e ? e.c.width : 0), H = Math.max(h + per, e ? e.c.height : 0);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, v = hexRgb(cor);
    for (var y = 0; y < H; y++) {
      var j = Math.floor(y / P);
      for (var x = 0; x < W; x++) {
        var i = Math.floor(x / P);
        if (dens === 2 ? (i + j) % 2 : (i + 2 * (j % 2)) % 4) continue;
        var q = (y * W + x) * 4; d[q] = v[0]; d[q + 1] = v[1]; d[q + 2] = v[2]; d[q + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return (pontCache[k] = { c: c, per: per });
  }
  // um retângulo do pontilhado, preso à grade da tela (a fase do desenho segue x e y)
  function retPont(ctx, pt, x, y, w, h) {
    if (w <= 0 || h <= 0) return;
    ctx.drawImage(pt.c, mod(x, pt.per), mod(y, pt.per), w, h, x, y, w, h);
  }
  // névoa: bancos em "pílula" de degraus, andando com o vento (atrás: alto e no fundo da pista; frente: sobre as raias).
  // Com a paleta da região (P0 de 2026-12-07, "névoa com volume"): miolo em pontilhado de 50% com nevoaMiolo × P de altura
  // e bordas de 25% (nevoaBorda × P) em cima e embaixo, cada degrau mais curto que o de dentro; sem a paleta, o véu
  // translúcido de antes (o cenário por código)
  function nevoa(c, frente) {
    var ctx = c.ctx, P = c.P, W = c.W, alt = c.bot - c.top;
    var v = VENTO[c.w.intensity].nuvem * c.w.dir * (c.red ? 0.4 : 1);
    var linhas = frente ? [c.top + alt * 0.12, c.top + alt * 0.5, c.top + alt * 0.84] : [c.top - 34 * P, c.top - 14 * P, c.top + alt * 0.3];
    // o miolo da frente cresce com a faixa das raias (8% dela, no mínimo nevoaMiolo.frente × P): no celular em pé, ~32 px
    var mi = frente ? Math.max(NATUREZA.nevoaMiolo.frente * P, snap(alt * 0.08, P)) : NATUREZA.nevoaMiolo.tras * P, bo = NATUREZA.nevoaBorda * P;
    // na frente dos cavalos o miolo também é de 25% (com 50%, o cavalo que passava atrás do banco virava um xadrez)
    var meio = c.paleta ? pontilhado(P, frente ? 4 : 2, PALETA_NAT.nevoa, W, mi) : null, borda = meio ? pontilhado(P, 4, PALETA_NAT.nevoa, W, bo) : null;
    if (!c.paleta) ctx.fillStyle = frente ? 'rgba(232,238,242,0.15)' : 'rgba(222,230,236,0.20)';
    else if (!meio) ctx.fillStyle = PALETA_NAT.nevoa;   // sem canvas (Node): os mesmos degraus em cor sólida, para medir
    for (var b = 0; b < linhas.length; b++) {
      var s0 = c.sd + b * 17 + (frente ? 300 : 200);
      var bw = snap(W * (0.5 + 0.35 * hash(s0)), P), span = W + bw;
      var vel = (frente ? 11 + 4 * b : 5 + 2 * b) * P * v;
      var x = snap(mod(hash(s0 + 1) * span + c.t * vel, span) - bw, P), y = snap(linhas[b] - mi / 2, P);
      if (c.paleta) {
        // borda de cima (25%), o miolo (50%) com as pontas em degrau e a borda de baixo, cada degrau mais curto
        var R = meio ? retPont : function (cx, pt, a, b, w, h) { if (w > 0 && h > 0) cx.fillRect(a, b, w, h); };
        R(ctx, borda, x + 8 * P, y - bo, bw - 16 * P, bo);
        R(ctx, meio, x + 3 * P, y, bw - 6 * P, P);
        R(ctx, meio, x, y + P, bw, mi - 2 * P);
        R(ctx, meio, x + 3 * P, y + mi - P, bw - 6 * P, P);
        R(ctx, borda, x + 6 * P, y + mi, bw - 12 * P, bo);
      } else {
        var e = (frente ? 5 : 6) * P, y0 = snap(linhas[b], P);
        ctx.fillRect(x + 4 * P, y0 - 2 * P, bw - 8 * P, 2 * P);
        ctx.fillRect(x, y0, bw, e);
        ctx.fillRect(x + 3 * P, y0 + e, bw - 6 * P, 2 * P);
      }
      if (frente) stats.natureza.nevoaFrente++; else stats.natureza.nevoa++;
    }
  }

  // ---- camada da frente (depois dos cavalos): véus, ar e luz ----
  function sol(c) {
    var ctx = c.ctx, P = c.P, W = c.W, H = c.H, s = solPos(c), k, y;
    ctx.fillStyle = 'rgba(255,196,110,0.05)'; ctx.fillRect(0, 0, W, H);
    // brilho do sol em 3 degraus de pixel (sem gradiente suave)
    var R0 = Math.max(W, H) * 0.5, degraus = [[1.0, 0.045], [0.62, 0.055], [0.32, 0.07]];
    for (k = 0; k < degraus.length; k++) {
      var rr = snap(R0 * degraus[k][0], P), py = passo(rr, P, 2);
      ctx.fillStyle = 'rgba(255,240,190,' + degraus[k][1] + ')';
      for (var ry = 0; ry < rr; ry += py) {
        var hw = snap(Math.sqrt(Math.max(0, rr * rr - ry * ry)), P);
        ctx.fillRect(s.x - hw, ry, hw * 2, py);
      }
    }
    // raios de luz descendo do sol para a esquerda: faixas em degraus que alargam e somem
    var incl = [0.5, 0.95, 1.5], pY = passo(H - s.y, P, 4);
    for (k = 0; k < incl.length; k++) {
      var pulso = 0.8 + 0.2 * Math.sin(c.t * 0.5 + k * 2.1);
      for (y = s.y + 4 * P; y < H; y += pY) {
        var d = y - s.y, f = d / H, larg = snap((4 + 22 * f) * P, P), xc = s.x - d * incl[k];
        if (xc + larg < 0) break;
        ctx.fillStyle = 'rgba(255,244,200,' + (0.15 * (1 - 0.7 * f) * pulso).toFixed(3) + ')';
        ctx.fillRect(snap(xc - larg / 2, P), y, larg, pY);
      }
      stats.natureza.raios++;
    }
    // reflexos de lente em pixels
    var pl = 0.5 + 0.5 * Math.sin(c.t * 1.3), fl = [[0.62, 0.22, 5, 0.10], [0.48, 0.38, 3, 0.12], [0.3, 0.6, 7, 0.06]];
    for (k = 0; k < fl.length; k++) {
      var fx = W * fl[k][0], fy = H * fl[k][1], fr = fl[k][2] * P;
      ctx.fillStyle = 'rgba(255,250,220,' + (fl[k][3] * (0.7 + 0.3 * pl)).toFixed(3) + ')';
      ctx.fillRect(Math.round(fx - fr), Math.round(fy - fr / 2), Math.round(fr * 2), Math.round(fr));
      ctx.fillRect(Math.round(fx - fr / 2), Math.round(fy - fr), Math.round(fr), Math.round(fr * 2));
    }
  }
  // pingos inclinados pelo vento (dois tons: longe e perto) e relâmpago raro
  function chuva(c) {
    var ctx = c.ctx, P = c.P, W = c.W, H = c.H;
    if (!c.paleta) { ctx.fillStyle = RAIN.corVeu; ctx.fillRect(0, 0, W, H); }
    var n = Math.min(NATUREZA.pingosMax, Math.round((W / P) * (H / P) / NATUREZA.pingoArea));
    var s = rainSlant(c.w), vel = H * RAIN.vel * (c.red ? RAIN.velReduzida : 1);
    // a tela se repete nas duas direções: o pingo que sai por um lado entra pelo outro, então a folga só
    // precisa cobrir o comprimento do pingo (com folga grande, a maioria cairia fora da tela)
    var topo = 12 * P, spanY = H + 2 * topo, pad = 12 * P * Math.abs(s) + 4 * P, spanX = W + 2 * pad, conta = 0;
    for (var pass = 0; pass < 2; pass++) {
      ctx.fillStyle = c.paleta ? (pass ? PALETA_NAT.pingoPerto : PALETA_NAT.pingoLonge) : pass ? RAIN.corPerto : RAIN.corLonge;
      for (var i = 0; i < n; i++) {
        if (c.red && (i & 1)) continue;
        var perto = hash(c.sd + i * 5 + 9) > 0.68;
        if (perto !== (pass === 1)) continue;
        var sp = (0.8 + 0.45 * hash(c.sd + i * 3 + 2)) * (perto ? 1.15 : 1);
        var y = mod(hash(c.sd + i * 3 + 1) * spanY + c.t * vel * sp, spanY) - topo;
        var x = mod(hash(c.sd + i * 3) * spanX + (y + topo) * s, spanX) - pad;
        // degraus de 3P de altura (longe 2, perto 3: 6P e 9P de comprimento, ~ os 6 e 10 de antes no grão): na Grade 2,
        // com P = GRAO, um pingo é 2 ou 3 fillRect (eram 3 e 5 de 1 px)
        var segs = perto ? 3 : 2;
        for (var k = 0; k < segs; k++) ctx.fillRect(snap(x - s * k * 3 * P, P), snap(y - k * 3 * P, P), P, 3 * P);
        conta++;
      }
    }
    stats.natureza.pingos += conta;
    if (!c.red) {
      var lp = mod(c.t + hash(c.sd + 5) * RAIN.relampago, RAIN.relampago);
      if (lp < 0.06 || (lp > 0.14 && lp < 0.2)) { ctx.fillStyle = RAIN.corClarao; ctx.fillRect(0, 0, W, H); stats.natureza.relampago = 1; }
    }
  }
  // nublado: véu, sombras de nuvem e nuvens da frente levadas pelo vento
  function nublado(c) {
    var ctx = c.ctx, P = c.P, W = c.W, H = c.H, v = VENTO[c.w.intensity].nuvem * c.w.dir * (c.red ? 0.4 : 1);
    ctx.fillStyle = 'rgba(70,92,125,0.14)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = SOMBRA_NUVEM;
    for (var s = 0; s < 3; s++) {
      var cw = W * (0.5 + 0.3 * hash(c.sd + s + 5)), span = W + cw;
      var cx = mod(hash(c.sd + s + 1) * span + c.t * (14 + 6 * s) * P * v, span) - cw / 2;
      var cy = H * (0.35 + 0.4 * hash(c.sd + s + 3));
      for (var ring = 0; ring < 2; ring++) {
        var rw = snap(cw * (ring ? 0.3 : 0.5), P), rh = snap(rw * 0.35, P);
        ctx.fillRect(snap(cx, P) - rw, snap(cy, P) - rh, rw * 2, rh * 2);
      }
      stats.natureza.sombras++;
    }
    // nuvens no topo (canvas em cache do Sprites: só no browser)
    var SP = sp();
    if (!SP || !SP.cloudCanvas || typeof document === 'undefined') return;
    var prev = ctx.globalAlpha;
    for (var q = 0; q < 4; q++) {
      var cc = SP.cloudCanvas(10 + q, P * 2, 'nublado'), sp2 = W + cc.width * 2;
      var x = mod(hash(c.sd + q + 77) * sp2 + c.t * (8 + 4 * q) * P * v, sp2) - cc.width;
      ctx.globalAlpha = prev * 0.85;
      ctx.drawImage(cc, Math.round(x), Math.round(-cc.height * 0.35 + hash(c.sd + q + 9) * H * 0.06));
    }
    ctx.globalAlpha = prev;
  }
  // uma folha: as corridas de 'l' na cor da folha e, por último, o px 'd' escuro
  function desenhaFolha(ctx, X, Y, P, q, espelha, clara, escura) {
    var dx = 0, dy = 0, r, k;
    ctx.fillStyle = clara;
    for (r = 0; r < 2; r++) {
      var linha = espelha ? q[r].split('').reverse().join('') : q[r];
      for (k = 0; k < 3; k++) {
        if (linha.charAt(k) === 'd') { dx = k; dy = r; continue; }
        if (linha.charAt(k) !== 'l') continue;
        var k0 = k;
        while (k + 1 < 3 && linha.charAt(k + 1) === 'l') k++;
        ctx.fillRect(X + k0 * P, Y + r * P, (k - k0 + 1) * P, P);
      }
    }
    ctx.fillStyle = escura;
    ctx.fillRect(X + dx * P, Y + dy * P, P, P);
  }
  // folhas (e poeira no tempo seco) atravessando a tela no sentido do vento
  function folhas(c) {
    var cap = NATUREZA.folhas[c.w.intensity] || 0;
    if (c.red) cap = Math.floor(cap / 2);
    if (!cap) return;
    var ctx = c.ctx, P = c.P, W = c.W, H = c.H, lento = c.red ? 0.4 : 1;
    var pad = 6 * P, span = W + 2 * pad, seco = c.clima !== 'chuva', vb = VENTO[c.w.intensity].folha;
    for (var i = 0; i < cap; i++) {
      var s0 = c.sd + i * 23 + 400;
      var h1 = hash(s0), h2 = hash(s0 + 1), h3 = hash(s0 + 2), h4 = hash(s0 + 3);
      var x = mod(h1 * span + c.w.dir * c.t * vb * (0.7 + 0.6 * h2) * P * lento, span) - pad;
      var y = mod(h3 * H + c.t * (4 + 6 * h4) * P * lento, H) + Math.sin(c.t * lento * (1.6 + h4) + h1 * 6.283) * 5 * P;
      if (x < -2 * P || x >= W || y < 0 || y >= H) continue;
      var X = snap(x, P), Y = snap(y, P);
      if (seco && i % 4 === 3) {                       // grão de poeira
        ctx.fillStyle = c.paleta ? (PALETA_NAT.graoPiso[c.piso] || PALETA_NAT.grao) : 'rgba(214,190,140,0.60)'; ctx.fillRect(X, Y, P, P);
      } else {
        var cor = Math.floor(h2 * FOLHA.cores.length);
        desenhaFolha(ctx, X, Y, P, FOLHA.quadros[Math.floor(frac(c.t * lento * (1.5 + 2 * h3) + h1) * 4)], c.w.dir < 0,
          (c.paleta ? PALETA_NAT.folhas : FOLHA.cores)[cor], (c.paleta ? PALETA_NAT.folhasEscuras : FOLHA.escuras)[cor]);
      }
      stats.natureza.folhas++;
    }
  }

  // o: { weather, wind, t, W, H, P, laneTop, trackBottom, reduced, seed, cam, camada, lift, surface, paleta }
  function natureza(o) {
    o = o || {};
    var H = +o.H || 0;
    return {
      W: +o.W || 0, H: H, P: Math.max(1, Math.round(o.P || 1)), t: +o.t || 0, red: !!o.reduced,
      clima: o.weather || 'sol', w: ventoOk(o.wind), sd: semente(o.seed), cam: +o.cam || 0,
      lift: typeof o.lift === 'function' ? o.lift : null, piso: o.surface || 'grama', paleta: !!o.paleta,
      top: o.laneTop != null ? o.laneTop : Math.round(H * 0.35), bot: o.trackBottom != null ? o.trackBottom : H
    };
  }
  function drawNature(ctx, o) {
    var c = natureza(o);
    if (!ctx || !(c.W > 0 && c.H > 0)) return;
    c.ctx = ctx;
    var camada = o && (o.camada === 'tras' || o.camada === 'frente') ? o.camada : 'tudo';
    if (camada !== 'frente') {
      if (c.clima === 'sol' && !c.red) calor(c);
      else if (c.clima === 'chuva') respingos(c);
      else if (c.clima === 'nevoa') nevoa(c, false);
    }
    if (camada !== 'tras') {
      // (com a paleta da região: o nublado, o véu da névoa e a luz do sol já estão nas camadas)
      if (c.clima === 'chuva') chuva(c);
      else if (c.paleta) { /* nublado, névoa e sol: nada por cima */ }
      else if (c.clima === 'nublado') nublado(c);
      else if (c.clima === 'nevoa') { ctx.fillStyle = 'rgba(200,212,222,0.10)'; ctx.fillRect(0, 0, c.W, c.H); }
      else sol(c);
      folhas(c);
    }
  }
  function drawFogFront(ctx, o) {
    var c = natureza(o);
    if (!ctx || c.clima !== 'nevoa' || !(c.W > 0 && c.H > 0)) return;
    c.ctx = ctx;
    nevoa(c, true);
  }

  // poeira dos cascos (terra ou areia; a tela não chama na chuva). (x, y) = casco de trás no chão (a tela
  // passa a âncora rear do cavalo). A nuvenzinha nasce atrás do casco (borda direita em x − 1 px de arte),
  // vai até x − 9 subindo e crescendo, com o alfa cheio até a metade da vida e depois some.
  function drawHoofDust(ctx, x, y, S, t, surface, reduced) {
    var pe = POEIRA[surface];
    if (!pe || !ctx) return 0;
    var n = reduced ? 1 : NATUREZA.poeiraCasco, lento = reduced ? 0.4 : 1;
    for (var k = 0; k < n; k++) {
      var ph = frac((t || 0) * 2.4 * lento + k / n);
      if (ph >= 0.8) continue;   // (o fim da vida: no lugar do esmaecer por alfa)
      var w = ph < 0.3 ? 2 : 3, h = ph < 0.3 || ph >= 0.7 ? 1 : 2;
      var px = Math.round(x - (1 + ph * 8) * S), py = Math.round(y - (1 + ph * 5) * S);   // canto de baixo, à direita
      var bx = px - w * S, by = py - h * S;
      if (pe.borda) {
        ctx.fillStyle = pe.borda;
        ctx.fillRect(bx - S, by - S, (w + 2) * S, (h + 2) * S);
      }
      ctx.fillStyle = pe.cor;
      ctx.fillRect(bx, by, w * S, h * S);
    }
    stats.natureza.poeiraCascos += n;
    return n;
  }

  // poeira do pouso (guia de integração, Regras 7 e 12): nasce no quadro em que o casco pousa, no ponto do chão onde ele
  // pousou (a tela passa o x de tela de agora desse ponto: a nuvem fica presa ao chão), em 2 tons da cor do chão (cor =
  // V4: 2 a 4 degraus abaixo, até separar ΔL* 22, borda = 1 acima da cor; poeiraDoChao no game.js), sobe e cresce e some aos 0,4 s. idade em segundos reais.
  var POUSO_S = 0.4;
  function drawPoeiraPouso(ctx, x, y, S, idade, cor, borda) {
    if (!ctx || !(idade >= 0) || idade >= POUSO_S) return 0;
    var ph = idade / POUSO_S, w = ph < 0.35 ? 2 : 3, h = ph < 0.35 || ph >= 0.75 ? 1 : 2;
    var bx = Math.round(x - (w / 2 + ph * 3) * S), by = Math.round(y - (1 + ph * 4 + h) * S);
    ctx.fillStyle = cor; ctx.fillRect(bx, by, w * S, h * S);
    if (borda && h > 1) { ctx.fillStyle = borda; ctx.fillRect(bx, by, w * S, S); }
    stats.natureza.poeiraCascos++;
    return 1;
  }

  // ---- traçado de cima: mapa da pista (sala) e minimapa (HUD da corrida) ---------------------------
  // Cores: reta na cor do piso (opts.piso; sem ele, a cor da reta do catálogo), curva e subida na cor do
  // tipo (GameData.BLOCK_TYPES). Largada: quadrado claro com borda escura; chegada: xadrez com borda.
  var MAPA = { largada: '#c7dcd0', borda: '#2e222f', claro: '#c7dcd0', escuro: '#2e222f',
    tipo: { reta: '#ffffff', curva: '#4d9be6', subida: '#f9c22b' } };
  function corTipo(tipo) {
    var g = gameData(), bt = g && g.BLOCK_TYPES && g.BLOCK_TYPES[tipo];
    return bt ? bt.color : (MAPA.tipo[tipo] || MAPA.tipo.reta);
  }
  function lEstrela(h) {
    var v = hexRgb(h).map(function (c) { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; });
    var y = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  }
  var RETA_DL = 15, retaCache = {};
  // V4: a reta na cor do piso; se ficar a menos de RETA_DL de L* da subida (a areia), vira branco
  function corReta(piso) {
    if (retaCache[piso]) return retaCache[piso];
    var ls = lEstrela(corTipo('subida')), lp = lEstrela(piso);
    return (retaCache[piso] = Math.abs(lp - ls) >= RETA_DL ? piso : '#ffffff');   // branco: separa da subida e do painel escuro
  }
  function corBloco(tipo, piso) { return tipo === 'reta' && piso ? corReta(piso) : corTipo(tipo); }
  // escala única (sem distorcer) para o traçado caber na caixa com `folga` pixels de arte de cada lado,
  // centrado: ponto (x, y) em metros -> (ox + x·s, oy + y·s) em pixels de arte
  function encaixe(path, box, folga) {
    var bb = path.bbox, iw = Math.max(1, box.w - 2 * folga), ih = Math.max(1, box.h - 2 * folga);
    var s = Math.min(bb.w > 0 ? iw / bb.w : Infinity, bb.h > 0 ? ih / bb.h : Infinity);
    if (!isFinite(s)) s = 1;
    return { s: s, ox: box.x + folga + (iw - bb.w * s) / 2 - bb.x0 * s, oy: box.y + folga + (ih - bb.h * s) / 2 - bb.y0 * s };
  }
  // linha grossa (t×t pixels de arte) de (ax, ay) a (bx, by), carimbada em pixels inteiros; ult guarda o
  // último carimbo para não repetir o mesmo pixel
  function carimbos(ctx, P, ax, ay, bx, by, t, cor, ult) {
    var dx = bx - ax, dy = by - ay, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    ctx.fillStyle = cor;
    for (var k = ult.x == null ? 0 : 1; k <= n; k++) {
      var cx = Math.round(ax + dx * k / n - t / 2), cy = Math.round(ay + dy * k / n - t / 2);
      if (cx === ult.x && cy === ult.y && cor === ult.cor) continue;
      ult.x = cx; ult.y = cy; ult.cor = cor;
      ctx.fillRect(cx * P, cy * P, t * P, t * P);
    }
  }
  // drawTrackMap(ctx, path, box, opts) -> { largada: [x, y], chegada: [x, y], enc } (pixels de arte)
  //   box = { x, y, w, h, P } em pixels de arte (P = pixels do canvas por pixel de arte);
  //   opts = { piso: cor das retas, linha: 2 | 3 (espessura em pixels de arte; padrão 2), fundo: cor,
  //            semMarcas: sem a largada e a chegada }.
  function drawTrackMap(ctx, path, box, opts) {
    opts = opts || {};
    var P = box.P || 1, t = opts.linha === 3 ? 3 : 2, folga = t + 1;
    if (opts.fundo) { ctx.fillStyle = opts.fundo; ctx.fillRect(box.x * P, box.y * P, box.w * P, box.h * P); }
    var enc = encaixe(path, box, folga), pts = path.pts, ult = {};
    function X(q) { return enc.ox + q[0] * enc.s; }
    function Y(q) { return enc.oy + q[1] * enc.s; }
    // faixa fina por baixo da linha (t + 2: 1 pixel de arte para cada lado), na cor de cada trecho de opts.tercos
    var faixas = opts.tercos || [], ultF = {};
    if (faixas.length && path.ms) {
      for (var f = 0; f + 1 < pts.length; f++) {
        var mm = (path.ms[f] + path.ms[f + 1]) / 2, corF = null;
        for (var z = 0; z < faixas.length; z++) if (mm >= faixas[z].from && mm < faixas[z].to) corF = faixas[z].cor;
        if (corF) carimbos(ctx, P, X(pts[f]), Y(pts[f]), X(pts[f + 1]), Y(pts[f + 1]), t + 2, corF, ultF);
      }
    }
    for (var g = 0; g < path.segs.length; g++) {
      var sg = path.segs[g], cor = corBloco(sg.type, opts.piso);
      for (var k = sg.i0; k < sg.i1; k++) carimbos(ctx, P, X(pts[k]), Y(pts[k]), X(pts[k + 1]), Y(pts[k + 1]), t, cor, ult);
    }
    var p0 = pts[0], pn = pts[pts.length - 1];
    if (opts.semMarcas) return { largada: [X(p0), Y(p0)], chegada: [X(pn), Y(pn)], enc: enc };   // a miniatura da sala: só o traçado
    // largada: quadrado claro (t + 2) com borda escura
    var lx = Math.round(X(p0) - (t + 4) / 2), ly = Math.round(Y(p0) - (t + 4) / 2);
    ctx.fillStyle = MAPA.borda; ctx.fillRect(lx * P, ly * P, (t + 4) * P, (t + 4) * P);
    ctx.fillStyle = MAPA.largada; ctx.fillRect((lx + 1) * P, (ly + 1) * P, (t + 2) * P, (t + 2) * P);
    // chegada: xadrez de casas de 2 pixels (4×4 com linha 2; 6×6 com linha 3) com borda escura
    var q = t === 3 ? 6 : 4, cx = Math.round(X(pn) - (q + 2) / 2), cy = Math.round(Y(pn) - (q + 2) / 2);
    ctx.fillStyle = MAPA.borda; ctx.fillRect(cx * P, cy * P, (q + 2) * P, (q + 2) * P);
    for (var a = 0; a < q; a += 2) for (var b = 0; b < q; b += 2) {
      ctx.fillStyle = ((a + b) / 2) % 2 ? MAPA.escuro : MAPA.claro;
      ctx.fillRect((cx + 1 + a) * P, (cy + 1 + b) * P, 2 * P, 2 * P);
    }
    return { largada: [X(p0), Y(p0)], chegada: [X(pn), Y(pn)], enc: enc };
  }
  // drawMiniMap(ctx, path, posM, cores, me, box) -> [{ racer, x, y, tam, contorno }] (pixels de arte)
  //   O traçado (linha 2) e um ponto por cavalo no metro posM[j], na cor da raia (cores[j]): 2×2 com borda
  //   escura de 1 px (não some sobre a linha da mesma cor); o seu (me) é 3×3 com contorno claro e vem por
  //   último. box = { x, y, w, h, P, piso, fundo } como no drawTrackMap. Marca _stats.minimapa.
  // os terços das skills de tipo (GameData.TYPE_SKILLS: zone × D) na cor de cada elemento, na ordem da pista
  function tercosDaPista(D) {
    var g = gameData(), cat = (g && g.TYPE_SKILLS) || {}, out = [];
    if (!(D > 0)) return out;
    for (var el in cat) {
      if (!Object.prototype.hasOwnProperty.call(cat, el) || !ELEM[el] || !cat[el].zone) continue;
      out.push({ from: cat[el].zone[0] * D, to: cat[el].zone[1] * D + (cat[el].zone[1] >= 1 ? EPS : 0), cor: ELEM[el], element: el });
    }
    out.sort(function (a, b) { return a.from - b.from; });
    return out;
  }
  function drawMiniMap(ctx, path, posM, cores, me, box) {
    var P = box.P || 1;
    var tercos = tercosDaPista(path.distance);
    var enc = drawTrackMap(ctx, path, box, { piso: box.piso, fundo: box.fundo, linha: 2, tercos: tercos }).enc;
    stats.tercos = tercos.length;
    var out = [], ordem = [];
    for (var j = 0; j < posM.length; j++) if (j !== me) ordem.push(j);
    if (me >= 0 && me < posM.length) ordem.push(me);
    for (var o = 0; o < ordem.length; o++) {
      var r = ordem[o], meu = r === me, tam = meu ? 5 : 4;
      var pt = pathAt(path, posM[r] || 0);
      var x = Math.round(enc.ox + pt[0] * enc.s - tam / 2), y = Math.round(enc.oy + pt[1] * enc.s - tam / 2);
      x = Math.max(box.x, Math.min(box.x + box.w - tam, x)); y = Math.max(box.y, Math.min(box.y + box.h - tam, y));
      ctx.fillStyle = meu ? MAPA.claro : MAPA.borda; ctx.fillRect(x * P, y * P, tam * P, tam * P);
      ctx.fillStyle = cores[r] || MAPA.claro; ctx.fillRect((x + 1) * P, (y + 1) * P, (tam - 2) * P, (tam - 2) * P);
      out.push({ racer: r, x: x, y: y, tam: tam, contorno: meu });
    }
    stats.minimapa = true;
    return out;
  }

  // ---- câmera da corrida (ajustes 1): centrada no jogador, afasta até o limite (ver o topo do arquivo) ----
  // cauda: o rabo do molde mais comprido (robusto) fica 62 px atrás do focinho; vMin: a escala anda pelo menos vMin (em log)
  // por segundo, para chegar ao alvo em tempo finito (a exponencial sozinha deixaria o rival 1–2 px fora por muito tempo)
  var CAMERA = { max: 12, piso: 2, limite: 30, nariz: 20, frente: 16, cauda: 62, borda: 2, kAfasta: 3, kAproxima: 1.2, vMin: 0.25 };
  // o tamanho do cavalo na pista (Sprites.medidasPista, lote 96): nariz e cauda crescem com o molde, nunca abaixo dos de antes
  var CAMERA_BASE = { nariz: CAMERA.nariz, cauda: CAMERA.cauda };
  function ajustaCamera(m) {
    CAMERA.nariz = Math.max(CAMERA_BASE.nariz, m && m.nariz | 0);
    CAMERA.cauda = Math.max(CAMERA_BASE.cauda, (m && m.cauda | 0) + 2);
    return CAMERA;
  }
  function camEsquerda(p, ppm, Wa) { return p - (Wa / 2 + CAMERA.nariz) / ppm; }
  function camZoomAlvo(pos, me, Wa) {
    var p = pos[me], frente = 0, atras = 0;
    for (var j = 0; j < pos.length; j++) {
      if (j === me) continue;
      var d = pos[j] - p;
      if (d > CAMERA.limite || d < -CAMERA.limite) continue;
      if (d > frente) frente = d; else if (-d > atras) atras = -d;
    }
    var cx = Wa / 2 + CAMERA.nariz, z = CAMERA.max;
    if (frente > 0) z = Math.min(z, (Wa - CAMERA.frente - cx) / frente);
    if (atras > 0) z = Math.min(z, (cx - CAMERA.cauda - CAMERA.borda) / atras);
    return Math.max(CAMERA.piso, z);
  }
  function camSuaviza(atual, alvo, dt) {
    if (!(atual > 0)) return alvo;
    var k = alvo < atual ? CAMERA.kAfasta : CAMERA.kAproxima, d = Math.log(alvo) - Math.log(atual), ad = Math.abs(d);
    dt = Math.max(0, dt);
    var passo = Math.max(ad * (1 - Math.exp(-dt * k)), CAMERA.vMin * dt);
    return passo >= ad ? alvo : Math.exp(Math.log(atual) + (d > 0 ? passo : -passo));
  }

  // ---- troca de galope (lote 96): o modo visual de cada raia, só desenho (a corrida já foi simulada) ----
  // estado = { modo: 'galope'|'esforco', t: segundos no modo }; v = velocidade agora, vMax = a maior da raia na corrida,
  // dt = segundos reais. Esforço a partir de 97% de vMax e acima de 12 m/s; volta abaixo de 94% (histerese); e fica pelo
  // menos 0,7 s em cada modo, para não piscar. Devolve um estado novo.
  // garra (revisão do galope, 2026-12-06): a Garra do corredor está ativa agora (o item 'garra' da linha do tempo, do
  // balão "GARRA!" à chegada). Com ela e acima de 12 m/s o esforço entra e fica mesmo abaixo dos 97% / 94%: o cavalo
  // se estica na reta final junto do balão, e não só quando a velocidade chega ao pico. Sem ela, a regra de antes.
  var GALOPE_TROCA = { entra: 0.97, sai: 0.94, vMin: 12, minS: 0.7 };
  function modoGalope(estado, v, vMax, dt, garra) {
    var modo = estado && estado.modo === 'esforco' ? 'esforco' : 'galope', t = (estado && estado.t || 0) + Math.max(0, dt || 0);
    if (t >= GALOPE_TROCA.minS && (vMax > 0 || garra)) {
      var q = vMax > 0 ? v / vMax : 0, rapido = v > GALOPE_TROCA.vMin;
      if (modo === 'galope' && rapido && (q >= GALOPE_TROCA.entra || garra)) return { modo: 'esforco', t: 0 };
      if (modo === 'esforco' && !(rapido && (q >= GALOPE_TROCA.sai || garra))) return { modo: 'galope', t: 0 };
    }
    return { modo: modo, t: t };
  }

  // ---- ponte entre as posturas (2026-12-07, aprovada pelo Vinicius): o DESENHO da troca cruzeiro ↔ esforço ----
  // O modo (modoGalope, acima) decide como antes; o desenho espera a fase do ciclo chegar à suspensão (q = inicio, 9 no
  // ciclo de 12) e passa por quadros-ponte gerados no build (tools/ponte-postura.mjs; Sprites.ponteMolde), presos às
  // fases inicio … inicio + quadros − 1. PONTE_NIVEIS = [corpo, pescoço/cabeça, jóquei] de cada quadro (0 = cruzeiro,
  // 1 = esforço), os mesmos do build (o cavalos96-test confere): na ida a cabeça lidera e o jóquei atrasa; na volta o
  // jóquei se ergue primeiro.
  // estado = { ciclo: 'galope'|'esforco' (o ciclo de onde a ponte saiu, ou o da tela), ponte: null|'ida'|'volta', k, q }
  // alvo = o modo de agora; q = o quadro do molde na tela (Sprites.quadroCiclo); info = { inicio, quadros, frames } ou
  // null (sem ponte: troca seca, como antes). Puro: devolve um estado novo.
  // Reversão no meio da ponte (o modo voltou antes de ela acabar): no próximo quadro o desenho desfaz pelo quadro da ponte
  // do outro sentido naquela fase, se ele fica entre o de agora e a origem e nenhum dos 3 níveis pula mais que
  // PONTE_REVERTE (0,5); senão vai direto ao ciclo de origem, se o pulo cabe; senão termina a ponte e volta na próxima
  // suspensão (nunca trava nem mostra um quadro fora da fase). Passo para trás (passo a passo da corrida solo) antes do
  // começo da ponte a desfaz.
  var PONTE_NIVEIS = {
    ida: [[0.12, 0.25, 0], [0.32, 0.5, 0.15], [0.55, 0.75, 0.4], [0.78, 0.92, 0.65], [0.94, 1, 0.88]],
    volta: [[0.88, 0.9, 0.75], [0.68, 0.78, 0.45], [0.45, 0.7, 0.2], [0.22, 0.5, 0.05], [0.06, 0.22, 0]]
  };
  var PONTE_REVERTE = 0.5;
  function modN(a, n) { return ((a % n) + n) % n; }
  function difNivel(a, b) { return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])); }
  function posturaGalope(estado, alvo, q, info) {
    alvo = alvo === 'esforco' ? 'esforco' : 'galope';
    q = q | 0;
    var e = estado || {}, ciclo = e.ciclo === 'esforco' ? 'esforco' : 'galope';
    if (!info || !(info.quadros > 0) || !(info.frames > 0)) return { ciclo: alvo, ponte: null, k: -1, q: q };
    var F = info.frames, n = info.quadros, d = modN(q - info.inicio, F), qAnt = e.q >= 0 ? e.q : q;
    var tras = modN(q - qAnt, F) > F / 2, dAnt = modN(qAnt - info.inicio, F);
    if (e.ponte === 'ida' || e.ponte === 'volta') {
      var destino = e.ponte === 'ida' ? 'esforco' : 'galope', k = e.k | 0;
      if (tras && d >= n) return { ciclo: ciclo, ponte: null, k: -1, q: q };                // voltou para antes da ponte
      if (d >= n || (!tras && d < k)) ciclo = destino;                                        // a ponte acabou
      else {
        if (alvo !== destino && !tras && d !== k) {
          var atual = PONTE_NIVEIS[e.ponte][k], oposta = e.ponte === 'ida' ? 'volta' : 'ida', cand = PONTE_NIVEIS[oposta][d];
          var entre = oposta === 'volta' ? cand[0] <= atual[0] : cand[0] >= atual[0];
          if (entre && difNivel(atual, cand) <= PONTE_REVERTE) return { ciclo: destino, ponte: oposta, k: d, q: q };
          var orig = ciclo === 'esforco' ? [1, 1, 1] : [0, 0, 0];
          if (difNivel(atual, orig) <= PONTE_REVERTE) return { ciclo: ciclo, ponte: null, k: -1, q: q };
        }
        return { ciclo: ciclo, ponte: e.ponte, k: d, q: q };
      }
    }
    // a troca começa na suspensão: no quadro inicio, ou ao entrar na janela da ponte vindo de fora (cadência alta pulou o 9)
    if (alvo !== ciclo && (d === 0 || (d < n && dAnt >= n && !tras))) return { ciclo: ciclo, ponte: ciclo === 'galope' ? 'ida' : 'volta', k: d, q: q };
    return { ciclo: ciclo, ponte: null, k: -1, q: q };
  }
  // o estado do drawHorse (opts.ciclo): 'galope', 'esforco', 'ponte-ida' ou 'ponte-volta'
  function posturaCiclo(estado) { return estado && estado.ponte ? 'ponte-' + estado.ponte : estado && estado.ciclo === 'esforco' ? 'esforco' : 'galope'; }
  // o nível do corpo na tela (0 = cruzeiro, 1 = esforço): a cadência vai de um ritmo ao outro junto com a ponte
  function nivelPostura(estado) {
    if (!estado) return 0;
    if (estado.ponte && PONTE_NIVEIS[estado.ponte] && PONTE_NIVEIS[estado.ponte][estado.k]) return PONTE_NIVEIS[estado.ponte][estado.k][0];
    return estado.ciclo === 'esforco' ? 1 : 0;
  }

  // ---- cadência "real" do galope (revisão do galope, 2026-12-06; em avaliação: o jogo ainda usa a "meio") ----
  // Passadas (ciclos completos do galope) por segundo de tela, como um cavalo de corrida de verdade: 2,25 a 14 m/s,
  // +0,035 por m/s, presa entre 2,0 e 2,6; 5% a mais no ciclo de esforço. Um cavalo real ganha velocidade alongando a
  // passada, não batendo as pernas mais depressa: por isso a faixa é estreita e NÃO depende do zoom da câmera nem da
  // passada medida no molde (o casco patina mais no chão; é o custo desta opção). Abaixo de 6 m/s (a saída da largada,
  // devagar na simulação) o ritmo desce junto com a velocidade, até 40%, para o cavalo não galopar no lugar.
  // v = m/s da simulação; esforco = o ciclo de esforço está na tela. Pura.
  var CADENCIA_REAL = { base: 2.25, porMs: 0.035, vRef: 14, min: 2.0, max: 2.6, esforco: 1.05, vCheia: 6, lento: 0.4 };
  // esforco também pode ser o nível da postura (0 a 1; RaceFx.nivelPostura): o ritmo vai de um ciclo ao outro na ponte
  function passadasReais(v, esforco) {
    var C = CADENCIA_REAL, x = Number(v) || 0, nv = typeof esforco === 'number' ? Math.max(0, Math.min(1, esforco)) : esforco ? 1 : 0;
    var p = Math.max(C.min, Math.min(C.max, C.base + C.porMs * (x - C.vRef))) * (1 + (C.esforco - 1) * nv);
    return p * Math.max(C.lento, Math.min(1, x / C.vCheia));
  }

  var RaceFx = {
    modoGalope: modoGalope, GALOPE_TROCA: GALOPE_TROCA, ajustaCamera: ajustaCamera,
    posturaGalope: posturaGalope, posturaCiclo: posturaCiclo, nivelPostura: nivelPostura, PONTE_NIVEIS: PONTE_NIVEIS, PONTE_REVERTE: PONTE_REVERTE,
    passadasReais: passadasReais, CADENCIA_REAL: CADENCIA_REAL,
    DADO: DADO,
    CAMERA: CAMERA,
    camZoomAlvo: camZoomAlvo,
    camEsquerda: camEsquerda,
    camSuaviza: camSuaviza,
    // puras
    bustosPodio: bustosPodio, PODIO_BUSTO: PODIO_BUSTO, fotoChegada: fotoChegada, FOTO_CHEGADA: FOTO_CHEGADA,
    timeline: timeline,
    skillIcon: skillIcon,
    nomeCurto: nomeCurto,
    nomeEmLinhas: nomeEmLinhas,
    linhasBalao: linhasBalao,
    rankRomano: rankRomano,
    rankMax: rankMax,
    lugarLayout: lugarLayout,
    slowFactor: slowFactor,
    diceState: diceState,
    diceLabels: diceLabels,
    badgeSize: badgeSize,
    badgeBounds: badgeBounds,
    diceRevealed: diceRevealed,
    bannerLayout: bannerLayout,
    layoutBadges: layoutBadges,
    balloonSize: balloonSize,
    iconeDe: iconeDe,
    iconNameOf: iconNameOf,
    setIconImages: setIconImages,
    iconImage: iconImage,
    glow: glow,
    typeZone: typeZone,
    typeSkillOf: tipoDoCorredor,
    ELEM: ELEM,
    BALAO: BALAO,
    wind: wind,
    rainSlant: rainSlant,
    CURVA: CURVA,
    curveRuns: curveRuns,
    trackPath: trackPath,
    pathAt: pathAt,
    curveOffset: curveOffset,
    curveOffsetTela: curveOffsetTela,
    NATUREZA: NATUREZA,
    RAIN: RAIN,
    SOMBRA_NUVEM: SOMBRA_NUVEM,
    FOLHA: FOLHA,
    CALOR: CALOR,
    POEIRA: POEIRA,
    AURA: AURA,
    GRAO: GRAO,
    tetoRaia: tetoRaia,
    raiasDaPista: raiasDaPista,
    auraNoCavalo: auraNoCavalo,
    // desenho
    drawDice: drawDice,
    drawDiceBanner: drawDiceBanner,
    drawPlaceBanner: drawPlaceBanner,
    drawBalloon: drawBalloon,
    drawIconPng: drawIconPng,
    skillBannerLayout: skillBannerLayout,
    drawSkillAura: drawSkillAura,
    drawTypeAura: drawTypeAura,
    drawTypeAuraFrente: drawTypeAuraFrente,
    cotasAura: cotasAura,
    AURA_VIVA: AURA_VIVA,
    COR_VIVA: COR_VIVA,
    drawNature: drawNature,
    drawFogFront: drawFogFront,
    drawHoofDust: drawHoofDust, drawPoeiraPouso: drawPoeiraPouso, POUSO_S: POUSO_S,
    drawTrackMap: drawTrackMap,
    corBloco: corBloco,
    drawMiniMap: drawMiniMap,
    // estatísticas
    _stats: stats,
    beginFrame: beginFrame,
    endFrame: endFrame,
    resetStats: resetStats
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RaceFx;
  else root.RaceFx = RaceFx;
})(typeof self !== 'undefined' ? self : this);
