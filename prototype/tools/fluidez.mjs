// Fluidez das trocas de tela: quanto tempo de CPU cada troca leva do toque até a tela nova pintada (e a parede, só informação).
//   node tools/fluidez.mjs                 -> imprime a tabela (mediana de 5 rodadas)
//   node tools/fluidez.mjs --teto 30       -> idem, e sai com código 1 se alguma troca (a carga não conta) passar de 30 ms de CPU
//   node tools/fluidez.mjs --rodadas 9     -> mais rodadas (a mediana oscila menos)
//   node tools/fluidez.mjs --arquivo X.html -> mede outro build (ex.: o de um commit antigo, para comparar)
//   node tools/fluidez.mjs --json          -> a medição em JSON (para guardar o "antes")
//   node tools/fluidez.mjs --sem-aquecer   -> não espera o aquecimento das telas (o toque logo que o jogo abre)
//   node tools/fluidez.mjs --freio 4       -> CPU 4× mais lenta (CDP Emulation.setCPUThrottlingRate), para ver a parede
//                                             de um celular simples; a coluna de CPU só vale sem freio (ver abaixo)
// Cenário: Chromium do Playwright sem freio de CPU (desde 2026-12-21; ver "cpu" abaixo), janela 360 × 780 com
// deviceScaleFactor 3, dist/jogo-dev.html com o save DEV novo (cada rodada num contexto novo: localStorage vazio), e, por
// cima dele, o "save de quem já joga": 8 montarias no estábulo (cópias da inicial), state.gold = 5000, a mochila cheia e o Ginásio da Grama
// na etapa 2 (o Estábulo é desenhado de novo com elas antes de medir, como na carga de quem já as tem). A medição começa
// depois de o aquecimento das telas acabar (game.js, aqueceTelas: uns 3 s depois da carga neste perfil; --sem-aquecer
// mede sem esperar). As trocas, em ordem, estão em TROCAS. Dois tipos:
//   'troca'  — do click() até o 2º requestAnimationFrame depois dele (a tela nova pintada). É o número que tem meta.
//   'viagem' — a troca que acontece no meio de uma animação (zoom e íris entre o mapa-múndi e a trilha): o número é o
//              pior intervalo entre dois quadros seguidos do toque até a animação acabar (o engasgo que o jogador vê; um
//              quadro sem engasgo dá ~17 ms). "resposta" é do toque ao 2º quadro e "total" é a viagem inteira.
// "cpu" é o número que o bloco "fluidez" do ui-test confere (2026-12-20): o TEMPO DE CPU da thread principal da página
// (o `tdur` das tarefas no trace do Chromium), que não soma a preempção do sistema. Numa 'troca', é a
// soma da CPU das tarefas da página do toque ao 2º quadro; numa 'viagem', a maior tarefa do toque ao fim da animação (o
// engasgo, como o bloco largada-engasgo). "quadro" segue em tempo de parede, só como informação: varia com a carga da
// máquina (no check.sh de 2026-12-20 o Estábulo deu 142 ms contra um teto de 130 sem o jogo ter piorado).
// Por que sem freio (2026-12-21, ramo fix/ci-rancho): o freio de CPU do Chromium não para a thread do mesmo jeito em
// todo sistema. No Windows ela fica parada sem gastar CPU (aqui, com freio de 4×, a troca do Rancho dá ~26 ms de CPU e
// ~117 de parede). No Linux o freio manda um sinal e o tratador GIRA enquanto a thread devia estar parada
// (content/renderer/devtools/devtools_cpu_throttler.cc: `while (Acquire_Load(&suspended_)) { }`), e esse giro conta
// como CPU da própria thread: no CI #42 a mesma troca deu 119 ms de "CPU" e 108 de parede, ~4× a CPU de verdade. Sem
// freio, a CPU é a mesma nos dois (aqui, rancho 34 sem freio e 38 com, na mesma hora) e os tetos, calibrados no
// Windows com freio, continuam valendo.
// "js" é só o tempo do tratador do toque (montar o HTML e o 1º desenho dos canvas); "imagens" é até as <img> da tela
// decodificarem (só informação). A carga é do início da navegação até o 2º quadro depois de o título do Estábulo aparecer.
// Também exporta medirFluidez(browser, url, rodadas, semAquecer, init, freio), que o bloco "fluidez" do tools/ui-test.mjs
// usa (sem freio; o resultado diz o freio usado).
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const ABA = (id) => `[data-acao="aba"][data-id="${id}"]`

