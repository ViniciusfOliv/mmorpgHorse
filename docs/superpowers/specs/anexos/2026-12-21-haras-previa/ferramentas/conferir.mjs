// Confere a prévia: abre index.html em 360, 390 e 1280, percorre os passos de cada proposta e fotografa.
//   node docs/superpowers/specs/anexos/2026-12-21-haras-previa/ferramentas/conferir.mjs [pasta-de-saida]
// Falha (código 1) se a página der erro de script, se alguma imagem não carregar ou se algo vazar para fora do aparelho.
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const SAIDA = resolve(process.argv[2] || join(AQUI, '../capturas'))
await mkdir(SAIDA, { recursive: true })
const URL0 = pathToFileURL(resolve(AQUI, '../index.html')).href
const b = await chromium.launch(), falhas = []
const SO = (process.env.SO || '').split(',').filter(Boolean)

async function pagina(larg, alt, hash) {
  const pg = await b.newPage({ viewport: { width: larg, height: alt }, deviceScaleFactor: larg < 500 ? 2 : 1 })
  pg.on('pageerror', (e) => falhas.push(`${hash}@${larg}: erro de script: ${e.message}`))
  pg.on('requestfailed', (r) => falhas.push(`${hash}@${larg}: não carregou ${r.url().split('/').slice(-2).join('/')}`))
  await pg.goto(URL0 + '#' + hash)
  await pg.waitForSelector('.ap')
  return pg
}
// nada dentro do aparelho pode passar da borda dele (fora o que rola dentro de uma lista) nem ficar cortado embaixo
async function vaza(pg, nome) {
  const r = await pg.evaluate(() => {
    const out = []
    document.querySelectorAll('.ap').forEach((ap) => {
      const A = ap.getBoundingClientRect(), k = A.width / ap.offsetWidth
      const tela = ap.querySelector('.g-tela'); if (tela.classList.contains('hoje')) return
      const T = tela.getBoundingClientRect()
      tela.querySelectorAll('button, .placa, .tabua, .acao, .passos, .trilho, .linha, .ficha, .legenda span, h2, h3, p').forEach((e) => {
        if (e.closest('.rol') && !e.closest('.acao')) return
        const R = e.getBoundingClientRect(); if (!R.width) return
        if (R.left < T.left - 1 || R.right > T.right + 1 || R.bottom > T.bottom + 1 || R.top < T.top - 1) out.push((e.className || e.tagName) + ' "' + (e.textContent || '').trim().slice(0, 30) + '" ' + [R.left - T.left, R.top - T.top, R.right - T.left, R.bottom - T.top].map((v) => Math.round(v / k)).join(',') + ' em ' + Math.round(T.width / k) + 'x' + Math.round(T.height / k))
      })
      ap.querySelectorAll('.trilho, .seus, .passos, .filtro').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) out.push('faixa cortada: ' + e.className + ' ' + e.scrollWidth + ' > ' + e.clientWidth) })
      ap.querySelectorAll('img').forEach((im) => { if (!im.complete || !im.naturalWidth) out.push('imagem quebrada ' + im.getAttribute('src')) })
    })
    return out
  })
  r.forEach((x) => falhas.push(nome + ': fora do aparelho: ' + x))
}
const foto = async (pg, nome) => { await pg.waitForTimeout(250); await vaza(pg, nome); await pg.locator('.ap').first().screenshot({ path: join(SAIDA, nome + '.png') }) }
const ap = (pg) => pg.locator('.ap').first()
const quer = (n) => !SO.length || SO.some((s) => n.startsWith(s))

