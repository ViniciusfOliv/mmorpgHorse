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
    if (fundoAntes) for (j = 0; j < nf; j++) ruins += poe(lg, W, H, 'fundo', s.fundo, ID.fundo[j], cxF, baseF, cheio);
    for (j = 0; j < nm; j++) ruins += poe(lg, W, H, 'meio', s.meio, ID.meio[j], cxF, baseF, false);
    if (!fundoAntes) for (j = 0; j < nf; j++) ruins += poe(lg, W, H, 'fundo', s.fundo, ID.fundo[j], cxF, baseF, cheio);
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
  function poe(lg, W, H, plano, sc, ideal, cxF, baseF, cheio) {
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

  return {
    CAIXA: CAIXA,
    CABECA: CABECA,
    escalas: escalas,
    lugares: lugares,
    distribui: distribui,
    troca: troca
  };
}));
