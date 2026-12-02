// prototype/tools/retoque-estabulo.js — o retoque por código da cena do Estábulo (arte mais rica, caminho 1, aprovado pelo
// Vinicius em 2026-12-01; guia de arte §3a). RODA SÓ NO BUILD (arte-embutida.mjs, cenaRetocada): o jogo recebe a cena já
// retocada, e este arquivo não vai no jogo. O PNG final em assets/ fica como veio; o retoque é reprodutível e sai tirando
// a entrada "retoque" do manifesto (prototype/assets/arte/animacao.json, "telas/estabulo").
//
// O que faz, na cena de 256 × 160: veio nas tábuas (riscos de 1 degrau, no sentido da tábua), fios de palha em mais tons,
// a luz de cada lampião na madeira em volta (halo de borda pontilhada, mais comprido para baixo) e, na palha, fios acesos
// embaixo de cada lampião e uma sombra rala a meio caminho entre dois deles. Só troca cor por cor que a cena já tem.
//
// MÁSCARA POR MATERIAL. Só muda o pixel que é madeira (antes do chão) ou palha (no chão) PELA COR, e:
//   • fora das caixas "retoque.fora" do manifesto (a sela, o balde, o arreio, as placas e o saco pendurados nos postes, a
//     trepadeira, os fardos de feno) e da caixa da poeira dourada (1 px de folga): ali nada muda;
//   • dentro das caixas dos lampiões (1 px de folga) a madeira recebe SÓ a luz (sem veio), para o halo não ter um buraco
//     em volta da chama, e nunca muda quem a animação faz tremular: o ciclo de cor do lampião só mexe nas cores da rampa
//     dele do índice 2 para cima (ambiente.js, CENAS.estabulo: "d >= 2"), então nenhum pixel dessas cores é tocado e
//     nenhum pixel vira uma delas — o conjunto dos pixels que tremulam é o mesmo de antes do retoque.
//
// retocaEstabulo(px, W, H, M): px = RGBA (Uint8Array ou Uint8ClampedArray) de W × H, alterado no lugar; M = a entrada
// "telas/estabulo" do manifesto. Devolve quantos pixels mudaram (0 sem a entrada de retoque ou com outro tamanho).
'use strict';

