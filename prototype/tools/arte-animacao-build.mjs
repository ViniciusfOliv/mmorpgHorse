// prototype/tools/arte-animacao-build.mjs — monta prototype/arte/animacao-amostra.html, a amostra da animação
// ambiente (entrega 1 da frente de animação, 2026-11-23): o molde prototype/arte/animacao.html com o motor
// prototype/arte/animacao.js e, em data: URI, as imagens que ele anima (camadas do Litoral, arena da Fornalha, cena da
// Expedição), os moldes dos cavalos (retrato e parado, com as âncoras) e a Nunito da interface.
// De prototype/src/ só lê o motor ambiente.js (desde a etapa 1, junto do animacao.js); não escreve em prototype/src/ nem em
// prototype/dist/; não gasta crédito.
// Uso: node prototype/tools/arte-animacao-build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './pixellab-comum.mjs';

const ARTE = path.join(RAIZ, 'prototype', 'assets', 'arte');
const PIX = path.join(RAIZ, 'prototype', 'assets', 'pixellab');
const FONTES = path.join(RAIZ, 'prototype', 'assets', 'fontes');
const uri = (f, tipo = 'image/png') => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;

const manifesto = JSON.parse(fs.readFileSync(path.join(ARTE, 'regioes.json'), 'utf8'));
const imagens = {};
for (const c of ['nuvens', 'horizonte', 'meio', 'arquibancada', 'frente']) imagens['litoral/' + c] = uri(path.join(ARTE, 'litoral', c + '.png'));
for (const c of ['nuvens', 'horizonte', 'meio', 'frente']) imagens['planalto/' + c] = uri(path.join(ARTE, 'planalto', c + '.png'));
imagens['planalto/meio-sem-pas'] = uri(path.join(ARTE, 'planalto', 'meio-sem-pas.png'));   // arte-animacao-moinho.mjs
imagens['ginasios/fogo'] = uri(path.join(ARTE, 'ginasios', 'finais', 'fogo.png'));
imagens['telas/expedicao'] = uri(path.join(ARTE, 'telas', 'finais', 'cena-expedicao.png'));

const moldes = {};
const TODOS = ['esguio', 'padrao', 'robusto'].flatMap(p => ['lisa', 'chamas', 'ondas', 'folhas'].map(c => `${p}-${c}`));
for (const k of TODOS) {
  const j = JSON.parse(fs.readFileSync(path.join(PIX, `molde-${k}.json`), 'utf8'));
  moldes[k] = {
    ancoras: { retrato: j.ancoras.retrato, parado: j.ancoras.parado },
    png: { retrato: uri(path.join(PIX, `molde-${k}-retrato.png`)), parado: uri(path.join(PIX, `molde-${k}-parado.png`)) }
  };
}
// o manifesto da animação (peças, rampas e pontos de cada imagem; prototype/assets/arte/animacao.json)
const manifestoAnim = JSON.parse(fs.readFileSync(path.join(ARTE, 'animacao.json'), 'utf8'));
const dados = { imagens, moldes, manifesto: manifestoAnim, regioes: { litoral: { posicao: manifesto.litoral.posicao || {} } } };

let html = fs.readFileSync(path.join(RAIZ, 'prototype', 'arte', 'animacao.html'), 'utf8');
// o motor (prototype/src/ambiente.js, desde a etapa 1) e a interface da amostra, no mesmo <script>
const js = fs.readFileSync(path.join(RAIZ, 'prototype', 'src', 'ambiente.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(RAIZ, 'prototype', 'arte', 'animacao.js'), 'utf8');
const troca = (marca, valor) => { if (!html.includes(marca)) throw new Error('falta ' + marca); html = html.split(marca).join(valor); };
troca('/*__N600__*/', uri(path.join(FONTES, 'nunito-latin-600-normal.woff2'), 'font/woff2'));
troca('/*__N800__*/', uri(path.join(FONTES, 'nunito-latin-800-normal.woff2'), 'font/woff2'));
troca('/*__DADOS__*/', JSON.stringify(dados));
troca('/*__JS__*/', js);
const saida = path.join(RAIZ, 'prototype', 'arte', 'animacao-amostra.html');
fs.writeFileSync(saida, html);
console.log(`${path.relative(RAIZ, saida)}: ${(html.length / 1024).toFixed(0)} KB`);
