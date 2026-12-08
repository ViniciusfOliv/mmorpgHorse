// Gera o artefato de página única do protótipo (sem dependências).
//   node build.mjs
// Saída (três alvos do jogo):
//   dist/jogo.html    -> PRODUÇÃO, o que vai para o jogador (conteúdo do artefato, sem doctype/html/head/body: o
//                        host embrulha). Sem dev.js, sem os blocos /*@dev:inicio*/…/*@dev:fim*/ e
//                        /*@teste:inicio*/…/*@teste:fim*/ do game.js (modo DEV e gancho window.__galope do
//                        ui-test); ?dev=1 não faz nada. O build falha se sobrar algo do DEV ou do gancho.
//   dist/jogo-dev.html -> TESTE: tudo, com window.__GALOPE_DEV = true antes dos scripts (modo DEV ligado sozinho,
//                        save de teste) para o artefato do claude.ai, que não repassa ?dev=1
//   dist/jogo-teste.html -> TESTADORES: tudo, com window.__GALOPE_RAPIDO = true (evolução ×10, iniciais Raros nota A,
//                        rivais Mágicos e um Raro um pouco abaixo do Poder do jogador; save próprio; sem modo DEV)
//   dist/preview.html -> DESENVOLVIMENTO e alvo do ui-test: tudo, num documento completo (com ?dev=1 abre o modo
//                        DEV)
//   dist/moldes.js    -> só a tabela window.__MOLDES, para o comparativo.html (que abre por file://
//                        e não pode ler PNG de arquivo num canvas)
//   dist/wiki.html e ../docs/wiki.md -> o wiki gerado do código (tools/wiki.mjs), no fim
// A arte (moldes do PixelLab, ícones, logotipo, oponentes dos ginásios) entra como data: num <script> antes dos scripts do jogo.
// Arquivo de arte ausente nunca falha o build: a parte correspondente fica vazia e o jogo cai no
// desenho por código / no texto.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lerMoldes, lerIcones, lerIconesTam, lerMarca, lerTreinadores, lerArenas, lerTelas, lerRegioes, lerMapaMundo, lerAuras, jsonJs } from './tools/arte-embutida.mjs'
import { htmlFolhaIcones } from './tools/folha-icones.mjs'
import { ICONES_NOVOS, ANTIGOS } from './tools/icones-catalogo.mjs'
import { gravarWiki } from './tools/wiki.mjs'
import { cssFontes, cssArte, PECAS, lerTokens, pecaRgba } from './tools/interface-arte.mjs'
import { htmlFolhaInterface } from './tools/folha-interface.mjs'
import { encodePng } from './tools/png.mjs'

const ROOT = dirname(fileURLToPath(import.meta.url))
// Texto sempre em LF: uma cópia em CRLF (zip baixado no Windows, git sem o .gitattributes) gera os mesmos bytes.
const read = async (p) => (await readFile(join(ROOT, p), 'utf8')).replace(/\r\n/g, '\n')

const SCRIPTS = ['src/data.js', 'src/sim.js', 'src/genes.js', 'src/breed.js', 'src/marcas.js', 'src/gear.js', 'src/itens.js', 'src/ginasio.js', 'src/afk.js', 'src/forja.js', 'src/sala.js', 'src/conta.js', 'src/save.js', 'src/luz.js', 'src/sprites.js', 'src/ambiente.js', 'src/mapa.js', 'src/fx.js', 'src/dev.js', 'src/game.js']
const SO_DEV = ['src/dev.js']   // fora do jogo de produção

// Blocos marcados (/*@dev:inicio*/ … /*@dev:fim*/, /*@teste:inicio*/ … /*@teste:fim*/): confere o balanço (sem
// aninhar, cada início com o seu fim) e, com tirar = true, remove os blocos inteiros (marcadores incluídos).
const MARCADOR = /\/\*@(dev|teste):(inicio|fim)\*\//g
function blocos(js, file, tirar) {
  let out = '', desde = 0, aberto = null
  const linha = (i) => js.slice(0, i).split('\n').length
  for (const m of js.matchAll(MARCADOR)) {
    const [txt, tipo, lado] = m
    if (lado === 'inicio') {
      if (aberto) throw new Error(`${file}:${linha(m.index)}: /*@${tipo}:inicio*/ dentro do bloco @${aberto.tipo} aberto na linha ${linha(aberto.i)} (blocos não se aninham)`)
      aberto = { tipo, i: m.index }
      if (tirar) out += js.slice(desde, m.index)
    } else {
      if (!aberto) throw new Error(`${file}:${linha(m.index)}: /*@${tipo}:fim*/ sem /*@${tipo}:inicio*/ antes`)
      if (aberto.tipo !== tipo) throw new Error(`${file}:${linha(m.index)}: /*@${tipo}:fim*/ fecha o bloco @${aberto.tipo} aberto na linha ${linha(aberto.i)}`)
      aberto = null
      desde = m.index + txt.length
    }
  }
  if (aberto) throw new Error(`${file}:${linha(aberto.i)}: /*@${aberto.tipo}:inicio*/ sem /*@${aberto.tipo}:fim*/`)
  return tirar ? out + js.slice(desde) : js
}

