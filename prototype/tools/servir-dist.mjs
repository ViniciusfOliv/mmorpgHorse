// Serve prototype/dist/ em http://127.0.0.1:<porta>/ para jogar no navegador (teste manual), sem dependências.
//   node prototype/tools/servir-dist.mjs [porta]   (padrão 5179)   ->  /preview.html  e  /preview.html?dev=1
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const PORTA = Number(process.argv[2]) || 5179
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json' }
createServer(async (req, res) => {
  try {
    const caminho = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)
    const arq = resolve(DIST, '.' + (caminho === '/' ? '/preview.html' : caminho))
    if (!arq.startsWith(DIST + sep)) throw new Error('fora de dist/')
    const corpo = await readFile(arq)   // antes do cabeçalho: arquivo que não existe vira 404, sem derrubar o servidor
    res.writeHead(200, { 'Content-Type': TIPOS[extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
    res.end(corpo)
  } catch (e) { res.writeHead(404); res.end('não encontrado') }
}).listen(PORTA, '127.0.0.1', () => console.log(`jogo em http://127.0.0.1:${PORTA}/preview.html (DEV: ?dev=1)`))
