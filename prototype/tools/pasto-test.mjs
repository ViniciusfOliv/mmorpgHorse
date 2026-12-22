// Testes da metade pura do pasto do Estábulo (prototype/src/pasto.js: lugares, distribui, troca, escalas) e do cache das cenas assadas. Sem navegador.
//   node prototype/tools/pasto-test.mjs
// Spec docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md §5.7, §6 e §9: em cada caso de pasto-casos.mjs os
// lugares cumprem as regras (a)–(j) (cavalos inteiros, nenhuma cabeça coberta), são determinísticos, e a troca muda só
// os dois cavalos envolvidos. A última linha é "pasto-test: N casos, F falhas".
import { createRequire } from 'node:module'
import { CASOS, PENDENTES, problemasDosLugares } from './pasto-casos.mjs'

const require = createRequire(import.meta.url)
const Pasto = require('../src/pasto.js')
const falhas = [], pendentes = []
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// os lugares de cada caso, duas vezes (determinismo)
for (const c of CASOS) {
  const L = Pasto.lugares(c), pr = problemasDosLugares(L, c, Pasto)
  if (PENDENTES.has(c.nome)) {
    if (!pr.length) falhas.push(`${c.nome}: cumpre as regras e ainda está em PENDENTES (tire-o da lista)`)
    for (const p of pr) pendentes.push(`${c.nome}: ${p}`)
  } else for (const p of pr) falhas.push(`${c.nome}: ${p}`)
  if (!igual(L, Pasto.lugares({ W: c.W, H: c.H, k: c.k, n: c.n }))) falhas.push(`${c.nome}: duas chamadas deram lugares diferentes`)
}

// a trava dos lugares nos três tamanhos de aparelho (os lugares saem de uma busca, sem tabela congelada: esta trava
// pega qualquer mudança sem querer na busca, no cache ou nas regras). Cada lugar é "cx base z espelha". Mudou de
// propósito? Regrave a tabela com os números novos e confira as capturas. Nesses tamanhos a busca nunca relaxa (folga 1,
// regras duras)
const TAMANHOS_TRAVA = { '360x780@3': [270, 288, 4], '360x640@2': [240, 240, 3], '1280x800': [291, 357, 2] }
const PASTO_TRAVA = {
  '360x780@3 n1': '120 279 6 0',
  '360x780@3 n2': '133 279 6 0, 55 192 4 1',
  '360x780@3 n3': '133 279 6 0, 55 192 4 1, 205 204 4 0',
  '360x780@3 n4': '172 279 6 0, 45 210 4 0, 140 204 4 1, 204 158 3 1',
  '360x780@3 n5': '146 279 6 0, 45 192 4 0, 215 204 4 0, 23 118 2 0, 134 170 3 0',
  '360x780@3 n6': '146 279 6 0, 45 198 4 0, 215 192 4 0, 23 124 2 0, 134 164 3 1, 198 118 2 1',
  '360x780@3 n7': '68 279 6 0, 55 192 4 1, 190 216 4 0, 78 118 2 1, 124 164 3 0, 168 118 2 0, 229 155 3 1',
  '360x780@3 n8': '68 279 6 0, 55 192 4 1, 190 216 4 0, 23 118 2 0, 78 118 2 1, 124 164 3 0, 168 118 2 0, 229 155 3 1',
  '360x640@2 n1': '115 231 4 0',
  '360x640@2 n2': '71 231 4 0, 189 186 3 1',
  '360x640@2 n3': '82 231 4 0, 57 174 3 1, 193 195 3 1',
  '360x640@2 n4': '170 231 4 0, 45 195 3 0, 141 186 3 1, 30 129 2 0',
  '360x640@2 n5': '82 231 4 0, 57 175 3 1, 193 196 3 1, 67 98 1 0, 158 131 2 0',
  '360x640@2 n6': '82 231 4 0, 57 174 3 1, 193 195 3 1, 15 83 1 0, 75 95 1 0, 158 129 2 0',
  '360x640@2 n7': '170 231 4 0, 45 195 3 0, 141 174 3 1, 38 129 2 1, 75 89 1 0, 139 83 1 0, 198 132 2 1',
  '360x640@2 n8': '170 231 4 0, 45 195 3 0, 141 174 3 1, 15 95 1 0, 47 104 1 0, 79 83 1 1, 151 89 1 1, 198 132 2 1',
  '1280x800 n1': '128 348 3 0',
  '1280x800 n2': '128 348 3 0, 45 256 2 0',
  '1280x800 n3': '113 348 3 0, 45 244 2 0, 240 256 2 1',
  '1280x800 n4': '113 348 3 0, 45 244 2 0, 245 256 2 1, 198 164 1 1',
  '1280x800 n5': '113 348 3 0, 45 244 2 0, 245 256 2 1, 23 156 1 0, 173 164 1 1',
  '1280x800 n6': '113 348 3 0, 45 244 2 0, 240 256 2 1, 23 156 1 0, 168 164 1 1, 268 172 1 1',
  '1280x800 n7': '113 348 3 0, 45 244 2 0, 245 256 2 1, 23 156 1 0, 133 180 1 1, 183 164 1 1, 268 172 1 1',
  '1280x800 n8': '113 348 3 0, 45 244 2 0, 245 256 2 1, 23 156 1 0, 73 148 1 0, 158 180 1 1, 208 164 1 1, 268 172 1 1'
}
for (const [nome, [W, H, k]] of Object.entries(TAMANHOS_TRAVA)) for (let n = 1; n <= 8; n++) {
  const L = Pasto.lugares({ W, H, k, n }), tem = L.lugares.map((l) => [l.cx, l.base, l.z, l.espelha ? 1 : 0].join(' ')).join(', ')
  if (tem !== PASTO_TRAVA[nome + ' n' + n]) falhas.push(`trava ${nome} n${n}: "${tem}" (travado "${PASTO_TRAVA[nome + ' n' + n]}")`)
  if (L.folga !== 1 || !L.duro) falhas.push(`trava ${nome} n${n}: a busca relaxou (folga ${L.folga}, duro ${L.duro}; esperado folga 1 e regras duras)`)
}

