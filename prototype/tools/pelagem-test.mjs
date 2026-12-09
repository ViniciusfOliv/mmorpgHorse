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
//            1,5 px do ponto dela no corpo, tem de 3 a 7 px e a forma do carimbo; 0 soltos, 0 furos de 1 px, 0 ilhas;
//            nada de branco na cabeça, na canela nem no membro de longe;
//   rosilho  a massa do corpo não sai do lugar (relativo ao tronco); a divisa com a cor de base fica a até 1,5 px da
//            linha das juntas (garganta e meio da perna) e a mistura só existe na faixa de passagem; 0 pixels soltos e
//            0 ilhas; a rampa é a do estudo (castanho → rosilho, preto → azulego) e nunca escurece o cavalo;
//   calçados com manta ou rosilho, os calçados são pixel a pixel os do cavalo liso (as 0 trocas de perna valem igual).
// Pelagens genéticas, onda 1 (2026-12-07):
//   franja   a divisa do rosilho é a franja em dentes (no lugar do xadrez de 1 px): xadrez ≤ 6‰ dos pixels de pelagem
//            (células 2×2 do tipo ab/ba na imagem pintada, a medida do estudo B) e nenhum pixel solto dos dois lados;
//   rodado   as rodas do tordilho rodado são carimbos INTEIROS de 5 a 9 px com a forma de FORMAS_RODA, a 1 px ou mais
//            uma da outra, presas ao ponto delas no corpo (até RODADO.longe), 1 degrau acima da pelagem; nunca 1 px,
//            nunca xadrez (≤ 6‰); o branco das marcas e as pontas ficam por cima.
// Pelagens, onda 2 (2026-12-07), nos 3 portes, em galope e esforço, sobre as cores da onda 1:
//   leopardo cada pinta fica parada em relação ao tronco (ou ao pescoço, à coxa e ao braço): ≤ 1,5 px com a semente 0 e
//            ≤ 2 px com as outras; pintas INTEIRAS (a forma do carimbo, 3 a 7 px); 0 soltos, furos ou ilhas; até 22%
//            das pintas somem de um quadro para o seguinte (o vai e vem dos carimbos, como as rodas do rodado);
//   oveiro   cada malha (flanco e pescoço) parada em relação ao tronco (≤ 1,5 / ≤ 2 px); não cruza o dorso; pernas
//            escuras (branco na perna só para fechar furo de 1 px); cara branca; 0 soltos, furos ou ilhas;
//   salpico  a divisa (o topo do branco por coluna) parada (≤ 1,5 / ≤ 2 px); pernas brancas (canela sem branco ≤ 2 px);
//            o flanco e o peito não sobem além do desenho; cabeça sem branco fora da cara; 0 soltos, furos ou ilhas
//            (os do calçado da onda 1 não contam: são os mesmos do calçado alto nos quatro);
//   malacara a zona da cara inteira branca (fora dela, só furo fechado); 0 soltos, furos ou ilhas;
//   todos    0 trocas de perna; xadrez ≤ 6‰; cores da Resurrect 64.
// Pintas irregulares e borda suave (2026-12-07):
//   formas   as bibliotecas FORMAS_PINTA (3 a 7 px) e FORMAS_RODA (5 a 9 px) só têm formas irregulares desenhadas à mão:
//            nenhuma enche a própria caixa, nenhuma é simétrica nos dois espelhos (a cruz "+", o quadrado, o octógono),
//            todas inteiras (4 vizinhos), sem repetir, e o pixel de origem (o mais perto do ponto) é da forma; na
//            manta, os índices 0–6 guardam o papel de antes (os pontos postos à mão);
//   borda    a borda suave do leopardo e da manta: 1 tom do branco, só no pixel branco com 2 ou mais vizinhos em cruz
//            na pinta (o degrau, o canto cortado) — nunca o anel inteiro, nunca longe de uma pinta do quadro (entra e sai
//            com ela) —, entre o branco do lugar e a pinta pelo valor (2 degraus nas pelagens escuras, 1 nas claras);
//            nenhuma outra marca muda.
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gerar, texto, lerPapeis, ARQ, DIR, W, H } from './pelagem-dados.mjs'
import { decodePng } from './png.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url)
const Marcas = req('../src/marcas.js'), Sprites = req('../src/sprites.js'), GD = req('../src/data.js'), Genes = req('../src/genes.js')
const { PERNAS, PARTE, MALHA, BRANCOS } = Marcas
const PORTES = ['padrao', 'esguio', 'robusto'], CICLOS = ['galope', 'esforco'], N = 12
const R64 = new Set(('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0').split(' '))

