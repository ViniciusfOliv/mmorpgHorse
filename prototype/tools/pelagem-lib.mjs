// prototype/tools/pelagem-lib.mjs — a parte da pelagem híbrida que NÃO depende da pelagem do cavalo e por isso é
// calculada uma vez, no build (tools/pelagem-dados.mjs), e vai pronta para o jogo: de que perna é cada pixel da parte de
// baixo das pernas e cada casco. Módulo puro (sem rede, sem Math.random); o mapa do corpo é o do jogo (src/marcas.js).
//
//   rotulosQuadro(idx, w, h, J, J0) → { rot, pernaPx, cascos, visivel, ajuste, C }
//     rot  Uint8Array w·h: 0 nada · 1–4 = perna + 1 nos pixels da zona dos calçados (pelagem ou massa de contorno da
//          parte de baixo da perna) · 5–8 = casco da perna − 5 · 9 focinho (o papel 6 perto da cabeça)
//   aplicarCorrecoes(rot, w, lista) — a tabela de correção manual: [{ ret: [x0, y0, x1, y1], de, para }] troca, dentro
//     do retângulo (cantos inclusive), a perna `de` (0–3; sem `de`, qualquer uma) pela perna `para`, nos pixels de perna
//     e de casco; `para: null` tira o rótulo (o pixel deixa de ser perna: nem calçado nem casco).
//   rle(rot) / as juntas e os rótulos no formato compacto do pelagem.json (Marcas.rotulosDe e Marcas.juntasDe leem).
//
// A perna de cada pixel (profundidade do esqueleto + desenho do molde):
//   zona    = pixels do cavalo cujo osso mais perto é perna ou canela, da linha TAU_ZONA para baixo;
//   peça    = componente 4-conexa de (pelagem ∪ massa de contorno) na zona: o contorno de 1 px que o molde desenha entre
//             duas pernas separa as peças;
//   0 par   = a perna de LONGE de um par (traseiras, dianteiras) só existe no desenho se o par tem DOIS cascos desenhados;
//             com um casco só, o que se vê é a de perto (ela é desenhada por cima);
//   1 semente = pixel que é de uma perna SEM DÚVIDA: a até R_SEMENTE do osso dela (joelho → jarrete → casco, AJUSTADO ao
//             desenho) e pelo menos MARGEM mais longe do osso da outra perna do par;
//   2 cresce = as sementes crescem DENTRO da peça (sem atravessar contorno): cada pixel fica com a perna da semente mais
//             perto pelo caminho;
//   3 sem semente = peça sem nenhuma semente: a perna do osso mais perto por maioria da peça (empate: a de perto);
//   4 resto = pedaços de menos de MIN_PEDACO px passam para a perna vizinha (nada de pixel solto de outro tom).
// Ossos ajustados: o esqueleto pedido e o desenho diferem em 2 a 5 px na canela; cada perna (do ponto TAU_ZONA para
// baixo) é deslocada inteira em até ±AJUSTE px para onde mais pixels desenhados ficam a até R_COBRE do osso (cada px de
// deslocamento custa CUSTO_AJUSTE pixels). A de perto ajusta primeiro; a de longe só conta o que a de perto não cobriu.
import { createRequire } from 'node:module'

const Marcas = createRequire(import.meta.url)('../src/marcas.js')
export const { PERNAS, PARTE, JUNTAS } = Marcas
export const TAU_ZONA = 1.6, R_SEMENTE = 0.065, MARGEM = 0.065, MIN_PEDACO = 5   // (frações do tronco; no padrão, 2 px)
export const AJUSTE = 3, R_COBRE = 0.055, R_PERTO = 0.075, CUSTO_AJUSTE = 2

