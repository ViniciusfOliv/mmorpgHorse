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
// baia.js (Estábulo E1, 2026-12-09; exceção E1 do guia §3): 15 nos degradês que o pixeliza achata (os helpers grad, gradR
// e rgba e as paradas da parede, da palha, da empena, da porteira e do chão) e 2 no desenho da camada de luz por quadro
// (o tremor do lampião e os 40% do cavalo). A camada de luz em si é montada pixel a pixel, sem nenhuma destas fontes.
// pasto.js (Estábulo em pasto, 2026-12-15; a mesma exceção E1): 5 nos degradês e manchas que o pixeliza achata (os helpers
// grad e rgba, a parede do celeiro, o véu do celeiro e as manchas de capim) e 1 no desenho por quadro (os 40% da luz no cavalo).
const CATRACA_ALFA = { 'fx.js': 20, 'sprites.js': 12, 'game.js': 6, 'baia.js': 17, 'pasto.js': 6 };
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

// Arte mais rica (2026-12-01). (a) O limite de 32 cores por região (guia §3): cada paleta de região tem até 32 cores, todas
// da mestra, e a camada desenhada por código (a cerquinha com o varal de bandeirolas, Sprites.coresVaral) só usa cores da
// paleta da SUA região, nos 2 quadros, sem o contorno 2e222f (objeto do plano da pista, guia §5). (b) A leitura do piso
// rico (Regra 14), por piso e clima: o pior pixel do ladrilho a 20 de L* do contorno do cavalo e a pior janela do tamanho
// do corpo (24 × 16) clara (L* >= LEITURA_CLARO) sempre que o chão é claro (revisão de 2026-12-02: "a menos de 6 do chão"
// passava por construção); com o chão abaixo disso (chuva), sem escurecer mais que 0,5.
{
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url), SP = req('../src/sprites.js'), LZ = req('../src/luz.js');
  const { RESURRECT64 } = await import('./arte-paleta.mjs');
  for (const [r, pal] of Object.entries(REGIOES)) {
    const erros = [];
    if (pal.length > 32) erros.push(`${pal.length} cores (teto 32)`);
    if (new Set(pal).size !== pal.length) erros.push('cor repetida');
    const foraM = pal.filter((c) => !RESURRECT64.includes(c));
    if (foraM.length) erros.push(`fora da mestra: ${foraM.join(' ')}`);
    const usadas = new Set();
    for (const q of [0, 1]) for (const c of SP.coresVaral(r, q)) if (c) usadas.add(c.replace('#', ''));
    const fora = [...usadas].filter((c) => !pal.includes(c));
    if (fora.length) erros.push(`cerquinha e varal com cores fora da paleta da região: ${fora.join(' ')}`);
    if (usadas.has('2e222f')) erros.push('cerquinha e varal com o contorno 2e222f');
    if (erros.length) { falhas++; console.log(`  FALHA paleta ${r}: ${erros.join('; ')}`); }
    else console.log(`  ok  paleta ${r}: ${pal.length} cores (teto 32); cerquinha e varal com ${usadas.size} cores, todas dela`);
  }
  const contorno = LZ.claridade('#2e222f'), ALT = 208, linhas = [];
  for (const piso of ['grama', 'terra', 'areia']) {
    const partes = [];
    for (const cl of ['sol', 'nublado', 'chuva', 'nevoa']) {
      const cols = SP.coresDoTile(piso, cl, ALT, 'cerrado'), TW = cols.length / ALT, chao = LZ.claridade(SP.rampaDoPiso(piso, cl)[2]);
      const L = new Float64Array(cols.length); let min = Infinity;
      const memo = {}; cols.forEach((c, i) => { L[i] = memo[c] ?? (memo[c] = LZ.claridade(c)); if (L[i] < min) min = L[i]; });
      const I = new Float64Array((TW + 1) * (ALT + 1)); let pior = Infinity;
      for (let y = 0; y < ALT; y++) for (let x = 0; x < TW; x++) I[(y + 1) * (TW + 1) + x + 1] = L[y * TW + x] + I[y * (TW + 1) + x + 1] + I[(y + 1) * (TW + 1) + x] - I[y * (TW + 1) + x];
      for (let y = 0; y + 16 <= ALT; y++) for (let x = 0; x + 24 <= TW; x++) pior = Math.min(pior, (I[(y + 16) * (TW + 1) + x + 24] - I[y * (TW + 1) + x + 24] - I[(y + 16) * (TW + 1) + x] + I[y * (TW + 1) + x]) / 384);
      if (min < contorno + 20) { falhas++; console.log(`  FALHA piso rico ${piso}/${cl}: pior pixel em L* ${min.toFixed(1)} (o contorno do cavalo está em ${contorno.toFixed(1)})`); }
      if (chao >= LZ.LEITURA_CLARO ? pior < LZ.LEITURA_CLARO : pior < chao - 0.5) { falhas++; console.log(`  FALHA piso rico ${piso}/${cl}: pior janela 24 × 16 em L* ${pior.toFixed(1)}, com o chão em ${chao.toFixed(1)}`); }
      partes.push(`${cl} chão ${chao.toFixed(0)}, pior pixel ${min.toFixed(0)}, pior janela ${pior.toFixed(0)}`);
    }
    linhas.push(`${piso}: ${partes.join('; ')}`);
  }
  console.log(`  ok  piso rico, leitura (L*): ${linhas.join(' · ')}`);
}

