/*
 * MMORPG Horse — o pasto do Estábulo (P1), desenhado por código (prototype/src/pasto.js). Spec
 * docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md §5–§8; maquete research_notes/Interface fazenda e estábulo/
 * exemplos-3 (P1). Substitui a baia do Estábulo E1 (baia.js).
 *
 * Só apresentação: sem estado do jogo, sem regra, sem Math.random (o "acaso" do desenho é um hash fixo). Mesma entrada,
 * mesmos pixels e mesmos lugares.
 *
 * Metade pura (o Node faz require; sem document):
 *   Pasto.escalas(k)         { frente, meio, fundo }: pixels do aparelho por pixel do molde, inteiros. frente = 2k (o
 *                            cavalo da baia do E1, 2 pixels de arte por pixel do molde), meio = round(4k/3) (≈ 2/3 do da
 *                            frente), fundo = max(1, round(2k/3)) (≈ 1/3). É assim que todo cavalo cai em pixel inteiro
 *                            de tela (spec §11).
 *   Pasto.CAIXA              { esq, dir, topo }: a caixa do cavalo olhando para a direita, em pixels do molde, a partir do
 *                            centro dos cascos (cx, base): x de cx + esq a cx + dir, y de base + topo a base. A união do
 *                            Sprites.horseBox 'parado' de todos os modelos e portes (sem o efeito da raridade), com folga
 *                            para os gestos do idle (o ui-test confere contra o horseBox).
 *   Pasto.CABECA             { esq, dir, topo, fundo }: a cabeça, nas mesmas unidades (o focinho 'parado' de todo modelo
 *                            cai dentro dela). O cavalo espelhado espelha as duas.
 *   Pasto.lugares({ W, H, k, n })
 *                            -> L = { z, cheio, lugares: [{ plano, cx, base, z, espelha, caixa, cabeca }], ordem }
 *                            W × H: a cena em pixels de arte; k: pixels do aparelho por pixel de arte; n: 1 a 8 cavalos.
 *                            lugares[0] é o da frente; depois o meio por cx crescente; depois o fundo por cx crescente (a
 *                            ordem do Tab e a de preenchimento do distribui). 1 na frente, min(n − 1, 4) no meio,
 *                            max(0, n − 5) no fundo; cheio = n > 5. cx e base em pixels de arte inteiros; caixa e cabeca
 *                            em pixels de arte ({ x, y, w, h }). ordem: os índices do fundo para a frente (base
 *                            crescente), o da frente por último. Os lugares saem de uma busca determinística (sem sorteio):
 *                            cada plano tem pontos ideais (frações de W e H) e cada cavalo fica no ponto válido mais perto
 *                            do seu ideal; válido = inteiro na cena, sem cobrir a cabeça do da frente nem a de quem é
 *                            desenhado antes (pasto-casos.mjs, regras (a)–(h)). O da frente é procurado do meio da cena
 *                            para os lados até todos caberem; sem nenhum arranjo válido, fica o de menos problemas (e o
 *                            pasto-test acusa). Guardado por W|H|k|n.
 *   Pasto.distribui(uids, frente)  a tabela lugar -> uid: frente no 0, os outros na ordem de uids
 *   Pasto.troca(atrib, uid)        uma tabela nova com uid e atrib[0] trocados (uid no 0 ou ausente: cópia igual)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pasto = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- metade pura: escalas, caixas e lugares ---------- */
  var CAIXA = Object.freeze({ esq: -45, dir: 45, topo: -88 });
  var CABECA = Object.freeze({ esq: 9, dir: 45, topo: -88, fundo: -44 });
  function escalas(k) {
    k = Math.max(1, Math.round(k));
    return { frente: 2 * k, meio: Math.round(4 * k / 3), fundo: Math.max(1, Math.round(2 * k / 3)) };
  }
  // a caixa e a cabeça (pixels de arte) do cavalo com os cascos em (cx, base), s pixels de arte por pixel do molde
  function caixaDe(cx, base, s) { return { x: cx + CAIXA.esq * s, y: base + CAIXA.topo * s, w: (CAIXA.dir - CAIXA.esq) * s, h: -CAIXA.topo * s }; }
  function cabecaDe(cx, base, s, esp) {
    var x0 = esp ? cx - CABECA.dir * s : cx + CABECA.esq * s;
    return { x: x0, y: base + CABECA.topo * s, w: (CABECA.dir - CABECA.esq) * s, h: (CABECA.fundo - CABECA.topo) * s };
  }
  function cruza(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
  function area(a, b) {
    var w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? w * h : 0;
  }
  // folga sob os cascos (a sombra) e o passo da busca, em pixels de arte
  var PE = 3, PASSO = 3;
  // os pontos ideais de cada plano, em frações de W (cx) e de H (base), na ordem em que os lugares são preenchidos. O meio:
  // um de cada lado do da frente, depois mais um de cada lado, um pouco mais atrás; o fundo: na faixa da cerca (com o pasto
  // cheio, a faixa sobe: spec §6, "o fundo sobe e o céu encurta")
  // cheio, a faixa sobe: spec §6, "o fundo sobe e o céu encurta"). Com a cena estreita (o da frente toma quase toda a
  // largura), a 2ª tabela empilha o meio numa coluna ao lado dele, as cabeças para fora
  var IDEAIS = [
    { meio: [[0.2, 0.62], [0.82, 0.6], [0.42, 0.5], [0.64, 0.48]], fundo: [[0.3, 0.4], [0.56, 0.38], [0.8, 0.4]] },
    { meio: [[0.2, 0.46, -1], [0.56, 0.46, 1], [0.26, 0.69, -1], [0.2, 0.92, -1]], fundo: [[0.3, 0.3], [0.56, 0.28], [0.8, 0.3]] }
  ];
  var CACHE = {};
  function lugares(o) {
    var W = Math.round(o.W), H = Math.round(o.H), k = Math.max(1, Math.round(o.k)), n = Math.max(1, Math.min(8, Math.round(o.n)));
    var chave = [W, H, k, n].join('|');
    if (CACHE[chave]) return clona(CACHE[chave]);
    var z = escalas(k), nm = Math.min(n - 1, 4), nf = Math.max(0, n - 5), cheio = n > 5;
    var s = { frente: z.frente / k, meio: z.meio / k, fundo: z.fundo / k };
    var baseF = H - PE;
    // o da frente: cx do meio da cena para os lados (direita primeiro: a cabeça olha para lá e o resto cabe à esquerda)
    var minF = Math.ceil(-CAIXA.esq * s.frente), maxF = Math.floor(W - CAIXA.dir * s.frente), meioF = Math.round(W / 2), cands = [], d;
    for (d = 0; meioF + d <= maxF || meioF - d >= minF; d += PASSO) {
      if (meioF + d <= maxF && meioF + d >= minF) cands.push(meioF + d);
      if (d && meioF - d >= minF && meioF - d <= maxF) cands.push(meioF - d);
    }
    if (!cands.length) cands.push(Math.round(W / 2));
    var melhor = null;
    // duas ordens de busca: o meio antes do fundo e, se não der, o fundo antes (ele fica na faixa de cima e o meio se
    // acomoda embaixo)
    busca: for (var t = 0; t < IDEAIS.length; t++) for (var i = 0; i < cands.length; i++) for (var f1 = 0; f1 < (nf ? 2 : 1); f1++) {
      var r = arranja(W, H, s, cands[i], baseF, nm, nf, cheio, f1 === 1, IDEAIS[t]);
      if (!melhor || r.ruins < melhor.ruins) melhor = r;
      if (!r.ruins) break busca;
    }
    var lg = melhor.lugares;
    // ordem dos índices: a frente, o meio por cx, o fundo por cx
    var meio = lg.filter(function (l) { return l.plano === 'meio'; }).sort(function (a, b) { return a.cx - b.cx; });
    var fundo = lg.filter(function (l) { return l.plano === 'fundo'; }).sort(function (a, b) { return a.cx - b.cx; });
    var lista = [lg[0]].concat(meio, fundo).map(function (l) {
      return { plano: l.plano, cx: l.cx, base: l.base, z: z[l.plano], espelha: l.espelha, caixa: l.caixa, cabeca: l.cabeca };
    });
    var ordem = lista.map(function (l, j) { return j; }).filter(function (j) { return j; })
      .sort(function (a, b) { return lista[a].base - lista[b].base || a - b; });
    ordem.push(0);
    var L = { z: z, cheio: cheio, lugares: lista, ordem: ordem };
    CACHE[chave] = L;
    return clona(L);
  }
  function clona(L) { return JSON.parse(JSON.stringify(L)); }
  // um arranjo com o da frente em cxF: cada cavalo do meio e do fundo no ponto válido mais perto do ideal dele. ruins: os
  // cavalos que ficaram sem ponto válido (no ideal, com problema)
  function arranja(W, H, s, cxF, baseF, nm, nf, cheio, fundoAntes, ID) {
    var frente = { plano: 'frente', cx: cxF, base: baseF, espelha: false, caixa: caixaDe(cxF, baseF, s.frente), cabeca: cabecaDe(cxF, baseF, s.frente, false) };
    var lg = [frente], ruins = 0, j;
    if (fundoAntes) for (j = 0; j < nf; j++) ruins += posiciona(lg, W, H, 'fundo', s.fundo, ID.fundo[j], cxF, baseF, cheio);
    for (j = 0; j < nm; j++) ruins += posiciona(lg, W, H, 'meio', s.meio, ID.meio[j], cxF, baseF, false);
    if (!fundoAntes) for (j = 0; j < nf; j++) ruins += posiciona(lg, W, H, 'fundo', s.fundo, ID.fundo[j], cxF, baseF, cheio);
    return { lugares: lg, ruins: ruins };
  }
  // os planos ficam em camadas de profundidade: todo cavalo do fundo atrás (base menor) de todo cavalo do meio, e todos
  // atrás do da frente — a ordem de desenho (o fundo assado, o meio, o da frente) é a da base
  function posValida(lg, nv) {
    for (var i = 0; i < lg.length; i++) {
      var o = lg[i];
      if (nv.plano === 'meio' && (o.plano === 'frente' ? nv.base >= o.base : o.plano === 'fundo' ? nv.base <= o.base : false)) return false;
      if (nv.plano === 'fundo' && (o.plano !== 'fundo' && nv.base >= o.base)) return false;
      // quem é desenhado depois não cobre a cabeça de quem vem antes; ninguém cobre a cabeça do da frente
      var depois = nv.base > o.base || (nv.base === o.base && o.plano === 'frente');
      if (o.plano === 'frente' && cruza(nv.caixa, o.cabeca)) return false;
      if (depois ? cruza(nv.caixa, o.cabeca) : cruza(o.caixa, nv.cabeca)) return false;
    }
    return true;
  }
  function posiciona(lg, W, H, plano, sc, ideal, cxF, baseF, cheio) {
    var w2 = CAIXA.dir * sc, alt = -CAIXA.topo * sc;
    var ix = ideal[0] * W, iy = (ideal[1] - (cheio ? 0.06 : 0)) * H;
    var x0 = Math.ceil(w2), x1 = Math.floor(W - w2), y0 = Math.ceil(alt), y1 = Math.min(H, baseF - 1);
    var melhor = null, nota = Infinity, cx, base, e;
    for (cx = x0; cx <= x1; cx += PASSO) for (base = y0; base <= y1; base += PASSO) for (e = 0; e < 2; e++) {
      var esp = e === 1;
      var dx = (cx - ix) / W, dy = (base - iy) / H, n = dx * dx + dy * dy;
      // a cabeça olha para o lado do ideal (ideal[2]: -1 esquerda, 1 direita) ou, sem ele, para fora (longe do da frente)
      if (esp !== (ideal[2] ? ideal[2] < 0 : cx < cxF)) n += 0.004;
      if (n >= nota) continue;
      var nv = { plano: plano, cx: cx, base: base, espelha: esp, caixa: caixaDe(cx, base, sc), cabeca: cabecaDe(cx, base, sc, esp) };
      // espalhados: pesa o quanto a caixa cobre as dos outros (fora o da frente)
      for (var i = 1; i < lg.length; i++) n += 0.6 * area(nv.caixa, lg[i].caixa) / (nv.caixa.w * nv.caixa.h);
      if (n >= nota || !posValida(lg, nv)) continue;
      melhor = nv; nota = n;
    }
    if (melhor) { lg.push(melhor); return 0; }
    cx = Math.round(Math.max(x0, Math.min(x1, ix))); base = Math.round(Math.max(y0, Math.min(y1, iy)));
    lg.push({ plano: plano, cx: cx, base: base, espelha: cx < cxF, caixa: caixaDe(cx, base, sc), cabeca: cabecaDe(cx, base, sc, cx < cxF) });
    return 1;
  }
  function distribui(uids, frente) {
    var out = [frente];
    for (var i = 0; i < uids.length; i++) if (uids[i] !== frente) out.push(uids[i]);
    return out;
  }
  function troca(atrib, uid) {
    var out = atrib.slice(), j = out.indexOf(uid);
    if (j > 0) { out[j] = out[0]; out[0] = uid; }
    return out;
  }

  /* ======================================================================================================================
   * Metade do desenho (só no navegador). Exceções E1 do guia de arte (docs/arte/guia.md): o cenário parado assado na
   * grade fina (g = 2, só com escala de aparelho par: Pasto.grade) e UMA camada de luz suave com alfa parcial (P.luz),
   * feita só das tintas de LUZ_TINTAS; o cavalo recebe no máximo LUZ_CAVALO dela. Todo o resto sai com alfa 0 ou 255 e
   * cores da Resurrect 64 (a passada final de cada camada parada é o pixeliza). O que anima (nuvens, pássaros) anda na
   * grade normal. Os helpers de pixel vêm do baia.js do E1 (tinta.js da maquete).
   *   Pasto.LUZ_CAVALO, Pasto.LUZ_TINTAS, Pasto.VEU_FUNDO (0,24: o véu de distância dos cavalos do fundo, para #c7dcd0)
   *   Pasto.grade(s)           2 quando a escala do aparelho s é par, senão 1
   *   Pasto.assa(o)            o = { W, H, g, regiao?: { nuvens, horizonte, meio } (Image), cheio, mural?: [bool × 3] }
   *                            -> P = { W, H, g, cheio, mural, ceu, nuvens, fundo, anel, luz, geo }
   *                            geo = { horY, cercaY, nuvY, hc, anel: [rx, ry], plaquinha: [x, y], correio: [x, y],
   *                            vaga: [x, y] } (pixels de arte). Camadas: céu (W × hc, grade de arte), nuvens (a faixa de
   *                            384 da região), fundo (W·g × H·g: a serra do Cerrado, os morros, o celeiro pequeno com o
   *                            mural das insígnias na parede — a medalha de cada insígnia ganha —, as árvores, a cerca
   *                            baixa, o pasto e a estaca da plaquinha), anel (o anel dourado na grama, sob o da frente) e
   *                            luz (W × H). Com o pasto cheio (n > 5) o pasto começa mais alto (o céu encurta). Cache por
   *                            W|H|g|cheio|mural|região pronta, no máximo 2 guardados, como o Baia.assa.
   *   Pasto.assaFundo(P, L, k, desenha)
   *                            os cavalos do fundo de L numa tela só (pixels do aparelho), recortada na união das caixas
   *                            deles; desenha(ctx, lugar, i) pinta cada um em coordenadas da cena inteira (o ctx já vem
   *                            transladado). Depois, o véu VEU_FUNDO e o encaixe na paleta (sem alfa parcial).
   *                            -> { cv, x, y } (x, y: o canto em pixels do aparelho) ou null sem cavalo no fundo
   *   Pasto.cena(ctx, P, t, o) um quadro inteiro em ctx (pixels do aparelho). o = { k, parado, L, fundo (o assaFundo),
   *                            cavalos(ctx2, t), marcas: [{ x, y, tipo: 'ativa' | 'pontos' }], entra }. Ordem (só
   *                            source-over no ctx): céu, nuvens e pássaros (sem eles com parado), P.fundo, o.fundo, a
   *                            luz, o anel sob o da frente (deslizado de entra pixels de arte), os cavalos do meio e da
   *                            frente — o.cavalos pinta numa camada recortada na união das caixas deles (em coordenadas
   *                            da cena inteira), que recebe LUZ_CAVALO da luz (source-atop) e entra no quadro de uma vez
   *                            —, e as marcas (fitinha da ativa, balão do "+"), por código, sem texto. A luz vem antes
   *                            dos cavalos: por cima deles eles receberiam mais que LUZ_CAVALO.
   *   Pasto.guardados()        quantas cenas assadas estão no cache
   * ====================================================================================================================== */
  var LUZ_CAVALO = 0.4, VEU_FUNDO = 0.24, NUVENS_W = 384;
  var C = {
    tinta: '#2e222f', roxo1: '#3e3546', roxo2: '#625565', areiaP: '#ab947a', vio: '#694f62', lilas: '#7f708a',
    cinza: '#9babb2', claro: '#c7dcd0', branco: '#ffffff', vinho: '#6e2727', verm1: '#b33831', verm2: '#ea4f36',
    ouro1: '#f79617', ouro2: '#f9c22b', mad1: '#9e4539', mad2: '#cd683d', mad3: '#e6904e', palha: '#fbb954',
    mad0: '#4c3e24', creme: '#fbff86', verde1: '#239063', verde2: '#1ebc73', verde3: '#91db69', verde4: '#cddf6c',
    mar4: '#8ff8e2', azul2: '#4d65b4', azul3: '#4d9be6', ceu: '#8fd3ff', ameixa: '#45293f', rosa1: '#f04f78',
    pele2: '#fdcbb0', musgo0: '#374e4a', musgo1: '#547e64', musgo2: '#92a984', musgo3: '#b2ba90', capim: '#a2a947', rosa0: '#eaaded'
  };
  var PAL = ('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 ' +
    'e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 ' +
    '1ebc73 91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 ' +
    '4d9be6 8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 ' +
    'fdcbb0').split(' ');
  function rgb(hex) { var n = parseInt(hex.replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  var PRGB = PAL.map(rgb);
  function dist(r, g, b, p) {
    var dr = r - p[0], dg = g - p[1], db = b - p[2], rm = (r + p[0]) / 2;
    return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
  }
  function perto(r, g, b) {
    var m = 0, e = 1e12;
    for (var i = 0; i < PRGB.length; i++) { var d = dist(r, g, b, PRGB[i]); if (d < e) { e = d; m = i; } }
    return m;
  }
  var LUT = null;
  function lut(r, g, b) {
    if (!LUT) {
      LUT = new Int16Array(262144); LUT.fill(-1);
      PRGB.forEach(function (p, i) { LUT[((p[0] >> 2) << 12) | ((p[1] >> 2) << 6) | (p[2] >> 2)] = i; });
    }
    r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
    var i = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2), v = LUT[i];
    if (v < 0) v = LUT[i] = perto((r >> 2) * 4 + 2, (g >> 2) * 4 + 2, (b >> 2) * 4 + 2);
    return v;
  }
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function hs(x, y, s) { var n = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0; n = (n ^ (n >> 13)) * 1274126177 | 0; return ((n ^ (n >> 16)) >>> 0) / 4294967296; }

  /* ---------- telas e passadas de pixel ---------- */
  function canvas(w, h, leitura) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d', leitura ? { willReadFrequently: true } : undefined);
    return cv;
  }
  function comum(cv) { var c = canvas(cv.width, cv.height), x = c.getContext('2d'); x.drawImage(cv, 0, 0); c._w = cv._w; c._h = cv._h; c._g = cv._g; return c; }
  function tela(w, h, g) {
    var cv = canvas(Math.max(1, Math.round(w * g)), Math.max(1, Math.round(h * g)), true), c = cv.getContext('2d');
    c.scale(g, g); c._g = g; c.imageSmoothingEnabled = false; cv._g = g; cv._w = w; cv._h = h;
    return cv;
  }
  function pixeliza(cv, pont) {
    var c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(0, 0, w, h), p = d.data, sp = pont == null ? 12 : pont;
    for (var y = 0, i = 0; y < h; y++) for (var x = 0; x < w; x++, i += 4) {
      if (p[i + 3] < 128) { p[i] = p[i + 1] = p[i + 2] = p[i + 3] = 0; continue; }
      var r = p[i], g = p[i + 1], b = p[i + 2], q = PRGB[lut(r, g, b)];
      if (sp && Math.abs(r - q[0]) + Math.abs(g - q[1]) + Math.abs(b - q[2]) > 20) {
        var t = Math.round((BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * sp * 2);
        q = PRGB[lut(r + t, g + t, b + t)];
      }
      p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    return cv;
  }
  function contorno(cv) {
    var c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(0, 0, w, h), p = d.data, s = new Uint8ClampedArray(p), A = rgb(C.ameixa);
    function op(x, y) { return x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 0; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4; if (s[i + 3]) continue;
      var nb = op(x, y + 1) ? [x, y + 1, 1] : op(x + 1, y) ? [x + 1, y, 1] : op(x, y - 1) ? [x, y - 1, 0] : op(x - 1, y) ? [x - 1, y, 0] : null;
      if (!nb) continue;
      var j = (nb[1] * w + nb[0]) * 4, f = nb[2] ? 0.5 : 0.72;
      var q = PRGB[lut(Math.round(s[j] + (A[0] - s[j]) * f), Math.round(s[j + 1] + (A[1] - s[j + 1]) * f), Math.round(s[j + 2] + (A[2] - s[j + 2]) * f))];
      p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    return cv;
  }
  function spr(w, h, g, fn) {
    var cv = tela(w + 4, h + 4, g), c = cv.getContext('2d');
    c.translate(2, 2); fn(c); c.translate(-2, -2);
    return contorno(pixeliza(cv));
  }
  function poe(c, s, x, y) { c.drawImage(s, Math.round((x - 2) * c._g) / c._g, Math.round((y - 2) * c._g) / c._g, s._w, s._h); }

  /* ---------- traço ---------- */
  function ret(c, x, y, w, h, col) {
    var g = c._g, x0 = Math.round(x * g), y0 = Math.round(y * g), x1 = Math.round((x + w) * g), y1 = Math.round((y + h) * g);
    if (w > 0 && x1 <= x0) x1 = x0 + 1; if (h > 0 && y1 <= y0) y1 = y0 + 1;
    c.fillStyle = col; c.fillRect(x0 / g, y0 / g, (x1 - x0) / g, (y1 - y0) / g);
  }
  function caminho(c, pts) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else c.lineTo(p[0], p[1]); }
    c.closePath();
  }
  function pol(c, pts, col) { caminho(c, pts); c.fillStyle = col; c.fill(); }
  function elp(c, cx, cy, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.2832); c.fill(); }
  function lin(c, pts, col, w) {
    c.strokeStyle = col; c.lineWidth = Math.max(w || 1, 1 / c._g); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else c.lineTo(p[0], p[1]); }
    c.stroke();
  }
  function grad(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function rgba(hex, a) { var q = rgb(hex); return 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + a + ')'; }

  /* ---------- peças do pasto (a receita P1 da maquete: js/pasto.js chao/colina, js/tinta.js cerca/arvore/copa) ---------- */
  function tufo(c, x, y, col, t) { var u = 1 / c._g; lin(c, [[x, y], [x - 1.5, y - t]], col, u * 1.2); lin(c, [[x + 1, y], [x + 1, y - t - 1]], col, u * 1.2); lin(c, [[x + 2, y], [x + 4, y - t + 0.5]], col, u * 1.2); }
  function flores(c, x, y, sem, n) {
    var cores = [C.branco, C.ouro2, C.rosa1, C.rosa0], u = 1 / c._g;
    for (var i = 0; i < n; i++) { var fx = x + (hs(i, 1, sem) - 0.5) * 16, fy = y + (hs(i, 2, sem) - 0.5) * 7; ret(c, fx, fy - 2, u, 2.5, C.verde1); ret(c, fx - u, fy - 3, Math.max(1, 2 * u), Math.max(1, 2 * u), cores[Math.floor(hs(i, 3, sem) * 4)]); }
  }
  function copa(c, cx, cy, r, p, sem, n) {
    var i, a, d, u = 1 / c._g;
    for (i = 0; i < n; i++) { a = hs(i, 1, sem) * 6.28; d = hs(i, 2, sem) * r * 0.55; elp(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, r * (0.42 + hs(i, 3, sem) * 0.25), r * (0.38 + hs(i, 4, sem) * 0.22), p[1]); }
    for (i = 0; i < n; i++) { a = hs(i, 1, sem) * 6.28; d = hs(i, 2, sem) * r * 0.5; elp(c, cx + Math.cos(a) * d - r * 0.1, cy + Math.sin(a) * d * 0.7 - r * 0.12, r * (0.3 + hs(i, 5, sem) * 0.2), r * (0.26 + hs(i, 6, sem) * 0.18), p[0]); }
    for (i = 0; i < n - 2; i++) { a = hs(i, 7, sem) * 6.28; d = hs(i, 8, sem) * r * 0.45; elp(c, cx + Math.cos(a) * d - r * 0.22, cy + Math.sin(a) * d * 0.6 - r * 0.26, r * (0.14 + hs(i, 9, sem) * 0.12), r * (0.11 + hs(i, 10, sem) * 0.1), p[2]); }
    for (i = 0; i < n * 3; i++) { a = hs(i, 11, sem) * 6.28; d = (0.5 + hs(i, 12, sem) * 0.55) * r; ret(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.75, u * (1 + (i & 1)), u, a > 3 ? p[2] : p[1]); }
  }
  var FOLHA2 = [C.musgo1, C.musgo0, C.musgo2];
  function arvore(c, x, by, alt, sem) {
    var r = alt * 0.3, cy = by - alt * 0.62;
    pol(c, [[x - 4, by], [x - 1.6, by - alt * 0.2, x - 2.4, by - alt * 0.5], [x + 1.4, by - alt * 0.5], [x + 1.8, by - alt * 0.2, x + 4.6, by]], C.mad0);
    lin(c, [[x, by - alt * 0.36], [x + 6, by - alt * 0.5, x + 9, by - alt * 0.62]], C.mad0, 1.8); lin(c, [[x - 1, by - alt * 0.4], [x - 6, by - alt * 0.5, x - 9, by - alt * 0.6]], C.mad0, 1.6);
    [[-1, 0.12, 0.6], [1, 0.08, 0.62], [-0.5, -0.5, 0.58], [0.55, -0.56, 0.6], [0.05, -0.1, 0.7], [0, -0.92, 0.5]].forEach(function (q, n) { copa(c, x + q[0] * r, cy + q[1] * r, r * q[2], FOLHA2, sem + n * 7, 5); });
  }
  // cerca baixa de madeira: postes de altura e prumo variados, duas réguas levemente caídas
  function cerca(c, x0, x1, y, alt, passo, sem) {
    var p = [C.mad2, C.mad1, C.mad3], u = 1 / c._g, n = Math.round((x1 - x0) / passo), i;
    for (i = 0; i < n; i++) {
      var xa = x0 + i * passo, xb = xa + passo, d = 0.8 + hs(i, 1, sem) * 1.6;
      [0.22, 0.6].forEach(function (f, k) {
        var yy = y + alt * f + (hs(i, 2 + k, sem) - 0.5) * 1.4, y2 = y + alt * f + (hs(i + 1, 2 + k, sem) - 0.5) * 1.4;
        lin(c, [[xa, yy], [(xa + xb) / 2, yy + d, xb, y2]], p[1], 2.6); lin(c, [[xa, yy - 0.7], [(xa + xb) / 2, yy + d - 0.7, xb, y2 - 0.7]], p[0], 1.3);
      });
    }
    for (i = 0; i <= n; i++) {
      var x = x0 + i * passo, h = alt + (hs(i, 5, sem) - 0.4) * 4, t = (hs(i, 6, sem) - 0.5) * 1.6;
      pol(c, [[x - 1.8, y + alt], [x - 1.8 + t, y + alt - h + 1], [x + t, y + alt - h - 0.6], [x + 1.8 + t, y + alt - h + 1], [x + 1.8, y + alt]], p[0]);
      lin(c, [[x + 1.1, y + alt], [x + 1.1 + t, y + alt - h + 1.5]], p[1], 1); lin(c, [[x - 1.2, y + alt - 1], [x - 1.2 + t, y + alt - h + 1.5]], p[2], u);
      if (hs(i, 7, sem) < 0.5) tufo(c, x - 3, y + alt + 1, C.verde1, 3);
    }
  }
  function colina(W, Hh, y0, A, P, s) {
    var p = [[-2, Hh + 2], [-2, y0]];
    for (var x = 0; x <= W + 8; x += 6) p.push([x, y0 - A * (0.5 + 0.5 * Math.sin(x / P + s)) - A * 0.25 * Math.sin(x / (P * 0.43) + s * 1.7)]);
    p.push([W + 2, Hh + 2]); return p;
  }
  // a medalha de uma moldura do mural (x, y: o canto do quadro de 7 × 7): fita em V e o disco de ouro
  function medalha(c, x, y) {
    pol(c, [[x + 2, y + 0.6], [x + 3.2, y + 0.6], [x + 3.9, y + 3.2], [x + 3, y + 3.8]], C.verm2);
    pol(c, [[x + 3.8, y + 0.6], [x + 5, y + 0.6], [x + 4, y + 3.8], [x + 3.1, y + 3.2]], C.verm1);
    elp(c, x + 3.5, y + 4.8, 1.9, 1.9, C.ouro1); elp(c, x + 3.3, y + 4.6, 1.3, 1.3, C.ouro2);
  }
  // O celeiro pequeno no alto do morro (64 × 56 pixels de arte, chão em y = 56), com o mural das vitórias na parede da
  // frente (G3, decisão do dono em 2026-12-15: o mural sai da baia e vai para o celeiro): 3 molduras pequenas acima da
  // porta, a medalha só onde o mural diz (a insígnia de cada ginásio ganha)
  function celeiro(c, mural) {
    var by = 56, u = 1 / c._g, i;
    // parede da frente em tábuas vermelhas, sob o telhado de duas quedas (gambrel)
    var frente = [[7, 28], [13, 17], [32, 10], [51, 17], [57, 28], [57, by], [7, by]];
    c.save(); caminho(c, frente); c.clip();
    ret(c, 0, 8, 64, by - 8, C.verm1);
    for (i = 0; i < 13; i++) { ret(c, 7 + i * 4, 8, u, by - 8, C.vinho); if (hs(i, 1, 41) < 0.6) ret(c, 7 + i * 4 + u, 8, u, by - 8, C.verm2); }
    c.fillStyle = grad(c, 44, 0, 58, 0, [[0, rgba(C.vinho, 0)], [1, rgba(C.vinho, 0.85)]]); c.fillRect(40, 8, 20, by);
    c.restore();
    // o telhado
    pol(c, [[2, 29], [10, 15], [32, 5], [54, 15], [62, 29], [58, 30], [51, 18], [32, 10], [13, 18], [6, 30]], C.roxo1);
    lin(c, [[2.5, 28.5], [10.4, 15.2], [32, 5.6]], C.lilas, 1); lin(c, [[32, 5.6], [53.6, 15.2], [61.5, 28.5]], C.roxo2, 1);
    // os frisos brancos e a janela do feno
    lin(c, [[7.5, 28], [13.4, 17.6], [32, 10.6], [50.6, 17.6], [56.5, 28]], C.claro, 1);
    ret(c, 27, 13, 10, 8, C.claro); ret(c, 28.2, 14.2, 7.6, 5.6, C.ameixa); elp(c, 32, 19.4, 3.2, 1.6, C.palha);
    // o mural: 3 molduras de madeira acima da porta
    [19, 28.5, 38].forEach(function (x, n) {
      ret(c, x - 0.8, 23.2, 8.6, 8.6, C.mad0); ret(c, x, 24, 7, 7, C.pele2); ret(c, x, 24, 7, 0.8, C.areiaP);
      if (mural[n]) medalha(c, x, 24);
    });
    // a porta de correr com o X e o batente claro
    ret(c, 22, 34, 20, by - 34, C.claro); ret(c, 23.4, 35.4, 17.2, by - 35.4, C.mad1);
    lin(c, [[23.8, 35.8], [40.2, by - 0.4]], C.claro, 1.2); lin(c, [[40.2, 35.8], [23.8, by - 0.4]], C.claro, 1.2);
    ret(c, 32, 35.4, u, by - 35.4, C.claro);
    // pedras e capim na base
    ret(c, 6, by - 1.4, 52, 1.4, C.roxo2);
    for (i = 0; i < 6; i++) tufo(c, 8 + i * 9 + hs(i, 2, 43) * 4, by + 0.6, i & 1 ? C.verde1 : C.verde2, 2.4);
  }
  // o anel dourado na grama (rx × ry), sob o cavalo da frente
  function anelDe(rx, ry, g) {
    var aw = Math.ceil(rx * 2 + 6), ah = Math.ceil(ry * 2 + 6), cv = tela(aw, ah, g), c = cv.getContext('2d');
    c.lineWidth = 1.5; c.strokeStyle = C.ouro2; c.beginPath(); c.ellipse(aw / 2, ah / 2, rx, ry, 0, 0, 6.3); c.stroke();
    c.lineWidth = 0.6; c.strokeStyle = C.creme; c.beginPath(); c.ellipse(aw / 2, ah / 2 - 0.5, rx - 0.5, ry - 0.6, 0, 3.3, 6.1); c.stroke();
    return pixeliza(cv, 0);
  }

  /* ---------- céu, região e chão ---------- */
  function ceuDe(W, hc) {
    var cv = tela(W, hc, 1), c = cv.getContext('2d');
    c.fillStyle = grad(c, 0, 0, 0, hc, [[0, C.azul3], [0.2, C.azul3], [0.27, C.ceu], [0.78, C.ceu], [0.85, C.mar4], [1, C.mar4]]);
    c.fillRect(0, 0, W, hc);
    elp(c, 0.16 * W, 0.22 * hc, 9, 9, C.creme); elp(c, 0.16 * W - 1, 0.22 * hc - 1, 6.5, 6.5, C.branco);
    return pixeliza(cv);
  }
  function faixa(im, W, g, dx, veu, alfa) {
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, cv = tela(W, ih, g), c = cv.getContext('2d'), x;
    for (x = ((dx % iw) + iw) % iw - iw; x < W; x += iw) c.drawImage(im, x, 0, iw, ih);
    if (veu) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = rgba(veu, alfa); c.fillRect(0, 0, W, ih); c.globalCompositeOperation = 'source-over'; }
    return pixeliza(cv, 0);
  }
  // morros mansos, o pasto (claro ao longe, verde cheio perto), ondas do terreno, manchas e tufos de capim e flores
  function chaoDe(W, H, mt, g) {
    var cv = tela(W, H, g), c = cv.getContext('2d'), u = 1 / g, i, x, y;
    var m1 = colina(W, H, mt - 8, 10, 60, 0.4); pol(c, m1, C.musgo2); lin(c, m1.slice(2, -1), C.musgo3, 1.2);
    pol(c, colina(W, H, mt + 2, 4.5, 48, 3.1), C.musgo3);
    c.fillStyle = grad(c, 0, mt, 0, H, [[0, C.musgo3], [0.1, C.verde4], [0.42, C.verde3], [0.85, C.verde3], [1, C.verde2]]);
    caminho(c, colina(W, H, mt + 8, 3, 36, 1.3)); c.fill();
    [0.55, 0.78].forEach(function (f, n) { lin(c, colina(W, H, Math.round(mt + (H - mt) * f), 2.4, 40 + n * 9, n * 1.9).slice(2, -1), n ? C.verde2 : C.musgo2, 1); });
    for (i = 0; i < 22; i++) { x = hs(i, 12, 6) * W; y = mt + 16 + hs(i, 13, 6) * (H - mt - 20); c.fillStyle = rgba(i % 3 ? C.verde2 : C.capim, 0.28); c.beginPath(); c.ellipse(x, y, 10 + hs(i, 14, 6) * 22 * (y - mt) / (H - mt + 1), 2 + hs(i, 15, 6) * 3, 0, 0, 6.3); c.fill(); }
    for (i = 0; i < W * (H - mt) / 120; i++) {
      x = hs(i, 5, 2) * W; y = mt + 12 + hs(i, 6, 2) * (H - mt - 12);
      var pt = (y - mt) / (H - mt);
      if (hs(i, 7, 2) > 0.3 + pt * 0.7) continue;
      tufo(c, x, y, hs(i, 8, 2) < 0.55 ? (pt < 0.3 ? C.musgo2 : C.verde2) : (pt < 0.3 ? C.verde3 : C.verde1), 1.4 + pt * 2.8);
    }
    for (i = 0; i < 30; i++) { x = hs(i, 9, 3) * W; y = mt + 30 + hs(i, 10, 3) * (H - mt - 30); ret(c, x, y, 3 + hs(i, 11, 3) * 5, u, C.capim); }
    [[0.08, 0.72], [0.9, 0.82], [0.36, 0.6], [0.74, 0.66], [0.06, 0.97], [0.93, 0.98]].forEach(function (q, n) { flores(c, q[0] * W, mt + q[1] * (H - mt), n + 3, n > 3 ? 4 : 6); });
    return pixeliza(cv);
  }

  /* ---------- a luz (a única camada com alfa parcial) ---------- */
  // as fontes da maquete (P1: sol do alto à esquerda, vinheta leve), cada uma tingida com a cor da paleta mais perto da
  // dela (#fff0c0 -> #fdcbb0; a vinheta já era da paleta). A conta é a do Baia (luzDe): cor multiplicada pelo alfa, pixel
  // a pixel, sem degradê do canvas
  var LUZ_TINTAS = Object.freeze(['#fdcbb0', '#45293f', '#2e222f']);
  var RGB_TINTAS = LUZ_TINTAS.map(rgb);
  function fontesLuz(W, H, sol) {
    return [
      { x: sol[0], y: sol[1], r0: 4, r1: H * 0.95, p: [[0, 0, 0.3], [0.32, 0, 0.11], [1, 0, 0]] },
      { x: W / 2, y: H * 0.55, r0: Math.min(W, H) * 0.45, r1: Math.max(W, H) * 0.78, p: [[0, 2, 0], [0.75, 1, 0.12], [1, 2, 0.3]] }
    ];
  }
  function luzDe(W, H, F) {
    var cv = canvas(W, H), c = cv.getContext('2d'), d = c.createImageData(W, H), p = d.data, x, y, n, j;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var R = 0, G = 0, Bl = 0, A = 0;
      for (n = 0; n < F.length; n++) {
        var f = F[n], dx = x + 0.5 - f.x, dy = y + 0.5 - f.y, t = (Math.sqrt(dx * dx + dy * dy) - f.r0) / (f.r1 - f.r0);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        for (j = 0; j < f.p.length - 2 && t > f.p[j + 1][0]; j++);
        var s0 = f.p[j], s1 = f.p[j + 1], v = (t - s0[0]) / (s1[0] - s0[0]), q0 = RGB_TINTAS[s0[1]], q1 = RGB_TINTAS[s1[1]];
        var a0 = s0[2], a1 = s1[2], sa = a0 + (a1 - a0) * v;
        if (sa <= 0) continue;
        var sr = q0[0] * a0 + (q1[0] * a1 - q0[0] * a0) * v, sg = q0[1] * a0 + (q1[1] * a1 - q0[1] * a0) * v, sb = q0[2] * a0 + (q1[2] * a1 - q0[2] * a0) * v;
        var e = 1 - sa; R = sr + R * e; G = sg + G * e; Bl = sb + Bl * e; A = sa + A * e;
      }
      var i = (y * W + x) * 4, a8 = Math.round(A * 255);
      if (!a8) continue;
      p[i] = Math.round(R / A); p[i + 1] = Math.round(G / A); p[i + 2] = Math.round(Bl / A); p[i + 3] = a8;
    }
    c.putImageData(d, 0, 0);
    return cv;
  }

  /* ---------- assar ---------- */
  var CENAS = [];
  function pronta(im) { return !!im && (im.naturalWidth || im.width) > 0 && im.complete !== false; }
  // a geometria da cena em pixels de arte (o pasto começa em mt; cheio: mais alto)
  function geoDe(W, H, cheio) {
    var mt = Math.round(H * (cheio ? 0.28 : 0.34)), cercaY = mt + Math.round(H * 0.035);
    return {
      horY: Math.max(0, mt - 74), mt: mt, cercaY: cercaY, nuvY: Math.max(0, Math.round(mt * 0.12)), hc: mt + 12,
      anel: [44, 6], sol: [Math.round(0.16 * W), Math.round(0.22 * (mt + 12))],
      celeiro: [Math.round(W * 0.7), mt + 4, Math.max(0.8, Math.min(1.2, H / 300))],
      arvores: [[Math.round(W * 0.05), mt + 2, 30, 3], [Math.round(W * 0.95), mt + 1, 26, 9]],
      plaquinha: [Math.round(W - Math.max(26, W * 0.1)), H - 6],
      correio: [Math.round(W - Math.max(20, W * 0.07)), cercaY],
      vaga: [Math.round(W * 0.45), cercaY]
    };
  }
  function assa(o) {
    var W = Math.round(o.W), H = Math.round(o.H), g = o.g === 2 ? 2 : 1, reg = o.regiao || null, cheio = !!o.cheio, i;
    var mural = [0, 1, 2].map(function (n) { return !!(o.mural && o.mural[n]); });
    var comRegiao = !!reg && pronta(reg.nuvens) && pronta(reg.horizonte) && pronta(reg.meio);
    var chave = [W, H, g, cheio ? 1 : 0, mural.map(Number).join(''), comRegiao ? 'r' : '-'].join('|');
    for (i = 0; i < CENAS.length; i++) if (CENAS[i].chave === chave) { var e = CENAS.splice(i, 1)[0]; CENAS.push(e); return e.P; }
    var G = geoDe(W, H, cheio);
    var P = { W: W, H: H, g: g, cheio: cheio, mural: mural, geo: { horY: G.horY, cercaY: G.cercaY, nuvY: G.nuvY, hc: G.hc, anel: G.anel, plaquinha: G.plaquinha, correio: G.correio, vaga: G.vaga } };
    P.ceu = ceuDe(W, G.hc);
    P.nuvens = comRegiao ? faixa(reg.nuvens, NUVENS_W, g, 0, null) : tela(NUVENS_W, 1, g);
    var fundo = tela(W, H, g), c = fundo.getContext('2d');
    if (comRegiao) { var hz = faixa(reg.horizonte, W, g, -40, C.ceu, 0.4); c.drawImage(hz, 0, G.horY, W, hz._h); }
    c.drawImage(chaoDe(W, H, G.mt, g), 0, 0, W, H);
    // o celeiro com o véu de distância (troca de paleta, puxa para o céu) e as árvores
    var ce = G.celeiro, cel = spr(64, 58, g, function (k) { celeiro(k, mural); });
    var vc = tela(W, H, g), vk = vc.getContext('2d');
    vk.drawImage(cel, ce[0] - 34 * ce[2], ce[1] - 58 * ce[2], cel._w * ce[2], cel._h * ce[2]);
    vk.globalCompositeOperation = 'source-atop'; vk.fillStyle = rgba(C.ceu, 0.16); vk.fillRect(0, 0, W, H);
    elp(c, ce[0], ce[1] - 1, 34 * ce[2], 2.4, C.musgo1);
    c.drawImage(pixeliza(vc, 0), 0, 0, W, H);
    G.arvores.forEach(function (a) { poe(c, spr(44, a[2] + 6, g, function (k) { arvore(k, 20, a[2] + 4, a[2], a[3]); }), a[0] - 20, a[1] - a[2] - 4); });
    // a cerca baixa no fundo do pasto
    poe(c, spr(W + 16, 20, g, function (k) { cerca(k, 4, W + 12, 4, 10, 16, 5); }), -8, G.cercaY - 14);
    // a estaca da plaquinha do cavalo da frente
    var pl = G.plaquinha; ret(c, pl[0] - 1, pl[1] - 12, 2, 13, C.mad0); ret(c, pl[0] - 1, pl[1] - 12, 1, 13, C.mad1); elp(c, pl[0] + 1, pl[1] + 1, 3, 1, C.verde2);
    P.fundo = pixeliza(fundo);
    P.anel = anelDe(G.anel[0], G.anel[1], g);
    P.luz = luzDe(W, H, fontesLuz(W, H, G.sol));
    P.ceu = comum(P.ceu); P.nuvens = comum(P.nuvens); P.fundo = comum(P.fundo); P.anel = comum(P.anel);
    if (comRegiao) CENAS = CENAS.filter(function (e) { return e.chave !== chave.slice(0, -1) + '-'; });
    CENAS.push({ chave: chave, P: P });
    while (CENAS.length > 2) CENAS.shift();
    return P;
  }

  // a união (pixels do aparelho, inteiros) das caixas dos lugares que passam no filtro, com folga de m pixels de arte
  function uniao(L, k, filtro, m) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    L.lugares.forEach(function (l) {
      if (!filtro(l)) return;
      var c = l.caixa; x0 = Math.min(x0, c.x - m); y0 = Math.min(y0, c.y - m); x1 = Math.max(x1, c.x + c.w + m); y1 = Math.max(y1, c.y + c.h + m);
    });
    if (x0 === Infinity) return null;
    return { x: Math.floor(x0 * k), y: Math.floor(y0 * k), w: Math.ceil(x1 * k) - Math.floor(x0 * k), h: Math.ceil(y1 * k) - Math.floor(y0 * k) };
  }
  function assaFundo(P, L, k, desenha) {
    var U = uniao(L, k, function (l) { return l.plano === 'fundo'; }, 3);
    if (!U) return null;
    var cv = canvas(U.w, U.h, true), c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.translate(-U.x, -U.y);
    L.lugares.forEach(function (l, i) { if (l.plano === 'fundo') { c.save(); desenha(c, l, i); c.restore(); } });
    c.setTransform(1, 0, 0, 1, 0, 0);
    var d = c.getImageData(0, 0, U.w, U.h), p = d.data, V = rgb(C.claro), cache = {};
    for (var i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 128) { p[i] = p[i + 1] = p[i + 2] = p[i + 3] = 0; continue; }
      var ch = (p[i] << 16) | (p[i + 1] << 8) | p[i + 2], q = cache[ch];
      if (!q) q = cache[ch] = PRGB[lut(Math.round(p[i] + (V[0] - p[i]) * VEU_FUNDO), Math.round(p[i + 1] + (V[1] - p[i + 1]) * VEU_FUNDO), Math.round(p[i + 2] + (V[2] - p[i + 2]) * VEU_FUNDO))];
      p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    return { cv: comum(cv), x: U.x, y: U.y };
  }

  /* ---------- um quadro ---------- */
  // as marcas: fitinha da ativa (vermelha com as pontas em V) e o balão do "+" (ouro, com a cruz), 9 × 10 pixels de arte
  function marca(ctx, x, y, tipo, k) {
    function r(a, b, w, h, col) { ctx.fillStyle = col; ctx.fillRect((x + a) * k, (y + b) * k, w * k, h * k); }
    if (tipo === 'ativa') {
      r(1, 0, 7, 1, C.tinta); r(0, 1, 9, 5, C.tinta); r(1, 1, 7, 4, C.verm2); r(1, 1, 7, 1, C.rosa1); r(1, 4, 7, 1, C.verm1);
      r(1, 6, 3, 4, C.tinta); r(5, 6, 3, 4, C.tinta); r(2, 6, 1, 3, C.verm1); r(6, 6, 1, 3, C.verm1);
    } else {
      r(1, 0, 7, 1, C.tinta); r(0, 1, 9, 7, C.tinta); r(1, 8, 7, 1, C.tinta); r(3, 9, 2, 1, C.tinta);
      r(1, 1, 7, 7, C.ouro2); r(1, 1, 7, 1, C.creme); r(1, 7, 7, 1, C.ouro1);
      r(4, 2, 1, 5, C.tinta); r(2, 4, 5, 1, C.tinta);
    }
  }
  // O que não se mexe vai para duas camadas no tamanho do aparelho, montadas uma vez por cenário (P), fundo assado (F) e
  // grade k: o céu (até a linha do horizonte G.hc) e o resto (o cenário, o fundo assado e a luz). Antes o céu, o cenário e a
  // luz eram reescalados no canvas todo a cada quadro (5 a 6× o custo da baia do E1). Por quadro, com o mesmo cenário, o
  // mesmo fundo e os mesmos lugares do quadro anterior, só os retângulos sujos são refeitos, copiando as camadas 1:1: a
  // faixa das nuvens e dos pássaros, a camada dos cavalos do meio e da frente (a de agora e a do quadro anterior), o anel
  // (que desliza na entrada) e as marcas. Qualquer outra mudança (cenário, fundo, lugares, tamanho do canvas, movimento
  // reduzido) refaz o canvas inteiro. O resultado é o mesmo pixel a pixel nos dois caminhos.
  var BG = null;   // { P, F, k, ceu, resto }: a última montagem (uma só)
  function camadasDe(P, F, k) {
    if (BG && BG.P === P && BG.F === F && BG.k === k) return BG;
    var W = P.W, H = P.H, hc = P.geo.hc;
    var ceu = BG && BG.P === P && BG.k === k ? BG.ceu : canvas(W * k, hc * k), resto = canvas(W * k, H * k), c;
    if (!(BG && BG.P === P && BG.k === k)) {
      c = ceu.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(P.ceu, 0, 0, W * k, hc * k);
    }
    c = resto.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(P.fundo, 0, 0, W * k, H * k);
    if (F) c.drawImage(F.cv, F.x, F.y);
    c.drawImage(P.luz, 0, 0, W * k, H * k);
    BG = { P: P, F: F, k: k, ceu: ceu, resto: resto };
    return BG;
  }
  function rectAnel(P, L, k, entra) {
    if (!L || !L.lugares[0]) return null;
    var f = L.lugares[0], aw = P.anel.width / P.g, ah = P.anel.height / P.g;
    return { x: Math.round(f.cx + (entra || 0) - aw / 2) * k, y: Math.round(f.base - ah / 2) * k, w: Math.round(aw * k), h: Math.round(ah * k) };
  }
  // r cortado no canvas (cw × ch), em pixels inteiros; null se ficar vazio
  function corta(r, cw, ch) {
    if (!r) return null;
    var x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y)), x1 = Math.min(cw, Math.ceil(r.x + r.w)), y1 = Math.min(ch, Math.ceil(r.y + r.h));
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }
  function cena(ctx, P, t, o) {
    o = o || {};
    var k = o.k || 1, g = P.g, W = P.W, H = P.H, G = P.geo, parado = !!o.parado, L = o.L, i;
    if (parado) t = 0;
    var cvs = ctx.canvas, cw = cvs.width, ch = cvs.height, ult = cvs.__pastoUlt, F = o.fundo || null, B = camadasDe(P, F, k);
    var U = o.cavalos && L ? uniao(L, k, function (l) { return l.plano !== 'fundo'; }, 6) : null;
    var anel = rectAnel(P, L, k, o.entra);
    var mrs = (o.marcas || []).map(function (m) { return { x: Math.round(m.x) * k, y: Math.round(m.y) * k, w: 9 * k, h: 10 * k }; });
    var nw = P.nuvens.width / g, nh = P.nuvens.height / g;
    var ceuR = { x: 0, y: G.nuvY * k, w: W * k, h: Math.ceil(Math.max(nh, 34)) * k };
    var sujos = !parado && ult && ult.B === B && ult.L === L && ult.k === k && ult.w === cw && ult.h === ch ?
      [ceuR, ult.U, U, ult.anel, anel].concat(ult.mrs, mrs).map(function (r) { return corta(r, cw, ch); }).filter(Boolean) : null;
    cvs.__pastoUlt = { B: B, L: L, k: k, w: cw, h: ch, U: U, anel: anel, mrs: mrs };
    var todos = sujos || [{ x: 0, y: 0, w: cw, h: ch }], hcK = B.ceu.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
    // 1. o céu nos retângulos (o canvas inteiro, sem retângulos sujos)
    todos.forEach(function (r) {
      ctx.clearRect(r.x, r.y, r.w, r.h);
      var h = Math.min(r.h, hcK - r.y);
      if (h > 0) ctx.drawImage(B.ceu, r.x, r.y, r.w, h, r.x, r.y, r.w, h);
    });
    // 2. as nuvens e os pássaros (dentro da faixa ceuR, que é sempre suja)
    function vida() {
      if (!parado) {
        var nx0 = Math.round(((((-30 - t * 1.6) % NUVENS_W) + NUVENS_W) % NUVENS_W) - NUVENS_W);
        if (nh > 1) for (var dx = nx0; dx < W; dx += NUVENS_W) ctx.drawImage(P.nuvens, dx * k, G.nuvY * k, nw * k, nh * k);
        // pássaros
        ctx.fillStyle = C.roxo1;
        for (var j = 0; j < 3; j++) {
          var bx = Math.round(((t * (7 + j * 2) + j * 97) % (W + 60)) - 30), by = Math.round(G.nuvY + 8 + j * 9 + Math.sin(t * 0.8 + j) * 3), asa = Math.floor(t * 5 + j) & 1;
          ctx.fillRect(bx * k, (by + (asa ? 0 : 1)) * k, k, k); ctx.fillRect((bx + 1) * k, (by + 1) * k, k, k); ctx.fillRect((bx + 2) * k, (by + (asa ? 0 : 1)) * k, k, k);
        }
      } else if (nh > 1) ctx.drawImage(P.nuvens, -30 * k, G.nuvY * k, nw * k, nh * k);
    }
    vida();
    // 3. o cenário, o fundo assado e a luz, 1:1 nos mesmos retângulos
    todos.forEach(function (r) { ctx.drawImage(B.resto, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h); });
    if (anel) ctx.drawImage(P.anel, anel.x, anel.y, anel.w, anel.h);
    // 4. os cavalos do meio e da frente direto no quadro, no vão U (a ordem da decisão T3-D do E1: uma tela auxiliar
    // desenhada e copiada no mesmo quadro força a rasterização dela dentro da chamada, ~3 ms com o cavalo da frente em 1,5×).
    // O vão é limpo, os cavalos entram recortados nele, a luz por cima só deles (source-atop, LUZ_CAVALO) e, atrás deles
    // (destination-over), o anel, o cenário com a luz, as nuvens e o céu: o mesmo resultado da camada de antes
    var Uc = corta(U, cw, ch);
    if (o.cavalos && L && Uc) {
      ctx.save();
      ctx.beginPath(); ctx.rect(Uc.x, Uc.y, Uc.w, Uc.h); ctx.clip();
      ctx.clearRect(Uc.x, Uc.y, Uc.w, Uc.h);
      o.cavalos(ctx, t);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = LUZ_CAVALO;
      ctx.drawImage(P.luz, Uc.x / k, Uc.y / k, Uc.w / k, Uc.h / k, Uc.x, Uc.y, Uc.w, Uc.h);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-over';
      if (anel) ctx.drawImage(P.anel, anel.x, anel.y, anel.w, anel.h);
      ctx.drawImage(B.resto, Uc.x, Uc.y, Uc.w, Uc.h, Uc.x, Uc.y, Uc.w, Uc.h);
      vida();
      var hU = Math.min(Uc.h, hcK - Uc.y);
      if (hU > 0) ctx.drawImage(B.ceu, Uc.x, Uc.y, Uc.w, hU, Uc.x, Uc.y, Uc.w, hU);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    (o.marcas || []).forEach(function (m) { marca(ctx, Math.round(m.x), Math.round(m.y), m.tipo, k); });
    ctx.restore();
  }

  return {
    LUZ_CAVALO: LUZ_CAVALO,
    LUZ_TINTAS: LUZ_TINTAS,
    VEU_FUNDO: VEU_FUNDO,
    grade: function (s) { return s % 2 === 0 ? 2 : 1; },
    assa: assa,
    assaFundo: assaFundo,
    cena: cena,
    guardados: function () { return CENAS.length; },
    CAIXA: CAIXA,
    CABECA: CABECA,
    escalas: escalas,
    lugares: lugares,
    distribui: distribui,
    troca: troca
  };
}));
