// prototype/tools/pelagem-dados.mjs — o DADO da pelagem híbrida (2026-12-06): o que não depende da pelagem do cavalo,
// calculado uma vez e embutido no molde pela arte-embutida.mjs (o jogo lê em Marcas.camadaPelagem, src/marcas.js).
//   node prototype/tools/pelagem-dados.mjs           grava prototype/assets/pixellab/novos96/pelagem.json
//   node prototype/tools/pelagem-dados.mjs --check   só confere se o arquivo está em dia (sai com 1 se não estiver)
// Sem rede e sem custo: lê o que já está no repositório.
//   juntas do galope e do esforço: o esqueleto PEDIDO ao PixelLab (raw96/<escolha>.json, pedido.keypoints, em frações
//     da tela 128×128; o molde é as linhas 16..111) + o registro horizontal de cada quadro que a limpeza aplicou
//     (novos96/criterios.json, itens.<molde>.limpeza.registro: 12 do galope + 12 do esforço);
//   juntas de repouso: pedido.first_frame_keypoints do cruzeiro;
//   juntas do parado e do retrato: não têm esqueleto (foram gerados por estilo, sem rig) — ANOTADAS À MÃO em
//     tools/pelagem-anotacoes.json (22 pontos por quadro, conferidos numa folha 6× com o esqueleto por cima);
//   rótulos de perna e de casco de cada quadro: tools/pelagem-lib.mjs (rotulosQuadro), mais a tabela de CORREÇÃO MANUAL
//     do mesmo pelagem-anotacoes.json (correcoes.<molde>.<quadro> = [{ ret, de, para, motivo }]) para os quadros em que o
//     desenho engana a regra (a perna de lá lida como a de cá).
// Formato do pelagem.json: { juntas: [22 nomes], moldes: { <molde>: { repouso: [44 números], quadros: { 'galope-0':
//   { j: [44 números], rot: [salto, comprimento, valor, …] }, …, parado, retrato } } } }.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodePng } from './png.mjs'
import { rotulosQuadro, aplicarCorrecoes, rle, juntasLista, JUNTAS } from './pelagem-lib.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url)), ROOT = join(AQUI, '..')
export const DIR = join(ROOT, 'assets', 'pixellab', 'novos96'), RAW = join(ROOT, 'assets', 'pixellab', 'raw96')
export const ARQ = join(DIR, 'pelagem.json'), ANOTACOES = join(AQUI, 'pelagem-anotacoes.json')
export const W = 128, H = 96, TELA = 128, TOPO = 16

export function lerPapeis(arq) {
  const d = decodePng(readFileSync(arq))
  if (d.width !== W || d.height !== H) throw new Error(`${arq}: ${d.width}×${d.height} (esperado ${W}×${H})`)
  const idx = new Uint8Array(W * H)
  for (let i = 0; i < idx.length; i++) idx[i] = d.rgba[i * 4 + 3] < 128 ? 0 : Math.min(9, Math.round(d.rgba[i * 4] / 25))
  return idx
}
const ler = (arq) => JSON.parse(readFileSync(arq, 'utf8'))
const dasFracoes = (lista, dx) => Object.fromEntries(lista.filter((j) => JUNTAS.includes(j.label)).map((j) => [j.label, [j.x * TELA + dx, j.y * TELA - TOPO]]))
function completas(J, onde) {
  const falta = JUNTAS.filter((k) => !J || !Array.isArray(J[k]) || J[k].length !== 2 || !J[k].every(Number.isFinite))
  if (falta.length) throw new Error(`${onde}: faltam as juntas ${falta.join(', ')}`)
  return J
}

