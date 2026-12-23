// Junta a prévia num HTML só (para publicar como artefato): CSS, JS e imagens dentro. A fonte continua sendo index.html + previa.*.
//   node ferramentas/empacotar.mjs <saida.html>
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const R = resolve(dirname(fileURLToPath(import.meta.url)), '..'), le = (p) => readFile(join(R, p), 'utf8'), b64 = async (p) => 'data:image/png;base64,' + (await readFile(join(R, p))).toString('base64')
const js = await le('previa.js'), arq = {}
for (const d of ['ic', 'item', 'gente', 'cavalos', 'mapa', 'cena']) for (const f of await readdir(join(R, 'assets', d))) if (f.endsWith('.png')) arq[`assets/${d}/${f}`] = await b64(`assets/${d}/${f}`)
for (const m of js.match(/\['\d\d-[\w-]+', '/g)) for (const t of ['cel', 'pc']) { const p = `capturas/hoje-${m.slice(2, -4)}-${t}.png`; arq[p] = await b64(p) }
let css = (await le('assets/fontes.css')) + '\n' + (await le('previa.css'))
for (const p of ['assets/pasto-cel.png', 'assets/pasto-pc.png']) css = css.replaceAll(`url(${p})`, `url(${await b64(p)})`)
let h = await le('index.html')
const poe = (de, para) => { if (!h.includes(de)) throw new Error('não achei ' + de); h = h.replace(de, () => para) }
poe('<link rel="stylesheet" href="assets/fontes.css">\n', ''); poe('<link rel="stylesheet" href="previa.css">', '<style>\n' + css + '\n</style>')
poe('<script src="assets/dados.js"></script>', '<script>\n' + (await le('assets/dados.js')) + '</script>\n<script>\nwindow.ARQ = ' + JSON.stringify(arq) + ';\nObject.keys(window.ARQ).forEach(function (k) { var b = atob(window.ARQ[k].split(",")[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); window.ARQ[k] = URL.createObjectURL(new Blob([a], { type: "image/png" })); });\n</script>')
poe('<script src="previa.js"></script>', '<script>\n' + js + '</script>')
await writeFile(resolve(process.argv[2]), h); console.log(Object.keys(arq).length + ' imagens, ' + Math.round(h.length / 1024) + ' KB')
