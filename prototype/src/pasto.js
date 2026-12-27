/*
 * MMORPG Horse — o pasto do Estábulo (P1), desenhado por código (prototype/src/pasto.js). Spec
 * docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md §5–§8; maquete research_notes/Interface fazenda e estábulo/
 * exemplos-3 (P1). Substitui a baia do Estábulo E1 (baia.js).
 *
 * Só apresentação: sem estado do jogo, sem regra, sem Math.random (o "acaso" do desenho é um hash fixo). Mesma entrada,
 * mesmos pixels e mesmos lugares.
 *
 * Metade pura (o Node faz require; sem document):
 *   Pasto.escalas(k)         { frente, meio, fundo: [maior, menor] }: pixels do aparelho por pixel do molde, inteiros (todo
 *                            cavalo cai em pixel inteiro de tela). frente = 1,5k para baixo, meio = k, fundo = k − 1 e
 *                            k − 2 (no mínimo 1); com k = 1, 2 / 1 / 1 (revisão P1 e P2, estudo de profundidade).
 *   Pasto.CAIXA, CABECA, CORPO, PASTA
 *                            caixas em pixels do molde a partir do centro dos cascos (cx, base), olhando para a direita (o
 *                            espelhado espelha). CAIXA ({ esq, dir, topo }): o cavalo inteiro, a união do Sprites.horseBox
 *                            'parado' de todos os modelos e portes com folga para o idle (o ui-test confere); CABECA: a
 *                            cabeça (o focinho 'parado' de todo modelo cai nela); CORPO: o corpo sem o pescoço (o que tapa
 *                            a cabeça de quem está atrás); PASTA: o lugar da cabeça baixa de quem pasta.
 *   Pasto.caixaQ(q, cx, base, s, espelha)  a caixa q em pixels de arte (s: pixels de arte por pixel do molde)
 *   Pasto.placas(W, H, n)    { correio, vaga }: as tábuas da cerca em pixels de arte (o jogo põe a caixa de correio e a
 *                            placa de vaga dentro delas: 14 de altura, de pé em cerca + 4, mais 10 em cima para o selo).
 *   Pasto.marcaDe(cx, base, s, espelha, duas)  { x, x2, y }: o canto da marca (9 × 10 pixels de arte) no dorso; duas (a
 *                            fitinha e o "+"): a 2ª em x2.
 *   Pasto.lugares({ W, H, k, n })
 *                            -> L = { z, cheio, yh, folga, duro, lugares: [{ plano, cx, base, z, espelha, caixa, cabeca,
 *                            pasta }], ordem }
 *                            W × H: a cena em pixels de arte; k: pixels do aparelho por pixel de arte; n: 1 a 8 cavalos.
 *                            lugares[0] é o da frente; depois o meio por cx crescente; depois o fundo por cx crescente (a
 *                            ordem do Tab e a de preenchimento do distribui). 1 na frente, min(n − 1, 2) no meio e o resto
 *                            no fundo, em até dois tamanhos; cheio = n > 5. A base de cada um sai da linha do horizonte do
 *                            tamanho dele (yh; spec §6). cx e base em pixels de arte inteiros; caixa e cabeca em pixels de
 *                            arte ({ x, y, w, h }); pasta: o lugar da cabeça baixa está livre. ordem: os índices do fundo
 *                            para a frente (base crescente), o da frente por último. Busca determinística (sem sorteio):
 *                            ver busca(); folga 1 a 3 e duro dizem quanto ela precisou afrouxar (pasto-casos.mjs, regras
 *                            (a)–(j)). Guardado por W|H|k|n.
 *   Pasto.par({ W, H, k })   -> { z, lugares: [esq, dir], ordem: [0, 1] }: dois cavalos frente a frente (o piquete do
 *                            Haras), com os campos dos lugares acima (plano 'frente', a base do da frente). O da esquerda
 *                            olha para a direita; o da direita é o espelhado, cada um a até PAR_D do centro. z: o maior
 *                            inteiro, de escalas(k).frente até
 *                            escalas(k).meio, em que as caixas cabem na cena com as cabeças a 4 pixels de arte ou mais; se
 *                            nem o do meio couber, fica o do meio e as cabeças não se tocam (as caixas saem da cena).
 *   Pasto.trio({ W, H, k, topo, topoPais })  -> { z, lugares: [potro, pai esq, pai dir], ordem: [1, 2, 0], anel }: o
 *                            nascimento no Haras, com o potro no plano 'frente' (z é o dele) e os pais no 'meio', virados
 *                            para ele. Os pais têm a maior escala, de escalas(k).frente até 2, em que as caixas ficam na
 *                            cena e o potro, uma escala abaixo, não cobre a cabeça nem o tronco deles (as pernas pode). Se
 *                            nem 2 couber, os três ficam em 1. topo e topoPais: até onde vão, em pixels de arte, a faixa
 *                            sobre o potro e o Voltar sobre os pais. anel: [rx, ry] do anel do tamanho do potro.
 *   Pasto.pose(i, plano, t, pode)  null (em pé) ou { u, m } (pastando): a agenda fixa dos gestos, por hash (sem sorteio)
 *   Pasto.poseToque(dt)      a mesma forma, dt segundos depois de o jogador tocar no cavalo: 4 s pastando
 *   Pasto.maisBaixa(a, b)    das duas poses (ou null), a de cabeça mais baixa (u maior); com uma só, ela; empate: a
 *   Pasto.fundoPasta(i, l)   o cavalo do fundo do lugar i é assado pastando
 *   Pasto.distribui(uids, frente)  a tabela lugar -> uid: frente no 0, os outros na ordem de uids
 *   Pasto.troca(atrib, uid)        uma tabela nova com uid e atrib[0] trocados (uid no 0 ou ausente: cópia igual)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pasto = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- metade pura: escalas, caixas, placas e lugares ---------- */
  // as caixas em pixels do molde, a partir do centro dos cascos (cx, base), com o cavalo olhando para a direita
  var CAIXA = Object.freeze({ esq: -45, dir: 45, topo: -88 });
  var CABECA = Object.freeze({ esq: 8, dir: 45, topo: -88, fundo: -44 });
  // o corpo sem o pescoço e a cabeça (o que tapa a cabeça de quem está atrás) e o lugar da cabeça baixa de quem pasta
  var CORPO = Object.freeze({ esq: -45, dir: 24, topo: -58, fundo: 0 });
  var PASTA = Object.freeze({ esq: 20, dir: 54, topo: -50, fundo: 0 });
  // o tronco dos pais no nascimento (o que o potro na frente deles não cobre; as pernas pode): até o peito e a barriga do
  // porte Robusto, o mais fundo e o mais baixo dos três (no Padrão a barriga fica em −34)
  var TRONCO = Object.freeze({ esq: -45, dir: 31, topo: -58, fundo: -25 });
  // o focinho e a cauda: um focinho nunca encosta na cauda de outro (o estudo de profundidade, 360 × 780 com 5 e 8)
  var FOCINHO = Object.freeze({ esq: 32, dir: 47, topo: -62, fundo: -40 }), CAUDA = Object.freeze({ esq: -47, dir: -28, topo: -60, fundo: -8 });
  // as escalas de cada plano (pixels do aparelho por pixel do molde, inteiros: todo cavalo cai em pixel inteiro de tela).
  // A frente é 1,5k arredondado para baixo (6 a k = 4, 4 a k = 3, 3 a k = 2), o meio é k e o fundo tem dois tamanhos,
  // k − 1 e k − 2 (no mínimo 1). Com k = 1 não há meio-termo: a frente fica em 2 e o resto em 1 (revisão P1 e P2)
  function escalas(k) {
    k = Math.max(1, Math.round(k));
    if (k === 1) return { frente: 2, meio: 1, fundo: [1, 1] };
    return { frente: Math.floor(1.5 * k), meio: k, fundo: [Math.max(1, k - 1), Math.max(1, k - 2)] };
  }
  // os tamanhos do fundo (índice 0 ou 1 de escalas(k).fundo) com c cavalos nele: os maiores primeiro, mais perto do meio
  var FUNDO = { 1: [0], 2: [0, 1], 3: [0, 1, 1], 4: [0, 0, 1, 1], 5: [0, 0, 1, 1, 1] }, FUNDO3 = [0, 1, 1, 1, 1];
  function planosDe(k, n) {
    var z = escalas(k), out = [], j, nm = Math.min(n - 1, 2), nf = Math.max(0, n - 3);
    // a profundidade de cada tamanho (a fração do da frente) é a da tabela de k ≥ 2, também com k = 1
    var zv = escalas(Math.max(2, k)), dep = function (q) { return q / zv.frente; };
    for (j = 0; j < nm; j++) out.push({ plano: 'meio', z: z.meio, d: dep(zv.meio) });
    var tam = nf ? (k === 3 && nf === 5 ? FUNDO3 : FUNDO[nf]) : [];
    for (j = 0; j < nf; j++) out.push({ plano: 'fundo', z: z.fundo[tam[j]], d: dep(zv.fundo[tam[j]]) });
    return out;
  }
  // a linha do pasto e a da cerca (pixels de arte): a cerca sobe com o pasto cheio (mais de 5 cavalos)
  function linhas(H, cheio) { var mt = Math.round(H * (cheio ? 0.28 : 0.34)); return { mt: mt, cerca: mt + Math.round(H * 0.035) }; }
  // as tábuas de madeira na cerca (pixels de arte; postas pelo jogo de pé sobre cerca + 4, com 14 de altura e no máximo
  // estas larguras): a caixa de correio da Diária e a placa de vaga, mais 10 em cima para o selo da Diária e a bandeirinha
  // levantada. Contam como obstáculos
  var PLACA_H = 14, PLACA_SELO = 10, CORREIO_W = 42, VAGA_W = [84, 28];
  function placas(W, H, n) {
    var c = linhas(H, n > 5).cerca, y = c + 4 - PLACA_H - PLACA_SELO, vw = VAGA_W[n < 5 ? 0 : 1];
    var cx = Math.round(W - Math.max(20, W * 0.07)), vx = Math.round(W * 0.45);
    var x0 = Math.max(2, Math.min(W - CORREIO_W - 2, cx - CORREIO_W / 2));
    return {
      correio: { x: x0, y: y, w: CORREIO_W, h: PLACA_H + PLACA_SELO },
      vaga: { x: Math.max(2, Math.min(W - vw - 2, vx - vw / 2)), y: y, w: vw, h: PLACA_H + PLACA_SELO }
    };
  }
  // a marca do cavalo (a fitinha da ativa e o "+" dos pontos livres, lado a lado quando são as duas): no dorso, a 12 pixels
  // do molde do centro, para o lado da garupa; x0: o canto esquerdo da 1ª marca (9 × 10 pixels de arte, 2 entre as duas)
  var MARCA_W = 9, MARCA_H = 10;
  function marcaDe(cx, base, s, esp, duas) {
    var mx = Math.round(cx + (esp ? 12 : -12) * s), y = Math.max(1, Math.round(base - 61 * s - MARCA_H));
    return { x: duas ? mx - MARCA_W - 1 : mx - 4, x2: mx + 1, y: y, duas: !!duas };
  }
  // a caixa que a marca (uma ou duas) pode ocupar, com 1 de folga
  function caixaMarca(cx, base, s, esp) { var m = marcaDe(cx, base, s, esp, true); return { x: m.x - 1, y: m.y - 1, w: 2 * MARCA_W + 4, h: MARCA_H + 2 }; }
  // uma caixa q (pixels do molde) do cavalo em (cx, base), s pixels de arte por pixel do molde, espelhado ou não
  function caixaQ(q, cx, base, s, esp) {
    return { x: esp ? cx - q.dir * s : cx + q.esq * s, y: base + q.topo * s, w: (q.dir - q.esq) * s, h: ((q.fundo || 0) - q.topo) * s };
  }
  function caixaDe(cx, base, s) { return caixaQ(CAIXA, cx, base, s, false); }
  function cabecaDe(cx, base, s, esp) { return caixaQ(CABECA, cx, base, s, esp); }
  function area(a, b) {
    var w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? w * h : 0;
  }
  function cresce(r, d) { return { x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d }; }
  // folga sob os cascos do da frente (a sombra e o anel), pixels de arte
  var PE = 9;
  // o anel dourado sob o da frente (rx, ry), pixels de arte
  var ANEL = [58, 8];
  // as peças de um lugar candidato: o corpo, a cabeça (com 2 de folga), a cabeça baixa e a marca
  function pecas(l, s) {
    return { c: caixaQ(CORPO, l.cx, l.base, s, l.e), h: cresce(caixaQ(CABECA, l.cx, l.base, s, l.e), 2), g: caixaQ(PASTA, l.cx, l.base, s, l.e), m: caixaMarca(l.cx, l.base, s, l.e),
      f: cresce(caixaQ(FOCINHO, l.cx, l.base, s, l.e), 2), t: caixaQ(CAUDA, l.cx, l.base, s, l.e) };
  }
  // A busca (o estudo de profundidade, lei.cjs): o da frente em baseF = H − PE, e cada outro cavalo com a base na linha do
  // horizonte do tamanho dele, base = yh + (baseF − yh) × d (d: a fração do tamanho da frente), com folga de 4,5% de H;
  // yh faz o menor cair logo abaixo da cerca. Para cada cx do da frente, três voltas gulosas: cada cavalo vai para o ponto
  // de menor nota sem cobrir nenhuma cabeça (nem a do da frente, nem a de quem fica atrás dele), sem pôr a marca sobre uma
  // cabeça, fora da cena ou sobre uma tábua, e sem a cabeça debaixo de uma tábua. A nota pesa a distância da linha, o
  // quanto um tapa o corpo ou a cabeça baixa do outro, as tábuas sobre o corpo e a cabeça baixa fora da cena. Os passos da
  // busca crescem com a cena (a busca fica em dezenas de ms em todo tamanho); o resultado é guardado por W|H|k|n.
  function busca(W, H, k, n, folga, zF, duro) {
    var sF = zF / k, ps = planosDe(k, n), cheio = n > 5, li = linhas(H, cheio), baseF = H - PE;
    var P = placas(W, H, n), obst = [P.correio, P.vaga];
    var dmin = ps.length ? Math.min.apply(null, ps.map(function (p) { return p.d; })) : 0.5;
    var yh = Math.max(H * 0.2, (li.cerca + 7 - baseF * dmin) / (1 - dmin)), tol = Math.round(H * 0.045) * folga;
    var lei = function (d) { return yh + (baseF - yh) * d; };
    var plaq = { x: W - 56, y: H - 28, w: 56, h: 22 };
    var passoX = Math.max(3, Math.round(W / 60)), passoB = Math.max(3, Math.round(H / 90));
    function acha(j, lg, PF, cxF) {
      var pl = ps[j], s = pl.z / k, L0 = lei(pl.d), m = null, mn = 1e9, x0 = Math.ceil(45 * s), cx, b, e;
      var b0 = Math.max(li.cerca + 5, Math.round(L0 - tol)), b1 = Math.min(baseF - 10, Math.round(L0 + tol));
      for (cx = x0; cx <= W - x0; cx += passoX) for (b = b0; b <= b1; b += passoB) for (e = 0; e < 2; e++) {
        var l = { z: pl.z, cx: cx, base: b, e: e === 0 }, p = pecas(l, s), i, q, ok = true;
        if (p.h.y < -2 || p.m.y < 0 || p.m.x < 0 || p.m.x + p.m.w > W) continue;
        for (i = 0; i < obst.length && ok; i++) if (area(obst[i], p.m) || area(obst[i], p.h) || (duro && area(obst[i], p.c))) ok = false;
        if (!ok) continue;
        q = 3 * Math.pow((b - L0) / H, 2) + (l.e !== cx > cxF ? 0.01 : 0);
        var A = p.c.w * p.c.h, Ag = p.g.w * p.g.h;
        for (i = 0; i < obst.length; i++) q += 2.5 * area(obst[i], p.c) / A;
        if (p.g.x < 0 || p.g.x + p.g.w > W) q += 0.6;
        for (i = 0; i < lg.length && ok; i++) {
          if (!lg[i] || i === j + 1) continue;
          var o = lg[i], Q = PF[i], fr = o.base >= b ? Q : p, tr = o.base >= b ? p : Q;
          if (area(fr.c, tr.h) || area(fr.h, tr.h) || area(Q.m, p.h) || area(p.m, Q.h) || area(p.m, Q.m)) { ok = false; break; }
          // na mesma base, a ordem de desenho sai do índice: nenhum dos dois cobre a cabeça do outro
          if (o.base === b && (area(p.c, Q.h) || area(p.h, Q.h))) { ok = false; break; }
          if (area(p.f, Q.t) || area(Q.f, p.t)) { if (duro) { ok = false; break; } q += 0.5; }
          if (o.z === pl.z && Math.abs(o.base - b) < 4 + 2 * s) q += 0.08;
          q += 0.5 * (area(Q.m, p.g) + area(Q.m, p.c) + area(p.m, Q.g) + area(p.m, Q.c)) / 110;
          q += 1.6 * (area(Q.c, p.c) + area(fr.h, tr.c)) / A + 0.7 * (area(fr.c, tr.g) + area(fr.h, tr.g)) / Ag + 0.03 * Math.max(0, 1 - Math.abs(o.cx - cx) / (W * 0.3));
        }
        if (ok && q < mn) { mn = q; m = l; }
      }
      return [m, mn];
    }
    var best = null, xF0 = Math.ceil(45 * sF), xF1 = Math.floor(W - 45 * sF), cxF;
    if (xF1 < xF0) xF0 = xF1 = Math.round(W / 2);
    var passoF = Math.max(5, Math.ceil((xF1 - xF0) / 11));
    for (cxF = xF0; cxF <= xF1; cxF += passoF) {
      var F = { z: zF, cx: cxF, base: baseF, e: false }, lg = [F], PF = [pecas(F, sF)], notas = [0];
      var n0 = 0.4 * Math.abs(cxF / W - 0.46) + area(caixaQ({ esq: -45, dir: 30, topo: -88 }, cxF, baseF, sF, false), plaq) / 600;
      // a cabeça e a marca do da frente longe das tábuas (e a marca dentro da cena)
      if (PF[0].m.x < 0 || PF[0].m.x + PF[0].m.w > W || PF[0].m.y < 0) n0 += 20;
      for (var t = 0; t < obst.length; t++) if (area(obst[t], PF[0].h) || area(obst[t], PF[0].m)) n0 += 20;
      for (var volta = 0; volta < 3; volta++) for (var j = 0; j < ps.length; j++) {
        var r = acha(j, lg, PF, cxF);
        if (r[0]) { lg[j + 1] = r[0]; PF[j + 1] = pecas(r[0], r[0].z / k); notas[j + 1] = r[1]; } else if (!lg[j + 1]) notas[j + 1] = 10;
      }
      var nota = n0 + notas.reduce(function (a, b) { return a + b; }, 0), falta = 0;
      for (j = 0; j < ps.length; j++) if (!lg[j + 1]) falta++;
      if (!best || falta < best.falta || (falta === best.falta && nota < best.nota)) best = { nota: nota, falta: falta, lg: lg.slice(), yh: yh, folga: folga, duro: duro };
    }
    return best;
  }
  // o tamanho do da frente: o de escalas(k), menos com k = 1 na cena baixa, onde as orelhas dele (2 pixels de arte por
  // pixel do molde) chegariam nas tábuas da cerca: aí fica em 1, como os outros
  function frenteDe(W, H, k, n) {
    var z = escalas(k).frente;
    if (k === 1 && H - PE - 90 * z < linhas(H, n > 5).cerca + 6) z = 1;
    return z;
  }
  // a busca com a folga de 4,5% de H; na cena apertada (alguém sem lugar), a faixa dobra e triplica e, por último, uma
  // tábua sobre o corpo e um focinho na cauda passam a só pesar na nota (duro = false). Quem ainda ficar sem ponto vai
  // para a frente da cena (o pasto-test acusa)
  var ETAPAS = [[1, true], [2, true], [3, true], [3, false]];
  function buscaToda(W, H, k, n) {
    var B = null;
    for (var e = 0; e < ETAPAS.length && (!B || B.falta); e++) { var r = busca(W, H, k, n, ETAPAS[e][0], frenteDe(W, H, k, n), ETAPAS[e][1]); if (!B || r.falta < B.falta) B = r; }
    var ps = planosDe(k, n);
    for (var q = 0; q < ps.length; q++) if (!B.lg[q + 1]) B.lg[q + 1] = { z: ps[q].z, cx: Math.round(W / 2), base: H - PE - 20, e: false };
    return B;
  }
  // só pasta quem tem livre o lugar da cabeça baixa: até 8% dele atrás de um cavalo mais na frente ou fora da cena
  function podePastar(l, lista, k, W) {
    var s = l.z / k, h = caixaQ({ esq: 22, dir: 50, topo: -42, fundo: -2 }, l.cx, l.base, s, l.espelha), A = h.w * h.h;
    var tapa = (Math.max(0, -h.x) + Math.max(0, h.x + h.w - W)) * h.h;
    for (var i = 0; i < lista.length; i++) {
      var o = lista[i], u = o.z / k;
      if (o === l || o.base < l.base) continue;
      tapa += area(h, caixaQ({ esq: -34, dir: 24, topo: -60, fundo: 0 }, o.cx, o.base, u, o.espelha)) + area(h, caixaQ({ esq: 14, dir: 42, topo: -88, fundo: -48 }, o.cx, o.base, u, o.espelha));
    }
    return tapa <= 0.08 * A;
  }
  var CACHE = {};
  function lugares(o) {
    var W = Math.round(o.W), H = Math.round(o.H), k = Math.max(1, Math.round(o.k)), n = Math.max(1, Math.min(8, Math.round(o.n)));
    var chave = [W, H, k, n].join('|');
    if (CACHE[chave]) return clona(CACHE[chave]);
    var B = buscaToda(W, H, k, n), ps = planosDe(k, n);
    var lista = B.lg.map(function (l, i) {
      var s = l.z / k, esp = !l.e ? false : true;
      return { plano: i ? ps[i - 1].plano : 'frente', cx: l.cx, base: l.base, z: l.z, espelha: esp, caixa: caixaDe(l.cx, l.base, s), cabeca: cabecaDe(l.cx, l.base, s, esp) };
    });
    lista.forEach(function (l) { l.pasta = podePastar(l, lista, k, W); });
    var rk = { frente: 0, meio: 1, fundo: 2 };
    lista.sort(function (a, b) { return rk[a.plano] - rk[b.plano] || a.cx - b.cx || a.base - b.base; });
    var ordem = lista.map(function (l, j) { return j; }).filter(function (j) { return j; })
      .sort(function (a, b) { return lista[a].base - lista[b].base || a - b; });
    ordem.push(0);
    var z = escalas(k);
    var L = { z: { frente: B.lg[0].z, meio: z.meio, fundo: z.fundo.slice() }, cheio: n > 5, yh: Math.round(B.yh * 10) / 10, folga: B.folga, duro: B.duro, lugares: lista, ordem: ordem };
    CACHE[chave] = L;
    return clona(L);
  }
  function clona(L) { return JSON.parse(JSON.stringify(L)); }
  // o casal frente a frente: o maior z inteiro, da frente ao meio, em que as caixas ficam na cena (d <= dmax e o topo em 0
  // ou mais) e as cabeças a 4 pixels de arte ou mais (d >= dmin); d: a distância de cada um ao centro
  var PAR_D = 72;   // na cena larga os dois não se afastam mais que isto do centro (pixels de arte)
  function par(o) {
    var W = Math.round(o.W), H = Math.round(o.H), k = Math.max(1, Math.round(o.k)), E = escalas(k), z = E.frente, s, dmin, dmax;
    var meio = Math.round(W / 2), lado = Math.min(meio, W - meio), base = H - PE;
    for (;; z--) {
      s = z / k; dmin = Math.ceil(CABECA.dir * s + 2); dmax = Math.floor(lado - CAIXA.dir * s);
      if ((dmin <= dmax && base + CAIXA.topo * s >= 0) || z <= E.meio) break;
    }
    var d = Math.max(dmin, Math.min(dmax, PAR_D, Math.round(W * 0.23)));
    var lista = [false, true].map(function (esp) {
      var cx = meio + (esp ? d : -d);
      return { plano: 'frente', cx: cx, base: base, z: z, espelha: esp, caixa: caixaDe(cx, base, s), cabeca: cabecaDe(cx, base, s, esp) };
    });
    lista.forEach(function (l) { l.pasta = podePastar(l, lista, k, W); });
    return { z: z, lugares: lista, ordem: [0, 1] };
  }
  // o nascimento no Haras: o potro na frente, no meio da cena, desenhado por último, e os pais um de cada lado, virados para
  // ele. Não há arte de potro: o tamanho vem da escala, uma inteira abaixo da dos pais, que ficam na maior, da frente para
  // baixo, que couber: lado a lado (d >= lados), com os cascos dos pais TRIO_PAIS acima dos do potro, ou, sem largura, com os
  // pais na borda e o potro na frente das pernas deles; aí os pais sobem até a cabeça (e o tronco, se o potro chega nele)
  // ficar acima do topo do potro. A cabeça dos pais fica abaixo da linha da cerca se couber assim nesta escala ou na de
  // baixo. o.topo e o.topoPais: o que os botões do palco ocupam em cima (pixels de arte)
  var TRIO_PAIS = 6;
  function trio(o) {
    var W = Math.round(o.W), H = Math.round(o.H), k = Math.max(1, Math.round(o.k)), zP, zF, d, baseP;
    var meio = Math.round(W / 2), lado = Math.min(meio, W - meio), base = H - PE, chao = placas(W, H, 3).vaga.y + PLACA_H + 6;
    var topoPais = o.topoPais || 0, cerca = Math.max(topoPais, linhas(H, false).cerca);
    // põe os três com os pais em z e o topo deles em teto ou abaixo; false se não couberem
    function cabe(z, teto) {
      zP = z; zF = Math.max(1, z - 1);
      var sP = zP / k, sF = zF / k, dmax = Math.floor(lado - CAIXA.dir * sP + 1e-9), lados = Math.ceil(CAIXA.dir * (sP + sF) - 1e-9);
      var topoF = base + CAIXA.topo * sF, baseMin = Math.max(chao, Math.ceil(teto - CAIXA.topo * sP - 1e-9)), baseMax = base;
      d = Math.min(dmax, lados + 6);
      if (d < lados) baseMax = Math.floor(topoF - (d < TRONCO.dir * sP + CAIXA.dir * sF - 1e-9 ? TRONCO : CABECA).fundo * sP + 1e-9);
      baseP = Math.min(baseMax, Math.max(baseMin, base - TRIO_PAIS));
      return d >= CAIXA.dir * sP && topoF >= (o.topo || 0) && baseP >= baseMin;
    }
    for (var z = escalas(k).frente; z >= 2; z--) {
      if (cabe(z, cerca)) break;
      if (!cabe(z, topoPais)) continue;
      if (z < 3 || !cabe(z - 1, cerca)) cabe(z, topoPais);   // nem uma abaixo livra a cerca: fica esta
      break;
    }
    if (z < 2) cabe(1, topoPais);   // a reserva (k = 1 ou cena pequena demais): os três em 1, o potro do tamanho dos pais
    function lugar(plano, cx, b, z, esp) {
      return { plano: plano, cx: cx, base: b, z: z, espelha: esp, caixa: caixaDe(cx, b, z / k), cabeca: cabecaDe(cx, b, z / k, esp), pasta: false };
    }
    var r = Math.min(1, zF / k / 1.5);   // o anel do Estábulo é o do cavalo em 1,5
    return { z: zF, lugares: [lugar('frente', meio, base, zF, false), lugar('meio', meio - d, baseP, zP, false), lugar('meio', meio + d, baseP, zP, true)], ordem: [1, 2, 0],
      anel: [Math.round(ANEL[0] * r), Math.max(2, Math.round(ANEL[1] * r))] };
  }
  // a agenda dos gestos, sem sorteio: um hash inteiro (Math.imul) do lugar e do ciclo, de 0 a 1
  function hi(a, b) {
    var n = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  // a pose do cavalo do lugar i no instante t (s): null (em pé, com o idle de sempre) ou { u, m } (pastando: u 0,35, 0,7 ou 1,
  // a cabeça descendo e subindo em 3 degraus; m 1 mastigando). Cada lugar tem um ciclo próprio (15 a 22 s no meio, 22 a 29 na
  // frente); o do meio pasta de 7 a 10 s por ciclo (cerca de metade do tempo), o da frente 4,5 s em 60% dos ciclos. pode:
  // o lugar da cabeça baixa está livre (l.pasta)
  function pose(i, plano, t, pode) {
    if (!pode || plano === 'fundo') return null;
    var P = (plano === 'frente' ? 22 : 15) + hi(i, 1) * 7, tt = t + hi(i, 2) * P, c = Math.floor(tt / P), s = tt - c * P;
    var dur = plano === 'frente' ? (hi(i, c + 20) < 0.6 ? 4.5 : 0) : 7 + hi(i, c + 20) * 3, ini = 2.5;
    if (!dur || s < ini || s >= ini + dur) return null;
    var a = s - ini, q = Math.min(a, ini + dur - s), u = q < 0.14 ? 0.35 : q < 0.28 ? 0.7 : 1;
    return { u: u, m: u === 1 && Math.floor(a * 2.2) % 4 === 1 ? 1 : 0 };
  }
  // o pastar de quem foi tocado (a ficha do cavalo), dt segundos depois do toque: os degraus do pose em 4 s; depois, null
  function poseToque(dt) {
    if (!(dt >= 0 && dt < 4)) return null;
    var u = dt < 0.14 || dt >= 3.86 ? 0.35 : dt < 0.28 || dt >= 3.72 ? 0.7 : 1;
    return { u: u, m: u === 1 && Math.floor(dt * 2.2) % 4 === 1 ? 1 : 0 };
  }
  // o toque e a agenda ao mesmo tempo: vale a cabeça mais baixa, para ela não subir e descer na passagem de um para a outra
  function maisBaixa(a, b) { return a && b ? (b.u > a.u ? b : a) : a || b || null; }
  // os cavalos do fundo assados pastando (os de cabeça baixa livre, ~62%)
  function fundoPasta(i, l) { return !!l.pasta && hi(i, 5) < 0.62; }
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
   *   Pasto.LUZ_CAVALO, Pasto.LUZ_TINTAS, Pasto.VEU_FUNDO ([0,07, 0,17]: o véu de distância dos cavalos do fundo, para #c7dcd0, no tamanho maior e no menor)
   *   Pasto.grade(s)           2 quando a escala do aparelho s é par, senão 1
   *   Pasto.assa(o)            o = { W, H, g, regiao?: { nuvens, horizonte, meio } (Image), cheio, mural?: [bool × 3],
   *                            semEstaca? (true: sem a estaca da plaquinha, para a ficha do cavalo) }
   *                            -> P = { W, H, g, cheio, mural, ceu, nuvens, fundo, anel, luz, geo }
   *                            geo = { horY, cercaY, nuvY, hc, anel: [rx, ry], plaquinha: [x, y], correio: [x, y],
   *                            vaga: [x, y] } (pixels de arte). Camadas: céu (W × hc, grade de arte), nuvens (a faixa de
   *                            384 da região), fundo (W·g × H·g: a serra do Cerrado, os morros, o celeiro pequeno com o
   *                            mural das insígnias na parede — a medalha de cada insígnia ganha —, as árvores, a cerca
   *                            baixa, o pasto e a estaca da plaquinha), anel (o anel dourado na grama, sob o da frente) e
   *                            luz (W × H). Com o pasto cheio (n > 5) o pasto começa mais alto (o céu encurta). Cache por
   *                            W|H|g|cheio|mural|estaca|região pronta, no máximo CENAS_MAX guardados.
   *   Pasto.assaFundo(P, L, k, desenha)
   *                            os cavalos do fundo de L numa tela só (pixels do aparelho), recortada na união das caixas
   *                            deles; desenha(ctx, lugar, i, u) pinta cada um em coordenadas da cena inteira (o ctx já vem
   *                            transladado; u = 1 pastando). Cada um com o véu VEU_FUNDO do tamanho dele e o encaixe na
   *                            paleta (sem alfa parcial).
   *   Pasto.pasta(cv, porte, u, m)  o quadro do molde com a cabeça baixa (ver Gestos)
   *                            -> { cv, x, y } (x, y: o canto em pixels do aparelho) ou null sem cavalo no fundo
   *   Pasto.cena(ctx, P, t, o) um quadro inteiro em ctx (pixels do aparelho). o = { k, parado, L, fundo (o assaFundo),
   *                            cavalos(ctx2, t), marcas: [{ x, y, tipo: 'ativa' | 'pontos' }], entra, semAnel (sem o
   *                            anel do da frente: o casal do Haras) }. Ordem (só
   *                            source-over no ctx): céu, nuvens e pássaros (sem eles com parado), P.fundo, o.fundo, a
   *                            luz, o anel sob o da frente (deslizado de entra pixels de arte), os cavalos do meio e da
   *                            frente — o.cavalos pinta numa camada recortada na união das caixas deles (em coordenadas
   *                            da cena inteira), que recebe LUZ_CAVALO da luz (source-atop) e entra no quadro de uma vez
   *                            —, e as marcas (fitinha da ativa, balão do "+"), por código, sem texto. A luz vem antes
   *                            dos cavalos: por cima deles eles receberiam mais que LUZ_CAVALO.
   *   Pasto.guardados()        quantas cenas assadas estão no cache
   * ====================================================================================================================== */
  var LUZ_CAVALO = 0.4, VEU_FUNDO = Object.freeze([0.07, 0.17]), NUVENS_W = 384;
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
  // o "acaso" do desenho: um hash inteiro de 32 bits, de 0 a 1 (Math.imul: a multiplicação comum passava de 2^53, perdia
  // os bits de baixo e só dava de 0 a 0,5 — revisão do pasto, item 5)
  function hs(x, y, s) {
    var n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 2147483647)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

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
    // (G3, revisão: a moldura vazia é escura, de madeira, com um prego — clara, parecia janela acesa; a medalha ganha um
    // fundo de pano azul e o contorno, para não sumir no vermelho da parede)
    [19, 28.5, 38].forEach(function (x, n) {
      ret(c, x - 0.8, 23.2, 8.6, 8.6, C.tinta); ret(c, x, 24, 7, 7, mural[n] ? C.azul2 : C.mad0);
      if (mural[n]) medalha(c, x, 24); else ret(c, x + 3, 25.2, 1, 1, C.areiaP);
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
  // guardadas: o Estábulo, a ficha do cavalo fechada, a ficha aberta, o Haras, o Treino e uma de folga (no PC a ficha tem uma altura só e o
  // Haras duas, a do casal e a do nascimento)
  var CENAS_MAX = 6;
  var CENAS = [], ASSADAS = 0;
  function pronta(im) { return !!im && (im.naturalWidth || im.width) > 0 && im.complete !== false; }
  // a geometria da cena em pixels de arte (o pasto começa em mt; cheio: mais alto)
  function geoDe(W, H, cheio) {
    var mt = Math.round(H * (cheio ? 0.28 : 0.34)), cercaY = mt + Math.round(H * 0.035);
    return {
      horY: Math.max(0, mt - 74), mt: mt, cercaY: cercaY, nuvY: Math.max(0, Math.round(mt * 0.12)), hc: mt + 12,
      anel: ANEL, sol: [Math.round(0.16 * W), Math.round(0.22 * (mt + 12))],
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
    var chave = [W, H, g, cheio ? 1 : 0, mural.map(Number).join(''), o.semEstaca ? 0 : 1, comRegiao ? 'r' : '-'].join('|');
    for (i = 0; i < CENAS.length; i++) if (CENAS[i].chave === chave) { var e = CENAS.splice(i, 1)[0]; CENAS.push(e); return e.P; }
    ASSADAS++;
    var G = geoDe(W, H, cheio);
    var P = { W: W, H: H, g: g, cheio: cheio, mural: mural, geo: { horY: G.horY, cercaY: G.cercaY, nuvY: G.nuvY, hc: G.hc, anel: G.anel, plaquinha: G.plaquinha, correio: G.correio, vaga: G.vaga } };
    P.ceu = ceuDe(W, G.hc);
    P.nuvens = comRegiao ? faixa(reg.nuvens, NUVENS_W, g, 0, null) : tela(NUVENS_W, 1, g);
    var fundo = tela(W, H, g), c = fundo.getContext('2d');
    if (comRegiao) { var hz = faixa(reg.horizonte, W, g, -40, C.ceu, 0.4); c.drawImage(hz, 0, G.horY, W, hz._h); }
    c.drawImage(chaoDe(W, H, G.mt, g), 0, 0, W, H);
    // o celeiro com o véu de distância (troca de paleta, puxa para o céu) e as árvores. Desenhado já na escala dele (0,8 a
    // 1,2) e só então pixelizado, com a grade dos ret e o traço fino (1/_g) na escala também: todo pixel do celeiro fica do
    // tamanho dos outros (antes, o celeiro pronto era esticado e misturava pixels de dois tamanhos; revisão, item 9)
    var ce = G.celeiro, es = ce[2], cel = spr(Math.ceil(64 * es), Math.ceil(58 * es), g, function (k) {
      var g0 = k._g; k.scale(es, es); k._g = g0 * es; celeiro(k, mural); k._g = g0;
    });
    var vc = tela(W, H, g), vk = vc.getContext('2d');
    vk.drawImage(cel, Math.round((ce[0] - 32 * es - 2) * g) / g, Math.round((ce[1] - 56 * es - 2) * g) / g, cel._w, cel._h);
    vk.globalCompositeOperation = 'source-atop'; vk.fillStyle = rgba(C.ceu, 0.16); vk.fillRect(0, 0, W, H);
    elp(c, ce[0], ce[1] - 1, 34 * ce[2], 2.4, C.musgo1);
    c.drawImage(pixeliza(vc, 0), 0, 0, W, H);
    G.arvores.forEach(function (a) { poe(c, spr(44, a[2] + 6, g, function (k) { arvore(k, 20, a[2] + 4, a[2], a[3]); }), a[0] - 20, a[1] - a[2] - 4); });
    // a cerca baixa no fundo do pasto
    poe(c, spr(W + 16, 20, g, function (k) { cerca(k, 4, W + 12, 4, 10, 16, 5); }), -8, G.cercaY - 14);
    // a estaca da plaquinha do cavalo da frente
    var pl = G.plaquinha;
    if (!o.semEstaca) { ret(c, pl[0] - 1, pl[1] - 12, 2, 13, C.mad0); ret(c, pl[0] - 1, pl[1] - 12, 1, 13, C.mad1); elp(c, pl[0] + 1, pl[1] + 1, 3, 1, C.verde2); }
    P.fundo = pixeliza(fundo);
    P.anel = anelDe(G.anel[0], G.anel[1], g);
    P.luz = luzDe(W, H, fontesLuz(W, H, G.sol));
    P.ceu = comum(P.ceu); P.nuvens = comum(P.nuvens); P.fundo = comum(P.fundo); P.anel = comum(P.anel);
    if (comRegiao) CENAS = CENAS.filter(function (e) { return e.chave !== chave.slice(0, -1) + '-'; });
    CENAS.push({ chave: chave, P: P });
    while (CENAS.length > CENAS_MAX) CENAS.shift();
    return P;
  }

  // a união (pixels do aparelho, inteiros) das caixas dos lugares que passam no filtro, com folga de m pixels de arte
  // a união das caixas (pixels do aparelho, com m pixels de arte de margem) dos lugares do filtro, com o lugar da cabeça
  // baixa de quem pode pastar
  function uniao(L, k, filtro, m) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    L.lugares.forEach(function (l) {
      if (!filtro(l)) return;
      [l.caixa].concat(l.pasta ? [caixaQ(PASTA, l.cx, l.base, l.z / k, l.espelha)] : []).forEach(function (c) {
        x0 = Math.min(x0, c.x - m); y0 = Math.min(y0, c.y - m); x1 = Math.max(x1, c.x + c.w + m); y1 = Math.max(y1, c.y + c.h + m);
      });
    });
    if (x0 === Infinity) return null;
    return { x: Math.floor(x0 * k), y: Math.floor(y0 * k), w: Math.ceil(x1 * k) - Math.floor(x0 * k), h: Math.ceil(y1 * k) - Math.floor(y0 * k) };
  }
  // Os cavalos do fundo, assados numa tela só (a união das caixas): cada um desenhado sozinho (desenha(c, l, i, u): u = 1
  // pastando, 0 em pé; fundoPasta) e clareado pelo ar antes de entrar, por encaixe na paleta (sem alfa parcial). O véu
  // cresce com a distância: VEU_FUNDO[0] no tamanho maior do fundo, VEU_FUNDO[1] no menor; o contorno escuro do molde
  // (#2e222f) clareia junto (CONTORNO_FUNDO), senão o cavalo pequeno vira uma mancha de traço. Do fundo para a frente
  // (L.ordem). Devolve { cv, x, y } (pixels do aparelho) ou null sem cavalo no fundo.
  var CONTORNO_FUNDO = [0.12, 0.36];
  function assaFundo(P, L, k, desenha) {
    var U = uniao(L, k, function (l) { return l.plano === 'fundo'; }, 3);
    if (!U) return null;
    var cv = canvas(U.w, U.h, true), c = cv.getContext('2d'), V = rgb(C.claro), tinta = rgb(C.tinta), zMax = 0;
    c.imageSmoothingEnabled = false;
    L.lugares.forEach(function (l) { if (l.plano === 'fundo') zMax = Math.max(zMax, l.z); });
    function tom(R, G, B, v) { return lut(Math.round(R + (V[0] - R) * v), Math.round(G + (V[1] - G) * v), Math.round(B + (V[2] - B) * v)); }
    L.ordem.forEach(function (i) {
      var l = L.lugares[i];
      if (l.plano !== 'fundo') return;
      var longe = l.z < zMax ? 1 : 0, veu = VEU_FUNDO[longe], qT = tom(tinta[0], tinta[1], tinta[2], CONTORNO_FUNDO[longe]);
      // a tela do cavalo: só a caixa dele (e a da cabeça baixa), com a mesma margem
      var R = uniao(L, k, function (o) { return o === l; }, 3), u = canvas(R.w, R.h, true), cu = u.getContext('2d'), cache = {};
      cu.imageSmoothingEnabled = false;
      cu.translate(-R.x, -R.y);
      cu.save(); desenha(cu, l, i, fundoPasta(i, l) ? 1 : 0); cu.restore();
      cu.setTransform(1, 0, 0, 1, 0, 0);
      var d = cu.getImageData(0, 0, R.w, R.h), p = d.data;
      for (var j = 0; j < p.length; j += 4) {
        if (p[j + 3] < 128) { p[j] = p[j + 1] = p[j + 2] = p[j + 3] = 0; continue; }
        var ch = (p[j] << 16) | (p[j + 1] << 8) | p[j + 2], q = cache[ch];
        if (q == null) {
          var T = p[j] === tinta[0] && p[j + 1] === tinta[1] && p[j + 2] === tinta[2];
          q = T ? qT : tom(p[j], p[j + 1], p[j + 2], veu);
          // uma cor do corpo que cairia no tom do contorno clareia mais um pouco (o contorno segue separado do corpo)
          for (var e = 1; !T && q === qT && e < 5; e++) q = tom(p[j], p[j + 1], p[j + 2], veu + e * 0.06);
          cache[ch] = q;
        }
        q = PRGB[q]; p[j] = q[0]; p[j + 1] = q[1]; p[j + 2] = q[2]; p[j + 3] = 255;
      }
      cu.putImageData(d, 0, 0);
      c.drawImage(u, R.x - U.x, R.y - U.y);
    });
    return { cv: comum(cv), x: U.x, y: U.y };
  }

  /* ---------- o pastar (o estudo de profundidade, degrau 2): por código, a partir do quadro já pintado do molde ---------- */
  // Gestos.pasta(cv, porte, u, mast): cv, o quadro de 128 × 96 do molde (recolorido); u: 0 em pé a 1 com o focinho na grama;
  // mast: 0 | 1 (mastigando, a cabeça sobe um pouco). O pescoço dobra numa curva contínua a partir da cernelha (sem vinco),
  // a cabeça gira inteira na nuca; a amostragem sai de uma cópia ampliada 4× sem borrar (Scale2x duas vezes, como no
  // RotSprite) e cada pixel de saída fica com a cor mais votada. Uma faixa de espessura mínima na garganta (lar) segura o
  // pescoço de cima a baixo; a crina é cortada quando a cabeça desce; furos fechados e pedaços soltos (menos de 12 pixels)
  // saem. Só cores do quadro de entrada (a paleta do cavalo) e alfa 0 ou 255. ~9 ms por quadro: os quadros são feitos no
  // aquecimento (game.js, pastoPoses) e guardados por cavalo.
  var Gestos = (function () {
    var TINTA = [46, 34, 47]
    // por porte: a base do pescoço (P1), a nuca (P2), o polígono do pescoço, o da cabeça, os ângulos (graus) e o esticar do pescoço
    var D = {
      esguio: { P1: [68, 35], P2: [88, 13], pesc: [[65, 31], [76, 14], [88, 6], [94, 20], [89, 26], [86, 38], [84, 50], [74, 47]], cab: [[86, 3], [98, 3], [108, 24], [103, 33], [93, 28], [86, 20]], a1: 106, a2: 70, est: 2.0, lar: [17, 10] },
      padrao: { P1: [67, 35], P2: [86, 14], pesc: [[64, 32], [74, 18], [86, 8], [93, 20], [93, 40], [89, 56], [82, 52], [74, 47]], cab: [[84, 5], [98, 5], [106, 27], [101, 35], [90, 30], [84, 21]], a1: 106, a2: 70, est: 2.0, lar: [18, 10] },
      robusto: { P1: [71, 35], P2: [88, 15], pesc: [[68, 33], [74, 18], [86, 8], [95, 22], [92, 34], [93, 47], [82, 52], [74, 46]], cab: [[85, 6], [99, 6], [111, 30], [104, 39], [92, 34], [85, 24]], a1: 106, a2: 70, est: 1.95, lar: [22, 12] }
    }
    function tela(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c }
    function dentro(p, x, y) { for (var i = 0, j = p.length - 1, d = false; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d }
    function le(cv) { var t = tela(128, 96), c = t.getContext('2d', { willReadFrequently: true }); c.drawImage(cv, 0, 0); return new Uint32Array(c.getImageData(0, 0, 128, 96).data.buffer) }
    // Scale2x: dobra sem borrar (a rotação amostra daqui, como no RotSprite)
    function dobra(p, w, h) {
      var o = new Uint32Array(w * h * 4)
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var e = p[y * w + x], b = y ? p[(y - 1) * w + x] : 0, d = x ? p[y * w + x - 1] : 0, f = x < w - 1 ? p[y * w + x + 1] : 0, g = y < h - 1 ? p[(y + 1) * w + x] : 0, i = (y * 2 * w + x) * 2, m = b !== g && d !== f
        o[i] = m && d === b ? d : e; o[i + 1] = m && b === f ? f : e; o[i + 2 * w] = m && d === g ? d : e; o[i + 2 * w + 1] = m && g === f ? f : e
      }
      return o
    }
    function poe(p) { var t = tela(128, 96), c = t.getContext('2d'), d = c.createImageData(128, 96); new Uint32Array(d.data.buffer).set(p); c.putImageData(d, 0, 0); return t }
    var T32 = (255 << 24 | TINTA[2] << 16 | TINTA[1] << 8 | TINTA[0]) >>> 0
    // u: 0 em pé, 1 com o focinho na grama; mast: 0 | 1 (a cabeça sobe um pouco, mastigando). O pescoço dobra numa curva
    // contínua (sem vinco na cernelha); a cabeça gira inteira na nuca. Cada pixel de saída fica com a cor mais votada.
    function pasta(p, porte, u, mast) {
      var G = D[porte], W = 128, H = 96, q = dobra(dobra(p, W, H), W * 2, H * 2), o = new Uint32Array(W * H), x, y, i
      var vx = G.P2[0] - G.P1[0], vy = G.P2[1] - G.P1[1], L = Math.hypot(vx, vy), ex = vx / L, ey = vy / L, a1 = G.a1 * u * Math.PI / 180, es = 1 + (G.est - 1) * u
      var rh = a1 - (G.a2 * u * Math.PI / 180 + (mast ? 0.1 : 0)), N = 80, S0 = -3, esp = []
      function ang(s) { var t = Math.max(0, Math.min(1, (s - S0) / (L * 0.5 - S0))); return a1 * t * t * (3 - 2 * t) }
      for (var n = 0, X = G.P1[0] + ex * S0, Y = G.P1[1] + ey * S0, ds = (L - S0) / N; n <= N; n++) { var s = S0 + n * ds, th = ang(s), c = Math.cos(th), k = Math.sin(th), e2 = s > 0 ? es : 1; esp.push([X, Y, c, k]); X += (ex * c - ey * k) * ds * e2; Y += (ex * k + ey * c) * ds * e2 }
      var fim = esp[N], ch = Math.cos(rh), sh = Math.sin(rh), votos = new Map()
      function vota(fx, fy, v, peso) { var ix = Math.floor(fx), iy = Math.floor(fy); if (ix < 0 || iy < 0 || ix >= W || iy >= H) return; var i = iy * W + ix, m = votos.get(i); if (!m) votos.set(i, m = new Map()); m.set(v, (m.get(v) || 0) + peso) }
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var v = p[y * W + x]; if (v && !dentro(G.pesc, x + 0.5, y + 0.5) && !dentro(G.cab, x + 0.5, y + 0.5)) o[y * W + x] = v }
      // as cores do pescoço: a mais comum (corpo), a sombra dele (a mais comum entre as mais escuras) e as da crina (as da linha de cima)
      var cont = new Map(), lum = function (v) { return (v & 255) * 0.3 + (v >> 8 & 255) * 0.59 + (v >> 16 & 255) * 0.11 }, crina = new Set(), topo = new Map()
      for (y = 0; y < 60; y++) for (x = 60; x < W; x++) { v = p[y * W + x]; if (!v || v === T32) continue; if (dentro(G.pesc, x + 0.5, y + 0.5)) { var pe0 = -(x - G.P1[0]) * ey + (y - G.P1[1]) * ex; (pe0 < 2.5 ? topo : cont).set(v, ((pe0 < 2.5 ? topo : cont).get(v) || 0) + 1) } }
      var corpo = 0, n0 = 0, somb = 0; cont.forEach(function (n, v) { if (n > n0 && !((topo.get(v) || 0) > n)) { n0 = n; corpo = v } }); n0 = 0; cont.forEach(function (n, v) { if (n > n0 && lum(v) < lum(corpo) - 8 && v !== corpo) { n0 = n; somb = v } }); somb = somb || corpo
      var tronco = new Set(); for (y = 36; y < 56; y++) for (x = 40; x < 62; x++) tronco.add(p[y * W + x])
      for (y = 30; y < 75; y++) for (x = 0; x < 26; x++) { v = p[y * W + x]; if (v && v !== T32 && !tronco.has(v)) crina.add(v) }
      topo.forEach(function (n, v) { if (v !== corpo && v !== somb && n > (cont.get(v) || 0) * 0.5) crina.add(v) })
      for (var iy = 0; iy < 60 * 4; iy++) for (var ix = 60 * 4; ix < W * 4; ix++) {
        v = q[iy * W * 4 + ix]; if (!v) continue
        var fx = (ix + 0.5) / 4, fy = (iy + 0.5) / 4, cab = dentro(G.cab, fx, fy)
        if (!cab && !dentro(G.pesc, fx, fy)) continue
        if (cab) { var dx = fx - G.P2[0], dy = fy - G.P2[1]; vota(fim[0] + dx * ch - dy * sh, fim[1] + dx * sh + dy * ch, v, 1.6); continue }
        dx = fx - G.P1[0]; dy = fy - G.P1[1]; var al = dx * ex + dy * ey, pe = -dx * ey + dy * ex
        if (u > 0.2 && pe > G.lar[0] - 6 && al > S0 && (crina.has(v) || (v === T32 && pe > G.lar[0] - 2))) continue
        if (al <= S0) { vota(fx, fy, v, 1); continue }
        var m = Math.min(N, Math.round((Math.min(al, L) - S0) / ds)), E = esp[m], sob = Math.max(0, al - L)
        vota(E[0] + (-ey * E[2] - ex * E[3]) * pe + (ex * E[2] - ey * E[3]) * sob, E[1] + (-ey * E[3] + ex * E[2]) * pe + (ex * E[3] + ey * E[2]) * sob, v, 1)
      }
      var novo = new Uint8Array(W * H)
      votos.forEach(function (m, i) { var tot = 0, mel = 0, cor = 0; m.forEach(function (n, v) { tot += n; if (n > mel) { mel = n; cor = v } }); if (tot < 5 && !o[i]) return; o[i] = cor; novo[i] = 1 })
      if (u > 0) for (n = 0; n <= N; n++) { var E = esp[n], q1 = n / N, lw = G.lar[0] + (G.lar[1] - G.lar[0]) * q1; if (q1 < 0.12) continue
        for (var w = 0.5; w < lw; w += 0.5) { var bx = Math.floor(E[0] + (-ey * E[2] - ex * E[3]) * w), by = Math.floor(E[1] + (-ey * E[3] + ex * E[2]) * w); if (bx < 0 || by < 0 || bx >= W || by >= H) continue; i = by * W + bx; if (!o[i] || (o[i] === T32 && w < lw - 1.5 && novo[i])) { o[i] = w > lw * 0.62 ? somb : corpo; novo[i] = 1 } } }
      for (var volta = 0; volta < 2; volta++) for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { i = y * W + x; if (o[i]) continue; var z = [o[i - 1], o[i + 1], o[i - W], o[i + W]].filter(Boolean); if (z.length >= 3) { o[i] = z[0] === T32 ? z[1] : z[0]; novo[i] = 1 } }
      for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { i = y * W + x; if (o[i] && (y < 70 || novo[i]) && x > 58 && o[i] !== T32 && (!o[i - 1] || !o[i + 1] || !o[i - W] || !o[i + W])) novo[i] = 2; if (novo[i] && !o[i - 1] + !o[i + 1] + !o[i - W] + !o[i + W] >= 4) o[i] = 0 }
      if (u > 0) for (i = 0; i < o.length; i++) if (novo[i] === 2 && o[i]) o[i] = T32
      // furos fechados por dentro (a garganta que dobrou): pegam a cor do vizinho de cima
      if (u > 0) { var fora = new Uint8Array(W * H), fila = [0], g = 0; fora[0] = 1; while (g < fila.length) { var r0 = fila[g++], cx = r0 % W; [cx ? r0 - 1 : -1, cx < W - 1 ? r0 + 1 : -1, r0 - W, r0 + W].forEach(function (t) { if (t >= 0 && t < o.length && !o[t] && !fora[t]) { fora[t] = 1; fila.push(t) } }) }
        var furos = {}; for (i = W; i < o.length; i++) if (!o[i] && !fora[i] && i % W > 62 && i < 72 * W) o[i] = o[i - W] }
      // peças soltas (menos de 12 pixels) saem
      var viu = new Uint8Array(W * H)
      for (i = 0; i < o.length; i++) { if (!o[i] || viu[i]) continue; var f = [i], j = 0; viu[i] = 1; while (j < f.length) { var r = f[j++]; [r - 1, r + 1, r - W, r + W, r - W - 1, r - W + 1, r + W - 1, r + W + 1].forEach(function (t) { if (t >= 0 && t < o.length && o[t] && !viu[t]) { viu[t] = 1; f.push(t) } }) } if (f.length < 12) f.forEach(function (t) { o[t] = 0 }) }
      return o
    }
    return { pasta: function (cv, porte, u, m) { return poe(pasta(le(cv), porte, u, m)) }, D: D }
  })()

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
  // o anel de L: o do pasto, ou um do tamanho de L.anel (o do potro no Haras), guardado no próprio P
  function anelDoLugar(P, L) {
    var a = L && L.anel;
    if (!a || a[0] === P.geo.anel[0]) return P.anel;
    var ch = a.join('|'), M = P.aneis || (P.aneis = {});
    return M[ch] || (M[ch] = comum(anelDe(a[0], a[1], P.g)));
  }
  function rectAnel(P, L, k, entra) {
    if (!L || !L.lugares[0]) return null;
    var f = L.lugares[0], im = anelDoLugar(P, L), aw = im.width / P.g, ah = im.height / P.g;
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
    var anel = o.semAnel ? null : rectAnel(P, L, k, o.entra), anelImg = anel && anelDoLugar(P, L);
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
    // 3. o cenário, o fundo assado e a luz, 1:1 nos mesmos retângulos: uma cópia só, recortada na união deles (a luz tem
    // alfa parcial no céu: dois retângulos que se cruzam, copiados um a um, clareavam duas vezes o pedaço em comum)
    if (sujos) {
      var bx0 = Infinity, by0 = Infinity, bx1 = 0, by1 = 0;
      ctx.save(); ctx.beginPath();
      todos.forEach(function (r) { ctx.rect(r.x, r.y, r.w, r.h); bx0 = Math.min(bx0, r.x); by0 = Math.min(by0, r.y); bx1 = Math.max(bx1, r.x + r.w); by1 = Math.max(by1, r.y + r.h); });
      ctx.clip();
      ctx.drawImage(B.resto, bx0, by0, bx1 - bx0, by1 - by0, bx0, by0, bx1 - bx0, by1 - by0);
      ctx.restore();
    } else ctx.drawImage(B.resto, 0, 0);
    if (anel) ctx.drawImage(anelImg, anel.x, anel.y, anel.w, anel.h);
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
      if (anel) ctx.drawImage(anelImg, anel.x, anel.y, anel.w, anel.h);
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
    // as ferramentas de desenho, para o Rancho (rancho.js) pintar com a mesma paleta e a mesma passada de pixel (Rancho
    // A4, Tarefa 5). Só exportadas: o desenho do pasto não muda
    tinta: Object.freeze({
      C: C, PAL: PAL, PRGB: PRGB, rgb: rgb, lut: lut, hs: hs, canvas: canvas, comum: comum, tela: tela, pixeliza: pixeliza,
      contorno: contorno, spr: spr, poe: poe, ret: ret, caminho: caminho, pol: pol, elp: elp, lin: lin, grad: grad, rgba: rgba
    }),
    LUZ_CAVALO: LUZ_CAVALO,
    LUZ_TINTAS: LUZ_TINTAS,
    VEU_FUNDO: VEU_FUNDO,
    grade: function (s) { return s % 2 === 0 ? 2 : 1; },
    assa: assa,
    assaFundo: assaFundo,
    cena: cena,
    // as camadas paradas do tamanho do aparelho (céu e resto, ~6,7 MB a 360x780@3): quanto ocupam e soltá-las ao sair da
    // tela (a volta ao Estábulo as monta de novo no 1º quadro, alguns ms; revisão do pasto, régua de memória)
    camadasBytes: function () { return BG ? (BG.ceu.width * BG.ceu.height + BG.resto.width * BG.resto.height) * 4 : 0; },
    solta: function () { BG = null; },
    guardados: function () { return CENAS.length; },
    // quantas vezes um pasto novo foi assado (o rancho-metas confere que a 1ª ida ao Estábulo, do Rancho, não assa)
    assadas: function () { return ASSADAS; },
    CAIXA: CAIXA,
    CABECA: CABECA,
    CORPO: CORPO,
    PASTA: PASTA,
    escalas: escalas,
    placas: placas,
    marcaDe: marcaDe,
    caixaQ: caixaQ,
    lugares: lugares,
    par: par,
    trio: trio,
    pose: pose,
    poseToque: poseToque,
    maisBaixa: maisBaixa,
    fundoPasta: fundoPasta,
    pasta: function (cv, porte, u, m) { return Gestos.pasta(cv, porte, u, m); },
    distribui: distribui,
    troca: troca
  };
}));
