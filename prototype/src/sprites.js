/*
 * sprites.js — camada de pixel art do protótipo MMORPG Horse.
 * Procedural em <canvas>; os cavalos podem vir dos moldes do PixelLab embutidos pelo build (data:).
 *
 * API (global `Sprites` no navegador; module.exports no Node):
 *   Sprites.HORSE_W, Sprites.HORSE_H, Sprites.GALLOP_FRAMES, Sprites.FOOT_Y
 *   Sprites.drawHorse(ctx, x, y, { palette, element, frame, scale, silks, idle, t, jockey, shadow, quadro,
 *                                  marcas, semente, joquei, raridade, rastro, reduzido, porte })
 *     frame pode ser fracionário (fase contínua do galope); quadro = { topo, base } em px: quadro de altura
 *     fixa onde o molde inteiro tem de caber (retratos, pódio) — o desenho por código o ignora.
 *     Parte 2a (spec 2026-11-12-cavalos-marcas), todas opcionais — sem elas, o desenho é o de antes, byte a byte:
 *       marcas = { cara, patas, corpo } (GameData.MARCAS) e semente (uint32, Breed.hashChave da chave do cavalo,
 *         calculada por quem chama): marcas na pelagem, só nos moldes (Marcas.camadaMarcas);
 *       joquei = { padrao, capacete } (GameData.JOQUEI): padrão da seda num tom 2 da cor `silks`, capacete na cor
 *         escolhida e manta no capacete escurecido, só nos moldes (Marcas.camadaJoquei);
 *       raridade (id de GameData.RARITIES), rastro (só na corrida), reduzido (movimento reduzido): os efeitos de
 *         Sprites.drawRaridade, desenhados depois do cavalo (as faíscas e o rastro também no desenho por código).
 *     Parte 2b (spec 2026-11-13-cavalos-portes), opcional: porte (GameData.PORTES.valores; fora da lista ou ausente,
 *       'padrao') escolhe o molde do porte; no desenho por código, não muda nada.
 *   Sprites.drawRaridade(ctx, caixa, o)  caixa = horseBox(x, y, o): brilho na crina (só com molde), faíscas e
 *     rastro do Mítico (ver a seção RARIDADE VISÍVEL). Comum não desenha nada.
 *   Sprites.drawTrack(ctx, { width, height, cameraX, pxPerMeter, camPx?, lanes, laneTop, laneH, surface,
 *                           finishM, hills, curves, distanceMarkersEvery, t, weather, pixel, wind, curveScale })
 *     wind = { intensity: 'calmo'|'brisa'|'ventania', dir: 1|-1 } (só visual; padrão brisa ←): bandeirinhas
 *     da arquibancada, grama da borda e nuvens seguem o vento
 *     curves = [[a, b], …] (metros): as SEQUÊNCIAS de curva (a corrida passa RaceFx.curveRuns(cond.curves):
 *     blocos de curva colados viram um intervalo só). Com o fx.js carregado, enquanto o meio da tela está numa
 *     curva a pista se arqueia NA TELA, com as pontas mais altas — cerca externa, piso, raias, linhas e campo
 *     interno sobem round(−RaceFx.curveOffsetTela) pixels de arte por coluna (0 no meio da tela, até 20 nas
 *     pontas), a arquibancada 10/6 disso; por intervalo: tracejados de início e fim, placas CURVA (início) e FIM
 *     nos postes e placas "CURVA" presas à cerca a cada 40 m. O chamador soma o mesmo deslocamento no y dos
 *     cavalos. Sem fx.js, a pista fica reta. curveScale (≥ 0, padrão 1) encolhe o arco quando falta espaço acima da
 *     pista ou, na Grade 2, o amplia até kHud (o y dos cavalos usa o mesmo fator). hillScale (padrão 1) multiplica a
 *     altura das subidas (hillLiftAt, 4º argumento) e grao (padrão 1) engrossa a hachura delas (só sem a região:
 *     com ela a subida não tem hachura, desde 2026-12-08); placaFonte 'g11' põe as
 *     placas do mundo na fonte de 11 px no pixel da pista (senão g7); hudCaixa { w, h } (pixels da pista) tira o sol
 *     de baixo do HUD. mundo (inteiro, padrão 1): o grão do cenário, em pixels de arte (decisão B de 2026-12-07: o jogo
 *     manda RaceFx.GRAO = 2): camadas, cerca, piso, raias, placas e primeiro plano são desenhados com pixel = pixel ×
 *     mundo; laneTop, laneH, hillMaxLift, hudH, hudCaixa, curveScale e hillScale continuam em pixels de arte (o arco e a
 *     subida têm na tela a altura de antes, em degraus de passoGrao(…, mundo)). Quando as camadas no grão não cabem acima
 *     da pista, o fundo desce junto (fundoNaTela): o céu e o horizonte continuam na tela.
 *   Sprites.passoGrao(escala, grao) -> o degrau (px de arte) do arco e da subida: round(escala) (≥ 1) arredondado para
 *     cima até um múltiplo de grao.
 *   Sprites.fundoNaTela(lt, { h, topo }, { h, topo, pos }) -> { dH, dM }: quanto (pixels do cenário) o horizonte (com as
 *     nuvens e o sol) e o meio descem quando o céu acima da pista (lt) é baixo para eles (o PC deitado com o cenário no
 *     grão 2); topo = a 1ª linha do desenho da camada (10% opaca), pos = posicao.meio da região.
 *     regiao: id de window.__REGIOES já passado ao setRegioes (cerrado, varzea, planalto, sertao, litoral): o fundo vira
 *     as camadas da região (céu em faixas, nuvens, horizonte, meio, arquibancada, faixa de grama) e o chão de dentro
 *     fica para o primeiro plano; sem ela, o cenário por código.
 *   Sprites.setRegioes({ id: { posicao, camadas: { nuvens, horizonte, meio, arquibancada, frente } (Image) } }),
 *   Sprites.regiaoPronta(id), Sprites.drawTrackFront(ctx) — primeiro plano da região (paralaxe 1,25), depois dos cavalos
 *   Sprites.cloudCanvas(seed, P, tom) — nuvem de pixels em cache (usada pelo nublado do fx.js)
 *   Sprites.drawTrail(ctx, x, y, element, t, intensity, scale)
 *   Sprites.drawElementIcon(ctx, x, y, element, scale)
 *   Sprites.drawText(ctx, text, x, y, { scale, color, shadow, align, volatil })  // fonte pixel 3x5 com acentos;
 *     volatil: texto que muda quase a cada quadro, pintado direto (fora do cache de texto pronto)
 *   Sprites.PALETTES  // paletas de exemplo
 *   Moldes do PixelLab (recolor por paleta; sem eles, desenho por código):
 *   Sprites.loadMolds(window.__MOLDES, pronto), Sprites.moldsReady, Sprites.ESTILO_POR_ELEMENTO,
 *   Sprites.moldesConjunto ('portes': os 12 moldes '<porte>-<estilo>' carregados; null: sem moldes),
 *   Sprites.drawHorseSilhouette(ctx, x, y, opts, cor, alpha)  (contorno tingido, chamar antes de drawHorse),
 *   Sprites.anchorsFor(element, scale, estado, porte), Sprites.horseBox(x, y, opts),
 *   Sprites.limparCacheMoldes() (moldes recoloridos, silhuetas do contorno, máscaras do brilho da crina e textos
 *     prontos; o game.js chama ao trocar de tela),
 *   Sprites.prepararCavalo(opts) -> n: recolore já, no cache dos moldes, os quadros que drawHorse(…, opts) usa (parado
 *     e todo o galope; sem jóquei, o retrato), para a corrida montar cada cavalo uma vez na largada; 0 sem moldes,
 *   Sprites.drawHorseCodigo(...)
 *   Dependências: Marcas (marcas.js) e GameData (data.js) — require no Node, globais no navegador (procurados na
 *   hora do desenho). Sem eles (o wiki embute só este arquivo), marcas, jóquei e raridade não desenham nada.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./marcas.js'), require('./data.js'), require('./luz.js'));
  else root.Sprites = factory(null, null, null);   // no navegador: Marcas, GameData e Luz globais, procurados na hora (ver marcasApi)
}(typeof self !== 'undefined' ? self : this, function (MARCAS_NODE, DADOS_NODE, LUZ_NODE) {
  'use strict';

  // ===================================================================
  // Utilidades: cor, hash, canvas
  // ===================================================================
  function hexToRgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    function c(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + c(r) + c(g) + c(b);
  }
  function mix(a, b, t) {
    var A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  // Sombras puxam para um roxo escuro e luzes para um creme quente (hue shift clássico de pixel art).
  function shade(c, t) { return mix(c, '#24122e', t); }
  function light(c, t) { return mix(c, '#fff4d6', t); }
  function lum(c) { var v = hexToRgb(c); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; }
  function rgba(hex, a) { var v = hexToRgb(hex); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }

  function hash(n) {
    n = n | 0;
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    n = n ^ (n >>> 16);
    return (n >>> 0) / 4294967296;
  }
  function hash2(x, y) { return hash(Math.imul(x | 0, 73856093) ^ Math.imul((y | 0) + 7919, 19349663)); }
  function vnoise(x) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return hash(i) * (1 - u) + hash(i + 1) * u;
  }
  function frac(x) { return x - Math.floor(x); }
  function mod(a, n) { return ((a % n) + n) % n; }

  function makeCanvas(w, h) {
    if (typeof document !== 'undefined' && document.createElement) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; return c;
    }
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    throw new Error('Sprites: nenhum canvas disponível neste ambiente');
  }
  function crisp(ctx) {
    ctx.imageSmoothingEnabled = false;
    if ('webkitImageSmoothingEnabled' in ctx) ctx.webkitImageSmoothingEnabled = false;
  }
  // Pinta uma grade de cores (array de '#hex' ou null) num canvas 1:1.
  function gridToCanvas(colors, w, h) {
    var c = makeCanvas(w, h), g = c.getContext('2d');
    var img = g.createImageData(w, h), d = img.data;
    for (var i = 0; i < w * h; i++) {
      var col = colors[i];
      if (!col) continue;
      var v = col.length === 9 ? null : hexToRgb(col);
      if (v) { d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255; }
      else { // '#rrggbbaa'
        var a = hexToRgb(col.slice(0, 7)); d[i * 4] = a[0]; d[i * 4 + 1] = a[1]; d[i * 4 + 2] = a[2];
        d[i * 4 + 3] = parseInt(col.slice(7), 16);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function scaleCanvas(src, s) {
    if (s === 1) return src;
    var c = makeCanvas(src.width * s, src.height * s), g = c.getContext('2d');
    crisp(g);
    g.drawImage(src, 0, 0, src.width * s, src.height * s);
    return c;
  }
  // Mapa de pixels (array de strings) -> desenha com fillRect em escala s.
  function drawMap(ctx, map, x, y, s, pal) {
    for (var r = 0; r < map.length; r++) {
      var row = map[r];
      for (var c = 0; c < row.length; c++) {
        var ch = row[c];
        if (ch === '.' || ch === ' ') continue;
        var col = pal[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x + c * s, y + r * s, s, s);
      }
    }
  }

  // ===================================================================
  // CAVALO — mapas de pixels desenhados à mão
  // ===================================================================
  // Papéis (chars):
  //   c pelagem  s sombra  h luz  d sombra profunda (pernas do lado de lá)
  //   m crina  n crina escura  k crina clara/pontas
  //   a meia/canela (accent)  x meia lado de lá  A lista/focinho (accent)
  //   e olho  f casco  g casco escuro  b couro (rédea)
  //   S sela  q manta (cor do jóquei)  Q debrum branco
  //   H capacete  j camisa (silks)  J camisa sombra  i camisa luz  V óculos
  //   K pele  p culote  P culote sombra  B bota
  var HORSE_W = 40, HORSE_H = 32, FOOT_Y = 31; // FOOT_Y: linha nativa onde os cascos tocam o chão (base do sprite)
  // pontos úteis em pixels nativos (multiplique pela escala): traseira p/ rastro, focinho, sela
  var ANCHORS = { rear: [8, 14], nose: [38, 8], saddle: [18, 10] };

  // Cabeça + pescoço (galope e parado compartilham). origem x=21 y=3
  var HEAD = {
    x: 21, y: 3, map: [
      '..........c........',
      '.........hcs.......',
      '........hhhcc......',
      '.......hhcccecA....',
      '......hhcccccccA...',
      '.....hhcccccsccA...',
      '....hcccccsscccsA..',
      '...hcccccs.ssscs...',
      '..hcccccss.........',
      '.hcccccccss........'
    ]
  };

  // Tronco. origem x=9 y=11
  var BODY = {
    x: 9, y: 11, map: [
      '...hhhh................',
      '..hhhhhhhhhhhcccccccccc',
      '.hhhhcccccccccccccccccc',
      '.hhccccccccccccsccccccc',
      '.cccccccccccccccscccccc',
      '.sccccccscccccccsccccss',
      '.scccccccsccccccccccss.',
      '..sccccccsccccccccccss.',
      '..sssss.ssssssssssssss.',
      '...ssss.....sssssssss..'
    ]
  };

  // Sela + manta (número). origem x=14 y=11
  var SADDLE = {
    x: 14, y: 11, map: [
      '..TSSS..',
      'qqqqqqq.',
      'qqQQqqq.',
      'JJJJJJJ.'
    ]
  };

  // Jóquei agachado (galope). origem x=14 y=2. Braço em camada própria (contorno interno).
  var JOCKEY_RUN = {
    x: 14, y: 2, map: [
      '........HHH.',
      '.......HHHHH',
      '.......HHVK.',
      '........KK..',
      '..iiiiiii...',
      '.ijjjjjjjj..',
      '.pJJJJJJ....',
      '.pppp.......',
      '...pppp.....',
      '.....Ppp....',
      '......RR....',
      '......BBB...'
    ]
  };
  var ARM_RUN = { x: 22, y: 7, map: [
    'j...',
    'jj..',
    '.jj.',
    '..KK'] };

  // Jóquei sentado ereto (parado). origem x=14 y=1
  var JOCKEY_IDLE = {
    x: 14, y: 1, map: [
      '...HHH....',
      '..HHHHH...',
      '..HHVK....',
      '...KK.....',
      '..iijj....',
      '..ijjjj...',
      '..jjjjj...',
      '..jjJJ....',
      '..JJJ.....',
      '.ppp......',
      '.pppppp...',
      '.....Pp...',
      '.....RR...',
      '.....BBB..'
    ]
  };
  var ARM_IDLE = { x: 19, y: 6, map: [
    'j...',
    'jj..',
    '.jj.',
    '..jK',
    '...K'] };

  // ---- Pernas: poses (topo na linha 18). dx relativo ao ponto de encaixe.
  var LEG_TOP = 18;
  var FORE = {
    PLANT: { dx: 0, map: [
      'ccc.',
      'ccc.',
      'ccs.',
      'ccs.',
      'ccs.',
      '.cs.',
      '.ccs',
      '.cs.',
      '.cs.',
      '.cs.',
      '.aa.',
      '.ff.',
      '.fff'] },
    LAND: { dx: 0, map: [
      'ccc.....',
      'ccc.....',
      'ccs.....',
      'cccs....',
      '.ccs....',
      '.ccs....',
      '..ccs...',
      '...cs...',
      '...cs...',
      '....cs..',
      '....aa..',
      '....ff..',
      '....fff.'] },
    REACH: { dx: 0, map: [
      'ccc........',
      'cccc.......',
      '.cccs......',
      '..cccs.....',
      '...cccs....',
      '.....ccs...',
      '......ccs..',
      '.......cs..',
      '........aa.',
      '........fff',
      '.........f.'] },
    LIFT: { dx: 0, map: [
      'ccc.....',
      'cccc....',
      '.cccss..',
      '..ccccs.',
      '....cccs',
      '.....cs.',
      '.....cs.',
      '....aa..',
      '....ff..'] },
    FOLD: { dx: 0, map: [
      'ccc...',
      'cccc..',
      '.cccs.',
      '..cccs',
      '...ccs',
      '..aas.',
      '.ffa..',
      '.f....'] },
    PUSH: { dx: -3, map: [
      '...ccc',
      '...ccc',
      '...ccs',
      '..ccs.',
      '..ccs.',
      '..cs..',
      '.ccs..',
      '.cs...',
      '.cs...',
      'cs....',
      'aa....',
      'ff....',
      'fff...'] }
  };
  var HIND = {
    PLANT: { dx: 0, map: [
      'ccccc',
      'ccccc',
      'cccc.',
      'cccs.',
      'ccs..',
      'cs...',
      '.cs..',
      '.cs..',
      '.cs..',
      '.cs..',
      '.aa..',
      '.ff..',
      '.fff.'] },
    LAND: { dx: 0, map: [
      'ccccc...',
      'ccccc...',
      '.cccc...',
      '.cccs...',
      '..ccs...',
      '..cs....',
      '..ccs...',
      '...cs...',
      '...cs...',
      '....cs..',
      '....aa..',
      '....ff..',
      '....fff.'] },
    REACH: { dx: 0, map: [
      'ccccc....',
      'cccccs...',
      '.ccccs...',
      '..cccs...',
      '..ccs....',
      '...ccs...',
      '....ccs..',
      '.....cs..',
      '......aa.',
      '......ff.',
      '.......f.'] },
    PUSH: { dx: -3, map: [
      '...ccccc',
      '...ccccc',
      '...cccc.',
      '..cccs..',
      '..ccs...',
      '.ccs....',
      '.cs.....',
      '.cs.....',
      'cs......',
      'cs......',
      'aa......',
      'ff......',
      'fff.....'] },
    EXTEND: { dx: -7, map: [
      '.......ccccc',
      '......ccccc.',
      '....ccccss..',
      '..cccss.....',
      '.ccs........',
      'cs..........',
      'aa..........',
      'ff..........'] },
    FOLD: { dx: -1, map: [
      '.ccccc',
      '.ccccc',
      '.cccc.',
      '.ccs..',
      'ccs...',
      'cs....',
      '.cs...',
      '..aa..',
      '..ff..'] },
    // parado, descansando o posterior: jarrete dobrado e pinça do casco apoiada
    REST: { dx: 0, map: [
      'ccccc',
      'ccccc',
      'cccc.',
      '.ccs.',
      '.ccs.',
      '..cs.',
      '..cs.',
      '..cs.',
      '..cs.',
      '..aa.',
      '..ff.',
      '.ff..'] }
  };

  // Encaixe das pernas (x da coluna 0 do mapa quando dx=0)
  var ATTACH = { nf: 26, ff: 24, nh: 12, fh: 14 };
  var ATTACH_IDLE = { nf: 26, ff: 23, nh: 11, fh: 14 };

  // Ciclo de galope (6 quadros). Ordem de apoio: posterior perto, posterior longe, anterior perto, anterior longe.
  var GALLOP = [
    { nh: 'REACH', fh: 'FOLD', nf: 'FOLD', ff: 'PUSH', bob: -1, head: -1 },
    { nh: 'LAND', fh: 'REACH', nf: 'LIFT', ff: 'FOLD', bob: -1, head: 0 },
    { nh: 'PLANT', fh: 'LAND', nf: 'REACH', ff: 'LIFT', bob: 0, head: 0 },
    { nh: 'PUSH', fh: 'PLANT', nf: 'LAND', ff: 'REACH', bob: 0, head: 1 },
    { nh: 'EXTEND', fh: 'PUSH', nf: 'PLANT', ff: 'LAND', bob: 1, head: 1 },
    { nh: 'FOLD', fh: 'EXTEND', nf: 'PUSH', ff: 'PLANT', bob: 0, head: 0 }
  ];

  // ---- Crinas e caudas por estilo de elemento -----------------------
  // Crina: origem x=19 y=2 (crista do pescoço desce de (29,5) até (22,12)). z = brilho sem contorno.
  var MANE = {
    plain: [
      ['', '',
       '..........mm',
       '.........kmn',
       '.......kmmn',
       '.......kmn',
       '.....kmmn',
       '.....kmn',
       '...kmmn',
       '...kmn',
       '...mn'],
      ['', '',
       '..........mm',
       '........kmmn',
       '........kmn',
       '......kmmn',
       '......kmn',
       '....kmmn',
       '....kmn',
       '..kmmn',
       '...mn']
    ],
    flame: [
      ['.........k',
       '......k..km',
       '......km.kmm',
       '....k.kmmzmn',
       '....kmkmzmn',
       '..k.kmzmmn',
       '..kmkmzmn',
       '...kmzmn',
       '.kmkmmn',
       '..kmmn',
       '...mn'],
      ['......k',
       '......km.k',
       '....k.kmkmm',
       '....kmkmmzmn',
       '..k.kmmzmmn',
       '..kmkmzmmn',
       '.k.kmzmmn',
       '.kmkmmmn',
       '..kmmmn',
       '..kmmn',
       '...mn']
    ],
    wave: [
      ['', '',
       '..........m',
       '.....kk..kmn',
       '....kmmnkmmn',
       '....mn.kmmn',
       '..kk..kmmn',
       '.kmmnkmmn',
       '.mn.kmmn',
       '...kmmn',
       '...mn'],
      ['', '',
       '.........km',
       '.........kmn',
       '......kk.kmn',
       '.....kmmnmmn',
       '.....mn.kmn',
       '...kk.kmmn',
       '..kmmnkmn',
       '..mn.kmn',
       '...mn']
    ],
    leaf: [
      ['',
       '.........k',
       '......k..km',
       '......mk.mmn',
       '....k.nmkmn',
       '....mk.kmmn',
       '..k.nmkmmn',
       '..mk.kmmn',
       '..nmkmmn',
       '...kmmn',
       '...mn'],
      ['',
       '..........k',
       '.......k.kmn',
       '.......mkmmn',
       '.....k.nmmn',
       '.....mk.kmn',
       '...k.nmkmn',
       '...mk.kmmn',
       '...nmkmmn',
       '...kmmn',
       '...mn']
    ]
  };

  // Cauda em galope: origem x=1 y=10 (inserção em ~(11,12))
  var TAIL_RUN = {
    plain: [
      ['',
       '.....kmmm..',
       '...kmmmmmmm',
       '..kmmnnnmm.',
       '....mnn....',
       '.....n.....'],
      ['',
       '......mmm..',
       '....kmmmmmm',
       '...kmmnnnm.',
       '..kmnn.....',
       '...nn......'],
      ['',
       '....kmm....',
       '...kmmmmmmm',
       '....mmnnmm.',
       '....mnn....',
       '.....n.....']
    ],
    flame: [
      ['.k...k.....',
       '.mk.kmk.k..',
       'kmzkmzmkmmm',
       '.kmmmmnnmm.',
       '..kmnn.....',
       '....n......'],
      ['...k...k...',
       '..kmk.kmk..',
       '.kmzmkmzmmm',
       'kmmmmmnnmm.',
       '.kmnn......',
       '..n........'],
      ['k....k.....',
       'mk..kmk.k..',
       'kmkkmzmkmmm',
       '.kmzmmnnmm.',
       '...kmn.....',
       '...n.......']
    ],
    wave: [
      ['',
       '.kk..kmmm..',
       'kmmnkmmmmmm',
       'mn.kmmnnmm.',
       '..kmnn.....',
       '..nn.......'],
      ['',
       '..kk.kmmm..',
       '.kmmnkmmmmm',
       '.mn.kmnnmm.',
       '.kkmnn.....',
       'kmn........'],
      ['.kk........',
       'kmmn.kmmm..',
       'mn.kmmmmmmm',
       '..kmmnnnmm.',
       '..mnn......',
       '...n.......']
    ],
    leaf: [
      ['',
       '.k...kmm...',
       'kmk.kmmmmmm',
       '.nmkmmnnmm.',
       '..nmkn.....',
       '...n.......'],
      ['',
       '..k..kmm...',
       '.kmk.kmmmmm',
       'k.nmkmnnmm.',
       'mk.nmn.....',
       'nm..n......'],
      ['.k.........',
       'kmk.kmm....',
       '.nmkmmmmmmm',
       '..kmmnnnmm.',
       '.kmnn......',
       '..n........']
    ]
  };

  // Cauda parada (pendurada, abanando): origem x=5 y=12
  var TAIL_IDLE_PLAIN = [
    ['....kmm',
     '...kmmn',
     '...mmn.',
     '..kmmn.',
     '..mmnn.',
     '..mmn..',
     '..mnn..',
     '..mnn..',
     '..nn...',
     '..n....'],
    ['....kmm',
     '...kmmn',
     '..kmmn.',
     '..mmn..',
     '.kmnn..',
     '.mmn...',
     '.mnn...',
     '.mn....',
     '.nn....',
     'n......'],
    ['....kmm',
     '....mmn',
     '....mmn',
     '....kmn',
     '...kmmn',
     '...mmnn',
     '....mnn',
     '....mnn',
     '.....nn',
     '......n']
  ];
  // Variações por elemento: fogo tem pontas acesas, água com espuma, grama com folhas.
  function restyleTail(maps, fn) { return maps.map(function (m) { return m.map(fn); }); }
  var TAIL_IDLE = {
    plain: TAIL_IDLE_PLAIN,
    flame: restyleTail(TAIL_IDLE_PLAIN, function (row, i) { return i > 6 ? row.replace(/n/g, 'k') : i > 3 ? row.replace(/m/, 'z') : row; }),
    wave: restyleTail(TAIL_IDLE_PLAIN, function (row, i) { return i === 8 || i === 4 ? row.replace(/n/, 'k') : row; }),
    leaf: restyleTail(TAIL_IDLE_PLAIN, function (row, i) { return i % 3 === 1 ? row.replace(/\.(?=k|m)/, 'k') : row; })
  };

  var ELEMENT_STYLE = { fogo: 'flame', agua: 'wave', grama: 'leaf', neutro: 'plain' };

  // ===================================================================
  // Composição + contorno automático em camadas
  // ===================================================================
  // Grupos que recebem linha separadora quando um está atrás do outro.
  var SEP = {
    'farleg|tail': 1, 'farleg|horse': 1, 'farleg|nearleg': 1, 'farleg|farleg': 1, 'farleg|mane': 1,
    'tail|horse': 1, 'tail|nearleg': 1, 'nearleg|nearleg': 1,
    'horse|saddle': 1, 'horse|jockey': 1, 'mane|jockey': 1, 'saddle|jockey': 1, 'tail|jockey': 1,
    'jockey|jarm': 1, 'horse|jarm': 1, 'mane|jarm': 1, 'saddle|jarm': 1
  };
  var NO_OUTLINE = { z: 1 }; // brilhos que não ganham contorno externo

  function compose(layers) {
    var N = HORSE_W * HORSE_H;
    var role = new Array(N).fill(null), zl = new Int16Array(N).fill(-1);
    for (var li = 0; li < layers.length; li++) {
      var L = layers[li], map = L.map;
      for (var r = 0; r < map.length; r++) {
        var row = map[r];
        for (var c = 0; c < row.length; c++) {
          var ch = row[c];
          if (ch === '.' || ch === ' ') continue;
          var x = L.x + c, y = L.y + r;
          if (x < 0 || y < 0 || x >= HORSE_W || y >= HORSE_H) continue;
          if (L.remap && L.remap[ch]) ch = L.remap[ch];
          role[y * HORSE_W + x] = ch; zl[y * HORSE_W + x] = li;
        }
      }
    }
    return { role: role, zl: zl, layers: layers };
  }

  function outlineAndColor(comp, colors) {
    var W = HORSE_W, H = HORSE_H, role = comp.role, zl = comp.zl, layers = comp.layers;
    var out = new Array(W * H).fill(null);
    var nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var i = y * W + x, ch = role[i];
        if (ch) {
          var internal = false;
          for (var k = 0; k < 4; k++) {
            var nx = x + nb[k][0], ny = y + nb[k][1];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            var j = ny * W + nx;
            if (!role[j] || zl[j] <= zl[i]) continue;
            var ga = layers[zl[i]].group, gb = layers[zl[j]].group;
            if (SEP[ga + '|' + gb] && (ga !== gb || zl[i] !== zl[j])) { internal = true; break; }
          }
          out[i] = internal ? colors.oi : (colors[ch] || '#ff00ff');
        } else {
          for (var k2 = 0; k2 < 4; k2++) {
            var mx = x + nb[k2][0], my = y + nb[k2][1];
            if (mx < 0 || my < 0 || mx >= W || my >= H) continue;
            var r2 = role[my * W + mx];
            if (r2 && !NO_OUTLINE[r2]) { out[i] = colors.o; break; }
          }
        }
      }
    }
    return out;
  }

  // ---- Paletas -------------------------------------------------------
  var ELEMENT_MANE = {
    fogo: { n: '#b8261a', k: '#ffe04a', z: '#fff7b0' },
    agua: { n: '#1d74a8', k: '#d4fbff', z: '#ffffff' },
    grama: { n: '#1f5a2a', k: '#a8e05c', z: '#d9ff9a' }
  };

  function buildColors(pal, element, silks, skin) {
    var coat = pal.coat || '#a0704a', cs = pal.coatShade || shade(coat, 0.35);
    var mane = pal.mane || shade(coat, 0.5), acc = pal.accent || '#f2ead8';
    var em = ELEMENT_MANE[element] || {};
    var outline = mix(shade(cs, 0.75), '#140c16', 0.6);
    var silkS = shade(silks, 0.32), silkL = light(silks, 0.3);
    var lightAcc = lum(acc) > 0.5;
    return {
      o: outline,
      oi: mix(outline, cs, 0.25),
      c: coat, s: cs, h: light(coat, 0.22), d: shade(cs, 0.35),
      m: mane, n: em.n || shade(mane, 0.35), k: em.k || light(mane, 0.3), z: em.z || light(mane, 0.6),
      a: acc, x: shade(acc, 0.3),
      A: lightAcc ? acc : mix(cs, acc, 0.6),
      e: '#140a10',
      f: '#4a3c36', g: '#2e2428',
      b: '#3b2216',
      S: '#5b3520', T: '#8a5634',
      q: silks, Q: '#f3efe6',
      H: silks, j: silks, J: silkS, i: silkL, V: '#2b3a4a',
      K: skin || '#e3a878', L: shade(skin || '#e3a878', 0.25),
      p: '#f3efe6', P: '#c7bfb0', B: '#2a2024', R: '#b0703a'
    };
  }

  var FAR_REMAP = { c: 's', h: 'c', s: 'd', a: 'x', f: 'g' };

  // Monta as camadas de um quadro.
  function horseLayers(o) {
    var style = ELEMENT_STYLE[o.element] || 'plain';
    var layers = [];
    var idle = o.idle;
    var bob = o.bob || 0, headDy = o.head || 0;
    var att = idle ? ATTACH_IDLE : ATTACH;
    function leg(set, poseName, key, group) {
      var p = set[poseName];
      layers.push({ map: p.map, x: att[key] + p.dx, y: LEG_TOP, group: group, remap: group === 'farleg' ? FAR_REMAP : null });
    }
    // pernas do lado de lá
    leg(HIND, o.legs.fh, 'fh', 'farleg');
    leg(FORE, o.legs.ff, 'ff', 'farleg');
    // cauda
    var tails = idle ? TAIL_IDLE[style] : TAIL_RUN[style];
    var tmap = tails[o.tailVar % tails.length];
    layers.push({ map: tmap, x: idle ? 5 : 1, y: (idle ? 12 : 10) + bob, group: 'tail' });
    // corpo + cabeça
    layers.push({ map: BODY.map, x: BODY.x, y: BODY.y + bob, group: 'horse' });
    var headMap = HEAD.map;
    if (o.blink) headMap = headMap.map(function (r) { return r.replace('e', 's'); });
    if (o.ear) headMap = ['.........c.........', '.........hcs.......'].concat(headMap.slice(2));
    layers.push({ map: headMap, x: HEAD.x, y: HEAD.y + bob + headDy, group: 'horse' });
    // crina
    var manes = MANE[style];
    layers.push({ map: manes[o.maneVar % manes.length], x: 19, y: 2 + bob + headDy, group: 'mane' });
    // pernas do lado de cá
    leg(HIND, o.legs.nh, 'nh', 'nearleg');
    leg(FORE, o.legs.nf, 'nf', 'nearleg');
    if (o.jockey) {
      layers.push({ map: SADDLE.map, x: SADDLE.x, y: SADDLE.y + bob, group: 'saddle' });
      var J = idle ? JOCKEY_IDLE : JOCKEY_RUN, AR = idle ? ARM_IDLE : ARM_RUN;
      layers.push({ map: J.map, x: J.x, y: J.y + bob, group: 'jockey' });
      layers.push({ map: AR.map, x: AR.x, y: AR.y + bob, group: 'jarm' });
    }
    return layers;
  }

  // ===================================================================
  // Cache de quadros renderizados
  // ===================================================================
  // Cache LRU limitado por bytes (largura × altura × 4). Os quadros base ficam em 1x; drawHorse
  // amplia na hora com imageSmoothingEnabled=false (vizinho mais próximo, sem custo de memória).
  // Antes cada escala virava um canvas próprio e a memória crescia ~5 MB por corrida em telas DPR 3.
  function LruCanvasCache(maxBytes) { this.map = new Map(); this.bytes = 0; this.max = maxBytes; }
  LruCanvasCache.prototype.get = function (k) {
    var v = this.map.get(k);
    if (v) { this.map.delete(k); this.map.set(k, v); }
    return v;
  };
  LruCanvasCache.prototype.set = function (k, c) {
    var old = this.map.get(k);
    if (old) { this.bytes -= old.width * old.height * 4; this.map.delete(k); }
    this.map.set(k, c);
    this.bytes += c.width * c.height * 4;
    while (this.bytes > this.max && this.map.size > 1) {
      var first = this.map.keys().next().value, fc = this.map.get(first);
      this.map.delete(first);
      this.bytes -= fc.width * fc.height * 4;
    }
  };
  var baseCache = new LruCanvasCache(12 * 1024 * 1024);    // ~2400 quadros de 40x32
  function palKey(p) { return [p.coat, p.coatShade, p.mane, p.accent].join(','); }

  function horseState(opts) {
    var t = opts.t || 0;
    var st = { element: opts.element || 'neutro', jockey: opts.jockey !== false, idle: !!opts.idle };
    if (st.idle) {
      var breath = Math.sin(t * Math.PI * 2 / 2.8);
      st.bob = breath > 0.55 ? -1 : 0;
      st.head = -1;
      var tp = mod(t, 4.2);
      st.tailVar = tp < 3.0 ? 0 : tp < 3.3 ? 1 : tp < 3.6 ? 2 : tp < 3.9 ? 1 : 0;
      st.blink = mod(t, 3.7) < 0.14;
      st.ear = mod(t, 5.3) > 4.95;
      st.maneVar = mod(st.element === 'fogo' ? Math.floor(t * 6) : Math.floor(t * 0.8), 2);
      // troca o apoio (descansa um posterior) e de vez em quando abaixa a cabeça
      var rest = mod(t, 6.4) > 3.4;
      var np = mod(t, 7.1);
      if (np > 5.7 && np < 6.5) st.head = np > 5.9 && np < 6.3 ? 1 : 0;
      st.legs = { nf: 'PLANT', ff: 'PLANT', nh: rest ? 'REST' : 'PLANT', fh: 'PLANT' };
      st.key = 'I' + st.bob + st.tailVar + (st.blink ? 1 : 0) + (st.ear ? 1 : 0) + st.maneVar + (rest ? 1 : 0) + st.head;
    } else {
      var f = mod(Math.floor(opts.frame || 0), GALLOP.length);
      var G = GALLOP[f];
      st.bob = G.bob; st.head = G.head;
      st.legs = G;
      st.tailVar = f % 3;
      st.maneVar = mod(Math.floor(f / 2) + (st.element === 'fogo' ? Math.floor(t * 10) : 0), 2);
      st.key = 'R' + f + st.maneVar;
    }
    return st;
  }

  function horseBase(opts) {
    var pal = opts.palette || PALETTES.neutro;
    var silks = opts.silks || '#d8353b';
    var st = horseState(opts);
    var baseKey = palKey(pal) + '|' + st.element + '|' + silks + '|' + (st.jockey ? 1 : 0) + '|' + st.key;
    var base = baseCache.get(baseKey);
    if (!base) {
      var colors = buildColors(pal, st.element, silks, opts.skin);
      var comp = compose(horseLayers(st));
      base = gridToCanvas(outlineAndColor(comp, colors), HORSE_W, HORSE_H);
      baseCache.set(baseKey, base);
    }
    return { canvas: base, key: baseKey };
  }

  // Desenho por código (sempre disponível): usado quando os moldes não carregaram ou a pose não tem molde.
  function drawHorseCodigo(ctx, x, y, opts) {
    opts = opts || {};
    var s = Math.max(1, Math.round(opts.scale || 1));
    x = Math.round(x); y = Math.round(y);
    crisp(ctx);
    if (opts.shadow !== false) {   // opaca, na rampa do chão (Regra 2), 2 px de arte para a direita
      var Lz = luzApi(), Sz = Lz ? Lz.sombraDoChao(opts.chao || '#cd683d') : { projetada: '#9e4539', contato: '#6e2727' };
      var sy = y + (FOOT_Y - 1) * s;
      ctx.fillStyle = Sz.projetada; ctx.fillRect(x + 11 * s, sy, 22 * s, s); ctx.fillRect(x + 13 * s, sy + s, 18 * s, s);
      ctx.fillStyle = Sz.contato; ctx.fillRect(x + 15 * s, sy, 12 * s, s);
    }
    ctx.drawImage(horseBase(opts).canvas, x, y, HORSE_W * s, HORSE_H * s);
  }
  // moldesPorClima: quantos quadros de molde já foram recoloridos em cada clima (o teste da largada aquecida, V1)
  // (ladrilhos: quantos ladrilhos do piso rico foram pintados até agora — o ui-test confere que o toque no "Largar!" não pinta)
  function cacheStats() { return { baseBytes: baseCache.bytes, baseCount: baseCache.map.size, moldesPorClima: Object.assign({}, moldPorClima), ladrilhos: ladrilhosPintados }; }
  var ladrilhosPintados = 0;

  // ===================================================================
  // MOLDES DO PIXELLAB — recolor por paleta em tempo de execução
  // ===================================================================
  // Um molde é um PNG 64×64 em tons de cinza em que cada pixel guarda um PAPEL (cinza = papel × 25):
  //   0 transparente · 1 contorno · 2 pelo · 3 sombra do pelo · 4 crina · 5 sombra da crina
  //   6 detalhe · 7 seda · 8 pele · 9 sela.
  // Cada estilo (chamas, ondas, folhas, lisa) tem três estados: retrato (sem jóquei), parado (com jóquei)
  // e galope (N quadros). O build embute PNGs e âncoras em window.__MOLDES; loadMolds decodifica os PNGs
  // num canvas e guarda os índices. drawHorse pinta cada papel com as cores da montaria e do corredor.
  //
  // Os moldes são os 12 '<porte>-<estilo>' (spec 2026-11-13-cavalos-portes §4 e §6; porte de GameData.PORTES:
  // esguio, padrao, robusto). O molde de um cavalo é porte + '-' + estiloDe(element); sem porte nas opções, ou com
  // um porte fora da lista, 'padrao'. A carga é tudo ou nada: faltou uma das 12 chaves (ou um quadro não decodificou),
  // nenhum molde liga, com um console.warn do motivo, e os cavalos ficam no desenho por código. Os 4 moldes antigos
  // ('<estilo>', o lote de 2026-11-08) saíram na 2b: uma chave sem porte na tabela é ignorada.
  // Sprites.moldesConjunto = 'portes' com os moldes ligados (null sem moldes). Os caches dos moldes recoloridos, das
  // máscaras do brilho e das silhuetas usam a chave do molde (o porte vai junto).
  //
  // Encaixe no sprite por código (40×32, escala k): o molde é desenhado em escala inteira
  // S = max(1, round(k × 40 / Lref)), ÚNICA para todos os moldes. Lref = maior larguraUtil entre os 4 moldes do
  // padrão (lisa incluída): na pista, os cavalos do padrão ficam do tamanho dos antigos, e o esguio e o robusto se
  // distinguem pelas proporções do desenho, sem mudar a escala dos outros. Cavalos de estilos e portes diferentes
  // ficam na mesma escala. Na pista:
  //   • a última linha dos cascos (o maior footY entre os quadros do estado) termina em y + (FOOT_Y + 1)·k,
  //     a mesma linha de chão do sprite por código;
  //   • a coluna do focinho (mediana de nose.x entre os quadros do estado) fica em x + NOSE·k (NOSE = 38).
  // Num quadro de altura fixa (opção `quadro`: retratos e pódio) o cavalo fica centrado no x do sprite e a escala
  // é a única enquanto o MAIS ALTO dos 12 moldes naquele estado couber com o topo (crista, orelhas) cortado em no
  // máximo 10 % da altura do bbox; senão a escala desce um passo para todos os moldes juntos (layoutMolde), e os 3
  // portes ficam proporcionais em qualquer zoom. Com zoom de 125 % (k = 4), todos ficam um passo menores que antes
  // da 2b (decisão do Vinicius em 2026-11-13). Se o bbox do estado for mais alto que o quadro, os cascos ficam na base.
  // As referências são POR ESTADO, não por quadro: por quadro o cavalo tremeria no galope (cauda e patas
  // mudam rear e footY). Como o focinho cai no mesmo NOSE, a câmera e as etiquetas da corrida não mudam;
  // anchorsFor() converte rear/saddle do molde para as unidades do sprite por código. As âncoras POR QUADRO
  // (M.ancoras = { retrato, parado, galope: [9] }, as do JSON + larguraUtil) só servem às zonas das marcas e
  // do jóquei (marcas.js), presas a cada quadro.
  // Galope: o ciclo do molde (frames quadros) dura o mesmo que o ciclo do código (GALLOP_FRAMES quadros);
  // `frame` pode ser fracionário (fase contínua) e o índice é floor((frame mod GALLOP_FRAMES) × frames / GALLOP_FRAMES).
  var ESTILO_POR_ELEMENTO = { fogo: 'chamas', agua: 'ondas', grama: 'folhas', neutro: 'lisa' };
  var ESTILOS_MOLDE = ['chamas', 'ondas', 'folhas', 'lisa'];
  // os portes vêm de GameData.PORTES.valores; esta cópia vale sem o GameData (o wiki embute só o sprites.js)
  var PORTES_MOLDE = ['esguio', 'padrao', 'robusto'], PORTE_PADRAO = 'padrao';
  // na paleta-mestra já na origem (guia de integração, Regra 3; antes: #1a1405, #e8b48a e #5a3a22, levados à mestra só
  // no coresNaMestra)
  var MOLDE_CORES_FIXAS = { contorno: '#2e222f', pele: '#fdcbb0', sela: '#4c3e24' };
  var moldes = null;       // chave do molde -> { w, h, frames, larguraUtil, retrato, parado, galope: [], estados, ancoras }
  var moldsOk = false, vistasOk = false;   // vistasOk: os moldes têm as vistas de frente e de costas
  var moldesLref = 0;      // maior larguraUtil entre os 4 moldes do padrão: escala única
  var alturaMaxEstado = {}; // estado -> maior altura de bbox entre os 12 moldes: o passo da escala num quadro fixo
  var moldesGeracao = 0;   // descarta um carregamento antigo se loadMolds for chamado de novo
  var CORTE_MAX = 0.1;     // fração da altura do bbox que pode ser cortada no topo de um quadro de altura fixa
  // 128×96×4 = 48 KB por entrada (lote 96; eram 16 KB a 64×64); o teto em bytes é só uma rede de segurança (go() limpa ao
  // trocar de tela): uma corrida de 8 cavalos com o parado, os dois ciclos de 12 e os 2 × 5 quadros da ponte entre as
  // posturas (2026-12-07; eram 25 quadros, 9,6 MB) é ~13,4 MB por clima, até 4 climas (o teto era 40 MB)
  var moldCache = new LruCanvasCache(56 * 1024 * 1024), moldPorClima = {};
  var sombraCache = new LruCanvasCache(12 * 1024 * 1024);   // sombras dos moldes por quadro, chão e vista (sombraMolde)
  LruCanvasCache.prototype.clear = function () { this.map.clear(); this.bytes = 0; };
  // máscaras da crina para o brilho da raridade (recortadas na crina: poucos KB cada); fora do moldCache, que o
  // ui-test conta por corrida e no pódio
  var brilhoCache = new LruCanvasCache(1024 * 1024);

  function estiloDe(element) { return ESTILO_POR_ELEMENTO[element] || 'lisa'; }
  function portesMolde() {
    var GD = dadosApi(), v = GD && GD.PORTES && GD.PORTES.valores;
    return Array.isArray(v) ? v : PORTES_MOLDE;
  }
  // porte das opções do desenho: fora da lista (ou ausente), o padrão
  function porteDe(p) { return typeof p === 'string' && portesMolde().indexOf(p) >= 0 ? p : PORTE_PADRAO; }
  // chave do molde de um cavalo: '<porte>-<estilo>'
  // Lote 96 (2026-12-06): por ora só existem os 3 lisos; um estilo sem molde usa o liso do porte (o elemento fica nas cores)
  function chaveMolde(element, porte) {
    var p = porteDe(porte), ch = p + '-' + estiloDe(element);
    return moldes && !moldes[ch] ? p + '-lisa' : ch;
  }
  // os dois ciclos do galope (cruzeiro = 'galope', 'esforco'): N quadros na mesma fase
  // e a ponte entre eles (2026-12-07, tools/ponte-postura.mjs): 'ponte-ida' (cruzeiro → esforço) e 'ponte-volta', com
  // M.ponte.quadros quadros cada, presos às fases M.ponte.inicio … do ciclo (o quadro k é a fase inicio + k)
  function ePonte(estado) { return estado === 'ponte-ida' || estado === 'ponte-volta'; }
  function ciclico(estado) { return estado === 'galope' || estado === 'esforco' || ePonte(estado); }
  // o quadro de um estado cíclico na fase `frame` (contador do código): no galope e no esforço, quadroGalope; na ponte,
  // o quadro k da fase (fora da janela da ponte, o mais perto: 0 ou o último)
  function quadroDe(M, estado, frame) {
    var q = quadroGalope(M, frame);
    if (!ePonte(estado) || !M.ponte) return q;
    return Math.min(mod(q - M.ponte.inicio, M.frames), M.ponte.quadros - 1);
  }
  // a fase está na janela da ponte?
  function naPonte(M, frame) { return !!M.ponte && mod(quadroGalope(M, frame) - M.ponte.inicio, M.frames) < M.ponte.quadros; }
  // as 12 chaves dos moldes (porte × estilo)
  function chavesPortes() {
    var out = [];
    portesMolde().forEach(function (p) { ESTILOS_MOLDE.forEach(function (e) { out.push(p + '-' + e); }); });
    return out;
  }
  function moldScale(k) { return Math.max(1, Math.round(k * 40 / moldesLref)); }
  // A corrida pode desenhar numa escala de trabalho k/d e deixar o CSS ampliar d vezes (pixelated): os moldes
  // continuam do mesmo tamanho na tela só se a escala deles também dividir certinho. Sem moldes (ainda), não.
  function escalaMoldeCompativel(k, kTrabalho) {
    if (!moldsOk || !(kTrabalho > 0) || k % kTrabalho) return false;
    return moldScale(kTrabalho) * (k / kTrabalho) === moldScale(k);
  }
  function mediana(v) {
    var s = v.slice().sort(function (a, b) { return a - b; }), n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }
  function ponto(p) { return p && p.length === 2 && isFinite(p[0]) && isFinite(p[1]); }
  function caixa(b) { return b && isFinite(b.x) && isFinite(b.y) && b.w > 0 && b.h > 0; }
  function avisa(msg) { if (typeof console !== 'undefined' && console.warn) console.warn('Sprites: ' + msg); }
  function aviso(motivo) { avisa('moldes desligados (' + motivo + '); os cavalos usam o desenho por código.'); }
  // cópia rasa da âncora de um quadro com a larguraUtil do molde (a zona da cara usa a do molde, não a do bbox)
  function ancoraComL(a, larguraUtil) {
    var c = {};
    for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) c[k] = a[k];
    c.larguraUtil = larguraUtil;
    return c;
  }

  // âncora de um quadro deslocada (dx, dy) px: os pontos, a caixa e a linha dos cascos, e as peças do idle das vistas de
  // frente e de costas (âncoras explícitas: orelhas, crina e cauda em [x0, y0, x1, y1], respira em [x0, x1, y], olho em
  // pares x, y). Sem as peças deslocadas, a vista de 64 posta no quadro de 128×96 animava um lugar vazio do quadro e
  // ficava parada na cena do desafio (lote 96, e88e70ff)
  function desloca(a, dx, dy) {
    var c = {};
    var num = function (v) { return Array.isArray(v) && v.every(function (n) { return isFinite(n); }); };
    for (var k in a) {
      if (!Object.prototype.hasOwnProperty.call(a, k)) continue;
      var v = a[k];
      if (k === 'footY') c[k] = v + dy;
      else if (k === 'bbox' && v) c[k] = { x: v.x + dx, y: v.y + dy, w: v.w, h: v.h };
      else if ((k === 'orelhas' || k === 'crina' || k === 'cauda') && num(v) && v.length === 4) c[k] = [v[0] + dx, v[1] + dy, v[2] + dx, v[3] + dy];
      else if (k === 'respira' && num(v) && v.length === 3) c[k] = [v[0] + dx, v[1] + dx, v[2] + dy];
      else if (k === 'olho' && num(v) && v.length % 2 === 0) c[k] = v.map(function (n, i) { return n + (i % 2 ? dy : dx); });
      else if (Array.isArray(v) && v.length === 2 && isFinite(v[0]) && isFinite(v[1])) c[k] = [v[0] + dx, v[1] + dy];
      else c[k] = v;
    }
    return c;
  }
  // Referência de um estado a partir das âncoras dos seus quadros (calculada uma vez, ao carregar).
  function refEstado(lista) {
    var foot = -1, topo = Infinity, esq = Infinity, dir = -Infinity, nx = [], ny = [], rx = [], ry = [], sx = [], sy = [], cx = [];
    for (var i = 0; i < lista.length; i++) {
      var a = lista[i];
      if (!a || !isFinite(a.footY) || !ponto(a.nose) || !ponto(a.rear) || !caixa(a.bbox)) throw new Error('âncora inválida');
      foot = Math.max(foot, a.footY);
      topo = Math.min(topo, a.bbox.y);
      esq = Math.min(esq, a.bbox.x); dir = Math.max(dir, a.bbox.x + a.bbox.w);
      nx.push(a.nose[0]); ny.push(a.nose[1]); rx.push(a.rear[0]); ry.push(a.rear[1]);
      if (ponto(a.saddle)) { sx.push(a.saddle[0]); sy.push(a.saddle[1]); }
      cx.push(a.bbox.x + a.bbox.w / 2);
    }
    return {
      footY: foot,
      nose: [Math.round(mediana(nx)), Math.round(mediana(ny))],
      rear: [Math.round(mediana(rx)), Math.round(mediana(ry))],
      saddle: sx.length ? [Math.round(mediana(sx)), Math.round(mediana(sy))] : null,
      centro: mediana(cx),       // centro horizontal do corpo (sombra e centralização no quadro)
      altura: foot + 1 - topo,   // linhas do bbox do estado (da linha mais alta à dos cascos)
      esq: esq, dir: dir         // colunas do bbox do estado (união dos quadros), para horseBox
    };
  }

  // PNG em data: URL -> índices de papel (round(cinza / 25)); falha (com o motivo) se o tamanho ou os tons
  // não baterem. ok/falha são chamados fora do try: um erro no pronto() do loadMolds aparece no console.
  function decodificaMolde(url, w, h, ok, falha) {
    var img = new Image();
    img.onload = function () {
      var lido = null, motivo = '';
      if (w == null) { w = img.width; h = img.height; }   // sem tamanho pedido: o da própria imagem (as vistas)
      try {
        if (img.width !== w || img.height !== h) throw new Error('tamanho ' + img.width + '×' + img.height + ', esperado ' + w + '×' + h);
        var c = makeCanvas(w, h), g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        var d = g.getImageData(0, 0, w, h).data, idx = new Array(w * h);
        for (var i = 0; i < w * h; i++) {
          var r = d[i * 4], v = Math.round(r / 25);
          if (d[i * 4 + 3] < 128) v = 0;
          else if (v > 9 || Math.abs(r - v * 25) > 3) throw new Error('tom de cinza ' + r + ' fora dos papéis');
          idx[i] = v;
        }
        lido = idx;
      } catch (e) { motivo = e.message; }
      if (lido) ok(lido, w, h); else falha(motivo);
    };
    img.onerror = function () { falha('a imagem não decodificou'); };
    img.src = url;
  }

  // tabela = { estilos: { <chave>: { json, retrato, parado, galope: [...] }, ... } } (window.__MOLDES), com as 12
  // chaves '<porte>-<estilo>'. Só liga os moldes quando os 12 estão na tabela e todos os quadros carregam; faltou
  // uma chave, os moldes ficam desligados com um console.warn "conjunto dos portes incompleto (N de 12 moldes;
  // faltam …)", e qualquer outra falha (quadro que não decodifica, âncora inválida) também deixa moldsReady = false
  // e moldesConjunto = null, sem exceção, com um console.warn do motivo (o jogo segue com o desenho por código).
  // Chave a mais na tabela (a de um molde antigo '<estilo>') é ignorada.
  function loadMolds(tabela, pronto) {
    var geracao = ++moldesGeracao;
    moldsOk = false; vistasOk = false; api.moldsReady = false; api.moldesVistas = false; api.moldesConjunto = null; moldes = null; moldCache.clear(); brilhoCache.clear(); corpoCache.clear();
    if (typeof Image === 'undefined' || typeof document === 'undefined') return;   // Node: sem canvas
    var est = tabela && tabela.estilos;
    if (!est) { aviso('a tabela de moldes não tem estilos'); return; }
    var tem = function (ch) { return Object.prototype.hasOwnProperty.call(est, ch) && !!est[ch]; };
    var lisos = portesMolde().map(function (p) { return p + '-lisa'; }), chaves = chavesPortes().filter(tem), faltam = lisos.filter(function (ch) { return !tem(ch); });
    if (faltam.length) {
      avisa('conjunto dos portes incompleto (faltam os lisos ' + faltam.join(', ') + '): moldes desligados; os cavalos usam o desenho por código.');
      return;
    }
    var novos = {}, pendentes = 1, motivo = null;   // 1 = o próprio laço abaixo (fecha no fim)
    // as vistas de frente e de costas (cena de desafio, spec 2026-11-24-mapa-ginasios §4): tudo ou nada nos 12 moldes; sem
    // elas os moldes ligam do mesmo jeito e estadoMolde cai na vista de lado
    var comVistas = chaves.every(function (ch) { var e2 = est[ch], A2 = e2 && e2.json && e2.json.ancoras; return !!(e2 && e2.frente && e2.costas && A2 && A2.frente && A2.costas); });
    var vistaRuim = null;
    function falha(m) { if (!motivo) motivo = m || 'falha'; }
    function fim() {
      pendentes--;
      if (pendentes > 0 || geracao !== moldesGeracao) return;
      if (motivo) { aviso(motivo); return; }
      // escala única: o maior larguraUtil entre os 4 moldes do padrão
      moldesLref = 0;
      ESTILOS_MOLDE.forEach(function (e) { var m = novos[PORTE_PADRAO + '-' + e]; if (m) moldesLref = Math.max(moldesLref, m.larguraUtil); });
      // vista de frente/costas que não decodificou (tamanho diferente do molde): tira as vistas de todos, sem desligar os moldes
      if (comVistas && vistaRuim) { avisa('vistas de frente e de costas desligadas (' + vistaRuim + '); a cena usa o molde de lado.'); comVistas = false; }
      // num quadro de altura fixa, o passo da escala sai do mais alto dos 12 moldes em cada estado (ver layoutMolde)
      alturaMaxEstado = {};
      Object.keys(novos).forEach(function (ch) {
        var E = novos[ch].estados;
        for (var est in E) if (Object.prototype.hasOwnProperty.call(E, est)) alturaMaxEstado[est] = Math.max(alturaMaxEstado[est] || 0, E[est].altura);
      });
      moldes = novos; api.moldesConjunto = 'portes'; moldsOk = true; api.moldsReady = true; vistasOk = comVistas; api.moldesVistas = comVistas;
      if (comVistas) aqueceVistas();
      if (typeof pronto === 'function') pronto();
    }
    try {
      chaves.forEach(function (nome) {
        var e = est[nome], J = e && e.json;
        if (!J || !e.retrato || !e.parado || !e.galope) throw new Error('molde ausente: ' + nome);
        function refDe(rotulo, lista) {
          try { return refEstado(lista); } catch (x) { throw new Error(nome + '/' + rotulo + ': ' + x.message); }
        }
        var frames = J.frames | 0, A = J.ancoras || {};
        if (!(frames > 0) || e.galope.length !== frames || !(J.w > 0) || !(J.h > 0) || !(J.larguraUtil > 0)) throw new Error('molde inválido: ' + nome);
        var lista = [], listaE = [];
        for (var f = 0; f < frames; f++) lista.push(A['galope-' + f]);
        // 2º ciclo (esforço): só com o mesmo número de quadros (a troca segue a mesma fase)
        var comEsf = (J.esforco | 0) === frames && Array.isArray(e.esforco) && e.esforco.length === frames;
        if (comEsf) for (f = 0; f < frames; f++) listaE.push(A['esforco-' + f]);
        // os dois ciclos com a MESMA referência (focinho, chão, caixa): na troca o cavalo não pula
        var refCiclo = refDe('galope', lista.concat(listaE));
        var M = novos[nome] = {
          w: J.w, h: J.h, frames: frames, larguraUtil: J.larguraUtil, passadaProjeto: J.passada || null, retrato: null, parado: null, galope: [], esforco: comEsf ? [] : null,
          estados: { retrato: refDe('retrato', [A.retrato]), parado: refDe('parado', [A.parado]), galope: refCiclo }
        };
        if (comEsf) M.estados.esforco = refCiclo;
        // âncoras por quadro (as do JSON, já validadas acima) + larguraUtil, para as zonas do marcas.js
        M.ancoras = { retrato: ancoraComL(A.retrato, J.larguraUtil), parado: ancoraComL(A.parado, J.larguraUtil), galope: [] };
        for (f = 0; f < frames; f++) M.ancoras.galope.push(ancoraComL(lista[f], J.larguraUtil));
        if (comEsf) { M.ancoras.esforco = []; for (f = 0; f < frames; f++) M.ancoras.esforco.push(ancoraComL(listaE[f], J.larguraUtil)); }
        // a ponte entre as posturas (opcional): uma âncora ou um quadro que falhe tira só a ponte (a troca fica seca)
        var P0 = J.ponte, nP = P0 ? P0.quadros | 0 : 0;
        M.ponte = null;
        if (comEsf && nP > 0 && e.ponte && ['ida', 'volta'].every(function (s) { return Array.isArray(e.ponte[s]) && e.ponte[s].length === nP; })) {
          try {
            var ancP = {};
            ['ida', 'volta'].forEach(function (s) {
              var l = [];
              for (var k = 0; k < nP; k++) { var a = A['ponte-' + s + '-' + k]; refEstado([a]); l.push(ancoraComL(a, J.larguraUtil)); }
              ancP[s] = l;
            });
            M.ponte = { inicio: mod(P0.inicio | 0, frames), quadros: nP };
            ['ida', 'volta'].forEach(function (s) { M['ponte-' + s] = []; M.ancoras['ponte-' + s] = ancP[s]; M.estados['ponte-' + s] = refCiclo; });
          } catch (xP) { avisa(nome + ': ponte entre as posturas desligada (' + xP.message + ')'); M.ponte = null; }
        }
        // pelagem híbrida (lote 96): as juntas e os rótulos de perna de cada quadro, do build (ver dadosPelagem)
        M.pelagem = J.pelagem && J.pelagem.repouso && J.pelagem.quadros ? { cru: J.pelagem, J0: null, quadros: {} } : null;
        function carrega(url, rotulo, guarda) {
          pendentes++;
          decodificaMolde(url, M.w, M.h, function (idx) { guarda(idx); fim(); },
            function (m) { falha(nome + '/' + rotulo + ': ' + m); fim(); });
        }
        carrega(e.retrato, 'retrato', function (idx) { M.retrato = idx; });
        carrega(e.parado, 'parado', function (idx) { M.parado = idx; });
        // as vistas de frente e de costas têm o tamanho delas (64×64, Meshy): entram no quadro do molde centradas na
        // horizontal e com os cascos embaixo, e as âncoras vão junto (lote 96: o molde de lado passou a 128×96)
        if (comVistas) ['frente', 'costas'].forEach(function (vq) {
          pendentes++;
          decodificaMolde(e[vq], null, null, function (idx, w0, h0) {
            try {
              if (w0 > M.w || h0 > M.h) throw new Error('vista ' + w0 + '×' + h0 + ' maior que o molde');
              var dx = (M.w - w0) >> 1, dy = M.h - h0, a = desloca(A[vq], dx, dy), novo = new Array(M.w * M.h);
              for (var i = 0; i < novo.length; i++) novo[i] = 0;
              for (var y = 0; y < h0; y++) for (var x = 0; x < w0; x++) novo[(y + dy) * M.w + x + dx] = idx[y * w0 + x];
              M.estados[vq] = refDe(vq, [a]); M.ancoras[vq] = ancoraComL(a, J.larguraUtil); M[vq] = novo; M.vistaDx = dx; M.vistaDy = dy;
            } catch (x2) { if (!vistaRuim) vistaRuim = nome + '/' + vq + ': ' + x2.message; }
            fim();
          }, function (m) { if (!vistaRuim) vistaRuim = nome + '/' + vq + ': ' + m; fim(); });
        });
        e.galope.forEach(function (url, q) { carrega(url, 'galope-' + q, function (idx) { M.galope[q] = idx; }); });
        if (comEsf) e.esforco.forEach(function (url, q) { carrega(url, 'esforco-' + q, function (idx) { M.esforco[q] = idx; }); });
        if (M.ponte) ['ida', 'volta'].forEach(function (s) {
          e.ponte[s].forEach(function (url, q) {
            pendentes++;
            decodificaMolde(url, M.w, M.h, function (idx) { if (M.ponte) M['ponte-' + s][q] = idx; fim(); },
              function (m) { if (M.ponte) avisa(nome + ': ponte entre as posturas desligada (ponte-' + s + '-' + q + ': ' + m + ')'); M.ponte = null; fim(); });
          });
        });
        // gestos do idle (PixelLab): opcionais; um quadro que falhe tira só o gesto dele
        M.gestos = {};
        Object.keys(e.gestos || {}).forEach(function (g) {
          var urls = e.gestos[g], lista = new Array(urls.length), ok = true;
          M.gestos[g] = lista;
          urls.forEach(function (url, q) {
            pendentes++;
            decodificaMolde(url, M.w, M.h, function (idx) { lista[q] = idx; fim(); }, function () { ok = false; delete M.gestos[g]; fim(); });
          });
          void ok;
        });
      });
    } catch (ex) {
      falha(ex.message);   // as decodificações já pedidas terminam sem ligar os moldes
    }
    fim();
  }

  // Estado do molde para as opções do drawHorse; null = pose sem molde (galope sem jóquei): usa o código.
  function estadoMolde(o) {
    if ((o.vista === 'frente' || o.vista === 'costas') && vistasOk) return o.vista;   // de frente ou de costas (cena de desafio)
    if (o.retrato) return 'retrato';
    if (o.jockey === false) return o.idle ? 'retrato' : null;
    if (o.idle) return 'parado';
    // o.ciclo === 'esforco' (corrida, regra 97/94 do game.js): o 2º ciclo, se o molde tiver
    var M = moldes && moldes[chaveMolde(o.element, o.porte)];
    // a ponte (opts.ciclo 'ponte-ida'/'ponte-volta', RaceFx.posturaGalope): só na janela dela; fora, o ciclo de destino
    if (ePonte(o.ciclo) && M && M.esforco) return M.ponte && naPonte(M, o.frame) ? o.ciclo : o.ciclo === 'ponte-ida' ? 'esforco' : 'galope';
    return o.ciclo === 'esforco' && M && M.esforco ? 'esforco' : 'galope';
  }

  // Paleta-mestra (guia de arte §3, etapa 1b): toda cor de cavalo pintada sai da Resurrect 64. O dado do cavalo (o hex do
  // save, a mistura do potro) não muda: a cor é trocada pela mais próxima da mestra (CIELAB) na hora de recolorir. A
  // sombra de um papel não pode cair na mesma cor da base (a sombra sumiria): aí vale a mais próxima entre as mais escuras.
  var MESTRA = ('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 ' +
    'e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 ' +
    '91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff ' +
    '45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0').split(' ');
  function labDe(hex) {
    var v = hexToRgb(hex).map(function (c) { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; });
    var f = function (t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; };
    var x = f((v[0] * 0.4124 + v[1] * 0.3576 + v[2] * 0.1805) / 0.95047), y = f(v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722);
    var z = f((v[0] * 0.0193 + v[1] * 0.1192 + v[2] * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  var MESTRA_LAB = null, mestraCache = {};
  // a cor da mestra mais perto de hex; com evitar, uma diferente dela e mais escura (para as sombras), ou mais clara
  // com claro = true
  function naMestra(hex, evitar, claro) {
    if (!hex) return hex;
    var chave = hex + '|' + (evitar || '') + (claro ? '+' : '');
    if (mestraCache[chave]) return mestraCache[chave];
    if (!MESTRA_LAB) MESTRA_LAB = MESTRA.map(labDe);
    var a = labDe(hex), lEvitar = evitar ? labDe(evitar)[0] : 0, melhor = null, md = Infinity;
    for (var i = 0; i < MESTRA.length; i++) {
      var b = MESTRA_LAB[i], h = '#' + MESTRA[i];
      if (evitar && (h === evitar || (claro ? b[0] <= lEvitar : b[0] >= lEvitar))) continue;
      var d = (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]);
      if (d < md) { md = d; melhor = h; }
    }
    return (mestraCache[chave] = melhor || naMestra(hex));
  }
  // as cores por papel (coresMolde ou coresComCamadas) levadas à mestra; cada tom derivado diferente da sua base e do lado
  // certo dela: as sombras (pelagem, crina, branco das marcas, a manta sob o capacete) mais escuras; o tom 2 da seda mais
  // escuro numa seda clara e mais claro numa escura (como o coresComCamadas o deriva)
  var SOMBRA_DE = { 3: 2, 5: 4, 11: 10, 15: 14 };
  function coresNaMestra(cores) {
    var out = cores.map(function (c) { return c ? naMestra(c.toLowerCase()) : c; });
    var escuro = function (a, b) { return lum(a) < lum(b); };
    Object.keys(SOMBRA_DE).forEach(function (k) {
      var b = SOMBRA_DE[k];
      if (out[k] && out[b] && !escuro(out[k], out[b])) out[k] = naMestra(cores[k].toLowerCase(), out[b]);
    });
    if (out[13] && out[7]) {
      var claro = lum(cores[7]) < 0.5;
      if (claro ? !escuro(out[7], out[13]) : !escuro(out[13], out[7])) out[13] = naMestra(cores[13].toLowerCase(), out[7], claro);
    }
    return out;
  }

  // Cores por papel (índice 0–9) para as opções do drawHorse. As sombras da pelagem e da crina são 1 degrau abaixo na
  // rampa (Luz.degrau; guia de integração, Regra 4), para caírem nas mesmas famílias frias da sombra do chão; sem o
  // luz.js, as de antes.
  // Pelagens genéticas (onda 1, 2026-12-07; genes.js): o.pelagem = a receita do cavalo com genes (Genes.receitaDe):
  // { chave, coat, mane, rampa: [luz, base, sombra, sombra funda], pontas: { rampa, alto } | null, rodado: rampa | null,
  // focinho }. Com ela, a pelagem e a crina saem da receita (a palette não é lida para as duas) e os 4 tons do corpo são
  // os da rampa dela, em vez de degraus da Luz. Sem ela — todo cavalo sem genes —, o desenho de sempre, pela palette.
  function pelagemDe(o) {
    var p = o && o.pelagem;
    return p && typeof p === 'object' && typeof p.coat === 'string' && typeof p.mane === 'string' && p.rampa && p.rampa.length === 4 ? p : null;
  }
  function coresMolde(o) {
    var pal = o.palette || PALETTES.neutro, Lz = luzApi(), pel = pelagemDe(o);
    var coat = pel ? pel.coat : pal.coat || '#a0704a', mane = corCrina(o);
    var coatS = pel ? pel.rampa[2] : Lz ? Lz.degrau(naMestra(coat.toLowerCase()), -1) : pal.coatShade || shade(coat, 0.35);
    var maneS = Lz ? Lz.degrau(naMestra(mane.toLowerCase()), -1) : shade(mane, 0.35);
    return [null, MOLDE_CORES_FIXAS.contorno, coat, coatS, mane, maneS,
      pal.accent || '#f2ead8', o.silks || '#d8353b', MOLDE_CORES_FIXAS.pele, MOLDE_CORES_FIXAS.sela];
  }
  // Pelagem e crina em 4 tons (guia de integração, Regra 4; plano da animação ambiente, etapa 0.3). Os moldes trazem 2
  // tons (papéis 2/3 e 4/5); os outros 2 saem de um sombreado por código, com a luz de cima e da esquerda:
  //   luz (16 pelo, 18 crina): o tom claro (2, 4) na borda de cima da silhueta (sem corpo acima) ou no canto de cima e da
  //     esquerda (sem corpo à esquerda nem na diagonal);
  //   sombra profunda (17 pelo, 19 crina): o tom escuro (3, 5) na borda de baixo ou da direita (sem corpo abaixo ou à
  //     direita);
  //   em massas: o pixel só muda se tiver um vizinho 4-conexo do mesmo papel com a mesma marca (nada de pixel solto).
  // "Corpo" é todo papel > 1 (o contorno e o vazio não contam). Puro: devolve um novo Uint8Array de índices.
  // Arte mais rica (2026-12-01): o corpo em 3 tons de verdade. Além do fio de 1 px, a pelagem-base (2) ganha dois PLANOS:
  //   plano de luz (16): os PLANO_LUZ pixels abaixo da borda de cima da silhueta (dorso, garupa, pescoço), os primeiros
  //     cheios e o último em xadrez (a passagem para a base);
  //   plano de sombra (3, a sombra da pelagem que o molde já usa): os PLANO_SOMBRA pixels acima da borda de baixo (a
  //     barriga, o peito), o último em xadrez.
  // Só na coluna de pelagem-base contínua até a borda (o que está sob a crina, a sela ou o jóquei não ganha luz) e só
  // onde a coluna tem PLANO_MIN pixels ou mais: nas partes finas (patas, focinho, cauda) os planos comeriam a base.
  var TOM_LUZ = { 2: 16, 4: 18 }, TOM_FUNDO = { 3: 17, 5: 19 }, PLANO_LUZ = 3, PLANO_SOMBRA = 2, PLANO_MIN = 5;
  function sombreiaPelagem(idx, w, h) {
    var n = w * h, out = new Uint8Array(n), marca = new Uint8Array(n), x, y, i, p;
    function corpo(xx, yy) { return xx >= 0 && yy >= 0 && xx < w && yy < h && idx[yy * w + xx] > 1; }
    // a partir de (xx, yy), andando dy na coluna: só contorno (0 ou mais pixels) e depois o vazio ou a beira da imagem
    function bordaDeFora(xx, yy, dy) {
      while (yy >= 0 && yy < h && idx[yy * w + xx] === 1) yy += dy;
      return yy < 0 || yy >= h || idx[yy * w + xx] === 0;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; p = idx[i]; out[i] = p;
      if (TOM_LUZ[p]) {
        if (!corpo(x, y - 1) || (!corpo(x - 1, y) && !corpo(x - 1, y - 1))) marca[i] = 1;
        else if (p === 2) {
          // os planos (arte mais rica): ci e ba = a pelagem-base seguida acima e abaixo deste pixel, na coluna
          // (alt = a altura da pelagem-BASE seguida na coluna: a base nunca some dela, sobra o miolo entre os planos)
          var ci = 0, ba = 0, alt = 1, q;
          while (ci < PLANO_LUZ && y - ci - 1 >= 0 && idx[(y - ci - 1) * w + x] === 2) ci++;
          while (ba < PLANO_SOMBRA && y + ba + 1 < h && idx[(y + ba + 1) * w + x] === 2) ba++;
          for (q = y - 1; alt < PLANO_MIN && q >= 0 && idx[q * w + x] === 2; q--) alt++;
          for (q = y + 1; alt < PLANO_MIN && q < h && idx[q * w + x] === 2; q++) alt++;
          if (alt >= PLANO_MIN) {   // só nas massas (tronco, pescoço, garupa): pata e focinho ficam com o fio
            // a borda é a da SILHUETA: acima da pelagem só o contorno e, depois dele, o vazio. Um contorno de dentro (a
            // linha da coxa, da espádua, do queixo) tem corpo do outro lado e não acende nada (revisão de 2026-12-02)
            if (ci < PLANO_LUZ && bordaDeFora(x, y - ci - 1, -1) && (ci < PLANO_LUZ - 1 || ((x + y) & 1) === 0)) marca[i] = 1;
            else if (ba < PLANO_SOMBRA) {
              // (por baixo o molde costuma trazer 1 ou 2 px da sua sombra antes do contorno: contam como borda)
              var e = ba + 1; while (e <= ba + 3 && y + e < h && idx[(y + e) * w + x] === 3) e++;
              if (bordaDeFora(x, y + e, 1) && (ba < PLANO_SOMBRA - 1 || ((x + y) & 1) === 0)) marca[i] = 3;
            }
          }
        }
      }
      else if (TOM_FUNDO[p]) { if (!corpo(x, y + 1) || !corpo(x + 1, y)) marca[i] = 2; }
    }
    function igual(i0, xx, yy) { if (xx < 0 || yy < 0 || xx >= w || yy >= h) return false; var j = yy * w + xx; return marca[j] === marca[i0] && idx[j] === idx[i0]; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      if (!marca[i] || !(igual(i, x - 1, y) || igual(i, x + 1, y) || igual(i, x, y - 1) || igual(i, x, y + 1))) continue;
      out[i] = marca[i] === 1 ? TOM_LUZ[idx[i]] : marca[i] === 3 ? 3 : TOM_FUNDO[idx[i]];
    }
    return out;
  }
  // as cores dos índices 16–19 (luz e sombra profunda da pelagem e da crina), das cores por papel já na mestra: 1 degrau
  // acima e 2 abaixo na rampa (sem o luz.js, clareada e escurecida)
  // (pel: a receita das pelagens genéticas — a luz e a sombra funda da pelagem são as da rampa dela)
  function coresTons(cores, pel) {
    var Lz = luzApi();
    function t(c, n) { return Lz ? Lz.degrau(c, n) : (n > 0 ? light(c, 0.25) : shade(c, 0.55)); }
    return [pel ? pel.rampa[0] : t(cores[2], 1), pel ? pel.rampa[3] : t(cores[2], -2), t(cores[4], 1), t(cores[4], -2)];
  }
  // a cor da crina (papel 4) do molde nas opções do drawHorse; o brilho da raridade escolhe a cor por ela
  function corCrina(o) {
    var pal = o.palette || PALETTES.neutro, pel = pelagemDe(o);
    if (pel) return pel.mane;
    return pal.mane || shade(pal.coat || '#a0704a', 0.5);
  }

  function pintaIndices(idx, w, h, cores) {
    var rgb = cores.map(function (c) { return c ? hexToRgb(c) : null; });
    var c = makeCanvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    for (var i = 0; i < w * h; i++) {
      var v = rgb[idx[i]];
      if (!v) continue;
      d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function indicesMolde(M, estado, quadro) { return ciclico(estado) ? M[estado][quadro] : M[estado]; }
  function ancoraMolde(M, estado, quadro) { return ciclico(estado) ? M.ancoras[estado][quadro] : M.ancoras[estado]; }

  // Marcas e jóquei (spec 2026-11-12-cavalos-marcas §3–§4) das opções do drawHorse, normalizados pelas listas do
  // GameData (fora da lista: sem marca, padrão liso; capacete que não é '#rgb'/'#rrggbb': sem capacete — o
  // capacete fica na seda e a manta na sela). null sem as duas opções (ou sem o marcas.js): a recoloração de hoje.
  function visuaisMolde(o) {
    var MK = marcasApi(), GD = dadosApi();
    if (!MK || !GD || !GD.MARCAS || !GD.JOQUEI) return null;
    var m = o.marcas && typeof o.marcas === 'object' ? o.marcas : null;
    var j = o.joquei && typeof o.joquei === 'object' ? o.joquei : null;
    var pel = pelagemDe(o);
    // (as pontas e as rodas da pelagem genética saem da camada das marcas: sem marcas nas opções, as de um cavalo liso)
    if (!m && pel && (pel.pontas || pel.rodado)) m = { cara: 'nenhuma', patas: 0, corpo: 'liso' };
    if (!m && !j) return null;
    var L = GD.MARCAS, v = { MK: MK, branco: L.branco || '#f1e9d4', marcas: null, semente: o.semente >>> 0, padrao: null, capacete: null, chave: '', pelagem: pel };
    if (m) {
      v.marcas = {
        cara: L.cara.indexOf(m.cara) >= 0 ? m.cara : 'nenhuma',
        patas: L.patas.indexOf(m.patas) >= 0 ? m.patas : 0,
        corpo: L.corpo.indexOf(m.corpo) >= 0 ? m.corpo : 'liso'
      };
      v.chave += '|m' + v.marcas.cara + ',' + v.marcas.patas + ',' + v.marcas.corpo + ',' + v.semente + (tomLonge !== 2 ? ',t' + tomLonge : '');
    }
    if (j) {
      v.padrao = GD.JOQUEI.padroes.indexOf(j.padrao) >= 0 ? j.padrao : 'liso';
      v.capacete = opaca(j.capacete) ? j.capacete.toLowerCase() : null;
      v.chave += '|j' + v.padrao + ',' + (v.capacete || '-');
    }
    return v;
  }

  // Índices 10–15 por cima dos papéis: 10–12 = camada das marcas (1 branco, 2 branco-sombra, 3 escuro),
  // 13–15 = camada do jóquei (1 tom 2 da seda, 2 capacete, 3 manta). As camadas não se cruzam (marcas só na
  // pelagem, jóquei só na roupa e na sela).
  // (base: os índices já sombreados, que ficam fora das camadas; as camadas saem dos papéis originais)
  // Pelagem híbrida (2026-12-06; marcas.js, camadaPelagem): com o dado do quadro (pd, de dadosPelagem), as marcas saem do
  // mapa do corpo e ocupam os índices 21–27: 21–24 = o branco em 4 tons, 25 casco escuro, 26 focinho escuro, 27 casco
  // claro da perna de lá (o casco claro de perto fica no papel 6; o 12, o escuro do pintado de antes, só na camada de
  // antes). 28–31 = a rampa do rosilho (o "ruão": luz, base, sombra, sombra funda). Sem o dado: a camada de antes.
  // Pelagens genéticas (v.pelagem): 32–35 = a rampa das pontas e 36–39 = a das rodas do tordilho rodado.
  // Pelagens, onda 2 (malacara, oveiro, salpico): 40 = o focinho rosado sob a cara branca.
  // Pintas irregulares (2026-12-07): tonsPelo = os 4 tons da pelagem [luz, base, sombra, sombra funda], antes do clima e
  // da cena — a borda suave das pintas do leopardo e da manta escolhe o tom do branco pelo valor deles.
  var PELAGEM_IDX = [0, 21, 22, 23, 24, 12, 25, 26, 6, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40];
  function indicesComCamadas(idx, w, h, ancora, v, base, pd, tonsPelo) {
    var hib = !!(v.marcas && pd && v.MK.camadaPelagem);
    // (pd.vista: o dado de uma vista de frente ou de costas — a camada por região, com os mesmos códigos da pelagem híbrida)
    var cm = !v.marcas ? null : hib && pd.vista ? v.MK.camadaVista(idx, w, h, ancora, v.marcas, v.semente, pd, { sb: base, pelagem: v.pelagem })
      : hib ? v.MK.camadaPelagem(idx, w, h, ancora, v.marcas, v.semente, pd, { sb: base, tomLonge: tomLonge, pelagem: v.pelagem, tons: tonsPelo }) : v.MK.camadaMarcas(idx, w, h, ancora, v.marcas, v.semente);
    var cj = v.padrao ? v.MK.camadaJoquei(idx, w, h, ancora, v.padrao) : null;
    var out = new Uint8Array(w * h);
    base = base || idx;
    for (var i = 0; i < w * h; i++) out[i] = cm && cm[i] ? (hib ? PELAGEM_IDX[cm[i]] : 9 + cm[i]) : (cj && cj[i] ? 12 + cj[i] : base[i]);
    return out;
  }
  // as cores dos índices 21–31 (todas da Resurrect 64): os 4 tons do branco, o casco escuro, o focinho escuro, a cor de
  // detalhe 1 degrau abaixo (o casco claro da perna de lá) e os 4 tons do rosilho, escolhidos pela cor da pelagem
  // (Marcas.rampaRuao: pelagem preta, escura ou fria → azulego)
  // Com a receita das pelagens genéticas (pel): o focinho dela (o rosado dos cremes duplos) e os índices 32–39 — a
  // rampa das pontas e a das rodas (sem pontas ou sem rodas, a rampa do corpo: os índices não são usados; sem receita,
  // vazios). O índice 40 é o focinho rosado da cara branca (Marcas.FOCINHO_ROSA; onda 2 das pelagens).
  var CASCO_ESCURO = '#625565', FOCINHO_ESCURO = '#3e3546';
  function coresPelagem(cores, MK, pel) {
    var Lz = luzApi(), det = cores[6];
    var lista = MK.BRANCOS.concat([CASCO_ESCURO, pel && pel.focinho ? pel.focinho : FOCINHO_ESCURO, Lz ? Lz.degrau(det, -1) : shade(det, 0.3)], MK.rampaRuao ? MK.rampaRuao(cores[2]) : []);
    while (lista.length < 11) lista.push(null);
    if (pel) lista = lista.concat(pel.pontas && pel.pontas.rampa && pel.pontas.rampa.length === 4 ? pel.pontas.rampa : pel.rampa, pel.rodado && pel.rodado.length === 4 ? pel.rodado : pel.rampa);
    while (lista.length < 19) lista.push(null);
    lista.push(MK.FOCINHO_ROSA || FOCINHO_ESCURO);
    return lista;
  }
  // Perna de lá (decisão de 2026-12-06): o calçado da perna de longe fica 2 degraus abaixo do branco (o padrão do jogo)
  // ou 1; o modo DEV troca para comparar (Sprites.pernaDeLa). Entra na chave do cache dos moldes recoloridos.
  var tomLonge = 2;
  function pernaDeLa(n) {
    if (n === 1 || n === 2) tomLonge = n;
    return tomLonge;
  }
  // O dado da pelagem de um quadro do molde: { J, J0, rot, corpo } ou null (molde sem o dado, vista de frente/costas).
  // As juntas e os rótulos são abertos na 1ª vez; o mapa do corpo (Marcas.mapaCorpo, ~1 ms) fica num cache próprio, por
  // molde e quadro, e só é calculado para cavalo com marca no corpo (malhado, pintado, ruão) ou tordilho rodado (as
  // rodas da pelagem genética ficam presas ao corpo, como as pintas da manta). No parado e no retrato o
  // mapa cobre 1 px em volta do desenho: o idle desloca a barriga e a cabeça e usa o mesmo mapa.
  // (o teto cobre os 3 portes × 36 quadros: 12 + 12 do galope, 10 da ponte, o parado e o retrato; eram 84 antes da ponte)
  var corpoCache = new Map(), CORPO_CACHE_MAX = 112;
  function dadosPelagem(nome, M, estado, quadro, v) {
    var P = M.pelagem, MK = v && v.MK;
    if (!P || !v || !v.marcas || !MK || !MK.camadaPelagem) return null;
    var q = ciclico(estado) ? estado + '-' + quadro : estado, cru = P.cru.quadros[q];
    if (!cru) return null;
    if (!P.J0) P.J0 = MK.juntasDe(P.cru.repouso);
    var d = P.quadros[q] || (P.quadros[q] = { J: MK.juntasDe(cru.j), J0: P.J0, rot: MK.rotulosDe(cru.rot, M.w * M.h), corpo: null });
    if (v.marcas.corpo === 'liso' && !(v.pelagem && v.pelagem.rodado)) return { J: d.J, J0: d.J0, rot: d.rot, corpo: null };
    var k = nome + '|' + q, c = corpoCache.get(k);
    if (!c) {
      c = MK.mapaCorpo(MK.mascaraCorpo(indicesMolde(M, estado, quadro), M.w, M.h, ciclico(estado) ? 0 : 1), M.w, M.h, d.J, d.J0);
      if (corpoCache.size >= CORPO_CACHE_MAX) corpoCache.delete(corpoCache.keys().next().value);
      corpoCache.set(k, c);
    }
    return { J: d.J, J0: d.J0, rot: d.rot, corpo: c };
  }
  function coresComCamadas(cores, v) {
    var seda = cores[7], cap = v.capacete;
    return cores.concat([
      v.branco, shade(v.branco, 0.3), shade(cores[3], 0.45),                  // marcas
      lum(seda) < 0.5 ? light(seda, 0.35) : shade(seda, 0.3),                  // tom 2 da seda
      cap || seda, cap ? shade(cap, 0.4) : cores[9]                            // capacete e manta
    ]);
  }

  // Canvas 1× recolorido; a escala fica no drawImage (vizinho mais próximo), então a chave não leva a
  // escala: uma entrada por molde|estado|quadro|cores (molde = a chave do molde, com o porte; + marcas,
  // semente, padrão e capacete, quando vêm nas opções), em qualquer tamanho de tela. Sem marcas e sem jóquei: a
  // chave e os pixels de antes da parte 2a.
  // As camadas saem do marcas.js só na falta (uma vez por cavalo e quadro; na corrida, na largada).
  // o.clima (corrida): as cores passam pela LUT do clima, a mesma das camadas da região, e o cavalo escurece junto com o
  // fundo (Regra 8 (a)); sol ou sem clima: a chave e os pixels de antes
  // (a LUT de figura: Luz.lutFigura, mais branda que a do fundo; um clima em que ela é a identidade fica como o sol)
  function climaDoCavalo(o) {
    var Lz = luzApi();
    if (!o.clima || !CLIMA_PALETA[o.clima] || !Lz || !Lz.CONDICAO_FIGURA) return null;
    return (Lz.CONDICAO_FIGURA[o.clima] || 'sol') === 'sol' ? null : o.clima;
  }
  // (clima: a LUT de figura do clima; 'cena|<nome>': a tinta ambiente da cena)
  function lutFigura(clima) {
    if (lutClimas['fig|' + clima]) return lutClimas['fig|' + clima];
    var Lz = luzApi(), L = clima.indexOf('cena|') === 0 ? Lz.lutCondicao(clima.slice(5)) : Lz.lutFigura(clima), t = {};
    MESTRA.forEach(function (h) { t['#' + h] = L['#' + h] || '#' + h; });
    return (lutClimas['fig|' + clima] = t);
  }
  // o.cena (cenas paradas: 'fornalha', 'estabulo', 'remanso'): a tinta ambiente da cena nas figuras (Luz.CONDICOES) e o
  // contraluz da fonte emissiva dela (Luz.CONTRALUZ; o.contraluz === false tira), do lado da fonte (o.espelhado vira o
  // lado, para a fonte ficar no mesmo lado da tela)
  function cenaDoCavalo(o) { var Lz = luzApi(); return o.cena && Lz && Lz.CONDICOES && Lz.CONDICOES[o.cena] ? o.cena : null; }
  function contraluzDe(o, cena) {
    var Lz = luzApi(), c = cena && o.contraluz !== false && Lz.CONTRALUZ ? Lz.CONTRALUZ[cena] : null;
    if (!c) return null;
    var lado = c.lado;
    if (o.espelhado && lado !== 'cima') lado = lado === 'esquerda' ? 'direita' : 'esquerda';
    return { lado: lado, cor: c.cor };
  }
  // contraluz de 1 px: o pixel do tom de luz (16 pelo, 18 crina) com o vazio ou o contorno do lado da fonte vira o
  // índice 20 (a cor da fonte); só onde o pixel já é o degrau mais claro (Regra 8)
  function comContraluz(sb, idx, w, h, lado) {
    var dx = lado === 'esquerda' ? -1 : lado === 'direita' ? 1 : 0, dy = lado === 'cima' ? -1 : 0, out = new Uint8Array(sb);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = y * w + x;
      if (sb[i] !== 16 && sb[i] !== 18) continue;
      var xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || idx[yy * w + xx] <= 1) out[i] = 20;
    }
    return out;
  }
  // Vistas de frente e de costas (cena do desafio): as marcas e a pelagem genética entram por uma camada própria, por
  // região (Marcas.camadaVista; 2026-12-09, no lugar do "sem marcas nas vistas" da 1ª versão). As camadas do jóquei (o
  // padrão da seda, o capacete) continuam de fora. null = a vista de sempre, byte a byte: cavalo liso sem pontas nem rodas, molde
  // sem tabela de regiões (os 9 estilos desligados), ou sem o marcas.js.
  function visuaisVista(o, nome) {
    var v = visuaisMolde(o);
    if (!v || !v.marcas || !v.MK.camadaVista || !v.MK.VISTAS || !v.MK.VISTAS[nome]) return null;
    var m = v.marcas, pel = v.pelagem;
    if (m.cara === 'nenhuma' && !m.patas && m.corpo === 'liso' && !(pel && (pel.pontas || pel.rodado))) return null;
    v.padrao = null; v.capacete = null; v.chave = '|v' + m.cara + ',' + m.patas + ',' + m.corpo + ',' + v.semente;
    return v;
  }
  // o dado das marcas de uma vista (o lugar do dadosPelagem do perfil): o molde, a vista, onde ela entra no quadro e o
  // mapa parado dela (as pintas são escolhidas nele: não piscam com o idle)
  function dadosVista(nome, M, estado, v) {
    return v && v.marcas ? { vista: estado, molde: nome, dx: M.vistaDx | 0, dy: M.vistaDy | 0, ref: M[estado] } : null;
  }
  // Aquece a camada das marcas das vistas depois da carga dos moldes, em tempo ocioso (uma vista por tarefa): a 1ª
  // chamada da Marcas.camadaVista, ainda sem o código compilado, custava ~1,7 ms por cavalo dentro do toque em "Desafiar"
  // (fluidez, 2026-12-09). Só no navegador; não pinta nada nem toca nos caches de desenho.
  function aqueceVistas() {
    var MK = marcasApi(), M0 = moldes;
    if (!MK || !MK.camadaVista || !MK.VISTAS || !M0 || typeof window === 'undefined' || typeof document === 'undefined' || typeof window.setTimeout !== 'function') return;
    var fila = [];
    Object.keys(MK.VISTAS).forEach(function (nome) { ['frente', 'costas'].forEach(function (vq) { if (M0[nome] && M0[nome][vq]) fila.push([nome, vq]); }); });
    var AQ = [{ cara: 'frente', patas: 4, corpo: 'malhado' }, { cara: 'nenhuma', patas: 0, corpo: 'leopardo' }], volta = 0;
    var depois = function (fn) { if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 2000 }); else window.setTimeout(fn, 50); };
    var passo = function () {
      if (moldes !== M0 || volta >= fila.length * AQ.length) return;
      var it = fila[volta % fila.length], M = M0[it[0]], idx = M[it[1]];
      try {
        MK.camadaVista(idx, M.w, M.h, M.ancoras[it[1]], AQ[(volta / fila.length) | 0], 0, { vista: it[1], molde: it[0], dx: M.vistaDx | 0, dy: M.vistaDy | 0, ref: idx }, { sb: sombreiaPelagem(idx, M.w, M.h) });
      } catch (x) { return; }
      volta++;
      depois(passo);
    };
    if (fila.length) depois(passo);
  }
  function moldeRecolorido(nome, estado, quadro, o) {
    var vista = estado === 'frente' || estado === 'costas';
    var cores = coresNaMestra(coresMolde(o)), v = vista ? visuaisVista(o, nome) : visuaisMolde(o), cl = climaDoCavalo(o), ce = cenaDoCavalo(o), cz = contraluzDe(o, ce);
    var key = nome + '|' + estado + '|' + quadro + '|' + cores.slice(2, 8).join(',') + (v ? v.chave : '') + chavePelagem(o) + (cl ? '|c' + cl : '') +
      (ce ? '|s' + ce + (cz ? ',' + cz.lado : '') : '');
    var c = moldCache.get(key);
    if (!c) {
      var M = moldes[nome];
      c = pintaMolde(M, indicesMolde(M, estado, quadro), ancoraMolde(M, estado, quadro), o, vista, vista ? dadosVista(nome, M, estado, v) : dadosPelagem(nome, M, estado, quadro, v));
      moldCache.set(key, c);
      moldPorClima[cl || 'sol'] = (moldPorClima[cl || 'sol'] || 0) + 1;
    }
    return c;
  }
  // a chave da recoloração (cores, marcas, jóquei, clima, cena), sem o molde e o quadro
  function chaveCores(o) {
    var cores = coresNaMestra(coresMolde(o)), v = visuaisMolde(o), cl = climaDoCavalo(o), ce = cenaDoCavalo(o), cz = contraluzDe(o, ce);
    return cores.slice(2, 8).join(',') + (v ? v.chave : '') + chavePelagem(o) + (cl ? '|c' + cl : '') + (ce ? '|s' + ce + (cz ? ',' + cz.lado : '') : '');
  }
  // a parte da chave da receita das pelagens genéticas (a rampa, as pontas, as rodas e o focinho não estão nas cores por
  // papel); sem receita, nada — a chave de sempre
  function chavePelagem(o) { var pel = pelagemDe(o); return pel ? '|g' + pel.chave : ''; }
  // um mapa de papéis do molde (o do quadro, ou um montado pelo idle) pintado com as opções do drawHorse: 4 tons, marcas,
  // jóquei, LUT do clima e da cena, contraluz. Sem cache (quem chama guarda).
  // pd (opcional): o dado da pelagem híbrida do quadro (dadosPelagem); sem ele, as marcas de antes
  function pintaMolde(M, idx, ancora, o, semVisuais, pd) {
    var P = pinturaMolde(idx, M.w, M.h, ancora, o, semVisuais, pd);
    return pintaIndices(P.ind, M.w, M.h, P.cores);
  }
  // os índices e as cores de um quadro pintado (puro, sem canvas): { ind: Uint8Array, cores: [hex | null] }
  // semVisuais: as vistas de frente e de costas — sem as camadas do jóquei; com o dado da vista (pd.vista), as marcas dela
  function pinturaMolde(idx, w, h, ancora, o, semVisuais, pd) {
    var cores = coresNaMestra(coresMolde(o)), v = semVisuais ? (pd && pd.vista ? visuaisVista(o, pd.molde) : null) : visuaisMolde(o), cl = climaDoCavalo(o), ce = cenaDoCavalo(o), cz = contraluzDe(o, ce);
    var pel = pelagemDe(o), sb = sombreiaPelagem(idx, w, h), tons = coresTons(cores, pel);
    if (cz) sb = comContraluz(sb, idx, w, h, cz.lado);
    var lut = cl ? lutFigura(cl) : null, lutC = ce ? lutFigura('cena|' + ce) : null;
    var noClima = function (lista) {
      return lista.map(function (x) { if (!x) return x; x = x.toLowerCase(); if (lut) x = corClima(lut, x); return lutC ? corClima(lutC, x) : x; });
    };
    var extra = [cz ? cz.cor : null];
    if (!v) return { ind: sb, cores: noClima(cores.concat([null, null, null, null, null, null], tons)).concat(extra) };
    if (!v.marcas) pd = null;
    return { ind: indicesComCamadas(idx, w, h, ancora, v, sb, pd, [tons[0], cores[2], cores[3], tons[1]]),
      cores: noClima(coresNaMestra(coresComCamadas(cores, v)).concat(tons)).concat(extra, pd ? noClima(coresPelagem(cores, v.MK, pel)) : []) };
  }

  // Monta agora, no cache dos moldes, todos os quadros recoloridos que drawHorse(…, opts) usa com estas opções
  // (o parado e os quadros do galope; sem jóquei, o retrato), para a corrida não recolorir no 1º ciclo do
  // galope (~0,8 ms por quadro com marcas e jóquei; spec 2026-11-12-cavalos-marcas §3: cada cavalo montado uma
  // vez na largada). Só o número de quadros do molde decide o laço, e ele mora aqui. Devolve quantos quadros
  // ficaram prontos (0 sem moldes).
  function prepararCavalo(opts) {
    var passos = passosCavalo(opts);
    passos.forEach(function (p) { p(); });
    return passos.length;
  }
  // Os mesmos quadros do prepararCavalo, um passo (função) por quadro, para quem quer recolorir aos poucos (a tela
  // "Largar!" aquece a corrida em fatias, V1 da Fase 2). Sem moldes: lista vazia.
  function passosCavalo(opts) {
    opts = opts || {};
    if (!moldsOk) return [];
    var nome = chaveMolde(opts.element, opts.porte), M = moldes[nome], passos = [], feitos = {};
    [[true], [false], [false, 'esforco']].forEach(function (c) {
      var estado = estadoMolde({ idle: c[0], ciclo: c[1], jockey: opts.jockey, retrato: opts.retrato, element: opts.element, porte: opts.porte });
      if (!estado || feitos[estado]) return;
      feitos[estado] = true;
      var quadros = ciclico(estado) ? M.frames : 1;
      for (var q = 0; q < quadros; q++) passos.push(moldeRecolorido.bind(null, nome, estado, q, opts));
      // com o esforço, a ponte entre as posturas também (a corrida não recolore no meio: o cache não cresce)
      if (estado === 'esforco' && M.ponte) ['ponte-ida', 'ponte-volta'].forEach(function (ep) {
        for (var k = 0; k < M.ponte.quadros; k++) passos.push(moldeRecolorido.bind(null, nome, ep, k, opts));
      });
    });
    return passos;
  }

  // Quadro do galope do molde para o contador do sprite por código (pode ser fracionário).
  function quadroGalope(M, frame) {
    var f = mod(Number(frame) || 0, GALLOP.length);
    return Math.min(M.frames - 1, Math.floor(f * M.frames / GALLOP.length));
  }

  // Posição do molde na tela para drawHorse(ctx, x, y, { scale: k, quadro }): escala S, canto (ox, oy),
  // linha dos cascos (pe), topo do bbox (topo) e centro do corpo (cx), em px. Sem quadro: cascos no chão do
  // sprite e focinho no NOSE. Com quadro { topo, base } (px): o corpo centrado no x do sprite e
  //   • se o bbox do estado cabe na altura do quadro: cascos no chão do sprite, ou mais baixos (até a base)
  //     o necessário para o cavalo ficar centrado na altura do quadro;
  //   • se não cabe: cascos na base e o topo cortado — no máximo CORTE_MAX da altura do bbox.
  // A escala do quadro é a única (moldScale) enquanto o MAIS ALTO dos 12 moldes naquele estado (alturaMaxEstado)
  // couber com corte de no máximo CORTE_MAX; senão desce um passo, para TODOS os moldes juntos. Assim a escala segue
  // única entre portes e estilos em qualquer k: decidir pelo bbox de cada molde fazia o robusto (o retrato mais alto)
  // descer de S 3 para S 2 em k = 4 (dpr 1,25 a 1,4, o zoom de 125 % do Windows) e ficar menor que o padrão. O corte de
  // cada molde fica no máximo o do mais alto (com os moldes dos portes, até 6,9 % no retrato do robusto-ondas em k = 3,
  // 6 e 9). A outra saída, tolerar mais corte, cortaria a cabeça do robusto (14 % em k = 4).
  // quadro.grade (etapa 1b da direção de arte, guia §2 e §7): o molde 1:1 na grade de pixel — 1 pixel do molde = 1 pixel
  // de arte = quadro.grade pixels do canvas —, com os cascos em quadro.base e o corpo centrado em quadro.centro (pixels do
  // canvas); nada de escala variável nem de "meia escala"
  function layoutMolde(nome, estado, x, y, k, quadro) {
    var M = moldes[nome], ref = M.estados[estado];
    if (quadro && quadro.grade) {
      var G = quadro.grade, peG = quadro.base, oxG = Math.round((quadro.centro != null ? quadro.centro : x) - ref.centro * G);
      return { S: G, ox: oxG, oy: peG - (ref.footY + 1) * G, pe: peG, topo: peG - ref.altura * G, cx: Math.round(oxG + ref.centro * G), grade: true };
    }
    var S = moldScale(k), pe = y + (FOOT_Y + 1) * k, ox;
    if (quadro && isFinite(quadro.topo) && isFinite(quadro.base) && quadro.base > quadro.topo) {
      var livre = quadro.base - quadro.topo, alta = Math.max(ref.altura, alturaMaxEstado[estado] || 0);
      while (S > 1 && alta * S - livre > CORTE_MAX * alta * S) S--;
      if (ref.altura * S > livre) pe = quadro.base;
      else pe = Math.min(quadro.base, Math.max(pe, Math.round((quadro.topo + quadro.base + ref.altura * S) / 2)));
      ox = Math.round(x + HORSE_W / 2 * k - ref.centro * S);
    } else {
      ox = x + ANCHORS.nose[0] * k - ref.nose[0] * S;
    }
    return { S: S, ox: ox, oy: pe - (ref.footY + 1) * S, pe: pe, topo: pe - ref.altura * S, cx: Math.round(ox + ref.centro * S) };
  }

  // Sombra do cavalo (guia de integração, Regra 2: a causa nº 1 do "PNG colado"). Opaca, na rampa do chão da cena
  // (Luz.sombraDoChao: 1 degrau abaixo = projetada, 2 = contato), nunca preto com alfa. Pura: devolve os pixels
  // [{ x, y, cor, n }] no espaço do molde (pintados nessa ordem; o contato vem por último; n = degraus abaixo do chão).
  //   'lateral' (corrida, idle, retratos): elipse achatada sob os cascos, centrada 2 px à direita do corpo (luz de cima e
  //             da esquerda, guia §4), mais a faixa de contato logo abaixo de cada casco
  //   'cima'    (cenas vistas de cima: arena, desafio, trilha): a silhueta inteira deslocada 3 px à direita e 2 para baixo,
  //             em 1 tom, mais o contato sob os cascos
  //   'pasto'   (o pasto do Estábulo, spec §6): a lateral centrada sob o corpo e um pouco mais alta (ryPasto), porque a
  //             luz do pasto vem de cima e o cavalo pequeno do fundo precisa de chão
  var SOMBRA = { dxLateral: 2, ryLateral: 1.7, ryPasto: 2.4, rxFrac: 0.42, dxCima: 3, dyCima: 2 };
  function pixelsSombra(idx, w, h, ancora, chao, vista, espelho) {
    var L = luzApi(), S = L ? L.sombraDoChao(chao || '#cd683d') : { projetada: '#9e4539', contato: '#6e2727' };
    var out = [], foot = ancora.footY, b = ancora.bbox, x, y;
    if (vista === 'cima') {
      // espelho: o desenho vai ser virado (cena do desafio), então a sombra sai para a esquerda e volta à direita na tela
      var dxC = espelho ? -SOMBRA.dxCima : SOMBRA.dxCima;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (idx[y * w + x]) out.push({ x: x + dxC, y: y + SOMBRA.dyCima, cor: S.projetada, n: -1 });
    } else {
      var dxL = vista === 'pasto' ? 0 : SOMBRA.dxLateral, cx = b.x + b.w / 2 + (espelho ? -dxL : dxL), rx = Math.max(6, Math.round(b.w * SOMBRA.rxFrac)), ry = vista === 'pasto' ? SOMBRA.ryPasto : SOMBRA.ryLateral, cy = foot + 0.5;
      for (y = foot - 1; y <= foot + 2; y++) for (x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        var ex = (x - cx) / rx, ey = (y - cy) / ry;
        if (ex * ex + ey * ey <= 1 && x >= 0 && x < w + 4) out.push({ x: x, y: y, cor: S.projetada, n: -1 });
      }
    }
    // contato: logo abaixo de cada casco (pixel opaco na linha dos pés com o de baixo vazio), e 1 à direita
    for (x = 0; x < w; x++) {
      if (idx[foot * w + x] && !(foot + 1 < h && idx[(foot + 1) * w + x])) { out.push({ x: x, y: foot + 1, cor: S.contato, n: -2 }); out.push({ x: x + (espelho ? -1 : 1), y: foot + 1, cor: S.contato, n: -2 }); }
    }
    return out;
  }
  // o sprite da sombra de um quadro do molde, num chão e numa vista (cache próprio, fora dos moldes recoloridos).
  // em (opcional, cenas pintadas de chão variado, como a arena do desafio): { fn(x, y) -> hex do chão ou null, chave, x, y }
  // — cada pixel da sombra é o chão de verdade sob ele, 1 ou 2 degraus abaixo (Luz.degrau); (x, y) é o pixel de arte, no
  // espaço do ctx, do canto do sprite da sombra; chave identifica a cena e a posição (entra no cache)
  function sombraMolde(nome, estado, quadro, chao, vista, espelho, em) {
    var key = 'sombra|' + nome + '|' + estado + '|' + quadro + '|' + chao + '|' + vista + (espelho ? '|e' : '') +
      (em ? '|' + em.chave + '|' + em.x + '|' + em.y : ''), c = sombraCache.get(key);
    if (c) return c;
    var M = moldes[nome], idx = indicesMolde(M, estado, quadro), anc = ancoraMolde(M, estado, quadro), Lz = luzApi();
    var ps = pixelsSombra(idx, M.w, M.h, anc, chao, vista, espelho);
    // margem de 4 px em volta (o deslocamento da sombra sai do quadro do molde)
    c = makeCanvas(M.w + 8, M.h + 8);
    var g = c.getContext('2d');
    ps.forEach(function (p) {
      var cor = p.cor, sob = em && Lz ? em.fn(em.x + p.x + 4, em.y + p.y + 4) : null;
      if (sob) cor = Lz.degrau(naMestra(sob), p.n);
      g.fillStyle = cor; g.fillRect(p.x + 4, p.y + 4, 1, 1);
    });
    c.sombra = true;   // marca para os testes separarem a sombra do cavalo
    sombraCache.set(key, c);
    return c;
  }

  // a cor-base do piso da pista (a mesma do tile do surfaceTile, como o drawTrack o escolhe), para a sombra dos cavalos na
  // corrida: com a arte da região pronta, o piso no clima mostrado pela LUT; sem ela, o tile de sempre (molhado na chuva)
  function corDoPiso(surface, clima, regiao) {
    var a = (SURF[surface] || SURF.grama).a, RG = regiaoPronta(regiao);
    if (RG) { var c0 = corClima(lutClima(clima || 'sol'), naMestra(a)).toLowerCase(), sh = passoLeitura(surface, clima); return sh ? luzApi().degrau(c0, sh) : c0; }
    return corClima(null, naMestra(clima === 'chuva' ? shade(a, 0.22) : a)).toLowerCase();
  }
  // a cor mais comum na faixa de pixels [x0, x1] × [y, y1] de uma imagem (o chão sob os pés numa cena pintada; a faixa
  // pula as linhas de borda, como a beira bege do piso do estábulo); lida uma vez por imagem e posição (fora do laço)
  var chaoCache = {};
  function corDoChaoEm(img, x0, x1, y, y1) {
    if (y1 == null || y1 < y) y1 = y;
    if (!img || img.complete === false || img.naturalWidth === 0) return null;   // ainda carregando: nada no cache
    var key = (img.src || img.width + 'x' + img.height) + '|' + x0 + '|' + x1 + '|' + y + '|' + y1;
    if (chaoCache[key]) return chaoCache[key];
    var w = Math.max(1, x1 - x0 + 1), hh = y1 - y + 1, c = makeCanvas(w, hh), g = c.getContext('2d');
    g.drawImage(img, -x0, -y);
    var d = g.getImageData(0, 0, w, hh).data, cont = {}, melhor = '#cd683d', mc = 0;
    for (var i = 0; i < w * hh; i++) {
      if (d[i * 4 + 3] < 128) continue;
      var h = rgbToHex(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]).toLowerCase();
      cont[h] = (cont[h] || 0) + 1; if (cont[h] > mc) { mc = cont[h]; melhor = h; }
    }
    return (chaoCache[key] = naMestra(melhor).toLowerCase());
  }
  // o chão de uma imagem pintada, pixel a pixel: fn(x, y) -> '#rrggbb' (null fora dela, no transparente ou ainda carregando);
  // os pixels são lidos uma vez por imagem (para a sombra por pixel, opção chaoEm do drawHorse)
  var imgPxCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function chaoDaImagem(img) {
    if (!img || img.complete === false || img.naturalWidth === 0 || !imgPxCache) return null;
    var P = imgPxCache.get(img);
    if (!P) {
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, c = makeCanvas(w, h), g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      P = { w: w, h: h, d: g.getImageData(0, 0, w, h).data };
      imgPxCache.set(img, P);
    }
    return function (x, y) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= P.w || y >= P.h) return null;
      var i = (y * P.w + x) * 4;
      return P.d[i + 3] < 128 ? null : rgbToHex(P.d[i], P.d[i + 1], P.d[i + 2]).toLowerCase();
    };
  }
  // uma imagem de figura (treinador) na tinta ambiente de uma cena (Luz.CONDICOES[cena]), pré-assada uma vez por imagem
  // e cena; sem cena conhecida ou ainda carregando, a própria imagem
  var naCenaCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function imagemNaCena(img, cena) {
    var Lz = luzApi();
    if (!img || !cena || !Lz || !Lz.CONDICOES || !Lz.CONDICOES[cena] || !naCenaCache || img.complete === false || img.naturalWidth === 0) return img;
    var m = naCenaCache.get(img);
    if (!m) { m = {}; naCenaCache.set(img, m); }
    return m[cena] || (m[cena] = remapeia(img, lutFigura('cena|' + cena)));
  }
  // tufos do próprio chão da cena na frente da linha dos cascos (Regra 7: palha no estábulo, grama ou cascalho na arena):
  // fios de 1 px de largura e 1 a 3 de altura em ~1/3 das colunas entre cx − larg/2 e cx + larg/2 (pixels de arte), com a
  // base na linha y (a de baixo dos cascos), nas cores da rampa do chão (o chão e 1 degrau acima e abaixo). O padrão sai
  // de semente (a cena), sem Math.random; cobre a última linha do casco (some o brilho dela) só onde há fio.
  // tapete (palha): antes dos fios, uma linha do próprio chão na linha y inteira (o casco afunda nela: some a última
  // linha dele, com o brilho), com as pontas recortadas
  function drawTufosFrente(ctx, cx, y, larg, chao, k, semente, tapete) {
    var Lz = luzApi(), cores = Lz ? [Lz.degrau(chao, 1), chao, Lz.degrau(chao, -1)] : [light(chao, 0.2), chao, shade(chao, 0.3)];
    var x0 = Math.round(cx - larg / 2), sd = (semente | 0) * 7 + 3, dens = tapete ? 0.55 : 0.36;
    if (tapete) {
      ctx.fillStyle = chao;
      var a = Math.round(hash2(sd, 47) * 3), b = Math.round(hash2(sd, 53) * 3);
      ctx.fillRect((x0 + a) * k, y * k, (larg - a - b) * k, k);
    }
    for (var x = 0; x < larg; x++) {
      var h = hash2(x + sd, 31);
      if (h > dens) continue;
      var alt = 1 + Math.floor(hash2(x + sd, 37) * 3), lean = hash2(x + sd, 41) < 0.5 ? 0 : (hash2(x + sd, 43) < 0.5 ? -1 : 1);
      for (var dy = 0; dy < alt; dy++) {
        ctx.fillStyle = cores[dy === alt - 1 ? 0 : (dy === 0 ? 2 : 1)];
        ctx.fillRect((x0 + x + (dy === alt - 1 ? lean : 0)) * k, (y + 1 - dy - 1) * k, k, k);
      }
    }
  }
  // sombra dos pés de um personagem que não é molde (treinador, objeto): elipse de 2 tons da rampa do chão, 2 px de arte
  // para a direita, com os pés em (cx, y) e a largura larg (pixels de arte; k = escala)
  function drawSombraPes(ctx, cx, y, larg, chao, k) {
    var Lz = luzApi(), S = Lz ? Lz.sombraDoChao(chao) : { projetada: '#9e4539', contato: '#6e2727' }, rx = larg / 2;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
      var e = (dx / rx) * (dx / rx) + (dy / 1.4) * (dy / 1.4);
      if (e > 1) continue;
      ctx.fillStyle = e < 0.3 ? S.contato : S.projetada;
      ctx.fillRect((Math.round(cx) + 2 + dx) * k, (y + dy) * k, k, k);
    }
  }

  // ---------------------------------------------------------------- idle dos moldes (animação ambiente, etapa 2)
  // O cavalo parado vivo (spec 2026-11-23-animacao-ambiente §3; igual à amostra, prototype/src/ambiente.js, CavaloIdle):
  // a cada quadro monta-se um mapa de papéis novo a partir do molde — respiração (a barriga desce 1 px), piscar (o olho
  // da âncora), cauda (abana; a ponta vai com o vento), orelha (gira 1 px), aceno e sacudir da cabeça, crina do
  // pescoço no vento — e ele é pintado pelo mesmo pipeline do molde (4 tons, marcas, jóquei, LUT, contraluz) só quando
  // muda. Gestos do PixelLab (comer e cavar no retrato, cavar com jóquei no parado), raros: um a cada 15–30 s.
  // Sorteios só da RNG cosmética do cavalo (mulberry32 da semente), nunca da seed das regras; nada de Math.random.
  // Liga com opts.anima (true: os gestos de código; 'cena': também os do PixelLab, para os cavalos grandes das cenas).
  function rngCosmetica(semente) {
    var a = semente >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // o vento cosmético das cenas (o mesmo da amostra, na versão "mais movimento", a escolhida)
  function ventoCena(t) {
    var base = 0.42 + 0.12 * Math.sin(t * 0.13 + 0.4);
    var r1 = Math.pow(Math.max(0, Math.sin(t * 0.31 + 1.3)), 8) * 0.55, r2 = Math.pow(Math.max(0, Math.sin(t * 0.83 + 0.2)), 10) * 0.25;
    var forte = Math.pow(Math.max(0, Math.sin(t * 0.42 + 2.2)), 10) * 0.8;
    return Math.min(1, base * 1.05 + r1 * 1.2 + r2 * 1.2 + forte);
  }
  var IDLE_EVENTOS = { piscar: 0.22, cauda: 0.9, orelha: 0.7, cabeca: 1.3, sacode: 0.75 };
  var IDLE_GESTO_QPS = 6;   // os quadros do PixelLab, na base comum de 6/12 q/s
  // Vistas de frente e de costas (a cena de desafio nova, frente 2): as âncoras trazem as peças explícitas — olho [x, y…],
  // orelhas e crina [x0, y0, x1, y1), respira [x0, x1, y] (a linha de cima do corpo sobe 1 px), cauda [x0, y0, x1, y1)
  // nas costas — e os gestos daquele estado (IDLE_GESTOS_ESTADO). De lado, as peças saem da busca de perfil.
  var IDLE_GESTOS_ESTADO = {
    frente: ['respira', 'piscar', 'orelha', 'crina'],
    costas: ['respira', 'cauda', 'orelha', 'crina']
  };
  function IdleMolde(M, estado, semente, gestos) {
    var idx = M[estado], a = M.ancoras[estado];
    this.M = M; this.estado = estado; this.idx = idx; this.w = M.w; this.h = M.h; this.anc = a;
    var lista = IDLE_GESTOS_ESTADO[estado];
    this.pode = function (g) { return !lista || lista.indexOf(g) >= 0; };
    this.rng = rngCosmetica(semente);
    this.respira = 3.2 + this.rng() * 1.2; this.faseR = this.rng() * 6;
    this.eventos = []; this.proximo = 1 + this.rng() * 3;
    this.gestos = gestos || null; this.proxGesto = 6 + this.rng() * 12; this.gesto = null;
    this.mapa = new Uint8Array(idx.length);
    this.pecas();
  }
  IdleMolde.prototype.em = function (x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.idx[y * this.w + x]; };
  IdleMolde.prototype.pecas = function () {
    if (Array.isArray(this.anc.respira)) return this.pecasExplicitas();
    var I = this.idx, a = this.anc, W = this.w, nx = a.nose[0], ny = a.nose[1], rx = a.rear[0], ry = a.rear[1], x, y, v;
    var topo = this.h; for (y = 0; y < this.h && topo === this.h; y++) for (x = nx - 12; x <= nx; x++) if (this.em(x, y)) { topo = y; break; }
    this.orelhas = [];
    for (y = topo; y <= topo + 2; y++) for (x = nx - 12; x <= nx + 1; x++) { v = this.em(x, y); if (v) this.orelhas.push(x, y, v); }
    this.olho = (a.olho || []).slice();
    this.olhoBaixo = 0; for (var k = 1; k < this.olho.length; k += 2) this.olhoBaixo = Math.max(this.olhoBaixo, this.olho[k]);
    var cauda = new Uint8Array(W * this.h), c0 = this.h, c1 = 0;
    for (y = ry - 10; y < this.h; y++) for (x = 0; x <= rx + 7; x++) { v = this.em(x, y); if (v === 4 || v === 5) cauda[y * W + x] = 1; }
    for (y = ry - 10; y < this.h; y++) for (x = 0; x <= rx + 7; x++)
      if (this.em(x, y) === 6 && (cauda[y * W + x - 1] || cauda[y * W + x + 1] || cauda[(y - 1) * W + x] || cauda[(y + 1) * W + x])) cauda[y * W + x] = 1;
    for (y = ry - 10; y < this.h; y++) for (x = 0; x <= rx + 8; x++) {
      if (this.em(x, y) !== 1) continue;
      var toca = false, corpo = false;
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue; var q = this.em(x + ox, y + oy);
        if (cauda[(y + oy) * W + x + ox]) toca = true; else if (q >= 2 && q !== 4 && q !== 5) corpo = true;
      }
      if (toca && !corpo) cauda[y * W + x] = 2;
    }
    this.cauda = [];
    for (y = 0; y < this.h; y++) for (x = 0; x < W; x++) if (cauda[y * W + x]) { this.cauda.push(x, y, I[y * W + x]); c0 = Math.min(c0, y); c1 = Math.max(c1, y); }
    this.caudaY0 = c0; this.caudaY1 = c1;
    this.barriga = [];
    for (x = rx + 8; x <= nx - 16; x++) {
      for (y = a.footY - 6; y > ry; y--) {
        if (this.em(x, y) && !this.em(x, y + 1) && !this.em(x, y + 2) && !this.em(x, y + 3)) { this.barriga.push(x, y); break; }
        if (this.em(x, y) && this.em(x, y + 1)) break;
      }
    }
    this.cabeca = { x0: nx - 15, y1: ny + 5 };
    this.crina = [];
    for (x = rx + 20; x <= nx - 6; x++) for (y = 0; y < ny + 4; y++) {
      v = this.em(x, y); if (!v) continue;
      if (v === 1 && (this.em(x, y + 1) === 4 || this.em(x, y + 1) === 5)) this.crina.push(x, y);
      break;
    }
  };
  // as peças das âncoras explícitas (frente e costas)
  IdleMolde.prototype.pecasExplicitas = function () {
    var a = this.anc, W = this.w, H = this.h, I = this.idx, self = this, x, y, v;
    function caixa(c, fn) { if (!Array.isArray(c)) return; for (var yy = Math.max(0, c[1]); yy < Math.min(H, c[3]); yy++) for (var xx = Math.max(0, c[0]); xx < Math.min(W, c[2]); xx++) fn(xx, yy); }
    this.orelhas = [];
    caixa(a.orelhas, function (xx, yy) { v = self.em(xx, yy); if (v) self.orelhas.push(xx, yy, v); });
    this.olho = (a.olho || []).slice();
    this.olhoBaixo = 0; for (var k = 1; k < this.olho.length; k += 2) this.olhoBaixo = Math.max(this.olhoBaixo, this.olho[k]);
    // cauda (costas): o contorno, a crina e o detalhe da caixa (nos moldes a cauda pode ser 4, 5 ou 6)
    this.cauda = []; var c0 = H, c1 = 0;
    caixa(a.cauda, function (xx, yy) { v = I[yy * W + xx]; if (v === 1 || v === 4 || v === 5 || v === 6) { self.cauda.push(xx, yy, v); c0 = Math.min(c0, yy); c1 = Math.max(c1, yy); } });
    this.caudaY0 = c0; this.caudaY1 = c1;
    // respiração: em cada coluna da linha, o topo do corpo (até a linha y) sobe 1 px
    this.respiraCols = [];
    var R = a.respira;
    for (x = R[0]; x < R[1]; x++) for (y = 0; y <= R[2]; y++) if (this.em(x, y)) { this.respiraCols.push(x, y); break; }
    this.barriga = [];
    // crina: a borda de cima de cada coluna da caixa
    this.crina = [];
    if (Array.isArray(a.crina)) for (x = a.crina[0]; x < a.crina[2]; x++) for (y = a.crina[1]; y < a.crina[3]; y++) if (this.em(x, y)) { this.crina.push(x, y); break; }
    this.cabeca = null;
  };
  IdleMolde.prototype.dispara = function (nome, t) { this.eventos.push({ nome: nome, t0: t, lado: this.rng() < 0.5 ? -1 : 1, forte: (0.6 + this.rng() * 0.4) * 1.3 }); };
  // a agenda da versão "mais movimento" (a escolhida): um gesto a cada 1–3,5 s, às vezes dois juntos; os do PixelLab
  // (quando há) a cada 15–30 s, um de cada vez, e os de código esperam o fim dele
  IdleMolde.prototype.agenda = function (t) {
    if (this.gesto && t >= this.gesto.t0 + this.gesto.q.length / IDLE_GESTO_QPS) { this.gesto = null; this.proximo = t + 0.8; }
    if (this.gestos && !this.gesto && t >= this.proxGesto) {
      var nomes = Object.keys(this.gestos);
      if (nomes.length) this.gesto = { nome: nomes[Math.floor(this.rng() * nomes.length)], t0: t };
      if (this.gesto) this.gesto.q = this.gestos[this.gesto.nome];
      this.proxGesto = t + 15 + this.rng() * 15;
    }
    if (this.gesto || t < this.proximo) return;
    var r = this.rng(), nome = r < 0.26 ? 'piscar' : r < 0.5 ? 'cauda' : r < 0.66 ? 'orelha' : r < 0.84 ? 'cabeca' : 'sacode';
    if (nome === 'piscar' && !this.olho.length) nome = 'orelha';   // sem olho na âncora, sem piscar
    if (this.pode(nome)) this.dispara(nome, t);
    if (nome === 'piscar' && this.rng() < 0.3) this.dispara('piscar', t + 0.32);
    this.proximo = t + 1 + this.rng() * 2.5;
    if (nome !== 'cauda' && this.rng() < 0.35 && this.pode('cauda')) this.dispara('cauda', t + 0.2 + this.rng() * 0.4);
  };
  // o mapa do quadro t e a chave do que mudou (a pintura só refaz quando a chave muda)
  IdleMolde.prototype.monta = function (t) {
    var m = this.mapa, I = this.idx, W = this.w, k, x, y;
    if (this.gesto) {
      var q = Math.min(this.gesto.q.length - 1, Math.floor((t - this.gesto.t0) * IDLE_GESTO_QPS)), Q = this.gesto.q[q];
      if (Q && Q.length === m.length) { m.set(Q); return 'g' + this.gesto.nome + q; }
      this.gesto = null;   // quadro que não chegou: o gesto acaba e volta ao idle
    }
    m.set(I);
    var chave = '';
    var fr = mod(t + this.faseR, this.respira) / this.respira, inspira = fr > 0.1 && fr < 0.55;
    if (inspira) for (k = 0; k < this.barriga.length; k += 2) { x = this.barriga[k]; y = this.barriga[k + 1]; m[(y + 1) * W + x] = 1; m[y * W + x] = 3; }
    if (inspira && this.respiraCols) for (k = 0; k < this.respiraCols.length; k += 2) {   // frente e costas: o topo sobe 1 px
      x = this.respiraCols[k]; y = this.respiraCols[k + 1];
      if (y > 0) { m[(y - 1) * W + x] = I[y * W + x]; m[y * W + x] = I[(y + 1) * W + x] || I[y * W + x]; }
    }
    chave += inspira ? 'r' : '-';
    var cauda = 0, orelha = 0, olho = 0, cabeca = 0;
    for (k = this.eventos.length - 1; k >= 0; k--) {
      var e = this.eventos[k], u = (t - e.t0) / IDLE_EVENTOS[e.nome];
      if (u < 0) continue;
      if (u >= 1) { this.eventos.splice(k, 1); continue; }
      if (e.nome === 'piscar') olho = u < 0.25 || u > 0.75 ? 1 : 2;
      else if (e.nome === 'cauda') cauda = Math.round(e.lado * e.forte * 3 * Math.sin(u * Math.PI * 2) * (1 - u * 0.4));
      else if (e.nome === 'orelha') orelha = u < 0.75 ? 1 : 0;
      else if (e.nome === 'cabeca') cabeca = u < 0.15 || u > 0.85 ? 0 : u < 0.3 || u > 0.7 ? 1 : 2;
      else if (e.nome === 'sacode') { cabeca = Math.floor(u * 6) % 2; orelha = u > 0.2 && u < 0.8 ? 1 : orelha; }
    }
    var vc = this.pode('cauda') ? Math.round(Math.max(0, ventoCena(t) - 0.55) * 2.2 * Math.max(0, Math.sin(t * 3.1 + this.faseR))) : 0;
    var dc = cauda || -vc;
    if (dc) {
      for (k = 0; k < this.cauda.length; k += 3) { x = this.cauda[k]; y = this.cauda[k + 1]; if (m[y * W + x] === this.cauda[k + 2]) m[y * W + x] = 0; }
      var span = Math.max(1, this.caudaY1 - this.caudaY0);
      for (k = 0; k < this.cauda.length; k += 3) {
        x = this.cauda[k]; y = this.cauda[k + 1];
        var u2 = (y - this.caudaY0) / span, dx = Math.round(dc * Math.pow(u2, 1.4)), dy = Math.abs(dc) >= 2 && u2 > 0.8 ? -1 : 0, nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < W && ny >= 0 && ny < this.h) m[ny * W + nx] = this.cauda[k + 2];
      }
    }
    chave += 'c' + dc;
    if (cabeca && this.cabeca) {
      var cb = this.cabeca;
      for (y = cb.y1; y >= 0; y--) for (x = cb.x0; x < W; x++) {
        var dy2 = x < cb.x0 + 3 ? Math.min(1, cabeca) : cabeca, sy = y - dy2;
        m[y * W + x] = sy >= 0 ? (I[sy * W + x] || (y > cb.y1 - dy2 ? m[y * W + x] : 0)) : 0;
      }
      chave += 'h' + cabeca;
    }
    if (orelha) {
      var o = this.orelhas, yTop = o[1];
      for (k = 0; k < o.length; k += 3) if (o[k + 1] <= yTop + 1) m[(o[k + 1] + cabeca) * W + o[k]] = 0;
      for (k = 0; k < o.length; k += 3) if (o[k + 1] <= yTop + 1) { var xx = o[k] - 1; if (xx >= 0) m[(o[k + 1] + cabeca) * W + xx] = o[k + 2]; }
      chave += 'o';
    }
    if (olho) {
      for (k = 0; k < this.olho.length; k += 2) {
        x = this.olho[k]; y = this.olho[k + 1];
        if (olho === 2 ? y < this.olhoBaixo : y < this.olhoBaixo - 1) m[(y + (cabeca || 0)) * W + x] = 3;
      }
      chave += 'p' + olho;
    }
    // crina do pescoço no vento: 5 fases que se repetem (a chave fica num conjunto pequeno)
    if (this.pode('crina') && ventoCena(t) > 0.5) {
      var fq = Math.floor(t * 6) % 5;
      for (k = 0; k < this.crina.length; k += 2) {
        x = this.crina[k]; y = this.crina[k + 1] + (this.cabeca && x >= this.cabeca.x0 ? cabeca : 0);
        if (Math.sin(x * 0.9 + fq * DOIS_PI / 5) > 0.55 && y > 0 && !m[(y - 1) * W + x]) { m[(y - 1) * W + x] = 1; m[y * W + x] = 4; }
      }
      chave += 'v' + fq;
    }
    return chave;
  };
  // só a chave do quadro t, sem montar o mapa (a mesma do monta; o moldes-test confere): quem já tem o quadro pintado
  // dessa chave não precisa montar nada. Tira da lista os eventos que acabaram, como o monta.
  IdleMolde.prototype.chave = function (t) {
    if (this.gesto) {
      var q = Math.min(this.gesto.q.length - 1, Math.floor((t - this.gesto.t0) * IDLE_GESTO_QPS)), Q = this.gesto.q[q];
      if (Q && Q.length === this.mapa.length) return 'g' + this.gesto.nome + q;
      return null;   // o gesto acaba no monta
    }
    var fr = mod(t + this.faseR, this.respira) / this.respira, chave = fr > 0.1 && fr < 0.55 ? 'r' : '-', k;
    var cauda = 0, orelha = 0, olho = 0, cabeca = 0;
    for (k = this.eventos.length - 1; k >= 0; k--) {
      var e = this.eventos[k], u = (t - e.t0) / IDLE_EVENTOS[e.nome];
      if (u < 0) continue;
      if (u >= 1) { this.eventos.splice(k, 1); continue; }
      if (e.nome === 'piscar') olho = u < 0.25 || u > 0.75 ? 1 : 2;
      else if (e.nome === 'cauda') cauda = Math.round(e.lado * e.forte * 3 * Math.sin(u * Math.PI * 2) * (1 - u * 0.4));
      else if (e.nome === 'orelha') orelha = u < 0.75 ? 1 : 0;
      else if (e.nome === 'cabeca') cabeca = u < 0.15 || u > 0.85 ? 0 : u < 0.3 || u > 0.7 ? 1 : 2;
      else if (e.nome === 'sacode') { cabeca = Math.floor(u * 6) % 2; orelha = u > 0.2 && u < 0.8 ? 1 : orelha; }
    }
    var vc = this.pode('cauda') ? Math.round(Math.max(0, ventoCena(t) - 0.55) * 2.2 * Math.max(0, Math.sin(t * 3.1 + this.faseR))) : 0;
    chave += 'c' + (cauda || -vc);
    if (cabeca && this.cabeca) chave += 'h' + cabeca;
    if (orelha) chave += 'o';
    if (olho) chave += 'p' + olho;
    if (this.pode('crina') && ventoCena(t) > 0.5) chave += 'v' + Math.floor(t * 6) % 5;
    return chave;
  };
  var DOIS_PI = Math.PI * 2;
  // um animador por cavalo e estado (a semente das marcas, a pose e o molde); quem some da tela sai no limpar do cache
  var idleRegistro = new Map(), IDLE_REGISTRO_MAX = 16;
  var ccCena = new WeakMap();   // opções da cena -> chave das cores (moldeIdle)
  function moldeIdle(nome, estado, o) {
    var M = moldes[nome], sem = (o.semente >>> 0) || 0, k = nome + '|' + estado + '|' + sem + '|' + (o.anima === 'cena' ? 'c' : '');
    var r = idleRegistro.get(k);
    if (!r) {
      var gestos = null;
      if (o.anima === 'cena' && M.gestos) {
        gestos = {};
        // só o gesto com todos os quadros decodificados (a lista pode ter furo enquanto decodifica ou se um quadro falhou)
        (estado === 'retrato' ? ['comer', 'cavar'] : ['cavarJ']).forEach(function (g) {
          var q = M.gestos[g];
          if (q && q.length && q.every(function (x) { return x && x.length === M.w * M.h; })) gestos[g] = q;
        });
        if (!Object.keys(gestos).length) gestos = null;
      }
      // pintados: os quadros do idle já pintados (a respiração e as orelhas voltam aos mesmos estados; repintar custava
      // ~1 ms a cada troca na cena do desafio)
      r = { anim: new IdleMolde(M, estado, sem * 2654435761 + estado.length, gestos), chave: '', canvas: null, pintados: new Map() };
      // os menus não limpam mais este registro a cada troca de tela (só a corrida limpa): sai o animador usado há mais
      // tempo, um por vez (cada um guarda até 96 quadros pintados; 16 animadores ≈ 10 MB no pior caso — a largada tem 8)
      while (idleRegistro.size >= IDLE_REGISTRO_MAX) idleRegistro.delete(idleRegistro.keys().next().value);
      idleRegistro.set(k, r);
    } else if (idleRegistro.size > 1) { idleRegistro.delete(k); idleRegistro.set(k, r); }   // usado agora: vai para o fim da fila
    var t = Number(o.t) || 0;
    var oP = o;
    // a cena guarda as mesmas opções do cavalo (só o t muda): a chave das cores sai uma vez por objeto de opções
    var cc = o.anima === 'cena' ? ccCena.get(o) : null, vista = estado === 'frente' || estado === 'costas';
    if (cc == null) { cc = '#' + chaveCores(o); if (o.anima === 'cena') ccCena.set(o, cc); }
    // pelagem híbrida: o dado do estado (as juntas não mudam no idle; o mapa do corpo cobre 1 px em volta do desenho)
    var pdIdle = function () { return vista ? dadosVista(nome, M, estado, visuaisVista(oP, nome)) : dadosPelagem(nome, M, estado, 0, visuaisMolde(oP)); };
    if (o.anima === 'cena' && !r.aquecido) {
      // as cenas (poucos cavalos): os estados dos próximos segundos pintados adiantado, por um animador à parte com a
      // mesma semente (os eventos saem da RNG cosmética e do t: os mesmos do animador de verdade) — sem isso, o 1º ciclo
      // pintava um estado novo a cada troca (~0,5 ms cada). No navegador vão em fatias de até 4 estados por tarefa, depois
      // do 1º desenho (pintar os ~20 a 60 de uma vez, dentro do 1º desenho da cena, segurava a troca de tela: fluidez,
      // 2026-11-25); o quadro de agora é pintado na hora, como sempre. Sem temporizador (testes no Node), tudo de uma vez.
      r.aquecido = true;
      var aq = new IdleMolde(M, estado, sem * 2654435761 + estado.length, null), fim = t + aq.respira + 0.5, ta = t;
      var fatia = function (max) {
        for (var n = 0; ta < fim && r.pintados.size < 64 && n < max; ta += 1 / 14) {
          aq.agenda(ta);
          var ka = aq.monta(ta) + cc;
          if (!r.pintados.has(ka)) { r.pintados.set(ka, pintaMolde(M, aq.mapa, M.ancoras[estado], oP, vista, pdIdle())); n++; }
        }
        return ta < fim && r.pintados.size < 64;
      };
      if (typeof window !== 'undefined' && typeof window.setTimeout === 'function' && typeof document !== 'undefined') {
        var passo = function () { if (idleRegistro.get(k) === r && moldes && moldes[nome] === M && fatia(4)) window.setTimeout(passo, 0); };
        window.setTimeout(passo, 30);
      } else fatia(Infinity);
    }
    r.anim.agenda(t);
    // a chave primeiro (barata); o mapa só é montado para um quadro que ainda não foi pintado
    var ch = r.anim.chave(t), chave = ch == null ? null : ch + cc;
    if (chave === r.chave && r.canvas) return r.canvas;
    var pronto = chave != null ? r.pintados.get(chave) : null;
    if (!pronto) chave = r.anim.monta(t) + cc;
    if (chave !== r.chave || !r.canvas) {
      r.chave = chave; r.canvas = pronto || r.pintados.get(chave);
      if (!r.canvas) {
        r.canvas = pintaMolde(M, r.anim.mapa, M.ancoras[estado], oP, vista, pdIdle());
        if (r.pintados.size >= 96) r.pintados.delete(r.pintados.keys().next().value);   // sai o mais antigo
        r.pintados.set(chave, r.canvas);
      }
    }
    return r.canvas;
  }

  function drawHorseMolde(ctx, x, y, o, estado) {
    var k = Math.max(1, Math.round(o.scale || 1));
    var nome = chaveMolde(o.element, o.porte), M = moldes[nome];
    var quadro = ciclico(estado) ? quadroDe(M, estado, o.frame) : 0;
    x = Math.round(x); y = Math.round(y);
    var L = layoutMolde(nome, estado, x, y, k, o.quadro);
    crisp(ctx);
    if (o.shadow !== false) {   // sombra opaca na rampa do chão (o.chao, o.vista; padrão: terra da pista, lateral)
      var em = typeof o.chaoEm === 'function' ? { fn: o.chaoEm, chave: String(o.chaoChave || ''), x: Math.round(L.ox / L.S) - 4, y: Math.round(L.oy / L.S) - 4 } : null;
      var som = sombraMolde(nome, estado, quadro, (o.chao || '#cd683d').toLowerCase(), o.vista === 'cima' || o.vista === 'pasto' ? o.vista : 'lateral', !!o.espelhado, em);
      ctx.drawImage(som, L.ox - 4 * L.S, L.oy - 4 * L.S, som.width * L.S, som.height * L.S);
    }
    // parado vivo (o.anima): o mapa montado pelo idle; fora isso (e no movimento reduzido), o quadro do molde
    var vivo = o.anima && !o.reduzido && (estado === 'parado' || estado === 'retrato' || estado === 'frente' || estado === 'costas');
    var img = vivo ? moldeIdle(nome, estado, o) : moldeRecolorido(nome, estado, quadro, o);
    // o.troca(img, porte): outro quadro do mesmo tamanho no lugar deste (o pasto: a cabeça baixa, Pasto.pasta), ou null
    if (o.troca) img = o.troca(img, porteDe(o.porte)) || img;
    ctx.drawImage(img, L.ox, L.oy, M.w * L.S, M.h * L.S);
  }

  // o quadro do idle vivo que o drawHorse desenharia agora (o canvas guardado; o mesmo objeto enquanto o idle não muda),
  // ou null se o cavalo não estiver vivo: quem guarda o cavalo desenhado (a cena do desafio) só redesenha quando ele troca
  function quadroIdle(opts) {
    opts = opts || {};
    var estado = moldsOk ? estadoMolde(opts) : null;
    if (!estado || !opts.anima || opts.reduzido || !(estado === 'parado' || estado === 'retrato' || estado === 'frente' || estado === 'costas')) return null;
    return moldeIdle(chaveMolde(opts.element, opts.porte), estado, opts);
  }

  function drawHorse(ctx, x, y, opts) {
    opts = opts || {};
    var estado = moldsOk ? estadoMolde(opts) : null;
    if (estado) drawHorseMolde(ctx, x, y, opts, estado);
    else drawHorseCodigo(ctx, x, y, opts);
    if (opts.raridade != null) {   // depois do cavalo; Comum não tem efeito (e nem calcula a caixa)
      var R = infoRaridade(opts);
      if (R) desenhaRaridade(ctx, horseBox(x, y, opts), opts, R);
    }
  }

  // Silhueta do cavalo (com jóquei) tingida de uma cor, para o contorno de skill da corrida: o desenho
  // normal (molde ou código, sem sombra) vai para um canvas pequeno, é tingido com 'source-in' e fica no
  // cache por molde|estado|quadro|escala|cor (molde = a chave do molde, com o porte). O quadro é o que
  // drawHorse desenha de fato: com molde, o do molde (quadroGalope: 9 quadros no ciclo dos 6 do código; parado
  // e retrato = 0); sem molde, o do código
  // (e a pose parada). Desenha 4 cópias deslocadas 1 px de arte (= k px) para cima/baixo/esquerda/direita;
  // chamar ANTES de drawHorse para o contorno ficar atrás. Cache LRU com teto em bytes (8 MB), limpo junto
  // com o dos moldes (limparCacheMoldes, ao trocar de tela).
  var silCache = new LruCanvasCache(16 * 1024 * 1024);   // lote 96: 3× maior por entrada
  function drawHorseSilhouette(ctx, x, y, opts, cor, alpha) {
    opts = opts || {};
    var k = Math.max(1, Math.round(opts.scale || 1));
    var estado = moldsOk ? estadoMolde(opts) : null, key;
    if (estado) {
      var nome = chaveMolde(opts.element, opts.porte);
      key = 'm|' + nome + '|' + estado + '|' + (ciclico(estado) ? quadroDe(moldes[nome], estado, opts.frame) : 0);
    } else {
      key = 'c|' + opts.element + '|' + mod(Math.floor(opts.frame || 0), GALLOP.length) + '|' + (opts.idle ? 1 : 0);
    }
    key += '|' + k + '|' + cor;
    var hit = silCache.get(key);
    if (!hit) {
      var b0 = horseBox(0, 0, opts), pad = 2 * k;
      var c = document.createElement('canvas');
      c.width = Math.max(1, b0.w + 2 * pad); c.height = Math.max(1, b0.h + 2 * pad);
      var cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false;
      var o2 = {};
      for (var q in opts) if (Object.prototype.hasOwnProperty.call(opts, q)) o2[q] = opts[q];
      o2.shadow = false;
      o2.raridade = null;   // faíscas, brilho e rastro mudam com o tempo e não fazem parte da silhueta
      drawHorse(cx, pad - b0.x, pad - b0.y, o2);
      cx.globalCompositeOperation = 'source-in';
      cx.fillStyle = cor;
      cx.fillRect(0, 0, c.width, c.height);
      // width/height: o LruCanvasCache conta os bytes da entrada por eles
      hit = { c: c, dx: b0.x - pad, dy: b0.y - pad, width: c.width, height: c.height };
      silCache.set(key, hit);
    }
    var prev = ctx.globalAlpha, bx = Math.round(x) + hit.dx, by = Math.round(y) + hit.dy;
    ctx.globalAlpha = prev * Math.max(0, Math.min(1, alpha == null ? 1 : alpha));
    crisp(ctx);
    ctx.drawImage(hit.c, bx - k, by);
    ctx.drawImage(hit.c, bx + k, by);
    ctx.drawImage(hit.c, bx, by - k);
    ctx.drawImage(hit.c, bx, by + k);
    ctx.globalAlpha = prev;
  }

  // Caixa (px) do que drawHorse(ctx, x, y, opts) desenha: com molde, o bbox do estado (união dos quadros do
  // galope) na posição do layout, inclusive a parte cortada pelo topo de um quadro; sem molde, o sprite 40×32.
  function horseBox(x, y, opts) {
    opts = opts || {};
    var k = Math.max(1, Math.round(opts.scale || 1));
    x = Math.round(x); y = Math.round(y);
    var estado = moldsOk ? estadoMolde(opts) : null;
    if (!estado) return { x: x, y: y, w: HORSE_W * k, h: HORSE_H * k };
    var nome = chaveMolde(opts.element, opts.porte), ref = moldes[nome].estados[estado];
    var L = layoutMolde(nome, estado, x, y, k, opts.quadro);
    return { x: L.ox + ref.esq * L.S, y: L.topo, w: (ref.dir - ref.esq) * L.S, h: L.pe - L.topo };
  }

  // ===================================================================
  // RARIDADE VISÍVEL (spec 2026-11-12-cavalos-marcas §5)
  // ===================================================================
  // drawRaridade(ctx, caixa, o): efeitos na cor da raridade (GameData.RARITIES[o.raridade].color) por cima do
  // cavalo; caixa = horseBox(x, y, o) (o drawHorse chama sozinho quando as opções trazem `raridade`). 1 px de
  // arte = u: com molde, a escala do molde (S = caixa.w ÷ colunas do bbox do estado, o inverso do horseBox);
  // sem molde, a escala k do sprite por código.
  //   • brilho da crina (Marcas.BRILHO; só com molde): a máscara dos papéis 4 e 5 do quadro, recortada na
  //     crina e pintada numa cor da raridade que SE AJUSTA À CRINA (corBrilho; brilhoCache, uma por
  //     molde|estado|quadro|cor). Uma fatia de 3 colunas (alfa BRILHO[raridade]: a mistura de 25/30/45 % dessa cor),
  //     com 1 coluna a meio alfa de cada lado, atravessa a crina da cabeça para a cauda a cada BRILHO_CICLO (1,2 s);
  //     fatia sem crina não desenha. Com o.reduzido, a fatia fica parada na coluna com mais crina da metade da
  //     cabeça (a crina do pescoço, não a cauda).
  //     A cor (corBrilho, parte 2b, 2026-11-13): o brilho é um reflexo claro, então fica a cor da raridade
  //     CLAREADA (light) em RARIDADE_CLARO (35 %) sempre que ela muda a luminância relativa (WCAG) da crina
  //     (corCrina: palette.mane, o papel 4), misturada no alfa de pico, em pelo menos BRILHO_CONTRASTE (0,05). Só
  //     quando não muda, vale a clareada ou a escurecida (shade), a de maior diferença; se nenhuma das duas chega a
  //     0,05, as duas vão mais longe (BRILHO_PASSOS, até 65 %) e fica a primeira que chega (no último passo, a de maior
  //     diferença). A cor pura some numa crina do mesmo tom (o verde do Mágico na crina verde da Grama) e a clareada,
  //     numa crina de luminância parecida (o Mágico na crina laranja do Tição: 0,005, onde fica a escurecida); o matiz
  //     fica o da raridade. Só cores, sem sorteio.
  //   • faíscas: Marcas.faiscas(o.semente, Marcas.N_FAISCAS[raridade]) (0/0/3/5/5), na caixa com margem de
  //     FAISCA_MARGEM px de arte (com o.quadro, presas na altura do quadro), no grid de arte da caixa. Cruz de
  //     1 px de arte (barra 3u × u + barra u × 3u, mesmo centro) que pisca (alfa 0,15 … 1) pelo tempo o.t e pela
  //     fase da faísca, num ciclo de FAISCA_CICLO s. Com o.reduzido, alfa fixo.
  //   • rastro (o.rastro, só Mítico, só no galope, nunca com o.reduzido): 3 faixas de 1 px de arte que acabam
  //     na âncora traseira do estado (sem molde, ANCHORS.rear) e somem para trás em 3 trechos; comprimento =
  //     a passada (RASTRO_PASSO da largura da caixa), tremulando com o tempo; cor = a da raridade clareada. As
  //     faíscas ficam na cor pura da raridade.
  // Ordem: rastro, brilho, faíscas. Comum (ou raridade fora de GameData.RARITIES) não desenha nada; nada de
  // Math.random; o globalAlpha volta ao que era. Sem o marcas.js ou o GameData (o wiki só embute o
  // sprites.js), não desenha nada.
  var BRILHO_CICLO = 1.2;
  var RARIDADE_CLARO = 0.35;   // quanto a cor da raridade é clareada (light) no rastro e no 1º passo do brilho da crina
  var BRILHO_PASSOS = [RARIDADE_CLARO, 0.45, 0.55, 0.65];   // clareada ou escurecida no brilho, da mais fiel à mais forte
  var BRILHO_CONTRASTE = 0.05;   // diferença de luminância relativa mínima entre a crina e a crina com o brilho no pico
  var FAISCA_MARGEM = 3, FAISCA_CICLO = 1.6, FAISCA_REDUZIDO = 0.85;
  var RASTRO_PASSO = 0.45;
  var RASTRO_FAIXAS = [{ dy: -2, alfa: 0.45, l: 0.8 }, { dy: 0, alfa: 0.6, l: 1 }, { dy: 2, alfa: 0.45, l: 0.65 }];
  var RASTRO_TRECHOS = [1, 0.55, 0.25];   // alfa relativo de cada terço da faixa, da traseira para trás

  function infoRaridade(o) {
    var MK = marcasApi(), GD = dadosApi(), id = o.raridade, tem = Object.prototype.hasOwnProperty;
    if (!MK || !GD || !GD.RARITIES || typeof id !== 'string' || !tem.call(GD.RARITIES, id)) return null;
    var n = tem.call(MK.N_FAISCAS, id) ? MK.N_FAISCAS[id] : 0, b = tem.call(MK.BRILHO, id) ? MK.BRILHO[id] : 0;
    var R = { MK: MK, cor: GD.RARITIES[id].color, faiscas: n > 0 ? n : 0, brilho: b > 0 ? b : 0, rastro: !!o.rastro && id === 'mitico' && !o.reduzido };
    return R.faiscas || R.brilho || R.rastro ? R : null;
  }

  function drawRaridade(ctx, caixa, o) {
    o = o || {};
    var R = infoRaridade(o);
    if (R && caixa) desenhaRaridade(ctx, caixa, o, R);
  }

  function desenhaRaridade(ctx, caixa, o, R) {
    var a0 = typeof ctx.globalAlpha === 'number' ? ctx.globalAlpha : 1, t = o.reduzido ? 0 : (Number(o.t) || 0);
    var L = layoutRaridade(caixa, o);
    if (R.rastro && L.galope) desenhaRastro(ctx, caixa, L, R, t, a0);
    if (R.brilho && L.molde) desenhaBrilho(ctx, L.molde, corBrilho(R.cor, corCrina(o), R.brilho), R.brilho, t, !!o.reduzido, a0);
    if (R.faiscas) desenhaFaiscas(ctx, caixa, o, R, L.u, t, a0);
    ctx.globalAlpha = a0;
  }

  // O layout do desenho a partir da caixa (o inverso do horseBox): px de arte, âncora traseira e, com molde,
  // a posição do molde (ox, oy, S) e o quadro.
  function layoutRaridade(caixa, o) {
    var k = Math.max(1, Math.round(o.scale || 1)), estado = moldsOk ? estadoMolde(o) : null;
    if (!estado) return { u: k, molde: null, galope: !o.idle && !o.retrato, rear: [caixa.x + ANCHORS.rear[0] * k, caixa.y + ANCHORS.rear[1] * k] };
    var nome = chaveMolde(o.element, o.porte), M = moldes[nome], ref = M.estados[estado];
    var S = Math.max(1, Math.round(caixa.w / (ref.dir - ref.esq)));
    var ox = caixa.x - ref.esq * S, oy = caixa.y + caixa.h - (ref.footY + 1) * S;
    return {
      u: S, galope: ciclico(estado), rear: [ox + ref.rear[0] * S, oy + ref.rear[1] * S],
      molde: { nome: nome, estado: estado, quadro: ciclico(estado) ? quadroDe(M, estado, o.frame) : 0, ox: ox, oy: oy, S: S }
    };
  }

  // Máscara da crina (papéis 4 e 5) de um quadro, recortada no retângulo da crina e pintada na cor; col[x] =
  // pixels de crina por coluna do recorte, pico = a coluna com mais crina na metade direita (a da cabeça). null se
  // o quadro não tem crina.
  function mascaraCrina(Lm, cor) {
    var key = Lm.nome + '|' + Lm.estado + '|' + Lm.quadro + '|' + cor, hit = brilhoCache.get(key);
    if (!hit) {
      var M = moldes[Lm.nome], idx = indicesMolde(M, Lm.estado, Lm.quadro), w = M.w, h = M.h;
      var x0 = w, y0 = h, x1 = -1, y1 = -1, x, y, v;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        v = idx[y * w + x];
        if (v !== 4 && v !== 5) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      hit = { c: null, width: 0, height: 0 };
      if (x1 >= 0) {
        var cw = x1 - x0 + 1, ch = y1 - y0 + 1, rec = new Uint8Array(cw * ch), col = new Uint16Array(cw), pico = 0;
        for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) {
          v = idx[(y0 + y) * w + x0 + x];
          if (v === 4 || v === 5) { rec[y * cw + x] = 1; col[x]++; }
        }
        // pico na metade da cabeça (direita: a crina do pescoço; a cauda, à esquerda, é mais grossa)
        for (pico = x = cw >> 1; x < cw; x++) if (col[x] > col[pico]) pico = x;
        hit = { c: pintaIndices(rec, cw, ch, [null, cor]), x0: x0, y0: y0, w: cw, h: ch, col: col, pico: pico, width: cw, height: ch };
      }
      brilhoCache.set(key, hit);
    }
    return hit.c ? hit : null;
  }

  // Luminância relativa (WCAG 2) de '#rrggbb'.
  function lumRel(c) {
    var v = hexToRgb(c).map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  // A cor do brilho da crina (ver o cabeçalho do drawRaridade): a cor da raridade clareada em 35 % quando ela já muda a
  // luminância da crina misturada no alfa de pico em BRILHO_CONTRASTE; senão, a clareada ou a escurecida, a que mais
  // muda, indo mais longe (BRILHO_PASSOS) até chegar. Em cache por cor|crina|alfa (no máximo 512 entradas; depois,
  // recomeça).
  var corBrilhoCache = {}, corBrilhoN = 0;
  function corBrilho(cor, crina, alfa) {
    var key = cor + '|' + crina + '|' + alfa, hit = corBrilhoCache[key];
    if (hit) return hit;
    var L0 = lumRel(crina), melhor = light(cor, BRILHO_PASSOS[0]), i, j, c, d;
    var dMelhor = Math.abs(lumRel(mix(crina, melhor, alfa)) - L0);
    // a clareada que já aparece fica (o brilho é um reflexo claro); senão, a busca pela maior diferença
    if (!(dMelhor >= BRILHO_CONTRASTE)) dMelhor = -1;
    for (i = 0; i < BRILHO_PASSOS.length && !(dMelhor >= BRILHO_CONTRASTE); i++) {
      c = [light(cor, BRILHO_PASSOS[i]), shade(cor, BRILHO_PASSOS[i])];
      for (j = 0; j < 2; j++) {
        d = Math.abs(lumRel(mix(crina, c[j], alfa)) - L0);
        if (d > dMelhor) { dMelhor = d; melhor = c[j]; }
      }
    }
    if (++corBrilhoN > 512) { corBrilhoCache = {}; corBrilhoN = 1; }
    corBrilhoCache[key] = melhor;
    return melhor;
  }

  function desenhaBrilho(ctx, Lm, cor, alfa, t, reduzido, a0) {
    var mk = mascaraCrina(Lm, cor);
    if (!mk) return;
    // centro da fatia, em colunas do recorte: entra pela direita (cabeça) e sai pela esquerda a cada ciclo
    var c = reduzido ? mk.pico : Math.round(mk.w + 1 - frac(t / BRILHO_CICLO) * (mk.w + 3));
    var fatias = [[c - 1, 3, 1], [c - 2, 1, 0.5], [c + 2, 1, 0.5]];
    for (var i = 0; i < fatias.length; i++) {
      var sx = Math.max(0, fatias[i][0]), ex = Math.min(mk.w, fatias[i][0] + fatias[i][1]), n = 0, x;
      for (x = sx; x < ex; x++) n += mk.col[x];
      if (!n) continue;
      ctx.globalAlpha = a0 * alfa * fatias[i][2];
      ctx.drawImage(mk.c, sx, 0, ex - sx, mk.h, Lm.ox + (mk.x0 + sx) * Lm.S, Lm.oy + mk.y0 * Lm.S, (ex - sx) * Lm.S, mk.h * Lm.S);
    }
  }

  function piscar(t, fase) {
    var s = Math.sin(2 * Math.PI * (t / FAISCA_CICLO + fase));
    return s > 0 ? 0.15 + 0.85 * s * s : 0.15;
  }

  function desenhaFaiscas(ctx, caixa, o, R, u, t, a0) {
    var lista = R.MK.faiscas(o.semente >>> 0, R.faiscas), m = FAISCA_MARGEM * u;
    var W = caixa.w + 2 * m, H = caixa.h + 2 * m, q = o.quadro, topo = -Infinity, base = Infinity;
    if (q && isFinite(q.topo) && isFinite(q.base) && q.base - q.topo > 4 * u) { topo = q.topo + u; base = q.base - 2 * u; }
    ctx.fillStyle = R.cor;
    for (var i = 0; i < lista.length; i++) {
      var f = lista[i];
      var cx = caixa.x - m + Math.round(f.dx * W / u) * u, cy = caixa.y - m + Math.round(f.dy * H / u) * u;
      if (cy < topo) cy = caixa.y + Math.ceil((topo - caixa.y) / u) * u;
      if (cy > base) cy = caixa.y + Math.floor((base - caixa.y) / u) * u;
      ctx.globalAlpha = a0 * (o.reduzido ? FAISCA_REDUZIDO : piscar(t, f.fase));
      ctx.fillRect(cx - u, cy, 3 * u, u);
      ctx.fillRect(cx, cy - u, u, 3 * u);
    }
  }

  function desenhaRastro(ctx, caixa, L, R, t, a0) {
    var u = L.u, passo = Math.max(6, Math.round(RASTRO_PASSO * caixa.w / u)), x1 = L.rear[0], nT = RASTRO_TRECHOS.length;
    ctx.fillStyle = light(R.cor, RARIDADE_CLARO);
    for (var i = 0; i < RASTRO_FAIXAS.length; i++) {
      var F = RASTRO_FAIXAS[i], y = L.rear[1] + F.dy * u, fim = x1;
      var len = Math.max(nT, Math.round(passo * F.l * (0.85 + 0.15 * Math.sin(2 * Math.PI * (t * 2.5 + i / 3)))));
      for (var s = 0; s < nT; s++) {
        var ini = x1 - Math.round(len * (s + 1) / nT) * u;
        if (fim > ini) {
          ctx.globalAlpha = a0 * F.alfa * RASTRO_TRECHOS[s];
          ctx.fillRect(ini, y, fim - ini, u);
        }
        fim = ini;
      }
    }
  }

  // Âncoras nas unidades do sprite por código (some x + v·escala, y + v·escala), para o estado pedido
  // ('galope' por padrão, 'parado' ou 'retrato'), na pista (sem quadro). Com a escala, a conversão é exata
  // para aquele tamanho; sem ela, usa a proporção ideal 40 / Lref. Sem moldes: ANCHORS. O focinho é sempre NOSE.
  // porte (opcional, como o opts.porte do drawHorse): o molde do porte; fora da lista, o padrão.
  // Medidas do cavalo na pista (escala 1), o maior entre os moldes nos dois ciclos: altura (do topo à linha dos cascos),
  // nariz (da sela ao focinho: o meio do corpo) e cauda (do focinho à ponta da cauda). Sem moldes, as do sprite por código.
  // A câmera, o arco da curva e o encaixe das raias leem daqui (lote 96: o cavalo passou de ~60 px para ~115 com a cauda).
  function medidasPista() {
    var m = { altura: FOOT_Y + 1, nariz: ANCHORS.nose[0] - ANCHORS.saddle[0], cauda: ANCHORS.nose[0] };
    if (!moldsOk) return m;
    Object.keys(moldes).forEach(function (ch) {
      ['galope', 'esforco'].forEach(function (e) {
        var R = moldes[ch].estados[e];
        if (!R) return;
        m.altura = Math.max(m.altura, R.altura);
        if (R.saddle) m.nariz = Math.max(m.nariz, R.nose[0] - R.saddle[0]);
        m.cauda = Math.max(m.cauda, R.nose[0] - R.esq);
      });
    });
    return m;
  }
  // O focinho de um quadro do galope ou do esforço (foto de chegada, revisão A2 9.1): a ponta do focinho medida nos pixels
  // do quadro (a coluna mais à direita do cavalo nas linhas nose.y ± 2, a até 6 px da âncora do quadro; a âncora do
  // robusto em esforço erra 1–2 px em alguns quadros) menos o focinho de referência do estado (a mediana que o
  // anchorsFor usa), nas mesmas unidades. Somado ao nose do anchorsFor dá o focinho desenhado. 0 sem molde ou fora dos
  // dois ciclos. Medida guardada no molde (M._nariz), uma vez por quadro.
  function narizQuadro(element, porte, estado, frame, scale, comY) {
    if (!moldsOk || (estado !== 'galope' && estado !== 'esforco')) return comY ? [0, 0] : 0;
    var M = moldes[chaveMolde(element, porte)];
    var est = estado === 'esforco' && M.esforco ? 'esforco' : 'galope', q = quadroDe(M, est, frame);
    var cache = M._nariz || (M._nariz = {}), ch = est + q, px = cache[ch];
    var a = M.ancoras[est][q], ny = Math.round(a.nose[1]);
    if (px == null) {
      var idx = M[est][q], w = M.w, nx = Math.round(a.nose[0]);
      px = -1;
      for (var y = Math.max(0, ny - 2); y <= Math.min(M.h - 1, ny + 2); y++) {
        for (var x = Math.min(w - 1, nx + 6); x >= Math.max(0, nx - 6) && x > px; x--) if (idx[y * w + x] > 0) { px = x; break; }
      }
      if (px < 0) px = nx;
      cache[ch] = px;
    }
    var k = scale > 0 ? Math.max(1, Math.round(scale)) : 0, r = k ? moldScale(k) / k : 40 / moldesLref;
    var dx = (px - M.estados[est].nose[0]) * r;
    return comY ? [dx, (ny - M.estados[est].nose[1]) * r] : dx;   // comY (testes): também a linha do focinho do quadro
  }
  function anchorsFor(element, scale, estado, porte) {
    if (!moldsOk) return ANCHORS;
    var M = moldes[chaveMolde(element, porte)];
    var ref = M.estados[estado === 'parado' || estado === 'retrato' || (estado === 'esforco' && M.esforco) ? estado : 'galope'];
    var k = scale > 0 ? Math.max(1, Math.round(scale)) : 0;
    var r = k ? moldScale(k) / k : 40 / moldesLref;
    function conv(p) { return p ? [ANCHORS.nose[0] + (p[0] - ref.nose[0]) * r, FOOT_Y + 1 - (ref.footY + 1 - p[1]) * r] : null; }
    return { rear: conv(ref.rear), nose: conv(ref.nose), saddle: conv(ref.saddle) };
  }

  // Contato com o chão no galope (guia de integração, Regra 12). Pura, por molde, calculada uma vez: os cascos no chão de
  // cada quadro (grupos de pixels do molde nas 2 linhas de baixo, footY e footY − 1, com o x do meio), e o casco que
  // recua de um quadro para o seguinte (2 a 14 px para trás) é o de apoio. passada = a mediana desses recuos, em pixels
  // de arte por quadro; pousa[q] = o quadro q tem um casco que acabou de pousar (no chão, sem vir de um casco de apoio do
  // quadro anterior) — é nele que a poeira nasce. A passada de projeto do molde (M.passadaProjeto) não entra aqui.
  function cascosNoChao(idx, w, h, foot) {
    var g = [], x, ini = -1;
    for (x = 0; x <= w; x++) {
      var tem = x < w && ((foot < h && idx[foot * w + x] > 0) || (foot > 0 && idx[(foot - 1) * w + x] > 0));
      if (tem && ini < 0) ini = x;
      if (!tem && ini >= 0) { g.push((ini + x - 1) / 2); ini = -1; }
    }
    return g;
  }
  function passadaDe(quadros) {
    var n = quadros.length, recuos = [], pousa = [], pousos = [], q, a, b;
    for (q = 0; q < n; q++) { pousa.push(false); pousos.push([]); }
    for (q = 0; q < n; q++) {
      var cur = quadros[q], nx = quadros[(q + 1) % n];
      nx.forEach(function (xb) {
        var melhor = null;
        cur.forEach(function (xa) { var d = xa - xb; if (d >= 2 && d <= 14 && (melhor === null || d < melhor)) melhor = d; });
        if (melhor !== null) recuos.push(melhor);
      });
    }
    // pouso: o casco que não vem de um casco de apoio do quadro anterior e continua de apoio no seguinte (recua nele)
    function recua(de, para) { for (var i = 0; i < para.length; i++) { var d = de - para[i]; if (d >= 2 && d <= 14) return true; } return false; }
    for (q = 0; q < n; q++) {
      var ant = quadros[(q - 1 + n) % n], prox = quadros[(q + 1) % n];
      for (a = 0; a < quadros[q].length; a++) {
        var xa = quadros[q][a], veio = false;
        for (b = 0; b < ant.length; b++) if (recua(ant[b], [xa])) veio = true;
        if (!veio && recua(xa, prox)) { pousa[q] = true; pousos[q].push(xa); }
      }
    }
    recuos.sort(function (x, y) { return x - y; });
    return { passada: recuos.length ? recuos[recuos.length >> 1] : 0, pousa: pousa, pousos: pousos, cascos: quadros };
  }
  function passadaMolde(M, ciclo) {
    var c = ciclo === 'esforco' && M.esforco ? 'esforco' : 'galope', memo = M._passada || (M._passada = {});
    if (memo[c]) return memo[c];
    var quadros = [];
    for (var q = 0; q < M.frames; q++) quadros.push(cascosNoChao(M[c][q], M.w, M.h, M.ancoras[c][q].footY));
    // a passada medida nos pixels (como antes de 239fa645; decisão do Vinicius em 2026-12-08): a de projeto do esqueleto
    // (M.passadaProjeto, JSON do molde do lote 96) é maior que o recuo que o casco desenhado faz (padrão: 10,97 contra 9) e
    // a cadência casada patinava ~3,6 px por quadro; fica só como informação. Só desenho e cadência: nada da simulação
    return (memo[c] = passadaDe(quadros));
  }
  // o ciclo de onde sai o quadro de agora (na ponte, o do quadro-fonte da deformação: o nível do corpo ≤ 0,5 é o
  // cruzeiro), para os cascos e a poeira
  function cicloFonte(M, opts) {
    if (!M.esforco) return 'galope';
    if (ePonte(opts.ciclo)) {
      if (!M.ponte || !naPonte(M, opts.frame)) return opts.ciclo === 'ponte-ida' ? 'esforco' : 'galope';
      var k = quadroDe(M, opts.ciclo, opts.frame), n = PONTE_FONTE[opts.ciclo];
      return n && n[k] ? n[k] : 'galope';
    }
    return opts.ciclo === 'esforco' ? 'esforco' : 'galope';
  }
  // o ciclo-fonte de cada quadro da ponte (o nível do corpo dos quadros, tools/ponte-postura.mjs: ida 0,12 0,32 0,55 0,78
  // 0,94; volta 0,88 0,68 0,45 0,22 0,06)
  var PONTE_FONTE = { 'ponte-ida': ['galope', 'galope', 'esforco', 'esforco', 'esforco'], 'ponte-volta': ['esforco', 'esforco', 'galope', 'galope', 'galope'] };
  // a ponte de um molde ({ inicio, quadros, frames }, ou null sem ela ou sem moldes): RaceFx.posturaGalope
  function ponteMolde(element, porte) {
    if (!moldsOk) return null;
    var M = moldes[chaveMolde(element, porte)];
    return M && M.ponte ? { inicio: M.ponte.inicio, quadros: M.ponte.quadros, frames: M.frames } : null;
  }
  // o quadro do ciclo do molde na fase `frame` (o mesmo do drawHorse), ou null sem moldes
  function quadroCiclo(element, porte, frame) { return moldsOk ? quadroGalope(moldes[chaveMolde(element, porte)], frame) : null; }
  // a passada e os quadros de pouso do galope (null sem moldes) e, com x/y/opts do drawHorse (corrida, sem quadro), os
  // x de tela dos cascos no chão do quadro de agora
  function contatoGalope(element, porte, ciclo) { return moldsOk ? passadaMolde(moldes[chaveMolde(element, porte)], ciclo) : null; }
  function cascosNaTela(x, y, opts) {
    if (!moldsOk) return null;
    var k = Math.max(1, Math.round(opts.scale || 1)), nome = chaveMolde(opts.element, opts.porte), M = moldes[nome];
    var ciclo = cicloFonte(M, opts);
    var q = quadroGalope(M, opts.frame), L = layoutMolde(nome, ciclo, Math.round(x), Math.round(y), k, opts.quadro);
    var P = passadaMolde(M, ciclo), tela = function (cx) { return L.ox + Math.round(cx) * L.S; };
    return { quadro: q, S: L.S, pe: L.pe, xs: P.cascos[q].map(tela), pousos: P.pousos[q].map(tela), passada: P.passada, quadros: M.frames };
  }

  // ===================================================================
  // FORMA DO CAVALO PARA AS AURAS DE TIPO AO VIVO (escolha do Vinicius em 2026-12-08: fogo A, água A, grama v1; o fx.js
  // drawTypeAura desenha as partículas por quadro a partir daqui)
  // ===================================================================
  // formaAura(idx, w, h, foot, ancora, juntas) — pura: o quadro do molde (índices de papel w × h) visto no grão das auras
  // (AURA_CEL = 2 px do molde por célula; a linha dos cascos, foot = a footY do ciclo, cai na borda de baixo de uma linha de
  // células: off = (foot + 1) mod 2 px de deslocamento no topo). Devolve, em células a partir do canto (0, off) do molde:
  //   cw × ch, m (silhueta: célula com algum pixel ≠ 0), cy (linha média da silhueta), chao (a linha das células dos cascos),
  //   anel (pares x, y: células vazias encostadas na silhueta, 8 vizinhos, acima de cy + 4: a borda das chamas; as nEmite
  //   primeiras, acima de cy − 1, são de onde elas nascem), brilho (pares: o topo das massas do pelo acima de cy + 2 — dorso, garupa, pescoço; nunca as patas — em células só de pelagem ou crina,
  //   papéis 2 a 4, sem contorno, a mais de 3 células do jóquei e da sela, papéis 7 a 9), gotas (pares: garupa, base e meio do
  //   pescoço 3 células acima das juntas, a ponta da cauda e os cascos em apoio; sem juntas, a cauda e o anel) e cascos (x
  //   das células dos cascos no chão do quadro) e patas (x, y em px do molde das 4 juntas dos cascos; [] sem juntas).
  var AURA_CEL = 2, AURA_JUNTAS_GOTA = [0, 2, 3], AURA_CASCOS = [9, 13, 17, 21];
  function formaAura(idx, w, h, foot, ancora, juntas) {
    var C = AURA_CEL, off = (foot + 1) % C, cw = Math.ceil(w / C), ch = Math.ceil((h - off) / C), n = cw * ch;
    var bits = new Uint16Array(n), m = new Uint8Array(n), x, y, i, cx, cy;
    for (y = off; y < h; y++) for (x = 0; x < w; x++) {
      var v = idx[y * w + x] | 0, c = ((y - off) / C | 0) * cw + (x / C | 0);
      bits[c] |= 1 << v;
    }
    var somaY = 0, nM = 0;
    for (i = 0; i < n; i++) if (bits[i] & ~1) { m[i] = 1; somaY += (i / cw) | 0; nM++; }
    var cyM = nM ? somaY / nM : ch / 2;
    var PELO = (1 << 2) | (1 << 3) | (1 << 4), JQ = (1 << 7) | (1 << 8) | (1 << 9);
    function em(xx, yy) { return xx >= 0 && yy >= 0 && xx < cw && yy < ch; }
    function pelo(xx, yy) { return em(xx, yy) && (bits[yy * cw + xx] & PELO) !== 0; }
    function estrito(xx, yy) { var b = em(xx, yy) ? bits[yy * cw + xx] : 0; return b !== 0 && (b & ~PELO) === 0; }
    function pertoJq(xx, yy) {
      for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) if (em(xx + dx, yy + dy) && (bits[(yy + dy) * cw + xx + dx] & JQ)) return true;
      return false;
    }
    var anel = [], resto = [], brilho = [], gotas = [], cascos = [], patas = [];
    for (cy = 0; cy < ch; cy++) for (cx = 0; cx < cw; cx++) {
      i = cy * cw + cx;
      if (!m[i]) {
        if (cy >= cyM + 4) continue;
        var viz = false;
        for (var dy2 = -1; dy2 <= 1 && !viz; dy2++) for (var dx2 = -1; dx2 <= 1; dx2++) if (em(cx + dx2, cy + dy2) && m[(cy + dy2) * cw + cx + dx2]) { viz = true; break; }
        if (viz) (cy < cyM - 1 ? anel : resto).push(cx, cy);
      } else if (cy < cyM + 2 && estrito(cx, cy) && pelo(cx - 1, cy) && pelo(cx + 1, cy) && pelo(cx, cy - 1) && pelo(cx, cy + 1) && !pelo(cx, cy - 2) && !pertoJq(cx, cy)) {
        brilho.push(cx, cy);
      }
    }
    var nEmite = anel.length / 2;
    anel = anel.concat(resto);
    var chao = Math.floor((foot + 1 - off) / C) - 1;
    function cel(px, py) { return [Math.floor(px / C), Math.floor((py - off) / C)]; }
    if (juntas && juntas.length >= 44) {
      AURA_JUNTAS_GOTA.forEach(function (k) { var p = cel(juntas[2 * k], juntas[2 * k + 1]); gotas.push(p[0], p[1] - 3); });
    }
    if (ancora && ancora.rear) { var r = cel(ancora.rear[0], ancora.rear[1]); gotas.push(r[0], r[1], r[0] + 3, r[1] - 1); }
    if (juntas && juntas.length >= 44) {
      AURA_CASCOS.forEach(function (k) { var p = cel(juntas[2 * k], juntas[2 * k + 1]); patas.push(juntas[2 * k], juntas[2 * k + 1]); if (juntas[2 * k + 1] >= 80 * h / 96) gotas.push(p[0], p[1]); });
    } else for (i = 0; i < anel.length && gotas.length < 16; i += 8) gotas.push(anel[i], anel[i + 1]);
    var noChao = cascosNoChao(idx, w, h, ancora && isFinite(ancora.footY) ? ancora.footY : foot);
    for (i = 0; i < noChao.length; i++) cascos.push(Math.floor(noChao[i] / C));
    return { cw: cw, ch: ch, off: off, m: m, cy: cyM, chao: chao, anel: anel, nEmite: nEmite, brilho: brilho, gotas: gotas, cascos: cascos, patas: patas, foot: foot };
  }
  // a forma de um quadro de um molde (cache no próprio molde: some com ele no loadMolds)
  function formaDoQuadro(M, estado, q) {
    var F = M._forma || (M._forma = {}), L = F[estado] || (F[estado] = []);
    if (L[q]) return L[q];
    var P = M.pelagem && M.pelagem.cru && M.pelagem.cru.quadros[estado + '-' + q];
    return (L[q] = formaAura(M[estado][q], M.w, M.h, M.estados[estado].footY, M.ancoras[estado][q], P && P.j));
  }
  // auraDoCavalo(x, y, opts): a forma do quadro que o drawHorse(ctx, x, y, opts) desenha agora, já na tela, ou null (sem
  // moldes, ou o cavalo parado). { G, ox, oy: o canto da célula (0, 0) em px do canvas, cel: px do canvas por célula,
  // pe: a linha logo abaixo dos cascos, F: quadros do ciclo, fase: a fase contínua (0 … F) no ciclo, GF: o ciclo do código,
  // nome, estado, ciclo (opts.ciclo), dentro (o quadro de agora é da ponte) }. formaAuraEm(f, d): a forma de d quadros do
  // molde atrás (de onde nasceu uma partícula); na ponte, antes da janela dela, o ciclo de origem.
  function auraDoCavalo(x, y, opts) {
    if (!moldsOk || !opts) return null;
    var estado = estadoMolde(opts);
    if (!estado || !ciclico(estado)) return null;
    var k = Math.max(1, Math.round(opts.scale || 1)), nome = chaveMolde(opts.element, opts.porte), M = moldes[nome];
    if (!M || !M[estado]) return null;
    var q = quadroDe(M, estado, opts.frame), L = layoutMolde(nome, estado, Math.round(x), Math.round(y), k, opts.quadro);
    var G = formaDoQuadro(M, estado, q), GF = GALLOP.length;
    return { G: G, ox: L.ox, oy: L.oy + G.off * L.S, cel: AURA_CEL * L.S, pe: L.pe, F: M.frames, GF: GF,
      fase: mod(Number(opts.frame) || 0, GF) * M.frames / GF, nome: nome, estado: estado, ciclo: opts.ciclo, dentro: ePonte(estado) };
  }
  function kPonte(M, f) { return mod(Math.floor(f.fase) - M.ponte.inicio, M.frames); }
  function formaAuraEm(f, d) {
    if (!f || !(d > 0)) return f ? f.G : null;
    var M = moldes && moldes[f.nome];
    if (!M) return f.G;
    var q = Math.min(M.frames - 1, Math.floor(mod(f.fase - d, M.frames))), estado = f.estado;
    if (f.dentro && M.ponte) {
      // na ponte: os quadros dela até o começo da janela; antes, o ciclo de origem
      var passos = mod(Math.floor(f.fase) - q, M.frames), kAgora = kPonte(M, f);
      if (passos <= kAgora) q = kAgora - passos;
      else estado = f.ciclo === 'ponte-ida' ? 'galope' : 'esforco';
    }
    if (!M[estado] || !M[estado][q]) return f.G;
    return formaDoQuadro(M, estado, q);
  }
  // os x (células, do canto do molde) dos cascos que pousam no quadro q do ciclo de onde o quadro de agora sai (a grama:
  // um tufo por pisada; na ponte, o ciclo-fonte do quadro, PONTE_FONTE): pelas juntas dos 4 cascos, o casco que chega a
  // até 7 px da linha do chão neste quadro e não estava lá no anterior, ou andou mais de 6 px desde ele (como nos esboços:
  // o casco de apoio que corre para trás vai deixando tufos — a trilha que brota).
  // Sem juntas, os pousos medidos nos pixels (passadaMolde)
  var AURA_POUSO = 7;
  function pousosAura(f, q) {
    var M = f && moldes && moldes[f.nome];
    if (!M) return [];
    var c = f.dentro && M.ponte ? (PONTE_FONTE[f.ciclo] || [])[Math.min(M.ponte.quadros - 1, kPonte(M, f))] || 'galope' : f.estado;
    if (!M[c]) c = 'galope';
    var qq = mod(q, M.frames), memo = M._pousos || (M._pousos = {}), L = memo[c] || (memo[c] = []);
    if (L[qq]) return L[qq];
    var G = formaDoQuadro(M, c, qq), G0 = formaDoQuadro(M, c, mod(qq - 1, M.frames)), out = [];
    if (G.patas.length === 8 && G0.patas.length === 8) {
      for (var k = 0; k < 4; k++) {
        var x = G.patas[2 * k], y = G.patas[2 * k + 1], x0 = G0.patas[2 * k], y0 = G0.patas[2 * k + 1], lim = G.foot - AURA_POUSO;
        if (y >= lim && (y0 < lim || Math.abs(x0 - x) > 6)) out.push(Math.floor(x / AURA_CEL));
      }
    } else (passadaMolde(M, c).pousos[qq] || []).forEach(function (px) { out.push(Math.floor(px / AURA_CEL)); });
    return (L[qq] = out);
  }

  // Contato da raia (Regra 7): sulcos e torrões na cor do chão sobre a linha dos cascos de uma raia, presos ao chão
  // (paralaxe 1,0), desenhados logo depois do cavalo dela (atrás dos das raias de baixo). Um padrão de 128 px de arte que
  // se repete, com torrões de 1 a 3 px de altura em ~1/4 das colunas: cobrem o casco só às vezes (uniforme vira barra).
  // Cores: o chão 1 degrau abaixo (sulco) e 1 acima (a crista do torrão, na luz). Pré-desenhado por chão.
  var CONTATO_W = 128, CONTATO_H = 4, contatoCache = {};
  function alturaContato(xa) {   // altura do torrão na coluna xa (pixels de arte do chão), 0 sem torrão
    var c = mod(Math.floor(xa), CONTATO_W), bloco = Math.floor(c / 4), h = hash2(bloco, 7);
    if (h > 0.34) return 0;
    var dentro = c - bloco * 4, larg = 1 + Math.floor(hash2(bloco, 11) * 3);
    if (dentro >= larg) return 0;
    return 1 + Math.floor(hash2(bloco, 13) * 3);
  }
  function faixaContato(chao) {
    if (contatoCache[chao]) return contatoCache[chao];
    var Lz = luzApi(), esc = Lz ? Lz.degrau(chao, -1) : shade(chao, 0.3), cla = Lz ? Lz.degrau(chao, 1) : light(chao, 0.2);
    var c = makeCanvas(CONTATO_W, CONTATO_H), g = c.getContext('2d');
    for (var x = 0; x < CONTATO_W; x++) {
      var a = alturaContato(x);
      if (!a) continue;
      g.fillStyle = esc; g.fillRect(x, CONTATO_H - a, 1, a);
      if (a > 1) { g.fillStyle = cla; g.fillRect(x, CONTATO_H - a, 1, 1); }
    }
    return (contatoCache[chao] = c);
  }
  // a faixa de contato de uma raia: a linha dos cascos em pe (px de tela), o chão rolado por camPx (px de tela), escala P,
  // só entre x0 e x1 (px de tela; a faixa do cavalo daquela raia, para seguir o relevo e o arco dele)
  function drawContatoRaia(ctx, x0, x1, pe, camPx, P, chao) {
    var t = faixaContato(String(chao || '#cd683d').toLowerCase()), tw = CONTATO_W * P, cam = Math.round(camPx / P) * P;
    x0 = Math.floor(x0 / P) * P; x1 = Math.ceil(x1 / P) * P;
    for (var x = x0; x < x1;) {
      var u = mod(x + cam, tw), w = Math.min(tw - u, x1 - x);   // u: a coluna do padrão (px de tela) em x
      ctx.drawImage(t, u / P, 0, w / P, CONTATO_H, x, pe - CONTATO_H * P, w, CONTATO_H * P);
      x += w;
    }
  }
  // a sombra da cerca de trás sobre a raia de cima (Regra 7): o chão 1 degrau abaixo, 1 a 2 px de altura com a borda
  // recortada, presa ao chão
  var cercaCache = {};
  function drawSombraCerca(ctx, W, y, camPx, P, chao) {
    chao = String(chao || '#cd683d').toLowerCase();
    var t = cercaCache[chao];
    if (!t) {
      var Lz = luzApi(), esc = Lz ? Lz.degrau(chao, -1) : shade(chao, 0.3);
      t = cercaCache[chao] = makeCanvas(CONTATO_W, 3);
      var g = t.getContext('2d');
      g.fillStyle = esc;
      for (var x = 0; x < CONTATO_W; x++) g.fillRect(x, 0, 1, 1 + (hash2(Math.floor(x / 3), 23) < 0.55 ? 1 : 0) + (hash2(Math.floor(x / 5), 29) < 0.2 ? 1 : 0));
    }
    var tw = CONTATO_W * P, off = mod(Math.round(camPx / P) * P, tw);
    for (var xx = -off; xx < W; xx += tw) ctx.drawImage(t, xx, y, tw, 3 * P);
  }
  // a altura do contato sob uma coluna da tela (px de tela; para o ui-test conferir se cobre o casco)
  function contatoEm(xTela, camPx, P) { return alturaContato(Math.floor((xTela + Math.round(camPx / P) * P) / P)); }

  // Para testes: o layout e o quadro do galope que drawHorse usaria (null sem moldes); porte opcional, como no drawHorse.
  function layoutTeste(element, estado, x, y, k, quadro, porte) {
    return moldsOk ? layoutMolde(chaveMolde(element, porte), estado, Math.round(x), Math.round(y), Math.max(1, Math.round(k)), quadro) : null;
  }
  function quadroGalopeTeste(element, frame, porte) { return moldsOk ? quadroGalope(moldes[chaveMolde(element, porte)], frame) : null; }

  function limparCacheMoldes() { idleRegistro.clear(); moldCache.clear(); sombraCache.clear(); silCache.clear(); brilhoCache.clear(); textoCache.clear(); glifosCache.clear(); rascunho = null; }
  function cacheMoldes() { return moldCache.map.size; }
  function cacheSilhuetas() { return { n: silCache.map.size, bytes: silCache.bytes, max: silCache.max }; }

  // Para o comparativo.html: um quadro do molde pintado com cores livres (índice -> cor), sem cache. chave = a do
  // molde ('<porte>-<estilo>'); outra chave: null.
  function moldeCanvas(chave, estado, quadro, cores) {
    var M = moldsOk && moldes[chave];
    if (!M) return null;
    var idx = indicesMolde(M, estado, ciclico(estado) ? mod(quadro | 0, M.frames) : 0);
    return idx ? pintaIndices(idx, M.w, M.h, cores) : null;
  }

  // ===================================================================
  // Paletas de exemplo
  // ===================================================================
  var PALETTES = {
    fogo: { coat: '#b8562c', coatShade: '#7e321c', mane: '#ff7a1e', accent: '#f6e9cf' },     // alazão, crina de chamas
    agua: { coat: '#93a8bf', coatShade: '#5e7290', mane: '#3fd2ea', accent: '#e8f6ff' },     // tordilho azulado, crina aqua
    grama: { coat: '#6a4127', coatShade: '#40241a', mane: '#3f9a3a', accent: '#24160f' },    // castanho escuro, crina de folhas
    neutro: { coat: '#d8b064', coatShade: '#a57a38', mane: '#f3e8cc', accent: '#fff6e4' },   // baio/palomino
    neutro2: { coat: '#3e3846', coatShade: '#26212c', mane: '#2c2634', accent: '#ece8e0' }   // preto com meias brancas
  };

  // Pelagens naturais para bots / sorteio determinístico.
  var COATS = [
    { coat: '#b8562c', coatShade: '#7e321c', mane: '#8a3a1c', accent: '#f6e9cf' },  // alazão
    { coat: '#6a4127', coatShade: '#40241a', mane: '#1e1418', accent: '#24160f' },  // castanho
    { coat: '#8a5a32', coatShade: '#5a3620', mane: '#2a1c18', accent: '#f2ead8' },  // baio escuro
    { coat: '#d8b064', coatShade: '#a57a38', mane: '#f3e8cc', accent: '#fff6e4' },  // palomino
    { coat: '#c9c4bc', coatShade: '#8e8a86', mane: '#ecebe6', accent: '#ffffff' },  // tordilho claro
    { coat: '#3e3846', coatShade: '#26212c', mane: '#2c2634', accent: '#ece8e0' },  // preto
    { coat: '#b89a6a', coatShade: '#7e6440', mane: '#3a2a20', accent: '#2a1e18' },  // lobuno
    { coat: '#9a6a5a', coatShade: '#664238', mane: '#4a2e26', accent: '#f0e6dc' }   // ruão
  ];
  var ELEMENT_MANE_COLOR = { fogo: '#ff7a1e', agua: '#3fd2ea', grama: '#3f9a3a' };
  function randomPalette(seed, element) {
    seed = Math.floor(seed || 0);
    var b = COATS[Math.floor(hash(seed * 7 + 11) * COATS.length)];
    return {
      coat: b.coat, coatShade: b.coatShade,
      mane: ELEMENT_MANE_COLOR[element] || b.mane,
      accent: hash(seed * 3 + 5) < 0.45 ? b.coatShade : b.accent   // sem marcas x com meias/lista
    };
  }
  var SILKS = ['#d8353b', '#2f6fd8', '#f2c230', '#8a4ad8', '#30b060', '#f07a2a', '#e85aa8', '#2ab8b0'];

  // ===================================================================
  // Fonte pixel 3x5 (com acentos do português)
  // ===================================================================
  var GLYPHS = {
    'A': ['.#.', '#.#', '###', '#.#', '#.#'], 'B': ['##.', '#.#', '##.', '#.#', '##.'],
    'C': ['.##', '#..', '#..', '#..', '.##'], 'D': ['##.', '#.#', '#.#', '#.#', '##.'],
    'E': ['###', '#..', '##.', '#..', '###'], 'F': ['###', '#..', '##.', '#..', '#..'],
    'G': ['.##', '#..', '#.#', '#.#', '.##'], 'H': ['#.#', '#.#', '###', '#.#', '#.#'],
    'I': ['###', '.#.', '.#.', '.#.', '###'], 'J': ['..#', '..#', '..#', '#.#', '.#.'],
    'K': ['#.#', '#.#', '##.', '#.#', '#.#'], 'L': ['#..', '#..', '#..', '#..', '###'],
    'M': ['#...#', '##.##', '#.#.#', '#...#', '#...#'], 'N': ['#..#', '##.#', '#.##', '#..#', '#..#'],
    'O': ['.#.', '#.#', '#.#', '#.#', '.#.'], 'P': ['##.', '#.#', '##.', '#..', '#..'],
    'Q': ['.#.', '#.#', '#.#', '##.', '.##'], 'R': ['##.', '#.#', '##.', '#.#', '#.#'],
    'S': ['.##', '#..', '.#.', '..#', '##.'], 'T': ['###', '.#.', '.#.', '.#.', '.#.'],
    'U': ['#.#', '#.#', '#.#', '#.#', '###'], 'V': ['#.#', '#.#', '#.#', '.#.', '.#.'],
    'W': ['#...#', '#...#', '#.#.#', '##.##', '#...#'], 'X': ['#.#', '#.#', '.#.', '#.#', '#.#'],
    'Y': ['#.#', '#.#', '.#.', '.#.', '.#.'], 'Z': ['###', '..#', '.#.', '#..', '###'],
    '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'],
    '2': ['##.', '..#', '.#.', '#..', '###'], '3': ['##.', '..#', '.#.', '..#', '##.'],
    '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '##.', '..#', '##.'],
    '6': ['.##', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'],
    '8': ['###', '#.#', '###', '#.#', '###'], '9': ['###', '#.#', '###', '..#', '##.'],
    'm': ['.....', '.....', '####.', '#.#.#', '#.#.#'],
    '.': ['.', '.', '.', '.', '#'], ',': ['.', '.', '.', '#', '#'], ':': ['.', '#', '.', '#', '.'],
    '!': ['#', '#', '#', '.', '#'], '?': ['##.', '..#', '.#.', '...', '.#.'],
    '-': ['...', '...', '###', '...', '...'], '+': ['...', '.#.', '###', '.#.', '...'],
    '/': ['..#', '..#', '.#.', '#..', '#..'], '%': ['#.#', '..#', '.#.', '#..', '#.#'],
    "'": ['#', '#', '.', '.', '.'], '(': ['.#', '#.', '#.', '#.', '.#'], ')': ['#.', '.#', '.#', '.#', '#.'],
    'x': ['...', '#.#', '.#.', '#.#', '...'], '#': ['#.#', '###', '#.#', '###', '#.#'],
    '>': ['#..', '.#.', '..#', '.#.', '#..'], '<': ['..#', '.#.', '#..', '.#.', '..#'],
    '\u00b7': ['.', '.', '#', '.', '.'], '\u2014': ['....', '....', '####', '....', '....'], '\u2013': ['...', '...', '###', '...', '...'],
    '=': ['...', '###', '...', '###', '...'], '*': ['...', '#.#', '.#.', '#.#', '...'], '"': ['#.#', '#.#', '...', '...', '...'],
    '$': ['.##', '##.', '.#.', '.##', '##.'], '_': ['...', '...', '...', '...', '###'], '[': ['##', '#.', '#.', '#.', '##'], ']': ['##', '.#', '.#', '.#', '##'],
    '\u00ba': ['.#.', '#.#', '.#.', '...', '###'], '\u00aa': ['.##', '#.#', '.##', '...', '###'],
    '\u25bc': ['#####', '.###.', '..#..', '.....', '.....'], '\u25c0': ['..#', '.##', '###', '.##', '..#'],
    '\u25b6': ['#..', '##.', '###', '##.', '#..'], '\u25b2': ['.....', '..#..', '.###.', '#####', '.....'],
    '\u21aa': ['.##..', '#....', '#..#.', '.####', '...#.'],
    '\u21bb': ['.##..', '#..##', '#..#.', '#...#', '.###.'],   // ↻: desempate do Dado da Sorte (fx.js)
    '\u2192': ['..#..', '...#.', '#####', '...#.', '..#..'], '\u2190': ['..#..', '.#...', '#####', '.#...', '..#..'],   // → ← (vento)
    ' ': ['..', '..', '..', '..', '..']
  };
  var ACCENTS = { '́': ['..#', '.#.'], '̀': ['#..', '.#.'], '̂': ['.#.', '#.#'], '̃': ['.##', '##.'] };

  // glifos por texto: o HUD mede e desenha as mesmas strings a cada quadro (normalize('NFD') não é de graça)
  var glifosCache = new Map();
  function textGlyphs(text) {
    var k = String(text), out = glifosCache.get(k);
    if (out) return out;
    out = textGlyphsNovo(k);
    if (glifosCache.size >= 512) glifosCache.clear();
    glifosCache.set(k, out);
    return out;
  }
  function textGlyphsNovo(text) {
    var out = [];
    var s = String(text).normalize ? String(text).normalize('NFD') : String(text);
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ACCENTS[ch] || ch === '̧') { if (out.length) out[out.length - 1].marks.push(ch); continue; }
      var g = GLYPHS[ch] || GLYPHS[ch.toUpperCase()] || GLYPHS['?'];
      out.push({ g: g, marks: [] });
    }
    return out;
  }
  function measureText(text, scale, fonte) {
    scale = scale || 1;
    var Fm = fonte ? fontePixel(fonte) : null;
    if (Fm) return larguraFonte(text, Fm) * scale;
    var gl = textGlyphs(text), w = 0;
    for (var i = 0; i < gl.length; i++) w += (gl[i].g[0].length + 1);
    return Math.max(0, w - 1) * scale;
  }
  // pinta os glifos de text, de uma cor, com o canto de cima da linha de base em (x, y)
  function pintaTexto(ctx, gl, x, y, s, col) {
    ctx.fillStyle = col;
    var cx = x;
    for (var i = 0; i < gl.length; i++) {
      var g = gl[i].g, gw = g[0].length;
      for (var r = 0; r < 5; r++) for (var c = 0; c < gw; c++) if (g[r][c] === '#') ctx.fillRect(cx + c * s, y + r * s, s, s);
      for (var m = 0; m < gl[i].marks.length; m++) {
        var mk = gl[i].marks[m], off = Math.floor((gw - 3) / 2);
        if (mk === '̧') { ctx.fillRect(cx + Math.floor(gw / 2) * s, y + 5 * s, s, s); continue; }
        var am = ACCENTS[mk];
        for (var rr = 0; rr < 2; rr++) for (var cc = 0; cc < 3; cc++) if (am[rr][cc] === '#') ctx.fillRect(cx + (cc + off) * s, y + (rr - 3) * s, s, s);
      }
      cx += (gw + 1) * s;
    }
  }
  // Texto pronto em canvas, por (escala, cor, texto): o HUD repete as mesmas strings a cada quadro e cada uma
  // eram 50 a 100 fillRect. A sombra é o mesmo texto em outra cor (outra entrada), colada antes — pixel a pixel
  // igual a pintar as duas passadas (só cores opacas com globalAlpha 1; senão pinta direto). LRU com teto de
  // 4 MB, limpo com os outros caches (limparCacheMoldes). Sem canvas (Node), pinta direto.
  var textoCache = new LruCanvasCache(4 * 1024 * 1024);
  var podeCanvas = (typeof document !== 'undefined' && !!document.createElement) || typeof OffscreenCanvas !== 'undefined';
  function opaca(col) { return typeof col === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(col); }
  function textoCanvas(text, gl, w, s, col) {
    var k = s + '|' + col + '|' + text, c = textoCache.get(k);
    if (c) return c;
    var acima = 0, abaixo = 5;
    for (var i = 0; i < gl.length; i++) for (var m = 0; m < gl[i].marks.length; m++) {
      if (gl[i].marks[m] === '̧') abaixo = 6; else acima = 3;
    }
    c = makeCanvas(w, (acima + abaixo) * s);
    c.acima = acima * s;
    pintaTexto(c.getContext('2d'), gl, 0, acima * s, s, col);
    textoCache.set(k, c);
    return c;
  }
  // Galmuri no canvas (etapa 2.2 da direção de arte, guia §6): os glifos rasterizados uma vez, com alfa binário, em
  // prototype/assets/fontes/galmuri-glifos.json (tools/fonte-glifos.mjs); o build os embute em window.__GLIFOS e o Node
  // lê o arquivo, então a largura e os pixels são os mesmos no jogo e nos testes. o.fonte: 'g7' (Galmuri7, 8 px), 'g9'
  // (Galmuri9, 10 px) ou 'g11' (Galmuri11 Bold, 12 px); o.scale é o tamanho do pixel da fonte (1 no buffer de arte).
  // O y é o topo da maiúscula (como na fonte 3×5); o acento sobe acima dele e a descendente desce abaixo.
  var glifosNode = null;
  function glifosApi() {
    if (typeof window !== 'undefined' && window.__GLIFOS) return window.__GLIFOS;
    if (glifosNode === null) {
      glifosNode = false;
      if (typeof require === 'function') { try { glifosNode = require('../assets/fontes/galmuri-glifos.json'); } catch (e) { glifosNode = false; } }
    }
    return glifosNode || null;
  }
  function fontePixel(id) {
    var G = glifosApi(), F = G && G.fontes && G.fontes[id];
    if (!F) return null;
    if (F.capTop == null) {   // a primeira linha acesa do "H": o topo da maiúscula
      var h = F.glifos.H || [0, 0, 0], r = 0;
      while (r < h.length - 3 && !h[3 + r]) r++;
      F.capTop = r;
    }
    return F;
  }
  function glifoDe(F, ch) { return F.glifos[ch] || F.glifos['?']; }
  function larguraFonte(text, F) {
    var w = 0, t = String(text).normalize ? String(text).normalize('NFC') : String(text);
    for (var i = 0; i < t.length; i++) w += glifoDe(F, t[i])[0];
    return w;
  }
  function pintaFonte(ctx, text, F, x, y, s, col) {
    ctx.fillStyle = col;
    var cx = x, t = String(text).normalize ? String(text).normalize('NFC') : String(text), y0 = y - F.capTop * s;
    for (var i = 0; i < t.length; i++) {
      var g = glifoDe(F, t[i]), gw = g[2], ox = cx + g[1] * s;
      for (var r = 3; r < g.length; r++) {
        var v = g[r]; if (!v) continue;
        for (var c = 0; c < gw; c++) {
          if (!((v >> (gw - 1 - c)) & 1)) continue;
          var c2 = c; while (c2 + 1 < gw && ((v >> (gw - 2 - c2)) & 1)) c2++;
          ctx.fillRect(ox + c * s, y0 + (r - 3) * s, (c2 - c + 1) * s, s);
          c = c2;
        }
      }
      cx += g[0] * s;
    }
  }
  function textoFonteCanvas(text, F, id, w, s, col) {
    var k = id + '|' + s + '|' + col + '|' + text, c = textoCache.get(k);
    if (c) return c;
    c = makeCanvas(Math.max(1, w), F.altura * s);
    c.acima = F.capTop * s;
    pintaFonte(c.getContext('2d'), text, F, 0, F.capTop * s, s, col);
    textoCache.set(k, c);
    return c;
  }
  function drawText(ctx, text, x, y, o) {
    o = o || {};
    var Fp = o.fonte ? fontePixel(o.fonte) : null;
    if (Fp) return drawTextFonte(ctx, text, x, y, o, Fp);
    var s = o.scale || 1, color = o.color || '#ffffff';
    var w = measureText(text, s);
    if (o.align === 'center') x -= Math.round(w / 2);
    else if (o.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    var gl = textGlyphs(text);
    // cor translúcida ou globalAlpha < 1: colar o canvas arredonda diferente (±1 no canal); pinta direto. Texto
    // volátil (o.volatil: relógio, km/h, distâncias, números do Dado girando) muda quase a cada quadro: no cache
    // viraria um canvas novo por valor, então também pinta direto
    if (o.volatil || !podeCanvas || w <= 0 || !ctx.drawImage || ctx.globalAlpha !== 1 || !opaca(color) || (o.shadow && !opaca(o.shadow))) {
      if (o.shadow) pintaTexto(ctx, gl, x + s, y + s, s, o.shadow);
      pintaTexto(ctx, gl, x, y, s, color);
      return w;
    }
    var c;
    if (o.shadow) { c = textoCanvas(text, gl, w, s, o.shadow); ctx.drawImage(c, x + s, y + s - c.acima); }
    c = textoCanvas(text, gl, w, s, color);
    ctx.drawImage(c, x, y - c.acima);
    return w;
  }
  function drawTextFonte(ctx, text, x, y, o, F) {
    var s = o.scale || 1, color = o.color || '#ffffff', w = larguraFonte(text, F) * s;
    if (o.align === 'center') x -= Math.round(w / 2);
    else if (o.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    // a sombra de 1 pixel embaixo e à direita (guia §6: nunca contorno de 4 lados)
    if (o.volatil || !podeCanvas || w <= 0 || !ctx.drawImage || ctx.globalAlpha !== 1 || !opaca(color) || (o.shadow && !opaca(o.shadow))) {
      if (o.shadow) pintaFonte(ctx, text, F, x + s, y + s, s, o.shadow);
      pintaFonte(ctx, text, F, x, y, s, color);
      return w;
    }
    var c;
    if (o.shadow) { c = textoFonteCanvas(text, F, o.fonte, w, s, o.shadow); ctx.drawImage(c, x + s, y + s - c.acima); }
    c = textoFonteCanvas(text, F, o.fonte, w, s, color);
    ctx.drawImage(c, x, y - c.acima);
    return w;
  }
  // a altura da maiúscula de uma fonte (7, 9 ou 11; a fonte 3×5 tem 5), em pixels da fonte
  function alturaFonte(fonte) {
    var F = fonte ? fontePixel(fonte) : null;
    if (!F) return 5;
    var h = F.glifos.H, r = h.length - 1; while (r > 3 && !h[r]) r--;
    return r - 3 - F.capTop + 1;
  }

  // ===================================================================
  // Ícones de elemento (10x10)
  // ===================================================================
  var ICONS = {
    fogo: { map: [
      '....o.....',
      '...oyo....',
      '...oyro...',
      '..oyrro.o.',
      '..orryroyo',
      '.orryyrrro',
      '.orywwyrro',
      '.orywwyro.',
      '..orrrro..',
      '...oooo...'], pal: { o: '#3a0f12', y: '#ffd23a', r: '#f0581e', w: '#fff6c8' } },
    agua: { map: [
      '....o.....',
      '...obo....',
      '...obbo...',
      '..obbbbo..',
      '..obwbbo..',
      '.obwbbbbo.',
      '.obwbbbbo.',
      '.obbbbbdo.',
      '..obbddo..',
      '...oooo...'], pal: { o: '#0e2440', b: '#38b6ee', w: '#d8f7ff', d: '#1f78c2' } },
    grama: { map: [
      '......ooo.',
      '....oolgo.',
      '...olllgo.',
      '..ollggdo.',
      '..olgdggo.',
      '.olgdggo..',
      '.ogdggo...',
      '.odggo....',
      'od.oo.....',
      'o.........'], pal: { o: '#0f2a12', l: '#b6ec6a', g: '#4cae3c', d: '#2a6e2a' } },
    neutro: { map: [
      '...oooo...',
      '.oowwssoo.',
      '.owwsssdo.',
      'owsnnnnsdo',
      'owsnssnsdo',
      'owsnssnddo',
      'ossnnnnddo',
      '.ossssddo.',
      '.oosdddoo.',
      '...oooo...'], pal: { o: '#2a2630', w: '#f0ece4', s: '#b8b2ac', d: '#7a7480', n: '#4a4450' } }
  };
  var iconCache = new Map();
  function drawElementIcon(ctx, x, y, element, scale) {
    var s = Math.max(1, Math.round(scale || 1));
    var ic = ICONS[element] || ICONS.neutro;
    var key = (element || 'neutro') + '|' + s;
    var c = iconCache.get(key);
    if (!c) {
      c = makeCanvas(10 * s, 10 * s);
      var g = c.getContext('2d'); crisp(g);
      drawMap(g, ic.map, 0, 0, s, ic.pal);
      iconCache.set(key, c);
    }
    crisp(ctx);
    ctx.drawImage(c, Math.round(x), Math.round(y));
  }

  // ===================================================================
  // Rastro de elemento (partículas atrás do cavalo)
  // ===================================================================
  // Cada elemento tem estágios (nascimento -> fim) e algumas formas alternativas.
  var TRAIL = {
    fogo: {
      pal: { w: '#fff6c0', Y: '#ffd23a', y: '#ff9a1e', r: '#e2401a', d: '#8a2a1a', s: '#5a4a52' },
      stages: [
        [['..y..', '.yYy.', 'yYwYy', 'yrYry', '.rrr.'], ['.y...', '.Yy.y', 'yYwYy', 'rYYyr', '.rrr.']],
        [['.y.', 'yYy', 'ryr'], ['y..', 'yYy', '.rr']],
        [['yr', 'rd'], ['.y', 'rd']],
        [['ss', 'ss'], ['s.', 'ss']]
      ]
    },
    agua: {
      pal: { w: '#effeff', l: '#a8ecff', b: '#46c2f0', d: '#2382c6' },
      stages: [
        [['.w.', 'wlb', 'lbb', 'bbd', '.d.'], ['.w..', 'wlb.', 'lbbd', '.dd.']],
        [['.w.', 'wbb', '.d.'], ['wb', 'bd']],
        [['l.l', '.b.'], ['b.', '.l']],
        [['l'], ['.l', 'l.']]
      ]
    },
    grama: {
      pal: { l: '#c4f27a', g: '#56b640', d: '#2c6e2c', s: '#8a6a3a' },
      stages: [
        [['..lg', '.lgd', 'lgd.', 's...'], ['lg..', 'dlg.', '.dlg', '...s'], ['.ll.', 'lggd', '.dd.']],
        [['.l', 'lg', 'd.'], ['lg', '.d'], ['l.', 'gd']],
        [['.l', 'lg', 'd.'], ['lg', '.d'], ['l.', 'gd']],
        [['g'], ['l']]
      ]
    },
    neutro: {
      pal: { d: '#d8c8a8', D: '#bca888', l: '#efe4cc' },
      stages: [
        [['ld', 'dD']],
        [['.ld.', 'lddD', '.DD.']],
        [['.ll.', 'lddd', 'dddD', '.dD.']],
        [['.l.l', 'l.d.', '.d.l']]
      ]
    }
  };
  function drawTrail(ctx, x, y, element, t, intensity, scale) {
    var s = Math.max(1, Math.round(scale || 2));
    var I = Math.max(0, Math.min(1, intensity == null ? 1 : intensity));
    if (I <= 0.01) return;
    var def = TRAIL[element] || TRAIL.neutro;
    var n = Math.round(5 + 13 * I);
    t = t || 0;
    for (var i = 0; i < n; i++) {
      var life = 0.5 + 0.35 * hash(i * 13 + 1);
      var u = t / life + hash(i * 7 + 3);
      var age = frac(u), cyc = Math.floor(u);
      var jx = hash(i * 31 + cyc * 17), jy = hash(i * 17 + cyc * 29);
      var px, py;
      if (element === 'fogo') {          // labaredas sobem e ficam para trás
        px = x - age * (16 + 14 * jx) * s - jx * 3 * s;
        py = y + (jy - 0.5) * 9 * s - age * (6 + 8 * jy) * s;
      } else if (element === 'agua') {   // gotas em arco que caem
        px = x - age * (18 + 12 * jx) * s - jx * 3 * s;
        py = y + (jy - 0.5) * 8 * s + (age * age * 20 - age * 9) * s;
      } else if (element === 'grama') {  // folhas rodopiando
        px = x - age * (20 + 14 * jx) * s;
        py = y + (jy - 0.5) * 10 * s + Math.sin(age * 8 + i) * 3 * s + age * 5 * s;
      } else {                           // poeira
        px = x - age * (10 + 8 * jx) * s - jx * 3 * s;
        py = y + 8 * s + (jy - 0.5) * 4 * s - age * 4 * s;
      }
      var st = def.stages[Math.min(def.stages.length - 1, Math.floor(age * def.stages.length))];
      var shape = st[(i + Math.floor(age * 7)) % st.length];
      ctx.globalAlpha = Math.max(0, (1 - age * age) * (0.55 + 0.45 * I));
      drawMap(ctx, shape, Math.round(px / s) * s, Math.round(py / s) * s, s, def.pal);
    }
    ctx.globalAlpha = 1;
  }

  // ===================================================================
  // PISTA
  // ===================================================================
  var SKY = {
    sol: ['#4aa6f0', '#63b8f6', '#7fc8f8', '#9ad6f8', '#b6e2f6', '#d2ecf2'],
    nublado: ['#7f93a8', '#8ea0b3', '#9caebd', '#aab9c6', '#b8c4ce', '#c6ced6'],
    chuva: ['#3c4858', '#45525f', '#4f5c68', '#5a6672', '#66717c', '#727c86']
  };
  var HILLS = {
    sol: { far: '#8fb8d8', mid: '#6aa65a', near: '#4f8f45', tree: '#3c7638', treeL: '#5ea24e' },
    nublado: { far: '#8e9fb0', mid: '#69906a', near: '#557d55', tree: '#436a45', treeL: '#5b875a' },
    chuva: { far: '#5d6a78', mid: '#4b6655', near: '#3f5a48', tree: '#33493b', treeL: '#46604c' }
  };
  // os pisos na paleta-mestra (etapa 2.3; a terra é a da amostra aprovada); cada pixel do tile sai por naMestra
  var SURF = {
    grama: { a: '#239063', b: '#239063', dark: '#165a4c', lite: '#1ebc73', edge: '#676633' },
    terra: { a: '#cd683d', b: '#cd683d', dark: '#9e4539', lite: '#e6904e', edge: '#6e2727' },
    areia: { a: '#fbb954', b: '#fbb954', dark: '#e6904e', lite: '#fdcbb0', edge: '#cd683d' }
  };

  // Névoa usa as mesmas cores apagadas do nublado (céu, colinas, gramados, arquibancada).
  function isDim(weather) { return weather === 'nublado' || weather === 'nevoa'; }
  function skyKey(weather) { return weather === 'nevoa' ? 'nublado' : weather; }

  var tileCache = new Map();
  // Leitura por valor (guia de integração, Regra 14): o degrau do piso das raias num clima, escolhido pela tabela da cena
  // (Luz.leituraPiso) com as pelagens das paletas dos elementos; 0 sem o luz.js. Vale para o tile da pista e para a cor do
  // piso da sombra (corDoPiso), que andam juntos.
  var leituraCache = {};
  function passoLeitura(surface, clima) {
    var Lz = luzApi(), k = SURF[surface] ? surface : 'grama';
    if (!Lz || !Lz.leituraPiso) return 0;
    if (!leituraCache[k]) {
      // V4: as pelagens conferidas são a base e a sombra de cada paleta (e das pelagens dos moldes)
      var pel = [];
      Object.keys(PALETTES).map(function (n) { return PALETTES[n]; }).concat(COATS).forEach(function (p) { pel.push(naMestra(p.coat.toLowerCase()), naMestra(p.coatShade.toLowerCase())); });
      leituraCache[k] = Lz.leituraPiso(naMestra(SURF[k].a), pel);
    }
    var e = leituraCache[k][CLIMA_PALETA[clima] ? clima : 'sol'];
    return e ? e.passo : 0;
  }
  // regiao: o piso no clima por troca de paleta (sem o escurecido e as poças de antes, que eram mistura fora da mestra)
  // as cores do tile do piso (64 × artH), sem canvas: o surfaceTile pinta, e o fx-test confere (V4)
  function degrauNaRampa(c, n, rampa) {
    var r = rampa && luzApi().RAMPAS[rampa], i = r ? r.indexOf(c) : -1;
    return i < 0 ? c : r[Math.max(0, Math.min(r.length - 1, i + n))];
  }
  // ---- Piso rico (arte mais rica, 2026-12-01; guia de arte §3a): com a região, o piso das raias é um ladrilho de
  // PISO_TW × PISO_TH pixels de arte (as manchas não se repetem à vista no celular) em tons vizinhos da rampa do chão (de
  // 3 a 5 conforme o piso e o clima). O DESENHO (o papel de tom de cada pixel) só depende do piso: manchas claras com a
  // borda em pontilhado ordenado (Bayer 4 × 4), sulcos, pedrinhas, folhas, ondas de areia. É calculado uma vez por piso
  // (tonsDoPiso; em fatias pelo passosPiso, no aquecimento geral e na tela "Largar!") e cada clima só troca as cores
  // (rampaDoPiso: mestra → LUT do clima → degrau de leitura do V4), então a virada de clima custa uma pintura de paleta.
  // Leitura (Regra 14): sem mancha escura; o fx-test e o arte-check conferem, em todo piso e clima, o pior pixel, a pior
  // janela do tamanho do corpo do cavalo, a fração de tons escuros e que a sombra projetada não é um tom do piso.
  // (PISO_FATIA: linhas do desenho por passo do aquecimento; 8 linhas ≈ 5 ms com a CPU 4× mais lenta, dentro da fatia de 6 ms)
  var PISO_TW = 256, PISO_TH = 256, PISO_FATIA = 8;
  var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bayer(x, y) { return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }
  // ruído de valor suave, periódico em x a cada PISO_TW (o ladrilho emenda): cel = tamanho da célula (divisor de PISO_TW)
  function ruidoPiso(x, y, cel, sem) {
    var n = PISO_TW / cel, gx = x / cel, gy = y / cel, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash2(mod(x0, n) + sem * 131, y0 + sem * 17), b = hash2(mod(x0 + 1, n) + sem * 131, y0 + sem * 17);
    var c = hash2(mod(x0, n) + sem * 131, y0 + 1 + sem * 17), d = hash2(mod(x0 + 1, n) + sem * 131, y0 + 1 + sem * 17);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  }
  // as 5 cores de cada piso na mestra, do escuro ao claro (o índice 2 é a base, SURF[piso].a)
  var PISO_RAMPA = {
    terra: ['#6e2727', '#9e4539', '#cd683d', '#e6904e', '#fbb954'],
    grama: ['#165a4c', '#165a4c', '#239063', '#1ebc73', '#91db69'],
    areia: ['#cd683d', '#e6904e', '#fbb954', '#fdcbb0', '#fdcbb0']
  };
  // O desenho, em 5 PAPÉIS de tom: 2 a base (o chão), 3 e 4 os claros, 1 o detalhe escuro (linhas e pixels soltos) e 0 o
  // grão escuro raro. NÃO HÁ MANCHA ESCURA (revisão de 2026-12-02): área escura sob o cavalo desfazia o chão claro do V4 e
  // escondia a sombra projetada; as manchas são só claras, e o escuro fica em detalhes de 1 px (que o rampaDoPiso só
  // pinta quando o chão não tem 2 tons mais claros para usar).
  function tomDoPiso(surface, x, y) {
    var h = hash2(x, y), by = bayer(x, y), t = 2;
    var v = 0.6 * ruidoPiso(x, y, 16, 1) + 0.4 * ruidoPiso(x, y, 8, 2);
    if (surface === 'terra') {
      // manchas claras de borda pontilhada; onde o ruído é baixo, um pontilhado ralo do mesmo tom (terra revolvida)
      if ((v - 0.63) / 0.1 > by) t = 3; else if (Math.min(0.2, (0.4 - v) / 0.12) > by) t = 3;
      // sulcos do rastelo a cada 5 linhas, em trechos: o risco (detalhe escuro) e a borda de baixo acesa (a luz vem de cima)
      var tre = hash2(Math.floor(x / 8), Math.floor(y / 5) + 300), risco = tre > 0.55 && ((x + Math.floor(y / 5)) & 1) === 0 && hash2(x, 99 + Math.floor(y / 5)) > 0.5;   // pontilhado: nunca uma linha cheia
      if (y % 5 === 3 && risco) t = 1;
      else if (y % 5 === 4 && risco) t = 3;
      // pedrinhas de 2 px: luz em cima e à esquerda, sombra embaixo e à direita
      var cx = x & ~3, cy = y & ~3;
      if (hash2(cx, cy + 700) < 0.05) { var ox = x - cx, oy = y - cy; if (ox === 1 && oy === 1) t = 4; else if (ox === 2 && oy === 1) t = 3; else if (oy === 2 && ox === 2) t = 1; }
      else if (h > 0.985) t = h > 0.995 ? 4 : 3; else if (h < 0.004) t = 0;
    } else if (surface === 'grama') {
      // listras de corte (32 px): a clara ganha um pontilhado ralo do tom claro; manchas claras por cima
      if ((x & 63) >= 32 && by < 0.13) t = 3;
      if ((v - 0.7) / 0.1 > by) t = 3; else if (Math.min(0.2, (0.38 - v) / 0.12) > by) t = 3;
      // folhas: 2 px em pé, ponta clara e pé escuro (detalhe)
      var f = hash2(x, (y & ~1) + 900);
      if (f < 0.07) t = (y & 1) ? (f < 0.035 ? 1 : 2) : (f < 0.025 ? 4 : 3);
    } else {
      // areia: ondas de vento (a crista clara e o risco de sombra logo abaixo), quebradas pelo ruído; grãos soltos
      var onda = mod(y + Math.round(2 * Math.sin(x * Math.PI / 16) + 1.5 * Math.sin(x * Math.PI / 32 + 1)), 7);
      if ((v - 0.68) / 0.1 > by) t = 3;
      if (onda === 0 && v > 0.38) t = 3; else if (onda === 1 && v > 0.3 && by < 0.32) t = 1;
      if (h > 0.985) t = 4; else if (h < 0.006) t = 0;
    }
    return t;
  }
  var pisoTons = {};   // piso -> { k, t: Uint8Array dos tons, y: linhas prontas }
  function pisoDe(surface) { var k = SURF[surface] ? surface : 'grama'; return pisoTons[k] || (pisoTons[k] = { k: k, t: new Uint8Array(PISO_TW * PISO_TH), y: 0 }); }
  function fatiaPiso(E) {
    var y1 = Math.min(PISO_TH, E.y + PISO_FATIA);
    for (var y = E.y; y < y1; y++) for (var x = 0; x < PISO_TW; x++) E.t[y * PISO_TW + x] = tomDoPiso(E.k, x, y);
    E.y = y1;
  }
  function tonsDoPiso(surface) { var E = pisoDe(surface); while (E.y < PISO_TH) fatiaPiso(E); return E.t; }
  // as cores dos 5 papéis de tom num clima, [grão, detalhe, base, claro, mais claro]. A base é o chão das raias como o V4 o
  // escolhe (a base na mestra → LUT do clima → degrau de leitura); os outros são vizinhos dele NA MESMA RAMPA (a do
  // chão-base), então a ordem de valor vale em todo clima (levar cada tom pela LUT trocava a ordem na grama com chuva) e
  // nenhuma cor de outra rampa aparece. Regras de leitura (revisão de 2026-12-02):
  //   • os claros são 1 e 2 degraus acima do chão (na ponta da rampa repetem o de baixo);
  //   • o escuro só entra para o piso ter pelo menos 3 tons: com 2 claros diferentes do chão, NENHUM tom escuro (detalhe e
  //     grão viram a base); com 1 claro, só o detalhe; com nenhum (o chão já é a ponta clara, como a areia no sol), o
  //     detalhe e o grão;
  //   • o detalhe é 2 degraus abaixo do chão e o grão 3: nunca 1 degrau, que é a cor da sombra projetada do cavalo
  //     (Luz.sombraDoChao), para a sombra nunca se confundir com um tom do piso;
  //   • um escuro com L* abaixo de PISO_ESCURO_MIN (o contorno 2e222f + 20) não é usado (vira o tom acima).
  // O número de tons diferentes vai de 3 a 5 conforme o piso e o clima (fx-test). Sem o luz.js, a tabela.
  var PISO_ESCURO_MIN = 35;
  function rampaDoPiso(surface, weather, passoForcado) {
    var k = SURF[surface] ? surface : 'grama', lutT = lutClima(weather), Lz = luzApi();
    if (!Lz) return PISO_RAMPA[k].map(function (c) { return corClima(lutT, naMestra(c)); });
    var base = corClima(lutT, naMestra(SURF[k].a)), rb = Lz.rampaDe(base), sh = passoForcado != null ? passoForcado : passoLeitura(k, weather);
    var chao = sh ? degrauNaRampa(base, sh, rb) : base;
    var c1 = degrauNaRampa(chao, 1, rb), c2 = degrauNaRampa(chao, 2, rb), claros = (c1 !== chao) + (c2 !== c1);
    var det = chao, grao = chao;
    if (claros < 2) {
      var d2 = degrauNaRampa(chao, -2, rb), d3 = degrauNaRampa(chao, -3, rb), proj = degrauNaRampa(chao, -1, rb);
      if (d2 !== proj && d2 !== chao && Lz.claridade(d2) >= PISO_ESCURO_MIN) det = d2;
      grao = det;
      if (!claros && det !== chao && d3 !== d2 && Lz.claridade(d3) >= PISO_ESCURO_MIN) grao = d3;
    }
    return [grao, det, chao, c1, c2];
  }
  // A cor das divisórias das raias e das marcas de distância sobre o piso rico (com a região e o luz.js). A do V4 (o tom
  // claro do piso, com o degrau de leitura) é a cor das manchas claras: o tracejado sumia em cima delas. Fica a 1ª candidata
  // que não é nenhum dos tons do piso nesse clima e está a 10 ou mais de L* do chão: a do V4; 2 e 3 degraus abaixo do
  // chão; o branco; por último 1 degrau abaixo (a cor da sombra projetada).
  function corDaDivisoria(surface, weather) {
    var k = SURF[surface] ? surface : 'grama', Lz = luzApi(), tons = rampaDoPiso(k, weather), ch = tons[2], rb = Lz.rampaDe(ch);
    var v4 = corClima(lutClima(weather), naMestra(SURF[k].lite)), pd = passoLeitura(k, weather);
    if (pd) v4 = Lz.degrau(v4, pd);
    var cand = [v4, degrauNaRampa(ch, -2, rb), degrauNaRampa(ch, -3, rb), '#ffffff', degrauNaRampa(ch, -1, rb)];
    for (var i = 0; i < cand.length; i++) if (tons.indexOf(cand[i]) < 0 && Math.abs(Lz.claridade(cand[i]) - Lz.claridade(ch)) >= 10) return cand[i];
    return cand[1];
  }
  // o ladrilho do piso da região num clima (PISO_TW × PISO_TH; o drawTrack recorta a altura da pista). Num mapa só dele
  // (são no máximo 3 pisos × 4 climas: nunca é esvaziado no meio de uma corrida, como o tileCache das outras peças)
  var pisoLadrilhos = new Map();
  function ladrilhoPiso(surface, weather) {
    var k = SURF[surface] ? surface : 'grama', key = k + '|' + weather, c = pisoLadrilhos.get(key);
    if (c) return c;
    var t = tonsDoPiso(k), rgb = rampaDoPiso(k, weather).map(hexToRgb);
    ladrilhosPintados++;
    c = makeCanvas(PISO_TW, PISO_TH);
    var g = c.getContext('2d'), img = g.createImageData(PISO_TW, PISO_TH), d = img.data;
    for (var i = 0; i < t.length; i++) { var v = rgb[t[i]]; d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
    pisoLadrilhos.set(key, c);
    return c;
  }
  // Aquecimento (tela "Largar!"): os passos que deixam o piso da corrida pronto, cada um curto (PISO_FATIA linhas do
  // desenho, depois um ladrilho por clima); prepararPiso faz tudo de uma vez (a largada chama: com o cache quente, nada)
  function passosPiso(surface, climas) {
    var E = pisoDe(surface), out = [], n = Math.ceil((PISO_TH - E.y) / PISO_FATIA);
    for (var i = 0; i < n; i++) out.push(function () { if (E.y < PISO_TH) fatiaPiso(E); });
    (climas || []).forEach(function (cl) { out.push(function () { if (typeof document !== 'undefined') ladrilhoPiso(surface, cl); }); });
    return out;
  }
  function prepararPiso(surface, climas) { passosPiso(surface, climas).forEach(function (f) { f(); }); }

  function coresDoTile(surface, weather, artH, regiao, passoForcado) {   // passoForcado: só para teste
    if (regiao) {   // o piso rico: PISO_TW × artH (as linhas repetem depois de PISO_TH)
      var tons = tonsDoPiso(surface), ramp = rampaDoPiso(surface, weather, passoForcado), saida = new Array(PISO_TW * artH);
      for (var yy = 0; yy < artH; yy++) for (var xx = 0; xx < PISO_TW; xx++) saida[yy * PISO_TW + xx] = ramp[tons[(yy % PISO_TH) * PISO_TW + xx]];
      return saida;
    }
    var TW = 64, S = SURF[surface] || SURF.grama;
    var cols = new Array(TW * artH);
    var wet = weather === 'chuva' && !regiao, lutT = regiao ? lutClima(weather) : null, Lz = luzApi(), sh = regiao ? (passoForcado != null ? passoForcado : passoLeitura(surface, weather)) : 0;
    // V4: o degrau de leitura (sh) anda na rampa do chão-base; um detalhe do piso que a LUT levou para outra rampa (a ponta
    // partilhada) fica na cor da LUT, sem pular para uma cor estranha (o roxo na terra com chuva)
    var rb = sh ? Lz.rampaDe(corClima(lutT, naMestra(S.a))) : null;
    for (var y = 0; y < artH; y++) {
      for (var x = 0; x < TW; x++) {
        var h = hash2(x, y), col;
        if (surface === 'grama') {
          col = (x < 32) ? S.a : S.b;
          var bl = hash2(x, y + 1);
          if (h < 0.035 || bl < 0.03) col = mix(col, S.dark, 0.75);
          else if (h > 0.975) col = S.lite;
          if (x === 0 || x === 32) col = mix(col, S.dark, 0.12);
        } else if (surface === 'terra') {
          col = (h < 0.5) ? S.a : S.b;
          if (y % 4 === 3 && hash2(x, 99) > 0.25) col = mix(col, S.dark, 0.35);
          if (h > 0.965) col = S.lite;
          var cl = hash2(Math.floor(x / 2), Math.floor(y / 2) + 500);
          if (cl < 0.035) col = S.dark;
        } else {
          col = (h < 0.5) ? S.a : S.b;
          var wave = Math.round(1.5 * Math.sin(x * 0.35 + y * 0.1));
          if ((y + wave) % 6 === 0) col = mix(col, S.dark, 0.35);
          if (h > 0.93) col = S.lite; else if (h < 0.05) col = S.dark;
        }
        if (wet) {
          col = shade(col, 0.22);
          var pd = vnoise(x * 0.18 + y * 0.9) * vnoise(y * 0.5 + 11);
          if (surface !== 'grama' && pd > 0.42) col = mix(col, '#9fb4c8', 0.35);
          if (surface === 'grama' && h > 0.9) col = mix(col, '#cfe8ff', 0.4);
        }
        cols[y * TW + x] = sh ? degrauNaRampa(corClima(lutT, naMestra(col)), sh, rb) : corClima(lutT, naMestra(col));
      }
    }
    return cols;
  }
  function surfaceTile(surface, weather, artH, regiao) {
    if (regiao) return ladrilhoPiso(surface, weather);
    var key = surface + '|' + weather + '|' + artH + (regiao ? '|r' : '');
    var c = tileCache.get(key);
    if (c) return c;
    var cols = coresDoTile(surface, weather, artH, regiao);
    c = gridToCanvas(cols, 64, artH);
    tileCache.set(key, c);
    if (tileCache.size > 60) tileCache.clear();
    return c;
  }

  // Arquibancada (tile em pixels de arte), 2 quadros de torcida.
  function standTile(weather, frame) {
    var key = 'stand|' + weather + '|' + frame;
    var c = tileCache.get(key);
    if (c) return c;
    var TW = 120, TH = 40;
    var cols = new Array(TW * TH).fill(null);
    function px(x, y, col) { if (x >= 0 && y >= 0 && x < TW && y < TH) cols[y * TW + x] = col; }
    var dim = weather === 'chuva' ? 0.35 : isDim(weather) ? 0.15 : 0;
    function C(h) { return dim ? shade(h, dim) : h; }
    // estrutura: x 6..86
    var x0 = 6, x1 = 88;
    for (var x = x0; x <= x1; x++) {
      // telhado
      px(x, 6, C('#7a2a30')); px(x, 7, C('#a83a3a')); px(x, 8, C(x % 6 < 3 ? '#e8e2d6' : '#c83c3c'));
      px(x, 9, C('#5a2026'));
      // fundo sombra interna
      for (var y = 10; y < 34; y++) px(x, y, C('#3c3446'));
      // degraus
      for (var yy = 12; yy < 34; yy += 4) px(x, yy, C('#6b6070'));
      // base
      for (var y2 = 34; y2 < 40; y2++) px(x, y2, C(y2 === 34 ? '#d6cfc2' : '#b8b0a2'));
    }
    // colunas
    for (var cx = x0; cx <= x1; cx += 16) for (var cy = 9; cy < 34; cy++) { px(cx, cy, C('#e6e0d4')); px(cx + 1, cy, C('#b8b0a2')); }
    // torcida
    var crowd = ['#e84a4a', '#3a7ae0', '#f2c230', '#f0f0f0', '#38b25a', '#e07ab8', '#f08a2a', '#7a5ae0'];
    var skin = ['#f1c8a0', '#d9a070', '#a86a40', '#7a4a2a'];
    for (var row = 0; row < 5; row++) {
      var by = 13 + row * 4;
      for (var hx = x0 + 3; hx < x1 - 1; hx += 2) {
        if ((hx - x0) % 16 < 2) continue;
        var hh = hash2(hx, row * 7);
        if (hh < 0.12) continue;
        var up = ((hash2(hx, row) > 0.5) ? 1 : 0) ^ frame ? 1 : 0;
        var bodyC = crowd[Math.floor(hash2(hx, row + 50) * crowd.length)];
        if (weather === 'chuva' && hash2(hx, row + 90) < 0.35) {
          // guarda-chuva
          var uc = crowd[Math.floor(hash2(hx, row + 91) * crowd.length)];
          px(hx - 1, by - 2 - up, C(uc)); px(hx, by - 3 - up, C(uc)); px(hx + 1, by - 2 - up, C(uc)); px(hx, by - 2 - up, C(uc));
          px(hx, by - 1 - up, C('#2a2a2a'));
        } else {
          px(hx, by - up, C(skin[Math.floor(hash2(hx, row + 70) * skin.length)]));
        }
        px(hx, by + 1 - up, C(bodyC));
        px(hx, by + 2, C(shade(bodyC, 0.3)));
      }
    }
    // mastros das bandeirinhas (o pano é desenhado a cada quadro em drawTrack, pelo vento: FLAGS)
    for (var fx = x0 + 8; fx < x1; fx += 16) {
      for (var fy = 0; fy < 6; fy++) px(fx, fy, C('#d8d2c6'));
    }
    // árvores depois da arquibancada
    for (var tx = 94; tx < 118; tx += 9) {
      var th = 10 + Math.floor(hash(tx) * 8);
      for (var ty = 0; ty < th; ty++) {
        var wdt = Math.round(4 - Math.abs(ty - th * 0.45) * 0.5);
        for (var dx = -wdt; dx <= wdt; dx++) px(tx + dx, 34 - th - 2 + ty, C((dx + ty) % 3 === 0 ? HILLS.sol.treeL : HILLS.sol.tree));
      }
      for (var ty2 = 32; ty2 < 40; ty2++) { px(tx, ty2, C('#5a3a24')); }
    }
    c = gridToCanvas(cols, TW, TH);
    tileCache.set(key, c);
    return c;
  }

  // Nuvem de pixels (cache)
  function cloudCanvas(seed, P, tone) {
    var key = 'cloud|' + seed + '|' + P + '|' + tone;
    var c = tileCache.get(key);
    if (c) return c;
    var w = 34 + Math.floor(hash(seed) * 20), h = 12;
    var cols = new Array(w * h).fill(null);
    var blobs = [];
    var nb = 3 + Math.floor(hash(seed + 1) * 3);
    for (var i = 0; i < nb; i++) blobs.push([6 + hash(seed * 7 + i) * (w - 12), 5 + hash(seed * 3 + i) * 3, 4 + hash(seed * 5 + i) * 4]);
    var tones = {
      sol: ['#ffffff', '#e4f0fa', '#c4d8ea'],
      nublado: ['#e6eaee', '#c8d0d8', '#a4b0bc'],
      chuva: ['#8a949e', '#727c86', '#5c6670']
    }[tone] || ['#ffffff', '#e4f0fa', '#c4d8ea'];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var inside = false, top = 99;
      for (var b = 0; b < blobs.length; b++) {
        var dx = x - blobs[b][0], dy = (y - blobs[b][1]) * 1.4;
        if (dx * dx + dy * dy < blobs[b][2] * blobs[b][2]) { inside = true; top = Math.min(top, dy); }
      }
      if (y >= h - 2) inside = inside && x > 3 && x < w - 4;
      if (inside) cols[y * w + x] = y > h - 4 ? tones[2] : (y < 5 ? tones[0] : tones[1]);
    }
    c = scaleCanvas(gridToCanvas(cols, w, h), P);
    tileCache.set(key, c);
    return c;
  }

  // Primeiro plano da região (paralaxe 1,25), por cima dos cavalos: chamar depois deles, no mesmo quadro do drawTrack.
  // Sem a região (ou sem drawTrack neste quadro) não desenha nada e devolve false
  function drawTrackFront(ctx) {
    var F = frenteQuadro;
    if (!F) return false;
    var img = F.viv ? F.viv.camada('frente') : camadasNoClima(F.RG, F.clima).frente, P = F.P;
    if (!F.trA) camadaRepetida(ctx, img, F.camArt * 1.25, F.y, F.W, P, espelha('frente'));
    else for (var i = 0; i < F.trA.length; i++) camadaColunas(ctx, img, F.camArt * 1.25, F.y - F.trA[i][2] * P, F.trA[i][0], F.trA[i][1], P, espelha('frente'));
    return true;
  }

  // Placa com texto (borda escura), em Galmuri7: 7 da maiúscula e 2 de folga em cima e embaixo. top é o da placa de
  // 9 de antes: a de agora cresce 2 para cima, e o pé (preso no poste) fica onde estava. fonte 'g11' (P0 de 2026-12-07,
  // a placa na pista mais fina que a interface): a Galmuri11 Bold no tamanho nativo, 3 de folga, e o pé em top + pe
  // (o 9 de antes, na proporção da letra); o pixel é sempre P
  function alturaPlaca(fonte) { return fonte === 'g11' ? alturaFonte('g11') + 6 : 11; }
  function drawBoard(ctx, cx, top, text, P, bg, fg, fonte, pe) {
    var F = fonte === 'g11' ? 'g11' : 'g7', fol = F === 'g11' ? 3 : 2;
    var tw = measureText(text, 1, F) * P;
    var w = tw + 2 * fol * P, h = alturaPlaca(F) * P;
    var x = Math.round(cx - w / 2);
    top = F === 'g11' ? top + (pe || 9 * P) - h : top - 2 * P;
    ctx.fillStyle = '#2e222f'; ctx.fillRect(x - P, top - P, w + 2 * P, h + 2 * P);
    ctx.fillStyle = bg; ctx.fillRect(x, top, w, h);
    ctx.fillStyle = naMestra(shade(bg, 0.25), bg); ctx.fillRect(x, top + h - P, w, P);   // a última linha, um tom abaixo
    drawText(ctx, text, x + fol * P, top + fol * P, { scale: P, color: fg, fonte: F });
    return { x: x, y: top, w: w, h: h };
  }

  // Subidas em relevo: a faixa da pista (e quem corre nela) sobe em rampa ao longo do trecho e
  // desce rápido no fim (placa FIM), o mesmo desenho do perfil da sala de largada. Em rampa (e não
  // em lombada) a inclinação aparece em qualquer ponto da subida, não só nas bordas.
  var HILL_AMP = 24;   // altura máxima em pixels de arte (trechos longos)
  function hillShape(m, a, b) {
    if (!(m > a && m < b)) return 0;
    var len = b - a, d = Math.min(0.3, 30 / len), u = (m - a) / len;
    return u < 1 - d ? u / (1 - d) : (1 - u) / d;
  }
  function hillAmp(a, b) { return Math.max(10, Math.min(HILL_AMP, Math.round((b - a) * 0.1))); }
  // maxLift (opcional): teto da altura quando falta espaço acima da pista (ex.: celular deitado)
  // escala (opcional, padrão 1): multiplica a amplitude. Na Grade 2 a pista tem pixels de arte menores que os da
  // interface; o jogo manda kHud (2 no celular, 1,5 no PC) e a subida volta a ter na tela a altura de antes (P0 do
  // cenário, 2026-12-07: com o cavalo de 96 px, 24 px de arte viravam um degrau baixo). Com escala > 1 a altura anda em
  // degraus de round(escala) pixels (o pixel da interface): o relevo tem o mesmo número de degraus de antes (cada degrau
  // é um trecho de colunas copiado; com degraus de 1 px o quadro passava do teto de chamadas)
  // grao (opcional, padrão 1): o degrau nunca é menor que o grão do cenário e é múltiplo dele (passoGrao; decisão B de
  // 2026-12-07: a pista é desenhada no grão 2 e sobe nele, e os cavalos acompanham com o mesmo degrau)
  function passoGrao(escala, grao) {
    var g = grao > 1 ? Math.round(grao) : 1, p = escala > 1 ? Math.round(escala) : 1;
    return Math.ceil(p / g) * g;
  }
  function hillLiftAt(m, hills, maxLift, escala, grao) {
    if (!hills) return 0;
    for (var i = 0; i < hills.length; i++) {
      var a = hills[i][0], b = hills[i][1];
      if (m > a && m < b) {
        var amp = hillAmp(a, b) * (escala > 0 ? escala : 1), passo = passoGrao(escala, grao);
        if (maxLift != null) amp = Math.min(amp, maxLift);
        var v = Math.round(amp * hillShape(m, a, b) / passo) * passo;
        return v > amp ? v - passo : v;
      }
    }
    return 0;
  }

  // Vento (o.wind = { intensity: 'calmo'|'brisa'|'ventania', dir: 1|-1 }; padrão brisa ←, o visual de antes):
  // bandeirinhas da arquibancada, grama da borda da pista e velocidade/sentido das nuvens.
  var FLAGS = { x: [14, 30, 46, 62, 78], cores: ['#e84a4a', '#3a7ae0', '#f2c230', '#f0f0f0', '#38b25a', '#e07ab8', '#f08a2a', '#7a5ae0'] };
  var VENTO_PISTA = {
    calmo:    { pano: 0, onda: 0, freq: 1.5, grama: 0, nuvem: 0.5 },
    brisa:    { pano: 3, onda: 1, freq: 5, grama: 1, nuvem: 1 },
    ventania: { pano: 5, onda: 1, freq: 9, grama: 2, nuvem: 2.2 }
  };
  function ventoPista(w) {
    var v = w && VENTO_PISTA[w.intensity] ? w : { intensity: 'brisa', dir: -1 };
    return { k: VENTO_PISTA[v.intensity], dir: v.dir < 0 ? -1 : 1 };
  }
  // pano de uma bandeirinha (pixels de arte a partir do topo do mastro em (mx, my)): calmo pendurado,
  // senão estendido no sentido do vento, ondulando mais rápido na ventania
  function drawFlagCloth(ctx, mx, my, P, cor, vk, dir, t, fase) {
    ctx.fillStyle = cor;
    if (!vk.pano) { ctx.fillRect(mx + P, my, P, 3 * P); ctx.fillRect(mx + 2 * P, my, P, 2 * P); return; }
    for (var c = 1; c <= vk.pano; c++) {
      var dy = Math.round(Math.sin(t * vk.freq - c * 1.1 + fase) * vk.onda * Math.min(1, c / 2)) * P;
      ctx.fillRect(mx + dir * c * P, my + dy, P, (c === vk.pano ? 1 : 2) * P);
    }
  }

  // Curvas: RaceFx (fx.js) dá o arco (curveOffset e CURVA); sem ele, a pista fica reta.
  function curvaApi() { var FX = fxApi(); return FX && FX.curveOffsetTela && FX.CURVA ? FX : null; }
  // placas "CURVA" na cerca a cada 80 m dentro da curva (V3, versão D, escolha do Vinicius em 2026-11-30: eram 40, e em
  // 1280 apareciam até 5 juntas)
  var CURVA_PLACA_M = 80;
  // as placas de curva do último drawTrack (instrumentação para o ui-test): { tipo: 'cerca'|'inicio'|'fim', m, y }
  var placasCurva = [];

  // Hachura diagonal das subidas: em cada linha de arte r (y = laneTop + r·P) da faixa, retângulos de 3P × P
  // que começam nas colunas s ≡ org + r·P (mód. 10P), para os começos s em [ini, fim). É o mesmo desenho do
  // laço antigo (um fillRect por retângulo, 4 a 11 mil por quadro): a 1ª coluna de cada linha era
  // round(x0 − mod(camPx − r·P, 10P) + 10P) e iam enquanto o valor sem arredondar ficasse abaixo de x1; como
  // todos têm a mesma parte fracionária fr, isso vira os limites inteiros ini e fim abaixo.
  function hachuraFaixa(x0, x1, camPx, P) {
    var step = 10 * P, hx = x0 - mod(camPx, step) + step, fr = hx - Math.floor(hx);
    return { passo: step, org: mod(Math.round(hx), step), ini: x0 + (fr >= 0.5 || fr === 0 ? 1 : 0), fim: x1 + (fr >= 0.5 ? 1 : 0) };
  }
  // padrões (por P) de 10P × 10P: listras inteiras (3P de largura) e só a 1ª coluna de pixel de cada listra
  // (só no desenho por código, sem a região: com a região a subida não tem hachura — pedido do Vinicius, 2026-12-08)
  var hachuraPadroes = {};
  var HACHURA_BRANCA = { cor: 'rgba(255,255,255,0.07)', largura: 3, passo: 10 };
  // o padrão da subida num piso e clima: null com a região (sem hachura; a escada escura de antes não volta — fx-test);
  // sem ela, as listras brancas a 7% (3 células a cada 10). Piso e clima ficam na assinatura para quem quiser variar.
  function hachuraDaSubida(surface, clima, comRegiao) { return comRegiao ? null : HACHURA_BRANCA; }
  function hachuraPadrao(ctx, P, coluna) {
    var k = P + (coluna ? 'c' : 'l'), p = hachuraPadroes[k];
    if (p) return p;
    var step = 10 * P, c = makeCanvas(step, step), g = c.getContext('2d');
    g.fillStyle = HACHURA_BRANCA.cor;
    for (var r = 0; r < 10; r++) {
      if (coluna) g.fillRect(r * P, r * P, 1, P);
      else for (var q = 0; q < HACHURA_BRANCA.largura; q++) g.fillRect(((r + q) % 10) * P, r * P, P, P);
    }
    return (hachuraPadroes[k] = ctx.createPattern(c, 'repeat'));
  }
  // pinta a hachura h (de hachuraFaixa) nas linhas [y, y + alt) com no máximo 6P + 1 fillRect: o miolo, onde toda
  // listra é inteira, de uma vez; nas pontas, a coluna j de cada listra (j = 0..3P−1) vale para os começos em
  // [ini, fim), ou seja, para x em [ini + j, fim + j) — a listra que começa antes de ini não aparece e a que
  // começa antes de fim sai inteira (passa de x1, como antes)
  // Com o navegador (document), cada faixa é colada de uma tira pré-desenhada (o padrão repetido em W + 10P × alt) com
  // drawImage no mesmo lugar: o mesmo desenho, pixel a pixel. Os ~19 preenchimentos por padrão (createPattern) com a
  // origem deslocada custavam até 20 ms por quadro numa subida num celular com GPU (S24 FE, 2026-11-24; no contêiner,
  // sem GPU, quase nada). padrao = true: o jeito antigo (o ui-test compara os dois); sem document, o padrão.
  var hachuraTiras = {};
  function hachuraTira(P, coluna, w, alt) {
    var step = 10 * P, k = P + (coluna ? 'c' : 'l') + '|' + alt, c = hachuraTiras[k];
    if (c && c.width >= w + step) return c;
    c = makeCanvas(w + step, alt);
    var g = c.getContext('2d'); g.fillStyle = hachuraPadrao(g, P, coluna); g.fillRect(0, 0, c.width, alt);
    return (hachuraTiras[k] = c);
  }
  function hachura(ctx, h, y, alt, P, padrao) {
    var L = 3 * P, m0 = h.ini + L - 1, m1 = h.fim, j, step = 10 * P;
    var imagem = !padrao && typeof document !== 'undefined' && !!ctx.canvas, Wc = imagem ? ctx.canvas.width : 0;
    var lis = imagem ? hachuraTira(P, false, Wc, alt) : hachuraPadrao(ctx, P, false);
    var col = imagem ? hachuraTira(P, true, Wc, alt) : hachuraPadrao(ctx, P, true);
    function faixa(pat, dx, xa, xb) {
      if (xb <= xa) return;
      var ox = h.org + dx;
      if (imagem) { ctx.drawImage(pat, mod(xa - ox, step), 0, xb - xa, alt, xa, y, xb - xa, alt); return; }
      ctx.fillStyle = pat;
      ctx.translate(ox, y); ctx.fillRect(xa - ox, 0, xb - xa, alt); ctx.translate(-ox, -y);
    }
    if (m1 > m0) {
      faixa(lis, 0, m0, m1);
      for (j = 0; j < L; j++) { faixa(col, j, h.ini + j, m0); faixa(col, j, m1, h.fim + j); }
    } else for (j = 0; j < L; j++) faixa(col, j, h.ini + j, h.fim + j);
  }

  // Relevo das subidas: desloca para cima as colunas da faixa [y0, Hh) (pixels do canvas), dyPx(x) ≥ 0 por
  // coluna de P pixels, em trechos de mesmo deslocamento; o rodapé exposto de cada trecho recebe `fundo`.
  // A faixa é copiada UMA vez para um canvas de rascunho e colada de lá: copiar o canvas sobre ele mesmo,
  // trecho a trecho, faz o navegador tirar uma cópia da tela inteira a cada drawImage (~120 ms por quadro
  // numa subida em 1280 px; ~11 ms assim). Sem document (Node), copia do próprio canvas. Devolve o nº de
  // trechos. (O arco das curvas não copia pixels: cada peça da faixa já é desenhada no lugar — mais barato.)
  var rascunho = null;
  // Com o navegador, o relevo não copia o próprio canvas: com uma subida na tela, o drawTrack desenha numa tela à parte
  // (telaFora) e cola no fim (compoeRelevo), com as colunas da faixa levantadas — o mesmo desenho, pixel a pixel. Ler o
  // canvas do próprio quadro, num celular com GPU, obriga a terminar o quadro no meio. o.relevo === 'copia': o jeito
  // antigo (deslocaFaixa; o ui-test compara os dois); sem document, também.
  var foraRel = null;
  function telaFora(W, Hh) {
    if (!foraRel) foraRel = document.createElement('canvas');
    if (foraRel.width !== W || foraRel.height !== Hh) { foraRel.width = W; foraRel.height = Hh; }
    return foraRel.getContext('2d');
  }
  function compoeRelevo(dst, src, W, Hh, y0, P, dyPx, fundo) {
    var h = Hh - y0;
    crisp(dst);
    dst.drawImage(src, 0, 0, W, y0, 0, 0, W, y0);
    function trecho(xa, xb, dy) {
      var w = xb - xa; if (w <= 0) return;
      dst.drawImage(src, xa, y0, w, h, xa, y0 - dy, w, h);
      if (dy > 0) { dst.fillStyle = fundo; dst.fillRect(xa, Hh - dy, w, dy); }
    }
    var xa = 0, dyA = dyPx(0);
    for (var x = P; x < W; x += P) { var dy = dyPx(x); if (dy !== dyA) { trecho(xa, x, dyA); xa = x; dyA = dy; } }
    trecho(xa, W, dyA);
  }
  function deslocaFaixa(ctx, W, Hh, y0, P, dyPx, fundo) {
    var trechos = [], xa = -1, dyA = 0;
    for (var x = 0; x < W; x += P) {
      var dy = dyPx(x);
      if (dy !== dyA || xa < 0) { if (xa >= 0 && dyA > 0) trechos.push([xa, x, dyA]); xa = x; dyA = dy; }
    }
    if (xa >= 0 && dyA > 0) trechos.push([xa, W, dyA]);
    if (!trechos.length) return 0;
    var h = Hh - y0, src = ctx.canvas, sy = y0;
    var c0 = trechos[0][0], c1 = trechos[trechos.length - 1][1];
    if (typeof document !== 'undefined' && document.createElement) {
      if (!rascunho) rascunho = document.createElement('canvas');
      // do tamanho exato da faixa: troca de tamanho (girar o celular) também encolhe
      if (rascunho.width !== W || rascunho.height !== h) { rascunho.width = W; rascunho.height = h; }
      var rc = rascunho.getContext('2d');
      rc.imageSmoothingEnabled = false;
      rc.drawImage(ctx.canvas, c0, y0, c1 - c0, h, c0, 0, c1 - c0, h);
      src = rascunho; sy = 0;
    }
    for (var i = 0; i < trechos.length; i++) {
      var tr = trechos[i], w = tr[1] - tr[0];
      ctx.drawImage(src, tr[0], sy, w, h, tr[0], y0 - tr[2], w, h);
      ctx.fillStyle = fundo; ctx.fillRect(tr[0], Hh - tr[2], w, tr[2]);
    }
    return trechos.length;
  }

  // ---------------------------------------------------------------------------
  // Camadas das regiões (etapa 2.3 da direção de arte; guia §7 e §8a): window.__REGIOES (build) vira Image no game.js e
  // chega aqui por setRegioes({ regiao: { posicao, camadas: { nuvens, horizonte, meio, arquibancada, frente } } }).
  // Sem a região pronta, a pista cai no cenário por código de antes. Posições como na amostra (prototype/arte/amostra.js),
  // contadas a partir do topo da pista (laneTop): céu até laneTop; nuvens com o topo em laneTop − 110; horizonte com o pé
  // em laneTop − 32; meio com o pé em laneTop + 26 (+ posicao.meio); arquibancada com o pé em laneTop − 6, a cada 2600 px
  // da sua paralaxe; faixa de grama de laneTop − 16 a laneTop; primeiro plano (drawTrackFront) com o topo no pé da pista
  // − 3. Paralaxe (fração da câmera): nuvens 0,04 (mais o vento), horizonte 0,1, meio 0,3, arquibancada 0,75, pista 1,
  // primeiro plano 1,25; cada camada arredondada para o pixel de arte.
  // ---------------------------------------------------------------------------
  var CAMADAS_REGIAO = ['nuvens', 'horizonte', 'meio', 'arquibancada', 'frente'];
  var regioesImg = {};
  function setRegioes(m) { regioesImg = m || {}; }
  function regiaoPronta(id) {
    var r = id && regioesImg[id];
    if (!r || !r.camadas) return null;
    for (var i = 0; i < CAMADAS_REGIAO.length; i++) if (!r.camadas[CAMADAS_REGIAO[i]]) return null;
    r.id = id;
    return r;
  }
  // Animação ambiente na corrida (plano da animação ambiente, etapa 5): o game.js passa a fábrica do motor
  // (Ambiente.regiao); cada região ganha uma RegiaoViva por clima, que troca as camadas paradas pelas vivas (mesmo
  // tamanho e lugar) e desenha por cima pássaros, placa, biruta, fumaça e o rotor. Sem a fábrica, sem a região pronta
  // ou com o.vivo falso (movimento reduzido), as camadas paradas de sempre.
  var fabricaViva = null, filaViva = [], filaRodando = false;
  // para os testes: a região viva do último quadro (null: as paradas), o maior passo de montagem e quantas montaram
  // ms: o tempo gasto no passo e no que vai por cima (o custo do ambiente além das camadas, que trocam 1 por 1)
  var statsViva = { usada: null, maiorPassoMs: 0, passos: 0, montadas: 0, ms: 0, quadros: 0, por: {}, max: {} };
  function medeViva(v) {
    ['atualiza', 'desenha', 'nuvens'].forEach(function (k) {
      var f = v[k];
      v[k] = function () {
        var t0 = agoraMs(), r = f.apply(v, arguments), d = agoraMs() - t0, nome = k === 'desenha' ? arguments[0] : k;
        statsViva.ms += d; statsViva.por[nome] = (statsViva.por[nome] || 0) + d; if (k === 'atualiza') statsViva.quadros++;
        statsViva.max[nome] = Math.max(statsViva.max[nome] || 0, d);
        return r;
      };
    });
    return v;
  }
  function setAmbiente(fn) { fabricaViva = typeof fn === 'function' ? fn : null; }
  // a região viva de RG no clima, se já está montada; senão põe na fila de montagem (um passo por tarefa, sem travar
  // quadro) e devolve null: até ficar pronta, a pista usa as camadas paradas. sync: monta na hora (testes)
  function regiaoViva(RG, clima, sync) {
    if (!fabricaViva || !RG) return null;
    var V = RG.vivas || (RG.vivas = {});
    if (!Object.prototype.hasOwnProperty.call(V, clima)) {
      var v = null;
      try {
        var sol = clima === 'sol' || !CLIMA_PALETA[clima], cm = camadasNoClima(RG, clima);
        v = fabricaViva(RG.id, { sol: RG.camadas, clima: sol ? null : cm, nevoa: RG.nevoa || null }, sol ? null : lutClima(clima), { aosPoucos: true }) || null;
      } catch (e) { v = null; avisoViva(RG, clima, e); }
      V[clima] = v || false;
      if (v) { medeViva(v); filaViva.push({ RG: RG, clima: clima, v: v }); rodaFilaViva(); }
    }
    var r = V[clima];
    if (r && !r.pronta && sync) { while (filaViva.length) passoFilaViva(); }
    return r && r.pronta ? r : null;
  }
  function avisoViva(RG, clima, e) { if (typeof console !== 'undefined') console.warn('região viva ' + RG.id + ' (' + clima + '): ' + e.message); }
  function passoFilaViva() {
    var it = filaViva[0], t0 = agoraMs();
    try { if (it.v.montaPasso()) { filaViva.shift(); statsViva.montadas++; } }
    catch (e) { filaViva.shift(); it.RG.vivas[it.clima] = false; avisoViva(it.RG, it.clima, e); }
    statsViva.passos++; statsViva.maiorPassoMs = Math.max(statsViva.maiorPassoMs, agoraMs() - t0);
  }
  function agoraMs() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function rodaFilaViva() {
    if (filaRodando || !filaViva.length || typeof setTimeout !== 'function') return;
    filaRodando = true;
    setTimeout(function passo() {
      passoFilaViva();
      if (filaViva.length) setTimeout(passo, 0); else filaRodando = false;
    }, 0);
  }
  // põe na fila as regiões vivas dos climas da corrida (a do clima inicial primeiro): montam na contagem da largada
  function prepararRegiaoViva(id, climas) {
    var RG = regiaoPronta(id), n = 0;
    if (!RG) return 0;
    (climas || []).forEach(function (c) { regiaoViva(RG, c); n++; });
    return n;
  }
  // Clima por troca de paleta (guia §3; a mesma conta da amostra): cada cor da mestra misturada k com o rumo e levada de
  // volta à mestra. Sol = a paleta como está. As camadas da região, a faixa de grama, o céu, o piso e as cercas trocam
  // juntos, uma vez por região e clima (pré-desenhados, guia §9).
  var CLIMA_PALETA = { nublado: ['#7f708a', 0.38], chuva: ['#323353', 0.42], nevoa: ['#c7dcd0', 0.5] };
  var lutClimas = {};
  // a LUT de um clima: por degrau de rampa (Luz.lutCondicao; guia de integração, Regra 8), que não funde os tons; sem o
  // luz.js, a mistura com a tinta do clima levada à mestra (o jeito antigo)
  function lutClima(clima) {
    if (lutClimas[clima]) return lutClimas[clima];
    var cl = CLIMA_PALETA[clima], t = {}, Lz = luzApi();
    if (Lz && Lz.lutCondicao) {
      var L = Lz.lutCondicao(cl ? clima : 'sol');
      MESTRA.forEach(function (h) { t['#' + h] = L['#' + h] || '#' + h; });
    } else MESTRA.forEach(function (h) { t['#' + h] = cl ? naMestra(mix('#' + h, cl[0], cl[1])) : '#' + h; });
    return (lutClimas[clima] = t);
  }
  function corClima(lut, c) { return (lut && lut[c]) || c; }
  // a LUT do céu e da camada de nuvens (P0 de cenário e clima, 2026-12-07): no nublado e na chuva, a do céu do Luz
  // ('ceu-nublado', 'ceu-chuva': cinza de dia; a do clima levava o azul a #323353/#484a77, um céu de noite); nos outros
  // climas, a do clima
  var CEU_COND = { nublado: 'ceu-nublado', chuva: 'ceu-chuva' }, lutCeus = {};
  function lutCeu(clima) {
    var Lz = luzApi();
    if (!CEU_COND[clima] || !Lz || !Lz.lutCondicao) return lutClima(clima);
    if (lutCeus[clima]) return lutCeus[clima];
    var L = Lz.lutCondicao(CEU_COND[clima]), t = {};
    MESTRA.forEach(function (h) { t['#' + h] = L['#' + h] || '#' + h; });
    return (lutCeus[clima] = t);
  }
  // uma imagem com as cores trocadas pelo lut (pixels opacos; as cores fora da mestra vão antes para a mais próxima)
  function remapeia(img, lut) {
    var c = makeCanvas(img.width, img.height), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    var d = g.getImageData(0, 0, img.width, img.height), px = d.data, memo = {};
    for (var i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue;
      var k = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2], o = memo[k];
      if (!o) { o = hexToRgb(corClima(lut, naMestra(rgbToHex(px[i], px[i + 1], px[i + 2])))); memo[k] = o; }
      px[i] = o[0]; px[i + 1] = o[1]; px[i + 2] = o[2];
    }
    g.putImageData(d, 0, 0);
    return c;
  }
  // as camadas de uma região num clima (cache na própria região)
  function camadasNoClima(RG, clima) {
    if (clima === 'sol' || !CLIMA_PALETA[clima]) return RG.camadas;
    RG.porClima = RG.porClima || {};
    if (RG.porClima[clima]) return RG.porClima[clima];
    var lut = lutClima(clima), out = {};
    CAMADAS_REGIAO.forEach(function (k) { out[k] = remapeia(RG.camadas[k], k === 'nuvens' ? lutCeu(clima) : lut); });
    out.grama = remapeia(faixaGrama(), lut);
    return (RG.porClima[clima] = out);
  }
  // ---- Cerquinha e varal (arte mais rica, 2026-12-01): uma camada a mais, presa à pista (paralaxe 1), entre a faixa de
  // grama e a cerca de trás: cerquinha de ripas de madeira em 3 tons (a luz vem da esquerda) e, em postes a cada 64 px,
  // um varal de bandeirolas. 384 × VARAL_H pixels de arte, emenda nas pontas, 2 quadros (as pontas das bandeirolas batem);
  // desenhada uma vez por região e clima (cache na região), 1 ou 2 drawImage por quadro. Objeto do plano da pista (guia
  // §5): sem contorno 2e222f, só a borda no tom escuro da madeira. Cores SÓ da paleta da região (guia §3, até 32 cores;
  // o arte-check confere cada cor de coresVaral contra arte-paleta.mjs): a madeira e a corda são comuns às 5 regiões, e as
  // bandeirolas [cor, sombra] saem da lista de cada uma.
  var VARAL_W = 384, VARAL_H = 30, VARAL_PE = 7;   // VARAL_PE: quanto o pé da cerquinha fica acima da linha da pista
  var VARAL_MADEIRA = { luz: '#fdcbb0', clara: '#e6904e', meio: '#cd683d', escura: '#9e4539', funda: '#4c3e24', corda: '#966c6c' };
  var VARAL_BANDEIRAS = {
    cerrado: [['#e83b3b', '#b33831'], ['#f9c22b', '#f79617'], ['#4d9be6', '#4d65b4'], ['#ffffff', '#c7dcd0'], ['#1ebc73', '#239063']],
    varzea: [['#e83b3b', '#9e4539'], ['#f9c22b', '#e6904e'], ['#4d9be6', '#4d65b4'], ['#ffffff', '#c7dcd0'], ['#30e1b9', '#0eaf9b']],
    planalto: [['#e83b3b', '#b33831'], ['#f9c22b', '#e6904e'], ['#4d9be6', '#4d65b4'], ['#ffffff', '#c7dcd0'], ['#cddf6c', '#a2a947']],
    sertao: [['#e83b3b', '#9e4539'], ['#f9c22b', '#f79617'], ['#8fd3ff', '#4d9be6'], ['#ffffff', '#c7dcd0'], ['#d5e04b', '#a2a947']],
    litoral: [['#e83b3b', '#9e4539'], ['#f9c22b', '#e6904e'], ['#4d9be6', '#4d65b4'], ['#ffffff', '#c7dcd0'], ['#f04f78', '#9e4539'], ['#30e1b9', '#0eaf9b']]
  };
  // as cores da camada (VARAL_W × VARAL_H, null = transparente), sem canvas: quadro 0 ou 1
  function coresVaral(regiao, quadro) {
    var W = VARAL_W, H = VARAL_H, M = VARAL_MADEIRA, B = VARAL_BANDEIRAS[regiao] || VARAL_BANDEIRAS.cerrado, cols = new Array(W * H).fill(null);
    function px(x, y, w, h, cor) { for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) if (j >= 0 && j < H) cols[j * W + mod(i, W)] = cor; }
    var x, p;
    // cerquinha: ripas de 3 px a cada 6, 8 de altura (uma ou outra mais baixa), com a ponta clara e um veio; a travessa
    for (x = 0; x < W; x += 6) {
      var alt = 8 - (hash2(x, 41) < 0.2 ? 1 : 0), y0 = H - alt;
      px(x, y0, 1, alt, M.clara); px(x + 1, y0, 1, alt, M.meio); px(x + 2, y0, 1, alt, M.escura);
      px(x, y0, 2, 1, M.luz);
      if (hash2(x, 43) < 0.3) px(x + 1, y0 + 2 + Math.floor(hash2(x, 44) * 3), 1, 2, M.escura);
    }
    px(0, H - 6, W, 1, M.clara); px(0, H - 5, W, 1, M.escura);
    for (x = 0; x < W; x += 6) { px(x, H - 6, 1, 1, M.luz); px(x + 2, H - 5, 1, 1, M.funda); }
    // postes a cada 64 px (3 de largura, da ponta ao chão) e o varal entre eles (barriga de 5 px), com 7 bandeirolas
    var LARG = [5, 5, 3, 3, 1, 1];
    for (p = 0; p < W / 64; p++) {
      var xp = 30 + p * 64;
      for (var u = 3; u < 64; u++) px(xp + u, 2 + Math.round(20 * (u / 64) * (1 - u / 64)), 1, 1, M.corda);
      for (var b = 0; b < 7; b++) {
        var ub = 8 + b * 8, yb = 3 + Math.round(20 * (ub / 64) * (1 - ub / 64)), cor = B[(p * 7 + b) % B.length];
        for (var r = 0; r < 6; r++) {
          // no quadro 1 a metade de baixo vai 1 px com o vento (e a ponta, 1 a mais nas bandeirolas ímpares)
          var w = LARG[r], dx = (5 - w) / 2 + (quadro === 1 && r >= 2 ? 1 : 0) + (quadro === 1 && r >= 4 && (b & 1) ? 1 : 0);
          px(xp + ub - 2 + dx, yb + r, w, 1, cor[0]);
          if (w > 1 || r === 5) px(xp + ub - 2 + dx + w - 1, yb + r, 1, 1, cor[1]);   // a sombra à direita
        }
      }
      px(xp, 1, 1, H - 1, M.clara); px(xp + 1, 1, 1, H - 1, M.meio); px(xp + 2, 1, 1, H - 1, M.funda);
      px(xp, 0, 3, 1, M.luz);
      for (var yv = 6; yv < H - 8; yv += 5) if (hash2(xp, yv) < 0.6) px(xp + 1, yv, 1, 2, M.escura);
    }
    return cols;
  }
  // os 2 quadros da camada na região e no clima (cache na região; fora do sol, pela LUT do clima, como as outras camadas)
  function varalDe(RG, clima) {
    var k = clima === 'sol' || !CLIMA_PALETA[clima] ? 'sol' : clima;
    RG.varal = RG.varal || {};
    if (RG.varal[k]) return RG.varal[k];
    if (!RG.varal.sol) RG.varal.sol = [0, 1].map(function (q) { return gridToCanvas(coresVaral(RG.id, q), VARAL_W, VARAL_H); });
    if (k !== 'sol') { var lut = lutClima(k); RG.varal[k] = RG.varal.sol.map(function (c) { return remapeia(c, lut); }); }
    return RG.varal[k];
  }
  function prepararVaral(id, climas) {
    var RG = regiaoPronta(id);
    if (!RG || typeof document === 'undefined') return false;
    (climas || []).forEach(function (c) { varalDe(RG, c); });
    return true;
  }
  // pré-desenha os climas da corrida (o game.js chama na largada, para a virada de clima não custar um quadro)
  function prepararRegiao(id, climas) {
    var RG = regiaoPronta(id);
    if (!RG) return false;
    (climas || []).forEach(function (c) { camadasNoClima(RG, c); });
    return true;
  }
  // o céu em 4 faixas da paleta com 2 linhas de pontilhado entre elas (guia §3: sem degradê suave); limites como na
  // amostra (0, 26, 64 e 100 de 128 até o chão), nas cores do clima
  var CEU_REGIAO = ['#4d65b4', '#4d9be6', '#8fd3ff', '#c7dcd0'];
  var ceuCache = new Map();
  // as 4 cores do céu no clima (pela LUT do céu: no nublado e na chuva, cinza de dia)
  function coresDoCeu(clima) { var lut = lutCeu(CLIMA_PALETA[clima] ? clima : 'sol'); return CEU_REGIAO.map(function (c) { return corClima(lut, c); }); }
  // o começo de cada faixa (pixels de arte do topo do céu): 0, 26, 64 e 100 de 128 até o chão; num céu mais alto que 128
  // (o celular em pé na Grade 2: ~36% da tela) as faixas esticam junto, até 3×, para a de cima não virar um bloco liso
  // (P0 de 2026-12-07). Até 128 de altura, as de sempre
  function faixasDoCeu(alto) {
    var f = Math.max(1, Math.min(3, alto / 128));
    return [0, 26, 64, 100].map(function (v) { return Math.round(alto - 128 * f + v * f); });
  }
  function ceuRegiao(clima, alto) {
    var cores = coresDoCeu(clima);
    var key = cores.join() + '|' + alto, c = ceuCache.get(key);
    if (c) return c;
    c = makeCanvas(4, Math.max(1, alto));
    var g = c.getContext('2d'), lim = faixasDoCeu(alto);
    for (var i = 0; i < 4; i++) {
      var y0 = i === 0 ? 0 : Math.max(0, lim[i]), y1 = i < 3 ? lim[i + 1] : alto;   // a 1ª faixa vai até o topo
      if (y1 <= 0) continue;
      g.fillStyle = cores[i]; g.fillRect(0, y0, 4, y1 - y0);
      if (i < 3 && y1 - 2 >= 0) {
        g.fillStyle = cores[i + 1]; g.fillRect(0, y1 - 2, 1, 1); g.fillRect(2, y1 - 2, 1, 1); g.fillRect(0, y1 - 1, 4, 1);
        g.fillStyle = cores[i]; g.fillRect(1, y1 - 1, 1, 1);
      }
    }
    if (ceuCache.size > 20) ceuCache.clear();
    ceuCache.set(key, c);
    return c;
  }
  // véu da névoa: pontilhado em xadrez de 50% na cor clara, de laneTop − 88 (rareando) até laneTop + 10 (guia §3)
  var veuCache = null;
  function veuNevoa(W, lt) {
    var key = W + '|' + lt;
    if (veuCache && veuCache.key === key) return veuCache.c;
    // (por ImageData: um fillRect por pixel passava do teto de chamadas do quadro em que a névoa aparece)
    var h = Math.max(1, lt + 10), w = Math.max(1, W), c = makeCanvas(w, h), g = c.getContext('2d');
    var img = g.createImageData(w, h), d = img.data, cor = hexToRgb('#c7dcd0');
    for (var y = Math.max(0, lt - 88); y < h; y++) {
      var r = y - (lt - 88);
      for (var x = y % 2; x < w; x += 2) if (r > 30 || hash2(x, y) < r / 30) {
        var i = (y * w + x) * 4; d[i] = cor[0]; d[i + 1] = cor[1]; d[i + 2] = cor[2]; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    veuCache = { key: key, c: c };
    return c;
  }
  var solRegiao = null;
  function solDaRegiao() {
    if (solRegiao) return solRegiao;
    var c = makeCanvas(23, 23), g = c.getContext('2d');
    for (var y = 0; y < 23; y++) for (var x = 0; x < 23; x++) {
      var d = Math.sqrt((x - 11) * (x - 11) + (y - 11) * (y - 11));
      if (d <= 7) g.fillStyle = '#ffffff';
      else if (d <= 9 || (d <= 11 && (x + y) % 2 === 0)) g.fillStyle = '#fbff86';
      else continue;
      g.fillRect(x, y, 1, 1);
    }
    return (solRegiao = c);
  }
  // a faixa de grama atrás da cerca de trás (16 de altura, 384 de largura, emenda nas pontas), presa à pista
  var gramaFaixa = null;
  function faixaGrama() {
    if (gramaFaixa) return gramaFaixa;
    var c = makeCanvas(384, 16), g = c.getContext('2d');
    g.fillStyle = '#239063'; g.fillRect(0, 0, 384, 16);
    for (var x = 0; x < 384; x++) {
      var t = hash2(x, 7);
      if (t < 0.35) { g.fillStyle = '#1ebc73'; g.fillRect(x, t < 0.12 ? 1 : 2, 1, 2); }
      if (hash2(x, 9) < 0.18) { g.fillStyle = '#165a4c'; g.fillRect(x, 14, 1, 2); }
    }
    return (gramaFaixa = c);
  }
  // Repetição do ladrilho (P0 de cenário e clima, 2026-12-07): na Grade 2 a tela tem 560 a 585 px de arte e as camadas
  // de 384 repetiam dentro dela (o mesmo moinho, o mesmo baobá duas vezes). Sem arte nova, as camadas do fundo e o
  // primeiro plano (CAMADAS_ESPELHO) alternam uma cópia direta e uma espelhada: o período vira 768 e a emenda continua
  // contínua (a coluna da ponta encosta nela mesma). O que vai por cima delas (o rotor, a fumaça) acompanha (Ambiente,
  // RegiaoViva.espelho). A arquibancada (uma a cada 2600 px), a faixa de grama e o varal (presos à pista) ficam como estão
  var ESPELHO_CAMADAS = true;
  var CAMADAS_ESPELHO = { nuvens: true, horizonte: true, meio: true, frente: true };
  function espelha(k) { return ESPELHO_CAMADAS && !!CAMADAS_ESPELHO[k]; }
  // camada repetida na horizontal, deslocada desloc pixels de arte (arredondado), com o topo em y (pixels do canvas);
  // esp: cópias alternadas espelhadas (período 2 × largura), a direta começando em −mod(desloc, 2 × largura)
  function camadaRepetida(ctx, img, desloc, y, W, P, esp) {
    var w = img.width * P, h = img.height * P, x;
    if (!esp) { for (x = -mod(Math.floor(desloc) * P, w); x < W; x += w) ctx.drawImage(img, x, y, w, h); return; }
    for (x = -mod(Math.floor(desloc) * P, 2 * w); x < W; x += 2 * w) {
      if (x + w > 0) ctx.drawImage(img, x, y, w, h);
      if (x + w < W) { ctx.save(); ctx.translate(x + 2 * w, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); ctx.restore(); }
    }
  }
  // a mesma camada só nas colunas [xa, xb) do canvas: um drawImage por emenda atravessada (1 ou 2), sem recorte
  // (no arco das curvas, um trecho de colunas por subida; guia §9: poucas chamadas por quadro). esp: como camadaRepetida
  // (a coluna u do período 2 × largura é a u da imagem na cópia direta e a 2 × largura − 1 − u na espelhada)
  function camadaColunas(ctx, img, desloc, y, xa, xb, P, esp) {
    var w = img.width, a = Math.round(xa / P), b = Math.round(xb / P), d = Math.floor(desloc);
    while (a < b) {
      var u = mod(a + d, esp ? 2 * w : w), inv = u >= w, sx = inv ? u - w : u, n = Math.min(b - a, w - sx);
      if (!inv) ctx.drawImage(img, sx, 0, n, img.height, a * P, y, n * P, img.height * P);
      else {
        ctx.save(); ctx.translate((a + n) * P, y); ctx.scale(-1, 1);
        ctx.drawImage(img, w - sx - n, 0, n, img.height, 0, 0, n * P, img.height * P); ctx.restore();
      }
      a += n;
    }
  }
  // onde vai o sol (pixels de arte da camada; o quadro dele tem SOL_LADO com o halo): à esquerda (a luz vem de cima e da
  // esquerda), ACIMA da faixa das nuvens, que começa em lt − 110 (P0 de 2026-12-07: em lt − 105 ele ficava atrás dela e só a
  // borda de baixo aparecia), e fora da caixa do HUD (hud = { w, h } em pixels de arte da pista: a placa do lugar e o
  // minimapa, no canto de cima à esquerda): abaixo dela se cabe, senão à direita dela. Céu baixo demais (sem lugar acima das
  // nuvens): o lugar de antes, desenhado por cima das nuvens (frente: true), também fora do HUD
  var SOL_LADO = 25, SOL_X = 99, NUVENS_TOPO = 110;
  function solNoCeu(lt, Wa, hud) {
    var teto = lt - NUVENS_TOPO - 3, x = SOL_X, y = teto - SOL_LADO, frente = false;
    // céu baixo (o PC deitado: ~118 de céu): o lugar de antes, mas por cima das nuvens (atrás delas, só a borda aparecia)
    if (y < 2) { y = lt - 105; teto = lt - 40; frente = true; }
    if (hud && hud.h > 0 && x < hud.w && y < hud.h) {
      if (hud.h + 3 + SOL_LADO <= teto) y = Math.max(y, hud.h + 3);
      else if (hud.w + 8 + SOL_LADO <= Wa - 4) x = hud.w + 8;
    }
    return { x: x, y: y, frente: frente };
  }
  // Fundo que não cabe (decisão B de 2026-12-07: o cenário no grão 2 tem o dobro da altura). Presas ao topo da pista, as
  // camadas pedem até ~125 pixels do cenário de céu acima da pista para o horizonte; no PC deitado (lt ~73) o céu e o
  // horizonte saíam por cima da tela e o meio enchia tudo. Conta pelo desenho de cada camada (topo = a 1ª linha com 10% de
  // pixels opacos, topoOpaco): quando o do horizonte fica acima de CEU_MIN, ele (com as nuvens e o sol) desce até lá (dH) e
  // o meio desce (dM) até o desenho dele começar na metade (FATIA_HZ) da faixa entre CEU_MIN e a faixa de grama (lt − 16):
  // os morros em cima, as árvores embaixo, o céu por cima de tudo. As camadas não esticam nem mudam de ordem; o pé delas
  // fica escondido atrás da grama e da pista. Nunca sobem; com céu bastante (o celular em pé), nada muda.
  // hz = { h, topo }, me = { h, topo, pos } (pixels do cenário; pos = posicao.meio da região)
  var CEU_MIN = 16, FATIA_HZ = 0.5;
  function fundoNaTela(lt, hz, me) {
    var hzTopo = lt - 32 - hz.h + (hz.topo || 0);
    if (hzTopo >= CEU_MIN) return { dH: 0, dM: 0 };
    var meTopo = lt + 26 + (me.pos || 0) - me.h + (me.topo || 0), alvoM = CEU_MIN + Math.round((lt - 16 - CEU_MIN) * FATIA_HZ);
    return { dH: CEU_MIN - hzTopo, dM: Math.max(0, alvoM - meTopo) };
  }
  // a 1ª linha da imagem com pelo menos 10% dos pixels opacos (alfa > 128); guardada na imagem (o alfa é o mesmo em
  // todos os climas: camadasNoClima só troca as cores). Sem canvas que leia pixels, 0
  function topoOpaco(img) {
    if (img.__topoOpaco != null) return img.__topoOpaco;
    var topo = 0;
    try {
      var c = makeCanvas(img.width, img.height), g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      var d = g.getImageData(0, 0, img.width, img.height).data;
      for (var y = 0; y < img.height; y++) {
        var n = 0;
        for (var x = 0; x < img.width; x++) if (d[(y * img.width + x) * 4 + 3] > 128) n++;
        if (n >= 0.1 * img.width) { topo = y; break; }
      }
    } catch (e) { topo = 0; }
    try { img.__topoOpaco = topo; } catch (e) { /* imagem congelada: conta de novo */ }
    return topo;
  }
  // o sol no céu baixo do fundo descido (fundoNaTela): o topo do desenho do horizonte em yHz; o sol encosta nele (o pé, 6
  // linhas, atrás dos morros), por cima das nuvens (elas desceram junto: atrás delas sobrava só a borda) e fora da caixa do
  // HUD (à direita dela)
  function solBaixo(yHz, Wa, hud) {
    var x = SOL_X, y = Math.max(0, yHz - SOL_LADO + 6);
    if (hud && hud.h > 0 && x < hud.w && y < hud.h && hud.w + 8 + SOL_LADO <= Wa - 4) x = hud.w + 8;
    return { x: x, y: y, frente: true };
  }
  // o fundo da região: céu, sol, nuvens, horizonte e meio (a arquibancada e a faixa de grama vêm depois, com o arco)
  // viv: a região viva (regiaoViva) ou null: as camadas paradas
  // hud = { w, h } (pixels de arte da pista): a caixa do HUD no canto de cima à esquerda (o sol foge dela)
  function fundoRegiao(ctx, RG, W, laneTop, camArt, t, weather, vento, P, viv, hud) {
    var lt = Math.round(laneTop / P), cm = camadasNoClima(RG, weather), Wa = Math.ceil(W / P);
    var hz = viv ? viv.camada('horizonte') : cm.horizonte, me = viv ? viv.camada('meio') : cm.meio;
    // sem lugar para as camadas acima da pista, o horizonte (com o céu, as nuvens e o sol) e o meio descem (fundoNaTela);
    // ltN = o "chão" do céu: as faixas, as nuvens e o sol contam a partir dele
    var hzTopo = topoOpaco(cm.horizonte);
    var FN = fundoNaTela(lt, { h: hz.height, topo: hzTopo }, { h: me.height, topo: topoOpaco(cm.meio), pos: (RG.posicao || {}).meio }), ltN = lt + FN.dH;
    ctx.drawImage(ceuRegiao(weather, ltN), 0, 0, 4, lt, 0, 0, W, lt * P);
    if (viv) viv.espelho = ESPELHO_CAMADAS;
    var dN = camArt * 0.04 - vento.dir * t * 3 * (vento.k.nuvem || 1);
    // céu alto (o celular em pé): mais faixas da mesma camada de nuvens acima da de sempre, mais lentas, deslocadas meia
    // camada e espelhadas, para o céu ter o que olhar (P0 de 2026-12-07; sem arte nova). Só onde ficam abaixo do HUD
    for (var nk = 1; nk <= 2; nk++) {
      var yN = ltN - NUVENS_TOPO - 46 * nk;
      if (yN + 18 <= (hud ? hud.h : 0)) break;
      camadaRepetida(ctx, cm.nuvens, dN * (1 - 0.3 * nk) + 192 * nk, yN * P, W, P, nk === 1);
    }
    // o sol à esquerda, acima das nuvens e fora do HUD (solNoCeu); vivo, o halo gira (4 quadros de 25 px, mesmo centro)
    // (com o fundo descido, o céu é a faixa acima do horizonte: o sol fica nela, com o pé atrás dos morros)
    var sol = weather === 'sol' ? (FN.dH ? solBaixo(lt - 32 - hz.height + hzTopo + FN.dH, Wa, hud) : solNoCeu(lt, Wa, hud)) : null;
    function desenhaSol() { if (viv) ctx.drawImage(viv.quadroSol(t), sol.x * P, sol.y * P, 25 * P, 25 * P); else ctx.drawImage(solDaRegiao(), (sol.x + 1) * P, (sol.y + 1) * P, 23 * P, 23 * P); }
    if (sol && !sol.frente) desenhaSol();
    if (viv) { viv.nuvens(ctx, dN, (ltN - NUVENS_TOPO) * P, W, P); viv.desenha('ceu', ctx, P, 0, ltN - 128, Wa, camArt); }
    else camadaRepetida(ctx, cm.nuvens, dN, (ltN - NUVENS_TOPO) * P, W, P, espelha('nuvens'));
    if (sol && sol.frente) desenhaSol();
    var yH = lt - 32 - hz.height + FN.dH, eH = espelha('horizonte');
    statsCeu.sol = sol; statsCeu.lt = lt; statsCeu.P = P; statsCeu.dH = FN.dH; statsCeu.dM = FN.dM; statsCeu.yH = yH;
    var xH = -mod(Math.floor(camArt * 0.1), (eH ? 2 : 1) * hz.width);
    if (viv) viv.desenha('antesHorizonte', ctx, P, xH, yH, Wa, camArt);
    camadaRepetida(ctx, hz, camArt * 0.1, yH * P, W, P, eH);
    if (viv) viv.desenha('horizonte', ctx, P, xH, yH, Wa, camArt);
    if (weather === 'nevoa') ctx.drawImage(veuNevoa(Math.ceil(W / P), lt), 0, 0, Math.ceil(W / P) * P, (lt + 10) * P);
    var yM = lt + 26 - me.height + ((RG.posicao || {}).meio || 0) + FN.dM, eM = espelha('meio');
    statsCeu.yM = yM;
    camadaRepetida(ctx, me, camArt * 0.3, yM * P, W, P, eM);
    if (viv) viv.desenha('meio', ctx, P, -mod(Math.floor(camArt * 0.3), (eM ? 2 : 1) * me.width), yM, Wa, camArt);
  }
  // para os testes: o sol do último quadro com a região ({ x, y, frente } em pixels de arte da camada, ou null) e o lt
  var statsCeu = { sol: null, lt: 0 };
  // o que drawTrack deixou para o primeiro plano do mesmo quadro (drawTrackFront): os trechos do arco das curvas
  var frenteQuadro = null;

  function drawTrack(ctx, o) {
    var W = o.width, Hh = o.height;
    var lanes = o.lanes || 6, laneH = o.laneH || 24, laneTop = o.laneTop || Math.round(Hh * 0.35);
    var ppm = Math.max(0.05, o.pxPerMeter || 4), cam = o.cameraX || 0, t = o.t || 0;
    var weather = skyKey(o.weather || 'sol'), surface = o.surface || 'grama';
    // Pb = o pixel de arte (o da pista e dos cavalos); P = o do cenário: Pb × o.mundo (decisão B de 2026-12-07: o jogo
    // manda o grão dos efeitos, 2). O arco, a subida e o HUD (o.hudH, o.hudCaixa) são medidos em Pb
    var Pb = o.pixel || Math.max(1, Math.round(laneH / 12)), mundo = o.mundo > 1 ? Math.round(o.mundo) : 1, P = Pb * mundo;
    var trackH = lanes * laneH, trackBottom = laneTop + trackH;
    // camPx: quanto o cenário já rolou, em pixels (texturas, cercas, camadas da região). Com a câmera que muda de escala
    // (o zoom da corrida), o jogo manda o rolar acumulado (o.camPx): cam × ppm daria um salto no fundo a cada mudança de ppm
    var camPx = o.camPx != null ? +o.camPx : cam * ppm, vento = ventoPista(o.wind);
    function sx(m) { return Math.round((m - cam) * ppm); }
    // o.perfil (medição, spike do teste de engine): soma o tempo de cada parte do desenho em o.perfil.soma[parte] e
    // guarda o pior em o.perfil.max[parte]; sem ele, nada é medido
    var PF = o.perfil || null, tPF = PF ? agoraMs() : 0;
    function pf(k) {
      if (!PF) return;
      var a = agoraMs(), d = a - tPF; tPF = a;
      PF.soma[k] = (PF.soma[k] || 0) + d; if (!(PF.max[k] >= d)) PF.max[k] = d;
    }
    // com uma subida na tela, a pista inteira vai para a tela à parte e é colada no fim com o relevo (compoeRelevo)
    var alvoRel = null, liftCol = null;
    if ((o.hills || []).length && o.hillRelief !== false && o.relevo !== 'copia' && typeof document !== 'undefined' && document.createElement) {
      liftCol = function (x) { return hillLiftAt(cam + (x + P / 2) / ppm, o.hills, o.hillMaxLift, o.hillScale, mundo) * Pb; };
      for (var xq = 0; xq < W; xq += P) if (liftCol(xq) > 0) { alvoRel = ctx; ctx = telaFora(W, Hh); break; }
    }
    crisp(ctx);
    // (weather junta a névoa ao nublado, para o cenário por código; a troca de paleta da região usa o clima de verdade)
    var clima = o.weather || 'sol', RG = regiaoPronta(o.regiao), camArt = camPx / P, lutRG = RG ? lutClima(clima) : null;
    function K(c) { return corClima(lutRG, c); }   // com a região, a cor da cerca e do chão no clima (troca de paleta)
    // V4: as divisórias das raias acompanham o degrau de leitura do piso; se ainda ficarem a menos de 10 de L* do chão,
    // viram uma linha 2 degraus mais escura que ele (o chão mais claro engolia o tracejado claro)
    var divisoria = null;
    function corDivisoria() {
      if (divisoria) return divisoria;
      if (RG && luzApi()) return (divisoria = corDaDivisoria(surface, clima));
      var SCd = SURF[surface] || SURF.grama, Lzd = luzApi(), pd = RG ? passoLeitura(surface, clima) : 0, d = K(SCd.lite);
      if (!Lzd || !RG) return (divisoria = d);
      if (pd) d = Lzd.degrau(d, pd);
      var ch = corDoPiso(surface, clima, o.regiao);
      if (Math.abs(Lzd.claridade(d) - Lzd.claridade(ch)) < 10) d = Lzd.degrau(ch, -2);
      return (divisoria = d);
    }
    frenteQuadro = null;
    // a região viva: o.vivo (o jogo manda falso em movimento reduzido); um passo por quadro, no tempo t
    var viv = RG && o.vivo ? regiaoViva(RG, clima) : null;
    statsViva.usada = viv ? RG.id + '|' + clima : null;
    if (viv) {
      var dtv = viv.tAnt == null ? 1 / 60 : Math.min(0.1, Math.max(0, t - viv.tAnt));
      viv.tAnt = t; viv.atualiza(t, dtv, o.wind);
    }
    // (a caixa do HUD vem em Pb: no cenário, em pixels dele)
    var hudC = o.hudCaixa ? { w: Math.ceil(o.hudCaixa.w / mundo), h: Math.ceil(o.hudCaixa.h / mundo) } : null;
    if (RG) fundoRegiao(ctx, RG, W, laneTop, camArt, t, clima, vento, P, viv, hudC);

    // --- céu em faixas (sem a região: o cenário por código de antes)
    var sky = SKY[weather] || SKY.sol;
    var horizon = laneTop - 22 * P; // linha do chão atrás da arquibancada
    var bandH = Math.ceil(horizon / sky.length / P) * P;
    if (!RG) {
    for (var b = 0; b < sky.length; b++) { ctx.fillStyle = sky[b]; ctx.fillRect(0, b * bandH, W, bandH + 1); }
    if (horizon > sky.length * bandH) { ctx.fillStyle = sky[sky.length - 1]; ctx.fillRect(0, sky.length * bandH, W, horizon - sky.length * bandH); }

    // sol de fundo
    if (weather === 'sol') {
      var sunX = Math.round(W * 0.82), sunY = Math.round(Math.max(10 * P, horizon * 0.25)), r = 7 * P;
      ctx.fillStyle = 'rgba(255,240,180,0.35)';
      ctx.fillRect(sunX - r - 3 * P, sunY - r + 2 * P, 2 * r + 6 * P, 2 * r - 4 * P);
      ctx.fillRect(sunX - r + 2 * P, sunY - r - 3 * P, 2 * r - 4 * P, 2 * r + 6 * P);
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(sunX - r, sunY - r + 2 * P, 2 * r, 2 * r - 4 * P);
      ctx.fillRect(sunX - r + 2 * P, sunY - r, 2 * r - 4 * P, 2 * r);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sunX - r + 3 * P, sunY - r + 2 * P, 3 * P, 2 * P);
    }

    // nuvens de fundo
    var nClouds = weather === 'sol' ? 3 : isDim(weather) ? 7 : 9;
    for (var ci = 0; ci < nClouds; ci++) {
      var cc = cloudCanvas(ci % 5, P, weather);
      var span = W + cc.width * 2;
      var cxp = mod(hash(ci + 40) * span - camPx * 0.02 + vento.dir * t * (3 + ci % 3) * P * vento.k.nuvem, span) - cc.width;
      var cyp = Math.round((0.08 + 0.55 * hash(ci + 70)) * (horizon - 30 * P));
      if (weather !== 'sol') cyp = Math.round((hash(ci + 70) * 0.6) * (horizon - 30 * P));
      ctx.drawImage(cc, Math.round(cxp), Math.max(0, cyp));
    }

    // montanhas distantes e colinas
    var HC = HILLS[weather] || HILLS.sol;
    // uma coluna de P pixels por pixel de arte; colunas vizinhas de mesma altura saem num fillRect só
    // (~240 por quadro nas três serras em vez de 3 × W/P)
    function ridge(par, base, amp, freq, col, seedOff) {
      ctx.fillStyle = col;
      var off = camPx * par, xa = 0, ha = 0, x;
      for (x = 0; x < W; x += P) {
        var wx = (x + off) / P;
        var hgt = base + amp * (0.65 * vnoise(wx * freq + seedOff) + 0.35 * vnoise(wx * freq * 3.1 + seedOff * 2));
        hgt = Math.round(hgt) * P;
        if (hgt !== ha) { if (x > xa) ctx.fillRect(xa, horizon - ha, x - xa, ha); xa = x; ha = hgt; }
      }
      if (x > xa) ctx.fillRect(xa, horizon - ha, x - xa, ha);
    }
    ridge(0.03, 8, 22, 0.012, HC.far, 10);
    ridge(0.08, 4, 14, 0.02, HC.mid, 50);
    // copas de árvores na colina próxima
    ridge(0.15, 2, 6, 0.08, HC.near, 90);
    }

    pf('fundo');
    // --- curvas (o.curves): arco da pista NA TELA (RaceFx.curveOffsetTela, "as pontas mais altas"). Com o meio da
    // tela numa curva, a cerca, as raias e os cavalos (no game.js, com o mesmo camTela) sobem até 20 px de arte
    // nas pontas da tela e a arquibancada 10/6 disso; placas "CURVA" na cerca. Precisa do fx.js (RaceFx); sem ele
    // a pista fica reta.
    var curves = o.curves || [];
    var FXc = curves.length ? curvaApi() : null, arco = false;
    var camTela = { c: cam + W / ppm / 2, meia: W / ppm / 2 };
    if (FXc) arco = -FXc.curveOffset(curves, camTela.c) > 0;
    // quanto sobe (pixels de arte, ≥ 0) no metro m: k = 1 para a cerca e as raias, 10/6 para a arquibancada.
    // o.curveScale (≥ 0, padrão 1) encolhe o arco quando falta espaço acima da pista (como hillMaxLift) e, na Grade 2,
    // passa de 1 (até kHud) para o arco ter na tela a altura de antes
    // (acima de 1, o arco anda em degraus de round(curveScale) pixels, como a subida: o mesmo número de trechos de antes)
    // Com o cenário no grão (o.mundo), o arco é medido em Pb (a mesma altura na tela de antes), em degraus de passoGrao
    // (múltiplos do grão), e arcoEm devolve pixels do cenário (P): o resto do desenho multiplica por P como antes
    var escArco = o.curveScale >= 0 ? +o.curveScale : 1, passoArco = passoGrao(escArco, mundo);
    function arcoEm(m, k) { return arco ? Math.round(-FXc.curveOffsetTela(curves, m, camTela) * (k * escArco) / passoArco) * passoArco / mundo || 0 : 0; }
    // trechos de colunas com a mesma subida: [xa, xb, dy em pixels de arte]
    function trechosArco(k) {
      var out = [], xa = 0, dyA = null;
      for (var x = 0; x < W; x += P) {
        var dy = arcoEm(cam + (x + P / 2) / ppm, k);
        if (dy !== dyA) { if (dyA !== null) out.push([xa, x, dyA]); xa = x; dyA = dy; }
      }
      out.push([xa, W, dyA || 0]);
      return out;
    }

    // arquibancada (tile repetido). Atrás dela, abaixo do horizonte, o pé das colinas (as frestas entre as
    // arquibancadas são transparentes; sem isso ficava o quadro anterior)
    var HCn = (HILLS[weather] || HILLS.sol).near;
    var gramC = weather === 'chuva' ? '#3f6a3c' : isDim(weather) ? '#4a7c44' : '#58944a';
    if (RG) {
      // a da região: um objeto a cada 2600 px da paralaxe 0,75 (a primeira 60 px depois da largada); na curva sobe
      // como a de código (10/6 do arco da cerca), cada trecho de colunas recortado
      var CMc = camadasNoClima(RG, clima), ar = viv ? viv.camada('arquibancada') : CMc.arquibancada, arW = ar.width * P, arY = laneTop - (6 + ar.height) * P, PER_AR = 2600 * P;
      var arCima = viv && viv.tem('arquibancada');
      var arX0 = -mod(Math.floor(camArt * 0.75) * P, PER_AR) + 60 * P;
      var arTr = arco ? trechosArco(FXc.CURVA.arquibancada / FXc.CURVA.arco) : [[0, W, 0]];
      for (var ati = 0; ati < arTr.length; ati++) {
        var atr = arTr[ati];
        for (var axx = arX0 - PER_AR; axx < W; axx += PER_AR) {
          var ca = Math.max(axx, atr[0]), cb = Math.min(axx + arW, atr[1]);   // só as colunas do trecho (sem recorte)
          if (cb > ca) ctx.drawImage(ar, (ca - axx) / P, 0, (cb - ca) / P, ar.height, ca, arY - atr[2] * P, cb - ca, ar.height * P);
          // o que vai por cima dela (varais de bandeirolas): recortado no trecho quando o arco o divide
          if (arCima && cb + 12 * P > ca) {
            var corta = arTr.length > 1;
            if (corta) { ctx.save(); ctx.beginPath(); ctx.rect(atr[0], 0, atr[1] - atr[0], laneTop); ctx.clip(); }
            viv.desenha('arquibancada', ctx, P, Math.round(axx / P), Math.round(arY / P) - atr[2], Math.ceil(W / P), camArt);
            if (corta) ctx.restore();
          }
        }
      }
    } else {
    ctx.fillStyle = HCn; ctx.fillRect(0, horizon, W, laneTop - 4 * P - horizon);
    var frame = Math.floor(t * 3) % 2;
    var st = standTile(weather, frame);
    var stW = st.width * P, stH = st.height * P;
    var stY = laneTop - 4 * P - stH;
    var stOff = mod(camPx * 0.35, stW);
    var flagDim = weather === 'chuva' ? 0.35 : isDim(weather) ? 0.15 : 0;
    // desenha as arquibancadas que tocam as colunas [xa, xb), dy pixels de arte acima do lugar
    function arquibancadas(xa, xb, dy) {
      var y = stY - dy * P;
      for (var sxp = -stOff; sxp < W; sxp += stW) {
        var x0s = Math.round(sxp);
        if (x0s + stW + 8 * P <= xa || x0s - 8 * P >= xb) continue;
        ctx.drawImage(st, x0s, y, stW, stH);
        for (var fi = 0; fi < FLAGS.x.length; fi++) {
          var fxm = x0s + FLAGS.x[fi] * P;
          if (fxm + 7 * P < xa || fxm - 7 * P > xb) continue;
          var fc = FLAGS.cores[(FLAGS.x[fi] >> 4) % FLAGS.cores.length];
          drawFlagCloth(ctx, fxm, y, P, flagDim ? shade(fc, flagDim) : fc, vento.k, vento.dir, t, fi * 0.9);
        }
      }
    }
    var stTrechos = arco ? trechosArco(FXc.CURVA.arquibancada / FXc.CURVA.arco) : null;
    if (!stTrechos || (stTrechos.length === 1 && !stTrechos[0][2])) arquibancadas(0, W, 0);
    else {
      // na curva, cada trecho de colunas desliza para cima (recortado); o vão que sobra embaixo é gramado
      for (var sti = 0; sti < stTrechos.length; sti++) {
        var tr = stTrechos[sti];
        ctx.save();
        ctx.beginPath(); ctx.rect(tr[0], 0, tr[1] - tr[0], laneTop - 4 * P); ctx.clip();
        if (tr[2]) { ctx.fillStyle = HCn; ctx.fillRect(tr[0], horizon - tr[2] * P, tr[1] - tr[0], tr[2] * P); }
        arquibancadas(tr[0], tr[1], tr[2]);
        if (tr[2]) { ctx.fillStyle = gramC; ctx.fillRect(tr[0], laneTop - 4 * P - tr[2] * P, tr[1] - tr[0], tr[2] * P); }
        ctx.restore();
      }
    }

    // gramado entre arquibancada e pista
    ctx.fillStyle = gramC;
    ctx.fillRect(0, laneTop - 4 * P, W, 4 * P);
    }

    pf('arquibancada');
    // --- faixa da pista no arco das curvas: da cerca externa à interna, tudo sobe dyX(x) pixels do canvas na
    // coluna x (0 fora das curvas). Peças por coluna (postes, tracejados, placas) usam dyX; faixas de largura
    // total são desenhadas por trecho de colunas (faixaLarga); o piso, recortado por trecho.
    var trA = arco ? trechosArco(1) : null;
    if (trA && trA.length === 1 && !trA[0][2]) trA = null;
    function dyX(x) { return trA ? arcoEm(cam + (Math.floor(x / P) * P + P / 2) / ppm, 1) * P : 0; }
    function faixaLarga(y, h) {
      if (!trA) { ctx.fillRect(0, y, W, h); return; }
      for (var i = 0; i < trA.length; i++) ctx.fillRect(trA[i][0], y - trA[i][2] * P, trA[i][1] - trA[i][0], h);
    }
    // camada presa à pista (paralaxe k) em y, acompanhando o arco: um recorte por trecho de colunas
    function camadaNoArco(img, k, y) {
      if (!trA) { camadaRepetida(ctx, img, camArt * k, y, W, P); return; }
      for (var i = 0; i < trA.length; i++) camadaColunas(ctx, img, camArt * k, y - trA[i][2] * P, trA[i][0], trA[i][1], P);
    }
    if (RG) {
      camadaNoArco(camadasNoClima(RG, clima).grama || faixaGrama(), 1, laneTop - 16 * P);
      // a cerquinha e o varal de bandeirolas, na frente da grama e atrás da placa, da biruta e da cerca de trás; as
      // bandeirolas batem a 4 quadros por segundo (paradas em movimento reduzido)
      camadaNoArco(varalDe(RG, clima)[o.vivo ? Math.floor(t * 4) & 1 : 0], 1, laneTop - (VARAL_H + VARAL_PE) * P);
      // placa pendurada e biruta atrás da cerca de trás (vivas), subindo com o arco no x de cada uma
      if (viv) viv.desenha('cerca', ctx, P, -Math.floor(camArt), Math.round(laneTop / P), Math.ceil(W / P), camArt, function (xa) { return arcoEm(cam + (xa * P + P / 2) / ppm, 1); });
      frenteQuadro = { RG: RG, clima: clima, trA: trA, camArt: camArt, P: P, W: W, H: Hh, y: trackBottom - 3 * P, viv: viv };
    }

    pf('grama');
    // --- superfície da pista
    var artH = Math.ceil(trackH / P);
    var tile = surfaceTile(surface, RG ? clima : weather, artH, !!RG);
    var tw = tile.width * P;
    var tOff = mod(camPx, tw);
    function piso(xa, xb, dy) {
      // (o ladrilho da região é mais alto que a pista: só as linhas da pista; se um dia a pista passar dele, repete)
      for (var ty = 0; ty < artH; ty += tile.height) {
        var th = Math.min(tile.height, artH - ty);
        for (var tx = -tOff; tx < W; tx += tw) if (tx + tw > xa && tx < xb) ctx.drawImage(tile, 0, 0, tile.width, th, Math.round(tx), laneTop - dy + ty * P, tw, th * P);
      }
    }
    if (!trA) piso(0, W, 0);
    else {
      for (var pti = 0; pti < trA.length; pti++) {
        var ptr = trA[pti];
        ctx.save(); ctx.beginPath(); ctx.rect(ptr[0], 0, ptr[1] - ptr[0], Hh); ctx.clip();
        piso(ptr[0], ptr[1], ptr[2] * P);
        ctx.restore();
      }
    }

    // divisórias de raia
    var SC = SURF[surface] || SURF.grama;
    for (var l = 1; l < lanes; l++) {
      var ly = laneTop + l * laneH;
      ctx.fillStyle = corDivisoria();
      var dash = 6 * P, gap = 4 * P, dOff = mod(camPx, dash + gap);
      for (var dx = -dOff; dx < W; dx += dash + gap) ctx.fillRect(Math.round(dx), ly - Math.floor(P / 2) - dyX(dx + dash / 2), dash, Math.max(1, Math.floor(P / 2) || 1));
    }
    // borda escura no topo da pista (sombra da cerca)
    ctx.fillStyle = K(SC.dark); faixaLarga(laneTop, P);
    // raia destacada (a do jogador): faixa dourada translúcida com bordas tracejadas
    var hl = o.highlightLane;
    if (hl != null && hl >= 0 && hl < lanes) {
      var hly = laneTop + hl * laneH;
      // (com a região, sem o véu translúcido: só os tracejados, em ouro sólido)
      if (!RG) { ctx.fillStyle = 'rgba(242,194,48,0.12)'; faixaLarga(hly, laneH); }
      ctx.fillStyle = RG ? K('#f9c22b') : 'rgba(242,194,48,0.6)';
      var hd = 4 * P, hOff = mod(camPx, hd * 2);
      for (var hlx = -hOff; hlx < W; hlx += hd * 2) {
        var hdy = dyX(hlx + hd / 2);
        ctx.fillRect(Math.round(hlx), hly - hdy, hd, P); ctx.fillRect(Math.round(hlx), hly + laneH - P - hdy, hd, P);
      }
    }

    pf('piso e raias');
    // --- subidas
    var hills = o.hills || [];
    // as tiras da hachura saem já no 1º quadro da corrida (a contagem da largada) e a cada troca de clima, não no 1º
    // quadro de uma subida (montar custava ~28 ms naquele quadro no celular)
    // o.grao (inteiro, padrão 1): a hachura em células de grao × grao pixels de arte. Na Grade 2 o jogo manda o grão
    // das partículas (FX.GRAO = 2): com 1 px de arte (0,67 px de CSS no celular) a listra virava um chuvisco cinza
    var PH = (o.grao > 1 ? Math.round(o.grao) : 1) * P;
    // Com a região, a subida NÃO tem hachura (pedido do Vinicius, 2026-12-08: "Remova esse serrilhado"). A listra de 1
    // célula em diagonal, no tom escuro do piso (SC.dark no clima: a cor do contato da sombra, ou o contorno 2e222f na
    // chuva; ΔL* de −18 a −45 do chão), lia como uma escada de pixels escuros atravessando a pista. A subida fica dita
    // pelo relevo (a pista e os cavalos sobem em degraus), pelas linhas amarelas de início e fim, pela placa ▲SUBIDA e
    // pelo minimapa. Sem a região (desenho por código), a hachura branca a 7% de antes.
    var semHa = o.semHachura || !hachuraDaSubida(surface, clima, !!RG);
    if (hills.length && !semHa && o.hachura !== 'padrao' && typeof document !== 'undefined') {
      hachuraTira(PH, false, W, trackH); hachuraTira(PH, true, W, trackH);
    }
    for (var hi = 0; hi < hills.length; hi++) {
      var a = sx(hills[hi][0]), bb = sx(hills[hi][1]);
      if (bb < -60 * P || a > W + 60 * P) continue;
      var x0 = Math.max(0, a), x1 = Math.min(W, bb);
      if (x1 > x0) {
        if (!RG) { ctx.fillStyle = 'rgba(40,20,10,0.22)'; ctx.fillRect(x0, laneTop, x1 - x0, trackH); }
        // hachura diagonal ancorada no mundo
        if (!semHa) hachura(ctx, hachuraFaixa(x0, x1, camPx, PH), laneTop, trackH, PH, o.hachura === 'padrao');
      }
      // linhas amarelas de início/fim
      ctx.fillStyle = '#f9c22b';
      for (var ly2 = laneTop; ly2 < trackBottom; ly2 += 4 * P) {
        if (a >= 0 && a < W) ctx.fillRect(a, ly2, P, 2 * P);
        if (bb >= 0 && bb < W) ctx.fillRect(bb, ly2, P, 2 * P);
      }
    }

    pf('subidas');
    // --- curvas: linhas tracejadas de início e fim (o arco e as placas na cerca dizem que é curva)
    for (var cvi = 0; cvi < curves.length; cvi++) {
      var ca = sx(curves[cvi][0]), cb = sx(curves[cvi][1]);
      if (cb < -60 * P || ca > W + 60 * P) continue;
      ctx.fillStyle = '#8fd3ff';
      for (var ly3 = laneTop; ly3 < trackBottom; ly3 += 4 * P) {
        if (ca >= 0 && ca < W) ctx.fillRect(ca, ly3, P, 2 * P);
        if (cb >= 0 && cb < W) ctx.fillRect(cb, ly3, P, 2 * P);
      }
    }

    pf('curvas');
    // --- marcas de distância (linhas na pista)
    var ev = Math.max(10, o.distanceMarkersEvery || 200);
    var finishM = o.finishM || 1000;
    var mStart = Math.max(ev, Math.ceil((cam - 40 / ppm) / ev) * ev);
    var mEnd = cam + (W + 80) / ppm;
    for (var mm = mStart; mm <= mEnd; mm += ev) {
      if (mm >= finishM) break;
      var mx = sx(mm), mdy = dyX(mx);
      ctx.fillStyle = corDivisoria();
      for (var my = laneTop; my < trackBottom; my += 3 * P) ctx.fillRect(mx, my - mdy, P, P * 2);
    }
    // largada
    var sx0 = sx(0);
    if (sx0 > -10 && sx0 < W + 10) { ctx.fillStyle = '#ffffff'; ctx.fillRect(sx0, laneTop - dyX(sx0), P, trackH); }

    // --- linha de chegada quadriculada
    var fx = sx(finishM);
    if (fx > -40 * P && fx < W + 40 * P) {
      var sq = 2 * P, fdy = dyX(fx);
      for (var fy = laneTop, k = 0; fy < trackBottom; fy += sq, k++) {
        for (var col = 0; col < 2; col++) {
          ctx.fillStyle = (k + col) % 2 ? '#ffffff' : '#2e222f';
          ctx.fillRect(fx + col * sq, fy - fdy, sq, Math.min(sq, trackBottom - fy));
        }
      }
    }

    pf('marcas e chegada');
    // --- cercas (externa em cima, interna embaixo)
    function rail(y, postsUp) {
      // postes a cada 4 m
      var every = 4, ps = Math.floor((cam - 8) / every) * every;
      for (var pm = ps; pm < cam + W / ppm + 8; pm += every) {
        var pxp = sx(pm);
        ctx.fillStyle = K('#9babb2');
        ctx.fillRect(pxp, y - (postsUp ? 6 * P : 0) - dyX(pxp), P, 6 * P);
      }
      ctx.fillStyle = K('#2e222f'); faixaLarga(y - 6 * P - P, P);
      ctx.fillStyle = K('#ffffff'); faixaLarga(y - 6 * P, 2 * P);
      ctx.fillStyle = K('#9babb2'); faixaLarga(y - 4 * P, P);
      ctx.fillStyle = RG ? K('#165a4c') : 'rgba(0,0,0,0.25)'; faixaLarga(y - 3 * P, P);
    }
    rail(laneTop, true);

    pf('cerca de cima');
    // --- cerca interna e gramado interno (na curva o gramado começa mais acima: o rodapé fica maior)
    // (com a região, chão de terra escura: o primeiro plano, drawTrackFront, cobre quase tudo)
    var innerC = RG ? K('#4c3e24') : weather === 'chuva' ? '#355c38' : isDim(weather) ? '#41703f' : '#4c8a44';
    ctx.fillStyle = innerC;
    if (!trA) ctx.fillRect(0, trackBottom, W, Hh - trackBottom);
    else for (var iti = 0; iti < trA.length; iti++) ctx.fillRect(trA[iti][0], trackBottom - trA[iti][2] * P, trA[iti][1] - trA[iti][0], Hh - trackBottom + trA[iti][2] * P);
    // tufos e flores do gramado interno
    var inOff = camPx;
    for (var gi = 0; !RG && gi < 40; gi++) {
      var gw = 1200;
      var gx = mod(hash(gi + 300) * gw - inOff, gw);
      if (gx > W) continue;
      var gy = trackBottom + 4 * P + Math.round(hash(gi + 400) * Math.max(1, (Hh - trackBottom - 8 * P) / P)) * P;
      if (gy > Hh - 2 * P) continue;
      gy -= dyX(gx);
      ctx.fillStyle = weather === 'chuva' ? '#2c4c2e' : '#3a7238';
      var tufo = Math.round(vento.k.grama * (0.55 + 0.45 * Math.sin(t * vento.k.freq * 0.6 + gi))) * vento.dir * P;
      ctx.fillRect(Math.round(gx), gy, P, 2 * P); ctx.fillRect(Math.round(gx) + 2 * P, gy, P, 2 * P);
      ctx.fillRect(Math.round(gx) + 2 * P + tufo, gy - P, P, P);
      if (gi % 4 === 0) { ctx.fillStyle = gi % 8 ? '#f2e04a' : '#f0f0f0'; ctx.fillRect(Math.round(gx) + P, gy - 2 * P, P, P); }
    }
    ctx.fillStyle = K(SC.dark); faixaLarga(trackBottom, P);
    // cerca interna (postes para baixo)
    var every2 = 4, ps2 = Math.floor((cam - 8) / every2) * every2;
    for (var pm2 = ps2; pm2 < cam + W / ppm + 8; pm2 += every2) {
      var px2 = sx(pm2);
      ctx.fillStyle = K('#9babb2'); ctx.fillRect(px2, trackBottom + P - dyX(px2), P, 4 * P);
    }
    ctx.fillStyle = K('#ffffff'); faixaLarga(trackBottom + P, 2 * P);
    ctx.fillStyle = K('#2e222f'); faixaLarga(trackBottom + 3 * P, P);
    // grama da borda: folhinhas logo abaixo da cerca interna, presas ao mundo, deitando com o vento
    if (!RG && Hh - trackBottom >= 8 * P) {
      var gBase = weather === 'chuva' ? '#4a7a48' : isDim(weather) ? '#5a8c52' : '#6aa85a';
      var gPonta = weather === 'chuva' ? '#5f8f5a' : isDim(weather) ? '#76a468' : '#8cc46a';
      var camArt = camPx / P, g0 = Math.floor(camArt / 5) * 5;
      for (var gw2 = g0; (gw2 - camArt) * P < W; gw2 += 5) {
        var gh = hash(gw2 * 7 + 3);
        if (gh < 0.3) continue;
        var gx2 = Math.round((gw2 - camArt) * P), alto = gh > 0.75 ? 3 : 2;
        var ginga = Math.round(vento.k.grama * (0.55 + 0.45 * Math.sin(t * vento.k.freq * 0.6 + gw2 * 0.37))) * vento.dir;
        var yb = trackBottom + 6 * P - dyX(gx2);
        ctx.fillStyle = gBase; ctx.fillRect(gx2, yb, P, P);
        ctx.fillRect(gx2 + Math.round(ginga / 2) * P, yb - P, P, P);
        if (alto === 3) { ctx.fillStyle = gPonta; ctx.fillRect(gx2 + ginga * P, yb - 2 * P, P, P); }
      }
    }
    if (fx > -10 && fx < W + 10) { ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, trackBottom - dyX(fx), 2 * P, 8 * P); }

    pf('interno');
    // --- placas (depois do campo interno; nenhuma passa da cerca para baixo), acompanhando a cerca no arco
    // Placas do mundo numa escala de pixel só, a da pista (P0 de cenário e clima, 2026-12-07). Na Grade 2 elas saíam
    // ampliadas o.placaK = round(k) vezes: no PC (pista 2 px, HUD 3 px) eram um 3º tamanho de pixel, 4 px. Agora o pixel é
    // sempre P; quando a pista é mais fina que a interface (o.placaFonte = 'g11'), a letra é a Galmuri11 Bold no tamanho
    // nativo e o poste, a placa e a bandeira crescem na proporção dela (UP = 1,6 da medida de antes, arredondada para o
    // pixel), com contorno e detalhes de 1 px. Sem placaFonte: a Galmuri7 e as medidas de sempre (UP = 1)
    var FONTE_PL = o.placaFonte === 'g11' ? 'g11' : 'g7', UP = FONTE_PL === 'g11' ? 1.6 : 1;
    function U(n) { return Math.round(n * UP) * P; }
    var PB = Math.max(P, U(1));   // a largura do poste
    function placa(cx, top, texto, bg, fg) { return drawBoard(ctx, cx, top, texto, P, bg, fg, FONTE_PL, U(9)); }
    // o topo desenhado de uma placa (com a borda) cujo pé fica em top + U(9)
    function topoPlaca(top) { return FONTE_PL === 'g11' ? top + U(9) - (alturaPlaca(FONTE_PL) + 1) * P : top - 3 * P; }
    // placas de distância sobre a cerca externa
    for (var m2 = mStart; m2 <= mEnd; m2 += ev) {
      if (m2 >= finishM) break;
      var bx = sx(m2), bdy = dyX(bx);
      ctx.fillStyle = '#c7dcd0'; ctx.fillRect(bx, laneTop - U(18) - bdy, PB, U(18));
      ctx.fillStyle = '#b33831';
      for (var sy2 = laneTop - U(18); sy2 < laneTop - U(6); sy2 += U(4)) ctx.fillRect(bx, sy2 - bdy, PB, U(2));
      placa(bx, laneTop - U(28) - bdy, m2 + 'm', '#c7dcd0', '#2e222f');
    }
    // placas de subida
    for (var h2 = 0; h2 < hills.length; h2++) {
      var ha = sx(hills[h2][0]), hb = sx(hills[h2][1]);
      if (ha > -40 * PB && ha < W + 40 * PB) {
        ctx.fillStyle = '#4c3e24'; ctx.fillRect(ha, laneTop - U(16), PB, U(16));
        var bd = placa(ha, laneTop - U(26), 'SUBIDA', '#f9c22b', '#2e222f');
        // rampinha (degraus de U(1), na proporção da placa)
        ctx.fillStyle = '#2e222f';
        for (var q = 0; q < 4; q++) ctx.fillRect(bd.x + bd.w + U(2) + q * U(1), bd.y + bd.h - U(1) - q * U(1), U(1), (q + 1) * U(1));
      }
      if (hb > -40 * PB && hb < W + 40 * PB) {
        ctx.fillStyle = '#4c3e24'; ctx.fillRect(hb, laneTop - U(12), PB, U(12));
        placa(hb, laneTop - U(22), 'FIM', '#f9c22b', '#2e222f');
      }
    }
    // placas de curva: CURVA no poste do início, FIM no do fim e, ao longo da curva, placas "CURVA" presas
    // à cerca a cada CURVA_PLACA_M (ancoradas no mundo; longe das pontas e dos postes de distância)
    // V3 (versão D): nenhuma placa com o topo sob o HUD (o.hudH, em pixels de arte; a tela só passa no layout compacto, onde
    // o HUD é uma barra da largura toda e a cerca de trás fica colada nele; no largo são placas soltas). topoPlaca: o topo
    // desenhado, com a borda
    var hudH = o.hudH || 0;
    function placaLivre(top) { return topoPlaca(top) / Pb >= hudH; }
    placasCurva = [];
    for (var c2 = 0; c2 < curves.length; c2++) {
      var ka = sx(curves[c2][0]), kb = sx(curves[c2][1]);
      if (kb < -40 * PB || ka > W + 40 * PB) continue;
      var c2a = curves[c2][0], c2b = curves[c2][1];
      var mp0 = Math.ceil(Math.max(c2a + 15, cam - 30 * PB / ppm) / CURVA_PLACA_M) * CURVA_PLACA_M;
      for (var mp = mp0; mp < c2b - 15 && mp < cam + (W + 30 * PB) / ppm; mp += CURVA_PLACA_M) {
        var dm = mod(mp, ev);
        if (dm < 8 || dm > ev - 8) continue;
        var mpx = sx(mp), mtop = laneTop - U(12) - dyX(mpx);
        if (!placaLivre(mtop)) continue;
        placa(mpx, mtop, 'CURVA', '#8fd3ff', '#2e222f');
        placasCurva.push({ tipo: 'cerca', m: mp, y: topoPlaca(mtop) / Pb });
      }
      if (ka > -40 * PB && ka < W + 40 * PB) {
        if (placaLivre(laneTop - U(26))) {   // sem placa, sem o poste (não fica um poste pelado)
          ctx.fillStyle = '#484a77'; ctx.fillRect(ka, laneTop - U(16), PB, U(16));
          placa(ka, laneTop - U(26), 'CURVA', '#8fd3ff', '#2e222f');
          placasCurva.push({ tipo: 'inicio', m: c2a, y: topoPlaca(laneTop - U(26)) / Pb });
        }
      }
      if (kb > -40 * PB && kb < W + 40 * PB) {
        if (placaLivre(laneTop - U(22))) {
          ctx.fillStyle = '#484a77'; ctx.fillRect(kb, laneTop - U(12), PB, U(12));
          placa(kb, laneTop - U(22), 'FIM', '#8fd3ff', '#2e222f');
          placasCurva.push({ tipo: 'fim', m: c2b, y: topoPlaca(laneTop - U(22)) / Pb });
        }
      }
    }
    if (sx0 > -40 * PB && sx0 < W + 40 * PB) {
      ctx.fillStyle = '#c7dcd0'; ctx.fillRect(sx0, laneTop - U(14), PB, U(14));
      placa(sx0, laneTop - U(24), 'LARGADA', '#4d65b4', '#ffffff');
    }
    // poste de chegada + faixa quadriculada (contorno de 1 px; as medidas em U)
    // o.chegadaDepois (foto de chegada, revisão A2 9.4): com menos de U(20) de poste (a janela da foto subiu e o poste
    // ficaria dentro da pista ou num toco), o poste, o disco, a bandeira e a placa não são desenhados aqui (ficariam
    // sobre a pista, atrás dos cavalos); o objeto recebe { x, pe, fonte, P } para quem chamou desenhar a placa depois
    var semPoste = o.chegadaDepois && laneTop - Math.max(U(22), laneTop - U(40)) < U(20);
    if (o.chegadaDepois) o.chegadaDepois.adiada = semPoste && fx > -60 * PB && fx < W + 60 * PB ? { x: fx + U(1), pe: U(9), fonte: FONTE_PL, P: P } : null;
    if (!semPoste && fx > -60 * PB && fx < W + 60 * PB) {
      var postTop = Math.max(U(22), laneTop - U(40));
      ctx.fillStyle = '#2e222f'; ctx.fillRect(fx - P, postTop - P, U(2) + 2 * P, laneTop - postTop + P);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, postTop, U(2), laneTop - postTop);
      // disco vermelho no topo
      ctx.fillStyle = '#2e222f'; ctx.fillRect(fx + U(1) - U(4), postTop - U(7), U(8), U(7));
      ctx.fillStyle = '#e83b3b'; ctx.fillRect(fx + U(1) - U(4) + P, postTop - U(7) + P, U(8) - 2 * P, U(7) - 2 * P);
      ctx.fillStyle = '#f68181'; ctx.fillRect(fx + U(1) - U(4) + 2 * P, postTop - U(7) + 2 * P, U(2), P);
      // bandeira quadriculada ondulando: 14 × 8 células de U(1), casas de 2 × 2 células
      var cel = U(1), fw = 14, fh = 8;
      for (var bxi = 0; bxi < fw; bxi++) {
        var wave = Math.round(Math.sin(t * 6 - bxi * 0.6) * 1.2);
        for (var byi = 0; byi < fh; byi++) {
          ctx.fillStyle = ((bxi >> 1) + (byi >> 1)) % 2 ? '#2e222f' : '#ffffff';
          ctx.fillRect(fx + U(2) + bxi * cel, postTop + U(2) + (byi + wave) * cel, cel, cel);
        }
      }
      placa(fx + U(1), postTop - U(19), 'CHEGADA', '#2e222f', '#ffffff');
    }

    pf('placas');
    // --- relevo das subidas: copia as colunas da faixa (da cerca externa para baixo) para cima
    if (alvoRel) { compoeRelevo(alvoRel, ctx.canvas, W, Hh, laneTop - 8 * P, P, liftCol, innerC); ctx = alvoRel; }
    else if (hills.length && o.hillRelief !== false) {
      deslocaFaixa(ctx, W, Hh, laneTop - 8 * P, P, function (x) { return hillLiftAt(cam + (x + P / 2) / ppm, hills, o.hillMaxLift, o.hillScale, mundo) * Pb; }, innerC);
    }
    pf('relevo');
  }

  // RaceFx (fx.js) carregado no navegador ou no Node; sem ele, null (a pista fica reta)
  function fxApi() {
    if (typeof self !== 'undefined' && self.RaceFx) return self.RaceFx;
    if (typeof global !== 'undefined' && global.RaceFx) return global.RaceFx;
    return null;
  }
  // Marcas (marcas.js) e GameData (data.js): no Node, os do require do topo; no navegador, os globais (o build
  // carrega os dois antes do sprites.js). Sem eles (o wiki embute só o sprites.js): sem marcas, jóquei e raridade.
  function marcasApi() { return MARCAS_NODE || (typeof self !== 'undefined' && self.Marcas) || null; }
  function dadosApi() { return DADOS_NODE || (typeof self !== 'undefined' && self.GameData) || null; }
  function luzApi() { return LUZ_NODE || (typeof self !== 'undefined' && self.Luz) || null; }

  var api = {
    HORSE_W: HORSE_W, HORSE_H: HORSE_H, GALLOP_FRAMES: GALLOP.length, FOOT_Y: FOOT_Y, MOLDE_CORES_FIXAS: MOLDE_CORES_FIXAS,
    pixelsSombra: pixelsSombra, IdleMolde: IdleMolde, passoLeitura: passoLeitura, passadaDe: passadaDe, cascosNoChao: cascosNoChao, contatoGalope: contatoGalope, medidasPista: medidasPista, cascosNaTela: cascosNaTela, formaAura: formaAura, auraDoCavalo: auraDoCavalo, formaAuraEm: formaAuraEm, pousosAura: pousosAura, AURA_CEL: AURA_CEL, drawContatoRaia: drawContatoRaia, drawSombraCerca: drawSombraCerca, contatoEm: contatoEm, imagemNaCena: imagemNaCena, sombreiaPelagem: sombreiaPelagem, coresTons: coresTons, chaoDaImagem: chaoDaImagem, corDoPiso: corDoPiso, corDoChaoEm: corDoChaoEm, drawSombraPes: drawSombraPes, drawTufosFrente: drawTufosFrente,
    // pontos úteis em pixels nativos (multiplique pela escala): traseira p/ rastro, focinho, sela.
    // Com moldes, use anchorsFor(element, scale, estado): mesmas unidades, já convertidas.
    ANCHORS: ANCHORS,
    PALETTES: PALETTES,
    SILKS: SILKS,
    randomPalette: randomPalette,
    ELEMENTS: ['fogo', 'agua', 'grama'],   // os três tipos do v3 (a paleta e o estilo 'neutro' ficam como queda)
    drawHorse: drawHorse,
    quadroIdle: quadroIdle,
    alturaFonte: alturaFonte,   // a altura da maiúscula da fonte do canvas ('g7', 'g9', 'g11'; sem fonte: a 3×5)
    naMestra: naMestra,   // a cor da paleta-mestra mais perto de um hex (etapa 1b; os testes conferem as cores por ela)
    drawHorseCodigo: drawHorseCodigo,
    horseBox: horseBox,
    drawHorseSilhouette: drawHorseSilhouette,
    drawRaridade: drawRaridade,
    // moldes do PixelLab (ver a seção MOLDES)
    ESTILO_POR_ELEMENTO: ESTILO_POR_ELEMENTO,
    moldsReady: false,
    moldesConjunto: null,   // 'portes' (os 12 moldes ligados) ou null (ver loadMolds)
    loadMolds: loadMolds,
    anchorsFor: anchorsFor, narizQuadro: narizQuadro, ponteMolde: ponteMolde, quadroCiclo: quadroCiclo,
    escalaMoldeCompativel: escalaMoldeCompativel,
    limparCacheMoldes: limparCacheMoldes,
    prepararCavalo: prepararCavalo,
    passosCavalo: passosCavalo,
    pernaDeLa: pernaDeLa,   // 1 ou 2 degraus do calçado da perna de longe (padrão 2; o modo DEV troca); devolve o valor de agora
    _pinturaMolde: pinturaMolde,   // para testes: índices e cores de um quadro pintado, sem canvas
    _cacheCorpo: function () { return corpoCache.size; },
    moldeCanvas: moldeCanvas,
    _cacheMoldes: cacheMoldes,
    _cacheSilhuetas: cacheSilhuetas,
    _desloca: desloca,   // para testes: a âncora de uma vista posta no quadro do molde
    _layoutMolde: layoutTeste,
    _quadroGalope: quadroGalopeTeste,
    _corBrilho: corBrilho,   // para testes: a cor do brilho da crina (cor da raridade, crina, alfa de pico)
    drawTrack: drawTrack,
    coresDoTile: coresDoTile, corDaDivisoria: corDaDivisoria, COATS: COATS, tonsDoPiso: tonsDoPiso, rampaDoPiso: rampaDoPiso, passosPiso: passosPiso, prepararPiso: prepararPiso, PISO: { TW: PISO_TW, TH: PISO_TH, RAMPA: PISO_RAMPA },
    get _placasCurva() { return placasCurva; },
    drawTrackFront: drawTrackFront,
    setRegioes: setRegioes,
    prepararRegiao: prepararRegiao, prepararVaral: prepararVaral, coresVaral: coresVaral, VARAL: { W: VARAL_W, H: VARAL_H, PE: VARAL_PE, BANDEIRAS: VARAL_BANDEIRAS, MADEIRA: VARAL_MADEIRA },
    setAmbiente: setAmbiente, prepararRegiaoViva: prepararRegiaoViva, statsViva: function () { return statsViva; }, regiaoViva: function (id, clima) { return regiaoViva(regiaoPronta(id), clima || 'sol', true); },
    regiaoPronta: regiaoPronta,
    cloudCanvas: cloudCanvas,
    drawTrail: drawTrail,
    drawElementIcon: drawElementIcon,
    hillLiftAt: hillLiftAt,
    // P0 do cenário e do clima (2026-12-07): o céu da região de dia em todo clima, o sol fora das nuvens e do HUD, as
    // camadas que alternam com a cópia espelhada e as placas numa escala de pixel só (o fx-test e o ui-test conferem)
    coresDoCeu: coresDoCeu, faixasDoCeu: faixasDoCeu, solNoCeu: solNoCeu, solBaixo: solBaixo, fundoNaTela: fundoNaTela, passoGrao: passoGrao, CEU_MIN: CEU_MIN, statsCeu: function () { return statsCeu; },
    alturaPlaca: alturaPlaca, _drawBoard: drawBoard,
    espelhoCamadas: function (v) { if (v != null) ESPELHO_CAMADAS = !!v; return ESPELHO_CAMADAS; },
    _camadaRepetida: camadaRepetida, _camadaColunas: camadaColunas,
    _hachuraFaixa: hachuraFaixa, hachuraDaSubida: hachuraDaSubida,
    _hachura: hachura,
    hillShape: hillShape,
    HILL_AMP: HILL_AMP,
    cacheStats: cacheStats,
    _cacheTexto: function () { return { n: textoCache.map.size, bytes: textoCache.bytes, max: textoCache.max }; },
    drawText: drawText,
    measureText: measureText
  };
  return api;
}));
