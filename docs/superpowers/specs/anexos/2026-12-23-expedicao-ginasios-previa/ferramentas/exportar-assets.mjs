// Exporta do jogo (prototype/dist/preview.html) o que a prévia usa: a ilha e as trilhas vivas (folhas de 4 quadros), as cenas
// de desafio, os treinadores, os cavalos com o parado do pasto, os ícones, o catálogo dos ginásios e desafios de exemplo
// calculados pelas regras de verdade (Ginasio.resolver e acerto, com seed fixa). Só lê o jogo.
//   node docs/superpowers/specs/anexos/2026-12-23-expedicao-ginasios-previa/ferramentas/exportar-assets.mjs
import { createRequire } from 'node:module'
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const AS = resolve(AQUI, '../assets')
for (const p of ['ic', 'cavalos', 'mapa', 'cena', 'gente', 'item']) await mkdir(join(AS, p), { recursive: true })
const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 800, height: 600 } })
pg.on('pageerror', (e) => console.log('ERRO: ' + e.message))
await pg.goto(pathToFileURL(join(RAIZ, 'prototype/dist/preview.html')).href)
await pg.waitForFunction(() => window.Sprites && window.Sprites.moldsReady, null, { timeout: 30000 })
const r = await pg.evaluate(async () => {
  const G = window.GameData, GN = window.Ginasio, RS = window.RaceSim, SP = window.Sprites, MP = window.Mapa, SV = window.Save, B = window.Breed, PEL = window.Genes, AF = window.Afk, FJ = window.Forja
  const out = { png: {}, dados: {} }
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
  const tid = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const clone = (o) => JSON.parse(JSON.stringify(o))
  const PADRAO = SV.joqueiInicial()
  const vis = (h, jq) => { const c = h.uid || h.id; return { marcas: SV.marcasDe(h.marcas, h.templateId, c), semente: B.hashChave(c), joquei: jq || null, raridade: h.rarity, reduzido: false, porte: B.porteDe(h.porte, h.templateId, c), pelagem: PEL.receitaDe(h) } }
  // ---- gente
  const T = window.__TREINADORES, corpo = {}
  for (const id of G.GYM_ORDER) for (const e of G.GYMS[id].etapas) { const k = tid(e.nome); out.png['gente/' + k] = T[k].busto; corpo[k] = await img(T[k].corpo) }
  // ---- folhas de quadros
  const N = 4, W = 326, HH = 384, OX = 35
  function folha(w, h, desenha) { const c = document.createElement('canvas'); c.width = w * N; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; for (let i = 0; i < N; i++) desenha(x, i * w, i); return c.toDataURL() }
  // as laterais além dos 256 pixels da arte (só no PC): espelhadas
  function largo(x, dx, fonte) {
    x.drawImage(fonte, 0, 0, 256, HH, dx + OX, 0, 256, HH)
    x.save(); x.beginPath(); x.rect(dx, 0, OX, HH); x.clip(); x.translate(dx + OX, 0); x.scale(-1, 1); x.drawImage(fonte, 0, 0); x.restore()
    x.save(); x.beginPath(); x.rect(dx + OX + 256, 0, W - OX - 256, HH); x.clip(); x.translate(dx + OX + 512, 0); x.scale(-1, 1); x.drawImage(fonte, 0, 0); x.restore()
  }
  const MM = window.__MAPA_MUNDO, arte = { terreno: await img(MM.terreno), ginasios: {}, lideres: {} }
  for (const el of MP.ORDEM) { arte.ginasios[el] = await img(MM.ginasios[el]); arte.lideres[el] = corpo[tid(G.GYMS[el].etapas[4].nome)] }
  const mundo = MP.mundo(arte, { sprites: SP })
  const pr = (v, rev, fechado) => ({ vencidas: v, insignia: v === 5, revanche: rev, fechado: !!fechado })
  const PROG = { comeco2: { grama: pr(1, null), agua: pr(0, null, 1), fogo: pr(0, null, 1) }, lider: { grama: pr(4, null), agua: pr(0, null, 1), fogo: pr(0, null, 1) }, lider2: { grama: pr(5, 'livre'), agua: pr(0, null), fogo: pr(0, null, 1) }, meio2: { grama: pr(5, 'livre'), agua: pr(3, null), fogo: pr(0, null, 1) }, tudo2: { grama: pr(5, 'livre'), agua: pr(5, 'feita'), fogo: pr(5, 'feita') }, comeco: { grama: pr(0, null), agua: pr(0, null, 1), fogo: pr(0, null, 1) }, meio: { grama: pr(5, 'livre'), agua: pr(2, null), fogo: pr(0, null, 1) }, tudo: { grama: pr(5, 'livre'), agua: pr(5, 'feita'), fogo: pr(5, 'livre') } }
  for (const [k, p] of Object.entries(PROG)) { mundo.estado(p); out.png['mapa/ilha-' + k] = folha(W, HH, (x, dx, i) => { mundo.quadro(3 + i * 0.3, 0.05, false); largo(x, dx, mundo.c) }) }
  const st = (id) => G.STARTERS.find((s) => s.id === id)
  const meu = (id, uid, nivel, extra) => { const h = Object.assign(clone(st(id)), { uid, templateId: id, level: nivel }, extra || {}); h.alloc = RS.botAlloc(h); return h }
  const IC = window.__ICONES, estrela = await img(IC['ui-estrela'])
  const TRI = [['grama', 0], ['grama', 1], ['grama', 4], ['grama', 5], ['grama', 5, 'feita'], ['agua', -1], ['agua', 0], ['agua', 2], ['agua', 3], ['agua', 5, 'feita'], ['fogo', -1], ['fogo', 5], ['fogo', 5, 'feita']]
  for (const [id, p, feita] of TRI) {
    const mapa = await img(window.__TELAS.mapas[id]), op = { el: id, sprites: SP, cavalo: null, ambiente: null }
    try { op.ambiente = window.Ambiente.cena('mapa:' + id, { imagem: mapa, caminho: MP.mascaraCaminho() }) } catch (e) { op.ambiente = null }
    const tr = MP.trilha({ mapa, corpos: G.GYMS[id].etapas.map((e) => corpo[tid(e.nome)]), estrela, insignia: await img(IC['ins-' + id]) }, op)
    const at = p < 0 ? 0 : Math.min(p, 4)
    tr.estados(G.GYMS[id].etapas.map((e, i) => p === 5 && i === 4 ? (feita || 'revanche') : i < p ? 'vencida' : i === p ? 'proxima' : 'fechada'))
    tr.posiciona(at, { de: null, reduzido: true })
    const hb = meu('brasa', 'm1', 16)
    if (p >= 0) op.cavalo = Object.assign({ palette: hb.palette, element: 'fogo', jockey: true, silks: '#f2c230' }, vis(hb, PADRAO))
    out.png['mapa/trilha-' + id + '-' + (p < 0 ? 'x' : p) + (feita ? 'f' : '')] = folha(W, HH, (x, dx, i) => { tr.quadro(3 + i * 0.3, 0.05, false, { x0: 0, x1: 256, y0: 0, y1: HH }); largo(x, dx, tr.c) })
  }
  // ---- os desafios de exemplo, pelas regras do jogo
  const EST = {
    comeco: { gym: 'grama', etapa: 0, time: [meu('brasa', 'm1', 3)] },
    lider: { gym: 'grama', etapa: 4, time: [meu('brasa', 'm1', 15), meu('ipe', 'm3', 13), meu('mare', 'm2', 12)] },
    meio: { gym: 'agua', etapa: 2, time: [meu('ipe', 'm3', 18), meu('mare', 'm2', 12), meu('brasa', 'm1', 16)] },
    tudo: { gym: 'fogo', etapa: 4, rev: true, time: [meu('mare', 'm2', 40), meu('brasa', 'm1', 44), meu('ipe', 'm3', 46)] }
  }
  const prog = (g, e) => { const p = GN.sanear(null, 0); G.GYM_ORDER.forEach((x) => { p[x].etapa = G.GYM_ORDER.indexOf(x) < G.GYM_ORDER.indexOf(g) ? 5 : 0 }); p[g].etapa = e; return p }
  const desafios = {}
  for (const [k, E] of Object.entries(EST)) {
    const et = G.GYMS[E.gym].etapas[E.etapa], n = et.cavalos.length, d = {}
    for (const quer of ['vitoria', 'derrota']) {
      let time = E.time.slice(0, n), res = null, c = 0
      for (; c < 400; c++) { const x = GN.resolver({ gymId: E.gym, etapa: E.etapa, time: time.map(clone), seedBase: 20261223, contador: c }); if (x && x.venceu === (quer === 'vitoria') && (quer === 'derrota' || c > 200 || x.duelos.length > 1 || n === 1)) { res = x; break } }
      if (!res) { d[quer] = null; continue }
      const ac = GN.acerto({ gymId: E.gym, etapa: E.etapa, revanche: !!E.rev, progresso: prog(E.gym, E.rev ? 5 : E.etapa), resultado: res, hoje: 20000, timeLen: time.length })
      d[quer] = { tentativas: c + 1, time: time.map((h) => h.uid), ouro: ac.ouro, itens: ac.itens, pergaminhos: ac.pergaminhos, xp: ac.xp, duelos: res.duelos.map((q) => ({ a: q.a, b: q.b, eu: q.vencedor === 'jogador', metros: Math.floor(q.metros), faixa: q.faixa.name, folegoA: q.folegoA, folegoB: q.folegoB, vant: q.vantagem })) }
    }
    desafios[k] = Object.assign({ gym: E.gym, etapa: E.etapa, revanche: !!E.rev }, d)
    // a cena
    const arena = MP.cena({ arena: await img(window.__ARENAS[E.gym]) }, { el: E.gym, sprites: SP }), rv = GN.cavalo(et.cavalos[0])
    for (const h of E.time) {
      const cv = (q, seda, jq, ch) => Object.assign({ palette: q.palette, element: q.element, jockey: true, silks: seda, chave: ch }, vis(q, jq))
      const op = cv(rv, '#e83b3b', null, 'b'), eu = cv(h, '#f2c230', PADRAO, 'a' + h.uid), li = corpo[tid(et.nome)]
      const f = (pc) => folha(256, 160, (x, dx, i) => { x.drawImage(arena.quadro(3 + i * 0.36, false, pc), dx, 0) })
      out.png['cena/' + k + '-' + h.uid] = f({ oponente: op, nosso: eu, lider: li, placas: null })
      if (h === E.time[0]) { out.png['cena/' + k + '-vitoria'] = f({ oponente: null, nosso: eu, lider: li, placas: null }); }
    }
  }
  // a cena de cada oponente, com o lugar do seu cavalo vazio
  for (const g of G.GYM_ORDER) {
    const arena = MP.cena({ arena: await img(window.__ARENAS[g]) }, { el: g, sprites: SP })
    for (const e of G.GYMS[g].etapas) {
      const q = GN.cavalo(e.cavalos[0]), op = Object.assign({ palette: q.palette, element: q.element, jockey: true, silks: '#e83b3b', chave: 'b' }, vis(q, null))
      out.png['cena/r-' + tid(e.nome)] = folha(256, 160, (x, dx, i) => { x.drawImage(arena.quadro(3 + i * 0.36, false, { oponente: op, nosso: null, lider: corpo[tid(e.nome)], placas: null }), dx, 0) })
    }
  }
  // ---- cavalos (o parado do pasto, de lado), como na prévia do Haras
  const FW = 96, FH = 92, CX = 48, BASE = 90, cavalos = {}
  const gente = [meu('brasa', 'm1', 16), meu('mare', 'm2', 12), meu('ipe', 'm3', 18)]
  for (const h of gente) {
    const v = vis(h), quadros = [], seq = [], mapa = {}, c = document.createElement('canvas'); c.width = FW; c.height = FH; const x = c.getContext('2d', { willReadFrequently: true })
    for (let i = 0; i < 42; i++) { const o = Object.assign({ palette: h.palette, element: h.element, idle: true, t: 2 + i / 6, scale: 1, jockey: false, chao: '#7cc35a', cena: null, anima: 'cena', espelhado: false, quadro: { topo: -1e6, base: BASE, grade: 1, centro: CX } }, v); x.clearRect(0, 0, FW, FH); SP.drawHorse(x, CX - 20, BASE - 36, o); const u = c.toDataURL(); if (!(u in mapa)) { mapa[u] = quadros.length; quadros.push(u) } seq.push(mapa[u]) }
    const f = document.createElement('canvas'); f.width = FW * quadros.length; f.height = FH; const fx = f.getContext('2d'); for (let i = 0; i < quadros.length; i++) fx.drawImage(await img(quadros[i]), i * FW, 0)
    out.png['cavalos/' + h.uid] = f.toDataURL(); cavalos[h.uid] = { n: quadros.length, seq }
  }
  // ---- ícones: os do conjunto e os dos itens (fundo do CSS)
  Object.keys(IC).forEach((k) => { if (/^(ins-|el-|aba-|ui-|moeda-|slot-|pi-|pedra)/.test(k) && typeof IC[k] === 'string') out.png['ic/' + k] = IC[k] })
  const sp = document.createElement('span'); document.body.appendChild(sp); const semIcone = []
  for (const id of ['bau'].concat(Object.keys(G.ITEMS), G.GYM_ORDER.map((g) => 'trofeu-' + g))) { sp.className = 'item-icone item-icone--' + id; const m = /url\("?(data:image\/png[^")]+)/.exec(getComputedStyle(sp).backgroundImage); if (m) out.png['item/' + id] = m[1]; else semIcone.push(id) }
  out.semIcone = semIcone.filter((x) => !/^trofeu-\w+-\d/.test(x))
  // ---- o catálogo
  const itemNome = (id) => G.ITEMS[id] ? G.ITEMS[id].name : id
  out.dados = { quadro: { fw: FW, fh: FH, n: N, mw: W, ox: OX }, cavalos, desafios,
    ordem: G.GYM_ORDER, elementos: Object.fromEntries(['fogo', 'agua', 'grama'].map((e) => [e, G.ELEMENTS[e].name])),
    gyms: Object.fromEntries(G.GYM_ORDER.map((id) => { const g = G.GYMS[id], ins = G.GYM.insignias[id]; return [id, { nome: g.name, fraco: g.fraco, insignia: g.insignia.name, bonus: { ouro: '+3% de Ouro nas corridas valendo', xp: '+3% de XP para os cavalos', skill: '+3 pontos na chance de aprender skill' }[ins.tipo], valor: ins.valor,
      pista: { dist: g.pista.distance, piso: G.SURFACES[g.pista.surface].name, pisoId: g.pista.surface, blocos: g.pista.blocks.map((q) => [G.BLOCK_TYPES[q.type].name, q.to - q.from, q.type]) },
      mats: G.AFK.materiais[id], conjunto: G.GEAR_SETS[G.AFK.materiais[id].conjunto].name,
      etapas: g.etapas.map((e, i) => ({ id: tid(e.nome), nome: e.nome, lider: !!e.lider, papel: e.lider ? 'Líder' : 'Soldado ' + (i + 1), entrada: e.entrada, ouro: e.premio.ouro, itens: e.premio.itens, perg: e.premio.pergaminhos || 0, trofeu: G.AFK.trofeus[id][i],
        cavalos: e.cavalos.map((c) => { const h = GN.cavalo(c); return { nome: h.name, nivel: h.level, est: h.grau, rar: h.rarity, poder: RS.powerRating(h) } }) })) }] })),
    revanche: { entrada: G.GYM.revanche.entrada, premio: GN.revanchePremio(0) },
    meus: Object.fromEntries(Object.entries({ comeco: [['brasa', 'm1', 3]], lider: [['brasa', 'm1', 15], ['mare', 'm2', 12], ['ipe', 'm3', 13]], meio: [['brasa', 'm1', 16], ['mare', 'm2', 12], ['ipe', 'm3', 18]], tudo: [['brasa', 'm1', 44], ['mare', 'm2', 40], ['ipe', 'm3', 46]] }).map(([k, l]) => [k, l.map((q) => { const h = meu(...q); return { uid: h.uid, nome: h.name, sexo: h.sex, el: h.element, nivel: h.level, est: h.grau || 2, rar: h.rarity, poder: RS.powerRating(h) } })])),
    itens: Object.fromEntries(Object.keys(G.ITEMS).map((k) => [k, itemNome(k)])), forja: G.FORJA, difs: G.AFK.difs.map((d) => ({ id: d.id, nome: d.name, mult: d.mult, nivel: d.nivel, max: d.nivelMax || 50 })), libera: G.AFK.liberaApos, vagaPreco: G.AFK.vagaPreco,
    slots: G.GEAR_SLOTS.map((s) => [s, G.GEAR_SLOT_INFO[s].name]),
    pecas: Object.fromEntries(G.GYM_ORDER.map((g) => [g, Object.fromEntries(['comum', 'magico', 'raro', 'lendario'].map((x) => [x, Object.fromEntries(G.GEAR_SLOTS.map((s) => [s, G.GEAR[FJ.pecaId(x, s, g)].name]))]))])),
    linhas: G.ECONOMY.gear.linhas, marcos: G.AFK.bestiario.marcos }
  return out
})
let kb = 0
for (const [k, u] of Object.entries(r.png)) { const buf = Buffer.from(u.split(',')[1], 'base64'); kb += buf.length / 1024; await writeFile(join(AS, k + '.png'), buf) }
await writeFile(join(AS, 'dados.js'), '// Gerado por ferramentas/exportar-assets.mjs a partir do jogo (catálogo e regras de verdade). Não editar à mão.\nwindow.EXP = ' + JSON.stringify(r.dados) + ';\n')
console.log(Object.keys(r.png).length, 'imagens,', Math.round(kb), 'KB; itens sem ícone:', r.semIcone.join(','))
for (const [k, d] of Object.entries(r.dados.desafios)) console.log(k, JSON.stringify(d).slice(0, 700))
console.log(JSON.stringify(r.dados.meus)); console.log(JSON.stringify(r.dados.gyms.agua.etapas[2]))
await b.close()
