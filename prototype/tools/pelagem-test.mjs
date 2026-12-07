// prototype/tools/pelagem-test.mjs — node prototype/tools/pelagem-test.mjs   (sem rede, ~3 s)
// Testes da pelagem híbrida (2026-12-06): o dado do build (novos96/pelagem.json), o mapa do corpo e a camada das marcas
// (src/marcas.js, camadaPelagem) e a pintura do jogo (Sprites._pinturaMolde), nos 3 portes. Os critérios são os do
// estudo aprovado pelo dono:
//   malhas   o centro de cada malha, no referencial do tronco, não sai mais de 1,5 px do lugar nos 24 quadros;
//   bordas   0 pixels brancos soltos, 0 furos de 1 px e 0 ilhas com menos de MIN_ILHA px nas malhas;
//   calçados 0 trocas de perna (calçado de traseira em dianteira ou o contrário), 0 pedaços de 1 ou 2 px de um tom
//            encostados no outro, 0 cascos escuros sob calçado e 0 cascos claros sem calçado;
//   cores    todo pixel pintado é da Resurrect 64 (castanho, preto e baio × todas as marcas × sol, chuva e noite).
// Manta e rosilho (2026-12-07; o "pintado" e o "ruão" de antes, com os mesmos ids):
//   manta    o centro da manta não sai mais de 1,5 px do lugar (relativo ao tronco) nos 24 quadros; cada pinta fica a até
//            1,5 px do ponto dela no corpo, tem 2 px ou mais e a forma do carimbo; 0 soltos, 0 furos de 1 px, 0 ilhas;
//            nada de branco na cabeça, na canela nem no membro de longe;
//   rosilho  a massa do corpo não sai do lugar (relativo ao tronco); a divisa com a cor de base fica a até 1,5 px da
//            linha das juntas (garganta e meio da perna) e a mistura só existe na faixa de passagem; 0 pixels soltos e
//            0 ilhas; a rampa é a do estudo (castanho → rosilho, preto → azulego) e nunca escurece o cavalo;
//   calçados com manta ou rosilho, os calçados são pixel a pixel os do cavalo liso (as 0 trocas de perna valem igual).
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
// ------------------------------------------------------------------------------------------------ manta (o "pintado")
const MANTA = { cara: 'nenhuma', patas: 0, corpo: 'pintado' }, ROSILHO = { cara: 'nenhuma', patas: 0, corpo: 'ruao' }
const SEMENTES = [0, 1, 2, 3, 4, 5, 6, 12345, 987654321]
// a grade fixa no referencial do tronco (como a das malhas), com `marca(i)` no lugar do branco
function gradeDe(Q, marca, onde) {
  const g = new Uint8Array(GW * GH), T = Q.T
  for (let b = 0; b < GH; b++) for (let a = 0; a < GW; a++) {
    const p = T.de([(a - GX + 0.5) / T.L, (b - GY + 0.5) / T.L]), x = Math.floor(p[0]), y = Math.floor(p[1])
    if (x < 0 || y < 0 || x >= W || y >= H) continue
    const i = y * W + x
    if (pelo(Q.idx[i]) && (!onde || onde(i))) g[b * GW + a] = marca(i) ? 2 : 1
  }
  return g
}
// soltos (branco sem vizinho branco), furos de 1 px e ilhas de menos de MIN_ILHA px de uma camada
function bordas(Q, cam) {
  const idx = Q.idx; let soltos = 0, furos = 0, ilhas = 0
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
  return { soltos, furos, ilhas }
}
// as pintas de um quadro: os grupos 4-conexos de pelagem SEM branco cercados só de branco (ou de contorno)
function pintasDe(Q, cam) {
  const visto = new Uint8Array(W * H), lista = []
  for (let i = 0; i < W * H; i++) {
    if (!pelo(Q.idx[i]) || branco(cam[i]) || visto[i]) continue
    const px = [], pilha = [i]; visto[i] = 1
    while (pilha.length) { const j = pilha.pop(); px.push(j); for (const d of [-1, 1, -W, W]) { const k = j + d; if (k >= 0 && k < W * H && pelo(Q.idx[k]) && !branco(cam[k]) && !visto[k]) { visto[k] = 1; pilha.push(k) } } }
    // (o resto da pelagem é um grupo grande; um grupo pequeno sem branco nenhum em volta é pelagem entre contornos)
    if (px.length <= 8 && px.some((j) => [-1, 1, -W, W].some((d) => branco(cam[j + d])))) lista.push(px)
  }
  return lista
}
test('manta: semente 0 = o desenho A sem deformar; a mesma semente dá a mesma manta; as 3 mantas aparecem; pintas de 2 px ou mais', () => {
  const a = Marcas.mantaDe(4242), b = Marcas.mantaDe(4242)
  assert.deepStrictEqual(JSON.stringify([a.variante, a.malha.du, a.malha.dv, a.malha.esc, a.pintas]), JSON.stringify([b.variante, b.malha.du, b.malha.dv, b.malha.esc, b.pintas]))
  const z = Marcas.mantaDe(0)
  assert.strictEqual(z.variante, 0); assert.ok(z.malha.du === 0 && z.malha.dv === 0 && z.malha.esc === 1 && z.malha.gordo === 0 && z.malha.onda === 0)
  assert.deepStrictEqual(z.pintas.map((p) => [Math.round(p.u * MALHA.RES + MALHA.GX - 0.5), Math.round(p.v * MALHA.RES + MALHA.GY - 0.5), p.forma]), Marcas.MANTAS[0].pintas)
  const vs = new Set(); for (let s = 1; s <= 40; s++) vs.add(Marcas.mantaDe(s).variante)
  assert.strictEqual(vs.size, Marcas.MANTAS.length)
  for (const F of Marcas.FORMAS_PINTA) assert.ok(F.length >= 2, 'forma de pinta com 1 px')
  for (const D of Marcas.MANTAS) {
    const M = Marcas.mascaraMalha(D.nome)
    assert.ok(D.pintas.length >= 5, `${D.nome}: ${D.pintas.length} pintas`)
    for (const [pa, pb, f] of D.pintas) for (const [dx, dy] of Marcas.FORMAS_PINTA[f]) assert.ok(M.d[(pb + dy) * MALHA.GW + pa + dx] >= 1.5, `${D.nome}: a pinta ${pa},${pb} está a menos de 2 células da beira da manta`)
  }
  // a camada é a mesma nas duas chamadas (nada de estado) e muda com a semente
  const Q = quadro('padrao', 'galope-3')
  assert.deepStrictEqual(camada(Q, MANTA, 77), camada(Q, MANTA, 77)); assert.notDeepStrictEqual(camada(Q, MANTA, 77), camada(Q, MANTA, 78))
})
test('manta: o centro da manta fica a até 1,5 px do lugar (relativo ao tronco) nos 24 quadros dos 3 portes', () => {
  medidas.manta = {}
  for (const sem of [0, 1, 2, 3, 4, 5, 6]) for (const porte of PORTES) for (const ciclo of CICLOS) {
    const gs = Array.from({ length: N }, (_, f) => { const Q = quadro(porte, `${ciclo}-${f}`), cam = camada(Q, MANTA, sem); return gradeDe(Q, (i) => branco(cam[i])) })
    let pior = 0
    for (let f = 1; f < N; f++) { const d = desvio(gs[0], gs[f]); assert.ok(d != null, `semente ${sem}, ${porte}/${ciclo}-${f}: sem manta à vista`); pior = Math.max(pior, d) }
    if (sem === 0) medidas.manta[porte] = Math.max(medidas.manta[porte] || 0, pior)
    else medidas.mantaSementes = Math.max(medidas.mantaSementes || 0, pior)
    if (process.env.PELAGEM_DEBUG) console.log(`     manta semente ${sem} (${Marcas.mantaDe(sem).malha.nome}) ${porte}/${ciclo}: ${pior.toFixed(2)}`)
    assert.ok(pior <= (sem === 0 ? 1.5 : 2), `semente ${sem}, ${porte}/${ciclo}: desvio de ${pior.toFixed(2)} px`)
  }
})
test('manta: cada pinta é um carimbo inteiro (2 a 6 px), fica a até 1,5 px do ponto dela no corpo e o desenho aprovado tem 5 ou mais à vista em todo quadro', () => {
  const formas = new Set(Marcas.FORMAS_PINTA.map((F) => F.map((p) => p.join(',')).sort().join(' ')))
  const norm = (px) => { const x0 = Math.min(...px.map((j) => j % W)), y0 = Math.min(...px.map((j) => (j / W) | 0)); return px.map((j) => `${j % W - x0},${((j / W) | 0) - y0}`).sort().join(' ') }
  const conhecidas = new Set([...formas].map((f) => norm(f.split(' ').map((p) => { const [x, y] = p.split(',').map(Number); return y * W + x }))))
  let pior = 0, menos = Infinity, mais = 0
  for (const sem of SEMENTES) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, MANTA, sem), mt = Marcas.mantaDe(sem), c = [0, 0], ps = pintasDe(Q, cam)
    if (/-/.test(q)) { mais = Math.max(mais, ps.length); if (sem === 0) menos = Math.min(menos, ps.length) }
    assert.ok(ps.length <= mt.pintas.length, `semente ${sem} ${porte}/${q}: ${ps.length} pintas (a manta tem ${mt.pintas.length})`)
    for (const px of ps) {
      assert.ok(px.length >= 2, `semente ${sem} ${porte}/${q}: pinta de 1 px em ${px[0] % W},${(px[0] / W) | 0}`)
      assert.ok(conhecidas.has(norm(px)), `semente ${sem} ${porte}/${q}: pinta fora das formas (${norm(px)}) em ${px[0] % W},${(px[0] / W) | 0}`)
      // o canto do carimbo (o 1º pixel da forma) na coordenada da máscara × o ponto mais perto da lista
      const F = Marcas.FORMAS_PINTA.find((f) => norm(f.map((p) => p[1] * W + p[0])) === norm(px)), x0 = Math.min(...px.map((j) => j % W)), y0 = Math.min(...px.map((j) => (j / W) | 0))
      const fx0 = Math.min(...F.map((p) => p[0])), fy0 = Math.min(...F.map((p) => p[1])), anc = (y0 - fy0) * W + x0 - fx0
      Marcas.coordMalha(mt.malha, Q.corpo.U[anc], Q.corpo.V[anc], c)
      let d = Infinity; for (const p of mt.pintas) d = Math.min(d, Math.hypot(c[0] - p.u, c[1] - p.v) * Q.T.L)
      pior = Math.max(pior, d)
      assert.ok(d <= 1.5, `semente ${sem} ${porte}/${q}: pinta a ${d.toFixed(2)} px do ponto dela`)
    }
  }
  medidas.pintas = { pior, menos, mais }
  assert.ok(menos >= 5, `desenho aprovado (semente 0): quadro de galope/esforço com só ${menos} pintas à vista`)
})
test('manta: 0 pixels brancos soltos, 0 furos de 1 px e 0 ilhas pequenas (24 quadros + parado + retrato, 3 portes, 9 sementes)', () => {
  const ruins = []; medidas.bordasManta = 0
  for (const sem of SEMENTES) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), B = bordas(Q, camada(Q, MANTA, sem))
    if (B.soltos + B.furos + B.ilhas) ruins.push(`semente ${sem} ${porte}/${q}: ${B.soltos} soltos, ${B.furos} furos, ${B.ilhas} ilhas`)
    medidas.bordasManta += B.soltos + B.furos + B.ilhas
  }
  assert.strictEqual(ruins.length, 0, ruins.slice(0, 8).join('; '))
})
test('manta: o branco só no tronco, na coxa e no braço de perto (nada na cabeça, no pescoço, na canela nem no membro de longe) e mais atrás que na frente', () => {
  for (const sem of SEMENTES) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, MANTA, sem); let n = 0, su = 0, longe = 0
    for (let i = 0; i < W * H; i++) {
      if (!cam[i] || Q.idx[i] === 6) continue
      assert.ok(branco(cam[i]) && pelo(Q.idx[i]), `${porte}/${q}: código ${cam[i]} fora do branco`)
      const pt = Q.corpo.parte[i]
      assert.ok(pt === PARTE.tronco || pt === PARTE.coxa || pt === PARTE.perna, `semente ${sem} ${porte}/${q}: manta em ${Object.keys(PARTE)[pt]}`)
      // (a limpeza da borda fecha entalhes de 1 px: um ou outro pixel do membro de longe encostado na manta entra)
      if (Q.corpo.perna[i] >= 0 && PERNAS[Q.corpo.perna[i]].longe) longe++
      n++; su += Q.corpo.U[i]
    }
    medidas.mantaLonge = Math.max(medidas.mantaLonge || 0, longe)
    assert.ok(longe <= 3, `semente ${sem} ${porte}/${q}: ${longe} px de manta no membro de longe`)
    assert.ok(n >= 60, `semente ${sem} ${porte}/${q}: manta com ${n} px`)
    assert.ok(su / n < 0.45, `semente ${sem} ${porte}/${q}: manta com o centro em U = ${(su / n).toFixed(2)} (esperado na garupa)`)
  }
})

