// prototype/tools/arte-check.mjs — node prototype/tools/arte-check.mjs
// Conferência automática do guia de arte (docs/arte/guia.md §10) nos finais das regiões (prototype/assets/arte/
// <regiao>/<camada>.png, listados em prototype/assets/arte/regioes.json): cores só da paleta da região, alfa binário,
// sem pixel falso (imagem ampliada) e, nas camadas que repetem, emenda invisível. Sem rede. Roda no scripts/check.sh.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from './png.mjs';
import { REGIOES, conferir } from './arte-paleta.mjs';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'arte');
const EMENDA_MAX = 1.0;    // a junta da repetição não pode destoar mais que as juntas internas mais diferentes (p95)
const manifesto = JSON.parse(fs.readFileSync(path.join(DIR, 'regioes.json'), 'utf8'));
let n = 0, falhas = 0;
for (const [r, reg] of Object.entries(manifesto)) {
  if (r.startsWith('_')) continue;
  if (!REGIOES[r]) { falhas++; console.log(`  FALHA ${r}: região sem paleta em arte-paleta.mjs`); continue; }
  for (const [camada, e] of Object.entries(reg.camadas)) {
    n++;
    const f = path.join(DIR, r, camada + '.png');
    if (!fs.existsSync(f)) { falhas++; console.log(`  FALHA ${r}/${camada}: falta o final (rode arte-regioes.mjs --finalizar ${r})`); continue; }
    const img = decodePng(fs.readFileSync(f)), c = conferir(img, REGIOES[r]), erros = [];
    if (c.fora) erros.push(`${c.fora} pixels fora da paleta`);
    if (c.alfa) erros.push(`${c.alfa} pixels com alfa parcial`);
    if (c.falso) erros.push('parece ampliada (pixel falso)');
    if (e.emenda && c.emenda > EMENDA_MAX) erros.push(`emenda visível (${c.emenda.toFixed(2)})`);
    if (e.emenda && img.width !== 384) erros.push(`largura ${img.width} (camada que repete tem 384)`);
    if (erros.length) { falhas++; console.log(`  FALHA ${r}/${camada}: ${erros.join('; ')}`); }
    else console.log(`  ok  ${r}/${camada} ${img.width}×${img.height}${e.emenda ? `, emenda ${c.emenda.toFixed(2)}` : ''}`);
  }
}
console.log(`\n${n} camadas de arte conferidas`);

// Catraca do alfa parcial (guia de integração docs/arte/integracao.md, Regra 2a): cada fonte de alfa parcial no código de
// desenho — rgba/hsla com alfa entre 0 e 1 (literal ou montado), globalAlpha diferente de 0 e 1 (restaurar o anterior não
// conta), #rrggbbaa, ctx.filter, gradiente, suavização ligada — conta. O teto por arquivo só pode DIMINUIR: ao migrar
// uma fonte para cor opaca, baixe o número aqui (o teste falha até baixar, para a folga não ser reaproveitada). A única
// exceção permanente é o relâmpago (guia §3: o clarão da tela, fx.js).
// Ponto de partida (2026-11-24, depois de sair a sombra translúcida dos cavalos): o guia contou 23, 24 e 5 com outro
// critério (lá as restaurações do globalAlpha contavam; aqui, os tokens de cor da interface em game.js contam).
const CATRACA_ALFA = { 'fx.js': 20, 'sprites.js': 12, 'game.js': 6 };
const FONTES_ALFA = [
  /\b(rgba|hsla)\(\s*[^)]*?,\s*0?\.\d+\s*\)/g,
  /['"](rgba|hsla)\(['"]\s*\+/g,
  /globalAlpha\s*[*+-]?=(?!=)\s*(?!\s|(0|1|prev|a0)\s*[;,)])/g,
  /['"]#[0-9a-fA-F]{8}['"]/g,
  /\.filter\s*=/g,
  /create(Linear|Radial|Conic)Gradient/g,
  /imageSmoothingEnabled\s*=\s*true/g
];
export function contaAlfaParcial(texto) {
  let k = 0;
  for (const l of texto.split('\n')) {
    if (/^\s*(\/\/|\*)/.test(l)) continue;
    for (const re of FONTES_ALFA) { re.lastIndex = 0; k += (l.match(re) || []).length; }
  }
  return k;
}
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
for (const [f, teto] of Object.entries(CATRACA_ALFA)) {
  const k = contaAlfaParcial(fs.readFileSync(path.join(SRC, f), 'utf8'));
  if (k > teto) { falhas++; console.log(`  FALHA alfa parcial em ${f}: ${k} fontes (teto ${teto}); use cor opaca da rampa (Luz.degrau)`); }
  else if (k < teto) { falhas++; console.log(`  FALHA catraca do alfa: ${f} caiu para ${k} fontes; baixe o teto de ${teto} para ${k} em arte-check.mjs`); }
  else console.log(`  ok  alfa parcial em ${f}: ${k} fontes (catraca)`);
}

