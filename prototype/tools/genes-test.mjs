// prototype/tools/genes-test.mjs — node prototype/tools/genes-test.mjs   (sem rede, ~6 s)
// Testes das pelagens genéticas, onda 1 (spec docs/superpowers/specs/2026-12-07-pelagens-geneticas-design.md):
//   genética  as cruzas clássicas saem EXATAS (todas as escolhas de alelo enumeradas no próprio Genes.potro, sem mutação):
//             castanho E/e A/a × igual = 56,25 / 25 / 18,75%; palomino × palomino = 25 / 50 / 25; e outras;
//   mutação   10% por gene (medida em 200.000 potros: o alelo novo aparece em 10% × a frequência dele) e no tom;
//   sorteio   passo 11 do breed.js: sequência própria, sempre 42 chamadas, mesma seed ⇒ mesmos genes; os passos 1 a 10
//             ficam como eram (o sim-test confere as impressões digitais de antes);
//   catálogo  os 15 cavalos têm genes fixos coerentes com a cor de hoje, e a leitura da paleta dá a mesma pelagem;
//   save      `genes` é opcional: válido fica (normalizado), inválido ou ausente não existe; save antigo não ganha o campo;
//   marcas    onda 2: valores novos no fim das listas, pesos do corpo exatos (marcaMutada) e medidos em 100.000 potros;
//             marcasDoId (cavalo sem marcas próprias) só sorteia os valores antigos, como antes;
//   desenho   cavalo SEM genes é desenhado pixel a pixel como no commit anterior (pelagem-antigos-referencia.json);
//             cavalo COM genes sai todo na Resurrect 64, com a rampa, a crina e as pontas da tabela da spec.
import assert from 'node:assert'
import { createRequire } from 'node:module'
import { casos as casosAntigos, hashDe, referencia, opcoesDe } from './pelagem-antigos.mjs'
import { lerPapeis, DIR, W, H } from './pelagem-dados.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const req = createRequire(import.meta.url)
const GD = req('../src/data.js'), RS = req('../src/sim.js'), GN = req('../src/genes.js'), B = req('../src/breed.js'), SV = req('../src/save.js'), IT = req('../src/itens.js')
const Marcas = req('../src/marcas.js'), Sprites = req('../src/sprites.js')
const R64 = new Set(('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0').split(' '))

let fails = 0, count = 0
function test(name, fn) {
  count++
  try { fn(); console.log('ok   ' + name) } catch (e) { fails++; console.log('FAIL ' + name + '\n     ' + e.message) }
}
const L = GN.LOCI, IDS = L.map((l) => l.id)
// genes de base do teste: castanho médio, sem diluição nenhuma; o chama-se com o que muda
const g0 = (o) => Object.assign({ E: ['E', 'E'], A: ['A', 'A'], C: ['n', 'n'], D: ['n', 'n'], G: ['n', 'n'], Z: ['n', 'n'], F: ['F', 'F'], M: ['N', 'N'], tom: 1 }, o)
const pct = (x) => (100 * x).toFixed(2).replace('.', ',') + '%'
const nome = (g, el) => GN.fenotipo(g, el || 'fogo').nome

/** A cruza EXATA de dois genótipos, sem mutação: todas as 2^17 escolhas (1 alelo de cada pai em 8 genes + o tom), cada
 * uma passada pelo próprio Genes.potro com uma rng de roteiro. → { nome da pelagem: probabilidade } */
function cruza(f, m, el) {
  const out = {}, n = L.length, total = 1 << (2 * n + 1)
  for (let c = 0; c < total; c++) {
    let k = 0
    // por gene: alelo da égua, alelo do garanhão, porta (0,99: sem mutação), qual, novo; depois o tom: porta e escolha
    const rng = () => { const gene = Math.floor(k / 5), pos = k % 5; k++; if (gene >= n) return pos === 0 ? 0.99 : ((c >> (2 * n)) & 1 ? 0.75 : 0.25); return pos === 0 ? ((c >> (2 * gene)) & 1 ? 0.75 : 0.25) : pos === 1 ? ((c >> (2 * gene + 1)) & 1 ? 0.75 : 0.25) : 0.99 }
    const nm = nome(GN.potro(f, m, rng), el)
    assert.strictEqual(k, 42, 'potro: ' + k + ' chamadas de rng (esperado 42)')
    out[nm] = (out[nm] || 0) + 1 / total
  }
  return out
}
const confere = (r, esperado, rotulo) => {
  assert.deepStrictEqual(Object.keys(r).sort(), Object.keys(esperado).sort(), rotulo + ': pelagens ' + JSON.stringify(r))
  for (const k in esperado) assert.ok(Math.abs(r[k] - esperado[k]) < 1e-12, `${rotulo}: ${k} ${pct(r[k])} (esperado ${pct(esperado[k])})`)
}
const medidas = {}

// ------------------------------------------------------------------------------------------------ dados
test('dados: 8 genes de 2 alelos com frequências que somam 1 (as do estudo A), mutação 10% e 3 tons', () => {
  assert.deepStrictEqual(IDS, ['E', 'A', 'C', 'D', 'G', 'Z', 'F', 'M'])
  const esperado = { E: [['E', 'e'], [0.50, 0.50]], A: [['A', 'a'], [0.55, 0.45]], C: [['n', 'C'], [0.90, 0.10]], D: [['n', 'D'], [0.94, 0.06]], G: [['n', 'G'], [0.95, 0.05]], Z: [['n', 'Z'], [0.96, 0.04]], F: [['F', 'f'], [0.65, 0.35]], M: [['N', 'm'], [0.85, 0.15]] }
  for (const l of L) {
    assert.deepStrictEqual([l.alelos, l.freq], esperado[l.id], l.id)
    assert.ok(Math.abs(l.freq[0] + l.freq[1] - 1) < 1e-12)
  }
  assert.strictEqual(GD.PELAGEM.mutacao, 0.10); assert.strictEqual(GD.PELAGEM.tons, 3)
  assert.strictEqual(GN.MUT, GD.PELAGEM.mutacao)
})