// Retoque da cena do Estábulo (arte mais rica, 2026-12-01; arte-embutida.mjs cenaRetocada → tools/retoque-estabulo.js), na
// imagem de verdade: (a) máscara por material — dentro das caixas "fora" do manifesto (sela, balde, arreio, placas, saco,
// fardos) e da caixa da poeira dourada (1 px de folga) nenhum pixel muda; nas caixas dos lampiões só entra a luz (nada
// escurece), o halo não tem buraco e o conjunto dos pixels que tremulam (a rampa do índice 2 para cima) é o mesmo;
// (b) só pixels que eram madeira ou palha mudam; (c) nenhuma cor fora da mestra e nenhuma cor nova na cena; (d) a cor
// mais comum sob os cascos do cavalo da vitrine continua a mesma, e em todo o chão à vista (linhas 112 a 135) a palha
// escurece em no máximo 12% dos pixels, sem trocar a cor que manda sob o cavalo; (e) o retoque fez algo em cada material.
{
  const { createRequire } = await import('node:module');
  const { cenaRetocada } = await import('./arte-embutida.mjs');
  const LZ = createRequire(import.meta.url)('../src/luz.js');
  const R64 = new Set([].concat(...Object.values(LZ.RAMPAS)).map((h) => h.replace('#', '')));
  const ROOT = path.join(DIR, '..', '..');
  const M = JSON.parse(fs.readFileSync(path.join(DIR, 'animacao.json'), 'utf8')).imagens['telas/estabulo'];
  const a = decodePng(fs.readFileSync(path.join(DIR, 'telas', 'finais', 'cena-estabulo.png'))), b = cenaRetocada(ROOT, 'estabulo', a);
  const W = a.width, H = a.height, hx = (im, i) => [0, 1, 2].map((k) => im.rgba[i * 4 + k].toString(16).padStart(2, '0')).join('');
  const caixas = [...M.retoque.fora, [M.brilho.caixa[0] - 1, M.brilho.caixa[1] - 1, M.brilho.caixa[2] + 1, M.brilho.caixa[3] + 1]];
  const lamps = M.lampioes.caixas.map((c) => [c[0] - 1, c[1] - 1, c[2] + 1, c[3] + 1]), TREME = M.lampioes.rampa.slice(2);
  const MAD = ['9e4539', '6e2727', 'b33831', 'cd683d', '7a3045'], PAL = ['fbb954', 'e6904e', 'f79617'];
  let naMascara = 0, outroMaterial = 0, foraMestra = 0, mudMad = 0, mudPal = 0, tremeMudou = 0, lampEscureceu = 0, lampAcesos = 0, esc = 0, escMeio = 0, nChao = 0, nMeio = 0;
  const antes = new Set(), depois = new Set(), chao = [{}, {}], chaoTodo = [{}, {}];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, ca = hx(a, i), cb = hx(b, i);
    antes.add(ca); depois.add(cb);
    if (!R64.has(cb)) foraMestra++;
    if (x >= 112 && x <= 144 && y >= 113 && y <= 118) { chao[0][ca] = (chao[0][ca] || 0) + 1; chao[1][cb] = (chao[1][cb] || 0) + 1; }
    // todo o chão de palha à vista na vitrine (não só as 6 linhas dos cascos): a cor que manda e quanto escureceu
    if (y >= M.retoque.chao && y < 136) {
      const meio = x >= 96 && x < 160, dl = LZ.claridade('#' + cb) - LZ.claridade('#' + ca);
      nChao++; if (dl < -6) esc++;
      if (meio) { nMeio++; if (dl < -6) escMeio++; chaoTodo[0][ca] = (chaoTodo[0][ca] || 0) + 1; chaoTodo[1][cb] = (chaoTodo[1][cb] || 0) + 1; }
    }
    const naLamp = lamps.some((c) => x >= c[0] && y >= c[1] && x < c[2] && y < c[3]);
    if (naLamp && TREME.includes(ca) !== TREME.includes(cb)) tremeMudou++;
    if (ca === cb) continue;
    if (naLamp) { if (LZ.claridade('#' + cb) > LZ.claridade('#' + ca)) lampAcesos++; else lampEscureceu++; }
    if (caixas.some((c) => x >= c[0] && y >= c[1] && x < c[2] && y < c[3])) naMascara++;
    if (y < M.retoque.chao - 6 ? !MAD.includes(ca) : y >= M.retoque.chao ? !PAL.includes(ca) : !MAD.includes(ca) && !PAL.includes(ca)) outroMaterial++;
    if (y < M.retoque.chao) mudMad++; else mudPal++;
  }
  const maisComum = (o) => Object.entries(o).sort((p, q) => q[1] - p[1])[0][0], novas = [...depois].filter((c) => !antes.has(c));
  const erros = [];
  if (naMascara) erros.push(`${naMascara} pixels mudaram dentro da máscara (objetos pendurados, fardos, poeira dourada)`);
  if (tremeMudou) erros.push(`${tremeMudou} pixels entraram ou saíram do conjunto que tremula nos lampiões (rampa do índice 2 para cima)`);
  if (lampEscureceu) erros.push(`${lampEscureceu} pixels escureceram dentro das caixas dos lampiões (ali só entra a luz)`);
  if (lampAcesos < 150) erros.push(`halo com buraco: só ${lampAcesos} pixels acesos dentro das caixas dos 5 lampiões`);
  if (esc > nChao * 0.12) erros.push(`a palha escureceu em ${(100 * esc / nChao).toFixed(1)}% do chão à vista (teto 12%)`);
  if (escMeio > nMeio * 0.12) erros.push(`a palha escureceu em ${(100 * escMeio / nMeio).toFixed(1)}% do chão sob o cavalo da vitrine (teto 12%)`);
  if (maisComum(chaoTodo[0]) !== maisComum(chaoTodo[1])) erros.push(`a cor que manda no chão sob o cavalo mudou (${maisComum(chaoTodo[0])} → ${maisComum(chaoTodo[1])})`);
  if (outroMaterial) erros.push(`${outroMaterial} pixels mudados não eram madeira nem palha`);
  if (foraMestra) erros.push(`${foraMestra} pixels fora da mestra`);
  if (novas.length) erros.push(`cores novas na cena: ${novas.join(' ')}`);
  if (maisComum(chao[0]) !== maisComum(chao[1])) erros.push(`a cor do chão sob os cascos mudou (${maisComum(chao[0])} → ${maisComum(chao[1])})`);
  if (mudMad < 1500 || mudPal < 800) erros.push(`retoque fraco: ${mudMad} pixels de madeira e ${mudPal} de palha`);
  if (erros.length) { falhas++; console.log(`  FALHA retoque do Estábulo: ${erros.join('; ')}`); }
  else console.log(`  ok  retoque do Estábulo: ${mudMad} pixels de madeira e ${mudPal} de palha mudados, nenhum dentro da máscara; ${depois.size} cores (antes ${antes.size}), todas da mestra`);
}