// escalas (pixels do aparelho por pixel do molde)
// (revisão P1 e P2: a frente 1,5k para baixo, o meio k, o fundo k − 1 e k − 2)
const ESC = { 6: { frente: 9, meio: 6, fundo: [5, 4] }, 4: { frente: 6, meio: 4, fundo: [3, 2] }, 3: { frente: 4, meio: 3, fundo: [2, 1] }, 2: { frente: 3, meio: 2, fundo: [1, 1] }, 1: { frente: 2, meio: 1, fundo: [1, 1] } }
for (const k of Object.keys(ESC)) if (!igual(Pasto.escalas(Number(k)), ESC[k])) falhas.push(`escalas(${k}) = ${JSON.stringify(Pasto.escalas(Number(k)))} (esperado ${JSON.stringify(ESC[k])})`)

// distribui: o mostrado no lugar 0, os outros na ordem de state.mounts
if (!igual(Pasto.distribui(['m1', 'm2', 'm3'], 'm2'), ['m2', 'm1', 'm3'])) falhas.push(`distribui(['m1','m2','m3'], 'm2') = ${JSON.stringify(Pasto.distribui(['m1', 'm2', 'm3'], 'm2'))}`)
const U = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
if (!igual(Pasto.distribui(U, 'a'), U)) falhas.push('distribui(u, u[0]) mudou a ordem')

// troca: só o lugar 0 e o do cavalo tocado mudam; a entrada não muda
for (let n = 1; n <= 8; n++) {
  const a = Pasto.distribui(U.slice(0, n), U[0]), copia = a.slice()
  for (let j = 1; j < n; j++) {
    const b = Pasto.troca(a, a[j]), dif = b.map((u, i) => (u !== a[i] ? i : -1)).filter((i) => i >= 0)
    if (!igual(dif, [0, j]) || b[0] !== a[j] || b[j] !== a[0]) falhas.push(`troca n${n} j${j}: mudou ${JSON.stringify(dif)} (${JSON.stringify(b)})`)
  }
  if (!igual(Pasto.troca(a, a[0]), a) || Pasto.troca(a, a[0]) === a) falhas.push(`troca n${n}: tocar no da frente não devolveu uma cópia igual`)
  if (!igual(Pasto.troca(a, 'nao-existe'), a)) falhas.push(`troca n${n}: uid de fora mudou a tabela`)
  if (!igual(a, copia)) falhas.push(`troca n${n}: mudou a tabela de entrada`)
}

// o pastar do toque (a ficha do cavalo): 4 s, a cabeça descendo e subindo nos mesmos degraus do Pasto.pose
if (typeof Pasto.poseToque !== 'function') falhas.push('poseToque: não existe')
else {
  for (const [dt, u] of [[-1, null], [0, 0.35], [0.05, 0.35], [0.2, 0.7], [0.3, 1], [2, 1], [3.7, 1], [3.8, 0.7], [3.95, 0.35], [4, null], [60, null]]) {
    const q = Pasto.poseToque(dt)
    if (u === null ? q !== null : !q || q.u !== u) falhas.push(`poseToque(${dt}): ${JSON.stringify(q)} (esperado ${u === null ? 'null' : 'u ' + u})`)
  }
  let mastiga = 0
  for (let i = 0; i < 400; i++) {
    const dt = i / 100, q = Pasto.poseToque(dt), m = q && q.u === 1 && Math.floor(dt * 2.2) % 4 === 1 ? 1 : 0
    if (!q || q.m !== m) falhas.push(`poseToque(${dt}): ${JSON.stringify(q)} (esperado m ${m})`)
    mastiga += m
  }
  if (!mastiga) falhas.push('poseToque: nunca mastiga')
}