// ------------------------------------------------------------------------------------------------ cruzas exatas
test('cruza exata: castanho (E/e A/a) × castanho (E/e A/a) = 56,25% castanho · 25% alazão · 18,75% preto', () => {
  const p = g0({ E: ['E', 'e'], A: ['A', 'a'] }), r = cruza(p, p)
  confere(r, { Castanho: 0.5625, 'Alazão': 0.25, Preto: 0.1875 }, 'castanho × castanho')
  medidas.castanho = r
})
test('cruza exata: palomino × palomino = 25% alazão · 50% palomino · 25% cremelo (o creme mistura)', () => {
  const p = g0({ E: ['e', 'e'], C: ['n', 'C'] }), r = cruza(p, p)
  confere(r, { 'Alazão': 0.25, Palomino: 0.5, Cremelo: 0.25 }, 'palomino × palomino')
  medidas.palomino = r
})
test('cruzas exatas: alazão × alazão, preto × preto, alazão × cremelo, baio × baio, tordilho, gateado, prata, encanto e tom', () => {
  const al = g0({ E: ['e', 'e'] })
  confere(cruza(al, al), { 'Alazão': 1 }, 'alazão × alazão')
  const pr = g0({ E: ['E', 'e'], A: ['a', 'a'] })
  confere(cruza(pr, pr), { Preto: 0.75, 'Alazão': 0.25 }, 'preto × preto')
  confere(cruza(al, g0({ E: ['e', 'e'], C: ['C', 'C'] })), { Palomino: 1 }, 'alazão × cremelo')
  const baio = g0({ E: ['E', 'e'], A: ['A', 'a'], C: ['n', 'C'] })
  confere(cruza(baio, baio), { Baio: 0.28125, Castanho: 0.140625, Perlino: 0.140625, Preto: 0.140625, Palomino: 0.125, 'Alazão': 0.0625, Cremelo: 0.0625, 'Creme fumaça': 0.046875 }, 'baio × baio')
  // tordilho: dominante, cobre a base; a fase é o tom (médio = rodado)
  confere(cruza(g0({ G: ['n', 'G'] }), g0({})), { Castanho: 0.5, 'Tordilho rodado': 0.5 }, 'tordilho × castanho')
  confere(cruza(g0({ G: ['n', 'G'] }), g0({ G: ['n', 'G'] })), { Castanho: 0.25, 'Tordilho rodado': 0.75 }, 'tordilho × tordilho')
  confere(cruza(g0({ D: ['n', 'D'] }), g0({})), { Castanho: 0.5, Gateado: 0.5 }, 'gateado × castanho')
  confere(cruza(g0({ A: ['a', 'a'], Z: ['n', 'Z'] }), g0({ E: ['e', 'e'], A: ['a', 'a'], Z: ['n', 'Z'] })), { Prata: 0.75, Preto: 0.25 }, 'prata × alazão portador')
  confere(cruza(g0({ M: ['N', 'm'] }), g0({ M: ['N', 'm'] }), 'agua'), { Castanho: 0.25, 'Castanho de crina de água': 0.5, 'Encantada (água)': 0.25 }, 'crina elemental × crina elemental')
  confere(cruza(g0({ E: ['e', 'e'], F: ['F', 'f'] }), g0({ E: ['e', 'e'], F: ['F', 'f'] })), { 'Alazão': 0.75, 'Alazão de crina clara': 0.25 }, 'crina clara')
  // tom: de um dos pais
  confere(cruza(g0({ tom: 0 }), g0({ tom: 2 })), { 'Castanho claro': 0.5, 'Castanho zaino': 0.5 }, 'claro × escuro')
  confere(cruza(g0({ G: ['G', 'G'], tom: 0 }), g0({ G: ['G', 'G'], tom: 2 })), { 'Tordilho claro': 0.5, 'Tordilho ferro': 0.5 }, 'tordilho claro × ferro')
})

// ------------------------------------------------------------------------------------------------ mutação
test('mutação: 10% por gene — em 200.000 potros de pais puros o alelo novo aparece em 10% × a frequência dele; tom 10%', () => {
  const N = 200000, puro = {}, rng = RS.mulberry32(20261207), viu = {}, linhas = []
  for (const l of L) { puro[l.id] = [l.alelos[0], l.alelos[0]]; viu[l.id] = 0 }
  puro.tom = 1
  let tomMudou = 0, algum = 0
  for (let k = 0; k < N; k++) {
    const p = GN.potro(puro, puro, rng); let mudou = false
    for (const l of L) if (p[l.id][0] !== l.alelos[0] || p[l.id][1] !== l.alelos[0]) { viu[l.id]++; mudou = true }
    if (p.tom !== 1) tomMudou++
    if (mudou) algum++
  }
  for (const l of L) {
    const esperado = GN.MUT * l.freq[1], obs = viu[l.id] / N, sd = Math.sqrt(esperado * (1 - esperado) / N)
    linhas.push(`${l.id} ${pct(obs)} (esperado ${pct(esperado)})`)
    assert.ok(Math.abs(obs - esperado) < 5 * sd, `${l.id}: alelo mutado visto em ${pct(obs)} (esperado ${pct(esperado)} ± ${pct(5 * sd)})`)
    // a taxa da porta: obs / frequência do alelo novo
    assert.ok(Math.abs(obs / l.freq[1] - 0.10) < 0.012, `${l.id}: taxa de mutação medida ${pct(obs / l.freq[1])}`)
  }
  const et = GN.MUT * 2 / 3
  assert.ok(Math.abs(tomMudou / N - et) < 5 * Math.sqrt(et * (1 - et) / N), `tom: mudou em ${pct(tomMudou / N)} (esperado ${pct(et)})`)
  medidas.mutacao = linhas.join(' · ') + ` · tom ${pct(tomMudou / N)} (esperado ${pct(et)}) · potros com algum alelo novo ${pct(algum / N)}`
  // sem mutação (4º parâmetro 0) nada muda
  for (let k = 0; k < 2000; k++) assert.deepStrictEqual(GN.potro(puro, puro, rng, 0), puro)
})
test('mutação no rebanho: potros de pais sorteados nas frequências — quantos têm alelo mutado e quantos mudam de pelagem', () => {
  const N = 100000, r = RS.mulberry32(12345); let alguma = 0, mudou = 0, novo = 0
  for (let i = 0; i < N; i++) {
    const f = GN.selvagem(r), m = GN.selvagem(r), seed = (r() * 4294967296) >>> 0
    const a = GN.potro(f, m, RS.mulberry32(seed)), b = GN.potro(f, m, RS.mulberry32(seed), 0)
    if (JSON.stringify(a) !== JSON.stringify(b)) alguma++
    const na = nome(a), nf = nome(f), nm = nome(m)
    if (na !== nome(b)) mudou++
    if (na !== nf && na !== nm) novo++
  }
  medidas.rebanho = `potros com algum alelo mutado ${pct(alguma / N)} · em que a mutação mudou a pelagem ${pct(mudou / N)} · potro com pelagem diferente da dos dois pais ${pct(novo / N)}`
  assert.ok(alguma / N > 0.20 && alguma / N < 0.32, medidas.rebanho)
  assert.ok(mudou / N > 0.08 && mudou / N < 0.20, medidas.rebanho)
})

// ------------------------------------------------------------------------------------------------ o rebanho
test('rebanho: as frequências dos alelos dão a população do estudo (castanho o mais comum, tordilho 9,75%, encantada 2,25%)', () => {
  // exato: todos os genótipos × tom, com a probabilidade de cada um
  const pop = {}; let enc = [0, 0, 0], total = 0
  const genot = (l) => [[[l.alelos[0], l.alelos[0]], l.freq[0] * l.freq[0]], [[l.alelos[0], l.alelos[1]], 2 * l.freq[0] * l.freq[1]], [[l.alelos[1], l.alelos[1]], l.freq[1] * l.freq[1]]];
  (function rec(k, g, p) {
    if (k === L.length) { for (let t = 0; t < 3; t++) { const gg = Object.assign({ tom: t }, g), f = GN.fenotipo(gg, 'fogo'); pop[f.familia] = (pop[f.familia] || 0) + p / 3; total += p / 3 } enc[(g.M[0] === 'm') + (g.M[1] === 'm')] += p; return }
    for (const [al, q] of genot(L[k])) rec(k + 1, Object.assign({}, g, { [L[k].id]: al }), p * q)
  })(0, {}, 1)
  assert.ok(Math.abs(total - 1) < 1e-9)
  const ord = Object.entries(pop).sort((a, b) => b[1] - a[1])
  medidas.rebanhoExato = ord.map(([k, v]) => `${k} ${pct(v)}`).join(' · ') + ` | encanto: natural ${pct(enc[0])}, crina elemental ${pct(enc[1])}, pelagem encantada ${pct(enc[2])}`
  assert.strictEqual(ord[0][0], 'Castanho')
  assert.ok(Math.abs(pop.Tordilho - 0.0975) < 1e-9, 'tordilho ' + pct(pop.Tordilho))
  assert.ok(Math.abs(enc[0] - 0.7225) < 1e-9 && Math.abs(enc[1] - 0.255) < 1e-9 && Math.abs(enc[2] - 0.0225) < 1e-9)
  assert.ok(pop.Preto > 0.09 && pop['Alazão'] > 0.12 && pop.Cremelo < 0.01)
})

