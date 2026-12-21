/* Exemplos Rancho/Estábulo — caixa de ferramentas de pixel (só Resurrect 64, alfa binário, coordenadas inteiras) */
(function () {
  'use strict';
  var C = {
    tinta: '#2e222f', roxo1: '#3e3546', roxo2: '#625565', rosaP: '#966c6c', areiaP: '#ab947a', vio: '#694f62', lilas: '#7f708a',
    cinza: '#9babb2', claro: '#c7dcd0', branco: '#ffffff',
    vinho: '#6e2727', verm1: '#b33831', verm2: '#ea4f36', lar1: '#f57d4a', carm: '#ae2334', verm3: '#e83b3b', lar2: '#fb6b1d',
    ouro1: '#f79617', ouro2: '#f9c22b', uva: '#7a3045',
    mad1: '#9e4539', mad2: '#cd683d', mad3: '#e6904e', palha: '#fbb954', mad0: '#4c3e24', oliva: '#676633', capim: '#a2a947',
    lima: '#d5e04b', creme: '#fbff86', mata0: '#165a4c',
    verde1: '#239063', verde2: '#1ebc73', verde3: '#91db69', verde4: '#cddf6c', noite0: '#313638', musgo0: '#374e4a', musgo1: '#547e64',
    musgo2: '#92a984', musgo3: '#b2ba90', mar0: '#0b5e65',
    mar1: '#0b8a8f', mar2: '#0eaf9b', mar3: '#30e1b9', mar4: '#8ff8e2', azul0: '#323353', azul1: '#484a77', azul2: '#4d65b4',
    azul3: '#4d9be6', ceu: '#8fd3ff', ameixa: '#45293f',
    rox1: '#6b3e75', rox2: '#905ea9', rox3: '#a884f3', rosa0: '#eaaded', mag0: '#753c54', mag1: '#a24b6f', mag2: '#cf657f',
    mag3: '#ed8099', mag4: '#831c5d', mag5: '#c32454', rosa1: '#f04f78', rosa2: '#f68181', pele1: '#fca790', pele2: '#fdcbb0'
  };
  function R(c, x, y, w, h, col) { if (w <= 0 || h <= 0) return; c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function box(c, x, y, w, h, fill, line) { R(c, x, y, w, h, line || C.tinta); R(c, x + 1, y + 1, w - 2, h - 2, fill); }
  // polígono por varredura (sem suavização)
  function poly(c, pts, col) {
    var y0 = Infinity, y1 = -Infinity, i;
    for (i = 0; i < pts.length; i++) { y0 = Math.min(y0, pts[i][1]); y1 = Math.max(y1, pts[i][1]); }
    c.fillStyle = col;
    for (var y = Math.ceil(y0); y <= Math.floor(y1); y++) {
      var xs = [];
      for (i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        if (a[1] === b[1]) { if (a[1] === y) { xs.push(a[0], b[0]); } continue; }
        var ya = Math.min(a[1], b[1]), yb = Math.max(a[1], b[1]);
        if (y < ya || y > yb) continue;
        xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
      }
      if (xs.length < 2) continue;
      var xa = Math.round(Math.min.apply(null, xs)), xb = Math.round(Math.max.apply(null, xs));
      c.fillRect(xa, y, xb - xa + 1, 1);
    }
  }
  function polyO(c, pts, fill, line) {
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    d.forEach(function (o) { poly(c, pts.map(function (p) { return [p[0] + o[0], p[1] + o[1]]; }), line || C.tinta); });
    poly(c, pts, fill);
  }
  function hash(x, y, s) { var n = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0; n = (n ^ (n >> 13)) * 1274126177 | 0; return ((n ^ (n >> 16)) >>> 0) / 4294967296; }
  function tabuasV(c, x, y, w, h, base, risco, passo, luz) {
    R(c, x, y, w, h, base);
    for (var i = passo; i < w; i += passo) R(c, x + i, y, 1, h, risco);
    if (luz) for (var j = 1; j < w; j += passo) R(c, x + j, y, 1, h, luz);
  }
  function tabuasH(c, x, y, w, h, base, risco, passo, luz) {
    R(c, x, y, w, h, base);
    for (var i = passo; i < h; i += passo) R(c, x, y + i, w, 1, risco);
    if (luz) for (var j = 1; j < h; j += passo) R(c, x, y + j, w, 1, luz);
  }
  function xadrez(c, x, y, w, h, col) { c.fillStyle = col; for (var j = 0; j < h; j++) for (var i = (j + x + y) & 1; i < w; i += 2) c.fillRect(x + i, y + j, 1, 1); }
  // elipse cheia
  function elipse(c, cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (var y = -ry; y <= ry; y++) { var w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01)))); c.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  }
  // grama/terra com textura determinística (manchas claras, riscos de 2 px)
  function chao(c, x, y, w, h, base, claro, escuro, semente, dens) {
    R(c, x, y, w, h, base);
    dens = dens || 0.035;
    for (var j = 0; j < h; j += 2) for (var i = 0; i < w; i += 3) {
      var r = hash(i, j, semente);
      if (r < dens) R(c, x + i, y + j, 2, 1, claro);
      else if (escuro && r > 1 - dens * 0.6) R(c, x + i, y + j, 1, 1, escuro);
    }
  }
  function ceu(c, w, h) {
    var a = Math.round(h * 0.34), b = Math.round(h * 0.72);
    R(c, 0, 0, w, a, C.azul3); R(c, 0, a, w, b - a, C.ceu); R(c, 0, b, w, h - b, C.mar4);
    xadrez(c, 0, a - 2, w, 2, C.ceu); xadrez(c, 0, b - 2, w, 2, C.mar4);
  }
  // camada de 384 px que repete, deslocada
  function camada(c, img, dx, y, W) {
    if (!img) return;
    var w = img.width, x = ((Math.round(dx) % w) + w) % w - w;
    for (; x < W; x += w) c.drawImage(img, x, Math.round(y));
  }
  // cerca: postes a cada `passo`, 2 réguas
  function cerca(c, x0, x1, y, alt, cor, sombra, passo) {
    passo = passo || 14;
    R(c, x0, y + 2, x1 - x0, 2, cor); R(c, x0, y + 4, x1 - x0, 1, sombra);
    R(c, x0, y + Math.round(alt * 0.55), x1 - x0, 2, cor); R(c, x0, y + Math.round(alt * 0.55) + 2, x1 - x0, 1, sombra);
    for (var x = x0; x <= x1 - 3; x += passo) { R(c, x - 1, y - 1, 5, alt + 2, C.tinta); R(c, x, y, 3, alt, cor); R(c, x + 2, y + 1, 1, alt - 1, sombra); }
  }
  function sombraChao(c, cx, y, rx, col) { R(c, cx - rx, y, rx * 2, 2, col); R(c, cx - rx + 3, y + 2, rx * 2 - 6, 1, col); R(c, cx - rx + 3, y - 1, rx * 2 - 6, 1, col); }

  /* ---------- prédios de vista lateral (PROVISÓRIOS: "arte nova a gerar") ---------- */
  // Estábulo/celeiro vermelho. x = esquerda, by = linha do chão. ~104 × 98 (k = 1) — k inteiro não é usado: desenhado no tamanho.
  function celeiro(c, x, by, w, h) {
    w = w || 104; h = h || 60;
    var top = by - h, mx = x + (w >> 1), rh = Math.round(w * 0.36);
    // telhado (duas águas quebradas)
    var tel = [[x - 6, top + 2], [x + Math.round(w * 0.16), top - Math.round(rh * 0.62)], [mx, top - rh], [x + w - Math.round(w * 0.16), top - Math.round(rh * 0.62)], [x + w + 6, top + 2]];
    polyO(c, tel, C.roxo2);
    // frontão vermelho por dentro
    var fr = [[x + 2, top + 2], [x + Math.round(w * 0.2), top - Math.round(rh * 0.5)], [mx, top - rh + 7], [x + w - Math.round(w * 0.2), top - Math.round(rh * 0.5)], [x + w - 2, top + 2]];
    poly(c, fr, C.verm1);
    // beiral claro
    for (var i = 0; i < 4; i++) {
      var a = tel[i], b = tel[i + 1], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (var t = 0; t <= n; t++) { var px = Math.round(a[0] + (b[0] - a[0]) * t / n), py = Math.round(a[1] + (b[1] - a[1]) * t / n); R(c, px, py, 1, 2, C.cinza); R(c, px, py + 2, 1, 2, C.roxo1); }
    }
    // corpo
    R(c, x - 1, top, w + 2, h + 1, C.tinta);
    tabuasV(c, x, top + 1, w, h - 1, C.verm1, C.vinho, 6, null);
    R(c, x, top + 1, w, 3, C.vinho);                          // sombra do beiral
    R(c, x, by - 3, w, 3, C.vinho);
    R(c, x, top + 1, 3, h - 1, C.claro); R(c, x + w - 3, top + 1, 3, h - 1, C.cinza);   // cantoneiras
    // janela do feno
    var jw = Math.round(w * 0.2), jx = mx - (jw >> 1), jy = top - Math.round(rh * 0.5);
    box(c, jx - 1, jy - 1, jw + 2, 14, C.ameixa, C.claro); R(c, jx, jy + 7, jw, 5, C.palha); R(c, jx + 1, jy + 6, jw - 3, 1, C.ouro2); xadrez(c, jx, jy + 9, jw, 2, C.ouro1);
    // ferradura
    R(c, mx - 4, top + 5, 9, 8, C.tinta); R(c, mx - 3, top + 6, 7, 6, C.ouro2); R(c, mx - 1, top + 8, 3, 4, C.verm1); R(c, mx - 1, top + 12, 3, 1, C.tinta);
    // porta dupla
    var pw = Math.round(w * 0.46), ph = Math.round(h * 0.68), px0 = mx - (pw >> 1), py0 = by - ph;
    R(c, px0 - 2, py0 - 2, pw + 4, ph + 2, C.claro); R(c, px0, py0, pw, ph, C.ameixa);
    // escuro de dentro + luz do lampião
    R(c, px0 + 3, py0 + 3, pw - 6, ph - 3, C.tinta); xadrez(c, px0 + 3, by - 9, pw - 6, 3, C.mad0); R(c, px0 + 3, by - 6, pw - 6, 6, C.mad0); R(c, px0 + 5, by - 4, pw - 10, 4, C.palha); xadrez(c, px0 + 5, by - 6, pw - 10, 2, C.palha);
    // folhas da porta abertas para os lados
    var fw = Math.round(pw * 0.36);
    [[px0 - fw + 2, 1], [px0 + pw - 2, -1]].forEach(function (f) {
      box(c, f[0], py0 - 1, fw, ph + 1, C.verm2, C.tinta);
      R(c, f[0] + 1, py0, fw - 2, 2, C.claro); R(c, f[0] + 1, by - 3, fw - 2, 2, C.claro); R(c, f[0] + 1, py0, 2, ph - 1, C.claro); R(c, f[0] + fw - 3, py0, 2, ph - 1, C.claro);
      for (var k = 0; k < fw - 4; k++) { var yy = py0 + 2 + Math.round(k * (ph - 6) / (fw - 4)); R(c, f[0] + 2 + k, yy, 1, 2, C.claro); R(c, f[0] + fw - 3 - k, yy, 1, 2, C.claro); }
    });
    // lampião
    R(c, x + 9, top + 12, 5, 8, C.tinta); R(c, x + 10, top + 14, 3, 5, C.creme); R(c, x + 11, top + 15, 1, 3, C.ouro2);
  }
  // Haras: galpão de madeira com telhado verde e duas meias-portas
  function haras(c, x, by, w, h) {
    w = w || 96; h = h || 50;
    var top = by - h, mx = x + (w >> 1), rh = Math.round(w * 0.26);
    polyO(c, [[x - 7, top + 2], [mx, top - rh], [x + w + 7, top + 2]], C.verde1);
    poly(c, [[x + 3, top + 2], [mx, top - rh + 8], [x + w - 3, top + 2]], C.mad2);
    for (var i = 0; i <= (w >> 1) + 7; i++) { var yy = top + 2 - Math.round(i * (rh + 2) / ((w >> 1) + 7)); R(c, x - 7 + i, yy, 1, 2, C.verde3); R(c, x + w + 7 - i, yy, 1, 2, C.verde2); R(c, x - 7 + i, yy + 2, 1, 3, C.mata0); R(c, x + w + 7 - i, yy + 2, 1, 3, C.mata0); }
    R(c, x - 1, top, w + 2, h + 1, C.tinta);
    tabuasV(c, x, top + 1, w, h - 1, C.mad2, C.mad1, 7, null);
    R(c, x, top + 1, w, 3, C.mad1); R(c, x, by - 2, w, 2, C.mad1);
    R(c, x, top + 1, 3, h - 1, C.mad3); R(c, x + w - 3, top + 1, 3, h - 1, C.mad1);
    // placa do coração
    box(c, mx - 9, top - Math.round(rh * 0.55), 19, 14, C.pele2, C.tinta);
    var hx = mx - 5, hy = top - Math.round(rh * 0.55) + 3;
    R(c, hx, hy + 1, 11, 4, C.rosa1); R(c, hx + 1, hy, 4, 1, C.rosa1); R(c, hx + 6, hy, 4, 1, C.rosa1); R(c, hx + 1, hy + 5, 9, 1, C.rosa1); R(c, hx + 2, hy + 6, 7, 1, C.rosa1); R(c, hx + 3, hy + 7, 5, 1, C.rosa1); R(c, hx + 4, hy + 8, 3, 1, C.rosa1); R(c, hx + 5, hy + 9, 1, 1, C.rosa1); R(c, hx + 2, hy + 1, 2, 2, C.pele1);
    // duas baias (meia-porta)
    var bw = Math.round(w * 0.3), bh = Math.round(h * 0.74);
    [x + Math.round(w * 0.12), x + w - Math.round(w * 0.12) - bw].forEach(function (bx, k) {
      R(c, bx - 2, by - bh - 2, bw + 4, bh + 2, C.mad0); R(c, bx, by - bh, bw, bh, C.tinta);
      R(c, bx + 2, by - bh + 2, bw - 4, Math.round(bh * 0.45), C.ameixa);
      box(c, bx, by - Math.round(bh * 0.5), bw, Math.round(bh * 0.5), C.mad3, C.tinta);
      var py = by - Math.round(bh * 0.5) + 1, ph = Math.round(bh * 0.5) - 2;
      R(c, bx + 1, py, bw - 2, 2, C.palha); R(c, bx + 1, py + ph - 2, bw - 2, 2, C.mad1);
      for (var q = 0; q < bw - 2; q++) { R(c, bx + 1 + q, py + Math.round(q * (ph - 1) / (bw - 2)), 1, 1, C.mad1); R(c, bx + bw - 2 - q, py + Math.round(q * (ph - 1) / (bw - 2)), 1, 1, C.mad1); }
      if (k === 1) { R(c, bx + 4, by - bh + 5, 8, 2, C.palha); R(c, bx + 5, by - bh + 4, 3, 1, C.ouro2); }
    });
  }
  // Loja: barraca com toldo listrado e balcão. O lojista entra por fora (sprite), entre fundo() e frente()
  function lojaFundo(c, x, by, w, h) {
    w = w || 78; h = h || 66;
    var top = by - h;
    R(c, x + 2, top + 10, 3, h - 10, C.tinta); R(c, x + w - 5, top + 10, 3, h - 10, C.tinta); R(c, x + 3, top + 10, 1, h - 10, C.mad2); R(c, x + w - 4, top + 10, 1, h - 10, C.mad2);
    R(c, x + 5, top + 14, w - 10, h - 30, C.ameixa);
    // prateleiras com potes
    for (var s = 0; s < 2; s++) {
      var sy = top + 26 + s * 13; R(c, x + 5, sy, w - 10, 2, C.mad1);
      for (var i = 0; i < Math.floor((w - 16) / 9); i++) { var col = [C.verm3, C.ouro2, C.mar3, C.rox3, C.verde3, C.rosa2][(i + s * 2) % 6]; R(c, x + 9 + i * 9, sy - 7, 5, 7, C.tinta); R(c, x + 10 + i * 9, sy - 6, 3, 5, col); R(c, x + 10 + i * 9, sy - 6, 1, 2, C.branco); }
    }
  }
  function lojaFrente(c, x, by, w, h) {
    w = w || 78; h = h || 66;
    var top = by - h;
    // balcão
    box(c, x, by - 20, w, 20, C.mad2, C.tinta); R(c, x + 1, by - 19, w - 2, 3, C.palha); R(c, x + 1, by - 16, w - 2, 1, C.mad1);
    for (var i = 10; i < w - 2; i += 12) R(c, x + i, by - 15, 1, 14, C.mad1);
    R(c, x + 1, by - 3, w - 2, 2, C.mad1);
    // saco e caixote na frente
    box(c, x + w - 20, by - 12, 14, 12, C.areiaP, C.tinta); R(c, x + w - 18, by - 10, 4, 2, C.pele2); R(c, x + w - 16, by - 14, 6, 3, C.tinta); R(c, x + w - 15, by - 13, 4, 2, C.areiaP);
    // toldo
    R(c, x - 4, top, w + 8, 15, C.tinta);
    for (var k = 0; k < w + 6; k++) { var listra = (Math.floor(k / 7) & 1) ? C.branco : C.verm3; R(c, x - 3 + k, top + 1, 1, 10, listra); if ((k % 7) !== 0 && (k % 7) !== 6) R(c, x - 3 + k, top + 11, 1, 3, listra === C.branco ? C.claro : C.verm1); else R(c, x - 3 + k, top + 11, 1, 3, C.tinta); }
    R(c, x - 3, top + 1, w + 6, 2, C.pele2); xadrez(c, x - 3, top + 9, w + 6, 2, C.vio);
    // moeda na placa
    box(c, x + (w >> 1) - 7, top - 9, 15, 11, C.mad3, C.tinta); R(c, x + (w >> 1) - 3, top - 7, 7, 7, C.ouro2); R(c, x + (w >> 1) - 2, top - 6, 2, 2, C.creme); R(c, x + (w >> 1), top - 5, 2, 3, C.ouro1);
  }
  // Portão da pista (longe): arco com faixa quadriculada e bandeiras
  function portaoPista(c, x, by, w, h, t) {
    w = w || 46; h = h || 40;
    var top = by - h;
    R(c, x - 1, top + 6, 6, h - 6, C.tinta); R(c, x, top + 7, 4, h - 7, C.mad2); R(c, x + 3, top + 7, 1, h - 7, C.mad1);
    R(c, x + w - 5, top + 6, 6, h - 6, C.tinta); R(c, x + w - 4, top + 7, 4, h - 7, C.mad2); R(c, x + w - 1, top + 7, 1, h - 7, C.mad1);
    R(c, x - 3, top + 3, w + 6, 13, C.tinta);
    for (var j = 0; j < 3; j++) for (var i = 0; i < Math.ceil((w + 4) / 4); i++) R(c, x - 2 + i * 4, top + 4 + j * 4, Math.min(4, w + 2 - i * 4), j === 2 ? 3 : 4, ((i + j) & 1) ? C.tinta : C.branco);
    // bandeiras
    [x + 1, x + w - 3].forEach(function (fx, k) {
      R(c, fx, top - 9, 2, 13, C.tinta);
      var f = (Math.floor((t || 0) * 3) + k) & 1;
      R(c, fx + 2, top - 9 + f, 8, 6, C.tinta); R(c, fx + 2, top - 8 + f, 7, 4, k ? C.ouro2 : C.verm3); R(c, fx + 6, top - 7 + f, 3, 2, k ? C.ouro1 : C.verm1);
    });
  }
  // Treino: obstáculo de salto + baú + fardo de feno
  function obstaculo(c, x, by) {
    [x, x + 40].forEach(function (px) { R(c, px - 1, by - 27, 6, 28, C.tinta); R(c, px, by - 26, 4, 26, C.claro); R(c, px + 3, by - 26, 1, 26, C.cinza); R(c, px - 2, by - 3, 8, 4, C.tinta); R(c, px - 1, by - 2, 6, 2, C.cinza); });
    [by - 22, by - 13].forEach(function (y) { R(c, x + 4, y - 1, 36, 5, C.tinta); for (var i = 0; i < 36; i++) R(c, x + 4 + i, y, 1, 3, (Math.floor(i / 6) & 1) ? C.branco : C.verm3); R(c, x + 4, y + 2, 36, 1, C.vio); });
  }
  function bau(c, x, by, cheio, t) {
    box(c, x, by - 14, 20, 14, C.mad2, C.tinta); R(c, x + 1, by - 13, 18, 5, C.mad3); R(c, x + 1, by - 8, 18, 1, C.tinta);
    R(c, x + 1, by - 13, 2, 12, C.ouro2); R(c, x + 17, by - 13, 2, 12, C.ouro1); R(c, x + 8, by - 10, 4, 5, C.tinta); R(c, x + 9, by - 9, 2, 3, C.ouro2);
    R(c, x + 1, by - 2, 18, 1, C.mad1);
    if (cheio) {
      R(c, x + 2, by - 17, 16, 4, C.tinta); R(c, x + 3, by - 16, 14, 3, C.ouro2); R(c, x + 5, by - 17, 3, 1, C.creme); R(c, x + 11, by - 17, 4, 1, C.ouro1); R(c, x + 4, by - 16, 2, 1, C.creme); R(c, x + 13, by - 15, 2, 1, C.mar3);
      var f = Math.floor((t || 0) * 2) % 3;
      var s = [[x + 3, by - 23], [x + 15, by - 21], [x + 9, by - 26]][f];
      R(c, s[0], s[1] - 2, 1, 5, C.creme); R(c, s[0] - 2, s[1], 5, 1, C.creme); R(c, s[0], s[1], 1, 1, C.branco);
    }
  }
  function fardo(c, x, by, w) {
    w = w || 22;
    box(c, x, by - 14, w, 14, C.palha, C.tinta); R(c, x + 1, by - 13, w - 2, 2, C.creme); R(c, x + 1, by - 3, w - 2, 2, C.ouro1);
    for (var i = 3; i < w - 2; i += 4) R(c, x + i, by - 10 + ((i >> 1) & 1) * 3, 2, 1, C.ouro1);
    R(c, x + Math.round(w * 0.3), by - 13, 1, 12, C.mad1); R(c, x + Math.round(w * 0.7), by - 13, 1, 12, C.mad1);
  }
  // Placa da Expedição: poste com 2 setas
  function placaTrilha(c, x, by) {
    R(c, x + 12, by - 40, 5, 41, C.tinta); R(c, x + 13, by - 39, 3, 39, C.mad1); R(c, x + 13, by - 39, 1, 39, C.mad2);
    polyO(c, [[x + 4, by - 36], [x + 26, by - 36], [x + 31, by - 31], [x + 26, by - 26], [x + 4, by - 26]], C.mad3);
    R(c, x + 6, by - 34, 18, 1, C.palha); R(c, x + 6, by - 28, 20, 1, C.mad1);
    polyO(c, [[x + 25, by - 21], [x + 3, by - 21], [x - 2, by - 16], [x + 3, by - 11], [x + 25, by - 11]], C.mad2);
    R(c, x + 5, by - 19, 18, 1, C.mad3); R(c, x + 3, by - 13, 20, 1, C.mad1);
    R(c, x + 8, by - 2, 13, 3, C.verde1); R(c, x + 10, by - 4, 3, 2, C.verde2); R(c, x + 17, by - 3, 2, 1, C.verde3);
  }
  // Caixa de correio (recompensa do dia)
  function correio(c, x, by, cheio) {
    R(c, x + 5, by - 20, 4, 21, C.tinta); R(c, x + 6, by - 19, 2, 19, C.mad1);
    box(c, x, by - 30, 15, 11, C.azul3, C.tinta); R(c, x + 1, by - 29, 13, 2, C.ceu); R(c, x + 1, by - 21, 13, 1, C.azul2);
    if (cheio) { R(c, x + 14, by - 36, 2, 9, C.tinta); R(c, x + 16, by - 36, 6, 5, C.tinta); R(c, x + 16, by - 35, 5, 3, C.verm3); R(c, x + 4, by - 27, 7, 5, C.branco); R(c, x + 5, by - 26, 5, 1, C.cinza); }
  }
  function cocho(c, x, by) { box(c, x, by - 9, 26, 7, C.mad2, C.tinta); R(c, x + 1, by - 8, 24, 2, C.azul3); R(c, x + 3, by - 8, 6, 1, C.ceu); R(c, x + 2, by - 2, 3, 3, C.tinta); R(c, x + 21, by - 2, 3, 3, C.tinta); }
  function moitaFlor(c, x, by, s) {
    R(c, x, by - 4, 12, 4, C.verde1); R(c, x + 2, by - 6, 8, 2, C.verde1); R(c, x + 1, by - 5, 3, 1, C.verde2); R(c, x + 6, by - 6, 3, 1, C.verde2);
    var f = [C.rosa1, C.ouro2, C.branco][s % 3]; R(c, x + 3, by - 5, 2, 2, f); R(c, x + 8, by - 4, 2, 2, f); R(c, x + 6, by - 7, 1, 1, f);
  }

  /* ---------- mapa de cima 3/4 (PROVISÓRIO) ---------- */
  function tdPredio(c, x, y, w, d, parede, tel1, tel2, telLuz, paredeCor, porta) {
    // telhado (d = profundidade na tela), parede da frente (parede px)
    R(c, x - 2, y - 2, w + 4, d + parede + 3, C.tinta);
    var meio = Math.round(d * 0.46);
    R(c, x - 1, y - 1, w + 2, meio, tel2);                    // água de trás
    R(c, x - 1, y - 1 + meio, w + 2, d - meio + 1, tel1);     // água da frente
    R(c, x - 1, y - 1 + meio, w + 2, 2, telLuz);              // cumeeira
    for (var j = y + meio + 5; j < y + d - 1; j += 5) for (var i = ((j >> 2) & 1) * 4; i < w; i += 8) R(c, x + i, j, 5, 1, tel2);
    for (var j2 = y + 3; j2 < y + meio - 2; j2 += 5) for (var i2 = ((j2 >> 2) & 1) * 4; i2 < w; i2 += 8) R(c, x + i2, j2, 5, 1, C.tinta === tel2 ? tel1 : shade(tel2));
    R(c, x - 1, y + d, w + 2, 1, C.tinta);
    tabuasV(c, x, y + d + 1, w, parede - 1, paredeCor[0], paredeCor[1], 6, null);
    R(c, x, y + d + 1, w, 2, paredeCor[1]);
    if (porta) porta(x + (w >> 1), y + d + parede);
  }
  function shade(col) { return col === C.roxo2 ? C.roxo1 : col === C.verde1 ? C.mata0 : col === C.verm1 ? C.vinho : C.tinta; }
  function tdCercado(c, x, y, w, h, piso, pisoLuz, cor, sombra, sem) {
    chao(c, x, y, w, h, piso, pisoLuz, null, sem, 0.05);
    // réguas
    R(c, x, y, w, 2, cor); R(c, x, y + 2, w, 1, sombra); R(c, x, y + h - 3, w, 2, cor); R(c, x, y + h - 1, w, 1, sombra);
    R(c, x, y, 2, h, cor); R(c, x + w - 2, y, 2, h, cor);
    for (var i = 0; i <= w - 3; i += 12) { [y - 4, y + h - 7].forEach(function (py) { R(c, x + i - 1, py - 1, 5, 9, C.tinta); R(c, x + i, py, 3, 7, cor); R(c, x + i + 2, py + 1, 1, 6, sombra); }); }
    for (var j = 8; j < h - 10; j += 12) { [x - 1, x + w - 2].forEach(function (px) { R(c, px - 1, y + j - 1, 5, 8, C.tinta); R(c, px, y + j, 3, 6, cor); R(c, px + 2, y + j + 1, 1, 5, sombra); }); }
  }
  // caminho de terra entre pontos (segmentos ortogonais ou diagonais em degraus)
  function caminho(c, pts, larg, base, borda, luz, sem) {
    for (var p = 0; p < pts.length - 1; p++) {
      var a = pts[p], b = pts[p + 1], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (var t = 0; t <= n; t += 2) { var x = Math.round(a[0] + (b[0] - a[0]) * t / n), y = Math.round(a[1] + (b[1] - a[1]) * t / n); elipse(c, x, y, (larg >> 1) + 2, (larg >> 1) + 1, borda); }
    }
    for (p = 0; p < pts.length - 1; p++) {
      a = pts[p]; b = pts[p + 1]; n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (t = 0; t <= n; t += 2) { x = Math.round(a[0] + (b[0] - a[0]) * t / n); y = Math.round(a[1] + (b[1] - a[1]) * t / n); elipse(c, x, y, larg >> 1, (larg >> 1) - 1, base); if (hash(x, y, sem) < 0.3) R(c, x - 3 + Math.round(hash(y, x, sem) * 6), y - 2 + Math.round(hash(x, y, sem + 1) * 3), 2, 1, luz); }
    }
  }
  // cavalinho de mapa (24 × 16), provisório: B corpo, D crina/cauda/cascos, L luz, S sombra
  var MINI = [
    '..................D.D...',
    '.................DBBBB..',
    '................DDBBBBB.',
    '...............DDBBB.BBB',
    '...............DBBBB....',
    '..DDBBBBBBBBBBBBBBBB....',
    '.DDBLLLLLLLLLLLBBBB.....',
    '.D.BBBBBBBBBBBBBBBB.....',
    '.D.BBBBBBBBBBBBBBBB.....',
    '.D.BBBBSSSSSSSBBBB......',
    '...BBB.......BBBB.......',
    '...BB.........BBB.......',
    '...BB.........B.B.......',
    '...BB.........B.B.......',
    '...BB.........B.B.......',
    '...DD.........D.D.......'
  ];
  function miniCavalo(c, x, y, cor, espelha) {
    var w = 24, cv = document.createElement('canvas'); cv.width = w + 2; cv.height = 18;
    var k = cv.getContext('2d'), m = { B: cor[0], D: cor[1], L: cor[2], S: cor[3] };
    var cheio = function (i, j) { return j >= 0 && j < 16 && i >= 0 && i < w && MINI[j][i] !== '.'; };
    for (var j = -1; j <= 16; j++) for (var i = -1; i <= w; i++) {
      if (cheio(i, j)) R(k, i + 1, j + 1, 1, 1, m[MINI[j][i]]);
      else if (cheio(i - 1, j) || cheio(i + 1, j) || cheio(i, j - 1) || cheio(i, j + 1)) R(k, i + 1, j + 1, 1, 1, C.tinta);
    }
    R(c, x + 3, y + 17, 20, 2, C.verde1);
    if (espelha) { c.save(); c.translate(x + w + 2, y); c.scale(-1, 1); c.drawImage(cv, 0, 0); c.restore(); } else c.drawImage(cv, x, y);
  }

  /* ---------- carregador de imagens ---------- */
  var IMG = {};
  function carregar(lista, pronto) {
    var falta = lista.length;
    lista.forEach(function (n) {
      var im = new Image();
      im.onload = im.onerror = function () { if (!--falta) pronto(); };
      im.src = 'assets/' + n + '.png'; IMG[n] = im;
    });
  }
  // cavalo real do jogo (tira de quadros exportada do build) — k inteiro
  function cavalo(c, id, cx, by, t, espelha, k, fase) {
    var m = window.HORSES[id], im = IMG['h-' + id]; if (!m || !im || !im.naturalWidth) return;
    k = k || 1;
    var q = m.seq[Math.floor(((t || 0) + (fase || 0)) * 7) % m.seq.length];
    var dw = m.fw * k, dh = m.fh * k, x = Math.round(cx - m.cxOff * k), y = Math.round(by - m.footY * k);
    if (espelha) { c.save(); c.translate(Math.round(cx + m.cxOff * k), y); c.scale(-1, 1); c.drawImage(im, q * m.fw, 0, m.fw, m.fh, 0, 0, dw, dh); c.restore(); }
    else c.drawImage(im, q * m.fw, 0, m.fw, m.fh, x, y, dw, dh);
  }
  function img(c, n, x, y, k, espelha) {
    var im = IMG[n]; if (!im || !im.naturalWidth) return;
    k = k || 1;
    if (espelha) { c.save(); c.translate(Math.round(x) + im.width * k, Math.round(y)); c.scale(-1, 1); c.drawImage(im, 0, 0, im.width * k, im.height * k); c.restore(); }
    else c.drawImage(im, Math.round(x), Math.round(y), im.width * k, im.height * k);
  }

  window.PX = { C: C, R: R, box: box, poly: poly, polyO: polyO, hash: hash, tabuasV: tabuasV, tabuasH: tabuasH, xadrez: xadrez, elipse: elipse, chao: chao,
    ceu: ceu, camada: camada, cerca: cerca, sombraChao: sombraChao, celeiro: celeiro, haras: haras, lojaFundo: lojaFundo, lojaFrente: lojaFrente,
    portaoPista: portaoPista, obstaculo: obstaculo, bau: bau, fardo: fardo, placaTrilha: placaTrilha, correio: correio, cocho: cocho, moitaFlor: moitaFlor,
    tdPredio: tdPredio, tdCercado: tdCercado, caminho: caminho, miniCavalo: miniCavalo, IMG: IMG, carregar: carregar, cavalo: cavalo, img: img };
})();
