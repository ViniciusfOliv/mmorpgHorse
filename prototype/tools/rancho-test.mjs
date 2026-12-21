// Testes da metade pura do Rancho (prototype/src/rancho.js: o balão "Próximo"). Sem navegador.
//   node prototype/tools/rancho-test.mjs
// Plano docs/superpowers/plans/2026-12-20-rancho-a4.md, Tarefa 1; spec docs/superpowers/specs/2026-12-09-rancho-estabulo-
// design.md §4a: uma sugestão por vez, na ordem fixa, só lendo o estado; nunca diz o resultado de uma corrida. A última
// linha é "rancho-test: N casos, F falhas".
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const Rancho = require('../src/rancho.js')
const falhas = []
let casos = 0
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const confere = (ok, msg) => { casos++; if (!ok) falhas.push(msg) }

/* ---------- o balão "Próximo" ---------- */
const ORDEM = ['corrida', 'sala', 'diaria', 'bau', 'pontos', 'revanche', 'correr']
const LIGA = ['corrida', 'sala', 'diaria', 'bau', 'pontos', 'revanche']
confere(igual(Rancho.ORDEM, ORDEM), `ORDEM é ${JSON.stringify(Rancho.ORDEM)}`)
confere(Object.isFrozen(Rancho.ORDEM), 'ORDEM não está congelada')
confere(igual(Rancho.DA_A_VEZ, ['bau', 'pontos', 'revanche']) && Object.isFrozen(Rancho.DA_A_VEZ), `DA_A_VEZ é ${JSON.stringify(Rancho.DA_A_VEZ)}`)

function resumo(bits) {
  const e = {}
  LIGA.forEach((id, i) => { const on = !!(bits & (1 << i)); e[id] = id === 'pontos' ? (on ? { nome: 'Brasa', n: 4 } : null) : on })
  return e
}
// 1. os 64 resumos: o 1º ligado da ordem; nenhum ligado -> correr
for (let b = 0; b < 64; b++) {
  const e = resumo(b), esperado = LIGA.find((id, i) => b & (1 << i)) || 'correr'
  const p = Rancho.proximo(e)
  confere(p && p.id === esperado, `resumo ${b}: deu ${p && p.id}, esperava ${esperado}`)
}

// 2. a tabela: alvo, frase e botão de cada estado
const TABELA = {
  corrida: ['pista', 'Sua corrida terminou!', 'Ver'],
  sala: ['pista', 'Sua sala está aberta', 'Entrar'],
  diaria: ['diaria', 'Recompensa do dia!', 'Abrir'],
  bau: ['treino', 'Tem prêmio no baú!', 'Abrir'],
  pontos: ['estabulo', 'Brasa: 4 pontos livres', 'Usar'],
  revanche: ['expedicao', 'Revanche do líder hoje', 'Ir'],
  correr: ['', 'Hora de correr!', 'Correr']
}
const so = (id) => { const e = resumo(0); if (id === 'pontos') e.pontos = { nome: 'Brasa', n: 4 }; else if (id !== 'correr') e[id] = true; return e }
const palavras = (s) => s.split(/\s+/).filter((x) => /[A-Za-zÀ-ÿ]/.test(x)).length
for (const id of ORDEM) {
  const p = Rancho.proximo(so(id)), [alvo, frase, botao] = TABELA[id]
  confere(p.id === id && p.alvo === alvo && p.frase === frase && p.botao === botao,
    `${id}: ${JSON.stringify(p)} (esperava ${alvo} / ${frase} / ${botao})`)
  // 3. no máximo 4 palavras na frase (o nome vale 1) e 1 no botão
  confere(palavras(p.frase) <= 4, `${id}: a frase "${p.frase}" tem mais de 4 palavras`)
  confere(palavras(p.botao) === 1, `${id}: o botão "${p.botao}" não tem 1 palavra`)
  confere(typeof p.sr === 'string' && p.sr.indexOf('Próximo: ') === 0 && p.sr.indexOf(p.id === 'pontos' ? 'pontos livres' : p.frase) > 0,
    `${id}: sr "${p.sr}"`)
  // 5. nada de resultado
  confere(!/\b(lugar|venceu|venceram|perdeu|pódio|colocação|colocado|ouro)\b|\b1º/i.test(p.frase + ' ' + p.botao + ' ' + p.sr),
    `${id}: o texto fala de resultado: ${p.frase} / ${p.sr}`)
}