// ------------------------------------------------------------------------------------------------ sorteio (passo 11)
const mk = (o) => Object.assign({ uid: 'm1', name: 'A', element: 'fogo', rarity: 'comum', grau: 2, sex: 'm', level: 10, skills: [], potential: { vel: 10, acel: 10, man: 10, forca: 10, est: 10, garra: 10, sorte: 10 },
  palette: { coat: '#c4471d', coatShade: '#7f2a0e', mane: '#ffb02e', accent: '#ffe066' } }, o)
test('passo 11: sequência própria (0x50454C00 + breedCounter), sempre 42 chamadas; mesma seed e pais ⇒ mesmos genes', () => {
  let k = 0
  const cont = (r) => () => { k++; return r() }
  const f = mk({ sex: 'f', uid: 'm2', genes: g0({ E: ['E', 'e'], A: ['A', 'a'], G: ['n', 'G'], M: ['N', 'm'] }) }), m = mk({ genes: g0({ E: ['e', 'e'], C: ['n', 'C'], tom: 2 }) })
  for (let s = 0; s < 500; s++) { k = 0; GN.potro(f.genes, m.genes, cont(RS.mulberry32(s))); assert.strictEqual(k, 42, 'seed ' + s + ': ' + k + ' chamadas') }
  const vistos = new Set()
  for (let bc = 0; bc < 300; bc++) {
    const o = { f, m, seedBase: 4242, breedCounter: bc, nextUid: 9 }, a = B.foal(o), b = B.foal(o)
    assert.deepStrictEqual(a.genes, b.genes); assert.deepStrictEqual(a.palette, b.palette)
    // o potro é exatamente o do Genes.potro com a rng do passo 11
    assert.deepStrictEqual(a.genes, GN.potro(f.genes, m.genes, RS.mulberry32(RS.hash2(4242 >>> 0, 0x50454C00 + bc))), 'breedCounter ' + bc)
    assert.ok(GN.validos(a.genes), JSON.stringify(a.genes))
    // a palette gravada é a cor de livro do fenótipo, na Resurrect 64
    const fen = GN.fenotipo(a.genes, a.element)
    assert.deepStrictEqual(a.palette, GN.paletaDe(fen))
    for (const c of Object.values(a.palette)) assert.ok(R64.has(c.slice(1)), 'palette fora da Resurrect 64: ' + c)
    vistos.add(fen.nome)
  }
  assert.ok(vistos.size >= 8, 'pelagens vistas: ' + [...vistos].join(', '))
  // seedBase negativa ou acima de 32 bits: como os outros passos (>>> 0)
  assert.deepStrictEqual(B.foal({ f, m, seedBase: -1, breedCounter: 3, nextUid: 9 }).genes, B.foal({ f, m, seedBase: 0xFFFFFFFF, breedCounter: 3, nextUid: 9 }).genes)
})
test('passo 11 não mexe nos passos 1 a 10: os genes dos pais só mudam `genes` e `palette` do potro', () => {
  for (let bc = 0; bc < 200; bc++) {
    const base = { seedBase: 99, breedCounter: bc, nextUid: 3 }
    const a = B.foal(Object.assign({ f: mk({ sex: 'f', uid: 'm2' }), m: mk({}) }, base))
    const b = B.foal(Object.assign({ f: mk({ sex: 'f', uid: 'm2', genes: g0({ C: ['C', 'C'] }) }), m: mk({ genes: g0({ E: ['e', 'e'], G: ['G', 'G'] }) }) }, base))
    assert.notDeepStrictEqual(a.genes, b.genes)
    delete a.genes; delete b.genes; delete a.palette; delete b.palette
    assert.deepStrictEqual(a, b, 'breedCounter ' + bc)
  }
})
test('pais sem genes: os do modelo do catálogo (templateId ou id), senão a leitura da paleta (sempre a mesma), senão o rebanho pelo hash', () => {
  const cat = GD.PELAGEM.catalogo
  assert.deepStrictEqual(GN.genesDe({ uid: 'm1', templateId: 'brasa', palette: GD.STARTERS[0].palette }), cat.brasa)
  assert.deepStrictEqual(GN.genesDe(GD.WILD_HORSES[0]), cat['w-faisca'])
  assert.deepStrictEqual(GN.genesDe(Object.assign({}, GD.WILD_HORSES[0], { id: 'w-faisca-b3' })), cat['w-faisca'], 'rival: o id da raia vale pelo modelo')
  const antigo = { uid: 'm7', templateId: null, palette: { coat: '#b27261', coatShade: '#734940', mane: '#b7c284', accent: '#f4e9a9' } }
  assert.deepStrictEqual(GN.genesDe(antigo), GN.genesDe(JSON.parse(JSON.stringify(antigo))))
  assert.deepStrictEqual(GN.genesDe(antigo), GN.lerPaleta(antigo.palette, 'm7').genes)
  assert.ok(GN.validos(GN.genesDe(antigo)))
  // os genes próprios mandam, mesmo com modelo
  const meus = g0({ E: ['e', 'e'] })
  assert.deepStrictEqual(GN.genesDe({ uid: 'm1', templateId: 'brasa', genes: meus }), meus)
  // sem paleta: do rebanho, pelo hash da chave (sempre os mesmos para o mesmo uid; válidos)
  const s1 = GN.genesDe({ uid: 'm31', palette: null }), s2 = GN.genesDe({ uid: 'm31' })
  assert.deepStrictEqual(s1, s2); assert.ok(GN.validos(s1))
  // nunca muta a entrada nem devolve a tabela do catálogo por referência
  const c1 = GN.genesDe({ templateId: 'mare' }); c1.E[0] = 'x'
  assert.deepStrictEqual(GN.genesDe({ templateId: 'mare' }), cat.mare)
  // o potro de dois cavalos antigos nasce com genes e paleta de livro
  const p = B.foal({ f: mk(Object.assign({ sex: 'f' }, antigo)), m: mk({ uid: 'm9', palette: null }), seedBase: 5, breedCounter: 0, nextUid: 40 })
  assert.ok(GN.validos(p.genes)); assert.ok(p.palette && R64.has(p.palette.coat.slice(1)))
})

