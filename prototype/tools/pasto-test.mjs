// Testes da metade pura do pasto do Estábulo (prototype/src/pasto.js: lugares, distribui, troca, escalas). Sem navegador.
//   node prototype/tools/pasto-test.mjs
// Spec docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md §5.7, §6 e §9: em cada caso de pasto-casos.mjs os
// lugares cumprem as regras (a)–(h) (cavalos inteiros, nenhuma cabeça coberta), são determinísticos, e a troca muda só
// os dois cavalos envolvidos. A última linha é "pasto-test: N casos, F falhas".
import { createRequire } from 'node:module'
import { CASOS, problemasDosLugares } from './pasto-casos.mjs'

const require = createRequire(import.meta.url)
const Pasto = require('../src/pasto.js')
const falhas = [], pendentes = []
// Casos em que nenhum arranjo cumpre as regras (d)/(e) com 4 cavalos no meio: a cena baixa (H = 240, a de 360x640@2) ou
// estreita para o da frente em 2 pixels de arte por pixel do molde. A regra não é afrouxada: o caso fica PENDENTE (impresso a
// cada rodada, com os problemas) até o dono decidir no checkpoint (Task 7, G9). Um caso pendente que passar a cumprir as
// regras é falha (tire-o da lista); um caso fora da lista que falhar também.
const PENDENTES = new Set(['360x640@2 n5', '360x640@2 n6', '360x640@2 n7', '360x640@2 n8', '270x240 k4 n6', '270x240 k4 n7', '270x240 k4 n8',
  '240x316 k3 n7', '240x316 k3 n8'])
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// os lugares de cada caso, duas vezes (determinismo)
for (const c of CASOS) {
  const L = Pasto.lugares(c), pr = problemasDosLugares(L, c)
  if (PENDENTES.has(c.nome)) {
    if (!pr.length) falhas.push(`${c.nome}: cumpre as regras e ainda está em PENDENTES (tire-o da lista)`)
    for (const p of pr) pendentes.push(`${c.nome}: ${p}`)
  } else for (const p of pr) falhas.push(`${c.nome}: ${p}`)
  if (!igual(L, Pasto.lugares({ W: c.W, H: c.H, k: c.k, n: c.n }))) falhas.push(`${c.nome}: duas chamadas deram lugares diferentes`)
}

// escalas (pixels do aparelho por pixel do molde)
const ESC = { 4: { frente: 8, meio: 5, fundo: 3 }, 3: { frente: 6, meio: 4, fundo: 2 }, 2: { frente: 4, meio: 3, fundo: 1 }, 1: { frente: 2, meio: 1, fundo: 1 } }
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

for (const p of pendentes) console.log('PENDENTE ' + p)
for (const f of falhas) console.log('FALHA ' + f)
console.log(`pasto-test: ${CASOS.length} casos, ${falhas.length} falhas` + (PENDENTES.size ? `, ${PENDENTES.size} casos pendentes (G9)` : ''))
if (falhas.length) process.exit(1)