// [nome, rótulo, seletor do toque, seletor que prova a chegada, tipo]; tipo 'prepara' é um toque que não é medido
export const TROCAS = [
  ['correr', 'aba Correr', ABA('correr'), '#t-correr', 'troca'],
  ['expedicao', 'aba Expedição (mapa-múndi)', ABA('expedicao'), '#t-expedicao', 'troca'],
  ['viagem', 'viagem ao ginásio (mapa → trilha)', '[data-acao="ginasio-abrir"][data-id="grama"]', '#t-ginasio', 'viagem'],
  // a trilha: tocar noutra parada redesenha a tela com a barra dela; depois volta à da vez (sem medir)
  ['parada', 'escolher outra parada na trilha', '.mapa-alvo--parada[data-id="4"]', '.exp-acao[data-parada="4"]', 'troca'],
  ['', '', '[data-acao="ginasio-vez"]', '.exp-acao[data-estado="proxima"]', 'prepara'],
  ['preparo', 'abrir o preparo da etapa', '[data-acao="ginasio-etapa"][aria-current="step"]', '#t-etapa', 'troca'],
  ['voltar', 'voltar do preparo à trilha', '[data-acao="ginasio-voltar"]', '#t-ginasio', 'troca'],
  ['', '', '[data-acao="ginasio-etapa"][aria-current="step"]', '#t-etapa', 'prepara'],
  // o time já abre sugerido e cheio (2026-12-24): tira um cavalo (sem medir) e mede pôr outro, até encher de novo
  ['', '', '[data-acao="ginasio-time"][aria-pressed="true"]', '[data-acao="ginasio-time"][aria-pressed="false"]:not([aria-disabled="true"])', 'prepara'],
  ['time', 'pôr um cavalo no time (mesma tela)', '[data-acao="ginasio-time"][aria-pressed="false"]:not([aria-disabled="true"])', '.gin-time:not(:has([aria-pressed="false"]:not([aria-disabled="true"])))', 'troca'],
  ['desafio', 'Desafiar → tela do duelo', '[data-acao="ginasio-desafiar"]', '#t-desafio', 'troca'],
  ['resumo', 'Pular para o resultado → resultado', '[data-acao="ginasio-pular-tudo"]', '#t-resumo', 'troca'],
  ['trilha', 'resultado → trilha', '[data-acao="ginasio-resumo"][data-id="trilha"]', '#t-ginasio', 'troca'],
  ['volta-mapa', 'voltar da trilha ao mapa-múndi', '[data-acao="ginasio-voltar"]', '#t-expedicao', 'viagem'],
  // o Haras é subtela desde o Rancho A4 (plano 2026-12-20-rancho-a4, Tarefa 3): abre pelo prédio dele, a partir do Rancho
  ['', '', ABA('rancho'), '#t-rancho', 'prepara'],
  ['haras', 'prédio do Haras (a partir do Rancho)', '[data-acao="rancho-predio"][data-id="haras"]', '#t-haras', 'troca'],
  ['loja', 'aba Loja', ABA('loja'), '#t-loja', 'troca'],
  ['loja-pecas', 'Loja → Peças', '[data-acao="loja-tab"][data-id="pecas"]', '[data-acao="loja-tab"][data-id="pecas"][aria-pressed="true"]', 'troca'],
  ['loja-pedras', 'Loja → Pedras', '[data-acao="loja-tab"][data-id="pedras"]', '[data-acao="loja-tab"][data-id="pedras"][aria-pressed="true"]', 'troca'],
  ['', '', '[data-acao="loja-tab"][data-id="pecas"]', '[data-acao="loja-tab"][data-id="pecas"][aria-pressed="true"]', 'prepara'],
  ['loja-ficha', 'Loja → ficha do produto', '#tela .loja-topo', '#tela .gaveta-fundo', 'troca'],
  ['', '', '#tela .gaveta-x', '#tela:not(:has(.gaveta-fundo))', 'prepara'],
  ['mochila', 'Loja → Mochila', '[data-acao="loja-parte"][data-id="mochila"]', '[data-acao="loja-parte"][data-id="mochila"][aria-pressed="true"]', 'troca'],
  ['moch-item', 'Mochila → ficha do item', '#tela .moch-cel', '#tela .gaveta-fundo', 'troca'],
  ['', '', '#tela .gaveta-x', '#tela:not(:has(.gaveta-fundo))', 'prepara'],
  // a aba Rancho (Rancho A4, Tarefa 10): depois da Mochila, que precisa da Loja na tela
  ['rancho', 'aba Rancho', ABA('rancho'), '#t-rancho', 'troca'],
  ['estabulo', 'aba Estábulo (8 montarias)', ABA('estabulo'), '#t-estabulo', 'troca'],
  ['ficha', 'abrir a ficha de um cavalo', '[data-acao="montaria"]', '#t-montaria', 'troca'],
  // a ficha abre no menu; a seção e o menu têm alturas de cena diferentes, assadas no aquecimento (fichaPasso)
  ['ficha-secao', 'abrir Pontos pelo menu', '[data-acao="montaria-aba"][data-id="status"]', '[data-ficha-secao="status"]', 'troca'],
  ['ficha-fechar', 'fechar a gaveta', '[data-acao="montaria-fechar"]', '.ficha-tela:not(.ficha-tela--aberta)', 'troca'],
  ['ficha-voltar', 'voltar da ficha ao Estábulo', '[data-acao="montaria-voltar"]', '#t-estabulo', 'troca'],
  ['perfil', 'abrir o Perfil', '[data-acao="perfil"]', '#t-perfil', 'troca'],
  ['perfil-voltar', 'voltar do Perfil', '[data-acao="perfil-voltar"]', '#t-estabulo', 'troca'],
  ['expedicao2', 'aba Expedição (2ª vez)', ABA('expedicao'), '#t-expedicao', 'troca'],
  // o Treino por último: com um cavalo na vaga, a corrida ao vivo e a medição da chance passam a correr por baixo das trocas
  ['treino', 'abrir o Treino', '[data-acao="afk-abrir"]', '#t-afk', 'troca'],
  ['', '', '[data-acao="afk-escolher"]', '#t-afk-escolha', 'prepara'],
  ['', '', '[data-acao="afk-esc-fase"]:not([aria-disabled="true"])', '[data-acao="afk-esc-comecar"]', 'prepara'],
  ['', '', '[data-acao="afk-esc-comecar"]', '[data-acao="gaveta-abrir"][data-id="afk-vaga-0"]', 'prepara'],
  ['vaga', 'abrir a gaveta da vaga', '[data-acao="gaveta-abrir"][data-id="afk-vaga-0"]', '.gaveta[data-gaveta="afk-vaga-0"]', 'troca']
]
export const MEDIDAS = TROCAS.filter((t) => t[4] !== 'prepara')

