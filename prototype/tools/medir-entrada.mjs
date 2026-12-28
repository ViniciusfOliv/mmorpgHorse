// Mede a entrada do jogo (prioridade 1 do relatório "Entrada do jogo e menus") num dist qualquer, com o Playwright.
//   node medir-entrada.mjs <pasta-do-dist> <pasta-de-saida> [rotulo]
//   GALOPE_TOOLS=<pasta que tem node_modules/playwright>  (padrão: a pasta deste arquivo, prototype/tools)
// Não grava nada no repositório: só lê o dist e escreve <saida>/<rotulo>.json e as capturas em <saida>/<rotulo>-*.png.
// O que mede, por tela, com o save vazio:
//   - palavras e números visíveis (texto que o jogador lê; fora o texto só de leitor de tela), na 1ª tela e na página;
//   - botões ⓘ (button.ajuda sem nome) e nomes tocáveis (button.ajuda--nome); controles;
//   - os botões principais (.btn--ouro, .btn--grande): à vista, sob a barra de abas ou abaixo da dobra (sem rolar);
//   - contraste de cada texto contra o fundo sólido mais próximo (WCAG; alvo 4,5:1).
// E os dois sustos com o Ouro: a sala que larga depois de "Voltar" e o treino AFK parado.
// Plano: docs/superpowers/plans/2026-12-20-entrada-p1.md. O bloco entrada-metas do ui-test.mjs usa o medir-na-pagina.mjs.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { medirNaPagina } from './medir-na-pagina.mjs'
// escolhe o primeiro inicial: na escolha enxuta (Entrada P1, D2) marca a carta antes (no celular o botão preso começa apagado);
// na de antes (a main), o primeiro "Escolher" à vista
async function escolheOPrimeiro(page) {
  const marca = page.locator('[data-acao="inicial-marca"]').first()
  if (await marca.count() && await marca.isVisible()) await marca.click()
  await page.locator('[data-acao="escolher"]:visible:not([aria-disabled="true"])').first().click()
}

