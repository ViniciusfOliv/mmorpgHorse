/* Exemplos 2 — "pinta com curva, entrega em pixel".
   Cada peça é desenhada com curvas (canvas 2D) numa grade g (pixels por pixel de arte do jogo) e depois vira pixel art de verdade:
   alfa binário, cores só da Resurrect 64, pontilhado ordenado só na passagem entre dois tons e contorno seletivo (colorido).
   g = 1 é a grade do jogo; g = 2 é o "pixel fino"; g = 0,5 é a grade do cavalo ampliado 2×. Só para os mockups. */
(function () {
  'use strict';
  var PX = window.PX, C = PX.C, H = PX.hash;
  var PAL = Object.keys(C).map(function (k) { return C[k]; });
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  var PRGB = PAL.map(rgb);
  function perto(r, g, b) {
    var m = 0, e = 1e12;
    for (var i = 0; i < PRGB.length; i++) {
      var p = PRGB[i], dr = r - p[0], dg = g - p[1], db = b - p[2], rm = (r + p[0]) / 2;
      var d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
      if (d < e) { e = d; m = i; }
    }
    return m;
  }
  var LUT = new Uint8Array(262144);
  (function () {
    for (var r = 0; r < 64; r++) for (var g = 0; g < 64; g++) for (var b = 0; b < 64; b++) LUT[(r << 12) | (g << 6) | b] = perto(r * 4 + 2, g * 4 + 2, b * 4 + 2);
    PRGB.forEach(function (p, i) { LUT[((p[0] >> 2) << 12) | ((p[1] >> 2) << 6) | (p[2] >> 2)] = i; });
  })();
  function lut(r, g, b) { return LUT[((r < 0 ? 0 : r > 255 ? 255 : r) >> 2 << 12) | ((g < 0 ? 0 : g > 255 ? 255 : g) >> 2 << 6) | ((b < 0 ? 0 : b > 255 ? 255 : b) >> 2)]; }
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function tela(w, h, g) {
    var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * g)); cv.height = Math.max(1, Math.round(h * g));
    var c = cv.getContext('2d', { willReadFrequently: true }); c.scale(g, g); c._g = g; cv._g = g; cv._w = w; cv._h = h; return cv;
  }
  // vira pixel: alfa binário + cor da paleta; pontilhado só onde a cor pintada cai entre dois tons
  function pixeliza(cv, o) {
    o = o || {};
    var c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(0, 0, w, h), p = d.data, sp = o.pont == null ? (cv._g < 1 ? 7 : 12) : o.pont;
    for (var y = 0, i = 0; y < h; y++) for (var x = 0; x < w; x++, i += 4) {
      if (p[i + 3] < 128) { p[i + 3] = 0; continue; }
      var r = p[i], g = p[i + 1], b = p[i + 2], k = lut(r, g, b), q = PRGB[k];
      if (sp && Math.abs(r - q[0]) + Math.abs(g - q[1]) + Math.abs(b - q[2]) > 20) {
        var t = Math.round((BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * sp * 2);
        q = PRGB[lut(r + t, g + t, b + t)];
      }
      p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    return cv;
  }
  // contorno de 1 pixel da grade: 'tinta' (2e222f), 'cor' (tom escuro do vizinho: selout) ou 'misto' (cor na borda de luz, tinta na de sombra — a regra do guia)
  function contorno(cv, modo) {
    if (!modo) return cv;
    var c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(0, 0, w, h), p = d.data, s = new Uint8ClampedArray(p), T = rgb(C.tinta), A = rgb(C.ameixa);
    function op(x, y) { return x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 0; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4; if (s[i + 3]) continue;
      var nb = op(x, y + 1) ? [x, y + 1, 1] : op(x + 1, y) ? [x + 1, y, 1] : op(x, y - 1) ? [x, y - 1, 0] : op(x - 1, y) ? [x - 1, y, 0] : null;
      if (!nb) continue;
      var q = T;
      if (modo === 'cor' || (modo === 'misto' && nb[2])) {
        var j = (nb[1] * w + nb[0]) * 4, f = nb[2] ? 0.5 : 0.72;
        q = PRGB[lut(Math.round(s[j] + (A[0] - s[j]) * f), Math.round(s[j + 1] + (A[1] - s[j + 1]) * f), Math.round(s[j + 2] + (A[2] - s[j + 2]) * f))];
      }
      p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    return cv;
  }
  // troca de cor por hora do dia. estrito = volta para a paleta (é uma troca de paleta, como o clima do jogo já faz)
  function gradua(cv, hora, estrito) {
    if (!hora || !hora.mul) return cv;
    var c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(0, 0, w, h), p = d.data, cache = {}, m = hora.mul, a = hora.add, st = hora.sat == null ? 1 : hora.sat;
    for (var i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      var key = (p[i] << 16) | (p[i + 1] << 8) | p[i + 2], q = cache[key];
      if (!q) {
        var r = p[i], g = p[i + 1], b = p[i + 2], l = 0.3 * r + 0.59 * g + 0.11 * b;
        r = (l + (r - l) * st) * m[0] + a[0]; g = (l + (g - l) * st) * m[1] + a[1]; b = (l + (b - l) * st) * m[2] + a[2];
        q = cache[key] = estrito ? PRGB[lut(Math.round(r), Math.round(g), Math.round(b))] : [Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b))];
      }
      p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2];
    }
    c.putImageData(d, 0, 0);
    return cv;
  }
  // sprite com margem de 2 px de arte (lugar do contorno)
  function spr(w, h, g, fn, o) {
    o = o || {};
    var cv = tela(w + 4, h + 4, g), c = cv.getContext('2d');
    c.translate(2, 2); fn(c); c.translate(-2, -2);
    if (!o.liso) { pixeliza(cv, o); contorno(cv, o.cont); }
    return cv;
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
    for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else if (p.length === 6) c.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]); else c.lineTo(p[0], p[1]); }
    c.closePath();
  }
  function pol(c, pts, col) { caminho(c, pts); c.fillStyle = col; c.fill(); }
  function elp(c, cx, cy, rx, ry, col, rot) { c.fillStyle = col; c.beginPath(); c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, 6.2832); c.fill(); }
  function lin(c, pts, col, w) {
    c.strokeStyle = col; c.lineWidth = Math.max(w || 1, 1 / c._g); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else c.lineTo(p[0], p[1]); }
    c.stroke();
  }
  function grad(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function gradR(c, cx, cy, r0, r1, stops) { var g = c.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function rgba(hex, a) { var q = rgb(hex); return 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + a + ')'; }

  /* ---------- materiais ---------- */
  var MAD = [C.mad2, C.mad1, C.mad3, C.vinho], MADE = [C.mad1, C.vinho, C.mad2, C.ameixa], VERM = [C.verm1, C.vinho, C.verm2, C.ameixa],
    ARD = [C.roxo2, C.roxo1, C.lilas, C.tinta], MUS = [C.musgo1, C.musgo0, C.musgo2, C.mata0], TELHA = [C.mad1, C.vinho, C.mad2, C.ameixa];
  // tábuas: veio no sentido da tábua, fresta escura, fio de luz, nós
  function tabuas(c, x, y, w, h, p, passo, sem, vert) {
    var u = 1 / c._g, n = Math.ceil((vert ? w : h) / passo), i, k;
    ret(c, x, y, w, h, p[0]);
    for (i = 0; i < n; i++) {
      var a = i * passo, r = H(i, sem, 3), comp = vert ? h : w;
      if (vert) { ret(c, x + a, y, u, h, p[1]); if (r < 0.6) ret(c, x + a + u, y, u, h, p[2]); }
      else { ret(c, x, y + a, w, u, p[1]); if (r < 0.6) ret(c, x, y + a + u, w, u, p[2]); }
      for (k = 0; k < Math.max(1, Math.round(comp / 26)); k++) {
        var t = H(i, k, sem), pos = Math.round(t * (comp - 8)), lado = 2 + Math.round(H(k, i, sem + 1) * (passo - 4)), tam = 3 + Math.round(H(i + 3, k, sem) * 6);
        if (vert) ret(c, x + a + lado, y + pos, u, tam, t < 0.5 ? p[1] : p[2]); else ret(c, x + pos, y + a + lado, tam, u, t < 0.5 ? p[1] : p[2]);
      }
      if (r > 0.86) { if (vert) elp(c, x + a + passo / 2, y + H(i, 9, sem) * h, 1, 1.4, p[1]); else elp(c, x + H(i, 9, sem) * w, y + a + passo / 2, 1.4, 1, p[1]); }
    }
  }
  // sombra que desce de uma beirada, some em pontilhado
  function sombraTopo(c, x, y, w, h, col, forca) { c.fillStyle = grad(c, 0, y, 0, y + h, [[0, rgba(col, forca || 0.85)], [0.45, rgba(col, (forca || 0.85) * 0.55)], [1, rgba(col, 0)]]); c.fillRect(x, y, w, h); }
  // água de telhado: fiadas de telha dentro de um contorno
  function agua(c, pts, p, alt, sem, larg) {
    var u = 1 / c._g, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; larg = larg || 6;
    pts.forEach(function (q) { var X = q[q.length - 2], Y = q[q.length - 1]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); });
    x0 -= 4; x1 += 4; y0 -= 6;
    c.save(); caminho(c, pts); c.clip();
    ret(c, x0, y0, x1 - x0, y1 - y0 + 2, p[0]);
    for (var j = 0, y = y0; y < y1 + alt; y += alt, j++) {
      ret(c, x0, y + alt - u, x1 - x0, u, p[1]);
      for (var x = x0 - (j & 1) * (larg / 2); x < x1; x += larg) {
        var r = H(j, Math.round(x * 2), sem);
        ret(c, x, y, u, alt - u, p[1]);
        if (r < 0.34) ret(c, x + u, y, larg - 2 * u, u, p[2]);
        else if (r > 0.9) ret(c, x + u, y, larg - u, alt - u, p[1]);
        else if (r > 0.82 && p[4]) ret(c, x + u, y + u, larg - 2 * u, alt - 2 * u, p[4]);
      }
    }
    c.restore();
  }
  // copa: massas redondas em 3 tons + folhas soltas (luz de cima e da esquerda)
  function copa(c, cx, cy, r, p, sem, n) {
    n = n || 7; var i, a, d, u = 1 / c._g;
    for (i = 0; i < n; i++) { a = H(i, 1, sem) * 6.28; d = H(i, 2, sem) * r * 0.55; elp(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, r * (0.42 + H(i, 3, sem) * 0.25), r * (0.38 + H(i, 4, sem) * 0.22), p[1]); }
    for (i = 0; i < n; i++) { a = H(i, 1, sem) * 6.28; d = H(i, 2, sem) * r * 0.5; elp(c, cx + Math.cos(a) * d - r * 0.1, cy + Math.sin(a) * d * 0.7 - r * 0.12, r * (0.3 + H(i, 5, sem) * 0.2), r * (0.26 + H(i, 6, sem) * 0.18), p[0]); }
    for (i = 0; i < n - 2; i++) { a = H(i, 7, sem) * 6.28; d = H(i, 8, sem) * r * 0.45; elp(c, cx + Math.cos(a) * d - r * 0.22, cy + Math.sin(a) * d * 0.6 - r * 0.26, r * (0.14 + H(i, 9, sem) * 0.12), r * (0.11 + H(i, 10, sem) * 0.1), p[2]); }
    for (i = 0; i < n * 3; i++) { a = H(i, 11, sem) * 6.28; d = (0.5 + H(i, 12, sem) * 0.55) * r; ret(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.75, u * (1 + (i & 1)), u, a > 3 ? p[2] : p[1]); }
    if (p[4]) for (i = 0; i < n; i++) { a = 3.4 + H(i, 15, sem) * 2.2; d = H(i, 16, sem) * r * 0.6; elp(c, cx + Math.cos(a) * d - r * 0.1, cy + Math.sin(a) * d * 0.7 - r * 0.2, r * 0.1, r * 0.07, p[4]); }
    if (p[3]) for (i = 0; i < n; i++) { a = H(i, 13, sem) * 6.28; d = H(i, 14, sem) * r * 0.7; ret(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, Math.max(u, 1), Math.max(u, 1), p[3]); }
  }
  var FOLHA = [C.verde1, C.mata0, C.verde2, null, C.verde3], FOLHA2 = [C.musgo1, C.musgo0, C.musgo2, null, C.musgo3], IPE = [C.ouro2, C.ouro1, C.creme, null, C.branco];
  function arvore(c, x, by, alt, p, sem) {
    var r = alt * 0.3, cy = by - alt * 0.62;
    pol(c, [[x - 4, by], [x - 1.6, by - alt * 0.2, x - 2.4, by - alt * 0.5], [x + 1.4, by - alt * 0.5], [x + 1.8, by - alt * 0.2, x + 4.6, by]], C.mad0);
    lin(c, [[x - 1.2, by - 2], [x - 0.8, by - alt * 0.3, x - 1.4, by - alt * 0.46]], C.rosaP, 1);
    lin(c, [[x, by - alt * 0.36], [x + 6, by - alt * 0.5, x + 9, by - alt * 0.62]], C.mad0, 1.8); lin(c, [[x - 1, by - alt * 0.4], [x - 6, by - alt * 0.5, x - 9, by - alt * 0.6]], C.mad0, 1.6);
    [[-1, 0.12, 0.6], [1, 0.08, 0.62], [-0.5, -0.5, 0.58], [0.55, -0.56, 0.6], [0.05, -0.1, 0.7], [0, -0.92, 0.5]].forEach(function (q, n) { copa(c, x + q[0] * r, cy + q[1] * r, r * q[2], p, sem + n * 7, 5); });
  }
  function moita(c, x, by, r, p, sem, flor) { copa(c, x, by - r * 0.55, r, [p[0], p[1], p[2], flor], sem, 5); }
  function tufo(c, x, y, col, t) { var u = 1 / c._g; t = t || 3; lin(c, [[x, y], [x - 1.5, y - t]], col, u * 1.2); lin(c, [[x + 1, y], [x + 1, y - t - 1]], col, u * 1.2); lin(c, [[x + 2, y], [x + 4, y - t + 0.5]], col, u * 1.2); }
  function flores(c, x, y, sem, n, cores) {
    cores = cores || [C.branco, C.ouro2, C.rosa1, C.rosa0]; var u = 1 / c._g;
    for (var i = 0; i < (n || 5); i++) { var fx = x + (H(i, 1, sem) - 0.5) * 16, fy = y + (H(i, 2, sem) - 0.5) * 7, col = cores[Math.floor(H(i, 3, sem) * cores.length)]; ret(c, fx, fy - 2, u, 2.5, C.verde1); ret(c, fx - u, fy - 3, Math.max(1, 2 * u), Math.max(1, 2 * u), col); }
  }
  // fardo de feno
  function fardo(c, x, by, w, h, sem) {
    var u = 1 / c._g, y = by - h, i;
    pol(c, [[x + 1.5, y], [x + w - 1.5, y], [x + w, y + 1.5], [x + w, by], [x, by], [x, y + 1.5]], C.palha);
    ret(c, x + 1, y, w - 2, Math.max(u, 1.5), C.creme); ret(c, x, by - 2.5, w, 2.5, C.ouro1); ret(c, x + w - 2, y + 2, 2, h - 4, C.ouro1);
    for (i = 0; i < w * h / 9; i++) { var fx = x + 1 + H(i, 1, sem) * (w - 4), fy = y + 2 + H(i, 2, sem) * (h - 5); lin(c, [[fx, fy], [fx + 2.5, fy - 1]], H(i, 3, sem) < 0.5 ? C.ouro1 : C.creme, u); }
    ret(c, x + w * 0.28, y, Math.max(u, 0.8), h, C.mad1); ret(c, x + w * 0.7, y, Math.max(u, 0.8), h, C.mad1);
    for (i = 0; i < 4; i++) lin(c, [[x + H(i, 5, sem) * w, y + 1], [x + H(i, 5, sem) * w + (i & 1 ? 2 : -2), y - 2]], C.palha, u);
  }
  function barril(c, x, by, w, h) {
    var u = 1 / c._g, y = by - h;
    pol(c, [[x + 1.5, y], [x + w - 1.5, y], [x + w + 0.5, y + h * 0.5, x + w - 1.5, by], [x + 1.5, by], [x - 0.5, y + h * 0.5, x + 1.5, y]], C.mad1);
    for (var i = 1; i < 4; i++) ret(c, x + w * i / 4, y + 1, u, h - 2, C.vinho);
    ret(c, x + 1.5, y + 1, Math.max(u, 1), h - 2, C.mad2); ret(c, x + 3, y + 2, u, h - 5, C.mad3);
    ret(c, x, y + h * 0.2, w, Math.max(1, 2 * u), C.lilas); ret(c, x, y + h * 0.72, w, Math.max(1, 2 * u), C.lilas); ret(c, x, y + h * 0.2 + Math.max(1, 2 * u), w, u, C.roxo1); ret(c, x, y + h * 0.72 + Math.max(1, 2 * u), w, u, C.roxo1);
    elp(c, x + w / 2, y + 0.8, w / 2 - 1.2, 1.2, C.vinho);
  }
  function forcado(c, x, by, alt) { var u = 1 / c._g; lin(c, [[x, by], [x + alt * 0.22, by - alt]], C.mad3, 1.4); lin(c, [[x + alt * 0.22 - 2.5, by - alt - 5], [x + alt * 0.22 - 2.2, by - alt + 1], [x + alt * 0.22 + 2.8, by - alt], [x + alt * 0.22 + 3.2, by - alt - 6]], C.cinza, Math.max(u, 0.9)); lin(c, [[x + alt * 0.22 + 0.3, by - alt], [x + alt * 0.22 + 0.6, by - alt - 6]], C.cinza, Math.max(u, 0.9)); }
  function balde(c, x, by) { pol(c, [[x, by - 8], [x + 8, by - 8], [x + 7, by], [x + 1, by]], C.cinza); ret(c, x, by - 8, 8, 1.2, C.claro); ret(c, x + 1, by - 3, 6, 1, C.lilas); ret(c, x + 5.5, by - 7, 1, 6, C.lilas); lin(c, [[x + 0.5, by - 8], [x + 4, by - 13, x + 7.5, by - 8]], C.roxo2, 0.8); ret(c, x + 1, by - 7.6, 6, 1, C.azul3); }
  function caixaFlores(c, x, by, w, sem) {
    var i; ret(c, x, by - 5, w, 5, C.mad1); ret(c, x, by - 5, w, 1, C.mad3); ret(c, x, by - 1, w, 1, C.vinho);
    for (i = 0; i < w / 4; i++) elp(c, x + 2 + i * 4, by - 6.5, 2.6, 2.2, i & 1 ? C.verde1 : C.verde2);
    for (i = 0; i < w / 3; i++) { var fx = x + 1.5 + i * 3 + H(i, 1, sem) * 1.5; elp(c, fx, by - 7.5 - H(i, 2, sem) * 3, 1.1, 1.1, [C.ouro2, C.branco, C.rosa1, C.creme][i % 4]); }
  }
  function lampiao(c, x, y, aceso) { ret(c, x - 0.5, y - 3, 1, 3, C.tinta); ret(c, x - 2.5, y, 5, 1.2, C.roxo1); ret(c, x - 2, y + 1.2, 4, 5, aceso === false ? C.lilas : C.ouro2); ret(c, x - 1, y + 2, 2, 3, aceso === false ? C.cinza : C.creme); ret(c, x - 2.5, y + 6.2, 5, 1.2, C.roxo1); ret(c, x - 2.5, y + 1.2, 0.6, 5, C.roxo1); ret(c, x + 1.9, y + 1.2, 0.6, 5, C.roxo1); }
  function ferradura(c, x, y, r) { c.strokeStyle = C.ouro1; c.lineWidth = Math.max(1.4, r * 0.55); c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r, 0.2, Math.PI - 0.2, true); c.stroke(); c.strokeStyle = C.ouro2; c.lineWidth = Math.max(0.8, r * 0.3); c.beginPath(); c.arc(x - 0.3, y - 0.3, r, 0.5, Math.PI - 0.2, true); c.stroke(); }
  var PELO = { brasa: [C.verm2, C.verm1, C.ouro1], guara: [C.mad3, C.mad2, C.pele2], mare: [C.cinza, C.lilas, C.azul2], ticao: [C.roxo2, C.roxo1, C.lar2] };
  // cabeça de cavalo espiando de uma baia (pequena, de enfeite)
  function cabeca(c, x, y, p, s) {
    s = s || 1; c.save(); c.translate(x, y); c.scale(s, s);
    pol(c, [[0, 18], [1.5, 7, 6, 2.5], [10, 4.5], [9.5, 12, 10, 18]], p[0]);
    elp(c, 11.5, 6.8, 5.6, 3, p[0], 0.42); elp(c, 15, 9, 2.2, 1.9, p[1], 0.3);
    pol(c, [[5.2, 3], [6.3, -1.6], [8.4, 2.4]], p[0]); pol(c, [[7.6, 2.6], [9.2, -1], [10.2, 3]], p[1]);
    lin(c, [[6, 1.5], [2.5, 6, 0.6, 15]], p[2], 2); lin(c, [[8.4, 3], [10.5, 4.4]], p[2], 1.4);
    ret(c, 10.4, 5, 1, 1.2, C.tinta); ret(c, 15.4, 9, 0.8, 0.8, C.tinta); lin(c, [[4.5, 16], [7, 9, 9.5, 8]], p[1], 1);
    c.restore();
  }
  // meia-porta de baia com travessa em X
  function meiaPorta(c, x, y, w, h, p, sem) {
    var u = 1 / c._g; tabuas(c, x, y, w, h, p, Math.max(4, w / 5), sem || 4, true);
    ret(c, x, y, w, Math.max(1.5, h * 0.12), p[2]); ret(c, x, y + h - Math.max(1.5, h * 0.12), w, Math.max(1.5, h * 0.12), p[1]); ret(c, x, y, Math.max(1, w * 0.06), h, p[2]); ret(c, x + w - Math.max(1, w * 0.06), y, Math.max(1, w * 0.06), h, p[1]);
    lin(c, [[x + 1.5, y + 2], [x + w - 1.5, y + h - 2]], p[2], Math.max(u, w * 0.05)); lin(c, [[x + w - 1.5, y + 2], [x + 1.5, y + h - 2]], p[2], Math.max(u, w * 0.05));
    ret(c, x + w * 0.2, y + 1, Math.max(1, w * 0.07), 1, C.roxo1); ret(c, x + w * 0.74, y + 1, Math.max(1, w * 0.07), 1, C.roxo1);
  }
  function pedras(c, x, y, w, h, sem) { ret(c, x, y, w, h, C.lilas); for (var i = 0, px = x; px < x + w; i++) { var pw = 4 + H(i, 1, sem) * 5; ret(c, px, y, 1 / c._g, h, C.roxo2); if (H(i, 2, sem) < 0.4) ret(c, px + 1, y, pw - 2, 1 / c._g, C.cinza); px += pw; } ret(c, x, y + h - 1 / c._g, w, 1 / c._g, C.roxo2); }

  /* ---------- prédios do rancho ---------- */
  // Estábulo: celeiro de madeira, telhado de ardósia em curva, porta em arco, anexo com um cavalo espiando. Caixa 136 × 110; chão em y = 106; porta em x ≈ 54.
  function estabulo(c) {
    var u = 1 / c._g, by = 106, X = 8;
    c.save(); c.translate(X, 8);
    // anexo
    var ax = 84, aw = 40, at = 68;
    tabuas(c, ax, at, aw, by - at, MAD, 6, 21, false); sombraTopo(c, ax, at, aw, 9, C.vinho);
    ret(c, ax + 8, at + 6, 26, by - at - 6, C.vinho); ret(c, ax + 10, at + 8, 22, by - at - 8, C.ameixa);
    c.fillStyle = gradR(c, ax + 21, by - 10, 2, 20, [[0, rgba(C.mad1, 0.9)], [1, rgba(C.ameixa, 0)]]); c.fillRect(ax + 10, at + 8, 22, by - at - 8);
    cabeca(c, ax + 13, at + 10, PELO.mare, 1);
    meiaPorta(c, ax + 9, by - 16, 24, 16, VERM, 6);
    agua(c, [[ax - 4, 56], [ax + aw - 9, 56], [ax + aw - 3, 62, ax + aw + 7, 72], [ax - 4, 72]], ARD, 4, 4);
    ret(c, ax - 4, 71, aw + 10, 1.5, C.roxo1); ret(c, ax - 2, 56, aw - 8, u, C.lilas);
    pedras(c, ax, by - 3, aw, 3, 5);
    // corpo: empena em curva (telhado de duas quedas com beiral aberto)
    var fora = [[-3, 60], [8, 51, 16, 31], [26, 11, 46, 8], [66, 11, 76, 31], [84, 51, 95, 60], [90, 62], [80, 53, 71, 34], [63, 17, 46, 15], [29, 17, 21, 34], [12, 53, 2, 62]];
    var dentro = [[2, 62], [12, 53, 21, 34], [29, 17, 46, 15], [63, 17, 71, 34], [80, 53, 90, 62], [88, by], [4, by]];
    c.save(); caminho(c, dentro); c.clip();
    tabuas(c, 0, 10, 92, by - 10, MAD, 6, 11, true);
    lin(c, [[2, 62], [12, 53, 21, 34], [29, 17, 46, 15], [63, 17, 71, 34], [80, 53, 90, 62]], rgba(C.vinho, 0.75), 5);
    c.fillStyle = grad(c, 70, 0, 90, 0, [[0, rgba(C.mad1, 0)], [0.5, rgba(C.mad1, 0.9)], [1, C.mad1]]); c.fillRect(60, 10, 32, by);
    c.restore();
    pol(c, fora, ARD[0]);
    c.save(); caminho(c, fora); c.clip();
    for (var i = -3; i < 96; i += 4) ret(c, i, 6, u, 58, ARD[1]);
    lin(c, [[-3, 60], [8, 51, 16, 31], [26, 11, 46, 8], [66, 11, 76, 31], [84, 51, 95, 60]], ARD[2], 2.2);
    lin(c, [[46, 8], [66, 11, 76, 31], [84, 51, 95, 60]], ARD[0], 2.2);
    c.restore();
    ret(c, 44, 5, 4, 4, ARD[1]); ret(c, 45.5, -3, 1, 8, C.tinta); pol(c, [[40, -2], [47, -4], [47, 0]], C.ouro1); ret(c, 47, -2.6, 5, 1.2, C.ouro1); elp(c, 46, -4, 1.4, 1.4, C.ouro2);
    // janela do feno
    pol(c, [[38, 46], [38, 35], [42, 28, 46, 28], [50, 28, 54, 35], [54, 46]], C.pele2);
    pol(c, [[40, 46], [40, 36], [43, 30.5, 46, 30.5], [49, 30.5, 52, 36], [52, 46]], C.ameixa);
    elp(c, 46, 45, 6.5, 4.6, C.palha); elp(c, 44.5, 43.6, 3.6, 2.2, C.creme); lin(c, [[41, 46], [38, 49]], C.palha, 1); lin(c, [[50, 45], [53.5, 49.5]], C.ouro1, 1); lin(c, [[46, 47], [46.5, 50]], C.palha, 1);
    ret(c, 37, 46, 18, 1.5, C.areiaP); ret(c, 45, 23, 2, 5, C.vinho); elp(c, 46, 23, 1.6, 1.6, C.roxo1);
    // porta em arco, interior quente
    pol(c, [[25, by], [25, 74], [27, 60, 46, 59], [65, 60, 67, 74], [67, by]], C.pele2);
    pol(c, [[28, by], [28, 75], [30, 63, 46, 62], [62, 63, 64, 75], [64, by]], C.ameixa);
    c.save(); caminho(c, [[28, by], [28, 75], [30, 63, 46, 62], [62, 63, 64, 75], [64, by]]); c.clip();
    c.fillStyle = gradR(c, 46, by - 6, 3, 34, [[0, rgba(C.palha, 0.95)], [0.35, rgba(C.mad2, 0.8)], [0.7, rgba(C.vinho, 0.5)], [1, rgba(C.ameixa, 0)]]); c.fillRect(26, 60, 40, 50);
    ret(c, 28, 62, 36, 6, C.tinta); c.fillStyle = grad(c, 0, 66, 0, 78, [[0, C.tinta], [1, rgba(C.tinta, 0)]]); c.fillRect(28, 66, 36, 12);
    ret(c, 36, 76, 1.2, 30, rgba(C.vinho, 0.7)); ret(c, 55, 76, 1.2, 30, rgba(C.vinho, 0.7)); ret(c, 28, 84, 36, 1.2, rgba(C.vinho, 0.6));
    elp(c, 46, by + 1, 19, 5, C.palha); elp(c, 41, by - 1, 9, 2.6, C.creme); for (i = 0; i < 9; i++) lin(c, [[30 + i * 4, by - 2 - (i % 3)], [32 + i * 4, by - 5 - (i % 2)]], i & 1 ? C.ouro1 : C.creme, u);
    c.restore();
    ferradura(c, 46, 53, 3.2);
    // folhas da porta abertas
    [[[25, 71], [13, 74], [13, by + 1.5], [25, by]], [[67, 71], [79, 74], [79, by + 1.5], [67, by]]].forEach(function (q, n) {
      pol(c, q, n ? C.carm : VERM[0]); var x0 = q[1][0], x1 = q[0][0], e = n ? -1 : 1;
      lin(c, [[x1 - e * 1.2, 73], [x0 + e * 1.2, 75.6], [x0 + e * 1.2, by - 0.5], [x1 - e * 1.2, by - 1.6], [x1 - e * 1.2, 73]], C.pele2, 1.3);
      lin(c, [[x1 - e * 1.2, 73.5], [x0 + e * 1.2, by - 1]], C.pele2, 1.1); lin(c, [[x0 + e * 1.2, 76], [x1 - e * 1.2, by - 2]], C.pele2, 1.1);
      
    });
    lampiao(c, 19, 62);
    pedras(c, 4, by - 3, 9, 3, 2); pedras(c, 79, by - 3, 9, 3, 3);
    // trepadeira no canto esquerdo
    for (i = 0; i < 9; i++) elp(c, 3 + H(i, 1, 8) * 5, 58 + i * 5, 2.6 + H(i, 2, 8) * 1.6, 2.2, [C.verde1, C.verde2, C.verde1][i % 3]);
    for (i = 0; i < 5; i++) ret(c, 2 + H(i, 3, 8) * 6, 60 + i * 9, Math.max(1, u * 2), Math.max(1, u * 2), i & 1 ? C.rosa0 : C.branco);
    // objetos que quebram a linha reta do chão
    fardo(c, -8, by + 1, 15, 10, 3); fardo(c, -5, by - 9, 13, 9, 5); forcado(c, 8, by, 22);
    barril(c, 69, by + 1.5, 9, 13);
    moita(c, ax + aw + 2, by + 2, 6, FOLHA, 6, C.rosa0);
    c.restore();
    return { w: 136, h: 118, by: 114 };
  }
  // Haras: galpão comprido de madeira clara, telhado de musgo com a cumeeira arqueada, duas baias e a placa do coração. Caixa 116 × 86; chão em y = 82.
  function haras(c) {
    var u = 1 / c._g, by = 82, i;
    c.save(); c.translate(6, 0);
    tabuas(c, 4, 40, 96, by - 40, [C.mad3, C.mad2, C.palha, C.mad1], 7, 31, true); sombraTopo(c, 4, 40, 96, 10, C.mad1, 0.9);
    c.fillStyle = grad(c, 4, 0, 100, 0, [[0.7, rgba(C.mad1, 0)], [1, rgba(C.mad1, 0.6)]]); c.fillRect(4, 40, 96, by - 40);
    pedras(c, 4, by - 3, 96, 3, 7);
    [[13, PELO.guara], [59, PELO.ticao]].forEach(function (b, n) {
      pol(c, [[b[0] - 2, by], [b[0] - 2, 52], [b[0] + 2, 46, b[0] + 15, 46], [b[0] + 28, 46, b[0] + 32, 52], [b[0] + 32, by]], C.mad1);
      pol(c, [[b[0], by], [b[0], 53], [b[0] + 3, 48.5, b[0] + 15, 48.5], [b[0] + 27, 48.5, b[0] + 30, 53], [b[0] + 30, by]], C.ameixa);
      c.fillStyle = gradR(c, b[0] + 15, by - 14, 2, 20, [[0, rgba(C.mad1, 0.85)], [1, rgba(C.ameixa, 0)]]); c.fillRect(b[0], 48, 30, 30);
      if (n === 0) cabeca(c, b[0] + 6, 51, b[1], 1.05);
      meiaPorta(c, b[0], by - 17, 30, 17, [C.mad2, C.mad1, C.mad3, C.vinho], 9 + n);
    });
    // telhado: água de frente com a cumeeira selada
    agua(c, [[8, 12], [28, 9, 52, 11.5], [76, 9, 96, 12], [104, 30, 110, 42], [78, 40.5, 52, 42.5], [26, 40.5, -6, 42]], [C.musgo1, C.musgo0, C.musgo2, C.mata0, C.verde1], 5, 13, 7);
    lin(c, [[8, 12], [28, 9, 52, 11.5], [76, 9, 96, 12]], C.musgo2, 1.6); lin(c, [[-6, 42.5], [26, 41, 52, 43], [78, 41, 110, 42.5]], C.musgo0, 1.6);
    // placa do coração pendurada
    ret(c, 45, 41, u, 6, C.tinta); ret(c, 58, 41, u, 6, C.tinta);
    pol(c, [[42, 47], [62, 47], [63, 48], [63, 60], [62, 61], [42, 61], [41, 60], [41, 48]], C.pele2); ret(c, 42, 59, 20, 1.5, C.areiaP);
    pol(c, [[52, 58.5], [46, 53, 46.5, 50.5], [48.5, 48.5, 52, 51.5], [55.5, 48.5, 57.5, 50.5], [58, 53, 52, 58.5]], C.rosa1); elp(c, 49.5, 51.4, 1.1, 0.9, C.pele1);
    caixaFlores(c, 47, by + 1, 11, 9);
    fardo(c, 96, by + 1.5, 13, 9, 8);
    c.restore();
    return { w: 116, h: 86, by: 82 };
  }
  // Vendinha: barraca com toldo de babado, lampião e mercadoria. Em duas partes (o lojista fica no meio). Caixa 92 × 80; chão em y = 76.
  function lojaFundo(c) {
    var by = 76, i;
    ret(c, 8, 20, 3, by - 20, C.mad1); ret(c, 81, 20, 3, by - 20, C.mad1); ret(c, 8, 20, 1, by - 20, C.mad3); ret(c, 81, 20, 1, by - 20, C.mad3);
    ret(c, 11, 24, 70, 36, C.ameixa); c.fillStyle = gradR(c, 46, 34, 3, 40, [[0, rgba(C.mad1, 0.9)], [1, rgba(C.ameixa, 0)]]); c.fillRect(11, 24, 70, 36);
    for (var s = 0; s < 2; s++) {
      var sy = 36 + s * 12; ret(c, 11, sy, 70, 1.6, C.mad2); ret(c, 11, sy + 1.6, 70, 0.8, C.vinho);
      for (i = 0; i < 7; i++) { var col = [C.verm3, C.ouro2, C.mar3, C.rox3, C.verde3, C.rosa2, C.azul3][(i + s * 3) % 7], x = 14 + i * 9.5 + (s ? 2 : 0); if (i === 3 && s === 0) continue; pol(c, [[x + 0.8, sy - 6.5], [x + 4.2, sy - 6.5], [x + 5, sy - 5], [x + 5, sy], [x, sy], [x, sy - 5]], col); ret(c, x + 1.3, sy - 8, 2.4, 1.6, C.areiaP); ret(c, x + 0.8, sy - 5.2, 1, 2.4, C.branco); }
    }
    return { w: 92, h: 80, by: 76 };
  }
  function lojaFrente(c) {
    var u = 1 / c._g, by = 76, i;
    // balcão
    tabuas(c, 5, by - 21, 82, 21, MAD, 9, 41, true); ret(c, 3, by - 23, 86, 3.2, C.mad3); ret(c, 3, by - 23, 86, 1, C.palha); ret(c, 3, by - 19.8, 86, 1.2, C.vinho);
    sombraTopo(c, 5, by - 18.6, 82, 6, C.vinho, 0.7);
    // mercadoria no balcão: cenouras, maçãs, saco
    for (i = 0; i < 3; i++) { pol(c, [[13 + i * 3, by - 23], [16 + i * 3, by - 23.6], [14.4 + i * 3, by - 29.5 + i]], C.lar2); lin(c, [[14.6 + i * 3, by - 29 + i], [14 + i * 3, by - 32 + i]], C.verde2, 1); }
    elp(c, 66, by - 25.5, 2.6, 2.6, C.verm3); elp(c, 71, by - 25.3, 2.5, 2.5, C.verm2); elp(c, 68.5, by - 29, 2.5, 2.4, C.carm); ret(c, 65.3, by - 26.8, 1, 1, C.pele2);
    // caixote e saco no chão
    tabuas(c, 70, by - 11, 15, 12.5, [C.mad3, C.mad2, C.palha, C.mad1], 4, 43, false); ret(c, 70, by - 11, 1.5, 12.5, C.mad1); ret(c, 83.5, by - 11, 1.5, 12.5, C.mad1);
    pol(c, [[-2, by + 1.5], [-3, by - 6, 0.5, by - 11], [3, by - 14], [6, by - 14], [8.5, by - 11, 12, by - 6], [11, by + 1.5]], C.areiaP); lin(c, [[2.5, by - 12.4], [6.5, by - 12.4]], C.mad1, 1); lin(c, [[1, by - 6], [3, by - 2]], C.pele2, 1); ret(c, 7, by - 9, 1, 8, C.rosaP);
    // toldo de babado, levemente arqueado
    var topo = [[-3, 19], [20, 3, 46, 3], [72, 3, 95, 19]], n = 9;
    pol(c, [[-3, 19], [20, 3, 46, 3], [72, 3, 95, 19], [95, 22], [-3, 22]], C.branco);
    c.save(); caminho(c, [[-3, 19], [20, 3, 46, 3], [72, 3, 95, 19], [95, 22], [-3, 22]]); c.clip();
    for (i = 0; i < n; i++) if (!(i & 1)) pol(c, [[46 + (i - 4.5) * 4.4, 1], [46 + (i - 3.5) * 4.4, 1], [-3 + (i + 1) * 98 / n, 23], [-3 + i * 98 / n, 23]], C.verm3);
    c.fillStyle = grad(c, 0, 12, 0, 22, [[0, rgba(C.vio, 0)], [1, rgba(C.vio, 0.5)]]); c.fillRect(-4, 10, 100, 13); lin(c, [[-3, 19], [20, 3, 46, 3]], C.pele2, 1.2);
    c.restore();
    for (i = 0; i < n; i++) { var x0 = -3 + i * 98 / n, w = 98 / n; pol(c, [[x0, 21.5], [x0 + w, 21.5], [x0 + w, 25], [x0 + w / 2, 29.5, x0, 25]], i & 1 ? C.claro : C.verm1); }
    ret(c, -3, 21.2, 98, 1, C.vio);
    // placa da moeda e lampião
    ret(c, 39, -2, u, 5, C.tinta); ret(c, 52, -2, u, 5, C.tinta);
    elp(c, 46, -4.5, 9, 6.5, C.mad1); elp(c, 46, -5, 8, 5.6, C.mad3); elp(c, 46, -5, 3.8, 3.8, C.ouro1); elp(c, 45.6, -5.4, 3, 3, C.ouro2); ret(c, 44.6, -7.4, 1.2, 1.6, C.creme);
    lampiao(c, 15, 26);
    return { w: 92, h: 80, by: 76 };
  }
  // Portão da pista: arco de madeira com a faixa quadriculada (as bandeiras são animadas por fora). Caixa 60 × 52; chão em y = 50.
  function portao(c) {
    var u = 1 / c._g, by = 50, i, j;
    [[6, 0], [50, 1]].forEach(function (q) { ret(c, q[0], 12, 4.5, by - 12, C.mad2); ret(c, q[0], 12, 1.2, by - 12, C.mad3); ret(c, q[0] + 3.3, 12, 1.2, by - 12, C.mad1); pedras(c, q[0] - 1.5, by - 3, 7.5, 3, 12 + q[1]); elp(c, q[0] + 2.2, 11.5, 3, 2, C.mad1); });
    pol(c, [[2, 17], [30, 6, 58, 17], [58, 23], [30, 12.5, 2, 23]], C.mad1); lin(c, [[2, 17], [30, 6, 58, 17]], C.mad3, 1.2);
    c.save(); caminho(c, [[5, 23.5], [30, 14, 55, 23.5], [55, 32], [30, 23, 5, 32]]); c.clip();
    ret(c, 4, 12, 54, 22, C.branco);
    for (j = 0; j < 6; j++) for (i = 0; i < 14; i++) if ((i + j) & 1) ret(c, 4 + i * 4, 12 + j * 4 - Math.round(Math.abs(i - 6.5) * -0.9), 4, 4, C.tinta);
    c.restore();
    lin(c, [[5, 32], [30, 23, 55, 32]], C.lilas, 1);
    return { w: 60, h: 52, by: 50 };
  }
  // Canto do treino: salto listrado, fardos e chão batido. Caixa 110 × 44; chão em y = 40.
  function treino(c) {
    var by = 40, i;
    [10, 56].forEach(function (x) { ret(c, x, by - 30, 4, 30, C.claro); ret(c, x + 2.8, by - 30, 1.2, 30, C.cinza); pol(c, [[x - 3, by + 1], [x + 2, by - 5], [x + 7, by + 1]], C.cinza); elp(c, x + 2, by - 30.5, 2.6, 2, C.verm3); });
    [by - 24, by - 14].forEach(function (y, n) { for (i = 0; i < 7; i++) ret(c, 14 + i * 6, y + (n ? 0 : 0), 6, 3.2, i & 1 ? C.branco : C.verm3); ret(c, 14, y + 2.4, 42, 0.9, C.vio); });
    fardo(c, 72, by + 1, 17, 11, 12); fardo(c, 76, by - 10, 14, 9, 14);
    return { w: 110, h: 44, by: 40 };
  }
  function bau(c, aberto) {
    var by = 22;
    pol(c, [[1, by], [1, by - 10], [23, by - 10], [23, by]], C.mad1); ret(c, 1, by - 10, 22, 1.4, C.vinho); ret(c, 1, by - 10, 2.4, 10, C.ouro1); ret(c, 20.6, by - 10, 2.4, 10, C.ouro1); ret(c, 1.6, by - 10, 1, 10, C.ouro2);
    ret(c, 10, by - 9, 4, 5, C.ouro2); ret(c, 11.3, by - 7.5, 1.4, 2, C.tinta); ret(c, 1, by - 1.4, 22, 1.4, C.vinho);
    if (aberto) { elp(c, 12, by - 11, 10, 3.6, C.ouro1); elp(c, 10, by - 12.4, 6.5, 2.6, C.ouro2); elp(c, 7.5, by - 13, 2, 1.2, C.creme); ret(c, 15, by - 13.4, 2, 2, C.mar3); ret(c, 5, by - 11.5, 1.6, 1.6, C.verm3);
      pol(c, [[0, by - 13], [2, by - 21, 12, by - 22], [22, by - 21, 24, by - 13], [22, by - 16, 12, by - 17], [2, by - 16, 0, by - 13]], C.mad2); lin(c, [[1, by - 15], [3, by - 20.6, 12, by - 21.4], [21, by - 20.6, 23, by - 15]], C.mad3, 1); ret(c, 10.4, by - 21.6, 3.2, 3.4, C.ouro2);
    } else { pol(c, [[0, by - 9.5], [2, by - 16, 12, by - 16.5], [22, by - 16, 24, by - 9.5]], C.mad2); ret(c, 10.4, by - 16, 3.2, 6, C.ouro2); }
    return { w: 24, h: 24, by: 22 };
  }
  // Placa da Expedição: poste torto com duas setas e um lampião. Caixa 40 × 52; chão em y = 50.
  function placaTrilha(c) {
    var by = 50;
    lin(c, [[19, by], [18, by - 22, 20, by - 45]], C.mad1, 3.4); lin(c, [[18.4, by], [17.4, by - 22, 19.4, by - 45]], C.mad2, 1.2);
    pol(c, [[7, by - 43], [30, by - 44.5], [36, by - 39], [30.5, by - 33.5], [7.5, by - 33]], C.mad3); ret(c, 9, by - 42, 20, 1, C.palha); lin(c, [[8, by - 34], [30, by - 34.6]], C.mad1, 1); lin(c, [[12, by - 39.4], [27, by - 40]], C.vinho, 1.2);
    pol(c, [[31, by - 29], [9, by - 30], [3, by - 24.5], [9, by - 19], [31, by - 20]], C.mad2); ret(c, 10, by - 28.6, 19, 1, C.mad3); lin(c, [[10, by - 20.4], [30, by - 21]], C.mad1, 1); lin(c, [[11, by - 24.6], [25, by - 25]], C.vinho, 1.2);
    lampiao(c, 31, by - 16);
    ret(c, 26, by - 19.6, 6, 1, C.tinta);
    moita(c, 16, by + 2, 6, FOLHA, 4, C.ouro2); elp(c, 26, by, 3.4, 2.2, C.lilas); elp(c, 25.4, by - 0.6, 2, 1.1, C.cinza);
    return { w: 40, h: 52, by: 50 };
  }
  // Caixa de correio (recompensa do dia), com a bandeirinha levantada e uma carta
  function correio(c) {
    var by = 36;
    lin(c, [[10, by], [10.5, by - 20]], C.mad1, 3); lin(c, [[9.4, by], [9.9, by - 20]], C.mad2, 1);
    pol(c, [[2, by - 20], [2, by - 26], [3, by - 31, 10, by - 31], [17, by - 31, 18, by - 26], [18, by - 20]], C.azul3); pol(c, [[2, by - 20], [2, by - 26], [3, by - 31, 7, by - 31], [5, by - 28, 5, by - 20]], C.azul2); ret(c, 2, by - 21, 16, 1.2, C.azul1); lin(c, [[6, by - 30], [10, by - 30.4, 15, by - 29]], C.ceu, 1);
    ret(c, 18, by - 34, 1.4, 10, C.tinta); pol(c, [[19.4, by - 34], [25, by - 32.6], [19.4, by - 30]], C.verm3);
    pol(c, [[7, by - 28], [15, by - 29], [15.6, by - 23.4], [7.6, by - 22.6]], C.branco); lin(c, [[7.4, by - 27.6], [11.4, by - 25.4], [15, by - 28.4]], C.cinza, 0.8);
    moita(c, 5, by + 1.5, 4.5, FOLHA, 9, C.rosa0);
    return { w: 28, h: 38, by: 36 };
  }
  function cocho(c) { var by = 12; pol(c, [[0, by - 9], [30, by - 9], [28, by - 2], [2, by - 2]], C.mad1); ret(c, 0, by - 9, 30, 1.4, C.mad3); ret(c, 1.5, by - 7.6, 27, 2, C.azul3); ret(c, 5, by - 7.6, 7, 0.9, C.ceu); ret(c, 3, by - 2, 2.6, 3, C.vinho); ret(c, 24.4, by - 2, 2.6, 3, C.vinho); return { w: 30, h: 14, by: 12 }; }
  // cerca viva: postes de altura e prumo variados, réguas levemente caídas
  function cerca(c, x0, x1, y, alt, p, passo, sem) {
    var u = 1 / c._g, n = Math.round((x1 - x0) / passo), i;
    for (i = 0; i < n; i++) { var xa = x0 + i * passo, xb = xa + passo, d = 0.8 + H(i, 1, sem) * 1.6; [0.22, 0.6].forEach(function (f, k) { var yy = y + alt * f + (H(i, 2 + k, sem) - 0.5) * 1.4; lin(c, [[xa, yy], [(xa + xb) / 2, yy + d, xb, yy + (H(i + 1, 2 + k, sem) - 0.5) * 1.4]], p[1], 2.6); lin(c, [[xa, yy - 0.7], [(xa + xb) / 2, yy + d - 0.7, xb, yy - 0.7 + (H(i + 1, 2 + k, sem) - 0.5) * 1.4]], p[0], 1.3); }); }
    for (i = 0; i <= n; i++) { var x = x0 + i * passo, h = alt + (H(i, 5, sem) - 0.4) * 4, t = (H(i, 6, sem) - 0.5) * 1.6; pol(c, [[x - 1.8, y + alt], [x - 1.8 + t, y + alt - h + 1], [x + t, y + alt - h - 0.6], [x + 1.8 + t, y + alt - h + 1], [x + 1.8, y + alt]], p[0]); lin(c, [[x + 1.1, y + alt], [x + 1.1 + t, y + alt - h + 1.5]], p[1], 1); if (p[2]) lin(c, [[x - 1.2, y + alt - 1], [x - 1.2 + t, y + alt - h + 1.5]], p[2], u); if (H(i, 7, sem) < 0.5) tufo(c, x - 3, y + alt + 1, C.verde1, 3); }
  }
  // Moinho: torre de madeira e pedra; as pás são quadros à parte
  function moinhoTorre(c) {
    var by = 62;
    pol(c, [[9, by], [12, 24], [14, 19, 18, 18], [22, 19, 24, 24], [27, by]], C.areiaP); pol(c, [[19, by], [19, 18.4], [22, 19, 24, 24], [27, by]], C.rosaP);
    for (var j = 0; j < 6; j++) ret(c, 10, 28 + j * 6, 16, 0.8, C.roxo2);
    pol(c, [[9, 20], [18, 9], [27, 20]], C.mad1); pol(c, [[18, 9], [27, 20], [20, 20]], C.vinho); ret(c, 15.5, 30, 5, 7, C.ameixa); ret(c, 16, by - 9, 5, 9, C.vinho); pedras(c, 8, by - 3, 20, 3, 30);
    return { w: 36, h: 64, by: 62, eixo: [18, 20] };
  }
  function moinhoPas(c, ang) {
    c.save(); c.translate(24, 24); c.rotate(ang);
    for (var k = 0; k < 4; k++) { c.rotate(Math.PI / 2); ret(c, -0.8, -22, 1.6, 22, C.mad0); pol(c, [[1, -21], [7, -21], [7, -6], [1, -6]], C.pele2); for (var j = 0; j < 4; j++) ret(c, 1, -18 + j * 3.6, 6, 0.8, C.areiaP); ret(c, 3.6, -21, 0.8, 15, C.areiaP); }
    c.restore(); elp(c, 24, 24, 2.2, 2.2, C.roxo1);
    return { w: 48, h: 48 };
  }
  // Casinha ao longe (de onde sai a fumaça)
  function casinha(c) {
    var by = 30;
    ret(c, 6, 14, 24, by - 14, C.pele2); ret(c, 22, 14, 8, by - 14, C.areiaP); agua(c, [[2, 15], [9, 4], [27, 4], [34, 15]], TELHA, 3, 50, 5); ret(c, 2, 14.4, 32, 1, C.vinho);
    ret(c, 23, 0, 4, 6, C.rosaP); ret(c, 22.4, -1, 5.2, 1.4, C.roxo2); ret(c, 10, 19, 5, 5, C.ouro2); ret(c, 12.2, 19, 0.8, 5, C.mad1); ret(c, 18, 20, 5, by - 20, C.mad1);
    return { w: 36, h: 32, by: 30, chamine: [25, -1] };
  }

  /* ---------- baia do Estábulo (cena grande) ---------- */
  // Fundo da baia: telhado em duas águas com tesoura, pilares, parede do fundo, palha. Desenhada numa caixa 270 × 270; chão em y = 258.
  function baiaFundo(c, o) {
    var u = 1 / c._g, i, by = 258;
    // parede do fundo e palha
    tabuas(c, 26, 84, 220, 152, [C.mad1, C.vinho, C.mad2, C.ameixa], 13, 61, true);
    c.fillStyle = grad(c, 0, 84, 0, 240, [[0, rgba(C.tinta, 0.8)], [0.3, rgba(C.ameixa, 0.9)], [1, rgba(C.ameixa, 0.72)]]); c.fillRect(26, 84, 220, 156);
    c.fillStyle = gradR(c, 56, 110, 4, 84, [[0, rgba(C.palha, 0.85)], [0.22, rgba(C.mad3, 0.6)], [0.55, rgba(C.mad1, 0.4)], [1, rgba(C.mad1, 0)]]); c.fillRect(26, 84, 220, 156);
    ret(c, 26, 150, 220, 3, C.vinho); ret(c, 26, 153, 220, 1, C.mad2);
    // janela do fundo com céu
    // prateleira com escovas e um cabresto pendurado (canto direito, atrás do cavalo)
    ret(c, 196, 104, 44, 2.4, C.mad2); ret(c, 196, 106.4, 44, 1.2, C.vinho); ret(c, 202, 98, 8, 6, C.areiaP); ret(c, 202, 98, 8, 1.6, C.pele2); ret(c, 214, 96, 6, 8, C.verm1); ret(c, 224, 99, 9, 5, C.azul2); ret(c, 224, 99, 9, 1.4, C.azul3);
    // mural das vitórias (molduras; os ícones do jogo entram por cima)
    (o && o.mural || []).forEach(function (m) { ret(c, m[0] - 3, m[1] - 3, 30, 30, C.mad0); ret(c, m[0] - 2, m[1] - 2, 28, 28, C.ouro1); ret(c, m[0] - 2, m[1] - 2, 28, 1.4, C.ouro2); ret(c, m[0], m[1], 24, 24, C.pele2); ret(c, m[0], m[1], 24, 2, C.areiaP); ret(c, m[0] + 11.4, m[1] - 7, 1.2, 4, C.tinta); });
    // palha do chão
    ret(c, 14, 232, 244, 30, C.palha);
    c.fillStyle = grad(c, 0, 228, 0, 246, [[0, rgba(C.mad2, 0.95)], [0.5, rgba(C.ouro1, 0.7)], [1, rgba(C.palha, 0)]]); c.fillRect(14, 228, 244, 20);
    for (i = 0; i < 150; i++) { var x = 16 + H(i, 1, 70) * 238, y = 234 + H(i, 2, 70) * 24; lin(c, [[x, y], [x + 3 + H(i, 3, 70) * 3, y - 1.5 + H(i, 4, 70) * 2]], [C.creme, C.ouro1, C.creme, C.mad3][i % 4], Math.max(u, 0.8)); }
    // tralha de dentro: balde e saco
    balde(c, 206, 246);
  }
  function baiaTeto(c, o) {
    var u = 1 / c._g, i, by = 258;
    // pilares
    [[14, 0], [244, 1]].forEach(function (q) {
      tabuas(c, q[0], 78, 14, by - 78, [C.mad2, C.mad1, C.mad3, C.vinho], 7, 80 + q[1], true); ret(c, q[0], 78, 2, by - 78, C.mad3); ret(c, q[0] + 12, 78, 2, by - 78, C.vinho);
      pedras(c, q[0] - 2, by - 8, 18, 9, 82 + q[1]);
      pol(c, q[1] ? [[244, 84], [244, 96], [226, 84]] : [[28, 84], [28, 96], [46, 84]], C.mad1); lin(c, q[1] ? [[244, 97], [225, 84.6]] : [[28, 97], [47, 84.6]], C.vinho, 1.4);
    });
    // empena aberta: tesoura de madeira
    c.save(); caminho(c, [[-8, 76], [40, 40, 136, 2], [232, 40, 280, 76], [280, 86], [-8, 86]]); c.clip();
    ret(c, -10, 0, 292, 90, C.ameixa);
    c.fillStyle = gradR(c, 60, 86, 4, 110, [[0, rgba(C.mad2, 0.7)], [1, rgba(C.ameixa, 0)]]); c.fillRect(-10, 0, 292, 90);
    lin(c, [[-8, 80], [40, 47, 136, 12], [232, 47, 280, 80]], C.mad1, 7); lin(c, [[-8, 78], [40, 45, 136, 10]], C.mad3, 1.4);
    lin(c, [[136, 14], [136, 74]], C.mad1, 7); lin(c, [[134, 14], [134, 74]], C.mad2, 1.4);
    lin(c, [[136, 62], [86, 34]], C.mad1, 5); lin(c, [[136, 62], [186, 34]], C.mad1, 5); lin(c, [[135, 60], [87, 33]], C.mad2, 1.2);
    c.restore();
    // telhado: duas águas com leve barriga, visto um pouco de cima
    agua(c, [[-10, 76], [40, 42, 136, 6], [232, 42, 282, 76], [282, 62], [232, 28, 136, -10], [40, 28, -10, 62]], [C.roxo2, C.roxo1, C.lilas, C.tinta, C.vio], 6, 90, 9);
    lin(c, [[-10, 62], [40, 28, 136, -9]], C.lilas, 1.6); lin(c, [[136, -9], [232, 28, 282, 62]], C.roxo1, 1.6);
    // viga do nome
    tabuas(c, -8, 70, 286, 14, [C.mad2, C.mad1, C.mad3, C.vinho], 14, 95, false); ret(c, -8, 70, 286, 2, C.mad3); ret(c, -8, 82, 286, 2.4, C.vinho);
    ferradura(c, 136, 49, 9);
    for (i = 0; i < 6; i++) elp(c, 128 + (i < 3 ? 0 : 16) + (i % 3 === 1 ? -2.4 : 0), 44 + (i % 3) * 5.4, 0.9, 0.9, C.tinta);
    // lampião pendurado
    ret(c, 51.4, 84, 1.2, 12, C.tinta); c.save(); c.translate(52, 98); c.scale(3, 3); lampiao(c, 0, 0); c.restore();
  }
  // parede de arreios (à direita): corda, cabresto, sela no cavalete
  function arreios(c) {
    tabuas(c, 0, 0, 30, 116, [C.mad1, C.vinho, C.mad2, C.ameixa], 8, 110, true); ret(c, 0, 0, 2, 116, C.mad2); c.fillStyle = grad(c, 0, 0, 30, 0, [[0, rgba(C.ameixa, 0)], [1, rgba(C.ameixa, 0.6)]]); c.fillRect(0, 0, 30, 116);
    // corda enrolada
    ret(c, 8, 8, 2, 3, C.cinza); c.strokeStyle = C.areiaP; c.lineWidth = 2.4; c.beginPath(); c.ellipse(9, 24, 5.5, 12, 0, 0, 6.3); c.stroke(); c.strokeStyle = C.pele2; c.lineWidth = 0.9; c.beginPath(); c.ellipse(8.4, 24, 5.5, 12, 0, 2.4, 4.6); c.stroke();
    lin(c, [[6, 20], [12, 22]], C.rosaP, 1); lin(c, [[5, 26], [12, 28]], C.rosaP, 1);
    // cabresto
    ret(c, 20, 6, 2, 3, C.cinza); lin(c, [[21, 9], [15, 22, 18, 36], [21, 40, 24, 36], [27, 22, 21, 9]], C.vinho, 2); lin(c, [[16.4, 25], [25.6, 25]], C.vinho, 1.6); elp(c, 21, 39.6, 1.6, 1.6, C.ouro2);
    // sela no cavalete
    ret(c, 3, 70, 24, 3, C.mad3); ret(c, 5, 73, 2.4, 43, C.mad2); ret(c, 22, 73, 2.4, 43, C.mad2);
    pol(c, [[1, 70], [2, 60, 8, 58], [13, 61, 19, 60], [25, 56, 28, 62], [29, 70]], C.mad1); pol(c, [[4, 70], [5, 64, 9, 61], [13, 63, 19, 62], [23, 61, 26, 70]], C.mad2); lin(c, [[6, 63], [9, 61], [13, 62.6]], C.mad3, 1);
    pol(c, [[9, 70], [8, 82, 12, 86], [17, 86], [20, 82, 19, 70]], C.vinho); lin(c, [[14, 86], [14, 95]], C.tinta, 1); c.strokeStyle = C.cinza; c.lineWidth = 1.4; c.beginPath(); c.ellipse(14, 98, 3, 3.4, 0, 0, 6.3); c.stroke();
    return { w: 30, h: 116 };
  }
  // porteira da baia (meia-porta dupla) — fica na frente do cavalo
  function porteira(c, w, h) {
    var u = 1 / c._g, m = w / 2;
    [0, m].forEach(function (x, n) {
      tabuas(c, x + 2, 4, m - 4, h - 4, [C.mad2, C.mad1, C.mad3, C.vinho], 11, 120 + n, true);
      c.fillStyle = grad(c, 0, 4, 0, h, [[0, rgba(C.mad3, 0.35)], [0.4, rgba(C.mad3, 0)], [1, rgba(C.vinho, 0.4)]]); c.fillRect(x + 2, 4, m - 4, h - 4);
      lin(c, n ? [[x + 6, h - 8], [x + m - 6, 12]] : [[x + 6, 12], [x + m - 6, h - 8]], C.mad1, 8); lin(c, n ? [[x + 6, h - 10.4], [x + m - 6, 9.6]] : [[x + 6, 9.6], [x + m - 6, h - 10.4]], C.mad3, 1.4);
      ret(c, x + 2, 2, m - 4, 9, C.mad2); ret(c, x + 2, 2, m - 4, 2, C.mad3); ret(c, x + 2, 9.6, m - 4, 1.6, C.vinho);
      ret(c, x + 2, h - 10, m - 4, 9, C.mad2); ret(c, x + 2, h - 10, m - 4, 1.6, C.mad3); ret(c, x + 2, h - 2.4, m - 4, 2.4, C.vinho);
      ret(c, x + 2, 2, 7, h - 3, C.mad2); ret(c, x + 2, 2, 1.6, h - 3, C.mad3); ret(c, x + m - 9, 2, 7, h - 3, C.mad2); ret(c, x + m - 3.6, 2, 1.6, h - 3, C.vinho);
      [16, h - 16].forEach(function (y) { ret(c, n ? x + m - 14 : x + 1, y, 13, 3, C.roxo1); ret(c, n ? x + m - 14 : x + 1, y, 13, 1, C.lilas); elp(c, n ? x + m - 3 : x + 3, y + 1.5, 1.2, 1.2, C.cinza); });
    });
    ret(c, m - 7, h * 0.42, 14, 4, C.roxo1); ret(c, m - 7, h * 0.42, 14, 1.2, C.lilas); elp(c, m + 4, h * 0.42 + 2, 1.6, 1.6, C.cinza);
    return { w: w, h: h };
  }

  window.TI = { PAL: PAL, rgb: rgb, rgba: rgba, lut: lut, PRGB: PRGB, tela: tela, pixeliza: pixeliza, contorno: contorno, gradua: gradua, spr: spr, poe: poe,
    ret: ret, pol: pol, elp: elp, lin: lin, caminho: caminho, grad: grad, gradR: gradR, tabuas: tabuas, sombraTopo: sombraTopo, agua: agua, copa: copa, arvore: arvore, moita: moita, tufo: tufo, flores: flores,
    fardo: fardo, barril: barril, forcado: forcado, balde: balde, caixaFlores: caixaFlores, lampiao: lampiao, ferradura: ferradura, cabeca: cabeca, meiaPorta: meiaPorta, pedras: pedras,
    estabulo: estabulo, haras: haras, lojaFundo: lojaFundo, lojaFrente: lojaFrente, portao: portao, treino: treino, bau: bau, placaTrilha: placaTrilha, correio: correio, cocho: cocho, cerca: cerca,
    moinhoTorre: moinhoTorre, moinhoPas: moinhoPas, casinha: casinha, baiaFundo: baiaFundo, baiaTeto: baiaTeto, arreios: arreios, porteira: porteira,
    FOLHA: FOLHA, FOLHA2: FOLHA2, IPE: IPE, PELO: PELO, MAD: MAD };
})();
