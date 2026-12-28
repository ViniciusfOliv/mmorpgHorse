// Confere e fotografa a prévia: cada proposta, passo, corrida de exemplo e aparelho; e as gavetas da B e da C.
//   FOTOS=<pasta de saída, fora do repositório> node docs/superpowers/specs/anexos/2026-12-28-correr-sala-previa/ferramentas/conferir.mjs
// Sem FOTOS só confere. Acusa: erro de script, imagem quebrada, coisa para fora do aparelho, botão com menos de 44 px.
// As medidas (palavras, botões, rolagem) saem em medidas-previa.json, na pasta das fotos.
import { createRequire } from 'node:module'
import { writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const PW = [process.env.PW, join(RAIZ, 'prototype/tools'), resolve(RAIZ, '../../../prototype/tools')].filter(Boolean).find((p) => existsSync(join(p, 'node_modules/playwright')))
const { chromium } = createRequire(join(PW, 'package.json'))('playwright')
const URL0 = pathToFileURL(resolve(AQUI, '../index.html')).href
const FOTOS = process.env.FOTOS ? resolve(process.env.FOTOS) : null; if (FOTOS) await mkdir(FOTOS, { recursive: true })
const problemas = [], medidas = {}
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 })
const pg = await ctx.newPage()
pg.on('pageerror', (e) => problemas.push('erro de script: ' + e.message))
pg.on('console', (m) => { if (m.type() === 'error') problemas.push('console: ' + m.text()) })
async function ve(nome, q) {
  await pg.goto(URL0 + '?' + new URLSearchParams(q)); await pg.waitForSelector('.ap'); await pg.waitForTimeout(150)
  const r = await pg.evaluate(() => {
    const ap = document.querySelector('.ap'), A = ap.getBoundingClientRect(), p = [], col = ap.closest('.coluna')
    for (const im of ap.querySelectorAll('img')) if (!im.complete || !im.naturalWidth) p.push('imagem quebrada: ' + im.getAttribute('src'))
    for (const e of ap.querySelectorAll('.g-topo *, .barra *, .gaveta > *, .meio > *, .ladrilho, .corredor, .raia-carta, .pilula')) {
      const r = e.getBoundingClientRect(); if (!r.width) continue
      if (r.left < A.left - 1 || r.right > A.right + 1) p.push('para fora do aparelho: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"')
    }
    for (const e of ap.querySelectorAll('button, summary')) { const r = e.getBoundingClientRect(); if (r.width && !e.closest('p') && !e.closest('.cena-carimbo') && (r.height < 43.5 || r.width < 43.5)) p.push('botão pequeno (' + Math.round(r.width) + '×' + Math.round(r.height) + '): "' + e.textContent.trim().slice(0, 30) + '"') }
    for (const e of ap.querySelectorAll('b, small, span, p')) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'visible' && getComputedStyle(e).display !== 'inline') p.push('texto estourado: "' + e.textContent.trim().slice(0, 30) + '"')
    return { p, palavras: +col.dataset.palavras, botoes: +col.dataset.botoes, rola: +col.dataset.rola }
  })
  r.p.forEach((x) => problemas.push(nome + ': ' + x)); medidas[nome] = { palavras: r.palavras, botoes: r.botoes, rola: r.rola }
  if (FOTOS) await pg.locator('.ap').screenshot({ path: join(FOTOS, nome + '.png') })
}
for (const tam of ['c640', 'c780', 'pc']) for (const prop of ['a', 'b', 'c']) {
  const t = tam === 'pc' ? 'pc' : tam === 'c640' ? '360x640' : '360x780'
  await ve(`previa-${prop}-1-correr-${t}`, { prop, tam, passo: 'correr' })
  if (tam === 'c640') await ve(`previa-${prop}-1-correr-novato-${t}`, { prop, tam, passo: 'correr', novato: 1 })
  for (const cen of ['vitoria', 'premio', 'sem']) await ve(`previa-${prop}-2-sala-${cen}-${t}`, { prop, tam, passo: 'sala', cen })
  for (const cen of ['vitoria', 'premio', 'sem', 'nivel']) await ve(`previa-${prop}-4-resultado-${cen}-${t}`, { prop, tam, passo: 'resultado', cen })
  if (prop !== 'a' && tam !== 'c640') {
    for (const g of ['clima', 'pista', 'pote', 'trocar', 'rival-1']) await ve(`previa-${prop}-3-gaveta-${g}-${t}`, { prop, tam, passo: 'sala', cen: 'premio', gaveta: g })
    await ve(`previa-${prop}-5-gaveta-detalhes-${t}`, { prop, tam, passo: 'resultado', cen: 'sem', gaveta: 'detalhes' })
  }
}
// as quatro colunas lado a lado, para o estudo
if (FOTOS) for (const [passo, cen] of [['correr', 'vitoria'], ['sala', 'vitoria'], ['resultado', 'vitoria'], ['resultado', 'sem']]) {
  await pg.setViewportSize({ width: 1600, height: 1100 })
  await pg.goto(URL0 + '?' + new URLSearchParams({ prop: 'lado', tam: 'c780', passo, cen })); await pg.waitForTimeout(200)
  await pg.locator('#palanque').screenshot({ path: join(FOTOS, `previa-lado-a-lado-${passo}-${cen}.png`) })
}
await b.close()
if (FOTOS) await writeFile(join(FOTOS, 'medidas-previa.json'), JSON.stringify(medidas, null, 1))
console.log(Object.keys(medidas).length + ' telas conferidas' + (FOTOS ? ', fotos em ' + FOTOS : ''))
console.log(problemas.length ? 'PROBLEMAS (' + problemas.length + '):\n' + [...new Set(problemas)].join('\n') : 'prévia sem problema')