// Ícone do Ouro (arte mais rica, 2026-12-01): o final embutido (assets/arte/icones/moeda-ouro.png) é o mapa de código
// (icones16-mapas.mjs), 16 × 16, alfa binário, só cores da mestra, 6 tons do ouro e o contorno 2e222f fechado (nenhum
// pixel de ouro encosta no transparente nem na borda da imagem).
{
  const { desenhar } = await import('./icones16-mapas.mjs');
  const { RESURRECT64 } = await import('./arte-paleta.mjs');
  const im = decodePng(fs.readFileSync(path.join(DIR, 'icones', 'moeda-ouro.png'))), mapa = desenhar('moeda-ouro'), erros = [];
  if (im.width !== 16 || im.height !== 16) erros.push(`tamanho ${im.width}×${im.height}`);
  else {
    const cor = (x, y) => (x < 0 || y < 0 || x > 15 || y > 15 || im.rgba[(y * 16 + x) * 4 + 3] === 0) ? null : [0, 1, 2].map((k) => im.rgba[(y * 16 + x) * 4 + k].toString(16).padStart(2, '0')).join('');
    const tons = new Set(); let aberto = 0, alfa = 0, fora = 0, dif = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4, a = im.rgba[i + 3];
      for (let k = 0; k < 4; k++) if (im.rgba[i + k] !== mapa.rgba[i + k]) { dif++; break; }
      if (a !== 0 && a !== 255) alfa++;
      const c = cor(x, y); if (!c) continue;
      if (!RESURRECT64.includes(c)) fora++;
      if (c === '2e222f') continue;
      tons.add(c);
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cor(x + dx, y + dy) === null)) aberto++;
    }
    if (dif) erros.push(`${dif} pixels diferentes do mapa de código (rode icones16-mapas.mjs e icones-final.mjs)`);
    if (alfa) erros.push(`${alfa} pixels com alfa parcial`);
    if (fora) erros.push(`${fora} pixels fora da mestra`);
    if (aberto) erros.push(`contorno aberto em ${aberto} pixels`);
    if (tons.size !== 6) erros.push(`${tons.size} tons (são 6): ${[...tons].join(' ')}`);
  }
  if (erros.length) { falhas++; console.log(`  FALHA ícone do Ouro: ${erros.join('; ')}`); }
  else console.log('  ok  ícone do Ouro: 16×16, 6 tons do ouro, contorno 2e222f fechado, igual ao mapa de código');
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