const mediana = (xs) => { const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2) }

// o toque e a medição, dentro da página
/* c8 ignore next */
async function tocaEMede([sel, chega, tipo, marca]) {
  const el = document.querySelector(sel)
  if (!el) return { erro: 'sem ' + sel }
  const quadro = () => new Promise((ok) => requestAnimationFrame(() => ok(performance.now())))
  // as marcas no trace (console.timeStamp) delimitam a janela da medida em CPU: fz-ini antes do toque, fz-q2 no 2º quadro
  // e fz-fim no fim da viagem
  console.timeStamp('fz-ini:' + marca)
  const t = performance.now()
  el.click()
  const js = performance.now() - t
  const q1 = await quadro(), q2 = await quadro()
  console.timeStamp('fz-q2:' + marca)
  const r = { js: Math.round(js), quadro: Math.round(q2 - t) }
  if (tipo === 'viagem') {
    // a viagem: quadro a quadro até a tela de chegada estar lá e nenhum canvas estar mais na animação (ou 3 s)
    const naViagem = () => [...document.querySelectorAll('#tela canvas[data-viagem]')].some((c) => c.getAttribute('data-viagem'))
    let ant = q2, pior = Math.max(q1 - t, q2 - q1), calmos = 0
    while (ant - t < 3000 && calmos < 4) {
      const agora = await quadro()
      pior = Math.max(pior, agora - ant)
      ant = agora
      calmos = document.querySelector(chega) && !naViagem() ? calmos + 1 : 0
    }
    r.resposta = r.quadro
    r.quadro = Math.round(pior)
    r.total = Math.round(ant - t)
    console.timeStamp('fz-fim:' + marca)
  }
  if (!document.querySelector(chega)) return { erro: 'a troca não chegou em ' + chega }
  await Promise.all([...document.querySelectorAll('#tela img')].map((i) => i.decode().catch(() => {})))
  r.imagens = Math.round(performance.now() - t)
  return r
}