// ------------------------------------------------------------------------------------------------ marcas, onda 2
// spec, seção "Onda 2": malacara (5º valor da cara) e leopardo, oveiro e salpico (5º a 7º do corpo), no FIM das listas.
// A mutação do corpo sorteia pelos pesos (liso 40, pampa 14, rosilho 14, manta 12, oveiro 8, salpico 6, leopardo 5);
// a da cara e a das patas seguem uniformes. Os cavalos sem marcas próprias (marcasDoId) só sorteiam entre os valores antigos.
const PESOS_CORPO = { liso: 40, malhado: 14, ruao: 14, pintado: 12, oveiro: 8, salpico: 6, leopardo: 5 }
test('marcas onda 2: valores novos no fim das listas, ids antigos no lugar, pesos do corpo da tabela (sem tigrado)', () => {
  const M = GD.MARCAS
  assert.deepStrictEqual(M.cara, ['nenhuma', 'estrela', 'listra', 'frente', 'malacara'])
  assert.deepStrictEqual(M.patas, [0, 1, 2, 3, 4])
  assert.deepStrictEqual(M.corpo, ['liso', 'malhado', 'pintado', 'ruao', 'leopardo', 'oveiro', 'salpico'])
  assert.deepStrictEqual(M.antigas, { cara: 4, patas: 5, corpo: 4 })
  assert.strictEqual(M.mutacao, 0.10)
  assert.strictEqual(M.pesos.corpo.length, M.corpo.length)
  const porId = {}; M.corpo.forEach((v, i) => { porId[v] = M.pesos.corpo[i] })
  assert.deepStrictEqual(porId, PESOS_CORPO)
  assert.ok(!M.corpo.includes('tigrado') && !M.cara.includes('tigrado'))
  assert.ok(!M.pesos.cara && !M.pesos.patas, 'só o corpo tem pesos')
})
test('marcaMutada: numa grade de 99.000 sorteios u o corpo sai exatamente peso/99; cara e patas uniformes', () => {
  const N = 99000, cont = {}, cara = {}, patas = {}
  for (let k = 0; k < N; k++) {
    const u = (k + 0.5) / N
    const v = B.marcaMutada('corpo', u); cont[v] = (cont[v] || 0) + 1
    const c = B.marcaMutada('cara', u); cara[c] = (cara[c] || 0) + 1
    const p = B.marcaMutada('patas', u); patas[p] = (patas[p] || 0) + 1
  }
  for (const [v, w] of Object.entries(PESOS_CORPO)) assert.strictEqual(cont[v], w * 1000, `${v}: ${cont[v]} de ${N}`)
  for (const v of GD.MARCAS.cara) assert.strictEqual(cara[v], N / 5, `cara ${v}: ${cara[v]}`)
  for (const v of GD.MARCAS.patas) assert.strictEqual(patas[v], N / 5, `patas ${v}: ${patas[v]}`)
  assert.strictEqual(B.marcaMutada('corpo', 0), 'liso'); assert.strictEqual(B.marcaMutada('corpo', 0.999999), 'salpico')
})
test('frequência medida: 100.000 potros de pais lisos e sem marca — corpo e cara mutados pelos pesos; o passo 9 segue com 2 sorteios por gene', () => {
  const N = 100000, corpo = {}, corpoMut = {}, cara = {}
  let mutCorpo = 0, mutCara = 0
  const f = mk({ sex: 'f', uid: 'm2', marcas: { cara: 'nenhuma', patas: 0, corpo: 'liso' } }), m = mk({ marcas: { cara: 'nenhuma', patas: 0, corpo: 'liso' } })
  for (let bc = 0; bc < N; bc++) {
    const p = B.foal({ f, m, seedBase: 77, breedCounter: bc, nextUid: 3 })
    // a mesma sequência do passo 9 (2 sorteios por gene): diz se o gene mutou
    const r = RS.mulberry32(RS.hash2(77, 0x4D410000 + bc)), mc = r() < 0.1; r(); r(); r(); const mo = r() < 0.1, pick = r()
    corpo[p.marcas.corpo] = (corpo[p.marcas.corpo] || 0) + 1
    if (mo) { mutCorpo++; corpoMut[p.marcas.corpo] = (corpoMut[p.marcas.corpo] || 0) + 1; assert.strictEqual(p.marcas.corpo, B.marcaMutada('corpo', pick)) }
    else assert.strictEqual(p.marcas.corpo, 'liso')
    if (mc) { mutCara++; cara[p.marcas.cara] = (cara[p.marcas.cara] || 0) + 1 } else assert.strictEqual(p.marcas.cara, 'nenhuma')
  }
  const linhas = []
  for (const [v, w] of Object.entries(PESOS_CORPO)) {
    const esp = w / 99, med = (corpoMut[v] || 0) / mutCorpo
    assert.ok(Math.abs(med - esp) < 0.012, `${v}: medido ${pct(med)}, esperado ${pct(esp)}`)
    const espTotal = (v === 'liso' ? 0.9 : 0) + 0.1 * esp, medTotal = (corpo[v] || 0) / N
    assert.ok(Math.abs(medTotal - espTotal) < 0.003, `${v} no total: ${pct(medTotal)}, esperado ${pct(espTotal)}`)
    linhas.push(`${v} ${pct(med)} (${pct(esp)}) → ${pct(medTotal)} dos potros`)
  }
  for (const v of GD.MARCAS.cara) assert.ok(Math.abs((cara[v] || 0) / mutCara - 0.2) < 0.02, `cara ${v}: ${pct((cara[v] || 0) / mutCara)}`)
  assert.ok(Math.abs(mutCorpo / N - 0.1) < 0.004, 'corpo mutado em ' + pct(mutCorpo / N))
  medidas.pesosCorpo = `${mutCorpo} potros com o corpo mutado (${pct(mutCorpo / N)}): ` + linhas.join(' · ') +
    ` | malacara em ${pct((cara.malacara || 0) / N)} dos potros (${pct((cara.malacara || 0) / mutCara)} das caras mutadas)`
})
test('marcasDoId: cavalo sem marcas próprias nunca ganha valor novo (5.000 chaves), e o resultado é o de antes da onda 2', () => {
  const novos = new Set(['malacara', 'leopardo', 'oveiro', 'salpico'])
  const visto = { cara: new Set(), corpo: new Set() }
  for (let k = 0; k < 5000; k++) {
    const m = B.marcasDoId('m' + k)
    assert.ok(!novos.has(m.cara) && !novos.has(m.corpo), 'chave m' + k + ': ' + JSON.stringify(m))
    visto.cara.add(m.cara); visto.corpo.add(m.corpo)
  }
  assert.strictEqual(visto.cara.size, 4); assert.strictEqual(visto.corpo.size, 4)
  // a mesma conta da lista antiga (4 caras, 5 patas, 4 corpos) — o sorteio da chave não mudou
  const antigo = (chave) => {
    let h = 0x811c9dc5 >>> 0; const s = String(chave)
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
    const r = RS.mulberry32(h)
    return { cara: ['nenhuma', 'estrela', 'listra', 'frente'][Math.floor(r() * 4)], patas: [0, 1, 2, 3, 4][Math.floor(r() * 5)], corpo: ['liso', 'malhado', 'pintado', 'ruao'][Math.floor(r() * 4)] }
  }
  for (let k = 0; k < 2000; k++) assert.deepStrictEqual(B.marcasDoId('m' + k), antigo('m' + k), 'chave m' + k)
})

