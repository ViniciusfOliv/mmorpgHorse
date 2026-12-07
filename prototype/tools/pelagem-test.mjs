// prototype/tools/pelagem-test.mjs — node prototype/tools/pelagem-test.mjs   (sem rede, ~3 s)
// Testes da pelagem híbrida (2026-12-06): o dado do build (novos96/pelagem.json), o mapa do corpo e a camada das marcas
// (src/marcas.js, camadaPelagem) e a pintura do jogo (Sprites._pinturaMolde), nos 3 portes. Os critérios são os do
// estudo aprovado pelo dono:
//   malhas   o centro de cada malha, no referencial do tronco, não sai mais de 1,5 px do lugar nos 24 quadros;
//   bordas   0 pixels brancos soltos, 0 furos de 1 px e 0 ilhas com menos de MIN_ILHA px nas malhas;
//   calçados 0 trocas de perna (calçado de traseira em dianteira ou o contrário), 0 pedaços de 1 ou 2 px de um tom
//            encostados no outro, 0 cascos escuros sob calçado e 0 cascos claros sem calçado;
//   cores    todo pixel pintado é da Resurrect 64 (castanho, preto e baio × todas as marcas × sol, chuva e noite).
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gerar, texto, lerPapeis, ARQ, DIR, W, H } from './pelagem-dados.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url)
const Marcas = req('../src/marcas.js'), Sprites = req('../src/sprites.js'), GD = req('../src/data.js')
const { PERNAS, PARTE, MALHA, BRANCOS } = Marcas
const PORTES = ['padrao', 'esguio', 'robusto'], CICLOS = ['galope', 'esforco'], N = 12
const R64 = new Set(('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0').split(' '))

let fails = 0, count = 0
function test(name, fn) {
  count++
  try { fn(); console.log('ok   ' + name) } catch (e) { fails++; console.log('FAIL ' + name + '\n     ' + e.message) }
}

const PEL = JSON.parse(readFileSync(ARQ, 'utf8'))
const moldes = {}
function molde(porte) {
  if (moldes[porte]) return moldes[porte]
  const chave = `${porte}-lisa`, J = JSON.parse(readFileSync(join(DIR, `molde-${chave}.json`), 'utf8')), P = PEL.moldes[chave]
  return (moldes[porte] = { chave, J, P, J0: Marcas.juntasDe(P.repouso), q: {} })
}
/** um quadro pronto: { idx, anc, J, J0, rot, corpo (o mapa do corpo, com tau e dono) } */
function quadro(porte, q) {
  const M = molde(porte)
  if (M.q[q]) return M.q[q]
  const idx = lerPapeis(join(DIR, `molde-${M.chave}-${q}.png`)), cru = M.P.quadros[q], J = Marcas.juntasDe(cru.j)
  const corpo = Marcas.mapaCorpo(Marcas.mascaraCorpo(idx, W, H, /-/.test(q) ? 0 : 1), W, H, J, M.J0, true)
  return (M.q[q] = { idx, anc: { ...M.J.ancoras[q], larguraUtil: M.J.larguraUtil }, J, J0: M.J0, rot: Marcas.rotulosDe(cru.rot, W * H), corpo, T: Marcas.troncoDe(J) })
}
const camada = (Q, marcas, semente, tomLonge) => Marcas.camadaPelagem(Q.idx, W, H, Q.anc, marcas, semente, Q, { tomLonge })
const pelo = (v) => v === 2 || v === 3, branco = (c) => c >= 1 && c <= 4
const dSeg = (px, py, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1e-9; let t = ((px - a[0]) * vx + (py - a[1]) * vy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy) }
const todosQuadros = () => CICLOS.flatMap((c) => Array.from({ length: N }, (_, f) => `${c}-${f}`))

