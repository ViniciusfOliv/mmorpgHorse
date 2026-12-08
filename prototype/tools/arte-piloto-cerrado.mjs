// prototype/tools/arte-piloto-cerrado.mjs — node prototype/tools/arte-piloto-cerrado.mjs [--auras <pasta>]
// O que entrou no jogo do piloto PixelLab no Cerrado (2026-12-08; docs/memoria/decisoes.md): a arquibancada s9102 e as
// tiras das auras de tipo (PixelLab /vfx, "lite"), a partir dos brutos já quantizados do piloto, guardados em
// prototype/assets/arte/raw/piloto-cerrado/ (nenhuma geração nova; sem rede). Só desenho; reprodutível.
//   Arquibancada -> assets/arte/camadas/arquibancada-pixellab-s9102.png (origem do regioes.json; o final do Cerrado sai
//     do `arte-regioes.mjs --finalizar cerrado`). Retoques pedidos nas opiniões:
//       1. base limpa: o mato com flores amarelas sobre o escuro embaixo da arquibancada (parecia lixo) sai: fora da
//          estrutura fica transparente; debaixo do piso, o mato e os vãos viram a sombra fechada (2e222f);
//       2. torcida legível no nublado: as cores das pessoas (não o fundo escuro, a parede nem os pilares) sobem um
//          degrau da rampa, na paleta do Cerrado — no nublado elas caem de volta perto do que eram no sol.
//   Auras (APOSENTADAS em 2026-12-08: o jogo desenha as auras de tipo ao vivo, fx.js drawTypeAura; as tiras não vão mais
//   para o build. Só com --auras <pasta>, para rever o que foi o piloto; os brutos ficam em raw/piloto-cerrado/)
//     -> <pasta>/<fogo|agua|grama>.png + auras.json ({ w, h, n, fps, ax, ay }: quadro, nº de quadros,
//     quadros por segundo e o pé do cavalo na tira, em pixels do efeito). Paleta Resurrect 64, alfa binário. Ajustes:
//       - teto: nada acima de TETO[el] pixels do efeito sobre a linha dos cascos (o jóquei fica bem acima; fx-test);
//         piso: nada mais de PISO px abaixo dela (não cai na raia de baixo);
//       - fogo: rastro 35% mais curto e com a ponta afinada; as bolas soltas (nos cascos) 1 px menores de cada lado e
//         um degrau menos brilhantes; o branco do miolo vira amarelo;
//       - grama: as folhas que subiam até 67 px descem para baixo do teto (a altura proporcional), o cipó fica.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './png.mjs';
import { REGIOES, RESURRECT64, quantizar, conferir, rgbDe } from './arte-paleta.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ARTE = path.join(AQUI, '..', 'assets', 'arte');
const RAW = path.join(ARTE, 'raw', 'piloto-cerrado');
const Luz = createRequire(import.meta.url)('../src/luz.js');
export const TETO = { fogo: 14, agua: 16, grama: 11 };   // px do efeito acima dos cascos (× grão 2 = px da pista)

const hexDe = (p, i) => [p[i], p[i + 1], p[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
const pinta = (p, i, h) => { const c = rgbDe(h); p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255; };
const apaga = (p, i) => { p[i] = p[i + 1] = p[i + 2] = p[i + 3] = 0; };
const copia = (im) => ({ width: im.width, height: im.height, rgba: new Uint8Array(im.rgba) });

// componentes opacos (8 vizinhos) de uma região; devolve listas de índices de pixel
function componentes(im, x0 = 0, x1 = im.width, y0 = 0, y1 = im.height) {
  const W = im.width, p = im.rgba, vis = new Uint8Array(W * im.height), out = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const s = y * W + x;
    if (vis[s] || !p[s * 4 + 3]) continue;
    const comp = [], fila = [s]; vis[s] = 1;
    while (fila.length) {
      const i = fila.pop(), cx = i % W, cy = (i / W) | 0; comp.push(i);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy, j = ny * W + nx;
        if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1 || vis[j] || !p[j * 4 + 3]) continue;
        vis[j] = 1; fila.push(j);
      }
    }
    out.push(comp);
  }
  return out;
}
function semIlhas(im, min) {
  for (const c of componentes(im)) if (c.length < min) for (const i of c) apaga(im.rgba, i * 4);
  return im;
}

