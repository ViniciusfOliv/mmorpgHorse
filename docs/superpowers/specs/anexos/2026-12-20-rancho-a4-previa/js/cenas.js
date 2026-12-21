/* Exemplos 2 — monta as cenas (Rancho e baia do Estábulo) a partir de uma receita de técnicas:
   { g: grade do cenário (1 = do jogo, 2 = fina, 0.5 = do cavalo 2×), pint: fundo pintado, luz: luz suave, cont: contorno, vida: 0–2, hora }
   Tudo o que é parado é assado uma vez; por quadro só entram poucas cópias de imagem. */
(function () {
  'use strict';
  var PX = window.PX, C = PX.C, H = PX.hash, IMG = PX.IMG, TI = window.TI, HORSES = window.HORSES;
  var G = 2;
  var PARADO = /parado/.test(location.search) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var HORAS = {
    manha: { rot: 'Manhã', ceu: [C.azul3, C.ceu, C.claro, C.pele2], mul: [1, 0.99, 1.02], add: [8, 4, 10], sat: 0.9, sol: [0.84, 0.2], luz: '#ffe9c4', forca: 0.55, veu: C.pele2 },
    tarde: { rot: 'Tarde', ceu: [C.azul3, C.ceu, C.ceu, C.mar4], mul: null, sol: [0.16, 0.1], luz: '#fff0c0', forca: 0.7, veu: C.ceu },
    ouro: { rot: 'Pôr do sol', ceu: [C.azul1, C.mag1, C.lar1, C.palha], mul: [1.07, 0.9, 0.78], add: [18, 2, -10], sat: 1.05, sol: [0.12, 0.3], luz: '#ffb45a', forca: 1, veu: C.lar1 },
    noite: { rot: 'Noite', ceu: [C.tinta, C.azul0, C.azul0, C.azul1], mul: [0.44, 0.54, 0.86], add: [8, 12, 36], sat: 0.6, sol: [0.8, 0.12], luz: '#aebcff', forca: 0.3, noite: true, veu: C.azul1 }
  };
  function horaDoRelogio() { var h = new Date().getHours(); return h < 5 ? 'noite' : h < 11 ? 'manha' : h < 16 ? 'tarde' : h < 19 ? 'ouro' : 'noite'; }

  /* ---------- utilidades ---------- */
  function borra(cv, f) {
    var w = cv.width, h = cv.height, b = document.createElement('canvas'), bc; b.width = w; b.height = h; b._w = cv._w; b._h = cv._h; b._g = cv._g; bc = b.getContext('2d');
    if ('filter' in bc) { bc.filter = 'blur(' + f + 'px)'; bc.drawImage(cv, 0, 0); bc.filter = 'none'; bc.globalAlpha = 0.45; bc.drawImage(cv, 0, 0); return b; }
    var a = document.createElement('canvas'), ac; a.width = Math.ceil(w / (f * 2)); a.height = Math.ceil(h / (f * 2)); ac = a.getContext('2d'); ac.imageSmoothingQuality = 'high'; ac.drawImage(cv, 0, 0, a.width, a.height);
    bc.imageSmoothingQuality = 'high'; bc.drawImage(a, 0, 0, w, h); return b;
  }
  // camada do jogo (384 px, repete) ou recorte dela, com véu de distância; em pixel vira troca de paleta, em pintura ganha desfoque
  function faixa(g, nome, W, o) {
    var im = IMG[nome], sx = o.sx || 0, sw = o.sw || im.width, cv = TI.tela(o.sw ? sw : W, im.height, g), c = cv.getContext('2d'), x;
    c.imageSmoothingEnabled = false;
    if (o.sw) c.drawImage(im, sx, 0, sw, im.height, 0, 0, sw, im.height);
    else for (x = (((o.dx || 0) % im.width) + im.width) % im.width - im.width; x < W; x += im.width) c.drawImage(im, x, 0);
    if (o.veu) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = TI.rgba(o.veu, o.alfa || 0.3); c.fillRect(0, 0, cv._w, cv._h); c.globalCompositeOperation = 'source-over'; }
    if (o.pint) return borra(cv, o.borra || 1.2);
    return TI.pixeliza(cv, { pont: 0 });
  }
  var CACHE = {};
  function S(chave, w, h, g, fn, o) { var k = chave + '|' + g + '|' + (o && o.cont || '') + '|' + (o && o.esc || 1); if (!CACHE[k]) { var e = o && o.esc || 1; CACHE[k] = TI.spr(Math.ceil(w * e), Math.ceil(h * e), g, function (c) { c.scale(e, e); fn(c); }, o); } return CACHE[k]; }
  function copia(cv) { var b = document.createElement('canvas'); b.width = cv.width; b.height = cv.height; b._w = cv._w; b._h = cv._h; b._g = cv._g; b.getContext('2d', { willReadFrequently: true }).drawImage(cv, 0, 0); return b; }
  function graduado(chave, cv, hora, estr) { if (!hora.mul) return cv; var k = 'h|' + chave + '|' + hora.rot + '|' + estr; if (!CACHE[k]) CACHE[k] = TI.gradua(copia(cv), hora, estr); return CACHE[k]; }
  function tiraCavalo(id, hora, estr) { var im = IMG['h-' + id]; if (!hora.mul) return im; var fk = hora.noite ? 0.6 : 0.4; hora = { rot: hora.rot, mul: hora.mul.map(function (m) { return 1 - (1 - m) * fk; }), add: hora.add.map(function (a) { return a * fk; }), sat: 1 - (1 - (hora.sat == null ? 1 : hora.sat)) * fk }; var k = 'cav|' + id + '|' + hora.rot + '|' + estr; if (!CACHE[k]) { var b = document.createElement('canvas'); b.width = im.width; b.height = im.height; b.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0); CACHE[k] = TI.gradua(b, hora, estr); } return CACHE[k]; }
  function cavalo(c, im, id, cx, by, t, espelha, k, fase) {
    var m = HORSES[id]; if (!m || !im) return; k = k || 1;
    var q = m.seq[Math.floor(((t || 0) + (fase || 0)) * 7) % m.seq.length], dw = m.fw * k, dh = m.fh * k, y = Math.round(by - m.footY * k);
    if (espelha) { c.save(); c.translate(Math.round(cx + m.cxOff * k), y); c.scale(-1, 1); c.drawImage(im, q * m.fw, 0, m.fw, m.fh, 0, 0, dw, dh); c.restore(); }
    else c.drawImage(im, q * m.fw, 0, m.fw, m.fh, Math.round(cx - m.cxOff * k), y, dw, dh);
  }
  var _brilho = {};
  function brilho(cor) { // mancha de luz suave (só nas receitas com luz)
    if (_brilho[cor]) return _brilho[cor];
    var cv = document.createElement('canvas'), c; cv.width = cv.height = 96; c = cv.getContext('2d');
    c.fillStyle = TI.gradR(c, 48, 48, 0, 48, [[0, TI.rgba(cor, 0.9)], [0.25, TI.rgba(cor, 0.45)], [0.6, TI.rgba(cor, 0.12)], [1, TI.rgba(cor, 0)]]); c.fillRect(0, 0, 96, 96);
    return (_brilho[cor] = cv);
  }
  var _halo = {};
  function halo(g, r, cor) { // "luz" em pixel: disco em xadrez de 50% (sem alfa parcial)
    var k = g + '|' + r + '|' + cor; if (_halo[k]) return _halo[k];
    var cv = TI.tela(r * 2, r * 2, g), c = cv.getContext('2d'), n = cv.width, d = c.getImageData(0, 0, n, n), p = d.data, q = TI.rgb(cor);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var dx = (x + 0.5) / g - r, dy = (y + 0.5) / g - r, dd = Math.sqrt(dx * dx + dy * dy) / r; if (dd < 1 && ((dd < 0.55) ? ((x + y) & 1) : ((x & 1) && (y & 1) === ((x >> 1) & 1)))) { var i = (y * n + x) * 4; p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = 255; } }
    c.putImageData(d, 0, 0); return (_halo[k] = cv);
  }
  function sombraSuave(c, cx, y, rx, ry, a) { c.save(); c.translate(cx, y); c.scale(1, ry / rx); c.fillStyle = TI.gradR(c, 0, 0, rx * 0.2, rx, [[0, TI.rgba(C.tinta, a || 0.4)], [0.6, TI.rgba(C.tinta, (a || 0.4) * 0.5)], [1, TI.rgba(C.tinta, 0)]]); c.beginPath(); c.arc(0, 0, rx, 0, 6.3); c.fill(); c.restore(); }
  function ceuCv(W, Hc, g, hora, pint, sem) {
    var cv = TI.tela(W, Hc, pint ? G : g), c = cv.getContext('2d'), k = hora.ceu, i;
    c.fillStyle = pint ? TI.grad(c, 0, 0, 0, Hc, [[0, k[0]], [0.42, k[1]], [0.78, k[2]], [1, k[3]]]) : TI.grad(c, 0, 0, 0, Hc, [[0, k[0]], [0.2, k[0]], [0.27, k[1]], [0.5, k[1]], [0.57, k[2]], [0.78, k[2]], [0.85, k[3]], [1, k[3]]]);
    c.fillRect(0, 0, W, Hc);
    var sx = hora.sol[0] * W, sy = hora.sol[1] * Hc;
    if (pint) { c.fillStyle = TI.gradR(c, sx, sy, 2, Hc * 0.9, [[0, TI.rgba(hora.noite ? '#dfe6ff' : '#fff6d8', 0.95)], [0.06, TI.rgba(hora.luz, 0.7)], [0.3, TI.rgba(hora.luz, 0.22)], [1, TI.rgba(hora.luz, 0)]]); c.fillRect(0, 0, W, Hc); }
    else { TI.elp(c, sx, sy, 9, 9, hora.noite ? C.claro : C.creme); TI.elp(c, sx - 1, sy - 1, 6.5, 6.5, hora.noite ? C.branco : C.branco); if (hora.noite) TI.elp(c, sx + 4, sy - 2, 6.5, 6.5, k[1]); }
    if (hora.noite) for (i = 0; i < 46; i++) TI.ret(c, H(i, 1, sem) * W, H(i, 2, sem) * Hc * 0.8, 1 / (pint ? G : g) * (i % 7 === 0 ? 2 : 1), 1 / (pint ? G : g) * (i % 7 === 0 ? 2 : 1), i % 3 ? C.claro : C.branco);
    if (!pint) TI.pixeliza(cv);
    return cv;
  }
  function nuvensPintadas(hora) { // faixa de 384 × 70 que repete: nuvens esticadas, luz em cima e barriga quente
    var cv = TI.tela(384, 70, G), c = cv.getContext('2d'), i, n, luz = hora.noite ? C.lilas : hora.veu === C.lar1 ? C.pele2 : C.branco, bar = hora.noite ? C.azul1 : hora.veu === C.lar1 ? C.mag2 : C.claro;
    for (n = 0; n < 4; n++) { var cx = 40 + n * 96 + H(n, 1, 5) * 24, cy = 26 + H(n, 2, 5) * 20, s = 0.8 + H(n, 3, 5) * 0.5;
      c.save(); c.translate(cx, cy); c.scale(2.4 * s, s);
      for (i = 0; i < 6; i++) { var x = (i - 2.5) * 5 + H(i, n, 6) * 3, y = -Math.sin((i + 0.5) / 6 * 3.14) * 6 + H(i, n, 7) * 2, r = 7 + H(i, n, 8) * 4;
        c.fillStyle = TI.gradR(c, x, y + r * 0.45, 0, r * 1.15, [[0, TI.rgba(bar, 0.55)], [0.6, TI.rgba(bar, 0.25)], [1, TI.rgba(bar, 0)]]); c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
        c.fillStyle = TI.gradR(c, x - r * 0.1, y - r * 0.25, 0, r * 0.95, [[0, TI.rgba(luz, 0.95)], [0.55, TI.rgba(luz, 0.7)], [1, TI.rgba(luz, 0)]]); c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); }
      c.restore(); }
    return cv;
  }

  /* ================= RANCHO ================= */
  var LR = {
    cel: { W: 270, H: 545, ox: -57, horY: 64, nuvY: 22, f: 204, arq: 166, portao: [92, 1], moinho: [2, 184, 0.95], casinha: [48, 190, 0.9], morro: 168, morroW: 124,
      est: [-7, 304, 0.9], har: [164, 292, 0.88], placa: [108, 306], b1: 252, b2: 330, b3: 440,
      trilha: [[122, 212, 12], [118, 244, 15], [150, 268, 20], [140, 300, 26], [126, 326, 34]], ramal: [[150, 262, 8], [190, 248, 7], [236, 232, 6], [272, 226, 6]],
      cerca: [-8, 280, 374, 24], cocho: [116, 408], cavalos: [['brasa', 60, 414, false], ['w-faisca', 142, 407, false], ['mare', 216, 415, true]],
      treino: [0, 482], npc: [64, 436], bau: [90, 486], correio: [124, 486], loja: [180, 488, 0.95], lojista: [205, 430], frente: 36,
      flores: [[20, 320], [252, 316], [168, 318], [10, 446], [150, 500], [262, 400], [98, 246], [226, 262]], arvores: [[262, 300, 40, 'IPE', 5], [-4, 262, 44, 'FOLHA', 7]], moitas: [[160, 296, 7, 3], [258, 296, 6, 5], [126, 484, 5, 8]],
      aves: [70, 110] },
    pc: { W: 580, H: 400, ox: -20, horY: 52, nuvY: 20, f: 196, arq: 262, portao: [176, 1], moinho: [22, 174, 1], casinha: [84, 182, 0.95], morro: 158, morroW: 190, lagoa: [470, 262, 30, 9],
      est: [22, 290, 1], har: [270, 280, 0.96], placa: [190, 292], b1: 240, b2: 306, b3: 372,
      trilha: [[206, 204, 12], [200, 232, 16], [238, 256, 22], [228, 286, 28], [212, 312, 36]], ramal: [[238, 252, 8], [300, 240, 7], [400, 236, 7], [500, 222, 6], [584, 214, 6]],
      cerca: [128, 452, 346, 24], cocho: [392, 380], cavalos: [['brasa', 184, 386, false], ['w-faisca', 272, 379, false], ['mare', 360, 387, true]],
      treino: [4, 378], npc: [66, 332], bau: [92, 382], correio: [416, 288], loja: [480, 362, 1], lojista: [506, 302], frente: 28,
      flores: [[176, 296], [396, 284], [470, 250], [14, 300], [540, 300], [250, 250], [110, 392], [450, 386]], arvores: [[392, 282, 46, 'IPE', 5], [8, 262, 50, 'FOLHA', 7], [556, 276, 52, 'FOLHA', 9]], moitas: [[384, 282, 7, 3], [164, 290, 6, 5], [448, 290, 6, 8], [566, 364, 8, 2]],
      aves: [150, 300] }
  };
  function chaoRancho(c, L, cfg, hora) {
    var W = L.W, Hh = L.H, f = L.f, u = 1 / c._g, i, x, y;
    function onda(y0, a, s) { var p = [[-2, Hh + 2], [-2, y0]]; for (var xx = 0; xx <= W + 12; xx += 12) p.push([xx - 6, y0 + Math.sin(xx / 31 + s) * a * 1.4 - a, xx, y0 + Math.sin(xx / 31 + s) * a + Math.sin(xx / 13 + s * 2) * a * 0.4]); p.push([W + 2, Hh + 2]); return p; }
    // pista ao fundo
    TI.ret(c, 0, f - 6, W, 18, C.mad3); TI.ret(c, 0, f - 6, W, 1, C.palha);
    for (i = 0; i < W / 3; i++) TI.ret(c, H(i, 1, 9) * W, f - 4 + H(i, 2, 9) * 11, 3, u, i & 1 ? C.palha : C.mad2);
    // pasto em três planos ondulados: o de trás mais frio, o da frente mais claro
    TI.pol(c, onda(f + 9, 1.2, 0.5), C.verde2);
    TI.lin(c, onda(f + 9, 1.2, 0.5).slice(1, -1), C.verde1, 1.6);
    c.fillStyle = TI.grad(c, 0, L.b1 - 6, 0, L.b1 + 26, [[0, C.verde3], [0.5, C.verde3], [1, C.verde3]]); TI.caminho(c, onda(L.b1, 3, 1.4)); c.fill();
    TI.lin(c, onda(L.b1, 3, 1.4).slice(1, -1), C.verde4, 1.2);
    c.fillStyle = TI.grad(c, 0, f + 10, 0, L.b1, [[0, TI.rgba(C.verde1, 0.3)], [0.3, TI.rgba(C.verde1, 0)]]); c.fillRect(0, f + 10, W, L.b1 - f - 10);
    c.fillStyle = TI.grad(c, 0, L.b2 - 22, 0, L.b2, [[0, TI.rgba(C.verde2, 0)], [1, TI.rgba(C.verde2, 0.5)]]); c.fillRect(0, L.b2 - 22, W, 22);
    TI.pol(c, onda(L.b2, 2.4, 3.1), C.verde3); TI.lin(c, onda(L.b2, 2.4, 3.1).slice(1, -1), C.verde4, 1.2);
    c.fillStyle = TI.grad(c, 0, L.b3 - 26, 0, L.b3, [[0, TI.rgba(C.verde2, 0)], [1, TI.rgba(C.verde2, 0.45)]]); c.fillRect(0, L.b3 - 26, W, 26);
    TI.pol(c, onda(L.b3, 2.6, 5.2), C.verde3); TI.lin(c, onda(L.b3, 2.6, 5.2).slice(1, -1), C.verde4, 1.4);
    c.fillStyle = TI.grad(c, 0, Hh - 60, 0, Hh, [[0, TI.rgba(C.verde4, 0)], [1, TI.rgba(C.verde4, 0.6)]]); c.fillRect(0, Hh - 60, W, 60);
    // trilhas: a principal (do portão ao piquete, alargando) e o ramal fino que sobe para longe
    function fita(pts, borda, cor) {
      var esq = [], dir = [], n = 26, k, t;
      for (k = 0; k <= n; k++) { t = k / n * (pts.length - 1); var a = Math.min(pts.length - 2, Math.floor(t)), fr = t - a, p0 = pts[Math.max(0, a - 1)], p1 = pts[a], p2 = pts[a + 1], p3 = pts[Math.min(pts.length - 1, a + 2)], q = [0, 0, 0];
        for (var d = 0; d < 3; d++) q[d] = 0.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * fr + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * fr * fr + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * fr * fr * fr);
        var w = q[2] / 2 + borda + Math.sin(k * 1.7) * 0.8; esq.push([q[0] - w, q[1]]); dir.push([q[0] + w + Math.sin(k * 2.3) * 0.8, q[1]]); }
      TI.pol(c, esq.concat(dir.reverse()), cor);
    }
    fita(L.trilha, 2, C.mad2); fita(L.trilha, 0, C.mad3);
    var fim = L.trilha[L.trilha.length - 1]; TI.elp(c, fim[0], fim[1] + 4, fim[2] * 0.62 + 2, 9, C.mad2); TI.elp(c, fim[0], fim[1] + 3, fim[2] * 0.62, 7.4, C.mad3);
    for (i = 0; i < 60; i++) { var s = L.trilha[i % (L.trilha.length - 1)], e = L.trilha[i % (L.trilha.length - 1) + 1], t = H(i, 3, 4), px = s[0] + (e[0] - s[0]) * t + (H(i, 4, 4) - 0.5) * (s[2] + (e[2] - s[2]) * t) * 0.7, py = s[1] + (e[1] - s[1]) * t; TI.ret(c, px, py, 2 + (i % 3), u, i % 4 ? C.palha : C.mad2); }
    // chão batido: porta do estábulo, treino e cocho
    var ex = L.est[0] + (8 + 46) * L.est[2], ey = L.est[1] - 8 * L.est[2];
    TI.elp(c, ex, ey + 4, 26 * L.est[2], 5, C.mad3); TI.elp(c, ex - 3, ey + 3, 16 * L.est[2], 2.4, C.palha);
    TI.elp(c, L.treino[0] + 52, L.treino[1] - 2, 62, 10, C.mad2); TI.elp(c, L.treino[0] + 52, L.treino[1] - 3, 56, 7.4, C.mad3); TI.elp(c, L.treino[0] + 40, L.treino[1] - 4, 30, 3, C.palha);
    TI.elp(c, L.cocho[0] + 15, L.cocho[1] + 1, 24, 4, C.capim);
    for (i = 0; i < 18; i++) { x = H(i, 12, 6) * W; y = L.b1 + 8 + H(i, 13, 6) * (Hh - L.b1 - 30); c.fillStyle = TI.rgba(i % 3 ? C.verde2 : C.capim, 0.3); c.beginPath(); c.ellipse(x, y, 12 + H(i, 14, 6) * 22, 2.5 + H(i, 15, 6) * 4, 0, 0, 6.3); c.fill(); }
    if (L.lagoa) { var lg = L.lagoa; TI.elp(c, lg[0], lg[1] + 1.5, lg[2] + 3, lg[3] + 2.5, C.verde2); TI.elp(c, lg[0], lg[1], lg[2], lg[3], C.musgo2); TI.elp(c, lg[0] - 2, lg[1] - 0.5, lg[2] * 0.86, lg[3] * 0.74, C.ceu); TI.elp(c, lg[0] + 5, lg[1] + 2, lg[2] * 0.5, lg[3] * 0.3, C.musgo3); TI.ret(c, lg[0] - 12, lg[1] - 3, 9, u, C.branco); TI.ret(c, lg[0] + 6, lg[1] + 3, 12, u, C.ceu);
      for (i = 0; i < 6; i++) { TI.lin(c, [[lg[0] + lg[2] - 4 + i * 2, lg[1] + 3], [lg[0] + lg[2] - 3 + i * 2, lg[1] - 7 - (i % 3) * 2]], C.verde1, 1); if (i % 2) TI.elp(c, lg[0] + lg[2] - 3 + i * 2, lg[1] - 8 - (i % 3) * 2, 0.9, 1.8, C.mad0); } }
    // capim: tufos claros e escuros, mais ralos ao longe
    for (i = 0; i < W * (Hh - f) / 150; i++) {
      x = H(i, 5, 2) * W; y = f + 14 + H(i, 6, 2) * (Hh - f - 14);
      var longe = (y - f) / (Hh - f), r = H(i, 7, 2);
      if (r > 0.35 + longe * 0.65) continue;
      TI.tufo(c, x, y, H(i, 8, 2) < 0.55 ? (y < L.b1 ? C.verde3 : C.verde4) : (y < L.b1 ? C.verde1 : C.verde2), 2 + longe * 2.4);
    }
    for (i = 0; i < 26; i++) { x = H(i, 9, 3) * W; y = L.b1 + H(i, 10, 3) * (Hh - L.b1); TI.ret(c, x, y, 3 + H(i, 11, 3) * 5, u, C.capim); }
    L.flores.forEach(function (q, n) { TI.flores(c, q[0], q[1], n + 3, 6); });
    // sombras de pixel (sem luz suave)
    if (!cfg.luz) {
      TI.elp(c, L.est[0] + 80 * L.est[2], L.est[1] - 5 * L.est[2], 70 * L.est[2], 5, C.verde1); TI.elp(c, L.har[0] + 68 * L.har[2], L.har[1] - 1, 60 * L.har[2], 4.5, C.verde1);
      TI.elp(c, L.loja[0] + 54 * L.loja[2], L.loja[1] - 2, 48 * L.loja[2], 4.5, C.verde1); TI.elp(c, L.treino[0] + 60, L.treino[1] - 2, 50, 3, C.verde1);
    }
    L.arvores.forEach(function (a) { TI.elp(c, a[0] + 6, a[1], a[2] * 0.34, 2.6, C.verde1); }); TI.elp(c, L.placa[0] + 26, L.placa[1], 12, 2.4, C.verde1);
  }
  function longeRancho(c, L, cfg, hora, g) {
    var W = L.W, f = L.f, pint = cfg.pint, i, cv;
    cv = faixa(pint ? G : g, 'cerrado-horizonte', W, { dx: L.ox, veu: hora.veu, alfa: 0.34, pint: pint, borra: 1.6 }); c.drawImage(cv, 0, L.horY, W, 91);
    // campo distante por trás dos troncos
    var campo = TI.tela(W, 50, pint ? G : g), kc = campo.getContext('2d'); kc.fillStyle = TI.grad(kc, 0, 0, 0, 50, [[0, C.musgo3], [0.3, C.musgo2], [0.7, C.musgo2], [1, C.musgo1]]); kc.fillRect(0, 0, W, 50); if (!pint) TI.pixeliza(campo); c.drawImage(campo, 0, f - 50, W, 50);
    cv = faixa(pint ? G : g, 'cerrado-meio', W, { dx: L.ox + 90, veu: hora.veu, alfa: 0.2, pint: pint, borra: 0.9 }); c.drawImage(cv, 0, f - 8 - 112, W, 112);
    // morrinho na frente da mata (curvas), com o moinho e a casinha
    var m = L.morro, mw = L.morroW, p = [[-2, f + 4], [-2, m + 6], [mw * 0.12, m - 5, mw * 0.3, m], [mw * 0.55, m + 6, mw * 0.75, m + 18], [mw * 0.9, f - 6, mw, f + 4]];
    var morro = TI.tela(W, f + 6, pint ? G : g), mc = morro.getContext('2d');
    TI.pol(mc, p, C.musgo1); TI.lin(mc, p.slice(1, -1), C.musgo2, 1.6);
    mc.save(); TI.caminho(mc, p); mc.clip();
    mc.fillStyle = TI.grad(mc, 0, m - 6, 0, f, [[0, TI.rgba(C.musgo2, 0.7)], [0.35, TI.rgba(C.musgo2, 0)], [0.7, TI.rgba(C.verde1, 0)], [1, TI.rgba(C.verde1, 0.7)]]); mc.fillRect(0, 0, W, f + 6);
    for (i = 0; i < 22; i++) TI.elp(mc, H(i, 1, 21) * mw, m + 6 + H(i, 2, 21) * (f - m), 3 + H(i, 3, 21) * 4, 1.6, i & 1 ? C.musgo0 : C.musgo2);
    mc.restore();
    if (pint) morro = borra(morro, 1); else TI.pixeliza(morro);
    c.drawImage(morro, 0, 0, W, f + 6);
  }
  function assaRancho(L, cfg) {
    var W = L.W, Hh = L.H, g = cfg.g, hora = HORAS[cfg.hora] || HORAS.tarde, estr = !cfg.pint, co = cfg.cont, f = L.f, o = { cont: co }, i;
    var R = { W: W, H: Hh, L: L, cfg: cfg, hora: hora };
    R.ceu = ceuCv(W, f + 8, g, hora, cfg.pint, 3);
    R.nuvens = cfg.pint ? nuvensPintadas(hora) : graduado('nuv' + g, faixa(g, 'cerrado-nuvens', 384, {}), hora, true);
    // ---- fundo: tudo que não se mexe, do horizonte aos prédios do meio
    var fundo = TI.tela(W, Hh, g), c = fundo.getContext('2d'); c.imageSmoothingEnabled = false;
    longeRancho(c, L, cfg, hora, g);
    var sMoinho = S('moinho', 36, 64, g, TI.moinhoTorre, { cont: co, esc: L.moinho[2] }), sCasa = S('casinha', 36, 36, g, function (k) { k.translate(0, 4); TI.casinha(k); }, { cont: co, esc: L.casinha[2] });
    TI.poe(c, sCasa, L.casinha[0], L.casinha[1] - 34 * L.casinha[2]); TI.poe(c, sMoinho, L.moinho[0], L.moinho[1] - 62 * L.moinho[2]);
    c.drawImage(IMG['cerrado-arquibancada'], L.arq, f - 104);
    var chao = TI.tela(W, Hh, cfg.pint ? G : g), cc = chao.getContext('2d'); chaoRancho(cc, L, cfg, hora); if (estr) TI.pixeliza(chao);
    c.drawImage(chao, 0, 0, W, Hh);
    // cerca branca da pista e portão
    var sCercaP = S('cercaP' + W, W + 8, 14, g, function (k) { TI.cerca(k, 2, W + 6, 0, 10, [C.branco, C.cinza, null], 11, 3); }, {}); TI.poe(c, sCercaP, -4, f - 15);
    TI.poe(c, S('portao', 60, 52, g, TI.portao, o), L.portao[0], f + 6 - 50);
    // prédios do meio
    L.arvores.forEach(function (a) { TI.poe(c, S('arv' + a[3] + a[4] + a[2], 44, a[2] + 6, g, function (k) { TI.arvore(k, 20, a[2] + 4, a[2], TI[a[3]], a[4]); }, o), a[0] - 20, a[1] - a[2] - 4); });
    TI.poe(c, S('haras', 116, 86, g, TI.haras, { cont: co, esc: L.har[2] }), L.har[0], L.har[1] - 82 * L.har[2]);
    TI.poe(c, S('estabulo', 136, 118, g, TI.estabulo, { cont: co, esc: L.est[2] }), L.est[0], L.est[1] - 114 * L.est[2]);
    TI.poe(c, S('placaT', 40, 52, g, TI.placaTrilha, o), L.placa[0], L.placa[1] - 50);
    L.moitas.forEach(function (m) { TI.poe(c, S('moita' + m[2] + m[3], 20, 16, g, function (k) { TI.moita(k, 10, 14, m[2], TI.FOLHA, m[3], [C.rosa0, C.ouro2, C.branco][m[3] % 3]); }, o), m[0] - 10, m[1] - 14); });
    if (L.correio[1] < L.cerca[2]) TI.poe(c, S('correio', 28, 38, g, TI.correio, o), L.correio[0], L.correio[1] - 36);
    // piquete: cerca viva e cocho
    TI.poe(c, S('cercaQ' + (L.cerca[1] - L.cerca[0]), L.cerca[1] - L.cerca[0] + 8, L.cerca[3] + 10, g, function (k) { TI.cerca(k, 4, L.cerca[1] - L.cerca[0] + 4, 4, L.cerca[3], [C.pele2, C.areiaP, C.branco], 17, 5); }, o), L.cerca[0] - 4, L.cerca[2] - 4);
    TI.poe(c, S('cocho', 30, 14, g, TI.cocho, o), L.cocho[0], L.cocho[1] - 12);
    R.cru = copia(fundo);
    if (hora.mul) { TI.gradua(fundo, hora, estr); acende(fundo, R.cru, zonasRancho(L), hora); }
    if (cfg.luz) { var fc = fundo.getContext('2d'); sombraSuave(fc, L.est[0] + 84 * L.est[2], L.est[1] - 4 * L.est[2], 78 * L.est[2], 10, 0.46); sombraSuave(fc, L.har[0] + 70 * L.har[2], L.har[1], 64 * L.har[2], 9, 0.44); L.arvores.forEach(function (a) { sombraSuave(fc, a[0] + 8, a[1], a[2] * 0.4, 4, 0.3); }); sombraSuave(fc, L.placa[0] + 22, L.placa[1], 12, 3, 0.35); }
    R.fundo = fundo;
    // ---- frente: treino, vendinha, correio (ficam na frente dos cavalos)
    var fr = TI.tela(W, Hh, g), k = fr.getContext('2d'); k.imageSmoothingEnabled = false;
    if (cfg.luz) { sombraSuave(k, L.loja[0] + 48 * L.loja[2], L.loja[1] - 2, 50 * L.loja[2], 7, 0.4); sombraSuave(k, L.npc[0] + 16, L.npc[1] + 47, 10, 2.6, 0.4); }
    TI.poe(k, S('treino', 110, 44, g, TI.treino, o), L.treino[0], L.treino[1] - 40);
    k.drawImage(IMG['npc-sargento-juazeiro'], L.npc[0], L.npc[1]);
    if (L.correio[1] >= L.cerca[2]) TI.poe(k, S('correio', 28, 38, g, TI.correio, o), L.correio[0], L.correio[1] - 36);
    var lw = 92 * L.loja[2], lx = L.loja[0], ly = L.loja[1] - 76 * L.loja[2] - 8;
    TI.poe(k, S('lojaF', 96, 88, g, function (q) { q.translate(2, 10); TI.lojaFundo(q); }, { esc: L.loja[2] }), lx - 2, ly);
    k.drawImage(IMG['npc-dona-capineira'], L.lojista[0], L.lojista[1]);
    TI.poe(k, S('lojaR', 96, 88, g, function (q) { q.translate(2, 10); TI.lojaFrente(q); }, { cont: co, esc: L.loja[2] }), lx - 2, ly);
    var cruF = copia(fr);
    if (hora.mul) { TI.gradua(fr, hora, estr); acende(fr, cruF, [[lx + 12 * L.loja[2], ly + 34 * L.loja[2], 70 * L.loja[2], 24 * L.loja[2]]], hora); }
    R.frente = fr;
    // ---- peças que se mexem
    R.pas = []; for (i = 0; i < 8; i++) R.pas.push(graduado('pas' + i + g + co + L.moinho[2], S('pas' + i, 48, 48, g, (function (a) { return function (q) { TI.moinhoPas(q, a); }; })(i * Math.PI / 16), { cont: co, esc: L.moinho[2] }), hora, estr));
    R.bandeira = [0, 1].map(function (n) { return [C.verm3, C.ouro2].map(function (cor, j) { return graduado('band' + n + j + g + co, S('band' + n + j, 14, 16, g, function (q) { TI.ret(q, 1, 0, 1.4, 16, C.tinta); TI.pol(q, n ? [[2.4, 1], [7, 2.6, 12, 1.4], [11, 5, 12, 7.4], [7, 8.4, 2.4, 7]] : [[2.4, 1], [7, 0, 12, 2.4], [11.4, 5, 12, 8], [7, 6.4, 2.4, 7]], cor); }, o), hora, estr); }); });
    R.bau = graduado('bau' + g + co, S('bau', 24, 24, g, function (q) { TI.bau(q, true); }, o), hora, estr);
    R.cav = L.cavalos.map(function (h) { return tiraCavalo(h[0], hora, estr); });
    R.frenteImg = graduado('frente' + g, faixa(g, 'planalto-frente', 384, {}), hora, estr);
    var e2 = L.est[2], l2 = L.loja[2];
    R.luzes = [[L.est[0] + 27 * e2, L.est[1] - 40 * e2, 30], [L.est[0] + 54 * e2, L.est[1] - 20 * e2, 44], [L.loja[0] + 15 * l2, L.loja[1] - 76 * l2 - 8 + 40 * l2, 28], [L.placa[0] + 31, L.placa[1] - 13, 20], [L.bau[0] + 12, L.bau[1] - 14, 22], [L.har[0] + 58 * L.har[2], L.har[1] - 26 * L.har[2], 34]];
    if (cfg.luz) R.luz = luzRancho(L, hora);
    return R;
  }
  // zonas que ficam acesas quando a hora escurece (porta do estábulo, baias, janela da casinha, lampiões)
  function zonasRancho(L) {
    var e = L.est, h = L.har, z = [[e[0] + (8 + 28) * e[2], e[1] - (114 - 8 - 62) * e[2], 36 * e[2], 46 * e[2]], [e[0] + (8 + 16) * e[2], e[1] - (114 - 8 - 62) * e[2] - 1, 6 * e[2], 9 * e[2]], [L.casinha[0] + 10 * L.casinha[2], L.casinha[1] - 11 * L.casinha[2], 5, 5], [L.placa[0] + 28, L.placa[1] - 16, 6, 8]];
    z.push([h[0] + (6 + 13) * h[2], h[1] - 34 * h[2], 30 * h[2], 17 * h[2]], [h[0] + (6 + 59) * h[2], h[1] - 34 * h[2], 30 * h[2], 17 * h[2]]);
    return z;
  }
  function acende(cv, cru, zonas, hora) { if (!hora.noite && hora.rot !== 'Pôr do sol') return; var c = cv.getContext('2d'), g = cv._g; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); zonas.forEach(function (z) { var x = Math.round(z[0] * g), y = Math.round(z[1] * g), w = Math.round(z[2] * g), h = Math.round(z[3] * g); c.drawImage(cru, x, y, w, h, x, y, w, h); }); c.restore(); }
  function luzRancho(L, hora) {
    var W = L.W, Hh = L.H, a = document.createElement('canvas'), c, v = document.createElement('canvas'), r = document.createElement('canvas');
    a.width = v.width = r.width = W; a.height = v.height = r.height = Hh;
    c = a.getContext('2d'); var sx = hora.sol[0] * W, sy = hora.sol[1] * (L.f + 8);
    c.fillStyle = TI.gradR(c, sx, sy, 4, Hh * 0.9, [[0, TI.rgba(hora.luz, 0.5 * hora.forca)], [0.3, TI.rgba(hora.luz, 0.22 * hora.forca)], [1, TI.rgba(hora.luz, 0)]]); c.fillRect(0, 0, W, Hh);
    c = v.getContext('2d'); c.fillStyle = TI.gradR(c, W / 2, Hh * 0.52, Math.min(W, Hh) * 0.42, Math.max(W, Hh) * 0.74, [[0, TI.rgba(C.tinta, 0)], [0.7, TI.rgba(C.ameixa, hora.noite ? 0.4 : 0.2)], [1, TI.rgba(C.tinta, hora.noite ? 0.62 : 0.4)]]); c.fillRect(0, 0, W, Hh);
    if (hora.rot === 'Pôr do sol') { c.fillStyle = TI.grad(c, 0, 0, 0, Hh, [[0, TI.rgba(C.lar1, 0.1)], [1, TI.rgba(C.mag4, 0.12)]]); c.fillRect(0, 0, W, Hh); }
    c = r.getContext('2d'); var dir = sx < W / 2 ? 1 : -1;
    for (var i = 0; i < 4; i++) { var x0 = sx + dir * (20 + i * W * 0.16), larg = 16 + i * 7, comp = Hh * (0.6 + i * 0.1); c.save(); c.translate(x0, -10); c.rotate(-dir * (0.42 + i * 0.03)); c.fillStyle = TI.grad(c, 0, 0, 0, comp, [[0, TI.rgba(hora.luz, 0.34)], [0.5, TI.rgba(hora.luz, 0.16)], [1, TI.rgba(hora.luz, 0)]]); TI.caminho(c, [[-larg / 2, 0], [larg / 2, 0], [larg * 1.6, comp], [-larg * 1.6, comp]]); c.fill(); c.restore(); }
    return { soma: a, vinheta: v, raios: borra(r, 3) };
  }
  function cenaRancho(cv, L, cfg) {
    var c = cv.getContext('2d'), R = assaRancho(L, cfg), W = L.W, Hh = L.H, f = L.f, g = cfg.g, u = 1 / g, hora = R.hora, vida = cfg.vida, luz = cfg.luz, i;
    cv._R = R;
    function sn(v) { return Math.round(v * g) / g; }
    return function (t) {
      c.setTransform(G, 0, 0, G, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.drawImage(R.ceu, 0, 0, W, f + 8);
      c.imageSmoothingEnabled = !!cfg.pint;
      var dx = (((L.ox - t * 1.6) % 384) + 384) % 384 - 384; for (; dx < W; dx += 384) c.drawImage(R.nuvens, cfg.pint ? dx : Math.round(dx), L.nuvY, 384, cfg.pint ? 70 : 56);
      c.imageSmoothingEnabled = false;
      // pássaros
      if (vida >= 1) for (i = 0; i < 3; i++) { var bx = ((t * (7 + i * 2) + i * 97) % (W + 60)) - 30, by = L.aves[0] - 30 + i * 13 + Math.sin(t * 0.8 + i) * 4, asa = Math.floor(t * 5 + i) & 1; c.fillStyle = hora.noite ? C.lilas : C.roxo1; bx = sn(bx); by = sn(by);
        c.fillRect(bx, by + (asa ? 0 : u * 2), u * 2, u); c.fillRect(bx + u * 2, by + u, u * 2, u); c.fillRect(bx + u * 4, by + (asa ? 0 : u * 2), u * 2, u); }
      c.drawImage(R.fundo, 0, 0, W, Hh);
      if (vida >= 1) {
        // moinho
        var mo = L.moinho, e = mo[2], q = R.pas[Math.floor(t * 3) % 8]; c.drawImage(q, mo[0] + (18 - 24) * e - 2, mo[1] - 62 * e + (20 - 24) * e - 2, q._w, q._h);
        // fumaça da casinha
        var ca = L.casinha, cx = ca[0] + 25 * ca[2], cy = ca[1] - 30 * ca[2];
        for (i = 0; i < 5; i++) { var ph = (t * 0.22 + i / 5) % 1, px = cx + Math.sin(ph * 5 + i * 2) * 2.4 + ph * 9, py = cy - ph * 30, rr = 1.6 + ph * 3.4;
          if (luz || cfg.pint) { c.globalAlpha = 0.7 * (1 - ph); c.fillStyle = hora.noite ? C.lilas : C.claro; c.beginPath(); c.arc(px, py, rr, 0, 6.3); c.fill(); c.globalAlpha = 1; }
          else if (ph < 0.82) { c.fillStyle = ph > 0.55 ? (hora.noite ? C.roxo2 : C.cinza) : (hora.noite ? C.lilas : C.claro); var rs = Math.max(u, sn(rr)); c.fillRect(sn(px - rs), sn(py - rs * 0.6), rs * 2, rs * 1.2); c.fillRect(sn(px - rs * 0.6), sn(py - rs), rs * 1.2, rs * 2); } }
        // bandeiras do portão
        var fq = Math.floor(t * 3) & 1; c.drawImage(R.bandeira[fq][0], L.portao[0] + 6 - 2, f + 6 - 50 - 4 - 2, 18, 20); c.drawImage(R.bandeira[1 - fq][1], L.portao[0] + 50 - 2, f + 6 - 50 - 4 - 2, 18, 20);
      }
      // cavalos do jogador (quadros de descanso do jogo)
      L.cavalos.forEach(function (h, n) {
        if (luz) { c.globalAlpha = 1; sombraSuave(c, h[1] + 7, h[2] - 1, 36, 5.5, 0.46); }
        else { c.fillStyle = hora.noite ? C.mata0 : C.verde1; c.fillRect(h[1] - 24, h[2] - 2, 62, 2); c.fillRect(h[1] - 20, h[2] - 3, 54, 1); c.fillRect(h[1] - 20, h[2], 54, 1); }
        cavalo(c, R.cav[n], h[0], h[1], h[2], PARADO ? 0.5 : t, h[3], 1, n * 3.7);
      });
      c.drawImage(R.frente, 0, 0, W, Hh);
      // baú do treino: tampa aberta e brilho
      c.drawImage(R.bau, L.bau[0] - 2, L.bau[1] - 22 - 2, 28, 28);
      if (vida >= 1) { var st = [[3, -24], [17, -21], [10, -29]][Math.floor(t * 2) % 3], sx = L.bau[0] + st[0], sy = L.bau[1] + st[1]; c.fillStyle = C.creme; c.fillRect(sx, sy - 2, 1, 5); c.fillRect(sx - 2, sy, 5, 1); c.fillStyle = C.branco; c.fillRect(sx, sy, 1, 1); }
      // borboletas
      if (vida >= 2 && !hora.noite) for (i = 0; i < 3; i++) { var fl = L.flores[i * 2 % L.flores.length], ax = sn(fl[0] + Math.sin(t * 0.9 + i * 2) * 14 + Math.sin(t * 2.3 + i) * 4), ay = sn(fl[1] - 12 + Math.cos(t * 1.3 + i) * 7), ab = Math.floor(t * 7 + i) & 1; c.fillStyle = [C.rosa0, C.ouro2, C.branco][i]; c.fillRect(ax - (ab ? u * 2 : u), ay, ab ? u * 2 : u, u * 2); c.fillRect(ax + u, ay, ab ? u * 2 : u, u * 2); c.fillStyle = C.tinta; c.fillRect(ax, ay, u, u * 2); }
      // capim da frente, balançando em fatias
      for (var sl = 0; sl < 4; sl++) { var off = vida >= 2 && !PARADO ? Math.round(Math.sin(t * 1.2 + sl * 0.6) * (3 - sl) * 0.7) : 0, yy = Hh - L.frente + sl * 16; dx = ((L.ox % 384) + 384) % 384 - 384 + off; for (; dx < W; dx += 384) c.drawImage(R.frenteImg, 0, sl * 16 * g, 384 * g, 16 * g, dx, yy, 384, 16); }
      // luz suave: sol, raios, lampiões, vinheta
      if (luz) {
        c.imageSmoothingEnabled = true;
        c.globalCompositeOperation = 'screen'; c.drawImage(R.luz.soma, 0, 0, W, Hh);
        if (!hora.noite) { c.globalAlpha = PARADO ? 0.6 : 0.5 + 0.22 * Math.sin(t * 0.35); c.drawImage(R.luz.raios, 0, 0, W, Hh); }
        c.globalCompositeOperation = 'lighter';
        R.luzes.forEach(function (p, n) { var fl = PARADO ? 1 : 0.86 + 0.1 * Math.sin(t * 7 + n * 3) + 0.05 * Math.sin(t * 17 + n), r = p[2] * (hora.noite ? 1.5 : 1) * fl; c.globalAlpha = (hora.noite ? 0.85 : hora.rot === 'Pôr do sol' ? 0.6 : 0.38) * fl; c.drawImage(brilho('#ffb04a'), p[0] - r, p[1] - r, r * 2, r * 2); });
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(R.luz.vinheta, 0, 0, W, Hh);
        c.imageSmoothingEnabled = false;
      } else if (hora.noite || hora.rot === 'Pôr do sol') {
        R.luzes.forEach(function (p, n) { var hs = halo(g, Math.round(p[2] * (hora.noite ? 0.7 : 0.45) + ((Math.floor(t * 3) + n) & 1)), C.ouro1); c.drawImage(hs, p[0] - hs._w / 2, p[1] - hs._h / 2, hs._w, hs._h); });
      }
      // pólen ao sol / vaga-lumes à noite
      if (vida >= 2) for (i = 0; i < 16; i++) {
        var mx = (H(i, 1, 40) * W + t * (2 + H(i, 2, 40) * 4)) % W, my = f + 20 + H(i, 3, 40) * (Hh - f - 60) + Math.sin(t * 0.7 + i) * 7, on = (Math.sin(t * (hora.noite ? 2.2 : 1.1) + i * 1.9) > (hora.noite ? 0.1 : -0.3));
        if (!on) continue;
        if (luz) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = hora.noite ? 0.9 : 0.55; var bs = hora.noite ? 5 : 3; c.drawImage(brilho(hora.noite ? '#d5e04b' : '#fff3c8'), mx - bs, my - bs, bs * 2, bs * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        c.fillStyle = hora.noite ? C.lima : C.creme; c.fillRect(sn(mx), sn(my), u, u);
      }
    };
  }

  /* ================= BAIA DO ESTÁBULO ================= */
  var LB = {
    cel: { W: 270, H: 316, bx: 0, by: 40, horY: 40, f: 296, mural: [[68, 92], [100, 92], [132, 92]], fardos: [[-10, 262, 30, 20], [14, 264, 24, 16], [-6, 243, 26, 19]], barril: [34, 262, 17, 24], forcado: [4, 258, 62], flor: [218, 260, 30] },
    pc: { W: 580, H: 400, bx: 96, by: 64, horY: 70, f: 322, mural: [[68, 92], [100, 92], [132, 92]], fardos: [[-44, 262, 34, 22], [-14, 264, 28, 18], [-36, 241, 30, 21]], barril: [18, 262, 18, 26], forcado: [-52, 258, 66], flor: [262, 262, 36], anexo: true }
  };
  function assaBaia(L, cfg) {
    var W = L.W, Hh = L.H, g = cfg.g, hora = HORAS[cfg.hora] || HORAS.tarde, estr = !cfg.pint, co = cfg.cont, o = { cont: co }, i;
    var B = { W: W, H: Hh, L: L, hora: hora };
    B.ceu = ceuCv(W, L.f, g, hora, cfg.pint, 8);
    B.nuvens = cfg.pint ? nuvensPintadas(hora) : graduado('nuv' + g, faixa(g, 'cerrado-nuvens', 384, {}), hora, true);
    var fundo = TI.tela(W, Hh, g), c = fundo.getContext('2d'), cv; c.imageSmoothingEnabled = false;
    cv = faixa(cfg.pint ? G : g, 'cerrado-horizonte', W, { dx: -80, veu: hora.veu, alfa: 0.34, pint: cfg.pint, borra: 1.6 }); c.drawImage(cv, 0, L.horY, W, 91);
    cv = faixa(cfg.pint ? G : g, 'cerrado-meio', W, { dx: 40, veu: hora.veu, alfa: 0.14, pint: cfg.pint, borra: 0.9 }); c.drawImage(cv, 0, L.f - 150, W, 112);
    // chão de fora: grama, terra batida na frente da baia
    var chao = TI.tela(W, Hh, cfg.pint ? G : g), cc = chao.getContext('2d'), u = 1 / (cfg.pint ? G : g);
    TI.ret(cc, 0, L.f - 44, W, Hh - L.f + 44, C.verde3); TI.ret(cc, 0, L.f - 44, W, 2, C.verde2);
    cc.fillStyle = TI.grad(cc, 0, L.f - 44, 0, L.f - 20, [[0, TI.rgba(C.verde2, 0.8)], [1, TI.rgba(C.verde2, 0)]]); cc.fillRect(0, L.f - 44, W, 24);
    TI.pol(cc, [[L.bx - 30, Hh + 2], [L.bx - 6, L.f - 2], [L.bx + 60, L.f - 6, L.bx + 136, L.f - 5], [L.bx + 220, L.f - 6, L.bx + 280, L.f - 2], [L.bx + 310, Hh + 2]], C.mad3);
    for (i = 0; i < 70; i++) TI.ret(cc, L.bx - 10 + H(i, 1, 31) * 290, L.f + H(i, 2, 31) * (Hh - L.f), 2 + (i % 4), u, i % 3 ? C.palha : C.mad2);
    for (i = 0; i < W / 3; i++) { var gx = H(i, 3, 32) * W, gy = L.f - 40 + H(i, 4, 32) * (Hh - L.f + 40); if (gx > L.bx - 14 && gx < L.bx + 286 && gy > L.f - 8) continue; TI.tufo(cc, gx, gy, i & 1 ? C.verde4 : C.verde2, 3); }
    if (L.anexo) { TI.flores(cc, 30, L.f + 30, 4, 7); TI.flores(cc, L.bx + 330, L.f + 40, 6, 7); }
    if (estr) TI.pixeliza(chao);
    c.drawImage(chao, 0, 0, W, Hh);
    if (L.anexo) {
      TI.poe(c, S('cercaB', 110, 34, g, function (k) { TI.cerca(k, 4, 106, 4, 24, [C.mad2, C.mad1, C.mad3], 17, 9); }, o), -8, L.f - 30);
      TI.poe(c, S('cercaB2', 220, 34, g, function (k) { TI.cerca(k, 4, 216, 4, 24, [C.mad2, C.mad1, C.mad3], 17, 11); }, o), L.bx + 350, L.f - 30);
      TI.poe(c, S('arvIPE546', 44, 52, g, function (k) { TI.arvore(k, 20, 50, 46, TI.IPE, 5); }, o), 20, L.f - 78);
    }
    // a baia
    var sb = S('baia' + (hora.noite ? 'N' : '') + (L.anexo ? 'A' : ''), 340, 280, g, function (k) {
      k.translate(14, 14);
      if (L.anexo) { // parede de arreios à direita, com um telhadinho
        k.save(); k.translate(258, 118); k.scale(1.5, 1.2); TI.arreios(k); k.restore();
        TI.agua(k, [[250, 104], [306, 104], [316, 124], [250, 124]], [C.roxo2, C.roxo1, C.lilas, C.tinta], 5, 44, 7); TI.ret(k, 250, 123, 66, 1.6, C.roxo1);
      }
      TI.baiaFundo(k, { mural: L.mural, noite: hora.noite }); TI.baiaTeto(k);
    }, { cont: co });
    TI.poe(c, sb, L.bx - 14, L.by - 14);
    // mural: ícones do jogo dentro das molduras (pódio e ligas)
    ['podio-1', 'liga-bronze', 'podio-2'].forEach(function (n, j) { var m = L.mural[j]; c.drawImage(IMG['ic/' + n], L.bx + m[0], L.by + m[1]); });
    B.cru = copia(fundo);
    if (hora.mul) { TI.gradua(fundo, hora, estr); acende(fundo, B.cru, [[L.bx + 26, L.by + 84, 110, 80], [L.bx + 40, L.by + 92, 26, 30]], hora); }
    B.fundo = fundo;
    // frente: porteira, feno, barril, forcado, sela e floreira
    var fr = TI.tela(W, Hh, g), k = fr.getContext('2d'); k.imageSmoothingEnabled = false;
    TI.poe(k, S('porteira', 218, 70, g, function (q) { TI.porteira(q, 216, 68); }, o), L.bx + 28, L.by + 190);
    TI.poe(k, S('sela', 44, 40, g, function (q) { // sela jogada na porteira
      TI.pol(q, [[6, 9], [8, 6.5, 12, 6.5], [32, 6.5], [36, 6.5, 38, 9], [38, 32], [36, 36], [32, 33], [28, 36], [24, 33], [20, 36], [16, 33], [12, 36], [8, 33], [6, 35]], C.verm1);
      [12, 22].forEach(function (yy) { TI.ret(q, 6, yy, 32, 3, C.pele2); TI.ret(q, 6, yy + 3, 32, 1, C.vinho); }); TI.ret(q, 6, 7, 32, 2.4, C.verm2); TI.ret(q, 35.4, 9, 2.6, 24, C.vinho); TI.ret(q, 6, 9, 1.4, 24, C.verm2);
    }, o), L.bx + 170, L.by + 185);
    L.fardos.forEach(function (fd, n) { TI.poe(k, S('fardoB' + fd[2] + fd[3] + n, fd[2] + 4, fd[3] + 6, g, function (q) { TI.fardo(q, 2, fd[3] + 4, fd[2], fd[3], 20 + n); }, o), L.bx + fd[0] - 2, L.by + fd[1] - fd[3] - 4); });
    TI.poe(k, S('forcadoB' + L.forcado[2], 30, L.forcado[2] + 10, g, function (q) { TI.forcado(q, 6, L.forcado[2] + 8, L.forcado[2]); }, o), L.bx + L.forcado[0] - 6, L.by + L.forcado[1] - L.forcado[2] - 8);
    TI.poe(k, S('barrilB' + L.barril[2], L.barril[2] + 4, L.barril[3] + 4, g, function (q) { TI.barril(q, 2, L.barril[3] + 2, L.barril[2], L.barril[3]); }, o), L.bx + L.barril[0] - 2, L.by + L.barril[1] - L.barril[3] - 2);
    TI.poe(k, S('florB' + L.flor[2], L.flor[2] + 4, 22, g, function (q) { q.save(); q.translate(2, 0); q.scale(1.5, 1.5); TI.caixaFlores(q, 0, 13, L.flor[2] / 1.5, 14); q.restore(); }, o), L.bx + L.flor[0] - 2, L.by + L.flor[1] - 19);
    if (hora.mul) TI.gradua(fr, hora, estr);
    if (cfg.luz) { var kk = fr.getContext('2d'); kk.globalCompositeOperation = 'destination-over'; sombraSuave(kk, L.bx + 20, L.by + 262, 46, 5, 0.4); kk.globalCompositeOperation = 'source-over'; }
    B.frente = fr;
    B.cav = tiraCavalo('brasa', hora, estr);
    if (cfg.luz) {
      var a = document.createElement('canvas'), v = document.createElement('canvas'), r = document.createElement('canvas'), x; a.width = v.width = r.width = W; a.height = v.height = r.height = Hh;
      x = v.getContext('2d'); x.fillStyle = TI.gradR(x, L.bx + 136, L.by + 170, Math.min(W, Hh) * 0.4, Math.max(W, Hh) * 0.72, [[0, TI.rgba(C.tinta, 0)], [0.7, TI.rgba(C.ameixa, hora.noite ? 0.45 : 0.24)], [1, TI.rgba(C.tinta, hora.noite ? 0.66 : 0.46)]]); x.fillRect(0, 0, W, Hh);
      x = r.getContext('2d'); x.fillStyle = TI.gradR(x, L.bx + 30, L.by + 30, 10, 300, [[0, TI.rgba(hora.luz, 0.34 * hora.forca)], [0.5, TI.rgba(hora.luz, 0.1 * hora.forca)], [1, TI.rgba(hora.luz, 0)]]); x.fillRect(0, 0, W, Hh);
      B.luz = { vinheta: v, raios: r };
    }
    return B;
  }
  function cenaBaia(cv, L, cfg) {
    var c = cv.getContext('2d'), B = assaBaia(L, cfg), W = L.W, Hh = L.H, g = cfg.g, u = Math.min(1, 1 / g), hora = B.hora, vida = cfg.vida, luz = cfg.luz, i;
    function sn(v) { return Math.round(v * g) / g; }
    var lx = L.bx + 52, ly = L.by + 107;
    return function (t) {
      c.setTransform(G, 0, 0, G, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.drawImage(B.ceu, 0, 0, W, L.f);
      c.imageSmoothingEnabled = !!cfg.pint;
      var dx = (((-30 - t * 1.6) % 384) + 384) % 384 - 384; for (; dx < W; dx += 384) c.drawImage(B.nuvens, cfg.pint ? dx : Math.round(dx), 18, 384, cfg.pint ? 70 : 56);
      c.imageSmoothingEnabled = false;
      c.drawImage(B.fundo, 0, 0, W, Hh);
      // sombra na palha e o cavalo (arte do jogo, 2×)
      if (luz) sombraSuave(c, L.bx + 142, L.by + 252, 74, 9, 0.5);
      else { c.fillStyle = hora.noite ? C.vinho : C.mad3; c.fillRect(L.bx + 80, L.by + 250, 124, 4); c.fillRect(L.bx + 88, L.by + 248, 108, 2); c.fillRect(L.bx + 88, L.by + 254, 108, 2); }
      cavalo(c, B.cav, 'brasa', L.bx + 140, L.by + 254, PARADO ? 0.5 : t, false, 2, 0);
      c.drawImage(B.frente, 0, 0, W, Hh);
      if (luz) {
        c.imageSmoothingEnabled = true;
        c.globalCompositeOperation = 'screen'; c.drawImage(B.luz.raios, 0, 0, W, Hh);
        c.globalCompositeOperation = 'lighter'; var fl = PARADO ? 1 : 0.88 + 0.08 * Math.sin(t * 7) + 0.05 * Math.sin(t * 17), r = (hora.noite ? 150 : 110) * fl; c.globalAlpha = (hora.noite ? 0.9 : 0.5) * fl; c.drawImage(brilho('#ffb04a'), lx - r, ly - r, r * 2, r * 2);
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(B.luz.vinheta, 0, 0, W, Hh);
        c.imageSmoothingEnabled = false;
      } else { var hs = halo(Math.max(1, g), (hora.noite ? 30 : 18) + (Math.floor(t * 3) & 1) * 2, C.ouro1); c.drawImage(hs, lx - hs._w / 2, ly - hs._h / 2, hs._w, hs._h); c.fillStyle = (Math.floor(t * 5) & 1) ? C.creme : C.branco; c.fillRect(lx - 2, ly - 3, 4, 6); }
      // mariposa no lampião e pó na luz da janela
      if (vida >= 1) { var a = t * 2.2, mx = sn(lx + Math.cos(a) * 12 + Math.sin(a * 2.7) * 3), my = sn(ly + Math.sin(a * 1.3) * 9); c.fillStyle = C.pele2; c.fillRect(mx, my, u * 2, u); c.fillRect(mx + ((Math.floor(t * 9) & 1) ? u : -u), my - u, u, u); }
      if (vida >= 2) for (i = 0; i < 14; i++) { var ph = (H(i, 1, 60) + t * (0.02 + H(i, 2, 60) * 0.03)) % 1, px = L.bx + 32 + H(i, 3, 60) * 50 + Math.sin(t + i) * 4, py = L.by + 92 + ph * 46; if (Math.sin(t * 1.3 + i * 2.1) < -0.2) continue;
        if (luz) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; c.drawImage(brilho('#fff3c8'), px - 3, py - 3, 6, 6); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        c.fillStyle = C.creme; c.fillRect(sn(px), sn(py), u, u); }
    };
  }
  // retrato pequeno: o cavalo do jogo espiando por cima da meia-porta
  function retrato(cv, id) {
    var c = cv.getContext('2d'), W = cv.width / G, Hh = cv.height / G, fundo = TI.tela(W, Hh, 1), k = fundo.getContext('2d');
    TI.tabuas(k, 0, 0, W, Hh, [C.vinho, C.ameixa, C.mad1, C.tinta], 8, 3, true); k.fillStyle = TI.gradR(k, W * 0.3, 4, 2, W, [[0, TI.rgba(C.mad2, 0.8)], [1, TI.rgba(C.mad2, 0)]]); k.fillRect(0, 0, W, Hh); TI.pixeliza(fundo);
    var ph = Hh > 40 ? 11 : 8, porta = TI.tela(W, ph, 1), pk = porta.getContext('2d'); TI.tabuas(pk, 0, 0, W, ph, TI.MAD, 7, 5, true); TI.ret(pk, 0, 0, W, 2, C.mad3); TI.ret(pk, 0, ph - 1.4, W, 1.4, C.vinho); TI.pixeliza(porta);
    return function (t) { c.setTransform(G, 0, 0, G, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(fundo, 0, 0, W, Hh); cavalo(c, IMG['h-' + id], id, W - 44, 88, PARADO ? 0.5 : t, false, 1, id.length); c.drawImage(porta, 0, Hh - ph, W, ph); };
  }

  window.CENAS = { G: G, HORAS: HORAS, LR: LR, LB: LB, PARADO: PARADO, cenaRancho: cenaRancho, cenaBaia: cenaBaia, retrato: retrato, horaDoRelogio: horaDoRelogio };
})();