// o toque e a agenda ao mesmo tempo (a agenda começa dentro dos 4 s do toque): vale a cabeça mais baixa, e ela não sobe antes
// de a agenda acabar; com uma pose só, ela; sem nenhuma, null
if (typeof Pasto.maisBaixa !== 'function') falhas.push('maisBaixa: não existe')
else {
  const a = { u: 0.35, m: 0 }, b = { u: 1, m: 1 }
  for (const [x, y, z] of [[a, b, b], [b, a, b], [a, null, a], [null, b, b], [null, null, null]]) if (Pasto.maisBaixa(x, y) !== z) falhas.push(`maisBaixa(${JSON.stringify(x)}, ${JSON.stringify(y)}) = ${JSON.stringify(Pasto.maisBaixa(x, y))} (esperado ${JSON.stringify(z)})`)
  // o começo de um pastar da agenda do lugar 0 (a frente), com a cabeça em pé logo antes
  let ini = null
  for (let i = 1; i < 60000 && ini === null; i++) if (Pasto.pose(0, 'frente', i / 100, true) && !Pasto.pose(0, 'frente', (i - 1) / 100, true)) ini = i
  if (ini === null) falhas.push('maisBaixa: a agenda do lugar 0 nunca pasta em 10 min')
  else for (const antes of [50, 200, 385]) {
    // o toque entra `antes` centésimos antes da agenda: da cabeça embaixo em diante, u só desce quando a agenda está acabando
    const us = []
    for (let i = ini - antes; i < ini + 460; i++) { const p = Pasto.maisBaixa(Pasto.poseToque((i - ini + antes) / 100), Pasto.pose(0, 'frente', i / 100, true)); us.push(p ? p.u : 0) }
    const embaixo = us.indexOf(1), sobe = us.findIndex((u, i) => i > embaixo && u < 1)
    if (antes <= 200 && (embaixo < 0 || sobe < antes + 415)) falhas.push(`maisBaixa: o toque ${antes / 100} s antes da agenda e a cabeça sobe ${(sobe - antes) / 100} s depois do começo dela (esperado só no fim, 4,2 s)`)
    if (us.slice(0, us.lastIndexOf(1)).some((u) => u === 0)) falhas.push(`maisBaixa: o toque ${antes / 100} s antes da agenda deixou o cavalo em pé no meio`)
  }
}

// o cache das cenas assadas (Pasto.assa): quatro guardadas (o Estábulo, a ficha fechada, a ficha aberta e uma de folga). O
// Node não tem canvas: um de mentira, que aceita todo desenho e devolve pixels vazios (aqui só o cache interessa)
function semTela() {
  const ctx = new Proxy({}, {
    get: (o, n) => (n in o ? o[n] : n === 'getImageData' || n === 'createImageData' ? (...a) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } } :
      /^create.*Gradient$/.test(String(n)) ? () => ({ addColorStop () {} }) : () => {}),
    set: (o, n, v) => { o[n] = v; return true }
  })
  return { width: 0, height: 0, getContext: () => ctx }
}
globalThis.document = { createElement: semTela }
const MEDIDAS = [[240, 190], [240, 250], [270, 300], [270, 150], [260, 340]], assa = ([W, H]) => Pasto.assa({ W, H, g: 1, cheio: false })
for (const m of MEDIDAS) assa(m)
if (Pasto.guardados() !== 4) falhas.push(`cache: ${Pasto.guardados()} cenas guardadas depois de assar ${MEDIDAS.length} medidas (esperado 4)`)
const assadas = Pasto.assadas()
if (assadas !== MEDIDAS.length) falhas.push(`cache: ${assadas} assadas contadas para ${MEDIDAS.length} medidas`)
assa(MEDIDAS[1])
if (Pasto.assadas() !== assadas) falhas.push('cache: a 2ª medida, ainda guardada, foi assada de novo')
assa(MEDIDAS[0])
if (Pasto.assadas() !== assadas + 1) falhas.push('cache: a 1ª medida, a mais antiga, devia ter saído do cache')
// sem a estaca (a ficha do cavalo): outra cena, com o lugar dela no cache; a com estaca, do Estábulo, continua guardada
const comEstaca = assa(MEDIDAS[0]), semEstaca = Pasto.assa({ W: MEDIDAS[0][0], H: MEDIDAS[0][1], g: 1, cheio: false, semEstaca: true })
if (semEstaca === comEstaca || Pasto.assadas() !== assadas + 2) falhas.push(`cache: a cena sem a estaca devia ser assada à parte (${Pasto.assadas() - assadas - 1} assada(s))`)
if (assa(MEDIDAS[0]) !== comEstaca || Pasto.assa({ W: MEDIDAS[0][0], H: MEDIDAS[0][1], g: 1, cheio: false, semEstaca: true }) !== semEstaca || Pasto.assadas() !== assadas + 2) falhas.push('cache: a cena com a estaca e a sem ela não ficaram guardadas ao mesmo tempo')

for (const p of pendentes) console.log('PENDENTE ' + p)
for (const f of falhas) console.log('FALHA ' + f)
console.log(`pasto-test: ${CASOS.length} casos, ${falhas.length} falhas` + (PENDENTES.size ? `, ${PENDENTES.size} casos pendentes` : ''))
if (falhas.length) process.exit(1)