// ------------------------------------------------------------------------------------------------ catálogo
// a pelagem que a cor de hoje de cada um dos 15 indica (a folha 7 do estudo A; os tordilhos na fase que a cor mostra)
const LEITURA = {
  brasa: 'Alazão claro de crina de fogo', mare: 'Tordilho claro de crina de água', ipe: 'Castanho de crina de grama',
  'w-faisca': 'Palomino escuro', 'w-lambari': 'Tordilho claro', 'w-capim': 'Encantada (grama)', 'w-ticao': 'Preto de crina de fogo',
  'w-garoa': 'Tordilho claro', 'w-mandacaru': 'Gateado de crina de grama', 'w-ventania': 'Tordilho claro', 'w-pororoca': 'Encantada escura (água)',
  'w-fogareu': 'Alazão de crina de fogo', 'w-jequitiba': 'Alazão tostado de crina de grama', 'w-boitata': 'Preto de crina de fogo', 'w-iara': 'Encantada escura (água)'
}
test('catálogo: os 15 cavalos têm genes fixos válidos, e a leitura da paleta de cada um dá a mesma pelagem (a da folha 7 do estudo)', () => {
  const todos = GD.STARTERS.concat(GD.WILD_HORSES), linhas = []
  assert.strictEqual(todos.length, 15)
  assert.deepStrictEqual(Object.keys(GD.PELAGEM.catalogo).sort(), todos.map((h) => h.id).sort())
  for (const h of todos) {
    const fixos = GD.PELAGEM.catalogo[h.id], lido = GN.lerPaleta(h.palette, h.id)
    assert.ok(GN.validos(fixos), h.id + ': genes fixos inválidos')
    assert.deepStrictEqual(GN.sanear(fixos), fixos, h.id + ': alelos fora da ordem do gene')
    assert.strictEqual(GN.fenotipo(lido.genes, h.element).nome, LEITURA[h.id], h.id + ': leitura da paleta')
    assert.strictEqual(GN.fenotipo(fixos, h.element).nome, LEITURA[h.id], h.id + ': genes fixos')
    assert.deepStrictEqual(fixos, lido.genes, h.id + ': os genes fixos são os lidos da paleta (o alelo escondido pelo hash do id)')
    assert.strictEqual(GN.nomeDe(h), LEITURA[h.id])
    // o modelo do catálogo NÃO ganha o campo genes (ele é copiado para os rivais e para a sala) e não tem receita própria
    assert.ok(!('genes' in h), h.id + ': o modelo não pode ter o campo genes')
    assert.strictEqual(GN.receitaDe(h), null, h.id + ': o catálogo é desenhado pela paleta')
    linhas.push(`${h.name}: ${LEITURA[h.id]} [${GN.texto(fixos)}]`)
  }
  medidas.catalogo = linhas
})
test('leitura da paleta: cores naturais de livro voltam para a própria pelagem; determinística pela chave', () => {
  const casos = [g0({}), g0({ tom: 0 }), g0({ tom: 2 }), g0({ E: ['e', 'e'] }), g0({ E: ['e', 'e'], tom: 2 }), g0({ A: ['a', 'a'] }), g0({ E: ['e', 'e'], C: ['n', 'C'] }), g0({ C: ['n', 'C'] }),
    g0({ E: ['e', 'e'], C: ['C', 'C'] }), g0({ D: ['n', 'D'] }), g0({ G: ['n', 'G'] }), g0({ G: ['n', 'G'], tom: 0 }), g0({ G: ['n', 'G'], tom: 2 }), g0({ M: ['m', 'm'] }), g0({ E: ['e', 'e'], F: ['f', 'f'] })]
  for (const g of casos) for (const el of ['fogo', 'agua', 'grama']) {
    const fen = GN.fenotipo(g, el), lido = GN.lerPaleta(GN.paletaDe(fen), 'x1'), de = GN.fenotipo(lido.genes, el)
    assert.strictEqual(de.familia, fen.familia, `${fen.nome} (${el}) lido como ${de.nome}`)
    assert.deepStrictEqual(lido.genes, GN.lerPaleta(GN.paletaDe(fen), 'x1').genes)
    assert.ok(GN.validos(lido.genes))
  }
})

// ------------------------------------------------------------------------------------------------ save
test('save: genes válidos ficam (alelos na ordem do gene); inválidos ou ausentes não existem; save antigo não ganha o campo', () => {
  assert.deepStrictEqual(GN.sanear({ E: ['e', 'E'], A: ['a', 'A'], C: ['C', 'n'], D: ['n', 'n'], G: ['n', 'G'], Z: ['n', 'n'], F: ['f', 'F'], M: ['m', 'N'], tom: 2, lixo: 1 }),
    { E: ['E', 'e'], A: ['A', 'a'], C: ['n', 'C'], D: ['n', 'n'], G: ['n', 'G'], Z: ['n', 'n'], F: ['F', 'f'], M: ['N', 'm'], tom: 2 })
  for (const ruim of [null, undefined, 7, 'E/e', [], {}, g0({ E: ['E'] }), g0({ E: ['E', 'x'] }), g0({ tom: 3 }), g0({ tom: 1.5 }), g0({ tom: '1' }), g0({ A: 'Aa' }), g0({ M: ['N', 'm', 'm'] }), (() => { const g = g0({}); delete g.Z; return g })()]) {
    assert.strictEqual(GN.sanear(ruim), null, JSON.stringify(ruim)); assert.strictEqual(GN.validos(ruim), false)
  }
  const ctx = { dev: false, seedNova: () => 7, hojeDia: () => IT.diaLocal(2026, 11, 7), agoraMin: () => 5000 }
  const st = JSON.parse(JSON.stringify(SV.novo('brasa', ctx)))
  assert.ok(st && st.mounts.length === 1, 'save novo com montaria')
  const potro = B.foal({ f: Object.assign({}, st.mounts[0], { sex: 'f' }), m: Object.assign({}, st.mounts[0], { sex: 'm' }), seedBase: 7, breedCounter: 0, nextUid: 2 })
  potro.equip = {}; potro.alloc = null; potro.respecFree = true
  st.mounts.push(potro); st.nextUid = 3
  const antes = JSON.stringify(st.mounts[0])
  const s1 = SV.sanear(JSON.parse(JSON.stringify(st)), ctx).state
  assert.strictEqual(s1.mounts.length, 2)
  assert.ok(!('genes' in s1.mounts[0]), 'a montaria antiga não ganha genes')
  assert.deepStrictEqual(s1.mounts[1].genes, potro.genes); assert.deepStrictEqual(s1.mounts[1].palette, potro.palette)
  // sanear de novo não muda nada (idempotente), e a montaria antiga fica como estava
  const s2 = SV.sanear(JSON.parse(JSON.stringify(s1)), ctx).state
  assert.deepStrictEqual(s2.mounts, s1.mounts)
  assert.strictEqual(JSON.stringify(s1.mounts[0]), antes, 'a montaria antiga mudou')
  // genes estragados: o cavalo fica, sem o campo (volta a ser desenhado pela palette)
  const ruim = JSON.parse(JSON.stringify(s1)); ruim.mounts[1].genes = { E: ['E', 'q'] }
  const s3 = SV.sanear(ruim, ctx).state
  assert.strictEqual(s3.mounts.length, 2); assert.ok(!('genes' in s3.mounts[1])); assert.deepStrictEqual(s3.mounts[1].palette, potro.palette)
})

