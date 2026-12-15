// Os casos do pasto do Estábulo (spec docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md §6 e §9) e as regras dos
// lugares. Usado pelo pasto-test.mjs (a função pura, no Node) e pelo ui-test.mjs (o data-pasto da cena de verdade).
//   CASOS                       os tamanhos de cena (pixels de arte, W × H, e k: pixels do aparelho por pixel de arte) × n de 1 a 8
//   problemasDosLugares(L, c)   [] quando os lugares L = Pasto.lugares(c) cumprem as regras (a)–(h) abaixo; senão, uma frase
//                               por problema
// As regras:
//   (a) n lugares: 1 na frente, min(n − 1, 4) no meio, max(0, n − 5) no fundo; L.cheio === (n > 5)
//   (b) as escalas inteiras: z.frente === 2k, z.frente > z.meio >= z.fundo >= 1, z.meio ≈ 4k/3, z.fundo = 1 ou ≈ 2k/3
//   (c) toda caixa dentro da cena (cavalo inteiro, spec §9)
//   (d) nenhuma outra caixa cobre a cabeça do cavalo da frente (spec §9)
//   (e) quem é desenhado depois (L.ordem) não cobre a cabeça de quem veio antes (antimeta "cobrindo a cabeça de outro")
//   (f) L.ordem: permutação de 0..n−1, base crescente, termina no 0
//   (g) lugares[1..]: o meio antes do fundo, cada plano com cx crescente
//   (h) cx e base inteiros
const TAMANHOS = [
  { nome: '360x780@3', W: 270, H: 288, k: 4 },
  { nome: '360x640@2', W: 240, H: 240, k: 3 },
  { nome: '1280x800', W: 580, H: 357, k: 2 },
  { nome: '240x316 k3', W: 240, H: 316, k: 3 },
  { nome: '270x240 k4', W: 270, H: 240, k: 4 },
  { nome: '580x286 k2', W: 580, H: 286, k: 2 },
  { nome: '580x400 k2', W: 580, H: 400, k: 2 }
]
// Casos em que nenhum arranjo cumpre as regras (d)/(e) com 4 cavalos no meio: a cena baixa (H = 240, a de 360x640@2) ou
// estreita para o da frente em 2 pixels de arte por pixel do molde. A regra não é afrouxada: o caso fica PENDENTE (impresso a
// cada rodada, com os problemas) até o dono decidir no checkpoint (Task 7, G9). Um caso pendente que passar a cumprir as
// regras é falha (tire-o da lista); um caso fora da lista que falhar também. O ui-test usa a mesma lista nos tamanhos reais.
export const PENDENTES = new Set(['360x640@2 n5', '360x640@2 n6', '360x640@2 n7', '360x640@2 n8', '270x240 k4 n6', '270x240 k4 n7', '270x240 k4 n8',
  '240x316 k3 n7', '240x316 k3 n8'])
export const CASOS = TAMANHOS.flatMap((t) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ ...t, nome: `${t.nome} n${n}`, n })))

const RANK = { frente: 0, meio: 1, fundo: 2 }
// dois retângulos {x, y, w, h} se cruzam (encostar não conta)
const cruza = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

export function problemasDosLugares(L, caso) {
  const out = [], { W, H, k, n } = caso
  if (!L || !Array.isArray(L.lugares)) return ['sem L.lugares']
  const lg = L.lugares
  // (a)
  const conta = (p) => lg.filter((l) => l.plano === p).length
  if (lg.length !== n) out.push(`(a) ${lg.length} lugares (esperado ${n})`)
  if (conta('frente') !== 1 || lg[0] && lg[0].plano !== 'frente') out.push(`(a) ${conta('frente')} na frente (esperado 1, no índice 0)`)
  if (conta('meio') !== Math.min(n - 1, 4)) out.push(`(a) ${conta('meio')} no meio (esperado ${Math.min(n - 1, 4)})`)
  if (conta('fundo') !== Math.max(0, n - 5)) out.push(`(a) ${conta('fundo')} no fundo (esperado ${Math.max(0, n - 5)})`)
  if (L.cheio !== (n > 5)) out.push(`(a) cheio ${L.cheio} com n = ${n}`)
  // (b)
  const z = L.z || {}
  const inteiro = (v) => Number.isInteger(v) && v >= 1
  if (!inteiro(z.frente) || !inteiro(z.meio) || !inteiro(z.fundo)) out.push(`(b) escalas não inteiras ${JSON.stringify(z)}`)
  if (z.frente !== 2 * k) out.push(`(b) z.frente ${z.frente} (esperado ${2 * k})`)
  if (!(z.frente > z.meio && z.meio >= z.fundo)) out.push(`(b) escalas fora de ordem ${JSON.stringify(z)}`)
  if (Math.abs(z.meio - 4 * k / 3) > 0.5) out.push(`(b) z.meio ${z.meio} longe de 4k/3`)
  if (!(z.fundo === 1 || Math.abs(z.fundo - 2 * k / 3) <= 0.5)) out.push(`(b) z.fundo ${z.fundo} longe de 2k/3`)
  for (let i = 0; i < lg.length; i++) {
    const l = lg[i]
    if (l.z !== z[l.plano]) out.push(`(b) lugar ${i} com z ${l.z} (esperado ${z[l.plano]}, o do plano ${l.plano})`)
    // (c)
    const c = l.caixa
    if (!(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= W + 1e-9 && c.y + c.h <= H + 1e-9)) out.push(`(c) lugar ${i} (${l.plano}) sai da cena ${W}x${H}: ${JSON.stringify(c)}`)
    // (h)
    if (!Number.isInteger(l.cx) || !Number.isInteger(l.base)) out.push(`(h) lugar ${i} com cx ${l.cx} e base ${l.base}`)
  }
  // (d)
  if (lg[0]) for (let i = 1; i < lg.length; i++) if (cruza(lg[i].caixa, lg[0].cabeca)) out.push(`(d) o lugar ${i} (${lg[i].plano}) cobre a cabeça do cavalo da frente`)
  // (f)
  const o = L.ordem || []
  const perm = o.length === n && [...o].sort((a, b) => a - b).every((v, i) => v === i)
  if (!perm) out.push(`(f) L.ordem ${JSON.stringify(o)} não é permutação de 0..${n - 1}`)
  else {
    if (o[o.length - 1] !== 0) out.push(`(f) L.ordem não termina no 0: ${JSON.stringify(o)}`)
    for (let i = 1; i < o.length; i++) if (lg[o[i]].base < lg[o[i - 1]].base) out.push(`(f) L.ordem fora da base crescente: ${JSON.stringify(o)}`)
    // (e)
    for (let a = 0; a < o.length; a++) for (let b = 0; b < a; b++) {
      if (cruza(lg[o[a]].caixa, lg[o[b]].cabeca)) out.push(`(e) o lugar ${o[a]} (${lg[o[a]].plano}) cobre a cabeça do lugar ${o[b]} (${lg[o[b]].plano})`)
    }
  }
  // (g)
  for (let i = 2; i < lg.length; i++) {
    const a = lg[i - 1], b = lg[i]
    if (RANK[a.plano] > RANK[b.plano] || (a.plano === b.plano && a.cx > b.cx)) out.push(`(g) lugares ${i - 1} e ${i} fora de ordem (${a.plano} ${a.cx}, ${b.plano} ${b.cx})`)
  }
  return out
}