// o "save de quem já joga" por cima do save DEV novo (na página): 8 montarias, Ouro e o Ginásio da Grama na etapa 2
/* c8 ignore next */
function preparaSave() {
  const g = window.__galope, st = g.state
  st.gold = 5000
  Object.keys(st.mochila).forEach((id) => { st.mochila[id] = 5 })   // a mochila cheia: o caso pesado da grade (2026-12-28)
  Object.assign(st.ginasios.grama, { etapa: 2 })
  const nomes = ['Aurora', 'Trovão', 'Faísca', 'Neblina', 'Cometa', 'Jurema', 'Tição']
  for (let i = 0; st.mounts.length < 8; i++) {
    const c = JSON.parse(JSON.stringify(st.mounts[0]))
    c.uid = 'm' + st.nextUid; st.nextUid += 1
    c.name = nomes[i % nomes.length]; c.level = 3 + i * 2
    Object.keys(c.equip || {}).forEach((k) => { c.equip[k] = null })
    st.mounts.push(c)
  }
  st.stableSlots = Math.max(st.stableSlots, st.mounts.length)
}

// o tempo de CPU de cada tarefa (o `tdur` do trace). O Chromium às vezes não põe o `tdur` nas tarefas minúsculas (medido em
// 2026-12-22, depois de reiniciar o computador: 16 de ~1500, todas de 1 a 3 µs): nelas vale a duração de parede (`dur`),
// que nunca é menor que a CPU. A conta só pode errar para mais: o teste pode reprovar à toa, nunca aprovar à toa. Se as
// tarefas sem `tdur` passam de 10% do tempo da janela, a medida já seria de parede, não de CPU: falha e diz quanto falta.
export const SEM_TDUR_MAX = 0.1
export function comCpu(tarefas, quem) {
  const sem = tarefas.filter((e) => !(e.tdur >= 0)), soma = (xs) => xs.reduce((s, e) => s + (e.dur || 0), 0)
  if (!tarefas.length || sem.length === tarefas.length || sem.some((e) => !(e.dur >= 0)) || soma(sem) > SEM_TDUR_MAX * soma(tarefas))
    throw new Error(`${quem}: o trace não trouxe as tarefas com tempo de CPU (${sem.length} de ${tarefas.length} sem ele, ${soma(sem)} de ${soma(tarefas)} µs de parede)`)
  return tarefas.map((e) => (e.tdur >= 0 ? e : { ...e, tdur: e.dur }))
}

// a CPU de cada troca, a partir do trace da rodada: as tarefas de nível de cima da thread principal da página (a das
// marcas) que se sobrepõem à janela da troca. 'troca': a soma da CPU, de fz-ini a fz-q2; 'viagem': a maior tarefa, de
// fz-ini a fz-fim. Devolve { marca: { cpu, cpuTarefas } }
export function cpuDoTrace(evs) {
  const marcas = {}
  for (const e of evs) {
    const m = e.name === 'TimeStamp' && e.args && e.args.data && /^fz-(ini|q2|fim):(.+)$/.exec(e.args.data.message || '')
    if (m) (marcas[m[2]] ||= { pid: e.pid, tid: e.tid })[m[1]] = e.ts
  }
  const porThread = new Map()
  for (const e of evs) {
    if (e.ph !== 'X' || (e.name !== 'ThreadControllerImpl::RunTask' && e.name !== 'RunTask')) continue
    const k = e.pid + ':' + e.tid
    if (!porThread.has(k)) porThread.set(k, [])
    porThread.get(k).push(e)
  }
  // só as de nível de cima: uma tarefa dentro de outra (laço aninhado) não conta duas vezes
  for (const [k, xs] of porThread) {
    xs.sort((a, b) => a.ts - b.ts)
    const cima = []
    for (const e of xs) if (!cima.length || e.ts >= cima[cima.length - 1].ts + cima[cima.length - 1].dur) cima.push(e)
    porThread.set(k, cima)
  }
  const r = {}
  for (const [marca, m] of Object.entries(marcas)) {
    const fim = m.fim ?? m.q2
    if (m.ini == null || fim == null) throw new Error(`fluidez: o trace não trouxe as marcas da troca ${marca}`)
    const tarefas = comCpu((porThread.get(m.pid + ':' + m.tid) || []).filter((e) => e.ts + e.dur >= m.ini && e.ts <= fim), `fluidez: troca ${marca}`)
    const soma = tarefas.reduce((s, e) => s + e.tdur, 0), maior = tarefas.reduce((x, e) => Math.max(x, e.tdur), 0)
    r[marca] = { cpu: Math.round((m.fim != null ? maior : soma) / 1000), cpuTarefas: tarefas.length }
  }
  return r
}