// ------------------------------------------------------------------------------------------------ fenótipos e receitas
test('fenótipo: todo genótipo × tom × elemento tem nome, receita na Resurrect 64 e paleta de livro; as pelagens da spec existem', () => {
  const nomes = new Set(), chaves = new Set(), genot = (l) => [[l.alelos[0], l.alelos[0]], [l.alelos[0], l.alelos[1]], [l.alelos[1], l.alelos[1]]]
  const cor = (c, onde) => assert.ok(typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c) && R64.has(c.slice(1)), `${onde}: ${c} fora da Resurrect 64`);
  (function rec(k, g) {
    if (k === L.length) {
      for (let t = 0; t < 3; t++) for (const el of ['fogo', 'agua', 'grama']) {
        const f = GN.fenotipo(Object.assign({ tom: t }, g), el), r = f.receita
        assert.ok(f.nome && f.familia, 'sem nome'); nomes.add(f.nome); chaves.add(r.chave)
        cor(r.coat, f.nome); cor(r.mane, f.nome + ' crina'); assert.strictEqual(r.rampa.length, 4); r.rampa.forEach((c) => cor(c, f.nome + ' rampa'))
        assert.strictEqual(r.rampa[1], r.coat, f.nome + ': a base da rampa é a cor de livro')
        if (r.pontas) { assert.strictEqual(r.pontas.rampa.length, 4); r.pontas.rampa.forEach((c) => cor(c, f.nome + ' pontas')); assert.ok(r.pontas.alto >= 0 && r.pontas.alto <= 0.4) }
        if (r.rodado) { assert.strictEqual(r.rodado.length, 4); r.rodado.forEach((c) => cor(c, f.nome + ' rodado')) }
        if (r.focinho) cor(r.focinho, f.nome + ' focinho')
        const p = GN.paletaDe(f); assert.deepStrictEqual(Object.keys(p), ['coat', 'coatShade', 'mane', 'accent']); Object.values(p).forEach((c) => cor(c, f.nome + ' palette'))
        assert.strictEqual(p.coat, r.coat); assert.strictEqual(p.mane, r.mane)
      }
      return
    }
    for (const al of genot(L[k])) rec(k + 1, Object.assign({}, g, { [L[k].id]: al }))
  })(0, {})
  for (const n of ['Castanho claro', 'Castanho', 'Castanho zaino', 'Alazão claro', 'Alazão', 'Alazão tostado', 'Alazão de crina clara', 'Preto', 'Palomino', 'Palomino escuro', 'Baio', 'Baio escuro', 'Cremelo', 'Perlino', 'Creme fumaça',
    'Gateado', 'Lobuno', 'Gateado ruivo', 'Prata', 'Castanho prateado', 'Tordilho ferro', 'Tordilho rodado', 'Tordilho claro', 'Encantada (fogo)', 'Encantada clara (água)', 'Encantada escura (grama)', 'Castanho zaino de crina de fogo', 'Tordilho rodado de crina de água'])
    assert.ok(nomes.has(n), 'falta a pelagem "' + n + '"')
  medidas.pelagens = `${nomes.size} nomes de pelagem e ${chaves.size} receitas de desenho distintas nos 3 elementos`
  // a tabela da spec, ponto a ponto
  const R = (g, el) => GN.fenotipo(g, el || 'fogo').receita, PRETO = ['#625565', '#3e3546', '#2e222f', '#2e222f']
  assert.deepStrictEqual(R(g0({})).rampa, ['#cd683d', '#9e4539', '#6e2727', '#45293f']); assert.strictEqual(R(g0({})).mane, '#2e222f'); assert.deepStrictEqual(R(g0({})).pontas.rampa, PRETO)
  assert.strictEqual(R(g0({ tom: 0 })).coat, '#cd683d'); assert.strictEqual(R(g0({ tom: 2 })).coat, '#6e2727')
  assert.deepStrictEqual([0, 1, 2].map((t) => R(g0({ E: ['e', 'e'], tom: t })).coat), ['#cd683d', '#b33831', '#6e2727']); assert.strictEqual(R(g0({ E: ['e', 'e'] })).pontas, null)
  assert.strictEqual(R(g0({ E: ['e', 'e'], F: ['f', 'f'] })).mane, '#fbb954')
  assert.strictEqual(R(g0({ A: ['a', 'a'] })).coat, '#3e3546'); assert.strictEqual(R(g0({ A: ['a', 'a'] })).pontas, null)
  assert.strictEqual(R(g0({ E: ['e', 'e'], C: ['n', 'C'] })).coat, '#fbb954'); assert.strictEqual(R(g0({ E: ['e', 'e'], C: ['n', 'C'] })).mane, '#ffffff')
  assert.strictEqual(R(g0({ C: ['n', 'C'] })).coat, '#fbb954'); assert.deepStrictEqual(R(g0({ C: ['n', 'C'] })).pontas.rampa, PRETO)
  assert.deepStrictEqual(R(g0({ E: ['e', 'e'], C: ['C', 'C'] })).rampa, ['#ffffff', '#ffffff', '#fdcbb0', '#fca790']); assert.strictEqual(R(g0({ E: ['e', 'e'], C: ['C', 'C'] })).focinho, '#fca790')
  assert.strictEqual(R(g0({ D: ['n', 'D'] })).coat, '#ab947a'); assert.deepStrictEqual(R(g0({ D: ['n', 'D'] })).pontas.rampa, PRETO)
  assert.strictEqual(R(g0({ A: ['a', 'a'], Z: ['n', 'Z'] })).coat, '#694f62'); assert.strictEqual(R(g0({ A: ['a', 'a'], Z: ['n', 'Z'] })).mane, '#c7dcd0')
  assert.strictEqual(R(g0({ Z: ['n', 'Z'] })).mane, '#c7dcd0'); assert.strictEqual(R(g0({ E: ['e', 'e'], Z: ['Z', 'Z'] })).mane, '#6e2727', 'a prata não aparece em alazão')
  const rod = R(g0({ G: ['n', 'G'] })); assert.strictEqual(rod.coat, '#7f708a'); assert.deepStrictEqual(rod.rodado, ['#c7dcd0', '#9babb2', '#7f708a', '#625565'])
  assert.strictEqual(R(g0({ G: ['n', 'G'], tom: 2 })).coat, '#625565'); assert.strictEqual(R(g0({ G: ['n', 'G'], tom: 2 })).rodado, null)
  assert.deepStrictEqual(R(g0({ G: ['G', 'G'], tom: 0 })).rampa, ['#ffffff', '#ffffff', '#c7dcd0', '#9babb2'])
  assert.deepStrictEqual(['fogo', 'agua', 'grama'].map((el) => R(g0({ M: ['m', 'm'] }), el).coat), ['#ae2334', '#4d65b4', '#547e64'])
  assert.deepStrictEqual(['fogo', 'agua', 'grama'].map((el) => R(g0({ M: ['N', 'm'] }), el).mane), ['#f79617', '#8fd3ff', '#91db69'])
  // elemento desconhecido: natural (sem crina elemental que não existe)
  assert.ok(GN.fenotipo(g0({ M: ['m', 'm'] }), 'neutro').nome.length > 0)
})
test('receita: só o cavalo com genes próprios tem receita (quem não tem é desenhado pela palette); nome da pelagem para todos', () => {
  const potro = { uid: 'm5', templateId: null, element: 'agua', genes: g0({ C: ['n', 'C'] }), palette: GN.paletaDe(GN.fenotipo(g0({ C: ['n', 'C'] }), 'agua')) }
  assert.strictEqual(GN.receitaDe(potro).chave, GN.fenotipo(potro.genes, 'agua').receita.chave)
  assert.strictEqual(GN.nomeDe(potro), 'Baio')
  assert.strictEqual(GN.receitaDe({ uid: 'm5', palette: potro.palette }), null)
  assert.strictEqual(GN.receitaDe({ uid: 'm5', genes: { E: ['E'] } }), null)
  assert.strictEqual(GN.receitaDe(null), null)
  assert.strictEqual(GN.nomeDe({ uid: 'm1', templateId: 'mare', element: 'agua' }), 'Tordilho claro de crina de água')
})