var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var MADEIRA = ['9e4539', '6e2727', 'b33831', 'cd683d', '7a3045'], PALHA = ['fbb954', 'e6904e', 'f79617'];
// a luz do lampião na madeira: 1 degrau acima, sempre dentro das cores da própria madeira da cena (o degrau da rampa de
// cada cor levaria o vinho e o roxo para vermelhos e lilases que a cena não tem)
var SOBE = [['45293f', '6e2727'], ['6e2727', '9e4539'], ['7a3045', '9e4539'], ['9e4539', 'cd683d'], ['b33831', 'cd683d'], ['cd683d', 'e6904e'], ['e6904e', 'fbb954']];
function num(h) { return parseInt(h.replace('#', ''), 16); }
// o mesmo hash do motor (ambiente.js), copiado para este arquivo não depender dele
function hash(x, y) { var h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

function retocaEstabulo(px, W, H, M) {
  var R = M && M.retoque;
  if (!R || W !== 256 || H !== 160 || px.length !== W * H * 4) return 0;
  var n = W * H, cor = new Int32Array(n), cls = new Uint8Array(n), zona = new Uint8Array(n), i, x, y, k;   // zona: 1 = nada muda, 2 = caixa de lampião
  var mad = {}, pal = {};
  MADEIRA.forEach(function (h) { mad[num(h)] = true; }); PALHA.forEach(function (h) { pal[num(h)] = true; });
  for (i = 0; i < n; i++) { cor[i] = (px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]; cls[i] = mad[cor[i]] ? 1 : pal[cor[i]] ? 2 : 0; }
  function marca(b, f, z) { for (var yy = Math.max(0, b[1] - f); yy < Math.min(H, b[3] + f); yy++) for (var xx = Math.max(0, b[0] - f); xx < Math.min(W, b[2] + f); xx++) if (zona[yy * W + xx] !== 1) zona[yy * W + xx] = z; }
  (((M.lampioes || {}).caixas) || []).forEach(function (b) { marca(b, 1, 2); });
  (R.fora || []).forEach(function (b) { marca(b, 0, 1); });
  if (M.brilho && M.brilho.caixa) marca(M.brilho.caixa, 1, 1);
  // as cores que tremulam no lampião (a rampa dele do índice 2 para cima): intocáveis, e ninguém vira uma delas ali dentro
  var treme = {};
  (((M.lampioes || {}).rampa) || []).forEach(function (h, q) { if (q >= 2) treme[num(h)] = true; });
  var C = { m9: num('9e4539'), m6: num('6e2727'), mb: num('b33831'), mc: num('cd683d'), m7: num('7a3045'), m4: num('45293f'),
    pf: num('fbb954'), pe: num('e6904e'), p7: num('f79617'), p9: num('f9c22b'), pl: num('fbff86') };
  var sobe = {};
  SOBE.forEach(function (p) { sobe[num(p[0])] = num(p[1]); });
  function eMad(xx, yy) { return xx >= 0 && yy >= 0 && xx < W && yy < H && cls[yy * W + xx] === 1; }
  var CHAO = R.chao, LZS = R.luzes || [], mud = 0;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
    i = y * W + x;
    if (zona[i] === 1 || !cls[i]) continue;
    var h = cor[i], o = h, by = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16, l, dx, dy, dist;
    if (cls[i] === 1 && y < CHAO) {
      if (zona[i] !== 2) {
        // o sentido da tábua: mais madeira seguida para os lados do que para cima e para baixo = deitada
        var eh = 0, ev = 0;
        for (k = 1; k <= 10 && eMad(x - k, y); k++) eh++;
        for (k = 1; k <= 10 && eMad(x + k, y); k++) eh++;
        for (k = 1; k <= 10 && eMad(x, y - k); k++) ev++;
        for (k = 1; k <= 10 && eMad(x, y + k); k++) ev++;
        var deit = eh > ev + 4, a = deit ? y : x, b = deit ? x : y;
        var f = hash(a, 11), fase = (b + Math.floor(f * 23)) % 19, r = hash(a * 3 + 1, Math.floor((b + f * 23) / 19));
        if (h === C.m9) { if (r < 0.13 && fase < 13) o = C.m6; else if (r > 0.93 && fase < 9) o = C.mc; else if (r > 0.86 && fase < 11) o = C.mb; }
        else if (h === C.m6) { if (r < 0.1 && fase < 11) o = C.m4; else if (r > 0.9 && fase < 9) o = C.m7; }
        else if (h === C.mc) { if (r < 0.14 && fase < 9) o = C.m9; else if (r > 0.93 && fase < 6) o = C.pe; }
      }
      // a luz do lampião: cheia até 12 px, some em pontilhado até 17 (para baixo vale o dobro: a luz desce pelo poste)
      var luz = 0;
      for (l = 0; l < LZS.length; l++) { dx = x - LZS[l][0]; dy = y - LZS[l][1]; dy = dy > 0 ? dy * 0.5 : dy * 1.3; dist = Math.sqrt(dx * dx + dy * dy); luz = Math.max(luz, (17 - dist) / 5); }
      if (luz > by && sobe[o] != null && !(zona[i] === 2 && (treme[h] || treme[sobe[o]]))) o = sobe[o];
    } else if (cls[i] === 2 && y >= CHAO - 6 && zona[i] !== 2) {
      // fios de palha: riscos de 3 px na diagonal (o sentido muda de célula para célula), claros e escuros
      var cx = Math.floor((x + (y % 3)) / 4), cy = Math.floor(y / 3), rr = hash(cx + 50, cy + 9), dg = (((hash(cx >> 1, cy + 77) < 0.5 ? x - y : x + y) % 4) + 4) % 4;
      if (h === C.pf) { if (rr < 0.16 && dg === (cx & 3)) o = C.p9; else if (rr > 0.86 && dg === ((cx + 2) & 3)) o = C.pl; else if (rr > 0.6 && rr < 0.66 && dg === 1) o = C.pe; }
      else if (h === C.pe) { if (rr < 0.2 && dg === (cx & 3)) o = C.mc; else if (rr > 0.85 && dg === 2) o = C.p7; }
      else if (h === C.p7) { if (rr > 0.7 && dg === 1) o = C.p9; }
      if (y >= CHAO) {
        var perto = 1e9, lado = 1e9;
        for (l = 0; l < LZS.length; l++) { dx = x - LZS[l][0]; dy = (y - (CHAO + 10)) * 2.2; perto = Math.min(perto, Math.sqrt(dx * dx + dy * dy)); lado = Math.min(lado, Math.abs(dx)); }
        if (perto < 20 && o === C.pf && hash(x + 7, y + 3) < 0.07 * (1 - perto / 20) + 0.02) o = C.pl;   // fios acesos sob o lampião
        // a sombra entre duas luzes: só na faixa a meio caminho (a mais de 22 px de cada lampião, para os lados), rala
        // (no máximo 1 pixel em 4) e só da palha clara para o tom seguinte — nunca metade do chão
        else if (Math.min(0.25, (lado - 22) / 8 * 0.25) > by && (o === C.pf || o === C.p9)) o = C.pe;
      }
    }
    if (o !== h) { px[i * 4] = o >> 16; px[i * 4 + 1] = (o >> 8) & 255; px[i * 4 + 2] = o & 255; mud++; }
  }
  return mud;
}

module.exports = { retocaEstabulo: retocaEstabulo };