const index = await read('index.html')
const m = index.match(/<!-- app:start -->([\s\S]*?)<!-- app:end -->/)
if (!m) throw new Error('index.html: marcadores <!-- app:start --> / <!-- app:end --> não encontrados')
const markup = m[1].trim()

const cssFonte = await read('src/game.css')
if (/<\/style/i.test(cssFonte)) throw new Error('game.css contém "</style"')
// fontes embutidas (@font-face em data:) e peças de pixel (--arte-*): vão antes do CSS do jogo, iguais nos dois builds
const baseCss = (await cssFontes(ROOT)) + '\n' + cssArte(cssFonte)
const css = baseCss + '\n' + blocos(cssFonte, 'src/game.css', false).trim()
const cssProd = baseCss + '\n' + blocos(cssFonte, 'src/game.css', true).trim()   // sem o bloco @dev (faixa, botão e gaveta DEV)

// ---------------------------------------------------------------------------
// Arte embutida (moldes, ícones, logotipo): tools/arte-embutida.mjs, a mesma que o wiki usa
// ---------------------------------------------------------------------------
const avisos = []
const MOLDES = await lerMoldes(ROOT, avisos)
const arteJs = [
  `window.__MOLDES = ${jsonJs(MOLDES)};`,
  `window.__ICONES = ${jsonJs(await lerIcones(ROOT))};`,
  `window.__ICONES_TAM = ${jsonJs(await lerIconesTam(ROOT))};`,   // 16 ou 24: o ícone aparece 1:1 na grade (--px)
  `window.__MARCA = ${jsonJs(await lerMarca(ROOT))};`,
  `window.__TREINADORES = ${jsonJs(await lerTreinadores(ROOT))};`,
  `window.__ARENAS = ${jsonJs(await lerArenas(ROOT))};`,
  `window.__TELAS = ${jsonJs(await lerTelas(ROOT))};`,
  // o manifesto da animação ambiente (prototype/assets/arte/animacao.json: peças, rampas e pontos por imagem)
  `window.__ANIM_MANIFESTO = ${jsonJs(JSON.parse(await readFile(join(ROOT, 'assets', 'arte', 'animacao.json'), 'utf8')))};`,
  // o mapa-múndi da aba Expedição: a ilha e os ginásios (spec 2026-11-24-mapa-ginasios)
  `window.__MAPA_MUNDO = ${jsonJs(await lerMapaMundo(ROOT))};`,
  // as licenças das fontes (SIL OFL 1.1): Nunito (a interface) e Galmuri (o texto da corrida) acompanham as fontes
  // embutidas; a tela de Créditos mostra o texto inteiro
  `window.__OFL = ${jsonJs('Nunito\n\n' + await read('assets/fontes/OFL-nunito.txt') + '\n\n— — —\n\nGalmuri\n\n' + await read('assets/fontes/OFL-galmuri.txt'))};`,
  // as camadas das 5 regiões na corrida (paralaxe; a pista, as cercas e as placas são de código)
  `window.__REGIOES = ${jsonJs(await lerRegioes(ROOT))};`,
  // as tiras das auras de tipo na corrida (piloto PixelLab no Cerrado, 2026-12-08; o fx.js desenha por código o que faltar)
  `window.__AURAS = ${jsonJs(await lerAuras(ROOT))};`,
  // os glifos da Galmuri para o texto do canvas (tools/fonte-glifos.mjs; o sprites.js lê o mesmo arquivo no Node)
  `window.__GLIFOS = ${jsonJs(JSON.parse(await read('assets/fontes/galmuri-glifos.json')))};`
].join('\n')

const arteTag = `<script>\n/* arte embutida (moldes, ícones, marca, oponentes dos ginásios, camadas das regiões) */\n${arteJs}\n</script>`
const scripts = [arteTag], scriptsProd = [arteTag]
for (const file of SCRIPTS) {
  const fonte = await read(file)
  // nunca fechar a tag por acidente dentro de uma string
  const tag = (js) => `<script>\n/* ${file} */\n${js.trim().replace(/<\/script/gi, '<\\/script')}\n</script>`
  scripts.push(tag(blocos(fonte, file, false)))
  if (!SO_DEV.includes(file)) scriptsProd.push(tag(blocos(fonte, file, true)))
}

