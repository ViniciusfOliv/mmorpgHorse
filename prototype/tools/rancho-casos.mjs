// Os tamanhos de cena do Rancho a testar e as regras do layout (prototype/src/rancho.js, Rancho.layout). Usado pelo
// rancho-test.mjs (Node) e pelo ui-test (o layout que o jogo usou, no data-rancho). Plano
// docs/superpowers/plans/2026-12-20-rancho-a4.md, Tarefa 2.
//
// Cada caso é a cena em pixels de arte (W × H, abaixo do cabeçalho e acima da barra de abas), k (pixels do aparelho por
// pixel de arte), css (px de CSS por pixel de arte), pc (a barra é a coluna da esquerda) e n (1 a 3 cavalos na cerca).
// Os números saem do jogo (ranchoMedidas; medidos na Tarefa 6, e o bloco rancho-predios confere contra ele).
export const TAMANHOS = {
  '360x780@3': { W: 270, H: 506, k: 4, css: 4 / 3, pc: false },
  '360x640@2': { W: 240, H: 352, k: 3, css: 1.5, pc: false },
  '390x844@3': { W: 292, H: 554, k: 4, css: 4 / 3, pc: false },
  '412x915@2.625': { W: 270, H: 527, k: 4, css: 4 / 2.625, pc: false },
  '768x1024@2': { W: 384, H: 448, k: 4, css: 2, pc: false },
  '1280x800': { W: 540, H: 376, k: 2, css: 2, pc: true },
  '1920x1080': { W: 640, H: 516, k: 2, css: 2, pc: true },
  // os da revisão de 20/12: o notebook de 768 no navegador (C4), o PC estreito a DPR 1 (V3: 2 cavalos cheios), o celular
  // pequeno no navegador e o celular deitado (C3: a cena presa no mínimo e a página rola)
  '1366x650': { W: 583, H: 301, k: 2, css: 2, pc: true },
  '1024x768': { W: 412, H: 360, k: 2, css: 2, pc: true, nMax: 2 },
  '1100x800': { W: 450, H: 376, k: 2, css: 2, pc: true, nMax: 2 },
  '360x560@2': { W: 240, H: 340, k: 3, css: 1.5, pc: false },
  '780x360@3': { W: 640, H: 280, k: 3, css: 1, pc: false }
}
export const CASOS = []
for (const [nome, t] of Object.entries(TAMANHOS)) for (let n = 1; n <= 3; n++) CASOS.push({ nome: `${nome} n${n}`, ...t, n })

// a largura estimada de um texto nas placas (10 px de arte de letra: ~6 por letra, mais 6 de cada lado) e na plaquinha
// do nome (8 px de letra: ~5 por letra, mais 4 de cada lado; o nome vem cortado em 12 letras)
export const placaW = (t) => t.length * 6 + 12
export const PLACA_H = 16, NOME_W = 12 * 5 + 8, NOME_H = 11, SELO = 12
export const ROTULOS = { pista: 'Pista', estabulo: 'Estábulo', haras: 'Haras', expedicao: 'Expedição', treino: 'Treino', diaria: 'Diária', loja: 'Loja' }
const PREDIOS = Object.keys(ROTULOS)

const cruza = (a, b, folga = 0) => a.x < b.x + b.w + folga && b.x < a.x + a.w + folga && a.y < b.y + b.h + folga && b.y < a.y + a.h + folga
const dentro = (a, W, H, m = 0) => a.x >= m && a.y >= m && a.x + a.w <= W - m && a.y + a.h <= H - m
const ponto = (p, a) => p[0] > a.x && p[0] < a.x + a.w && p[1] > a.y && p[1] < a.y + a.h
const centro = (a) => [a.x + a.w / 2, a.y + a.h / 2]
const inteiro = (v) => Number.isInteger(v)
// a placa de um prédio como caixa (x da placa é o centro, y o topo) e o selo no canto de cima à direita, fora da letra
export const placaCaixa = (id, p) => { const w = placaW(ROTULOS[id]); return { x: p.placa.x - w / 2, y: p.placa.y, w, h: PLACA_H } }
export const seloCaixa = (id, p) => { const c = placaCaixa(id, p); return { x: c.x + c.w - 3, y: c.y - 8, w: SELO, h: SELO } }
export const nomeCaixa = (L) => ({ x: L.nome.x - NOME_W / 2, y: L.nome.y, w: NOME_W, h: NOME_H })
export const caraCaixa = (h) => ({ x: h.cara.x, y: h.cara.y, w: 16, h: 16 })