// Entrada P1 (D10): a corrida da sala que largou sozinha (e.sozinha) diz isso, com o mesmo botão e o mesmo alvo
{
  const e = so('corrida'); e.sozinha = true
  const p = Rancho.proximo(e)
  confere(p.id === 'corrida' && p.alvo === 'pista' && p.frase === 'Sua sala largou sozinha' && p.botao === 'Ver' && p.sr === 'Próximo: Sua sala largou sozinha',
    `corrida sozinha: ${JSON.stringify(p)}`)
  confere(palavras(p.frase) <= 4 && !/\b(lugar|venceu|perdeu|pódio|colocação|ouro)\b|\b1º/i.test(p.frase + ' ' + p.sr), `corrida sozinha: a frase "${p.frase}"`)
  const f = so('sala'); f.sozinha = true
  confere(Rancho.proximo(f).frase === 'Sua sala está aberta', 'sozinha sem a corrida pronta mudou a frase da sala')
}

// 4. pontos: plural, singular e o nome comprido
const pt = (nome, n) => { const e = resumo(0); e.pontos = { nome, n }; return Rancho.proximo(e) }
confere(pt('Brasa', 1).frase === 'Brasa: 1 ponto livre', `1 ponto: "${pt('Brasa', 1).frase}"`)
// o nome de 16 letras (o máximo do jogo) vai inteiro (revisão de 20/12, C11); um maior que isso é cortado em 16
const longo = 'Tempestade Negra'
confere(pt(longo, 46).frase === 'Tempestade Negra: 46 pontos livres', `nome de 16 letras: "${pt(longo, 46).frase}"`)
const pl = pt('Relâmpago Brabo12', 3)
confere(pl.frase === 'Relâmpago Brabo1…: 3 pontos livres', `nome comprido: "${pl.frase}"`)
confere(pl.sr.indexOf('Relâmpago Brabo12') >= 0, `nome comprido inteiro no sr: "${pl.sr}"`)
confere(palavras(pl.frase.replace(/^[^:]*:/, 'Nome:')) <= 4, `nome comprido: mais de 4 palavras contando o nome como 1`)

// 6. não muda as entradas
{
  const e = Object.freeze(Object.assign(resumo(63), { pontos: Object.freeze({ nome: 'Brasa', n: 2 }) })), v = Object.freeze(['bau'])
  let erro = null
  try { Rancho.proximo(e, v); Rancho.pendentes(e) } catch (x) { erro = x }
  confere(!erro, `com as entradas congeladas: ${erro && erro.message}`)
}

// 7. pendentes: a ordem, sem correr; vazio com tudo desligado; não olha os vistos
for (let b = 0; b < 64; b++) {
  const e = resumo(b), esperado = LIGA.filter((id, i) => b & (1 << i))
  confere(igual(Rancho.pendentes(e), esperado), `pendentes ${b}: ${JSON.stringify(Rancho.pendentes(e))}`)
}
confere(igual(Rancho.pendentes(resumo(0)), []), 'pendentes com tudo desligado não é []')

// 8. os vistos dão a vez só a baú, pontos e revanche
{
  const e = resumo(0); e.bau = true; e.pontos = { nome: 'Brasa', n: 2 }; e.revanche = true
  confere(Rancho.proximo(e, ['bau']).id === 'pontos', `vistos bau: ${Rancho.proximo(e, ['bau']).id}`)
  confere(Rancho.proximo(e, ['bau', 'pontos', 'revanche']).id === 'correr', `vistos os três: ${Rancho.proximo(e, ['bau', 'pontos', 'revanche']).id}`)
  confere(Rancho.proximo(e, []).id === 'bau' && Rancho.proximo(e).id === 'bau', 'sem vistos não diz o baú')
  confere(igual(Rancho.pendentes(e), ['bau', 'pontos', 'revanche']), 'pendentes mudou com vistos')
  for (const id of ['corrida', 'sala', 'diaria']) {
    const f = resumo(0); f[id] = true
    confere(Rancho.proximo(f, [id]).id === id, `${id} em vistos foi pulado`)
  }
}

