// Capturas da Loja e da Mochila de hoje, para o estudo do refino (2026-12-28). Só lê o jogo (prototype/dist/preview.html).
//   CAP=<pasta de saída, fora do repositório> node docs/superpowers/specs/anexos/2026-12-28-loja-mochila-previa/ferramentas/capturar.mjs
// Monta três momentos (mochila vazia, média e cheia), fotografa e mede as duas partes em 360×640, 360×780, 390×844 e
// 1280×800, e, em 360×780 e 1280×800, cada passo de comprar e de usar. As medidas saem em medidas-hoje.json, na mesma pasta.
import { createRequire } from 'node:module'
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const JOGO = pathToFileURL(join(RAIZ, 'prototype/dist/preview.html')).href
const CAP = resolve(process.env.CAP || join(tmpdir(), 'loja-mochila-capturas')); await mkdir(CAP, { recursive: true })
const SAVE = 'galope-elemental:v1', medidas = {}, erros = [], notas = {}
const b = await chromium.launch()

async function abre(vp, momento) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1, reducedMotion: 'reduce' })
  const pg = await ctx.newPage()
  pg.on('pageerror', (e) => erros.push(momento + ': ' + e.message))
  await pg.goto(JOGO)
  if (vp.width < 900) await pg.getByRole('radio', { name: /^Brasa,/ }).click()
  await pg.getByRole('button', { name: 'Escolher Brasa', exact: true }).click()
  await pg.waitForSelector('#t-rancho')
  await pg.evaluate(([k, mom]) => {
    const r = JSON.parse(localStorage.getItem(k)), G = window.GameData, m1 = r.mounts[0]
    const cav = (id, uid, nivel) => { const t = G.STARTERS.find((s) => s.id === id), c = JSON.parse(JSON.stringify(m1)); Object.assign(c, JSON.parse(JSON.stringify(t)), { uid, templateId: id, level: nivel, equip: {} }); delete c.id; delete c.marcas; return c }
    const M = G.AFK.materiais
    if (mom === 'media') {
      m1.level = 16
      r.mounts.push(cav('mare', 'm2', 12), cav('ipe', 'm3', 18)); r.nextUid = 4; r.stableSlots = 4
      r.gold = 1500; r.pedras = 2; r.redeas = 1
      Object.assign(r.mochila, { torrao: 3, estrela: 1, cupom: 1, manual: 1, pergaminho: 4, feno: 3, cenoura: 2, 'aveia-dourada': 1,
        [M.grama.comuns[0]]: 34, [M.grama.comuns[1]]: 29, [M.grama.incomum]: 4 })
    }
    if (mom === 'cheia') {
      m1.level = 44
      r.mounts.push(cav('mare', 'm2', 40), cav('ipe', 'm3', 46)); r.nextUid = 4; r.stableSlots = 4
      r.gold = 26000; r.pedras = 14; r.redeas = 3
      Object.assign(r.mochila, { torrao: 99, estrela: 2, cupom: 7, manual: 12, pergaminho: 38, selo: 3, 'pergaminho-reforja': 5, feno: 41, cenoura: 17, maca: 6, 'aveia-dourada': 2 })
      for (const g of G.GYM_ORDER) { r.mochila[M[g].comuns[0]] = 120 + g.length * 9; r.mochila[M[g].comuns[1]] = 87 + g.length * 4; r.mochila[M[g].incomum] = 11 + g.length }
      for (const id of ['trofeu-grama-0', 'trofeu-grama-1', 'trofeu-grama-4', 'trofeu-agua-0', 'trofeu-agua-2', 'trofeu-fogo-1']) r.mochila[id] = id.endsWith('0') ? 3 : 1
    }
    const TIPO = Object.values(G.TYPE_SKILLS).map((x) => x.id)
    if (mom !== 'vazia') r.mounts.forEach((m) => { m.alloc = window.RaceSim.botAlloc(m); m.skills = Object.keys(G.SKILLS).filter((id) => !TIPO.includes(id) && (G.SKILLS[id].element === 'geral' || G.SKILLS[id].element === m.element)).slice(0, 2) })
    r.rev = (r.rev || 0) + 1
    localStorage.setItem(k, JSON.stringify(r))
  }, [SAVE, momento])
  await pg.reload({ waitUntil: 'domcontentloaded' })
  await pg.waitForSelector('#t-rancho, #t-estabulo')
  await pg.waitForTimeout(700)
  return pg
}
const loja = async (pg) => { await pg.locator('.app-abas [data-acao="aba"][data-id="loja"]').click(); await pg.waitForSelector('#t-loja'); await pg.waitForTimeout(500) }
const parte = async (pg, id) => { await pg.locator(`#tela [data-acao="loja-parte"][data-id="${id}"]`).click(); await pg.waitForTimeout(300) }
async function foto(pg, nome, inteira = true) {
  await pg.waitForTimeout(300)
  medidas[nome] = await pg.evaluate(() => {
    const tela = document.querySelector('#tela'), abas = document.querySelector('.app-abas')
    const cel = innerWidth < 900, ab = abas && cel ? abas.getBoundingClientRect().height : 0
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
    const ct = [...tela.querySelectorAll('section.tela button, section.tela [role=button], section.tela a[href], section.tela select')].filter(vis)
    const y = scrollY, sec = tela.querySelector('section.tela'), primeiro = tela.querySelector('.item-linha')
    return { alturaPagina: document.documentElement.scrollHeight, janela: innerHeight, telas: +(document.documentElement.scrollHeight / innerHeight).toFixed(2),
      controles: ct.length, apagados: ct.filter((e) => e.disabled || e.getAttribute('aria-disabled') === 'true').length,
      controlesNa1aTela: ct.filter((e) => e.getBoundingClientRect().bottom + y <= innerHeight - ab).length,
      palavras: (sec ? sec.innerText : '').trim().split(/\s+/).length, linhasDeItem: tela.querySelectorAll('.item-linha, .produto').length,
      caixas: tela.querySelectorAll('section.caixa').length, larguraConteudo: sec ? Math.round(sec.getBoundingClientRect().width) : 0,
      primeiroItemY: primeiro ? Math.round(primeiro.getBoundingClientRect().top + y) : null,
      itensInteirosNa1aTela: [...tela.querySelectorAll('.item-linha, .produto')].filter((e) => e.getBoundingClientRect().bottom + y <= innerHeight - ab).length }
  })
  await pg.evaluate(() => window.scrollTo(0, 0))
  await pg.screenshot({ path: join(CAP, nome + '-1a-tela.png') })
  if (inteira) {
    const s = await pg.addStyleTag({ content: '.app-abas{display:none!important}' })
    await pg.screenshot({ path: join(CAP, nome + '.png'), fullPage: true }); await s.evaluate((e) => e.remove())
  }
}
const TAM = [['360x640', { width: 360, height: 640 }], ['360x780', { width: 360, height: 780 }], ['390x844', { width: 390, height: 844 }], ['1280x800', { width: 1280, height: 800 }]]
const SO = (process.env.TAM || '').split(',').filter(Boolean)
for (const [t, vp] of TAM) {
  if (SO.length && !SO.includes(t)) continue
  const fluxo = t === '360x780' || t === '1280x800'
  for (const mom of ['vazia', 'media', 'cheia']) {
    const pg = await abre(vp, mom)
    try {
      await loja(pg); await foto(pg, `hoje-01-comprar-${mom}-${t}`)
      await parte(pg, 'mochila'); await foto(pg, `hoje-02-mochila-${mom}-${t}`)
      if (fluxo && mom === 'media') {
        // comprar: um toque, o aviso na linha; depois o limite do dia
        await parte(pg, 'comprar')
        await pg.locator('#tela [data-acao="item-comprar"][data-id="manual"]').click(); await foto(pg, `hoje-03-comprou-${t}`)
        // peças e pedras (a seção Equipamento, embaixo dos itens)
        const tabs = await pg.locator('#tela [data-acao="loja-tab"]').evaluateAll((bs) => bs.map((x) => x.getAttribute('data-id')))
        notas.abasEquipamento = tabs
        for (const [i, id] of tabs.entries()) {
          await pg.locator(`#tela [data-acao="loja-tab"][data-id="${id}"]`).click(); await pg.waitForTimeout(200)
          await pg.locator('#tela .abas--loja').evaluate((e) => e.scrollIntoView({ block: 'start' }))
          await pg.screenshot({ path: join(CAP, `hoje-04-equip-${String(i + 1).padStart(2, '0')}-${id}-${t}.png`) })
        }
        const pc = pg.locator('#tela [data-acao="comprar"]:not([disabled])').first()
        if (await pc.count()) { await pc.click(); await pg.waitForTimeout(300); await pg.locator('#tela .abas--loja').evaluate((e) => e.scrollIntoView({ block: 'center' })); await pg.screenshot({ path: join(CAP, `hoje-05-comprou-peca-${t}.png`) }) }
        // usar o Torrão pela Mochila: escolher o cavalo, confirmar, resultado
        await pg.evaluate(() => window.scrollTo(0, 0)); await parte(pg, 'mochila')
        await pg.locator('#tela [data-acao="item-usar"][data-id="torrao"]').click(); await pg.waitForSelector('#t-item'); await foto(pg, `hoje-06-usar-torrao-cavalo-${t}`)
        await pg.locator('#tela [data-acao="item-cavalo"]').first().click(); await pg.waitForTimeout(300); await foto(pg, `hoje-07-usar-torrao-confirma-${t}`)
        await pg.locator('#tela [data-acao="item-confirmar"]').click(); await pg.waitForTimeout(400); await foto(pg, `hoje-08-usar-torrao-resultado-${t}`, false)
        // o Cupom: cavalo, skill que sai, confirmação (não confirma: o sorteio só sai no Confirmar)
        const cup = pg.locator('#tela [data-acao="item-usar"][data-id="cupom"]')
        if (await cup.count()) {
          await cup.click(); await pg.waitForSelector('#t-item'); await foto(pg, `hoje-09-usar-cupom-cavalo-${t}`)
          const livre = pg.locator('#tela [data-acao="item-cavalo"]:not([aria-disabled="true"])').first()
          notas['cupomMotivos-' + t] = await pg.locator('#tela .item-escolha li .nota').allTextContents()
          if (await livre.count()) {
            await livre.click(); await pg.waitForTimeout(300); await foto(pg, `hoje-10-usar-cupom-skill-${t}`)
            const sk = pg.locator('#tela [data-acao="item-skill"]:not([aria-disabled="true"])').first()
            if (await sk.count()) { await sk.click(); await pg.waitForTimeout(300); await foto(pg, `hoje-11-usar-cupom-confirma-${t}`) }
          }
          await pg.locator('#tela [data-acao="item-cancelar"]').click(); await pg.waitForTimeout(300)
        }
        // a comida: a escolha do cavalo abre dentro da linha
        const com = pg.locator('#tela [data-acao="comida-usar"][data-id="feno"]')
        await com.click(); await pg.waitForTimeout(300); await com.or(pg.locator('#tela .comida-cavalos')).first().evaluate((e) => e.scrollIntoView({ block: 'center' }))
        await pg.screenshot({ path: join(CAP, `hoje-12-comida-cavalo-${t}.png`) })
        await pg.locator('#tela [data-acao="comida-dar"]:not([aria-disabled="true"])').first().click(); await pg.waitForTimeout(300)
        await pg.locator('#tela .item-linha[data-item="feno"]').evaluate((e) => e.scrollIntoView({ block: 'center' }))
        await pg.screenshot({ path: join(CAP, `hoje-13-comida-resultado-${t}.png`) })
        // onde mais os itens aparecem: a ficha (Pontos e Skills) e o Alimentar do Estábulo
        await pg.locator('.app-abas [data-acao="aba"][data-id="estabulo"]').click(); await pg.waitForSelector('#t-estabulo'); await pg.waitForTimeout(500)
        const al = pg.locator('#tela [data-acao="estb-alimentar"]')
        if (await al.count()) { await al.click(); await pg.waitForTimeout(400); await pg.screenshot({ path: join(CAP, `hoje-14-estabulo-alimentar-${t}.png`) }); await al.click() }
        const ver = pg.locator('#tela [data-vit-info] [data-acao="montaria"]').first()
        await ver.click(); await pg.waitForSelector('#t-montaria'); await pg.waitForTimeout(500)
        for (const [n, id] of [['15', 'status'], ['16', 'skills'], ['17', 'equip']]) {
          await pg.locator(`#tela [data-acao="montaria-aba"][data-id="${id}"]`).click(); await pg.waitForTimeout(700)
          const rec = pg.locator('#tela [data-acao="ficha-recolhe"]')
          if (await rec.count() && (await rec.first().getAttribute('aria-expanded')) !== 'true') { await rec.first().click(); await pg.waitForTimeout(300) }
          const alvo = pg.locator('#tela .item-usos, #tela .item-uso').first()
          if (await alvo.count()) await alvo.evaluate((e) => e.scrollIntoView({ block: 'center' }))
          await pg.waitForTimeout(300); await pg.screenshot({ path: join(CAP, `hoje-${n}-ficha-${id}-${t}.png`) })
        }
      }
      if (fluxo && mom === 'cheia') {
        // os botões que não compram: mochila cheia (Torrão), limite do dia
        await parte(pg, 'comprar')
        await pg.locator('#tela [data-acao="item-comprar"][data-id="cupom"]').click(); await pg.waitForTimeout(300)
        notas['botoes-cheia-' + t] = await pg.locator('#tela [data-acao="item-comprar"]').evaluateAll((bs) => bs.map((x) => x.getAttribute('data-id') + ':' + x.childNodes[0].textContent))
        await foto(pg, `hoje-18-comprar-limites-${t}`)
      }
      if (fluxo && mom === 'vazia') {
        // a diária (Rancho), de onde vêm itens de graça
        await pg.locator('.app-abas [data-acao="aba"][data-id="rancho"]').click(); await pg.waitForSelector('#t-rancho'); await pg.waitForTimeout(400)
        const d = pg.locator('#tela .rancho-predio[data-id="diaria"]')
        if (await d.count()) { await d.click(); await pg.waitForTimeout(600); await pg.screenshot({ path: join(CAP, `hoje-19-diaria-${t}.png`) }) }
      }
    } catch (e) { erros.push(`${mom} ${t}: ${e.message.split('\n')[0]}`) }
    await pg.context().close()
  }
}
await b.close()
await writeFile(join(CAP, 'medidas-hoje.json'), JSON.stringify({ medidas: Object.fromEntries(Object.entries(medidas).sort()), notas }, null, 1) + '\n')
for (const [k, m] of Object.entries(medidas).sort()) console.log(k.padEnd(44), 'telas', m.telas, '· controles', m.controles, `(1ª tela ${m.controlesNa1aTela}, apagados ${m.apagados})`, '· palavras', m.palavras, '· itens', m.linhasDeItem, `(inteiros na 1ª tela ${m.itensInteirosNa1aTela})`, '· caixas', m.caixas, '· 1º item y', m.primeiroItemY)
console.log(JSON.stringify(notas))
console.log(erros.length ? 'ERROS: ' + erros.join(' | ') : 'sem erro de script')
console.log('capturas em ' + CAP)