// as regras (a)–(h) do plano; [] quer dizer certo
export function problemasDoRancho(L, c) {
  const pr = [], W = c.W, H = c.H, min = 44 / c.css
  if (!L || !L.predios) return ['sem layout']
  // (a) os 7 prédios; o toque e a placa de cada um dentro da cena (o desenho do prédio pode passar da borda)
  for (const id of PREDIOS) {
    const p = L.predios[id]
    if (!p) { pr.push(`(a) falta o prédio ${id}`); continue }
    if (!dentro(p.toque, W, H)) pr.push(`(a) o toque de ${id} sai da cena: ${JSON.stringify(p.toque)}`)
    if (!dentro(placaCaixa(id, p), W, H, 2)) pr.push(`(a) a placa de ${id} sai da cena`)
    // (a2) a placa abre o prédio: a caixa dela fica dentro do toque (revisão de 20/12, B1)
    const pc = placaCaixa(id, p), t = p.toque
    if (!(pc.x >= t.x && pc.y >= t.y && pc.x + pc.w <= t.x + t.w && pc.y + pc.h <= t.y + t.h)) pr.push(`(a2) a placa de ${id} sai do toque: placa ${JSON.stringify(pc)}, toque ${JSON.stringify(t)}`)
  }
  if (pr.length) return pr
  // (b) os toques com 44 px de CSS ou mais, e o centro de cada um fora dos outros; o dos cavalos cobre todas as cabeças
  const toques = PREDIOS.map((id) => [id, L.predios[id].toque]).concat([['cavalos', L.toqueCavalos]])
  for (const [id, t] of toques) {
    if (t.w < min - 1e-9 || t.h < min - 1e-9) pr.push(`(b) o toque de ${id} tem ${t.w} × ${t.h} (mínimo ${min.toFixed(1)})`)
    for (const [id2, t2] of toques) if (id2 !== id && ponto(centro(t), t2)) pr.push(`(b) o centro do toque de ${id} cai no toque de ${id2}`)
  }
  if (!dentro(L.toqueCavalos, W, H)) pr.push('(b) o toque dos cavalos sai da cena')
  for (const h of L.cavalos) if (!(h.cabeca.x >= L.toqueCavalos.x && h.cabeca.y >= L.toqueCavalos.y && h.cabeca.x + h.cabeca.w <= L.toqueCavalos.x + L.toqueCavalos.w && h.cabeca.y + h.cabeca.h <= L.toqueCavalos.y + L.toqueCavalos.h)) pr.push('(b) o toque dos cavalos não cobre uma cabeça')
  // (c) as placas, a plaquinha do nome e as carinhas sem se cruzar; o selo fora da letra (por construção) e dentro da cena
  const etiquetas = PREDIOS.map((id) => [id, placaCaixa(id, L.predios[id])]).concat([['nome', nomeCaixa(L)]], L.cavalos.map((h, i) => ['cara' + i, caraCaixa(h)]))
  for (let i = 0; i < etiquetas.length; i++) for (let j = i + 1; j < etiquetas.length; j++) if (cruza(etiquetas[i][1], etiquetas[j][1])) pr.push(`(c) ${etiquetas[i][0]} cruza ${etiquetas[j][0]}`)
  for (const id of PREDIOS) if (!dentro(seloCaixa(id, L.predios[id]), W, H)) pr.push(`(c) o selo de ${id} sai da cena`)
  if (!dentro(nomeCaixa(L), W, H, 2)) pr.push('(c) a plaquinha do nome a menos de 2 px da borda')
  for (const h of L.cavalos) if (!dentro(caraCaixa(h), W, H)) pr.push('(e) uma carinha sai da cena')
  // (d) o balão: 4 px de toda placa, sem cruzar selo, cavalo, plaquinha nem a caixa de correio
  const b = L.balao
  if (b.onde !== 'coluna') {
    if (!dentro(b, W, H)) pr.push('(d) o balão sai da cena')
    for (const id of PREDIOS) {
      if (cruza(b, placaCaixa(id, L.predios[id]), 4)) pr.push(`(d) o balão a menos de 4 px da placa de ${id}`)
      if (cruza(b, seloCaixa(id, L.predios[id]))) pr.push(`(d) o balão cruza o selo de ${id}`)
    }
    if (cruza(b, L.predios.diaria.caixa)) pr.push('(d) o balão cruza a caixa de correio')
    if (cruza(b, nomeCaixa(L))) pr.push('(d) o balão cruza a plaquinha do nome')
    L.cavalos.forEach((h, i) => { if (cruza(b, h.cabeca) || cruza(b, h.corpo)) pr.push(`(d) o balão cruza o cavalo ${i}`) })
  }
  // (e) os cavalos: n, cada caixa na cena, e o corpo de quem está na frente não cobre a cabeça de quem está atrás
  // no PC com k ≤ 2 e a cena estreita, 2 cavalos no tamanho cheio no lugar do 3º menor (V3)
  const nEsperado = c.nMax ? Math.min(c.n, c.nMax) : c.n
  if (L.cavalos.length !== nEsperado) pr.push(`(e) ${L.cavalos.length} cavalos, esperava ${nEsperado}`)
  L.cavalos.forEach((h, i) => {
    if (!dentro(h.caixa, W, H)) pr.push(`(e) o cavalo ${i} sai da cena: ${JSON.stringify(h.caixa)}`)
    L.cavalos.forEach((o, j) => { if (j !== i && o.base >= h.base && cruza(o.corpo, h.cabeca)) pr.push(`(e) o corpo do cavalo ${j} cobre a cabeça do ${i}`) })
    for (const id of PREDIOS) if (cruza(placaCaixa(id, L.predios[id]), h.cabeca)) pr.push(`(e) a placa de ${id} cobre a cabeça do cavalo ${i}`)
    L.cavalos.forEach((o, j) => { if (j !== i && cruza(caraCaixa(h), o.cabeca)) pr.push(`(e) a carinha do cavalo ${i} cobre a cabeça do ${j}`) })
    if (cruza(caraCaixa(h), h.cabeca)) pr.push(`(e) a carinha do cavalo ${i} cobre a própria cabeça`)
  })
  // (f) o cartão da Diária na cena, no lugar do balão, e com no máximo 1/3 da altura
  const d = L.diaria
  if (!dentro(d, W, H)) pr.push('(f) o cartão da Diária sai da cena')
  if (b.onde !== 'coluna' && !(d.x <= b.x && d.y <= b.y && d.x + d.w >= b.x + b.w && d.y + d.h >= b.y + b.h)) pr.push('(f) o cartão da Diária não cobre o lugar do balão')
  if (d.h > H / 3) pr.push(`(f) o cartão da Diária tem ${d.h} de altura (mais de 1/3 de ${H})`)
  if (d.botao < min - 1e-9) pr.push(`(f) os botões do cartão têm ${d.botao} de altura (mínimo ${min.toFixed(1)})`)
  // (g) tudo inteiro; o tamanho do cavalo inteiro
  const nums = []
  const junta = (o) => { for (const v of Object.values(o)) if (typeof v === 'number') nums.push(v) }
  for (const id of PREDIOS) { const p = L.predios[id]; junta(p.caixa); junta(p.toque); junta(p.placa) }
  L.cavalos.forEach((h) => { nums.push(h.cx, h.base); junta(h.caixa); junta(h.cara) })
  junta(L.balao); junta(L.diaria); junta(L.nome); junta(L.toqueCavalos)
  if (!nums.every(inteiro)) pr.push('(g) há coordenada que não é inteira')
  if (!L.cavalos.every((h) => inteiro(h.z) && h.z >= 1)) pr.push('(g) o tamanho do cavalo não é inteiro')
  // (h) a ordem de leitura: a pista no alto, os prédios do meio, a cerca, a fileira de baixo (retrato); no paisagem o
  // Treino à esquerda dos cavalos e a Loja à direita
  const base = (id) => L.predios[id].caixa.y + L.predios[id].caixa.h
  const meio = ['estabulo', 'haras', 'expedicao']
  if (!meio.every((id) => base('pista') < base(id))) pr.push('(h) a pista não está acima dos prédios do meio')
  if (!meio.every((id) => base(id) < L.cerca[2])) pr.push('(h) um prédio do meio está abaixo da cerca')
  if (L.molde === 'retrato') { if (!['treino', 'diaria', 'loja'].every((id) => base(id) > L.cerca[2])) pr.push('(h) a fileira de baixo não está abaixo da cerca') }
  else {
    const cxs = L.cavalos.map((h) => h.cx), cen = (id) => centro(L.predios[id].caixa)[0]
    if (!(cen('treino') < Math.min(...cxs) && cen('loja') > Math.max(...cxs))) pr.push('(h) o Treino e a Loja não estão dos lados dos cavalos')
  }
  return pr
}