// uma rodada: contexto novo, carga, e as trocas em sequência. Devolve { carga, trocas: { nome: { quadro, js, imagens, ... } } }
async function rodada(browser, url, semAquecer, init, freio) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3 })
  if (init) await ctx.addInitScript(init)
  try {
    const pg = await ctx.newPage()
    const erros = []
    pg.on('pageerror', (e) => erros.push(e.message))
    const cdp = await ctx.newCDPSession(pg)
    if (freio !== 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: freio })
    // a carga, medida dentro da página: o título da 1ª tela aparece e mais dois quadros (o Rancho desde o Rancho A4; o
    // Estábulo num build de antes dele, como o da main na comparação com --arquivo)
    await pg.addInitScript(() => {
      const ob = new MutationObserver(() => {
        if (!document.getElementById('t-rancho') && !document.getElementById('t-estabulo')) return
        ob.disconnect()
        requestAnimationFrame(() => requestAnimationFrame(() => { window.__fluidezCarga = performance.now() }))
      })
      ob.observe(document, { childList: true, subtree: true })
    })
    await pg.goto(url)
    await pg.waitForFunction(() => window.__fluidezCarga > 0, null, { timeout: 30000 })
    const carga = Math.round(await pg.evaluate(() => window.__fluidezCarga))
    // os moldes chegam depois e redesenham a tela: espera, e deixa a página assentar
    await pg.waitForFunction(() => window.Sprites && window.Sprites.moldsReady === true, null, { timeout: 15000 }).catch(() => {})
    await pg.evaluate(preparaSave)
    // a aba Estábulo (o jogo abre no Rancho), agora com as 8 montarias (como na carga de quem já as tem): não é medido
    await pg.evaluate(async (sel) => { document.querySelector(sel).click(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))) }, ABA('estabulo'))
    // o aquecimento das telas (game.js, aqueceTelas) roda em tempo ocioso depois da carga: a medição espera ele acabar,
    // como o jogador que olha o Estábulo uns segundos antes do 1º toque (`aquecido` diz em quanto tempo acabou, em ms
    // desde a navegação; null num build sem aquecimento, que só espera o tempo de sempre)
    let aquecido = null
    if (!semAquecer && await pg.evaluate(() => typeof window.__galope.aquecido === 'function')) {
      await pg.waitForFunction(() => window.__galope.aquecido() === true, null, { timeout: 30000 })
      aquecido = Math.round(await pg.evaluate(() => performance.now()))
    }
    await pg.waitForTimeout(500)
    const trocas = {}
    await browser.startTracing(pg, { categories: ['toplevel', 'devtools.timeline', '__metadata'] })
    let tr
    try {
      for (const [nome, , sel, chega, tipo] of TROCAS) {
        const r = await pg.evaluate(tocaEMede, [sel, chega, tipo, nome || 'prepara'])
        if (r.erro) throw new Error(`fluidez: ${nome || sel}: ${r.erro}`)
        if (tipo !== 'prepara') trocas[nome] = r
        await pg.waitForTimeout(400)   // o desenho adiado (o que ficou fora da tela) termina antes da próxima troca
      }
    } finally {
      tr = JSON.parse((await browser.stopTracing()).toString('utf8'))
    }
    const cpu = cpuDoTrace(tr.traceEvents || tr)
    for (const nome of Object.keys(trocas)) {
      if (!cpu[nome]) throw new Error(`fluidez: o trace não trouxe a troca ${nome}`)
      Object.assign(trocas[nome], cpu[nome])
    }
    if (erros.length) throw new Error('fluidez: erro na página: ' + erros.join(' | '))
    return { carga, aquecido, trocas }
  } finally {
    await ctx.close()
  }
}

