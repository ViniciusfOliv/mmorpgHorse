// Fotografa a tela de mentira (tela.html) de cada proposta em 360 × 780, 390 × 844 e 1280 × 800 e aponta o que estoura:
// rolagem horizontal, erro de script, alvo de toque menor que 40 px, texto cortado. Saída: capturas/previa-*.png.
//   node conferir.mjs [só: a,a-pontos,...]
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url))
const TOOLS = process.env.GALOPE_TOOLS || resolve(AQUI, '../../../../../prototype/tools')
const { chromium } = createRequire(join(TOOLS, 'package.json'))('playwright')
const CAP = join(AQUI, 'capturas'); await mkdir(CAP, { recursive: true })
const SO = (process.argv[2] || 'a,a-pontos,a-skills,a-pecas,a-dados,a-mais,b,b-skills,b-pecas,c,c-pontos').split(',')
const TAM = { cel: [360, 780, 2], cel390: [390, 844, 2], pc: [1280, 800, 1] }
const nav = await chromium.launch(); let ruim = 0
for (const [nome, [w, h, dsf]] of Object.entries(TAM)) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf })
  const pg = await ctx.newPage(); const erros = []
  pg.on('pageerror', (e) => erros.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
  for (const s of SO) {
    await pg.goto(pathToFileURL(join(AQUI, 'tela.html')).href + '#' + s); await pg.reload(); await pg.waitForSelector('.pv-palco'); await pg.waitForTimeout(350)
    await pg.screenshot({ path: join(CAP, `previa-${nome}-${s}.png`) })
    const m = await pg.evaluate(() => {
      const out = { rolaX: document.documentElement.scrollWidth > innerWidth + 1, alt: document.documentElement.scrollHeight, pequenos: [], fora: [] }
      document.querySelectorAll('#tela button').forEach((b) => { const r = b.getBoundingClientRect(); if (!r.width) return
        if (r.width < 40 || r.height < 40) out.pequenos.push((b.className || b.tagName).toString().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height))
        if (r.right > innerWidth + 1 || r.left < -1) out.fora.push((b.textContent || '').trim().slice(0, 20)) })
      return out
    })
    const prob = [m.rolaX ? 'rolagem horizontal' : '', m.fora.length ? 'fora da tela: ' + m.fora.join(' | ') : '', m.pequenos.length ? 'alvos < 40: ' + [...new Set(m.pequenos)].join(' | ') : ''].filter(Boolean)
    if (prob.length || erros.length) { ruim++; console.log(`${nome} #${s} (página ${m.alt}px):`, prob.join('; '), erros.splice(0).join(' / ')) }
    else console.log(`${nome} #${s}: ok (página ${m.alt}px)`)
  }
  await ctx.close()
}
await nav.close(); console.log(ruim ? ruim + ' com problema' : 'tudo ok')