// ------------------------------------------------------------------------------------------------ o dado do build
test('dado: novos96/pelagem.json está em dia com os moldes, os esqueletos e as anotações', () => {
  assert.strictEqual(readFileSync(ARQ, 'utf8').replace(/\r\n/g, '\n'), texto(gerar().dado), 'rode  node prototype/tools/pelagem-dados.mjs')
})
test('dado: 3 moldes × (12 de galope + 12 de esforço + parado + retrato), 22 juntas e rótulos só no cavalo', () => {
  assert.deepStrictEqual(PEL.juntas, Marcas.JUNTAS)
  for (const porte of PORTES) {
    const M = molde(porte)
    assert.strictEqual(Object.keys(M.P.quadros).length, 2 * N + 2, porte)
    assert.strictEqual(M.P.repouso.length, 44)
    for (const q of [...todosQuadros(), 'parado', 'retrato']) {
      const Q = quadro(porte, q)
      assert.strictEqual(M.P.quadros[q].j.length, 44, `${porte}/${q}`)
      for (let i = 0; i < W * H; i++) {
        const r = Q.rot[i], v = Q.idx[i]
        if (r >= 1 && r <= 4) assert.ok(v === 1 || pelo(v), `${porte}/${q}: rótulo de perna fora da pelagem e do contorno em ${i % W},${(i / W) | 0}`)
        if (r >= 5) assert.strictEqual(v, 6, `${porte}/${q}: rótulo de casco/focinho fora do papel 6`)
        if (v === 6 && /-/.test(q)) assert.ok(r >= 5, `${porte}/${q}: papel 6 sem rótulo em ${i % W},${(i / W) | 0}`)
      }
    }
  }
})
test('ids das marcas (GameData.MARCAS) são os de sempre e os calçados seguem a tabela do dono', () => {
  assert.deepStrictEqual(GD.MARCAS.cara, ['nenhuma', 'estrela', 'listra', 'frente'])
  assert.deepStrictEqual(GD.MARCAS.patas, [0, 1, 2, 3, 4])
  assert.deepStrictEqual(GD.MARCAS.corpo, ['liso', 'malhado', 'pintado', 'ruao'])
  // 0 nenhum · 1 dois traseiros baixos · 2 quatro baixos · 3 dois traseiros altos · 4 quatro altos (pernas 0 e 2 = traseiras)
  const C = Marcas.CALCADOS, tem = (p) => C[p] ? C[p].map((v) => v != null) : [false, false, false, false]
  assert.deepStrictEqual([0, 1, 2, 3, 4].map(tem), [[false, false, false, false], [true, false, true, false], [true, true, true, true], [true, false, true, false], [true, true, true, true]])
  assert.ok(C[3][0] > C[1][0] && C[4][1] > C[2][1], 'o alto sobe mais que o baixo')
  for (const porte of PORTES) for (const q of ['galope-2', 'esforco-5']) {
    const Q = quadro(porte, q), nb = [0, 1, 2, 3, 4].map((p) => { const c = camada(Q, { cara: 'nenhuma', patas: p, corpo: 'liso' }, 1), por = [0, 0, 0, 0]; for (let i = 0; i < W * H; i++) if (branco(c[i])) por[Q.rot[i] - 1]++; return por })
    assert.deepStrictEqual(nb[0], [0, 0, 0, 0], `${porte}/${q}: patas 0`)
    for (const p of [1, 3]) assert.ok(nb[p][0] > 0 && nb[p][1] === 0 && nb[p][3] === 0, `${porte}/${q}: patas ${p} só nas traseiras (${nb[p]})`)
    for (const p of [2, 4]) assert.ok(nb[p][0] > 0 && nb[p][1] > 0, `${porte}/${q}: patas ${p} nas quatro (${nb[p]})`)
    assert.ok(nb[3][0] > nb[1][0] && nb[4][1] > nb[2][1], `${porte}/${q}: o alto tem mais branco que o baixo`)
  }
})

