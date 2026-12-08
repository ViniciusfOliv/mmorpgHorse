// prototype/tools/ponte-postura.mjs — a PONTE entre as posturas do galope (cruzeiro ↔ esforço), 2026-12-07.
// Aprovada pelo Vinicius em 2026-12-07 ("ponte de 5 quadros com ação sobreposta", sem custo de arte). Gerada no build
// (tools/arte-embutida.mjs, lerMoldes) a partir dos dois ciclos do molde e das juntas da pelagem; o jogo só desenha.
//
// Cada sentido (ida = cruzeiro → esforço, volta = esforço → cruzeiro) tem PONTE.quadros quadros, presos às fases
// PONTE.inicio, inicio+1, … do ciclo (a partir da suspensão, q = 9): o quadro k é a fase (inicio + k) mod 12, com as
// pernas daquela fase e a postura num nível t entre os dois ciclos (0 = cruzeiro, 1 = esforço). Ação sobreposta: o
// pescoço e a cabeça LIDERAM (tPesc), o jóquei ATRASA na ida e se ergue PRIMEIRO na volta (tJoq).
//
// Como cada quadro sai (deformação guiada pelo esqueleto, sobre os ÍNDICES de papel do molde, nunca sobre cores):
//   1. o quadro-fonte é o do ciclo mais perto (t ≤ 0,5: cruzeiro; senão esforço), na mesma fase;
//   2. as 22 juntas da pelagem são interpoladas (pescoço, cabeça e focinho com tPesc; o resto com t) e gravadas no
//      quadro novo: Marcas.mapaCorpo e a camada da pelagem casam como em qualquer quadro;
//   3. o CAVALO (sem o jóquei; o que o jóquei cobria dentro do corpo vira pelagem) é deformado por mapeamento inverso:
//      cada pixel de saída procura o de origem pela média dos 17 ossos (tronco, 4 do pescoço/cabeça, 12 das pernas)
//      pesada por 1/(d² + 1)^2 (pernas: ^2,25, mais presas ao próprio osso); os rótulos de perna vão junto;
//   4. o JÓQUEI é peça rígida: gira em volta do quadril (até 18°) e vai ao centróide interpolado com tJoq;
//   5. limpeza por regra de vizinhança (limpar): furos e costuras de 1 px, pixels soltos e pedacinhos soltos (o traço
//      da rédea que se separou), e o contorno que a deformação abriu.
// Escala inteira, sem subpixel: a saída é um mapa de papéis do mesmo tamanho do molde (128 × 96).
// Só aritmética IEEE (+ − × ÷ e √): o resultado é o mesmo em qualquer máquina (o CI confere o dist/).
import { ancoras } from './moldes-lib.mjs'

export const PONTE = Object.freeze({
  inicio: 9, quadros: 5,
  // [t do corpo, tPesc (pescoço/cabeça), tJoq (jóquei)] de cada quadro. Na ida a cabeça lidera; na volta o jóquei se ergue
  // primeiro e a cabeça sobe por último, segurando-se baixa nas fases 9 a 11, em que o próprio ciclo do esforço já ergue
  // a cabeça ~7 px: o salto da cabeça por quadro fica no do galope (4 a 6 px), e não o dobro (medido no cavalos96-test)
  niveis: Object.freeze({
    ida: [[0.12, 0.25, 0], [0.32, 0.5, 0.15], [0.55, 0.75, 0.4], [0.78, 0.92, 0.65], [0.94, 1, 0.88]],
    volta: [[0.88, 0.9, 0.75], [0.68, 0.78, 0.45], [0.45, 0.7, 0.2], [0.22, 0.5, 0.05], [0.06, 0.22, 0]]
  })
})
export const SENTIDOS = ['ida', 'volta']
export const JUNTAS = ['hips', 'chest', 'neck_base', 'neck_mid', 'head', 'muzzle', 'near_hind_hip', 'near_hind_knee', 'near_hind_ankle', 'near_hind_hoof',
  'near_front_shoulder', 'near_front_elbow', 'near_front_wrist', 'near_front_hoof', 'far_hind_hip', 'far_hind_knee', 'far_hind_ankle', 'far_hind_hoof',
  'far_front_shoulder', 'far_front_elbow', 'far_front_wrist', 'far_front_hoof']
