// Exporta do jogo de verdade (prototype/dist/preview.html) o que a prévia do Haras usa: os cavalos com o idle (folhas de
// quadros), o pasto do Estábulo sem cavalos, os ícones e os NÚMEROS REAIS do cruzamento (Breed.odds de cada par).
//   node docs/superpowers/specs/anexos/2026-12-21-haras-previa/ferramentas/exportar-assets.mjs
// Só lê o jogo. O potro de cada par é um exemplo de Breed.foal com uma seed fixa (a prévia só o mostra depois de "pagar").
import { createRequire } from 'node:module'
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const { chromium } = createRequire(join(RAIZ, 'prototype/tools/package.json'))('playwright')
const AS = resolve(AQUI, '../assets')
await mkdir(join(AS, 'cavalos'), { recursive: true }); await mkdir(join(AS, 'ic'), { recursive: true })
const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 800, height: 600 } })
pg.on('pageerror', (e) => console.log('ERRO: ' + e.message))
await pg.goto(pathToFileURL(join(RAIZ, 'prototype/dist/preview.html')).href)
await pg.waitForFunction(() => window.Sprites && window.Sprites.moldsReady, null, { timeout: 30000 })
await pg.waitForTimeout(1500)
const r = await pg.evaluate(async () => {
  const SP = window.Sprites, G = window.GameData, B = window.Breed, SV = window.Save, PEL = window.Genes, PA = window.Pasto
  const FW = 96, FH = 92, CX = 48, BASE = 90, CHAO = '#7cc35a'   // a grama do pasto sob os cascos (a sombra sai dela)
  const chaveDe = (h) => h.uid || h.id
  const visDe = (h) => { const c = chaveDe(h); return { marcas: SV.marcasDe(h.marcas, h.templateId, c), semente: B.hashChave(c), joquei: null, raridade: h.rarity, reduzido: false, porte: B.porteDe(h.porte, h.templateId, c), pelagem: PEL.receitaDe(h) } }
  function folha(h, seg) {
    const vis = visDe(h), quadros = [], seq = [], mapa = {}
    const c = document.createElement('canvas'); c.width = FW; c.height = FH; const x = c.getContext('2d', { willReadFrequently: true })
    const rasc = document.createElement('canvas').getContext('2d')
    const opt = (t) => Object.assign({ palette: h.palette, element: h.element, idle: true, t, scale: 1, jockey: false, chao: CHAO, cena: null, anima: 'cena', espelhado: false, quadro: { topo: -1e6, base: BASE, grade: 1, centro: CX } }, vis)
    const N = seg * 6
    for (let i = 0; i < N; i++) {
      const t = 2 + i / 6
      SP.drawHorse(rasc, 0, 0, opt(t - 0.0625))
      x.clearRect(0, 0, FW, FH); SP.drawHorse(x, CX - 20, BASE - 36, opt(t))
      const u = c.toDataURL()
      if (!(u in mapa)) { mapa[u] = quadros.length; quadros.push(u) }
      seq.push(mapa[u])
    }
    const f = document.createElement('canvas'); f.width = FW * quadros.length; f.height = FH; const fx = f.getContext('2d')
    return new Promise((ok) => { let falta = quadros.length; quadros.forEach((u, i) => { const im = new Image(); im.onload = () => { fx.drawImage(im, i * FW, 0); if (!--falta) ok({ png: f.toDataURL(), n: quadros.length, seq }) }; im.src = u }) })
  }
  const CARA = { nenhuma: 'nenhuma', estrela: 'estrela', listra: 'listra', frente: 'frente branca', malacara: 'malacara' }
  const CORPO = { liso: 'liso', malhado: 'pampa', pintado: 'manta', ruao: 'rosilho', leopardo: 'leopardo', oveiro: 'oveiro', salpico: 'salpico' }
  const CALC = ['', 'calçado baixo traseiro', 'calçado baixo nos quatro', 'calçado alto traseiro', 'calçado alto nos quatro']
  const marcasTxt = (h) => { const m = SV.marcasDe(h.marcas, h.templateId, chaveDe(h)), t = []; if (m.cara !== 'nenhuma') t.push(CARA[m.cara]); if (m.patas > 0) t.push(CALC[m.patas]); if (m.corpo !== 'liso') t.push(CORPO[m.corpo]); return t.length ? t.join(', ') : 'nenhuma' }
  const skNome = (id) => (G.SKILLS[id] ? G.SKILLS[id].name : id)
  const ficha = (h, extra) => Object.assign({ id: chaveDe(h), nome: h.name, sexo: h.sex, raridade: h.rarity, estrelas: B.odds ? (h.grau || 2) : 2, elemento: h.element, nivel: h.level, pelagem: PEL.nomeDe(h), porte: G.PORTES.nomes[B.porteDe(h.porte, h.templateId, chaveDe(h))], marcas: marcasTxt(h), skillTipo: G.TYPE_SKILLS[h.element].name, skills: (h.skills || []).map(skNome), corcel: B.isCorcel(h), sorte: (h.potential && h.potential.sorte) || 0 }, extra || {})
  const meu = (id, uid, nivel, cruzas, skills) => { const t = G.STARTERS.find((s) => s.id === id); return Object.assign(JSON.parse(JSON.stringify(t)), { uid, templateId: id, level: nivel, breedLeft: cruzas, skills: skills || t.skills }) }
  const MEUS = [meu('brasa', 'm1', 12, 2, ['arranque']), meu('mare', 'm2', 9, 1, ['segundo-ar']), meu('ipe', 'm3', 6, 0, [])]
  const ALUG = G.WILD_HORSES.filter((h) => h.rarity !== 'mitico' && B.rentalPrice(h) != null)
  const out = { cavalos: {}, folhas: {}, meus: [], aluguel: [], pares: {}, icones: {}, pasto: {}, precos: { registro: G.ECONOMY.breeding.ownRegistration, troca: G.ECONOMY.breeding.exchange, vagas: G.ECONOMY.breeding.stableSlotPrices }, raridades: {}, elementos: {} }
  B.RARITY_IDS.forEach((id) => { out.raridades[id] = { nome: G.RARITIES[id].name } })
  out.elementos = { fogo: { nome: 'Fogo' }, agua: { nome: 'Água' }, grama: { nome: 'Grama' } }
  for (const h of MEUS) { out.meus.push(ficha(h, { cruzas: h.breedLeft, ativa: h.uid === 'm1' })); const f = await folha(h, 9); out.folhas[h.uid] = f.png; out.cavalos[h.uid] = { n: f.n, seq: f.seq } }
  for (const h of ALUG) { out.aluguel.push(ficha(h, { preco: B.rentalPrice(h) })); const f = await folha(h, 9); out.folhas[h.id] = f.png; out.cavalos[h.id] = { n: f.n, seq: f.seq } }
  // os pares: cada um meu com cada parceiro de sexo oposto (aluguel e meus)
  let cont = 0
  const pctArr = (v) => { const fl = v.map((x) => Math.floor(x + 1e-9)); let s = fl.reduce((a, c) => a + c, 0); const rest = v.map((x, k) => ({ k, fr: x - fl[k] })).sort((a, c) => (c.fr - a.fr) || (a.k - c.k)); for (let j = 0; s < 100 && j < rest.length; j++) { fl[rest[j].k]++; s++ } return fl }
  for (const eu of MEUS) for (const p of ALUG.concat(MEUS)) {
    if (p === eu || p.sex === eu.sex) continue
    const f = eu.sex === 'f' ? eu : p, m = eu.sex === 'f' ? p : eu, chave = chaveDe(f) + '|' + chaveDe(m)
    if (out.pares[chave]) continue
    const o = B.odds(f, m)
    const els = f.element === m.element ? [f.element] : [f.element, m.element]
    const cands = []; els.forEach((e) => B.skillCandidates(f, m, e).forEach((id) => { if (cands.indexOf(id) < 0) cands.push(id) }))
    const pf = B.porteDe(f.porte, f.templateId, chaveDe(f)), pm = B.porteDe(m.porte, m.templateId, chaveDe(m))
    const nc = (B.isCorcel(f) ? 1 : 0) + (B.isCorcel(m) ? 1 : 0)
    const potro = B.foal({ f, m, seedBase: 20261221, breedCounter: cont, nextUid: 50 + cont }); cont++
    const fo = await folha(potro, 7); out.folhas[potro.uid] = fo.png; out.cavalos[potro.uid] = { n: fo.n, seq: fo.seq }
    const veio = {}; G.STAT_KEYS && G.STAT_KEYS.forEach((k) => { const v = potro.potential[k]; veio[k] = v })
    out.pares[chave] = {
      rar: B.RARITY_IDS.filter((id) => id !== 'mitico').map((id) => [id, +(100 * (o.rarity[id] || 0)).toFixed(1)]),
      est: pctArr([o.grau[1] * 100, o.grau[2] * 100, o.grau[3] * 100]), estTotal: (() => { const ord = (x) => G.RARITIES[x.rarity].order, base = Math.min(ord(f), ord(m)); let up = 0, down = 0, same = 0; B.RARITY_IDS.forEach((id) => { const p = o.rarity[id] || 0, d = G.RARITIES[id].order - base; if (d > 0) up += p; else if (d < 0) down += p; else same += p }); return pctArr([(up + same * o.grau[1]) * 100, same * o.grau[2] * 100, (down + same * o.grau[3]) * 100]) })(), sortePP: Math.round(G.ECONOMY.breeding.sortePP * o.sorte * 10) / 10, nivelEf: Math.round(o.L * 100),
      elementos: els, portes: G.PORTES.valores.filter((x) => x === pf || x === pm).map((x) => G.PORTES.nomes[x]), mutPorte: Math.round(G.PORTES.mutacao * 100),
      skills: cands.map(skNome), corceis: nc, herdaGen: Math.round(B.TUNING.potInherit * 100), herdaSkill: Math.round((B.TUNING.skillInherit || 0.35) * 100),
      potro: ficha(potro, { cruzas: potro.breedLeft, skills: (potro.skills || []).map(skNome) })
    }
  }
  // ícones
  const IC = window.__ICONES || {}
  Object.keys(IC).forEach((k) => { if (/^(ui-|moeda-|aba-|sk-tipo-|el-|rar-)/.test(k)) out.icones[k] = IC[k] })
  out.iconesTodos = Object.keys(IC).filter((k) => /fogo|agua|grama|elem|rar/.test(k))
  // o pasto do Estábulo sem cavalos, em três tamanhos de arte
  const reg = {}; const cam = (window.__REGIOES.cerrado || {}).camadas || {}
  await Promise.all(['nuvens', 'horizonte', 'meio'].map((k) => new Promise((ok) => { const im = new Image(); im.onload = () => { reg[k] = im; ok() }; im.onerror = ok; im.src = cam[k] })))
  for (const [nome, W, H] of [['cel', 200, 150], ['alto', 200, 250], ['pc', 420, 210]]) {
    const P = PA.assa({ W, H, g: 1, regiao: reg, cheio: false, mural: [false, false, false] })
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')
    try { PA.cena(x, P, 0, { k: 1, parado: true }); out.pasto[nome] = c.toDataURL() } catch (e) { out.pastoErro = String(e && e.message) }
    out.pasto[nome + 'Geo'] = P.geo
  }
  return out
})
const grava = (arq, dataUrl) => writeFile(arq, Buffer.from(dataUrl.split(',')[1], 'base64'))
for (const [id, u] of Object.entries(r.folhas)) await grava(join(AS, 'cavalos', id + '.png'), u)
for (const [id, u] of Object.entries(r.icones)) if (typeof u === 'string' && u.startsWith('data:image/png')) await grava(join(AS, 'ic', id + '.png'), u)
for (const n of ['cel', 'alto', 'pc']) if (r.pasto[n]) await grava(join(AS, 'pasto-' + n + '.png'), r.pasto[n])
console.log('pasto geo', JSON.stringify(r.pasto.celGeo), r.pastoErro || '', 'icones elem:', r.iconesTodos.join(','), 'icone ex.:', String(Object.values(r.icones)[0]).slice(0, 40))
const dados = { quadro: { fw: 96, fh: 92 }, cavalos: r.cavalos, meus: r.meus, aluguel: r.aluguel, pares: r.pares, precos: r.precos, raridades: r.raridades, elementos: r.elementos }
await writeFile(join(AS, 'dados.js'), '// Gerado por ferramentas/exportar-assets.mjs a partir do jogo (números reais do Breed.odds). Não editar à mão.\nwindow.HARAS = ' + JSON.stringify(dados) + ';\n')
console.log('cavalos', Object.keys(r.cavalos).length, 'pares', Object.keys(r.pares).length, Object.entries(r.cavalos).map(([k, v]) => k + ':' + v.n).join(' '))
console.log(JSON.stringify(r.meus[0]), JSON.stringify(Object.entries(r.pares)[2]))
await b.close()
