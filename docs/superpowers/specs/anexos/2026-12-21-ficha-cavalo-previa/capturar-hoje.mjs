// Fotografa a ficha do cavalo de HOJE (prototype/dist/preview.html) em 360 × 780, 390 × 844 e 1280 × 800 e conta os
// controles de cada aba. Nada em prototype/src nem em prototype/dist muda.
//   node capturar-hoje.mjs      GALOPE_TOOLS=<pasta com node_modules/playwright> (padrão: prototype/tools)
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const TOOLS = process.env.GALOPE_TOOLS || resolve(AQUI, '../../../../../prototype/tools')
const { chromium } = createRequire(join(TOOLS, 'package.json'))('playwright')
const DIST = resolve(TOOLS, '../dist')
const CAP = join(AQUI, 'capturas')
await mkdir(CAP, { recursive: true })
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' }
const srv = createServer(async (req, res) => {
  try {
    const arq = resolve(DIST, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (!arq.startsWith(DIST + sep)) { res.writeHead(403); return res.end() }
    res.writeHead(200, { 'content-type': TIPOS[extname(arq)] || 'application/octet-stream' }); res.end(await readFile(arq))
  } catch { res.writeHead(404); res.end() }
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${srv.address().port}/preview.html`
const SAVE = 'galope-elemental:v1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TAM = { cel: { width: 360, height: 780, dsf: 2 }, cel390: { width: 390, height: 844, dsf: 2 }, pc: { width: 1280, height: 800, dsf: 1 } }
const medidas = {}
const nav = await chromium.launch()
for (const [nome, t] of Object.entries(TAM)) {
  const ctx = await nav.newContext({ viewport: { width: t.width, height: t.height }, deviceScaleFactor: t.dsf, reducedMotion: 'reduce' })
  const pg = await ctx.newPage()
  await pg.goto(BASE)
  if (t.width >= 900) await pg.getByRole('button', { name: 'Escolher Brasa', exact: true }).click()
  else { await pg.getByRole('radio', { name: /^Brasa,/ }).click(); await pg.getByRole('button', { name: 'Escolher Brasa', exact: true }).click() }
  await pg.waitForSelector('#t-rancho, #t-estabulo')
  const raw = await pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE)
  const m = raw.mounts[0]
  m.level = 14; m.skills = ['arranque']; raw.gold = 4200
  Object.assign(raw.mochila, { torrao: 2, estrela: 1, manual: 1, cupom: 1, pergaminho: 6 })
  const f = JSON.parse(JSON.stringify(m)); f.uid = 'm2'; f.name = 'Maré'; f.element = 'agua'; f.sex = 'f'; f.level = 6; f.skills = []; f.equip = {}
  f.parents = { f: { uid: 'm1', name: 'Brasa' }, m: { uid: null, name: 'Serena' } }
  raw.mounts.push(f); raw.nextUid = 3; raw.stableSlots = Math.max(raw.stableSlots, 3)
  await pg.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [SAVE, raw])
  await pg.reload({ waitUntil: 'domcontentloaded' })
  await pg.waitForSelector('#t-rancho, #t-estabulo')
  if (!(await pg.locator('#t-estabulo').count())) await pg.locator('[data-acao="aba"][data-id="estabulo"]').click()
  await pg.waitForSelector('#t-estabulo'); await sleep(900)
  await pg.screenshot({ path: join(CAP, `hoje-${nome}-estabulo.png`) })
  const ver = pg.locator('#tela [data-vit-info] [data-acao="montaria"][data-id="m1"]')
  if (!(await ver.count())) await pg.locator('#tela .pasto-cavalo[data-id="m1"]').click()
  await ver.click(); await pg.waitForSelector('#t-montaria'); await sleep(600)
  medidas[nome] = {}
  const abas = await pg.evaluate(() => Array.from(document.querySelectorAll('[data-acao="montaria-aba"]')).map((b) => b.getAttribute('data-id')))
  for (const aba of abas) {
    await pg.locator(`[data-acao="montaria-aba"][data-id="${aba}"]`).click(); await sleep(350)
    await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(150)
    await pg.screenshot({ path: join(CAP, `hoje-${nome}-${aba}.png`) })
    // a página inteira sem a barra de abas presa (na captura de página inteira ela cai no meio da imagem)
    const semBarra = await pg.addStyleTag({ content: '.app-abas{display:none!important}' })
    await pg.screenshot({ path: join(CAP, `hoje-${nome}-${aba}-inteira.png`), fullPage: true })
    await semBarra.evaluate((e) => e.remove())
    medidas[nome][aba] = await pg.evaluate(() => {
      const tela = document.querySelector('#tela'), vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
      const ctr = Array.from(tela.querySelectorAll('button, a[href], input, select, [role="button"]')).filter(vis)
      const sub = document.querySelector('.subabas').getBoundingClientRect(), cab = document.querySelector('.montaria-cabeca').getBoundingClientRect()
      const prim = ctr.filter((b) => b.getBoundingClientRect().top < innerHeight)
      return { controles: ctr.length, mais: tela.querySelectorAll('[data-acao="ponto-mais"]').length, ajudas: tela.querySelectorAll('.ajuda, [data-acao="ajuda"]').length,
        naPrimeiraTela: prim.length, alturaPagina: document.documentElement.scrollHeight, janela: innerHeight,
        cabecaAltura: Math.round(cab.height), subabasTopo: Math.round(sub.top + scrollY), larguraTela: Math.round(tela.getBoundingClientRect().width), larguraJanela: innerWidth }
    })
  }
  await ctx.close()
}
await nav.close(); srv.close()
await writeFile(join(AQUI, 'medidas-hoje.json'), JSON.stringify(medidas, null, 1) + '\n')
console.log(JSON.stringify(medidas, null, 1))
