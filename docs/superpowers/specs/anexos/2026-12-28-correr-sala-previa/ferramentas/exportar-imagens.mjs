// Exporta do jogo (prototype/dist/preview.html) as imagens que a prévia usa: o mapa da pista, a cena da largada, o pódio e a
// foto de chegada dos três desfechos, e os ícones de clima, piso, pódio e liga. Só lê o jogo; grava em ../assets/.
//   node docs/superpowers/specs/anexos/2026-12-28-correr-sala-previa/ferramentas/exportar-imagens.mjs
// A mesma seed fixa e o mesmo save do capturar.mjs: corrida 1 = vitória, 2 = sem prêmio, 4 = 2º com prêmio.
import { createRequire } from 'node:module'
import { writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const PW = [process.env.PW, join(RAIZ, 'prototype/tools'), resolve(RAIZ, '../../../prototype/tools')].filter(Boolean).find((p) => existsSync(join(p, 'node_modules/playwright')))
const { chromium } = createRequire(join(PW, 'package.json'))('playwright')
const JOGO = pathToFileURL(join(RAIZ, 'prototype/dist/preview.html')).href
const OUT = resolve(AQUI, '../assets'); await mkdir(join(OUT, 'ic'), { recursive: true }); await mkdir(join(OUT, 'cena'), { recursive: true })
const SAVE = 'galope-elemental:v1', icones = {}, dados = { corridas: [] }
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
const pg = await ctx.newPage()
await pg.addInitScript({ content: 'window.__GALOPE_SEM_RELOGIO = true; try { let n = 0; crypto.getRandomValues = (a) => { for (let i = 0; i < a.length; i++) a[i] = Math.imul(++n, 2654435761); return a } } catch {}' })
await pg.goto(JOGO)
await pg.getByRole('radio', { name: /^Brasa,/ }).click()
await pg.getByRole('button', { name: 'Escolher Brasa', exact: true }).click()
await pg.waitForSelector('#t-rancho')
await pg.evaluate((k) => {
  const r = JSON.parse(localStorage.getItem(k)), G = window.GameData, m1 = r.mounts[0]
  const cav = (id, uid, nivel) => { const t = G.STARTERS.find((s) => s.id === id), c = JSON.parse(JSON.stringify(m1)); Object.assign(c, JSON.parse(JSON.stringify(t)), { uid, templateId: id, level: nivel, equip: {} }); delete c.id; delete c.marcas; return c }
  m1.level = 16
  r.mounts.push(cav('mare', 'm2', 12), cav('ipe', 'm3', 18)); r.nextUid = 4; r.stableSlots = 4
  r.gold = 5000; r.races = 23
  const TIPO = Object.values(G.TYPE_SKILLS).map((x) => x.id)
  r.mounts.forEach((m) => { m.alloc = window.RaceSim.botAlloc(m); m.skills = Object.keys(G.SKILLS).filter((id) => !TIPO.includes(id) && (G.SKILLS[id].element === 'geral' || G.SKILLS[id].element === m.element)).slice(0, 2) })
  r.rev = (r.rev || 0) + 1
  localStorage.setItem(k, JSON.stringify(r))
}, SAVE)
await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForSelector('#t-rancho, #t-estabulo'); await pg.waitForTimeout(700)
// os ícones da tela de agora: classe icone--<nome> → o arquivo
const colhe = async () => Object.assign(icones, await pg.evaluate(async () => {
  const o = {}
  for (const im of document.querySelectorAll('img.icone')) {
    const nome = [...im.classList].map((c) => c.match(/^icone--(?!n\d+$|32$)(.+)$/)).filter(Boolean).map((m) => m[1])[0]
    if (!nome || o[nome]) continue
    const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext('2d').drawImage(im, 0, 0)
    o[nome] = cv.toDataURL('image/png')
  }
  return o
}))
const texto = (sel) => pg.locator(sel).allInnerTexts()
await pg.locator('.app-abas [data-acao="aba"][data-id="correr"]').click(); await pg.waitForSelector('#t-correr'); await colhe()
await pg.locator('#tela [data-acao="tier"][data-id="100"]').click()
await pg.getByRole('button', { name: 'Procurar corrida' }).click(); await pg.waitForSelector('#t-largada')
for (let i = 1; i <= 4; i++) {
  await pg.waitForTimeout(400); await colhe()
  const sala = { pista: (await texto('#t-largada'))[0], resumo: await texto('.sala-resumo-linha'), tracado: (await texto('.chips .chip b'))[0],
    corredores: await pg.locator('.programa li').evaluateAll((ls) => ls.map((li) => ({ voce: li.classList.contains('voce'), raia: li.querySelector('.raia').textContent, cor: getComputedStyle(li.querySelector('.raia')).backgroundColor, texto: li.innerText.replace(/\s+/g, ' ').trim() }))) }
  for (const d of await pg.locator('#tela details.dobra').all()) await d.locator('summary').click()
  sala.dicas = await texto('.dicas li'); sala.pote = await texto('.pote dt, .pote dd')
  if ([1, 2, 4].includes(i)) await pg.locator('canvas.perfil').screenshot({ path: join(OUT, 'cena', `mapa-${i}.png`) })
  await pg.getByRole('button', { name: /^Largar/ }).click(); await pg.waitForSelector('#pista')
  if ([1, 2, 4].includes(i)) { await pg.waitForTimeout(250); await pg.locator('#pista').screenshot({ path: join(OUT, 'cena', `largada-${i}.png`) }) }
  await pg.getByRole('button', { name: /Pular|Ver resultado/ }).click(); await pg.waitForSelector('#t-resultado'); await pg.waitForTimeout(400); await colhe()
  const res = { manchete: (await texto('.manchete'))[0], balanco: await texto('.balanco > div'), comoFoi: await texto('.como-foi p'), xp: (await texto('.resultado-xp'))[0].replace(/\s+/g, ' '),
    podio: await texto('.podio-nomes > div'), tabela: await pg.locator('.tabela tbody tr').evaluateAll((ts) => ts.map((tr) => [...tr.children].map((td) => td.innerText.replace(/\s+/g, ' ').trim()))),
    raias: await pg.locator('.tabela tbody tr .raia').evaluateAll((rs) => rs.map((r) => [r.textContent, getComputedStyle(r).backgroundColor])) }
  if ([1, 2, 4].includes(i)) {
    for (const aba of ['podio', 'foto']) {
      await pg.locator(`#tela [data-acao="podio-aba"][data-id="${aba}"]`).click(); await pg.waitForTimeout(400)
      res.fotoLegenda = await texto('.foto-legenda span')
      await pg.locator(aba === 'podio' ? 'canvas[data-podio]' : 'canvas[data-foto]').screenshot({ path: join(OUT, 'cena', `${aba}-${i}.png`) })
    }
    await pg.locator('#tela [data-acao="resultado-aba"][data-id="momentos"]').click(); await pg.waitForTimeout(200)
    res.momentos = await texto('.feed li')
  }
  dados.corridas.push({ n: i, sala, res })
  if (i < 4) { await pg.getByRole('button', { name: 'Correr de novo' }).click(); await pg.waitForSelector('#t-largada') }
}
for (const [nome, url] of Object.entries(icones)) await writeFile(join(OUT, 'ic', nome + '.png'), Buffer.from(url.split(',')[1], 'base64'))
await writeFile(join(OUT, 'lido-do-jogo.json'), JSON.stringify(dados, null, 1))
await b.close()
console.log(Object.keys(icones).length + ' ícones: ' + Object.keys(icones).join(', '))
