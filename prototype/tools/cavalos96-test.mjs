// prototype/tools/cavalos96-test.mjs — node prototype/tools/cavalos96-test.mjs
// Testes do lote cavalos96 sem rede: o galope desenhado (galope-esqueleto.mjs) e a limpeza da sombra de chão.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cicloGalope, angulo, noChao, passadaDosQuadros, MODOS, PATAS } from './galope-esqueleto.mjs';
import { tirarSombra, margens, RIG, LADO, TELA, encaixar, recortar, foraDaTela, juntasLargas, aplicarRepete, classificar, criteriosCiclo, cascosGerados, LIMITES } from './pixellab-cavalos96.mjs';
import { decodePng } from './png.mjs';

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

// ---- receita 4 (revisão de biomecânica, 2026-12-06): limites de junta e apoios, nos esqueletos de corrida que estão em
// uso (os 3 mestres, tela de 128) e nos dois modos
const emUso = () => {
  const arqs = fs.existsSync(RAW) ? fs.readdirSync(RAW).filter(f => /^(esguio|padrao|robusto)-lisa-esqueleto-fixo-corrida-estilo-s870\d-\d\.json$/.test(f)) : [];
  return arqs.map(f => [f.split('-')[0], JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8')).resposta.frames[0]]);
};
const ciclos = () => emUso().flatMap(([porte, q0]) => ['cruzeiro', 'esforco'].map(modo => ({ porte, modo, q0, ...cicloGalope(q0, modo, 12, 128, { px96: 1 }) })));
const perna = (o, lado, tipo) => (tipo === 'front' ? ['shoulder', 'elbow', 'wrist', 'hoof'] : ['hip', 'knee', 'ankle', 'hoof']).map(j => o[`${lado}_${tipo}_${j}`]);
test('esqueletos em uso: os 3 mestres têm o esqueleto da pose de corrida em raw96/', () => {
  assert.deepStrictEqual(emUso().map(e => e[0]).sort(), ['esguio', 'padrao', 'robusto']);
});
test('dianteira: carpo travado (≥ 165°) com o casco no chão, e fechado (< 70°) em no máximo 2 quadros por perna', () => {
  for (const { porte, modo, px, chao } of ciclos()) for (const lado of ['far', 'near']) {
    let fechado = 0;
    px.forEach((o, i) => {
      const [, cot, pul, casco] = perna(o, lado, 'front'), carpo = angulo(cot, pul, casco);
      if (chao - casco[1] < 1.5) assert.ok(carpo >= 165, `${porte} ${modo} quadro ${i} ${lado}: carpo de ${carpo.toFixed(0)}° no apoio`);
      if (carpo < 70) fechado++;
    });
    assert.ok(fechado <= 2, `${porte} ${modo} ${lado}: carpo fechado em ${fechado} quadros`);
  }
});
test('traseira: jarrete ≥ 70° e soldra ≥ 55° em todo quadro', () => {
  for (const { porte, modo, px } of ciclos()) for (const lado of ['far', 'near']) px.forEach((o, i) => {
    const [q, joe, jar, casco] = perna(o, lado, 'hind'), jarrete = angulo(joe, jar, casco), soldra = angulo(q, joe, jar);
    assert.ok(jarrete >= 69.5, `${porte} ${modo} quadro ${i} ${lado}: jarrete de ${jarrete.toFixed(0)}°`);
    assert.ok(soldra >= 54.5, `${porte} ${modo} quadro ${i} ${lado}: soldra de ${soldra.toFixed(0)}°`);
  });
});
test('traseira: no apoio a canela pousa com o casco à frente do jarrete e sai com o casco atrás', () => {
  const { px, chao } = ciclos().find(c => c.porte === 'padrao' && c.modo === 'cruzeiro');
  const canela = i => { const [, , jar, casco] = perna(px[i], 'far', 'hind'); assert.ok(chao - casco[1] < 1.5, `quadro ${i} sem apoio`); return casco[0] - jar[0]; };
  assert.ok(canela(0) > 2, 'pouso (quadro 0): casco à frente do jarrete');
  assert.ok(canela(2) < -1, 'fim do apoio (quadro 2): casco atrás do jarrete');
});
test('tela de 128: nenhuma junta passa de x = 125 nem sai da tela', () => {
  for (const { porte, modo, px } of ciclos()) px.forEach((o, i) => {
    for (const [k, p] of Object.entries(o)) assert.ok(p[0] >= 2 && p[0] <= 125 && p[1] >= 16 && p[1] <= 112, `${porte} ${modo} quadro ${i}: ${k} em ${p.map(v => v.toFixed(0))}`);
  });
});
test('apoios: quadros 0 a 8 com casco no chão (o 4 e o 5 também), 9 a 11 em suspensão com as patas recolhidas', () => {
  for (const { porte, modo, px, chao, q0 } of ciclos()) {
    const corpo = (q0.find(j => j.label === 'near_front_shoulder').x - q0.find(j => j.label === 'near_hind_hip').x) * 128;
    px.forEach((o, i) => {
      const n = noChao(o, chao).length;
      if (i <= 8) assert.ok(n >= 1, `${porte} ${modo} quadro ${i}: sem apoio`);
      else {
        assert.strictEqual(n, 0, `${porte} ${modo} quadro ${i}: casco no chão na suspensão`);
        const xs = ['far_hind_hoof', 'near_hind_hoof', 'far_front_hoof', 'near_front_hoof'].map(k => o[k][0]);
        const aberto = Math.max(...xs) - Math.min(...xs);
        assert.ok(aberto <= corpo, `${porte} ${modo} quadro ${i}: cascos abertos ${aberto.toFixed(0)} px (corpo ${corpo.toFixed(0)})`);
        // recolhidas: nenhum casco de trás fica atrás da garupa nem um da frente passa do peito
        assert.ok(Math.min(...xs) >= o.hips[0] - 0.45 * corpo && Math.max(...xs) <= o.chest[0] + 0.15 * corpo, `${porte} ${modo} quadro ${i}: pata esticada na suspensão`);
      }
    });
  }
});
test('esforço: o cavalo inclinado para a frente e mais baixo, e o jóquei deitado para a frente junto do lombo', () => {
  for (const [porte, q0] of emUso()) {
    const c = cicloGalope(q0, 'cruzeiro', 12, 128, { px96: 1 }).px, e = cicloGalope(q0, 'esforco', 12, 128, { px96: 1 }).px;
    const med = (px, f) => px.reduce((s, o) => s + f(o), 0) / px.length;
    const queda = px => med(px, o => (o.chest[1] - o.hips[1]) / (o.chest[0] - o.hips[0]));
    assert.ok(queda(e) - queda(c) >= Math.tan((MODOS.esforco.inclina - 0.5) * Math.PI / 180), `${porte}: a linha do lombo não inclinou`);
    assert.ok(med(e, o => o.chest[1]) - med(c, o => o.chest[1]) >= 3, `${porte}: o peito não desceu`);
    assert.ok(med(e, o => o.muzzle[1]) - med(c, o => o.muzzle[1]) >= 8, `${porte}: o focinho não desceu`);
    assert.ok(med(e, o => o.jockey_head[0]) - med(c, o => o.jockey_head[0]) >= 4, `${porte}: o jóquei não foi para a frente`);
    assert.ok(med(e, o => o.jockey_head[1]) - med(c, o => o.jockey_head[1]) >= 5, `${porte}: o jóquei não abaixou`);
    // o quadril do jóquei acompanha o lombo: a distância dele à linha garupa–peito não muda mais que 1,5 px
    const folga = o => { const vx = o.chest[0] - o.hips[0], vy = o.chest[1] - o.hips[1]; return ((o.jockey_hip[0] - o.hips[0]) * vy - (o.jockey_hip[1] - o.hips[1]) * vx) / Math.hypot(vx, vy); };
    for (let i = 0; i < 12; i++) assert.ok(Math.abs(folga(e[i]) - folga(c[i])) <= 1.5, `${porte} quadro ${i}: o jóquei flutua ${(folga(e[i]) - folga(c[i])).toFixed(1)} px sobre o lombo`);
  }
});
test('passada de projeto: alcance ÷ quadros de apoio, maior no esforço', () => {
  for (const [porte, q0] of emUso()) {
    const c = cicloGalope(q0, 'cruzeiro', 12, 128, { px96: 1 }), e = cicloGalope(q0, 'esforco', 12, 128, { px96: 1 });
    assert.ok(c.passada > 6 && c.passada < 16, `${porte}: cruzeiro ${c.passada}`);
    assert.ok(e.passada > c.passada, `${porte}: esforço ${e.passada} ≤ cruzeiro ${c.passada}`);
    // o casco de apoio recua mesmo isso de um quadro para o seguinte (a traseira de longe, quadros 0 → 1)
    const recuo = c.px[0].far_hind_hoof[0] - c.px[1].far_hind_hoof[0];
    assert.ok(Math.abs(recuo - c.passada) <= 1.5, `${porte}: recuo ${recuo.toFixed(1)} × passada ${c.passada}`);
  }
  assert.strictEqual(PATAS.length, 4);
});

// ---- fidelidade ao esqueleto (critérios novos do gerador), calibrada nos 6 ciclos de 2026-12-05/06 que estão em raw96/:
// o cruzeiro do padrão e o do esguio saíram com o quadro 11 num "galope voador" (patas esticadas no meio da suspensão
// recolhida) e têm de reprovar; os outros 4 ciclos, sem quadro ruim, têm de passar
const cruDoCiclo = base => {
  const reg = JSON.parse(fs.readFileSync(path.join(RAW, base + '.json'), 'utf8')), bufs = [];
  for (let i = 0; fs.existsSync(path.join(RAW, `${base}-${i}.png`)); i++) bufs.push(fs.readFileSync(path.join(RAW, `${base}-${i}.png`)));
  const kp = reg.pedido.keypoints.map(f => Object.fromEntries(f.map(j => [j.label, [j.x * LADO, j.y * LADO]])));
  return { q: classificar(bufs, true, base, true, { semChao: true }), kp };
};
const fidelidade = base => {
  const { q, kp } = cruDoCiclo(base), cs = criteriosCiclo(/cruzeiro/.test(base) ? 'cruzeiro' : 'esforco', q, kp);
  return { casco: cs.find(c => /cascos no lugar pedido/.test(c.criterio)), recolhida: cs.find(c => /suspensão recolhida/.test(c.criterio)) };
};
test('critérios do ciclo: o quadro 11 esticado do cruzeiro do padrão e do esguio reprova nos dois critérios novos', () => {
  for (const base of ['padrao-lisa-cruzeiro-e8702-0-s8402', 'esguio-lisa-cruzeiro-e8701-1-s8401']) {
    const f = fidelidade(base);
    assert.ok(f.casco && !f.casco.ok && / no quadro 11$/.test(f.casco.valor), `${base}: cascos ${f.casco && f.casco.valor}`);
    assert.ok(f.recolhida && !f.recolhida.ok && / no quadro 11$/.test(f.recolhida.valor), `${base}: suspensão ${f.recolhida && f.recolhida.valor}`);
  }
});
test('critérios do ciclo: os 4 ciclos sem quadro ruim passam nos dois critérios novos', () => {
  for (const base of ['padrao-lisa-esforco-e8702-0-s8452', 'esguio-lisa-esforco-e8701-1-s8451', 'robusto-lisa-cruzeiro-e8703-2-s8403', 'robusto-lisa-esforco-e8703-2-s8453']) {
    const f = fidelidade(base);
    assert.ok(f.casco && f.casco.ok, `${base}: cascos ${f.casco && f.casco.valor}`);
    assert.ok(f.recolhida && f.recolhida.ok, `${base}: suspensão ${f.recolhida && f.recolhida.valor}`);
  }
});
test('critérios do ciclo: sem as juntas pedidas os dois critérios novos ficam de fora; casco desenhado longe do pedido reprova', () => {
  const { q, kp } = cruDoCiclo('padrao-lisa-esforco-e8702-0-s8452');
  assert.ok(!criteriosCiclo('esforco', q).some(c => /cascos no lugar|recolhida/.test(c.criterio)));
  // o mesmo ciclo com os cascos pedidos 30 px para a frente: todo casco desenhado fica longe
  const longe = kp.map(o => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, /_hoof$/.test(k) ? [p[0] + 30, p[1]] : p])));
  const c = criteriosCiclo('esforco', q, longe).find(x => /cascos no lugar pedido/.test(x.criterio));
  assert.ok(!c.ok && parseFloat(c.valor) > LIMITES.casco, c.valor);
  // os cascos achados num quadro de apoio: de 2 a 4 grupos, todos abaixo do lombo
  const gs = cascosGerados(q.quadros[4].idx, kp[4]);
  assert.ok(gs.length >= 2 && gs.length <= 4 && gs.every(g => g.y > kp[4].hips[1] + 6), JSON.stringify(gs));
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

// quadro repetido (revisão do galope, 2026-12-06): o escolha.json pode trocar um quadro do ciclo pela cópia de outro
test('repete: o quadro pedido vira cópia do de origem, os outros não mudam e o ciclo continua com 12', () => {
  const qs = Array.from({ length: 12 }, (_, i) => Uint8Array.from([i, i + 1, i + 2]));
  const feitos = aplicarRepete(qs, { 11: 10 });
  assert.deepStrictEqual(feitos, [{ quadro: 11, de: 10 }]);
  assert.strictEqual(qs.length, 12);
  assert.deepStrictEqual(Array.from(qs[11]), [10, 11, 12]);
  assert.notStrictEqual(qs[11], qs[10], 'é cópia, não o mesmo vetor');
  for (let i = 0; i < 11; i++) assert.deepStrictEqual(Array.from(qs[i]), [i, i + 1, i + 2]);
  assert.deepStrictEqual(aplicarRepete(qs, null), []);
  assert.deepStrictEqual(aplicarRepete(qs, {}), []);
});
test('repete: quadro fora do ciclo, cópia de si mesmo ou cadeia é erro (nada é trocado)', () => {
  const novo = () => Array.from({ length: 12 }, (_, i) => Uint8Array.from([i]));
  for (const mapa of [{ 12: 3 }, { 3: 12 }, { 5: 5 }, { 11: 10, 10: 9 }, { 1.5: 2 }]) {
    const qs = novo();
    assert.throws(() => aplicarRepete(qs, mapa), /repete/, JSON.stringify(mapa));
    qs.forEach((q, i) => assert.strictEqual(q[0], i));
  }
});
const NOVOS = path.join(AQUI, '..', 'assets', 'pixellab', 'novos96');
// o galope dos 3 portes regerado (2026-12-06, receita 4): os dois ciclos presos no escolha.json, sem quadro
// repetido (o "repete" do quadro 11 saiu dos dois), com os cascos desenhados onde o esqueleto pediu, a suspensão do
// cruzeiro recolhida e a passada de projeto no JSON do molde
for (const porte of ['padrao', 'esguio', 'robusto']) test(`moldes do jogo: galope do ${porte} regerado, sem quadro repetido, fiel ao esqueleto e com a passada de projeto`, () => {
  const E = JSON.parse(fs.readFileSync(path.join(NOVOS, 'escolha.json'), 'utf8'))[`${porte}-lisa`];
  const J = JSON.parse(fs.readFileSync(path.join(NOVOS, `molde-${porte}-lisa.json`), 'utf8'));
  assert.ok(E.cruzeiro && E.esforco && !E.repete, JSON.stringify(E));
  assert.strictEqual(J.frames, 12); assert.strictEqual(J.esforco, 12);
  const le = (c, i) => decodePng(fs.readFileSync(path.join(NOVOS, `molde-${porte}-lisa-${c}-${i}.png`)));
  for (const c of ['galope', 'esforco']) for (let i = 0; i < 12; i++) {
    assert.ok(!Buffer.from(le(c, i).rgba).equals(Buffer.from(le(c, (i + 1) % 12).rgba)), `${c}-${i} igual ao seguinte`);
  }
  for (const [etapa, ciclo] of [['cruzeiro', 'galope'], ['esforco', 'esforco']]) {
    assert.strictEqual(J.seeds[etapa], Number(E[etapa].match(/-s([0-9]+)$/)[1]), `seed do ${etapa}`);
    const f = fidelidade(E[etapa]);
    assert.ok(f.casco && f.casco.ok, `${E[etapa]}: cascos ${f.casco && f.casco.valor}`);
    // a passada do JSON é a do esqueleto que desenhou o ciclo, e o esforço anda mais por quadro
    assert.strictEqual(J.passada[ciclo], passadaDosQuadros(cruDoCiclo(E[etapa]).kp), `passada do ${ciclo}`);
  }
  const fc = fidelidade(E.cruzeiro);
  assert.ok(fc.recolhida && fc.recolhida.ok, `cruzeiro: suspensão ${fc.recolhida && fc.recolhida.valor}`);
  assert.ok(J.passada.galope > 8 && J.passada.esforco > J.passada.galope * 1.2, JSON.stringify(J.passada));
});

// ---- ponte entre as posturas (2026-12-07; tools/ponte-postura.mjs, embutida pelo build em arte-embutida.mjs) ----
const { lerMoldes } = await import('./arte-embutida.mjs');
const { PONTE, residuos } = await import('./ponte-postura.mjs');
const reqC = createRequire(import.meta.url), Marcas = reqC('../src/marcas.js'), FXp = reqC('../src/fx.js');
const TAB = (await lerMoldes(path.join(AQUI, '..'))).estilos;
const W96 = 128, H96 = 96;
const idxUrl = (u) => { const d = decodePng(Buffer.from(u.split(',')[1], 'base64')), o = new Uint8Array(d.width * d.height); for (let i = 0; i < o.length; i++) o[i] = d.rgba[i * 4 + 3] < 128 ? 0 : Math.round(d.rgba[i * 4] / 25); return o; };
// um quadro do molde embutido: 'galope-3', 'esforco-9', 'ponte-ida-2' …
function quadroP(porte, q) {
  const e = TAB[porte + '-lisa'], m = q.match(/^(galope|esforco|ponte-ida|ponte-volta)-(\d+)$/), lista = m[1].startsWith('ponte') ? e.ponte[m[1].slice(6)] : e[m[1]];
  return { idx: idxUrl(lista[+m[2]]), anc: { ...e.json.ancoras[q], larguraUtil: e.json.larguraUtil }, pel: e.json.pelagem.quadros[q], J0: Marcas.juntasDe(e.json.pelagem.repouso) };
}
// medidas de um quadro: o focinho (a ponta do cavalo mais à frente acima do peito, sem o jóquei: o pixel mais à direita
// e, nele, o mais alto), o topo da cabeça (colunas ≥ 100, sem o jóquei) e o topo do jóquei
function medidas(Q) {
  let cab = 1e9, joq = 1e9, nx = -1, ny = 0;
  const peito = Q.pel.j[3];   // y do peito (chest)
  for (let i = 0; i < Q.idx.length; i++) {
    const v = Q.idx[i], x = i % W96, y = (i / W96) | 0;
    if (!v) continue;
    if (v === 7 || v === 8) { joq = Math.min(joq, y); continue; }
    if (x >= 100) cab = Math.min(cab, y);
    if (y < peito && x > nx) { nx = x; ny = y; }
  }
  return { nx, ny, cab, joq };
}
// a troca na tela: 2 quadros antes, a ponte (fases 9 a 1) e 2 depois; "antes" = a troca seca no mesmo ponto
const TROCAS = { ida: ['galope', 'esforco'], volta: ['esforco', 'galope'] };
const seqTroca = (s) => [TROCAS[s][0] + '-7', TROCAS[s][0] + '-8', ...[0, 1, 2, 3, 4].map((k) => `ponte-${s}-${k}`), TROCAS[s][1] + '-2', TROCAS[s][1] + '-3'];
const seqSeca = (s) => [TROCAS[s][0] + '-7', TROCAS[s][0] + '-8', ...[9, 10, 11, 0, 1, 2, 3].map((q) => TROCAS[s][1] + '-' + q)];
const saltos = (porte, seq) => { const M = seq.map((q) => medidas(quadroP(porte, q))); return M.slice(1).map((m, k) => ({ focinho: Math.max(Math.abs(m.nx - M[k].nx), Math.abs(m.ny - M[k].ny)), cab: Math.abs(m.cab - M[k].cab), joq: Math.abs(m.joq - M[k].joq) })); };
const maxDe = (L, c) => Math.max(...L.map((x) => x[c]));
test('ponte: o build embute 5 quadros por sentido em cada porte, com âncoras, juntas e rótulos (e os níveis são os do jogo)', () => {
  assert.strictEqual(PONTE.inicio, 9); assert.strictEqual(PONTE.quadros, 5);
  assert.deepStrictEqual(PONTE.niveis.ida, FXp.PONTE_NIVEIS.ida); assert.deepStrictEqual(PONTE.niveis.volta, FXp.PONTE_NIVEIS.volta);
  for (const porte of ['esguio', 'padrao', 'robusto']) {
    const e = TAB[porte + '-lisa'];
    assert.deepStrictEqual(e.json.ponte, { inicio: 9, quadros: 5 }, porte);
    for (const s of ['ida', 'volta']) {
      assert.strictEqual(e.ponte[s].length, 5, porte + ' ' + s);
      e.ponte[s].forEach((u, k) => {
        const d = decodePng(Buffer.from(u.split(',')[1], 'base64'));
        assert.ok(d.width === W96 && d.height === H96, porte + ' ' + s + k);
        for (let i = 0; i < d.width * d.height; i++) assert.ok(d.rgba[i * 4] % 25 === 0 && d.rgba[i * 4] <= 225, 'papel fora da escala de cinza');
        const q = 'ponte-' + s + '-' + k;
        assert.ok(e.json.ancoras[q] && e.json.ancoras[q].nose && e.json.ancoras[q].footY > 0, 'âncora ' + q);
        assert.strictEqual(e.json.pelagem.quadros[q].j.length, 44, 'juntas ' + q);
        assert.ok(e.json.pelagem.quadros[q].rot.length > 0, 'rótulos ' + q);
      });
    }
  }
});
const medidasPonte = {};
// O próprio galope já move o focinho de 4 a 6 px entre quadros vizinhos (a cabeça sobe e desce no ciclo): a ponte não pode
// saltar mais que o maior passo natural dos dois ciclos daquele porte; a troca seca saltava 9 a 15.
const natural = (porte, c) => saltos(porte, Array.from({ length: 13 }, (_, i) => c + '-' + (i % 12)));
test('ponte: na troca o focinho e a cabeça não saltam mais que o maior passo do próprio galope (a troca seca salta 9 ou mais); a cabeça até 5 px e o jóquei até 4', () => {
  for (const porte of ['esguio', 'padrao', 'robusto']) for (const s of ['ida', 'volta']) {
    const dep = saltos(porte, seqTroca(s)), ant = saltos(porte, seqSeca(s)), nat = [...natural(porte, 'galope'), ...natural(porte, 'esforco')];
    medidasPonte[porte + ' ' + s] = { antes: { focinho: maxDe(ant, 'focinho'), cabeca: maxDe(ant, 'cab'), joquei: maxDe(ant, 'joq') }, depois: { focinho: maxDe(dep, 'focinho'), cabeca: maxDe(dep, 'cab'), joquei: maxDe(dep, 'joq') } };
    assert.ok(maxDe(ant, 'focinho') >= 9, porte + ' ' + s + ': a troca seca já não saltava? ' + maxDe(ant, 'focinho'));
    assert.ok(maxDe(dep, 'focinho') <= maxDe(nat, 'focinho'), porte + ' ' + s + ': focinho salta ' + JSON.stringify(dep.map((x) => x.focinho)) + ' (galope até ' + maxDe(nat, 'focinho') + ')');
    assert.ok(maxDe(dep, 'cab') <= Math.max(5, maxDe(nat, 'cab')), porte + ' ' + s + ': cabeça salta ' + JSON.stringify(dep.map((x) => x.cab)) + ' (galope até ' + maxDe(nat, 'cab') + ')');
    // a mediana dos saltos do focinho fica em até 4 px (na volta a cabeça sobe ~18 px em 6 passos: 3 de média é o piso)
    const med = dep.map((x) => x.focinho).sort((x, y) => x - y)[dep.length >> 1];
    assert.ok(med <= 4, porte + ' ' + s + ': mediana ' + med);
    assert.ok(maxDe(dep, 'joq') <= 4, porte + ' ' + s + ': jóquei salta ' + JSON.stringify(dep.map((x) => x.joq)));
  }
  if (process.env.PONTE_MEDIDAS) {
    const nt = {}; for (const porte of ['esguio', 'padrao', 'robusto']) for (const c of ['galope', 'esforco']) { const L = natural(porte, c); nt[porte + ' ' + c] = { focinho: maxDe(L, 'focinho'), cabeca: maxDe(L, 'cab'), joquei: maxDe(L, 'joq') }; }
    console.log(JSON.stringify({ troca: medidasPonte, natural: nt }));
  }
});
test('ponte: os quadros ficam na caixa dos dois ciclos (±2 px) e com os cascos acima da linha do chão do ciclo', () => {
  for (const porte of ['esguio', 'padrao', 'robusto']) {
    const A = TAB[porte + '-lisa'].json.ancoras, cic = Object.keys(A).filter((k) => /^(galope|esforco)-/.test(k)).map((k) => A[k]);
    const x0 = Math.min(...cic.map((a) => a.bbox.x)), x1 = Math.max(...cic.map((a) => a.bbox.x + a.bbox.w)), y0 = Math.min(...cic.map((a) => a.bbox.y)), foot = Math.max(...cic.map((a) => a.footY));
    for (const s of ['ida', 'volta']) for (let k = 0; k < 5; k++) {
      const a = A['ponte-' + s + '-' + k];
      assert.ok(a.bbox.x >= x0 - 2 && a.bbox.x + a.bbox.w <= x1 + 2 && a.bbox.y >= y0 - 2 && a.footY <= foot, porte + ' ' + s + k + ': ' + JSON.stringify(a.bbox) + ' foot ' + a.footY);
    }
  }
});
test('ponte: mapa do corpo válido e as marcas (manta, pampa, leopardo) presas à pelagem em todos os quadros da ponte', () => {
  const MARCAS = [{ cara: 'estrela', patas: 2, corpo: 'pintado' }, { cara: 'listra', patas: 4, corpo: 'malhado' }, { cara: 'nenhuma', patas: 0, corpo: 'leopardo' }];
  for (const porte of ['esguio', 'padrao', 'robusto']) for (const s of ['ida', 'volta']) for (let k = 0; k < 5; k++) {
    const q = 'ponte-' + s + '-' + k, Q = quadroP(porte, q), J = Marcas.juntasDe(Q.pel.j), rot = Marcas.rotulosDe(Q.pel.rot, W96 * H96);
    const corpo = Marcas.mapaCorpo(Marcas.mascaraCorpo(Q.idx, W96, H96, 0), W96, H96, J, Q.J0, true);
    let pel = 0;
    for (let i = 0; i < Q.idx.length; i++) if (Q.idx[i] === 2 || Q.idx[i] === 3) { pel++; assert.ok(Number.isFinite(corpo.U[i]) && Number.isFinite(corpo.V[i]), porte + ' ' + q + ': U/V em ' + i); }
    for (let i = 0; i < rot.length; i++) if (rot[i]) assert.ok(Q.idx[i] === 1 || Q.idx[i] === 2 || Q.idx[i] === 3 || Q.idx[i] === 6, porte + ' ' + q + ': rótulo de perna fora do cavalo');
    // a mesma fase nos dois ciclos dá a faixa do branco esperado
    const fase = (9 + k) % 12, ref = ['galope', 'esforco'].map((c) => quadroP(porte, c + '-' + fase));
    for (const mc of MARCAS) {
      const brancos = (QQ, JJ, rr) => { const cam = Marcas.camadaPelagem(QQ.idx, W96, H96, QQ.anc, mc, 3, { J: JJ, J0: QQ.J0, rot: rr, corpo: Marcas.mapaCorpo(Marcas.mascaraCorpo(QQ.idx, W96, H96, 0), W96, H96, JJ, QQ.J0) }, {}); let n = 0; for (let i = 0; i < cam.length; i++) if (cam[i] >= 1 && cam[i] <= 4 && mc.corpo !== 'liso') { n++; assert.ok(QQ.idx[i] !== 0 && QQ.idx[i] !== 7 && QQ.idx[i] !== 8, porte + ' ' + q + ' ' + mc.corpo + ': branco fora do cavalo'); } return n; };
      const nq = brancos(Q, J, rot), nr = ref.map((R) => brancos(R, Marcas.juntasDe(R.pel.j), Marcas.rotulosDe(R.pel.rot, W96 * H96)));
      assert.ok(nq >= 0.6 * Math.min(...nr) && nq <= 1.4 * Math.max(...nr), porte + ' ' + q + ' ' + mc.corpo + ': ' + nq + ' px de branco (ciclos: ' + nr + ')');
    }
    assert.ok(pel > 1000, porte + ' ' + q + ': só ' + pel + ' px de pelagem');
  }
});
test('ponte: limpeza — nenhum pixel solto e não mais furos e costuras de 1 px que os quadros-fonte', () => {
  for (const porte of ['esguio', 'padrao', 'robusto']) {
    const fonte = ['galope', 'esforco'].flatMap((c) => Array.from({ length: 12 }, (_, i) => residuos(quadroP(porte, c + '-' + i).idx, W96, H96)));
    const lim = { furos: Math.max(...fonte.map((r) => r.furos)), costuras: Math.max(...fonte.map((r) => r.costuras)) };
    for (const s of ['ida', 'volta']) for (let k = 0; k < 5; k++) {
      const r = residuos(quadroP(porte, 'ponte-' + s + '-' + k).idx, W96, H96);
      assert.strictEqual(r.soltos, 0, porte + ' ' + s + k + ': pixel solto');
      assert.ok(r.furos <= lim.furos + 2 && r.costuras <= lim.costuras + 1, porte + ' ' + s + k + ': ' + JSON.stringify(r) + ' (fonte até ' + JSON.stringify(lim) + ')');
    }
  }
});

console.log(`\n${count - fails}/${count} ok`);
process.exitCode = fails ? 1 : 0;