/** As juntas (em px do molde) de todos os quadros de um molde: { repouso, quadros: { 'galope-0': J, …, parado, retrato } }. */
export function juntasDoMolde(chave, anot = ler(ANOTACOES)) {
  const escolha = ler(join(DIR, 'escolha.json'))[chave], crit = ler(join(DIR, 'criterios.json')).itens[chave], J = ler(join(DIR, `molde-${chave}.json`))
  if (!escolha || !crit) throw new Error(`${chave}: sem escolha.json ou criterios.json`)
  const reg = crit.limpeza.registro, n = J.frames | 0
  if (!Array.isArray(reg) || reg.length !== 2 * n) throw new Error(`${chave}: registro com ${reg && reg.length} valores (esperado ${2 * n})`)
  const out = { repouso: null, quadros: {} }
  for (const [estado, etapa, r0] of [['galope', 'cruzeiro', 0], ['esforco', 'esforco', n]]) {
    const cru = ler(join(RAW, escolha[etapa] + '.json')).pedido
    if (cru.keypoints.length !== n) throw new Error(`${chave}/${estado}: ${cru.keypoints.length} esqueletos (esperado ${n})`)
    if (estado === 'galope') out.repouso = completas(dasFracoes(cru.first_frame_keypoints, 0), `${chave}/repouso`)
    cru.keypoints.forEach((fr, f) => { out.quadros[`${estado}-${f}`] = completas(dasFracoes(fr, reg[r0 + f]), `${chave}/${estado}-${f}`) })
  }
  for (const estado of ['parado', 'retrato']) {
    const a = anot.juntas && anot.juntas[chave] && anot.juntas[chave][estado]
    if (a) out.quadros[estado] = completas(Object.fromEntries(Object.entries(a).filter(([k]) => JUNTAS.includes(k))), `${chave}/${estado} (anotação)`)
  }
  return out
}

export function gerar() {
  const anot = ler(ANOTACOES), moldes = {}, resumo = []
  for (const chave of Object.keys(ler(join(DIR, 'escolha.json'))).sort()) {
    const JJ = juntasDoMolde(chave, anot), quadros = {}
    for (const [q, J] of Object.entries(JJ.quadros)) {
      const idx = lerPapeis(join(DIR, `molde-${chave}-${q}.png`)), R = rotulosQuadro(idx, W, H, J, JJ.repouso)
      const cor = anot.correcoes && anot.correcoes[chave] && anot.correcoes[chave][q], mudou = aplicarCorrecoes(R.rot, W, cor)
      if (cor && !mudou) throw new Error(`${chave}/${q}: a correção manual não mudou nenhum pixel (o molde mudou? confira tools/pelagem-anotacoes.json)`)
      if (cor) resumo.push(`${chave}/${q}: ${mudou} px corrigidos à mão`)
      quadros[q] = { j: juntasLista(J), rot: rle(R.rot) }
    }
    moldes[chave] = { repouso: juntasLista(JJ.repouso), quadros }
  }
  return { dado: { gerado_por: 'prototype/tools/pelagem-dados.mjs (não editar à mão)', juntas: JUNTAS, moldes }, resumo }
}
// uma linha por quadro: o diff de uma correção fica legível
export function texto(dado) {
  const linhas = ['{', ` "gerado_por": ${JSON.stringify(dado.gerado_por)},`, ` "juntas": ${JSON.stringify(dado.juntas)},`, ' "moldes": {']
  const chaves = Object.keys(dado.moldes)
  chaves.forEach((ch, a) => {
    const M = dado.moldes[ch], qs = Object.keys(M.quadros)
    linhas.push(`  ${JSON.stringify(ch)}: {`, `   "repouso": ${JSON.stringify(M.repouso)},`, '   "quadros": {')
    qs.forEach((q, b) => linhas.push(`    ${JSON.stringify(q)}: ${JSON.stringify(M.quadros[q])}${b < qs.length - 1 ? ',' : ''}`))
    linhas.push('   }', `  }${a < chaves.length - 1 ? ',' : ''}`)
  })
  linhas.push(' }', '}', '')
  return linhas.join('\n')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { dado, resumo } = gerar(), novo = texto(dado)
  if (process.argv.includes('--check')) {
    const atual = existsSync(ARQ) ? readFileSync(ARQ, 'utf8').replace(/\r\n/g, '\n') : ''
    if (atual !== novo) { console.log('PROBLEMA: novos96/pelagem.json não está em dia; rode  node prototype/tools/pelagem-dados.mjs'); process.exit(1) }
    console.log('OK: novos96/pelagem.json em dia')
  } else {
    writeFileSync(ARQ, novo)
    for (const l of resumo) console.log(l)
    const nq = Object.values(dado.moldes).reduce((s, m) => s + Object.keys(m.quadros).length, 0)
    console.log(`novos96/pelagem.json: ${Object.keys(dado.moldes).length} moldes, ${nq} quadros, ${(novo.length / 1024).toFixed(1)} KB`)
  }
}
