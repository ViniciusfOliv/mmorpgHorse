// Confere a casca da prévia (index.html) em 360, 390 e 1280: rolagem horizontal, erros, a moldura com a proposta carregada
// e os três aparelhos. Saída: capturas/casca-*.png.   node conferir-casca.mjs
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url))
const TOOLS = process.env.GALOPE_TOOLS || resolve(AQUI, '../../../../../prototype/tools')
const { chromium } = createRequire(join(TOOLS, 'package.json'))('playwright')
// um servidor de arquivos só para a conferência (em file:// a moldura é de outra origem e não dá para olhar dentro)
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const TIPO = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', json: 'application/json' }
const srv = createServer(async (rq, rs) => { try { const p = decodeURIComponent(new URL(rq.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html'
  if (p.includes('..')) throw 0; rs.writeHead(200, { 'content-type': TIPO[p.split('.').pop()] || 'application/octet-stream' }); rs.end(await readFile(join(AQUI, p))) } catch (e) { rs.writeHead(404); rs.end() } })
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const BASE = 'http://127.0.0.1:' + srv.address().port + '/'
const nav = await chromium.launch(); let ruim = 0
for (const [nome, w, h, dsf] of [['cel', 360, 780, 2], ['cel390', 390, 844, 2], ['pc', 1280, 800, 1]]) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf })
  const pg = await ctx.newPage(); const erros = []
  pg.on('pageerror', (e) => erros.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
  await pg.goto(BASE + 'index.html'); await pg.waitForTimeout(600)
  for (const ap of ['cel', 'cel390', 'pc']) {
    await pg.click(`#g-ap [data-ap="${ap}"]`); await pg.waitForTimeout(500)
    for (const prop of ['a', 'b', 'c']) {
      await pg.click(`#g-prop [data-prop="${prop}"]`); await pg.waitForTimeout(400)
      const m = await pg.evaluate(() => {
        const f = document.getElementById('tela'), r = document.getElementById('m-prop').getBoundingClientRect(), d = f.contentDocument
        return { rolaX: document.documentElement.scrollWidth > innerWidth + 1, mold: Math.round(r.width) + 'x' + Math.round(r.height), palco: !!(d && d.querySelector('.pv-palco')), cav: d ? d.querySelectorAll('.pv-cavalo').length : 0, iw: f.contentWindow.innerWidth }
      })
      const ok = !m.rolaX && m.palco && m.cav > 0 && !erros.length; if (!ok) ruim++
      console.log(nome, 'aparelho', ap, 'proposta', prop, JSON.stringify(m), ok ? 'ok' : 'PROBLEMA ' + erros.splice(0).join(' / '))
    }
  }
  await pg.click('#g-ap [data-ap="cel"]'); await pg.click('#g-prop [data-prop="a"]'); await pg.waitForTimeout(500)
  await pg.screenshot({ path: join(AQUI, 'capturas', `casca-${nome}.png`) })
  await pg.screenshot({ path: join(AQUI, 'capturas', `casca-${nome}-inteira.png`), fullPage: true })
  await pg.click('#b-cheia'); await pg.waitForTimeout(500); await pg.screenshot({ path: join(AQUI, 'capturas', `casca-${nome}-cheia.png`) })
  await ctx.close()
}
await nav.close(); srv.close(); console.log(ruim ? ruim + ' com problema' : 'tudo ok')
