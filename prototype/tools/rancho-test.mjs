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
  sala: ['pista', 'Sua sala está aberta', 'Voltar'],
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

// 4. pontos: plural, singular e o nome comprido
const pt = (nome, n) => { const e = resumo(0); e.pontos = { nome, n }; return Rancho.proximo(e) }
confere(pt('Brasa', 1).frase === 'Brasa: 1 ponto livre', `1 ponto: "${pt('Brasa', 1).frase}"`)
const longo = 'Relâmpago Brabo1'   // 16 caracteres, duas palavras
const pl = pt(longo, 3)
confere(pl.frase === 'Relâmpago Br…: 3 pontos livres', `nome comprido: "${pl.frase}"`)
confere(pl.sr.indexOf(longo) >= 0, `nome comprido inteiro no sr: "${pl.sr}"`)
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
  const { CASOS, problemasDoRancho } = await import('./rancho-casos.mjs')
  confere(typeof Rancho.layout === 'function' && typeof Rancho.escalas === 'function', 'falta Rancho.layout ou Rancho.escalas')
  if (typeof Rancho.layout === 'function') {
    for (const c of CASOS) {
      const L = Rancho.layout(c), pr = problemasDoRancho(L, c)
      confere(!pr.length, `${c.nome}: ${pr.join('; ')}`)
      // (g) o tamanho do cavalo é o de Rancho.escalas; (i) determinismo
      confere(L.cavalos.every((h) => h.z === Rancho.escalas(c.k, c.W, c.H).cavalo), `${c.nome}: o tamanho do cavalo difere de Rancho.escalas`)
      confere(igual(L, Rancho.layout({ W: c.W, H: c.H, k: c.k, css: c.css, n: c.n, pc: c.pc })), `${c.nome}: duas chamadas deram layouts diferentes`)
      confere(L.balao.onde === (c.W >= 400 ? 'alto' : 'baixo'), `${c.nome}: o balão está em ${L.balao.onde}`)
    }
    // escalas: k quando a cena tem 270 × 480 ou mais, senão k − 1, no mínimo 1 (D8)
    confere(Rancho.escalas(4, 270, 505).cavalo === 4 && Rancho.escalas(3, 240, 355).cavalo === 2 && Rancho.escalas(1, 200, 300).cavalo === 1 && Rancho.escalas(2, 540, 377).cavalo === 2,
      `escalas: ${JSON.stringify([Rancho.escalas(4, 270, 505), Rancho.escalas(3, 240, 355), Rancho.escalas(1, 200, 300), Rancho.escalas(2, 540, 377)])}`)
  }
}

for (const f of falhas) console.log('FALHA ' + f)
console.log(`rancho-test: ${casos} casos, ${falhas.length} falhas`)
if (falhas.length) process.exit(1)