// ------------------------------------------------------------------------------------------------ desenho
test('desenho: cavalo SEM genes é pixel a pixel o do commit anterior (catálogo, rival, montaria do catálogo e potros antigos; 26 quadros × sol e chuva)', () => {
  const ref = referencia().hashes, cs = casosAntigos(), dif = []
  assert.strictEqual(cs.length, Object.keys(ref).length)
  for (const c of cs) {
    assert.ok(!opcoesDe(c.cavalo).pelagem, c.nome + ': cavalo sem genes com receita de pelagem')
    if (hashDe(c.cavalo) !== ref[c.nome]) dif.push(c.nome)
  }
  medidas.antigos = `${cs.length} cavalos sem genes iguais à referência`
  assert.deepStrictEqual(dif, [], 'desenho diferente do commit anterior')
})
const moldes = {}
function quadro(porte, q) {
  const chave = `${porte}-lisa`
  const M = moldes[porte] || (moldes[porte] = { J: JSON.parse(readFileSync(join(DIR, `molde-${chave}.json`), 'utf8')), P: JSON.parse(readFileSync(join(DIR, 'pelagem.json'), 'utf8')).moldes[chave], q: {} })
  if (M.q[q]) return M.q[q]
  if (!M.J0) M.J0 = Marcas.juntasDe(M.P.repouso)
  const idx = lerPapeis(join(DIR, `molde-${chave}-${q}.png`)), cru = M.P.quadros[q], J = Marcas.juntasDe(cru.j)
  return (M.q[q] = { idx, anc: { ...M.J.ancoras[q], larguraUtil: M.J.larguraUtil }, J, J0: M.J0, rot: Marcas.rotulosDe(cru.rot, W * H), corpo: Marcas.mapaCorpo(Marcas.mascaraCorpo(idx, W, H, /-/.test(q) ? 0 : 1), W, H, J, M.J0) })
}
const pinta = (porte, q, o) => { const Q = quadro(porte, q); return { Q, P: Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, { J: Q.J, J0: Q.J0, rot: Q.rot, corpo: Q.corpo }) } }
const opc = (genes, el, extra) => Object.assign({ palette: GN.paletaDe(GN.fenotipo(genes, el)), pelagem: GN.fenotipo(genes, el).receita, element: el, silks: '#f2c230', marcas: { cara: 'nenhuma', patas: 0, corpo: 'liso' }, semente: 77, joquei: { padrao: 'liso', capacete: null } }, extra || {})
test('desenho: cavalo COM genes — a rampa, a crina e as pontas da receita, tudo na Resurrect 64 (pelagens × marcas × sol, chuva e noite, 3 portes)', () => {
  const fora = new Set(), GS = [g0({}), g0({ tom: 2 }), g0({ E: ['e', 'e'], F: ['f', 'f'] }), g0({ A: ['a', 'a'] }), g0({ C: ['n', 'C'] }), g0({ E: ['e', 'e'], C: ['C', 'C'] }), g0({ C: ['C', 'C'] }), g0({ D: ['n', 'D'] }), g0({ A: ['a', 'a'], Z: ['n', 'Z'] }),
    g0({ G: ['n', 'G'] }), g0({ G: ['n', 'G'], tom: 0 }), g0({ G: ['n', 'G'], tom: 2 }), g0({ M: ['m', 'm'] }), g0({ M: ['N', 'm'], tom: 0 })]
  const MS = [{ cara: 'nenhuma', patas: 0, corpo: 'liso' }, { cara: 'frente', patas: 4, corpo: 'malhado' }, { cara: 'listra', patas: 2, corpo: 'pintado' }, { cara: 'estrela', patas: 3, corpo: 'ruao' }]
  for (const porte of ['padrao', 'esguio', 'robusto']) for (const q of ['galope-0', 'esforco-7', 'parado', 'retrato']) for (const g of GS) for (const marcas of MS) for (const clima of [null, 'chuva', 'noite']) {
    const { Q, P } = pinta(porte, q, opc(g, 'agua', { marcas, clima }))
    for (let i = 0; i < W * H; i++) { const c = P.cores[P.ind[i]]; if (Q.idx[i] && !c) fora.add(`sem cor no índice ${P.ind[i]}`); else if (c && !R64.has(c.slice(1).toLowerCase())) fora.add(c) }
  }
  assert.deepStrictEqual([...fora], [])
  // a rampa do corpo e da crina saem da receita
  const cast = opc(g0({}), 'fogo'), A = pinta('padrao', 'galope-3', cast).P
  assert.deepStrictEqual([A.cores[16], A.cores[2], A.cores[3], A.cores[17]], cast.pelagem.rampa)
  assert.strictEqual(A.cores[4], '#2e222f')
  const cre = opc(g0({ E: ['e', 'e'], C: ['C', 'C'] }), 'fogo'), C = pinta('padrao', 'galope-3', cre).P
  assert.deepStrictEqual([C.cores[16], C.cores[2], C.cores[3], C.cores[17]], ['#ffffff', '#ffffff', '#fdcbb0', '#fca790'])
  assert.strictEqual(C.cores[26], '#fca790', 'focinho rosado do cremelo')
  // as pontas: índices 32–35 só em pernas (do rótulo de perna), nas 4; sem pontas, nenhum
  const usa = (P, a, b) => { let n = 0; for (const v of P.ind) if (v >= a && v <= b) n++; return n }
  assert.deepStrictEqual(A.cores.slice(32, 36), ['#625565', '#3e3546', '#2e222f', '#2e222f'])
  assert.ok(usa(A, 32, 35) > 40, 'castanho: ' + usa(A, 32, 35) + ' px de pontas')
  assert.strictEqual(usa(pinta('padrao', 'galope-3', opc(g0({ E: ['e', 'e'] }), 'fogo')).P, 32, 39), 0, 'alazão: sem pontas nem rodas')
  // a receita vale também sem a palette (o desenho segue os genes) e entra na chave do cache
  const semPal = pinta('padrao', 'galope-3', Object.assign({}, cast, { palette: { coat: '#00ff00', coatShade: '#00aa00', mane: '#0000ff', accent: '#ab947a' } })).P
  assert.deepStrictEqual(semPal.cores.slice(0, 20), A.cores.slice(0, 20))
})
test('pontas: calçado preto por junta nas 4 pernas (0 trocas, 0 soltos), só do rótulo de perna para baixo; o calçado branco fica por cima', () => {
  const PT = Marcas.PELAGEM_COD.pontas, ehPonta = (c) => c >= PT && c < PT + 4, pelo = (v) => v === 2 || v === 3
  let soltos = 0, minimo = Infinity
  for (const porte of ['padrao', 'esguio', 'robusto']) for (const q of ['galope', 'esforco'].flatMap((c) => Array.from({ length: 12 }, (_, f) => `${c}-${f}`)).concat(['parado', 'retrato'])) {
    const Q = quadro(porte, q), rec = GN.fenotipo(g0({}), 'fogo').receita, sb = Sprites.sombreiaPelagem(Q.idx, W, H)
    const cam = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, { cara: 'nenhuma', patas: 0, corpo: 'liso' }, 5, Q, { sb, pelagem: rec }); let n = 0; const pernas = new Set(), rotuladas = [0, 0, 0, 0, 0]
    for (let i = 0; i < W * H; i++) if (pelo(Q.idx[i]) && Q.rot[i] >= 1 && Q.rot[i] <= 4) rotuladas[Q.rot[i]]++
    for (let i = 0; i < W * H; i++) {
      if (!ehPonta(cam[i])) continue
      n++
      assert.ok(pelo(Q.idx[i]), `${porte}/${q}: ponta fora da pelagem`)
      assert.ok(Q.rot[i] >= 1 && Q.rot[i] <= 4, `${porte}/${q}: ponta fora da zona das pernas em ${i % W},${(i / W) | 0}`)
      pernas.add(Q.rot[i])
      assert.strictEqual(cam[i] - PT, sb[i] === 16 ? 0 : sb[i] === 2 ? 1 : sb[i] === 3 ? 2 : 3, `${porte}/${q}: degrau da ponta`)
      let viz = 0; for (const d of [-1, 1, -W, W]) if (ehPonta(cam[i + d])) viz++
      if (!viz) soltos++
    }
    // toda perna à vista (12 px ou mais de pelagem com o rótulo dela) tem pontas
    for (let r = 1; r <= 4; r++) if (rotuladas[r] >= 12) assert.ok(pernas.has(r), `${porte}/${q}: a perna ${r} (${rotuladas[r]} px à vista) ficou sem pontas`)
    if (/-/.test(q)) { minimo = Math.min(minimo, n); assert.ok(pernas.size >= 2, `${porte}/${q}: pontas em ${pernas.size} pernas`) }
    // com calçado alto nos quatro, o branco cobre as pontas da canela (o que sobra de ponta fica acima do calçado)
    const com = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, { cara: 'nenhuma', patas: 4, corpo: 'liso' }, 5, Q, { sb, pelagem: rec }), so = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, { cara: 'nenhuma', patas: 4, corpo: 'liso' }, 5, Q, { sb })
    for (let i = 0; i < W * H; i++) if (so[i]) assert.strictEqual(com[i], so[i], `${porte}/${q}: o calçado, o casco ou o focinho mudou com as pontas em ${i % W},${(i / W) | 0}`)
  }
  medidas.pontas = `mínimo de ${minimo} px de pontas por quadro de galope; ${soltos} pixels de ponta soltos`
  assert.strictEqual(soltos, 0, soltos + ' pixels de ponta soltos'); assert.ok(minimo >= 30, 'pontas com só ' + minimo + ' px num quadro')
})

