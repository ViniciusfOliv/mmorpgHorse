// Capturas do Haras de hoje (estado atual), para o estudo do refino (2026-12-21). Só lê o jogo: nada em prototype/ muda.
//   node docs/superpowers/specs/anexos/2026-12-21-haras-previa/ferramentas/capturar.mjs
// Abre prototype/dist/preview.html, monta um estábulo de 3 cavalos cruzando de verdade e fotografa cada estado da tela.
import { createRequire } from 'node:module'
import { writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const JOGO = pathToFileURL(join(RAIZ, 'prototype/dist/preview.html')).href
const CAP = resolve(AQUI, '../capturas')
const b = await chromium.launch()
const medidas = {}

async function abre(vp) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  const pg = await ctx.newPage()
  pg.on('pageerror', (e) => console.log('ERRO na página: ' + e.message))
  await pg.goto(JOGO)
  await pg.getByRole('radio', { name: /^Brasa,/ }).click()
  await pg.getByRole('button', { name: 'Escolher Brasa', exact: true }).click()
  await pg.waitForSelector('#t-rancho')
  await pg.evaluate(() => { const s = window.__galope.state; s.gold = 20000; s.stableSlots = 3; s.mounts[0].level = 12 })
  return pg
}
const haras = async (pg) => {
  await pg.locator('[data-acao="aba"][data-id="rancho"]').click(); await pg.waitForSelector('#t-rancho')
  await pg.locator('#tela [data-acao="rancho-predio"][data-id="haras"]').click(); await pg.waitForSelector('#t-haras')
}
const foto = async (pg, nome, inteira) => {
  await pg.waitForTimeout(350)
  const m = await pg.evaluate(() => ({ alturaPagina: document.documentElement.scrollHeight, alturaJanela: innerHeight, largura: innerWidth }))
  medidas[nome] = Object.assign(m, { telas: +(m.alturaPagina / m.alturaJanela).toFixed(2) })
  await pg.screenshot({ path: join(CAP, nome + '.png'), fullPage: !!inteira })
}

for (const [rot, vp] of [['cel', { width: 360, height: 780 }], ['pc', { width: 1280, height: 800 }]]) {
  const pg = await abre(vp)
  await haras(pg)
  await foto(pg, `atual-1-sem-parceiro-${rot}`, true)
  await pg.locator('[data-acao="haras-partner"][data-kind="rent"][data-id="w-garoa"]').click()
  await foto(pg, `atual-2-par-escolhido-${rot}`, true)
  await foto(pg, `atual-2-par-escolhido-${rot}-1a-tela`, false)
  await pg.locator('[data-acao="cruzar"]').click()
  await pg.waitForSelector('#t-nasceu')
  await foto(pg, `atual-3-nasceu-${rot}`, true)
  await pg.locator('[data-acao="haras-denovo"]').click()
  await pg.locator('[data-acao="haras-partner"][data-kind="rent"][data-id="w-faisca"]').click()
  await pg.locator('[data-acao="cruzar"]').click()
  await pg.waitForSelector('#t-nasceu')
  await pg.locator('[data-acao="haras-denovo"]').click()
  // estábulo cheio (3 de 3): o aviso só aparece no fim da página
  await pg.locator('[data-acao="haras-partner"]').first().click().catch(() => {})
  await foto(pg, `atual-4-estabulo-cheio-${rot}`, true)
  await pg.locator('[data-acao="haras-mode"][data-id="troca"]').click()
  await pg.locator('[data-acao="haras-partner"]').first().click().catch(() => {})
  await foto(pg, `atual-5-troca-${rot}`, true)
  const st = await pg.evaluate(() => JSON.stringify(window.__galope.state.mounts.map((m) => ({ uid: m.uid, name: m.name, sex: m.sex, rarity: m.rarity, grau: m.grau, element: m.element, level: m.level, breedLeft: m.breedLeft }))))
  if (rot === 'cel') medidas.estabulo = JSON.parse(st)
  await pg.context().close()
}
await writeFile(join(CAP, 'medidas-atual.json'), JSON.stringify(medidas, null, 1))
console.log(JSON.stringify(medidas, null, 1))
await b.close()