let fails = 0, count = 0
// PELAGEM_SO=<regex> roda só os testes cujo nome casa (para depurar; o resumo de medidas pode sair incompleto)
const SO = process.env.PELAGEM_SO ? new RegExp(process.env.PELAGEM_SO) : null
function test(name, fn) {
  if (SO && !SO.test(name)) return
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
test('ids das marcas (GameData.MARCAS) são os de sempre, os da onda 2 entram no FIM das listas e os calçados seguem a tabela do dono', () => {
  assert.deepStrictEqual(GD.MARCAS.cara, ['nenhuma', 'estrela', 'listra', 'frente', 'malacara'])
  assert.deepStrictEqual(GD.MARCAS.patas, [0, 1, 2, 3, 4])
  assert.deepStrictEqual(GD.MARCAS.corpo, ['liso', 'malhado', 'pintado', 'ruao', 'leopardo', 'oveiro', 'salpico'])
  // (os valores de antes da onda 2 são os primeiros de cada lista: é deles que saem as marcas dos cavalos antigos)
  assert.deepStrictEqual(GD.MARCAS.antigas, { cara: 4, patas: 5, corpo: 4 })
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
// soltos (branco sem vizinho branco), furos de 1 px e ilhas de menos de MIN_ILHA px de uma camada (semCalcado: a ilha
// só conta se tem um pixel de pelagem fora da zona dos calçados — o calçado da onda 1 pinta a canela fina, desenhada só
// de contorno ou entre dois contornos, e esse pedaço sozinho não é ilha da marca: o calçado alto faz o mesmo)
function bordas(Q, cam, semCalcado) {
  const idx = Q.idx; let soltos = 0, furos = 0, ilhas = 0
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (!pelo(idx[i]) || (semCalcado && Q.rot[i] >= 1 && Q.rot[i] <= 4)) continue
    let nb = 0, nc = 0; for (const d of [-1, 1, -W, W]) if (pelo(idx[i + d])) { if (branco(cam[i + d])) nb++; else nc++ }
    if (branco(cam[i]) && nb === 0) soltos++
    if (!branco(cam[i]) && nc === 0 && nb >= 2) furos++
  }
  const visto = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) {
    if (!branco(cam[i]) || visto[i]) continue
    let n = 0, np = 0; const pilha = [i]; visto[i] = 1
    while (pilha.length) { const j = pilha.pop(); n++; if (pelo(idx[j]) && !(Q.rot[j] >= 1 && Q.rot[j] <= 4)) np++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = j + dy * W + dx; if (k >= 0 && k < W * H && branco(cam[k]) && !visto[k]) { visto[k] = 1; pilha.push(k) } } }
    if (n < Marcas.MIN_ILHA && (!semCalcado || np > 0)) ilhas++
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
// ---- as bibliotecas de formas (pintas irregulares, 2026-12-07)
// a forma normalizada (o canto de cima à esquerda em 0,0), a caixa dela e os dois espelhos
const normF = (F) => { const x0 = Math.min(...F.map((p) => p[0])), y0 = Math.min(...F.map((p) => p[1])); return F.map(([x, y]) => `${x - x0},${y - y0}`).sort().join(' ') }
const caixaF = (F) => { const xs = F.map((p) => p[0]), ys = F.map((p) => p[1]); return [Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1] }
const espelhoX = (F) => F.map(([x, y]) => [-x, y]), espelhoY = (F) => F.map(([x, y]) => [x, -y])
function inteira(F) {
  const tem = new Set(F.map((p) => p.join(','))), visto = new Set([F[0].join(',')]), pilha = [F[0]]
  while (pilha.length) { const [x, y] = pilha.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (tem.has(k) && !visto.has(k)) { visto.add(k); pilha.push([x + dx, y + dy]) } } }
  return visto.size === F.length
}
function confereBiblioteca(nome, L, min, max) {
  const vistas = new Set()
  L.forEach((F, k) => {
    const onde = `${nome}[${k}] (${normF(F)})`, [cw, ch] = caixaF(F)
    assert.ok(F.length >= min && F.length <= max, `${onde}: ${F.length} px (esperado de ${min} a ${max})`)
    assert.ok(F.length < cw * ch, `${onde}: enche a própria caixa ${cw}×${ch}`)
    assert.ok(!(normF(espelhoX(F)) === normF(F) && normF(espelhoY(F)) === normF(F)), `${onde}: simétrica nos dois espelhos (a cruz, o quadrado, o octógono)`)
    assert.ok(inteira(F), `${onde}: não é inteira (4 vizinhos)`)
    assert.ok(F.some(([x, y]) => x === 0 && y === 0), `${onde}: o pixel de origem não é da forma`)
    assert.ok(!vistas.has(normF(F)), `${onde}: repetida`); vistas.add(normF(F))
  })
}
test('formas: FORMAS_PINTA (3 a 7 px) e FORMAS_RODA (5 a 9 px) só têm formas irregulares — nenhuma enche a caixa, nenhuma é a cruz simétrica —, inteiras, sem repetir, com a origem na forma; os índices da manta guardam o papel', () => {
  confereBiblioteca('FORMAS_PINTA', Marcas.FORMAS_PINTA, 3, 7)
  confereBiblioteca('FORMAS_RODA', Marcas.FORMAS_RODA, 5, 9)
  // a cruz "+" de 5 px não está em nenhuma das duas
  const cruz = normF([[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]])
  for (const F of Marcas.FORMAS_PINTA.concat(Marcas.FORMAS_RODA)) assert.notStrictEqual(normF(F), cruz, 'a cruz simétrica')
  // os papéis dos índices que a manta põe à mão (MANTAS): 0 a redonda, 1 e 3 deitadas, 2 e 5 em pé, 3 maior que 1, 5 maior que 2
  const [w0, h0] = caixaF(Marcas.FORMAS_PINTA[0]), [w1, h1] = caixaF(Marcas.FORMAS_PINTA[1]), [w2, h2] = caixaF(Marcas.FORMAS_PINTA[2]), [w3, h3] = caixaF(Marcas.FORMAS_PINTA[3]), [w5, h5] = caixaF(Marcas.FORMAS_PINTA[5])
  assert.ok(Math.abs(w0 - h0) <= 1 && w1 > h1 && w3 > h3 && h2 > w2 && h5 > w5, 'o papel dos índices 0–5 da manta')
  assert.ok(Marcas.FORMAS_PINTA[3].length > Marcas.FORMAS_PINTA[1].length && Marcas.FORMAS_PINTA[5].length > Marcas.FORMAS_PINTA[2].length, 'as grandes (3, 5) maiores que as pequenas (1, 2)')
  for (const D of Marcas.MANTAS) for (const p of D.pintas) assert.ok(p[2] >= 0 && p[2] <= 6, `${D.nome}: índice ${p[2]} fora dos papéis 0–6`)
})
test('manta: semente 0 = o desenho A sem deformar; a mesma semente dá a mesma manta; as 3 mantas aparecem; pintas de 3 px ou mais', () => {
  const a = Marcas.mantaDe(4242), b = Marcas.mantaDe(4242)
  assert.deepStrictEqual(JSON.stringify([a.variante, a.malha.du, a.malha.dv, a.malha.esc, a.pintas]), JSON.stringify([b.variante, b.malha.du, b.malha.dv, b.malha.esc, b.pintas]))
  const z = Marcas.mantaDe(0)
  assert.strictEqual(z.variante, 0); assert.ok(z.malha.du === 0 && z.malha.dv === 0 && z.malha.esc === 1 && z.malha.gordo === 0 && z.malha.onda === 0)
  assert.deepStrictEqual(z.pintas.map((p) => [Math.round(p.u * MALHA.RES + MALHA.GX - 0.5), Math.round(p.v * MALHA.RES + MALHA.GY - 0.5), p.forma]), Marcas.MANTAS[0].pintas)
  const vs = new Set(); for (let s = 1; s <= 40; s++) vs.add(Marcas.mantaDe(s).variante)
  assert.strictEqual(vs.size, Marcas.MANTAS.length)
  for (const F of Marcas.FORMAS_PINTA) assert.ok(F.length >= 3, 'forma de pinta com menos de 3 px')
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
test('manta: cada pinta é um carimbo inteiro (3 a 7 px), fica a até 1,5 px do ponto dela no corpo e o desenho aprovado tem 5 ou mais à vista em todo quadro', () => {
  const norm = (px) => normF(px.map((j) => [j % W, (j / W) | 0])), conhecidas = new Set(Marcas.FORMAS_PINTA.map(normF))
  let pior = 0, menos = Infinity, mais = 0
  for (const sem of SEMENTES) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, MANTA, sem), mt = Marcas.mantaDe(sem), c = [0, 0], ps = pintasDe(Q, cam)
    if (/-/.test(q)) { mais = Math.max(mais, ps.length); if (sem === 0) menos = Math.min(menos, ps.length) }
    assert.ok(ps.length <= mt.pintas.length, `semente ${sem} ${porte}/${q}: ${ps.length} pintas (a manta tem ${mt.pintas.length})`)
    for (const px of ps) {
      assert.ok(px.length >= 3 && px.length <= 7, `semente ${sem} ${porte}/${q}: pinta de ${px.length} px em ${px[0] % W},${(px[0] / W) | 0}`)
      assert.ok(conhecidas.has(norm(px)), `semente ${sem} ${porte}/${q}: pinta fora das formas (${norm(px)}) em ${px[0] % W},${(px[0] / W) | 0}`)
      // a origem do carimbo (o [0, 0] da forma) na coordenada da máscara × o ponto mais perto da lista
      const F = Marcas.FORMAS_PINTA.find((f) => normF(f) === norm(px)), x0 = Math.min(...px.map((j) => j % W)), y0 = Math.min(...px.map((j) => (j / W) | 0))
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
// quanto (px) um pixel de pelagem fora da zona de base nominal está além da linha dela, medido ao longo do osso: o pescoço
// pela linha da garganta (a junta neck_mid, perpendicular ao osso neck_mid → head), a perna pelo ponto TAU_ROSILHO do osso
// de cima dela. null: o pixel não é de pescoço nem de perna (aí vale a distância ao pixel de base mais perto).
function alemDaLinha(Q, i) {
  const pt = Q.corpo.parte[i], J = Q.J, x = i % W + 0.5, y = ((i / W) | 0) + 0.5
  if (pt === PARTE.pescoco) {
    const gx = J.head[0] - J.neck_mid[0], gy = J.head[1] - J.neck_mid[1], len = Math.hypot(gx, gy)
    return -(((x - J.neck_mid[0]) * gx + (y - J.neck_mid[1]) * gy) / (len * len) - Marcas.GARGANTA_ROSILHO) * len
  }
  if ((pt === PARTE.perna || pt === PARTE.canela) && Q.corpo.perna[i] >= 0) {
    const P = PERNAS[Q.corpo.perna[i]], a = J[P.j[1]], b = J[P.j[2]]
    return (Marcas.TAU_ROSILHO - Q.corpo.tau[i]) * Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  return null
}
test('rosilho: a divisa com a cor de base fica a até 1,5 px da linha das juntas e a mistura só existe na faixa de passagem', () => {
  const F = Marcas.FAIXA_ROSILHO; medidas.divisa = {}; medidas.mistura = 0
  assert.ok(Math.max(...Marcas.DENTES_ROSILHO) === F && Math.min(...Marcas.DENTES_ROSILHO) === 0, 'os dentes da franja vão de 0 a FAIXA_ROSILHO px')
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, ROSILHO, 0), zb = baseNominal(Q), corpo = new Uint8Array(W * H); let pior = 0, mist = 0, n = 0, onde = ''
    const maior = (d, i, tipo) => { if (d > pior) { pior = d; onde = `${tipo} em ${i % W},${(i / W) | 0}` } }
    for (let i = 0; i < W * H; i++) corpo[i] = pelo(Q.idx[i]) && !zb[i] ? 1 : 0
    for (let i = 0; i < W * H; i++) {
      if (!pelo(Q.idx[i])) { assert.ok(!ruao(cam[i]), `${porte}/${q}: ruão fora da pelagem`); continue }
      n++
      // ruão dentro da zona de base nominal: até onde entra; cor de base no corpo nominal: até onde vai além da faixa
      if (ruao(cam[i]) && zb[i]) maior(distAte(corpo, i, 8), i, 'ruão na zona de base')
      // (a franja: a cor de base avança até F px além da linha, ao longo do osso)
      // (a franja: a cor de base avança até F px além da linha, ao longo do osso; na beira da silhueta não há pixel de
      // base do outro lado da linha para medir, e o resto pequeno que a limpeza devolve à base fica junto dela)
      if (!ruao(cam[i]) && !zb[i]) { mist++; const d = alemDaLinha(Q, i); maior(Math.min(distAte(zb, i, 12), d === null ? Infinity : d) - F, i, 'cor de base no corpo') }
    }
    medidas.divisa[porte] = Math.max(medidas.divisa[porte] || 0, pior); medidas.mistura = Math.max(medidas.mistura, mist / n)
    if (process.env.PELAGEM_DEBUG) console.log(`     rosilho ${porte}/${q}: divisa ${pior.toFixed(2)} px; pixels de base no corpo ${(100 * mist / n).toFixed(1)}%`)
    assert.ok(pior <= (/-/.test(q) ? 1.5 : 2.5), `${porte}/${q}: a divisa do rosilho sai ${pior.toFixed(2)} px da linha das juntas (${onde})`)
    assert.ok(mist / n <= 0.08, `${porte}/${q}: ${(100 * mist / n).toFixed(1)}% do corpo na cor de base (franja além da faixa de passagem?)`)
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
// ------------------------------------------------------------------------------------------------ franja e rodado (pelagens, onda 1)
// "quadriculado" de um quadro pintado, só nos pixels de pelagem (a medida do estudo B): xadrez = células 2×2 do tipo
// ab/ba (a ≠ b) com os 4 pixels na pelagem; órfão = pixel cuja cor não se repete em nenhum dos 4 vizinhos
function quadriculado(Q, P) {
  const cor = (i) => P.cores[P.ind[i]] || null; let n = 0, xadrez = 0, orfaos = 0
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (!pelo(Q.idx[i])) continue
    const c = cor(i); n++
    if (cor(i - 1) !== c && cor(i + 1) !== c && cor(i - W) !== c && cor(i + W) !== c) orfaos++
    if (pelo(Q.idx[i + 1]) && pelo(Q.idx[i + W]) && pelo(Q.idx[i + W + 1]) && c === cor(i + W + 1) && cor(i + 1) === cor(i + W) && c !== cor(i + 1)) xadrez++
  }
  return { n, xadrez, orfaos }
}
const CASTANHO = { coat: '#7a4a2a', accent: '#f2e6c8' }
function porMil(porte, o, comCorpo) {
  let n = 0, x = 0, orf = 0
  for (let f = 0; f < N; f++) { const Q = quadro(porte, `galope-${f}`), m = quadriculado(Q, Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, { J: Q.J, J0: Q.J0, rot: Q.rot, corpo: comCorpo ? Q.corpo : null })); n += m.n; x += m.xadrez; orf += m.orfaos }
  return { xadrez: 1000 * x / n, orfaos: 1000 * orf / n }
}
test('rosilho: a franja em dentes não quadricula — xadrez ≤ 6‰ da pelagem no galope dos 3 portes — e não deixa pixel solto de nenhum dos lados', () => {
  const base = { palette: CASTANHO, mane: '#2e222f', silks: '#d8353b', semente: 0, joquei: { padrao: 'liso', capacete: null } }
  medidas.franja = {}
  for (const porte of PORTES) {
    const liso = porMil(porte, { ...base, marcas: { cara: 'nenhuma', patas: 0, corpo: 'liso' } }, false), ros = porMil(porte, { ...base, marcas: ROSILHO }, true)
    medidas.franja[porte] = { liso, ros }
    assert.ok(ros.xadrez <= 6, `${porte}: ${ros.xadrez.toFixed(1)}‰ de xadrez no rosilho (liso: ${liso.xadrez.toFixed(1)}‰)`)
  }
  // nenhum pixel solto: nem ruão sem vizinho ruão, nem cor de base sem vizinho de base no meio do ruão (fora dos
  // rótulos de perna: o fio de 1 px da perna de lá que aparece atrás da de cá é do molde, e é o mesmo no cavalo liso)
  let soltos = 0
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, ROSILHO, 0), dl = [-1, 1, -W, W]
    for (let i = W; i < W * H - W; i++) {
      if (!pelo(Q.idx[i]) || (Q.rot[i] >= 1 && Q.rot[i] <= 4)) continue
      const eu = ruao(cam[i]); let igual = 0, outro = 0
      for (const d of dl) if (pelo(Q.idx[i + d])) { if (ruao(cam[i + d]) === eu) igual++; else outro++ }
      if (!igual && outro) { soltos++; if (process.env.PELAGEM_DEBUG) console.log(`     solto ${porte}/${q} em ${i % W},${(i / W) | 0} (${eu ? 'ruão' : 'base'})`) }
    }
  }
  medidas.franjaSoltos = soltos
  assert.strictEqual(soltos, 0, `${soltos} pixels soltos na divisa do rosilho`)
})
const RD = Marcas.PELAGEM_COD.rodado, PT = Marcas.PELAGEM_COD.pontas, roda = (c) => c >= RD && c <= RD + 3
const G_RODADO = { E: ['E', 'E'], A: ['A', 'A'], C: ['n', 'n'], D: ['n', 'n'], G: ['n', 'G'], Z: ['n', 'n'], F: ['F', 'F'], M: ['N', 'N'], tom: 1 }
const REC_RODADO = Genes.fenotipo(G_RODADO, 'agua').receita, LISO = { cara: 'nenhuma', patas: 0, corpo: 'liso' }
const camRodado = (Q, marcas, semente) => Marcas.camadaPelagem(Q.idx, W, H, Q.anc, marcas, semente, Q, { sb: Sprites.sombreiaPelagem(Q.idx, W, H), pelagem: REC_RODADO })
const FORMAS = Marcas.FORMAS_RODA.map(normF)
/** as rodas de uma camada: [{ px, x0, y0, forma (índice em FORMAS_RODA ou −1) }], pelos grupos de 8 vizinhos */
function rodasDe(cam) {
  const visto = new Uint8Array(W * H), out = []
  for (let i = 0; i < W * H; i++) {
    if (!roda(cam[i]) || visto[i]) continue
    const px = [], pilha = [i]; visto[i] = 1
    while (pilha.length) {
      const j = pilha.pop(); px.push(j)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = j + dy * W + dx; if (k >= 0 && k < W * H && roda(cam[k]) && !visto[k]) { visto[k] = 1; pilha.push(k) } }
    }
    const x0 = Math.min(...px.map((j) => j % W)), y0 = Math.min(...px.map((j) => (j / W) | 0))
    out.push({ px, x0, y0, forma: FORMAS.indexOf(px.map((j) => (j % W - x0) + ',' + (((j / W) | 0) - y0)).sort().join(' ')) })
  }
  return out
}
test('rodado: a receita do tordilho rodado traz as rodas 1 degrau acima da pelagem; as formas têm de 5 a 9 px; a mesma semente dá as mesmas rodas', () => {
  assert.deepStrictEqual(REC_RODADO.rodado, ['#c7dcd0', '#9babb2', '#7f708a', '#625565'])
  assert.deepStrictEqual(REC_RODADO.rodado.slice(1), REC_RODADO.rampa.slice(0, 3), 'cada tom da roda é o degrau acima do tom da pelagem')
  for (const F of Marcas.FORMAS_RODA) assert.ok(F.length >= 5 && F.length <= 9, 'forma de ' + F.length + ' px')
  assert.deepStrictEqual(Marcas.rodasDe(77), Marcas.rodasDe(77))
  assert.notDeepStrictEqual(Marcas.rodasDe(77), Marcas.rodasDe(78))
  for (const s of SEMENTES) {
    const pts = Marcas.rodasDe(s)
    assert.ok(pts.length >= 40 && pts.length <= 80, `semente ${s}: ${pts.length} pontos de roda`)
    for (const p of pts) assert.ok(p.forma >= 0 && p.forma < Marcas.FORMAS_RODA.length && p.u > -0.4 && p.u < 1.3 && p.v > -0.55 && p.v < 0.4)
  }
  // sem a receita (cavalo sem genes) e no tordilho ferro ou claro: nenhuma roda
  const Q = quadro('padrao', 'galope-2')
  assert.strictEqual(rodasDe(camada(Q, LISO, 5)).length, 0)
  for (const tom of [0, 2]) { const r = Genes.fenotipo({ ...G_RODADO, tom }, 'agua').receita; assert.strictEqual(r.rodado, null); assert.strictEqual(rodasDe(Marcas.camadaPelagem(Q.idx, W, H, Q.anc, LISO, 5, Q, { pelagem: r })).length, 0) }
})
test('rodado: cada roda é um carimbo inteiro de 5 a 9 px, a 1 px ou mais das outras, presa ao ponto dela no corpo, no degrau da pelagem (24 quadros + parado + retrato, 3 portes, 9 sementes)', () => {
  let menos = Infinity, mais = 0, longe = 0, total = 0
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) for (const s of SEMENTES) {
    const Q = quadro(porte, q), sb = Sprites.sombreiaPelagem(Q.idx, W, H), cam = camRodado(Q, LISO, s), rs = rodasDe(cam), pts = Marcas.rodasDe(s)
    for (const r of rs) {
      assert.ok(r.forma >= 0, `${porte}/${q}, semente ${s}: roda de ${r.px.length} px em ${r.x0},${r.y0} não é um carimbo inteiro`)
      assert.ok(r.px.length >= 5 && r.px.length <= 9)
      // presa ao corpo: o pixel de origem do carimbo (o [0, 0] da forma) está a até RODADO.longe (unidades do tronco) de
      // um ponto da grade
      const F = Marcas.FORMAS_RODA[r.forma], a = (r.y0 - Math.min(...F.map((c) => c[1]))) * W + r.x0 - Math.min(...F.map((c) => c[0])), U = Q.corpo.U[a], V = Q.corpo.V[a]; let d = Infinity
      for (const p of pts) d = Math.min(d, Math.hypot(p.u - U, p.v - V))
      assert.ok(d <= Marcas.RODADO.longe + 1e-6, `${porte}/${q}, semente ${s}: roda em ${r.x0},${r.y0} a ${(d * 32).toFixed(2)} células do ponto dela`)
      longe = Math.max(longe, d * Q.T.L)
      const conta = [0, 0, 0, 0]
      for (const j of r.px) {
        const pt = Q.corpo.parte[j]
        assert.ok(pelo(Q.idx[j]) && pt !== PARTE.cabeca && pt !== PARTE.canela && !(Q.corpo.perna[j] >= 0 && PERNAS[Q.corpo.perna[j]].longe), `${porte}/${q}: roda fora do corpo (${Object.keys(PARTE)[pt]})`)
        conta[sb[j] === 16 ? 0 : sb[j] === 2 ? 1 : sb[j] === 3 ? 2 : 3]++
        assert.strictEqual(cam[j], cam[r.px[0]], `${porte}/${q}: roda com dois tons em ${r.x0},${r.y0}`)
      }
      // a roda inteira num tom só: o degrau mais comum da pelagem debaixo dela (no empate, o mais claro)
      assert.strictEqual(cam[r.px[0]] - RD, conta.indexOf(Math.max(...conta)), `${porte}/${q}: degrau da roda em ${r.x0},${r.y0}`)
    }
    if (/-/.test(q) && s === 0) { menos = Math.min(menos, rs.length); mais = Math.max(mais, rs.length) }
    total += rs.length
  }
  medidas.rodas = { menos, mais, longe, total }
  assert.ok(menos >= 8, `só ${menos} rodas à vista num quadro (semente 0)`)
})
test('rodado: nunca xadrez (≤ 6‰ da pelagem no galope dos 3 portes); o branco das marcas e as pontas ficam por cima; o rosilho cobre as rodas', () => {
  const o = { palette: Genes.paletaDe(Genes.fenotipo(G_RODADO, 'agua')), pelagem: REC_RODADO, silks: '#d8353b', marcas: LISO, semente: 0, joquei: { padrao: 'liso', capacete: null } }
  medidas.rodado = {}
  for (const porte of PORTES) {
    const m = porMil(porte, o, true); medidas.rodado[porte] = m
    assert.ok(m.xadrez <= 6, `${porte}: ${m.xadrez.toFixed(1)}‰ de xadrez no rodado`)
  }
  // pintura: as rodas nos índices 36–39 com a rampa das rodas, as pontas nos 32–35
  const Q = quadro('padrao', 'galope-2'), P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, { J: Q.J, J0: Q.J0, rot: Q.rot, corpo: Q.corpo })
  const usa = (a, b) => { let n = 0; for (const v of P.ind) if (v >= a && v <= b) n++; return n }
  assert.deepStrictEqual(P.cores.slice(36, 40), REC_RODADO.rodado); assert.deepStrictEqual(P.cores.slice(32, 36), REC_RODADO.pontas.rampa)
  assert.ok(usa(36, 39) >= 40 && usa(32, 35) >= 20, `rodas ${usa(36, 39)} px, pontas ${usa(32, 35)} px`)
  for (const porte of PORTES) for (const q of ['galope-0', 'galope-5', 'esforco-9', 'parado']) for (const s of [0, 3, 12345]) {
    const Q2 = quadro(porte, q), so = camRodado(Q2, LISO, s)
    for (const marcas of [{ cara: 'frente', patas: 4, corpo: 'malhado' }, { cara: 'listra', patas: 2, corpo: 'pintado' }]) {
      // (com os tons da pelagem do rodado nas duas: a borda suave da manta sai deles)
      const sem = Marcas.camadaPelagem(Q2.idx, W, H, Q2.anc, marcas, s, Q2, { sb: Sprites.sombreiaPelagem(Q2.idx, W, H), tons: REC_RODADO.rampa }), com = camRodado(Q2, marcas, s)
      for (let i = 0; i < W * H; i++) {
        if (branco(sem[i])) assert.strictEqual(com[i], sem[i], `${porte}/${q}: o branco das marcas mudou com as rodas em ${i % W},${(i / W) | 0}`)
        if (roda(com[i])) assert.ok(!branco(sem[i]) && !(Q2.rot[i] >= 1 && Q2.rot[i] <= 4), `${porte}/${q}: roda sobre o branco ou na canela`)
      }
      for (const r of rodasDe(com)) assert.ok(r.forma >= 0, `${porte}/${q}, ${marcas.corpo}: roda cortada pelo branco (${r.px.length} px)`)
    }
    // rosilho: nenhuma roda
    assert.strictEqual(rodasDe(camRodado(Q2, ROSILHO, s)).length, 0, `${porte}/${q}: rodas no rosilho`)
    assert.ok(rodasDe(so).length > 0)
  }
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
  const MS = [{ cara: 'frente', patas: 4, corpo: 'malhado' }, { cara: 'listra', patas: 2, corpo: 'pintado' }, { cara: 'estrela', patas: 3, corpo: 'ruao' }, { cara: 'nenhuma', patas: 1, corpo: 'liso' },
    { cara: 'malacara', patas: 2, corpo: 'liso' }, { cara: 'estrela', patas: 3, corpo: 'leopardo' }, { cara: 'nenhuma', patas: 4, corpo: 'oveiro' }, { cara: 'listra', patas: 1, corpo: 'salpico' }]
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

// ------------------------------------------------------------------------------------------------ onda 2: leopardo, oveiro, salpico e malacara
const LEOPARDO = { cara: 'nenhuma', patas: 0, corpo: 'leopardo' }, OVEIRO = { cara: 'nenhuma', patas: 0, corpo: 'oveiro' }, SALPICO = { cara: 'nenhuma', patas: 0, corpo: 'salpico' }
const MALACARA = { cara: 'malacara', patas: 0, corpo: 'liso' }, COD = Marcas.PELAGEM_COD
const sbDe = (Q) => Q.sb || (Q.sb = Sprites.sombreiaPelagem(Q.idx, W, H))
const camSb = (Q, marcas, semente, pelagem) => Marcas.camadaPelagem(Q.idx, W, H, Q.anc, marcas, semente, Q, { sb: sbDe(Q), pelagem })
const rotulada = (Q, i) => Q.rot[i] >= 1 && Q.rot[i] <= 4
// a altura de um pixel na perna do rótulo dele, como a camada a mede (1 = joelho/cotovelo · 2 = jarrete · 3 = casco)
function tauRotulo(Q, i) {
  const P = PERNAS[Q.rot[i] - 1], x = i % W + 0.5, y = ((i / W) | 0) + 0.5, seg = (a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1]; let t = ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t; return [Math.hypot(x - a[0] - t * vx, y - a[1] - t * vy), t] }
  const sa = seg(Q.J[P.j[1]], Q.J[P.j[2]]), sc = seg(Q.J[P.j[2]], Q.J[P.j[3]])
  return sc[0] <= sa[0] ? 2 + sc[1] : 1 + sa[1]
}
// a grade no (U, V) do corpo (1 célula = 1/32 do tronco, perto de 1 px): 0 fora · 1 pelagem · 2 marcada. Para o que não é do
// tronco: o pescoço se mexe em relação a ele, e a marca tem de ficar parada em relação ao PESCOÇO.
const UW = 128, UH = 96, UX = 40, UY = 50
function gradeUV(Q, marca, onde) {
  const g = new Uint8Array(UW * UH)
  for (let i = 0; i < W * H; i++) {
    if (!pelo(Q.idx[i]) || (onde && !onde(i))) continue
    const a = Math.floor(Q.corpo.U[i] * 32) + UX, b = Math.floor(Q.corpo.V[i] * 32) + UY
    if (a >= 0 && b >= 0 && a < UW && b < UH) g[b * UW + a] = Math.max(g[b * UW + a], marca(i) ? 2 : 1)
  }
  return g
}
function desvioUV(ga, gb) {
  let ax = 0, ay = 0, an = 0, bx = 0, by = 0, bn = 0
  for (let i = 0; i < UW * UH; i++) {
    if (!ga[i] || !gb[i]) continue
    if (ga[i] === 2) { ax += i % UW; ay += (i / UW) | 0; an++ }
    if (gb[i] === 2) { bx += i % UW; by += (i / UW) | 0; bn++ }
  }
  return an && bn ? Math.hypot(ax / an - bx / bn, ay / an - by / bn) : null
}
// o pior desvio (px) de uma marca nos 12 quadros de um ciclo, em relação ao quadro 0: no referencial do tronco (gradeDe)
// ou, com uv, no (U, V) do corpo
function piorDesvio(porte, ciclo, grade, uv) {
  const gs = Array.from({ length: N }, (_, f) => grade(quadro(porte, `${ciclo}-${f}`)))
  let pior = 0
  for (let f = 1; f < N; f++) { const d = uv ? desvioUV(gs[0], gs[f]) : desvio(gs[0], gs[f]); if (d != null) pior = Math.max(pior, uv ? d * quadro(porte, `${ciclo}-${f}`).T.L / 32 : d) }
  return pior
}
// a coordenada em que a pinta do leopardo se prende: no tronco, o referencial do tronco (rígido: o (U, V) do tronco perto
// das pernas é puxado pelos ossos delas, e uma pinta presa a ele escorregaria até 10 px); no pescoço, na coxa e no braço,
// o (U, V)
const coordLeo = (Q, i) => Q.corpo.parte[i] === PARTE.tronco ? Q.T.para([i % W + 0.5, ((i / W) | 0) + 0.5]) : [Q.corpo.U[i], Q.corpo.V[i]]
const FORMAS_P = Marcas.FORMAS_PINTA.map(normF)
/** as pintas de um leopardo: os grupos (4 vizinhos) de pelagem sem branco, fora das canelas e sem encostar nelas, que
 * encostam no branco:
 * [{ px, x0, y0, forma (índice em FORMAS_PINTA ou −1) }] */
function pintasLeopardo(Q, cam) {
  const visto = new Uint8Array(W * H), lista = []
  for (let i = 0; i < W * H; i++) {
    if (!pelo(Q.idx[i]) || branco(cam[i]) || rotulada(Q, i) || visto[i]) continue
    const px = [], pilha = [i]; visto[i] = 1
    while (pilha.length) { const j = pilha.pop(); px.push(j); for (const d of [-1, 1, -W, W]) { const k = j + d; if (k >= 0 && k < W * H && pelo(Q.idx[k]) && !branco(cam[k]) && !rotulada(Q, k) && !visto[k]) { visto[k] = 1; pilha.push(k) } } }
    if (!px.some((j) => [-1, 1, -W, W].some((d) => branco(cam[j + d])))) continue   // pelagem fechada entre contornos
    // (o que encosta no fim escuro da canela — a parte com rótulo de perna sem branco — continua a canela: não é pinta)
    if (px.some((j) => [-1, 1, -W, W].some((d) => rotulada(Q, j + d) && pelo(Q.idx[j + d]) && !branco(cam[j + d])))) continue
    const x0 = Math.min(...px.map((j) => j % W)), y0 = Math.min(...px.map((j) => (j / W) | 0))
    lista.push({ px, x0, y0, forma: FORMAS_P.indexOf(px.map((j) => (j % W - x0) + ',' + (((j / W) | 0) - y0)).sort().join(' ')) })
  }
  return lista
}
const medidas2 = { leopardo: {}, oveiro: {}, salpico: {}, malacara: {} }
test('onda 2: as máscaras novas (oveiro e salpico) têm o campo de distância exato; semente 0 = o desenho A, a linha A e a densidade do estudo, sem deformar; a mesma semente dá o mesmo desenho; as variantes aparecem', () => {
  const G = MALHA
  for (const nome of Marcas.OVEIROS.flat().concat(Marcas.SALPICOS)) {
    const M = Marcas.mascaraMalha(nome); let pior = 0, dentro = 0
    for (let b = 0; b < G.GH; b += 3) for (let a = 0; a < G.GW; a += 3) {
      const eu = M.m[b * G.GW + a]; let d2 = Infinity
      for (let y = 0; y < G.GH; y++) for (let x = 0; x < G.GW; x++) if (M.m[y * G.GW + x] !== eu) d2 = Math.min(d2, (x - a) * (x - a) + (y - b) * (y - b))
      pior = Math.max(pior, Math.abs((eu ? 1 : -1) * (Math.sqrt(d2) - 0.5) - M.d[b * G.GW + a]))
    }
    for (const v of M.m) dentro += v
    assert.ok(pior < 1e-4, `${nome}: erro ${pior}`); assert.ok(dentro >= 30, `${nome}: máscara com ${dentro} células`)
  }
  // oveiro: nenhuma máscara do tronco sobe além da linha 21 da grade (o dorso fica na linha 16 ou 17); salpico: a linha
  // nunca passa da linha 20 para cima, e a máscara desce inteira até o fim da grade
  for (const nome of Marcas.OVEIROS.flat()) { const M = Marcas.mascaraMalha(nome); if (M.cu < 1) for (let b = 0; b < 21; b++) for (let a = 0; a < G.GW; a++) assert.ok(!M.m[b * G.GW + a], `${nome}: célula ${a},${b} perto do dorso`) }
  for (const nome of Marcas.SALPICOS) { const M = Marcas.mascaraMalha(nome); for (let a = 0; a < G.GW; a++) { let visto = false; for (let b = 0; b < G.GH; b++) { if (M.m[b * G.GW + a]) { assert.ok(b >= 20, `${nome}: branco na linha ${b}`); visto = true } else assert.ok(!visto, `${nome}: furo abaixo da linha em ${a},${b}`) } assert.ok(visto, `${nome}: coluna ${a} sem branco`) } }
  const o0 = Marcas.oveiroDe(0), s0 = Marcas.salpicoDe(0), l0 = Marcas.leopardoDe(0)
  assert.strictEqual(o0.variante, 0); assert.ok(o0.malhas.every((m) => m.du === 0 && m.dv === 0 && m.esc === 1 && m.gordo === 0 && m.onda === 0))
  assert.strictEqual(s0.variante, 0); assert.ok(s0.malha.du === 0 && s0.malha.dv === 0 && s0.malha.esc === 1 && s0.malha.gordo === 0 && s0.malha.onda === 0)
  assert.strictEqual(l0.densidade, Marcas.LEOPARDO.densidade)
  const lim = (m) => [m.nome, m.du, m.dv, m.esc, m.gordo, m.onda, m.f1, m.f2]
  assert.deepStrictEqual(Marcas.oveiroDe(4242).malhas.map(lim), Marcas.oveiroDe(4242).malhas.map(lim)); assert.deepStrictEqual(lim(Marcas.salpicoDe(4242).malha), lim(Marcas.salpicoDe(4242).malha))
  assert.deepStrictEqual(JSON.stringify(Marcas.leopardoDe(4242).pintas), JSON.stringify(Marcas.leopardoDe(4242).pintas)); assert.notDeepStrictEqual(Marcas.leopardoDe(77).pintas, Marcas.leopardoDe(78).pintas)
  const vo = new Set(), vs = new Set()
  for (let s = 1; s <= 40; s++) {
    const o = Marcas.oveiroDe(s), sp = Marcas.salpicoDe(s), lp = Marcas.leopardoDe(s); vo.add(o.variante); vs.add(sp.variante)
    // a deformação fica nos limites do cabeçalho (o oveiro quase não anda na vertical, para não chegar ao dorso)
    for (const m of o.malhas) assert.ok(Math.abs(m.du) <= 0.03 && Math.abs(m.dv) <= 0.012 && m.esc >= 0.94 && m.esc <= 1.06 && Math.abs(m.gordo) <= 0.5 && m.onda >= 0.008 && m.onda <= 0.018, `oveiro, semente ${s}`)
    assert.ok(Math.abs(sp.malha.du) <= 0.04 && Math.abs(sp.malha.dv) <= 0.02 && sp.malha.esc >= 0.97 && sp.malha.esc <= 1.03, `salpico, semente ${s}`)
    assert.ok(lp.densidade >= Marcas.LEOPARDO.dens[0] && lp.densidade <= Marcas.LEOPARDO.dens[1] && lp.pintas.length >= 100, `leopardo, semente ${s}: densidade ${lp.densidade}, ${lp.pintas.length} pontos`)
    for (const p of lp.pintas) assert.ok(p.forma >= 0 && p.forma < Marcas.FORMAS_PINTA.length)
  }
  assert.strictEqual(vo.size, Marcas.OVEIROS.length); assert.strictEqual(vs.size, Marcas.SALPICOS.length)
  const Q = quadro('padrao', 'galope-3')
  for (const m of [LEOPARDO, OVEIRO, SALPICO]) { assert.deepStrictEqual(camada(Q, m, 77), camada(Q, m, 77)); assert.notDeepStrictEqual(camada(Q, m, 77), camada(Q, m, 78), m.corpo + ': a semente não muda o desenho') }
})
// ---- leopardo
test('leopardo: o cavalo inteiro branco, menos o fim das canelas; cada pinta é um carimbo inteiro (3 a 7 px) a até 1,5 px do ponto dela no corpo; 0 soltos, 0 furos, 0 ilhas (24 quadros + parado + retrato, 3 portes, 9 sementes)', () => {
  const L = medidas2.leopardo; L.pior = 0; L.menos = Infinity; L.mais = 0; L.total = 0; L.bordas = 0; L.canela = 0; L.cobre = 1
  const ZONA = (Q, i) => { const pt = Q.corpo.parte[i]; return pt === PARTE.tronco || pt === PARTE.pescoco || (pt === PARTE.coxa && !PERNAS[Q.corpo.perna[i]].longe) }
  for (const sem of SEMENTES) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, LEOPARDO, sem), lp = Marcas.leopardoDe(sem), ps = pintasLeopardo(Q, cam), onde = `semente ${sem} ${porte}/${q}`
    let n = 0, nb = 0, fora = 0
    for (let i = 0; i < W * H; i++) {
      if (!pelo(Q.idx[i])) { assert.ok(!branco(cam[i]), `${onde}: branco fora da pelagem`); if (Q.idx[i] === 6) assert.ok(cam[i] === COD.cascoEscuro || cam[i] === COD.focinho, `${onde}: casco ou focinho ${cam[i]}`); continue }
      assert.ok(cam[i] === 0 || branco(cam[i]), `${onde}: código ${cam[i]} na pelagem`)
      n++; if (branco(cam[i])) nb++
      // a quartela: abaixo do corte (com 1/4 de osso de folga) nada de branco; acima dele, branco
      if (rotulada(Q, i)) { const t = tauRotulo(Q, i); if ((t >= Marcas.LEOPARDO.tau + 0.25 && branco(cam[i])) || (t <= Marcas.LEOPARDO.tau - 0.25 && !branco(cam[i]))) fora++ }
    }
    L.canela = Math.max(L.canela, fora); L.cobre = Math.min(L.cobre, nb / n)
    assert.ok(fora <= 6, `${onde}: ${fora} px de canela do lado errado do corte`)
    assert.ok(nb / n >= 0.72, `${onde}: só ${(100 * nb / n).toFixed(0)}% da pelagem branca`)
    for (const p of ps) {
      assert.ok(p.forma >= 0, `${onde}: pelagem sem branco de ${p.px.length} px em ${p.x0},${p.y0} que não é um carimbo inteiro`)
      const F = Marcas.FORMAS_PINTA[p.forma], anc = (p.y0 - Math.min(...F.map((c) => c[1]))) * W + p.x0 - Math.min(...F.map((c) => c[0]))
      assert.ok(ZONA(Q, anc), `${onde}: pinta presa fora do tronco, do pescoço e da coxa (${Object.keys(PARTE)[Q.corpo.parte[anc]]}) em ${p.x0},${p.y0}`)
      const ca = coordLeo(Q, anc); let d = Infinity; for (const c of lp.pintas) d = Math.min(d, Math.hypot(ca[0] - c.u, ca[1] - c.v) * Q.T.L)
      L.pior = Math.max(L.pior, d)
      assert.ok(d <= 1.5, `${onde}: pinta a ${d.toFixed(2)} px do ponto dela`)
      // inteira e sozinha: nenhuma outra pinta encostada (8 vizinhos)
      for (const j of p.px) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = j + dy * W + dx; assert.ok(p.px.includes(k) || !pelo(Q.idx[k]) || branco(cam[k]) || rotulada(Q, k), `${onde}: pinta encostada em outra em ${p.x0},${p.y0}`) }
    }
    const B = bordas(Q, cam); L.bordas += B.soltos + B.furos + B.ilhas
    assert.strictEqual(B.soltos + B.furos + B.ilhas, 0, `${onde}: ${B.soltos} soltos, ${B.furos} furos, ${B.ilhas} ilhas`)
    L.total += ps.length
    if (/-/.test(q) && sem === 0) { L.menos = Math.min(L.menos, ps.length); L.mais = Math.max(L.mais, ps.length) }
  }
  assert.ok(L.menos >= 20, `semente 0: quadro de galope/esforço com só ${L.menos} pintas à vista`)
})
// cada pinta à vista num quadro: o ponto dela (o da lista mais perto do canto do carimbo, no (U, V)) e onde ela está —
// no tronco, em px no referencial do tronco; no pescoço, na coxa e no braço, no (U, V) × o comprimento do tronco (eles se
// mexem em relação ao tronco e a pinta tem de ficar parada em relação a ELES)
function pintasComPonto(Q, cam, lp) {
  return pintasLeopardo(Q, cam).filter((p) => p.forma >= 0).map((p) => {
    const F = Marcas.FORMAS_PINTA[p.forma], anc = (p.y0 - Math.min(...F.map((c) => c[1]))) * W + p.x0 - Math.min(...F.map((c) => c[0]))
    const ca = coordLeo(Q, anc); let k = -1, dm = Infinity; lp.pintas.forEach((c, q) => { const d = Math.hypot(ca[0] - c.u, ca[1] - c.v); if (d < dm) { dm = d; k = q } })
    return { k, anc, pt: Q.corpo.parte[anc], pos: [ca[0] * Q.T.L, ca[1] * Q.T.L], lugar: [lp.pintas[k].u * Q.T.L, lp.pintas[k].v * Q.T.L] }
  })
}
// (o leopardo tem 40 a 70 pintas à vista por quadro, e uma pinta some e volta quando o carimbo inteiro não cabe — a
// perna passa na frente, o jóquei, a beira do branco —, no mesmo ritmo das rodas do tordilho rodado da onda 1; o centro
// de todas juntas mede esse vai e vem, não as pintas andando. A medida é pinta por pinta: cada uma, em cada quadro em
// que aparece, em relação ao lugar dela — o ponto dela, fixo no referencial do tronco (ou no (U, V) do pescoço, da coxa
// e do braço) —, separando tronco e o resto)
test('leopardo: cada pinta fica parada em relação ao tronco (ou ao pescoço, à coxa e ao braço) — ≤ 1,5 px na semente 0, ≤ 2 px nas outras — nos 24 quadros dos 3 portes; some e volta no máximo no ritmo das rodas do rodado', () => {
  const L = medidas2.leopardo; L.desvio = {}; L.pescoco = {}; L.sementes = 0; L.pisca = {}; L.centro = {}
  for (const sem of [0, 1, 2, 3, 4, 5, 6]) for (const porte of PORTES) for (const ciclo of CICLOS) {
    const lp = Marcas.leopardoDe(sem), por = new Map(), vis = []
    for (let f = 0; f < N; f++) {
      const Q = quadro(porte, `${ciclo}-${f}`), ps = pintasComPonto(Q, camada(Q, LEOPARDO, sem), lp), aqui = new Set()
      for (const p of ps) { const c = p.k + (p.pt === PARTE.tronco ? 't' : 'p'); aqui.add(c); if (!por.has(c)) por.set(c, []); por.get(c).push(p) }
      vis.push(aqui)
    }
    let tr = 0, pe = 0
    for (const [c, ps] of por) {
      const d = Math.max(...ps.map((p) => Math.hypot(p.pos[0] - p.lugar[0], p.pos[1] - p.lugar[1])))
      if (process.env.PELAGEM_DEBUG && d > 1.5) console.log(`       pinta ${c}: ${ps.map((p) => `${p.anc % W},${(p.anc / W) | 0} parte ${p.pt} d ${Math.hypot(p.pos[0] - p.lugar[0], p.pos[1] - p.lugar[1]).toFixed(2)}`).join(" / ")}`)
      if (c.endsWith('p')) pe = Math.max(pe, d); else tr = Math.max(tr, d)
    }
    let some = 0, tot = 0
    for (let f = 0; f < N; f++) { tot += vis[f].size; for (const c of vis[f]) if (!vis[(f + 1) % N].has(c)) some++ }
    if (sem === 0) { L.desvio[porte] = Math.max(L.desvio[porte] || 0, tr); L.pescoco[porte] = Math.max(L.pescoco[porte] || 0, pe); L.pisca[porte] = Math.max(L.pisca[porte] || 0, some / tot) } else L.sementes = Math.max(L.sementes, tr, pe)
    if (process.env.PELAGEM_DEBUG) console.log(`     leopardo semente ${sem} ${porte}/${ciclo}: tronco ${tr.toFixed(2)} px, pescoço ${pe.toFixed(2)} px, somem ${(100 * some / tot).toFixed(0)}%`)
    assert.ok(tr <= (sem === 0 ? 1.5 : 2), `semente ${sem}, ${porte}/${ciclo}: uma pinta do tronco anda ${tr.toFixed(2)} px`)
    assert.ok(pe <= (sem === 0 ? 1.5 : 2), `semente ${sem}, ${porte}/${ciclo}: uma pinta do pescoço, da coxa ou do braço anda ${pe.toFixed(2)} px`)
    // o vai e vem: a fração das pintas de um quadro que somem no seguinte; as rodas do rodado (onda 1, aprovado) ficam
    // em 10–20% e o limite aqui é 22%
    assert.ok(some / tot <= 0.22, `semente ${sem}, ${porte}/${ciclo}: ${(100 * some / tot).toFixed(0)}% das pintas somem de um quadro para o outro`)
  }
})
test('leopardo: sem troca de perna — a perna de perto nos tons 0 e 1, a de longe em 2 e 3; com calçados, o calçado e o casco são os do cavalo liso', () => {
  let trocas = 0
  for (const sem of [0, 5]) for (const porte of PORTES) for (const q of todosQuadros()) {
    const Q = quadro(porte, q), cam = camSb(Q, LEOPARDO, sem)
    for (let i = 0; i < W * H; i++) {
      if (!branco(cam[i])) continue
      const pt = Q.corpo.parte[i], pn = rotulada(Q, i) ? Q.rot[i] - 1 : (pt === PARTE.perna || pt === PARTE.canela || pt === PARTE.coxa) ? Q.corpo.perna[i] : -1
      if (pn < 0 || (!PERNAS[pn].longe && pt === PARTE.coxa && !rotulada(Q, i))) continue   // (a coxa e o braço de perto são corpo: os 4 tons)
      const tomDe = cam[i] - 1
      if (PERNAS[pn].longe ? tomDe < 2 : tomDe > 1) trocas++
      if (rotulada(Q, i)) {
        const x = i % W + 0.5, y = ((i / W) | 0) + 0.5, d = PERNAS.map((P) => Math.min(dSeg(x, y, Q.J[P.j[1]], Q.J[P.j[2]]), dSeg(x, y, Q.J[P.j[2]], Q.J[P.j[3]])))
        let b = 0; for (let k = 1; k < 4; k++) if (d[k] < d[b]) b = k
        if (PERNAS[b].frente !== PERNAS[pn].frente && Math.min(d[pn], d[pn < 2 ? pn + 2 : pn - 2]) - d[b] > 3) trocas++
      }
    }
  }
  medidas2.leopardo.trocas = trocas
  assert.strictEqual(trocas, 0, `${trocas} px de perna com o tom ou o par errado`)
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) for (const patas of [1, 2, 3, 4]) for (const corpo of ['leopardo', 'oveiro']) {
    const Q = quadro(porte, q), liso = camada(Q, { cara: 'nenhuma', patas, corpo: 'liso' }, 31), cam = camada(Q, { cara: 'nenhuma', patas, corpo }, 31)
    for (let i = 0; i < W * H; i++) if (liso[i] && liso[i] !== COD.focinho) assert.strictEqual(cam[i], liso[i], `${porte}/${q}, patas ${patas}, ${corpo}: o calçado ou o casco mudou em ${i % W},${(i / W) | 0}`)
  }
})
// ---- oveiro
test('oveiro: cada malha fica a até 1,5 px do lugar (as do tronco em relação ao tronco, a do pescoço em relação ao pescoço) nos 24 quadros dos 3 portes', () => {
  const O = medidas2.oveiro; O.desvio = {}; O.pescoco = {}; O.sementes = 0
  for (const sem of [0, 1, 2, 3, 4, 5, 6, 8]) for (const porte of PORTES) for (const ciclo of CICLOS) {
    const ov = Marcas.oveiroDe(sem)
    ov.malhas.forEach((m, k) => {
      const doPescoco = m.M.cu >= 1, minha = (Q, cam) => (i) => { if (!branco(cam[i]) || Q.corpo.parte[i] === PARTE.cabeca) return false; for (let j = 0; j < ov.malhas.length; j++) if (Marcas.campoMalha(ov.malhas[j], Q.corpo.U[i], Q.corpo.V[i]) > -1.5) return j === k; return false }
      const d = doPescoco ? piorDesvio(porte, ciclo, (Q) => gradeUV(Q, minha(Q, camada(Q, OVEIRO, sem)), (i) => Q.corpo.parte[i] === PARTE.pescoco || Q.corpo.parte[i] === PARTE.tronco), true)
        // (as do tronco: só no tronco de verdade — o osso do tronco manda —, porque a coxa e o braço de perto passam por
        // cima do flanco na cor da pelagem e esconder um pedaço da malha não é a malha andar)
        : piorDesvio(porte, ciclo, (Q) => gradeDe(Q, minha(Q, camada(Q, OVEIRO, sem)), (i) => Q.corpo.parte[i] === PARTE.tronco && Q.corpo.dono[i] === 0))
      if (sem === 0) (doPescoco ? O.pescoco : O.desvio)[porte] = Math.max((doPescoco ? O.pescoco : O.desvio)[porte] || 0, d); else O.sementes = Math.max(O.sementes, d)
      if (process.env.PELAGEM_DEBUG) console.log(`     oveiro semente ${sem} (${m.nome}) ${porte}/${ciclo}: ${d.toFixed(2)} px`)
      assert.ok(d <= (sem === 0 ? 1.5 : 2), `semente ${sem}, ${porte}/${ciclo}, ${m.nome}: desvio de ${d.toFixed(2)} px`)
    })
  }
})
test('oveiro: não cruza o dorso, as pernas ficam escuras, a cara é branca e a borda é limpa — 0 soltos, 0 furos, 0 ilhas (24 quadros + parado + retrato, 3 portes, 9 sementes)', () => {
  const O = medidas2.oveiro; O.bordas = 0; O.dorso = Infinity; O.longe = 0; O.cara = Infinity; O.branco = Infinity
  for (const sem of SEMENTES) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, OVEIRO, sem), mala = camada(Q, MALACARA, sem), zona = Marcas.zonas(Q.idx, W, H, Q.anc).zona, onde = `semente ${sem} ${porte}/${q}`
    let longe = 0, corpo = 0, cara = 0
    for (let i = 0; i < W * H; i++) {
      if (Q.idx[i] === 6) { assert.strictEqual(cam[i], mala[i], `${onde}: casco ou focinho`); continue }
      if (!branco(cam[i])) { assert.strictEqual(cam[i], 0, `${onde}: código ${cam[i]}`); assert.ok(zona[i] !== 1 || !branco(mala[i]), `${onde}: cara sem branco em ${i % W},${(i / W) | 0}`); continue }
      if (zona[i] === 1) { cara++; assert.strictEqual(cam[i], mala[i], `${onde}: a cara do oveiro é a da malacara`); continue }
      const pt = Q.corpo.parte[i]; corpo++
      // pernas escuras: nada na zona dos calçados, na perna nem na canela (a coxa e o braço são corpo; fora do tronco e do
      // pescoço só o furo de 1 px fechado — toda a pelagem em volta branca)
      const furo = [-1, 1, -W, W].every((d) => !pelo(Q.idx[i + d]) || branco(cam[i + d]))
      assert.ok(!rotulada(Q, i) && pt !== PARTE.cabeca && ((pt !== PARTE.perna && pt !== PARTE.canela) || furo), `${onde}: branco do oveiro em ${Object.keys(PARTE)[pt]} (${i % W},${(i / W) | 0})`)
      if (pt !== PARTE.tronco && pt !== PARTE.pescoco && furo) O.furos = (O.furos || 0) + 1
      if (Q.corpo.perna[i] >= 0 && PERNAS[Q.corpo.perna[i]].longe) longe++
      // o dorso: o branco do tronco fica sempre abaixo de V = −0,30 (a linha do dorso passa de −0,40 para cima)
      if (pt === PARTE.tronco || pt === PARTE.coxa) O.dorso = Math.min(O.dorso, Q.corpo.V[i])
    }
    O.longe = Math.max(O.longe, longe); if (/-/.test(q)) { O.cara = Math.min(O.cara, cara); O.branco = Math.min(O.branco, corpo) }
    assert.ok(longe <= 3, `${onde}: ${longe} px de oveiro no membro de longe`)
    assert.ok(corpo >= 30, `${onde}: oveiro com ${corpo} px de branco no corpo`); assert.ok(cara >= 12, `${onde}: cara com ${cara} px`)
    const B = bordas(Q, cam); O.bordas += B.soltos + B.furos + B.ilhas
    assert.strictEqual(B.soltos + B.furos + B.ilhas, 0, `${onde}: ${B.soltos} soltos, ${B.furos} furos, ${B.ilhas} ilhas`)
  }
  assert.ok(O.dorso >= -0.30, `o branco do oveiro sobe até V = ${O.dorso.toFixed(2)} (o dorso)`)
  // a faixa de cima do tronco (V < −0,30) continua inteira na cor da pelagem, e a pampa (o que o oveiro NÃO é) cruza
  let pampaCruza = 0
  for (const porte of PORTES) { const Q = quadro(porte, 'galope-2'), pm = camada(Q, PAMPA, 0); for (let i = 0; i < W * H; i++) if (branco(pm[i]) && Q.corpo.parte[i] === PARTE.tronco && Q.corpo.V[i] < -0.30) pampaCruza++ }
  assert.ok(pampaCruza > 20, 'a pampa de referência cruza o dorso (o critério distingue os dois)')
})
// ---- salpico
test('salpico: as 4 pernas brancas inteiras com os cascos claros, a barriga abaixo da linha, o dorso na cor da pelagem, a cara branca; 0 soltos, 0 furos, 0 ilhas (24 quadros + parado + retrato, 3 portes, 9 sementes)', () => {
  const S = medidas2.salpico; S.bordas = 0; S.topo = Infinity; S.peito = Infinity; S.perna = 0; S.trocas = 0
  for (const sem of SEMENTES) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camSb(Q, SALPICO, sem), mala = camSb(Q, MALACARA, sem), zona = Marcas.zonas(Q.idx, W, H, Q.anc).zona, onde = `semente ${sem} ${porte}/${q}`
    let semBranco = 0, altoSem = 0, tronco = 0
    for (let i = 0; i < W * H; i++) {
      if (Q.idx[i] === 6) {
        const r = Q.rot[i]
        if (r >= 5 && r <= 8) assert.strictEqual(cam[i], PERNAS[r - 5].longe ? COD.cascoClaroLonge : COD.cascoClaro, `${onde}: casco da perna ${PERNAS[r - 5].nome}`)
        else assert.strictEqual(cam[i], mala[i], `${onde}: focinho`)
        continue
      }
      if (!pelo(Q.idx[i])) continue
      if (zona[i] === 1) { assert.strictEqual(cam[i], mala[i], `${onde}: a cara do salpico é a da malacara`); continue }
      const pt = Q.corpo.parte[i]
      // a perna: tudo o que tem rótulo e tudo o que é de perna pelo osso (no alto da perna, junto da coxa e do braço
      // escuros, o mapa do corpo mistura filetes da perna de longe com eles e a borda limpa raspa o branco: até 6 px por
      // quadro, contados à parte)
      if (rotulada(Q, i) || pt === PARTE.perna || pt === PARTE.canela) {
        if (!branco(cam[i])) { if (rotulada(Q, i) || pt === PARTE.canela) semBranco++; else altoSem++ }
        else {
          const pn = rotulada(Q, i) ? Q.rot[i] - 1 : Q.corpo.perna[i]
          if (PERNAS[pn].longe ? cam[i] - 1 < 2 : cam[i] - 1 > 1) S.trocas++
        }
      } else if (branco(cam[i])) {
        assert.ok(pt !== PARTE.cabeca, `${onde}: branco do salpico na cabeça fora da cara`)
        // (o flanco — U < 0,85 — e o peito — a frente do tronco, onde a linha B sobe até a base do pescoço — à parte)
        if (pt === PARTE.tronco) { tronco++; if (Q.corpo.U[i] < 0.85) S.topo = Math.min(S.topo, Q.corpo.V[i]); else S.peito = Math.min(S.peito, Q.corpo.V[i]) }
      }
    }
    S.perna = Math.max(S.perna, semBranco); S.alto = Math.max(S.alto || 0, altoSem)
    assert.ok(semBranco <= 2, `${onde}: ${semBranco} px de canela ou de calçado sem branco`)
    assert.ok(altoSem <= 6, `${onde}: ${altoSem} px do alto da perna sem branco`)
    assert.ok(tronco >= 25 || !/-/.test(q), `${onde}: só ${tronco} px de branco na barriga`)
    const B = bordas(Q, cam, true); S.bordas += B.soltos + B.furos + B.ilhas
    assert.strictEqual(B.soltos + B.furos + B.ilhas, 0, `${onde}: ${B.soltos} soltos, ${B.furos} furos, ${B.ilhas} ilhas`)
  }
  assert.strictEqual(S.trocas, 0, `${S.trocas} px de perna com o tom da outra profundidade`)
  assert.ok(S.topo >= -0.2, `o branco do salpico sobe no flanco até V = ${S.topo.toFixed(2)} (teria de ficar abaixo do meio do flanco)`)
  assert.ok(S.peito >= -0.35, `o branco do salpico sobe no peito até V = ${S.peito.toFixed(2)} (o dorso passa de −0,40 para cima)`)
})
// a linha de cima do branco do salpico no referencial do tronco: em cada coluna da grade, a 1ª célula branca logo abaixo de
// uma de tronco sem branco (a divisa de verdade: o jóquei, a coxa e o braço por cima dela não contam)
function linhaSalpico(Q, cam) {
  const T = Q.T, top = new Array(GW).fill(null), tr = (i) => pelo(Q.idx[i]) && Q.corpo.parte[i] === PARTE.tronco && Q.corpo.dono[i] === 0
  for (let a = 0; a < GW; a++) {
    let ant = false
    for (let b = 0; b < GH; b++) {
      const p = T.de([(a - GX + 0.5) / T.L, (b - GY + 0.5) / T.L]), x = Math.floor(p[0]), y = Math.floor(p[1])
      if (x < 0 || y < 0 || x >= W || y >= H) { ant = false; continue }
      const i = y * W + x
      if (tr(i) && branco(cam[i])) { if (ant) top[a] = b; break }
      ant = tr(i)
    }
  }
  return top
}
// o lugar da linha: em cada coluna em que a divisa aparece em 6 quadros ou mais, a altura mediana nos 12 quadros (um
// quadro só não vira a referência); o deslocamento de um quadro: a média, nas colunas dele com lugar, da diferença (px)
function lugarLinha(ts) {
  return Array.from({ length: GW }, (_, a) => { const v = ts.map((t) => t[a]).filter((x) => x != null).sort((x, y) => x - y); return v.length >= 6 ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null })
}
function desvioLinha(t0, tf) { let s = 0, k = 0; for (let a = 0; a < GW; a++) if (t0[a] != null && tf[a] != null) { s += tf[a] - t0[a]; k++ } return k >= 4 ? Math.abs(s / k) : null }
test('salpico: a linha do branco (a divisa da barriga) fica a até 1,5 px do lugar dela (em relação ao tronco) nos 24 quadros dos 3 portes', () => {
  const S = medidas2.salpico; S.desvio = {}; S.sementes = 0
  for (const sem of [0, 1, 2, 3, 4, 5, 6]) for (const porte of PORTES) for (const ciclo of CICLOS) {
    // (a divisa da barriga, quadro a quadro: as pernas se mexem de propósito e levam o branco com elas, e a coxa e o braço
    // passam por cima da barriga — o centro do branco que sobra à vista mede isso, não a linha)
    const ts = Array.from({ length: N }, (_, f) => { const Q = quadro(porte, `${ciclo}-${f}`); return linhaSalpico(Q, camada(Q, SALPICO, sem)) })
    const lugar = lugarLinha(ts)
    let d = 0, vistos = 0
    for (let f = 0; f < N; f++) { const x = desvioLinha(lugar, ts[f]); if (x != null) { d = Math.max(d, x); vistos++ } }
    assert.ok(vistos >= 9, `semente ${sem}, ${porte}/${ciclo}: a divisa só aparece em ${vistos} quadros`)
    if (sem === 0) S.desvio[porte] = Math.max(S.desvio[porte] || 0, d); else S.sementes = Math.max(S.sementes, d)
    if (process.env.PELAGEM_DEBUG) console.log(`     salpico semente ${sem} (${Marcas.salpicoDe(sem).malha.nome}) ${porte}/${ciclo}: ${d.toFixed(2)} px`)
    assert.ok(d <= (sem === 0 ? 1.5 : 2), `semente ${sem}, ${porte}/${ciclo}: desvio de ${d.toFixed(2)} px`)
  }
})
// ---- malacara
test('malacara: a zona da cara inteira branca (menos um pedaço de menos de MIN_ILHA px que o quadro solta do resto) e o focinho rosado, e nada mais; na camada de reserva vale pela frente, e os corpos novos ficam lisos', () => {
  const M = medidas2.malacara; M.menos = Infinity; M.mais = 0; M.tirados = 0
  for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
    const Q = quadro(porte, q), cam = camada(Q, MALACARA, 3), liso = camada(Q, LISO, 3), zona = Marcas.zonas(Q.idx, W, H, Q.anc).zona; let n = 0, fora = 0
    for (let i = 0; i < W * H; i++) {
      if (pelo(Q.idx[i])) {
        if (branco(cam[i])) {
          // fora da zona da cara, só o furo de 1 px fechado na beira dela (toda a pelagem em volta branca)
          if (zona[i] !== 1) { assert.ok([-1, 1, -W, W].every((d) => !pelo(Q.idx[i + d]) || branco(cam[i + d])), `${porte}/${q}: branco fora da cara em ${i % W},${(i / W) | 0}`); M.furos = (M.furos || 0) + 1 }
          n++
        }
        else if (zona[i] === 1) {
          // o pixel da cara que ficou sem branco é de um pedaço solto: nenhum branco de pelagem encostado (4 vizinhos)
          fora++
          for (const d of [-1, 1, -W, W]) assert.ok(!pelo(Q.idx[i + d]) || !branco(cam[i + d]) || zona[i + d] !== 1, `${porte}/${q}: cara sem branco ao lado do branco em ${i % W},${(i / W) | 0}`)
        }
      } else if (liso[i] === COD.focinho) assert.strictEqual(cam[i], COD.focinhoRosa, `${porte}/${q}: focinho`)
      else assert.strictEqual(cam[i], liso[i], `${porte}/${q}: fora da cara`)
    }
    M.tirados = Math.max(M.tirados, fora)
    assert.ok(fora < Marcas.MIN_ILHA, `${porte}/${q}: ${fora} px da cara sem branco`)
    const B = bordas(Q, cam); assert.strictEqual(B.soltos + B.furos + B.ilhas, 0, `${porte}/${q}: ${B.soltos} soltos, ${B.furos} furos, ${B.ilhas} ilhas`)
    if (/-/.test(q)) { M.menos = Math.min(M.menos, n); M.mais = Math.max(M.mais, n) }
    assert.ok(n >= 12, `${porte}/${q}: cara com ${n} px`)
    // a malacara cobre a estrela, a listra e a frente
    for (const cara of ['estrela', 'listra', 'frente']) { const c = camada(Q, { cara, patas: 0, corpo: 'liso' }, 3); for (let i = 0; i < W * H; i++) if (branco(c[i]) && (branco(cam[i]) || zona[i] !== 1)) assert.ok(branco(cam[i]), `${porte}/${q}: ${cara} fora da malacara`) }
    // a camada de reserva (molde sem o dado da pelagem)
    assert.deepStrictEqual(Marcas.camadaMarcas(Q.idx, W, H, Q.anc, MALACARA, 3), Marcas.camadaMarcas(Q.idx, W, H, Q.anc, { cara: 'frente', patas: 0, corpo: 'liso' }, 3))
    for (const m of [LEOPARDO, OVEIRO, SALPICO]) assert.deepStrictEqual(Marcas.camadaMarcas(Q.idx, W, H, Q.anc, m, 3), Marcas.camadaMarcas(Q.idx, W, H, Q.anc, LISO, 3))
  }
})
// ---- os quatro na pintura do jogo
const G_BAIO = { ...G_RODADO, G: ['n', 'n'], C: ['n', 'C'] }, G_FOGO = { ...G_RODADO, G: ['n', 'n'], M: ['m', 'm'] }
test('onda 2 na pintura: nunca xadrez (≤ 6‰ no galope dos 3 portes); o focinho rosado no índice 40; por cima das pontas, do rodado e das encantadas, tudo na Resurrect 64', () => {
  const base = { palette: CASTANHO, mane: '#2e222f', silks: '#d8353b', semente: 0, joquei: { padrao: 'liso', capacete: null } }
  medidas2.xadrez = {}
  for (const m of [LEOPARDO, OVEIRO, SALPICO, MALACARA]) {
    medidas2.xadrez[m.corpo === 'liso' ? 'malacara' : m.corpo] = Object.fromEntries(PORTES.map((porte) => { const r = porMil(porte, { ...base, marcas: m }, true); assert.ok(r.xadrez <= 6, `${m.corpo}/${m.cara}, ${porte}: ${r.xadrez.toFixed(1)}‰ de xadrez`); return [porte, r] }))
  }
  const Q = quadro('padrao', 'galope-2'), usa = (P, a, b) => { let n = 0; for (const v of P.ind) if (v >= a && v <= b) n++; return n }
  for (const m of [MALACARA, OVEIRO, SALPICO]) { const P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...base, marcas: m }, false, dadosDe(Q, false)); assert.strictEqual(P.cores[40], Marcas.FOCINHO_ROSA); assert.ok(usa(P, 40, 40) >= 2 && usa(P, 26, 26) === 0, `${m.corpo}: focinho rosado (${usa(P, 40, 40)} px)`) }
  for (const m of [LISO, LEOPARDO, PAMPA]) assert.strictEqual(usa(Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...base, marcas: m }, false, dadosDe(Q, false)), 40, 40), 0, `${m.corpo}: focinho escuro`)
  assert.ok(usa(Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...base, marcas: LEOPARDO }, false, dadosDe(Q, false)), 21, 24) > 900, 'leopardo: o corpo nos 4 brancos')
  // por cima das cores da onda 1: pontas (baio), rodado (tordilho) e encantada (fogo)
  const fora = new Set()
  for (const genes of [G_BAIO, G_RODADO, G_FOGO]) {
    const f = Genes.fenotipo(genes, 'fogo'), rec = f.receita
    for (const porte of PORTES) for (const q of ['galope-0', 'galope-6', 'esforco-3', 'parado', 'retrato']) for (const s of [0, 3, 12345]) {
      const Q2 = quadro(porte, q), liso = camSb(Q2, LISO, s, rec)
      for (const m of [LEOPARDO, OVEIRO, SALPICO, { cara: 'malacara', patas: 3, corpo: 'leopardo' }, { cara: 'listra', patas: 2, corpo: 'oveiro' }]) {
        const cam = camSb(Q2, m, s, rec), sem = camSb(Q2, m, s, null), onde = `${f.nome} ${m.corpo} ${porte}/${q}`
        for (let i = 0; i < W * H; i++) {
          // o branco é o mesmo com ou sem a receita; as pontas e as rodas só onde não há branco
          assert.strictEqual(branco(cam[i]), branco(sem[i]), `${onde}: o branco mudou com a receita em ${i % W},${(i / W) | 0}`)
          if (cam[i] >= PT && cam[i] <= PT + 3) assert.ok(liso[i] >= PT && liso[i] <= PT + 3 && rotulada(Q2, i), `${onde}: ponta fora das pontas do cavalo liso`)
        }
        const rs = rodasDe(cam)
        if (m.corpo === 'leopardo') assert.strictEqual(rs.length, 0, `${onde}: rodas no leopardo`)
        for (const r of rs) assert.ok(r.forma >= 0, `${onde}: roda cortada pelo branco (${r.px.length} px)`)
        // salpico: a perna inteira é branca, nenhuma ponta à vista
        if (m.corpo === 'salpico') { let np = 0; for (const v of cam) if (v >= PT && v <= PT + 3) np++; assert.strictEqual(np, 0, `${onde}: ${np} px de ponta sob o salpico`) }
        const P = Sprites._pinturaMolde(Q2.idx, W, H, Q2.anc, { palette: Genes.paletaDe(f), pelagem: rec, silks: '#d8353b', marcas: m, semente: s, joquei: { padrao: 'liso', capacete: null } }, false, dadosDe(Q2, false))
        for (let i = 0; i < W * H; i++) { const c = P.cores[P.ind[i]]; if (Q2.idx[i] && !c) fora.add(`sem cor no índice ${P.ind[i]}`); else if (c && !R64.has(c.slice(1).toLowerCase())) fora.add(c) }
      }
    }
  }
  assert.deepStrictEqual([...fora], [])
})