// ------------------------------------------------------------------ arquibancada
// um degrau mais claro, na paleta do Cerrado: o degrau da rampa (luz.js); fora da paleta da região, a cor da região mais
// perto dele que seja mais clara que a original
const LAB = (h) => { const L = Luz.claridade('#' + h); return L; };
function labDe(h) {
  const l = (v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
  let [r, g, b] = rgbDe(h).map(l);
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
export function maisClaro(h, paleta = REGIOES.cerrado) {
  const d = Luz.degrau('#' + h, 1).replace('#', '').toLowerCase();
  if (d !== h && paleta.includes(d)) return d;
  const alvo = labDe(d !== h ? d : h), L0 = LAB(h);
  if (d === h) alvo[0] += 12;
  let melhor = h, dm = Infinity;
  for (const c of paleta) {
    if (LAB(c) < L0 + 6) continue;
    const q = labDe(c), dd = (q[0] - alvo[0]) ** 2 + (q[1] - alvo[1]) ** 2 + (q[2] - alvo[2]) ** 2;
    if (dd < dm) { dm = dd; melhor = c; }
  }
  return melhor;
}
// a faixa da torcida na s9102 (372×100): linhas 41..70, entre a escada da esquerda e a ponta direita, sem os 3 pilares
export const TORCIDA = { y: [41, 70], x: [18, 359], pilares: [[126, 132], [236, 243], [294, 302]] };
const FUNDO_TORCIDA = ['2e222f', '3e3546', '6e2727', '4c3e24'];   // o escuro de trás, a parede e os bancos
const MATO = ['676633', 'a2a947', 'f9c22b', 'f79617', 'fbb954', 'e6904e', 'cd683d', 'ffffff', 'fdcbb0', '374e4a', '547e64', '92a984', '1ebc73', '91db69', '239063', '165a4c'];
const BASE_Y = 80;   // da linha 80 para baixo: a parte de baixo da arquibancada (estrutura e o mato da s9102)
export function arquibancada(bruta) {
  const im = copia(bruta), W = im.width, H = im.height, p = im.rgba;
  // 1. base: o mato some. Debaixo do piso da arquibancada (a coluna tem o piso opaco na linha BASE_Y − 1), a sombra
  // fechada (2e222f) no lugar do mato e dos vãos (pelos vãos aparecia o ipê amarelo do meio, atrás); fora dele, transparente
  for (let x = 0; x < W; x++) {
    const sob = p[((BASE_Y - 1) * W + x) * 4 + 3] > 0;
    for (let y = BASE_Y; y < H; y++) {
      const i = (y * W + x) * 4;
      if (!sob) { apaga(p, i); continue; }
      if (!p[i + 3] || MATO.includes(hexDe(p, i))) pinta(p, i, '2e222f');
    }
  }
  // 2. torcida: um degrau mais clara (só as cores das pessoas)
  const [ty0, ty1] = TORCIDA.y, [tx0, tx1] = TORCIDA.x;
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    if (TORCIDA.pilares.some(([a, b]) => x >= a && x <= b)) continue;
    if (x < 40 && y >= 45 + (x - 14)) continue;   // o corrimão da escada da esquerda (diagonal)
    const i = (y * W + x) * 4;
    if (!p[i + 3]) continue;
    const h = hexDe(p, i);
    if (!FUNDO_TORCIDA.includes(h)) pinta(p, i, maisClaro(h));
  }
  return quantizar(semIlhas(im, 12), REGIOES.cerrado);
}

// ------------------------------------------------------------------ auras
const RAMPA_FOGO = ['ffffff', 'fbff86', 'f9c22b', 'f79617', 'fb6b1d', 'ea4f36', '9e4539', '2e222f'];
const CONTORNO = '2e222f';
const umAbaixo = (h) => { const k = RAMPA_FOGO.indexOf(h); return k >= 0 && k < RAMPA_FOGO.length - 2 ? RAMPA_FOGO[k + 1] : h; };
function quadro(tira, meta, q) {
  const { w, h } = meta, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) out.set(tira.rgba.subarray((y * tira.width + q * w) * 4, (y * tira.width + q * w + w) * 4), y * w * 4);
  return { width: w, height: h, rgba: out };
}
// o teto: nada acima de ay − teto; e o piso: nada mais de PISO px abaixo dos cascos (as faíscas e folhas soltas que
// caíam na raia de baixo)
export const PISO = 2;
function corta(im, ay, teto) {
  for (let y = 0; y < im.height; y++) if (y < ay - teto || y > ay + PISO) for (let x = 0; x < im.width; x++) apaga(im.rgba, (y * im.width + x) * 4);
}
function fogoQuadro(im, meta) {
  const W = im.width, p = im.rgba, comps = componentes(im).sort((a, b) => b.length - a.length);
  if (!comps.length) return im;
  const rastro = comps[0], xs = rastro.map((i) => i % W), xmin = Math.min(...xs), xmax = Math.max(...xs);
  // 1. rastro 35% mais curto (da ponta de trás) e ponta afinada: a meia altura cresce 1 px a cada 3 colunas
  const novo = xmin + Math.round((xmax - xmin) * 0.35), AFINA = 10;
  const linhas = rastro.filter((i) => i % W === novo + AFINA).map((i) => (i / W) | 0).sort((a, b) => a - b);
  const yc = linhas.length ? linhas[linhas.length >> 1] : meta.ay - 8;
  for (let i = 0; i < W * im.height; i++) {
    const x = i % W, y = (i / W) | 0;
    if (!p[i * 4 + 3]) continue;
    if (x < novo) { apaga(p, i * 4); continue; }
    if (x < novo + AFINA && Math.abs(y - yc) > Math.floor((x - novo) / 3)) apaga(p, i * 4);
  }
  // a ponta: escura (vermelho fundo) nas 3 primeiras colunas, e o contorno onde o afinamento abriu
  for (let i = 0; i < W * im.height; i++) {
    const x = i % W, y = (i / W) | 0;
    if (!p[i * 4 + 3] || x >= novo + AFINA) continue;
    if (x < novo + 3) { pinta(p, i * 4, '9e4539'); continue; }
    const borda = [[0, -1], [0, 1]].some(([dx, dy]) => { const yy = y + dy; return yy < 0 || yy >= im.height || !p[((yy * W) + x + dx) * 4 + 3]; });
    if (borda) pinta(p, i * 4, CONTORNO);
  }
  // 2. o branco do miolo vira amarelo (menos brilho no todo)
  for (let i = 0; i < W * im.height; i++) if (p[i * 4 + 3] && hexDe(p, i * 4) === 'ffffff') pinta(p, i * 4, 'fbff86');
  // 3. as bolas soltas (componentes de 8+ px fora do rastro): 1 px menores de cada lado e um degrau mais escuras
  for (const c of comps.slice(1)) {
    if (c.length < 8) continue;
    const dentro = new Set(c);
    const borda = c.filter((i) => [1, -1, W, -W].some((d) => !dentro.has(i + d)));
    for (const i of borda) apaga(p, i * 4);
    const resto = c.filter((i) => p[i * 4 + 3]), set2 = new Set(resto);
    for (const i of resto) pinta(p, i * 4, umAbaixo(hexDe(p, i * 4)));
    for (const i of resto) if ([1, -1, W, -W].some((d) => !set2.has(i + d))) pinta(p, i * 4, CONTORNO);
  }
  return semIlhasMin(im);
}
function semIlhasMin(im) { return im; }
function gramaQuadro(im, meta, teto) {
  const W = im.width, p = im.rgba, ay = meta.ay, comps = componentes(im);
  const chao = ay - 6;   // o cipó: os componentes que chegam até 6 px acima dos cascos
  const folhas = comps.filter((c) => Math.max(...c.map((i) => (i / W) | 0)) < chao);
  const novas = [];
  for (const c of folhas) {
    const ys = c.map((i) => (i / W) | 0), topo = Math.min(...ys), alt = Math.max(...ys) - topo + 1, ht = ay - topo;
    if (ht <= teto) continue;
    // a altura do topo, de [teto, ay] para [alt + 4, teto] (proporcional): as folhas giram baixo, atrás das patas
    const novoHt = Math.round(alt + 4 + (ht - teto) / Math.max(1, ay - teto) * (teto - alt - 4)), dy = ht - novoHt;
    novas.push(c.map((i) => [i + dy * W, hexDe(p, i * 4)]));
    for (const i of c) apaga(p, i * 4);
  }
  for (const nf of novas) for (const [i, h] of nf) if (i >= 0 && i < W * im.height) pinta(p, i * 4, h);
  return im;
}
// recorte comum a todos os quadros (a caixa dos opacos) e a tira final
function montaTira(quadros, meta) {
  let x0 = meta.w, x1 = -1, y0 = meta.h, y1 = -1;
  for (const q of quadros) for (let y = 0; y < q.height; y++) for (let x = 0; x < q.width; x++) if (q.rgba[(y * q.width + x) * 4 + 3]) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, n = quadros.length, rgba = new Uint8Array(w * n * h * 4);
  quadros.forEach((q, k) => { for (let y = 0; y < h; y++) rgba.set(q.rgba.subarray(((y0 + y) * q.width + x0) * 4, ((y0 + y) * q.width + x0 + w) * 4), (y * w * n + k * w) * 4); });
  return { img: { width: w * n, height: h, rgba }, meta: { w, h, n, fps: meta.fps, ax: meta.ax - x0, ay: meta.ay - y0 } };
}
export function aura(el, tira, meta) {
  const qs = [];
  for (let q = 0; q < meta.n; q++) {
    let im = quadro(quantizar(tira, RESURRECT64), meta, q);
    if (el === 'grama') im = gramaQuadro(im, meta, TETO[el]);
    corta(im, meta.ay, TETO[el]);
    if (el === 'fogo') im = fogoQuadro(im, meta);
    qs.push(im);
  }
  const r = montaTira(qs, meta);
  r.img = quantizar(r.img, RESURRECT64);
  return r;
}