// ------------------------------------------------------------------------------------------------ máscaras e mapa
test('máscaras: o campo de distância (transformada exata) confere com a força bruta', () => {
  const G = MALHA
  for (const nome of Marcas.VARIANTES.flat()) {
    const M = Marcas.mascaraMalha(nome); let pior = 0
    for (let b = 0; b < G.GH; b += 3) for (let a = 0; a < G.GW; a += 3) {
      const eu = M.m[b * G.GW + a]; let d2 = Infinity
      for (let y = 0; y < G.GH; y++) for (let x = 0; x < G.GW; x++) if (M.m[y * G.GW + x] !== eu) d2 = Math.min(d2, (x - a) * (x - a) + (y - b) * (y - b))
      pior = Math.max(pior, Math.abs((eu ? 1 : -1) * (Math.sqrt(d2) - 0.5) - M.d[b * G.GW + a]))
    }
    assert.ok(pior < 1e-4, `${nome}: erro ${pior}`)
  }
})
test('semente: a mesma semente dá a mesma pelagem; 0 = variante A sem deformar; as 3 variantes aparecem', () => {
  const a = Marcas.pampaDe(4242), b = Marcas.pampaDe(4242)
  assert.deepStrictEqual(JSON.stringify(a.malhas.map((m) => [m.nome, m.du, m.dv, m.esc])), JSON.stringify(b.malhas.map((m) => [m.nome, m.du, m.dv, m.esc])))
  assert.strictEqual(Marcas.pampaDe(0).variante, 0)
  assert.ok(Marcas.pampaDe(0).malhas.every((m) => m.du === 0 && m.dv === 0 && m.esc === 1))
  const vs = new Set(); for (let s = 1; s <= 40; s++) vs.add(Marcas.pampaDe(s).variante)
  assert.strictEqual(vs.size, Marcas.VARIANTES.length)
})

// ------------------------------------------------------------------------------------------------ malhas × tronco
const GW = 96, GH = 72, GX = 40, GY = 36
// a malha k (0 garupa, 1 espádua) de um quadro, numa grade fixa no referencial do tronco: 0 fora · 1 pelagem · 2 branco
function gradeMalha(Q, cam, k) {
  const g = new Uint8Array(GW * GH), T = Q.T
  for (let b = 0; b < GH; b++) for (let a = 0; a < GW; a++) {
    const p = T.de([(a - GX + 0.5) / T.L, (b - GY + 0.5) / T.L]), x = Math.floor(p[0]), y = Math.floor(p[1])
    if (x < 0 || y < 0 || x >= W || y >= H) continue
    const i = y * W + x
    if (!pelo(Q.idx[i])) continue
    g[b * GW + a] = branco(cam[i]) && (Q.corpo.U[i] < 0.5 ? 0 : 1) === k ? 2 : 1
  }
  return g
}
function desvio(ga, gb) {
  let ax = 0, ay = 0, an = 0, bx = 0, by = 0, bn = 0
  for (let i = 0; i < GW * GH; i++) {
    if (!ga[i] || !gb[i]) continue
    if (ga[i] === 2) { ax += i % GW; ay += (i / GW) | 0; an++ }
    if (gb[i] === 2) { bx += i % GW; by += (i / GW) | 0; bn++ }
  }
  return an && bn ? Math.hypot(ax / an - bx / bn, ay / an - by / bn) : null
}
const PAMPA = { cara: 'nenhuma', patas: 0, corpo: 'malhado' }
const medidas = { desvio: {}, bordas: 0, trocas: 0, pedacos: 0 }
// (semente 0 = o desenho aprovado, sem deformar: o critério de 1,5 px; nas outras sementes a malha muda de forma e de
// lugar e a pequena — variante C — fica meio escondida sob o jóquei no esforço: o centro do que SOBRA à vista anda mais,
// e o limite é 2 px)
test('malhas: o centro de cada malha fica a até 1,5 px do lugar (relativo ao tronco) nos 24 quadros dos 3 portes', () => {
  for (const sem of [0, 1, 2, 3, 4, 5, 6]) for (const porte of PORTES) for (const ciclo of CICLOS) for (const k of [0, 1]) {
    const gs = Array.from({ length: N }, (_, f) => { const Q = quadro(porte, `${ciclo}-${f}`); return gradeMalha(Q, camada(Q, PAMPA, sem), k) })
    let pior = 0
    for (let f = 1; f < N; f++) { const d = desvio(gs[0], gs[f]); if (d != null) pior = Math.max(pior, d) }
    if (sem === 0) medidas.desvio[porte] = Math.max(medidas.desvio[porte] || 0, pior)
    else medidas.desvioSementes = Math.max(medidas.desvioSementes || 0, pior)
    if (process.env.PELAGEM_DEBUG) console.log(`     semente ${sem} (${Marcas.pampaDe(sem).malhas[k].nome}) ${porte}/${ciclo}: ${pior.toFixed(2)}`)
    assert.ok(pior <= (sem === 0 ? 1.5 : 2), `semente ${sem}, ${porte}/${ciclo}, malha ${k ? 'da espádua' : 'da garupa'}: desvio de ${pior.toFixed(2)} px`)
  }
})
test('malhas: 0 pixels brancos soltos, 0 furos de 1 px e 0 ilhas pequenas (24 quadros + parado + retrato, 3 portes)', () => {
  const ruins = []
  for (const sem of [0, 1, 2, 3, 4, 5, 6, 12345, 987654321]) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, PAMPA, sem), idx = Q.idx; let soltos = 0, furos = 0, ilhas = 0
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (!pelo(idx[i])) continue
      let nb = 0, nc = 0; for (const d of [-1, 1, -W, W]) if (pelo(idx[i + d])) { if (branco(cam[i + d])) nb++; else nc++ }
      if (branco(cam[i]) && nb === 0) soltos++
      if (!branco(cam[i]) && nc === 0 && nb >= 2) furos++
    }
    const visto = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) {
      if (!branco(cam[i]) || visto[i]) continue
      let n = 0; const pilha = [i]; visto[i] = 1
      while (pilha.length) { const j = pilha.pop(); n++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = j + dy * W + dx; if (k >= 0 && k < W * H && branco(cam[k]) && !visto[k]) { visto[k] = 1; pilha.push(k) } } }
      if (n < Marcas.MIN_ILHA) ilhas++
    }
    if (soltos + furos + ilhas) ruins.push(`semente ${sem} ${porte}/${q}: ${soltos} soltos, ${furos} furos, ${ilhas} ilhas`)
    medidas.bordas += soltos + furos + ilhas
  }
  assert.strictEqual(ruins.length, 0, ruins.slice(0, 8).join('; '))
})