const PESCOCO = ['neck_mid', 'head', 'muzzle']   // seguem tPesc (a base do pescoço fica com o tronco)
const OSSOS = [['hips', 'chest'], ['chest', 'neck_base'], ['neck_base', 'neck_mid'], ['neck_mid', 'head'], ['head', 'muzzle']]
const OSSOS_PERNA = []
for (const l of ['near', 'far']) OSSOS_PERNA.push([l + '_hind_hip', l + '_hind_knee'], [l + '_hind_knee', l + '_hind_ankle'], [l + '_hind_ankle', l + '_hind_hoof'],
  [l + '_front_shoulder', l + '_front_elbow'], [l + '_front_elbow', l + '_front_wrist'], [l + '_front_wrist', l + '_front_hoof'])
const GIRO_U = 0.15838444032453627   // tan(9°): o jóquei gira até 18° (2·atan(GIRO_U·s)), só com aritmética
const ix = (n) => JUNTAS.indexOf(n)
const J = (lst, n) => [lst[2 * ix(n)], lst[2 * ix(n) + 1]]
const lerp = (a, b, t) => a + (b - a) * t
const JOQ = (v) => v === 7 || v === 8
const CORPO = (v) => v === 2 || v === 3 || v === 9

export function rotulosDe(r, n) {
  const o = new Uint8Array(n)
  let pos = 0
  for (let k = 0; k + 2 < r.length; k += 3) { pos += r[k]; for (let q = 0; q < r[k + 1] && pos + q < n; q++) o[pos + q] = r[k + 2]; pos += r[k + 1] }
  return o
}
export function rle(r) {
  const o = []
  let i = 0, salto = 0
  while (i < r.length) {
    if (!r[i]) { salto++; i++; continue }
    let k = i
    while (k < r.length && r[k] === r[i]) k++
    o.push(salto, k - i, r[i]); salto = 0; i = k
  }
  return o
}

// o jóquei: os papéis 7/8 e o contorno (1) encostado neles que não encosta na pelagem nem na crina
function mascaraJoquei(idx, w, h) {
  const m = new Uint8Array(w * h)
  for (let i = 0; i < m.length; i++) if (JOQ(idx[i])) m[i] = 1
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    if (idx[i] !== 1) continue
    const viz = [idx[i - 1], idx[i + 1], idx[i - w], idx[i + w]]
    if (viz.some(JOQ) && !viz.some((v) => v >= 2 && v <= 5)) m[i] = 1
  }
  return m
}
function centroide(idx, w) {
  let sx = 0, sy = 0, n = 0
  for (let i = 0; i < idx.length; i++) if (JOQ(idx[i])) { sx += i % w; sy += (i / w) | 0; n++ }
  return n ? [sx / n, sy / n] : [w / 2, 0]
}

/**
 * O cavalo sem o jóquei: o que ele cobria vira corpo abaixo da linha do lombo e vazio acima dela. A linha do lombo de
 * cada coluna é o 1º pixel do cavalo de cima para baixo; onde o jóquei a esconde (o pixel de cima é do jóquei), ela é
 * a reta entre as colunas vizinhas em que se vê. Sobre a linha, contorno; abaixo, pelagem, se há corpo mais embaixo.
 */
