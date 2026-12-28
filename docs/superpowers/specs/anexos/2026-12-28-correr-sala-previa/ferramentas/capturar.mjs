// Capturas de hoje da aba Correr, da sala de largada e do resultado, para o estudo do refino (2026-12-28).
// Só lê o jogo (prototype/dist/preview.html); não grava nada no repositório.
//   CAP=<pasta de saída, fora do repositório> node docs/superpowers/specs/anexos/2026-12-28-correr-sala-previa/ferramentas/capturar.mjs
//   DSF=1 tira as fotos sem dobrar os pixels (as cópias leves da prévia, em ../capturas/); TAM=360x780,1280x800 escolhe os tamanhos
//   PW=<pasta com node_modules/playwright> se o worktree não tiver o prototype/tools/node_modules (padrão: o do checkout principal)
// O relógio da preparação fica parado (window.__GALOPE_SEM_RELOGIO): a sala mostra sempre "12 s" e não larga sozinha.
// A seed do save sai fixa (crypto trocado): as mesmas salas e os mesmos resultados nos três tamanhos.
// As medidas (altura em telas, palavras, botões, números) saem em medidas-hoje.json, na mesma pasta.
import { createRequire } from 'node:module'
import { writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const PW = [process.env.PW, join(RAIZ, 'prototype/tools'), resolve(RAIZ, '../../../prototype/tools')].filter(Boolean).find((p) => existsSync(join(p, 'node_modules/playwright')))
const { chromium } = createRequire(join(PW, 'package.json'))('playwright')
const JOGO = pathToFileURL(join(RAIZ, 'prototype/dist/preview.html')).href
const CAP = resolve(process.env.CAP || join(tmpdir(), 'correr-sala-capturas')); await mkdir(CAP, { recursive: true })
const SAVE = 'galope-elemental:v1', medidas = {}, erros = [], notas = {}
const b = await chromium.launch()

async function abre(vp, momento) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: +process.env.DSF || (vp.width < 500 ? 2 : 1), reducedMotion: 'reduce' })
  const pg = await ctx.newPage()
  pg.on('pageerror', (e) => erros.push(momento + ': ' + e.message))
  await pg.addInitScript({ content: 'window.__GALOPE_SEM_RELOGIO = true; try { let n = 0; crypto.getRandomValues = (a) => { for (let i = 0; i < a.length; i++) a[i] = Math.imul(++n, 2654435761); return a } } catch {}' })
  await pg.goto(JOGO)
  if (vp.width < 900) await pg.getByRole('radio', { name: /^Brasa,/ }).click()
  await pg.getByRole('button', { name: 'Escolher Brasa', exact: true }).click()
  await pg.waitForSelector('#t-rancho')
  if (momento !== 'novato') {
    await pg.evaluate(([k, mom]) => {
      const r = JSON.parse(localStorage.getItem(k)), G = window.GameData, m1 = r.mounts[0]
      const cav = (id, uid, nivel) => { const t = G.STARTERS.find((s) => s.id === id), c = JSON.parse(JSON.stringify(m1)); Object.assign(c, JSON.parse(JSON.stringify(t)), { uid, templateId: id, level: nivel, equip: {} }); delete c.id; delete c.marcas; return c }
      if (mom === 'veterano') {
        m1.level = 16
        r.mounts.push(cav('mare', 'm2', 12), cav('ipe', 'm3', 18)); r.nextUid = 4; r.stableSlots = 4
        r.gold = 5000; r.races = 23
        const TIPO = Object.values(G.TYPE_SKILLS).map((x) => x.id)
        r.mounts.forEach((m) => { m.alloc = window.RaceSim.botAlloc(m); m.skills = Object.keys(G.SKILLS).filter((id) => !TIPO.includes(id) && (G.SKILLS[id].element === 'geral' || G.SKILLS[id].element === m.element)).slice(0, 2) })
      }
      if (mom === 'sem-ouro') { r.gold = 20; r.races = 9 }
      r.rev = (r.rev || 0) + 1
      localStorage.setItem(k, JSON.stringify(r))
    }, [SAVE, momento])
    await pg.reload({ waitUntil: 'domcontentloaded' })
    await pg.waitForSelector('#t-rancho, #t-estabulo')
  }
  await pg.waitForTimeout(700)
  return pg
}
const correr = async (pg) => { await pg.locator('.app-abas [data-acao="aba"][data-id="correr"]').click(); await pg.waitForSelector('#t-correr'); await pg.waitForTimeout(500) }
async function foto(pg, nome, inteira = true) {
  await pg.waitForTimeout(350)
  medidas[nome] = await pg.evaluate(() => {
    const tela = document.querySelector('#tela'), abas = document.querySelector('.app-abas')
    const cel = innerWidth < 900, ab = abas && cel && getComputedStyle(abas).display !== 'none' ? abas.getBoundingClientRect().height : 0
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
    const sec = tela.querySelector('section.tela') || tela
    const ct = [...sec.querySelectorAll('button, [role=button], a[href], select, summary')].filter(vis)
    const y = scrollY, txt = (sec.innerText || '').trim()
    const principal = sec.querySelector('.btn--ouro.btn--grande, .acoes .btn--ouro')
    return { alturaPagina: document.documentElement.scrollHeight, janela: innerHeight, telas: +(document.documentElement.scrollHeight / innerHeight).toFixed(2),
      controles: ct.length, apagados: ct.filter((e) => e.disabled || e.getAttribute('aria-disabled') === 'true').length,
      ajudas: ct.filter((e) => e.matches('[data-acao="ajuda"], .ajuda')).length,
      controlesNa1aTela: ct.filter((e) => e.getBoundingClientRect().bottom + y <= innerHeight - ab).length,
      palavras: txt ? txt.split(/\s+/).length : 0, numeros: (txt.match(/\d+(?:[.,]\d+)?/g) || []).length,
      caixas: sec.querySelectorAll('section.caixa, article.caixa').length,
      botaoPrincipalY: principal ? Math.round(principal.getBoundingClientRect().top + y) : null,
      botaoPrincipalNa1aTela: principal ? principal.getBoundingClientRect().bottom + y <= innerHeight - ab : null }
  })
  await pg.evaluate(() => window.scrollTo(0, 0))
  await pg.screenshot({ path: join(CAP, nome + '-1a-tela.png') })
  if (inteira) {
    const s = await pg.addStyleTag({ content: '.app-abas{display:none!important}.barra-acao{position:static!important}' })
    await pg.screenshot({ path: join(CAP, nome + '.png'), fullPage: true }); await s.evaluate((e) => e.remove())
  }
}
// o que deu a corrida, lido da tela do resultado (nada da simulação)
const desfecho = (pg) => pg.evaluate(() => {
  const m = document.querySelector('.manchete em'), lugar = m ? parseInt(m.textContent, 10) : 0
  const dds = [...document.querySelectorAll('.balanco > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent])
  const premio = (dds.find((d) => /^Prêmio/.test(d[0])) || [0, '0'])[1]
  return { lugar, premio, nivel: !!document.querySelector('.levelup'), foto: !!document.querySelector('.podio-chave'), linhas: dds.map((d) => d[0]) }
})
const TAM = [['360x640', { width: 360, height: 640 }], ['360x780', { width: 360, height: 780 }], ['1280x800', { width: 1280, height: 800 }]]
const SO = (process.env.TAM || '').split(',').filter(Boolean)
for (const [t, vp] of TAM) {
  if (SO.length && !SO.includes(t)) continue
  // 1. a aba Correr nos três momentos do jogador
  for (const mom of ['novato', 'veterano', 'sem-ouro']) {
    const pg = await abre(vp, mom)
    try { await correr(pg); await foto(pg, `hoje-01-correr-${mom}-${t}`) } catch (e) { erros.push(`${mom} ${t}: ${e.message}`) }
    await pg.context().close()
  }
  // 2. o fluxo do veterano: aposta, sala, sala vista de fora, resultados
  const pg = await abre(vp, 'veterano')
  try {
    await correr(pg)
    await pg.locator('#tela [data-acao="tier"][data-id="100"]').click(); await foto(pg, `hoje-02-aposta-100-${t}`, false)
    await pg.getByRole('button', { name: 'Procurar corrida' }).click(); await pg.waitForSelector('#t-largada')
    await foto(pg, `hoje-03-sala-${t}`)
    for (const d of await pg.locator('#tela details.dobra').all()) await d.locator('summary').click()
    await foto(pg, `hoje-04-sala-dobras-abertas-${t}`)
    notas['dobras-' + t] = await pg.locator('#tela details.dobra summary').allTextContents()
    await pg.getByRole('button', { name: /^Sair sem cancelar/ }).click(); await pg.waitForSelector('#t-correr, #t-rancho, #t-estabulo')
    await correr(pg); await foto(pg, `hoje-05-correr-sala-aberta-${t}`)
    await pg.getByRole('button', { name: /^Voltar à sala/ }).click(); await pg.waitForSelector('#t-largada')
    // 3. corre até ter os três desfechos (vitória, lugar pago que não é o 1º, sem prêmio) e uma subida de nível
    const falta = new Set(['vitoria', 'premio', 'sem-premio']); let nivel = false
    for (let i = 0; i < 40 && falta.size; i++) {
      await pg.getByRole('button', { name: /^Largar/ }).click(); await pg.waitForSelector('#pista')
      if (i === 0) { await pg.waitForTimeout(1200); await pg.screenshot({ path: join(CAP, `hoje-06-corrida-${t}.png`) }) }
      await pg.getByRole('button', { name: /Pular|Ver resultado/ }).click(); await pg.waitForSelector('#t-resultado')
      const d = await desfecho(pg), tipo = d.lugar === 1 ? 'vitoria' : d.premio !== '0' ? 'premio' : 'sem-premio'
      ;(notas['corridas-' + t] ||= []).push(`${i + 1}: ${d.lugar}º, prêmio ${d.premio}${d.nivel ? ', nível' : ''}${d.foto ? ', foto' : ''}`)
      if (falta.has(tipo)) {
        falta.delete(tipo)
        await foto(pg, `hoje-07-resultado-${tipo}-${t}`)
        if (d.foto) for (const aba of ['podio', 'foto']) {
          await pg.locator(`#tela [data-acao="podio-aba"][data-id="${aba}"]`).click(); await pg.waitForTimeout(400)
          await pg.evaluate(() => window.scrollTo(0, 0)); await pg.screenshot({ path: join(CAP, `hoje-08-resultado-${tipo}-palco-${aba}-${t}.png`) })
        }
        if (tipo === 'vitoria') { await pg.locator('#tela [data-acao="resultado-aba"][data-id="momentos"]').click(); await foto(pg, `hoje-09-resultado-momentos-${t}`) }
      } else if (d.nivel && !nivel) { nivel = true; await foto(pg, `hoje-10-resultado-subiu-nivel-${t}`) }
      if (!falta.size) break
      await pg.getByRole('button', { name: 'Correr de novo' }).click(); await pg.waitForSelector('#t-largada')
    }
    if (falta.size) erros.push(`${t}: faltou o desfecho ${[...falta].join(', ')}`)
  } catch (e) { erros.push(`fluxo ${t}: ${e.message}`) }
  await pg.context().close()
}
await b.close()
await writeFile(join(CAP, 'medidas-hoje.json'), JSON.stringify({ medidas, notas, erros }, null, 2))
console.log(Object.keys(medidas).length + ' telas medidas em ' + CAP + (erros.length ? '\nERROS:\n' + erros.join('\n') : '\nsem erro'))
