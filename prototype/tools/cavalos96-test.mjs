// prototype/tools/cavalos96-test.mjs — node prototype/tools/cavalos96-test.mjs
// Testes do lote cavalos96 sem rede: o galope desenhado (galope-esqueleto.mjs) e a limpeza da sombra de chão.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cicloGalope } from './galope-esqueleto.mjs';
import { tirarSombra, margens, RIG, LADO, TELA, encaixar, recortar, foraDaTela, juntasLargas } from './pixellab-cavalos96.mjs';

let fails = 0, count = 0;
function test(name, fn) {
  count++;
  try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + '\n     ' + e.message); }
}
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(AQUI, '..', 'assets', 'pixellab', 'raw96');

// os esqueletos já estimados dos 3 mestres (receita 1); sem eles, o rig de referência
const quadrosRepouso = () => {
  const arqs = fs.existsSync(RAW) ? fs.readdirSync(RAW).filter(f => /^(esguio|padrao|robusto)-lisa-esqueleto-fixo-c61\d\d\.json$/.test(f)) : [];
  const qs = arqs.map(f => JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8')).resposta.frames[0]);
  return qs.length ? qs : [RIG.keypoints];
};

test('galope: nenhum quadro com traseira e dianteira no chão ao mesmo tempo (sem cavalete)', () => {
  for (const q0 of quadrosRepouso()) for (const modo of ['cruzeiro', 'esforco']) {
    const { px, chao } = cicloGalope(q0, modo, 12, 96);
    px.forEach((o, i) => {
      const no = k => chao - o[k][1] < 1.5;
      const tras = ['near_hind_hoof', 'far_hind_hoof'].some(no), frente = ['near_front_hoof', 'far_front_hoof'].some(no);
      assert.ok(!(tras && frente), `${modo} quadro ${i}: apoio duplo`);
    });
  }
});
test('galope: pelo menos 2 quadros de suspensão (as 4 patas no ar) por ciclo', () => {
  for (const q0 of quadrosRepouso()) for (const modo of ['cruzeiro', 'esforco']) {
    const { px, chao } = cicloGalope(q0, modo, 12, 96);
    const susp = px.filter(o => ['near_hind_hoof', 'far_hind_hoof', 'near_front_hoof', 'far_front_hoof'].every(k => chao - o[k][1] >= 1.5)).length;
    assert.ok(susp >= 2, `${modo}: ${susp} quadros de suspensão`);
  }
});

// imagem 20×12: um casco escuro (colunas 8–10, linhas 4–9) e uma faixa de sombra cinza nas linhas 9–10 (colunas 2–17)
function imagemComSombra() {
  const w = 20, h = 12, rgba = new Uint8Array(w * h * 4);
  const pinta = (x, y, c) => { const i = (y * w + x) * 4; rgba[i] = c[0]; rgba[i + 1] = c[1]; rgba[i + 2] = c[2]; rgba[i + 3] = 255; };
  for (let y = 4; y <= 9; y++) for (let x = 8; x <= 10; x++) pinta(x, y, [26, 54, 78]);
  for (let y = 9; y <= 10; y++) for (let x = 2; x <= 17; x++) if (!(y === 9 && x >= 8 && x <= 10)) pinta(x, y, [121, 131, 140]);
  return { rgba, w, h };
}
const opaco = (im, x, y) => im.rgba[(y * im.w + x) * 4 + 3] >= 128;
test('sombra de chão: a faixa larga sai e o casco fica', () => {
  const im = imagemComSombra();
  const n = tirarSombra(im.rgba, im.w, im.h);
  assert.ok(n >= 25, `tirou só ${n} px`);
  for (let y = 4; y <= 9; y++) for (let x = 8; x <= 10; x++) assert.ok(opaco(im, x, y), `casco ${x},${y} sumiu`);
  for (const x of [2, 5, 14, 17]) for (const y of [9, 10]) assert.ok(!opaco(im, x, y), `sombra ${x},${y} ficou`);
});
test('sombra de chão: pata sozinha (sem faixa larga) não muda', () => {
  const w = 20, h = 12, rgba = new Uint8Array(w * h * 4);
  for (let y = 2; y <= 11; y++) for (let x = 8; x <= 11; x++) { const i = (y * w + x) * 4; rgba[i + 2] = 90; rgba[i + 3] = 255; }
  assert.strictEqual(tirarSombra(rgba, w, h), 0);
});
test('sombra de chão: pedaço solto perto do chão (sem ligação com a pata) sai', () => {
  const w = 20, h = 12, rgba = new Uint8Array(w * h * 4);
  const pinta = (x, y) => { const i = (y * w + x) * 4; rgba[i] = 60; rgba[i + 3] = 255; };
  for (let y = 2; y <= 10; y++) for (let x = 8; x <= 10; x++) pinta(x, y);     // pata até o chão
  for (let x = 13; x <= 17; x++) pinta(x, 9);                                   // traço de sombra de 5 px, solto
  assert.strictEqual(tirarSombra(rgba, w, h), 5);
  assert.strictEqual(rgba[(5 * w + 9) * 4 + 3], 255);
});
test('margem: figura encostada na borda reprova, com folga passa', () => {
  const faz = (x0, x1) => { const idx = new Uint8Array(LADO * LADO); for (let y = 30; y < 80; y++) for (let x = x0; x <= x1; x++) idx[y * LADO + x] = 2; return idx; };
  assert.deepStrictEqual(margens(faz(0, LADO - 6)), { esq: 0, dir: 5 });
  assert.deepStrictEqual(margens(faz(4, LADO - 5)), { esq: 4, dir: 4 });
});

// tela larga (2026-12-05): gera em 128×128 com o cavalo do mesmo tamanho e corta as linhas para 128×96
test('tela larga: imagem 96×96 entra no meio de 128×128 sem mudar de tamanho', () => {
  const r = new Uint8Array(96 * 96 * 4);
  r[(10 * 96 + 5) * 4 + 3] = 255; r[(10 * 96 + 5) * 4] = 77;
  const { rgba, width, height } = encaixar({ width: 96, height: 96, rgba: r });
  assert.strictEqual(width, LADO); assert.strictEqual(height, LADO);
  const i = ((10 + TELA.y0) * LADO + 5 + TELA.x0) * 4;
  assert.strictEqual(rgba[i + 3], 255); assert.strictEqual(rgba[i], 77);
});
test('tela larga: o corte tira as linhas de cima e de baixo e conta o que ficou fora', () => {
  const idx = new Uint8Array(LADO * LADO);
  idx[(TELA.y0) * LADO + 7] = 2; idx[(TELA.y0 + TELA.h - 1) * LADO + 9] = 3;  // dentro
  idx[(TELA.y0 - 1) * LADO + 7] = 2;                                            // fora, em cima
  assert.strictEqual(foraDaTela(idx), 1);
  const c = recortar(idx);
  assert.strictEqual(c.length, TELA.w * TELA.h);
  assert.strictEqual(c[7], 2); assert.strictEqual(c[(TELA.h - 1) * TELA.w + 9], 3);
});
test('tela larga: o galope em 128 mexe as mesmas distâncias em px que em 96', () => {
  const q0 = quadrosRepouso()[0];
  const a = cicloGalope(q0, 'esforco', 12, 96).px, b = cicloGalope(q0.map(j => ({ ...j, x: j.x * 96 / 128, y: j.y * 96 / 128 })), 'esforco', 12, 128, { px96: 1 }).px;
  for (const k of ['jockey_head', 'tail_4', 'near_front_hoof']) if (a[3][k]) assert.ok(Math.abs(a[3][k][0] - b[3][k][0]) < 0.01 && Math.abs(a[3][k][1] - b[3][k][1]) < 0.01, k);
});
test('tela larga: as juntas da referência de 96 vão para o mesmo ponto na tela de 128', () => {
  const [j] = juntasLargas([{ x: 0.5, y: 0.25, label: 'hips', z_index: 1 }]);
  assert.strictEqual(j.x, (48 + TELA.x0) / LADO); assert.strictEqual(j.y, (24 + TELA.y0) / LADO); assert.strictEqual(j.label, 'hips');
});

console.log(`\n${count - fails}/${count} ok`);
process.exitCode = fails ? 1 : 0;