// ------------------------------------------------------------------------------------------------ rosilho (o "ruão")
const R = Marcas.PELAGEM_COD.ruao, ruao = (c) => c >= R && c <= R + 3
// a zona de base NOMINAL de um quadro, só pelo mapa do corpo (as juntas): a cabeça e o pescoço da junta neck_mid para a
// frente; em cada perna, do ponto TAU_ROSILHO para baixo (tau do osso mais perto: 1 = joelho/cotovelo, 2 = jarrete)
function baseNominal(Q) {
  const z = new Uint8Array(W * H), J = Q.J, gx = J.head[0] - J.neck_mid[0], gy = J.head[1] - J.neck_mid[1], g2 = gx * gx + gy * gy
  for (let i = 0; i < W * H; i++) {
    if (!pelo(Q.idx[i])) continue
    const pt = Q.corpo.parte[i], x = i % W + 0.5, y = ((i / W) | 0) + 0.5
    if (pt === PARTE.cabeca || (pt === PARTE.pescoco && ((x - J.neck_mid[0]) * gx + (y - J.neck_mid[1]) * gy) / g2 >= Marcas.GARGANTA_ROSILHO)) z[i] = 1
    else if ((pt === PARTE.perna || pt === PARTE.canela) && Q.corpo.tau[i] >= Marcas.TAU_ROSILHO) z[i] = 1
  }
  return z
}
// distância (px) de cada pixel até o pixel marcado mais perto (força bruta numa janela)
function distAte(marca, i, raio) {
  const x = i % W, y = (i / W) | 0; let d2 = Infinity
  for (let dy = -raio; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) {
    const xx = x + dx, yy = y + dy
    if (xx >= 0 && yy >= 0 && xx < W && yy < H && marca[yy * W + xx]) d2 = Math.min(d2, dx * dx + dy * dy)
  }
  return Math.sqrt(d2)
}
test('rosilho: a rampa do estudo (castanho → rosilho, preto → azulego), sempre da Resurrect 64 e nunca mais escura que a pelagem', () => {
  assert.deepStrictEqual(Marcas.rampaRuao('#9e4539'), ['#ab947a', '#966c6c', '#694f62', '#45293f'])   // castanho (o quadro 9 do estudo)
  assert.deepStrictEqual(Marcas.rampaRuao('#ea4f36'), ['#ab947a', '#966c6c', '#694f62', '#45293f'])   // alazão
  assert.deepStrictEqual(Marcas.rampaRuao('#3e3546'), ['#9babb2', '#7f708a', '#625565', '#3e3546'])   // preto (o quadro 13: azulego)
  assert.deepStrictEqual(Marcas.rampaRuao('#313638'), ['#9babb2', '#7f708a', '#625565', '#3e3546'])   // o preto do jogo (Tição)
  assert.deepStrictEqual(Marcas.rampaRuao('#4c3e24'), ['#9babb2', '#7f708a', '#625565', '#3e3546'])   // escura (luminância < 0,30)
  assert.deepStrictEqual(Marcas.rampaRuao('#9babb2'), ['#ffffff', '#c7dcd0', '#9babb2', '#7f708a'])   // tordilho: fria e clara, sobe 2 degraus
  assert.deepStrictEqual(Marcas.rampaRuao(null), Marcas.rampaRuao('#9e4539'))
  const lum = (c) => (0.299 * parseInt(c.slice(1, 3), 16) + 0.587 * parseInt(c.slice(3, 5), 16) + 0.114 * parseInt(c.slice(5, 7), 16)) / 255
  for (const h of GD.STARTERS.concat(GD.WILD_HORSES)) {
    const coat = Sprites._pinturaMolde(new Uint8Array(4), 2, 2, { bbox: { x: 0, y: 0, w: 2, h: 2 }, footY: 1, nose: [1, 0], saddle: null }, { palette: h.palette }, true, null).cores[2]
    const r = Marcas.rampaRuao(coat)
    assert.strictEqual(r.length, 4)
    for (const c of r) assert.ok(R64.has(c.slice(1)), `${h.name}: ${c} fora da Resurrect 64`)
    assert.ok(lum(r[1]) >= lum(coat) - Marcas.RUAO.folga, `${h.name} (${coat}): o ruão ${r[1]} escurece a pelagem`)
    assert.ok(lum(r[0]) >= lum(r[1]) && lum(r[1]) > lum(r[2]) && lum(r[2]) > lum(r[3]), `${h.name}: rampa fora de ordem (${r})`)
  }
})
test('rosilho: a massa do corpo não sai do lugar (relativo ao tronco) e o tronco inteiro é ruão nos 24 quadros dos 3 portes', () => {
  medidas.rosilho = {}
  for (const porte of PORTES) for (const ciclo of CICLOS) {
    const gs = [], cob = []
    for (let f = 0; f < N; f++) {
      const Q = quadro(porte, `${ciclo}-${f}`), cam = camada(Q, ROSILHO, 0); let tr = 0, sem = 0
      // (a grade só com o tronco, o pescoço, a coxa e o braço: as pernas se mexem de propósito)
      gs.push(gradeDe(Q, (i) => ruao(cam[i]), (i) => { const pt = Q.corpo.parte[i]; return pt === PARTE.tronco || pt === PARTE.pescoco || pt === PARTE.coxa }))
      // o tronco de verdade (o osso do tronco manda e o pixel está longe das pernas e do pescoço): tudo ruão
      for (let i = 0; i < W * H; i++) if (pelo(Q.idx[i]) && Q.corpo.dono[i] === 0 && Q.corpo.parte[i] === PARTE.tronco) { tr++; if (!ruao(cam[i])) sem++ }
      cob.push(sem / tr)
      assert.ok(tr > 150, `${porte}/${ciclo}-${f}: tronco com ${tr} px`)
    }
    let pior = 0
    for (let f = 1; f < N; f++) pior = Math.max(pior, desvio(gs[0], gs[f]))
    medidas.rosilho[porte] = Math.max(medidas.rosilho[porte] || 0, pior)
    if (process.env.PELAGEM_DEBUG) console.log(`     rosilho ${porte}/${ciclo}: desvio ${pior.toFixed(2)} px; tronco sem ruão ${(100 * Math.max(...cob)).toFixed(1)}%`)
    assert.ok(pior <= 1.5, `${porte}/${ciclo}: desvio de ${pior.toFixed(2)} px`)
    assert.ok(Math.max(...cob) <= 0.03, `${porte}/${ciclo}: ${(100 * Math.max(...cob)).toFixed(1)}% do tronco sem ruão`)
  }
})
test('rosilho: a divisa com a cor de base fica a até 1,5 px da linha das juntas e a mistura só existe na faixa de passagem', () => {
  const F = Marcas.FAIXA_ROSILHO; medidas.divisa = {}; medidas.mistura = 0
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, ROSILHO, 0), zb = baseNominal(Q), corpo = new Uint8Array(W * H); let pior = 0, mist = 0, n = 0
    for (let i = 0; i < W * H; i++) corpo[i] = pelo(Q.idx[i]) && !zb[i] ? 1 : 0
    for (let i = 0; i < W * H; i++) {
      if (!pelo(Q.idx[i])) { assert.ok(!ruao(cam[i]), `${porte}/${q}: ruão fora da pelagem`); continue }
      n++
      // ruão dentro da zona de base nominal: até onde entra; cor de base no corpo nominal: até onde vai além da faixa
      if (ruao(cam[i]) && zb[i]) pior = Math.max(pior, distAte(corpo, i, 8))
      if (!ruao(cam[i]) && !zb[i]) { mist++; pior = Math.max(pior, distAte(zb, i, 12) - F) }
    }
    medidas.divisa[porte] = Math.max(medidas.divisa[porte] || 0, pior); medidas.mistura = Math.max(medidas.mistura, mist / n)
    if (process.env.PELAGEM_DEBUG) console.log(`     rosilho ${porte}/${q}: divisa ${pior.toFixed(2)} px; pixels de base no corpo ${(100 * mist / n).toFixed(1)}%`)
    assert.ok(pior <= (/-/.test(q) ? 1.5 : 2.5), `${porte}/${q}: a divisa do rosilho sai ${pior.toFixed(2)} px da linha das juntas`)
    assert.ok(mist / n <= 0.08, `${porte}/${q}: ${(100 * mist / n).toFixed(1)}% do corpo na cor de base (xadrez além da faixa de passagem?)`)
  }
})
test('rosilho: 0 pixels de ruão soltos, 0 ilhas pequenas, nada na cabeça nem na canela, e o degrau do ruão segue o da pelagem', () => {
  let soltos = 0, ilhas = 0
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), sb = Sprites.sombreiaPelagem(Q.idx, W, H), cam = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, ROSILHO, 0, Q, { sb })
    const visto = new Uint8Array(W * H); let n = 0
    for (let i = 0; i < W * H; i++) {
      if (!ruao(cam[i])) { if (cam[i] && Q.idx[i] !== 6) assert.fail(`${porte}/${q}: código ${cam[i]} no rosilho sem marcas`); continue }
      n++
      const pt = Q.corpo.parte[i]
      assert.ok(pt !== PARTE.cabeca && pt !== PARTE.canela && !(Q.rot[i] >= 1 && Q.rot[i] <= 4), `${porte}/${q}: ruão em ${Object.keys(PARTE)[pt]}`)
      assert.strictEqual(cam[i] - R, sb[i] === 16 ? 0 : sb[i] === 2 ? 1 : sb[i] === 3 ? 2 : 3, `${porte}/${q}: degrau do ruão`)
      // pedaço de ruão (8 vizinhos) encostado na cor de base: solto se tem 1 px, ilha se tem menos de MIN_ILHA (o pedaço
      // cercado só de contorno é corpo: a pelagem entre a sela e o braço do jóquei, por exemplo)
      if (visto[i]) continue
      let tam = 0, toca = false; const pilha = [i]; visto[i] = 1
      while (pilha.length) {
        const j = pilha.pop(); tam++
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const k = j + dy * W + dx; if (k < 0 || k >= W * H || (!dx && !dy)) continue
          if (ruao(cam[k])) { if (!visto[k]) { visto[k] = 1; pilha.push(k) } } else if ((!dx || !dy) && pelo(Q.idx[k])) toca = true
        }
      }
      if (toca && tam === 1) soltos++
      else if (toca && tam < Marcas.MIN_ILHA) ilhas++
    }
    assert.ok(n > 300, `${porte}/${q}: só ${n} px de ruão`)
  }
  medidas.bordasRosilho = soltos + ilhas
  assert.strictEqual(soltos, 0, `${soltos} pixels de ruão soltos`); assert.strictEqual(ilhas, 0, `${ilhas} ilhas de ruão com menos de ${Marcas.MIN_ILHA} px`)
})
test('manta e rosilho com calçados e cara: os calçados e a cara são, pixel a pixel, os do cavalo liso (nenhuma troca de perna nova)', () => {
  const C = Marcas.PELAGEM_COD; let trocas = 0
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) for (const patas of [1, 2, 3, 4]) {
    const Q = quadro(porte, q), liso = camada(Q, { cara: 'frente', patas, corpo: 'liso' }, 31)
    for (const corpo of ['pintado', 'ruao']) {
      const cam = camada(Q, { cara: 'frente', patas, corpo }, 31), so = camada(Q, { cara: 'nenhuma', patas: 0, corpo }, 31)
      for (let i = 0; i < W * H; i++) {
        if (liso[i]) { assert.strictEqual(cam[i], liso[i], `${porte}/${q}, patas ${patas}, ${corpo}: o calçado, o casco ou a cara mudou em ${i % W},${(i / W) | 0}`); continue }
        // fora dos calçados e da cara: a manta e o ruão de sempre, menos onde o calçado ou a cara cobrem
        assert.ok(cam[i] === so[i] || cam[i] === 0, `${porte}/${q}, patas ${patas}, ${corpo}: ${cam[i]} × ${so[i]} em ${i % W},${(i / W) | 0}`)
        if (branco(cam[i]) && Q.rot[i] >= 1 && Q.rot[i] <= 4) trocas++   // branco de manta em zona de calçado sem calçado
        if (ruao(cam[i]) && Q.rot[i] >= 1 && Q.rot[i] <= 4) trocas++
      }
    }
  }
  medidas.trocasCorpo = trocas
  assert.strictEqual(trocas, 0, `${trocas} px de manta ou de ruão na zona dos calçados`)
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
test('pintura do rosilho e da manta: o ruão nos índices 28–31 com a rampa da pelagem; a manta só com os 4 brancos (nada do escuro de antes)', () => {
  const Q = quadro('padrao', 'galope-2'), base = { mane: '#2e222f', silks: '#d8353b', semente: 0, joquei: { padrao: 'liso', capacete: null } }
  const usa = (P, a, b) => { let n = 0; for (const v of P.ind) if (v >= a && v <= b) n++; return n }
  for (const nome in PELOS) {
    const o = { ...base, palette: PELOS[nome], marcas: { cara: 'nenhuma', patas: 0, corpo: 'ruao' } }
    const P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, dadosDe(Q, false)), coat = P.cores[2]
    assert.deepStrictEqual(P.cores.slice(28, 32), Marcas.rampaRuao(coat), `${nome}: a rampa do ruão`)
    assert.ok(usa(P, 28, 31) > 600 && usa(P, 21, 24) === 0 && usa(P, 12, 12) === 0, `${nome}: ruão nos índices 28–31 (${usa(P, 28, 31)} px)`)
    const tons = new Set(); for (const v of P.ind) if (v >= 28 && v <= 31) tons.add(v)
    assert.ok(tons.size >= 3, `${nome}: tons do ruão usados: ${[...tons]}`)
    const m = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...o, marcas: { cara: 'nenhuma', patas: 0, corpo: 'pintado' } }, false, dadosDe(Q, false))
    assert.ok(usa(m, 21, 24) > 150 && usa(m, 28, 31) === 0 && usa(m, 12, 12) === 0, `${nome}: manta nos índices 21–24 (${usa(m, 21, 24)} px)`)
  }
  assert.deepStrictEqual(Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...base, palette: PELOS.castanho, marcas: { cara: 'nenhuma', patas: 0, corpo: 'ruao' } }, false, dadosDe(Q, false)).cores.slice(28, 32), ['#ab947a', '#966c6c', '#694f62', '#45293f'])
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
  const por = (m) => PORTES.map((p) => `${p} ${((m || {})[p] || 0).toFixed(2)} px`).join(', '), mp = medidas.pintas || {}
  console.log(`manta: desvio máx × tronco (semente 0) ${por(medidas.manta)} (outras sementes: até ${(medidas.mantaSementes || 0).toFixed(2)} px); pinta mais longe do ponto dela ${(mp.pior || 0).toFixed(2)} px; pintas à vista por quadro (semente 0) de ${mp.menos} a ${mp.mais}; soltos + furos + ilhas ${medidas.bordasManta}`)
  console.log(`rosilho: desvio máx da massa × tronco ${por(medidas.rosilho)}; divisa × linha das juntas ${por(medidas.divisa)}; cor de base dentro do corpo até ${(100 * (medidas.mistura || 0)).toFixed(1)}% dos pixels; soltos + ilhas ${medidas.bordasRosilho}; manta ou ruão na zona dos calçados ${medidas.trocasCorpo}`)
}
console.log(`\n${count - fails}/${count} ok`)
process.exitCode = fails ? 1 : 0