// ------------------------------------------------------------------------------------------------ borda suave (2026-12-07)
// O tom da borda suave sai da pelagem (opc.tons = [luz, base, sombra, sombra funda]); a pinta, no pixel, é o degrau que
// a pelagem tem ali (o sombreado do sprites.js). opc.bordaSuave = false: a camada sem ela, para comparar.
const lumC = (c) => (0.299 * parseInt(c.slice(1, 3), 16) + 0.587 * parseInt(c.slice(3, 5), 16) + 0.114 * parseInt(c.slice(5, 7), 16)) / 255
const nivelSb = (v) => (v === 16 ? 0 : v === 2 ? 1 : v === 3 ? 2 : v === 17 ? 3 : 1)
const G0 = { E: ['E', 'E'], A: ['A', 'A'], C: ['n', 'n'], D: ['n', 'n'], G: ['n', 'n'], Z: ['n', 'n'], F: ['F', 'F'], M: ['N', 'N'], tom: 1 }
const PELAGENS_AA = {
  castanho: G0, preto: { ...G0, A: ['a', 'a'] }, alazao: { ...G0, E: ['e', 'e'] }, palomino: { ...G0, E: ['e', 'e'], C: ['n', 'C'] },
  baio: { ...G0, C: ['n', 'C'] }, cremelo: { ...G0, E: ['e', 'e'], C: ['C', 'C'] }, lobuno: { ...G0, A: ['a', 'a'], D: ['n', 'D'] }
}
const recAA = (nome) => Genes.fenotipo(PELAGENS_AA[nome], 'fogo').receita
const camAA = (Q, m, s, rec, borda) => Marcas.camadaPelagem(Q.idx, W, H, Q.anc, m, s, Q, { sb: sbDe(Q), pelagem: rec, tons: rec.rampa, bordaSuave: borda })
// as pintas de um quadro (o conjunto dos pixels): as do leopardo (fora das canelas) ou as da manta
const pintasAA = (Q, m, cam) => { const s = new Set(); for (const p of m.corpo === 'leopardo' ? pintasLeopardo(Q, cam).map((p) => p.px) : pintasDe(Q, cam)) for (const j of p) s.add(j); return s }
const medidas3 = { aa: {} }
// compara a camada com e sem a borda suave num quadro: devolve { aa, degraus, pintas, anel } e confere as regras pixel a
// pixel (só degrau, só branco que escurece, entre o branco e a pinta pelo valor, o passo da pelagem)
function confereBorda(Q, m, s, rec, onde) {
  const com = camAA(Q, m, s, rec, true), sem = camAA(Q, m, s, rec, false), pinta = pintasAA(Q, m, com), sb = sbDe(Q)
  const passo = lumC(rec.rampa[1]) > Marcas.BORDA_SUAVE.claro ? 1 : 2, r = { aa: 0, semAA: 0, passos: [0, 0, 0], pintas: 0, comAA: 0, anel: 0 }
  for (let i = 0; i < W * H; i++) {
    assert.strictEqual(branco(com[i]), branco(sem[i]), `${onde}: a borda suave mudou o desenho (branco × pinta) em ${i % W},${(i / W) | 0}`)
    const viz = [-1, 1, -W, W].filter((d) => pinta.has(i + d))
    if (com[i] === sem[i]) {
      // o degrau que ficou sem borda: só quando nenhum tom do passo cabe entre o branco e a pinta (ou o branco já é o 4º)
      if (branco(sem[i]) && viz.length >= 2) {
        r.semAA++
        const Lp = Math.max(...viz.map((d) => lumC(rec.rampa[nivelSb(sb[i + d])])))
        for (let t = sem[i]; t <= Math.min(3, sem[i] - 1 + passo); t++) assert.ok(lumC(BRANCOS[t]) <= Lp + Marcas.BORDA_SUAVE.folga, `${onde}: degrau sem borda suave em ${i % W},${(i / W) | 0} (cabia ${BRANCOS[t]})`)
      }
      continue
    }
    r.aa++
    assert.ok(branco(com[i]) && com[i] > sem[i], `${onde}: a borda suave não é um branco mais escuro em ${i % W},${(i / W) | 0}`)
    assert.ok(viz.length >= 2, `${onde}: borda suave fora do degrau (${viz.length} vizinho em cruz na pinta) em ${i % W},${(i / W) | 0}`)
    assert.ok(com[i] - sem[i] <= passo, `${onde}: ${com[i] - sem[i]} degraus (o passo desta pelagem é ${passo})`)
    r.passos[com[i] - sem[i]]++
    const Lp = Math.max(...viz.map((d) => lumC(rec.rampa[nivelSb(sb[i + d])])))
    assert.ok(lumC(BRANCOS[com[i] - 1]) > Lp && lumC(BRANCOS[com[i] - 1]) < lumC(BRANCOS[sem[i] - 1]), `${onde}: o tom ${BRANCOS[com[i] - 1]} não fica entre o branco ${BRANCOS[sem[i] - 1]} e a pinta em ${i % W},${(i / W) | 0}`)
  }
  // nunca o anel inteiro: por pinta, os pixels brancos em volta (em cruz) × os que levam a borda
  const visto = new Set()
  for (const j0 of pinta) {
    if (visto.has(j0)) continue
    const px = [j0], anel = new Set(); visto.add(j0)
    for (let k = 0; k < px.length; k++) for (const d of [-1, 1, -W, W]) { const q = px[k] + d; if (pinta.has(q)) { if (!visto.has(q)) { visto.add(q); px.push(q) } } else if (branco(com[q])) anel.add(q) }
    let n = 0; for (const q of anel) if (com[q] !== sem[q]) n++
    r.pintas++; if (n) r.comAA++
    assert.ok(n < anel.size, `${onde}: a borda suave fecha o anel inteiro da pinta em ${j0 % W},${(j0 / W) | 0} (${n} de ${anel.size})`)
    r.anel = Math.max(r.anel, n / anel.size)
  }
  return r
}
test('borda suave: só no leopardo e na manta — 1 tom do branco no degrau da pinta (2+ vizinhos em cruz nela), nunca o anel inteiro, entra e sai com a pinta do quadro; nenhuma outra marca muda (24 quadros + parado + retrato, 3 portes, 4 sementes)', () => {
  const rec = recAA('castanho')
  for (const m of [LEOPARDO, MANTA]) {
    const A = { aa: 0, semAA: 0, pintas: 0, comAA: 0, anel: 0, passos: [0, 0, 0] }
    for (const s of [0, 1, 5, 12345]) for (const porte of PORTES) for (const q of [...todosQuadros(), 'parado', 'retrato']) {
      const r = confereBorda(quadro(porte, q), m, s, rec, `${m.corpo} semente ${s} ${porte}/${q}`)
      A.aa += r.aa; A.semAA += r.semAA; A.pintas += r.pintas; A.comAA += r.comAA; A.anel = Math.max(A.anel, r.anel); for (let k = 0; k < 3; k++) A.passos[k] += r.passos[k]
    }
    medidas3.aa[m.corpo] = A
    assert.ok(A.aa > 0 && A.comAA / A.pintas >= 0.5, `${m.corpo}: só ${A.comAA} de ${A.pintas} pintas com borda suave`)
  }
  // as outras marcas e o rodado: a camada é a mesma com e sem a borda suave
  const rd = Genes.fenotipo(G_RODADO, 'agua').receita
  for (const porte of PORTES) for (const q of ['galope-0', 'galope-7', 'esforco-4', 'parado']) for (const m of [LISO, PAMPA, ROSILHO, OVEIRO, SALPICO, MALACARA, { cara: 'estrela', patas: 4, corpo: 'liso' }]) {
    const Q = quadro(porte, q)
    for (const r of [rec, rd]) assert.deepStrictEqual(camAA(Q, m, 3, r, true), camAA(Q, m, 3, r, false), `${m.corpo}/${m.cara} ${porte}/${q}: a borda suave mexeu em outra marca`)
  }
})
test('borda suave: o tom pelo valor — 2 degraus nas pelagens escuras, 1 nas claras (pinta acima de BORDA_SUAVE.claro), sempre entre o branco do lugar e a pinta; o cremelo fica sem; a pintura do jogo usa os tons da pelagem, com e sem genes', () => {
  medidas3.passos = {}
  for (const nome of Object.keys(PELAGENS_AA)) {
    const rec = recAA(nome), claro = lumC(rec.rampa[1]) > Marcas.BORDA_SUAVE.claro, P = [0, 0, 0]
    for (const m of [LEOPARDO, MANTA]) for (const porte of PORTES) for (const q of ['galope-0', 'galope-5', 'esforco-2', 'esforco-9', 'parado']) for (const s of [0, 7]) {
      const r = confereBorda(quadro(porte, q), m, s, rec, `${nome} ${m.corpo} semente ${s} ${porte}/${q}`)
      for (let k = 0; k < 3; k++) P[k] += r.passos[k]
    }
    medidas3.passos[nome] = { claro, um: P[1], dois: P[2] }
    if (nome === 'cremelo') assert.strictEqual(P[1] + P[2], 0, 'cremelo: a pinta é mais clara que todo branco escurecido (sem borda)')
    else if (claro) assert.ok(P[1] > 0 && P[2] === 0, `${nome} (clara): ${P[1]} de 1 degrau e ${P[2]} de 2`)
    else assert.ok(P[2] > P[1], `${nome} (escura): ${P[1]} de 1 degrau e ${P[2]} de 2`)
  }
  for (const nome of ['castanho', 'preto', 'alazao']) assert.ok(!medidas3.passos[nome].claro, nome + ' é escura')
  for (const nome of ['palomino', 'baio', 'cremelo']) assert.ok(medidas3.passos[nome].claro, nome + ' é clara')
  // na pintura do jogo: com genes, o branco pintado é o da camada com os tons da receita; sem genes (palette), o passo
  // sai da cor da pelagem da palette (castanho: até 2 degraus; palomino: 1)
  const Q = quadro('padrao', 'galope-3'), pd = dadosDe(Q, false), joq = { padrao: 'liso', capacete: null }
  for (const nome of ['castanho', 'palomino']) {
    const f = Genes.fenotipo(PELAGENS_AA[nome], 'fogo'), rec = f.receita, cam = camAA(Q, LEOPARDO, 0, rec, true)
    const P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { palette: Genes.paletaDe(f), pelagem: rec, silks: '#d8353b', marcas: LEOPARDO, semente: 0, joquei: joq }, false, pd)
    for (let i = 0; i < W * H; i++) if (branco(cam[i])) assert.strictEqual(P.ind[i], 20 + cam[i], `${nome}: o branco da pintura difere da camada em ${i % W},${(i / W) | 0}`)
  }
  for (const [nome, coat, max] of [['castanho antigo', '#7a4a2a', 2], ['palomino antigo', '#fbb954', 1]]) {
    const P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { palette: { coat, accent: '#f2e6c8' }, silks: '#d8353b', marcas: LEOPARDO, semente: 0, joquei: joq }, false, pd)
    const sem = Marcas.camadaPelagem(Q.idx, W, H, Q.anc, LEOPARDO, 0, Q, { sb: sbDe(Q), bordaSuave: false }), conta = [0, 0, 0]
    for (let i = 0; i < W * H; i++) if (branco(sem[i])) { const d = P.ind[i] - 20 - sem[i]; assert.ok(d >= 0 && d <= max, `${nome}: ${d} degraus em ${i % W},${(i / W) | 0}`); conta[d]++ }
    assert.ok(conta[max] > 0, `${nome}: nenhuma borda de ${max} degrau(s)`)
  }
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
  const pm = (m) => PORTES.map((p) => (m || {})[p] ? `${p} ${m[p].xadrez.toFixed(1)}‰ (órfãos ${m[p].orfaos.toFixed(1)}‰)` : p + ' —').join(', ')
  console.log(`franja do rosilho: xadrez no galope ${pm(Object.fromEntries(PORTES.map((p) => [p, (medidas.franja || {})[p] && medidas.franja[p].ros])))}; o mesmo cavalo liso ${pm(Object.fromEntries(PORTES.map((p) => [p, (medidas.franja || {})[p] && medidas.franja[p].liso])))}; pixels soltos na divisa ${medidas.franjaSoltos}`)
  const mr = medidas.rodas || {}
  console.log(`rodado: xadrez no galope ${pm(medidas.rodado)}; rodas à vista por quadro (semente 0) de ${mr.menos} a ${mr.mais}; roda mais longe do ponto dela ${(mr.longe || 0).toFixed(2)} px; ${mr.total} rodas conferidas, todas inteiras`)
}
{
  const por = (m) => PORTES.map((p) => `${p} ${((m || {})[p] || 0).toFixed(2)} px`).join(', '), pm = (m) => PORTES.map((p) => (m || {})[p] ? `${p} ${m[p].xadrez.toFixed(1)}‰` : p + ' —').join(', ')
  const L = medidas2.leopardo, O = medidas2.oveiro, S = medidas2.salpico, M = medidas2.malacara, X = medidas2.xadrez || {}
  console.log(`leopardo: desvio máx de uma pinta × tronco (semente 0) ${por(L.desvio)}; × pescoço ${por(L.pescoco)} (outras sementes: até ${(L.sementes || 0).toFixed(2)} px); pinta mais longe do ponto dela ${(L.pior || 0).toFixed(2)} px; pintas à vista por quadro (semente 0) de ${L.menos} a ${L.mais}; ${L.total} pintas conferidas, todas inteiras; soltos + furos + ilhas ${L.bordas}; trocas de perna ${L.trocas}; branco em ${(100 * (L.cobre || 0)).toFixed(0)}% ou mais da pelagem; pintas que somem de um quadro para o seguinte (semente 0) ${PORTES.map((p) => `${p} ${(100 * ((L.pisca || {})[p] || 0)).toFixed(0)}%`).join(', ')}; xadrez ${pm(X.leopardo)}`)
  console.log(`oveiro: desvio máx das malhas do tronco × tronco (semente 0) ${por(O.desvio)}; da malha do pescoço × pescoço ${por(O.pescoco)} (outras sementes: até ${(O.sementes || 0).toFixed(2)} px); soltos + furos + ilhas ${O.bordas}; o branco do tronco sobe até V = ${(O.dorso == null ? 0 : O.dorso).toFixed(2)} (dorso em −0,42); px no membro de longe até ${O.longe}; xadrez ${pm(X.oveiro)}`)
  console.log(`salpico: deslocamento máx da divisa da barriga × tronco (semente 0) ${por(S.desvio)} (outras sementes: até ${(S.sementes || 0).toFixed(2)} px); soltos + furos + ilhas ${S.bordas}; px de canela sem branco até ${S.perna} (do alto da perna, junto da coxa, até ${S.alto}); trocas de tom entre perna de perto e de longe ${S.trocas}; o branco sobe no flanco até V = ${(S.topo == null ? 0 : S.topo).toFixed(2)} e no peito até V = ${(S.peito == null ? 0 : S.peito).toFixed(2)}; xadrez ${pm(X.salpico)}`)
  console.log(`malacara: px de cara branca por quadro de ${M.menos} a ${M.mais}; px da cara tirados por ficarem soltos até ${M.tirados}; xadrez ${pm(X.malacara)}`)
  const A = medidas3.aa, aa = (m) => m ? `${m.aa} px em ${m.comAA} de ${m.pintas} pintas (${(m.aa / Math.max(1, m.comAA)).toFixed(1)} px por pinta com borda; no máximo ${(100 * m.anel).toFixed(0)}% do anel)` : '—'
  const ps = medidas3.passos ? Object.entries(medidas3.passos).map(([k, v]) => `${k} ${v.claro ? 'clara' : 'escura'} ${v.um}×1/${v.dois}×2`).join(', ') : '—'
  console.log(`borda suave (castanho, 4 sementes): leopardo ${aa(A.leopardo)}; manta ${aa(A.pintado)}; degraus por pelagem ${ps}`)
}
// ------------------------------------------------------------------------------------------------ marcas nas vistas de frente e de costas (2026-12-09)
// A cena do desafio: Marcas.camadaVista (máscara por região, por molde e por vista) e a pintura (Sprites._pinturaMolde com
// o dado da vista). As vistas são as de 64 × 64 de assets/arte/desafio/vistas, postas no quadro do molde (128 × 96) como o
// jogo faz na carga: centradas na horizontal, com os cascos embaixo.
const DVI = join(AQUI, '..', 'assets', 'arte', 'desafio', 'vistas'), VJ = JSON.parse(readFileSync(join(DVI, 'vistas-3d.json'), 'utf8')).moldes
const VDX = (W - 64) >> 1, VDY = H - 64, VISTAS2 = ['frente', 'costas'], vistasLidas = {}
function vistaDe(porte, v) {
  const k = porte + v; if (vistasLidas[k]) return vistasLidas[k]
  const d = decodePng(readFileSync(join(DVI, `vista-${porte}-lisa-${v}.png`))), idx = new Uint8Array(W * H)   // cinza = papel × 25, sem alfa
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) idx[(y + VDY) * W + x + VDX] = Math.round(d.rgba[(y * 64 + x) * 4] / 25)
  const anc = Sprites._desloca(VJ[`${porte}-lisa`][v], VDX, VDY), T = (Marcas.VISTAS || {})[`${porte}-lisa`]
  return (vistasLidas[k] = { idx, anc, sb: Sprites.sombreiaPelagem(idx, W, H), T: T && T[v], dados: { vista: v, molde: `${porte}-lisa`, dx: VDX, dy: VDY, ref: idx } })
}
const camV = (Q, marcas, semente, pelagem) => Marcas.camadaVista(Q.idx, W, H, Q.anc, marcas, semente == null ? 7 : semente, Q.dados, { sb: Q.sb, pelagem })
const cadaVista = (fn) => { for (const porte of PORTES) for (const v of VISTAS2) fn(vistaDe(porte, v), `${porte} de ${v}`, porte, v) }
const naCx = (c, x, y) => x >= c[0] + VDX && x <= c[2] + VDX && y >= c[1] + VDY && y <= c[3] + VDY
const pernaDe = (Q, i) => Q.T.pernas.findIndex((p) => naCx(p.r, i % W, (i / W) | 0))
const noPol = (P, x, y) => { let d = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const xa = P[a][0] + VDX + 0.5, ya = P[a][1] + VDY + 0.5, xb = P[b][0] + VDX + 0.5, yb = P[b][1] + VDY + 0.5; if ((ya > y + 0.5) !== (yb > y + 0.5) && x + 0.5 < (xb - xa) * (y + 0.5 - ya) / (yb - ya) + xa) d = !d } return d }
const conta = (cam, f) => { let n = 0; for (let i = 0; i < cam.length; i++) if (f(cam[i], i)) n++; return n }
const MV = (m) => ({ cara: 'nenhuma', patas: 0, corpo: 'liso', ...m })
const TODAS_V = [...GD.MARCAS.corpo.map((corpo) => MV({ corpo })), ...GD.MARCAS.cara.map((cara) => MV({ cara })), ...GD.MARCAS.patas.map((patas) => MV({ patas })), { cara: 'frente', patas: 4, corpo: 'malhado' }, { cara: 'listra', patas: 3, corpo: 'leopardo' }]
// blocos em cruz de um conjunto de pixels
function blocosDe(n, dentro) {
  const visto = new Uint8Array(n), out = []
  for (let i = 0; i < n; i++) {
    if (visto[i] || !dentro(i)) continue
    const pilha = [i], px = []; visto[i] = 1
    while (pilha.length) { const q = pilha.pop(); px.push(q); for (const t of [q - 1, q + 1, q - W, q + W]) if (t >= 0 && t < n && !visto[t] && dentro(t)) { visto[t] = 1; pilha.push(t) } }
    out.push(px)
  }
  return out
}
test('vistas: os 3 moldes ligados têm tabela de frente e de costas; a camada só marca pelagem, é a mesma a cada chamada e o cavalo liso sai vazio', () => {
  assert.strictEqual(typeof Marcas.camadaVista, 'function', 'Marcas.camadaVista')
  cadaVista((Q, onde) => {
    assert.ok(Q.T && Q.T.cabeca && Q.T.pernas.length >= 2, `${onde}: sem tabela`)
    assert.strictEqual(conta(camV(Q, MV({})), (c) => c), 0, `${onde}: liso com código`)
    for (const m of TODAS_V) for (const sem of [0, 7, 123456]) {
      const a = camV(Q, m, sem), b = camV(Q, m, sem)
      assert.deepStrictEqual(Array.from(a), Array.from(b), `${onde}: ${JSON.stringify(m)} muda de uma chamada para a outra`)
      for (let i = 0; i < a.length; i++) if (a[i] && !pelo(Q.idx[i])) assert.fail(`${onde}: ${JSON.stringify(m)} marcou o papel ${Q.idx[i]} em ${i % W},${(i / W) | 0}`)
    }
  })
  // molde sem tabela (os outros 9 estilos) e vista desconhecida: nada
  const Q = vistaDe('padrao', 'frente')
  assert.strictEqual(conta(Marcas.camadaVista(Q.idx, W, H, Q.anc, MV({ corpo: 'leopardo' }), 1, { ...Q.dados, molde: 'padrao-chamas' }, {}), (c) => c), 0)
  assert.strictEqual(conta(Marcas.camadaVista(Q.idx, W, H, Q.anc, MV({ corpo: 'leopardo' }), 1, null, {}), (c) => c), 0)
})
test('vistas, leopardo: mais de 55% da pelagem branca, de frente e de costas; pintas inteiras (3 a 7 px, forma de FORMAS_PINTA) e 3 ou mais; nenhuma na cabeça', () => {
  const formas = new Set(Marcas.FORMAS_PINTA.map((F) => { const mx = Math.min(...F.map((p) => p[0])), my = Math.min(...F.map((p) => p[1])); return F.map((p) => `${p[0] - mx},${p[1] - my}`).sort().join(' ') }))
  cadaVista((Q, onde) => {
    for (const sem of [0, 7, 99, 4242]) {
      const cam = camV(Q, LEOPARDO, sem), np = conta(cam, (c, i) => pelo(Q.idx[i])), nb = conta(cam, (c) => branco(c))
      assert.ok(nb > 0.55 * np, `${onde}, semente ${sem}: só ${nb} de ${np} px brancos`)
      // pinta = bloco de pelagem sem código cercado de branco, no tronco
      const pintas = blocosDe(W * H, (i) => pelo(Q.idx[i]) && !cam[i])
      assert.ok(pintas.length >= 3, `${onde}, semente ${sem}: ${pintas.length} pintas`)
      for (const px of pintas) {
        assert.ok(px.length >= 3 && px.length <= 7, `${onde}, semente ${sem}: pinta de ${px.length} px em ${px[0] % W},${(px[0] / W) | 0}`)
        const mx = Math.min(...px.map((i) => i % W)), my = Math.min(...px.map((i) => (i / W) | 0))
        assert.ok(formas.has(px.map((i) => `${i % W - mx},${((i / W) | 0) - my}`).sort().join(' ')), `${onde}, semente ${sem}: pinta fora da biblioteca em ${mx},${my}`)
        for (const i of px) assert.ok(!noPol(Q.T.cabeca, i % W, (i / W) | 0), `${onde}: pinta na cabeça`)
      }
    }
  })
})
test('vistas, calçados: 2 e 4 nas pernas todas, 1 e 3 só nas de trás; o alto sobe mais que o baixo; nada fora das pernas; a perna de longe 1 tom abaixo (nunca 2)', () => {
  cadaVista((Q, onde) => {
    const por = [1, 2, 3, 4].map((patas) => { const cam = camV(Q, MV({ patas })), n = Q.T.pernas.map(() => 0); for (let i = 0; i < cam.length; i++) if (cam[i]) { const k = pernaDe(Q, i); assert.ok(branco(cam[i]) && k >= 0, `${onde}, patas ${patas}: código ${cam[i]} fora de perna em ${i % W},${(i / W) | 0}`); n[k]++ } return n })
    Q.T.pernas.forEach((p, k) => {
      assert.ok(por[1][k] >= 4 && por[3][k] > por[1][k], `${onde}: perna ${k} com ${por[1][k]} px (baixo) e ${por[3][k]} (alto)`)
      if (p.tras) assert.ok(por[0][k] === por[1][k] && por[2][k] === por[3][k], `${onde}: perna de trás ${k}`)
      else assert.ok(por[0][k] === 0 && por[2][k] === 0, `${onde}: calçado só de trás na dianteira ${k}`)
    })
    // sem o mapa sombreado o tom é o do papel (2 → 0, 3 → 1): a perna de longe soma 1, nunca 2
    const cam = Marcas.camadaVista(Q.idx, W, H, Q.anc, MV({ patas: 4 }), 7, Q.dados, {})
    let longe = 0
    for (let i = 0; i < cam.length; i++) if (cam[i]) { const p = Q.T.pernas[pernaDe(Q, i)]; if (p.longe) { longe++; assert.ok(cam[i] >= COD.branco + 1 && cam[i] <= COD.branco + 2, `${onde}: perna de longe com o tom ${cam[i] - COD.branco}`) } else assert.ok(cam[i] <= COD.branco + 1, `${onde}: perna de perto com o tom ${cam[i] - COD.branco}`) }
    assert.ok(longe > 5, `${onde}: perna de longe sem calçado`)
  })
})
test('vistas, cara: de frente a estrela tem 3 px em L, a listra é mais fina que a frente e a malacara cobre a cabeça com o focinho rosado; de costas a cara não aparece', () => {
  cadaVista((Q, onde, porte, v) => {
    const n = Object.fromEntries(GD.MARCAS.cara.map((cara) => [cara, conta(camV(Q, MV({ cara })), (c) => c)]))
    if (v === 'costas') { for (const c of ['estrela', 'listra', 'frente']) assert.strictEqual(n[c], 0, `${onde}: ${c} de costas`); return }
    assert.strictEqual(n.estrela, 3, `${onde}: estrela de ${n.estrela} px`)
    const e = []; camV(Q, MV({ cara: 'estrela' })).forEach((c, i) => { if (c) e.push([i % W, (i / W) | 0]) })
    assert.ok(new Set(e.map((p) => p[0])).size === 2 && new Set(e.map((p) => p[1])).size === 2, `${onde}: a estrela não é um L (${JSON.stringify(e)})`)
    assert.ok(n.listra >= 5 && n.listra < n.frente && n.frente < n.malacara, `${onde}: listra ${n.listra}, frente ${n.frente}, malacara ${n.malacara}`)
    const mal = camV(Q, MV({ cara: 'malacara' }))
    for (let i = 0; i < mal.length; i++) if (mal[i]) assert.ok(noPol(Q.T.cabeca, i % W, (i / W) | 0) || (i % W >= Q.anc.orelhas[0] - 1 && i % W < Q.anc.orelhas[2] && ((i / W) | 0) < Q.anc.orelhas[3]), `${onde}: malacara fora da cabeça em ${i % W},${(i / W) | 0}`)
    assert.ok(conta(mal, (c) => c === COD.focinhoRosa) >= 4, `${onde}: focinho rosado`)
  })
})
test('vistas, pampa: 2 malhas ou mais, e a maior é uma faixa que cruza o dorso (encosta no alto do tronco e desce 10 px ou mais); sem pixel solto nem furo; a cabeça fica na cor de base', () => {
  cadaVista((Q, onde) => {
    for (const sem of [0, 7, 99, 4242]) {
      const cam = camV(Q, MV({ corpo: 'malhado' }), sem), faixas = blocosDe(W * H, (i) => branco(cam[i])).filter((px) => px.length >= 6)
      assert.ok(faixas.length >= 2 || faixas.some((px) => px.length >= 120), `${onde}, semente ${sem}: ${faixas.length} malhas`)
      let cruzam = 0
      for (const px of faixas) {
        const ys = px.map((i) => (i / W) | 0), alto = Math.max(...ys) - Math.min(...ys) + 1
        // o alto do tronco: algum pixel da faixa tem por cima algo que não é pelagem (o contorno do dorso, a sela, o jóquei)
        if (alto >= 10 && px.some((i) => !pelo(Q.idx[i - W]))) cruzam++
      }
      assert.ok(cruzam >= 1, `${onde}, semente ${sem}: nenhuma faixa cruza o dorso`)
      for (let i = 0; i < cam.length; i++) {
        if (!pelo(Q.idx[i])) continue
        const viz = [i - 1, i + 1, i - W, i + W].filter((t) => pelo(Q.idx[t])), nb = viz.filter((t) => branco(cam[t])).length
        if (branco(cam[i])) { assert.ok(!viz.length || nb > 0, `${onde}, semente ${sem}: branco solto em ${i % W},${(i / W) | 0}`); assert.ok(!noPol(Q.T.cabeca, i % W, (i / W) | 0), `${onde}: pampa na cabeça`) }
        else assert.ok(!(viz.length >= 2 && nb === viz.length), `${onde}, semente ${sem}: furo de 1 px em ${i % W},${(i / W) | 0}`)
      }
    }
  })
})
test('vistas, rosilho fiel ao perfil: tronco e alto das pernas na rampa do ruão; cabeça e canelas na cor de base; nenhum branco', () => {
  cadaVista((Q, onde) => {
    const cam = camV(Q, MV({ corpo: 'ruao' })), ruao = (c) => c >= COD.ruao && c <= COD.ruao + 3
    let tronco = 0
    for (let i = 0; i < cam.length; i++) {
      if (!cam[i]) continue
      const x = i % W, y = (i / W) | 0, k = pernaDe(Q, i)
      assert.ok(ruao(cam[i]), `${onde}: código ${cam[i]} no rosilho`)
      assert.ok(!noPol(Q.T.cabeca, x, y), `${onde}: rosilho na cabeça em ${x},${y}`)
      if (k >= 0) assert.ok(y < Q.T.pernas[k].alto + VDY, `${onde}: rosilho na canela em ${x},${y}`); else tronco++
    }
    assert.ok(tronco > 250, `${onde}: só ${tronco} px de rosilho no tronco`)
  })
})
test('vistas, manta, oveiro e salpico: manta só no tronco, com pintas; oveiro no flanco sem cruzar o dorso, pernas escuras, cara branca de frente; salpico com as pernas e a barriga brancas e o dorso escuro', () => {
  cadaVista((Q, onde, porte, v) => {
    const man = camV(Q, MV({ corpo: 'pintado' })), ove = camV(Q, OVEIRO), sal = camV(Q, SALPICO)
    assert.ok(conta(man, (c) => branco(c)) >= 40, `${onde}: manta de ${conta(man, (c) => branco(c))} px`)
    for (let i = 0; i < W * H; i++) {
      const k = pelo(Q.idx[i]) ? pernaDe(Q, i) : -1, cab = noPol(Q.T.cabeca, i % W, (i / W) | 0)
      if (man[i]) assert.ok(k < 0 && !cab, `${onde}: manta fora do tronco em ${i % W},${(i / W) | 0}`)
      if (ove[i] && k >= 0) assert.fail(`${onde}: oveiro na perna em ${i % W},${(i / W) | 0}`)
      if (branco(ove[i]) && !cab && !(i % W >= Q.anc.orelhas[0] - 1 && i % W < Q.anc.orelhas[2] && ((i / W) | 0) < Q.anc.orelhas[3])) assert.ok(Q.idx[i - W] && Q.idx[i - 2 * W], `${onde}: oveiro na linha do dorso em ${i % W},${(i / W) | 0}`)
      if (pelo(Q.idx[i]) && k >= 0) assert.ok(branco(sal[i]), `${onde}: salpico com perna escura em ${i % W},${(i / W) | 0}`)
    }
    assert.ok(conta(sal, (c, i) => branco(c) && pernaDe(Q, i) < 0 && !noPol(Q.T.cabeca, i % W, (i / W) | 0)) >= 30, `${onde}: salpico sem barriga branca`)
    if (v === 'frente') assert.ok(conta(ove, (c, i) => c && noPol(Q.T.cabeca, i % W, (i / W) | 0)) >= 30 && conta(sal, (c, i) => c && noPol(Q.T.cabeca, i % W, (i / W) | 0)) >= 30, `${onde}: cara branca do oveiro e do salpico`)
  })
})
test('vistas, pelagem genética: as pontas escuras só nas canelas (e não sob calçado alto); as rodas do rodado são carimbos inteiros de FORMAS_RODA no tronco, 2 ou mais', () => {
  const rec = (genes) => { const g = { tom: 1 }; GD.PELAGEM.loci.forEach((l) => { g[l.id] = [l.alelos[0], l.alelos[0]] }); Object.assign(g, genes); return Genes.fenotipo(Genes.sanear(g), 'fogo').receita }
  const pon = rec({}), rod = rec({ G: ['n', 'G'], tom: 1 })
  assert.ok(pon.pontas && rod.rodado, 'as receitas de teste têm pontas e rodas')
  const formas = new Set(Marcas.FORMAS_RODA.map((F) => { const mx = Math.min(...F.map((p) => p[0])), my = Math.min(...F.map((p) => p[1])); return F.map((p) => `${p[0] - mx},${p[1] - my}`).sort().join(' ') }))
  cadaVista((Q, onde) => {
    const cp = camV(Q, MV({}), 7, pon), ehPonta = (c) => c >= COD.pontas && c <= COD.pontas + 3
    assert.ok(conta(cp, ehPonta) >= 30, `${onde}: só ${conta(cp, ehPonta)} px de pontas`)
    for (let i = 0; i < cp.length; i++) if (cp[i]) assert.ok(ehPonta(cp[i]) && pernaDe(Q, i) >= 0, `${onde}: código ${cp[i]} fora das canelas em ${i % W},${(i / W) | 0}`)
    assert.strictEqual(conta(camV(Q, MV({ patas: 4 }), 7, pon), ehPonta), 0, `${onde}: pontas sob o calçado alto`)
    const cr = camV(Q, MV({}), 7, { ...rod, pontas: null }), ehRoda = (c) => c >= COD.rodado && c <= COD.rodado + 3
    const rodas = blocosDe(W * H, (i) => ehRoda(cr[i]))
    assert.ok(rodas.length >= 2, `${onde}: ${rodas.length} rodas`)
    for (const px of rodas) {
      const mx = Math.min(...px.map((i) => i % W)), my = Math.min(...px.map((i) => (i / W) | 0))
      assert.ok(formas.has(px.map((i) => `${i % W - mx},${((i / W) | 0) - my}`).sort().join(' ')), `${onde}: roda fora da biblioteca em ${mx},${my}`)
      for (const i of px) assert.ok(pernaDe(Q, i) < 0 && !noPol(Q.T.cabeca, i % W, (i / W) | 0), `${onde}: roda fora do tronco`)
    }
    for (let i = 0; i < cr.length; i++) if (cr[i]) assert.ok(ehRoda(cr[i]), `${onde}: código ${cr[i]} no rodado sem pontas`)
  })
})
test('vistas, o branco sem o pontilhado do 3D: nenhum pixel branco com o tom diferente de todos os vizinhos brancos (leopardo e salpico)', () => {
  cadaVista((Q, onde) => {
    for (const m of [LEOPARDO, SALPICO]) {
      const cam = camV(Q, m)
      let soltos = 0, onde2 = ""
      for (let i = 0; i < cam.length; i++) {
        if (!branco(cam[i]) || pernaDe(Q, i) >= 0 || !branco(cam[i + W])) continue   // (a linha de baixo da malha desce 1 tom de propósito)
        const viz = [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1].filter((t) => branco(cam[t]) && pernaDe(Q, t) < 0 && branco(cam[t + W]))
        if (viz.length >= 5 && viz.every((t) => cam[t] !== cam[i])) { soltos++; onde2 = `${i % W},${(i / W) | 0}` }
      }
      assert.strictEqual(soltos, 0, `${onde}, ${m.corpo}: ${soltos} px de tom solto no branco (${onde2})`)
    }
  })
})
test('vistas, as pintas não piscam com o idle: escolhidas no mapa parado, só recortadas no quadro (uma linha do corpo a menos não muda as outras)', () => {
  cadaVista((Q, onde) => {
    // um quadro "respirando": a pelagem de uma coluna do dorso some (vira contorno) — fora dali, a camada é a mesma
    const idx2 = Q.idx.slice(), yr = Q.anc.respira[2], x0 = Q.anc.respira[0] + 4
    const mexidos = new Set(); for (let y = yr - 14; y < yr; y++) for (let x = x0; x < x0 + 3; x++) { const i = y * W + x; if (pelo(idx2[i])) { idx2[i] = 1; mexidos.add(i) } }
    const a = camV(Q, LEOPARDO, 7), b = Marcas.camadaVista(idx2, W, H, Q.anc, LEOPARDO, 7, Q.dados, { sb: Sprites.sombreiaPelagem(idx2, W, H) })
    let dif = 0
    for (let i = 0; i < a.length; i++) if (!!a[i] !== !!b[i] && !mexidos.has(i)) dif++
    assert.ok(dif <= 2, `${onde}: ${dif} px de pinta mudaram longe do pedaço mexido`)
  })
})
// fluidez (2026-12-09): a entrada da cena aquece até 64 estados do idle por cavalo; a camada refazia tudo a cada estado
// (regiões, branco pela geometria, pintas) e a troca "Desafiar → cena" passou do teto
test('vistas, custo: a parte fixa (regiões, branco pela geometria, pintas e rodas) é calculada uma vez por cavalo e vista, não a cada estado do idle', () => {
  assert.ok(Marcas.vistaContas, 'Marcas.vistaContas')
  cadaVista((Q, onde) => {
    const idx2 = Q.idx.slice(), yr = Q.anc.respira[2]; for (let x = Q.anc.respira[0] + 4; x < Q.anc.respira[0] + 7; x++) if (pelo(idx2[(yr - 9) * W + x])) idx2[(yr - 9) * W + x] = 1
    camV(Q, LEOPARDO, 31337)
    const a = Marcas.vistaContas.fixos
    for (let k = 0; k < 20; k++) { camV(Q, LEOPARDO, 31337); Marcas.camadaVista(idx2, W, H, Q.anc, LEOPARDO, 31337, Q.dados, { sb: Q.sb }) }
    assert.strictEqual(Marcas.vistaContas.fixos - a, 0, `${onde}: a parte fixa foi refeita ${Marcas.vistaContas.fixos - a} vezes em 40 estados`)
    camV(Q, LEOPARDO, 31338); camV(Q, MV({ corpo: 'malhado' }), 31337)
    assert.strictEqual(Marcas.vistaContas.fixos - a, 2, `${onde}: outra semente e outra marca pedem a parte fixa delas`)
  })
})
test('vistas na pintura: com o dado da vista o leopardo difere do liso e tem branco puro; cores da Resurrect 64; o jóquei não muda; sem o dado, a vista de antes', () => {
  const PELO = { coat: '#9e4539', coatShade: '#7a3045', mane: '#2e222f', accent: '#f6e9cf' }
  cadaVista((Q, onde) => {
    const o = { palette: PELO, silks: '#d8353b', semente: 7, joquei: { padrao: 'listras', capacete: '#4d9be6' } }
    const liso = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...o, marcas: null }, true, null)
    const semDado = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...o, marcas: LEOPARDO }, true, null)
    assert.deepStrictEqual(Array.from(semDado.ind), Array.from(liso.ind), `${onde}: sem o dado da vista a pintura muda`)
    for (const m of [LEOPARDO, MV({ patas: 4 }), MV({ corpo: 'malhado' }), OVEIRO, SALPICO, MV({ corpo: 'ruao' }), MV({ corpo: 'pintado' }), MV({ cara: 'malacara' })]) {
      const P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...o, marcas: m }, true, Q.dados)
      let dif = 0, puro = 0
      for (let i = 0; i < P.ind.length; i++) {
        if (P.ind[i] !== liso.ind[i]) { dif++; assert.ok(pelo(Q.idx[i]), `${onde}, ${JSON.stringify(m)}: mudou o papel ${Q.idx[i]} em ${i % W},${(i / W) | 0}`) }
        if (P.ind[i]) { const c = P.cores[P.ind[i]]; assert.ok(c && R64.has(c.slice(1).toLowerCase()), `${onde}, ${JSON.stringify(m)}: cor ${c} fora da Resurrect 64`); if (c.toLowerCase() === '#ffffff') puro++ }
      }
      assert.ok(dif >= (m.cara === 'malacara' && Q.dados.vista === 'costas' ? 0 : 20), `${onde}, ${JSON.stringify(m)}: só ${dif} px diferentes do liso`)
      if (m === LEOPARDO) assert.ok(dif > 300 && puro > 100, `${onde}: leopardo com ${dif} px diferentes e ${puro} de branco puro`)
    }
  })
})
{
  // custo de uma vista pintada (um estado do idle), com e sem marcas — Node, sem cache
  const o = { palette: { coat: '#9e4539', coatShade: '#7a3045', mane: '#2e222f', accent: '#f6e9cf' }, silks: '#d8353b', semente: 7, joquei: { padrao: 'liso', capacete: null } }
  const mede = (marcas, dado) => { const t0 = performance.now(); let n = 0; for (let r = 0; r < 40; r++) for (const porte of PORTES) for (const v of VISTAS2) { const Q = vistaDe(porte, v); Sprites._pinturaMolde(Q.idx, W, H, Q.anc, { ...o, marcas, semente: r }, true, dado ? Q.dados : null); n++ } return (performance.now() - t0) / n }
  mede(null, false); mede(LEOPARDO, true)
  const a = mede(null, false), b = mede(LEOPARDO, true), c = mede(MV({ corpo: 'malhado', patas: 4, cara: 'frente' }), true)
  console.log(`vistas: custo de pintar um estado (Node, sem cache): liso ${a.toFixed(2)} ms; leopardo ${b.toFixed(2)} ms; pampa + calçados + frente ${c.toFixed(2)} ms`)
}
console.log(`\n${count - fails}/${count} ok`)
process.exitCode = fails ? 1 : 0
