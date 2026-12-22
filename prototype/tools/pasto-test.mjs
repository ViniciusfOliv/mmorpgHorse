// Testes da metade pura do pasto do Estábulo (prototype/src/pasto.js: lugares, par, distribui, troca, escalas). Sem navegador.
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

// par: o casal frente a frente (o piquete do Haras). As caixas inteiras na cena (também na altura, com a cena baixa de
// 132), as cabeças a 4 pixels de arte ou mais e o maior z inteiro, da frente ao meio, em que os dois cabem
const PAR_FIXOS = { '580 k2': 3, '240 k3': 3, '270 k4': 5 }
const PAR = [240, 241, 270, 275, 300, 301, 360, 480, 580].flatMap((W) => [1, 2, 3, 4].map((k) => [W, 164, k]))
  .concat([240, 270, 360, 580].flatMap((W) => [2, 4].map((k) => [W, 132, k])), [[320, 198, 2], [270, 149, 4], [270, 185, 4], [320, 246, 2]])
for (const [W, H, k] of PAR) {
  const nome = `par ${W}x${H} k${k}`, L = Pasto.par({ W, H, k }), [a, b] = L.lugares, E = Pasto.escalas(k)
  const falha = (m) => falhas.push(`${nome}: ${m}`)
  if (L.lugares.length !== 2 || !igual(L.ordem, [0, 1])) falha(`${L.lugares.length} lugares, ordem ${JSON.stringify(L.ordem)}`)
  for (const l of L.lugares) {
    if (l.caixa.x < -1e-9 || l.caixa.x + l.caixa.w > W + 1e-9 || l.caixa.y < -1e-9) falha(`caixa fora da cena: ${JSON.stringify(l.caixa)}`)
    if (!igual(l.caixa, Pasto.caixaQ(Pasto.CAIXA, l.cx, l.base, l.z / k, false)) || !igual(l.cabeca, Pasto.caixaQ(Pasto.CABECA, l.cx, l.base, l.z / k, l.espelha))) falha('caixa ou cabeça não é a do molde')
    if (l.plano !== 'frente' || typeof l.pasta !== 'boolean' || !Number.isInteger(l.cx)) falha(`plano ${l.plano}, pasta ${l.pasta}, cx ${l.cx}`)
    if (l.z !== L.z) falha(`z ${l.z} (esperado ${L.z})`)
  }
  const folga = b.cabeca.x - (a.cabeca.x + a.cabeca.w)
  if (folga < 4 - 1e-9) falha(`cabeças com folga ${folga}`)
  const base = Pasto.lugares({ W, H, k, n: 1 }).lugares[0].base
  if (a.base !== base || b.base !== base) falha(`bases ${a.base} e ${b.base} (esperado ${base})`)
  if (a.espelha !== false || b.espelha !== true) falha(`espelha ${a.espelha} e ${b.espelha}`)
  if (!Number.isInteger(L.z) || L.z < E.meio || L.z > E.frente) falha(`z ${L.z} fora de ${E.meio}..${E.frente}`)
  // z máximo: com um z maior, nenhuma distância d põe os dois na cena sem as cabeças se tocarem
  for (let z = L.z + 1; z <= E.frente; z++) for (let d = 0; d <= W / 2; d++) {
    const cx = Math.round(W / 2), q = (c, x, e) => Pasto.caixaQ(c, x, base, z / k, e), ha = q(Pasto.CABECA, cx - d, false)
    const ca = q(Pasto.CAIXA, cx - d, false), cb = q(Pasto.CAIXA, cx + d, false)
    if (ca.x >= 0 && ca.y >= 0 && cb.x + cb.w <= W && q(Pasto.CABECA, cx + d, true).x - ha.x - ha.w >= 4) { falha(`z ${L.z}, mas o casal cabe em ${z} (d ${d})`); break }
  }
  const fixo = H === 164 && PAR_FIXOS[`${W} k${k}`]
  if (fixo && L.z !== fixo) falha(`z ${L.z} (esperado ${fixo})`)
  const d = b.cx - Math.round(W / 2)
  if (d > Math.max(72, Math.ceil(45 * L.z / k + 2)) || a.cx !== Math.round(W / 2) - d) falha(`o casal a ${d} do centro (no máximo 72 de cada lado, ou o que as cabeças pedem)`)
  const FIXO_D = { 240: 55, 270: 62 }[W]   // as larguras de celular (k 3 e 4): a distância que o Haras já tinha
  if (FIXO_D && k > 2 && L.z === E.meio && d !== FIXO_D) falha(`o casal a ${d} do centro (esperado ${FIXO_D})`)
  if (!igual(L, Pasto.par({ W, H, k }))) falha('duas chamadas deram lugares diferentes')
}

