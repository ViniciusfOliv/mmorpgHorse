// Os casos do pasto do Estábulo (spec docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md §6 e §9) e as regras dos
// lugares. Usado pelo pasto-test.mjs (a função pura, no Node) e pelo ui-test.mjs (o data-pasto da cena de verdade).
//   CASOS                          os tamanhos de cena (pixels de arte, W × H, e k: pixels do aparelho por pixel de arte) × n de 1 a 8
//   problemasDosLugares(L, c, P)   [] quando os lugares L = Pasto.lugares(c) cumprem as regras (a)–(j) abaixo; senão, uma
//                                  frase por problema. P: o módulo Pasto (as caixas, as escalas, as tábuas e as marcas)
// As regras (o estudo de profundidade, decisão de 2026-12-16):
//   (a) n lugares: 1 na frente, min(n − 1, 2) no meio, max(0, n − 3) no fundo; L.cheio === (n > 5)
//   (b) as escalas inteiras de Pasto.escalas(k): a frente, o meio e cada cavalo do fundo num dos dois tamanhos dele (com
//       k = 1 e a cena baixa, a frente em 1)
//   (c) toda caixa dentro da cena (cavalo inteiro, spec §9)
//   (d) nenhuma cabeça debaixo de uma tábua (a caixa de correio, a placa de vaga) e nenhuma marca (a fitinha e o "+",
//       as duas) fora da cena, sobre uma tábua ou sobre uma cabeça
//   (e) quem é desenhado depois (L.ordem) não cobre com o corpo nem com a cabeça a cabeça de quem veio antes
//       (antimeta "cobrindo a cabeça de outro")
//   (f) L.ordem: permutação de 0..n−1, base crescente, termina no 0
//   (g) lugares[1..]: o meio antes do fundo, cada plano com cx crescente
//   (h) cx e base inteiros
//   (i) a altura sai do tamanho: o da frente na base H − 9; os outros a no máximo 4,5% de H (+ 2) da linha do horizonte
//       do tamanho deles, base = yh + (baseF − yh) × d, e com os cascos no pasto (abaixo da cerca). Na cena apertada a
//       busca dobra ou triplica a faixa (L.folga 2 ou 3); nos tamanhos do pasto-test com nome de aparelho, L.folga = 1
//   (j) pasta é booleano
const TAMANHOS = [
  { nome: '360x780@3', W: 270, H: 288, k: 4 },
  { nome: '360x640@2', W: 240, H: 240, k: 3 },
  { nome: '1280x800', W: 291, H: 357, k: 2 },
  { nome: '1366x768', W: 290, H: 345, k: 2 },
  { nome: '240x316 k3', W: 240, H: 316, k: 3 },
  { nome: '270x240 k4', W: 270, H: 240, k: 4 },
  { nome: '300x330 k4', W: 300, H: 330, k: 4 },
  { nome: '580x286 k2', W: 580, H: 286, k: 2 },
  { nome: '580x400 k2', W: 580, H: 400, k: 2 },
  { nome: '240x300 k1', W: 240, H: 300, k: 1 },
  { nome: '320x300 k6', W: 320, H: 300, k: 6 }
]
// Casos em que nenhum arranjo cumpre as regras: impressos a cada rodada, com os problemas, até o dono decidir. Um caso
// pendente que passar a cumprir as regras é falha (tire-o da lista); um caso fora da lista que falhar também. O ui-test usa
// a mesma lista nos tamanhos reais.
export const PENDENTES = new Set([])
export const CASOS = TAMANHOS.flatMap((t) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ ...t, nome: `${t.nome} n${n}`, n })))

const RANK = { frente: 0, meio: 1, fundo: 2 }
// a área em comum de dois retângulos {x, y, w, h} (encostar não conta)
const area = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h : 0 }

