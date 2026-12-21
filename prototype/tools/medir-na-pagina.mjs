// A medição que roda dentro da página (palavras, ⓘ, botões principais e contraste). Usada pelo medir-entrada.mjs
// e pelo bloco entrada-metas do ui-test.mjs. Não depende de nada fora do navegador.
// ---- a medida de uma tela (roda dentro da página) ----
export function medirNaPagina() {
  const vw = innerWidth, vh = innerHeight
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) }
  const cor = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return [0, 0, 0, 0]; const p = m[1].split(/[ ,/]+/).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] }
  const sobre = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1)
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  const visivel = (el) => {
    const d = el.closest('details:not([open])'); if (d && !el.closest('summary')) return false   // seção fechada: só o resumo é lido
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false
      if (e.classList.contains('sr') || e.getAttribute('aria-hidden') === 'true' || e.hidden) return false
    }
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  // o fundo sólido mais próximo (camadas com transparência somam); imagem = há background-image no caminho
  const fundo = (el) => {
    let pilha = [], imagem = false
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e), c = cor(cs.backgroundColor)
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && !pilha.some((p) => p[3] === 1)) imagem = true
      if (c[3] > 0) { pilha.push(c); if (c[3] === 1) break }
    }
    let base = [255, 255, 255, 1]
    for (let i = pilha.length - 1; i >= 0; i--) base = sobre(pilha[i], base)
    return { c: base, imagem }
  }
  const tela = document.getElementById('tela') || document.body
  const rolo = document.scrollingElement || document.documentElement
  const out = { palavras: 0, palavras1: 0, numeros: 0, numeros1: 0, texto: [], textos: 0, abaixo: 0, abaixoGrande: 0, abaixoDesligado: 0, pares: {} }
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const rg = document.createRange()
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim()
    const el = n.parentElement
    if (!t || !el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE)$/.test(el.tagName) || !visivel(el)) continue
    rg.selectNodeContents(n)
    const r = rg.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    const na1 = r.top < vh && r.bottom > 0 && r.left < vw && r.right > 0
    const toks = t.split(' ')
    const pal = toks.filter((k) => /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(k)).length
    const num = toks.filter((k) => /\d/.test(k) && !/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(k)).length
    out.palavras += pal; out.numeros += num
    if (na1) { out.palavras1 += pal; out.numeros1 += num }
    out.texto.push(t)
    // contraste
    const cs = getComputedStyle(el), f = fundo(el)
    let fg = cor(cs.color); if (fg[3] < 1) fg = sobre(fg, f.c)
    const l1 = lum(fg), l2 = lum(f.c), razao = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    const px = parseFloat(cs.fontSize), negrito = Number(cs.fontWeight) >= 700
    const grande = px >= 24 || (px >= 18.66 && negrito)
    const desligado = !!el.closest('[disabled], [aria-disabled="true"]')
    out.textos++
    if (razao < 4.5) {
      out.abaixo++
      if (grande && razao >= 3) out.abaixoGrande++
      if (desligado) out.abaixoDesligado++
      const ch = hex(fg) + ' sobre ' + hex(f.c) + (f.imagem ? ' (imagem)' : '') + (desligado ? ' (desligado)' : '')
      const p = out.pares[ch] || (out.pares[ch] = { razao: Math.round(razao * 100) / 100, n: 0, px, ex: [], cls: [] })
      p.n++
      if (p.ex.length < 4 && !p.ex.includes(t.slice(0, 40))) p.ex.push(t.slice(0, 40))
      const cl = (el.className && String(el.className).split(' ')[0]) || el.tagName.toLowerCase()
      if (p.cls.length < 4 && !p.cls.includes(cl)) p.cls.push(cl)
    }
  }
  out.texto = out.texto.join(' | ')
  out.tamanhos = {}
  const vis = (sel) => [...document.querySelectorAll(sel)].filter(visivel)
  out.info = vis('button.ajuda:not(.ajuda--nome)').length
  out.nomesTocaveis = vis('button.ajuda--nome').length
  out.controles = vis('button, a[href], input, select, textarea, [role="button"]').length
  out.alturaPagina = Math.max(rolo.scrollHeight, tela.scrollHeight)
  out.telas = Math.round(100 * out.alturaPagina / vh) / 100
  out.vh = vh; out.vw = vw; out.rolagem = Math.round(rolo.scrollTop)
  // a barra de abas: fixa embaixo (celular) ou coluna (PC)
  const barra = document.querySelector('.app-abas')
  const rb = barra && visivel(barra) ? barra.getBoundingClientRect() : null
  out.barra = rb ? { top: Math.round(rb.top), left: Math.round(rb.left), w: Math.round(rb.width), h: Math.round(rb.height), embaixo: rb.width > rb.height } : null
  out.botoes = vis('.btn--ouro, .btn--grande, [data-acao="afk-abrir"], [data-acao="afk-coletar"], [data-acao="rancho-proximo"]').map((b) => {
    const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
    let onde = 'à vista'
    if (r.top >= vh || (rb && out.barra.embaixo && r.top >= rb.top)) onde = 'abaixo da dobra'
    else if (rb && out.barra.embaixo && r.bottom > rb.top + 1) onde = 'sob a barra'
    else if (r.bottom > vh + 1) onde = 'cortado pela dobra'
    else if (cx < 0 || cx > vw) onde = 'ao lado (carrossel)'
    let coberto = null
    if (cy >= 0 && cy < vh && cx >= 0 && cx < vw) { const em = document.elementFromPoint(cx, cy); coberto = !(em && (em === b || b.contains(em))) }
    let fixo = false
    for (let e = b; e && e.nodeType === 1; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') { fixo = true; break } }
    return { txt: (b.textContent || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), acao: b.getAttribute('data-acao'), y: Math.round(r.top + rolo.scrollTop), h: Math.round(r.height), onde, coberto, fixo, desligado: b.disabled || b.getAttribute('aria-disabled') === 'true' }
  })
  const g = window.__galope
  out.tela = g && g.ui ? g.ui.screen : null
  out.ouro = g && g.state ? g.state.gold : null
  return out
}
