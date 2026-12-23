// Tira do jogo de verdade (prototype/dist/preview.html) as peças que a prévia usa, sem mudar nada no jogo:
//   pecas/jogo.css          o CSS do jogo (fontes e molduras embutidas)
//   pecas/dom.json          pedaços do DOM de hoje (topo, barra de abas, cartão do Estábulo, cabeça e abas da ficha),
//                           com cada <canvas> trocado por um <img> do que ele mostrava
//   pecas/pasto-<W>x<H>.png o pasto do Estábulo (Pasto.assa + Pasto.cena parado) em pixels de arte, sem cavalo
//   pecas/cavalo-<id>.png e pecas/cavalos.json   a folha de quadros do cavalo parado e pastando (Sprites.drawHorse, o
//                           mesmo desenho do pasto), 1 pixel do molde = 1 pixel
//   node exportar-pecas.mjs      GALOPE_TOOLS=<pasta com node_modules/playwright> (padrão: prototype/tools)
import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const TOOLS = process.env.GALOPE_TOOLS || resolve(AQUI, '../../../../../prototype/tools')
const { chromium } = createRequire(join(TOOLS, 'package.json'))('playwright')
const DIST = resolve(TOOLS, '../dist')
const OUT = join(AQUI, 'pecas')
await mkdir(OUT, { recursive: true })
const SAVE = 'galope-elemental:v1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PASTOS = [[280, 150], [280, 190], [280, 236], [280, 250], [280, 300], [400, 300], [400, 350]]   // pixels de arte (W × H); a tela corta as laterais pelo centro

// o CSS do jogo
const html = await readFile(join(DIST, 'preview.html'), 'utf8')
const css = html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>'))
await writeFile(join(OUT, 'jogo.css'), css)