// mede `rodadas` vezes e devolve as medianas: { carga, trocas: { nome: { quadro, js, imagens, ... } }, rodadas: [...] }
// semAquecer: não espera o aquecimento (o jogador que toca logo que o jogo abre); init: um script posto em cada página
// antes da carga (só para provar o teste: UI_FLUIDEZ_INIT do bloco fluidez); freio: quantas vezes mais lenta a CPU
// (1, o padrão: sem freio; a CPU medida com freio só vale no Windows, ver o topo)
export async function medirFluidez(browser, url, rodadas = 5, semAquecer = false, init, freio = 1) {
  if (!(freio >= 1)) throw new Error('fluidez: o freio precisa ser 1 ou mais')
  const todas = []
  for (let i = 0; i < rodadas; i++) todas.push(await rodada(browser, url, semAquecer, init, freio))
  const trocas = {}
  for (const [nome] of MEDIDAS) {
    trocas[nome] = {}
    for (const k of Object.keys(todas[0].trocas[nome])) trocas[nome][k] = mediana(todas.map((r) => r.trocas[nome][k]))
  }
  const aq = todas.map((r) => r.aquecido).filter((x) => x != null)
  return { carga: mediana(todas.map((r) => r.carga)), aquecido: aq.length ? mediana(aq) : null, trocas, rodadas: todas, freio }
}

export function tabelaFluidez(m) {
  const linhas = ['| Troca | ms de CPU | ms de parede (toque → tela pintada) | js | até as imagens | obs. |', '|---|---|---|---|---|---|', `| carga da página até o Estábulo | | ${m.carga} | | | ${m.aquecido != null ? `aquecimento das telas pronto aos ${m.aquecido} ms` : ''} |`]
  for (const [nome, rotulo, , , tipo] of MEDIDAS) {
    const v = m.trocas[nome]
    linhas.push(`| ${rotulo} | ${v.cpu} | ${v.quadro} | ${v.js} | ${v.imagens} | ${tipo === 'viagem' ? `CPU: maior tarefa; parede: pior quadro da animação; resposta ${v.resposta} ms, viagem ${v.total} ms` : ''} |`)
  }
  return linhas.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : undefined }
  const teto = arg('--teto') !== undefined ? Number(arg('--teto')) : null
  const rodadas = Math.max(1, Math.floor(Number(arg('--rodadas')) || 5))
  const arquivo = resolve(arg('--arquivo') || join(AQUI, '..', 'dist', 'jogo-dev.html'))
  if (teto !== null && !(teto > 0)) { console.error('--teto precisa de um número de ms'); process.exit(2) }
  const freio = arg('--freio') !== undefined ? Number(arg('--freio')) : 1
  if (!(freio >= 1)) { console.error('--freio precisa de um número, 1 ou mais'); process.exit(2) }
  const { chromium } = createRequire(import.meta.url)('playwright')
  const browser = await chromium.launch()
  let m
  try {
    m = await medirFluidez(browser, pathToFileURL(arquivo).href, rodadas, process.argv.includes('--sem-aquecer'), undefined, freio)
  } finally {
    await browser.close()
  }
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ freio: m.freio, carga: m.carga, aquecido: m.aquecido, trocas: m.trocas }))
  } else {
    console.log(`Fluidez (${arquivo}; ${freio === 1 ? 'sem freio de CPU' : `CPU ${freio}× mais lenta (a CPU só vale no Windows)`}, 360 × 780, dpr 3; mediana de ${rodadas} rodadas)\n`)
    console.log(tabelaFluidez(m))
  }
  if (teto !== null) {
    const acima = MEDIDAS.filter(([nome]) => m.trocas[nome].cpu > teto).map(([nome, rotulo]) => `${rotulo}: ${m.trocas[nome].cpu} ms de CPU`)
    if (acima.length) { console.log(`\nACIMA DO TETO de ${teto} ms:\n  ` + acima.join('\n  ')); process.exit(1) }
    console.log(`\nOK: todas as trocas em ${teto} ms de CPU ou menos`)
  }
}