const pelo = (v) => v === 2 || v === 3
const cavalo = (v) => v === 1 || v === 2 || v === 3 || v === 6
function dSeg(px, py, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1e-9
  let t = ((px - a[0]) * vx + (py - a[1]) * vy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t
  return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy)
}
/** Componentes 4-conexas de uma máscara: lista de listas de índices. */
export function componentes(m, w, h) {
  const n = w * h, rot = new Int32Array(n).fill(-1), lista = []
  for (let i = 0; i < n; i++) {
    if (!m[i] || rot[i] >= 0) continue
    const px = [], pilha = [i]; rot[i] = lista.length
    while (pilha.length) {
      const j = pilha.pop(), x = j % w; px.push(j)
      if (x > 0 && m[j - 1] && rot[j - 1] < 0) { rot[j - 1] = lista.length; pilha.push(j - 1) }
      if (x < w - 1 && m[j + 1] && rot[j + 1] < 0) { rot[j + 1] = lista.length; pilha.push(j + 1) }
      if (j >= w && m[j - w] && rot[j - w] < 0) { rot[j - w] = lista.length; pilha.push(j - w) }
      if (j < n - w && m[j + w] && rot[j + w] < 0) { rot[j + w] = lista.length; pilha.push(j + w) }
    }
    lista.push(px)
  }
  return lista
}
/** Cascos: os grupos 8-conexos do papel 6; focinho = o grupo perto das juntas da cabeça. */
export function gruposCascos(idx, w, h, J) {
  const n = w * h, rot = new Int16Array(n).fill(-1), lista = [], L = Marcas.troncoDe(J).L, rc = 0.3 * L
  for (let i = 0; i < n; i++) {
    if (idx[i] !== 6 || rot[i] >= 0) continue
    const g = { px: [], cx: 0, cy: 0, perna: -1 }, pilha = [i]; rot[i] = lista.length
    while (pilha.length) {
      const j = pilha.pop(), x = j % w, y = (j / w) | 0; g.px.push(j); g.cx += x + 0.5; g.cy += y + 0.5
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy, k = yy * w + xx
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && idx[k] === 6 && rot[k] < 0) { rot[k] = lista.length; pilha.push(k) }
      }
    }
    g.cx /= g.px.length; g.cy /= g.px.length
    g.focinho = Math.hypot(g.cx - J.muzzle[0], g.cy - J.muzzle[1]) < rc || Math.hypot(g.cx - J.head[0], g.cy - J.head[1]) < rc
    lista.push(g)
  }
  return lista
}
// A quartela do molde é uma MASSA de contorno (as pontas pretas do castanho): abertura morfológica dentro da zona.
function massaDeContorno(idx, w, h, zona) {
  const n = w * h, nuc = new Uint8Array(n), out = new Uint8Array(n)
  const todos = (i, f) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !f(idx[i + dy * w + dx], i + dy * w + dx)) return false; return true }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (idx[i] === 1 && zona[i] && todos(i, (v) => v === 1 || v === 6)) nuc[i] = 1 }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (idx[i] !== 1 || !zona[i]) continue
    if (!todos(i, (v) => v !== 0)) continue
    if (nuc[i] || !todos(i, (v, j) => !nuc[j])) out[i] = 1
  }
  const br = (j) => out[j] || (zona[j] && pelo(idx[j])), cisco = []
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (idx[i] !== 1 || !zona[i] || out[i] || !todos(i, (v) => v !== 0)) continue
    if (br(i - 1) + br(i + 1) + br(i - w) + br(i + w) >= 3) cisco.push(i)
  }
  for (const i of cisco) out[i] = 1
  return out
}
function ajustaOssos(J, des, w, h, L) {
  const pts = []; for (let i = 0; i < w * h; i++) if (des[i]) pts.push([i % w + 0.5, ((i / w) | 0) + 0.5, i])
  const linhaDe = (P, dx, dy) => { const k = J[P.j[1]], a = J[P.j[2]], c = J[P.j[3]], f = TAU_ZONA - 1; return [[k[0] + (a[0] - k[0]) * f + dx, k[1] + (a[1] - k[1]) * f + dy], [a[0] + dx, a[1] + dy], [c[0] + dx, c[1] + dy]] }
  const dist = (l, x, y) => Math.min(dSeg(x, y, l[0], l[1]), dSeg(x, y, l[1], l[2]))
  const out = [null, null, null, null], tomado = new Uint8Array(w * h)
  for (const P of PERNAS) {   // as de perto (0, 1) antes das de longe (2, 3)
    let best = null, bs = -Infinity
    for (let dy = -AJUSTE; dy <= AJUSTE; dy++) for (let dx = -AJUSTE; dx <= AJUSTE; dx++) {
      const l = linhaDe(P, dx, dy); let c = 0
      for (const q of pts) if (!(P.longe && tomado[q[2]]) && dist(l, q[0], q[1]) <= R_COBRE * L) c++
      const sc = c - CUSTO_AJUSTE * Math.hypot(dx, dy)
      if (sc > bs + 1e-9) { bs = sc; best = { l, dx, dy, cobre: c } }
    }
    out[P.id] = best
    if (!P.longe) for (const q of pts) if (dist(best.l, q[0], q[1]) <= R_PERTO * L) tomado[q[2]] = 1
  }
  return out
}