for (const [rot, larg, alt, suf] of [['360', 360, 780, ''], ['390', 390, 844, ''], ['1280', 1280, 800, '-pc']]) {
  const pc = !!suf
  if (quer('a')) {
    const pg = await pagina(larg, alt, 'a' + suf)
    await foto(pg, `a-1-vazio-${rot}`)
    if (!pc) { await ap(pg).locator('[data-a="gav"][data-id="parc"]').first().click({ force: true }); await foto(pg, `a-2-gaveta-${rot}`) }
    await ap(pg).locator('.linha[data-a="parc"][data-id="w-garoa"]').click(); await foto(pg, `a-3-par-${rot}`)
    await ap(pg).locator('[data-a="gav"][data-id="det"]').click(); await foto(pg, `a-4-detalhes-${rot}`)
    await ap(pg).locator('[data-a="det-aba"][data-id="heranca"]').click(); await foto(pg, `a-4b-heranca-${rot}`)
    await ap(pg).locator('[data-a="det-aba"][data-id="aparencia"]').click(); await foto(pg, `a-4c-aparencia-${rot}`)
    if (!pc) await ap(pg).locator('.btn-x[data-a="fecha"]').click()
    await ap(pg).locator('[data-a="cruzar"]').click(); await pg.waitForTimeout(2300); await foto(pg, `a-5-nasceu-${rot}`)
    await ap(pg).locator('[data-a="denovo"]').click()
    await ap(pg).locator('.seg [data-a="modo-troca"]').click()
    if (!pc) await ap(pg).locator('[data-a="gav"][data-id="parc"]').first().click({ force: true })
    await ap(pg).locator('.linha[data-a="parc"]').first().click()
    await ap(pg).locator('[data-a="troca"]').click(); await foto(pg, `a-6-troca-confirma-${rot}`)
    await ap(pg).locator('[data-a="troca-sim"]').click(); await pg.waitForTimeout(2300); await foto(pg, `a-7-troca-nasceu-${rot}`)
    for (const sit of ['cheio', 'pobre', 'pareo']) {
      await pg.locator(`[data-ch="sit"][data-v="${sit}"]`).click()
      if (sit === 'pobre') { if (!pc) await ap(pg).locator('[data-a="gav"][data-id="parc"]').first().click({ force: true }); await ap(pg).locator('.linha[data-a="parc"][data-id="w-garoa"]').click() }
      await foto(pg, `a-8-${sit}-${rot}`)
    }
    await pg.locator('[data-ch="sit"][data-v="normal"]').click(); await pg.locator('[data-ch="cartao"][data-v="papel"]').click()
    if (!pc) await ap(pg).locator('[data-a="gav"][data-id="parc"]').first().click({ force: true })
    await ap(pg).locator('.linha[data-a="parc"][data-id="w-fogareu"]').click(); await foto(pg, `a-9-papel-caro-${rot}`)
    await pg.close()
  }
  if (quer('b')) {
    const pg = await pagina(larg, alt, 'b' + suf)
    await foto(pg, `b-1-passo1-${rot}`)
    if (!pc) await ap(pg).locator('[data-a="passo"][data-id="2"]').last().click()
    await foto(pg, `b-2-passo2-${rot}`)
    await ap(pg).locator('.linha[data-a="parc"][data-id="w-garoa"]').click()
    if (!pc) await ap(pg).locator('.acao [data-a="passo"][data-id="3"]').click()
    await foto(pg, `b-3-passo3-${rot}`)
    await ap(pg).locator('[data-a="mais"]').click(); await foto(pg, `b-3b-mais-${rot}`)
    await ap(pg).locator('[data-a="cruzar"]').click(); await pg.waitForTimeout(2300); await foto(pg, `b-4-nasceu-${rot}`)
    await pg.locator('[data-ch="sit"][data-v="cheio"]').click(); await foto(pg, `b-5-cheio-${rot}`)
    await pg.close()
  }
  if (quer('c')) {
    const pg = await pagina(larg, alt, 'c' + suf)
    await foto(pg, `c-1-lista-${rot}`)
    await ap(pg).locator('.linha[data-a="parc"][data-id="w-garoa"]').click(); await foto(pg, `c-2-aberta-${rot}`)
    await ap(pg).locator('[data-a="ord"]').click(); await foto(pg, `c-2b-ordem-chance-${rot}`)
    await ap(pg).locator('[data-a="gav"][data-id="det"]').click(); await foto(pg, `c-3-detalhes-${rot}`)
    await ap(pg).locator(pc ? '[data-a="gav"][data-id="parc"]' : '.btn-x[data-a="fecha"]').click()
    await ap(pg).locator('[data-a="cruzar"]').click(); await pg.waitForTimeout(2300); await foto(pg, `c-4-nasceu-${rot}`)
    await ap(pg).locator('[data-a="denovo"]').click()
    await ap(pg).locator('[data-a="filtro"][data-id="troca"]').click(); await ap(pg).locator('.linha[data-a="parc"]').first().click(); await foto(pg, `c-5-troca-${rot}`)
    await pg.locator('[data-ch="sit"][data-v="cheio"]').click(); await foto(pg, `c-6-cheio-${rot}`)
    await pg.close()
  }
  if (quer('hoje')) { const pg = await pagina(larg, alt, 'hoje' + suf); await foto(pg, `hoje-${rot}`); await pg.close() }
  if (quer('lado')) { const pg = await pagina(larg, alt, 'lado'); await pg.waitForTimeout(300); await vaza(pg, 'lado-' + rot); await pg.screenshot({ path: join(SAIDA, `pagina-lado-${rot}.png`), fullPage: true }); await pg.close() }
  if (quer('pagina')) { const pg = await pagina(larg, alt, 'a' + suf); await pg.waitForTimeout(300); const m = await pg.evaluate(() => ({ rolagemLateral: document.documentElement.scrollWidth - innerWidth })); if (m.rolagemLateral > 0) falhas.push(`pagina@${larg}: rolagem lateral de ${m.rolagemLateral}px`); await pg.screenshot({ path: join(SAIDA, `pagina-${rot}.png`), fullPage: true }); await pg.close() }
}
await b.close()
console.log(falhas.length ? 'FALHAS (' + falhas.length + '):\n' + [...new Set(falhas)].join('\n') : 'ok: sem erro de script, sem imagem quebrada, nada fora do aparelho')
process.exit(falhas.length ? 1 : 0)