// ------------------------------------------------------------------------------------------------ calçados e cascos
test('calçados: 0 trocas de perna, 0 pedaços de tom de 1 ou 2 px e a perna de lá mais escura que a de cá', () => {
  const M4 = { cara: 'nenhuma', patas: 4, corpo: 'liso' }
  for (const porte of PORTES) for (const q of todosQuadros()) {
    const Q = quadro(porte, q), cam = camada(Q, M4, 7, 2), meia = new Int8Array(W * H).fill(-1)
    for (let i = 0; i < W * H; i++) if (branco(cam[i])) { assert.ok(Q.rot[i] >= 1 && Q.rot[i] <= 4, `${porte}/${q}: branco fora de perna`); meia[i] = Q.rot[i] - 1 }
    let trocas = 0, pedacos = 0
    for (let i = 0; i < W * H; i++) {
      const pn = meia[i]; if (pn < 0) continue
      const x = i % W + 0.5, y = ((i / W) | 0) + 0.5, d = PERNAS.map((L) => Math.min(dSeg(x, y, Q.J[L.j[1]], Q.J[L.j[2]]), dSeg(x, y, Q.J[L.j[2]], Q.J[L.j[3]])))
      let b = 0; for (let k = 1; k < 4; k++) if (d[k] < d[b]) b = k
      if (PERNAS[b].frente !== PERNAS[pn].frente && Math.min(d[pn], d[pn < 2 ? pn + 2 : pn - 2]) - d[b] > 3) trocas++
    }
    // a profundidade PINTADA de cada pixel de calçado (pelo tom: a de perto 0 ou 1, a de longe 2 ou 3) e os pedaços
    // 4-conexos de uma profundidade; o que difere do rótulo só pode ser o resto de menos de 5 px que a camada passa
    // para a perna vizinha
    const prof = new Int8Array(W * H).fill(-1), visto = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) if (meia[i] >= 0) prof[i] = cam[i] - 1 >= 2 ? 1 : 0
    for (let i = 0; i < W * H; i++) {
      if (prof[i] < 0 || visto[i]) continue
      let n = 0, outro = false, difere = 0; const pilha = [i], pf = prof[i]; visto[i] = 1
      while (pilha.length) {
        const j = pilha.pop(); n++
        if (PERNAS[meia[j]].longe !== pf) difere++
        for (const dl of [-1, 1, -W, W]) {
          const k = j + dl
          if (k < 0 || k >= W * H || Math.abs((k % W) - (j % W)) > 1 || prof[k] < 0) continue
          if (prof[k] === pf) { if (!visto[k]) { visto[k] = 1; pilha.push(k) } } else outro = true
        }
      }
      if (n < 3 && outro) pedacos++
      assert.ok(difere < 5, `${porte}/${q}: ${difere} px de calçado com o tom da outra profundidade`)
    }
    medidas.trocas += trocas; medidas.pedacos += pedacos
    assert.strictEqual(trocas, 0, `${porte}/${q}: ${trocas} px de calçado no par errado`)
    assert.strictEqual(pedacos, 0, `${porte}/${q}: ${pedacos} pedaços de tom de 1 ou 2 px`)
  }
})
test('perna de lá: 2 degraus é o padrão; com 1 degrau só o tom da perna de longe muda', () => {
  assert.strictEqual(Marcas.TOM_LONGE, 2)
  const M4 = { cara: 'nenhuma', patas: 4, corpo: 'liso' }
  for (const porte of PORTES) {
    const Q = quadro(porte, 'galope-2'), a = camada(Q, M4, 7, 2), b = camada(Q, M4, 7, 1), p = camada(Q, M4, 7); let longe = 0
    assert.deepStrictEqual(p, a, 'sem a opção: o padrão')
    for (let i = 0; i < W * H; i++) {
      const lg = Q.rot[i] >= 1 && Q.rot[i] <= 4 && PERNAS[Q.rot[i] - 1].longe
      if (branco(a[i]) && lg) { assert.strictEqual(b[i], a[i] - 1, `${porte}: 1 degrau acima`); longe++ } else assert.strictEqual(b[i], a[i])
    }
    assert.ok(longe > 5, `${porte}: perna de longe com calçado à vista (${longe} px)`)
  }
  assert.strictEqual(Sprites.pernaDeLa(), 2)
  assert.strictEqual(Sprites.pernaDeLa(1), 1); assert.strictEqual(Sprites.pernaDeLa(7), 1); assert.strictEqual(Sprites.pernaDeLa(2), 2)
})
test('cascos e focinho: casco claro só sob calçado (o de longe 1 degrau abaixo), casco escuro nos demais, focinho escuro', () => {
  const C = Marcas.PELAGEM_COD
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) for (const patas of [0, 1, 2, 3, 4]) {
    const Q = quadro(porte, q), cam = camada(Q, { cara: 'nenhuma', patas, corpo: 'liso' }, 3), com = Marcas.CALCADOS[patas]
    for (let i = 0; i < W * H; i++) {
      if (Q.idx[i] !== 6) { assert.ok(cam[i] < C.cascoEscuro, `${porte}/${q}: código de casco fora do papel 6`); continue }
      const r = Q.rot[i]
      if (r === 9) assert.strictEqual(cam[i], C.focinho, `${porte}/${q}: focinho`)
      else if (r >= 5) {
        const pn = r - 5, esperado = com && com[pn] != null ? (PERNAS[pn].longe ? C.cascoClaroLonge : C.cascoClaro) : C.cascoEscuro
        assert.strictEqual(cam[i], esperado, `${porte}/${q}, patas ${patas}: casco da perna ${PERNAS[pn].nome}`)
      } else assert.ok(cam[i] === C.focinho || cam[i] === C.cascoEscuro, `${porte}/${q}: papel 6 sem rótulo fica escuro`)
    }
  }
})
test('parado e retrato: o dado existe nos 3 portes e as marcas aparecem (o esguio parado fica sem calçado: canela só de contorno)', () => {
  for (const porte of PORTES) for (const q of ['parado', 'retrato']) {
    const Q = quadro(porte, q), pampa = camada(Q, PAMPA, 0), meia = camada(Q, { cara: 'frente', patas: 4, corpo: 'liso' }, 0)
    let g = 0, e = 0, perna = [0, 0, 0, 0], cara = 0
    for (let i = 0; i < W * H; i++) {
      if (branco(pampa[i])) { if (Q.corpo.U[i] < 0.5) g++; else e++ }
      if (branco(meia[i])) { if (Q.rot[i] >= 1 && Q.rot[i] <= 4) perna[Q.rot[i] - 1]++; else cara++ }
    }
    assert.ok(g > 40 && e > 25, `${porte}/${q}: malhas da garupa (${g} px) e da espádua (${e} px)`)
    assert.ok(cara >= 3, `${porte}/${q}: frente (${cara} px)`)
    if (porte === 'esguio' && q === 'parado') assert.deepStrictEqual(perna, [0, 0, 0, 0])
    else assert.ok(perna.every((v) => v >= 4), `${porte}/${q}: calçado nas 4 pernas (${perna})`)
  }
})
test('pintado e ruão: o desenho de antes, agora preso ao tronco (não à sela) e fora da cabeça, da canela e dos calçados', () => {
  for (const porte of PORTES) for (const corpo of ['pintado', 'ruao']) {
    const cont = []
    for (const q of todosQuadros()) {
      const Q = quadro(porte, q), cam = camada(Q, { cara: 'nenhuma', patas: 4, corpo }, 31); let n = 0
      for (let i = 0; i < W * H; i++) {
        if (!cam[i] || Q.idx[i] === 6 || (Q.rot[i] >= 1 && Q.rot[i] <= 4 && branco(cam[i]) && corpo === 'pintado')) continue
        if (corpo === 'pintado' ? cam[i] !== Marcas.PELAGEM_COD.escuro : !(branco(cam[i]) && !(Q.rot[i] >= 1 && Q.rot[i] <= 4))) continue
        const pt = Q.corpo.parte[i]
        if (corpo === 'ruao' && (pt === PARTE.canela || pt === PARTE.perna || pt === PARTE.cabeca)) continue   // (calçado sem rótulo não existe; a cara está sem marca)
        assert.ok(pt === PARTE.tronco || pt === PARTE.pescoco || pt === PARTE.coxa, `${porte}/${q}: ${corpo} em ${Object.keys(PARTE)[pt]}`)
        n++
      }
      cont.push(n)
    }
    assert.ok(Math.min(...cont) > 20, `${porte}/${corpo}: pixels por quadro ${cont}`)
  }
})

