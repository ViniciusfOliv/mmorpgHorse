// Capturas da Expedição, dos ginásios e do treino AFK de hoje, para o estudo do refino (2026-12-23). Só lê o jogo.
//   node docs/superpowers/specs/anexos/2026-12-23-expedicao-ginasios-previa/ferramentas/capturar.mjs
// Só uma parte (cada uma leva menos de 1 min): ROT=cel|pc e PARTES=comeco,meio,vitoria,tudo
// Abre prototype/dist/preview.html, monta três momentos do jogador (começo, meio, tudo liberado) e fotografa e mede cada tela.
import { createRequire } from 'node:module'
import { writeFile, readFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const JOGO = pathToFileURL(join(RAIZ, 'prototype/dist/preview.html')).href
const CAP = resolve(AQUI, '../capturas'); await mkdir(CAP, { recursive: true })
const SAVE = 'galope-elemental:v1', medidas = {}, erros = []
const ROT = (process.env.ROT || 'cel,pc').split(','), PARTES = (process.env.PARTES || 'comeco,meio,vitoria,tudo').split(',')
const quer = (p) => PARTES.includes(p)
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
    const min = Math.floor(Date.now() / 60000), dia = window.__galope.hojeDia()
    const cav = (id, uid, nivel) => { const t = G.STARTERS.find((s) => s.id === id), c = JSON.parse(JSON.stringify(m1)); Object.assign(c, JSON.parse(JSON.stringify(t)), { uid, templateId: id, level: nivel, equip: {} }); delete c.id; delete c.marcas; return c }
    const vaga = (uid, fase) => ({ uid, faseId: fase, inicioMin: min, contador: 3, medida: null, ultima: null })
    const livre = { uid: null, faseId: null, inicioMin: min, contador: 0, medida: null, ultima: null }
    if (mom !== 'comeco') {
      m1.level = mom !== 'tudo' ? 16 : 44
      r.mounts.push(cav('mare', 'm2', mom !== 'tudo' ? 12 : 40), cav('ipe', 'm3', mom !== 'tudo' ? 18 : 46)); r.nextUid = 4; r.stableSlots = 4
      r.gold = mom !== 'tudo' ? 2400 : 26000
      const M = G.AFK.materiais
      const itens = { [M.grama.comuns[0]]: 34, [M.grama.comuns[1]]: 29, [M.grama.incomum]: 4, feno: 3 }
      if (mom === 'tudo') Object.assign(itens, { [M.fogo.comuns[0]]: 41, [M.fogo.comuns[1]]: 38, [M.fogo.incomum]: 6, [M.agua.comuns[0]]: 22, 'trofeu-grama-0': 1 })
      r.afk.bau = { ouro: mom !== 'tudo' ? 18 : 96, xp: { m2: 640, m3: 410 }, itens, pedras: 2, pecas: [] }
      if (mom !== 'tudo') { r.ginasios.grama = { etapa: 5, revDia: null, revVitorias: 0 }; r.ginasios.agua = { etapa: 2, revDia: null, revVitorias: 0 }
        r.afk.vagas = [vaga('m2', 'grama:2:normal'), livre]; r.afk.vitorias = { 'grama:2:normal': 31 } }
      else { r.ginasios.grama = { etapa: 5, revDia: null, revVitorias: 3 }; r.ginasios.agua = { etapa: 5, revDia: dia, revVitorias: 1 }; r.ginasios.fogo = { etapa: 5, revDia: null, revVitorias: 0 }
        r.afk.vagas = [vaga('m2', 'grama:4:normal'), vaga('m3', 'agua:2:normal'), livre]; r.afk.vitorias = { 'grama:4:normal': 120, 'agua:2:normal': 44 } }
    }
    r.mounts.forEach((m) => { if (mom === 'vitoria') { m.level = 50; m.rarity = 'raro' } if (mom !== 'comeco') m.alloc = window.RaceSim.botAlloc(m) })
    r.rev = (r.rev || 0) + 1
    localStorage.setItem(k, JSON.stringify(r))
  }, [SAVE, momento])
  await pg.reload({ waitUntil: 'domcontentloaded' })
  await pg.waitForSelector('#t-rancho, #t-afk, #t-estabulo')
  await pg.waitForTimeout(700)
  return pg
}
const aba = async (pg) => { await pg.locator('.app-abas [data-acao="aba"][data-id="expedicao"]').click(); await pg.waitForSelector('#t-expedicao'); await pg.waitForTimeout(600) }
async function foto(pg, nome, inteira = true) {
  await pg.waitForTimeout(300)
  medidas[nome] = await pg.evaluate(() => {
    const tela = document.querySelector('#tela'), topo = document.querySelector('.app-topo'), abas = document.querySelector('.app-abas')
    const cel = innerWidth < 900, tp = topo ? topo.getBoundingClientRect().height : 0, ab = abas && cel ? abas.getBoundingClientRect().height : 0
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
    const ct = [...tela.querySelectorAll('section.tela button, section.tela [role=button], section.tela a[href], section.tela select')].filter(vis)
    const y = scrollY, sec = tela.querySelector('section.tela')
    const principal = tela.querySelector('.btn--ouro, .btn--grande')
    return { alturaPagina: document.documentElement.scrollHeight, janela: innerHeight, telas: +(document.documentElement.scrollHeight / innerHeight).toFixed(2),
      controles: ct.length, apagados: ct.filter((e) => e.disabled || e.getAttribute('aria-disabled') === 'true').length,
      controlesNa1aTela: ct.filter((e) => e.getBoundingClientRect().bottom + y <= innerHeight - ab).length,
      palavras: (sec ? sec.innerText : '').trim().split(/\s+/).length, larguraConteudo: sec ? Math.round(sec.getBoundingClientRect().width) : 0,
      botaoPrincipalY: principal ? Math.round(principal.getBoundingClientRect().top + y) : null, rolouPara: Math.round(y) }
  })
  await pg.screenshot({ path: join(CAP, nome + '-1a-tela.png') })
  if (inteira) {
    const s = await pg.addStyleTag({ content: '.app-abas{display:none!important}' })
    await pg.screenshot({ path: join(CAP, nome + '.png'), fullPage: true }); await s.evaluate((e) => e.remove())
  }
}
// time com n cavalos, na ordem do estábulo
const time = async (pg, uids) => { for (const u of uids) { await pg.locator(`[data-acao="ginasio-time"][data-id="${u}"]`).click(); await pg.waitForTimeout(150) } }
const etapa = (pg) => pg.locator('[data-acao="ginasio-etapa"][aria-current="step"]').click()
const abreGin = async (pg, id) => { await pg.locator(`#tela [data-acao="ginasio-abrir"][data-id="${id}"]`).click(); await pg.waitForSelector('#t-ginasio'); await pg.waitForTimeout(600) }