// extra: <script>s que entram antes dos do jogo (o build de teste liga o modo DEV assim)
const pagina = (extra, js, estilo = css) => [
  '<title>Galope Elemental</title>',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  `<style>\n${estilo}\n</style>`,
  markup,
  ...extra,
  ...js,
  ''
].join('\n')
const body = pagina([], scriptsProd, cssProd)           // produção
const bodyDev = pagina(['<script>window.__GALOPE_DEV = true;</script>'], scripts)
const bodyPreview = pagina([], scripts)
// build dos testadores (pedido do Vinicius, 2026-11-23): o jogo completo, sem o modo DEV ligado, com evolução ×10,
// iniciais Raros nota A e rivais um pouco abaixo (bloco RAPIDO do game.js); save próprio
const bodyTeste = pagina(['<script>window.__GALOPE_RAPIDO = true;</script>'], scripts)

for (const [nome, html] of [['jogo.html', body], ['jogo-dev.html', bodyDev], ['jogo-teste.html', bodyTeste]]) {
  for (const tag of [/<!doctype/i, /<html[\s>]/i, /<head[\s>]/i, /<body[\s>]/i]) {
    if (tag.test(html)) throw new Error(`${nome} não pode conter ${tag}`)
  }
}
// produção: nada do modo DEV nem do gancho de teste pode sobrar
for (const [proibido, o_que] of [[/__galope/i, 'o gancho de teste (__galope / __GALOPE_DEV)'], [/\bDev\./, 'referência a Dev. (dev.js)'], [/galope-elemental:dev/, "a chave do save DEV ('galope-elemental:dev')"], [/\.dev-[a-z]/, 'seletor .dev- (CSS do modo DEV)'], [/devDias/, 'o deslocamento de dias da gaveta DEV (devDias)'], [/devMin/, 'o relógio de teste do treino AFK (state.devMin, só no save DEV)'], [/dev-gin-/, 'as ações do grupo "Ginásios" da gaveta DEV (dev-gin-)']]) {
  const m = body.match(proibido)
  if (m) {
    const linha = body.slice(0, m.index).split('\n').length
    throw new Error(`dist/jogo.html (produção) ainda contém ${o_que}, na linha ${linha}: "${body.split('\n')[linha - 1].trim().slice(0, 120)}". Ponha o trecho dentro de /*@dev:inicio*/…/*@dev:fim*/ (ou @teste) no fonte.`)
  }
}

const preview = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>\n' +
  bodyPreview + '</body></html>\n'

const moldesJs = '// Gerado por build.mjs — não editar. Tabela dos moldes para o comparativo.html.\n' +
  `window.__MOLDES = ${jsonJs(MOLDES)};\n`

await mkdir(join(ROOT, 'dist'), { recursive: true })
await writeFile(join(ROOT, 'dist', 'jogo.html'), body)
await writeFile(join(ROOT, 'dist', 'jogo-dev.html'), bodyDev)
await writeFile(join(ROOT, 'dist', 'jogo-teste.html'), bodyTeste)
await writeFile(join(ROOT, 'dist', 'preview.html'), preview)
await writeFile(join(ROOT, 'dist', 'moldes.js'), moldesJs)
{
  // folha da interface: os componentes com o CSS de produção e cada peça de pixel ampliada
  const tokens = lerTokens(cssFonte)
  const pecasFolha = PECAS.map((p) => {
    const { width, height, rgba } = pecaRgba(p, tokens)
    return { nome: p.nome, width, height, dataUrl: 'data:image/png;base64,' + encodePng({ width, height, rgba }).toString('base64') }
  })
  await writeFile(join(ROOT, 'dist', 'interface.html'), htmlFolhaInterface({ estilo: cssProd, pecas: pecasFolha }))
}
await writeFile(join(ROOT, 'dist', 'icones.html'), htmlFolhaIcones(await lerIcones(ROOT), ICONES_NOVOS, ANTIGOS))
const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(1) + ' KB'
for (const a of avisos) console.log('AVISO: ' + a)
console.log(`moldes: ${Object.keys(MOLDES.estilos).join(', ') || 'nenhum'} · arte embutida ${kb(arteJs)}`)
console.log(`fontes e peças de pixel: ${kb(baseCss)}`)
console.log(`dist/jogo.html    ${kb(body)}`)
console.log(`dist/jogo-dev.html ${kb(bodyDev)}`)
console.log(`dist/jogo-teste.html ${kb(bodyTeste)}`)
console.log(`dist/preview.html ${kb(preview)}`)
console.log(`dist/moldes.js    ${kb(moldesJs)}`)

// Wiki gerado do código (docs/wiki.md e dist/wiki.html): sempre junto, para nunca ficar para trás do jogo
const wiki = await gravarWiki()
console.log(`dist/wiki.html    ${kb(wiki.html)}`)
console.log(`docs/wiki.md      ${kb(wiki.md)}`)
