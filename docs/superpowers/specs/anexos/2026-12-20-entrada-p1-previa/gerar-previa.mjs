// Prévia barata da Entrada do jogo, prioridade 1 (plano: docs/superpowers/plans/2026-12-20-entrada-p1.md).
//   node gerar-previa.mjs [pasta-do-dist]         PREVIA_SO=inicial,correr,sala,fora,largou,treino,resultado,contraste
//   GALOPE_TOOLS=<pasta que tem node_modules/playwright>  (padrão: prototype/tools deste repositório)
// Abre o jogo de verdade (prototype/dist/preview.html), fotografa a tela de hoje, aplica a proposta SÓ na página
// aberta (CSS e DOM postos pelo Playwright) e fotografa de novo. Nada em prototype/src nem em prototype/dist muda.
// Escreve capturas/*.png e medidas-previa.json (as mesmas medidas do medir/medir-entrada.mjs, antes e depois).
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { medirNaPagina } from './medir/medir-na-pagina.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const TOOLS = process.env.GALOPE_TOOLS || resolve(AQUI, '../../../../../prototype/tools')
const { chromium } = createRequire(join(TOOLS, 'package.json'))('playwright')
const DIST = resolve(process.argv[2] || resolve(TOOLS, '../dist'))
const CAP = join(AQUI, 'capturas')
const SO = (process.env.PREVIA_SO || 'inicial,correr,sala,fora,largou,treino,resultado,contraste').split(',')
await mkdir(CAP, { recursive: true })

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json' }
const srv = createServer(async (req, res) => {
  try {
    const arq = resolve(DIST, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (!arq.startsWith(DIST + sep) && arq !== DIST) { res.writeHead(403); return res.end() }
    res.writeHead(200, { 'content-type': TIPOS[extname(arq)] || 'application/octet-stream' }); res.end(await readFile(arq))
  } catch { res.writeHead(404); res.end() }
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${srv.address().port}/`

// ---------------------------------------------------------------------------------------------------------------
// O CSS da prévia. Só usa as cores e as classes que o jogo já tem (variáveis do game.css).
// ---------------------------------------------------------------------------------------------------------------
const CSS = `
/* ---- inicial: os três de uma vez ---- */
.pv-ini-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.pv-ini-topo .logo { margin: 0; flex: 0 1 auto; }
.pv-ini-topo .logo img { height: 44px; width: auto; }
.pv-ini .sub { margin: 4px 0 10px; }
.pv-ini-lista { display: grid; gap: 8px; margin: 0; padding: 0; }
.pv-ini-carta { position: relative; display: grid; grid-template-columns: 96px 1fr; gap: 2px 10px; align-items: center; padding: 8px 10px; text-align: left; cursor: pointer; }
.pv-ini-carta.pv-on { box-shadow: inset 0 0 0 3px var(--ouro), 0 0 0 2px var(--sombra); }
.pv-ini-retrato { grid-row: 1 / span 4; display: block; position: relative; }
.pv-ini-retrato canvas { width: 96px !important; height: 82px !important; display: block; }
.pv-ini-marca { position: absolute; left: -4px; top: -4px; background: var(--ouro); color: var(--tinta); font-family: var(--fonte-9); font-size: var(--t-s); padding: 1px 5px; box-shadow: 0 0 0 2px var(--sombra); }
.pv-ini-carta:not(.pv-on) .pv-ini-marca { display: none; }
.pv-apagado.btn { background: var(--painel-2); color: var(--texto-2); box-shadow: 0 0 0 2px var(--sombra); border-color: transparent; }
.pv-ini-linha { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-right: 44px; }
.pv-ini-linha .cavalo-nome { margin: 0; font-size: var(--t-m); }
.pv-ini-carta p { margin: 0; font-family: var(--fonte-9); font-size: var(--t-s); line-height: 1.3; color: var(--texto-2); }
.pv-ini-carta p b { color: var(--texto); }
.pv-ini-clima { display: flex; flex-wrap: wrap; gap: 0 10px; }
.pv-ini-clima span { white-space: nowrap; }
.pv-ini-carta p .icone { vertical-align: -3px; margin: 0 3px 0 4px; }
.pv-ini-det { position: absolute; right: 2px; top: 2px; }
.pv-ini-escolher { display: none; }
.pv-barra { position: fixed; left: 0; right: 0; bottom: 0; z-index: 6; padding: 10px 16px max(8px, env(safe-area-inset-bottom, 0px)); background: var(--noite); box-shadow: 0 -2px 0 0 var(--sombra); display: grid; gap: 2px; }
.pv-barra .btn--texto { min-height: 36px; font-size: var(--t-s); color: var(--texto-2); }
.pv-ini { padding-bottom: 120px; }
.pv-ajustes { flex: none; }
@media (min-width: 900px) {
  .pv-ini { max-width: 980px; margin: 0 auto; padding-bottom: 0; }
  .pv-ini-topo .logo img { height: 66px; }
  .pv-ini-lista { grid-template-columns: repeat(3, 1fr); gap: 16px; }
  .pv-ini-carta { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 16px; gap: 6px; }
  .pv-ini-clima { justify-content: center; }
  .pv-ini-retrato { grid-row: auto; }
  .pv-ini-retrato canvas { width: 224px !important; height: 192px !important; }
  .pv-ini-linha { justify-content: center; padding: 0; }
  .pv-ini-escolher { display: inline-flex; margin-top: auto; width: 100%; }
  .pv-barra { position: static; background: none; box-shadow: none; justify-items: center; }
  .pv-barra .btn--ouro { display: none; }
  .pv-ini-carta .pv-ini-marca { display: none; }
}
/* ---- inicial, a outra opção: a carta de hoje, curta, com o botão dentro ---- */
.pv-curta .inicial .linha-meta, .pv-curta .inicial dl.status, .pv-curta .inicial .vaga-tipo,
.pv-curta .inicial .afinidade dt:nth-of-type(2), .pv-curta .inicial .afinidade dd.menos-t,
.pv-curta #tela section.tela > p.nota { display: none; }
.pv-curta .codigo-entrada { order: 9; margin: 0; }
.pv-curta .codigo-entrada .btn--texto { min-height: 36px; font-size: var(--t-s); }
.pv-curta #tela section.tela { display: flex; flex-direction: column; }
.pv-curta .tela-cabeca .logo img { height: 44px; width: auto; }
.pv-curta .pv-ajustes { position: absolute; right: 16px; top: 20px; }
/* ---- aba Correr: tudo numa tela, com os três cartões da 1ª visita ---- */
@media (max-width: 899px) {
  .pv-correr .cavalo-cabeca { display: grid; grid-template-columns: 96px 1fr; gap: 10px; align-items: center; }
  .pv-correr .retrato-moldura canvas { width: 96px !important; height: 82px !important; }
}
.pv-correr .titulo--tela { margin-bottom: 0; }
.pv-tres { list-style: none; margin: 8px 0 10px; padding: 0; display: grid; gap: 4px; }
.pv-tres li { display: grid; grid-template-columns: 24px 1fr; gap: 8px; align-items: center; padding: 2px 0; font-family: var(--fonte-9); font-size: var(--t-s); line-height: 1.25; color: var(--texto-2); }
.pv-tres li .icone { width: 24px; height: 24px; image-rendering: pixelated; }
.pv-oculto { display: none !important; }
.pv-veu { position: fixed; inset: 0; z-index: 20; background: rgb(46 34 47 / 0.82); display: grid; align-items: end; padding: 16px; }
.pv-folha { display: grid; gap: 10px; justify-items: center; text-align: center; padding: 16px; }
.pv-folha .icone { width: 48px; height: 48px; image-rendering: pixelated; }
.pv-folha h2 { margin: 0; }
.pv-folha p { margin: 0; color: var(--texto-2); }
.pv-folha-botoes { display: grid; grid-template-columns: auto 1fr; gap: 8px; width: 100%; align-items: center; }
/* ---- sala: sair, resumo de 3 linhas, dobras ---- */
.pv-sair { display: inline-flex; flex-direction: column; align-items: flex-start; line-height: 1.15; text-align: left; padding-top: 4px; padding-bottom: 4px; }
.pv-sair small { font-family: var(--fonte-9); font-size: var(--t-s); color: var(--texto-2); }
.pv-sair small b { color: var(--ouro); }
.pv-resumo { display: grid; gap: 6px; padding: 10px 12px; }
.pv-resumo-linha { display: grid; grid-template-columns: 24px 1fr; gap: 8px; align-items: center; margin: 0; font-family: var(--fonte-9); font-size: var(--t-m); line-height: 1.25; }
.pv-resumo-linha .icone { width: 24px; height: 24px; image-rendering: pixelated; }
.pv-resumo-linha b { color: var(--texto); }
.pv-ruim { color: var(--perda); } .pv-bom { color: var(--ganho); }
.pv-resumo-linha.pv-linha-ruim { box-shadow: -4px 0 0 0 var(--perda); padding-left: 6px; margin-left: 4px; }
.pv-resumo-linha.pv-linha-bom { box-shadow: -4px 0 0 0 var(--ganho); padding-left: 6px; margin-left: 4px; }
.pv-dobra > summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; gap: 8px; font-family: var(--fonte-9); font-size: var(--t-m); color: var(--linha-luz); text-decoration: underline; text-underline-offset: 3px; list-style: none; }
.pv-dobra > summary::-webkit-details-marker { display: none; }
.pv-dobra > summary::before { content: '▸'; text-decoration: none; display: inline-block; }
.pv-dobra[open] > summary::before { content: '▾'; }
/* ---- fora da sala ---- */
.pv-chip-sala { flex: 0 1 auto; min-width: 0; margin-right: auto; padding-left: 8px; padding-right: 8px; background: var(--painel-2); color: var(--texto); box-shadow: inset 0 0 0 2px var(--ouro), 0 0 0 2px var(--sombra); white-space: nowrap; font-family: var(--fonte-9); font-size: var(--t-s); line-height: 1.15; text-align: left; display: grid; align-content: center; }
.pv-chip-sala b { color: var(--ouro-claro); font-variant-numeric: tabular-nums; }
.pv-chip-sala span { display: block; }
.pv-chip-sala.btn { min-height: 40px; height: 40px; padding-top: 0; padding-bottom: 0; align-self: center; margin-top: 0; margin-bottom: 0; }
.pv-bau-linha { display: grid; grid-template-columns: auto 1fr auto; gap: 8px; align-items: center; padding: 2px 8px; }
.pv-bau-linha .btn { min-height: 44px; padding-top: 4px; padding-bottom: 4px; }
.pv-bau-linha b { font-family: var(--fonte-9); font-size: var(--t-m); }
.pv-medindo small { font-family: var(--fonte-9); font-size: var(--t-s); color: var(--texto-2); }
.pv-chip-sala b { font-variant-numeric: tabular-nums; }
.pv-aviso-acoes { display: block; margin-top: 8px; }
.pv-menos { color: var(--perda); font-weight: 700; }
/* ---- treino ---- */
.pv-medindo { display: grid; gap: 4px; color: var(--texto); margin: 6px 0; }
.pv-barra-med { height: 10px; background: var(--sombra); box-shadow: 0 0 0 2px var(--sombra); position: relative; display: block; }
.pv-barra-med > i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--linha-luz); box-shadow: inset 0 2px 0 0 #ffffff, inset 0 -2px 0 0 var(--linha); }
/* ---- resultado ---- */
.pv-como { margin: 10px 0 0; text-align: left; }
.pv-como .rotulo { display: block; margin-bottom: 4px; }
.pv-como ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.pv-como li { display: grid; grid-template-columns: 24px 1fr; gap: 8px; align-items: center; font-family: var(--fonte-9); font-size: var(--t-s); line-height: 1.25; color: var(--texto-2); }
.pv-como li b { color: var(--texto); }
.pv-como li .icone { width: 24px; height: 24px; image-rendering: pixelated; }
.levelup.pv-lv { display: grid; grid-template-columns: 1fr auto; column-gap: 10px; align-items: center; }
.levelup.pv-lv > * { grid-column: 1; }
.levelup.pv-lv > .pv-levelup-btn { grid-column: 2; grid-row: 1 / span 2; margin: 0; }
/* a faixa da sala que largou sozinha: presa acima das abas, sai quando o jogador fecha */
.pv-faixa { position: fixed; left: 0; right: 0; bottom: var(--abas-alt); z-index: 6; display: grid; grid-template-columns: 1fr auto auto; gap: 8px; align-items: center; padding: 8px 12px; background: var(--painel-2); box-shadow: 0 -2px 0 0 var(--sombra), inset 0 2px 0 0 var(--ouro); font-family: var(--fonte-9); font-size: var(--t-s); line-height: 1.25; color: var(--texto); }
.pv-faixa p { margin: 0; }
/* ---- contraste: só a cor do texto muda ---- */
.pv-contraste .app-aba--ativa .app-aba-rotulo { color: var(--ouro-claro); }
.pv-contraste .opcao[aria-pressed="true"] .ouro, .pv-contraste .opcao[aria-pressed="true"] .opcao-nome { color: var(--ouro-claro); }
.pv-contraste .liga--bronze { color: #e6904e; }
.pv-contraste .raia.pv-raia-escura { color: var(--tinta); text-shadow: none; }
.pv-contraste .raia.pv-raia-contorno { text-shadow: 1px 0 0 var(--sombra), -1px 0 0 var(--sombra), 0 1px 0 var(--sombra), 0 -1px 0 var(--sombra); }
`

// ---------------------------------------------------------------------------------------------------------------
// As propostas, aplicadas dentro da página. Cada função mexe só no DOM já desenhado pelo jogo.
// ---------------------------------------------------------------------------------------------------------------
function instalaPV() {
  const PV = (window.PV = { ic: {} })
  const AFIN = { fogo: { bom: 'sol', ruim: 'chuva' }, agua: { bom: 'chuva', ruim: 'nevoa' }, grama: { bom: 'nevoa', ruim: 'sol' } }
  const CLIMA = { sol: 'Sol', chuva: 'Chuva', nevoa: 'Névoa' }
  const q = (s, r) => (r || document).querySelector(s)
  const qa = (s, r) => [...(r || document).querySelectorAll(s)]
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild }
  // os ícones do jogo são <img> com data URL: guarda os que já apareceram, para reusar nas telas seguintes
  PV.colhe = () => { qa('img.icone').forEach((im) => { const c = [...im.classList].find((k) => /^icone--[a-z]+-/.test(k) && !/^icone--n\d/.test(k)); if (c && !PV.ic[c.slice(7)]) PV.ic[c.slice(7)] = im.src }) }
  const ic = (nome) => PV.ic[nome] ? `<img class="icone icone--${nome}" src="${PV.ic[nome]}" alt="" width="16" height="16">` : '<span></span>'
  PV.ic_ = ic
  const marca = () => { if (!q('.pv-marca')) document.body.appendChild(h('<i class="pv-marca" hidden></i>')) }

  // ---- 1. inicial: os três de uma vez (celular) / três cartas curtas com botão (PC) ----
  PV.inicialMarca = (i) => {
    const cs = qa('.pv-ini-carta'); cs.forEach((c, k) => { c.classList.toggle('pv-on', k === i); c.setAttribute('aria-checked', String(k === i)) })
    const b = q('.pv-ini-ok'); b.classList.remove('pv-apagado'); b.removeAttribute('aria-disabled'); b.textContent = 'Escolher ' + cs[i].dataset.nome; return true
  }
  PV.inicialTres = () => {
    PV.colhe(); marca()
    const sec = q('#tela > section')
    const cartas = qa('article.inicial').map((a) => ({
      nome: q('.cavalo-nome', a).textContent.trim(), el: q('.inicial-topo .el', a).outerHTML,
      lema: q('.cavalo-titulo b', a).textContent.trim(), fortes: q('.inicial-fortes', a).innerHTML,
      clima: q('.afinidade dd.mais', a).innerHTML.replace(/\s*\([^)]*\)/, ''), ruim: q('.afinidade dd.menos-t', a).innerHTML.replace(/\s*\([^)]*\)/, ''), canvas: q('canvas.retrato', a)
    }))
    const logo = q('#t-inicial')
    const novo = h(`<div class="pv-ini"><div class="pv-ini-topo"></div>
      <p class="sub">Escolha seu primeiro cavalo. Ele corre sozinho valendo Ouro; você treina, cruza e cria campeões.</p>
      <div class="pv-ini-lista" role="radiogroup" aria-label="Seu primeiro cavalo"></div>
      <div class="pv-barra"><button type="button" class="btn btn--ouro btn--grande pv-ini-ok pv-apagado" aria-disabled="true">Toque num cavalo</button>
      <button type="button" class="btn btn--texto">Tenho um código de progresso</button></div></div>`)
    const topo = q('.pv-ini-topo', novo); topo.appendChild(logo); topo.appendChild(h('<button type="button" class="btn btn--pequeno pv-ajustes">Ajustes</button>'))
    cartas.forEach((c, i) => {
      const li = h(`<div class="caixa pv-ini-carta" role="radio" aria-checked="false" tabindex="${i === 0 ? 0 : -1}" data-nome="${c.nome}">
        <span class="pv-ini-retrato"><span class="pv-ini-marca" aria-hidden="true">✓</span></span>
        <div class="pv-ini-linha"><b class="cavalo-nome">${c.nome}</b>${c.el}</div>
        <p>${c.lema}</p><p>${c.fortes}</p><p class="pv-ini-clima"><span>Bom:${c.clima}</span><span>Ruim:${c.ruim}</span></p>
        <button type="button" class="ajuda pv-ini-det" aria-label="Ver detalhes de ${c.nome}"></button>
        <button type="button" class="btn btn--ouro pv-ini-escolher">Escolher ${c.nome}</button></div>`)
      q('.pv-ini-retrato', li).prepend(c.canvas)
      q('.pv-ini-lista', novo).appendChild(li)
    })
    qa(':scope > *', sec).forEach((e) => e.classList.add('pv-oculto'))
    sec.appendChild(novo)
    scrollTo(0, 0)
  }
  // ---- 1b. inicial, a outra opção: o carrossel de hoje com a carta curta e o botão dentro ----
  PV.inicialCurta = () => {
    marca(); document.body.classList.add('pv-curta')
    q('#tela .tela-cabeca .sub').textContent = 'Escolha seu primeiro cavalo. Ele corre sozinho valendo Ouro; você treina, cruza e cria campeões.'
    qa('article.inicial').forEach((a) => {
      const t = q('.cavalo-titulo', a); [...t.childNodes].forEach((n) => { if (n.nodeType === 3) n.remove() })
      const nome = q('.cavalo-nome', a).textContent.trim()
      q('[data-acao="escolher"]', a).before(h(`<button type="button" class="btn btn--texto">Ver detalhes de ${nome}</button>`))
    })
    q('#tela .tela-cabeca').appendChild(h('<button type="button" class="btn btn--pequeno pv-ajustes">Ajustes</button>'))
    scrollTo(0, 0)
  }

  // ---- 2. aba Correr: tudo numa tela e os três cartões da 1ª visita ----
  PV.correr = (comCartoes) => {
    PV.colhe(); marca(); document.body.classList.add('pv-correr')
    const btn = q('#tela [data-acao="procurar"]'), caixa = btn.closest('.caixa')
    qa('p.nota', caixa).forEach((n) => n.classList.add('pv-oculto'))
    const rot = q('#r-entrada'); if (rot && !q('.ajuda', rot.parentElement)) rot.appendChild(h('<button type="button" class="ajuda" aria-label="Como o pote é dividido?"></button>'))
    if (comCartoes) btn.before(h(`<ol class="pv-tres" aria-label="Antes da primeira corrida">
      <li>${ic('aba-correr')}<span>A sala larga sozinha em 12 s e cobra a entrada.</span></li>
      <li>${ic('cl-chuva')}<span>O clima ajuda ou atrapalha cada elemento.</span></li>
      <li>${ic('moeda-ouro')}<span>Os primeiros colocados dividem o pote.</span></li></ol>`))
  }
  // ---- 2b. a outra opção: folha de três passos ao tocar em "Procurar corrida" ----
  PV.correrFolha = () => {
    PV.colhe(); marca()
    document.body.appendChild(h(`<div class="pv-veu"><section class="caixa pv-folha" role="dialog" aria-label="Antes da primeira corrida">
      <span class="nota">2 de 3</span>${ic('cl-chuva')}<h2 class="titulo">O clima ajuda ou atrapalha</h2>
      <p>Cada elemento tem um clima bom e um ruim. A sala mostra o clima antes de você largar.</p>
      <div class="pv-folha-botoes"><button type="button" class="btn btn--texto">Pular</button><button type="button" class="btn btn--ouro btn--grande">Próximo</button></div></section></div>`))
  }

  // ---- 3. sala: "Sair da sala", resumo de 3 linhas no topo, dicas e conta do pote a um toque ----
  PV.sala = (modo) => {
    PV.colhe(); marca()
    const L = window.__galope.ui.lobby, eu = L.racers[L.playerIdx] || {}
    const nome = q('.programa li.voce .nome').textContent.trim()
    const elCls = [...q('.programa li.voce .el').classList].find((c) => c.startsWith('el--')).slice(4)
    const elNome = q('.programa li.voce .el').textContent.trim()
    const s = (q('[data-prep-s]') || {}).textContent || '12'
    PV.meuEl = elCls
    const sair = q('#tela [data-acao="voltar"]')
    sair.textContent = 'Sair sem cancelar'
    const rel = q('#tela .prep-relogio'); if (rel) rel.innerHTML = `Larga sozinha em <b data-prep-s>${s}</b> s (−${L.fee} de Ouro)`
    // linha 1: o clima para o seu cavalo
    const w = L.cond.weather, af = AFIN[elCls] || {}
    const ver = af.ruim === w ? 'ruim' : af.bom === w ? 'bom' : ''
    const l1 = `<p class="pv-resumo-linha${ver ? ' pv-linha-' + ver : ''}">${ic('cl-' + w)}<span><b>${CLIMA[w] || w}</b>: ${ver ? `<b class="pv-${ver}">${ver}</b>` : 'não muda nada'} para ${nome} (${elNome}). Pode mudar na corrida.</span></p>`
    // linha 2: o que a pista pede (das dicas que a sala já escreve)
    const dicas = qa('.dicas li').map((li) => li.textContent.trim()).filter((t) => !/^Clima|^Dado|Dado da Sorte pode/.test(t))
    const st = [], ft = []
    dicas.forEach((t) => { const m = t.match(/Velocidade|Aceleração|Manobra|Força|Estamina|Garra|Sorte/); if (m && !st.includes(m[0])) { st.push(m[0]); ft.push(t.split(':')[0].toLowerCase()) } })
    const l2 = `<p class="pv-resumo-linha">${ic('pi-' + L.cond.surface)}<span>${L.cond.distance} m${ft.length ? ', ' + ft.slice(0, 2).join(' e ') : ''}${st.length ? `: pede <b>${st.slice(0, 2).join('</b> e <b>')}</b>` : ''}.</span></p>`
    // linha 3: quanto custa e quem recebe
    const pr = qa('.premios .premio').map((p) => q('.ouro span', p).textContent.trim())
    const l3 = `<p class="pv-resumo-linha">${ic('moeda-ouro')}<span>Entrada <b>${L.fee}</b>. Prêmio: ${pr.map((v, i) => `${i + 1}º <b>${v}</b>`).join(' · ')}. Do ${pr.length + 1}º em diante, nada.</span></p>`
    q('#tela .placa').after(h(`<section class="caixa pv-resumo" aria-label="Resumo da sala">${l1}${l2}${l3}</section>`))
    if (modo === 'rec') {
      const ul = q('.dicas'); const d = h(`<details class="pv-dobra"><summary>Ver as ${qa('li', ul).length} dicas da pista</summary></details>`); ul.before(d); d.appendChild(ul)
      const pote = q('#t-pote').closest('.caixa'); const dp = h('<details class="pv-dobra"><summary>Ver a conta do pote</summary></details>')
      qa(':scope > *', pote).filter((e) => e.id !== 't-pote').forEach((e) => dp.appendChild(e)); q('.pv-resumo').appendChild(dp); pote.classList.add('pv-oculto')
      qa('#tela .chips .chip').forEach((c) => { if (/Distância|Piso|Clima inicial/.test(q('.rotulo', c).textContent)) c.classList.add('pv-oculto') })   // o resumo já diz
      const rot = qa('#tela .rotulo').find((e) => /Clima e sorte/i.test(e.textContent))
      if (rot) { const aj = q('.ajuda', rot) || (rot.nextElementSibling && rot.nextElementSibling.matches('.ajuda') ? rot.nextElementSibling : q('.ajuda', rot.parentElement)); if (aj) { q('.pv-resumo-linha span').append(' ', aj) } rot.classList.add('pv-oculto') }
    }
    scrollTo(0, 0)
  }

  // ---- 4. fora da sala, enquanto o relógio conta ----
  PV.foraCorrer = (s) => {
    marca(); const av = qa('#tela p.aviso').find((p) => /continua aberta/.test(p.textContent)); if (!av) return false
    const n = (av.textContent.match(/Páreo n\D*(\d+)/) || [])[1] || '1', fee = (av.textContent.match(/entrada de (\d+)/) || [])[1] || '50'
    av.innerHTML = `Sua sala do Páreo nº ${n} <b>larga sozinha em ${s} s</b> e cobra <b>${fee} de Ouro</b>, mesmo com você fora dela. Não dá para cancelar: os rivais e as condições já estão sorteados.`
    const b = q('#tela [data-acao="procurar"]'); if (b) b.textContent = `Voltar à sala (larga em ${s} s)`
    return true
  }
  PV.foraRancho = (s) => { marca(); const b = q('.rancho-prox-btn'); if (!b) return false; b.firstChild.nodeValue = 'Entrar'; return PV.foraChip(s) }
  PV.foraChip = (s) => {
    marca(); const logo = q('.app-topo .logo-mini'); if (!logo) return false
    logo.classList.add('pv-oculto'); logo.after(h(`<button type="button" class="btn btn--pequeno pv-chip-sala" aria-label="Sua sala larga em ${s} segundos. Voltar à sala."><span>Sala: <b>${s} s</b></span><span>−50 de Ouro ▶</span></button>`)); return true
  }
  // ---- 4b. depois que a sala largou sozinha ----
  PV.avisoLargou = () => {
    marca(); const av = qa('#tela p.aviso').find((p) => /relógio zerou/.test(p.textContent)); if (!av) return false
    const n = (av.textContent.match(/Páreo n\D*(\d+)/) || [])[1] || '1', lugar = (av.textContent.match(/chegou em (\d+)/) || [])[1] || '?'
    av.classList.add('pv-oculto'); document.body.appendChild(h(`<div class="pv-faixa" role="status"><p>O Páreo nº ${n} largou sozinho: <b class="pv-menos">−50 de Ouro</b> de entrada. Você chegou em ${lugar}º.</p><button type="button" class="btn btn--pequeno">Ver</button><button type="button" class="btn btn--pequeno" aria-label="Fechar o aviso">×</button></div>`))
    return true
  }
  PV.chipLargou = () => {
    marca(); const logo = q('.app-topo .logo-mini'); if (!logo) return false
    const av = qa('#tela p.aviso').find((p) => /relógio zerou/.test(p.textContent)); if (av) av.classList.add('pv-oculto')
    logo.classList.add('pv-oculto'); logo.after(h('<button type="button" class="btn btn--pequeno pv-chip-sala pv-chip-largou" aria-label="Sua sala largou sozinha: 50 de Ouro de entrada. Ver a corrida."><span>Sala largou</span><span><b>−50</b> · Ver ▶</span></button>')); return true
  }
  PV.avisoComValor = () => {
    marca(); const av = qa('#tela p.aviso').find((p) => /relógio zerou/.test(p.textContent)); if (!av) return false
    av.innerHTML = av.innerHTML.replace(/largou:/, 'largou sozinho, com <b class="pv-menos">−50 de Ouro</b> de entrada:'); return true
  }
  PV.ranchoLargou = () => { marca(); const f = q('.rancho-prox-frase'); if (!f) return false; f.textContent = 'Sua sala largou sozinha'; return PV.chipLargou() }

  // ---- 5. treino: a medição como barra, com o pedido; a ressalva no "até 8 h"; o baú em cima ----
  PV.treinoMedindo = () => {
    marca(); const c = qa('#tela .afk-chance').find((e) => /Medindo/.test(e.textContent)); if (!c) return false
    const pc = (c.textContent.match(/(\d+)%/) || [])[1] || '10'
    c.innerHTML = `<span class="pv-medindo"><span>Medindo a chance de vitória: deixe o jogo aberto alguns segundos</span><span class="pv-barra-med" role="img" aria-label="Medição ${pc}%"><i style="width:${pc}%"></i></span><small>Antes disso, esta vaga não rende com o jogo fechado.</small></span>`
    const corpo = c.closest('.afk-vaga-corpo'); if (corpo) corpo.after(c)   // a largura toda da vaga, não a coluna estreita
    return true
  }
  PV.treinoTela = () => {
    marca(); const sec = q('#tela .tela--afk'); if (!sec) return false
    const nota = q(':scope > p.nota', sec)
        const bau = q('.afk-bau', sec), vagas = q('#t-afk-vagas'), col = q('[data-acao="afk-coletar"]', sec)
    if (bau && vagas && col && !q('.pv-bau-linha', sec)) { const n = qa('.afk-bau-linha', bau).length; const linha = h(`<section class="caixa pv-bau-linha" aria-label="Baú"><span class="item-icone item-icone--bau" aria-hidden="true"></span><b>Baú: ${n} ${n === 1 ? 'prêmio' : 'prêmios'}</b></section>`); linha.appendChild(col); vagas.closest('.caixa').before(linha) }
    return true
  }
  PV.treinoMedido = () => { marca(); const c = qa('#tela .afk-chance').find((e) => /Chance de vitória/.test(e.textContent)); if (!c) return false; c.appendChild(h('<small class="pv-ja" style="display:block;color:var(--ganho)">Já rende com o jogo fechado (até 8 h).</small>')); return true }
  PV.treinoResumo = () => {
    marca(); const p = qa('#tela p, #tela li, #tela span').find((e) => /ainda não tinha a chance medida/.test(e.textContent) && !e.querySelector('p, li')); if (!p) return false
    const nome = (q('#tela .afk-vaga .cavalo-nome') || {}).textContent || 'seu cavalo'
    p.textContent = `A vaga de ${nome} não rendeu: o jogo fechou antes de terminar de medir a chance de vitória. A medição termina agora, em alguns segundos, com o jogo aberto.`
    return true
  }

  // ---- 6. resultado: "Como foi a corrida" (só fatos da simulação) e o botão dos pontos ----
  PV.resultado = () => {
    PV.colhe(); marca()
    const g = window.__galope, L = g.ui.lobby, sim = L.sim, eu = L.playerIdx
    const nomeDe = (i) => { const r = L.racers[i] || {}; return (r.horse && r.horse.name) || r.name || `raia ${i + 1}` }   // o nome do cavalo, como no pódio
    const meu = L.racers[eu] && L.racers[eu].horse
    const el = (meu && meu.element) || PV.meuEl || 'fogo'
    const af = AFIN[el] || {}
    const tag = (w) => af.ruim === w ? ' <b class="pv-ruim">(ruim)</b>' : af.bom === w ? ' <b class="pv-bom">(bom)</b>' : ''
    let clima = `Clima: <b>${CLIMA[L.cond.weather]}</b>${tag(L.cond.weather)}`
    sim.events.filter((e) => e.type === 'dado' && e.changed).forEach((e) => { clima += ` → <b>${CLIMA[e.weather]}</b>${tag(e.weather)}` })
    const ord = sim.finishOrder, t = sim.finishTimes, pos = ord.indexOf(eu), pagos = g.ui.result.payouts.prizes.length
    const dif = (x, y) => Math.abs(t[x] - t[y]).toFixed(1).replace('.', ',')
    const cheg = pos === 0 ? `Chegou <b>${dif(eu, ord[1])} s</b> à frente de ${nomeDe(ord[1])} (2º)`
      : pos >= pagos ? `Ficou <b>${dif(eu, ord[pagos - 1])} s</b> atrás de ${nomeDe(ord[pagos - 1])} (${pagos}º), o último lugar com prêmio`
      : `Chegou <b>${dif(eu, ord[0])} s</b> atrás de ${nomeDe(ord[0])} (1º)`
    q('#tela dl.balanco').after(h(`<section class="pv-como" aria-label="Como foi a corrida"><span class="rotulo">Como foi a corrida</span><ul>
      <li>${ic('cl-' + sim.weatherFinal) || ic('cl-' + L.cond.weather)}<span>${clima}.</span></li><li>${ic('aba-correr')}<span>${cheg}.</span></li></ul></section>`))
    const lv = q('#tela .levelup .ganhos span')
    if (lv && /pontos? livres?/.test(lv.textContent)) {
      const n = (lv.textContent.match(/\+(\d+)/) || [])[1] || '2'
      lv.textContent = `+${n} ${n === '1' ? 'ponto livre' : 'pontos livres'}`
      q('#tela .levelup').classList.add('pv-lv'); q('#tela .levelup').appendChild(h(`<button type="button" class="btn btn--pequeno pv-levelup-btn">Distribuir</button>`))
    }
    PV.semPremio(); scrollTo(0, 0)
    return { pos: pos + 1, premio: g.ui.result.prize }
  }
  PV.semPremio = () => {
    marca(); const p = qa('#tela p').find((e) => /Pódio sem prêmio/.test(e.textContent)); if (!p) return false
        p.remove(); return true   // a linha da chegada já diz qual foi o último lugar com prêmio
  }

  // ---- 7. contraste: só a cor do texto muda ----
  PV.contraste = () => {
    marca(); document.body.classList.add('pv-contraste')
    const cor = (s) => { const m = s.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]] }
    const lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
    const fundo = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const c = cor(getComputedStyle(e).backgroundColor); if (c[3] > 0.95) return c } return [50, 51, 83, 1] }
    const razao = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
    const hex = (c) => '#' + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const vistos = new Set()
    while (w.nextNode()) {
      const el = w.currentNode.parentElement
      if (!el || vistos.has(el) || !w.currentNode.nodeValue.trim() || el.closest('.sr, [aria-hidden="true"], [disabled], [aria-disabled="true"], canvas')) continue
      vistos.add(el)
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue
      const fg = cor(cs.color), bg = fundo(el); if (razao(fg, bg) >= 4.5) continue
      const raia = el.closest('.raia')
      if (raia) { if (razao([46, 34, 47, 1], bg) >= 4.5) raia.classList.add('pv-raia-escura'); else raia.classList.add('pv-raia-contorno'); continue }
      const b = hex(bg), f = hex(fg)
      if (f === '#f9c22b' && b === '#4d65b4') el.style.color = '#fbff86'              // ouro sobre o azul de destaque
      else if (b === '#4d65b4') el.style.color = '#ffffff'                           // texto de apoio e nome do elemento no destaque
      else if (el.closest('.el') && b === '#484a77') el.style.color = '#ffffff'      // nome do elemento sobre o azul comum
      else if (f === '#9babb2') el.style.color = '#c7dcd0'                           // nota apagada
      else if (el.closest('.liga--bronze')) el.style.color = '#e6904e'
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
const PERFIS = {
  cel: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  pc: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }
}
const browser = await chromium.launch()
const medidas = {}, erros = []

// o <style> do jogo fica no body: o da prévia entra depois dele, para ganhar os empates de especificidade
const poeCss = (page) => page.evaluate((css) => { const st = document.createElement('style'); st.textContent = css; document.body.appendChild(st) }, CSS)

async function abrir(perfil, { relogio = false, simulado = null } = {}) {
  const ctx = await browser.newContext(PERFIS[perfil])
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
  if (!relogio) await page.addInitScript({ content: 'window.__GALOPE_SEM_RELOGIO = true' })
  await page.addInitScript(instalaPV)
  if (simulado) await page.clock.install({ time: simulado })
  await page.goto(BASE + 'preview.html?quadro=3', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#t-inicial, #t-rancho, #t-afk')
  await poeCss(page)
  await Promise.race([page.evaluate(() => document.fonts && document.fonts.ready), new Promise((r) => setTimeout(r, 4000))])
  await page.waitForTimeout(400)
  return { ctx, page }
}
// fotografa a tela e guarda as medidas dela (palavras, ⓘ, botões principais, contraste)
async function foto(page, nome, { inteira = false } = {}) {
  await page.waitForTimeout(150)
  await page.screenshot({ path: join(CAP, nome + '.png'), fullPage: inteira })
  const m = await page.evaluate(medirNaPagina)
  medidas[nome] = {
    palavras1: m.palavras1, palavras: m.palavras, numeros: m.numeros, info: m.info, controles: m.controles, telas: m.telas,
    abaixo45: m.abaixo - m.abaixoDesligado, pares: Object.fromEntries(Object.entries(m.pares).map(([k, v]) => [k, `${v.razao} ×${v.n} ${v.ex[0] || ''}`])),
    botoes: m.botoes.map((b) => `${b.txt} · y ${b.y} · ${b.onde}${b.coberto ? ' · coberto' : ''}${b.desligado ? ' · desligado' : ''}`)
  }
  console.log(`  ${nome}: ${m.palavras1}/${m.palavras} palavras, ${m.info} ⓘ, ${m.telas} telas, ${medidas[nome].abaixo45} abaixo de 4,5 · ${medidas[nome].botoes.join(' | ')}`)
}
const escolher = async (page) => { await page.locator('[data-acao="escolher"]').first().click(); await page.waitForSelector('#t-rancho'); await page.waitForTimeout(600) }
const aba = async (page, id) => { await page.locator(`[data-acao="aba"][data-id="${id}"]`).click(); await page.waitForSelector('#t-' + id); await page.waitForTimeout(300) }
const tenta = async (nome, f) => { try { console.log('[' + nome + ']'); await f() } catch (e) { erros.push(`[${nome}] ${e.message.split('\n')[0]}`); console.log('  ERRO', e.message.split('\n')[0]) } }

// 1. escolha do inicial
if (SO.includes('inicial')) await tenta('inicial', async () => {
  for (const perfil of ['cel', 'pc']) {
    let { ctx, page } = await abrir(perfil)
    await foto(page, `inicial-${perfil}-antes`)
    await page.evaluate(() => window.PV.inicialTres())
    await foto(page, `inicial-${perfil}-rec`)
    if (perfil === 'cel') { await page.evaluate(() => window.PV.inicialMarca(0)); await foto(page, 'inicial-cel-rec-marcada') }
    await ctx.close()
    if (perfil === 'cel') {
      ({ ctx, page } = await abrir(perfil))
      await page.evaluate(() => window.PV.inicialCurta())
      await foto(page, `inicial-${perfil}-opcao`)
      await ctx.close()
    }
  }
})

// 2. aba Correr (1ª visita) e 3. sala
if (SO.includes('correr') || SO.includes('sala') || SO.includes('fora') || SO.includes('resultado') || SO.includes('contraste')) await tenta('correr e sala', async () => {
  for (const perfil of ['cel', 'pc']) {
    const { ctx, page } = await abrir(perfil)
    await page.evaluate(() => window.PV.colhe())
    await escolher(page)
    if (perfil === 'cel') await foto(page, 'rancho-cel-hoje')
    await aba(page, 'correr')
    await foto(page, `correr-${perfil}-antes`)
    if (perfil === 'cel' && SO.includes('contraste')) {
      await page.evaluate(() => window.PV.contraste()); await foto(page, 'contraste-correr-cel-rec')
      await aba(page, 'estabulo'); await aba(page, 'correr')
    }
    await page.evaluate(() => window.PV.correr(true))
    await foto(page, `correr-${perfil}-rec`)
    if (perfil === 'cel') {
      await aba(page, 'estabulo'); await aba(page, 'correr')
      await page.evaluate(() => document.body.classList.remove('pv-correr'))
      await page.evaluate(() => window.PV.correrFolha()); await foto(page, 'correr-cel-opcao')
      await page.evaluate(() => document.querySelector('.pv-veu').remove())
    }
    await page.evaluate(() => document.body.classList.remove('pv-correr'))
    // a sala (relógio desligado pelo gancho de teste: o "12 s" fica parado para a foto)
    await aba(page, 'estabulo'); await aba(page, 'correr')
    await page.locator('[data-acao="procurar"]').click(); await page.waitForSelector('#t-largada'); await page.waitForTimeout(500)
    await foto(page, `sala-${perfil}-antes`)
    if (perfil === 'cel') await page.screenshot({ path: join(CAP, 'sala-cel-antes-inteira.png'), fullPage: true })
    const refaz = async () => { await page.locator('[data-acao="voltar"]').click(); await page.waitForSelector('#t-correr'); await page.locator('[data-acao="procurar"]').click(); await page.waitForSelector('#t-largada'); await page.waitForTimeout(400) }
    if (perfil === 'cel' && SO.includes('contraste')) { await page.evaluate(() => window.PV.contraste()); await page.screenshot({ path: join(CAP, 'contraste-sala-cel-rec-inteira.png'), fullPage: true }); await foto(page, 'contraste-sala-cel-rec'); await page.evaluate(() => document.body.classList.remove('pv-contraste')); await refaz() }
    await page.evaluate(() => window.PV.sala('rec'))
    await foto(page, `sala-${perfil}-rec`)
    if (perfil === 'cel') {
      await page.screenshot({ path: join(CAP, 'sala-cel-rec-inteira.png'), fullPage: true })
      await refaz(); await page.evaluate(() => window.PV.sala('soResumo')); await foto(page, 'sala-cel-opcao')
      await refaz()
      // 4. fora da sala com a sala aberta: a aba Correr, o Rancho e as outras abas
      if (SO.includes('fora')) {
        await page.locator('[data-acao="voltar"]').click(); await page.waitForSelector('#t-correr'); await page.waitForTimeout(300)
        await foto(page, 'fora-correr-cel-antes')
        await page.evaluate(() => { window.PV.correr(false); window.PV.foraCorrer(9) }); await foto(page, 'fora-correr-cel-rec'); await page.evaluate(() => document.body.classList.remove('pv-correr'))
        await aba(page, 'rancho'); await page.waitForTimeout(500)
        await foto(page, 'fora-rancho-cel-antes')
        await page.evaluate(() => window.PV.foraRancho(7)); await foto(page, 'fora-rancho-cel-rec')
        await aba(page, 'estabulo')
        await foto(page, 'fora-estabulo-cel-antes')
        await page.evaluate(() => window.PV.foraChip(5)); await foto(page, 'fora-estabulo-cel-rec')
        await aba(page, 'correr'); await page.locator('[data-acao="procurar"]').click(); await page.waitForSelector('#t-largada'); await page.waitForTimeout(300)
      }
      // 6. resultado: corre até sair um pódio sem prêmio (no máximo 16 corridas) para a frase do 3º lugar
      if (SO.includes('resultado')) {
        let fez = false, sem = false
        for (let i = 0; i < 16 && !(fez && sem); i++) {
          await page.evaluate(() => { window.__galope.state.gold = Math.max(window.__galope.state.gold, 400) })   // só para a prévia não ficar sem entrada
          await page.locator('[data-acao="largar"]').click(); await page.waitForSelector('#btn-pular'); await page.waitForTimeout(700)
          for (let k = 0; k < 8 && !(await page.locator('#t-resultado').count()); k++) { await page.locator('#btn-pular').click().catch(() => {}); await page.waitForTimeout(500) }
          await page.waitForSelector('#t-resultado'); await page.waitForTimeout(900)
          const temSem = await page.evaluate(() => [...document.querySelectorAll('#tela p')].some((e) => /Pódio sem prêmio/.test(e.textContent)))
          if (!fez) { await foto(page, 'resultado-cel-antes'); const r = await page.evaluate(() => window.PV.resultado()); console.log('  resultado', JSON.stringify(r)); await foto(page, 'resultado-cel-rec'); fez = true }
          else if (temSem && !sem) { await foto(page, 'resultado-3o-cel-antes'); await page.evaluate(() => { window.PV.resultado(); window.PV.semPremio() }); await foto(page, 'resultado-3o-cel-rec'); sem = true }
          if (fez && sem) break
          await page.locator('[data-acao="denovo"]').click(); await page.waitForSelector('#t-largada'); await page.waitForTimeout(300)
        }
        if (!sem) erros.push('[resultado] não saiu pódio sem prêmio em 16 corridas')
      }
    }
    await ctx.close()
  }
})

// 4b. a sala que largou sozinha (relógio de verdade ligado): o aviso fora do Rancho e o balão do Rancho
if (SO.includes('largou')) await tenta('largou', async () => {
  const { ctx, page } = await abrir('cel', { relogio: true })
  await escolher(page); await aba(page, 'correr')
  await page.locator('[data-acao="procurar"]').click(); await page.waitForSelector('#t-largada'); await page.waitForTimeout(1500)
  await page.locator('[data-acao="voltar"]').click(); await page.waitForSelector('#t-correr')
  await aba(page, 'estabulo')
  await page.waitForFunction(() => window.__galope.ui.pareoPronto === true, null, { timeout: 30000, polling: 200 })
  await page.waitForTimeout(600)
  await foto(page, 'largou-estabulo-cel-antes')
  console.log('  aviso com valor:', await page.evaluate(() => window.PV.avisoComValor())); await foto(page, 'largou-estabulo-cel-opcao')
  console.log('  chip:', await page.evaluate(() => window.PV.chipLargou())); await foto(page, 'largou-estabulo-cel-rec')
  await aba(page, 'rancho'); await page.waitForTimeout(500)
  await foto(page, 'largou-rancho-cel-antes')
  console.log('  balão:', await page.evaluate(() => window.PV.ranchoLargou())); await foto(page, 'largou-rancho-cel-rec')
  await ctx.close()
})

// 5. treino AFK: medindo, medido, e a volta 3 h depois com a vaga parada
if (SO.includes('treino')) await tenta('treino', async () => {
  const INICIO = new Date('2026-12-20T12:00:00Z').getTime()
  const comeca = async (page) => {
    await escolher(page)
    await page.evaluate(() => { window.__galope.state.ginasios.grama.etapa = 1 })   // só na memória da página: libera o treino
    await aba(page, 'expedicao')
    await page.locator('[data-acao="afk-abrir"]').first().click(); await page.waitForSelector('#t-afk')
    await page.locator('[data-acao="afk-escolher"]').first().click(); await page.waitForSelector('#t-afk-escolha')
    await page.locator('[data-acao="afk-esc-comecar"]').click(); await page.waitForSelector('#t-afk')
  }
  // a tela redesenha a cada tique: aplica e fotografa, repetindo até a marca da proposta sobreviver à foto
  const comProposta = async (page, nome, aplica) => {
    for (let i = 0; i < 8; i++) {
      await page.evaluate(aplica)
      await page.screenshot({ path: join(CAP, nome + '.png') })
      if (await page.evaluate(() => !!document.querySelector('.pv-medindo, .pv-feito'))) { const m = await page.evaluate(medirNaPagina); medidas[nome] = { palavras1: m.palavras1, palavras: m.palavras, botoes: m.botoes.map((b) => `${b.txt} · y ${b.y} · ${b.onde}${b.coberto ? ' · coberto' : ''}`) }; console.log('  ' + nome, JSON.stringify(medidas[nome])); return }
    }
    erros.push(`[treino] a proposta não ficou na foto ${nome}`)
  }
  const para = async (page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 50)
  const medido = (page) => page.waitForFunction(() => /Chance de vitória/.test(document.getElementById('tela').innerText), null, { timeout: 90000, polling: 200 })
  {
    const { ctx, page } = await abrir('cel', { simulado: INICIO })   // hoje
    await comeca(page); await page.waitForTimeout(1200)
    await foto(page, 'treino-medindo-cel-antes')
    await medido(page); await page.waitForTimeout(300)
    await foto(page, 'treino-medido-cel-antes')
    await ctx.close()
  }
  {
    const { ctx, page } = await abrir('cel', { simulado: INICIO })   // proposta
    await comeca(page); await page.waitForTimeout(1200)
    await para(page); await page.waitForTimeout(200)
    await comProposta(page, 'treino-medindo-cel-rec', () => { window.PV.treinoTela(); window.PV.treinoMedindo() })
    await page.clock.resume(); await medido(page); await page.waitForTimeout(300)
    await para(page); await page.waitForTimeout(200)
    await comProposta(page, 'treino-medido-cel-rec', () => { window.PV.treinoTela(); window.PV.treinoMedido(); document.querySelector('#tela .tela--afk').classList.add('pv-feito') })
    await ctx.close()
  }
  {
    const { ctx, page } = await abrir('cel', { simulado: INICIO })
    await comeca(page); await page.waitForTimeout(2000)
    await page.locator('[data-acao="afk-voltar"]').click(); await page.waitForTimeout(400)
    const agora = await page.evaluate(() => Date.now())
    await page.close()
    const p2 = await ctx.newPage()
    await p2.addInitScript(instalaPV)
    await p2.clock.install({ time: agora + 3 * 3600000 })
    await p2.goto(BASE + 'preview.html?quadro=3', { waitUntil: 'domcontentloaded' })
    await p2.waitForSelector('#t-rancho, #t-afk'); await poeCss(p2); await p2.waitForTimeout(900)
    await foto(p2, 'treino-volta-cel-antes')
    for (let i = 0; i < 8; i++) {
      await para(p2); await p2.waitForTimeout(150); const ok = await p2.evaluate(() => { window.PV.treinoMedindo(); return window.PV.treinoResumo() }); await p2.screenshot({ path: join(CAP, 'treino-volta-cel-rec.png') })
      if (ok && await p2.evaluate(() => /não rendeu: o jogo fechou/.test(document.getElementById('tela').innerText))) break
      await p2.clock.resume()
    }
    await ctx.close()
  }
})

await browser.close(); srv.close()
await writeFile(join(AQUI, 'medidas-previa.json'), JSON.stringify({ dist: 'prototype/dist (main 1685d93f)', medidas, erros }, null, 1))
console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'sem erros')