// ------------------------------------------------------------------------------------------------ pintura do jogo
const PELOS = { castanho: { coat: '#7a4a2a', accent: '#f2e6c8' }, preto: { coat: '#3a2a26', accent: '#ffb347' }, baio: { coat: '#d9a066', accent: '#e85d9a' } }
const dadosDe = (Q, liso) => ({ J: Q.J, J0: Q.J0, rot: Q.rot, corpo: liso ? null : Q.corpo })
test('cores: tudo o que a pelagem pinta é da Resurrect 64 (3 pelagens × marcas × sol, chuva e noite, 3 portes)', () => {
  const fora = new Set()
  const MS = [{ cara: 'frente', patas: 4, corpo: 'malhado' }, { cara: 'listra', patas: 2, corpo: 'pintado' }, { cara: 'estrela', patas: 3, corpo: 'ruao' }, { cara: 'nenhuma', patas: 1, corpo: 'liso' }]
  for (const porte of PORTES) for (const q of ['galope-0', 'galope-7', 'esforco-4', 'parado', 'retrato']) for (const nome in PELOS) for (const marcas of MS) for (const clima of [null, 'chuva', 'noite']) for (const tl of [2, 1]) {
    Sprites.pernaDeLa(tl)
    const Q = quadro(porte, q), o = { palette: PELOS[nome], mane: '#2e222f', silks: '#d8353b', marcas, semente: 99, joquei: { padrao: 'liso', capacete: null }, clima }
    const P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, dadosDe(Q, marcas.corpo === 'liso'))
    for (let i = 0; i < W * H; i++) { const c = P.cores[P.ind[i]]; if (Q.idx[i] && !c) fora.add(`sem cor no índice ${P.ind[i]}`); else if (c && !R64.has(c.slice(1).toLowerCase())) fora.add(c) }
  }
  Sprites.pernaDeLa(2)
  assert.deepStrictEqual([...fora], [])
})
test('pintura: com o dado, o branco sai nos 4 tons novos (índices 21–24); sem o dado, a camada de antes (10–12)', () => {
  const Q = quadro('padrao', 'galope-2'), o = { palette: PELOS.castanho, mane: '#2e222f', silks: '#d8353b', marcas: { cara: 'listra', patas: 4, corpo: 'malhado' }, semente: 0, joquei: { padrao: 'liso', capacete: null } }
  const novo = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, dadosDe(Q, false)), antigo = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, null)
  assert.deepStrictEqual(novo.cores.slice(21, 25), BRANCOS)
  const usa = (P, a, b) => { let n = 0; for (const v of P.ind) if (v >= a && v <= b) n++; return n }
  assert.ok(usa(novo, 21, 24) > 200 && usa(novo, 10, 11) === 0, 'novo: 21–24')
  assert.ok(usa(antigo, 10, 11) > 50 && usa(antigo, 21, 27) === 0, 'antigo: 10–11')
  const tons = new Set(); for (const v of novo.ind) if (v >= 21 && v <= 24) tons.add(v)
  assert.ok(tons.size >= 3, `tons do branco usados: ${[...tons]}`)
  // cavalo sem marcas: nenhum índice novo (os pixels de antes)
  const liso = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...o, marcas: null }, false, null)
  assert.strictEqual(usa(liso, 21, 27), 0)
})