const nav = await chromium.launch()
const dom = {}
for (const [nome, t] of Object.entries({ cel: { width: 360, height: 780, dsf: 2 }, pc: { width: 1280, height: 800, dsf: 1 } })) {
  const ctx = await nav.newContext({ viewport: { width: t.width, height: t.height }, deviceScaleFactor: t.dsf, reducedMotion: 'reduce' })
  const pg = await ctx.newPage()
  await pg.goto(pathToFileURL(join(DIST, 'preview.html')).href)
  if (t.width < 900) await pg.getByRole('radio', { name: /^Brasa,/ }).click()
  await pg.getByRole('button', { name: 'Escolher Brasa', exact: true }).click()
  await pg.waitForSelector('#t-rancho, #t-estabulo')
  const raw = await pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE)
  const m = raw.mounts[0]
  m.level = 14; m.skills = ['arranque']; raw.gold = 4200
  Object.assign(raw.mochila, { torrao: 2, estrela: 1, manual: 1, cupom: 1, pergaminho: 6 })
  const f = JSON.parse(JSON.stringify(m)); f.uid = 'm2'; f.name = 'Maré'; f.element = 'agua'; f.sex = 'f'; f.level = 6; f.skills = []; f.equip = {}
  f.templateId = 'mare'; f.palette = { coat: '#9ba7b4', coatShade: '#646f7e', mane: '#5fd8ee', accent: '#e6f4fb' }; delete f.marcas   // a Maré do catálogo (tordilha)
  f.parents = { f: { uid: 'm1', name: 'Brasa' }, m: { uid: null, name: 'Serena' } }
  raw.mounts.push(f); raw.nextUid = 3; raw.stableSlots = Math.max(raw.stableSlots, 3)
  await pg.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [SAVE, raw])
  await pg.reload({ waitUntil: 'domcontentloaded' })
  await pg.waitForSelector('#t-rancho, #t-estabulo')
  await pg.locator('[data-acao="aba"][data-id="estabulo"]').click()
  await pg.waitForSelector('#t-estabulo'); await sleep(900)
  // o pedaço sel com os canvas trocados por img
  const pedaco = (sel, todos) => pg.evaluate(([s, all]) => {
    const um = (e) => {
      const c = e.cloneNode(true), de = e.querySelectorAll('canvas'), para = c.querySelectorAll('canvas')
      de.forEach((cv, i) => {
        const im = document.createElement('img'), r = cv.getBoundingClientRect()
        try { im.src = cv.toDataURL('image/png') } catch (x) { im.alt = '?' }
        im.className = cv.className; im.setAttribute('style', `width:${r.width}px;height:${r.height}px;image-rendering:pixelated;display:block`)
        im.alt = cv.getAttribute('aria-label') || ''
        para[i].replaceWith(im)
      })
      return c.outerHTML
    }
    const els = Array.from(document.querySelectorAll(s))
    return all ? els.map(um) : els[0] ? um(els[0]) : null
  }, [sel, !!todos])
  const d = dom[nome] = { px: await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--px').trim()) }
  d.htmlStyle = await pg.evaluate(() => document.documentElement.getAttribute('style'))
  d.topo = await pedaco('.app-topo'); d.abas = await pedaco('.app-abas')
  d.estbCartao = await pedaco('.estb-cartao'); d.estbAcoes = await pedaco('.estb-acoes'); d.estbVerde = await pedaco('.estb-verde')
  d.estbFichas = await pedaco('.pasto-barra, .pasto-fichas')
  const ver = pg.locator('#tela [data-vit-info] [data-acao="montaria"][data-id="m1"]')
  if (!(await ver.count())) await pg.locator('#tela .pasto-cavalo[data-id="m1"]').click()
  await ver.click(); await pg.waitForSelector('#t-montaria'); await sleep(500)
  d.cabeca = await pedaco('.montaria-cabeca'); d.subabas = await pedaco('.subabas')
  d.corpo = {}
  for (const aba of ['status', 'skills', 'equip', 'ficha']) {
    await pg.locator(`[data-acao="montaria-aba"][data-id="${aba}"]`).click(); await sleep(300)
    d.corpo[aba] = await pg.evaluate(() => {
      const sub = document.querySelector('.subabas'), out = []
      for (let e = sub.nextElementSibling; e; e = e.nextElementSibling) out.push(e)
      return out.map((e) => { const c = e.cloneNode(true), de = e.querySelectorAll('canvas'), para = c.querySelectorAll('canvas')
        de.forEach((cv, i) => { const im = document.createElement('img'), r = cv.getBoundingClientRect(); im.src = cv.toDataURL('image/png'); im.className = cv.className
          im.setAttribute('style', `width:${r.width}px;height:${r.height}px;image-rendering:pixelated`); im.alt = ''; para[i].replaceWith(im) })
        return c.outerHTML }).join('\n')
    })
  }
  // um rascunho na aba Status (a barra presa com o Poder antes e depois)
  await pg.locator('[data-acao="montaria-aba"][data-id="status"]').click(); await sleep(200)
  await pg.locator('[data-acao="ponto-mais"][data-id="vel"][data-n="5"]').click(); await sleep(200)
  d.barraPontos = await pedaco('.barra-acao--pontos')

  if (nome === 'cel') {
    // o pasto sem cavalo e a folha do cavalo
    const arte = await pg.evaluate(async ([PASTOS]) => {
      const SP = window.Sprites, PA = window.Pasto, BRD = window.Breed, SV = window.Save, PEL = window.Genes
      const cam = window.__REGIOES.cerrado.camadas, reg = {}
      await Promise.all(['nuvens', 'horizonte', 'meio'].map((k) => new Promise((ok) => { const im = new Image(); im.onload = () => { reg[k] = im; ok() }; im.src = cam[k] })))
      const pastos = {}, chaos = {}
      for (const [W, H] of PASTOS) {
        const P = PA.assa({ W, H, g: 1, regiao: reg, cheio: false, mural: [false, false, false] })
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H
        const c = cv.getContext('2d'); c.imageSmoothingEnabled = false
        PA.cena(c, P, 0, { k: 1, parado: true })
        const L = PA.lugares({ W, H, k: 3, n: 1 }), l = L.lugares[0]
        pastos[W + 'x' + H] = { png: cv.toDataURL('image/png'), cx: l.cx, base: l.base, z: l.z, k: 3, mt: Math.round(H * 0.34) }
        chaos[W + 'x' + H] = SP.corDoChaoEm(P.fundo, l.cx - 16, l.cx + 16, l.base + 1, l.base + 3)
      }
      const st = window.__galope.state, cavalos = {}
      const FW = 116, FH = 100, CX = 52, BASE = 94, FPS = 8, DUR = 24
      for (const mt of st.mounts) {
        const h = JSON.parse(JSON.stringify(mt)), chave = h.uid
        const vis = { marcas: SV.marcasDe(h.marcas, h.templateId, chave), semente: BRD.hashChave(chave), joquei: null, raridade: h.rarity, reduzido: false,
          porte: BRD.porteDe(h.porte, h.templateId, chave), pelagem: PEL.receitaDe(h), vista: 'pasto' }
        const quadros = [], seq = [], vistos = new Map()
        for (let i = 0; i < FPS * DUR; i++) {
          const t = i / FPS, cv = document.createElement('canvas'); cv.width = FW; cv.height = FH
          const c = cv.getContext('2d'); c.imageSmoothingEnabled = false
          // pasta dos 9 aos 14 s: a cabeça desce (0,35 e 0,7), fica no chão e mastiga, e sobe (a agenda do Pasto.pose)
          let q = null
          if (t >= 9 && t < 14) { const a = t - 9, r = Math.min(a, 14 - t), u = r < 0.14 ? 0.35 : r < 0.28 ? 0.7 : 1; q = { u, m: u === 1 && Math.floor(a * 2.2) % 4 === 1 ? 1 : 0 } }
          const o = Object.assign({ palette: h.palette, element: h.element, idle: true, t: t + 3, scale: 1, jockey: false, silks: '#f2c230', chao: Object.values(chaos)[0], cena: 'estabulo', anima: 'cena', espelhado: false,
            quadro: { topo: -1e6, base: BASE, grade: 1, centro: CX } }, vis)
          o.troca = q ? (img, porte) => PA.pasta(img, porte, q.u, q.m) : null
          SP.drawHorse(c, CX - 20, BASE - 36, o)
          const d = c.getImageData(0, 0, FW, FH).data; let hsh = 0
          for (let j = 0; j < d.length; j += 1) hsh = (hsh * 31 + d[j]) | 0
          if (!vistos.has(hsh)) { vistos.set(hsh, quadros.length); quadros.push(cv) }
          seq.push(vistos.get(hsh))
        }
        const folha = document.createElement('canvas'); folha.width = FW * quadros.length; folha.height = FH
        const fc = folha.getContext('2d'); quadros.forEach((q, i) => fc.drawImage(q, i * FW, 0))
        cavalos[mt.uid] = { name: mt.name, element: mt.element, fw: FW, fh: FH, cx: CX, base: BASE, fps: FPS, n: quadros.length, seq, png: folha.toDataURL('image/png') }
      }
      return { pastos, chaos, cavalos }
    }, [PASTOS])
    const meta = { pastos: {}, cavalos: {} }
    for (const [k, v] of Object.entries(arte.pastos)) { await writeFile(join(OUT, `pasto-${k}.png`), Buffer.from(v.png.split(',')[1], 'base64')); delete v.png; meta.pastos[k] = Object.assign(v, { chao: arte.chaos[k] }) }
    for (const [k, v] of Object.entries(arte.cavalos)) { await writeFile(join(OUT, `cavalo-${k}.png`), Buffer.from(v.png.split(',')[1], 'base64')); delete v.png; meta.cavalos[k] = v }
    await writeFile(join(OUT, 'cavalos.json'), JSON.stringify(meta) + '\n')
    console.log(JSON.stringify({ pastos: meta.pastos, cavalos: Object.fromEntries(Object.entries(meta.cavalos).map(([k, v]) => [k, { n: v.n, seq: v.seq.length }])) }))
  }
  await ctx.close()
}
// as fontes do jogo à parte, para a casca da prévia (index.html) usar sem carregar o CSS inteiro
await writeFile(join(OUT, 'fontes.css'), '/* as duas fontes do jogo (tiradas do jogo.css pelo exportar-pecas.mjs) */\n' +
  ((await readFile(join(OUT, 'jogo.css'), 'utf8')).match(/@font-face\s*\{[\s\S]*?\}/g) || []).join('\n') + '\n')
await nav.close()
await writeFile(join(OUT, 'dom.json'), JSON.stringify(dom, null, 1) + '\n')
// o que a tela de mentira carrega (file:// não deixa ler JSON): as peças do celular, as medidas da grade e a arte
const arteMeta = JSON.parse(await readFile(join(OUT, 'cavalos.json'), 'utf8'))
await writeFile(join(OUT, 'pecas.js'), 'window.PECAS = ' + JSON.stringify({ dom: dom.cel, px: { cel: dom.cel.px, pc: dom.pc.px }, arte: arteMeta }) + ';\n')
for (const [n, d] of Object.entries(dom)) console.log(n, 'px', d.px, Object.entries(d).filter(([k, v]) => typeof v === 'string').map(([k, v]) => k + ':' + v.length).join(' '), Object.entries(d.corpo).map(([k, v]) => k + ':' + v.length).join(' '))
