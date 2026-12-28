// Confere a prévia: percorre as três propostas nos três momentos, toca em tudo o que compra e usa, e falha se houver erro
// de script, imagem quebrada, conteúdo saindo do aparelho ou botão de proposta com menos de 44 px. Fotografa em $CAP (fora do repositório).
//   CAP=<pasta> node docs/superpowers/specs/anexos/2026-12-28-loja-mochila-previa/ferramentas/conferir.mjs
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const CAP = resolve(process.env.CAP || join(tmpdir(), 'loja-mochila-previa')); await mkdir(CAP, { recursive: true })
const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1600, height: 1000 } }), prob = []
pg.on('pageerror', (e) => prob.push('erro de script: ' + e.message)); pg.on('console', (m) => { if (m.type() === 'error') prob.push('console: ' + m.text()) })
pg.on('requestfailed', (r) => prob.push('não carregou: ' + r.url()))
await pg.goto(pathToFileURL(resolve(AQUI, '../index.html')).href)
const ch = (k, v) => pg.locator(`[data-ch="${k}"][data-v="${v}"]`).click()
const ap = (p) => pg.locator(`.ap[data-p="${p}"]`)
const toca = async (p, sel) => { const e = ap(p).locator(sel).first(); if (await e.count()) { await e.click(); return true } return false }
async function mede(rot) {
  await pg.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 5000 }).catch(() => {})
  const r = await pg.evaluate(() => {
    const out = []
    document.querySelectorAll('.ap').forEach((a) => {
      const p = a.dataset.p, A = a.getBoundingClientRect()
      a.querySelectorAll('img').forEach((i) => { if (!i.complete || !i.naturalWidth) out.push(p + ': imagem quebrada ' + i.getAttribute('src')) })
      if (p === 'hoje') return
      a.querySelectorAll('.g-tela *').forEach((e) => { if (e.closest('.mini')) return; const r = e.getBoundingClientRect(); if (r.width && (r.left < A.left - 0.5 || r.right > A.right + 0.5)) out.push(p + ': fora do aparelho ' + e.className + ' ' + Math.round(r.left - A.left) + '..' + Math.round(r.right - A.left)) })
      a.querySelectorAll('.g-tela button').forEach((e) => { const r = e.getBoundingClientRect(); if (r.height && (r.height < 43.5 || r.width < 43.5)) out.push(p + ': botão pequeno ' + e.className + ' "' + e.textContent.trim().slice(0, 20) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height)) })
      a.querySelectorAll('.g-tela .rola, .g-tela .gav-corpo').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) out.push(p + ': rolagem de lado em ' + e.className) })
    })
    return out
  })
  r.forEach((x) => prob.push(rot + ' · ' + x))
}
const foto = async (nome) => { await pg.waitForTimeout(250); await pg.locator('#palanque').screenshot({ path: join(CAP, nome + '.png') }) }
await ch('prop', 'lado')
for (const mom of ['vazia', 'media', 'cheia']) {
  await ch('mom', mom); await mede(mom + ' loja'); await foto(`previa-${mom}-1-loja`)
  for (const p of ['a', 'b']) await toca(p, '[data-a="parte"][data-v="mochila"]')
  await toca('c', '[data-a="moch"]'); await mede(mom + ' mochila'); await foto(`previa-${mom}-2-mochila`)
  for (const p of ['a', 'b', 'c']) await toca(p, '[data-a="falta"]')
  await mede(mom + ' falta'); await foto(`previa-${mom}-3-falta`)
  if (mom === 'media') {
    // usar o Torrão: ficha, cavalo, confirmar, resultado
    await toca('a', '[data-a="usar"][data-v="torrao"]'); for (const p of ['b', 'c']) { await toca(p, '.cel[data-v="torrao"]') }
    await mede('ficha'); await foto('previa-media-4-ficha')
    for (const p of ['b', 'c']) await toca(p, '.gaveta [data-a="usar"]')
    await mede('cavalo'); await foto('previa-media-5-cavalo')
    for (const p of ['a', 'b', 'c']) await toca(p, '[data-a="cav"][data-v="m1"]')
    await mede('confirma'); await foto('previa-media-6-confirma')
    for (const p of ['a', 'b', 'c']) await toca(p, '[data-a="confirma"]')
    await mede('usado'); await foto('previa-media-7-usado')
    for (const p of ['a', 'b', 'c']) await toca(p, '.btn-x')
    // a Forja: o material leva para lá
    for (const p of ['b', 'c']) { await toca(p, '.cel[data-v="fibra"]') } await mede('material'); await foto('previa-media-8-material')
    for (const p of ['b', 'c']) await toca(p, '.btn-x')
    // comprar: um toque; peças; a compra cara
    for (const p of ['a', 'b']) await toca(p, '[data-a="parte"][data-v="comprar"]'); await toca('c', '[data-a="moch"]')
    for (const p of ['a', 'b', 'c']) await toca(p, '[data-a="comprar"][data-v="torrao"]')
    await mede('comprou'); await foto('previa-media-9-comprou')
    for (const p of ['a', 'b']) await toca(p, '[data-a="chip"][data-v="pecas"]'); await toca('c', '[data-a="gslot"][data-v="sela"]')
    await mede('pecas'); await foto('previa-media-10-pecas')
    await toca('b', '[data-a="fpeca"]'); await mede('ficha da peça'); await foto('previa-media-11-ficha-peca')
    await toca('b', '.btn-x'); await toca('c', '.btn-x')
    for (const p of ['a', 'b']) await toca(p, '[data-a="chip"][data-v="pedras"]'); await mede('pedras'); await foto('previa-media-12-pedras')
  }
  if (mom === 'cheia') {
    for (const p of ['a', 'b']) await toca(p, '[data-a="parte"][data-v="comprar"]'); await toca('c', '[data-a="moch"]')
    for (const p of ['b', 'c']) await toca(p, '[data-a="comprar"][data-v="estrela"]')
    await mede('compra cara'); await foto('previa-cheia-4-compra-cara')
  }
}
for (const p of ['hoje', 'a', 'b', 'c']) { await ch('prop', p); await mede('sozinha ' + p) }
await b.close()
console.log(prob.length ? 'PROBLEMAS (' + prob.length + '):\n' + [...new Set(prob)].join('\n') : 'prévia sem problema: sem erro de script, sem imagem quebrada, nada fora do aparelho, botões com 44 px ou mais')
console.log('fotos em ' + CAP)
process.exit(prob.length ? 1 : 0)