/* ---------- o layout (Tarefa 2) ---------- */
{
  const { CASOS, TAMANHOS, problemasDoRancho } = await import('./rancho-casos.mjs')
  confere(typeof Rancho.layout === 'function' && typeof Rancho.escalas === 'function', 'falta Rancho.layout ou Rancho.escalas')
  if (typeof Rancho.layout === 'function') {
    for (const c of CASOS) {
      const L = Rancho.layout(c), pr = problemasDoRancho(L, c)
      confere(!pr.length, `${c.nome}: ${pr.join('; ')}`)
      // (g) o tamanho do cavalo é o de Rancho.escalas; (i) determinismo
      confere(L.cavalos.every((h) => h.z === Rancho.escalas(c.k, c.W, c.H, c.css, c.pc).cavalo), `${c.nome}: o tamanho do cavalo difere de Rancho.escalas`)
      confere(igual(L, Rancho.layout({ W: c.W, H: c.H, k: c.k, css: c.css, n: c.n, pc: c.pc })), `${c.nome}: duas chamadas deram layouts diferentes`)
      confere(L.balao.onde === (c.W >= 400 ? 'alto' : 'baixo'), `${c.nome}: o balão está em ${L.balao.onde}`)
    }
    // escalas: k quando a cena tem 270 × 480 ou mais, senão k − 1, no mínimo 1 (D8)
    confere(Rancho.escalas(4, 270, 505).cavalo === 4 && Rancho.escalas(3, 240, 355).cavalo === 2 && Rancho.escalas(1, 200, 300).cavalo === 1 && Rancho.escalas(2, 540, 377).cavalo === 2,
      `escalas: ${JSON.stringify([Rancho.escalas(4, 270, 505), Rancho.escalas(3, 240, 355), Rancho.escalas(1, 200, 300), Rancho.escalas(2, 540, 377)])}`)
    // V3: no PC com k = 2 e a cena estreita, o cavalo fica cheio e são 2; no celular com k = 2, o cavalo menor
    const v3 = Rancho.escalas(2, 430, 370, 2, true), cel = Rancho.escalas(2, 240, 355, 2, false)
    confere(v3.cavalo === 2 && v3.max === 2 && cel.cavalo === 1 && cel.max === 3, `escalas V3: PC ${JSON.stringify(v3)}, celular ${JSON.stringify(cel)}`)
    // a trava (Tarefa 12): o layout revisto nos 3 tamanhos de referência, com 1 a 3 cavalos. p: o toque [x, y, w, h] e a
    // placa [x, y] de cada prédio; c: [cx, base, z] de cada cavalo; b: o balão [x, y, w, h]. Mudou de propósito? Regerar
    // o literal e dizer por quê no commit
    const RANCHO_TRAVA = {
      '360x780@3 n1': {p: {pista: [92,93,60,70,122,93],estabulo: [0,152,122,113,49,249],haras: [164,171,102,82,215,237],expedicao: [97,207,66,63,130,254],treino: [0,385,116,58,40,427],diaria: [112,393,48,54,136,431],loja: [178,359,91,89,224,432]},c: [[142,358,4]],b: [8,460,254,42]},
      '360x780@3 n2': {p: {pista: [92,93,60,70,122,93],estabulo: [0,152,122,113,49,249],haras: [164,171,102,82,215,237],expedicao: [97,207,66,63,130,254],treino: [0,385,116,58,40,427],diaria: [112,393,48,54,136,431],loja: [178,359,91,89,224,432]},c: [[60,365,4],[216,366,4]],b: [8,460,254,42]},
      '360x780@3 n3': {p: {pista: [92,93,60,70,122,93],estabulo: [0,152,122,113,49,249],haras: [164,171,102,82,215,237],expedicao: [97,207,66,63,130,254],treino: [0,385,116,58,40,427],diaria: [112,393,48,54,136,431],loja: [178,359,91,89,224,432]},c: [[60,365,4],[142,358,4],[216,366,4]],b: [8,460,254,42]},
      '360x640@2 n1': {p: {pista: [78,8,60,70,108,8],estabulo: [0,68,96,90,44,142],haras: [151,82,80,67,191,133],expedicao: [82,111,66,52,115,147],treino: [6,250,91,50,37,284],diaria: [97,257,48,46,121,287],loja: [163,228,72,74,199,286]},c: [[126,229,2]],b: [8,310,224,38]},
      '360x640@2 n2': {p: {pista: [78,8,60,70,108,8],estabulo: [0,68,96,90,44,142],haras: [151,82,80,67,191,133],expedicao: [82,111,66,52,115,147],treino: [6,250,91,50,37,284],diaria: [97,257,48,46,121,287],loja: [163,228,72,74,199,286]},c: [[53,235,2],[192,235,2]],b: [8,310,224,38]},
      '360x640@2 n3': {p: {pista: [78,8,60,70,108,8],estabulo: [0,68,96,90,44,142],haras: [151,82,80,67,191,133],expedicao: [82,111,66,52,115,147],treino: [6,250,91,50,37,284],diaria: [97,257,48,46,121,287],loja: [163,228,72,74,199,286]},c: [[53,235,2],[126,229,2],[192,235,2]],b: [8,310,224,38]},
      '1280x800 n1': {p: {pista: [176,110,60,70,206,110],estabulo: [22,152,136,124,84,260],haras: [270,177,111,89,326,250],expedicao: [179,208,66,63,212,255],treino: [4,314,114,58,44,356],diaria: [392,228,48,54,416,266],loja: [434,228,96,102,482,314]},c: [[272,355,2]],b: [306,5,228,38]},
      '1280x800 n2': {p: {pista: [176,110,60,70,206,110],estabulo: [22,152,136,124,84,260],haras: [270,177,111,89,326,250],expedicao: [179,208,66,63,212,255],treino: [4,314,114,58,44,356],diaria: [392,228,48,54,416,266],loja: [434,228,96,102,482,314]},c: [[184,362,2],[360,363,2]],b: [306,5,228,38]},
      '1280x800 n3': {p: {pista: [176,110,60,70,206,110],estabulo: [22,152,136,124,84,260],haras: [270,177,111,89,326,250],expedicao: [179,208,66,63,212,255],treino: [4,314,114,58,44,356],diaria: [392,228,48,54,416,266],loja: [434,228,96,102,482,314]},c: [[184,362,2],[272,355,2],[360,363,2]],b: [306,5,228,38]}
    }
    for (const [nome, esperado] of Object.entries(RANCHO_TRAVA)) {
      const [tam, nn] = nome.split(' '), L = Rancho.layout({ ...TAMANHOS[tam], n: +nn.slice(1) })
      const dado = { p: Object.fromEntries(Object.entries(L.predios).map(([id, q]) => [id, [q.toque.x, q.toque.y, q.toque.w, q.toque.h, q.placa.x, q.placa.y]])), c: L.cavalos.map((h) => [h.cx, h.base, h.z]), b: [L.balao.x, L.balao.y, L.balao.w, L.balao.h] }
      confere(igual(dado, esperado), `trava ${nome}: o layout mudou: ${JSON.stringify(dado)}`)
    }
    // C2: os layouts guardados têm teto (a janela que muda de largura não acumula)
    for (let w = 240; w < 640; w += 8) Rancho.layout({ W: w, H: 500, k: 2, css: 2, n: 3, pc: w >= 400 })
    confere(Rancho.layoutsGuardados() <= 12, `${Rancho.layoutsGuardados()} layouts guardados (teto 12)`)
  }
}

for (const f of falhas) console.log('FALHA ' + f)
console.log(`rancho-test: ${casos} casos, ${falhas.length} falhas`)
if (falhas.length) process.exit(1)