export function rotulosQuadro(idx, w, h, J, J0) {
  const n = w * h, mask = new Uint8Array(n)
  for (let i = 0; i < n; i++) mask[i] = cavalo(idx[i]) ? 1 : 0
  const C = Marcas.mapaCorpo(mask, w, h, J, J0, true), L = C.T.L, zona = new Uint8Array(n)
  for (let i = 0; i < n; i++) if (C.perna[i] >= 0 && (C.parte[i] === PARTE.perna || C.parte[i] === PARTE.canela) && C.tau[i] >= TAU_ZONA) zona[i] = 1
  const massa = massaDeContorno(idx, w, h, zona), m = new Uint8Array(n)
  for (let i = 0; i < n; i++) if (zona[i] && (pelo(idx[i]) || massa[i])) m[i] = 1
  // ---- cascos: cada grupo do papel 6 fora da cabeça casa 1 a 1 com a junta de casco mais perto
  const K = gruposCascos(idx, w, h, J), livres = K.filter((g) => !g.focinho), pares = []
  for (const g of livres) for (const P of PERNAS) { const q = J[P.j[3]]; pares.push([Math.hypot(q[0] - g.cx, q[1] - g.cy), g, P.id]) }
  pares.sort((a, b) => a[0] - b[0])
  const usada = new Set()
  for (const [, g, pn] of pares) if (g.perna < 0 && !usada.has(pn)) { g.perna = pn; usada.add(pn) }
  for (const [, g, pn] of pares) if (g.perna < 0) g.perna = pn
  // ---- 0: pares com dois cascos
  const nCascos = [0, 0]
  for (const g of livres) { let bp = 0, bd = Infinity; for (const P of PERNAS) { const q = J[P.j[3]], dd = Math.hypot(q[0] - g.cx, q[1] - g.cy); if (dd < bd) { bd = dd; bp = P.frente } } g.par = bp; nCascos[bp]++ }
  const visivel = [nCascos[0] >= 2, nCascos[1] >= 2]
  // ---- 1: sementes (com os ossos ajustados ao desenho)
  const des = new Uint8Array(m); for (const g of livres) for (const j of g.px) des[j] = 1
  const A = ajustaOssos(J, des, w, h, L)
  const pernaPx = new Int8Array(n).fill(-1), bruto = new Int8Array(n).fill(-1), d = [0, 0, 0, 0], fila = []
  for (let i = 0; i < n; i++) {
    if (!m[i]) continue
    const x = i % w + 0.5, y = ((i / w) | 0) + 0.5
    for (const P of PERNAS) { const l = A[P.id].l; d[P.id] = Math.min(dSeg(x, y, l[0], l[1]), dSeg(x, y, l[1], l[2])) }
    const par = Math.min(d[0], d[2]) <= Math.min(d[1], d[3]) ? 0 : 1, pe = par, lo = par + 2   // 0/2 traseiras, 1/3 dianteiras
    if (!visivel[par]) { bruto[i] = pe; pernaPx[i] = pe; fila.push(i); continue }
    bruto[i] = d[lo] < d[pe] ? lo : pe
    if (d[pe] <= R_SEMENTE * L && d[lo] - d[pe] >= MARGEM * L) { pernaPx[i] = pe; fila.push(i) }
    else if (d[lo] <= R_SEMENTE * L && d[pe] - d[lo] >= MARGEM * L) { pernaPx[i] = lo; fila.push(i) }
  }
  // ---- 2: crescem dentro da peça (largura primeiro, 4 vizinhos)
  for (let k = 0; k < fila.length; k++) {
    const i = fila[k], x = i % w, p = pernaPx[i]
    if (x > 0 && m[i - 1] && pernaPx[i - 1] < 0) { pernaPx[i - 1] = p; fila.push(i - 1) }
    if (x < w - 1 && m[i + 1] && pernaPx[i + 1] < 0) { pernaPx[i + 1] = p; fila.push(i + 1) }
    if (i >= w && m[i - w] && pernaPx[i - w] < 0) { pernaPx[i - w] = p; fila.push(i - w) }
    if (i < n - w && m[i + w] && pernaPx[i + w] < 0) { pernaPx[i + w] = p; fila.push(i + w) }
  }
  // ---- 3: peças sem semente
  const pecas = []
  for (const px of componentes(m, w, h)) {
    const cont = [0, 0, 0, 0], sem = pernaPx[px[0]] < 0
    if (sem) { for (const i of px) cont[bruto[i]]++; let maior = 0; for (let p = 1; p < 4; p++) if (cont[p] > cont[maior]) maior = p; for (const i of px) pernaPx[i] = maior }
    else for (const i of px) cont[pernaPx[i]]++
    pecas.push({ px, cont, semSemente: sem, perna: cont.filter((v) => v).length === 1 ? cont.findIndex((v) => v) : -1 })
  }
  // ---- 4: pedaços pequenos de uma perna dentro de uma peça partida passam para a vizinha
  for (const pc of pecas) {
    if (pc.perna >= 0) continue
    for (let volta = 0; volta < 3; volta++) for (let p = 0; p < 4; p++) {
      const mp = new Uint8Array(n); let tem = false; for (const i of pc.px) if (pernaPx[i] === p) { mp[i] = 1; tem = true }
      if (!tem) continue
      for (const sub of componentes(mp, w, h)) {
        if (sub.length >= MIN_PEDACO) continue
        const viz = [0, 0, 0, 0]; let algum = false
        for (const i of sub) for (const dlt of [-1, 1, -w, w]) { const j = i + dlt; if (j >= 0 && j < n && m[j] && pernaPx[j] !== p && pernaPx[j] >= 0) { viz[pernaPx[j]]++; algum = true } }
        if (!algum) continue
        let q = 0; for (let k = 1; k < 4; k++) if (viz[k] > viz[q]) q = k
        for (const i of sub) pernaPx[i] = q
      }
    }
  }
  // ---- a perna de cada casco: a da peça em que ele encosta (maioria dos pixels de perna vizinhos); sem peça encostada, a
  // do casamento com a junta; par com um casco só: a de perto
  for (const g of livres) {
    const viz = [0, 0, 0, 0]; let tem = false
    for (const i of g.px) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * w + dx; if (j >= 0 && j < n && pernaPx[j] >= 0) { viz[pernaPx[j]]++; tem = true } }
    g.juntaPerna = g.perna
    if (tem) { let q = 0; for (let k = 1; k < 4; k++) if (viz[k] > viz[q]) q = k; g.perna = q }
    else if (!visivel[g.par]) g.perna = g.par ? 1 : 0
  }
  const rot = new Uint8Array(n)
  for (let i = 0; i < n; i++) if (pernaPx[i] >= 0) rot[i] = 1 + pernaPx[i]
  for (const g of K) for (const j of g.px) rot[j] = g.focinho ? 9 : 5 + g.perna
  return { rot, pernaPx, cascos: K, visivel, ajuste: A.map((a) => [a.dx, a.dy, a.cobre]), C }
}

/** A tabela de correção manual de um quadro (ver o cabeçalho). Muda rot no lugar; devolve quantos pixels mudaram. */
export function aplicarCorrecoes(rot, w, lista) {
  let n = 0
  for (const c of lista || []) {
    const [x0, y0, x1, y1] = c.ret
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x, v = rot[i]
      if (v < 1 || v > 8) continue
      const casco = v >= 5, perna = casco ? v - 5 : v - 1
      if ((c.de != null && perna !== c.de) || perna === c.para) continue
      rot[i] = c.para == null ? 0 : (casco ? 5 : 1) + c.para; n++
    }
  }
  return n
}
/** rot → [salto, comprimento, valor, …] (o formato que Marcas.rotulosDe lê). */
export function rle(rot) {
  const out = []; let fim = 0
  for (let i = 0; i < rot.length;) {
    if (!rot[i]) { i++; continue }
    let j = i; while (j < rot.length && rot[j] === rot[i]) j++
    out.push(i - fim, j - i, rot[i]); fim = j; i = j
  }
  return out
}
export const juntasLista = (J) => JUNTAS.flatMap((k) => [Math.round(J[k][0] * 100) / 100, Math.round(J[k][1] * 100) / 100])