function semJoquei(idx, mJ, w, h) {
  const cav = new Uint8Array(idx), topo = new Array(w).fill(null), visto = new Array(w).fill(false)
  let x0 = w, x1 = -1
  for (let i = 0; i < mJ.length; i++) if (mJ[i]) { const x = i % w; if (x < x0) x0 = x; if (x > x1) x1 = x }
  if (x1 < 0) return cav
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const i = y * w + x
    if (!idx[i] || mJ[i]) continue
    topo[x] = y; visto[x] = y === 0 || !mJ[i - w]
    break
  }
  for (let x = x0; x <= x1; x++) {
    if (visto[x]) continue
    let a = x - 1, b = x + 1
    while (a >= 0 && !visto[a]) a--
    while (b < w && !visto[b]) b++
    if (a < 0 && b >= w) continue
    const ya = a >= 0 ? topo[a] : topo[b], yb = b < w ? topo[b] : topo[a]
    const yi = a >= 0 && b < w ? Math.round(ya + (yb - ya) * (x - a) / (b - a)) : (a >= 0 ? ya : yb)
    topo[x] = topo[x] == null ? yi : Math.min(topo[x], yi)
  }
  for (let x = x0; x <= x1; x++) for (let y = 0; y < h; y++) {
    const i = y * w + x
    if (!mJ[i]) continue
    let abaixo = false
    for (let k = 1; k < 24 && y + k < h; k++) { const v = idx[(y + k) * w + x]; if (!mJ[(y + k) * w + x] && (CORPO(v) || v === 1 || v === 6)) { abaixo = true; break } }
    cav[i] = topo[x] == null || y < topo[x] || !abaixo ? 0 : y === topo[x] ? 1 : 2
  }
  return cav
}

/**
 * Um quadro da ponte. D = { w, h, quadros: { 'galope-i': { idx, j, rot }, 'esforco-i': … } } (idx = papéis, j = 44
 * números das juntas, rot = rótulos de perna já abertos). i = a fase; niv = [t, tPesc, tJoq].
 * Devolve { idx, j, rot (rle), fonte, residuos } (antes da âncora; já limpo).
 */
