// prototype/tools/pelagem-antigos.mjs — a referência "cavalo antigo se desenha igual" (pelagens genéticas, 2026-12-07).
//   node prototype/tools/pelagem-antigos.mjs           grava pelagem-antigos-referencia.json (rodar com o jogo de ANTES
//                                                      da mudança; regravar só de propósito, quando o desenho dos cavalos
//                                                      de catálogo ou a recoloração mudam por querer)
//   node prototype/tools/pelagem-antigos.mjs --check   confere o desenho de agora contra o gravado
// A referência foi gravada com o commit 18f80bbe ("Manta e rosilho"), o último antes dos genes de pelagem: um hash dos
// pixels (RGBA) de cada cavalo SEM o campo `genes` — os 15 do catálogo (com as marcas, o porte e a semente deles) e 6
// montarias de save antigo (potros de antes, com a paleta misturada do hexMix) —, em todos os quadros do molde do porte
// (12 de galope + 12 de esforço + parado + retrato), no sol e na chuva. Cavalo sem `genes` é desenhado pela palette para
// sempre: qualquer mudança de 1 pixel num deles derruba o genes-test.
// O rosilho (marcas.corpo = 'ruao') fica FORA desta referência pixel a pixel: a divisa dele mudou de propósito na mesma
// entrega (franja em dentes no lugar do xadrez; o pelagem-test confere o desenho novo). Os cavalos do catálogo com
// rosilho entram aqui com o corpo liso, para a cor, a cara, os calçados e a crina deles continuarem conferidos.
// Pintas irregulares e borda suave (2026-12-07): os 6 cavalos com manta (marcas.corpo = 'pintado': w-faisca, w-mandacaru,
// w-fogareu, o rival w-faisca-b2 e os potros antigos m3 e m31) mudaram de propósito — a forma das pintas e a borda suave
// — e só os hashes deles foram regravados (campo `regravado`); os outros 19 seguem os do commit 18f80bbe.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lerPapeis, DIR, W, H } from './pelagem-dados.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url)
const Marcas = req('../src/marcas.js'), Sprites = req('../src/sprites.js'), GD = req('../src/data.js'), Breed = req('../src/breed.js')
const Genes = existsSync(join(AQUI, '..', 'src', 'genes.js')) ? req('../src/genes.js') : null
export const ARQ = join(AQUI, 'pelagem-antigos-referencia.json')
const N = 12, QUADROS = ['galope', 'esforco'].flatMap((c) => Array.from({ length: N }, (_, f) => `${c}-${f}`)).concat(['parado', 'retrato'])

// montarias de save antigo: potros de antes dos genes (templateId null, paleta misturada pelo hexMix, fora da Resurrect 64)
const POTROS_ANTIGOS = [
  { uid: 'm2', name: 'Jurema', element: 'fogo', palette: { coat: '#b27261', coatShade: '#734940', mane: '#b7c284', accent: '#f4e9a9' }, marcas: { cara: 'estrela', patas: 1, corpo: 'liso' }, porte: 'padrao' },
  { uid: 'm3', name: 'Jurema', element: 'agua', palette: { coat: '#9b9895', coatShade: '#66696d', mane: '#ede9d8', accent: '#90b1a9' }, marcas: { cara: 'nenhuma', patas: 2, corpo: 'pintado' }, porte: 'esguio' },
  { uid: 'm4', name: 'Trovão', element: 'grama', palette: { coat: '#8e7d68', coatShade: '#65584b', mane: '#4a7c4c', accent: '#90c88c' }, marcas: { cara: 'listra', patas: 4, corpo: 'malhado' }, porte: 'robusto' },
  { uid: 'm7', name: 'Aurora', element: 'fogo', palette: { coat: '#3f3040', coatShade: '#22182a', mane: '#c98a5e', accent: '#ffd9a0' }, marcas: { cara: 'frente', patas: 3, corpo: 'liso' }, porte: 'padrao' },
  { uid: 'm12', name: 'Cometa', element: 'agua', palette: { coat: '#d8b98c', coatShade: '#9a7d57', mane: '#6fb9d6', accent: '#e6f4fb' }, marcas: { cara: 'nenhuma', patas: 0, corpo: 'liso' }, porte: 'esguio' },
  { uid: 'm31', name: 'Relâmpago', element: 'grama', palette: null, marcas: null, porte: null }   // sem paleta, marcas nem porte: tudo pela escada do uid
]

export function casos() {
  const cat = GD.STARTERS.concat(GD.WILD_HORSES).map((h) => ({ nome: 'catálogo ' + h.id, cavalo: h }))
  // o rival da corrida é uma cópia do modelo com o id '<modelo>-b<n>' e sem uid (sala.js)
  const rival = { nome: 'rival w-faisca-b2', cavalo: Object.assign(JSON.parse(JSON.stringify(GD.WILD_HORSES[0])), { id: 'w-faisca-b2' }) }
  // a montaria do jogador que veio do catálogo: uid e templateId, sem id (save.js, instanceFromTemplate)
  const inst = GD.STARTERS.map((h, k) => ({ nome: 'montaria m' + (k + 1) + ' (' + h.id + ')', cavalo: { uid: 'm' + (k + 1), templateId: h.id, name: h.name, element: h.element, rarity: h.rarity, palette: h.palette, marcas: h.marcas, porte: h.porte } }))
  return cat.concat([rival], inst, POTROS_ANTIGOS.map((h) => ({ nome: 'potro antigo ' + h.uid, cavalo: Object.assign({ templateId: null, rarity: 'comum' }, h) })))
}

