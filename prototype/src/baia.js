/*
 * MMORPG Horse — a cena da baia do Estábulo E1, desenhada por código (prototype/src/baia.js). Spec
 * docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md §4.5, §4.6, §6 e §7. Arte provisória: porta do desenho da
 * maquete aprovada (research_notes/Interface fazenda e estábulo/exemplos-2, js/cenas.js assaBaia/cenaBaia/LB.cel,
 * js/tinta.js, receita e1) até a arte definitiva chegar.
 *
 * Só apresentação: sem estado do jogo, sem regra, sem Math.random (o "acaso" do desenho é um hash fixo). Mesma entrada,
 * mesmos pixels.
 *
 * Exceções E1 do guia de arte (docs/arte/guia.md, "Exceção E1 (2026-12-09)"):
 *   - o cenário parado pode ser assado na grade 2× mais fina (g = 2, só com escala de aparelho par: Baia.grade);
 *   - UMA camada de luz suave com alfa parcial (B.luz): as fontes da maquete (luz da tarde, lampião, vinheta), cada uma
 *     tingida com uma cor da paleta (Baia.LUZ_TINTAS), em degradê contínuo; onde se cruzam, misturam (composição comum
 *     dentro da camada). O cavalo recebe no máximo 40% dela;
 *   - contorno "de cor" (tom escuro do vizinho) na baia, mesmo sendo clicável.
 * Todo o resto sai com alfa 0 ou 255 e cores da Resurrect 64: a passada final de cada camada parada é o pixeliza. O que
 * anima (nuvens, mariposa, pó) anda na grade normal (pixel de arte inteiro).
 * Orçamento (guia §9): a imagem de uma cena (as camadas assadas) fica em ≤ 16 MB — por isso o céu e a luz são
 * assados na grade de arte (W × H), e só o fundo, a frente e a frenteLuz na grade fina; depois de assadas, as camadas são
 * copiadas para telas comuns (as de leitura frequente ficam na CPU e custariam o envio inteiro a cada quadro).
 *
 * API (UMD: window.Baia no navegador):
 *   Baia.LUZ_CAVALO          0.4: a parte da luz que o cavalo recebe
 *   Baia.LUZ_TINTAS          as cores (da Resurrect 64) de que a camada de luz é feita
 *   Baia.grade(s)            2 (grade fina) quando a escala do aparelho s é par, senão 1
 *   Baia.assa(o)             o = { W, H, g, regiao?: { nuvens, horizonte, meio } (Image), mural?: [bool, bool, bool] }
 *                            -> B = { W, H, g, bx, by, ceu, nuvens, fundo, frente, frenteLuz, luz, luzFontes,
 *                                     cavalo: { cx, base, w, h, pe } }
 *                            W e H em pixels de arte; fundo, frente e frenteLuz são canvas de W*g × H*g; ceu e luz, de
 *                            W × H (desenhados ampliados); nuvens, a faixa de 384 de largura da região que repete (na
 *                            grade g). A baia (272 de largura) fica centrada em W (W < 272 corta os beirais por igual) e
 *                            apoiada no chão; o céu acima do telhado é o que encolhe com H (de 316 a 286; abaixo de 286
 *                            a cumeeira sai pelo alto e o chão da frente encolhe junto, até 8 pixels de arte a menos, para
 *                            a ferradura da empena ficar inteira até H = 240). Sem as imagens da região
 *                            (ainda carregando), céu e chão só por código. Cache por W|H|g|mural|região pronta: a 2ª
 *                            chamada devolve o mesmo objeto; no máximo 2 guardados (o mais antigo é solto); assar com a
 *                            região solta a mesma cena sem ela. luzFontes: as fontes de luz (pixels de arte), só leitura.
 *                            cavalo: onde fica o cavalo, em pixels de arte: centro cx e pés em base; w, h e pe dão o vão
 *                            da baia que o cavalo deve ocupar (largura w; de base - h até base + pe: pe, a faixa do chão
 *                            sob os cascos, onde cai a sombra e a palha da frente), com folga para o molde de 96 em 2×
 *                            com crina e orelhas. O cavalo é recortado nele (o ui-test confere que nada fica de fora), e
 *                            o fundo é opaco no vão inteiro (o ui-test confere: a cena só compõe o fundo atrás do cavalo).
 *   Baia.cena(ctx, B, t, o)  um quadro em ctx (pixels do aparelho, a partir de 0,0); o = { k, parado, cavalo(c2, t) }. k:
 *                            pixels do aparelho por pixel de arte (o do setupCanvasGrade); as camadas são ampliadas,
 *                            sem suavização. O quadro é limpo e pintado inteiro, do zero. O cavalo é pintado por o.cavalo
 *                            no próprio ctx (c2 === ctx, sem transformação, no vão ainda vazio e recortado nele), e
 *                            recebe LUZ_CAVALO da luz (source-atop); no vão, a luz e o fundo entram atrás dele
 *                            (destination-over); fora do vão, o cenário na ordem direta. Com o.parado não há
 *                            vida e o quadro é sempre o mesmo (o.cavalo recebe t = 0).
 *   Baia.guardados()         quantas cenas assadas estão no cache
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Baia = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LUZ_CAVALO = 0.4;
  var LARG = 272;            // largura da baia em pixels de arte (o LB.cel da maquete: o meio dela em x = 136)
  var NUVENS_W = 384;        // a faixa de nuvens da região repete a cada 384

  // as cores da maquete (todas da Resurrect 64)
  var C = {
    tinta: '#2e222f', roxo1: '#3e3546', roxo2: '#625565', areiaP: '#ab947a', vio: '#694f62', lilas: '#7f708a',
    cinza: '#9babb2', claro: '#c7dcd0', branco: '#ffffff', vinho: '#6e2727', verm1: '#b33831', verm2: '#ea4f36',
    ouro1: '#f79617', ouro2: '#f9c22b', mad1: '#9e4539', mad2: '#cd683d', mad3: '#e6904e', palha: '#fbb954',
    mad0: '#4c3e24', creme: '#fbff86', verde1: '#239063', verde2: '#1ebc73', verde3: '#91db69', verde4: '#cddf6c',
    mar4: '#8ff8e2', azul2: '#4d65b4', azul3: '#4d9be6', ceu: '#8fd3ff', ameixa: '#45293f', rosa1: '#f04f78',
    pele2: '#fdcbb0'
  };
  // a Resurrect 64 inteira (a mesma do prototype/tools/arte-paleta.mjs): o pixeliza só devolve estas cores
  var PAL = ('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 ' +
    'e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 ' +
    '1ebc73 91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 ' +
    '4d9be6 8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 ' +
    'fdcbb0').split(' ');
  function rgb(hex) { var n = parseInt(hex.replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  var PRGB = PAL.map(rgb);
  // distância de cor "redmean" (a da maquete)
  function dist(r, g, b, p) {
    var dr = r - p[0], dg = g - p[1], db = b - p[2], rm = (r + p[0]) / 2;
    return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
  }
  function perto(r, g, b) {
    var m = 0, e = 1e12;
    for (var i = 0; i < PRGB.length; i++) { var d = dist(r, g, b, PRGB[i]); if (d < e) { e = d; m = i; } }
    return m;
  }
  // tabela de cor (6 bits por canal), preenchida aos poucos: a cor exata da paleta sempre volta para ela mesma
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
  // o "acaso" do desenho: hash fixo (o PX.hash da maquete)
  function hs(x, y, s) { var n = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0; n = (n ^ (n >> 13)) * 1274126177 | 0; return ((n ^ (n >> 16)) >>> 0) / 4294967296; }

  /* ---------- telas e passadas de pixel (tinta.js da maquete) ---------- */
  // leitura: tela de leitura frequente (na CPU), só para o que o pixeliza e o contorno leem
  function canvas(w, h, leitura) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d', leitura ? { willReadFrequently: true } : undefined);
    return cv;
  }
  // a cópia de uma camada pronta numa tela comum, a que o quadro desenha
  function comum(cv) {
    var c = canvas(cv.width, cv.height), x = c.getContext('2d');
    x.drawImage(cv, 0, 0);
    return c;
  }
  // tela em pixels de arte numa grade g (o contexto já vem escalado)
  function tela(w, h, g) {
    var cv = canvas(Math.max(1, Math.round(w * g)), Math.max(1, Math.round(h * g)), true), c = cv.getContext('2d');
    c.scale(g, g); c._g = g; c.imageSmoothingEnabled = false; cv._g = g; cv._w = w; cv._h = h;
    return cv;
  }
  // vira pixel: alfa binário + cor da paleta; pontilhado Bayer só onde a cor pintada cai entre dois tons (pont = 0: sem)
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
  // contorno "de cor" de 1 pixel da grade: o tom escuro do vizinho (puxado para o ameixa), da paleta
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
  // peça com margem de 2 px de arte (lugar do contorno): desenha, vira pixel e ganha o contorno de cor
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
    for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else if (p.length === 6) c.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]); else c.lineTo(p[0], p[1]); }
    c.closePath();
  }
  function pol(c, pts, col) { caminho(c, pts); c.fillStyle = col; c.fill(); }
  function elp(c, cx, cy, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.2832); c.fill(); }
  function lin(c, pts, col, w) {
    c.strokeStyle = col; c.lineWidth = Math.max(w || 1, 1 / c._g); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else c.lineTo(p[0], p[1]); }
    c.stroke();
  }
  // degradês: só antes do pixeliza, que os achata em pontilhado de cores da paleta
  function grad(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function gradR(c, cx, cy, r0, r1, stops) { var g = c.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function rgba(hex, a) { var q = rgb(hex); return 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + a + ')'; }

  /* ---------- materiais e peças (tinta.js da maquete) ---------- */
  var MADEIRA = [C.mad2, C.mad1, C.mad3, C.vinho];
  // tábuas: veio no sentido da tábua, fresta escura, fio de luz, nós
  function tabuas(c, x, y, w, h, p, passo, sem, vert) {
    var u = 1 / c._g, n = Math.ceil((vert ? w : h) / passo), i, k;
    ret(c, x, y, w, h, p[0]);
    for (i = 0; i < n; i++) {
      var a = i * passo, r = hs(i, sem, 3), comp = vert ? h : w;
      if (vert) { ret(c, x + a, y, u, h, p[1]); if (r < 0.6) ret(c, x + a + u, y, u, h, p[2]); }
      else { ret(c, x, y + a, w, u, p[1]); if (r < 0.6) ret(c, x, y + a + u, w, u, p[2]); }
      for (k = 0; k < Math.max(1, Math.round(comp / 26)); k++) {
        var t = hs(i, k, sem), pos = Math.round(t * (comp - 8)), lado = 2 + Math.round(hs(k, i, sem + 1) * (passo - 4)), tam = 3 + Math.round(hs(i + 3, k, sem) * 6);
        if (vert) ret(c, x + a + lado, y + pos, u, tam, t < 0.5 ? p[1] : p[2]); else ret(c, x + pos, y + a + lado, tam, u, t < 0.5 ? p[1] : p[2]);
      }
      if (r > 0.86) { if (vert) elp(c, x + a + passo / 2, y + hs(i, 9, sem) * h, 1, 1.4, p[1]); else elp(c, x + hs(i, 9, sem) * w, y + a + passo / 2, 1.4, 1, p[1]); }
    }
  }
  // água de telhado: fiadas de telha dentro de um contorno
  function agua(c, pts, p, alt, sem, larg) {
    var u = 1 / c._g, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    pts.forEach(function (q) { var X = q[q.length - 2], Y = q[q.length - 1]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); });
    x0 -= 4; x1 += 4; y0 -= 6;
    c.save(); caminho(c, pts); c.clip();
    ret(c, x0, y0, x1 - x0, y1 - y0 + 2, p[0]);
    for (var j = 0, y = y0; y < y1 + alt; y += alt, j++) {
      ret(c, x0, y + alt - u, x1 - x0, u, p[1]);
      for (var x = x0 - (j & 1) * (larg / 2); x < x1; x += larg) {
        var r = hs(j, Math.round(x * 2), sem);
        ret(c, x, y, u, alt - u, p[1]);
        if (r < 0.34) ret(c, x + u, y, larg - 2 * u, u, p[2]);
        else if (r > 0.9) ret(c, x + u, y, larg - u, alt - u, p[1]);
        else if (r > 0.82 && p[4]) ret(c, x + u, y + u, larg - 2 * u, alt - 2 * u, p[4]);
      }
    }
    c.restore();
  }
  function pedras(c, x, y, w, h, sem) { ret(c, x, y, w, h, C.lilas); for (var i = 0, px = x; px < x + w; i++) { var pw = 4 + hs(i, 1, sem) * 5; ret(c, px, y, 1 / c._g, h, C.roxo2); if (hs(i, 2, sem) < 0.4) ret(c, px + 1, y, pw - 2, 1 / c._g, C.cinza); px += pw; } ret(c, x, y + h - 1 / c._g, w, 1 / c._g, C.roxo2); }
  function tufo(c, x, y, col, t) { var u = 1 / c._g; lin(c, [[x, y], [x - 1.5, y - t]], col, u * 1.2); lin(c, [[x + 1, y], [x + 1, y - t - 1]], col, u * 1.2); lin(c, [[x + 2, y], [x + 4, y - t + 0.5]], col, u * 1.2); }
  function fardo(c, x, by, w, h, sem) {
    var u = 1 / c._g, y = by - h, i;
    pol(c, [[x + 1.5, y], [x + w - 1.5, y], [x + w, y + 1.5], [x + w, by], [x, by], [x, y + 1.5]], C.palha);
    ret(c, x + 1, y, w - 2, Math.max(u, 1.5), C.creme); ret(c, x, by - 2.5, w, 2.5, C.ouro1); ret(c, x + w - 2, y + 2, 2, h - 4, C.ouro1);
    for (i = 0; i < w * h / 9; i++) { var fx = x + 1 + hs(i, 1, sem) * (w - 4), fy = y + 2 + hs(i, 2, sem) * (h - 5); lin(c, [[fx, fy], [fx + 2.5, fy - 1]], hs(i, 3, sem) < 0.5 ? C.ouro1 : C.creme, u); }
    ret(c, x + w * 0.28, y, Math.max(u, 0.8), h, C.mad1); ret(c, x + w * 0.7, y, Math.max(u, 0.8), h, C.mad1);
    for (i = 0; i < 4; i++) lin(c, [[x + hs(i, 5, sem) * w, y + 1], [x + hs(i, 5, sem) * w + (i & 1 ? 2 : -2), y - 2]], C.palha, u);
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
    for (i = 0; i < w / 3; i++) { var fx = x + 1.5 + i * 3 + hs(i, 1, sem) * 1.5; elp(c, fx, by - 7.5 - hs(i, 2, sem) * 3, 1.1, 1.1, [C.ouro2, C.branco, C.rosa1, C.creme][i % 4]); }
  }
  function lampiao(c, x, y) { ret(c, x - 0.5, y - 3, 1, 3, C.tinta); ret(c, x - 2.5, y, 5, 1.2, C.roxo1); ret(c, x - 2, y + 1.2, 4, 5, C.ouro2); ret(c, x - 1, y + 2, 2, 3, C.creme); ret(c, x - 2.5, y + 6.2, 5, 1.2, C.roxo1); ret(c, x - 2.5, y + 1.2, 0.6, 5, C.roxo1); ret(c, x + 1.9, y + 1.2, 0.6, 5, C.roxo1); }
  function ferradura(c, x, y, r) { c.strokeStyle = C.ouro1; c.lineWidth = Math.max(1.4, r * 0.55); c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r, 0.2, Math.PI - 0.2, true); c.stroke(); c.strokeStyle = C.ouro2; c.lineWidth = Math.max(0.8, r * 0.3); c.beginPath(); c.arc(x - 0.3, y - 0.3, r, 0.5, Math.PI - 0.2, true); c.stroke(); }
  // medalha de uma moldura do mural (x, y: o canto do quadro de 24 × 24): fita em V e o disco de ouro
  function medalha(c, x, y) {
    pol(c, [[x + 7, y], [x + 11, y], [x + 13.4, y + 9], [x + 10.4, y + 11]], C.verm2);
    pol(c, [[x + 13, y], [x + 17, y], [x + 13.6, y + 11], [x + 10.6, y + 9]], C.verm1);
    elp(c, x + 12, y + 15.5, 6, 6, C.ouro1); elp(c, x + 11.4, y + 14.9, 4.4, 4.4, C.ouro2); ret(c, x + 9.4, y + 12.4, 1.4, 2.4, C.creme);
  }

  /* ---------- a baia (caixa de 270 × 270 da maquete; chão em y = 258, meio em x = 136) ---------- */
  // parede do fundo, prateleira, mural, palha e balde
  function baiaFundo(c, mural) {
    var u = 1 / c._g, i, MOLD = [[68, 92], [100, 92], [132, 92]];
    tabuas(c, 26, 84, 220, 152, [C.mad1, C.vinho, C.mad2, C.ameixa], 13, 61, true);
    c.fillStyle = grad(c, 0, 84, 0, 240, [[0, rgba(C.tinta, 0.8)], [0.3, rgba(C.ameixa, 0.9)], [1, rgba(C.ameixa, 0.72)]]); c.fillRect(26, 84, 220, 156);
    c.fillStyle = gradR(c, 56, 110, 4, 84, [[0, rgba(C.palha, 0.85)], [0.22, rgba(C.mad3, 0.6)], [0.55, rgba(C.mad1, 0.4)], [1, rgba(C.mad1, 0)]]); c.fillRect(26, 84, 220, 156);
    ret(c, 26, 150, 220, 3, C.vinho); ret(c, 26, 153, 220, 1, C.mad2);
    // prateleira com escovas e um cabresto (canto direito, atrás do cavalo)
    ret(c, 196, 104, 44, 2.4, C.mad2); ret(c, 196, 106.4, 44, 1.2, C.vinho); ret(c, 202, 98, 8, 6, C.areiaP); ret(c, 202, 98, 8, 1.6, C.pele2); ret(c, 214, 96, 6, 8, C.verm1); ret(c, 224, 99, 9, 5, C.azul2); ret(c, 224, 99, 9, 1.4, C.azul3);
    // mural das vitórias: 3 molduras; medalha só onde o mural diz
    MOLD.forEach(function (m, n) {
      ret(c, m[0] - 3, m[1] - 3, 30, 30, C.mad0); ret(c, m[0] - 2, m[1] - 2, 28, 28, C.ouro1); ret(c, m[0] - 2, m[1] - 2, 28, 1.4, C.ouro2); ret(c, m[0], m[1], 24, 24, C.pele2); ret(c, m[0], m[1], 24, 2, C.areiaP); ret(c, m[0] + 11.4, m[1] - 7, 1.2, 4, C.tinta);
      if (mural[n]) medalha(c, m[0], m[1]);
    });
    // palha do chão
    ret(c, 14, 232, 244, 30, C.palha);
    c.fillStyle = grad(c, 0, 228, 0, 246, [[0, rgba(C.mad2, 0.95)], [0.5, rgba(C.ouro1, 0.7)], [1, rgba(C.palha, 0)]]); c.fillRect(14, 228, 244, 20);
    for (i = 0; i < 150; i++) { var x = 16 + hs(i, 1, 70) * 238, y = 234 + hs(i, 2, 70) * 24; lin(c, [[x, y], [x + 3 + hs(i, 3, 70) * 3, y - 1.5 + hs(i, 4, 70) * 2]], [C.creme, C.ouro1, C.creme, C.mad3][i % 4], Math.max(u, 0.8)); }
    balde(c, 206, 246);
  }
  // pilares, empena aberta com a tesoura, telhado de duas águas, viga do letreiro, ferradura e lampião
  function baiaTeto(c) {
    var by = 258, i;
    [[14, 0], [244, 1]].forEach(function (q) {
      tabuas(c, q[0], 78, 14, by - 78, MADEIRA, 7, 80 + q[1], true); ret(c, q[0], 78, 2, by - 78, C.mad3); ret(c, q[0] + 12, 78, 2, by - 78, C.vinho);
      pedras(c, q[0] - 2, by - 8, 18, 9, 82 + q[1]);
      pol(c, q[1] ? [[244, 84], [244, 96], [226, 84]] : [[28, 84], [28, 96], [46, 84]], C.mad1); lin(c, q[1] ? [[244, 97], [225, 84.6]] : [[28, 97], [47, 84.6]], C.vinho, 1.4);
    });
    c.save(); caminho(c, [[-8, 76], [40, 40, 136, 2], [232, 40, 280, 76], [280, 86], [-8, 86]]); c.clip();
    ret(c, -10, 0, 292, 90, C.ameixa);
    c.fillStyle = gradR(c, 60, 86, 4, 110, [[0, rgba(C.mad2, 0.7)], [1, rgba(C.ameixa, 0)]]); c.fillRect(-10, 0, 292, 90);
    lin(c, [[-8, 80], [40, 47, 136, 12], [232, 47, 280, 80]], C.mad1, 7); lin(c, [[-8, 78], [40, 45, 136, 10]], C.mad3, 1.4);
    lin(c, [[136, 14], [136, 74]], C.mad1, 7); lin(c, [[134, 14], [134, 74]], C.mad2, 1.4);
    lin(c, [[136, 62], [86, 34]], C.mad1, 5); lin(c, [[136, 62], [186, 34]], C.mad1, 5); lin(c, [[135, 60], [87, 33]], C.mad2, 1.2);
    c.restore();
    agua(c, [[-10, 76], [40, 42, 136, 6], [232, 42, 282, 76], [282, 62], [232, 28, 136, -10], [40, 28, -10, 62]], [C.roxo2, C.roxo1, C.lilas, C.tinta, C.vio], 6, 90, 9);
    lin(c, [[-10, 62], [40, 28, 136, -9]], C.lilas, 1.6); lin(c, [[136, -9], [232, 28, 282, 62]], C.roxo1, 1.6);
    // viga do letreiro (o letreiro "Meu Estábulo" é HTML)
    tabuas(c, -8, 70, 286, 14, MADEIRA, 14, 95, false); ret(c, -8, 70, 286, 2, C.mad3); ret(c, -8, 82, 286, 2.4, C.vinho);
    ferradura(c, 136, 49, 9);
    for (i = 0; i < 6; i++) elp(c, 128 + (i < 3 ? 0 : 16) + (i % 3 === 1 ? -2.4 : 0), 44 + (i % 3) * 5.4, 0.9, 0.9, C.tinta);
    // lampião pendurado (a luz dele está em B.luz)
    ret(c, 51.4, 84, 1.2, 12, C.tinta); c.save(); c.translate(52, 98); c.scale(3, 3); lampiao(c, 0, 0); c.restore();
  }
  // meia-porta dupla da baia (fica na frente do cavalo; a plaquinha do nome é HTML)
  function porteira(c, w, h) {
    var m = w / 2;
    [0, m].forEach(function (x, n) {
      tabuas(c, x + 2, 4, m - 4, h - 4, MADEIRA, 11, 120 + n, true);
      c.fillStyle = grad(c, 0, 4, 0, h, [[0, rgba(C.mad3, 0.35)], [0.4, rgba(C.mad3, 0)], [1, rgba(C.vinho, 0.4)]]); c.fillRect(x + 2, 4, m - 4, h - 4);
      lin(c, n ? [[x + 6, h - 8], [x + m - 6, 12]] : [[x + 6, 12], [x + m - 6, h - 8]], C.mad1, 8); lin(c, n ? [[x + 6, h - 10.4], [x + m - 6, 9.6]] : [[x + 6, 9.6], [x + m - 6, h - 10.4]], C.mad3, 1.4);
      ret(c, x + 2, 2, m - 4, 9, C.mad2); ret(c, x + 2, 2, m - 4, 2, C.mad3); ret(c, x + 2, 9.6, m - 4, 1.6, C.vinho);
      ret(c, x + 2, h - 10, m - 4, 9, C.mad2); ret(c, x + 2, h - 10, m - 4, 1.6, C.mad3); ret(c, x + 2, h - 2.4, m - 4, 2.4, C.vinho);
      ret(c, x + 2, 2, 7, h - 3, C.mad2); ret(c, x + 2, 2, 1.6, h - 3, C.mad3); ret(c, x + m - 9, 2, 7, h - 3, C.mad2); ret(c, x + m - 3.6, 2, 1.6, h - 3, C.vinho);
      [16, h - 16].forEach(function (y) { ret(c, n ? x + m - 14 : x + 1, y, 13, 3, C.roxo1); ret(c, n ? x + m - 14 : x + 1, y, 13, 1, C.lilas); elp(c, n ? x + m - 3 : x + 3, y + 1.5, 1.2, 1.2, C.cinza); });
    });
    ret(c, m - 7, h * 0.42, 14, 4, C.roxo1); ret(c, m - 7, h * 0.42, 14, 1.2, C.lilas); elp(c, m + 4, h * 0.42 + 2, 1.6, 1.6, C.cinza);
  }
  // manta jogada na porteira
  function sela(c) {
    pol(c, [[6, 9], [8, 6.5, 12, 6.5], [32, 6.5], [36, 6.5, 38, 9], [38, 32], [36, 36], [32, 33], [28, 36], [24, 33], [20, 36], [16, 33], [12, 36], [8, 33], [6, 35]], C.verm1);
    [12, 22].forEach(function (yy) { ret(c, 6, yy, 32, 3, C.pele2); ret(c, 6, yy + 3, 32, 1, C.vinho); }); ret(c, 6, 7, 32, 2.4, C.verm2); ret(c, 35.4, 9, 2.6, 24, C.vinho); ret(c, 6, 9, 1.4, 24, C.verm2);
  }

  /* ---------- céu, região e chão de fora ---------- */
  // céu da tarde em faixas (o pixeliza pontilha a passagem) e o sol
  function ceuDe(W, H, f, g) {
    var cv = tela(W, H, g), c = cv.getContext('2d');
    c.fillStyle = grad(c, 0, 0, 0, f, [[0, C.azul3], [0.2, C.azul3], [0.27, C.ceu], [0.78, C.ceu], [0.85, C.mar4], [1, C.mar4]]);
    c.fillRect(0, 0, W, H);
    elp(c, 0.16 * W, 0.1 * f, 9, 9, C.creme); elp(c, 0.16 * W - 1, 0.1 * f - 1, 6.5, 6.5, C.branco);
    return pixeliza(cv);
  }
  // camada da região (384 de largura, repete) com véu de distância; o pixeliza (sem pontilhado) volta para a paleta
  function faixa(im, W, g, dx, veu, alfa) {
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, cv = tela(W, ih, g), c = cv.getContext('2d'), x;
    for (x = ((dx % iw) + iw) % iw - iw; x < W; x += iw) c.drawImage(im, x, 0, iw, ih);
    if (veu) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = rgba(veu, alfa); c.fillRect(0, 0, W, ih); c.globalCompositeOperation = 'source-over'; }
    return pixeliza(cv, 0);
  }
  // grama, terra batida na frente da baia, palha solta e tufos
  function chaoDe(W, H, f, bx, g) {
    var cv = tela(W, H, g), c = cv.getContext('2d'), u = 1 / g, i;
    ret(c, 0, f - 44, W, H - f + 44, C.verde3); ret(c, 0, f - 44, W, 2, C.verde2);
    c.fillStyle = grad(c, 0, f - 44, 0, f - 20, [[0, rgba(C.verde2, 0.8)], [1, rgba(C.verde2, 0)]]); c.fillRect(0, f - 44, W, 24);
    pol(c, [[bx - 30, H + 2], [bx - 6, f - 2], [bx + 60, f - 6, bx + 136, f - 5], [bx + 220, f - 6, bx + 280, f - 2], [bx + 310, H + 2]], C.mad3);
    for (i = 0; i < 70; i++) ret(c, bx - 10 + hs(i, 1, 31) * 290, f + hs(i, 2, 31) * (H - f), 2 + (i % 4), u, i % 3 ? C.palha : C.mad2);
    for (i = 0; i < W / 3; i++) { var gx = hs(i, 3, 32) * W, gy = f - 40 + hs(i, 4, 32) * (H - f + 40); if (gx > bx - 14 && gx < bx + 286 && gy > f - 8) continue; tufo(c, gx, gy, i & 1 ? C.verde4 : C.verde2, 3); }
    return pixeliza(cv);
  }

  /* ---------- a luz (a única camada com alfa parcial) ---------- */
  // As fontes da maquete (assaBaia/cenaBaia, receita e1, hora da tarde), cada uma tingida com a cor da paleta mais
  // próxima (distância redmean) da cor dela: luz da tarde #fff0c0 -> #fdcbb0; lampião #ffb04a -> #fbb954; a vinheta já
  // era da paleta (#45293f no meio do degradê, #2e222f na borda).
  var LUZ_TINTAS = Object.freeze(['#fdcbb0', '#fbb954', '#45293f', '#2e222f']);
  // fontes em pixels de arte: centro, raio de dentro e de fora, paradas [posição, tinta (índice em LUZ_TINTAS), alfa] e
  // a composição dentro da camada; na ordem da maquete (a luz da tarde, o lampião somando por cima, a vinheta por cima)
  function fontesLuz(W, H, bx, by) {
    return [
      // a luz da tarde pelo alto da esquerda (na maquete, 'screen' com 0,34 × 0,7 no miolo)
      { x: bx + 30, y: by + 30, r0: 10, r1: 300, p: [[0, 0, 0.238], [0.5, 0, 0.07], [1, 0, 0]], modo: 'source-over' },
      // o lampião, que soma luz ('lighter', 0,5 × as paradas do brilho da maquete)
      { x: bx + 52, y: by + 107, r0: 0, r1: 110, p: [[0, 1, 0.45], [0.25, 1, 0.225], [0.6, 1, 0.06], [1, 1, 0]], modo: 'lighter' },
      // vinheta: os cantos escurecem
      { x: bx + 136, y: by + 170, r0: Math.min(W, H) * 0.4, r1: Math.max(W, H) * 0.72, p: [[0, 3, 0], [0.7, 2, 0.24], [1, 3, 0.46]], modo: 'source-over' }
    ];
  }
  // a camada de luz na grade de arte (W × H), em degradê contínuo, feita só das tintas de LUZ_TINTAS. A conta é feita
  // aqui, pixel a pixel (cor multiplicada pelo alfa, como o canvas compõe), e não com degradês do canvas: o degradê do
  // navegador pontilha (varia de máquina para máquina) e a cor sairia da faixa das tintas nos alfas baixos. Entre duas
  // paradas a cor multiplicada e o alfa andam em linha reta, e compor ('source-over' ou somar, 'lighter') é uma média
  // ponderada: todo pixel fica entre as tintas.
  var RGB_TINTAS = LUZ_TINTAS.map(rgb);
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
        if (f.modo === 'lighter') { R += sr; G += sg; Bl += sb; A += sa; }
        else { var e = 1 - sa; R = sr + R * e; G = sg + G * e; Bl = sb + Bl * e; A = sa + A * e; }
      }
      if (A > 1) { R /= A; G /= A; Bl /= A; A = 1; } else { R /= A || 1; G /= A || 1; Bl /= A || 1; }
      var i = (y * W + x) * 4, a8 = Math.round(A * 255);
      if (!a8) continue;
      p[i] = Math.round(R); p[i + 1] = Math.round(G); p[i + 2] = Math.round(Bl); p[i + 3] = a8;
    }
    c.putImageData(d, 0, 0);
    return cv;
  }

  /* ---------- assar ---------- */
  var CACHE = [];   // [{ chave, B }], o mais recente no fim
  // o vão do cavalo (B.cavalo.w, h e pe); pe: a sombra e a palha sob os cascos passam 4 pixels de arte da linha dos
  // cascos (o molde de 96 em 2×, medido com todos os modelos, portes e o efeito Mítico na vitrine do Estábulo)
  var CAVALO_W = 224, CAVALO_H = 192, CAVALO_PE = 6;
  // quanto do chão da frente (20 pixels de arte abaixo da baia) pode sair com a cena baixa (o resto sai do céu e do telhado)
  var CORTE_CHAO = 8;
  function pronta(im) { return !!im && (im.naturalWidth || im.width) > 0 && im.complete !== false; }
  function assa(o) {
    var W = Math.round(o.W), H = Math.round(o.H), g = o.g === 2 ? 2 : 1, reg = o.regiao || null, i;
    var mural = [0, 1, 2].map(function (n) { return !!(o.mural && o.mural[n]); });
    var comRegiao = !!reg && pronta(reg.nuvens) && pronta(reg.horizonte) && pronta(reg.meio);
    var chave = [W, H, g, mural.map(Number).join(''), comRegiao ? 'r' : '-'].join('|');
    for (i = 0; i < CACHE.length; i++) if (CACHE[i].chave === chave) { var e = CACHE.splice(i, 1)[0]; CACHE.push(e); return e.B; }
    // a baia centrada (W < 272 corta os dois lados por igual) e apoiada no chão (f), 20 de chão na frente. Abaixo de 286
    // (a cumeeira já sai pelo alto), cada pixel de arte a menos sai metade do alto e metade do chão da frente, até 8 do
    // chão (com H = 240 ficam 12 de chão e a ferradura da empena inteira)
    var corte = Math.min(CORTE_CHAO, Math.max(0, Math.round((286 - H) / 2)));
    var bx = Math.floor((W - LARG) / 2), by = H - 276 + corte, f = by + 256;
    // o vão do cavalo: o vão da baia (do pilar da esquerda, bx + 28, até bx + 252; de by + 62, um pouco acima da viga,
    // até os pés, mais a faixa pe sob eles), com folga para o molde de 96 em 2× (~170 × 172) mais crina e orelhas
    var B = { W: W, H: H, g: g, bx: bx, by: by, nuvY: Math.max(0, Math.min(18, by - 22)), cavalo: { cx: bx + 140, base: by + 254, w: CAVALO_W, h: CAVALO_H, pe: CAVALO_PE } };
    // o céu na grade de arte (o orçamento de memória; ele é liso)
    B.ceu = ceuDe(W, H, f, 1);
    B.nuvens = comRegiao ? faixa(reg.nuvens, NUVENS_W, g, 0, null) : tela(NUVENS_W, 1, g);
    // fundo: região ao longe, chão de fora e a baia (paredes, telhado, mural, palha)
    var fundo = tela(W, H, g), c = fundo.getContext('2d'), cv;
    if (comRegiao) {
      cv = faixa(reg.horizonte, W, g, bx - 80, C.ceu, 0.34); c.drawImage(cv, 0, by, W, cv._h);
      cv = faixa(reg.meio, W, g, bx + 40, C.ceu, 0.14); c.drawImage(cv, 0, f - 150, W, cv._h);
    }
    c.drawImage(chaoDe(W, H, f, bx, g), 0, 0, W, H);
    poe(c, spr(340, 280, g, function (k) { k.translate(14, 14); baiaFundo(k, mural); baiaTeto(k); }), bx - 14, by - 14);
    B.fundo = pixeliza(fundo);
    // frente: porteira, manta, fardos, forcado, barril e floreira (ficam na frente do cavalo)
    var fr = tela(W, H, g), k = fr.getContext('2d');
    poe(k, spr(218, 70, g, function (q) { porteira(q, 216, 68); }), bx + 28, by + 190);
    poe(k, spr(44, 40, g, sela), bx + 170, by + 185);
    [[-10, 262, 30, 20], [14, 264, 24, 16], [-6, 243, 26, 19]].forEach(function (fd, n) {
      poe(k, spr(fd[2] + 4, fd[3] + 6, g, function (q) { fardo(q, 2, fd[3] + 4, fd[2], fd[3], 20 + n); }), bx + fd[0] - 2, by + fd[1] - fd[3] - 4);
    });
    poe(k, spr(30, 72, g, function (q) { forcado(q, 6, 70, 62); }), bx + 4 - 6, by + 258 - 62 - 8);
    poe(k, spr(21, 28, g, function (q) { barril(q, 2, 26, 17, 24); }), bx + 34 - 2, by + 262 - 24 - 2);
    poe(k, spr(34, 22, g, function (q) { q.save(); q.translate(2, 0); q.scale(1.5, 1.5); caixaFlores(q, 0, 13, 20, 14); q.restore(); }), bx + 218 - 2, by + 260 - 19);
    B.frente = pixeliza(fr);
    // a luz (grade de arte), e a frente com a luz já assada (o quadro não paga um source-atop por ela; o alfa continua 0
    // ou 255)
    B.luzFontes = fontesLuz(W, H, bx, by);
    B.luz = luzDe(W, H, B.luzFontes);
    var fl = canvas(W * g, H * g), x = fl.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(B.frente, 0, 0); x.globalCompositeOperation = 'source-atop'; x.drawImage(B.luz, 0, 0, W * g, H * g); x.globalCompositeOperation = 'source-over';
    B.frenteLuz = fl;
    // as camadas que o pixeliza leu (telas de leitura frequente, na CPU) viram cópias em telas comuns
    B.ceu = comum(B.ceu); B.nuvens = comum(B.nuvens); B.fundo = comum(B.fundo); B.frente = comum(B.frente);
    // a mesma cena sem a região (assada enquanto as imagens chegavam) já não serve
    if (comRegiao) CACHE = CACHE.filter(function (e) { return e.chave !== chave.slice(0, -1) + '-'; });
    CACHE.push({ chave: chave, B: B });
    while (CACHE.length > 2) CACHE.shift();
    return B;
  }

  /* ---------- um quadro ---------- */
  var TREMOR = [1, 0.92, 0.84];   // os 3 degraus da luz do lampião
  // A ordem do quadro (decisão T3-D do Estábulo E1, que corrige a T3-C): tudo no ctx, sem tela auxiliar, e a composição
  // cara só no vão do cavalo. O custo de verdade é a rasterização (fica para o fim do quadro; medir só a chamada não a
  // vê): medianas com a rasterização forçada, Chromium sem GPU, 270x316 z4, cavalo de verdade — a tela auxiliar de antes
  // ~5,9 ms por quadro; destination-over no quadro inteiro (T3-C) ~10,9 ms; esta ordem ~6,8–7,2 ms (as 5 camadas em
  // source-over, sem cavalo, ~2,5 ms). Cada cópia do tamanho do vão em source-atop ou destination-over custa ~1,2 ms,
  // ~4× a mesma em source-over: são 3, e é por isso que ficam só no vão. Fora do vão, em 4 faixas (as camadas recortadas
  // pelo retângulo de origem; um recorte evenodd com cópias de quadro inteiro saiu um pouco mais caro, ~7,2 contra
  // ~7,0 ms), a ordem direta: céu, nuvens e fundo. No vão (ainda vazio): o cavalo,
  // recortado nele (o que ele pintar fora do vão não aparece), e a luz nele com source-atop (só onde ele pintou, na
  // proporção do alfa dele). Com o tremor, a luz: por cima do fundo nas faixas e, com destination-over, atrás do cavalo
  // no vão. Atrás de tudo no vão, o fundo (opaco no vão inteiro — o ui-test confere —, então o céu não aparece ali).
  // Por fim, no quadro inteiro, a frente com a luz e a vida.
  function cena(ctx, B, t, o) {
    o = o || {};
    var k = o.k || 1, g = B.g, W = B.W, H = B.H, parado = !!o.parado, i;
    if (parado) t = 0;
    // tremor do lampião: 3 degraus na camada de luz inteira
    var fl = 0.88 + 0.08 * Math.sin(t * 7) + 0.05 * Math.sin(t * 17), tr = parado ? 0 : fl >= 0.93 ? 0 : fl >= 0.84 ? 1 : 2;
    // o vão (pixels de arte inteiros, dentro do quadro) e as 4 faixas em volta dele
    var c = B.cavalo, vx = Math.max(0, c.cx - c.w / 2), vy = Math.max(0, c.base - c.h);
    var vw = Math.min(W, c.cx + c.w / 2) - vx, vh = Math.min(H, c.base + c.pe) - vy;
    var faixas = [[0, 0, W, vy], [0, vy + vh, W, H - vy - vh], [0, vy, vx, vh], [vx + vw, vy, W - vx - vw, vh]].filter(function (f) { return f[2] > 0 && f[3] > 0; });
    // uma camada de quadro inteiro (W·f × H·f) só no retângulo f = [x, y, w, h] (pixels de arte)
    function parte(img, f) { var e = img.width / W; ctx.drawImage(img, f[0] * e, f[1] * e, f[2] * e, f[3] * e, f[0] * k, f[1] * k, f[2] * k, f[3] * k); }
    var vao = [vx, vy, vw, vh];
    var nx0 = Math.round(((((-30 - t * 1.6) % NUVENS_W) + NUVENS_W) % NUVENS_W) - NUVENS_W), nw = B.nuvens.width / g, nh = B.nuvens.height / g;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    // fora do vão: o céu, as nuvens andando (pixel de arte inteiro) e o fundo
    for (i = 0; i < faixas.length; i++) {
      var f = faixas[i];
      parte(B.ceu, f);
      for (var dx = nx0; dx < W; dx += NUVENS_W) {
        var ax = Math.max(f[0], dx), bx = Math.min(f[0] + f[2], dx + nw), ay = Math.max(f[1], B.nuvY), by = Math.min(f[1] + f[3], B.nuvY + nh);
        if (bx > ax && by > ay) ctx.drawImage(B.nuvens, (ax - dx) * g, (ay - B.nuvY) * g, (bx - ax) * g, (by - ay) * g, ax * k, ay * k, (bx - ax) * k, (by - ay) * k);
      }
      parte(B.fundo, f);
    }
    // no vão: o cavalo, que recebe só LUZ_CAVALO da luz
    if (o.cavalo) {
      ctx.save(); ctx.beginPath(); ctx.rect(vx * k, vy * k, vw * k, vh * k); ctx.clip(); o.cavalo(ctx, t); ctx.restore();
      ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = LUZ_CAVALO * TREMOR[tr];
      parte(B.luz, vao);
    }
    // a luz com o tremor: nas faixas por cima do fundo, no vão atrás do cavalo
    ctx.globalAlpha = TREMOR[tr]; ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < faixas.length; i++) parte(B.luz, faixas[i]);
    ctx.globalCompositeOperation = 'destination-over'; parte(B.luz, vao);
    // atrás de tudo no vão, o fundo
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-over'; parte(B.fundo, vao);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(B.frenteLuz, 0, 0, W * k, H * k);
    if (!parado) {
      var lx = B.bx + 52, ly = B.by + 107;
      // mariposa em volta do lampião
      var an = t * 2.2, mx = Math.round(lx + Math.cos(an) * 12 + Math.sin(an * 2.7) * 3), my = Math.round(ly + Math.sin(an * 1.3) * 9);
      ctx.fillStyle = C.pele2; ctx.fillRect(mx * k, my * k, 2 * k, k); ctx.fillRect((mx + ((Math.floor(t * 9) & 1) ? 1 : 0)) * k, (my - 1) * k, k, k);
      // pó na luz do lampião
      ctx.fillStyle = C.creme;
      for (i = 0; i < 14; i++) {
        if (Math.sin(t * 1.3 + i * 2.1) < -0.2) continue;
        var ph = (hs(i, 1, 60) + t * (0.02 + hs(i, 2, 60) * 0.03)) % 1, px = B.bx + 32 + hs(i, 3, 60) * 50 + Math.sin(t + i) * 4, py = B.by + 92 + ph * 46;
        ctx.fillRect(Math.round(px) * k, Math.round(py) * k, k, k);
      }
    }
    ctx.restore();
  }

  return {
    LUZ_CAVALO: LUZ_CAVALO,
    LUZ_TINTAS: LUZ_TINTAS,
    grade: function (s) { return s % 2 === 0 ? 2 : 1; },
    assa: assa,
    cena: cena,
    guardados: function () { return CACHE.length; }
  };
}));