export function quadroPonte(D, i, niv, regras = LIMPEZA) {
  const [t, tPesc, tJoq] = niv, { w, h } = D, A = D.quadros['galope-' + i], B = D.quadros['esforco-' + i]
  const fonte = t <= 0.5 ? 'galope' : 'esforco', S = fonte === 'galope' ? A : B
  // juntas interpoladas (o pescoço e a cabeça com tPesc)
  const jT = new Array(2 * JUNTAS.length)
  for (const n of JUNTAS) {
    const tt = PESCOCO.includes(n) ? tPesc : t, a = J(A.j, n), b = J(B.j, n)
    jT[2 * ix(n)] = lerp(a[0], b[0], tt); jT[2 * ix(n) + 1] = lerp(a[1], b[1], tt)
  }
  const ossos = [...OSSOS.map((o) => [...o, false]), ...OSSOS_PERNA.map((o) => [...o, true])].map(([p, q, perna]) => {
    const a1 = J(jT, p), b1 = J(jT, q), a0 = J(S.j, p), b0 = J(S.j, q)
    const v1 = [b1[0] - a1[0], b1[1] - a1[1]], l1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1]) || 1e-6
    const v0 = [b0[0] - a0[0], b0[1] - a0[1]], l0 = Math.sqrt(v0[0] * v0[0] + v0[1] * v0[1]) || 1e-6
    return { a1, v1, l1, u1: [v1[0] / l1, v1[1] / l1], a0, v0, u0: [v0[0] / l0, v0[1] / l0], perna }
  })
  const mJ = mascaraJoquei(S.idx, w, h)
  const cav = semJoquei(S.idx, mJ, w, h)
  const out = new Uint8Array(w * h), outRot = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5, py = y + 0.5
    let sx = 0, sy = 0, sw = 0
    for (const o of ossos) {
      const dx = px - o.a1[0], dy = py - o.a1[1], s = (dx * o.u1[0] + dy * o.u1[1]) / o.l1, n = -dx * o.u1[1] + dy * o.u1[0]
      const sc = s < 0 ? 0 : s > 1 ? 1 : s, ex = px - (o.a1[0] + o.v1[0] * sc), ey = py - (o.a1[1] + o.v1[1] * sc)
      const d1 = ex * ex + ey * ey + 1, d2 = d1 * d1, wt = 1 / (o.perna ? d2 * Math.sqrt(Math.sqrt(d1)) : d2)
      const qx = o.a0[0] + o.v0[0] * s - o.u0[1] * n, qy = o.a0[1] + o.v0[1] * s + o.u0[0] * n
      sx += wt * qx; sy += wt * qy; sw += wt
    }
    const X = Math.floor(sx / sw), Y = Math.floor(sy / sw)
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue
    out[y * w + x] = cav[Y * w + X]; outRot[y * w + x] = out[y * w + x] ? S.rot[Y * w + X] : 0
  }
  // o jóquei: gira em volta do quadril (o pé do desenho) e vai até o centróide interpolado (inverso: sem buracos)
  const cA = centroide(A.idx, w), cB = centroide(B.idx, w), cS = fonte === 'galope' ? cA : cB
  const alvo = [lerp(cA[0], cB[0], tJoq), lerp(cA[1], cB[1], tJoq)]
  const v = fonte === 'galope' ? GIRO_U * tJoq : -GIRO_U * (1 - tJoq), co = (1 - v * v) / (1 + v * v), si = 2 * v / (1 + v * v)
  const piv = [cS[0], 0]
  for (let i = 0; i < mJ.length; i++) if (mJ[i] && S.idx[i] !== 1) piv[1] = Math.max(piv[1], (i / w) | 0)
  const gira = (p, sn) => [piv[0] + (p[0] - piv[0]) * co - sn * (p[1] - piv[1]) * si, piv[1] + sn * (p[0] - piv[0]) * si + (p[1] - piv[1]) * co]
  const cRot = gira(cS, 1), dX = alvo[0] - cRot[0], dY = alvo[1] - cRot[1]
  const joq = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = gira([x + 0.5 - dX, y + 0.5 - dY], -1), X = Math.floor(q[0]), Y = Math.floor(q[1])
    if (X < 0 || Y < 0 || X >= w || Y >= h || !mJ[Y * w + X]) continue
    out[y * w + x] = S.idx[Y * w + X]; outRot[y * w + x] = 0; joq[y * w + x] = 1
  }
  const residuos = limpar(out, outRot, w, h, joq, regras)
  return { idx: out, j: jT.map((v2) => Math.round(v2 * 100) / 100), rot: rle(outRot), fonte, residuos }
}

export const LIMPEZA = Object.freeze({ r1: true, r2: true, r3: true })
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
// componentes 8-conexas dos pixels com f(v): lista de listas de índices
function grupos(idx, w, h, f) {
  const vis = new Uint8Array(w * h), out = []
  for (let i0 = 0; i0 < idx.length; i0++) {
    if (vis[i0] || !f(idx[i0])) continue
    const g = [i0], pilha = [i0]; vis[i0] = 1
    while (pilha.length) {
      const i = pilha.pop(), x = i % w, y = (i / w) | 0
      for (const [dx, dy] of N8) {
        const xx = x + dx, yy = y + dy, k = yy * w + xx
        if (xx < 0 || yy < 0 || xx >= w || yy >= h || vis[k] || !f(idx[k])) continue
        vis[k] = 1; g.push(k); pilha.push(k)
      }
    }
    out.push(g)
  }
  return out
}
// o valor mais comum entre os vizinhos 4 diferentes de 0 (empate: o menor papel de pelagem primeiro, na ordem 2,3,…)
function modaViz(idx, w, h, x, y, aceita) {
  const c = new Map()
  for (const [dx, dy] of N4) {
    const xx = x + dx, yy = y + dy
    if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
    const v = idx[yy * w + xx]
    if (v && aceita(v)) c.set(v, (c.get(v) || 0) + 1)
  }
  let best = 0, bn = 0
  for (const [v, n] of [...c.entries()].sort((a, b) => a[0] - b[0])) if (n > bn) { bn = n; best = v }
  return best
}