const moldes = {}
function quadro(porte, q) {
  const chave = `${porte}-lisa`
  const M = moldes[porte] || (moldes[porte] = { J: JSON.parse(readFileSync(join(DIR, `molde-${chave}.json`), 'utf8')), P: JSON.parse(readFileSync(join(DIR, 'pelagem.json'), 'utf8')).moldes[chave], q: {} })
  if (M.q[q]) return M.q[q]
  if (!M.J0) M.J0 = Marcas.juntasDe(M.P.repouso)
  const idx = lerPapeis(join(DIR, `molde-${chave}-${q}.png`)), cru = M.P.quadros[q], J = Marcas.juntasDe(cru.j)
  // (o mapa do corpo como o sprites.js o pede: sem margem no galope e no esforço, 1 px no parado e no retrato)
  return (M.q[q] = { idx, anc: { ...M.J.ancoras[q], larguraUtil: M.J.larguraUtil }, J, J0: M.J0, rot: Marcas.rotulosDe(cru.rot, W * H), corpo: Marcas.mapaCorpo(Marcas.mascaraCorpo(idx, W, H, /-/.test(q) ? 0 : 1), W, H, J, M.J0) })
}

/** As opções de desenho de um cavalo, como o game.js as monta (opcoesVisuais + comVisuais): marcas, semente, porte e, com
 * o genes.js, a receita da pelagem (null para quem não tem `genes`). */
export function opcoesDe(h, clima) {
  const chave = h.uid || h.id, sem = h.uid ? chave : String(chave).replace(/-b\d+$/, '')
  const marcas = Breed.marcasDe(h.marcas, h.templateId, chave)
  if (marcas.corpo === 'ruao') marcas.corpo = 'liso'   // ver o cabeçalho: a divisa do rosilho mudou de propósito
  const o = { palette: h.palette, element: h.element, silks: '#f2c230', marcas, semente: Breed.hashChave(sem), joquei: { padrao: 'liso', capacete: null },
    raridade: h.rarity, porte: Breed.porteDe(h.porte, h.templateId, chave), clima: clima || undefined }
  if (Genes) { const r = Genes.receitaDe(h); if (r) o.pelagem = r }
  return o
}

/** O hash dos pixels de um cavalo em todos os quadros do molde do porte dele, no sol e na chuva. */
export function hashDe(h) {
  const sha = createHash('sha256')
  for (const clima of [null, 'chuva']) {
    const o = opcoesDe(h, clima)
    for (const q of QUADROS) {
      const Q = quadro(o.porte, q), liso = o.marcas.corpo === 'liso' && !(o.pelagem && o.pelagem.rodado)
      const P = Sprites._pinturaMolde(Q.idx, W, H, Q.anc, o, false, { J: Q.J, J0: Q.J0, rot: Q.rot, corpo: liso ? null : Q.corpo })
      const px = Buffer.alloc(W * H * 3)
      for (let i = 0; i < W * H; i++) { const c = P.cores[P.ind[i]]; if (c) { px[i * 3] = parseInt(c.slice(1, 3), 16); px[i * 3 + 1] = parseInt(c.slice(3, 5), 16); px[i * 3 + 2] = parseInt(c.slice(5, 7), 16) } }
      sha.update(px)
    }
  }
  return sha.digest('hex').slice(0, 20)
}
export const medir = () => Object.fromEntries(casos().map((c) => [c.nome, hashDe(c.cavalo)]))
export const referencia = () => JSON.parse(readFileSync(ARQ, 'utf8'))

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const agora = medir()
  if (process.argv.includes('--check')) {
    const ref = referencia().hashes, dif = Object.keys(ref).filter((k) => ref[k] !== agora[k])
    if (dif.length || Object.keys(agora).length !== Object.keys(ref).length) { console.log('PROBLEMA: desenho diferente da referência em: ' + (dif.join(', ') || 'número de casos')); process.exit(1) }
    console.log(`OK: ${Object.keys(ref).length} cavalos sem genes desenhados pixel a pixel como na referência (${QUADROS.length} quadros × sol e chuva)`)
  } else {
    writeFileSync(ARQ, JSON.stringify({ gravado_com: 'commit 18f80bbe (Manta e rosilho), antes dos genes de pelagem', quadros: QUADROS.length, climas: ['sol', 'chuva'], hashes: agora }, null, 1) + '\n')
    console.log(`pelagem-antigos-referencia.json: ${Object.keys(agora).length} cavalos`)
  }
}