for (const [rot, vp] of [['cel', { width: 360, height: 780 }], ['pc', { width: 1280, height: 800 }]]) {
  if (!ROT.includes(rot)) continue
  let pg
  if (quer('comeco')) {
  pg = await abre(vp, 'comeco')
  await aba(pg); await foto(pg, `hoje-01-expedicao-comeco-${rot}`)
  await abreGin(pg, 'grama'); await foto(pg, `hoje-02-trilha-comeco-${rot}`)
  await etapa(pg); await pg.waitForSelector('#t-etapa'); await foto(pg, `hoje-03-etapa-comeco-${rot}`)
  await pg.context().close()

  }
  if (quer('meio')) {
  pg = await abre(vp, 'meio')
  await aba(pg); await foto(pg, `hoje-04-expedicao-meio-${rot}`)
  await abreGin(pg, 'agua'); await foto(pg, `hoje-05-trilha-meio-${rot}`)
  await etapa(pg); await pg.waitForSelector('#t-etapa'); await foto(pg, `hoje-06-etapa-meio-${rot}`)
  // a derrota: Brasa (Fogo) contra o ginásio da Água, em desvantagem
  await time(pg, ['m1']); await foto(pg, `hoje-07-etapa-time-${rot}`)
  await pg.locator('[data-acao="ginasio-desafiar"]').click(); await pg.waitForSelector('#t-desafio'); await foto(pg, `hoje-08-desafio-${rot}`)
  await pg.locator('[data-acao="ginasio-pular-tudo"]').first().click(); await pg.waitForSelector('#t-resumo'); await foto(pg, `hoje-09-derrota-${rot}`)
  await pg.context().close()
  }
  if (quer('vitoria')) {
  // a vitória: cavalos Raros no nível 50; mostra o cartão entre os duelos
  pg = await abre(vp, 'vitoria'); await aba(pg); await abreGin(pg, 'agua'); await etapa(pg); await pg.waitForSelector('#t-etapa')
  await time(pg, ['m3', 'm1'])
  await pg.locator('[data-acao="ginasio-desafiar"]').click(); await pg.waitForSelector('#t-desafio')
  await pg.locator('[data-acao="ginasio-comecar"]').click(); await pg.waitForTimeout(1500)
  const pular = pg.locator('[data-acao="pular"], [data-acao="corrida-pular"]').first()
  if (await pular.count()) { await pular.click(); await pg.waitForTimeout(600); const cont = pg.getByRole('button', { name: /^(Continuar|Pular)$/ }).first(); if (await cont.count()) await cont.click() }
  if (await pg.waitForSelector('#t-cartao', { timeout: 6000 }).catch(() => null)) await foto(pg, `hoje-10-entre-duelos-${rot}`)
  else console.log(rot + ': o cartão entre duelos não apareceu')
  await pg.locator('[data-acao="ginasio-pular-tudo"]').first().click(); await pg.waitForSelector('#t-resumo'); await foto(pg, `hoje-11-vitoria-${rot}`)
  await pg.locator('[data-acao="ginasio-resumo"][data-id="trilha"]').click(); await pg.waitForSelector('#t-ginasio'); await foto(pg, `hoje-12-trilha-depois-${rot}`, false)
  // a insígnia: o líder vencido
  await pg.evaluate(() => { window.__galope.state.ginasios.agua.etapa = 4 })
  await pg.locator('[data-acao="ginasio-voltar"]').click(); await pg.waitForSelector('#t-expedicao'); await pg.waitForTimeout(600)
  await abreGin(pg, 'agua'); await etapa(pg); await pg.waitForSelector('#t-etapa'); await time(pg, ['m3', 'm1', 'm2'])
  await pg.locator('[data-acao="ginasio-desafiar"]').click(); await pg.waitForSelector('#t-desafio')
  await pg.locator('[data-acao="ginasio-pular-tudo"]').first().click(); await pg.waitForSelector('#t-resumo'); await foto(pg, `hoje-13-insignia-${rot}`)
  await pg.context().close()

  }
  if (quer('tudo')) {
  pg = await abre(vp, 'tudo')
  await aba(pg); await foto(pg, `hoje-14-expedicao-tudo-${rot}`)
  await abreGin(pg, 'fogo'); await foto(pg, `hoje-15-trilha-insignia-${rot}`)
  await pg.locator('[data-acao="ginasio-voltar"]').click(); await pg.waitForSelector('#t-expedicao'); await pg.waitForTimeout(700)
  await pg.locator('#tela [data-acao="afk-abrir"]').click(); await pg.waitForSelector('#t-afk'); await foto(pg, `hoje-16-treino-${rot}`)
  await pg.locator('[data-acao="afk-escolher"]').last().click(); await pg.waitForSelector('#t-afk-escolha'); await foto(pg, `hoje-17-escolher-treino-${rot}`)
  await pg.locator('[data-acao="afk-esc-voltar"]').click(); await pg.waitForSelector('#t-afk')
  await pg.locator('[data-acao="afk-coletar"]').first().click(); await pg.waitForTimeout(400); await foto(pg, `hoje-18-coletado-${rot}`)
  await pg.locator('[data-acao="bestiario-abrir"]').first().click(); await pg.waitForSelector('#t-bestiario'); await foto(pg, `hoje-19-bestiario-${rot}`)
  await aba(pg); await pg.locator('[data-acao="forja-abrir"]').click(); await pg.waitForSelector('#t-forja'); await foto(pg, `hoje-20-forja-${rot}`)
  await pg.context().close()
  }
}
await b.close()
const ARQ = join(CAP, 'medidas-hoje.json'), antes = JSON.parse(await readFile(ARQ, 'utf8').catch(() => '{}'))
await writeFile(ARQ, JSON.stringify(Object.fromEntries(Object.entries(Object.assign(antes, medidas)).sort()), null, 1) + '\n')
for (const [k, m] of Object.entries(medidas)) console.log(k.padEnd(36), 'telas', m.telas, '· controles', m.controles, `(1ª tela ${m.controlesNa1aTela}, apagados ${m.apagados})`, '· palavras', m.palavras, '· largura', m.larguraConteudo, '· botão y', m.botaoPrincipalY)
console.log(erros.length ? 'ERROS: ' + erros.join(' | ') : 'sem erro de script')