async function main() {
  const a = process.argv.slice(2);
  const arq = arquibancada(decodePng(fs.readFileSync(path.join(RAW, 'arquibancada-s9102.png'))));
  const dArq = path.join(ARTE, 'camadas', 'arquibancada-pixellab-s9102.png');
  fs.writeFileSync(dArq, encodePng(arq));
  const c = conferir(arq, REGIOES.cerrado);
  console.log(`  arquibancada ${arq.width}×${arq.height}: fora ${c.fora}, alfa ${c.alfa} -> ${path.relative(ARTE, dArq)}`);
  const iA = a.indexOf('--auras'), dir = iA >= 0 ? a[iA + 1] : null;
  if (!dir) return;
  const metas = JSON.parse(fs.readFileSync(path.join(RAW, 'auras.json'), 'utf8')), saida = {};
  fs.mkdirSync(dir, { recursive: true });
  for (const el of ['fogo', 'agua', 'grama']) {
    const r = aura(el, decodePng(fs.readFileSync(path.join(RAW, `aura-${el}.png`))), metas[el]);
    fs.writeFileSync(path.join(dir, el + '.png'), encodePng(r.img));
    saida[el] = r.meta;
    const k = conferir(r.img, RESURRECT64);
    console.log(`  aura ${el}: ${r.meta.w}×${r.meta.h} × ${r.meta.n} quadros, ${r.meta.fps} q/s, pé (${r.meta.ax}, ${r.meta.ay}); fora ${k.fora}, alfa ${k.alfa}`);
  }
  fs.writeFileSync(path.join(dir, 'auras.json'), JSON.stringify({ _doc: 'Tiras das auras de tipo (piloto PixelLab no Cerrado, 2026-12-08; tools/arte-piloto-cerrado.mjs). w × h = um quadro; n quadros lado a lado; fps; (ax, ay) = o pé do cavalo na tira (o meio entre garupa e focinho, na linha dos cascos), em pixels do efeito (× RaceFx.GRAO na pista). teto = px do efeito acima dos cascos.', teto: TETO, ...saida }, null, 1) + '\n');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