export function problemasDosLugares(L, caso, P) {
  const out = [], { W, H, k, n } = caso
  if (!L || !Array.isArray(L.lugares)) return ['sem L.lugares']
  const lg = L.lugares, E = P.escalas(k)
  // (a)
  const conta = (p) => lg.filter((l) => l.plano === p).length
  if (lg.length !== n) out.push(`(a) ${lg.length} lugares (esperado ${n})`)
  if (conta('frente') !== 1 || lg[0] && lg[0].plano !== 'frente') out.push(`(a) ${conta('frente')} na frente (esperado 1, no índice 0)`)
  if (conta('meio') !== Math.min(n - 1, 2)) out.push(`(a) ${conta('meio')} no meio (esperado ${Math.min(n - 1, 2)})`)
  if (conta('fundo') !== Math.max(0, n - 3)) out.push(`(a) ${conta('fundo')} no fundo (esperado ${Math.max(0, n - 3)})`)
  if (L.cheio !== (n > 5)) out.push(`(a) cheio ${L.cheio} com n = ${n}`)
  // (b)
  // com k = 1 e a cena baixa, o da frente fica em 1 (Pasto.lugares, frenteDe: as orelhas em 2 chegariam nas tábuas)
  const zf = k === 1 && H - 9 - 90 * E.frente < Math.round(H * (n > 5 ? 0.28 : 0.34)) + Math.round(H * 0.035) + 6 ? 1 : E.frente
  if (JSON.stringify(L.z) !== JSON.stringify({ ...E, frente: zf })) out.push(`(b) L.z ${JSON.stringify(L.z)} (esperado ${JSON.stringify({ ...E, frente: zf })})`)
  const inteiro = (v) => Number.isInteger(v) && v >= 1
  if (!(E.frente > E.meio && E.meio >= Math.max(...E.fundo) && E.fundo.every(inteiro) && inteiro(E.meio))) out.push(`(b) escalas fora de ordem ${JSON.stringify(E)}`)
  const s = (l) => l.z / k
  for (let i = 0; i < lg.length; i++) {
    const l = lg[i]
    const ok = l.plano === 'frente' ? l.z === zf : l.plano === 'meio' ? l.z === E.meio : E.fundo.includes(l.z)
    if (!ok) out.push(`(b) lugar ${i} (${l.plano}) com z ${l.z}`)
    // (c)
    const c = l.caixa
    if (!(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= W + 1e-9 && c.y + c.h <= H + 1e-9)) out.push(`(c) lugar ${i} (${l.plano}) sai da cena ${W}x${H}: ${JSON.stringify(c)}`)
    // (h)
    if (!Number.isInteger(l.cx) || !Number.isInteger(l.base)) out.push(`(h) lugar ${i} com cx ${l.cx} e base ${l.base}`)
    // (j)
    if (typeof l.pasta !== 'boolean') out.push(`(j) lugar ${i} com pasta ${l.pasta}`)
  }
  // (d)
  const T = P.placas(W, H, n), tabuas = [['a caixa de correio', T.correio], ['a placa de vaga', T.vaga]]
  const cabeca = (l) => P.caixaQ(P.CABECA, l.cx, l.base, s(l), l.espelha), corpo = (l) => P.caixaQ(P.CORPO, l.cx, l.base, s(l), l.espelha)
  const marca = (l) => { const m = P.marcaDe(l.cx, l.base, s(l), l.espelha, true); return { x: m.x, y: m.y, w: 20, h: 10 } }
  lg.forEach((l, i) => {
    for (const [nome, t] of tabuas) if (area(cabeca(l), t)) out.push(`(d) a cabeça do lugar ${i} (${l.plano}) debaixo de ${nome}`)
    const m = marca(l)
    if (m.x < 0 || m.y < 0 || m.x + m.w > W) out.push(`(d) a marca do lugar ${i} sai da cena: ${JSON.stringify(m)}`)
    for (const [nome, t] of tabuas) if (area(m, t)) out.push(`(d) a marca do lugar ${i} sobre ${nome}`)
    lg.forEach((o, j) => { if (j !== i && area(m, cabeca(o))) out.push(`(d) a marca do lugar ${i} sobre a cabeça do lugar ${j}`) })
  })
  // (f)
  const o = L.ordem || []
  const perm = o.length === n && [...o].sort((a, b) => a - b).every((v, i) => v === i)
  if (!perm) out.push(`(f) L.ordem ${JSON.stringify(o)} não é permutação de 0..${n - 1}`)
  else {
    if (o[o.length - 1] !== 0) out.push(`(f) L.ordem não termina no 0: ${JSON.stringify(o)}`)
    for (let i = 1; i < o.length; i++) if (lg[o[i]].base < lg[o[i - 1]].base) out.push(`(f) L.ordem fora da base crescente: ${JSON.stringify(o)}`)
    // (e)
    for (let a = 0; a < o.length; a++) for (let b = 0; b < a; b++) {
      const fr = lg[o[a]], tr = lg[o[b]]
      if (area(corpo(fr), cabeca(tr)) || area(cabeca(fr), cabeca(tr))) out.push(`(e) o lugar ${o[a]} (${fr.plano}) cobre a cabeça do lugar ${o[b]} (${tr.plano})`)
    }
  }
  // (g)
  for (let i = 2; i < lg.length; i++) {
    const a = lg[i - 1], b = lg[i]
    if (RANK[a.plano] > RANK[b.plano] || (a.plano === b.plano && a.cx > b.cx)) out.push(`(g) lugares ${i - 1} e ${i} fora de ordem (${a.plano} ${a.cx}, ${b.plano} ${b.cx})`)
  }
  // (i)
  const baseF = H - 9, cerca = Math.round(H * (n > 5 ? 0.28 : 0.34)) + Math.round(H * 0.035), zv = P.escalas(Math.max(2, k))
  if (lg[0] && lg[0].base !== baseF) out.push(`(i) o da frente com base ${lg[0].base} (esperado ${baseF})`)
  const tol = Math.round(H * 0.045) * (L.folga || 1) + 2
  lg.forEach((l, i) => {
    if (!i) return
    const zr = l.plano === 'meio' ? zv.meio : zv.fundo[E.fundo.indexOf(l.z)], lei = L.yh + (baseF - L.yh) * zr / zv.frente
    if (Math.abs(l.base - lei) > tol) out.push(`(i) lugar ${i} (${l.plano}, z ${l.z}) com base ${l.base}, longe da linha dele (${lei.toFixed(1)})`)
    if (l.base < cerca + 5) out.push(`(i) lugar ${i} com os cascos na cerca ou acima (base ${l.base}, cerca ${cerca})`)
  })
  return out
}