const AQUI = dirname(fileURLToPath(import.meta.url))
const TOOLS = process.env.GALOPE_TOOLS || AQUI
const { chromium } = createRequire(join(TOOLS, 'package.json'))('playwright')
const DIST = resolve(process.argv[2] || resolve(TOOLS, '../dist'))
const SAIDA = resolve(process.argv[3] || 'medidas-entrada')
const ROTULO = process.argv[4] || 'agora'
const SO = (process.env.MEDIR_SO || 'm360,d1280,sala,treino').split(',')
await mkdir(SAIDA, { recursive: true })

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json' }
const srv = createServer(async (req, res) => {
  try {
    const arq = resolve(DIST, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (!arq.startsWith(DIST + sep)) throw new Error('fora')
    const corpo = await readFile(arq)
    res.writeHead(200, { 'Content-Type': TIPOS[extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(corpo)
  } catch (e) { res.writeHead(404); res.end('nada') }
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${srv.address().port}/`

// ---- a medida de uma tela (roda dentro da página) ----

const PERFIS = {
  m360: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  d1280: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }
}
const notas = { rotulo: ROTULO, dist: DIST, quando: new Date().toISOString(), perfis: {}, sustos: {}, erros: [] }
const browser = await chromium.launch()

async function abrir(perfil, extra = {}) {
  const ctx = await browser.newContext({ ...PERFIS[perfil], ...(extra.ctx || {}) })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => notas.erros.push(`[${perfil}] pageerror: ${e.message}`))
  if (extra.semRelogio) await page.addInitScript({ content: 'window.__GALOPE_SEM_RELOGIO = true' })
  if (extra.relogio) await page.clock.install({ time: extra.relogio })
  const t0 = Date.now()
  await page.goto(BASE + 'preview.html', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#t-inicial, #t-rancho, #t-estabulo, #t-afk')
  const carga = Date.now() - t0
  await Promise.race([page.evaluate(() => document.fonts && document.fonts.ready), new Promise((r) => setTimeout(r, 4000))])
  await page.waitForTimeout(400)
  return { ctx, page, carga }
}
const texto = (page) => page.evaluate(() => (document.getElementById('tela') || document.body).innerText.replace(/\s+/g, ' ').trim())
const estado = (page) => page.evaluate(() => { const g = window.__galope; return g && g.state ? { tela: g.ui.screen, ouro: g.state.gold, pending: g.state.pending ? { counter: g.state.pending.counter, fee: g.state.pending.fee } : null, corridas: (g.state.stats || g.state.perfil || {}) } : null })

// ---- a jornada do novato: as contagens por tela ----
async function jornada(perfil) {
  const P = notas.perfis[perfil] = { telas: {}, passos: [] }
  const { ctx, page, carga } = await abrir(perfil)
  P.cargaMs = carga
  const med = async (nome, opts = {}) => {
    try {
      await page.evaluate(() => { (document.scrollingElement || document.documentElement).scrollTop = 0 })
      await page.waitForTimeout(opts.espera == null ? 350 : opts.espera)
      P.telas[nome] = await page.evaluate(medirNaPagina)
      await page.screenshot({ path: join(SAIDA, `${ROTULO}-${perfil}-${nome}.png`) })
      if (opts.inteira) await page.screenshot({ path: join(SAIDA, `${ROTULO}-${perfil}-${nome}-inteira.png`), fullPage: true })
    } catch (e) { notas.erros.push(`[${perfil}] medir ${nome}: ${e.message.split('\n')[0]}`) }
  }
  const passo = async (nome, f) => { try { await f(); P.passos.push(nome) } catch (e) { notas.erros.push(`[${perfil}] ${nome}: ${e.message.split('\n')[0]}`) } }
  const aba = async (id) => { await page.locator(`[data-acao="aba"][data-id="${id}"]`).click(); await page.waitForTimeout(250) }

  await med('inicial', { inteira: true })
  await passo('escolher', async () => { await escolheOPrimeiro(page); await page.waitForSelector('#t-rancho, #t-estabulo') })
  P.chegada = (await estado(page) || {}).tela
  await med('chegada', { inteira: true, espera: 900 })
  await passo('estabulo', async () => { await aba('estabulo'); await page.waitForSelector('#t-estabulo') })
  await med('estabulo', { inteira: true, espera: 900 })
  await passo('correr', async () => { await aba('correr'); await page.waitForSelector('#t-correr') })
  await med('correr', { inteira: true })
  await passo('procurar', async () => { await page.locator('[data-acao="procurar"]').click(); await page.waitForSelector('#t-largada') })
  await med('sala', { inteira: true, espera: 150 })
  await passo('largar', async () => {
    if (!(await page.locator('#btn-pular').count())) await page.locator('[data-acao="largar"]').click().catch(() => {})
    await page.waitForSelector('#btn-pular')
    await page.waitForTimeout(1500)
    await page.screenshot({ path: join(SAIDA, `${ROTULO}-${perfil}-corrida.png`) })
    for (let i = 0; i < 6 && !(await page.locator('#t-resultado').count()); i++) { await page.locator('#btn-pular').click().catch(() => {}); await page.waitForTimeout(700) }
    await page.waitForSelector('#t-resultado')
  })
  await med('resultado', { inteira: true })
  await passo('resultado-voltar', async () => { await page.locator('#tela button', { hasText: /^Voltar$/ }).first().click(); await page.waitForSelector('#t-correr') })
  await med('correr-depois')
  await passo('expedicao', async () => { await aba('expedicao'); await page.waitForSelector('#t-expedicao') })
  await med('expedicao', { inteira: true, espera: 900 })
  await passo('loja', async () => { await aba('loja'); await page.waitForSelector('#t-loja') })
  await med('loja', { inteira: true })
  await passo('perfil', async () => { await page.locator('[data-acao="perfil"]').click(); await page.waitForSelector('#t-perfil') })
  await med('perfil', { inteira: true })
  await passo('perfil-voltar', async () => { await page.locator('[data-acao="perfil-voltar"]').click(); await page.waitForTimeout(300) })
  // Haras: prédio do Rancho (desde o Rancho A4) ou aba (antes)
  await passo('haras', async () => {
    if (await page.locator('[data-acao="aba"][data-id="haras"]').count()) await aba('haras')
    else { await aba('rancho'); await page.waitForSelector('#t-rancho'); await page.locator('#tela [data-acao="rancho-predio"][data-id="haras"]').click() }
    await page.waitForSelector('#t-haras')
  })
  await med('haras', { inteira: true })
  // a recompensa do dia: o cartão do Rancho (desde o A4) ou o cartão do Estábulo (antes)
  await passo('diaria', async () => {
    if (await page.locator('[data-acao="aba"][data-id="rancho"]').count()) {
      await aba('rancho'); await page.waitForSelector('#t-rancho'); await page.waitForTimeout(600)
      await page.locator('#tela .rancho-predio[data-id="diaria"]').click(); await page.waitForSelector('#rancho-diaria')
    } else { await aba('estabulo'); await page.waitForSelector('#t-estabulo') }
  })
  await med('diaria')
  // o treino AFK: libera um oponente vencido só na memória da página (nada de regra muda: é o estado de quem venceu o 1º)
  await passo('afk', async () => {
    await page.evaluate(() => { const s = window.__galope.state; if (s.ginasios && s.ginasios.grama && s.ginasios.grama.etapa < 1) s.ginasios.grama.etapa = 1 })
    await aba('expedicao'); await page.waitForSelector('#t-expedicao'); await page.waitForTimeout(600)
    await page.locator('[data-acao="afk-abrir"]').first().click(); await page.waitForSelector('#t-afk')
  })
  await med('afk', { inteira: true })
  // as outras telas, só para o contraste e os botões (não entram na conta das palavras até a 1ª corrida)
  const subabas = async (prefixo) => {
    const n = await page.locator('#tela .loja-prats button').count()
    for (let i = 0; i < n; i++) {
      await passo(`${prefixo}-${i}`, async () => { await page.locator('#tela .loja-prats button').nth(i).click(); await page.waitForTimeout(300) })
      await med(`${prefixo}-${i}`)
    }
  }
  await passo('bestiario', async () => { await aba('expedicao'); await page.waitForSelector('#t-expedicao'); await page.locator('[data-acao="bestiario-abrir"]').first().click(); await page.waitForTimeout(500) })
  await med('bestiario')
  await passo('ginasio', async () => {
    await aba('expedicao'); await page.waitForSelector('#t-expedicao'); await page.waitForTimeout(500)
    await page.locator('[data-acao="ginasio-abrir"]').first().click(); await page.waitForTimeout(700)
  })
  await med('ginasio', { inteira: true })
  await passo('ginasio-etapa', async () => { await page.locator('#tela [data-acao="ginasio-etapa"]:not([aria-disabled="true"])').last().click(); await page.waitForTimeout(600) })
  await med('ginasio-etapa', { inteira: true })
  await passo('ficha', async () => {
    await aba('estabulo'); await page.waitForSelector('#t-estabulo'); await page.waitForTimeout(600)
    await page.locator('#tela [data-acao="montaria"]').first().click(); await page.waitForTimeout(500)
  })
  await med('ficha', { inteira: true })
  // a ficha não tem sub-abas: cada ladrilho abre a sua seção na gaveta
  const secoes = await page.locator('#tela .ficha-menu [data-acao="montaria-aba"]').evaluateAll((bs) => bs.map((b) => b.dataset.id))
  for (const id of secoes) {
    await passo(`ficha-${id}`, async () => { await page.locator(`#tela [data-acao="montaria-aba"][data-id="${id}"]`).click(); await page.waitForTimeout(300) })
    await med(`ficha-${id}`)
  }
  await passo('loja2', async () => { await aba('loja'); await page.waitForSelector('#t-loja') })
  await subabas('loja')
  await ctx.close()
}

// ---- susto 1: a sala que larga depois do "Voltar" ----
async function sustoSala() {
  const S = notas.sustos.sala = { passos: [] }
  const { ctx, page } = await abrir('m360')
  try {
    await escolheOPrimeiro(page); await page.waitForSelector('#t-rancho, #t-estabulo')
    S.ouroAntes = (await estado(page)).ouro
    await page.locator('[data-acao="aba"][data-id="correr"]').click(); await page.waitForSelector('#t-correr')
    await page.locator('[data-acao="procurar"]').click(); await page.waitForSelector('#t-largada')
    const t0 = Date.now()
    S.botaoVoltar = await page.locator('#tela [data-acao="voltar"]').first().innerText()
    S.relogioNaSala = await page.locator('.prep-relogio').innerText().catch(() => null)
    await page.waitForTimeout(3000)
    await page.locator('#tela [data-acao="voltar"]').first().click(); await page.waitForTimeout(400)
    S.depoisDoVoltar = { ...(await estado(page)), texto: await texto(page) }
    S.contagemForaDaSala = await page.evaluate(() => !!document.querySelector('[data-prep-s]'))
    await page.screenshot({ path: join(SAIDA, `${ROTULO}-susto-sala-1-correr.png`) })
    // sai para a 1ª aba (Rancho hoje; Estábulo antes)
    const casa = (await page.locator('[data-acao="aba"][data-id="rancho"]').count()) ? 'rancho' : 'estabulo'
    await page.locator(`[data-acao="aba"][data-id="${casa}"]`).click(); await page.waitForTimeout(900)
    S.casa = { aba: casa, texto: await texto(page), contagem: await page.evaluate(() => !!document.querySelector('[data-prep-s]')) }
    await page.screenshot({ path: join(SAIDA, `${ROTULO}-susto-sala-2-casa-antes.png`) })
    await page.waitForFunction((o) => window.__galope.state.gold !== o, S.ouroAntes, { timeout: 20000, polling: 100 })
    S.largouAosS = Math.round((Date.now() - t0) / 100) / 10
    await page.waitForTimeout(700)
    S.depoisDeLargar = { ...(await estado(page)), texto: await texto(page), avisos: await page.locator('#tela .aviso, [role="status"], [role="alert"]').allInnerTexts() }
    await page.screenshot({ path: join(SAIDA, `${ROTULO}-susto-sala-3-casa-depois.png`) })
    await page.locator('[data-acao="aba"][data-id="correr"]').click(); await page.waitForTimeout(600)
    S.correrDepois = { ...(await estado(page)), texto: await texto(page) }
    await page.screenshot({ path: join(SAIDA, `${ROTULO}-susto-sala-4-correr-depois.png`) })
    // e o caminho pelo Estábulo (onde o balão não está)
    S.passos.push('ok')
  } catch (e) { notas.erros.push('[susto sala] ' + e.message.split('\n')[0]) }
  await ctx.close()
}

// ---- susto 2: o treino AFK parado (relógio simulado do Playwright; o save fica no contexto) ----
async function sustoTreino() {
  const T = notas.sustos.treino = {}
  const INICIO = new Date('2026-12-20T12:00:00Z').getTime()
  const comeca = async (page) => {
    await escolheOPrimeiro(page); await page.waitForSelector('#t-rancho, #t-estabulo')
    await page.evaluate(() => { window.__galope.state.ginasios.grama.etapa = 1 })
    await page.locator('[data-acao="aba"][data-id="expedicao"]').click(); await page.waitForSelector('#t-expedicao'); await page.waitForTimeout(500)
    await page.locator('[data-acao="afk-abrir"]').first().click(); await page.waitForSelector('#t-afk')
    const antes = await texto(page)
    await page.locator('[data-acao="afk-escolher"]').first().click(); await page.waitForSelector('#t-afk-escolha')
    const escolha = await texto(page)
    await page.locator('[data-acao="afk-esc-fase"]:not([aria-disabled="true"])').first().click()   // a escolha tem dois passos: o oponente e o cavalo
    await page.locator('[data-acao="afk-esc-comecar"]').click(); await page.waitForSelector('#t-afk')
    return { antes, escolha }
  }
  const volta = async (ctx, horas, agora) => {
    const p2 = await ctx.newPage()
    await p2.clock.install({ time: agora + horas * 3600000 })
    await p2.goto(BASE + 'preview.html', { waitUntil: 'domcontentloaded' })
    await p2.waitForSelector('#t-rancho, #t-estabulo, #t-afk')
    await p2.waitForTimeout(800)
    const r = { ...(await estado(p2)), texto: await texto(p2) }
    return { p2, r }
  }
  // (a) sai da tela do treino 2 s depois de começar e fecha o jogo; volta 3 h depois
  try {
    const { ctx, page } = await abrir('m360', { relogio: INICIO })
    T.telas = await comeca(page)
    await page.waitForTimeout(2000)
    T.aos2s = await texto(page)
    await page.screenshot({ path: join(SAIDA, `${ROTULO}-susto-treino-1-aos-2s.png`) })
    await page.locator('[data-acao="afk-voltar"]').click(); await page.waitForTimeout(500)
    T.saiuPara = (await estado(page)).tela
    T.avisoAoSair = await texto(page)
    const agora = await page.evaluate(() => Date.now())
    await page.close()
    const { p2, r } = await volta(ctx, 3, agora)
    T.volta3h = r
    await p2.screenshot({ path: join(SAIDA, `${ROTULO}-susto-treino-2-volta-3h.png`) })
    await p2.screenshot({ path: join(SAIDA, `${ROTULO}-susto-treino-2-volta-3h-inteira.png`), fullPage: true })
    await ctx.close()
  } catch (e) { notas.erros.push('[susto treino a] ' + e.message.split('\n')[0]) }
  // (b) fica na tela até a medição acabar (quanto leva?) e só então fecha; volta 3 h depois
  try {
    const { ctx, page } = await abrir('m360', { relogio: INICIO })
    await comeca(page)
    const t0 = Date.now()
    await page.waitForFunction(() => /Chance de vitória/.test(document.getElementById('tela').innerText), null, { timeout: 90000, polling: 200 })
    T.medicaoLevouS = Math.round((Date.now() - t0) / 100) / 10
    T.depoisDeMedir = await texto(page)
    await page.screenshot({ path: join(SAIDA, `${ROTULO}-susto-treino-3-medido.png`) })
    const agora = await page.evaluate(() => Date.now())
    await page.close()
    const { p2, r } = await volta(ctx, 3, agora)
    T.volta3hMedido = r
    await p2.screenshot({ path: join(SAIDA, `${ROTULO}-susto-treino-4-volta-3h-medido.png`) })
    await ctx.close()
  } catch (e) { notas.erros.push('[susto treino b] ' + e.message.split('\n')[0]) }
  // (c) a medição anda fora da tela do treino, com o jogo aberto noutra aba do jogo?
  try {
    const { ctx, page } = await abrir('m360', { relogio: INICIO })
    await comeca(page)
    await page.waitForTimeout(1500)
    await page.locator('[data-acao="afk-voltar"]').click(); await page.waitForTimeout(300)
    const lido = () => page.evaluate(() => { const v = window.__galope.state.afk.vagas[0]; return v && v.medida ? v.medida.feitos : null })
    const a = await lido()
    await page.waitForTimeout(8000)
    T.medicaoForaDaTela = { feitosAoSair: a, feitos8sDepois: await lido(), tela: (await estado(page)).tela }
    await ctx.close()
  } catch (e) { notas.erros.push('[susto treino c] ' + e.message.split('\n')[0]) }
}

if (SO.includes('m360')) await jornada('m360')
if (SO.includes('d1280')) await jornada('d1280')
if (SO.includes('sala')) await sustoSala()
if (SO.includes('treino')) await sustoTreino()
await browser.close()
srv.close()
await writeFile(join(SAIDA, `${ROTULO}.json`), JSON.stringify(notas, null, 1))

// resumo no terminal
for (const [perfil, P] of Object.entries(notas.perfis)) {
  console.log(`\n== ${ROTULO} · ${perfil} · carga ${P.cargaMs} ms · chega em: ${P.chegada}`)
  console.log('tela            pal(1ª) pal  núm  ⓘ  ctrl telas | <4,5 de N | botões principais')
  for (const [nome, t] of Object.entries(P.telas)) {
    const b = t.botoes.filter((x) => !x.desligado).map((x) => `${x.txt}@${x.y}:${x.onde}${x.coberto ? '(coberto)' : ''}${x.fixo ? '(fixo)' : ''}`).join(' ; ')
    console.log(`${nome.padEnd(15)} ${String(t.palavras1).padStart(5)} ${String(t.palavras).padStart(5)} ${String(t.numeros).padStart(4)} ${String(t.info).padStart(3)} ${String(t.controles).padStart(4)} ${String(t.telas).padStart(5)} | ${t.abaixo} de ${t.textos} | ${b}`)
  }
}
if (notas.erros.length) console.log('\nERROS:\n' + notas.erros.join('\n'))
console.log('\nsaída: ' + join(SAIDA, `${ROTULO}.json`))