// Leitura por valor (guia de integração, Regra 14; critério do V4, 2026-11-30): para cada piso de corrida (na arte da
// região) e clima, o chão das raias (na LUT do clima, com o degrau aplicado DEPOIS dela, como o piso desenha) fica claro
// (L* >= Luz.LEITURA_CLARO) ou é o mais claro dos degraus permitidos (Luz.LEITURA_PASSOS, sem passar do clima anterior).
// Na escada sol → nublado → chuva o chão nunca clareia. A menor diferença de L* contra as pelagens fica no relatório.
{
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url), SP = req('../src/sprites.js'), LZ = req('../src/luz.js');
  const pel = Object.values(SP.PALETTES).map((p) => SP.naMestra(p.coat.toLowerCase()));
  const linhas = [];
  for (const piso of ['grama', 'terra', 'areia']) {
    const base = SP.naMestra({ grama: '#239063', terra: '#cd683d', areia: '#fbb954' }[piso]);
    const chao = (p, cl) => LZ.degrau(LZ.lutCondicao(cl)[base], p);
    const minC = (p, cl) => { const ch = chao(p, cl); return { m: Math.min(...pel.map((c) => Math.abs(LZ.claridade(LZ.lutFigura(cl)[c] || c) - LZ.claridade(ch)))), l: LZ.claridade(ch) }; };
    let teto = Infinity; const partes = [];
    for (const cl of ['sol', 'nublado', 'chuva', 'nevoa']) {
      if (cl === 'nevoa') teto = Infinity;
      const passo = SP.passoLeitura(piso, cl), tem = minC(passo, cl);
      const perm = LZ.LEITURA_PASSOS.map((p) => minC(p, cl)).filter((o) => o.l <= teto + 1e-9);
      const maisClaro = perm.length ? Math.max(...perm.map((o) => o.l)) : tem.l;
      if (tem.l > teto + 1e-9) { falhas++; console.log(`  FALHA leitura ${piso}/${cl}: o chão clareou em relação ao clima anterior`); }
      if (tem.l < LZ.LEITURA_CLARO - 1e-9 && tem.l < maisClaro - 0.5) { falhas++; console.log(`  FALHA leitura ${piso}/${cl}: chão em L* ${tem.l.toFixed(1)} (meta ${LZ.LEITURA_CLARO}), e um degrau permitido chega a ${maisClaro.toFixed(1)}`); }
      partes.push(`${cl} ${passo >= 0 ? '+' : ''}${passo} chão ${tem.l.toFixed(0)} (pelagem ${tem.m.toFixed(1)})`);
      teto = tem.l;
    }
    linhas.push(`${piso}: ${partes.join(', ')}`);
  }
  console.log(`  ok  leitura por valor (degrau do piso, L* do chão e a menor diferença contra as pelagens): ${linhas.join(' · ')}`);
}

// Manifesto da animação ambiente (prototype/assets/arte/animacao.json; etapa 1): toda imagem que o motor
// (prototype/src/ambiente.js) usa tem entrada, e toda cor do manifesto (rampas, cores das peças, contorno) é da
// Resurrect 64
{
  const { createRequire } = await import('node:module');
  const LZ = createRequire(import.meta.url)('../src/luz.js');
  const R64 = new Set([].concat(...Object.values(LZ.RAMPAS)).map((h) => h.replace('#', '')));
  const MAN = JSON.parse(fs.readFileSync(path.join(DIR, 'animacao.json'), 'utf8'));
  const motor = fs.readFileSync(path.join(SRC, 'ambiente.js'), 'utf8');
  const usadas = [...new Set([...motor.matchAll(/IMG\['([^']+)'\]/g)].map((m) => m[1]))];
  const sem = usadas.filter((n) => !MAN.imagens[n]);
  if (sem.length) { falhas++; console.log(`  FALHA manifesto da animação: sem entrada para ${sem.join(', ')}`); }
  const fora = [];
  (function varre(o, onde) {
    if (Array.isArray(o)) o.forEach((v, i) => varre(v, onde));
    else if (o && typeof o === 'object') Object.entries(o).forEach(([k, v]) => varre(v, onde + '.' + k));
    else if (typeof o === 'string' && /^[0-9a-f]{6}$/.test(o) && !R64.has(o)) fora.push(onde + ': ' + o);
  })(MAN.imagens, 'imagens');
  if (fora.length) { falhas++; console.log(`  FALHA manifesto da animação: cores fora da Resurrect 64: ${fora.slice(0, 5).join('; ')}`); }
  if (!sem.length && !fora.length) console.log(`  ok  manifesto da animação: ${usadas.length} imagens do motor com entrada, cores na Resurrect 64`);
}
console.log(`${falhas} falhas`);
process.exit(falhas ? 1 : 0);