/**
 * Limpeza dos artefatos da deformação, por regra de vizinhança (muda idx e rot no lugar; joq = máscara do jóquei, que
 * não é mexida pelas regras do cavalo). Devolve o que sobrou depois das regras (para a folha): { soltos, furos, costuras }.
 *   R1 furo/costura de 1 px no corpo: pixel vazio ou de contorno com pelagem (2/3) dos dois lados, na horizontal ou
 *      na vertical, e pelo menos 3 dos 4 vizinhos pintados → a pelagem mais comum em volta (costuras da garupa e da
 *      cernelha, onde o tronco estica);
 *   R2 pedacinho solto: grupo 8-conexo com menos de 8 px longe do cavalo → sai (pixel solto, traço solto da rédea);
 *   R3 contorno aberto: pelagem (2/3) encostada (4-viz.) no vazio → contorno (1), como no molde.
 */
export function limpar(idx, rot, w, h, joq, regras = LIMPEZA) {
  const pelo = (v) => v === 2 || v === 3
  if (regras.r1) // R1 (duas passadas: a costura de 2 px vira de 1 na primeira)
  for (let passo = 0; passo < 2; passo++) {
    const muda = []
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, v = idx[i]
      if (joq[i] || v !== 0) continue
      const hz = pelo(idx[i - 1]) && pelo(idx[i + 1]), vt = pelo(idx[i - w]) && pelo(idx[i + w])
      if (!hz && !vt) continue
      let pint = 0
      for (const [dx, dy] of N4) if (idx[(y + dy) * w + x + dx]) pint++
      if (pint < 3) continue
      muda.push([i, modaViz(idx, w, h, x, y, pelo)])
    }
    for (const [i, nv] of muda) if (nv) { idx[i] = nv; rot[i] = rot[i - 1] || rot[i + 1] || rot[i - w] || rot[i + w] || 0 }
  }
  // R2
  if (regras.r2) {
  const gs = grupos(idx, w, h, (v) => v !== 0)
  gs.sort((a, b) => b.length - a.length)
  for (let g = 1; g < gs.length; g++) if (gs[g].length < 8) for (const i of gs[g]) { idx[i] = 0; rot[i] = 0 }
  }
  // R3
  const fecha = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (joq[i] || !pelo(idx[i])) continue
    for (const [dx, dy] of N4) {
      const xx = x + dx, yy = y + dy
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || !idx[yy * w + xx]) { fecha.push(i); break }
    }
  }
  if (regras.r3) for (const i of fecha) idx[i] = 1
  return residuos(idx, w, h)
}

/** O que a limpeza não resolve (para a folha e os testes): pixels sem vizinho 8, furos de 1 px dentro do desenho e
 * costuras (vazio/contorno entre pelagem nos dois lados) que sobraram. */
export function residuos(idx, w, h) {
  const pelo = (v) => v === 2 || v === 3
  let soltos = 0, furos = 0, costuras = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = idx[i]
    if (v) {
      let n = 0
      for (const [dx, dy] of N8) if (idx[(y + dy) * w + x + dx]) n++
      if (!n) soltos++
      continue
    }
    let n4 = 0
    for (const [dx, dy] of N4) if (idx[(y + dy) * w + x + dx]) n4++
    if (n4 === 4) furos++
    else if ((pelo(idx[i - 1]) && pelo(idx[i + 1])) || (pelo(idx[i - w]) && pelo(idx[i + w]))) costuras++
  }
  return { soltos, furos, costuras }
}

/** Os dois sentidos da ponte de um molde: { ida: [{ idx, j, rot, ancora, fase, nivel, fonte, residuos }×5], volta: … } */
export function pontesDoMolde(D) {
  const out = {}
  for (const s of SENTIDOS) out[s] = PONTE.niveis[s].map((niv, k) => {
    const fase = (PONTE.inicio + k) % 12, q = quadroPonte(D, fase, niv)
    return { ...q, ancora: ancoras(q.idx, D.w, D.h), fase, nivel: niv }
  })
  return out
}