// ------------------------------------------------------------------------------------------------ custo
{
  const o = { palette: PELOS.castanho, mane: '#2e222f', silks: '#d8353b', marcas: { cara: 'listra', patas: 4, corpo: 'malhado' }, semente: 5, joquei: { padrao: 'liso', capacete: null } }
  const t0 = performance.now(); let nq = 0
  for (let c = 0; c < 8; c++) for (const q of [...todosQuadros(), 'parado']) {
    const M = molde(PORTES[c % 3]), Q = quadro(PORTES[c % 3], q), cru = M.P.quadros[q]
    const d = { J: Marcas.juntasDe(cru.j), J0: M.J0, rot: Marcas.rotulosDe(cru.rot, W * H), corpo: Marcas.mapaCorpo(Marcas.mascaraCorpo(Q.idx, W, H, 0), W, H, Q.J, M.J0) }
    Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...o, semente: 5 + c }, false, d); nq++
  }
  const ms = performance.now() - t0
  console.log(`\ncusto (Node, sem cache nenhum): 8 cavalos pampa × 25 quadros = ${nq} quadros em ${ms.toFixed(0)} ms (${(ms / nq).toFixed(2)} ms por quadro, mapa do corpo incluído)`)
  console.log(`medidas: desvio máx das malhas × tronco (semente 0) ${PORTES.map((p) => `${p} ${(medidas.desvio[p] || 0).toFixed(2)} px`).join(', ')} (outras sementes: até ${(medidas.desvioSementes || 0).toFixed(2)} px); soltos + furos + ilhas ${medidas.bordas}; trocas de perna ${medidas.trocas}; pedaços de tom ${medidas.pedacos}`)
}
console.log(`\n${count - fails}/${count} ok`)
process.exitCode = fails ? 1 : 0