// trio: o nascimento no Haras. Ninguém cobre ninguém, os três inteiros na cena e abaixo do que o palco tem em cima (com
// k = 1 a cena tem 320 de largura ou mais), o potro só menor que o meio quando o do meio não passa por baixo da faixa, os pais sobre o pasto, menores e virados para o potro
// os últimos casos são os celulares de 320 px a 2× (k 2 com densidade 2) e de 360 px a 3×, na janela baixa e na alta; o 320 × 132 fica
// como o pior caso
for (const [W, H, k, dens] of PAR.filter(([w, , q]) => q > 1 || w >= 270).concat([[320, 132, 2, 2], [320, 198, 2, 2], [270, 149, 4, 3], [270, 185, 4, 3], [320, 246, 2, 2]])) {
  const dpr = dens || (k >= 3 ? k * 2 / 3 : 1), topo = Math.ceil(44 * dpr / k), topoPais = Math.ceil(52 * dpr / k)
  const nome = `trio ${W}x${H} k${k}${dens ? ' densidade ' + dens : ''}`, L = Pasto.trio({ W, H, k, topo, topoPais }), [f, a, b] = L.lugares, E = Pasto.escalas(k)
  const falha = (m) => falhas.push(`${nome}: ${m}`)
  if (L.lugares.length !== 3 || !igual(L.ordem, [1, 2, 0]) || L.z !== f.z) falha(`${L.lugares.length} lugares, ordem ${JSON.stringify(L.ordem)}, z ${L.z}`)
  for (const l of L.lugares) if (l.caixa.x < -1e-9 || l.caixa.x + l.caixa.w > W + 1e-9 || l.caixa.y < -1e-9 || l.base > H - 9 || !Number.isInteger(l.cx) || !Number.isInteger(l.base)) falha(`caixa fora da cena: ${JSON.stringify(l)}`)
  if (a.caixa.x + a.caixa.w > f.caixa.x + 1e-9 || f.caixa.x + f.caixa.w > b.caixa.x + 1e-9) falha(`caixas encostadas: ${JSON.stringify([a.caixa, f.caixa, b.caixa])}`)
  if (f.plano !== 'frente' || a.plano !== 'meio' || b.plano !== 'meio' || f.espelha || a.espelha || !b.espelha) falha('plano ou lado errado')
  if (!Number.isInteger(f.z) || f.z < Math.max(1, E.meio - 1) || f.z > E.frente || (f.z < E.meio && H - 9 - 88 * E.meio / k >= topo) || a.z !== E.fundo[0] || b.z !== a.z || a.base !== b.base || a.base >= f.base) falha(`z ${f.z}/${a.z}, bases ${f.base}/${a.base}`)
  if (k > 1 && (f.caixa.y < topo || a.caixa.y < topoPais - 1e-9)) falha(`topo ${f.caixa.y}/${a.caixa.y} (esperado ${topo}/${topoPais})`)
  if (a.base < Pasto.placas(W, H, 3).vaga.y + 20) falha(`os pais acima da cerca (${a.base})`)
}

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
console.log(`pasto-test: ${CASOS.length} casos, ${falhas.length} falhas` + (PENDENTES.size ? `, ${PENDENTES.size} casos pendentes` : ''))
if (falhas.length) process.exit(1)