test('rosilho com pontas: da divisa do rosilho para baixo a perna é ponta (não sobra faixa na cor de base); o calçado alto ainda esconde as pontas', () => {
  const PT = Marcas.PELAGEM_COD.pontas, RU = Marcas.PELAGEM_COD.ruao, ehPonta = (c) => c >= PT && c < PT + 4, ehRuao = (c) => c >= RU && c < RU + 4, pelo = (v) => v === 2 || v === 3
  let faixa = 0, pontasAcima = 0, maxTronco = 0
  for (const porte of ['padrao', 'esguio', 'robusto']) for (const q of ['galope', 'esforco'].flatMap((c) => Array.from({ length: 12 }, (_, f) => `${c}-${f}`)).concat(['parado', 'retrato'])) {
    const Q = quadro(porte, q), rec = GN.fenotipo(g0({}), 'fogo').receita, sb = Sprites.sombreiaPelagem(Q.idx, W, H)
    const cam = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, { cara: 'nenhuma', patas: 0, corpo: 'ruao' }, 5, Q, { sb, pelagem: rec })
    // na zona das pernas (o rótulo de perna) todo pixel de pelagem é ponta: nenhum fica na cor de base, nenhum vira ruão
    for (let i = 0; i < W * H; i++) if (pelo(Q.idx[i]) && Q.rot[i] >= 1 && Q.rot[i] <= 4) { if (!ehPonta(cam[i])) faixa++; assert.ok(!ehRuao(cam[i]), `${porte}/${q}: ruão na zona das pernas`) }
    // a ponta fica na perna: nunca no pescoço nem na cabeça; do tronco, só o resto de borda que a limpeza da divisa deu à
    // perna (pedaços com menos de MIN_PEDACO px), poucos pixels por quadro
    let noTronco = 0
    for (let i = 0; i < W * H; i++) if (ehPonta(cam[i])) {
      const pt = Q.corpo.parte[i], rotulo = Q.rot[i] >= 1 && Q.rot[i] <= 4
      assert.ok(rotulo || (pt !== 2 && pt !== 3), `${porte}/${q}: ponta no pescoço ou na cabeça em ${i % W},${(i / W) | 0}`)
      if (!rotulo) { pontasAcima++; if (pt !== 4 && pt !== 5 && pt !== 6) noTronco++ }
    }
    maxTronco = Math.max(maxTronco, noTronco)
    // com calçado alto nos quatro as pontas somem (o branco chega perto do alto delas): a perna fica como a do rosilho sem genes
    const alto = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, { cara: 'nenhuma', patas: 4, corpo: 'ruao' }, 5, Q, { sb, pelagem: rec }), so = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, { cara: 'nenhuma', patas: 4, corpo: 'ruao' }, 5, Q, { sb })
    for (let i = 0; i < W * H; i++) assert.strictEqual(alto[i], so[i], `${porte}/${q}: rosilho de calçado alto mudou com as pontas em ${i % W},${(i / W) | 0}`)
  }
  medidas.rosilhoPontas = `${faixa} pixels de perna na cor de base; ${pontasAcima} pixels de ponta acima do rótulo de perna (a parte de cima da perna, até a divisa), dos quais no máximo ${maxTronco} por quadro em pixels do tronco`
  assert.ok(maxTronco <= 12, 'ponta em ' + maxTronco + ' pixels do tronco num quadro')
  assert.strictEqual(faixa, 0, faixa + ' pixels de perna na cor de base num rosilho com pontas')
})

console.log('\nmedidas:')
if (medidas.castanho) console.log('  castanho (E/e A/a) × igual: ' + Object.entries(medidas.castanho).map(([k, v]) => `${pct(v)} ${k}`).join(' · '))
if (medidas.palomino) console.log('  palomino × palomino: ' + Object.entries(medidas.palomino).map(([k, v]) => `${pct(v)} ${k}`).join(' · '))
if (medidas.mutacao) console.log('  mutação (200.000 potros de pais puros; alelo novo visto): ' + medidas.mutacao)
if (medidas.pesosCorpo) console.log('  marcas mutadas (100.000 potros de pais lisos; medido (esperado) → total): ' + medidas.pesosCorpo)
if (medidas.rosilhoPontas) console.log('  rosilho com pontas: ' + medidas.rosilhoPontas)
if (medidas.rebanho) console.log('  rebanho (100.000 potros): ' + medidas.rebanho)
if (medidas.rebanhoExato) console.log('  população do rebanho (exata, por família): ' + medidas.rebanhoExato)
if (medidas.pelagens) console.log('  ' + medidas.pelagens)
if (medidas.pontas) console.log('  pontas: ' + medidas.pontas)
if (medidas.antigos) console.log('  ' + medidas.antigos)
if (medidas.catalogo) { console.log('  leitura do catálogo:'); for (const l of medidas.catalogo) console.log('    ' + l) }
console.log(`\n${count - fails}/${count} ok`)
process.exit(fails ? 1 : 0)
