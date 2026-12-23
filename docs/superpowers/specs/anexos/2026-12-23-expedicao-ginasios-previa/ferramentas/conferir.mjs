// Confere a prévia: percorre cada proposta e fotografa. Falha se der erro de script, imagem quebrada ou peça fora do aparelho.
//   LARG=360|390|1280 PROP=a,b,c,extra node ferramentas/conferir.mjs <pasta-de-saida>
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const SAIDA = resolve(process.argv[2] || join(AQUI, '../capturas/conferencia')); await mkdir(SAIDA, { recursive: true })
const URL0 = pathToFileURL(resolve(process.env.PAGINA || join(AQUI, '../index.html'))).href, falhas = [], b = await chromium.launch(); let n = 0
const LARGS = (process.env.LARG || '360,390,1280').split(',').map(Number), PROPS = (process.env.PROP || 'a,b,c,extra').split(',')
async function pagina(larg, hash) {
  const pg = await b.newPage({ viewport: { width: larg, height: larg > 500 ? 800 : 780 }, deviceScaleFactor: larg > 500 ? 1 : 2, reducedMotion: 'reduce' })
  pg.setDefaultTimeout(4000)
  pg.on('pageerror', (e) => falhas.push(`${hash}@${larg}: erro de script: ${e.message}`)); pg.on('console', (m) => { if (m.type() === 'error') falhas.push(`${hash}@${larg}: console: ${m.text()}`) })
  pg.on('requestfailed', (r) => falhas.push(`${hash}@${larg}: não carregou ${r.url().split('/').slice(-2).join('/')}`))
  await pg.goto(URL0 + '#' + hash); await pg.waitForSelector('.ap')
  const lat = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (lat > 0) falhas.push(`${hash}@${larg}: rolagem lateral de ${lat}px`)
  return pg
}
async function foto(pg, nome) {
  await pg.waitForTimeout(90)
  const r = await pg.evaluate(() => {
    const out = [], ap = document.querySelector('.ap'), k = ap.getBoundingClientRect().width / ap.offsetWidth, T = ap.querySelector('.g-tela').getBoundingClientRect(), alvoMin = []
    ap.querySelectorAll('.g-tela button, .g-tela h2, .g-tela h3, .g-tela p, .g-tela .chip, .g-tela .it, .g-tela .g-linha, .g-tela .placar').forEach((e) => {
      const R = e.getBoundingClientRect(); if (!R.width) return
      const rola = e.closest('.rol, .ganhos, .estrada, .timeb'), mapa = e.closest('.mapa') && e.classList.contains('alvo')
      if (R.left < T.left - 1 || R.right > T.right + 1) out.push('vaza dos lados: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"')
      if (!rola && !mapa && (R.top < T.top - 1 || R.bottom > T.bottom + 1)) out.push('vaza em altura: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"')
      if (e.tagName === 'BUTTON' && !e.classList.contains('fundo-gav') && Math.min(R.width, R.height) / k < 43.5) alvoMin.push(e.className + ' "' + e.textContent.trim().slice(0, 20) + '" ' + Math.round(R.width / k) + 'x' + Math.round(R.height / k))
      if (!e.classList.contains('lad') && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push('texto cortado: ' + e.className + ' "' + e.textContent.trim().slice(0, 40) + '"')
    })
    ap.querySelectorAll('.lado, .corpo').forEach((e) => { if (e.scrollHeight > e.clientHeight + 2) out.push('coluna estoura: ' + e.className + ' ' + e.scrollHeight + '>' + e.clientHeight) })
    ap.querySelectorAll('.rol, .ganhos, .timeb').forEach((e) => { if (e.clientHeight < 90 * 1) out.push('lista espremida: ' + e.className + ' ' + e.clientHeight) })
    ap.querySelectorAll('img').forEach((im) => { if (im.complete && !im.naturalWidth) out.push('imagem quebrada ' + im.getAttribute('src')) })
    return out.concat(alvoMin.map((x) => 'alvo pequeno: ' + x))
  })
  r.forEach((x) => falhas.push(nome + ': ' + x)); n++
  await pg.locator('.ap').first().screenshot({ path: join(SAIDA, nome + '.png') })
}
const T = (pg, sel) => pg.locator('.ap ' + sel).first().click()
async function luta(pg, base) {
  await T(pg, '[data-a="desafiar"]'); await foto(pg, base + '-5-duelo')
  await T(pg, '[data-a="largar"]'); await pg.waitForTimeout(1200); await foto(pg, base + '-6-depois')
  if (await pg.locator('.ap [data-a="pular"]').count()) await T(pg, '[data-a="pular"]')
  if (await pg.locator('.ap [data-a="ins-ok"]').count()) { await foto(pg, base + '-7-insignia'); await T(pg, '[data-a="ins-ok"]') }
  await foto(pg, base + '-8-fim')
}
for (const larg of LARGS) {
  const pc = larg > 500 ? '-pc' : ''
  for (const p of PROPS.filter((x) => x !== 'extra')) for (const sit of ['comeco', 'lider', 'meio', 'tudo', 'pobre', 'sala']) {
    const base = `${p}-${sit}-${larg}`, pg = await pagina(larg, p + '-' + sit + pc); await foto(pg, base + '-1-aba')
    if (p === 'a') { await T(pg, '.alvo.aqui'); await foto(pg, base + '-2-trilha'); if (sit !== 'comeco') { await pg.locator('.ap .alvo--par').nth(1).click({ force: true }); await foto(pg, base + '-2b-parada'); await T(pg, '[data-a="vai"][data-id="ilha"]') } else await T(pg, '[data-a="vai"][data-id="ilha"]') }
    if (p !== 'b') { await T(pg, p === 'a' ? '[data-a="prox"]' : '[data-a="preparar"]'); await foto(pg, base + '-3-preparo') }
    else if (sit === 'meio') { await T(pg, '[data-a="gym"][data-id="fogo"]'); await foto(pg, base + '-2-fechado'); await T(pg, '[data-a="gav"][data-id="mapa"]'); await foto(pg, base + '-2b-mapa'); await pg.locator('.ap .gaveta .alvo').nth(1).click() }
    if (sit !== 'pobre' && sit !== 'sala') { await luta(pg, base); if (sit !== 'tudo') await T(pg, '[data-a="vai"]'); else await T(pg, '[data-a="vai"][data-id="ilha"]'); await foto(pg, base + '-9-volta') }
    await pg.close()
  }
  if (PROPS.includes('extra')) {
    for (const [p, s] of [['a', 'meio'], ['a', 'comeco'], ['a', 'tudo'], ['b', 'lider']]) { const pg = await pagina(larg, `${p}-${s}-derrota${pc}`); if (p === 'a') await T(pg, '[data-a="prox"]'); await T(pg, '[data-a="desafiar"]'); await T(pg, '[data-a="pular"]'); await foto(pg, `derrota-${s}-${larg}`); await pg.close() }
    for (const s of ['meio', 'tudo', 'sala']) {
      const pg = await pagina(larg, `a-${s}${pc}`); await T(pg, '[data-a="vai"][data-id="treino"]'); await foto(pg, `treino-${s}-${larg}-1`)
      await T(pg, '[data-a="vaga"]'); await foto(pg, `treino-${s}-${larg}-2-vaga`); await T(pg, '.btn-x'); await T(pg, '.lh.vaz[data-a="escolher"]'); await foto(pg, `treino-${s}-${larg}-3-quem`); await T(pg, '[data-a="tre"]'); await foto(pg, `treino-${s}-${larg}-4-cavalo`); await T(pg, '[data-a="treina"]')
      await T(pg, '[data-a="gav"][data-id="bau"]'); await foto(pg, `treino-${s}-${larg}-5-bau`); await T(pg, '.gaveta [data-a="coletar"]'); await foto(pg, `treino-${s}-${larg}-6-coletado`)
      await T(pg, '[data-a="vai"][data-id="bestiario"]'); await foto(pg, `bestiario-${s}-${larg}`); await T(pg, '[data-a="bg"][data-id="grama"]'); await T(pg, '[data-a="ficha"]'); await foto(pg, `bestiario-${s}-${larg}-ficha`); await T(pg, '.btn-x'); await T(pg, '.voltar')
      await T(pg, '[data-a="vai"][data-id="forja"]'); await foto(pg, `forja-${s}-${larg}`); await T(pg, '[data-a="fr"][data-id="lendario"]'); await foto(pg, `forja-${s}-${larg}-lendaria`); await pg.close()
    }
    const pg = await pagina(larg, 'a-meio' + pc); await T(pg, '[data-a="prox"]'); if (!pc) { await T(pg, '[data-a="gav"][data-id="pista"]'); await foto(pg, `pista-${larg}`) } await pg.close()
    const h = await pagina(larg, 'hoje' + pc); for (let i = 0; i < 12; i++) await h.locator('.ap [data-a="hoje"]').nth(i).click(); await h.waitForTimeout(200); await h.close()
    const l = await pagina(larg, 'lado'); await l.waitForTimeout(300); await l.screenshot({ path: join(SAIDA, `pagina-lado-${larg}.png`), fullPage: true }); await l.close()
  }
}
await b.close()
const U = [...new Set(falhas)]; console.log(`${n} telas conferidas. ` + (U.length ? `FALHAS (${U.length}):\n` + U.slice(0, 60).join('\n') : 'ok: sem erro de script, sem imagem quebrada, nada fora do aparelho'))
process.exit(U.length ? 1 : 0)
