// prototype/tools/fx-test.js — node prototype/tools/fx-test.js
// Testes das funções puras de prototype/src/fx.js (RaceFx): linha do tempo de efeitos, câmera lenta,
// estado do Dado e arranjo das plaquinhas. O desenho fica para o ui-test (precisa de canvas).
'use strict';
var assert = require('assert');
var G = require('../src/data.js');
var S = require('../src/sim.js');
var FX = require('../src/fx.js');
var fails = 0, count = 0;
function section(t) { console.log('\n## ' + t); }
function test(name, fn) {
  count++;
  try { fn(); console.log('  ok  ' + name); }
  catch (e) { fails++; console.log('  FALHA ' + name + '\n       ' + (e.message || e)); }
}
function cl(o) { return JSON.parse(JSON.stringify(o)); }
var CORES = ['#d8353b', '#2f6fd8', '#f2c230', '#8a4ad8', '#30b060', '#f07a2a', '#e85aa8', '#2ab8b0'];

// corrida real de uma seed fixa: os 3 iniciais + 5 selvagens (8 raias), com frames, como a tela usa
function corrida(seed) {
  var hs = G.STARTERS.concat(G.WILD_HORSES.slice(0, 5));
  var racers = hs.map(function (h, i) { return { horse: cl(h), gear: null, name: 'r' + i, isPlayer: i === 0, silks: CORES[i] }; });
  var sim = S.simulate({ seed: seed, recordFrames: true, racers: racers });
  return { sim: sim, racers: racers };
}
var C1 = corrida(4242);
var DADOS1 = C1.sim.events.filter(function (e) { return e.type === 'dado'; });

section('linha do tempo');
test('timeline tem um \'dado\' por evento com o vencedor do evento', function () {
  assert.ok(DADOS1.length >= 1, 'a corrida de teste tem Dado');
  var tl = FX.timeline(C1.sim, C1.racers);
  var dados = tl.filter(function (it) { return it.kind === 'dado'; });
  assert.strictEqual(dados.length, DADOS1.length);
  dados.forEach(function (it, k) {
    var ev = DADOS1[k];
    assert.strictEqual(it.t0, ev.t); assert.strictEqual(it.t1, ev.t + 2.4);
    assert.strictEqual(it.racer, ev.winner); assert.strictEqual(it.winner, ev.winner);
    assert.deepStrictEqual(it.rolls, ev.rolls);
    assert.strictEqual(it.changed, ev.changed); assert.strictEqual(it.weather, ev.weather);
    // a frase do efeito, a mesma da narração: o trecho do texto do evento depois de ' — '
    assert.strictEqual(it.frase, ev.text.slice(ev.text.indexOf(' — ') + 3));
    assert.ok(/^(o sol abre!|começa a chover!|a névoa desce!|o clima segura!)$/.test(it.frase), it.frase);
  });
});
test('timeline ordenada por t0 e sem mexer na simulação', function () {
  var antes = JSON.stringify(C1.sim.events);
  var tl = FX.timeline(C1.sim, C1.racers);
  for (var k = 1; k < tl.length; k++) assert.ok(tl[k].t0 >= tl[k - 1].t0, 'ordem em ' + k);
  assert.strictEqual(JSON.stringify(C1.sim.events), antes, 'eventos intactos');
  assert.ok(tl.length && tl[0].rolls !== C1.sim.events.filter(function (e) { return e.type === 'dado'; })[0].rolls, 'cópia das rolagens');
});
test('T10: o balão da skill sai do skillId do evento, não do texto (o texto antigo, sem id, ainda serve)', function () {
  var sims = C1.sim.events.filter(function (e) { return e.type === 'skill' && !e.typeSkill; });
  assert.ok(sims.length >= 1, 'a corrida de teste tem skill de vaga');
  sims.forEach(function (e) { assert.ok(G.SKILLS[e.skillId], 'evento sem skillId válido: ' + JSON.stringify(e)); });
  var base = FX.timeline(C1.sim, C1.racers).filter(function (it) { return it.kind === 'skill' && !it.typeSkill; });
  assert.deepStrictEqual(base.map(function (it) { return it.skillId; }), sims.map(function (e) { return e.skillId; }));
  // texto trocado (outra frase de narração): o id ainda acha a skill
  var mudo = cl(C1.sim); mudo.events.forEach(function (e) { if (e.type === 'skill') e.text = 'texto qualquer'; });
  var tl1 = FX.timeline(mudo, C1.racers).filter(function (it) { return it.kind === 'skill' && !it.typeSkill; });
  assert.strictEqual(JSON.stringify(tl1), JSON.stringify(base));
  // evento antigo, sem o id: a busca pelo texto acha a mesma skill
  var velho = cl(C1.sim); velho.events.forEach(function (e) { delete e.skillId; });
  var tl2 = FX.timeline(velho, C1.racers).filter(function (it) { return it.kind === 'skill' && !it.typeSkill; });
  assert.strictEqual(JSON.stringify(tl2), JSON.stringify(base));
});
test('a mesma seed dá a mesma linha do tempo', function () {
  var C2 = corrida(4242);
  assert.strictEqual(JSON.stringify(FX.timeline(C2.sim, C2.racers)), JSON.stringify(FX.timeline(C1.sim, C1.racers)));
});
test('escala de apresentação multiplica as janelas do Dado (padrão 1)', function () {
  var tl = FX.timeline(C1.sim, C1.racers, 4);
  var it = tl.filter(function (x) { return x.kind === 'dado'; })[0];
  assert.strictEqual(it.escala, 4); assert.strictEqual(it.t1, it.t0 + 2.4 * 4);
  assert.strictEqual(FX.slowFactor(tl, it.t0 + 3.2, false), 0.4);
  assert.strictEqual(FX.slowFactor(tl, it.t0 + 3.21, false), 1);
  var semEmpate = it.rolls.map(function (r, i) { return r.rerolls ? -1 : i; }).filter(function (i) { return i >= 0; })[0];
  assert.strictEqual(FX.diceState(it, it.t0 + 1.59, false, semEmpate).fase, 'gira');
  assert.strictEqual(FX.diceState(it, it.t0 + 1.6, false, semEmpate).fase, 'mostra');
  assert.strictEqual(FX.diceState(it, it.t0 + 9.59, false, semEmpate).fase, 'mostra');
  assert.strictEqual(FX.diceState(it, it.t0 + 9.6, false, semEmpate).fase, 'fim');
});

section('câmera lenta');
var ITEM = { kind: 'dado', t0: 30, t1: 32.4, racer: 1, winner: 1, changed: false, weather: 'sol',
  rolls: [{ racer: 0, dice: [55], best: 55, rerolls: 0 }, { racer: 1, dice: [91, 40], best: 91, rerolls: 1 }, { racer: 2, dice: [12], best: 12, rerolls: 0 }] };
test('slowFactor é 0.4 só na janela e 1 fora', function () {
  var tl = [ITEM];
  [[29.99, 1], [30, 0.4], [30.4, 0.4], [30.8, 0.4], [30.81, 1], [32, 1], [32.4, 1], [0, 1]].forEach(function (c) {
    assert.strictEqual(FX.slowFactor(tl, c[0], false), c[1], 't=' + c[0]);
  });
  assert.strictEqual(FX.slowFactor([], 30.2, false), 1);
  assert.strictEqual(FX.slowFactor(null, 30.2, false), 1);
});
test('slowFactor com movimento reduzido: só [t0, t0 + 0.4]', function () {
  var tl = [ITEM];
  [[29.99, 1], [30, 0.4], [30.2, 0.4], [30.4, 0.4], [30.41, 1], [30.8, 1]].forEach(function (c) {
    assert.strictEqual(FX.slowFactor(tl, c[0], true), c[1], 't=' + c[0]);
  });
});
test('slowFactor ignora itens que não são Dado', function () {
  assert.strictEqual(FX.slowFactor([{ kind: 'skill', t0: 30, t1: 35, racer: 0 }], 30.2, false), 1);
});

section('estado do Dado');
test('diceState percorre gira→mostra e regira só com rerolls', function () {
  var semEmpate = function (t) { return FX.diceState(ITEM, t, false, 0).fase; };
  var comEmpate = function (t) { return FX.diceState(ITEM, t, false, 1).fase; };
  assert.strictEqual(semEmpate(29.9), 'fim');
  assert.strictEqual(semEmpate(30), 'gira'); assert.strictEqual(semEmpate(30.39), 'gira');
  assert.strictEqual(semEmpate(30.4), 'mostra'); assert.strictEqual(semEmpate(30.5), 'mostra');
  assert.strictEqual(semEmpate(32.39), 'mostra'); assert.strictEqual(semEmpate(32.4), 'fim');
  assert.strictEqual(comEmpate(30.1), 'gira'); assert.strictEqual(comEmpate(30.4), 'regira');
  assert.strictEqual(comEmpate(30.63), 'regira'); assert.strictEqual(comEmpate(30.64), 'mostra');
  // sem o 4º argumento vale o corredor do item (o vencedor)
  assert.strictEqual(FX.diceState(ITEM, 30.5, false).fase, 'regira');
});
test('diceState com movimento reduzido pula o giro', function () {
  assert.strictEqual(FX.diceState(ITEM, 30, true, 0).fase, 'mostra');
  assert.strictEqual(FX.diceState(ITEM, 30.5, true, 1).fase, 'mostra');
  assert.strictEqual(FX.diceState(ITEM, 32.4, true, 1).fase, 'fim');
});
test('brilho só do vencedor, pulsando em [t0 + 0.64, t0 + 2.4]', function () {
  assert.strictEqual(FX.diceState(ITEM, 30.6, false, 1).brilho, 0);
  assert.strictEqual(FX.diceState(ITEM, 31, false, 0).brilho, 0, 'perdedor não brilha');
  var vals = [];
  for (var t = 30.64; t < 32.4; t += 0.05) {
    var b = FX.diceState(ITEM, t, false, 1).brilho;
    assert.ok(b >= 0 && b <= 1, 'brilho em [0, 1]: ' + b);
    vals.push(b);
  }
  assert.ok(Math.max.apply(null, vals) - Math.min.apply(null, vals) > 0.5, 'pulsa');
  assert.strictEqual(FX.diceState(ITEM, 32.41, false, 1).brilho, 0);
  var red = FX.diceState(ITEM, 31, true, 1).brilho;
  assert.ok(red > 0 && red === FX.diceState(ITEM, 32, true, 1).brilho, 'reduzido: brilho fixo');
});
test('durações reais em x1 (escala da tela): giro ≈ 1 s, desempate até 0,6 s, brilho ≈ 2 s', function () {
  // segundos reais = tempo de apresentação descontada a câmera lenta (0,4 até 0,8)
  var e = 3.9, it = { kind: 'dado', t0: 10, t1: 10 + 2.4 * e, racer: 1, winner: 1, escala: e, rolls: ITEM.rolls };
  function real(t) { return FX.diceState(it, t, false, 1).tempo; }
  assert.ok(Math.abs(real(10 + 0.4 * e) - 1) < 1e-9, 'giro');
  assert.ok(Math.abs(real(10 + 0.64 * e) - real(10 + 0.4 * e) - 0.6) < 1e-9, 'desempate');
  assert.ok(Math.abs(real(it.t1 - 1e-3) - real(10 + 0.64 * e) - 2) < 1e-3, 'brilho do vencedor');
});

section('plaquinhas');
function sobrepoe(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
function confere(out, W, H) {
  for (var i = 0; i < out.length; i++) {
    var r = out[i];
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H, 'fora da tela: ' + JSON.stringify(r));
    for (var j = i + 1; j < out.length; j++) assert.ok(!sobrepoe(r, out[j]), 'sobreposição ' + i + '×' + j + ': ' + JSON.stringify([r, out[j]]));
  }
}
test('layoutBadges com 8 retângulos empilhados não deixa sobreposição nem sai da tela', function () {
  var rects = [];
  for (var i = 0; i < 8; i++) rects.push({ x: 60, y: 40, w: 17, h: 11, j: i });
  var out = FX.layoutBadges(rects, 200, 150);
  assert.strictEqual(out.length, 8);
  out.forEach(function (r, i) { assert.strictEqual(r.j, i, 'mesma ordem'); assert.strictEqual(r.w, 17); assert.strictEqual(r.h, 11); assert.strictEqual(r.x, 60, 'só na vertical'); });
  confere(out, 200, 150);
  assert.deepStrictEqual(rects[0], { x: 60, y: 40, w: 17, h: 11, j: 0 }, 'entrada intacta');
});
test('layoutBadges desvia de obstáculos fixos (etiqueta VOCÊ) sem devolvê-los', function () {
  var voce = { x: 52, y: 28, w: 30, h: 11 }, rects = [];
  for (var i = 0; i < 4; i++) rects.push({ x: 60, y: 30, w: 17, h: 11 });
  var out = FX.layoutBadges(rects, 200, 150, [voce]);
  assert.strictEqual(out.length, 4);
  confere(out.concat([voce]), 200, 150);
  out.forEach(function (r) { assert.strictEqual(r.x, 60, 'só na vertical'); });
  assert.deepStrictEqual(FX.layoutBadges([{ x: 10, y: 10, w: 13, h: 11 }], 200, 150, [voce]), [{ x: 10, y: 10, w: 13, h: 11 }]);
});
test('layoutBadges: raias vizinhas (8 cavalos lado a lado), bordas e caso sem conflito', function () {
  var viz = [];
  for (var i = 0; i < 8; i++) viz.push({ x: 40 + (i % 3) * 4, y: 8 + i * 6, w: 25, h: 11 });
  confere(FX.layoutBadges(viz, 187, 120), 187, 120);
  var borda = FX.layoutBadges([{ x: -8, y: -5, w: 13, h: 11 }, { x: 180, y: 115, w: 13, h: 11 }], 187, 120);
  assert.deepStrictEqual(borda.map(function (r) { return [r.x, r.y]; }), [[0, 0], [174, 109]]);
  var livres = [{ x: 10, y: 10, w: 13, h: 11 }, { x: 60, y: 10, w: 13, h: 11 }];
  assert.deepStrictEqual(FX.layoutBadges(livres, 187, 120), livres);
  // sem altura para empilhar: vai para o lado e continua sem sobreposição
  var aperto = [];
  for (var k = 0; k < 8; k++) aperto.push({ x: 80, y: 20, w: 17, h: 11 });
  confere(FX.layoutBadges(aperto, 187, 40), 187, 40);
});
// V3: histerese. Sem a memória do quadro anterior, quem sobe para desviar depende de quem está mais à esquerda: o
// cavalo que passa 1 px à frente do outro troca as duas plaquinhas de lugar (pula). A memória (prev, pela chave j) é o
// desvio do quadro anterior em relação ao lugar desejado (dy): quem não desviou vai primeiro para o lugar dele; quem
// desviou volta para casa se ela ficou livre, senão repete o desvio se ali estiver livre
function desvios(rects, out, H) {
  var d = {};
  out.forEach(function (r, i) { d[r.j] = r.y - Math.max(0, Math.min(H - r.h, rects[i].y)); });
  return d;
}
test('layoutBadges com a memória do quadro anterior não troca as plaquinhas de lugar (sem pulos)', function () {
  var q1 = [{ j: 0, x: 60, y: 40, w: 17, h: 11 }, { j: 1, x: 61, y: 40, w: 17, h: 11 }];
  var a = FX.layoutBadges(q1, 200, 150);
  confere(a, 200, 150);
  var prev = desvios(q1, a, 150);
  // o quadro seguinte: o cavalo 0 anda 2 px e passa à frente do 1
  var q2 = [{ j: 0, x: 62, y: 40, w: 17, h: 11 }, { j: 1, x: 61, y: 40, w: 17, h: 11 }];
  var semMem = FX.layoutBadges(q2, 200, 150), comMem = FX.layoutBadges(q2, 200, 150, null, prev);
  confere(comMem, 200, 150);
  var y0 = {}, y1 = {}, y2 = {};
  a.forEach(function (r) { y0[r.j] = r.y; }); semMem.forEach(function (r) { y1[r.j] = r.y; }); comMem.forEach(function (r) { y2[r.j] = r.y; });
  assert.notDeepStrictEqual(y1, y0, 'o caso precisa pular sem a memória (senão o teste não prova nada)');
  assert.deepStrictEqual(y2, y0, 'com a memória, cada plaquinha fica na altura do quadro anterior');
});
test('layoutBadges com memória: a plaquinha acompanha o cavalo na vertical (subida, arco da curva)', function () {
  var prev = {}, y = 60;
  for (var q = 0; q < 30; q++) {
    var rs = [{ j: 0, x: 60, y: y, w: 17, h: 11 }], out = FX.layoutBadges(rs, 200, 150, null, prev);
    assert.strictEqual(out[0].y, y, 'quadro ' + q + ': ficou em ' + out[0].y + ', o cavalo pede ' + y);
    prev = desvios(rs, out, 150); y -= 1;
  }
});
test('layoutBadges com memória: quem desviou volta para casa quando o vizinho sai', function () {
  var q1 = [{ j: 0, x: 60, y: 40, w: 17, h: 11 }, { j: 1, x: 61, y: 40, w: 17, h: 11 }];
  var a = FX.layoutBadges(q1, 200, 150), prev = desvios(q1, a, 150);
  var desviou = a.filter(function (r) { return r.y !== 40; })[0];
  assert.ok(desviou, 'uma das duas desvia no 1º quadro');
  // o outro cavalo foi embora (100 px adiante): a que desviou volta para y 40
  var q2 = q1.map(function (r) { return r.j === desviou.j ? r : { j: r.j, x: 160, y: 40, w: 17, h: 11 }; });
  var b = FX.layoutBadges(q2, 200, 150, null, prev);
  b.forEach(function (r) { assert.strictEqual(r.y, 40, 'plaquinha ' + r.j + ' em ' + r.y); });
});
test('layoutBadges com memória: o desvio antigo não vale num lugar ocupado', function () {
  var ocupado = FX.layoutBadges([{ j: 0, x: 60, y: 40, w: 17, h: 11 }, { j: 1, x: 60, y: 40, w: 17, h: 11 }], 200, 150, [{ x: 58, y: 20, w: 20, h: 6 }], { 0: 0, 1: -14 });
  confere(ocupado.concat([{ x: 58, y: 20, w: 20, h: 6 }]), 200, 150);
});

// V3: a caixa que entra no arranjo cobre tudo o que o drawDice pinta (o halo e as faíscas do vencedor passavam dela)
function pintado(roll, ouro, tempo) {
  var px = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, ctx = {
    fillRect: function (x, y, w, h) { px.x0 = Math.min(px.x0, x); px.y0 = Math.min(px.y0, y); px.x1 = Math.max(px.x1, x + w); px.y1 = Math.max(px.y1, y + h); },
    set fillStyle(v) {}, get fillStyle() { return ''; }
  };
  FX.drawDice(ctx, 0, 0, 1, roll, { fase: 'revela', tempo: tempo, dourado: ouro, brilho: 1, reduced: false }, ouro, tempo, '#d8353b');
  return px;
}
test('badgeBounds cobre o halo e as faíscas do vencedor (e a plaquinha comum fica igual ao badgeSize)', function () {
  var rolls = [{ dice: [7], best: 7, rerolls: 0 }, { dice: [42, 87], best: 87, rerolls: 1 }, { dice: [100, 3, 55], best: 100, rerolls: 0 }];
  rolls.forEach(function (roll) {
    var bs = FX.badgeSize(roll), comum = FX.badgeBounds(roll, false), ouro = FX.badgeBounds(roll, true);
    assert.deepStrictEqual(comum, { dx: 0, dy: 0, w: bs.w, h: bs.h }, 'comum: a caixa de sempre');
    var p0 = pintado(roll, false, 0.5);
    assert.ok(p0.x0 >= 0 && p0.y0 >= 0 && p0.x1 <= bs.w && p0.y1 <= bs.h, 'a comum já cabia: ' + JSON.stringify(p0));
    var foraAntes = false;
    for (var t = 0; t < 3; t += 0.01) {
      var p = pintado(roll, true, t);
      if (p.x0 < 0 || p.y0 < 0 || p.x1 > bs.w || p.y1 > bs.h) foraAntes = true;
      assert.ok(p.x0 >= ouro.dx && p.y0 >= ouro.dy && p.x1 <= ouro.dx + ouro.w && p.y1 <= ouro.dy + ouro.h, 't=' + t.toFixed(2) + ' pintou fora de ' + JSON.stringify(ouro) + ': ' + JSON.stringify(p));
    }
    assert.ok(foraAntes, 'o vencedor pintava fora do badgeSize (o caso do bug)');
    // movimento reduzido: sem faíscas, a caixa só reserva o halo
    var red = FX.badgeBounds(roll, true, true);
    assert.ok(red.w < ouro.w && red.h < ouro.h, 'reduzido reserva menos: ' + JSON.stringify(red));
    var ctxR = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, fake = { fillRect: function (x, y, w, h) { ctxR.x0 = Math.min(ctxR.x0, x); ctxR.y0 = Math.min(ctxR.y0, y); ctxR.x1 = Math.max(ctxR.x1, x + w); ctxR.y1 = Math.max(ctxR.y1, y + h); }, set fillStyle(v) {} };
    FX.drawDice(fake, 0, 0, 1, roll, { fase: 'revela', tempo: 1, dourado: true, brilho: 1, reduced: true }, true, 1, '#d8353b');
    assert.ok(ctxR.x0 >= red.dx && ctxR.y0 >= red.dy && ctxR.x1 <= red.dx + red.w && ctxR.y1 <= red.dy + red.h, 'reduzido pintou fora: ' + JSON.stringify([ctxR, red]));
  });
});

test('tamanho da plaquinha e números (melhor em destaque, os outros depois)', function () {
  assert.deepStrictEqual(FX.diceLabels({ dice: [42, 87], best: 87, rerolls: 0 }), { marca: '', best: '87', outros: ['42'] });
  assert.deepStrictEqual(FX.diceLabels({ dice: [100], best: 100, rerolls: 0 }), { marca: '', best: '100', outros: [] });
  assert.deepStrictEqual(FX.diceLabels({ dice: [30, 30, 7], best: 30, rerolls: 0 }), { marca: '', best: '30', outros: ['30', '7'] });
  assert.deepStrictEqual(FX.diceLabels({ dice: [74], best: 74, rerolls: 1 }), { marca: '↻', best: '74', outros: [] });
  var s1 = FX.badgeSize({ dice: [87], best: 87 }), s2 = FX.badgeSize({ dice: [42, 87], best: 87 });
  assert.ok(s1.w >= 9 && s1.h >= 9, JSON.stringify(s1));
  assert.ok(s2.w > s1.w && s2.h === s1.h, 'outros dados alargam a plaquinha');
  assert.strictEqual(FX.badgeSize({ dice: [87], best: 87, rerolls: 2 }).w, s1.w + 6, '↻ (5 px + 1) antes do número');
});
// V3, versão B (escolha do Vinicius, 2026-11-30): os dados extras na fonte 3×5 (menores), depois do traço, com 3 px entre
// eles. Sem o Sprites (Node), a 3×5 mede 4 px por caractere menos 1
test('plaquinha B: extras na fonte 3×5 depois do traço (traço 1 + 2 de folga de cada lado, 3 entre os extras)', function () {
  var w3 = function (t) { return String(t).length * 4 - 1; };
  var s1 = FX.badgeSize({ dice: [87], best: 87 }).w, s30 = FX.badgeSize({ dice: [30], best: 30 }).w;
  assert.strictEqual(FX.badgeSize({ dice: [42, 87], best: 87 }).w, s1 + 5 + w3('42'));
  assert.strictEqual(FX.badgeSize({ dice: [30, 30, 7], best: 30 }).w, s30 + 5 + w3('30') + 3 + w3('7'));
});
section('skills, Garra e cansaço');
// corrida com todas as skills do catálogo distribuídas pelos cavalos (toda skill ativa quando o gatilho acontece);
// sem a skill de tipo (noTypeSkill): aqui só as skills de vaga (a skill de tipo na pista é outra tarefa)
function corridaSkills(seed, escala) {
  var ids = Object.keys(G.SKILLS), hs = G.STARTERS.concat(G.WILD_HORSES.slice(0, 5));
  var racers = hs.map(function (h, i) {
    var c = cl(h);
    c.skills = ids.filter(function (id, q) { return q % hs.length === i; });
    return { horse: c, gear: null, name: 'r' + i, isPlayer: i === 0, silks: CORES[i], noTypeSkill: true };
  });
  var sim = S.simulate({ seed: seed, recordFrames: true, racers: racers, conditions: { distance: 2000 } });
  return { sim: sim, racers: racers, tl: FX.timeline(sim, racers, escala) };
}
// Desde o bloco 1b o jóquei erra pouco (−0,5% a +2,5%, abaixo da reserva de 3%) e quase ninguém se cansa. Para
// exercitar o item 'cansou' da linha do tempo, estes testes correm com um jóquei otimista (só aqui, no TUNING).
function comJoqueiOtimista(fn) {
  var T = S.TUNING, salvo = [T.jockeyErrMin, T.jockeyErrMax];
  T.jockeyErrMin = 0.05; T.jockeyErrMax = 0.15;
  try { return fn(); } finally { T.jockeyErrMin = salvo[0]; T.jockeyErrMax = salvo[1]; }
}
test('skillIcon segue a ordem (5 skills reais do catálogo)', function () {
  assert.strictEqual(FX.skillIcon(G.SKILLS['arranque']), 'ace');          // accelMult
  assert.strictEqual(FX.skillIcon(G.SKILLS['drift']), 'curva');           // curveBonus
  assert.strictEqual(FX.skillIcon(G.SKILLS['segundo-ar']), 'vel');        // speedMult vem antes de staminaRestore (pacote de balanço)
  assert.strictEqual(FX.skillIcon(G.SKILLS['dado-viciado']), 'dado');     // extraDice
  assert.strictEqual(FX.skillIcon(G.SKILLS['sol-a-pino']), 'clima');      // weatherDouble
});
test('skillIcon: primeira chave da lista vence; drainMult só conta se < 1', function () {
  assert.strictEqual(FX.skillIcon(G.SKILLS['saida-rapida']), 'vel', 'accelMult + speedMult => speedMult primeiro');
  assert.strictEqual(FX.skillIcon(G.SKILLS['segundo-ar']), 'vel', 'staminaRestore + speedMult => speedMult primeiro');
  assert.strictEqual(FX.skillIcon(G.SKILLS['sprint']), 'vel', 'drainMult 1.0 (gasto normal) não é fôlego');
  assert.strictEqual(FX.skillIcon({ effect: { drainMult: 1.15 } }), 'vel', 'só drainMult > 1: cai no padrão');
  assert.strictEqual(FX.skillIcon({ effect: { drainMult: 0.7 } }), 'folego');
  assert.strictEqual(FX.skillIcon(G.SKILLS['folego-de-montanha']), 'subida');
  assert.strictEqual(FX.skillIcon(G.SKILLS['casco-firme']), 'subida');
  assert.strictEqual(FX.skillIcon(G.SKILLS['arrancada-final']), 'garra');
  assert.strictEqual(FX.skillIcon({ effect: { garraBoostBonus: 0.02 } }), 'garra');
  assert.strictEqual(FX.skillIcon({ effect: {} }), 'vel');
  assert.strictEqual(FX.skillIcon(null), 'vel');
  Object.keys(G.SKILLS).forEach(function (id) {
    assert.ok(['vel', 'ace', 'folego', 'curva', 'subida', 'dado', 'clima', 'garra'].indexOf(FX.skillIcon(G.SKILLS[id])) >= 0, id);
  });
});
test('nomeCurto: nome inteiro até 12 letras; campo short nos longos; nenhum corte no meio da palavra', function () {
  assert.strictEqual(FX.nomeCurto('Labareda'), 'LABAREDA');
  assert.strictEqual(FX.nomeCurto('Saída Rápida'), 'SAÍDA RÁPIDA');
  assert.strictEqual(FX.nomeCurto('Fôlego de Montanha', 'FÔLEGO MONT.'), 'FÔLEGO MONT.');
  Object.keys(G.SKILLS).forEach(function (id) {
    var sk = G.SKILLS[id], n = FX.nomeCurto(sk.name, sk.short), nome = sk.name.toUpperCase();
    assert.ok(n.length <= 12, id + ' "' + n + '" passa de 12');
    if (nome.length <= 12) { assert.strictEqual(n, nome, id + ' cabe inteiro'); assert.ok(!sk.short, id + ' não precisa de short'); }
    else assert.ok(sk.short, id + ' (' + nome.length + ' letras) precisa de short no catálogo');
    var palavras = nome.split(' ');
    n.split(' ').forEach(function (tok) {
      var ok = palavras.indexOf(tok) >= 0 ||
        (/\.$/.test(tok) && palavras.some(function (w) { return tok.length > 2 && w.indexOf(tok.slice(0, -1)) === 0; }));
      assert.ok(ok, id + ': "' + tok + '" corta a palavra no meio');
    });
    assert.ok(n.split(' ').length >= nome.split(' ').filter(function (w) { return w.length > 2; }).length, id + ' perdeu palavra de peso: ' + n);
  });
  // sem short, o corte do nome é por palavras inteiras
  assert.strictEqual(FX.nomeCurto('Fôlego de Montanha'), 'FÔLEGO');
});
// spec 3c §5: o nome inteiro numa linha quando cabe; senão em duas, quebrando entre palavras; nomeCurto só como último
// recurso (raia estreita demais para duas linhas). A fonte só tem maiúsculas: as linhas saem como o nomeCurto, em maiúsculas
test('nomeEmLinhas: inteiro numa linha se couber; senão duas linhas entre palavras; linhasMax 1 dá o nomeCurto', function () {
  var w = FX.BALAO.textoMax, SP = require('../src/sprites.js');
  function mt(x) { return SP.measureText(x, 1, 'g7'); }   // o balão escreve em Galmuri7
  assert.ok(mt('ARRANCADA FINAL') > w, 'o teste conta com "Arrancada Final" sem caber numa linha');
  assert.deepStrictEqual(FX.nomeEmLinhas('Arrancada Final', w, 2), ['ARRANCADA', 'FINAL']);
  assert.deepStrictEqual(FX.nomeEmLinhas('Arrancada Final', mt('ARRANCADA FINAL'), 2), ['ARRANCADA FINAL'], 'na largura exata cabe numa linha');
  assert.deepStrictEqual(FX.nomeEmLinhas('Labareda', w, 2), ['LABAREDA']);
  assert.deepStrictEqual(FX.nomeEmLinhas('Raízes Firmes', w, 2), ['RAÍZES FIRMES'], 'nome de duas palavras que cabe: uma linha');
  assert.deepStrictEqual(FX.nomeEmLinhas('Labareda', w, 1), ['LABAREDA']);
  // linhasMax 1: o nomeCurto de hoje (com o short do catálogo, quando há)
  assert.deepStrictEqual(FX.nomeEmLinhas('Arrancada Final', w, 1), [FX.nomeCurto('Arrancada Final')]);
  assert.deepStrictEqual(FX.nomeEmLinhas('Arrancada Final', w, 1, 'ARR. FINAL'), ['ARR. FINAL']);
  // três palavras: a quebra de linhas mais equilibradas que caibam
  assert.deepStrictEqual(FX.nomeEmLinhas('Fôlego de Montanha', w, 2), ['FÔLEGO DE', 'MONTANHA']);
  assert.deepStrictEqual(FX.nomeEmLinhas('Canto da Iara', mt('CANTO DA IARA') - 1, 2), ['CANTO', 'DA IARA']);
  // sem quebra que caiba (uma palavra só, ou uma linha larga demais): o nomeCurto
  assert.deepStrictEqual(FX.nomeEmLinhas('Supercalifragilistico', w, 2), [FX.nomeCurto('Supercalifragilistico')]);
  assert.deepStrictEqual(FX.nomeEmLinhas('Arrancada Final', 20, 2, 'ARR. FINAL'), ['ARR. FINAL']);
  // todas as skills do catálogo: em duas linhas, cada linha cabe e as palavras são as do nome, na ordem
  Object.keys(G.SKILLS).map(function (id) { return G.SKILLS[id]; }).concat(Object.keys(G.TYPE_SKILLS).map(function (k) { return G.TYPE_SKILLS[k]; })).forEach(function (sk) {
    var l = FX.nomeEmLinhas(sk.name, w, 2, sk.short);
    assert.ok(l.length >= 1 && l.length <= 2, sk.name);
    l.forEach(function (x) { assert.ok(mt(x) <= w, sk.name + ': "' + x + '" passa de ' + w); });
    assert.strictEqual(l.join(' '), sk.name.toUpperCase(), sk.name + ' inteiro em até duas linhas');
  });
});
test('balão com o nome em duas linhas: mais alto, texto das duas linhas dentro do corpo; uma linha como antes', function () {
  var um = ctxFalso(), dois = ctxFalso(), it = { kind: 'skill', t0: 10, t1: 15, racer: 0, skillId: 'raizes', icon: 'vel', element: 'grama', cavalo: 'grama', nome: 'Raízes Firmes', nomeCurto: 'RAÍZES FIRM.', silks: '#d8353b', raia: 1, escala: 1 };
  var s1 = FX.balloonSize(it, 0), s2 = FX.balloonSize(it, 0, ['RAÍZES', 'FIRMES']), s0 = FX.balloonSize(it, 0, ['RAÍZES FIRM.']);
  assert.deepStrictEqual(s0, s1, 'sem linhas: o nome curto numa linha, do mesmo tamanho');
  assert.strictEqual(s1.h, 13, 'uma linha: 3 de acento + 7 da maiúscula da Galmuri7 + bordas');
  assert.strictEqual(s2.h, FX.BALAO.h2);
  assert.ok(s2.w < s1.w, 'duas linhas curtas: balão mais estreito');
  assert.deepStrictEqual(FX.balloonSize(it, 1, ['RAÍZES', 'FIRMES']), FX.balloonSize(it, 1), 'compacto não muda');
  assert.ok(FX.drawBalloon(um, 0, 0, 1, it, 10.5, 0) && FX.drawBalloon(dois, 0, 0, 1, it, 10.5, 0, ['RAÍZES', 'FIRMES']));
  // (sobe 2 px ao entrar: aos 0,5 s já está no lugar) nada além do contorno de 1 px em volta do corpo e da pontinha
  dois.rects.forEach(function (r) { assert.ok(r.y >= -1 && r.y + r.h <= s2.h + 1 && r.x >= -3 && r.x + r.w <= s2.w + 1, 'fora do balão: ' + JSON.stringify(r)); });
  var lin = dois.rects.filter(function (r) { return r.x >= 19; });   // o texto começa em x = 19 (chip, ícone e folga antes)
  // as maiúsculas em y 4..10 e 14..20 (Galmuri7: 7 px de altura, linhas a cada 10 px)
  assert.ok(lin.some(function (r) { return r.y >= 4 && r.y + r.h <= 11; }) && lin.some(function (r) { return r.y >= 14 && r.y + r.h <= 21; }), 'texto nas duas linhas');
  FX.resetStats(true);
});
test('timeline tem um item por evento skill/garra/cansou', function () { comJoqueiOtimista(function () {
  var visto = { skill: 0, garra: 0, cansou: 0 };
  for (var sd = 1; sd <= 40; sd++) {   // 2000 m (a mais longa do sorteio): com 1000 m ninguém se cansa
    var C = corridaSkills(sd);
    ['skill', 'garra', 'cansou'].forEach(function (tipo) {
      var evs = C.sim.events.filter(function (e) { return e.type === tipo; });
      var its = C.tl.filter(function (it) { return it.kind === tipo; });
      assert.strictEqual(its.length, evs.length, 'seed ' + sd + ' ' + tipo);
      evs.forEach(function (ev, k) {
        assert.strictEqual(its[k].t0, ev.t); assert.strictEqual(its[k].racer, ev.racer);
      });
      visto[tipo] += evs.length;
    });
    for (var q = 1; q < C.tl.length; q++) assert.ok(C.tl[q - 1].t0 <= C.tl[q].t0, 'ordenada por t0');
  }
  assert.ok(visto.skill > 20 && visto.garra > 0 && visto.cansou > 0, 'as corridas exercitam os três tipos ' + JSON.stringify(visto));
}); });
test('cada item de skill acha a skill pelo nome do evento e o ícone dela', function () {
  var sks = [], C = null, sd;
  for (sd = 1; sd <= 6; sd++) {
    C = corridaSkills(sd);
    C.tl.filter(function (it) { return it.kind === 'skill'; }).forEach(function (it) { sks.push({ it: it, C: C }); });
  }
  assert.ok(sks.length >= 30, 'itens de skill nas 6 corridas: ' + sks.length);
  sks.forEach(function (par) {
    var it = par.it, C = par.C;
    var ev = C.sim.events.filter(function (e) { return e.type === 'skill' && e.t === it.t0 && e.racer === it.racer; })[0];
    var sk = G.SKILLS[it.skillId];
    assert.ok(sk && C.racers[it.racer].horse.skills.indexOf(it.skillId) >= 0, 'skill do cavalo');
    assert.ok(ev.text.indexOf(sk.name) >= 0);
    assert.strictEqual(it.icon, FX.skillIcon(sk)); assert.strictEqual(it.element, sk.element);
    assert.strictEqual(it.nome, sk.name);
  });
});
test('duração da skill fica em [1.5, 7] (e durationS/distância/bloco valem dentro do intervalo)', function () {
  var vistas = {};
  for (var sd = 1; sd <= 30; sd++) {
    var C = corridaSkills(sd);
    C.tl.filter(function (it) { return it.kind === 'skill'; }).forEach(function (it) {
      var d = it.t1 - it.t0;
      assert.ok(d >= 1.5 - 1e-9 && d <= 7 + 1e-9, 'seed ' + sd + ' ' + it.skillId + ' duração ' + d);
      var ef = G.SKILLS[it.skillId].effect;
      if (ef.durationS) assert.ok(Math.abs(d - Math.min(7, Math.max(1.5, ef.durationS))) < 1e-9, it.skillId + ' usa durationS');
      vistas[it.skillId] = true;
    });
  }
  assert.ok(Object.keys(vistas).length >= 14, 'a maioria do catálogo foi exercitada: ' + Object.keys(vistas).length);
});
test('duração por distância e por bloco segue os frames da simulação', function () {
  var ok = { dist: 0, bloco: 0 };
  for (var sd = 1; sd <= 8; sd++) {
  var C = corridaSkills(sd);
  C.tl.filter(function (it) { return it.kind === 'skill'; }).forEach(function (it) {
    var ef = G.SKILLS[it.skillId].effect, fr = C.sim.frames, dt = C.sim.dt;
    var i0 = Math.round(it.t0 / dt), p0 = fr[i0].pos[it.racer];
    if (ef.distanceM && !ef.durationS) {
      var alvo = p0 + ef.distanceM, f = i0;
      while (f < fr.length && fr[f].pos[it.racer] < alvo) f++;
      var esperado = f < fr.length ? fr[f].t - it.t0 : C.sim.finishTimes[it.racer] - it.t0;
      assert.ok(Math.abs((it.t1 - it.t0) - Math.min(7, Math.max(1.5, esperado))) < 1e-9, it.skillId + ' distância');
      ok.dist++;
    } else if (ef.blockScoped) {
      var bl = C.sim.conditions.blocks.filter(function (b) { return p0 < b.to; })[0] || C.sim.conditions.blocks[C.sim.conditions.blocks.length - 1];
      var g = i0;
      while (g < fr.length && fr[g].pos[it.racer] < bl.to) g++;
      var esp2 = g < fr.length ? fr[g].t - it.t0 : C.sim.finishTimes[it.racer] - it.t0;
      assert.ok(Math.abs((it.t1 - it.t0) - Math.min(7, Math.max(1.5, esp2))) < 1e-9, it.skillId + ' bloco');
      ok.bloco++;
    }
  });
  }
  assert.ok(ok.dist >= 1 && ok.bloco >= 1, 'exercitou distância e bloco ' + JSON.stringify(ok));
});
test('Garra vai até finishTime + 0.6 e cansou dura 1.5; escala multiplica os limites', function () { comJoqueiOtimista(function () {
  var visto = { garra: 0, cansou: 0 };
  for (var sd = 1; sd <= 60 && (!visto.garra || !visto.cansou); sd++) {   // com o jóquei otimista, o 1º cansaço vem na seed 4
    var C = corridaSkills(sd, 1), C3 = corridaSkills(sd, 3);
    C.tl.forEach(function (it) {
      if (it.kind === 'garra') { assert.ok(Math.abs(it.t1 - (C.sim.finishTimes[it.racer] + 0.6)) < 1e-9); visto.garra++; }
      if (it.kind === 'cansou') { assert.strictEqual(it.t1, it.t0 + 1.5); visto.cansou++; }
    });
    C3.tl.forEach(function (it) {
      if (it.kind === 'cansou') assert.strictEqual(it.t1, it.t0 + 4.5);
      if (it.kind === 'skill') { var d = it.t1 - it.t0; assert.ok(d >= 4.5 - 1e-9 && d <= 21 + 1e-9); }
    });
  }
  assert.ok(visto.garra && visto.cansou, 'achou Garra e cansou ' + JSON.stringify(visto));
}); });
test('a linha do tempo de skills é a mesma para a mesma seed e não mexe na simulação', function () {
  var a = corridaSkills(9), antes = JSON.stringify(a.sim.events), b = corridaSkills(9);
  assert.deepStrictEqual(a.tl, b.tl);
  FX.timeline(a.sim, a.racers, 3);
  assert.strictEqual(JSON.stringify(a.sim.events), antes);
});

section('skills com rank na corrida (sem sorteio)');
// um cavalo de teste: inicial copiado, com as skills e os ranks dados
function comRank(base, skills, ranks, extra) {
  var h = cl(base); h.skills = skills; h.skillRanks = ranks || {};
  if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
  return h;
}
function corre(seed, cond, horses, entradas) {
  return S.simulate({ seed: seed, recordFrames: true, conditions: cl(cond), racers: horses.map(function (h, i) {
    var e = { horse: h, name: 'r' + i, noTypeSkill: true };
    if (entradas && entradas[i]) Object.keys(entradas[i]).forEach(function (k) { e[k] = entradas[i][k]; });
    return e;
  }) });
}
function skillsDe(res, racer, nome) { return res.events.filter(function (e) { return e.type === 'skill' && !e.typeSkill && e.racer === racer && (!nome || e.text.indexOf(' ativou ' + nome + '!') >= 0); }); }
var PISTA_R = { distance: 1600, surface: 'grama', weather: 'nublado', blocks: [{ type: 'reta', from: 0, to: 400 }, { type: 'curva', from: 400, to: 700 }, { type: 'subida', from: 700, to: 1000 }, { type: 'reta', from: 1000, to: 1600 }] };
var BRASA = G.STARTERS[0], MARE = G.STARTERS[1], IPE = G.STARTERS[2];
test('skill sem sorteio: um Comum nível 1 com Arranque ativa em 200 seeds de 200, e o evento traz o rank', function () {
  var h = comRank(BRASA, ['arranque'], { arranque: 3 }, { rarity: 'comum', level: 1 });
  for (var s = 1; s <= 200; s++) {
    var res = corre(s, PISTA_R, [h, cl(MARE)]), ev = skillsDe(res, 0, 'Arranque');
    assert.strictEqual(ev.length, 1, 'seed ' + s); assert.strictEqual(ev[0].rank, 3);
    if (s === 1) assert.deepStrictEqual(res.racerInfo[0].skillRanks, { arranque: 3 });
  }
});
test('rank 5 do Segundo Ar dispara com 35% de estamina; o rank 4 só com 30%', function () {
  [5, 4].forEach(function (rank) {
    for (var s = 1; s <= 12; s++) {
      var res = corre(s, PISTA_R, [comRank(BRASA, ['segundo-ar'], { 'segundo-ar': rank }), cl(MARE)]), ev = skillsDe(res, 0, 'Segundo Ar');
      assert.strictEqual(ev.length, 1, 'rank ' + rank + ' seed ' + s + ': ativa uma vez');
      var est = res.frames[Math.round(ev[0].t * 10)].stamina[0];
      if (rank === 5) assert.ok(est <= 0.35 && est > 0.30, 'rank 5 seed ' + s + ': estamina ' + est);
      else assert.ok(est <= 0.30 && est > 0.25, 'rank 4 seed ' + s + ': estamina ' + est);
    }
  });
});
test('rank 5 do Sprint dispara numa reta de 100 a 149 m; o rank 4 não; a Nascente (mesmo gatilho) continua em 150 m', function () {
  var cond = { distance: 1000, surface: 'grama', weather: 'nublado', blocks: [{ type: 'reta', from: 0, to: 300 }, { type: 'curva', from: 300, to: 500 }, { type: 'reta', from: 500, to: 620 }, { type: 'curva', from: 620, to: 1000 }] };
  for (var s = 1; s <= 10; s++) {
    var r5 = corre(s, cond, [comRank(MARE, ['sprint', 'nascente'], { sprint: 5, nascente: 5 }), cl(BRASA)]);
    var r4 = corre(s, cond, [comRank(MARE, ['sprint', 'nascente'], { sprint: 4, nascente: 4 }), cl(BRASA)]);
    var e5 = skillsDe(r5, 0, 'Sprint');
    assert.strictEqual(e5.length, 1, 'seed ' + s); assert.strictEqual(e5[0].rank, 5);
    var pos = r5.frames[Math.round(e5[0].t * 10)].pos[0]; assert.ok(pos >= 500 && pos < 620, 'na reta de 120 m: ' + pos);
    assert.strictEqual(skillsDe(r4, 0, 'Sprint').length, 0, 'rank 4 seed ' + s);
    assert.strictEqual(skillsDe(r5, 0, 'Nascente').length, 0, 'a Nascente não ganhou a reta curta');
  }
  // reta de 99 m: nem no rank 5
  cond.blocks[2].to = 599; cond.blocks[3].from = 599;
  assert.strictEqual(skillsDe(corre(1, cond, [comRank(MARE, ['sprint'], { sprint: 5 }), cl(BRASA)]), 0, 'Sprint').length, 0);
});
// troca o marco de uma skill só durante fn (para comparar a corrida com e sem ele)
function comMarco(id, marco, fn) {
  var salvo = G.SKILLS[id].rank5; G.SKILLS[id].rank5 = marco;
  try { return fn(); } finally { G.SKILLS[id].rank5 = salvo; }
}
test('marco do clima: com Sol a Pino rank 5, o reforço vale até 15 s depois de o Dado virar o clima, e some depois', function () {
  var cond = { distance: 2000, surface: 'grama', weather: 'sol', blocks: [{ type: 'reta', from: 0, to: 2000 }] };
  var fogo = comRank(BRASA, ['sol-a-pino'], { 'sol-a-pino': 5 }), agua = cl(MARE), achou = 0;
  for (var s = 1; s <= 80 && achou < 3; s++) {
    var a = corre(s, cond, [fogo, agua]);
    var virou = a.events.filter(function (e) { return e.type === 'clima'; });
    if (!virou.length || virou[0].weather === 'sol') continue;
    var tc = virou[0].t;
    if (virou.length > 1 && virou[1].t < tc + 25) continue;          // o clima não muda de novo na janela
    if (a.finishTimes[0] < tc + 25 || tc < 5) continue;
    achou++;
    assert.strictEqual(skillsDe(a, 0, 'Sol a Pino').length, 1);
    var sem = comMarco('sol-a-pino', {}, function () { return corre(s, cond, [fogo, agua]); });
    var longo = comMarco('sol-a-pino', { weatherLingerS: 1000 }, function () { return corre(s, cond, [fogo, agua]); });
    var f = function (res, t) { return res.frames[Math.round(t * 10)].pos[0]; };
    assert.strictEqual(f(a, tc), f(sem, tc), 'seed ' + s + ': até o clima virar, igual a quem não tem o marco');
    assert.ok(f(a, tc + 10) > f(sem, tc + 10), 'seed ' + s + ': 10 s depois, o marco segura o reforço (' + f(a, tc + 10) + ' × ' + f(sem, tc + 10) + ')');
    assert.strictEqual(f(a, tc + 15), f(longo, tc + 15), 'seed ' + s + ': nos 15 s, igual a um reforço que não acaba');
    assert.ok(f(a, tc + 24) < f(longo, tc + 24), 'seed ' + s + ': depois dos 15 s o reforço some');
    // sem o marco (rank 4), virar o clima tira o reforço na hora
    var r4 = corre(s, cond, [comRank(BRASA, ['sol-a-pino'], { 'sol-a-pino': 4 }), agua]);
    var r4longo = comMarco('sol-a-pino', { weatherLingerS: 1000 }, function () { return corre(s, cond, [comRank(BRASA, ['sol-a-pino'], { 'sol-a-pino': 4 }), agua]); });
    assert.strictEqual(JSON.stringify(r4.frames), JSON.stringify(r4longo.frames), 'o marco só vale no rank 5'); assert.notStrictEqual(r4.tuningHash, r4longo.tuningHash, 'o marco entra na impressão digital das regras');
  }
  assert.strictEqual(achou, 3, 'seeds em que o Dado tira o sol');
});
test('Dado Viciado rank 5 rola 3 ou 4 dados (com o 2º da Sorte); rank 2 rola 1 extra que nunca passa de 70', function () {
  var cond = { distance: 1400, surface: 'grama', weather: 'nublado', blocks: [{ type: 'reta', from: 0, to: 1400 }] };
  var maior2 = 0, quatro = 0, tres = 0;
  for (var s = 1; s <= 120; s++) {
    var a = corre(s, cond, [comRank(BRASA, ['dado-viciado'], { 'dado-viciado': 5 }), cl(MARE)]);
    var b = corre(s, cond, [comRank(BRASA, ['dado-viciado'], { 'dado-viciado': 2 }), cl(MARE)]);
    a.events.filter(function (e) { return e.type === 'dado'; }).forEach(function (d) {
      var n = d.rolls[0].dice.length; assert.ok(n === 3 || n === 4, 'rank 5: ' + n + ' dados'); if (n === 4) quatro++; else tres++;
      assert.ok(d.rolls[1].dice.length <= 2, 'quem não tem a skill não ganha dado');
    });
    b.events.filter(function (e) { return e.type === 'dado'; }).forEach(function (d) {
      var dice = d.rolls[0].dice; assert.ok(dice.length === 2 || dice.length === 3, 'rank 2: ' + dice.length + ' dados');
      var extra = dice[dice.length - 1]; assert.ok(extra >= 1 && extra <= 70, 'extra ' + extra); maior2 = Math.max(maior2, extra);
    });
    assert.strictEqual(skillsDe(a, 0, 'Dado Viciado').length, 1);
  }
  assert.ok(maior2 > 60, 'o extra do rank 2 passa de 60 às vezes (teto 70): ' + maior2);
  assert.ok(tres > 0 && quatro > 0, 'com a Sorte da Brasa, há rodadas com e sem o 2º dado: ' + tres + ' / ' + quatro);
});
test('mesma seed e mesmos ranks dão o mesmo resultado; subir um rank muda o resultado', function () {
  for (var s = 1; s <= 10; s++) {
    var mk = function (r) { return corre(s, PISTA_R, [comRank(BRASA, ['arranque', 'drift'], { arranque: r, drift: 2 }), cl(MARE), cl(IPE)]); };
    var a = mk(2), b = mk(2), c = mk(3);
    assert.strictEqual(JSON.stringify(a), JSON.stringify(b), 'seed ' + s);
    assert.notStrictEqual(JSON.stringify(a.frames), JSON.stringify(c.frames), 'seed ' + s + ': o rank 3 corre diferente do 2');
    assert.ok(c.frames[40].pos[0] > a.frames[40].pos[0], 'seed ' + s + ': Arranque III sai na frente do II');
    // rank ausente, inválido ou de skill que o cavalo não tem vale 1
    var semRank = corre(s, PISTA_R, [comRank(BRASA, ['arranque'], null), cl(MARE)]);
    var lixo = corre(s, PISTA_R, [comRank(BRASA, ['arranque'], { arranque: 9, sprint: 5 }), cl(MARE)]);
    var um = corre(s, PISTA_R, [comRank(BRASA, ['arranque'], { arranque: 1 }), cl(MARE)]);
    assert.strictEqual(JSON.stringify(semRank), JSON.stringify(um)); assert.strictEqual(JSON.stringify(lixo), JSON.stringify(um));
  }
});
test('skillScale (1 a 1,1) reforça o efeito das skills do corredor; fora da faixa vale 1', function () {
  var hs = [comRank(BRASA, ['arranque'], { arranque: 2 }), cl(MARE)];
  var base = corre(7, PISTA_R, hs), com = corre(7, PISTA_R, hs, [{ skillScale: 1.05 }]);
  assert.ok(com.frames[40].pos[0] > base.frames[40].pos[0], 'com 1,05 o Arranque rende mais');
  [0.9, 1.2, NaN, '1.05', null].forEach(function (x) { assert.strictEqual(JSON.stringify(corre(7, PISTA_R, hs, [{ skillScale: x }])), JSON.stringify(base), String(x)); });
});
test('marcos: o Fôlego de Montanha recupera 3% ao sair da subida; a Arrancada Final dá velocidade até a chegada', function () {
  var hf = [comRank(BRASA, ['folego-de-montanha'], { 'folego-de-montanha': 5 }), cl(MARE)];
  var a = corre(3, PISTA_R, hf), sem = comMarco('folego-de-montanha', {}, function () { return corre(3, PISTA_R, hf); });
  var sai = 0; while (a.frames[sai].pos[0] < 1000) sai++;
  assert.strictEqual(a.frames[sai - 1].stamina[0], sem.frames[sai - 1].stamina[0], 'dentro da subida, igual');
  var ganho = a.frames[sai + 1].stamina[0] - sem.frames[sai + 1].stamina[0];
  assert.ok(Math.abs(ganho - 0.03) < 0.002, 'recuperou ' + ganho);
  var ha = [comRank(BRASA, ['arrancada-final'], { 'arrancada-final': 5 }), cl(MARE)];
  var b = corre(3, PISTA_R, ha), semB = comMarco('arrancada-final', {}, function () { return corre(3, PISTA_R, ha); });
  assert.ok(b.finishTimes[0] < semB.finishTimes[0], 'chega antes com o marco: ' + b.finishTimes[0] + ' × ' + semB.finishTimes[0]);
  var ev = skillsDe(b, 0, 'Arrancada Final')[0], q = Math.round(ev.t * 10);
  assert.strictEqual(b.frames[q].pos[0], semB.frames[q].pos[0], 'até a arrancada, igual');
});
test('nenhuma chamada a Math.random nem ao relógio durante simulate', function () {
  var mr = Math.random, dn = Date.now, usou = false;
  Math.random = function () { usou = true; return mr.apply(Math, arguments); };
  Date.now = function () { usou = true; return dn.apply(Date, arguments); };
  try {
    var ids = Object.keys(G.SKILLS), hs = G.STARTERS.concat(G.WILD_HORSES.slice(0, 5));
    for (var s = 1; s <= 6; s++) {
      corre(s, { distance: 1800, surface: 'terra', weather: ['sol', 'chuva', 'nevoa'][s % 3], blocks: PISTA_R.blocks.concat([{ type: 'curva', from: 1600, to: 1800 }]) }, hs.map(function (h, i) {
        var sk = ids.filter(function (id, q) { return q % hs.length === i; }), rk = {};
        sk.forEach(function (id) { rk[id] = 1 + (s + i) % 5; });
        return comRank(h, sk, rk);
      }));
    }
  } finally { Math.random = mr; Date.now = dn; }
  assert.ok(!usou);
});

test('linha do tempo: o item da skill traz o rank do evento; o balão mostra o rank em romano a partir do II', function () {
  var hs = [comRank(BRASA, ['arranque'], { arranque: 3 }), comRank(MARE, ['arranque'], { arranque: 1 }), comRank(IPE, ['arranque'], { arranque: 5 })];
  var racers = hs.map(function (h, i) { return { horse: h, name: 'r' + i, noTypeSkill: true, silks: CORES[i] }; });
  var sim = S.simulate({ seed: 5, recordFrames: true, conditions: cl(PISTA_R), racers: racers });
  var itens = FX.timeline(sim, racers).filter(function (it) { return it.kind === 'skill'; });
  assert.deepStrictEqual(itens.map(function (it) { return it.rank; }), [3, 1, 5]);
  assert.deepStrictEqual(itens.map(function (it) { return FX.linhasBalao(it, FX.BALAO.textoMax, 2); }), [['ARRANQUE III'], ['ARRANQUE'], ['ARRANQUE V']]);
  assert.deepStrictEqual([1, 2, 3, 4, 5, 0, 6, '3', undefined].map(FX.rankRomano), ['', 'II', 'III', 'IV', 'V', '', '', '', '']);
  assert.deepStrictEqual(itens.map(FX.rankMax), [false, false, true]);
  // nome em duas linhas: o rank vai no fim da última; o balão cresce com o texto
  var fm = { kind: 'skill', nome: 'Fôlego de Montanha', nomeCurto: 'FÔLEGO MONT.', rank: 4, t0: 0, escala: 1 };
  assert.deepStrictEqual(FX.linhasBalao(fm, FX.BALAO.textoMax, 2), ['FÔLEGO DE', 'MONTANHA IV']);
  assert.deepStrictEqual(FX.linhasBalao(fm, FX.BALAO.textoMax, 1), ['FÔLEGO MONT. IV']);
  var semRank = { kind: 'skill', nome: 'Arranque', nomeCurto: 'ARRANQUE', rank: 1, t0: 0, escala: 1 }, com = { kind: 'skill', nome: 'Arranque', nomeCurto: 'ARRANQUE', rank: 3, t0: 0, escala: 1 };
  assert.ok(FX.balloonSize(com, 0).w > FX.balloonSize(semRank, 0).w, 'sem linhas, o balão usa o nome curto com o rank');
  assert.strictEqual(FX.balloonSize(com, 0, FX.linhasBalao(com, FX.BALAO.textoMax, 2)).w, FX.balloonSize(com, 0).w);
  // a skill de tipo e a Garra não têm rank
  assert.deepStrictEqual(FX.linhasBalao({ kind: 'skill', typeSkill: true, nome: 'Labareda', nomeCurto: 'LABAREDA', rank: 5 }, FX.BALAO.textoMax, 2), ['LABAREDA']);
  assert.strictEqual(FX.rankMax({ kind: 'skill', typeSkill: true, rank: 5 }), false); assert.strictEqual(FX.rankMax({ kind: 'garra', rank: 5 }), false); assert.strictEqual(FX.rankMax(null), false);
});
test('rank V: o balão e o brilho ficam dourados; a duração do item segue o marco (Saída Rápida 8 s, Arrancada Final até a chegada)', function () {
  var pintou = [];
  var ctx = { globalAlpha: 1, set fillStyle(v) { this._f = v; }, get fillStyle() { return this._f; }, fillRect: function () { pintou.push(this._f); }, drawImage: function () {} };
  function cores(rank) { pintou = []; FX.drawBalloon(ctx, 10, 10, 2, { kind: 'skill', nome: 'Sprint', nomeCurto: 'SPRINT', rank: rank, t0: 0, escala: 1, element: 'geral', cavalo: 'fogo', raia: 1, silks: '#d8353b' }, 0.5, 0); return pintou.slice(); }
  var c4 = cores(4), c5 = cores(5);
  assert.strictEqual(c5[0].toLowerCase(), '#f9c22b', 'a moldura dourada é o primeiro retângulo');
  assert.notStrictEqual(c4[0].toLowerCase(), '#f9c22b', 'no rank IV o primeiro retângulo é o contorno escuro'); assert.strictEqual(c5[1], c4[0], 'depois da moldura, o contorno de sempre');
  assert.ok(c5.indexOf('#fbff86') >= 0 && c4.indexOf('#fbff86') < 0, 'o texto do rank V é ouro claro');
  var g4 = FX.glow({ kind: 'skill', rank: 4, t0: 0, t1: 5, escala: 1, element: 'geral', cavalo: 'agua' }, 1, true), g5 = FX.glow({ kind: 'skill', rank: 5, t0: 0, t1: 5, escala: 1, element: 'geral', cavalo: 'agua' }, 1, true);
  assert.notStrictEqual(g5.cor, g4.cor); assert.ok(g5.alpha > g4.alpha);
  // duração: o item do rank 5 dura o que o marco manda
  var cond = { distance: 1600, surface: 'grama', weather: 'nublado', blocks: [{ type: 'reta', from: 0, to: 300 }, { type: 'curva', from: 300, to: 500 }, { type: 'reta', from: 500, to: 1600 }] };
  function dur(id, rank) {
    var h = comRank(BRASA, [id], {}); h.skillRanks[id] = rank;
    var racers = [{ horse: h, name: 'a', noTypeSkill: true }, { horse: cl(MARE), name: 'b', noTypeSkill: true }];
    var sim = S.simulate({ seed: 9, recordFrames: true, conditions: cl(cond), racers: racers });
    var it = FX.timeline(sim, racers).filter(function (x) { return x.kind === 'skill' && x.racer === 0; })[0];
    return { d: it.t1 - it.t0, fim: sim.finishTimes[0], t0: it.t0 };
  }
  assert.ok(Math.abs(dur('saida-rapida', 4).d - Math.min(FX.BALAO.efeitoMax, G.SKILLS['saida-rapida'].effect.durationS)) < 1e-9);
  assert.ok(Math.abs(dur('saida-rapida', 5).d - Math.min(FX.BALAO.efeitoMax, G.SKILLS['saida-rapida'].rank5.durationS)) < 1e-9);
  var a4 = dur('arrancada-final', 4), a5 = dur('arrancada-final', 5);
  assert.ok(Math.abs(a4.d - FX.BALAO.efeitoMin) < 1e-9, 'sem o marco, o efeito é instantâneo (vale o mínimo): ' + a4.d);
  assert.ok(Math.abs(a5.d - Math.max(FX.BALAO.efeitoMin, Math.min(FX.BALAO.efeitoMax, a5.fim - a5.t0))) < 1e-6, 'com o marco, até a chegada (ou o teto): ' + a5.d);
});

section('balão e contorno (desenho com contexto falso)');
// contexto que só registra fillRect/estilo: o suficiente para contar o que foi desenhado
function ctxFalso() {
  var c = { rects: [], fillStyle: '', globalAlpha: 1 };
  c.fillRect = function (x, y, w, h) { c.rects.push({ x: x, y: y, w: w, h: h, cor: c.fillStyle, a: c.globalAlpha }); };
  c.save = function () {}; c.restore = function () {};
  c.imgs = [];
  c.drawImage = function () { c.imgs.push({ args: Array.prototype.slice.call(arguments), liso: c.imageSmoothingEnabled }); };
  return c;
}
var ITEM_SKILL = { kind: 'skill', t0: 10, t1: 15, racer: 0, skillId: 'labareda', icon: 'vel', element: 'fogo', cavalo: 'fogo', nome: 'Labareda', nomeCurto: 'LABAREDA', silks: '#d8353b', raia: 1, escala: 1 };
test('balão: aparece em [t0, t0 + 1.5), conta em _stats.baloes e some depois', function () {
  FX.resetStats(true);
  var c = ctxFalso();
  assert.strictEqual(FX.drawBalloon(c, 10, 10, 2, ITEM_SKILL, 9.9, 0), false, 'antes');
  assert.strictEqual(FX.drawBalloon(c, 10, 10, 2, ITEM_SKILL, 10.5, 0), true);
  assert.strictEqual(FX.drawBalloon(c, 10, 10, 2, ITEM_SKILL, 11.4, 1), true);
  assert.strictEqual(FX.drawBalloon(c, 10, 10, 2, ITEM_SKILL, 11.5, 0), false, 'depois');
  assert.strictEqual(FX._stats.baloes, 2);
  assert.ok(c.rects.length > 20, 'ícone e texto saem de fillRect');
  FX.resetStats(true);
});
test('balão de Garra e de cansou: tamanho e cores próprios', function () {
  var g = { kind: 'garra', t0: 10, t1: 30, racer: 0, icon: 'garra', element: 'fogo', silks: '#d8353b', raia: 1, escala: 1 };
  var z = { kind: 'cansou', t0: 10, t1: 11.5, racer: 0, silks: '#2f6fd8', raia: 2, escala: 1 };
  var cg = ctxFalso(), cz = ctxFalso();
  assert.ok(FX.drawBalloon(cg, 0, 0, 2, g, 10.2, 0) && FX.drawBalloon(cz, 0, 0, 2, z, 10.2, 0));
  var GARRA = ['#f9c22b', '#fbff86', '#fbb954'];   // o ouro e os tons claros dele, na mestra
  assert.ok(cg.rects.some(function (r) { return GARRA.indexOf(r.cor) >= 0; }), 'Garra em dourado (ícone e texto)');
  assert.ok(cz.rects.every(function (r) { return GARRA.indexOf(r.cor) < 0; }), 'cansou sem dourado');
  assert.ok(cz.rects.some(function (r) { return r.cor === '#c7dcd0'; }) && cz.rects.some(function (r) { return r.cor === '#3e3546'; }), 'cansou em cinza');
  assert.ok(cg.rects.some(function (r) { return r.cor === '#d8353b'; }), 'borda e chip na cor da seda da raia');
  var sz = FX.balloonSize(ITEM_SKILL, 0), sg = FX.balloonSize(g, 0), sc = FX.balloonSize(z, 0), sp1 = FX.balloonSize(ITEM_SKILL, 1);
  assert.ok(sz.w > 20 && sz.h === 13 && sg.w > 20 && sc.w > 20);
  assert.ok(sp1.w < sz.w, 'pilha > 0 é compacta');
  FX.resetStats(true);
});
test('efeitos: dura t0..t1; vento só fora do reduzido; reduced não desenha nem conta partículas', function () {
  var box = { x: 100, y: 100, w: 80, h: 64, S: 2 };
  FX.resetStats(true);
  var c1 = ctxFalso();
  assert.strictEqual(FX.drawSkillAura(c1, box, ITEM_SKILL, 9, false), false);
  assert.strictEqual(FX.drawSkillAura(c1, box, ITEM_SKILL, 15, false), false);
  assert.strictEqual(FX.drawSkillAura(c1, box, ITEM_SKILL, 12, false), true);
  assert.ok(FX._stats.particulas > 0 && c1.rects.length > 0, 'vento conta como partícula');
  FX.resetStats(true);
  var c2 = ctxFalso();
  assert.strictEqual(FX.drawSkillAura(c2, box, ITEM_SKILL, 12, true), true);
  assert.strictEqual(FX._stats.particulas, 0, 'reduced: nada de vento');
  assert.strictEqual(c2.rects.length, 0, 'reduced: nenhum retângulo de efeito (o contorno é a silhueta)');
  var curva = { kind: 'skill', t0: 10, t1: 15, racer: 0, icon: 'curva', element: 'geral', cavalo: 'agua', escala: 1 };
  var fol = { kind: 'skill', t0: 10, t1: 15, racer: 0, icon: 'folego', element: 'agua', cavalo: 'agua', escala: 1 };
  FX.resetStats(true); FX.drawSkillAura(ctxFalso(), box, curva, 12, false); assert.ok(FX._stats.particulas > 0, 'faíscas da curva');
  FX.resetStats(true); FX.drawSkillAura(ctxFalso(), box, fol, 12, false); assert.ok(FX._stats.particulas > 0, '+ do fôlego');
  FX.resetStats(true); FX.drawSkillAura(ctxFalso(), box, curva, 12, true); assert.strictEqual(FX._stats.particulas, 0);
  FX.resetStats(true); FX.drawSkillAura(ctxFalso(), box, fol, 12, true); assert.strictEqual(FX._stats.particulas, 0);
});
test('glow do contorno: some fora de [t0, t1), pulsa e fica parado em reduced; skill geral usa o elemento do cavalo', function () {
  assert.strictEqual(FX.glow(ITEM_SKILL, 9.9, false), null);
  assert.strictEqual(FX.glow(ITEM_SKILL, 15, false), null);
  assert.strictEqual(FX.glow({ kind: 'dado', t0: 0, t1: 9 }, 5, false), null);
  var vistos = {};
  for (var t = 11; t < 13; t += 0.05) vistos[FX.glow(ITEM_SKILL, t, false).alpha.toFixed(2)] = true;
  assert.ok(Object.keys(vistos).length > 5, 'pulsa');
  var r = {};
  for (t = 11; t < 13; t += 0.05) r[FX.glow(ITEM_SKILL, t, true).alpha.toFixed(2)] = true;
  assert.strictEqual(Object.keys(r).length, 1, 'reduced fica parado');
  var g1 = FX.glow(ITEM_SKILL, 12, false), g2 = FX.glow({ kind: 'skill', t0: 10, t1: 15, icon: 'vel', element: 'geral', cavalo: 'agua', escala: 1 }, 12, false);
  assert.notStrictEqual(g1.cor, g2.cor);
  assert.ok(FX.glow(ITEM_SKILL, 10.01, false).alpha < FX.glow(ITEM_SKILL, 12, false).alpha + 1e-9, 'entra suave');
});
test('ícone de clima pelo trigger da skill (sol, gota, névoa)', function () {
  var C = corridaSkills(7);   // seed com sol, chuva e névoa (as três skills de clima ativam; bloco 1b: era a 21)
  var porId = {};
  C.tl.filter(function (it) { return it.kind === 'skill'; }).forEach(function (it) { porId[it.skillId] = it; });
  ['sol-a-pino', 'pe-na-chuva', 'nevoa-amiga'].forEach(function (id) { assert.ok(porId[id], 'seed 7 tem ' + id); assert.strictEqual(porId[id].icon, 'clima'); });
  assert.strictEqual(FX.iconeDe(porId['sol-a-pino']), 'sol');
  assert.strictEqual(FX.iconeDe(porId['pe-na-chuva']), 'gota');
  assert.strictEqual(FX.iconeDe(porId['nevoa-amiga']), 'nevoa');
  assert.strictEqual(FX.iconeDe({ kind: 'skill', icon: 'dado' }), 'dado');
  assert.strictEqual(FX.iconeDe({ kind: 'cansou' }), 'gota');
});
test('acharSkill casa " ativou <Nome>!" (cavalo chamado "Sprint" com Drift e Sprint)', function () {
  var racers = [{ horse: { name: 'Sprint', element: 'neutro', skills: ['drift', 'sprint'] }, silks: '#d8353b' }];
  var sim = { events: [{ t: 5, racer: 0, type: 'skill', text: 'Sprint ativou Drift!' }, { t: 9, racer: 0, type: 'skill', text: 'Sprint ativou Sprint!' }], frames: [], dt: 0.1 };
  var tl = FX.timeline(sim, racers);
  assert.strictEqual(tl[0].skillId, 'drift'); assert.strictEqual(tl[1].skillId, 'sprint');
  assert.strictEqual(tl[0].icon, 'curva'); assert.strictEqual(tl[1].icon, 'vel');
  assert.strictEqual(tl[0].raia, 1); assert.strictEqual(tl[0].silks, '#d8353b');
});
test('desenho é função do tempo: mesmo simT, mesmos retângulos', function () {
  var box = { x: 100, y: 100, w: 80, h: 64, S: 2 }, a = ctxFalso(), b = ctxFalso();
  FX.drawSkillAura(a, box, ITEM_SKILL, 12.3, false); FX.drawSkillAura(b, box, ITEM_SKILL, 12.3, false);
  assert.deepStrictEqual(a.rects, b.rects);
  FX.resetStats(true);
});

section('vento e natureza');
test('wind é determinístico', function () {
  [0, 1, 7, 4242, 101, 4294967295, 2147483648, 123456789].forEach(function (sd) {
    var a = FX.wind(sd), b = FX.wind(sd);
    assert.deepStrictEqual(a, b, 'seed ' + sd);
    assert.ok(['calmo', 'brisa', 'ventania'].indexOf(a.intensity) >= 0, 'intensidade ' + a.intensity);
    assert.ok(a.dir === 1 || a.dir === -1, 'direção ' + a.dir);
  });
  assert.deepStrictEqual(FX.wind('4242'), FX.wind(4242), 'seed em texto vira número');
});
test('wind segue a distribuição (10 000 seeds, ±3 p.p. de 35/40/25 %; direção ~50 %)', function () {
  // duas famílias: seeds seguidas (o caso difícil para um hash fraco) e espalhadas por todo o uint32
  [function (k) { return k + 1; }, function (k) { return (Math.imul(k + 1, 2654435761) >>> 0); }].forEach(function (gera, fam) {
    var n = 10000, c = { calmo: 0, brisa: 0, ventania: 0 }, dir = 0;
    for (var k = 0; k < n; k++) { var w = FX.wind(gera(k)); c[w.intensity]++; if (w.dir > 0) dir++; }
    var alvo = { calmo: 0.35, brisa: 0.40, ventania: 0.25 };
    Object.keys(alvo).forEach(function (q) {
      assert.ok(Math.abs(c[q] / n - alvo[q]) <= 0.03, 'família ' + fam + ': ' + q + ' ' + (100 * c[q] / n).toFixed(1) + ' %');
    });
    assert.ok(Math.abs(dir / n - 0.5) <= 0.03, 'família ' + fam + ': direção → ' + (100 * dir / n).toFixed(1) + ' %');
  });
});
test('rainSlant: o vento inclina a chuva no sentido dele, mais na ventania', function () {
  var c = FX.rainSlant({ intensity: 'calmo', dir: 1 }), b = FX.rainSlant({ intensity: 'brisa', dir: 1 }), v = FX.rainSlant({ intensity: 'ventania', dir: 1 });
  assert.ok(c >= 0 && b > c && v > b, JSON.stringify([c, b, v]));
  assert.strictEqual(FX.rainSlant({ intensity: 'ventania', dir: -1 }), -v);
  assert.strictEqual(FX.rainSlant(null), FX.rainSlant({ intensity: 'calmo', dir: 1 }), 'sem vento = calmo');
});

// contexto falso com drawImage (as nuvens da frente no nublado usam canvas do Sprites só no browser)
function ctxNat() {
  var c = ctxFalso();
  var grava = c.drawImage;
  c.drawImage = function () { c.imagens = (c.imagens || 0) + 1; grava.apply(c, arguments); };
  return c;
}
var NAT = { W: 1200, H: 600, P: 3, laneTop: 270, trackBottom: 540, seed: 77 };
function nat(extra) { var o = {}, k; for (k in NAT) o[k] = NAT[k]; for (k in extra) o[k] = extra[k]; return o; }
var VENTANIA = { intensity: 'ventania', dir: 1 }, BRISA = { intensity: 'brisa', dir: -1 }, CALMO = { intensity: 'calmo', dir: 1 };
function desenha(o) { FX.resetStats(true); var c = ctxNat(); FX.drawNature(c, o); var st = JSON.parse(JSON.stringify(FX._stats.natureza)); return { c: c, st: st }; }
function cores(c) { var s = {}; c.rects.forEach(function (r) { s[r.cor] = true; }); return s; }

test('drawNature: tudo é função do tempo, do índice e da seed (mesmo t ⇒ mesmos retângulos)', function () {
  ['sol', 'chuva', 'nevoa', 'nublado'].forEach(function (w) {
    var a = desenha(nat({ weather: w, wind: VENTANIA, t: 3.21 })), b = desenha(nat({ weather: w, wind: VENTANIA, t: 3.21 }));
    assert.deepStrictEqual(a.c.rects, b.c.rects, w + ': mesmo t');
    var d = desenha(nat({ weather: w, wind: VENTANIA, t: 3.61 }));
    assert.notDeepStrictEqual(a.c.rects, d.c.rects, w + ': t diferente muda o quadro');
    var e = desenha(nat({ weather: w, wind: VENTANIA, t: 3.21, seed: 78 }));
    assert.notDeepStrictEqual(a.c.rects, e.c.rects, w + ': seed diferente muda o quadro');
  });
});
test('chuva: em reduced tem metade dos pingos e não congela (a velocidade de 40 % é medida no teste do deslocamento)', function () {
  var f = desenha(nat({ weather: 'chuva', wind: BRISA, t: 5 })), r = desenha(nat({ weather: 'chuva', wind: BRISA, t: 5, reduced: true }));
  assert.ok(f.st.pingos > 40, 'pingos completos ' + f.st.pingos);
  assert.ok(r.st.pingos > 0 && r.st.pingos <= Math.ceil(f.st.pingos / 2), 'reduced com metade: ' + r.st.pingos + ' de ' + f.st.pingos);
  var r2 = desenha(nat({ weather: 'chuva', wind: BRISA, t: 5.2, reduced: true }));
  assert.notDeepStrictEqual(r.c.rects, r2.c.rects, 'reduced não congela');
});
test('chuva: respingos só na faixa do chão da pista [laneTop, trackBottom]', function () {
  var vistos = 0;
  for (var t = 0; t < 4; t += 0.13) {
    var d = desenha(nat({ weather: 'chuva', wind: VENTANIA, t: t, camada: 'tras' }));
    d.c.rects.filter(function (q) { return q.cor === FX.RAIN.corRespingo; }).forEach(function (q) {
      vistos++;
      assert.ok(q.y >= NAT.laneTop && q.y + q.h <= NAT.trackBottom, 'respingo em y ' + q.y + '..' + (q.y + q.h));
    });
    assert.ok(d.st.respingos <= FX.NATUREZA.respingosMax);
  }
  assert.ok(vistos > 20, 'houve respingos: ' + vistos);
});
test('chuva: relâmpago some em reduced', function () {
  function clarao(red) {
    var n = 0;
    for (var t = 0; t < 34; t += 0.02) {
      var d = desenha(nat({ weather: 'chuva', wind: CALMO, t: t, reduced: red }));
      if (d.st.relampago) n++;
    }
    return n;
  }
  assert.ok(clarao(false) > 0, 'há relâmpago');
  assert.strictEqual(clarao(true), 0, 'reduced sem relâmpago');
});
test('sol: raios de luz; faixas de calor somem em reduced', function () {
  var f = desenha(nat({ weather: 'sol', wind: BRISA, t: 2 })), r = desenha(nat({ weather: 'sol', wind: BRISA, t: 2, reduced: true }));
  assert.ok(f.st.raios > 0 && r.st.raios > 0, 'raios nos dois');
  assert.ok(f.st.calor > 0, 'calor no completo');
  assert.strictEqual(r.st.calor, 0, 'reduced sem calor');
});
test('névoa: camada de trás em drawNature e da frente em drawFogFront, andando com o vento', function () {
  var a = desenha(nat({ weather: 'nevoa', wind: VENTANIA, t: 1, camada: 'tras' }));
  assert.ok(a.st.nevoa > 0, 'camada de trás');
  FX.resetStats(true);
  var c1 = ctxNat(), c2 = ctxNat();
  FX.drawFogFront(c1, nat({ weather: 'nevoa', wind: VENTANIA, t: 1 }));
  assert.ok(FX._stats.natureza.nevoaFrente > 0 && c1.rects.length > 0, 'camada da frente');
  FX.drawFogFront(c2, nat({ weather: 'nevoa', wind: VENTANIA, t: 1.5 }));
  assert.notDeepStrictEqual(c1.rects, c2.rects, 'anda');
  var c3 = ctxNat();
  FX.drawFogFront(c3, nat({ weather: 'sol', wind: VENTANIA, t: 1 }));
  assert.strictEqual(c3.rects.length, 0, 'só na névoa');
});
test('nublado: sombras de nuvem levadas pelo vento (direção do vento)', function () {
  function xs(w, t) {
    var d = desenha(nat({ weather: 'nublado', wind: w, t: t }));
    return d.c.rects.filter(function (q) { return q.cor === FX.SOMBRA_NUVEM; }).map(function (q) { return q.x; });
  }
  var a = xs({ intensity: 'brisa', dir: 1 }, 1), b = xs({ intensity: 'brisa', dir: 1 }, 1.1);
  var c = xs({ intensity: 'brisa', dir: -1 }, 1), d = xs({ intensity: 'brisa', dir: -1 }, 1.1);
  assert.ok(a.length && a.length === b.length && c.length === d.length, 'sombras');
  assert.ok(b[0] > a[0], '→ anda para a direita'); assert.ok(d[0] < c[0], '← anda para a esquerda');
});
test('folhas e poeira pela intensidade: calmo 0, brisa até 10, ventania até 18 por tela; metade em reduced', function () {
  function max(w, red, weather) {
    var m = 0, alguma = 0;
    for (var t = 0; t < 20; t += 0.25) {
      var d = desenha(nat({ weather: weather || 'sol', wind: w, t: t, reduced: red }));
      m = Math.max(m, d.st.folhas); alguma += d.st.folhas;
    }
    return { m: m, alguma: alguma };
  }
  assert.strictEqual(max(CALMO, false).alguma, 0, 'calmo sem folhas');
  var b = max(BRISA, false), v = max(VENTANIA, false), br = max(BRISA, true), vr = max(VENTANIA, true);
  assert.ok(b.m > 6 && b.m <= 10, 'brisa ' + b.m);
  assert.ok(v.m > 10 && v.m <= 18, 'ventania ' + v.m);
  assert.ok(br.m > 0 && br.m <= 5, 'brisa reduzida ' + br.m);
  assert.ok(vr.m > 5 && vr.m <= 9, 'ventania reduzida ' + vr.m);
  assert.ok(max(VENTANIA, false, 'chuva').m > 0, 'na chuva também voam folhas');
});
test('folha de 3×2 px de arte com 1 px mais escuro, girando por função do tempo', function () {
  FX.FOLHA.quadros.forEach(function (q, k) {
    assert.strictEqual(q.length, 2, 'quadro ' + k + ': 2 linhas');
    q.forEach(function (l) { assert.strictEqual(l.length, 3, 'quadro ' + k + ': 3 colunas'); });
    assert.strictEqual(q.join('').split('d').length - 1, 1, 'quadro ' + k + ': 1 px escuro');
  });
  var escuras = {}; FX.FOLHA.escuras.forEach(function (c) { escuras[c] = true; });
  var claras = {}; FX.FOLHA.cores.forEach(function (c) { claras[c] = true; });
  var assinaturas = {};
  for (var t = 0; t < 3; t += 0.05) {
    var d = desenha(nat({ weather: 'chuva', wind: BRISA, t: t, camada: 'frente' }));   // na chuva não há grão de poeira: só folhas
    var nEsc = d.c.rects.filter(function (q) { return escuras[q.cor]; }).length;
    assert.strictEqual(nEsc, d.st.folhas, 't ' + t.toFixed(2) + ': um px escuro por folha (' + nEsc + ' de ' + d.st.folhas + ')');
    // a primeira folha desenhada: os retângulos claros até o escuro, relativos ao escuro
    var rs = d.c.rects.filter(function (q) { return claras[q.cor] || escuras[q.cor]; }), fim = 0;
    while (fim < rs.length && !escuras[rs[fim].cor]) fim++;
    if (fim < rs.length) {
      var e = rs[fim];
      assinaturas[rs.slice(0, fim).map(function (q) { return [(q.x - e.x) / 3, (q.y - e.y) / 3, q.w / 3, q.h / 3].join(','); }).join('|')] = true;
      rs.slice(0, fim + 1).forEach(function (q) {   // dentro de uma caixa de 3×2 px de arte (P = 3)
        assert.ok(Math.abs(q.x - e.x) <= 6 && Math.abs(q.y - e.y) <= 3 && q.w <= 9 && q.h <= 6, 'folha maior que 3×2: ' + JSON.stringify(q));
      });
    }
  }
  assert.ok(Object.keys(assinaturas).length >= 3, 'a folha gira (quadros vistos: ' + Object.keys(assinaturas).length + ')');
});
// pingos agrupados como a tela desenha: longe = 2 retângulos, perto = 3 (degraus de 3P; eram 3 e 5 de 2P até
// 2026-12-07); cabeça = o 1º de cada grupo
function pingos(rects) {
  var out = [];
  for (var i = 0; i < rects.length; i++) {
    var q = rects[i], n = q.cor === FX.RAIN.corLonge ? 2 : q.cor === FX.RAIN.corPerto ? 3 : 0;
    if (!n) continue;
    out.push({ x: q.x, y: q.y, cor: q.cor }); i += n - 1;
  }
  return out;
}
test('chuva: em reduced cada pingo anda 40 % do que anda em completas (deslocamento medido)', function () {
  var o = { weather: 'chuva', wind: VENTANIA, W: 1200, H: 900, P: 1, laneTop: 400, trackBottom: 880, seed: 31, camada: 'frente' };
  function em(t, red) { var x = {}, k; for (k in o) x[k] = o[k]; x.t = t; x.reduced = red; var c = ctxNat(); FX.drawNature(c, x); return pingos(c.rects); }
  var dt = 0.04;
  var f0 = em(0, false), f1 = em(dt, false), r0 = em(0, true), r1 = em(dt, true);
  assert.strictEqual(f0.length, f1.length); assert.strictEqual(r0.length, r1.length);
  // em t = 0 o mesmo pingo está no mesmo lugar nos dois modos: casa os do reduced com os do completo
  var porLugar = {};
  f0.forEach(function (p, i) { porLugar[p.x + ',' + p.y + ',' + p.cor] = i; });
  var razoes = [], incl = [];
  r0.forEach(function (p, i) {
    var j = porLugar[p.x + ',' + p.y + ',' + p.cor];
    if (j == null) return;
    var dyF = f1[j].y - f0[j].y, dyR = r1[i].y - r0[i].y;
    if (dyF <= 0 || dyR <= 0) return;                 // passou pela borda (a tela se repete): fora da conta
    razoes.push(dyR / dyF); incl.push((f1[j].x - f0[j].x) / dyF);
  });
  assert.ok(razoes.length > 40, 'pingos casados: ' + razoes.length);
  razoes.sort(function (a, b) { return a - b; }); incl.sort(function (a, b) { return a - b; });
  var med = razoes[razoes.length >> 1], medI = incl[incl.length >> 1];
  assert.ok(Math.abs(med - 0.4) <= 0.03, 'reduced anda ' + (100 * med).toFixed(1) + ' % do completo');
  assert.ok(Math.abs(medI - FX.rainSlant(VENTANIA)) <= 0.05, 'cai inclinado pelo vento: dx/dy ' + medI.toFixed(3));
});
test('sol por piso: calor com tom e alfa próprios; a poeira sólida e mais escura que o piso (V4)', function () {
  function cor1(surface) {
    var d = desenha(nat({ weather: 'sol', wind: CALMO, t: 1, camada: 'tras', surface: surface }));
    assert.ok(d.st.calor > 0, surface + ': calor');
    return d.c.rects[0].cor;
  }
  var ca = cor1('areia'), ct = cor1('terra');
  assert.notStrictEqual(ca, ct, 'calor da areia ≠ da terra');
  var aA = Number(ca.replace(/.*,([\d.]+)\)$/, '$1')), aT = Number(ct.replace(/.*,([\d.]+)\)$/, '$1'));
  assert.ok(aA >= 0.3, 'calor na areia mais forte: ' + ca);
  function lum(c) { var m = c.match(/#(..)(..)(..)/); return 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16); }
  var a = ctxNat(), t = ctxNat();
  FX.drawHoofDust(a, 100, 200, 3, 0.4, 'areia'); FX.drawHoofDust(t, 100, 200, 3, 0.4, 'terra');
  // a poeira dos cascos é sólida, na paleta-mestra (etapa 2.5): sem alfa
  // V4: uma cor só, sólida, escura (a borda clara/escura da areia saiu: a poeira já separa do chão por ser escura)
  [['areia', a, '#fbb954'], ['terra', t, '#cd683d']].forEach(function (x) {
    var cores = {}; x[1].rects.forEach(function (q) { cores[q.cor] = true; });
    var cs = Object.keys(cores);
    assert.deepStrictEqual(cs, [FX.POEIRA[x[0]].cor], x[0] + ': uma cor só ' + cs.join(' '));
    assert.ok(/^#[0-9a-f]{6}$/.test(cs[0]), 'poeira sem alfa: ' + cs[0]);
    assert.ok(lum(x[2]) - lum(cs[0]) > 60, x[0] + ': poeira bem mais escura que o piso ' + cs[0]);
  });
  assert.ok(aT > 0, 'terra com calor');
});
test('poeira: nasce atrás do casco (x − 1 px de arte), sólida, e some no último quinto da vida (sem alfa)', function () {
  var S = 3, vistas = 0;
  for (var k = 0; k < 20; k++) {
    var c = ctxNat(), t = k / 20 / 2.4;              // uma volta do ciclo da nuvenzinha 0 (ph = k/20)
    FX.drawHoofDust(c, 100, 200, S, t, 'terra', true);   // reduced: uma só (ph = frac(t·2,4·0,4))
    var ph = frac04(t);
    if (ph >= 0.8) { assert.strictEqual(c.rects.length, 0, 'no fim da vida não desenha (ph ' + ph.toFixed(2) + ')'); continue; }
    var q = c.rects[c.rects.length - 1];
    assert.ok(q.x + q.w <= 100, 'a nuvenzinha não passa do casco (borda direita ' + (q.x + q.w) + ')');
    assert.strictEqual(q.cor, FX.POEIRA.terra.cor, 'cor sólida da mestra (ph ' + ph.toFixed(2) + ')');
    vistas++;
  }
  assert.ok(vistas > 0);
  function frac04(t) { var v = t * 2.4 * 0.4; return v - Math.floor(v); }
});
test('teto de partículas por tela (tela enorme, P = 1)', function () {
  ['sol', 'chuva', 'nevoa', 'nublado'].forEach(function (w) {
    for (var t = 0; t < 3; t += 0.37) {
      var d = desenha({ weather: w, wind: VENTANIA, t: t, W: 6000, H: 3000, P: 1, laneTop: 1000, trackBottom: 2800, seed: 5 });
      assert.ok(d.st.pingos <= FX.NATUREZA.pingosMax, w + ' pingos ' + d.st.pingos);
      assert.ok(d.st.respingos <= FX.NATUREZA.respingosMax, w + ' respingos ' + d.st.respingos);
      assert.ok(d.st.folhas <= FX.NATUREZA.folhas.ventania, w + ' folhas ' + d.st.folhas);
      assert.ok(d.c.rects.length <= FX.NATUREZA.retangulosMax, w + ' retângulos ' + d.c.rects.length);
    }
  });
});
test('drawNature não conta nas partículas de efeito (skills e Dado)', function () {
  var d = desenha(nat({ weather: 'chuva', wind: VENTANIA, t: 2 }));
  assert.ok(d.st.pingos > 0);
  assert.strictEqual(FX._stats.particulas, 0);
});
test('drawHoofDust: só em terra ou areia; menos em reduced; função do tempo', function () {
  FX.resetStats(true);
  var g = ctxNat();
  assert.strictEqual(FX.drawHoofDust(g, 100, 200, 3, 1.2, 'grama'), 0);
  assert.strictEqual(g.rects.length, 0);
  var a = ctxNat(), b = ctxNat(), r = ctxNat();
  var na = FX.drawHoofDust(a, 100, 200, 3, 1.2, 'terra'), nb = FX.drawHoofDust(b, 100, 200, 3, 1.2, 'terra');
  assert.ok(na > 0 && na === nb); assert.deepStrictEqual(a.rects, b.rects);
  assert.ok(FX.drawHoofDust(ctxNat(), 100, 200, 3, 1.2, 'areia') > 0);
  var nr = FX.drawHoofDust(r, 100, 200, 3, 1.2, 'terra', true);
  assert.ok(nr > 0 && nr < na, 'reduced com menos ' + nr + ' < ' + na);
  a.rects.forEach(function (q) { assert.ok(q.x < 100 + 3 * 3 && q.y <= 200, 'poeira atrás e acima do casco'); });
});
FX.resetStats(true);

section('traçado de cima e curvas na pista');
// blocos contíguos a partir de 0: [tipo, de, até]
function blocos(lista) { return lista.map(function (b) { return { type: b[0], from: b[1], to: b[2] }; }); }
function giroEsperado(len) { return Math.max(45, Math.min(180, len / 150 * 90)); }
// rumo (graus, anti-horário na tela: y para baixo) de cada trecho entre pontos consecutivos
function rumos(pts) {
  var out = [];
  for (var k = 0; k + 1 < pts.length; k++) out.push(Math.atan2(-(pts[k + 1][1] - pts[k][1]), pts[k + 1][0] - pts[k][0]) * 180 / Math.PI);
  return out;
}
function giroEm(h, k) { var d = h[k] - h[k - 1]; while (d > 180) d -= 360; while (d <= -180) d += 360; return d; }
// curva curta (45° pelo piso), média (90°), subida (não gira), longa (180° pelo teto) e retas
var MISTA = blocos([['reta', 0, 100], ['curva', 100, 150], ['reta', 150, 300], ['curva', 300, 450], ['subida', 450, 600],
  ['curva', 600, 1000], ['reta', 1000, 1100]]);

test('trackPath: giroTotal = soma dos giros das curvas (45° a 180°) e o último rumo é esse giro', function () {
  var p = FX.trackPath(MISTA);
  var soma = MISTA.filter(function (b) { return b.type === 'curva'; }).reduce(function (s, b) { return s + giroEsperado(b.to - b.from); }, 0);
  assert.strictEqual(soma, 45 + 90 + 180);
  assert.ok(Math.abs(p.giroTotal - soma) < 1e-9, 'giroTotal ' + p.giroTotal + ' (esperado ' + soma + ')');
  var h = rumos(p.pts), ultimo = ((h[h.length - 1] % 360) + 360) % 360;
  assert.ok(Math.abs(ultimo - soma % 360) < 1e-6, 'último rumo ' + ultimo);
  // um ponto a cada 10 m, a começar em (0, 0), rumo inicial 0° (para a direita)
  assert.strictEqual(p.pts.length, 1100 / 10 + 1);
  assert.deepStrictEqual(p.pts[0], [0, 0]);
  assert.ok(Math.abs(h[0]) < 1e-9 && p.pts[1][0] > 0, 'rumo inicial 0°');
  for (var k = 1; k < p.pts.length; k++) {
    var d = Math.hypot(p.pts[k][0] - p.pts[k - 1][0], p.pts[k][1] - p.pts[k - 1][1]);
    assert.ok(Math.abs(d - 10) < 1e-9, 'passo ' + k + ' de ' + d + ' m');
  }
  // segs: um por bloco, com o tipo e os índices dos pontos das pontas; bbox cobre todos os pontos
  assert.deepStrictEqual(p.segs.map(function (s) { return [s.type, s.i0, s.i1]; }),
    [['reta', 0, 10], ['curva', 10, 15], ['reta', 15, 30], ['curva', 30, 45], ['subida', 45, 60], ['curva', 60, 100], ['reta', 100, 110]]);
  p.pts.forEach(function (q) { assert.ok(q[0] >= p.bbox.x0 - 1e-9 && q[0] <= p.bbox.x1 + 1e-9 && q[1] >= p.bbox.y0 - 1e-9 && q[1] <= p.bbox.y1 + 1e-9); });
});
test('trackPath: uma pista só de retas tem giroTotal 0 e pontos colineares', function () {
  var p = FX.trackPath(blocos([['reta', 0, 400], ['reta', 400, 1000], ['reta', 1000, 1600]]));
  assert.strictEqual(p.giroTotal, 0);
  assert.strictEqual(p.pts.length, 161);
  p.pts.forEach(function (q, k) { assert.ok(Math.abs(q[1]) < 1e-9 && Math.abs(q[0] - 10 * k) < 1e-9, 'ponto ' + k + ' = ' + q); });
  assert.ok(Math.abs(p.bbox.y1 - p.bbox.y0) < 1e-9 && Math.abs(p.bbox.x1 - 1600) < 1e-9);
});
test('trackPath: os pontos que giram estão nos trechos de curva, e todo ponto de dentro da curva gira (anti-horário)', function () {
  var p = FX.trackPath(MISTA), h = rumos(p.pts);
  var curvas = MISTA.filter(function (b) { return b.type === 'curva'; });
  var porCurva = curvas.map(function () { return 0; });
  for (var k = 1; k < p.pts.length - 1; k++) {
    var g = giroEm(h, k), m = p.ms[k];
    var dentro = -1;
    curvas.forEach(function (c, ci) { if (m >= c.from && m <= c.to) dentro = ci; });
    if (Math.abs(g) > 1e-9) {
      assert.ok(dentro >= 0, 'o ponto de ' + m + ' m gira ' + g.toFixed(3) + '° fora de uma curva');
      assert.ok(g > 0, 'giro anti-horário em ' + m + ' m');
      porCurva[dentro] += g;
    }
    curvas.forEach(function (c) { if (m > c.from && m < c.to) assert.ok(g > 1e-9, 'o ponto de ' + m + ' m (dentro da curva ' + c.from + '–' + c.to + ') não gira'); });
  }
  curvas.forEach(function (c, ci) { assert.ok(Math.abs(porCurva[ci] - giroEsperado(c.to - c.from)) < 1e-6, 'curva ' + c.from + '–' + c.to + ': ' + porCurva[ci]); });
  // o giro de uma curva é distribuído igualmente pelos pontos dela
  var c2 = p.segs[3], gs = [];
  for (var q = c2.i0 + 1; q < c2.i1; q++) gs.push(giroEm(h, q));
  gs.forEach(function (g) { assert.ok(Math.abs(g - 90 / 15) < 1e-6, 'giro por ponto ' + g); });
});
test('trackPath: o traçado do DEV "curvas" e uma corrida de verdade têm um ponto por 10 m até a chegada', function () {
  var sim = C1.sim, bl = sim.conditions.blocks, D = sim.conditions.distance;
  var p = FX.trackPath(bl);
  assert.strictEqual(p.ms[0], 0); assert.strictEqual(p.ms[p.ms.length - 1], D);
  assert.strictEqual(p.segs.length, bl.length);
  var DEV = require('../src/dev.js');
  var dv = DEV.conditions({ tracado: 'curvas', distance: 1600 });
  var pd = FX.trackPath(dv.blocks);
  assert.strictEqual(pd.pts.length, 161);
  // os 5 blocos de curva do meio são colados: no desenho viram UMA curva (um U de 180°, não 684°)
  assert.strictEqual(dv.blocks.filter(function (b) { return b.type === 'curva'; }).length, 5);
  assert.ok(Math.abs(pd.giroTotal - 180) < 1e-6, 'DEV curvas: ' + pd.giroTotal + ' (esperado 180)');
  assert.strictEqual(pd.segs.length, 7, 'segs continua um por bloco');
});
test('curveRuns: junta curvas coladas (|Δ| < 1e-6), separa as que têm reta no meio e não muta a entrada', function () {
  var ent = [[100, 200], [200, 300], [300 + 1e-9, 360], [400, 500], [600, 700]];
  var antes = JSON.stringify(ent);
  var r = FX.curveRuns(ent);
  assert.deepStrictEqual(r, [[100, 360], [400, 500], [600, 700]]);
  assert.strictEqual(JSON.stringify(ent), antes, 'entrada intacta');
  r.forEach(function (q) { ent.forEach(function (e) { assert.notStrictEqual(q, e, 'devolve cópias'); }); });
  assert.deepStrictEqual(FX.curveRuns([[100, 200], [250, 300]]), [[100, 200], [250, 300]], 'reta de 50 m no meio');
  assert.deepStrictEqual(FX.curveRuns([[100, 200], [200.001, 300]]), [[100, 200], [200.001, 300]], 'vão de 1 mm não junta');
  assert.deepStrictEqual(FX.curveRuns([]), []);
  assert.deepStrictEqual(FX.curveRuns(null), []);
  assert.deepStrictEqual(FX.curveRuns(undefined), []);
});
test('trackPath: curvas coladas giram pela sequência — 2×60 m dão 72° (não 90°), 3×150 m dão 180° (não 270°)', function () {
  var p2 = FX.trackPath(blocos([['reta', 0, 100], ['curva', 100, 160], ['curva', 160, 220], ['reta', 220, 300]]));
  assert.ok(Math.abs(p2.giroTotal - 72) < 1e-9, '2×60 m: ' + p2.giroTotal);
  // o giro é distribuído por metro na sequência: 72° em 120 m = 6° a cada passo de 10 m, nos dois blocos
  var h = rumos(p2.pts);
  for (var k = 11; k < 22; k++) assert.ok(Math.abs(giroEm(h, k) - 6) < 1e-6, 'giro no ponto ' + k + ': ' + giroEm(h, k));
  assert.strictEqual(p2.segs.length, 4, 'segs: um por bloco');
  var p3 = FX.trackPath(blocos([['reta', 0, 100], ['curva', 100, 250], ['curva', 250, 400], ['curva', 400, 550], ['reta', 550, 700]]));
  assert.ok(Math.abs(p3.giroTotal - 180) < 1e-9, '3×150 m: ' + p3.giroTotal);
  var h3 = rumos(p3.pts), ult = ((h3[h3.length - 1] % 360) + 360) % 360;
  assert.ok(Math.abs(ult - 180) < 1e-6, 'sai na direção oposta: ' + ult);
  // duas sequências separadas por uma reta contam cada uma (60 m ⇒ 45° pelo piso; 2×100 m ⇒ 120°)
  var p4 = FX.trackPath(blocos([['curva', 0, 60], ['reta', 60, 100], ['curva', 100, 200], ['curva', 200, 300]]));
  assert.ok(Math.abs(p4.giroTotal - (45 + 120)) < 1e-9, 'duas sequências: ' + p4.giroTotal);
});
test('curveOffset: curvas coladas são uma só — ≠ 0 e contínuo na fronteira interna, igual ao das sequências', function () {
  var porBloco = [[100, 200], [200, 300]];
  assert.ok(FX.curveOffset(porBloco, 200) < -5.99, 'na fronteira interna: ' + FX.curveOffset(porBloco, 200));
  for (var e = 1; e <= 8; e *= 2) {
    var a = FX.curveOffset(porBloco, 200 - e / 100), b = FX.curveOffset(porBloco, 200 + e / 100);
    assert.ok(Math.abs(a - b) < 1e-3 && a < -5.9, 'contínuo em 200 ± ' + e / 100 + ': ' + a + ' / ' + b);
  }
  var runs = FX.curveRuns(porBloco);
  for (var m = 90; m <= 310; m += 2.5) assert.strictEqual(FX.curveOffset(porBloco, m), FX.curveOffset(runs, m), 'em ' + m + ' m');
  assert.strictEqual(FX.curveOffset(porBloco, 100), 0); assert.strictEqual(FX.curveOffset(porBloco, 300), 0);
});
test('curveOffset: platô em sequências longas (R = 120 m), igual a −6·sen(πu) até 240 m', function () {
  var longa = [[100, 400], [400, 700]];   // sequência de 600 m
  for (var m = 220; m <= 580; m += 10) assert.strictEqual(FX.curveOffset(longa, m), -6, 'platô em ' + m + ' m');
  assert.ok(Math.abs(FX.curveOffset(longa, 160) - -6 * Math.sin(Math.PI / 4)) < 1e-9, 'meia rampa na entrada');
  assert.ok(Math.abs(FX.curveOffset(longa, 640) - -6 * Math.sin(Math.PI / 4)) < 1e-9, 'meia rampa na saída');
  for (var x = 0; x <= 120; x += 7.5) {
    var ent = FX.curveOffset(longa, 100 + x), sai = FX.curveOffset(longa, 700 - x);
    assert.ok(Math.abs(ent - sai) < 1e-9, 'simétrico em ±' + x);
    if (x > 0) assert.ok(ent <= FX.curveOffset(longa, 100 + x - 7.5), 'a rampa só desce');
  }
  // até 240 m o perfil é o de sempre (R = metade da sequência)
  [[0, 240], [0, 120], [50, 110]].forEach(function (c) {
    for (var u = 0.05; u < 1; u += 0.1) {
      var mm = c[0] + u * (c[1] - c[0]);
      assert.ok(Math.abs(FX.curveOffset([c], mm) - -6 * Math.sin(Math.PI * u)) < 1e-9, JSON.stringify(c) + ' u=' + u);
    }
  });
  assert.strictEqual(FX.CURVA.rampa, 120);
});
test('pathAt: posição no traçado por metro (pontas e meio de um passo)', function () {
  var p = FX.trackPath(MISTA);
  assert.deepStrictEqual(FX.pathAt(p, 0), p.pts[0]);
  assert.deepStrictEqual(FX.pathAt(p, -50), p.pts[0], 'antes da largada fica na largada');
  assert.deepStrictEqual(FX.pathAt(p, 1100), p.pts[p.pts.length - 1]);
  assert.deepStrictEqual(FX.pathAt(p, 5000), p.pts[p.pts.length - 1], 'depois da chegada fica na chegada');
  var a = FX.pathAt(p, 315), m0 = p.pts[31], m1 = p.pts[32];
  assert.ok(Math.abs(a[0] - (m0[0] + m1[0]) / 2) < 1e-9 && Math.abs(a[1] - (m0[1] + m1[1]) / 2) < 1e-9);
});
test('curveOffset: 0 fora das curvas (e nas pontas), −6 no meio e simétrico', function () {
  var curvas = [[100, 300], [600, 700]];
  [0, 50, 99.9, 100, 300, 300.1, 450, 599, 600, 700, 1200].forEach(function (m) { assert.strictEqual(FX.curveOffset(curvas, m), 0, 'em ' + m + ' m'); });
  assert.strictEqual(FX.curveOffset(curvas, 200), -6);
  assert.strictEqual(FX.curveOffset(curvas, 650), -6);
  assert.strictEqual(FX.curveOffset([], 200), 0);
  assert.strictEqual(FX.curveOffset(null, 200), 0);
  for (var x = 1; x < 100; x += 7.3) {
    var a = FX.curveOffset(curvas, 100 + x), b = FX.curveOffset(curvas, 300 - x);
    assert.ok(a < 0 && Math.abs(a - b) < 1e-9, 'simetria em ±' + x + ': ' + a + ' / ' + b);
    assert.ok(a >= -6 && a > FX.curveOffset(curvas, 200) - 1e-12);
    assert.ok(Math.abs(a - -6 * Math.sin(Math.PI * x / 200)) < 1e-9, 'forma −6·sen(πu)');
  }
  assert.strictEqual(FX.CURVA.arco, 6); assert.strictEqual(FX.CURVA.arquibancada, 10);
});
test('curveOffsetTela: o arco preso à tela, com as pontas mais altas (escolha do Vinicius, 2026-11-18)', function () {
  var T = FX.CURVA.tela, longa = [[100, 700]], meia = 40;
  assert.strictEqual(T, 20);
  // sem câmera, sem curva ou com o meio da tela fora da curva: reta
  assert.strictEqual(FX.curveOffsetTela(longa, 400), 0);
  assert.strictEqual(FX.curveOffsetTela(longa, 400, { c: 400, meia: 0 }), 0);
  assert.strictEqual(FX.curveOffsetTela([], 400, { c: 400, meia: meia }), 0);
  assert.strictEqual(FX.curveOffsetTela(null, 400, { c: 400, meia: meia }), 0);
  [50, 99, 700, 760].forEach(function (c) { assert.strictEqual(FX.curveOffsetTela(longa, c + 10, { c: c, meia: meia }), 0, 'meio da tela em ' + c + ' m'); });
  // no platô (intensidade 1): o meio da tela fica onde está, as pontas sobem CURVA.tela, u² no caminho, simétrico
  var cam = { c: 400, meia: meia };
  assert.strictEqual(FX.curveOffsetTela(longa, 400, cam), -0);
  assert.strictEqual(FX.curveOffsetTela(longa, 400 - meia, cam), -T);
  assert.strictEqual(FX.curveOffsetTela(longa, 400 + meia, cam), -T);
  for (var u = -1; u <= 1.0001; u += 0.125) {
    var v = FX.curveOffsetTela(longa, 400 + u * meia, cam);
    assert.ok(Math.abs(v - -T * u * u) < 1e-9, 'u = ' + u + ': ' + v);
  }
  // fora da tela não passa das pontas; a forma vale mesmo onde o metro já saiu da curva (a tela é que se arqueia)
  assert.strictEqual(FX.curveOffsetTela(longa, 400 + 3 * meia, cam), -T);
  var perto = { c: 120, meia: meia };
  assert.ok(FX.curveOffsetTela(longa, 80, perto) < 0, 'o metro 80 é reta, mas está na tela de uma curva');
  // a intensidade é a do meio da tela: na rampa de entrada, a mesma fração de curveOffset
  [110, 160, 220, 640, 690].forEach(function (c) {
    var k = -FX.curveOffset(longa, c) / FX.CURVA.arco;
    assert.ok(Math.abs(FX.curveOffsetTela(longa, c + meia, { c: c, meia: meia }) - -T * k) < 1e-9, 'rampa no meio da tela em ' + c + ' m');
    assert.ok(k > 0 && k <= 1);
  });
  assert.ok(Math.abs(FX.curveOffsetTela(longa, 160 + meia, { c: 160, meia: meia }) - -T * Math.sin(Math.PI / 4)) < 1e-9, 'meia rampa');
});

// desenho do traçado com o contexto falso (só fillRect)
var BOX_MAPA = { x: 4, y: 3, w: 60, h: 30, P: 2 };
function dentroDaCaixa(r, b) { return r.x >= b.x * b.P && r.y >= b.y * b.P && r.x + r.w <= (b.x + b.w) * b.P && r.y + r.h <= (b.y + b.h) * b.P; }
test('drawTrackMap: o traçado cabe na caixa, com retas na cor do piso, curvas e subidas nas cores do tipo, largada e chegada', function () {
  var p = FX.trackPath(MISTA), c = ctxFalso();
  var r = FX.drawTrackMap(c, p, BOX_MAPA, { piso: '#9a6b3f' });
  assert.ok(c.rects.length > 20);
  c.rects.forEach(function (q) { assert.ok(dentroDaCaixa(q, BOX_MAPA), 'retângulo fora da caixa ' + JSON.stringify(q)); });
  var cs = cores(c);
  assert.ok(cs['#9a6b3f'] && cs[G.BLOCK_TYPES.curva.color] && cs[G.BLOCK_TYPES.subida.color], 'cores ' + Object.keys(cs));
  // traçado em pixels inteiros (múltiplos de P) e a largada / chegada devolvidas em pixels de arte
  c.rects.forEach(function (q) { assert.ok(q.x % 2 === 0 && q.y % 2 === 0 && q.w % 2 === 0 && q.h % 2 === 0, 'fora da grade ' + JSON.stringify(q)); });
  assert.ok(r && r.largada && r.chegada, JSON.stringify(r));
  assert.ok(Math.hypot(r.largada[0] - r.chegada[0], r.largada[1] - r.chegada[1]) > 5, 'largada e chegada separadas');
  // linha de 2–3 px de arte (padrão 2; opts.linha 3)
  var grosso = ctxFalso();
  FX.drawTrackMap(grosso, p, BOX_MAPA, { piso: '#9a6b3f', linha: 3 });
  assert.ok(grosso.rects.some(function (q) { return q.w === 6 && q.h === 6; }), 'linha de 3 px');
});
test('drawMiniMap: um ponto por cavalo na cor da raia, o seu maior e com contorno; marca _stats.minimapa', function () {
  FX.resetStats(true);
  assert.strictEqual(FX._stats.minimapa, false);
  var p = FX.trackPath(MISTA), c = ctxFalso();
  var posM = [120, 500, 500, 1050], me = 2;
  var pts = FX.drawMiniMap(c, p, posM, CORES.slice(0, 4), me, BOX_MAPA);
  assert.strictEqual(FX._stats.minimapa, true);
  assert.strictEqual(pts.length, 4);
  pts.forEach(function (q) { assert.ok(q.x >= BOX_MAPA.x && q.y >= BOX_MAPA.y && q.x + q.tam <= BOX_MAPA.x + BOX_MAPA.w && q.y + q.tam <= BOX_MAPA.y + BOX_MAPA.h, JSON.stringify(q)); });
  var meu = pts.filter(function (q) { return q.racer === me; })[0], outro = pts.filter(function (q) { return q.racer === 1; })[0];
  assert.ok(meu.tam > outro.tam, 'o seu é maior: ' + meu.tam + ' > ' + outro.tam);
  assert.ok(meu.contorno && !outro.contorno);
  for (var j = 0; j < 4; j++) assert.ok(c.rects.some(function (q) { return q.cor === CORES[j]; }), 'ponto do cavalo ' + j + ' na cor da raia');
  // o seu é o último desenhado (por cima)
  var ultimoCor = null;
  c.rects.forEach(function (q) { if (CORES.slice(0, 4).indexOf(q.cor) >= 0) ultimoCor = q.cor; });
  assert.strictEqual(ultimoCor, CORES[me]);
  // mesma posição ⇒ mesmo lugar no mapa; quem está mais à frente fica onde o traçado leva
  var o1 = pts.filter(function (q) { return q.racer === 1; })[0];
  assert.ok(Math.abs((o1.x + o1.tam / 2) - (meu.x + meu.tam / 2)) <= 1 && Math.abs((o1.y + o1.tam / 2) - (meu.y + meu.tam / 2)) <= 1, 'cavalos no mesmo metro no mesmo ponto');
  FX.resetStats(true);
  assert.strictEqual(FX._stats.minimapa, false, 'beginFrame zera');
});

section('skill de tipo na pista (aura, balão e terços do minimapa)');
var TS_MEIO = { id: 'raizes-firmes', name: 'Raízes Firmes', from: 1400 / 3, to: 2800 / 3 };
test('typeZone: null antes e depois do terço; 0, 0,5 e perto de 1 dentro dele', function () {
  var a = TS_MEIO.from, b = TS_MEIO.to;
  assert.strictEqual(FX.typeZone(TS_MEIO, a - 0.01), null, 'antes');
  assert.strictEqual(FX.typeZone(TS_MEIO, 0), null, 'na largada');
  assert.strictEqual(FX.typeZone(TS_MEIO, b), null, 'no fim (o terço é [from, to))');
  assert.strictEqual(FX.typeZone(TS_MEIO, b + 50), null, 'depois');
  assert.strictEqual(FX.typeZone(TS_MEIO, a), 0, 'na entrada');
  assert.ok(Math.abs(FX.typeZone(TS_MEIO, (a + b) / 2) - 0.5) < 1e-9, 'no meio');
  var quase = FX.typeZone(TS_MEIO, b - 0.01);
  assert.ok(quase > 0.99 && quase < 1, 'perto do fim ' + quase);
  // sem skill de tipo, ou dado torto: nunca dentro
  [null, undefined, {}, { from: 10, to: 10 }, { from: 20, to: 10 }, { from: 'x', to: 50 }].forEach(function (ts) {
    assert.strictEqual(FX.typeZone(ts, 15), null, JSON.stringify(ts));
  });
  assert.strictEqual(FX.typeZone(TS_MEIO, NaN), null, 'posição inválida');
});
test('timeline: o evento typeSkill vira balão de skill com o nome curto e o elemento da skill de tipo', function () {
  var C = corrida(4242), tl = FX.timeline(C.sim, C.racers, 3);
  var evs = C.sim.events.filter(function (e) { return e.type === 'skill' && e.typeSkill; });
  var its = tl.filter(function (it) { return it.kind === 'skill' && it.typeSkill; });
  assert.ok(evs.length >= 3, 'a corrida tem skills de tipo: ' + evs.length);
  assert.strictEqual(its.length, evs.length);
  var vistos = {};
  its.forEach(function (it, k) {
    var ev = evs[k], el = C.racers[it.racer].horse.element, def = G.TYPE_SKILLS[el];
    assert.strictEqual(it.t0, ev.t); assert.strictEqual(it.racer, ev.racer);
    assert.strictEqual(it.skillId, def.id); assert.strictEqual(it.nome, def.name);
    assert.strictEqual(it.nomeCurto, def.short, 'nome curto do catálogo: ' + it.nomeCurto);
    assert.strictEqual(it.element, el); assert.strictEqual(it.cavalo, el);
    assert.strictEqual(it.icon, { fogo: 'chama', grama: 'folha', agua: 'onda' }[el]);
    assert.ok(it.t1 > it.t0, 'dura algo');
    // a tela usa a mesma resolução para a aura (typeSkillOf): mesmo elemento e mesmo terço do balão
    var tso = FX.typeSkillOf(C.sim, it.racer, C.racers[it.racer].horse);
    assert.strictEqual(tso.el, it.element); assert.strictEqual(tso.from, it.from); assert.strictEqual(tso.to, it.to);
    vistos[el] = true;
  });
  assert.deepStrictEqual(Object.keys(vistos).sort(), ['agua', 'fogo', 'grama'], 'os três tipos');
  // quem não tem skill de tipo (racerInfo.typeSkill null) não ganha item
  C.sim.racerInfo.forEach(function (ri, i) {
    var n = its.filter(function (it) { return it.racer === i; }).length;
    assert.strictEqual(n, ri.typeSkill ? 1 : 0, 'corredor ' + i);
  });
  // o balão desenha o nome curto
  FX.resetStats(true);
  var c = ctxFalso();
  assert.ok(FX.drawBalloon(c, 10, 10, 2, its[0], its[0].t0 + 0.2, 0));
  assert.ok(c.rects.length > 20, 'ícone e texto');
  assert.strictEqual(FX.balloonSize(its[0], 0).w, FX.balloonSize({ kind: 'skill', nomeCurto: G.TYPE_SKILLS[its[0].element].short }, 0).w, 'largura do nome curto');
  FX.resetStats(true);
});
test('timeline: cavalo de elemento desconhecido não ganha skill de tipo nem item (sem erro)', function () {
  var hs = G.STARTERS.slice(0, 2).map(cl);
  hs[1].element = 'neutro';
  var racers = hs.map(function (h, i) { return { horse: h, gear: null, name: 'r' + i, isPlayer: i === 0, silks: CORES[i] }; });
  var sim = S.simulate({ seed: 7, recordFrames: true, racers: racers });
  assert.strictEqual(sim.racerInfo[1].typeSkill, null);
  var tl = FX.timeline(sim, racers, 1);
  assert.strictEqual(tl.filter(function (it) { return it.typeSkill && it.racer === 1; }).length, 0);
  assert.strictEqual(FX.typeSkillOf(sim, 1, racers[1].horse), null, 'sem skill de tipo, sem aura');
  assert.strictEqual(tl.filter(function (it) { return it.typeSkill && it.racer === 0; }).length, 1);
});
function auraEm(el, t, red, S0) {
  var c = ctxFalso(), S2 = S0 || 2, antes = Math.random;
  Math.random = function () { throw new Error('Math.random na aura'); };
  var ok;
  try { ok = FX.drawTypeAura(c, el, 100, 60, S2, t, red); } finally { Math.random = antes; }
  c.ok = ok;
  return c;
}
test('drawTypeAura: até 30 fillRect por cavalo, na cor do elemento, em pixels inteiros, sem transparência nem Math.random', function () {
  ['fogo', 'grama', 'agua'].forEach(function (el) {
    var formas = {};
    for (var t = 0; t < 6; t += 0.05) {
      FX.resetStats(true);
      var c = auraEm(el, t, false, 2);
      assert.strictEqual(c.ok, true, el + ' desenhou');
      assert.strictEqual(FX._stats.auras, 1, el + ' conta em _stats.auras');
      assert.strictEqual(FX._stats.particulas, 0, el + ' não conta como partícula de skill de vaga');
      assert.ok(c.rects.length > 4 && c.rects.length <= 30, el + ' t=' + t.toFixed(2) + ': ' + c.rects.length + ' fillRect');
      assert.ok(c.rects.some(function (r) { return r.cor === FX.ELEM[el]; }), el + ' usa a cor do elemento');
      c.rects.forEach(function (r) {
        assert.ok(r.a === 1, el + ' sem transparência parcial');
        assert.ok(/^#[0-9a-f]{6}$/i.test(r.cor), el + ' cor sólida: ' + r.cor);
        assert.ok(r.x % 2 === 0 && r.y % 2 === 0 && r.w % 2 === 0 && r.h % 2 === 0 && r.w > 0 && r.h > 0, el + ' fora da grade ' + JSON.stringify(r));
      });
      formas[JSON.stringify(c.rects)] = true;
    }
    assert.ok(Object.keys(formas).length > 10, el + ' anima com o tempo: ' + Object.keys(formas).length + ' formas');
    // função do tempo: mesmo t, mesmos retângulos
    assert.deepStrictEqual(auraEm(el, 2.37, false).rects, auraEm(el, 2.37, false).rects, el + ' determinístico');
  });
  FX.resetStats(true);
});
test('drawTypeAura: cada elemento tem a sua forma (chamas nos cascos, folhas e raízes por baixo, onda atrás)', function () {
  var S2 = 2, x0 = 100, y0 = 60, chao = y0 + 32 * S2;
  function caixa(c) {
    var b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
    c.rects.forEach(function (r) { b.x0 = Math.min(b.x0, r.x); b.x1 = Math.max(b.x1, r.x + r.w); b.y0 = Math.min(b.y0, r.y); b.y1 = Math.max(b.y1, r.y + r.h); });
    return b;
  }
  var fogo = auraEm('fogo', 1.3, false), grama = auraEm('grama', 1.3, false), agua = auraEm('agua', 1.3, false);
  // nada sobe até o corpo e o jóquei (metade de cima do sprite) e nada passa das 3 linhas da raia abaixo dos cascos
  [fogo, grama, agua].forEach(function (c) {
    var b = caixa(c);
    assert.ok(b.y1 <= chao + 3 * S2, 'cabe na raia: ' + JSON.stringify(b));
  });
  assert.ok(caixa(fogo).y0 >= y0 + 16 * S2, 'fogo fica nos cascos');
  // a onda é atrás do cavalo: a maior parte dela à esquerda do casco de trás
  var atras = agua.rects.filter(function (r) { return r.x + r.w <= x0 + 6 * S2; }).length;
  assert.ok(atras >= agua.rects.length / 2, 'onda atrás: ' + atras + ' de ' + agua.rects.length);
  // raízes: algo abaixo da linha dos cascos
  assert.ok(grama.rects.some(function (r) { return r.y >= chao && r.cor !== FX.ELEM.grama; }), 'raízes sob os cascos');
  assert.notDeepStrictEqual(fogo.rects.map(function (r) { return r.cor; }), agua.rects.map(function (r) { return r.cor; }));
});
test('drawTypeAura: movimento reduzido desenha só o contorno na cor do elemento, parado', function () {
  ['fogo', 'grama', 'agua'].forEach(function (el) {
    FX.resetStats(true);
    var a = auraEm(el, 0.5, true), b = auraEm(el, 4.1, true);
    assert.strictEqual(a.ok, true);
    assert.ok(a.rects.length >= 2 && a.rects.length <= 8, el + ' só o contorno: ' + a.rects.length);
    // a cor que identifica o tipo: Fogo e Água na cor do elemento; Grama no marrom da raiz com realce claro
    // (o verde do elemento some no gramado)
    var permitidas = el === 'grama' ? [FX.AURA.grama.raiz, FX.AURA.grama.raizClara] : [FX.ELEM[el]];
    a.rects.forEach(function (r) { assert.ok(permitidas.indexOf(r.cor) >= 0, el + ' contorno na cor do tipo: ' + r.cor); });
    assert.deepStrictEqual(a.rects, b.rects, el + ' sem animação');
    assert.strictEqual(FX._stats.particulas, 0);
    assert.strictEqual(FX._stats.auras, 2);
    // o contorno também está no modo normal (o reduzido só tira o que se mexe)
    var cheio = auraEm(el, 0.5, false);
    a.rects.forEach(function (r) { assert.ok(cheio.rects.some(function (q) { return JSON.stringify(q) === JSON.stringify(r); }), el + ' contorno no normal'); });
  });
  FX.resetStats(true);
});
// contraste (WCAG) contra os pisos em que a pista aparece: GameData.SURFACES e os tons das faixas do gramado,
// da terra e da areia (Sprites, SURF: a, dark, lite, na paleta-mestra desde a etapa 2.3)
function lumRel(h) {
  var v = [1, 3, 5].map(function (i) { var c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function contraste(a, b) { var x = lumRel(a), y = lumRel(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
var PISOS = Object.keys(G.SURFACES).map(function (k) { return G.SURFACES[k].color; })
  .concat(['#239063', '#165a4c', '#1ebc73', '#cd683d', '#9e4539', '#e6904e', '#fbb954', '#fdcbb0']);
var GRAMADO = ['#5fa34a', '#239063', '#1ebc73'];   // os tons de área (o #165a4c é só o pontilhado)
test('drawTypeAura Grama: a raiz marrom domina e se destaca em todos os pisos; folhas mais claras que o gramado', function () {
  var A = FX.AURA.grama, area = { raiz: 0, folha: 0, verde: 0 };
  // em todo piso, a raiz (escura com realce claro) tem um dos dois tons a 3:1 ou mais; no gramado, a escura
  PISOS.forEach(function (p) {
    var m = Math.max(contraste(A.raiz, p), contraste(A.raizClara, p));
    assert.ok(m >= 3, 'raiz (escura ou realce) contra ' + p + ': ' + m.toFixed(2));
  });
  GRAMADO.forEach(function (p) { assert.ok(contraste(A.raiz, p) >= 3, 'raiz escura contra o gramado ' + p + ': ' + contraste(A.raiz, p).toFixed(2)); });
  GRAMADO.forEach(function (p) {
    assert.ok(lumRel(A.folha) > lumRel(p) && contraste(A.folha, p) >= 1.8, 'folha mais clara que o gramado ' + p + ': ' + contraste(A.folha, p).toFixed(2));
    assert.ok(contraste(A.raizClara, p) >= 1.6, 'realce da raiz contra ' + p + ': ' + contraste(A.raizClara, p).toFixed(2));
    assert.ok(contraste(A.sombra, p) >= 3, 'sombra da folha contra ' + p);
  });
  for (var t = 0; t < 6; t += 0.1) {
    auraEm('grama', t, false).rects.forEach(function (r) {
      var a = (r.w / 2) * (r.h / 2);
      if (r.cor === A.raiz || r.cor === A.raizClara) area.raiz += a;
      else if (r.cor === A.folha || r.cor === A.sombra) area.folha += a;
      else if (r.cor === FX.ELEM.grama) area.verde += a;
    });
  }
  assert.ok(area.raiz > area.folha + area.verde, 'a raiz é o desenho dominante ' + JSON.stringify(area));
  assert.ok(area.verde > 0, 'o verde do elemento aparece (nas folhas)');
  // o contorno parado (movimento reduzido) tem a raiz escura: contraste ≥ 3 em todos os pisos
  assert.ok(auraEm('grama', 0, true).rects.some(function (r) { return r.cor === A.raiz; }), 'contorno reduzido com a raiz escura');
  FX.resetStats(true);
});
test('drawTypeAura: elemento desconhecido não desenha nada nem conta (sem erro)', function () {
  FX.resetStats(true);
  ['neutro', 'geral', 'xyz', '', null, undefined].forEach(function (el) {
    var c = auraEm(el, 1, false);
    assert.strictEqual(c.ok, false, String(el));
    assert.strictEqual(c.rects.length, 0, String(el));
  });
  assert.strictEqual(FX._stats.auras, 0);
  FX.resetStats(true);
});
test('drawMiniMap: os três terços numa faixa fina (Fogo, Grama, Água nessa ordem), por baixo da linha e dos cavalos', function () {
  FX.resetStats(true);
  var p = FX.trackPath(MISTA), c = ctxFalso();
  var posM = [120, 500, 700, 1050], me = 2;
  FX.drawMiniMap(c, p, posM, CORES.slice(0, 4), me, BOX_MAPA);
  assert.strictEqual(FX._stats.tercos, 3, 'marca os três terços');
  var ordem = [];
  c.rects.forEach(function (q) {
    var el = ['fogo', 'grama', 'agua'].filter(function (e) { return q.cor === FX.ELEM[e]; })[0];
    if (el && ordem[ordem.length - 1] !== el) ordem.push(el);
  });
  assert.deepStrictEqual(ordem, ['fogo', 'grama', 'agua'], 'na ordem da pista');
  // a faixa vem antes do traçado (fica por baixo) e os cavalos vêm por último
  var ultimaFaixa = -1, primeiraLinha = -1, primeiroCavalo = -1;
  c.rects.forEach(function (q, k) {
    if (['fogo', 'grama', 'agua'].some(function (e) { return q.cor === FX.ELEM[e]; })) ultimaFaixa = k;
    if (primeiraLinha < 0 && q.cor === G.BLOCK_TYPES.curva.color) primeiraLinha = k;
    if (primeiroCavalo < 0 && CORES.slice(0, 4).indexOf(q.cor) >= 0) primeiroCavalo = k;
  });
  assert.ok(ultimaFaixa < primeiraLinha && primeiraLinha < primeiroCavalo, 'faixa < traçado < cavalos: ' + [ultimaFaixa, primeiraLinha, primeiroCavalo]);
  // fina: a faixa só aparece 1 pixel de arte para fora da linha (4 px de largura contra os 2 da linha)
  c.rects.filter(function (q) { return q.cor === FX.ELEM.fogo; }).forEach(function (q) { assert.strictEqual(q.w, 4 * BOX_MAPA.P); });
  c.rects.forEach(function (q) { assert.ok(dentroDaCaixa(q, BOX_MAPA), 'fora da caixa ' + JSON.stringify(q)); });
  FX.resetStats(true);
  assert.strictEqual(FX._stats.tercos, 0, 'beginFrame zera');
});

section('medição do quadro');
test('endFrame(ms, agora): msQuadro é a média do JS; intervalo dá mediana e p95 do intervalo real entre quadros', function () {
  FX.resetStats(true);
  assert.deepStrictEqual(FX._stats.intervalo, { med: 0, p95: 0, n: 0 });
  var t = 1000;
  for (var k = 0; k < 100; k++) { t += k % 10 === 9 ? 50 : 16; FX.endFrame(2, t); }
  FX.endFrame(2, t + 5000);   // pausa (aba escondida): fora da conta
  var iv = FX._stats.intervalo;
  assert.strictEqual(iv.n, 60, 'janela de 60');
  assert.strictEqual(iv.med, 16);
  assert.strictEqual(iv.p95, 50);
  assert.strictEqual(FX._stats.msQuadro, 2);
  FX.endFrame(3);   // sem relógio: só o JS
  assert.strictEqual(FX._stats.intervalo.n, 60);
  FX.resetStats(true);
  assert.strictEqual(FX._stats.intervalo.n, 0);
});

section('desenho da pista (Sprites)');
var SPR = require('../src/sprites.js');
test('hachura das subidas: os limites (org, ini, fim) dão os mesmos retângulos do laço antigo (um fillRect por linha e listra)', function () {
  function mod(a, n) { return ((a % n) + n) % n; }
  // o laço que a pista usava, linha a linha: [linha, coluna] de cada retângulo de 3P × P
  function antigo(x0, x1, camPx, P, linhas) {
    var out = [], step = 10 * P;
    for (var r = 0; r < linhas; r++) {
      var shift = mod(-(r * P) + camPx, step);
      for (var hx = x0 - shift + step; hx < x1; hx += step) out.push(r + ',' + Math.round(hx));
    }
    return out;
  }
  function novo(x0, x1, camPx, P, linhas) {
    var h = SPR._hachuraFaixa(x0, x1, camPx, P), out = [];
    for (var r = 0; r < linhas; r++) {
      var o = mod(h.org + r * P, h.passo), s = h.ini + mod(o - h.ini, h.passo);
      for (; s < h.fim; s += h.passo) out.push(r + ',' + s);
    }
    return out;
  }
  var semente = 7, casos = 0;
  function rnd() { semente = (Math.imul(semente, 1103515245) + 12345) >>> 0; return semente / 4294967296; }
  for (var k = 0; k < 4000; k++) {
    var P = 1 + Math.floor(rnd() * 6), x0 = Math.floor(rnd() * 400), x1 = x0 + 1 + Math.floor(rnd() * 900);
    var camPx = k % 5 === 0 ? Math.floor(rnd() * 5000) - 300 : k % 5 === 1 ? Math.floor(rnd() * 5000) + 0.5 : rnd() * 9000 - 500;
    var a = antigo(x0, x1, camPx, P, 40).sort(), b = novo(x0, x1, camPx, P, 40).sort();
    assert.deepStrictEqual(b, a, 'x0 ' + x0 + ' x1 ' + x1 + ' camPx ' + camPx + ' P ' + P);
    casos++;
  }
  assert.strictEqual(casos, 4000);
});

test('hachura das subidas (pedido do Vinicius, 2026-12-08): com a região, nenhuma célula no padrão; sem ela, só o branco translúcido, mais claro que o chão', function () {
  ['grama', 'terra', 'areia'].forEach(function (piso) {
    ['sol', 'nublado', 'chuva', 'nevoa'].forEach(function (cl) {
      var h = SPR.hachuraDaSubida(piso, cl, true);
      // a escada de células escuras (SC.dark no clima: ΔL* de −18 a −45 do chão) não volta: nenhuma célula, de cor nenhuma
      assert.strictEqual(h, null, piso + '/' + cl + ': com a região a subida não tem hachura');
      var b = SPR.hachuraDaSubida(piso, cl, false);
      assert.ok(b && /^rgba\(255,\s*255,\s*255,\s*0?\.0\d\)$/.test(b.cor), piso + '/' + cl + ': sem a região, branco translúcido fraco (' + (b && b.cor) + ')');
      assert.ok(b.largura >= 3 && b.passo === 10, 'listra larga (≥ 3 células) a cada 10: nada de célula solta em diagonal');
    });
  });
});

test('hachura das subidas: a pintura com padrão (fillRect + translate) cobre os mesmos pixels do laço antigo, uma vez cada', function () {
  function mod(a, n) { return ((a % n) + n) % n; }
  // contexto falso: grava fillRect, translate e fillStyle; o padrão guarda o canvas do ladrilho
  function ctxGrava() {
    var c = { fillStyle: '', tx: 0, ty: 0, ops: [], rects: [] };
    c.fillRect = function (x, y, w, h) { c.rects.push({ x: x + c.tx, y: y + c.ty, w: w, h: h, est: c.fillStyle, ox: c.tx, oy: c.ty }); c.ops.push('fillRect'); };
    c.translate = function (x, y) { c.tx += x; c.ty += y; c.ops.push('translate'); };
    c.createPattern = function (cv, rep) { assert.strictEqual(rep, 'repeat'); return { ladrilho: cv }; };
    return c;
  }
  var antes = global.OffscreenCanvas;
  global.OffscreenCanvas = function (w, h) { this.width = w; this.height = h; var g = ctxGrava(); this.getContext = function () { return g; }; };
  try {
    // pixels de um ladrilho (os fillRect gravados no canvas dele)
    function pixelsLadrilho(cv) {
      var m = {};
      cv.getContext('2d').rects.forEach(function (r) { assert.strictEqual(r.est, 'rgba(255,255,255,0.07)'); for (var y = r.y; y < r.y + r.h; y++) for (var x = r.x; x < r.x + r.w; x++) m[x + ',' + y] = true; });
      return m;
    }
    var casos = [[37, 913, 1234.56, 2], [0, 400, 0, 3], [120, 150, 77.5, 2], [5, 640, -321.25, 4], [0, 1120, 8000.2, 2], [300, 306, 9.7, 1]];
    casos.forEach(function (cs) {
      var x0 = cs[0], x1 = cs[1], camPx = cs[2], P = cs[3], y = 50, linhas = 23, alt = linhas * P, step = 10 * P;
      var esperado = {};
      for (var r = 0; r < linhas; r++) {
        var shift = mod(-(r * P) + camPx, step);
        for (var hx = x0 - shift + step; hx < x1; hx += step) for (var dy = 0; dy < P; dy++) for (var dx = 0; dx < 3 * P; dx++) esperado[(Math.round(hx) + dx) + ',' + (y + r * P + dy)] = true;
      }
      var c = ctxGrava();
      SPR._hachura(c, SPR._hachuraFaixa(x0, x1, camPx, P), y, alt, P);
      assert.strictEqual(c.tx, 0, 'translate desfeito (x)'); assert.strictEqual(c.ty, 0, 'translate desfeito (y)');
      assert.ok(c.rects.length <= 6 * P + 1, 'até 6P + 1 fillRect: ' + c.rects.length);
      var pintado = {}, dobro = 0;
      c.rects.forEach(function (q) {
        assert.ok(q.est && q.est.ladrilho, 'fillRect com padrão');
        var lad = q.est.ladrilho, px = pixelsLadrilho(lad);
        assert.strictEqual(lad.width, step); assert.strictEqual(lad.height, step);
        for (var yy = q.y; yy < q.y + q.h; yy++) for (var xx = q.x; xx < q.x + q.w; xx++) {
          if (!px[mod(xx - q.ox, step) + ',' + mod(yy - q.oy, step)]) continue;
          var k = xx + ',' + yy;
          if (pintado[k]) dobro++;
          pintado[k] = true;
        }
      });
      assert.strictEqual(dobro, 0, 'nenhum pixel pintado duas vezes (o alfa somaria)');
      var a = Object.keys(esperado).sort(), b = Object.keys(pintado).sort();
      assert.strictEqual(b.length, a.length, 'mesmo número de pixels ' + JSON.stringify(cs));
      assert.deepStrictEqual(b, a, JSON.stringify(cs));
    });
  } finally { if (antes === undefined) delete global.OffscreenCanvas; else global.OffscreenCanvas = antes; }
});

section('Ícones PNG na corrida');
var IMG = { fake: 'img' };
function itemIcone(extra) { var o = {}, k; for (k in ITEM_SKILL) o[k] = ITEM_SKILL[k]; for (k in extra) o[k] = extra[k]; return o; }
test('drawIconPng: no cache e lado·S ≥ 16 ⇒ drawImage(img, x, y, 16, 16) sem suavização', function () {
  FX.setIconImages({ 'sk-arranque': IMG });
  var c = ctxFalso();
  assert.strictEqual(FX.iconImage('sk-arranque'), IMG);
  assert.strictEqual(FX.drawIconPng(c, 'sk-arranque', 5, 7, 8, 2), true);
  assert.deepStrictEqual(c.imgs[0].args, [IMG, 5, 7, 16, 16]);
  assert.strictEqual(c.imgs[0].liso, false);
  assert.strictEqual(FX.drawIconPng(c, 'sk-outro', 5, 7, 8, 2), false, 'fora do cache');
  FX.setIconImages({});
  assert.strictEqual(FX.iconImage('sk-arranque'), null, 'setIconImages troca o cache inteiro');
});
test('drawIconPng: lado·S < 16 ⇒ não desenha e devolve false', function () {
  FX.setIconImages({ 'sk-arranque': IMG });
  var c = ctxFalso();
  assert.strictEqual(FX.drawIconPng(c, 'sk-arranque', 0, 0, 8, 1), false);
  assert.strictEqual(c.imgs.length, 0);
  FX.setIconImages({});
});
test('balão de skill com ícone no cache desenha a imagem e não o 8×8 em código', function () {
  FX.setIconImages({});
  var sem = ctxFalso(), com = ctxFalso(), it = itemIcone({ skillId: 'arranque' });
  FX.drawBalloon(sem, 10, 10, 2, it, 10.5, 0);
  FX.setIconImages({ 'sk-arranque': IMG });
  FX.drawBalloon(com, 10, 10, 2, it, 10.5, 0);
  assert.strictEqual(com.imgs.length, 1);
  assert.strictEqual(com.imgs[0].args[3], 16);
  assert.ok(com.rects.length < sem.rects.length, 'sem os retângulos do ícone em código');
  FX.setIconImages({});
});
test('Review Focus 3: balão com skillId nulo usa o ícone em código, sem exceção', function () {
  FX.setIconImages({ 'sk-null': IMG, 'sk-undefined': IMG });
  var c = ctxFalso(), it = itemIcone({ skillId: null });
  assert.doesNotThrow(function () { FX.drawBalloon(c, 10, 10, 2, it, 10.5, 0); });
  assert.strictEqual(c.imgs.length, 0);
  assert.ok(c.rects.length > 0);
  FX.setIconImages({});
});
test('Review Focus 4: sem setIconImages (imagem não carregada) o balão é idêntico ao de hoje', function () {
  FX.setIconImages({});
  var a = ctxFalso(), b = ctxFalso(), it = itemIcone({ skillId: 'arranque' });
  FX.drawBalloon(a, 10, 10, 2, it, 10.5, 0);
  FX.setIconImages({ 'sk-arranque': IMG }); FX.setIconImages({});
  FX.drawBalloon(b, 10, 10, 2, it, 10.5, 0);
  assert.deepStrictEqual(b.rects, a.rects);
  assert.strictEqual(b.imgs.length, 0);
  // e com S = 1 (ícone < 16 px) também cai no código, mesmo com imagem no cache
  FX.setIconImages({ 'sk-arranque': IMG });
  var c = ctxFalso(), d = ctxFalso();
  FX.drawBalloon(c, 10, 10, 1, it, 10.5, 0);
  FX.setIconImages({});
  FX.drawBalloon(d, 10, 10, 1, it, 10.5, 0);
  assert.deepStrictEqual(c.rects, d.rects);
  assert.strictEqual(c.imgs.length, 0);
});
test('skill de tipo usa sk-tipo-<elemento>; clima usa cl-<clima>', function () {
  assert.strictEqual(FX.iconNameOf(itemIcone({ typeSkill: true, element: 'agua', skillId: 'mare' })), 'sk-tipo-agua');
  assert.strictEqual(FX.iconNameOf(itemIcone({ skillId: null, clima: 'chuva' })), 'cl-chuva');
  assert.strictEqual(FX.iconNameOf(itemIcone({ skillId: null })), null);
  FX.setIconImages({ 'sk-tipo-fogo': IMG, 'cl-nevoa': IMG });
  var a = ctxFalso(), b = ctxFalso();
  FX.drawBalloon(a, 10, 10, 2, itemIcone({ typeSkill: true, element: 'fogo' }), 10.5, 0);
  FX.drawBalloon(b, 10, 10, 2, itemIcone({ skillId: null, clima: 'nevoa' }), 10.5, 0);
  assert.strictEqual(a.imgs.length, 1); assert.strictEqual(b.imgs.length, 1);
  FX.setIconImages({});
});
// faixa grande do Dado (spec 3c §6): linhas, caixa e ícones
var RACERS_FAIXA = [{ silks: '#d8353b', horse: { name: 'Brasa' } }, { silks: '#2f6fd8', horse: { name: 'Maré' }, isPlayer: true }];
var LAY_FAIXA = { artW: 180, hudH: 42, compact: false };
function dadoFaixa(extra) {
  var it = { kind: 'dado', t0: 10, t1: 15, escala: 1, winner: 0, racer: 0, changed: true, weather: 'sol', frase: 'o sol abre!',
    rolls: [{ dice: [12], best: 12, rerolls: 0 }, { dice: [7], best: 7, rerolls: 0 }] };
  for (var k in extra) it[k] = extra[k];
  return it;
}
function dentroDaPista(B, lay) {
  assert.ok(B.x >= 0 && B.x + B.w <= lay.artW, 'na largura da pista: ' + JSON.stringify(B));
  assert.ok(B.y >= lay.hudH, 'abaixo do painel do topo: ' + JSON.stringify(B));
  assert.ok(B.w > 0 && B.h > 0);
}
// faixa do lugar na chegada (spec 3c §7, Ruling 14): caixa e desenho
test('faixa do lugar: Galmuri11 Bold (fs 2) quando cabe, centrada, no topo pedido ou no pé da pista; a mesma altura para qualquer lugar', function () {
  var lay = { artW: 180, artH: 232, hudH: 42 }, topo = 57;
  var V = FX.lugarLayout('VITÓRIA!', lay, topo, false), D = FX.lugarLayout('2º LUGAR', lay, topo, false), O = FX.lugarLayout('8º LUGAR', lay, topo, false);
  assert.strictEqual(V.texto, 'VITÓRIA!');
  [V, D, O].forEach(function (B) {
    assert.strictEqual(B.fs, 2, B.texto);
    assert.strictEqual(B.fonte, 'g11', B.texto);
    assert.strictEqual(B.y, topo);
    assert.ok(B.x >= 2 && B.x + B.w <= lay.artW - 2, 'na largura da pista: ' + JSON.stringify(B));
    assert.ok(Math.abs(B.x + B.w / 2 - lay.artW / 2) <= 0.5, 'centrada');
    assert.strictEqual(B.h, V.h, 'mesma altura');
    // o texto (11 da maiúscula da Galmuri11 Bold, mais 4 de acento em cima) dentro da caixa, com a borda de 3 em volta
    assert.ok(B.tx >= B.x + 3 && B.tx + B.tw <= B.x + B.w - 3 && B.ty - 4 >= B.y + 3 && B.ty + 11 <= B.y + B.h - 3, 'texto dentro: ' + JSON.stringify(B));
  });
  assert.ok(V.acento && !D.acento);
  var E = FX.lugarLayout('VITÓRIA!', lay, topo, true);
  assert.deepStrictEqual([E.x, E.w, E.h, E.fs], [V.x, V.w, V.h, V.fs]);
  assert.strictEqual(E.y + E.h, lay.artH - 2, 'encostada no pé da pista');
  assert.strictEqual(E.ty - E.y, V.ty - V.y, 'o texto desce junto');
  assert.strictEqual(FX.lugarLayout('VITÓRIA!', lay, topo, true, 150).y + E.h, 150, 'base pedida (acima de outra faixa no pé)');
  // pista estreita: cai para a Galmuri7 até caber
  var N = FX.lugarLayout('8º LUGAR', { artW: 60, artH: 120, hudH: 15 }, 20, false);
  assert.ok(N.fs === 1 && N.fonte === 'g7' && N.x >= 2 && N.x + N.w <= 58, JSON.stringify(N));
});
test('drawPlaceBanner: moldura na cor do lugar, nada fora da caixa, marca _stats.faixaLugar e a caixa; beginFrame zera', function () {
  var lay = { artW: 180, artH: 232, hudH: 42 }, B = FX.lugarLayout('3º LUGAR', lay, 57, false), c = ctxFalso();
  FX.resetStats(true);
  assert.strictEqual(FX._stats.faixaLugar, '');
  assert.strictEqual(FX._stats.faixaLugarCaixa, null);
  FX.drawPlaceBanner(c, B, '#c98a52', 2);
  assert.strictEqual(FX._stats.faixaLugar, '3º LUGAR');
  assert.deepStrictEqual(FX._stats.faixaLugarCaixa, { x: B.x, y: B.y, w: B.w, h: B.h });
  assert.ok(c.rects.some(function (r) { return r.cor === '#c98a52' && r.w === (B.w - 2) * 2; }), 'friso na cor do lugar');
  assert.ok(c.rects.filter(function (r) { return r.cor === '#c98a52'; }).length > 4, 'texto na cor do lugar');
  c.rects.forEach(function (r) {
    assert.ok(r.x >= B.x * 2 && r.y >= B.y * 2 && r.x + r.w <= (B.x + B.w) * 2 && r.y + r.h <= (B.y + B.h) * 2, 'fora da caixa: ' + JSON.stringify(r));
    assert.strictEqual(r.a, 1, 'sem transparência (não pisca nem esmaece)');
  });
  // parada: desenhar de novo dá os mesmos retângulos
  var d = ctxFalso();
  FX.drawPlaceBanner(d, B, '#c98a52', 2);
  assert.deepStrictEqual(d.rects, c.rects);
  FX.beginFrame();
  assert.strictEqual(FX._stats.faixaLugar, '');
  assert.strictEqual(FX._stats.faixaLugarCaixa, null);
});
test('faixa do Dado: vencedor rival com virada tem 3 linhas (a do jogador por último)', function () {
  var B = FX.bannerLayout(dadoFaixa(), RACERS_FAIXA, LAY_FAIXA, 1);
  assert.deepStrictEqual(B.linhas, ['MAIOR DADO: BRASA 12', 'O SOL ABRE!', 'VOCÊ TIROU 7']);
  dentroDaPista(B, LAY_FAIXA);
});
test('faixa do Dado: vencedor jogador tem 2 linhas; sem virada, "O CLIMA SEGURA!"', function () {
  var B = FX.bannerLayout(dadoFaixa(), RACERS_FAIXA, LAY_FAIXA, 0);
  assert.deepStrictEqual(B.linhas, ['MAIOR DADO: BRASA 12', 'O SOL ABRE!']);
  dentroDaPista(B, LAY_FAIXA);
  var S = FX.bannerLayout(dadoFaixa({ changed: false, frase: 'o clima segura!' }), RACERS_FAIXA, LAY_FAIXA, 1);
  assert.deepStrictEqual(S.linhas, ['MAIOR DADO: BRASA 12', 'O CLIMA SEGURA!', 'VOCÊ TIROU 7']);
  dentroDaPista(S, LAY_FAIXA);
});
test('faixa do Dado: nome e número em escala 2 quando cabem; nome de 16 letras cai para 1 e cabe em 180', function () {
  var B = FX.bannerLayout(dadoFaixa(), RACERS_FAIXA, LAY_FAIXA, 1);
  assert.strictEqual(B.fs, 2);
  var longo = [{ silks: '#d8353b', horse: { name: 'Relampagodourado' } }, RACERS_FAIXA[1]];
  var L = FX.bannerLayout(dadoFaixa({ rolls: [{ dice: [100], best: 100, rerolls: 0 }, { dice: [7], best: 7, rerolls: 0 }] }), longo, LAY_FAIXA, 1);
  assert.strictEqual(L.fs, 1);
  assert.deepStrictEqual(L.linhas, ['MAIOR DADO: RELAMPAGODOURADO 100', 'O SOL ABRE!', 'VOCÊ TIROU 7']);
  dentroDaPista(L, LAY_FAIXA);
  // no layout compacto também fica abaixo do painel
  var C = FX.bannerLayout(dadoFaixa(), RACERS_FAIXA, { artW: 180, hudH: 15, compact: true }, 1);
  dentroDaPista(C, { artW: 180, hudH: 15 });
});
test('Ruling 11: com embaixo, a mesma caixa encostada no pé da pista (dentro de artH); o desenho vai junto', function () {
  var lay = { artW: 180, hudH: 42, artH: 232, compact: false };
  [[dadoFaixa(), 1], [dadoFaixa(), 0], [dadoFaixa({ changed: false, frase: 'o clima segura!' }), 1]].forEach(function (cs) {
    var C = FX.bannerLayout(cs[0], RACERS_FAIXA, lay, cs[1]), B = FX.bannerLayout(cs[0], RACERS_FAIXA, lay, cs[1], true);
    assert.deepStrictEqual([B.x, B.w, B.h, B.fs, B.linhas], [C.x, C.w, C.h, C.fs, C.linhas], 'mesma largura, altura e linhas');
    assert.strictEqual(B.y + B.h, lay.artH - 2, 'encostada na borda de baixo com a margem de cima');
    assert.ok(B.y > C.y + C.h, 'embaixo da posição de cima');
    dentroDaPista(C, lay);
  });
  // o desenho inteiro desce junto (nada fora da caixa) e _stats.faixaDadoCaixa é a caixa desenhada
  FX.setIconImages({ 'ui-dado': IMG, 'cl-sol': IMG });
  [false, true].forEach(function (emb) {
    FX.resetStats(true);
    var c = ctxFalso(), B = FX.drawDiceBanner(c, dadoFaixa(), RACERS_FAIXA, lay, 2, 11, false, 1, emb);
    assert.deepStrictEqual(FX._stats.faixaDadoCaixa, { x: B.x, y: B.y, w: B.w, h: B.h });
    c.rects.concat(c.imgs.map(function (im) { return { x: im.args[1], y: im.args[2], w: im.args[3], h: im.args[4] }; })).forEach(function (r) {
      assert.ok(r.x >= B.x * 2 && r.y >= B.y * 2 && r.x + r.w <= (B.x + B.w) * 2 && r.y + r.h <= (B.y + B.h) * 2, 'fora da caixa (embaixo = ' + emb + '): ' + JSON.stringify(r));
    });
  });
  FX.setIconImages({});
  FX.resetStats(true);
  assert.strictEqual(FX._stats.faixaDadoCaixa, null);
});
test('drawDiceBanner: com a caixa já calculada pela tela (um bannerLayout por quadro), desenha o mesmo', function () {
  var lay = { artW: 180, hudH: 42, artH: 232, compact: false };
  [false, true].forEach(function (emb) {
    [11, 10.2].forEach(function (t) {   // revelado e com os dados girando
      FX.resetStats(true);
      var a = ctxFalso(), A = FX.drawDiceBanner(a, dadoFaixa(), RACERS_FAIXA, lay, 2, t, false, 1, emb);
      var linhasA = FX._stats.faixaDadoLinhas.slice(), caixaA = FX._stats.faixaDadoCaixa;
      FX.resetStats(true);
      var pre = FX.bannerLayout(dadoFaixa(), RACERS_FAIXA, lay, 1, emb);
      var b = ctxFalso(), B = FX.drawDiceBanner(b, dadoFaixa(), RACERS_FAIXA, lay, 2, t, false, 1, emb, pre);
      assert.strictEqual(B, pre, 'devolve a caixa recebida');
      assert.deepStrictEqual(b.rects, a.rects, 'mesmos retângulos (embaixo = ' + emb + ', t = ' + t + ')');
      assert.deepStrictEqual(FX._stats.faixaDadoLinhas, linhasA);
      assert.deepStrictEqual(FX._stats.faixaDadoCaixa, caixaA);
      assert.deepStrictEqual({ x: A.x, y: A.y, w: A.w, h: A.h }, { x: B.x, y: B.y, w: B.w, h: B.h });
    });
  });
  FX.resetStats(true);
});
test('Review Focus 4: com dois dados (Sorte) ou desempate, as linhas usam o best', function () {
  var it = dadoFaixa({ rolls: [{ dice: [3, 12], best: 12, rerolls: 0 }, { dice: [12], best: 12, rerolls: 1 }] });
  assert.deepStrictEqual(FX.bannerLayout(it, RACERS_FAIXA, LAY_FAIXA, 1).linhas, ['MAIOR DADO: BRASA 12', 'O SOL ABRE!', 'VOCÊ TIROU 12']);
  var it2 = dadoFaixa({ winner: 1, racer: 1, rolls: [{ dice: [12], best: 12, rerolls: 0 }, { dice: [5, 12], best: 12, rerolls: 1 }] });
  assert.deepStrictEqual(FX.bannerLayout(it2, RACERS_FAIXA, LAY_FAIXA, 0).linhas, ['MAIOR DADO: MARÉ 12', 'O SOL ABRE!', 'VOCÊ TIROU 12']);
});
test('drawDiceBanner: desenha em [t0, t1), marca _stats.faixaDado e as linhas; null fora', function () {
  var it = dadoFaixa();
  FX.setIconImages({});
  FX.resetStats(true);
  var c = ctxFalso(), B = FX.drawDiceBanner(c, it, RACERS_FAIXA, LAY_FAIXA, 2, 11, false, 1);
  assert.ok(B && c.rects.length > 0);
  assert.strictEqual(FX._stats.faixaDado, true);
  assert.deepStrictEqual(FX._stats.faixaDadoLinhas, ['MAIOR DADO: BRASA 12', 'O SOL ABRE!', 'VOCÊ TIROU 7']);
  assert.deepStrictEqual({ x: B.x, y: B.y, w: B.w, h: B.h }, (function (L) { return { x: L.x, y: L.y, w: L.w, h: L.h }; })(FX.bannerLayout(it, RACERS_FAIXA, LAY_FAIXA, 1)));
  // nada fora da caixa
  c.rects.forEach(function (r) {
    assert.ok(r.x >= B.x * 2 && r.y >= B.y * 2 && r.x + r.w <= (B.x + B.w) * 2 && r.y + r.h <= (B.y + B.h) * 2, 'retângulo fora da caixa: ' + JSON.stringify(r));
  });
  FX.resetStats(true);
  var d = ctxFalso();
  assert.strictEqual(FX.drawDiceBanner(d, it, RACERS_FAIXA, LAY_FAIXA, 2, 15, false, 1), null);
  assert.strictEqual(FX.drawDiceBanner(d, it, RACERS_FAIXA, LAY_FAIXA, 2, 9.9, false, 1), null);
  assert.strictEqual(d.rects.length, 0);
  assert.strictEqual(FX._stats.faixaDado, false);
  assert.deepStrictEqual(FX._stats.faixaDadoLinhas, []);
});
test('drawDiceBanner: parada depois da revelação (o mesmo desenho em qualquer instante, com e sem movimento reduzido)', function () {
  var it = dadoFaixa(), a = ctxFalso(), b = ctxFalso(), r = ctxFalso();
  FX.setIconImages({});
  FX.drawDiceBanner(a, it, RACERS_FAIXA, LAY_FAIXA, 2, 10 + FX.DADO.regira, false, 1);
  FX.drawDiceBanner(b, it, RACERS_FAIXA, LAY_FAIXA, 2, 13.7, false, 1);
  FX.drawDiceBanner(r, it, RACERS_FAIXA, LAY_FAIXA, 2, 12, true, 1);
  assert.deepStrictEqual(b.rects, a.rects);
  assert.deepStrictEqual(r.rects, a.rects);
});
test('Ruling 6: antes da revelação, a mesma caixa só com "DADO DA SORTE"; o vencedor só quando os dados param', function () {
  var it = dadoFaixa({ escala: 4, t1: 10 + 2.4 * 4 }), revela = 10 + FX.DADO.regira * 4;
  FX.setIconImages({ 'ui-dado': IMG, 'cl-sol': IMG });
  var lin = function (t, red) { FX.resetStats(true); var c = ctxFalso(), B = FX.drawDiceBanner(c, it, RACERS_FAIXA, LAY_FAIXA, 2, t, red, 1); return { B: B, c: c, linhas: FX._stats.faixaDadoLinhas, faixa: FX._stats.faixaDado }; };
  var gira = lin(10 + 0.1 * 4, false), quase = lin(revela - 0.01, false), rev = lin(revela, false), red = lin(10, true);
  FX.setIconImages({});
  [gira, quase].forEach(function (q) {
    assert.strictEqual(q.faixa, true);
    assert.deepStrictEqual(q.linhas, ['DADO DA SORTE']);
    assert.strictEqual(q.c.imgs.length, 1, 'só o ícone do dado (sem o do clima)');
    assert.deepStrictEqual({ x: q.B.x, y: q.B.y, w: q.B.w, h: q.B.h }, { x: rev.B.x, y: rev.B.y, w: rev.B.w, h: rev.B.h }, 'a caixa já no tamanho e no lugar finais');
  });
  assert.ok(gira.c.rects.length < rev.c.rects.length, 'sem nome, número nem frase antes da revelação');
  assert.deepStrictEqual(rev.linhas, ['MAIOR DADO: BRASA 12', 'O SOL ABRE!', 'VOCÊ TIROU 7']);
  assert.strictEqual(rev.c.imgs.length, 2);
  assert.deepStrictEqual(red.linhas, ['MAIOR DADO: BRASA 12', 'O SOL ABRE!', 'VOCÊ TIROU 7'], 'movimento reduzido: revelado desde t0');
  assert.strictEqual(FX.diceRevealed(it, revela - 0.01, false), false);
  assert.strictEqual(FX.diceRevealed(it, revela, false), true);
  assert.strictEqual(FX.diceRevealed(it, 10, true), true);
  // o mesmo instante da plaquinha dourada do vencedor
  assert.strictEqual(FX.diceState(it, revela - 0.01, false, 0).dourado, false);
  assert.strictEqual(FX.diceState(it, revela, false, 0).dourado, true);
});
test('Ruling 13: antes da revelação, o ícone e "DADO DA SORTE" centrados na caixa (Galmuri11 Bold quando cabe)', function () {
  var it = dadoFaixa({ escala: 4, t1: 10 + 2.4 * 4 });
  [[RACERS_FAIXA, false], [RACERS_FAIXA, true], [[{ silks: '#d8353b', horse: { name: 'Ipê' } }, RACERS_FAIXA[1]], false]].forEach(function (cs) {
    FX.setIconImages({ 'ui-dado': IMG });
    var c = ctxFalso(), B = FX.drawDiceBanner(c, it, cs[0], { artW: 180, hudH: 42, artH: 232 }, 2, 10.4, false, 1, cs[1]);
    FX.setIconImages({});
    var A = function (v) { return v / 2; };
    // o que está dentro da borda (contorno, friso e bisel = 3): o texto, e a imagem do dado
    var miolo = c.rects.filter(function (r) { return A(r.x) >= B.x + 3 && A(r.y) >= B.y + 3 && A(r.x + r.w) <= B.x + B.w - 3 && A(r.y + r.h) <= B.y + B.h - 3; });
    assert.ok(miolo.length > 20, 'o texto foi desenhado');
    miolo.forEach(function (r) { assert.strictEqual(r.cor, '#f9c22b', 'só o texto em ouro dentro da caixa'); });
    assert.strictEqual(c.imgs.length, 1);
    var im = c.imgs[0], cx = [A(im.args[1])], cy = [A(im.args[2])], cx2 = [A(im.args[1] + im.args[3])], cy2 = [A(im.args[2] + im.args[4])];
    miolo.forEach(function (r) { cx.push(A(r.x)); cy.push(A(r.y)); cx2.push(A(r.x + r.w)); cy2.push(A(r.y + r.h)); });
    var x0 = Math.min.apply(null, cx), x1 = Math.max.apply(null, cx2), y0 = Math.min.apply(null, cy), y1 = Math.max.apply(null, cy2);
    var esq = x0 - B.x, dir = B.x + B.w - x1, cima = y0 - B.y, baixo = B.y + B.h - y1;
    assert.ok(Math.abs(esq - dir) <= 1, 'centrado na horizontal: ' + esq + ' / ' + dir);
    assert.ok(Math.abs(cima - baixo) <= 1, 'centrado na vertical: ' + cima + ' / ' + baixo);
    // Galmuri11 Bold quando cabe: a altura do texto (sem o ícone, sem acento) é a maiúscula, 11; senão a da Galmuri7, 7
    var ty0 = Math.min.apply(null, miolo.map(function (r) { return A(r.y); })), ty1 = Math.max.apply(null, miolo.map(function (r) { return A(r.y + r.h); }));
    var cabe = 8 + 2 + require('../src/sprites.js').measureText('DADO DA SORTE', 1, 'g11') <= B.w - 12;
    assert.strictEqual(ty1 - ty0, cabe ? 11 : 7, 'fonte do rótulo (caixa de ' + B.w + ')');
  });
});
test('drawDiceBanner com ui-dado (e o ícone do clima) no cache desenha as imagens; o resto é o mesmo', function () {
  var it = dadoFaixa();
  FX.setIconImages({});
  var sem = ctxFalso(); FX.drawDiceBanner(sem, it, RACERS_FAIXA, LAY_FAIXA, 2, 11, false, 1);
  FX.setIconImages({ 'ui-dado': IMG });
  var c = ctxFalso(); FX.drawDiceBanner(c, it, RACERS_FAIXA, LAY_FAIXA, 2, 11, false, 1);
  FX.setIconImages({ 'ui-dado': IMG, 'cl-sol': IMG });
  var cc = ctxFalso(); FX.drawDiceBanner(cc, it, RACERS_FAIXA, LAY_FAIXA, 2, 11, false, 1);
  FX.setIconImages({});
  assert.strictEqual(sem.imgs.length, 0);
  assert.strictEqual(c.imgs.length, 1);
  assert.strictEqual(c.imgs[0].args[3], 16);
  assert.strictEqual(cc.imgs.length, 2);
  assert.deepStrictEqual(c.rects, sem.rects, 'o resto da faixa é o mesmo');
  assert.deepStrictEqual(cc.rects, sem.rects, 'o resto da faixa é o mesmo');
  // os ícones ficam dentro da caixa
  var B = FX.bannerLayout(it, RACERS_FAIXA, LAY_FAIXA, 1);
  cc.imgs.forEach(function (im) {
    var x = im.args[1], y = im.args[2], w = im.args[3], h = im.args[4];
    assert.ok(x >= B.x * 2 && y >= B.y * 2 && x + w <= (B.x + B.w) * 2 && y + h <= (B.y + B.h) * 2, 'ícone fora da caixa');
  });
});
test('a faixa de números antiga saiu (drawDiceStrip e stripLayout)', function () {
  assert.strictEqual(FX.drawDiceStrip, undefined);
  assert.strictEqual(FX.stripLayout, undefined);
});
test('simulação não muda: mesmo resultado com e sem ícones', function () {
  FX.setIconImages({});
  var a = corridaSkills(9), antes = JSON.stringify(a.sim);
  FX.setIconImages({ 'sk-arranque': IMG, 'cl-sol': IMG, 'ui-dado': IMG });
  var b = corridaSkills(9);
  FX.timeline(b.sim, b.racers, 3);
  FX.setIconImages({});
  assert.strictEqual(JSON.stringify(b.sim), antes);
});

section('faixa de skill do jogador (skillBannerLayout)');
var SPR2 = require('../src/sprites.js');
function nomesFaixa() {
  var out = [], k;
  for (k in G.SKILLS) if (Object.prototype.hasOwnProperty.call(G.SKILLS, k)) out.push(G.SKILLS[k].name.toUpperCase() + '!');
  for (k in G.TYPE_SKILLS) if (Object.prototype.hasOwnProperty.call(G.TYPE_SKILLS, k)) out.push(G.TYPE_SKILLS[k].name.toUpperCase() + '!');
  return out;
}
// a medida do jogo (game.js, tw): fs 2 = Galmuri11 Bold, fs 1 = Galmuri7
function twFaixa(str, sc) { return SPR2.measureText(str, 1, (sc || 1) >= 2 ? 'g11' : 'g7'); }
test('faixa de skill: a caixa cabe em [3, artW - 3] para todo nome, com e sem ícone, em S 1 e 2', function () {
  var nomes = nomesFaixa();
  assert.ok(nomes.length >= 10 && nomes.indexOf('FÔLEGO DE MONTANHA!') >= 0, 'nomes do jogo: ' + nomes.length);
  [160, 164, 170, 200, 240].forEach(function (artW) {
    [1, 2, 3].forEach(function (Sx) {
      [false, true].forEach(function (img) {
        nomes.forEach(function (n) {
          var b = FX.skillBannerLayout(n, artW, Sx, img, twFaixa);
          assert.ok(b.x >= 3 && b.x + b.w <= artW - 3, n + ' artW ' + artW + ' S ' + Sx + ' img ' + img + ': x ' + b.x + ' w ' + b.w);
          assert.ok(b.textX - twFaixa(n, b.fs) / 2 >= b.x && b.textX + twFaixa(n, b.fs) / 2 <= b.x + b.w, 'texto dentro da caixa: ' + n);
        });
      });
    });
  });
});
test('faixa de skill: a largura do ícone (8 + 2) só é reservada quando há imagem no cache; sai antes da fonte grande', function () {
  var n = 'ARRANQUE!';
  var com = FX.skillBannerLayout(n, 240, 2, true, twFaixa), sem = FX.skillBannerLayout(n, 240, 2, false, twFaixa);
  assert.strictEqual(com.icone, true);
  assert.strictEqual(com.fs, 2);
  assert.strictEqual(com.w, sem.w + 8 + 2, 'ícone (8 px de arte, 1:1) soma 8 + 2');
  assert.strictEqual(sem.icone, false);
  // o ícone é 1:1 na grade: S não muda a decisão
  assert.deepStrictEqual(FX.skillBannerLayout(n, 240, 1, true, twFaixa), com);
  // tela estreita: primeiro a Galmuri7 com ícone; se nem assim couber, sem ícone
  var n2 = 'FÔLEGO DE MONTANHA!', w7 = twFaixa(n2, 1) + 8;
  [140, 120, 100].forEach(function (artW) {
    var b = FX.skillBannerLayout(n2, artW, 1, true, twFaixa);
    if (twFaixa(n2, 2) + 8 + 10 <= artW - 6) assert.strictEqual(b.fs, 2, 'artW ' + artW);
    else if (w7 + 10 <= artW - 6) { assert.strictEqual(b.fs, 1); assert.strictEqual(b.icone, true); assert.strictEqual(b.w, w7 + 10); }
    else { assert.strictEqual(b.fs, 1); assert.strictEqual(b.icone, false); assert.strictEqual(b.w, w7); }
  });
});
test('faixa de skill: sem ícone, fs 2 (Galmuri11 Bold) quando tw + 8 <= artW - 6; h = maiúscula + acento + 3; w = tw + 8', function () {
  nomesFaixa().forEach(function (n) {
    [160, 164, 170, 200, 240].forEach(function (artW) {
      var fs = twFaixa(n, 2) + 8 <= artW - 6 ? 2 : 1, fw = twFaixa(n, fs) + 8;
      var b = FX.skillBannerLayout(n, artW, 2, false, twFaixa);
      assert.strictEqual(b.fs, fs, n);
      assert.strictEqual(b.fonte, fs === 2 ? 'g11' : 'g7', n);
      assert.strictEqual(b.w, fw, n);
      assert.strictEqual(b.h, fs === 2 ? 11 + 4 + 3 : 7 + 3 + 3, n);
      assert.strictEqual(b.textDy, b.h - 3 - (fs === 2 ? 11 : 7), n);
      assert.strictEqual(b.x, Math.round(artW / 2 - fw / 2), n);
      assert.strictEqual(b.textX, Math.round(artW / 2), n);
    });
  });
});

section('Raridade e marcas no desenho');
// O desenho por código pinta o sprite com createImageData/putImageData: no Node, um canvas falso (OffscreenCanvas)
// guarda os pixels em .px. A 2ª parte da seção carrega um molde sintético com Image e document falsos.
var MK = require('../src/marcas.js');
var RAR = ['comum', 'magico', 'raro', 'lendario', 'mitico'];
function CanvasFalso(w, h) {
  var cv = this, g = ctxFalso(), grava = g.drawImage;
  cv.width = w || 0; cv.height = h || 0; cv.px = null;
  g.canvas = cv;
  g.createImageData = function (a, b) { return { width: a, height: b, data: new Uint8ClampedArray(a * b * 4) }; };
  g.putImageData = function (img) { cv.px = img.data; };
  g.drawImage = function (src) { g.fonte = src; grava.apply(g, arguments); };
  g.getImageData = function (x, y, a, b) {   // decodificaMolde lê os tons da Image falsa (papel × 25)
    var d = new Uint8ClampedArray(a * b * 4), idx = g.fonte && g.fonte._idx;
    for (var i = 0; idx && i < a * b; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = idx[i] * 25; d[i * 4 + 3] = idx[i] ? 255 : 0; }
    return { data: d };
  };
  cv.getContext = function () { return g; };
}
function comCanvas(fn) {
  var antes = global.OffscreenCanvas;
  global.OffscreenCanvas = CanvasFalso;
  try { return fn(); } finally { if (antes === undefined) delete global.OffscreenCanvas; else global.OffscreenCanvas = antes; }
}
// contexto falso que também guarda o globalAlpha de cada drawImage
function ctxAlfa() {
  var c = ctxFalso(), grava = c.drawImage;
  c.alfas = [];
  c.drawImage = function () { c.alfas.push(c.globalAlpha); grava.apply(c, arguments); };
  return c;
}
function fnvBytes(b) { var h = 0x811c9dc5; for (var i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
function fnvTexto(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
// tudo o que um contexto falso recebeu, com cada canvas trocado pelo tamanho e o hash dos pixels
function assinatura(c) {
  return JSON.stringify({
    rects: c.rects,
    imgs: c.imgs.map(function (im) {
      return [im.liso].concat(im.args.map(function (a) { return a && typeof a === 'object' ? 'cv' + a.width + 'x' + a.height + ':' + (a.px ? fnvBytes(a.px) : '-') : a; }));
    })
  });
}
function com() {
  var o = {};
  for (var i = 0; i < arguments.length; i++) for (var k in arguments[i]) if (Object.prototype.hasOwnProperty.call(arguments[i], k)) o[k] = arguments[i][k];
  return o;
}
// a sombra opaca do molde (etapa 0 da animação ambiente) é um drawImage antes do cavalo: vai para c.sombras, e c.imgs
// fica só com o cavalo (e os efeitos), como os testes esperam
function desenhaCav(o, x, y) {
  var c = ctxFalso(); SPR.drawHorse(c, x == null ? 40 : x, y == null ? 30 : y, o);
  c.sombras = c.imgs.filter(function (im) { return im.args[0] && im.args[0].sombra; });
  c.imgs = c.imgs.filter(function (im) { return !(im.args[0] && im.args[0].sombra); });
  return c;
}
// cruzes de 1 px de arte (u px): uma barra deitada (3u × u) e uma em pé (u × 3u) com o mesmo centro
function cruzes(c, cor, u) {
  var deitadas = c.rects.filter(function (r) { return r.cor === cor && r.w === 3 * u && r.h === u; });
  var empe = c.rects.filter(function (r) { return r.cor === cor && r.w === u && r.h === 3 * u; });
  assert.strictEqual(empe.length, deitadas.length, 'cada cruz tem as duas barras');
  deitadas.forEach(function (r) {
    assert.ok(empe.some(function (q) { return q.x === r.x + u && q.y === r.y - u; }), 'barras da cruz com o mesmo centro');
  });
  return deitadas;
}
var PAL = SPR.PALETTES;
var CAV = [
  { palette: PAL.fogo, element: 'fogo', frame: 2, scale: 3, silks: '#d8353b', t: 1.3 },
  { palette: PAL.agua, element: 'agua', frame: 4.6, scale: 2, silks: '#2f6fd8', t: 0.2, shadow: false },
  { palette: PAL.grama, element: 'grama', idle: true, scale: 3, t: 2.7 },
  { palette: PAL.neutro, element: 'neutro', idle: true, jockey: false, scale: 1, t: 0 }
];
var NOVAS = { marcas: { cara: 'estrela', patas: 2, corpo: 'malhado' }, semente: 12345, joquei: { padrao: 'xadrez', capacete: '#62b8ff' } };

test('drawHorse sem marcas/joquei/raridade: as mesmas chamadas de hoje', function () {
  assert.strictEqual(SPR.moldsReady, false, 'no Node: sem moldes, desenho por código');
  comCanvas(function () {
    CAV.forEach(function (o, i) {
      var a = desenhaCav(o, 17, 23), b = ctxFalso();
      SPR.drawHorseCodigo(b, 17, 23, o);
      assert.strictEqual(assinatura(a), assinatura(b), 'caso ' + i);
      // no desenho por código as marcas e o jóquei não aparecem, e Comum não desenha efeito
      var c = desenhaCav(com(o, NOVAS, { raridade: 'comum', rastro: true }), 17, 23);
      assert.strictEqual(assinatura(c), assinatura(b), 'caso ' + i + ' com marcas, jóquei e Comum');
    });
  });
});

test('faíscas por raridade: 0 / 0 / 3 / 5 / 5 cruzes', function () {
  comCanvas(function () {
    var o = com(CAV[0], NOVAS), k = 3, box = SPR.horseBox(40, 30, o);
    var ns = RAR.map(function (r) {
      var c = desenhaCav(com(o, { raridade: r })), cz = cruzes(c, G.RARITIES[r].color, k);
      cz.forEach(function (q) {   // em volta da caixa do cavalo (margem de alguns px de arte)
        assert.ok(q.x + k >= box.x - 4 * k && q.x + 2 * k <= box.x + box.w + 4 * k, r + ': x da faísca ' + q.x);
        assert.ok(q.y >= box.y - 4 * k && q.y + k <= box.y + box.h + 4 * k, r + ': y da faísca ' + q.y);
        assert.strictEqual((q.x + k - box.x) % k, 0, 'no grid de arte (x)');
        assert.strictEqual((q.y - box.y) % k, 0, 'no grid de arte (y)');
      });
      return cz.length;
    });
    assert.deepStrictEqual(ns, [0, 0, 3, 5, 5]);
    // sem molde, Mágico não tem nada a desenhar (o brilho da crina só existe com molde)
    assert.strictEqual(assinatura(desenhaCav(com(o, { raridade: 'magico' }))), assinatura(desenhaCav(o)));
    // posições da semente: a mesma semente dá as mesmas faíscas, outra semente dá outras
    var p1 = JSON.stringify(cruzes(desenhaCav(com(o, { raridade: 'raro' })), G.RARITIES.raro.color, k));
    var p2 = JSON.stringify(cruzes(desenhaCav(com(o, { raridade: 'raro' })), G.RARITIES.raro.color, k));
    var p3 = JSON.stringify(cruzes(desenhaCav(com(o, { raridade: 'raro', semente: 999 })), G.RARITIES.raro.color, k));
    assert.strictEqual(p1, p2);
    assert.notStrictEqual(p1, p3);
  });
});

test('rastro só com raridade mitico e rastro: true', function () {
  comCanvas(function () {
    var g = com(CAV[0], NOVAS), k = 3;
    var sem = desenhaCav(com(g, { raridade: 'mitico' })), comR = desenhaCav(com(g, { raridade: 'mitico', rastro: true }));
    var antes = sem.rects.map(function (r) { return JSON.stringify(r); });
    var novos = comR.rects.filter(function (r) { var j = antes.indexOf(JSON.stringify(r)); if (j < 0) return true; antes.splice(j, 1); return false; });
    assert.ok(novos.length >= 3, 'mítico na corrida: 3 faixas ou mais (' + novos.length + ' retângulos)');
    assert.strictEqual(antes.length, 0, 'o resto do desenho é o mesmo');
    // atrás da âncora traseira (sprite por código: x + rear·k), em até 3 linhas perto dela
    var rx = 40 + SPR.ANCHORS.rear[0] * k, linhas = {};
    novos.forEach(function (r) {
      assert.ok(r.x + r.w <= rx, 'faixa termina na traseira: ' + JSON.stringify(r));
      assert.ok(Math.abs(r.y - (30 + SPR.ANCHORS.rear[1] * k)) <= 3 * k, 'faixa perto da linha da traseira: ' + r.y);
      assert.ok(r.a > 0 && r.a < 1, 'faixa translúcida');
      linhas[r.y] = true;
    });
    assert.strictEqual(Object.keys(linhas).length, 3, '3 faixas');
    ['comum', 'magico', 'raro', 'lendario'].forEach(function (r) {
      assert.strictEqual(assinatura(desenhaCav(com(g, { raridade: r, rastro: true }))), assinatura(desenhaCav(com(g, { raridade: r }))), r + ' não tem rastro');
    });
    // só no galope: parado (sala, pódio) e retrato não têm rastro
    [CAV[2], CAV[3]].forEach(function (p, i) {
      var pm = com(p, NOVAS, { raridade: 'mitico' });
      assert.strictEqual(assinatura(desenhaCav(com(pm, { rastro: true }))), assinatura(desenhaCav(pm)), 'parado ' + i);
    });
  });
});

test('reduzido: dois tempos diferentes ⇒ chamadas iguais', function () {
  comCanvas(function () {
    var o = com(CAV[1], NOVAS, { raridade: 'mitico', rastro: true });
    var a = desenhaCav(com(o, { reduzido: true, t: 0.3 })), b = desenhaCav(com(o, { reduzido: true, t: 2.15 }));
    assert.strictEqual(assinatura(a), assinatura(b));
    assert.strictEqual(cruzes(a, G.RARITIES.mitico.color, 2).length, 5, 'faíscas fixas, mas visíveis');
    // com movimento reduzido não há rastro
    assert.strictEqual(assinatura(a), assinatura(desenhaCav(com(o, { reduzido: true, rastro: false, t: 0.3 }))));
    // sem reduzido, o tempo anima (as faíscas piscam e o rastro tremula)
    assert.notStrictEqual(assinatura(desenhaCav(com(o, { t: 0.3 }))), assinatura(desenhaCav(com(o, { t: 2.15 }))));
    // direto no drawRaridade, também com a crina de fogo do código (que anima com o tempo)
    var f = com(CAV[0], NOVAS, { raridade: 'lendario', reduzido: true }), box = SPR.horseBox(40, 30, f);
    var c1 = ctxFalso(), c2 = ctxFalso();
    SPR.drawRaridade(c1, box, com(f, { t: 0 })); SPR.drawRaridade(c2, box, com(f, { t: 7.77 }));
    assert.strictEqual(assinatura(c1), assinatura(c2));
  });
});

test('Review Focus 3: sem moldes (Node), drawHorse com marcas, joquei e raridade não lança e desenha as faíscas', function () {
  assert.strictEqual(SPR.moldsReady, false);
  comCanvas(function () {
    [['lendario', 5], ['raro', 3], ['mitico', 5]].forEach(function (p) {
      CAV.forEach(function (o) {
        var u = o.scale, c = desenhaCav(com(o, NOVAS, { raridade: p[0], rastro: true }));
        assert.strictEqual(cruzes(c, G.RARITIES[p[0]].color, u).length, p[1], p[0]);
        assert.ok(c.imgs.length === 1, 'o cavalo por código, sem marcas nem brilho de molde');
      });
    });
    // lixo nas opções: não lança
    [{ marcas: { cara: 'x', patas: 7, corpo: null }, semente: 'abc', joquei: { padrao: 'zz', capacete: 'red' }, raridade: 'lendario' },
      { marcas: 5, joquei: 'x', raridade: 'nada' }, { raridade: 'constructor' }, { raridade: '__proto__', rastro: 1 },
      { marcas: null, joquei: null, raridade: null, semente: -1 }, { raridade: 'mitico', rastro: true, t: NaN, semente: Infinity }
    ].forEach(function (x, i) {
      assert.doesNotThrow(function () { desenhaCav(com(CAV[0], x)); }, 'lixo ' + i);
    });
  });
  // sem canvas nenhum: as faíscas e o rastro (só fillRect) saem do drawRaridade sozinho
  var c = ctxFalso(), o = com(CAV[0], NOVAS, { raridade: 'mitico', rastro: true });
  SPR.drawRaridade(c, SPR.horseBox(10, 10, o), o);
  assert.strictEqual(cruzes(c, G.RARITIES.mitico.color, 3).length, 5);
  assert.strictEqual(c.globalAlpha, 1, 'globalAlpha restaurado');
});

// ---- com moldes: um molde sintético 32×24 por porte, carregado com Image e document falsos ----
// O padrão é o molde sintético de sempre (os 4 estilos iguais). O esguio é o mesmo com o corpo mais fino e as pernas
// mais longas; o robusto, com o corpo mais grosso, as pernas curtas e a cauda mais comprida (mais largo: larguraUtil
// 29, contra 27 do padrão e do esguio). SINT.tabela é a tabela do jogo (as 12 chaves '<porte>-<estilo>', cada uma com
// o molde do seu porte; sem porte nas opções, o desenho é o do padrão, o molde sintético de sempre);
// SINT.tabelaDe(chaves, origem) monta outra: cada chave '<porte>-<estilo>' leva o molde do seu porte, cada chave antiga
// ('<estilo>', SINT.LEGADO: o nome dos 4 moldes que saíram na 2b) o do padrão, e origem(chave), quando devolve um
// porte, troca o molde daquela chave.
var SINT = (function () {
  var w = 32, h = 24;
  var CORPOS = {   // retângulos [x0, y0, x1, y1]; coxa = a linha onde as pernas começam
    padrao: { corpo: [6, 10, 23, 13], barriga: [6, 14, 23, 15], cauda: [3, 10, 5, 14], pernas: [7, 10, 19, 22], coxa: 16 },
    esguio: { corpo: [7, 9, 22, 11], barriga: [7, 12, 22, 12], cauda: [3, 8, 6, 12], pernas: [8, 11, 18, 21], coxa: 13 },
    robusto: { corpo: [5, 10, 24, 15], barriga: [5, 16, 24, 17], cauda: [1, 10, 4, 15], pernas: [6, 9, 20, 23], coxa: 18 }
  };
  function quadro(porte, comJoquei, q) {
    var P = CORPOS[porte], idx = new Uint8Array(w * h), c = P.cauda;
    function r(x0, y0, x1, y1, v) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) idx[y * w + x] = v; }
    function ret(b, v) { r(b[0], b[1], b[2], b[3], v); }
    ret(P.corpo, 2); ret(P.barriga, 3);                       // corpo e barriga (sombra)
    r(22, 5, 27, 10, 2); r(26, 4, 29, 8, 2);                  // pescoço e cabeça
    r(20, 4 + q % 2, 23, 9, 4); r(20, 6 + q % 2, 21, 9, 5);   // crina (desce 1 px nos quadros ímpares)
    ret(c, 4); r(c[0], c[3] - 1, c[0] + 1, c[3], 5);          // cauda
    P.pernas.forEach(function (x, i) {                        // pernas (as de longe na sombra) e cascos
      var d = i >= 2 ? (q % 3) - 1 : 0;
      r(x + d, P.coxa, x + d + 1, 21, i % 2 ? 3 : 2); r(x + d, 22, x + d + 1, 22, 1);
    });
    if (comJoquei) { r(13, 1, 15, 2, 7); r(14, 3, 15, 4, 8); r(12, 5, 16, 8, 7); r(12, 9, 16, 9, 9); }
    return idx;
  }
  // âncoras como tools/moldes-lib.mjs (ancoras)
  function ancoras(idx) {
    var x0 = w, y0 = h, x1 = -1, y1 = -1, sx = 0, sy = 0, sn = 0, x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var v = idx[y * w + x];
      if (!v) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      if (v === 9) { sx += x; sy += y; sn++; }
    }
    var bbox = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, nose = null, rear = null;
    for (y = y0; y <= y0 + Math.floor(bbox.h / 2); y++) for (x = x0; x <= x1; x++) {
      if (!idx[y * w + x]) continue;
      if (!nose || x > nose[0]) nose = [x, y];
      if (!rear || x < rear[0]) rear = [x, y];
    }
    return { footY: y1, nose: nose, rear: rear, saddle: sn ? [Math.round(sx / sn), Math.round(sy / sn)] : null, bbox: bbox };
  }
  var porte = {}, fontes = {};   // porte -> { idx, A, J, galope }; fontes: url falsa -> índices
  Object.keys(CORPOS).forEach(function (p) {
    var idx = { retrato: quadro(p, false, 0), parado: quadro(p, true, 0), galope: [] }, A = {}, galope = [], q;
    for (q = 0; q < 9; q++) idx.galope.push(quadro(p, true, q));
    A.retrato = ancoras(idx.retrato); A.parado = ancoras(idx.parado);
    for (q = 0; q < 9; q++) A['galope-' + q] = ancoras(idx.galope[q]);
    fontes[p + ':retrato'] = idx.retrato; fontes[p + ':parado'] = idx.parado;
    for (q = 0; q < 9; q++) { fontes[p + ':galope-' + q] = idx.galope[q]; galope.push(p + ':galope-' + q); }
    porte[p] = { idx: idx, A: A, galope: galope, J: { w: w, h: h, footY: A.retrato.footY, frames: 9, larguraUtil: A.retrato.bbox.w, ancoras: A } };
  });
  var LEGADO = ['chamas', 'ondas', 'folhas', 'lisa'], PORTES = [];
  ['esguio', 'padrao', 'robusto'].forEach(function (p) { LEGADO.forEach(function (e) { PORTES.push(p + '-' + e); }); });
  function tabelaDe(chaves, origem) {
    var estilos = {};
    chaves.forEach(function (ch) {
      var p = (origem && origem(ch)) || (ch.indexOf('-') > 0 ? ch.split('-')[0] : 'padrao'), M = porte[p];
      estilos[ch] = { json: com(M.J, { estilo: ch }), retrato: p + ':retrato', parado: p + ':parado', galope: M.galope };
    });
    return { estilos: estilos };
  }
  var A0 = porte.padrao.A, L0 = porte.padrao.J.larguraUtil;
  return {
    w: w, h: h, idx: porte.padrao.idx, porte: porte, fontes: fontes, LEGADO: LEGADO, PORTES: PORTES,
    tabela: tabelaDe(PORTES), tabelaDe: tabelaDe,
    ancora: function (estado, q) { return com(estado === 'galope' ? A0['galope-' + q] : A0[estado], { larguraUtil: L0 }); }
  };
})();
// Image e document falsos durante fn (as decodificações terminam na hora); no fim, volta ao desenho por código
function comImagens(fn) {
  var antes = { Image: global.Image, document: global.document };
  global.Image = function () {};
  Object.defineProperty(global.Image.prototype, 'src', {
    set: function (u) { this.width = SINT.w; this.height = SINT.h; this._idx = SINT.fontes[u]; this.onload(); }
  });
  global.document = { createElement: function () { return new CanvasFalso(0, 0); } };
  try {
    return fn();
  } finally {
    ['Image', 'document'].forEach(function (n) { if (antes[n] === undefined) delete global[n]; else global[n] = antes[n]; });
    SPR.loadMolds(null);   // volta ao desenho por código (moldsReady = false)
  }
}
// fn com os moldes sintéticos carregados (tabela: a do jogo, das 12 chaves, se não vier outra)
function comMoldes(fn, tabela) {
  return comImagens(function () {
    var pronto = false;
    SPR.loadMolds(tabela || SINT.tabela, function () { pronto = true; });
    assert.ok(pronto && SPR.moldsReady, 'moldes sintéticos carregados');
    return fn();
  });
}
// a cor da raridade clareada do rastro: mistura de 35% (ou t) com o creme #fff4d6 (sprites.js: light, RARIDADE_CLARO)
function clareia(hex, t) { return misturaHex(hex, '#fff4d6', t == null ? 0.35 : t); }
// a escurecida: mistura de t com o roxo escuro #24122e (sprites.js: shade)
function escurece(hex, t) { return misturaHex(hex, '#24122e', t); }
// A cor do brilho da crina (sprites.js: corBrilho, parte 2b), refeita aqui pela regra da spec 2026-11-12-cavalos-marcas
// §5: a clareada de 35% quando ela já muda a luminância relativa da crina misturada no alfa de pico em ≥ 0,05 (o
// brilho é um reflexo claro); senão, a clareada ou a escurecida em 35%, a que mais muda; se nenhuma chega a 0,05, 45%,
// 55% e 65%, e fica a primeira que chega (no último passo, a de maior diferença).
function corBrilhoRef(cor, crina, alfa) {
  var c0 = clareia(cor), d0 = Math.abs(lumRel(misturaHex(crina, c0, alfa)) - lumRel(crina));
  if (d0 >= 0.05) return { cor: c0, d: d0, passo: 0.35 };
  var passos = [0.35, 0.45, 0.55, 0.65], melhor = null, dm = -1;
  for (var i = 0; i < passos.length && dm < 0.05; i++) {
    [clareia(cor, passos[i]), escurece(cor, passos[i])].forEach(function (c) {
      var d = Math.abs(lumRel(misturaHex(crina, c, alfa)) - lumRel(crina));
      if (d > dm) { dm = d; melhor = c; }
    });
  }
  return { cor: melhor, d: dm, passo: passos[i - 1] };
}
// luminância relativa (WCAG) de #rrggbb
function lumRel(hex) {
  var n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function misturaHex(base, topo, a) {
  var A = parseInt(base.slice(1), 16), B = parseInt(topo.slice(1), 16);
  return '#' + [16, 8, 0].map(function (sh) { var r = Math.round((A >> sh & 255) + ((B >> sh & 255) - (A >> sh & 255)) * a); return (r < 16 ? '0' : '') + r.toString(16); }).join('');
}
function hexPx(px, i) { return '#' + [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]].map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
function lumHex(c) { var n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
var CAVM = { palette: PAL.fogo, element: 'fogo', frame: 2, scale: 3, silks: '#d8353b', t: 0.4 };

test('com moldes (sintéticos): sem as opções novas, o mesmo desenho de hoje (pixels e chamadas)', function () {
  comMoldes(function () {
    var casos = [];
    [0, 0.7, 1.5, 2, 3.2, 4.4, 5.9].forEach(function (f) { casos.push(com(CAVM, { frame: f })); });
    casos.push(com(CAVM, { scale: 5, silks: '#30b060', palette: PAL.agua, element: 'agua' }));
    casos.push(com(CAVM, { idle: true }), com(CAVM, { idle: true, jockey: false }), com(CAVM, { retrato: true, shadow: false }));
    casos.push(com(CAVM, { idle: true, element: 'grama', palette: PAL.grama, quadro: { topo: 0, base: 108 } }));
    var sig = casos.map(function (o) { return assinatura(desenhaCav(o, 50, 40)); }).join('\n');
    // assinatura do desenho sem as opções novas, com este mesmo molde sintético: era b16463ea (sprites.js em 91c48ab, antes da
    // parte 2a); desde a etapa 1b da direção de arte (2026-11-21) as cores saem da paleta-mestra (30adc27e); desde a etapa 0
    // da animação ambiente (2026-11-24) a sombra translúcida saiu (a opaca é outra imagem, em c.sombras: 801eda5); desde a
    // etapa 0.3 a pelagem e a crina têm 4 tons (sombreiaPelagem, moldes-test: c5f16e2e); desde a 0.2 a rampa oliva tem o
    // #313638 entre o contorno e o #4c3e24 (a sombra do castanho da Grama deixa de ser a cor do contorno), o resto igual
    // (2a826e10); desde a arte mais rica (2026-12-01) a pelagem tem os planos de luz e de sombra (sombreiaPelagem; o
    // moldes-test confere os planos nos 12 moldes)
    assert.strictEqual(fnvTexto(sig), 'e242ede4');
  });
});

// etapa 0 da animação ambiente (guia de integração, Regra 2): a sombra do molde é opaca, na rampa do chão, e vem antes
test('com moldes: sombra opaca na rampa do chão, antes do cavalo, por chão e vista; shadow:false tira', function () {
  comMoldes(function () {
    var c = ctxFalso(); SPR.drawHorse(c, 40, 30, CAVM);
    assert.ok(c.imgs.length >= 2 && c.imgs[0].args[0].sombra, 'a sombra é a 1ª imagem, antes do cavalo');
    assert.ok(!c.rects.some(function (r) { return /rgba/.test(r.cor) || r.a < 1; }), 'nada translúcido');
    var a = desenhaCav(CAVM), b = desenhaCav(com(CAVM, { chao: '#547e64' })), v = desenhaCav(com(CAVM, { vista: 'cima' }));
    assert.strictEqual(a.sombras.length, 1);
    assert.notStrictEqual(a.sombras[0].args[0], b.sombras[0].args[0], 'outro chão, outra sombra');
    assert.notStrictEqual(a.sombras[0].args[0], v.sombras[0].args[0], 'vista de cima, outra sombra');
    assert.strictEqual(desenhaCav(CAVM).sombras[0].args[0], a.sombras[0].args[0], 'em cache');
    assert.strictEqual(desenhaCav(com(CAVM, { shadow: false })).sombras.length, 0);
    var n = SPR._cacheMoldes(); desenhaCav(com(CAVM, { chao: '#0b8a8f' }));
    assert.strictEqual(SPR._cacheMoldes(), n, 'a sombra não ocupa o cache dos moldes recoloridos');
    // cores: a rampa do chão (terra: projetada #9e4539, contato #6e2727), opacas
    var cores = function (cav) { var k = {}; cav.sombras[0].args[0].getContext().rects.forEach(function (r) { k[r.cor] = 1; }); return Object.keys(k).sort().join(','); };
    assert.strictEqual(cores(desenhaCav(com(CAVM, { chao: '#cd683d' }))), '#6e2727,#9e4539');
    // chão pintado e variado (chaoEm): cada pixel da sombra é o chão sob ele, 1 degrau abaixo (contato, 2); a chave entra no cache
    var areia = function (x) { return x % 2 ? '#e6904e' : '#239063'; };
    var p1 = desenhaCav(com(CAVM, { vista: 'cima', chaoEm: areia, chaoChave: 'arena-a' })), sp = p1.sombras[0].args[0].getContext().rects;
    assert.ok(sp.length > 50, 'silhueta inteira');
    assert.ok(sp.every(function (r) { return ['#cd683d', '#165a4c', '#9e4539', '#313638'].indexOf(r.cor) >= 0; }), 'só degraus do chão sob cada pixel: ' + cores(p1));
    assert.ok(sp.some(function (r) { return r.cor === '#cd683d'; }) && sp.some(function (r) { return r.cor === '#165a4c'; }), 'as duas rampas');
    assert.notStrictEqual(desenhaCav(com(CAVM, { vista: 'cima', chaoEm: areia, chaoChave: 'arena-b' })).sombras[0].args[0], p1.sombras[0].args[0], 'outra cena, outra sombra');
    assert.strictEqual(desenhaCav(com(CAVM, { vista: 'cima', chaoEm: areia, chaoChave: 'arena-a' })).sombras[0].args[0], p1.sombras[0].args[0], 'mesma cena e posição: cache');
  });
});

test('com moldes: marcas e jóquei nas cores das camadas; a chave do cache leva marcas, semente, padrão e capacete', function () {
  comMoldes(function () {
    var q = SPR._quadroGalope('fogo', CAVM.frame), idx = SINT.idx.galope[q], n = SINT.w * SINT.h;
    var M1 = { cara: 'frente', patas: 4, corpo: 'pintado' };
    [['#2f6fd8', '#ff6b5e', 'listras'], ['#f2c230', '#2a2a2a', 'faixa']].forEach(function (cs) {
      var o = com(CAVM, { silks: cs[0] }), J1 = { padrao: cs[2], capacete: cs[1] };
      var base = desenhaCav(o).imgs[0].args[0].px, vis = desenhaCav(com(o, { marcas: M1, semente: 77, joquei: J1 })).imgs[0].args[0].px;
      var anc = SINT.ancora('galope', q);
      var cm = MK.camadaMarcas(idx, SINT.w, SINT.h, anc, M1, 77), cj = MK.camadaJoquei(idx, SINT.w, SINT.h, anc, cs[2]);
      var cores = { m1: {}, m2: {}, m3: {}, j1: {}, j2: {}, j3: {} }, conta = { m1: 0, m2: 0, m3: 0, j1: 0, j2: 0, j3: 0 }, i, nome;
      for (i = 0; i < n; i++) {
        nome = cm[i] ? 'm' + cm[i] : (cj[i] ? 'j' + cj[i] : null);
        if (!nome) { assert.strictEqual(hexPx(vis, i), hexPx(base, i), 'fora das camadas, a cor de hoje (pixel ' + i + ')'); continue; }
        assert.ok(!cm[i] || (idx[i] === 2 || idx[i] === 3), 'marca só na pelagem');
        cores[nome][hexPx(vis, i)] = true; conta[nome]++;
      }
      Object.keys(conta).forEach(function (k) {
        assert.ok(conta[k] > 0, 'o molde sintético tem pixels na camada ' + k);
        assert.strictEqual(Object.keys(cores[k]).length, 1, 'uma cor só na camada ' + k + ': ' + Object.keys(cores[k]));
      });
      function c1(k) { return Object.keys(cores[k])[0]; }
      assert.strictEqual(c1('m1'), SPR.naMestra(G.MARCAS.branco), 'branco das marcas (na paleta-mestra)');
      assert.ok(lumHex(c1('m2')) < lumHex(G.MARCAS.branco), 'branco sombreado mais escuro que o branco');
      var sombra = hexPx(base, Array.prototype.indexOf.call(idx, 3));
      assert.ok(lumHex(c1('m3')) < lumHex(sombra), 'pinta escura mais escura que a sombra da pelagem');
      // o tom 2 comparado com a seda como ela é pintada (na paleta-mestra, etapa 1b)
      if (lumHex(cs[0]) < 0.5) assert.ok(lumHex(c1('j1')) > lumHex(SPR.naMestra(cs[0])), 'seda escura: tom 2 mais claro');
      else assert.ok(lumHex(c1('j1')) < lumHex(SPR.naMestra(cs[0])), 'seda clara: tom 2 mais escuro');
      assert.strictEqual(c1('j2'), SPR.naMestra(cs[1]), 'capacete na cor escolhida (na paleta-mestra)');
      var capM = SPR.naMestra(cs[1]);
      assert.ok(lumHex(c1('j3')) < lumHex(capM) || cs[1] === '#2a2a2a' && lumHex(c1('j3')) <= lumHex(capM), 'manta: o capacete escurecido');
    });
    // chave do cache: as mesmas opções reaproveitam; marcas, semente, padrão e capacete fazem entradas novas
    SPR.limparCacheMoldes();
    var V = { marcas: M1, semente: 77, joquei: { padrao: 'listras', capacete: '#ff6b5e' } };
    function entradas(o) { desenhaCav(o); return SPR._cacheMoldes(); }
    var hoje = desenhaCav(CAVM).imgs[0].args[0];
    assert.strictEqual(SPR._cacheMoldes(), 1);
    assert.strictEqual(entradas(CAVM), 1, 'sem opções novas: a entrada de hoje');
    assert.strictEqual(entradas(com(CAVM, V)), 2);
    assert.strictEqual(entradas(com(CAVM, V, { raridade: 'lendario', rastro: true, reduzido: true, t: 3 })), 2, 'raridade não entra na recoloração');
    assert.strictEqual(entradas(com(CAVM, V, { semente: 78 })), 3, 'semente');
    assert.strictEqual(entradas(com(CAVM, V, { marcas: { cara: 'estrela', patas: 4, corpo: 'pintado' } })), 4, 'cara');
    assert.strictEqual(entradas(com(CAVM, V, { joquei: { padrao: 'xadrez', capacete: '#ff6b5e' } })), 5, 'padrão');
    assert.strictEqual(entradas(com(CAVM, V, { joquei: { padrao: 'listras', capacete: '#62b8ff' } })), 6, 'capacete');
    assert.strictEqual(desenhaCav(CAVM).imgs[0].args[0], hoje, 'o canvas de hoje continua no cache, com a mesma chave');
    // o retrato (sem sela) também recebe as marcas, presas ao centro da caixa
    var r0 = desenhaCav(com(CAVM, { retrato: true })).imgs[0].args[0].px, r1 = desenhaCav(com(CAVM, { retrato: true }, V)).imgs[0].args[0].px;
    assert.notStrictEqual(fnvBytes(r0), fnvBytes(r1), 'retrato com marcas');
  });
});

// Task 4 da 2a: a corrida monta cada cavalo uma vez na largada (spec §3), sem esperar o 1º ciclo do galope
test('prepararCavalo: recolore de uma vez o parado e todos os quadros do galope; depois, desenhar não recolore', function () {
  assert.strictEqual(SPR.prepararCavalo(com(CAVM, { marcas: { cara: 'listra', patas: 2, corpo: 'malhado' }, semente: 9 })), 0, 'sem moldes: nada a preparar');
  comMoldes(function () {
    var V = { marcas: { cara: 'listra', patas: 2, corpo: 'malhado' }, semente: 9, joquei: { padrao: 'xadrez', capacete: '#62b8ff' }, raridade: 'mitico', rastro: true };
    SPR.limparCacheMoldes();
    assert.strictEqual(SPR.prepararCavalo(com(CAVM, V)), 10, 'parado + 9 quadros do galope');
    assert.strictEqual(SPR._cacheMoldes(), 10);
    for (var f = 0; f < SPR.GALLOP_FRAMES; f += 0.125) { desenhaCav(com(CAVM, V, { frame: f })); desenhaCav(com(CAVM, V, { frame: f, idle: true })); }
    assert.strictEqual(SPR._cacheMoldes(), 10, 'galope e parado já estavam prontos');
    assert.strictEqual(SPR.prepararCavalo(com(CAVM, V)), 10);
    assert.strictEqual(SPR._cacheMoldes(), 10, 'preparar de novo não cria entradas');
    // os mesmos canvases que o drawHorse usa (a chave é a do desenho, com escala, tempo e raridade fora dela)
    var antes = desenhaCav(com(CAVM, V, { frame: 4.4, scale: 5, t: 9 })).imgs[0].args[0];
    assert.strictEqual(SPR._cacheMoldes(), 10);
    assert.strictEqual(desenhaCav(com(CAVM, V, { frame: 4.4 })).imgs[0].args[0], antes);
    // outro cavalo (outra semente) é outro conjunto de entradas; sem jóquei, só o retrato tem molde
    assert.strictEqual(SPR.prepararCavalo(com(CAVM, V, { semente: 10 })), 10);
    assert.strictEqual(SPR._cacheMoldes(), 20);
    assert.strictEqual(SPR.prepararCavalo(com(CAVM, V, { jockey: false })), 1, 'sem jóquei: o retrato (o galope é o desenho por código)');
    assert.strictEqual(SPR._cacheMoldes(), 21);
  });
});

test('com moldes: brilho da crina (papéis 4 e 5) em cache por quadro, faixa a cada 1,2 s, parada com reduzido', function () {
  comMoldes(function () {
    function rar(o) { var c = ctxAlfa(); SPR.drawRaridade(c, SPR.horseBox(50, 40, o), o); return c; }
    var o = com(CAVM, { raridade: 'magico', semente: 5 }), cor = G.RARITIES.magico.color;
    assert.strictEqual(assinatura(rar(com(o, { raridade: 'comum' }))), assinatura(ctxFalso()), 'Comum não desenha nada');
    // t = 0,2 s: a fatia está na crina do pescoço do molde sintético (colunas 20–23)
    var a = rar(com(o, { t: 0.2 }));
    assert.ok(a.imgs.length >= 1, 'a faixa passa pela crina');
    assert.strictEqual(a.rects.length, 0, 'Mágico: só o brilho, sem faíscas');
    var mk = a.imgs[0].args[0], q = SPR._quadroGalope('fogo', o.frame), idx = SINT.idx.galope[q], x0 = 99, y0 = 99, x1 = -1, y1 = -1, i;
    for (i = 0; i < idx.length; i++) if (idx[i] === 4 || idx[i] === 5) { var x = i % SINT.w, y = (i / SINT.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    assert.strictEqual(mk.width, x1 - x0 + 1, 'máscara recortada na crina (largura)');
    assert.strictEqual(mk.height, y1 - y0 + 1, 'máscara recortada na crina (altura)');
    for (var yy = 0; yy < mk.height; yy++) for (var xx = 0; xx < mk.width; xx++) {
      var v = idx[(y0 + yy) * SINT.w + x0 + xx], j = yy * mk.width + xx, crina = v === 4 || v === 5;
      assert.strictEqual(mk.px[j * 4 + 3] > 0, crina, 'máscara só nos papéis 4 e 5');
      if (crina) assert.strictEqual(hexPx(mk.px, j), corBrilhoRef(cor, CAVM.palette.mane, MK.BRILHO.magico).cor, 'na cor do brilho escolhida pela crina');
    }
    a.imgs.forEach(function (im) {
      var sx = im.args[1], sw = im.args[3];
      assert.strictEqual(im.args[0], mk, 'uma máscara por quadro');
      assert.ok(sx >= 0 && sw > 0 && sx + sw <= mk.width, 'fatia dentro da máscara');
    });
    assert.ok(Math.max.apply(null, a.alfas) === MK.BRILHO.magico && Math.min.apply(null, a.alfas) > 0, 'alfa BRILHO.magico: ' + a.alfas);
    assert.strictEqual(rar(com(o, { t: 0.2 })).imgs[0].args[0], mk, 'máscara no cache');
    assert.strictEqual(assinatura(rar(com(o, { t: 1.4 }))), assinatura(a), 'período de 1,2 s');
    assert.notStrictEqual(assinatura(rar(com(o, { t: 0.3 }))), assinatura(a), 'a faixa anda');
    var outro = rar(com(o, { frame: 3, t: 0.2 }));
    assert.notStrictEqual(SPR._quadroGalope('fogo', 3), q);
    assert.notStrictEqual(outro.imgs[0].args[0], mk, 'outro quadro, outra máscara');
    var r1 = rar(com(o, { reduzido: true, t: 0.1 })), r2 = rar(com(o, { reduzido: true, t: 0.95 }));
    assert.strictEqual(assinatura(r1), assinatura(r2), 'reduzido: faixa parada');
    assert.ok(r1.imgs.length >= 1, 'reduzido: o brilho parado continua na crina');
    assert.ok(r1.imgs.every(function (im) { return im.args[1] >= (mk.width >> 1) - 2; }), 'reduzido: na crina do pescoço (metade da cabeça), não na cauda');
    [['raro', 3], ['lendario', 5], ['mitico', 5]].forEach(function (p) {
      var c = rar(com(o, { raridade: p[0], t: 0.2 }));
      assert.strictEqual(Math.max.apply(null, c.alfas), MK.BRILHO[p[0]], p[0] + ': alfa do brilho');
      assert.strictEqual(cruzes(c, G.RARITIES[p[0]].color, SPR._layoutMolde('fogo', 'galope', 50, 40, 3).S).length, p[1], p[0] + ': faíscas');
    });
    // parado e retrato também brilham
    assert.ok(rar(com(o, { idle: true, t: 0.2 })).imgs.length >= 1, 'parado');
    assert.ok(rar(com(o, { idle: true, jockey: false, reduzido: true })).imgs.length >= 1, 'retrato');
  });
});

test('com moldes: o brilho do Mágico aparece na crina verde dos cavalos de Grama (contraste mínimo de 0,05)', function () {
  // limiar: diferença de luminância relativa entre a crina e a crina com o brilho no alfa de pico do Mágico. Medido nas
  // crinas de Grama do catálogo (Capim #5b7d2a, Mandacaru #3f6b2a): cor pura #4caf50 = 0,034 e 0,041 (falha);
  // clareada #8bc77f = 0,061 e 0,064 (passa). Desde a 2b a cor sai do contraste com a crina (corBrilho; teste abaixo),
  // e nessas duas crinas continua a clareada.
  var LIMIAR = 0.05;
  comMoldes(function () {
    // as crinas verdes de Grama (o caso do Mágico verde sobre crina verde): Capim e Mandacaru (o Jequitibá é Lendário)
    var gramas = G.STARTERS.concat(G.WILD_HORSES).filter(function (h) { return h.id === 'w-capim' || h.id === 'w-mandacaru'; });
    assert.strictEqual(gramas.length, 2, 'Capim e Mandacaru no catálogo');
    gramas.forEach(function (h) {
      var o = com(CAVM, { element: 'grama', palette: h.palette, raridade: 'magico', semente: 5, t: 0.2 });
      var c = ctxAlfa(); SPR.drawRaridade(c, SPR.horseBox(50, 40, o), o);
      assert.ok(c.imgs.length >= 1, h.name + ': brilho desenhado');
      var mk = c.imgs[0].args[0], i, j = -1;
      for (i = 0; i < mk.width * mk.height; i++) if (mk.px[i * 4 + 3] > 0) { j = i; break; }
      var corBrilho = hexPx(mk.px, j), pico = Math.max.apply(null, c.alfas);
      [h.palette.mane].forEach(function (crina) {
        var com = misturaHex(crina, corBrilho, pico), d = Math.abs(lumRel(com) - lumRel(crina));
        assert.ok(d >= LIMIAR, h.name + ': brilho do Mágico quase invisível na crina ' + crina + ' (cor ' + corBrilho + ', dif. de luminância ' + d.toFixed(3) + ' < ' + LIMIAR + ')');
      });
    });
  });
});

// Parte 2b (2026-11-13, decisão do Vinicius): a cor do brilho se ajusta ao contraste com a crina (sprites.js corBrilho).
// Medida no desenho: a cor da máscara que o drawRaridade usa, conferida contra a regra refeita aqui (corBrilhoRef).
test('com moldes: a cor do brilho fica na clareada onde ela já aparece e se ajusta à crina onde sumia (escurecida, ou mais forte se 35% não chega a 0,05); o rastro fica na clareada', function () {
  comMoldes(function () {
    function brilho(raridade, mane) {
      var o = com(CAVM, { palette: com(PAL.fogo, { mane: mane }), raridade: raridade, semente: 5, t: 0.2 });
      var c = ctxAlfa(); SPR.drawRaridade(c, SPR.horseBox(50, 40, o), o);
      assert.ok(c.imgs.length >= 1, raridade + ' na crina ' + mane + ': brilho desenhado');
      var mk = c.imgs[0].args[0], i;
      for (i = 0; i < mk.width * mk.height; i++) if (mk.px[i * 4 + 3] > 0) break;
      assert.ok(i < mk.width * mk.height, 'máscara com crina');
      return { mk: mk, cor: hexPx(mk.px, i), pico: Math.max.apply(null, c.alfas) };
    }
    function dif(crina, cor, a) { return Math.abs(lumRel(misturaHex(crina, cor, a)) - lumRel(crina)); }
    var mag = G.RARITIES.magico.color, mit = G.RARITIES.mitico.color;
    // Mágico na crina laranja do Tição: a clareada some (0,005), a escurecida aparece
    var ticao = brilho('magico', '#ff5a1f');
    assert.ok(dif('#ff5a1f', clareia(mag), 0.25) < 0.01, 'a clareada quase não muda a crina do Tição');
    assert.strictEqual(ticao.cor, escurece(mag, 0.35), 'Mágico no Tição: a escurecida de 35%');
    // Mágico na crina verde escura do Mandacaru: a clareada de 35% (o caso da 2a, igual a antes)
    assert.strictEqual(brilho('magico', '#3f6b2a').cor, clareia(mag), 'Mágico no Mandacaru: a clareada de 35%');
    // Mágico na crina quase branca do Lambari: a escurecida mudaria mais (0,259), mas a clareada já aparece (0,118) e fica
    assert.ok(dif('#e8f4fb', clareia(mag), 0.25) >= 0.05 && dif('#e8f4fb', escurece(mag, 0.35), 0.25) > dif('#e8f4fb', clareia(mag), 0.25), 'Lambari: as duas aparecem, a escurecida mais');
    assert.strictEqual(brilho('magico', '#e8f4fb').cor, clareia(mag), 'Mágico no Lambari: a clareada de 35% (reflexo claro)');
    // Mítico no Mandacaru: em 35% nenhuma das duas chega a 0,05; em 45% a clareada chega
    assert.ok(dif('#3f6b2a', clareia(mit), 0.45) < 0.05 && dif('#3f6b2a', escurece(mit, 0.35), 0.45) < 0.05, 'Mítico no Mandacaru: 35% não basta');
    var mand = brilho('mitico', '#3f6b2a');
    assert.strictEqual(mand.cor, clareia(mit, 0.45), 'Mítico no Mandacaru: a clareada de 45%');
    assert.ok(dif('#3f6b2a', mand.cor, mand.pico) >= 0.05, 'Mítico no Mandacaru: ≥ 0,05 no desenho');
    // as 60 combinações do catálogo (15 crinas × Mágico, Raro, Lendário, Mítico), no desenho: a cor é a da regra e a
    // do Sprites._corBrilho (que o moldes-test usa com os moldes reais), e o brilho muda a crina em ≥ 0,05. Onde a
    // clareada de 35% já muda ≥ 0,05 (46 combinações, as que passavam na 2a), a cor é ela; nas outras 14, não.
    var n = 0, claras = 0, escuras = 0;
    G.STARTERS.concat(G.WILD_HORSES).forEach(function (h) {
      ['magico', 'raro', 'lendario', 'mitico'].forEach(function (r) {
        var cor = G.RARITIES[r].color, b = brilho(r, h.palette.mane), ref = corBrilhoRef(cor, h.palette.mane, MK.BRILHO[r]);
        assert.strictEqual(b.pico, MK.BRILHO[r], r + ': alfa de pico');
        assert.strictEqual(b.cor, ref.cor, h.name + ' · ' + r + ': a cor da regra');
        assert.strictEqual(SPR._corBrilho(cor, h.palette.mane, MK.BRILHO[r]), b.cor, h.name + ' · ' + r + ': Sprites._corBrilho');
        assert.ok(dif(h.palette.mane, b.cor, b.pico) >= 0.05, h.name + ' · ' + r + ': ' + dif(h.palette.mane, b.cor, b.pico).toFixed(3) + ' < 0,05');
        if (dif(h.palette.mane, clareia(cor), b.pico) >= 0.05) { claras++; assert.strictEqual(b.cor, clareia(cor), h.name + ' · ' + r + ': a clareada já aparece, fica ela'); }
        else assert.notStrictEqual(b.cor, clareia(cor), h.name + ' · ' + r + ': a clareada some, troca');
        if ([0.35, 0.45, 0.55, 0.65].some(function (t) { return b.cor === escurece(cor, t); })) escuras++;
        n++;
      });
    });
    assert.strictEqual(n, 60);
    assert.strictEqual(claras, 46, 'combinações em que a clareada de 35% já aparecia (e fica)');
    assert.strictEqual(escuras, 13, 'combinações com a escurecida (das 14 em que a clareada sumia; a outra é a clareada de 45%)');
    // cache das máscaras (chave molde|estado|quadro|cor): duas crinas com a mesma cor de brilho dividem a máscara
    var brasa = brilho('magico', '#ffb02e');
    assert.strictEqual(brasa.cor, ticao.cor, 'Brasa e Tição: a mesma escurecida');
    assert.strictEqual(brasa.mk, ticao.mk, 'mesma cor: a mesma máscara do cache');
    assert.notStrictEqual(brilho('magico', '#3f6b2a').mk, ticao.mk, 'outra cor: outra máscara');
    // o rastro do Mítico continua na clareada de 35%, qualquer que seja a crina
    ['#3f6b2a', '#f2f6fa', '#ff5a1f'].forEach(function (mane) {
      var o = com(CAVM, NOVAS, { palette: com(PAL.fogo, { mane: mane }), raridade: 'mitico' });
      var sem = desenhaCav(o, 50, 40), comR = desenhaCav(com(o, { rastro: true }), 50, 40);
      var antes = sem.rects.map(function (r) { return JSON.stringify(r); });
      var novos = comR.rects.filter(function (r) { var j = antes.indexOf(JSON.stringify(r)); if (j < 0) return true; antes.splice(j, 1); return false; });
      assert.ok(novos.length >= 3, 'rastro desenhado');
      novos.forEach(function (r) { assert.strictEqual(r.cor, clareia(mit), 'rastro na clareada (crina ' + mane + ')'); });
    });
  });
});

test('com moldes: rastro atrás da traseira do molde; a silhueta da skill não leva a raridade', function () {
  comMoldes(function () {
    var o = com(CAVM, NOVAS, { raridade: 'mitico' }), L = SPR._layoutMolde('fogo', 'galope', 50, 40, 3);
    var sem = desenhaCav(o, 50, 40), comR = desenhaCav(com(o, { rastro: true }), 50, 40);
    var antes = sem.rects.map(function (r) { return JSON.stringify(r); });
    var novos = comR.rects.filter(function (r) { var j = antes.indexOf(JSON.stringify(r)); if (j < 0) return true; antes.splice(j, 1); return false; });
    var rx = [], ry = [];
    for (var q = 0; q < 9; q++) { rx.push(SINT.ancora('galope', q).rear[0]); ry.push(SINT.ancora('galope', q).rear[1]); }
    var tx = L.ox + rx.sort(function (a, b) { return a - b; })[4] * L.S, ty = L.oy + ry.sort(function (a, b) { return a - b; })[4] * L.S;
    assert.ok(novos.length >= 3, 'rastro com molde');
    novos.forEach(function (r) {
      assert.ok(r.x + r.w <= tx, 'atrás da traseira: ' + JSON.stringify(r) + ' traseira ' + tx);
      assert.ok(Math.abs(r.y - ty) <= 3 * L.S, 'perto da linha da traseira');
    });
    assert.strictEqual(assinatura(desenhaCav(com(o, { rastro: true, idle: true }), 50, 40)), assinatura(desenhaCav(com(o, { idle: true }), 50, 40)), 'parado: sem rastro');
    // silhueta (contorno da skill): o mesmo desenho, sem faíscas, brilho nem rastro
    SPR.limparCacheMoldes();
    var c = ctxFalso();
    SPR.drawHorseSilhouette(c, 50, 40, com(o, { rastro: true }), '#ff00ff', 1);
    var sil = c.imgs[0].args[0].getContext('2d');
    assert.ok(sil.rects.every(function (r) { return r.cor === '#ff00ff'; }), 'só o tingido da silhueta: ' + JSON.stringify(sil.rects.map(function (r) { return r.cor; })));
    assert.strictEqual(sil.imgs.length, 1, 'só o cavalo no canvas da silhueta');
  });
});

section('Portes: o molde pelo porte e pelo elemento');
// console.warn trocado durante fn: devolve os avisos (e a saída dos testes fica limpa)
function avisos(fn) {
  var antes = console.warn, lista = [];
  console.warn = function () { lista.push(Array.prototype.join.call(arguments, ' ')); };
  try { fn(); } finally { console.warn = antes; }
  return lista;
}
// os pixels de cada imagem que o desenho passou ao drawImage (o molde recolorido)
function pixels(c) { return c.imgs.map(function (im) { return im.args[0] && im.args[0].px ? fnvBytes(im.args[0].px) : '-'; }).join(','); }
var LIXO_PORTE = ['Robusto', 'grande', '', 7, null, true, {}, [], '__proto__', 'constructor', 'toString'];
var ELS_PORTE = [['fogo', PAL.fogo], ['agua', PAL.agua], ['grama', PAL.grama], ['neutro', PAL.neutro]];

test('portes: conjunto completo', function () {
  comMoldes(function () {
    assert.strictEqual(SPR.moldesConjunto, 'portes');
    var casos = [CAVM, com(CAVM, { idle: true }), com(CAVM, { idle: true, jockey: false }), com(CAVM, { frame: 4.4, element: 'agua', palette: PAL.agua }),
      com(CAVM, { retrato: true, element: 'neutro', palette: PAL.neutro, quadro: { topo: 0, base: 90 } })];
    casos.forEach(function (o, i) {
      var pad = desenhaCav(com(o, { porte: 'padrao' }));
      assert.strictEqual(assinatura(desenhaCav(o)), assinatura(pad), 'sem porte: o padrão (caso ' + i + ')');
      ['esguio', 'robusto'].forEach(function (p) {
        assert.notStrictEqual(pixels(desenhaCav(com(o, { porte: p }))), pixels(pad), p + ' desenha o seu molde (caso ' + i + ')');
      });
      LIXO_PORTE.forEach(function (p) {
        assert.strictEqual(assinatura(desenhaCav(com(o, { porte: p }))), assinatura(pad), 'porte inválido ' + JSON.stringify(p) + ': o padrão (caso ' + i + ')');
      });
    });
    // caixa e âncoras pelo molde do porte: o robusto (cauda mais comprida) é mais largo e tem a traseira mais atrás
    var bp = SPR.horseBox(50, 40, CAVM), br = SPR.horseBox(50, 40, com(CAVM, { porte: 'robusto' }));
    assert.ok(br.w > bp.w, 'robusto mais largo: ' + br.w + ' contra ' + bp.w);
    assert.deepStrictEqual(SPR.horseBox(50, 40, com(CAVM, { porte: 'Robusto' })), bp, 'porte inválido: a caixa do padrão');
    var ap = SPR.anchorsFor('fogo', 3, 'galope'), ar = SPR.anchorsFor('fogo', 3, 'galope', 'robusto');
    assert.ok(ar.rear[0] < ap.rear[0], 'traseira do robusto mais atrás: ' + ar.rear + ' contra ' + ap.rear);
    assert.deepStrictEqual(ar.nose, ap.nose, 'o focinho continua no NOSE');
    assert.deepStrictEqual(SPR.anchorsFor('fogo', 3, 'galope', 'padrao'), ap);
    assert.deepStrictEqual(SPR.anchorsFor('fogo', 3, 'galope', '__proto__'), ap, 'porte inválido: as âncoras do padrão');
  }, SINT.tabelaDe(SINT.PORTES));
  // cada combinação tem o seu molde: com 'robusto-ondas' trocado pelo molde do esguio, a Água robusta desenha o esguio
  comMoldes(function () {
    var agua = com(CAVM, { element: 'agua', palette: PAL.agua });
    assert.strictEqual(assinatura(desenhaCav(com(agua, { porte: 'robusto' }))), assinatura(desenhaCav(com(agua, { porte: 'esguio' }))), 'Água robusta: o molde de robusto-ondas');
    assert.notStrictEqual(pixels(desenhaCav(com(CAVM, { porte: 'robusto' }))), pixels(desenhaCav(com(CAVM, { porte: 'esguio' }))), 'Fogo robusto: o molde de robusto-chamas');
  }, SINT.tabelaDe(SINT.PORTES, function (ch) { return ch === 'robusto-ondas' ? 'esguio' : null; }));
});

test('portes: escala do padrão', function () {
  // a escala de k = 1…8 (única para os 3 portes) e as âncoras na proporção ideal 40 / Lref (anchorsFor sem escala)
  function escalas(tabela) {
    return comMoldes(function () {
      var out = [];
      for (var k = 1; k <= 8; k++) {
        var S = SPR._layoutMolde('fogo', 'galope', 0, 0, k).S;
        ['esguio', 'robusto'].forEach(function (p) {
          assert.strictEqual(SPR._layoutMolde('grama', 'parado', 0, 0, k, null, p).S, S, 'escala única: ' + p + ' em k = ' + k);
        });
        out.push(S);
      }
      return out.join(',') + ' ' + JSON.stringify(SPR.anchorsFor('fogo', 0, 'galope'));
    }, tabela);
  }
  assert.ok(SINT.porte.robusto.J.larguraUtil > SINT.porte.padrao.J.larguraUtil, 'o robusto sintético é mais largo');
  var portes = escalas(SINT.tabelaDe(SINT.PORTES));
  // os cavalos do padrão ficam do tamanho de antes da 2b: a escala é a dos moldes do padrão sozinhos (o molde sintético
  // de sempre, o mesmo da assinatura 30adc27e)
  assert.strictEqual(portes, escalas(SINT.tabelaDe(SINT.PORTES, function () { return 'padrao'; })), 'a mesma escala só com os moldes do padrão');
  // o teste distingue: se os moldes do padrão fossem os mais largos, a escala mudaria
  assert.notStrictEqual(portes, escalas(SINT.tabelaDe(SINT.PORTES, function (ch) { return ch.indexOf('padrao-') === 0 ? 'robusto' : null; })));
});

// carrega a tabela com as Image e document falsas e confere que os moldes NÃO ligaram: desenho por código (a caixa,
// as âncoras e o prepararCavalo de sem moldes); devolve os avisos do console
function semMoldesCom(tabela, rotulo) {
  return avisos(function () {
    comImagens(function () {
      var pronto = false;
      SPR.loadMolds(tabela, function () { pronto = true; });
      assert.ok(!pronto && SPR.moldsReady === false && SPR.moldesConjunto === null, rotulo + ': sem moldes');
      assert.strictEqual(SPR.horseBox(0, 0, CAVM).w, SPR.HORSE_W * CAVM.scale, rotulo + ': a caixa do desenho por código');
      assert.strictEqual(SPR.anchorsFor('fogo', 3, 'galope', 'robusto'), SPR.ANCHORS, rotulo + ': as âncoras do código');
      assert.strictEqual(SPR.prepararCavalo(com(CAVM, { porte: 'robusto' })), 0, rotulo + ': nada a preparar');
    });
  });
}

// Sem o caminho 'legado' (saiu na T7 da 2b): faltou uma das 12 chaves, o jogo fica sem moldes, com ou sem os 4 nomes
// antigos na tabela, e com um aviso só, que diz quantas há e qual falta.
// lote 96 (2026-12-06): a carga exige só os 3 lisos; um estilo sem molde usa o liso do porte
test('portes: faltando um liso ⇒ sem moldes, com ou sem os nomes antigos', function () {
  SINT.PORTES.filter(function (ch) { return /-lisa$/.test(ch); }).forEach(function (falta) {
    var onze = SINT.PORTES.filter(function (ch) { return ch !== falta; });
    [['11 novas + as 4 antigas', onze.concat(SINT.LEGADO)], ['11 novas', onze]].forEach(function (caso) {
      var rotulo = 'sem ' + falta + ' (' + caso[0] + ')', av = semMoldesCom(SINT.tabelaDe(caso[1]), rotulo);
      assert.strictEqual(av.length, 1, rotulo + ': um aviso só (' + av.join(' / ') + ')');
      assert.ok(/incompleto/.test(av[0]) && av[0].indexOf(falta) >= 0 && /desenho por código/.test(av[0]), av[0]);
      assert.ok(!/antigos/.test(av[0]), rotulo + ': nada de voltar aos moldes antigos (' + av[0] + ')');
    });
  });
});

test('portes: só os 4 moldes antigos ⇒ sem moldes (o caminho legado saiu)', function () {
  var av = semMoldesCom(SINT.tabelaDe(SINT.LEGADO), 'só os 4 antigos');
  assert.strictEqual(av.length, 1, av.join(' / '));
  assert.ok(/faltam os lisos esguio-lisa, padrao-lisa, robusto-lisa/.test(av[0]) && /incompleto/.test(av[0]), av[0]);
  // e o desenho é o do código, igual ao de sem tabela nenhuma
  comCanvas(function () {
    var sem = assinatura(desenhaCav(CAVM, 17, 23));
    avisos(function () { comImagens(function () {
      SPR.loadMolds(SINT.tabelaDe(SINT.LEGADO));
      assert.strictEqual(assinatura(desenhaCav(CAVM, 17, 23)), sem, 'o desenho por código');
    }); });
  });
});

test('portes: sem moldes', function () {
  assert.strictEqual(SPR.moldsReady, false);
  assert.strictEqual(SPR.moldesConjunto, null);
  comCanvas(function () {
    CAV.forEach(function (o, i) {
      var b = desenhaCav(o, 17, 23), n = SPR.cacheStats().baseCount;
      ['esguio', 'padrao', 'robusto', 'Robusto', null, {}].forEach(function (p) {
        var c = desenhaCav(com(o, { porte: p }), 17, 23);
        assert.strictEqual(assinatura(c), assinatura(b), 'caso ' + i + ', porte ' + JSON.stringify(p));
        assert.strictEqual(Buffer.compare(Buffer.from(c.imgs[0].args[0].px), Buffer.from(b.imgs[0].args[0].px)), 0, 'byte a byte');
        assert.deepStrictEqual(SPR.horseBox(17, 23, com(o, { porte: p })), SPR.horseBox(17, 23, o));
      });
      assert.strictEqual(SPR.cacheStats().baseCount, n, 'o porte não cria entradas no cache do desenho por código');
    });
  });
  assert.strictEqual(SPR.anchorsFor('fogo', 3, 'galope', 'robusto'), SPR.ANCHORS);
  assert.strictEqual(SPR.prepararCavalo(com(CAVM, { porte: 'robusto' })), 0);
});

test('portes: cache', function () {
  comMoldes(function () {
    SPR.limparCacheMoldes();
    function n(o) { desenhaCav(o); return SPR._cacheMoldes(); }
    assert.strictEqual(n(CAVM), 1);
    assert.strictEqual(n(com(CAVM, { porte: 'padrao' })), 1, 'sem porte = padrão: a mesma entrada');
    assert.strictEqual(n(com(CAVM, { porte: 'robusto' })), 2, 'robusto: outra entrada');
    assert.strictEqual(n(com(CAVM, { porte: 'esguio' })), 3, 'esguio: outra entrada');
    assert.strictEqual(n(com(CAVM, { porte: 'Robusto' })), 3, 'porte inválido: a entrada do padrão');
    assert.notStrictEqual(desenhaCav(com(CAVM, { porte: 'robusto' })).imgs[0].args[0], desenhaCav(CAVM).imgs[0].args[0]);
    // prepararCavalo monta os quadros do molde do porte (o do galope de CAVM já estava no cache)
    assert.strictEqual(SPR.prepararCavalo(com(CAVM, { porte: 'robusto' })), 10);
    assert.strictEqual(SPR._cacheMoldes(), 12, 'robusto: parado + os 8 quadros do galope que faltavam');
    for (var f = 0; f < SPR.GALLOP_FRAMES; f += 0.25) { desenhaCav(com(CAVM, { porte: 'robusto', frame: f })); desenhaCav(com(CAVM, { porte: 'robusto', frame: f, idle: true })); }
    assert.strictEqual(SPR._cacheMoldes(), 12, 'o robusto já estava pronto');
    // brilho da crina: uma máscara por molde
    function mascara(o) { var c = ctxAlfa(); SPR.drawRaridade(c, SPR.horseBox(50, 40, o), o); assert.ok(c.imgs.length >= 1, 'brilho desenhado'); return c.imgs[0].args[0]; }
    var mg = com(CAVM, { raridade: 'magico', semente: 5, t: 0.2 }), mp = mascara(mg), mr = mascara(com(mg, { porte: 'robusto' }));
    assert.notStrictEqual(mr, mp, 'robusto: outra máscara');
    assert.strictEqual(mascara(com(mg, { porte: 'robusto' })), mr, 'a do robusto fica no cache');
    assert.strictEqual(mascara(com(mg, { porte: 'Robusto' })), mp, 'porte inválido: a do padrão');
    // silhueta do contorno da skill: uma por molde
    var s0 = SPR._cacheSilhuetas().n;
    SPR.drawHorseSilhouette(ctxFalso(), 50, 40, CAVM, '#ff00ff', 1);
    SPR.drawHorseSilhouette(ctxFalso(), 50, 40, com(CAVM, { porte: 'robusto' }), '#ff00ff', 1);
    SPR.drawHorseSilhouette(ctxFalso(), 50, 40, com(CAVM, { porte: 'lixo' }), '#ff00ff', 1);
    assert.strictEqual(SPR._cacheSilhuetas().n, s0 + 2, 'padrão e robusto: duas silhuetas; porte inválido: a do padrão');
  }, SINT.tabelaDe(SINT.PORTES));
});

section('câmera da corrida (ajustes 1: centrada no jogador, afasta até o limite)');
// a tela de arte tem Wa px; o corpo do jogador fica no meio (focinho a CAMERA.nariz px à direita do meio); px de arte de
// um metro = ppm. Rival à frente: o focinho até Wa − CAMERA.frente; atrás: a cauda (CAMERA.cauda px atrás do focinho) a
// partir de CAMERA.borda px da esquerda.
var CAM = FX.CAMERA;
function telaX(m, p, ppm, Wa) { return (m - FX.camEsquerda(p, ppm, Wa)) * ppm; }
function cabe(m, p, ppm, Wa) {
  var x = telaX(m, p, ppm, Wa);
  return x <= Wa - CAM.frente + 1e-6 && x - CAM.cauda >= CAM.borda - 1e-6;
}
test('constantes: perto 12 px/m (o chão de sempre), limite em metros e piso abaixo do que o limite pede', function () {
  assert.strictEqual(CAM.max, 12);
  assert.ok(CAM.limite >= 25 && CAM.limite <= 40, 'limite ' + CAM.limite);
  [224, 240, 270, 288].forEach(function (Wa) { assert.ok(FX.camZoomAlvo([0, CAM.limite], 0, Wa) > CAM.piso, Wa); });
});
test('o jogador fica centrado: o meio do corpo no meio da tela, em qualquer escala', function () {
  [224, 240, 270, 288, 640].forEach(function (Wa) {
    [12, 8, 5, 3].forEach(function (ppm) {
      var x = telaX(500, 500, ppm, Wa);
      assert.ok(Math.abs(x - CAM.nariz - Wa / 2) < 1e-9, Wa + ' ' + ppm + ': focinho em ' + x);
    });
  });
});
test('grupo junto: perto (12 px/m); sozinho também', function () {
  assert.strictEqual(FX.camZoomAlvo([300, 301, 299.5], 0, 240), 12);
  assert.strictEqual(FX.camZoomAlvo([300], 0, 240), 12);
});
test('rival à frente ou atrás: afasta só o necessário para ele caber, e mais longe afasta mais', function () {
  [224, 240, 270, 288].forEach(function (Wa) {
    var ant = 99;
    for (var d = 4; d <= CAM.limite; d += 2) {
      var aF = FX.camZoomAlvo([500, 500 + d], 0, Wa), aT = FX.camZoomAlvo([500, 500 - d], 0, Wa);
      assert.ok(cabe(500 + d, 500, aF, Wa) && cabe(500 - d, 500, aT, Wa), Wa + ' d=' + d + ': ' + aF + ' / ' + aT);
      assert.ok(aF <= ant + 1e-9, 'monótono'); ant = aF;
      // justo: com 5% a mais de px/m ele já não caberia (ou está no teto de 12)
      assert.ok(aF === CAM.max || !cabe(500 + d, 500, aF * 1.05, Wa), Wa + ' d=' + d + ' folgado à frente');
      assert.ok(aT === CAM.max || !cabe(500 - d, 500, aT * 1.05, Wa), Wa + ' d=' + d + ' folgado atrás');
    }
  });
});
test('quem passou do limite não força mais zoom (fica pela seta da borda)', function () {
  assert.strictEqual(FX.camZoomAlvo([500, 500 + CAM.limite + 0.5], 0, 240), 12);
  assert.strictEqual(FX.camZoomAlvo([500, 500 - CAM.limite - 3, 503], 0, 240), FX.camZoomAlvo([500, 503], 0, 240));
});
test('corrida real (8 raias): em todo quadro, os rivais até o limite cabem na tela e o zoom fica entre o piso e 12', function () {
  var fr = C1.sim.frames;
  [224, 240, 270, 288, 640].forEach(function (Wa) {
    for (var me = 0; me < 8; me += 3) {
      for (var i = 0; i < fr.length; i += 5) {
        var pos = fr[i].pos, p = pos[me], z = FX.camZoomAlvo(pos, me, Wa);
        assert.ok(z >= CAM.piso && z <= CAM.max, 'zoom ' + z);
        for (var j = 0; j < pos.length; j++) if (Math.abs(pos[j] - p) <= CAM.limite) assert.ok(cabe(pos[j], p, z, Wa), Wa + ' q' + i + ' raia ' + j + ' fora (' + (pos[j] - p).toFixed(1) + ' m, ' + z.toFixed(2) + ' px/m)');
      }
    }
  });
});
test('suavização: anda para o alvo sem passar dele; afastar é mais rápido que aproximar; dt 0 não mexe', function () {
  assert.strictEqual(FX.camSuaviza(12, 4, 0), 12);
  var f = FX.camSuaviza(12, 4, 1 / 60), a = FX.camSuaviza(4, 12, 1 / 60);
  assert.ok(f < 12 && f > 4 && a > 4 && a < 12);
  assert.ok(Math.log(12 / f) > Math.log(a / 4), 'afasta mais rápido: ' + f + ' / ' + a);
  assert.ok(Math.abs(FX.camSuaviza(12, 4, 10) - 4) < 0.01 && Math.abs(FX.camSuaviza(4, 12, 10) - 12) < 0.01);
});
test('suavização chega ao alvo em tempo finito (sem ficar 2 px aquém para sempre): 12 -> 4 e 4 -> 12 em até 2,5 s', function () {
  [[12, 4], [4, 12], [12, 2.8], [6, 5.5]].forEach(function (c) {
    var z = c[0], t = 0;
    while (z !== c[1] && t < 5) { z = FX.camSuaviza(z, c[1], 1 / 60); t += 1 / 60; }
    assert.ok(z === c[1] && t <= 2.5, c.join('->') + ': ' + z + ' em ' + t.toFixed(2) + ' s');
  });
});
test('a caixa do cavalo (molde robusto: 62 px do rabo ao focinho, 2 px à frente dele) cabe nas margens da câmera', function () {
  assert.ok(CAM.cauda >= 62 && CAM.frente >= 3, 'cauda ' + CAM.cauda + ', frente ' + CAM.frente);
});
test('sem saltos: na corrida real a 60 quadros/s a escala muda no máximo 8% de um quadro para o outro', function () {
  var fr = C1.sim.frames, dtSim = C1.sim.dt;
  for (var me = 0; me < 8; me++) {
    var z = FX.camZoomAlvo(fr[0].pos, me, 240), pior = 0;
    for (var t = 0; t < C1.sim.finishTimes[me]; t += 1 / 60) {
      var k = Math.min(fr.length - 1, Math.round(t / dtSim));
      var n = FX.camSuaviza(z, FX.camZoomAlvo(fr[k].pos, me, 240), 1 / 60);
      pior = Math.max(pior, Math.abs(Math.log(n / z))); z = n;
    }
    assert.ok(pior <= Math.log(1.08), 'raia ' + me + ': ' + Math.exp(pior).toFixed(3));
  }
});

// ---------------------------------------------------------------- luz.js (guia de integração, Regras 2, 4 e 14)
section('luz: rampas da Resurrect 64, degraus e sombra no chão');
var LUZ = (function () { try { return require('../src/luz.js'); } catch (e) { return null; } })();
var R64 = ('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 ' +
  'e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 ' +
  '91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff ' +
  '45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0').split(' ').map(function (h) { return '#' + h; });
test('o módulo luz.js existe', function () { assert.ok(LUZ, 'prototype/src/luz.js'); });
test('toda cor das rampas é da Resurrect 64, e toda cor da Resurrect 64 está numa rampa', function () {
  var usadas = {};
  Object.keys(LUZ.RAMPAS).forEach(function (n) { LUZ.RAMPAS[n].forEach(function (h) { assert.ok(R64.indexOf(h) >= 0, n + ': ' + h + ' fora da paleta'); usadas[h] = 1; }); });
  R64.forEach(function (h) { assert.ok(usadas[h], h + ' sem rampa'); });
});
test('cada rampa vai do escuro para o claro (valor crescente)', function () {
  Object.keys(LUZ.RAMPAS).forEach(function (n) {
    var r = LUZ.RAMPAS[n];
    for (var i = 1; i < r.length; i++) assert.ok(LUZ.valor(r[i]) > LUZ.valor(r[i - 1]), n + ': ' + r[i - 1] + ' → ' + r[i]);
  });
});
test('degrau desce e sobe dentro da rampa da cor e para nas pontas', function () {
  assert.strictEqual(LUZ.degrau('#cd683d', -1), '#9e4539', 'pista do Litoral: 1 abaixo');
  assert.strictEqual(LUZ.degrau('#cd683d', -2), '#6e2727', 'pista do Litoral: 2 abaixo');
  assert.strictEqual(LUZ.degrau('#547e64', -1), '#374e4a', 'grama');
  assert.strictEqual(LUZ.degrau('#ab947a', -1), '#966c6c', 'terra clara');
  assert.strictEqual(LUZ.degrau('#0b8a8f', -1), '#0b5e65', 'água');
  assert.strictEqual(LUZ.degrau('#2e222f', -3), '#2e222f', 'na ponta escura fica');
  assert.strictEqual(LUZ.degrau('#ffffff', 2), '#ffffff', 'na ponta clara fica');
  assert.strictEqual(LUZ.degrau('#e6904e', 1), '#fbb954', 'sobe');
});
test('toda cor tem uma rampa principal, e o degrau 0 é a própria cor', function () {
  R64.forEach(function (h) { assert.ok(LUZ.rampaDe(h), h); assert.strictEqual(LUZ.degrau(h, 0), h); });
});
test('sombraDoChao: degrau 1 abaixo (projetada) e 2 abaixo (contato), sempre na paleta e mais escuras', function () {
  R64.forEach(function (h) {
    var s = LUZ.sombraDoChao(h);
    assert.ok(R64.indexOf(s.projetada) >= 0 && R64.indexOf(s.contato) >= 0, h);
    if (h !== '#2e222f' && h !== '#313638' && h !== '#45293f' && h !== '#323353') assert.ok(LUZ.valor(s.projetada) < LUZ.valor(h), h + ' → ' + s.projetada);
    assert.ok(LUZ.valor(s.contato) <= LUZ.valor(s.projetada), h + ': contato mais escuro que a projetada');
  });
});
test('as cores fixas do molde estão na paleta (contorno, pele e sela; sem #1a1405)', function () {
  var F = SPR.MOLDE_CORES_FIXAS;
  assert.ok(F, 'Sprites.MOLDE_CORES_FIXAS exportado');
  ['contorno', 'pele', 'sela'].forEach(function (k) { assert.ok(R64.indexOf(F[k]) >= 0, k + ': ' + F[k]); });
});

section('luz: LUT de clima e de cena por degrau de rampa (guia de integração, Regra 8)');
var CONDS = Object.keys(LUZ.CONDICOES);
test('toda condição: as 64 cores vão para cores da Resurrect 64 (b)', function () {
  CONDS.forEach(function (c) {
    var t = LUZ.lutCondicao(c);
    R64.forEach(function (h) { assert.ok(R64.indexOf(t[h]) >= 0, c + ': ' + h + ' → ' + t[h]); });
    Object.keys(LUZ.CONDICAO_FIGURA).forEach(function (k) { var f = LUZ.lutFigura(k); R64.forEach(function (h) { assert.ok(R64.indexOf(f[h]) >= 0, 'figura ' + k + ': ' + h); }); });
  });
  assert.deepStrictEqual(Object.keys(LUZ.lutCondicao('sol')).filter(function (h) { return LUZ.lutCondicao('sol')[h] !== h; }), [], 'sol: a identidade');
});
test('a LUT por rampa funde menos tons que a mistura antiga (nublado ≤ 5, névoa ≤ 14 dentro das rampas)', function () {
  function fundidos(c) { var t = LUZ.lutCondicao(c), f = 0; Object.keys(LUZ.RAMPAS).forEach(function (n) { var r = LUZ.RAMPAS[n], u = {}; r.forEach(function (h) { u[t[h]] = 1; }); f += r.length - Object.keys(u).length; }); return f; }
  assert.ok(fundidos('nublado') <= 5, 'nublado ' + fundidos('nublado'));
  assert.ok(fundidos('nevoa') <= 14, 'névoa ' + fundidos('nevoa'));
  assert.ok(fundidos('chuva') <= 18, 'chuva ' + fundidos('chuva'));
});
test('o cavalo escurece junto com o fundo: no nublado e na chuva, nenhuma cor da figura clareia e a média desce como a do fundo (a)', function () {
  ['nublado', 'chuva'].forEach(function (c) {
    var f = LUZ.lutFigura(c), b = LUZ.lutCondicao(c), sf = 0, sb = 0, s0 = 0;
    R64.forEach(function (h) {
      assert.ok(LUZ.valor(f[h]) <= LUZ.valor(h) + 1e-9, c + ': ' + h + ' clareou na figura');
      sf += LUZ.valor(f[h]); sb += LUZ.valor(b[h]); s0 += LUZ.valor(h);
    });
    assert.ok(sf < s0 && sb < s0, c + ': figura e fundo escurecem');
    assert.ok(sb <= sf, c + ': o fundo escurece pelo menos tanto quanto a figura (ela fica à frente)');
  });
});
test('mesmos tons por material em toda condição: os 4 tons de pelagem e crina das paletas só se fundem na ponta escura (c)', function () {
  Object.keys(SPR.PALETTES).forEach(function (nome) {
    var pal = SPR.PALETTES[nome];
    [pal.coat, pal.mane].forEach(function (base) {
      var b = SPR.naMestra(base).toLowerCase(), tons = [LUZ.degrau(b, 1), b, LUZ.degrau(b, -1), LUZ.degrau(b, -2)];
      var n0 = tons.filter(function (x, i, a) { return a.indexOf(x) === i; }).length;
      Object.keys(LUZ.CONDICAO_FIGURA).concat(['cena|fornalha', 'cena|estabulo', 'cena|remanso']).forEach(function (c) {
        var t = c.indexOf('cena|') === 0 ? LUZ.lutCondicao(c.slice(5)) : LUZ.lutFigura(c), dep = tons.map(function (x) { return t[x]; });
        var n1 = dep.filter(function (x, i, a) { return a.indexOf(x) === i; }).length;
        if (n1 < n0) assert.ok(dep.indexOf('#2e222f') >= 0, nome + ' ' + b + ' em ' + c + ': ' + tons + ' → ' + dep + ' perdeu tom longe da ponta escura');
      });
    });
  });
});
test('tinta de cena só nas sombras (terço escuro de cada rampa) e contraluz só com fonte emissiva', function () {
  ['fornalha', 'estabulo', 'remanso'].forEach(function (c) {
    var t = LUZ.lutCondicao(c);
    Object.keys(LUZ.RAMPAS).forEach(function (n) {
      var r = LUZ.RAMPAS[n];
      r.forEach(function (h, i) { if (i / (r.length - 1) > 0.34 && LUZ.rampaDe(h) === n) assert.strictEqual(t[h], h, c + ': ' + h + ' (luz) mudou'); });
    });
  });
  assert.deepStrictEqual(Object.keys(LUZ.CONTRALUZ).sort(), ['estabulo', 'fornalha']);
});
test('contraluz no molde: só nos pixels do tom de luz (16, 18) com o vazio do lado da fonte', function () {
  comMoldes(function () {
    var base = desenhaCav(com(CAVM, { idle: true, jockey: false, cena: 'estabulo', contraluz: false })).imgs[0].args[0].px;
    var com1 = desenhaCav(com(CAVM, { idle: true, jockey: false, cena: 'estabulo' })).imgs[0].args[0].px;
    var dif = 0, cor = LUZ.CONTRALUZ.estabulo.cor;
    for (var i = 0; i < base.length / 4; i++) if (hexPx(base, i) !== hexPx(com1, i)) { dif++; assert.strictEqual(hexPx(com1, i), cor, 'pixel ' + i); }
    assert.ok(dif > 0, 'o contraluz aparece');
  });
});
test('figura na cena: a chave do cache leva a cena e o clima; sol e névoa (figura) ficam na chave de antes', function () {
  comMoldes(function () {
    SPR.limparCacheMoldes();
    function n(o) { desenhaCav(o); return SPR._cacheMoldes(); }
    assert.strictEqual(n(CAVM), 1);
    assert.strictEqual(n(com(CAVM, { clima: 'sol' })), 1, 'sol');
    assert.strictEqual(n(com(CAVM, { clima: 'nevoa' })), 1, 'névoa: a figura não muda');
    assert.strictEqual(n(com(CAVM, { clima: 'nublado' })), 2);
    assert.strictEqual(n(com(CAVM, { clima: 'chuva' })), 3);
    assert.strictEqual(n(com(CAVM, { cena: 'fornalha' })), 4);
    assert.strictEqual(n(com(CAVM, { cena: 'naoexiste' })), 4, 'cena desconhecida: a de antes');
  });
});

section('contato com o chão (Regras 7 e 12): passada, pousos, faixa da raia, poeira e tufos');
test('passadaDe: o casco de apoio recua; passada = a mediana dos recuos; pouso = casco novo que segue de apoio', function () {
  // casco A pousa em 40 e recua 6 por quadro (40, 34, 28, 22) e sai; casco B pousa em 46 no quadro 3
  var q = [[40], [34], [28], [22, 46], [40], [34]];
  var P = SPR.passadaDe(q);
  assert.strictEqual(P.passada, 6);
  assert.strictEqual(P.pousa[0], true, 'o 40 do quadro 0 pousa (o 34 do último quadro está à frente dele, não atrás)');
  assert.strictEqual(P.pousa[3], true, 'o 46 pousa no quadro 3');
  assert.strictEqual(P.pousa[4], false, 'o 40 do quadro 4 vem do 46 (recuo de 6)');
  assert.deepStrictEqual(P.pousos[3], [46]);
});
test('passada do galope medida nos pixels (2026-12-08): a de projeto do JSON do molde não entra na cadência', function () {
  // a tabela sintética com uma passada de projeto absurda nos 12 moldes: a passada continua a mediana dos recuos desenhados
  var tab = { estilos: {} };
  Object.keys(SINT.tabela.estilos).forEach(function (ch) {
    var e = SINT.tabela.estilos[ch];
    tab.estilos[ch] = com(e, { json: com(e.json, { passada: { galope: 99, esforco: 120 } }) });
  });
  comMoldes(function () {
    ['esguio', 'padrao', 'robusto'].forEach(function (porte) {
      var P = SPR.contatoGalope('fogo', porte, 'galope');
      assert.ok(P && P.cascos.length === 9, porte + ': ' + JSON.stringify(P && P.cascos));
      assert.notStrictEqual(P.passada, 99, porte + ': usou a passada de projeto');
      assert.strictEqual(P.passada, SPR.passadaDe(P.cascos).passada, porte + ': passada fora da mediana dos pixels');
    });
  }, tab);
});
test('cascosNoChao: grupos de pixels nas 2 linhas de baixo, com o x do meio', function () {
  var w = 10, h = 6, idx = new Uint8Array(w * h);
  idx[5 * w + 1] = 2; idx[5 * w + 2] = 1; idx[4 * w + 7] = 3;
  assert.deepStrictEqual(SPR.cascosNoChao(idx, w, h, 5), [1.5, 7]);
});
test('faixa de contato: presa ao chão, cobre só parte das colunas (torrões de 1 a 3 px)', function () {
  var com = 0, alts = {};
  for (var x = 0; x < 512; x++) { var a = SPR.contatoEm(x, 0, 1); if (a) { com++; alts[a] = 1; } }
  assert.ok(com > 512 * 0.05 && com < 512 * 0.5, 'colunas com torrão: ' + com);
  var ks = Object.keys(alts);
  assert.ok(ks.length >= 2 && ks.every(function (k) { return k >= 1 && k <= 3; }), 'alturas de 1 a 3, variadas: ' + ks);
  assert.strictEqual(SPR.contatoEm(10, 37, 1), SPR.contatoEm(47, 0, 1), 'a câmera rola o padrão junto com o chão');
  assert.strictEqual(SPR.contatoEm(20, 74, 2), SPR.contatoEm(94, 0, 2), 'na escala 2 também');
  var c = ctxFalso(); comCanvas(function () { SPR.drawContatoRaia(c, 0, 300, 100, 0, 1, '#cd683d'); });
  assert.ok(c.imgs.length >= 1 && c.imgs.every(function (im) { return im.args[5] >= 0 && im.args[5] + im.args[7] <= 300; }), 'só na faixa pedida');
});
test('poeira do pouso: 2 tons do chão, nasce no pouso e some aos POUSO_S', function () {
  var c = ctxFalso();
  assert.strictEqual(FX.drawPoeiraPouso(c, 50, 50, 2, 0.2, '#e6904e', '#fbb954'), 1);
  assert.ok(c.rects.every(function (r) { return r.cor === '#e6904e' || r.cor === '#fbb954'; }));
  assert.strictEqual(FX.drawPoeiraPouso(ctxFalso(), 50, 50, 2, FX.POUSO_S, '#e6904e', '#fbb954'), 0, 'depois da vida');
  assert.strictEqual(FX.drawPoeiraPouso(ctxFalso(), 50, 50, 2, -0.1, '#e6904e'), 0, 'antes de nascer');
});
test('tufos na frente dos cascos: determinísticos, só cores da rampa do chão, tapete na linha dos cascos', function () {
  var a = ctxFalso(), b = ctxFalso();
  SPR.drawTufosFrente(a, 60, 100, 40, '#e6904e', 2, 1, true); SPR.drawTufosFrente(b, 60, 100, 40, '#e6904e', 2, 1, true);
  assert.deepStrictEqual(a.rects, b.rects, 'mesma semente, mesmo desenho');
  var ok = ['#fbb954', '#e6904e', '#cd683d'];
  assert.ok(a.rects.every(function (r) { return ok.indexOf(r.cor) >= 0; }), 'cores: ' + a.rects.map(function (r) { return r.cor; }));
  assert.ok(a.rects.some(function (r) { return r.y === 200 && r.w >= 60; }), 'o tapete cobre a linha dos cascos');
});

section('ambiente.js: o motor da animação ambiente (etapa 1)');
var AMB = require('../src/ambiente.js');
// canvas falso com pixels de verdade (createImageData, getImageData, putImageData com retângulo e drawImage de outro canvas
// falso), o bastante para Buf, CicloCor e Deforma rodarem no Node
function CanvasPx(w, h) {
  var cv = this; cv.width = w; cv.height = h; cv.px = new Uint8ClampedArray(w * h * 4);
  var g = { imageSmoothingEnabled: false, canvas: cv };
  g.createImageData = function (a, b) { return { width: a, height: b, data: new Uint8ClampedArray(a * b * 4) }; };
  g.getImageData = function (x, y, a, b) { var d = new Uint8ClampedArray(a * b * 4); for (var j = 0; j < b; j++) for (var i = 0; i < a; i++) for (var k = 0; k < 4; k++) d[(j * a + i) * 4 + k] = cv.px[((y + j) * w + x + i) * 4 + k]; return { width: a, height: b, data: d }; };
  g.putImageData = function (img, dx, dy, x0, y0, a, b) {
    x0 = x0 || 0; y0 = y0 || 0; a = a == null ? img.width : a; b = b == null ? img.height : b;
    for (var j = y0; j < y0 + b; j++) for (var i = x0; i < x0 + a; i++) for (var k = 0; k < 4; k++) cv.px[((dy + j) * w + dx + i) * 4 + k] = img.data[(j * img.width + i) * 4 + k];
  };
  g.drawImage = function (src, x, y) { for (var j = 0; j < src.height; j++) for (var i = 0; i < src.width; i++) { var o = (j * src.width + i) * 4; if (src.px[o + 3]) for (var k = 0; k < 4; k++) cv.px[((y + j) * w + x + i) * 4 + k] = src.px[o + k]; } };
  g.fillRect = function () {}; g.clearRect = function () {};
  cv.getContext = function () { return g; };
}
AMB.config({ criaCanvas: function (w, h) { return new CanvasPx(w, h); } });
// uma imagem sintética 24×12: céu (c7dcd0), mar numa rampa de 3 tons e uma "folha" verde que a deformação dobra
function imagemSintetica() {
  var c = new CanvasPx(24, 12), C = { c7dcd0: [199, 220, 208], '0b5e65': [11, 94, 101], '0eaf9b': [14, 175, 155], '8ff8e2': [143, 248, 226], '239063': [35, 144, 99] };
  for (var y = 0; y < 12; y++) for (var x = 0; x < 24; x++) {
    var h = y < 6 ? 'c7dcd0' : ['0b5e65', '0eaf9b', '8ff8e2'][(x + y) % 3];
    if (y >= 2 && y <= 4 && x >= 4 && x <= 10) h = '239063';
    var v = C[h], o = (y * 24 + x) * 4; c.px[o] = v[0]; c.px[o + 1] = v[1]; c.px[o + 2] = v[2]; c.px[o + 3] = 255;
  }
  return c;
}
function rodaMotor() {
  var b = AMB.Buf.de(imagemSintetica()), rng = AMB.rngCosmetica(7);
  var ciclo = new AMB.CicloCor(b, function (x, y, h) { return y >= 6 ? 0 : -1; }, [['0b5e65', '0eaf9b', '8ff8e2']], function (x, y, r, d, t) { return (d + Math.floor(t * 4) + x) % 3; }, 12);
  var m = new Int16Array(24 * 12); for (var y = 2; y <= 4; y++) for (var x = 4; x <= 10; x++) m[y * 24 + x] = 1;
  var def = new AMB.Deforma(b, m, [{ id: 1, x0: 2, x1: 14, y0: 1, y1: 6 }], function (x, y, cx, t, v) { v[0] = Math.round(cx.amp * (x - 4) / 6); v[1] = 0; }, 12,
    function (t) { this.caixas[0].amp = 2 * AMB.vento(t) * (0.5 + 0.5 * Math.sin(t * 3 + rng() * 0)); });
  def.prepara = def.prepara.bind(def);
  var quadros = [];
  [1, 1.5, 2.25].forEach(function (t) {
    ciclo.passo = -1; ciclo.atualiza(t); def.passo = -1; def.atualiza(t);
    quadros.push(fnvBytes(new Uint8Array(ciclo.saida.d.buffer)) + '/' + fnvBytes(new Uint8Array(def.saida.d.buffer)) + '/' + fnvBytes(def.saida.c.px));
  });
  var p = new AMB.Particulas(8); for (var k = 0; k < 5; k++) p.nasce(1, rng() * 24, rng() * 12, rng() - 0.5, -1, 2, rng());
  p.passo(0.1, 1); p.passo(0.1, 1.1);
  quadros.push(fnvBytes(new Uint8Array(p.x.buffer)) + '/' + fnvBytes(new Uint8Array(p.y.buffer)));
  return quadros;
}
test('ambiente.js: sem sim.js, sem Math.random, sem DOM no topo (só pelo criaCanvas)', function () {
  var txt = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'ambiente.js'), 'utf8');
  var semComent = txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(!/require\(['"][^'"]*sim(\.js)?['"]\)/.test(semComent) && !/\bSim\./.test(semComent), 'não importa sim.js');
  assert.ok(!/Math\.random/.test(semComent), 'sem Math.random (só a RNG cosmética)');
  assert.strictEqual(typeof AMB.cena, 'function'); assert.strictEqual(typeof AMB.dados, 'function');
});
test('ambiente.js: a mesma semente desenha os mesmos 3 quadros (ciclo de cor, deformação e partículas)', function () {
  var a = rodaMotor(), b = rodaMotor();
  assert.deepStrictEqual(a, b);
  assert.notStrictEqual(a[0], a[1], 'o ciclo de cor anda entre os quadros');
  // instantâneo: muda só se o motor mudar de comportamento (então conferir a amostra e atualizar aqui)
  assert.strictEqual(fnvTexto(a.join('|')), 'c7fa9b88');
});
test('ambiente.js: a deformação põe o passo no canvas da saída (a peça mexe na tela, não só nos dados)', function () {
  var b = AMB.Buf.de(imagemSintetica()), m = new Int16Array(24 * 12);
  for (var y = 2; y <= 4; y++) for (var x = 4; x <= 10; x++) m[y * 24 + x] = 1;
  var def = new AMB.Deforma(b, m, [{ id: 1, x0: 2, x1: 14, y0: 1, y1: 6 }], function (x, y, cx, t, v) { v[0] = t > 1 ? 2 : 0; v[1] = 0; }, 12);
  def.atualiza(0.5); var antes = fnvBytes(def.saida.c.px);
  def.atualiza(1.5); assert.notStrictEqual(fnvBytes(def.saida.c.px), antes);
});
test('ambiente.js: pré-assado por estado da peça: o mesmo estado repete os mesmos pixels, com teto de memória', function () {
  function monta(pre) {
    var b = AMB.Buf.de(imagemSintetica()), m = new Int16Array(24 * 12);
    for (var y = 2; y <= 4; y++) for (var x = 4; x <= 10; x++) m[y * 24 + x] = 1;
    var d = new AMB.Deforma(b, m, [{ id: 1, x0: 2, x1: 14, y0: 1, y1: 6 }], function (x, y, cx, t, v) { v[0] = cx.k; v[1] = 0; }, 12, function (t) { d.caixas[0].k = Math.floor(t * 12) % 3; });
    if (pre) d.preassado(function (cx) { return cx.k; }, 1e6);
    return d;
  }
  var a = monta(false), c = monta(true), ts = [0, 0.09, 0.17, 0.26, 0.34, 0.42, 0.51];
  ts.forEach(function (t) { a.atualiza(t); c.atualiza(t); assert.strictEqual(fnvBytes(c.saida.c.px), fnvBytes(a.saida.c.px), 't = ' + t); });
  assert.strictEqual(c.erros, 3, '3 estados calculados'); assert.ok(c.acertos >= 3, 'os outros copiados');
  var z = monta(true); z.preassado(function (cx) { return cx.k; }, 10); z.atualiza(0); assert.strictEqual(z.cacheBytes, 0, 'acima do teto não guarda');
});

// Regiões na corrida (plano da animação ambiente, etapa 5): as camadas de verdade (PNG RGBA 8 bits, lidos aqui com o
// zlib do Node) num canvas falso; a região viva monta, mexe, repete com o mesmo t e não sai da Resurrect 64
function pngPx(arq) {
  var buf = require('fs').readFileSync(arq), pos = 8, w = 0, h = 0, idat = [];
  while (pos < buf.length) {
    var n = buf.readUInt32BE(pos), tipo = buf.toString('ascii', pos + 4, pos + 8), d = buf.subarray(pos + 8, pos + 8 + n);
    if (tipo === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert.ok(d[8] === 8 && d[9] === 6 && d[12] === 0, arq + ': RGBA 8 bits sem entrelaçar'); }
    else if (tipo === 'IDAT') idat.push(d);
    pos += 12 + n;
  }
  var raw = require('zlib').inflateSync(Buffer.concat(idat)), c = new CanvasPx(w, h), L = w * 4, ant = new Uint8Array(L);
  for (var y = 0; y < h; y++) {
    var f = raw[y * (L + 1)], lin = raw.subarray(y * (L + 1) + 1, (y + 1) * (L + 1)), out = new Uint8Array(L);
    for (var i = 0; i < L; i++) {
      var a = i >= 4 ? out[i - 4] : 0, b = ant[i], cc = i >= 4 ? ant[i - 4] : 0, p = a + b - cc, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - cc);
      out[i] = (lin[i] + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : cc) : 0)) & 255;
    }
    c.px.set(out, y * L); ant = out;
  }
  return c;
}
var ARTE = require('path').join(__dirname, '..', 'assets', 'arte'), REGS = ['litoral', 'planalto', 'varzea', 'cerrado', 'sertao'];
var R64 = {}; ('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b fb6b1d f79617 ' +
  'f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 91db69 cddf6c 313638 374e4a 547e64 ' +
  '92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f ' +
  'cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0').split(' ').forEach(function (h) { R64[h] = 1; });
var camadasReg = {};
function regiaoTeste(id) {
  AMB.dados({ manifesto: JSON.parse(require('fs').readFileSync(require('path').join(ARTE, 'animacao.json'), 'utf8')) });
  var C = camadasReg[id] || (camadasReg[id] = (function () {
    var o = {};
    ['nuvens', 'horizonte', 'meio', 'arquibancada', 'frente'].forEach(function (k) { o[k] = pngPx(require('path').join(ARTE, id, k + '.png')); });
    var sp = require('path').join(ARTE, id, 'meio-sem-pas.png'); if (require('fs').existsSync(sp)) o.meioSemPas = pngPx(sp);
    return o;
  })());
  return AMB.regiao(id, { sol: C, clima: null, nevoa: null }, null);
}
function retratoReg(v, t) {
  v.atualiza(t, 1 / 60, { intensity: 'ventania', dir: 1 });
  return Object.keys(v.vivas).sort().map(function (k) { return k + ':' + fnvBytes(v.vivas[k].saida.c.px); }).join(' ');
}
test('ambiente.js: as 5 regiões da corrida montam com as camadas de verdade e mexem (etapa 5)', function () {
  REGS.forEach(function (id) {
    var v = regiaoTeste(id);
    assert.ok(v.pronta, id + ' pronta');
    ['meio', 'arquibancada', 'frente'].forEach(function (k) { assert.ok(v.vivas[k], id + ': ' + k + ' viva'); });
    if (id === 'litoral' || id === 'varzea' || id === 'sertao') assert.ok(v.vivas.horizonte, id + ': horizonte vivo (mar, lagoa, ar quente)');
    // cada peça passa por um passo (a Agenda faz um por quadro, a mais atrasada primeiro)
    var a = []; for (var q = 0; q < 12; q++) a.push(retratoReg(v, 1 + q / 60));
    var b = []; for (q = 0; q < 12; q++) b.push(retratoReg(v, 2.5 + q / 60));
    assert.notStrictEqual(a[11], b[11], id + ': as camadas mudam entre t = 1,2 s e t = 2,7 s');
  });
});
test('ambiente.js: região viva determinística (o mesmo t desenha o mesmo) e só com cores da Resurrect 64', function () {
  REGS.forEach(function (id) {
    var x = regiaoTeste(id), y = regiaoTeste(id), rx = [], ry = [];
    for (var q = 0; q < 30; q++) { rx.push(retratoReg(x, 1 + q / 20)); ry.push(retratoReg(y, 1 + q / 20)); }
    assert.deepStrictEqual(rx, ry, id + ': as duas montagens desenham igual');
    Object.keys(x.vivas).forEach(function (k) {
      var px = x.vivas[k].saida.c.px, fora = {};
      for (var i = 0; i < px.length; i += 4) if (px[i + 3]) { var h = [px[i], px[i + 1], px[i + 2]].map(function (c) { return ('0' + c.toString(16)).slice(-2); }).join(''); if (!R64[h]) fora[h] = 1; }
      assert.deepStrictEqual(Object.keys(fora), [], id + '/' + k + ': cores fora da Resurrect 64');
    });
  });
});
test('ambiente.js: partículas do ambiente da corrida ≤ 60 (spec §2.4) e o vento da corrida vira o sentido', function () {
  ['litoral', 'cerrado', 'sertao'].forEach(function (id) {
    var v = regiaoTeste(id), mx = 0;
    for (var q = 0; q < 900; q++) { v.atualiza(1 + q / 30, 1 / 30, { intensity: 'ventania', dir: -1 }); mx = Math.max(mx, v.part.n); }
    assert.ok(mx > 0 && mx <= 60, id + ': ' + mx + ' partículas no pico');
    if (id !== 'cerrado') {   // a areia (Litoral) e a fumaça (Sertão) vão para a esquerda com o vento ←
      var sx = 0, nn = 0; for (var k = 0; k < v.part.n; k++) if (v.part.tipo[k] === 4 || v.part.tipo[k] === 2) { sx += v.part.vx[k]; nn++; }
      assert.ok(nn && sx / nn < 0, id + ': com o vento ← as partículas andam para a esquerda (' + (nn ? sx / nn : '-') + ')');
    }
  });
  // a montagem aos poucos dá o mesmo que a de uma vez
  var C = camadasReg.planalto, p1 = AMB.regiao('planalto', { sol: C }, null, { aosPoucos: true }), n = 0;
  assert.ok(!p1.pronta);
  while (!p1.montaPasso()) n++;
  assert.ok(n >= 8, 'em passos (' + n + ')');
  assert.strictEqual(retratoReg(p1, 3), retratoReg(regiaoTeste('planalto'), 3));
});

// Mapas das trilhas (plano da animação ambiente, etapa 4): as imagens de verdade, uma máscara de caminho de exemplo (a
// de verdade é o Mapa.mascaraCaminho() da frente 2); monta, mexe, repete com o mesmo t, só Resurrect 64, nada nasce
// em cima do caminho
var MAPAS = require('path').join(ARTE, 'telas', 'finais');
var caminhoEx = new Uint8Array(256 * 384);
for (var cy = 0; cy < 384; cy++) { var cxc = 128 + Math.sin(cy / 60) * 50; for (var cxx = Math.round(cxc - 7); cxx <= cxc + 7; cxx++) if (cxx >= 0 && cxx < 256) caminhoEx[cy * 256 + cxx] = 1; }
function mapaTeste(el) {
  AMB.CENAS['mapa:' + el].pronta = false;
  var c = AMB.cena('mapa:' + el, { imagem: pngPx(require('path').join(MAPAS, 'mapa-' + el + '.png')), caminho: caminhoEx });
  return { c: c, alvo: new CanvasPx(256, 384) };
}
function quadroMapa(m, t) { m.c.atualiza(t, 1 / 15); m.c.desenha(m.alvo.getContext(), { x0: 0, x1: 256, y0: 0, y1: 384 }); return fnvBytes(new Uint8Array(m.c.def.saida.d.buffer)); }
test('ambiente.js: os 3 mapas das trilhas montam, mexem e repetem com o mesmo t (etapa 4)', function () {
  ['agua', 'fogo', 'grama'].forEach(function (el) {
    var a = mapaTeste(el), ha = []; for (var q = 0; q < 24; q++) ha.push(quadroMapa(a, 1 + q / 8));
    var b = mapaTeste(el), hb = []; for (q = 0; q < 24; q++) hb.push(quadroMapa(b, 1 + q / 8));
    assert.deepStrictEqual(ha, hb, el + ': as duas montagens desenham igual');
    assert.ok(new Set(ha).size > 6, el + ': o mapa mexe (' + new Set(ha).size + ' quadros diferentes em 3 s)');
    var px = b.c.def.saida.d, fora = {};
    for (var i = 0; i < px.length; i++) if (px[i]) { var h = AMB.Buf ? ('000000' + ((px[i] & 255) << 16 | (px[i] >>> 8 & 255) << 8 | px[i] >>> 16 & 255).toString(16)).slice(-6) : ''; if (!R64[h]) fora[h] = 1; }
    assert.deepStrictEqual(Object.keys(fora), [], el + ': cores fora da Resurrect 64');
  });
});
test('ambiente.js: nos mapas, peixe, brasas e fumaça nunca nascem em cima do caminho', function () {
  var ag = mapaTeste('agua').c.def, fo = mapaTeste('fogo').c.def;
  for (var k = 0; k < ag.lagos.length; k += 2) assert.strictEqual(caminhoEx[ag.lagos[k + 1] * 256 + ag.lagos[k]], 0, 'peixe no caminho');
  for (k = 0; k < fo.quentes.length; k += 2) assert.strictEqual(caminhoEx[fo.quentes[k + 1] * 256 + fo.quentes[k]], 0, 'brasa no caminho');
  assert.ok(ag.lagos.length > 20 && fo.quentes.length > 20, 'sobram lugares fora do caminho');
});

// ---- V4: clima legível (A + C, escolha do Vinicius em 2026-11-30, pela folha antes|depois do jogo real) ----
section('V4: clima legível');
var LZ4 = require('../src/luz.js'), SP4 = require('../src/sprites.js');
test('V4 A1: a poeira dos cascos é mais escura que o piso (ΔL* ≥ 20), não creme', function () {
  [['terra', '#cd683d'], ['areia', '#fbb954']].forEach(function (pc) {
    var lp = LZ4.claridade(pc[1]), lc = LZ4.claridade(FX.POEIRA[pc[0]].cor);
    assert.ok(lc < lp && lp - lc >= 20, pc[0] + ': poeira L* ' + lc.toFixed(1) + ' contra o piso ' + lp.toFixed(1));
  });
});
test('V4 A2: no minimapa, a reta da areia se separa da subida (ΔL* ≥ 15); grama e terra ficam na cor do piso', function () {
  var sub = FX.corBloco('subida');
  var areia = FX.corBloco('reta', '#e2c27a');
  assert.ok(Math.abs(LZ4.claridade(areia) - LZ4.claridade(sub)) >= 15, 'areia: reta ' + areia + ' × subida ' + sub);
  // e contra o fundo do painel do minimapa (corrida #16271f, sala #1e3329): a reta não pode sumir nele
  ['#16271f', '#1e3329'].forEach(function (f) { assert.ok(LZ4.claridade(areia) - LZ4.claridade(f) >= 40, 'areia: reta ' + areia + ' some no painel ' + f); });
  ['#5fa34a', '#9a6b3f'].forEach(function (p) { assert.strictEqual(FX.corBloco('reta', p), p, 'piso ' + p + ' não muda'); });
});
test('V4 C: o degrau do piso deixa o chão claro (L* ≥ LEITURA_CLARO) ou no mais claro permitido, e a escada sol → nublado → chuva não clareia', function () {
  var pel = Object.keys(SP4.PALETTES).map(function (n) { return SP4.naMestra(SP4.PALETTES[n].coat.toLowerCase()); });
  assert.ok(LZ4.LEITURA_CLARO >= 60, 'LEITURA_CLARO definido: ' + LZ4.LEITURA_CLARO);
  ['#239063', '#cd683d', '#fbb954'].forEach(function (base) {
    var r = LZ4.leituraPiso(SP4.naMestra(base), pel), teto = Infinity;
    ['sol', 'nublado', 'chuva'].forEach(function (cl) {
      var e = r[cl], l = LZ4.claridade(e.chao);
      assert.ok(l <= teto + 1e-9, base + '/' + cl + ': o chão clareou na escada');
      if (l < LZ4.LEITURA_CLARO) {
        // abaixo da meta só se nenhum degrau permitido (0, +1, +2, sem passar do teto) chega mais claro
        [0, 1, 2].forEach(function (p) {
          var ch = LZ4.degrau(LZ4.lutCondicao(cl)[SP4.naMestra(base)], p), lc = LZ4.claridade(ch);
          assert.ok(lc > teto + 1e-9 || lc <= l + 0.5, base + '/' + cl + ': chão ' + e.chao + ' (L* ' + l.toFixed(1) + '), mas o degrau +' + p + ' dá ' + ch + ' (L* ' + lc.toFixed(1) + ')');
        });
      }
      teto = l;
    });
  });
});
test('V4 C: clarear o piso não cria cores de outra rampa (cada pixel fica na cor da LUT ou anda na rampa do chão-base)', function () {
  ['grama', 'terra', 'areia'].forEach(function (piso) {
    ['sol', 'nublado', 'chuva', 'nevoa'].forEach(function (cl) {
      var com = SP4.coresDoTile(piso, cl, 40, 'cerrado'), sem = SP4.coresDoTile(piso, cl, 40, 'cerrado', 0);
      var base = SP4.corDoPiso(piso, cl, null) && LZ4.degrau(LZ4.lutCondicao(cl)[SP4.naMestra({ grama: '#239063', terra: '#cd683d', areia: '#fbb954' }[piso])], 0);
      var rb = LZ4.rampaDe(base), ramp = rb ? LZ4.RAMPAS[rb] : [];
      var permitidas = {}; sem.forEach(function (c) { permitidas[c] = true; }); ramp.forEach(function (c) { permitidas[c] = true; });
      var estranhas = {}; com.forEach(function (c) { if (!permitidas[c]) estranhas[c] = (estranhas[c] || 0) + 1; });
      assert.deepStrictEqual(Object.keys(estranhas), [], piso + '/' + cl + ': cores fora da LUT e da rampa do chão ' + JSON.stringify(estranhas));
    });
  });
});

// ---- Arte mais rica (caminho 1, aprovado pelo Vinicius em 2026-12-01): o piso em 5 tons, com manchas ----
section('Arte rica: piso');
var PISOS_R = ['grama', 'terra', 'areia'], CLIMAS_R = ['sol', 'nublado', 'chuva', 'nevoa'], ALT_R = 208;
// o ladrilho de um piso e clima: cores, contagem e a média de L* da pior janela do tamanho do corpo do cavalo (24 × 16)
function pisoRico(piso, cl) {
  var cols = SP4.coresDoTile(piso, cl, ALT_R, 'cerrado'), TW = cols.length / ALT_R, cont = {}, L = {};
  cols.forEach(function (c) { cont[c] = (cont[c] || 0) + 1; });
  Object.keys(cont).forEach(function (c) { L[c] = LZ4.claridade(c); });
  var I = new Float64Array((TW + 1) * (ALT_R + 1)), x, y, pior = Infinity;
  for (y = 0; y < ALT_R; y++) for (x = 0; x < TW; x++) I[(y + 1) * (TW + 1) + x + 1] = L[cols[y * TW + x]] + I[y * (TW + 1) + x + 1] + I[(y + 1) * (TW + 1) + x] - I[y * (TW + 1) + x];
  for (y = 0; y + 16 <= ALT_R; y++) for (x = 0; x + 24 <= TW; x++) pior = Math.min(pior, (I[(y + 16) * (TW + 1) + x + 24] - I[y * (TW + 1) + x + 24] - I[(y + 16) * (TW + 1) + x] + I[y * (TW + 1) + x]) / 384);
  return { cols: cols, TW: TW, cont: cont, L: L, janela: pior, n: cols.length };
}
// a maior fração de pixels que passam em `ok(cor)` numa janela de lw × lh do ladrilho
function maiorFracao(p, lw, lh, ok) {
  var TW = p.TW, I = new Float64Array((TW + 1) * (ALT_R + 1)), x, y, m = 0, memo = {};
  for (y = 0; y < ALT_R; y++) for (x = 0; x < TW; x++) {
    var c = p.cols[y * TW + x], v = memo[c]; if (v === undefined) v = memo[c] = ok(c) ? 1 : 0;
    I[(y + 1) * (TW + 1) + x + 1] = v + I[y * (TW + 1) + x + 1] + I[(y + 1) * (TW + 1) + x] - I[y * (TW + 1) + x];
  }
  for (y = 0; y + lh <= ALT_R; y++) for (x = 0; x + lw <= TW; x++) m = Math.max(m, (I[(y + lh) * (TW + 1) + x + lw] - I[y * (TW + 1) + x + lw] - I[(y + lh) * (TW + 1) + x] + I[y * (TW + 1) + x]) / (lw * lh));
  return m;
}
function pelagensNoClima(cl) {
  var fig = LZ4.lutFigura(cl), o = {};
  Object.keys(SP4.PALETTES).map(function (n) { return SP4.PALETTES[n]; }).concat(SP4.COATS).forEach(function (p) {
    [p.coat, p.coatShade].forEach(function (c) { if (c) { c = SP4.naMestra(c.toLowerCase()); o[fig[c] || c] = true; } });
  });
  return o;
}
test('piso rico: ladrilho de 256 px; em TODO clima o piso tem 3 tons ou mais (5 só onde a rampa do chão dá), e a base fica com 60% a 97% dele', function () {
  assert.ok(SP4.PISO && SP4.PISO.TW === 256, 'Sprites.PISO.TW');
  var max = 0;
  PISOS_R.forEach(function (piso) {
    CLIMAS_R.forEach(function (cl) {
      var p = pisoRico(piso, cl), chao = SP4.rampaDoPiso(piso, cl)[2], n = Object.keys(p.cont).length, base = p.cont[chao] / p.n;
      assert.strictEqual(p.TW, 256, piso + ': largura do ladrilho');
      assert.ok(n >= 3 && n <= 5, piso + '/' + cl + ': ' + n + ' tons ' + JSON.stringify(p.cont));
      assert.ok(base >= 0.6 && base <= 0.97, piso + '/' + cl + ': a base ' + chao + ' cobre ' + (100 * base).toFixed(1) + '%');
      max = Math.max(max, n);
    });
  });
  assert.ok(max >= 3, 'tons no piso mais rico: ' + max);
});
test('piso rico: em todo clima as 5 cores são da mestra, da rampa do chão-base e em ordem de valor [grão, detalhe, base, claro, mais claro]', function () {
  var mestra = {}; Object.keys(LZ4.RAMPAS).forEach(function (r) { LZ4.RAMPAS[r].forEach(function (c) { mestra[c] = true; }); });
  PISOS_R.forEach(function (piso) {
    CLIMAS_R.forEach(function (cl) {
      var r = SP4.rampaDoPiso(piso, cl), base = LZ4.lutCondicao(cl)[SP4.naMestra({ grama: '#239063', terra: '#cd683d', areia: '#fbb954' }[piso])], rb = LZ4.RAMPAS[LZ4.rampaDe(base)];
      assert.strictEqual(r.length, 5);
      r.forEach(function (c, i) {
        assert.ok(mestra[c], piso + '/' + cl + ': ' + c + ' fora da mestra');
        assert.ok(rb.indexOf(c) >= 0, piso + '/' + cl + ': ' + c + ' fora da rampa do chão ' + rb.join(' '));
        if (i) assert.ok(LZ4.claridade(c) >= LZ4.claridade(r[i - 1]) - 1e-9, piso + '/' + cl + ': a rampa ' + r.join(' ') + ' não está em ordem de valor');
      });
    });
  });
});
// Revisão de 2026-12-02. Antes o teste aceitava a pior janela "a menos de 6 de L* do chão", o que as manchas escuras
// cumpriam por construção mesmo desfazendo o chão claro do V4 (janela em 63 com o chão em 68; 50 na chuva).
test('piso rico, leitura (Regra 14): com o chão claro (L* ≥ LEITURA_CLARO) a pior janela do tamanho do corpo do cavalo também fica clara; com o chão abaixo disso (chuva), ela não escurece mais que 0,5; o pior pixel fica a 20 do contorno', function () {
  var contorno = LZ4.claridade('#2e222f');
  PISOS_R.forEach(function (piso) {
    CLIMAS_R.forEach(function (cl) {
      var p = pisoRico(piso, cl), chao = LZ4.claridade(SP4.rampaDoPiso(piso, cl)[2]), min = Infinity;
      Object.keys(p.L).forEach(function (c) { min = Math.min(min, p.L[c]); });
      assert.ok(min >= contorno + 20, piso + '/' + cl + ': pior pixel em L* ' + min.toFixed(1) + ' (contorno ' + contorno.toFixed(1) + ') ' + JSON.stringify(p.cont));
      if (chao >= LZ4.LEITURA_CLARO) assert.ok(p.janela >= LZ4.LEITURA_CLARO, piso + '/' + cl + ': chão claro (L* ' + chao.toFixed(1) + ') mas a pior janela 24 × 16 fica em ' + p.janela.toFixed(1));
      else assert.ok(p.janela >= chao - 0.5, piso + '/' + cl + ': pior janela 24 × 16 em L* ' + p.janela.toFixed(1) + ' com o chão em ' + chao.toFixed(1));
    });
  });
});
test('piso rico: não há área escura sob o cavalo — os tons mais escuros que o chão são detalhe (até 12% de qualquer janela 24 × 16) e, onde o tom é uma cor de pelagem, até 8%', function () {
  PISOS_R.forEach(function (piso) {
    CLIMAS_R.forEach(function (cl) {
      var p = pisoRico(piso, cl), chao = LZ4.claridade(SP4.rampaDoPiso(piso, cl)[2]), pel = pelagensNoClima(cl);
      var esc = maiorFracao(p, 24, 16, function (c) { return LZ4.claridade(c) < chao - 0.5; });
      assert.ok(esc <= 0.12, piso + '/' + cl + ': ' + (100 * esc).toFixed(1) + '% de uma janela 24 × 16 em tons mais escuros que o chão');
      var escPel = maiorFracao(p, 24, 16, function (c) { return LZ4.claridade(c) < chao - 0.5 && pel[c]; });
      assert.ok(escPel <= 0.08, piso + '/' + cl + ': ' + (100 * escPel).toFixed(1) + '% de uma janela em tom escuro igual a uma pelagem');
    });
  });
});
test('piso rico: a sombra projetada do cavalo (1 degrau abaixo do chão, Luz.sombraDoChao) não é nenhum dos tons do piso, em nenhum piso e clima', function () {
  PISOS_R.forEach(function (piso) {
    CLIMAS_R.forEach(function (cl) {
      var r = SP4.rampaDoPiso(piso, cl), s = LZ4.sombraDoChao(r[2]), p = pisoRico(piso, cl);
      assert.ok(r.indexOf(s.projetada) < 0, piso + '/' + cl + ': a sombra projetada ' + s.projetada + ' é um tom do piso ' + r.join(' '));
      assert.ok(!p.cont[s.projetada], piso + '/' + cl + ': o ladrilho tem ' + p.cont[s.projetada] + ' pixels na cor da sombra projetada');
      // e a elipse (22 × 2) nunca fica com mais de 1/4 sobre pixels tão ou mais escuros que ela
      var ls = LZ4.claridade(s.projetada), m = maiorFracao(p, 22, 2, function (c) { return LZ4.claridade(c) <= ls + 0.5; });
      assert.ok(m <= 0.25, piso + '/' + cl + ': ' + (100 * m).toFixed(0) + '% de uma faixa 22 × 2 tão escura quanto a sombra');
    });
  });
});
test('piso rico: a divisória das raias não é nenhum dos tons do piso e fica a 10 ou mais de L* do chão, em todo piso e clima', function () {
  PISOS_R.forEach(function (piso) {
    CLIMAS_R.forEach(function (cl) {
      var r = SP4.rampaDoPiso(piso, cl), d = SP4.corDaDivisoria(piso, cl);
      assert.ok(r.indexOf(d) < 0, piso + '/' + cl + ': a divisória ' + d + ' é um tom do piso ' + r.join(' '));
      assert.ok(Math.abs(LZ4.claridade(d) - LZ4.claridade(r[2])) >= 10, piso + '/' + cl + ': divisória ' + d + ' perto demais do chão ' + r[2]);
    });
  });
});
test('piso rico: o desenho em fatias (o aquecimento) dá os mesmos pixels do desenho de uma vez; não usa Math.random; emenda em x', function () {
  var mr = Math.random; Math.random = function () { throw new Error('Math.random no piso'); };
  try {
    // dois módulos novos (o cache do desenho é do módulo): num, de uma vez; no outro, passo a passo
    var cam = require.resolve('../src/sprites.js');
    function novo() { delete require.cache[cam]; var m = require('../src/sprites.js'); delete require.cache[cam]; return m; }
    PISOS_R.forEach(function (piso) {
      var A = novo(), B = novo(), inteiro = A.tonsDoPiso(piso), passos = B.passosPiso(piso, []);
      assert.ok(passos.length >= 16, piso + ': o desenho em ' + passos.length + ' passos');
      // no meio do caminho o desenho ainda não está pronto (os passos fazem mesmo o trabalho)
      passos.slice(0, passos.length - 1).forEach(function (f) { f(); });
      assert.strictEqual(B.passosPiso(piso, []).length, 1, piso + ': falta 1 passo');
      passos[passos.length - 1]();
      assert.strictEqual(B.passosPiso(piso, []).length, 0, piso + ': pronto, sem passos');
      assert.deepStrictEqual(Array.from(B.tonsDoPiso(piso)), Array.from(inteiro), piso + ': em fatias ≠ de uma vez');
    });
    var t = SP4.tonsDoPiso('terra'), TW = SP4.PISO.TW, TH = SP4.PISO.TH, y, salto = 0, viz = 0;
    assert.strictEqual(t.length, TW * TH);
    // emenda: a troca de tom entre a última e a primeira coluna não é mais comum que entre duas colunas vizinhas do meio
    for (y = 0; y < TH; y++) { if (t[y * TW] !== t[y * TW + TW - 1]) salto++; if (t[y * TW + 100] !== t[y * TW + 101]) viz++; }
    assert.ok(salto <= viz * 1.5 + 8, 'emenda: ' + salto + ' trocas contra ' + viz + ' no meio');
  } finally { Math.random = mr; }
});
section('Arte rica: cerquinha e varal');
test('cerquinha e varal: 384 × 30, 2 quadros, só cores da mestra, sem o contorno 2e222f, e a cerquinha emenda nas pontas', function () {
  var mestra = {}; Object.keys(LZ4.RAMPAS).forEach(function (r) { LZ4.RAMPAS[r].forEach(function (c) { mestra[c] = true; }); });
  var V = SP4.VARAL;
  assert.ok(V && V.W === 384 && V.H === 30, 'Sprites.VARAL');
  Object.keys(V.BANDEIRAS).forEach(function (reg) {
    var a = SP4.coresVaral(reg, 0), b = SP4.coresVaral(reg, 1), dif = 0, i, x, y;
    assert.strictEqual(a.length, V.W * V.H); assert.strictEqual(b.length, V.W * V.H);
    for (i = 0; i < a.length; i++) {
      [a[i], b[i]].forEach(function (c) { if (c) { assert.ok(mestra[c], reg + ': ' + c + ' fora da mestra'); assert.notStrictEqual(c, '#2e222f', reg + ': contorno de figura no cenário'); } });
      if (a[i] !== b[i]) { dif++; assert.ok(Math.floor(i / V.W) < V.H - 9, reg + ': o quadro 2 mexeu na cerquinha (linha ' + Math.floor(i / V.W) + ')'); }
    }
    assert.ok(dif > 50, reg + ': as bandeirolas não batem (' + dif + ' pixels mudam)');
    // a cerquinha (as 8 linhas de baixo) repete a cada 6 px: a coluna 0 continua a 383 como a 6 continua a 5
    for (y = V.H - 5; y < V.H; y++) for (x = 0; x < 6; x++) assert.strictEqual(a[y * V.W + x] === null, a[y * V.W + x + 378] === null, reg + ': emenda da cerquinha');
    // 3 tons de madeira, pelo menos, nas ripas
    var tons = {}; for (i = (V.H - 4) * V.W; i < (V.H - 3) * V.W; i++) if (a[i]) tons[a[i]] = true;
    assert.ok(Object.keys(tons).length >= 3, reg + ': ripas com ' + Object.keys(tons).length + ' tons');
  });
  // uma região que não está na tabela usa as bandeirolas do Cerrado (nunca fica sem a camada)
  assert.deepStrictEqual(SP4.coresVaral('nao-existe', 0), SP4.coresVaral('cerrado', 0));
});

section('Arte rica: retoque do Estábulo');
test('retoque do Estábulo: máscara por material (nada muda nas caixas dos objetos nem na poeira dourada; no lampião só a luz entra e ninguém passa a tremular; só madeira e palha mudam), cores da mestra, determinístico', function () {
  var AMBr = require('./retoque-estabulo.js'), W = 256, H = 160;
  var TREME = ['fbb954', 'fbff86', 'ffffff'];   // a rampa do lampião do índice 2 para cima: o que o ciclo de cor faz tremular
  var M = { lampioes: { rampa: ['cd683d', 'e6904e'].concat(TREME), caixas: [[58, 34, 70, 54]] }, brilho: { caixa: [176, 46, 194, 112] }, retoque: { chao: 112, luzes: [[64, 44], [186, 44]], fora: [[54, 56, 74, 100], [0, 84, 48, 132]] } };
  function cena() {
    var px = new Uint8ClampedArray(W * H * 4);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      // madeira em cima, palha embaixo; uma faixa de "ferro" (374e4a) que não é nenhum dos dois, fora de qualquer caixa
      var h = y >= 112 ? 'fbb954' : (x >= 100 && x < 110 ? '374e4a' : (x % 9 === 0 ? '6e2727' : '9e4539')), i = (y * W + x) * 4;
      if (x >= 62 && x < 67 && y >= 40 && y < 49) h = 'fbb954';   // a chama, dentro da caixa do lampião
      if (x === 60 && y >= 36 && y < 52) h = 'cd683d';              // madeira clara dentro da caixa (índice 0 da rampa: não tremula)
      px[i] = parseInt(h.slice(0, 2), 16); px[i + 1] = parseInt(h.slice(2, 4), 16); px[i + 2] = parseInt(h.slice(4, 6), 16); px[i + 3] = 255;
    }
    return px;
  }
  var mestra = {}; Object.keys(LZ4.RAMPAS).forEach(function (r) { LZ4.RAMPAS[r].forEach(function (c) { mestra[c] = true; }); });
  var a = cena(), b = cena(), n = AMBr.retocaEstabulo(b, W, H, M), c2 = cena();
  assert.ok(n > 1000, 'pixels mudados: ' + n);
  assert.strictEqual(AMBr.retocaEstabulo(c2, W, H, M), n, 'determinístico');
  assert.deepStrictEqual(Array.from(c2), Array.from(b));
  var caixas = M.retoque.fora.concat([[175, 45, 195, 113]]), LAMP = [57, 33, 71, 55], mud = 0, madeira = 0, palha = 0, luzNaCaixa = 0;
  function hexDe(px, i) { return [px[i], px[i + 1], px[i + 2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
    var i = (y * W + x) * 4, igual = a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2];
    var hex = '#' + hexDe(b, i), naLamp = x >= LAMP[0] && y >= LAMP[1] && x < LAMP[2] && y < LAMP[3];
    assert.ok(mestra[hex], hex + ' fora da mestra');
    assert.strictEqual(b[i + 3], 255);
    // na caixa do lampião, o conjunto dos pixels que tremulam é o mesmo: quem tremula não muda e ninguém vira um deles
    if (naLamp) assert.strictEqual(TREME.indexOf(hexDe(a, i)) >= 0, TREME.indexOf(hexDe(b, i)) >= 0, 'o conjunto que tremula mudou em ' + x + ',' + y);
    if (igual) continue;
    mud++;
    caixas.forEach(function (k) { assert.ok(!(x >= k[0] && y >= k[1] && x < k[2] && y < k[3]), 'mudou dentro da máscara em ' + x + ',' + y); });
    if (naLamp) {   // ali só a luz entra (1 degrau mais claro), sem veio: o halo não tem buraco em volta da chama
      assert.ok(LZ4.claridade('#' + hexDe(b, i)) > LZ4.claridade('#' + hexDe(a, i)), 'na caixa do lampião um pixel escureceu em ' + x + ',' + y);
      luzNaCaixa++;
    }
    assert.ok(!(x >= 100 && x < 110 && y < 112), 'mudou o que não é madeira nem palha em ' + x + ',' + y);
    if (y < 112) madeira++; else palha++;
  }
  assert.strictEqual(mud, n);
  assert.ok(madeira > 300 && palha > 300, 'madeira ' + madeira + ', palha ' + palha);
  assert.ok(luzNaCaixa > 100, 'o halo tem um buraco na caixa do lampião: só ' + luzNaCaixa + ' pixels acesos nela');
  // a sombra na palha é rala e fica a meio caminho entre dois lampiões: a palha não escurece em mais de 15% do chão, e
  // nada escurece na coluna de um lampião (aqui, x de 44 a 84)
  var esc = 0, chaoN = 0, sobLamp = 0;
  for (y = 112; y < H; y++) for (x = 0; x < W; x++) {
    var j = (y * W + x) * 4; chaoN++;
    if (LZ4.claridade('#' + hexDe(b, j)) < LZ4.claridade('#' + hexDe(a, j)) - 6) { esc++; if (x >= 44 && x < 84) sobLamp++; }
  }
  assert.ok(esc <= chaoN * 0.15, 'a palha escureceu em ' + (100 * esc / chaoN).toFixed(1) + '% do chão');
  assert.ok(sobLamp <= 40 * 48 * 0.06, 'palha escurecida sob o lampião: ' + sobLamp + ' pixels');
  // a luz do lampião: perto dele (fora da caixa) a tábua clareia 1 degrau; longe, não
  function cor(px, x, y) { var i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  var perto = 0, longe = 0;
  for (y = 36; y < 52; y++) for (x = 46; x < 54; x++) { if (cor(b, x, y) === 'cd683d') perto++; }
  for (y = 36; y < 52; y++) for (x = 140; x < 148; x++) { if (cor(b, x, y) === 'cd683d') longe++; }
  assert.ok(perto > 40 && perto > longe * 4, 'tábuas claras perto do lampião ' + perto + ', longe ' + longe);
  // sem a entrada de retoque ou com outro tamanho: nada muda
  assert.strictEqual(AMBr.retocaEstabulo(cena(), W, H, { lampioes: M.lampioes }), 0);
  assert.strictEqual(AMBr.retocaEstabulo(new Uint8ClampedArray(16), 2, 2, M), 0);
});

// troca de galope (lote 96, spec 2026-12-04-cavalos-96 §3): esforço a partir de 97% da maior velocidade da raia e acima
// de 12 m/s, volta abaixo de 94%, e fica pelo menos 0,7 s em cada modo (só visual)
test('troca de galope: entra no esforço a 97% e acima de 12 m/s', function () {
  var M = FX.modoGalope;
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 16.4, 17, 0.1).modo, 'galope');    // 96,5%
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 16.5, 17, 0.1).modo, 'esforco');   // 97,1%
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 11.9, 12, 0.1).modo, 'galope');    // 99%, mas abaixo de 12 m/s
});
test('troca de galope: histerese (fica no esforço entre 94% e 97%, sai abaixo de 94%)', function () {
  var M = FX.modoGalope;
  assert.strictEqual(M({ modo: 'esforco', t: 1 }, 16.1, 17, 0.1).modo, 'esforco');  // 94,7%
  assert.strictEqual(M({ modo: 'esforco', t: 1 }, 15.9, 17, 0.1).modo, 'galope');   // 93,5%
});
test('troca de galope: pelo menos 0,7 s em cada modo, e o relógio zera na troca', function () {
  var M = FX.modoGalope, e = { modo: 'galope', t: 0 };
  e = M(e, 17, 17, 0.1); assert.strictEqual(e.modo, 'galope');                      // 0,1 s desde a largada: ainda não
  e = M(e, 17, 17, 0.7); assert.strictEqual(e.modo, 'esforco'); assert.ok(e.t < 1e-9);
  e = M(e, 10, 17, 0.5); assert.strictEqual(e.modo, 'esforco');                     // 0,5 s: ainda não
  e = M(e, 10, 17, 0.25); assert.strictEqual(e.modo, 'galope');                     // 0,75 s: sai
  e = M(e, 17, 17, 0.3); assert.strictEqual(e.modo, 'galope');                      // 0,3 s no galope: não volta
});
// revisão do galope (2026-12-06): o esforço entra também com a Garra ativa (o 5º dado), sempre acima de 12 m/s; só visual
test('troca de galope: a Garra ativa entra no esforço mesmo abaixo de 97%, mas só acima de 12 m/s', function () {
  var M = FX.modoGalope;
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 15, 17, 0.1, true).modo, 'esforco');    // 88% com Garra
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 15, 17, 0.1, false).modo, 'galope');    // 88% sem Garra: a regra de antes
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 15, 17, 0.1).modo, 'galope');           // sem o 5º dado: a regra de antes
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 11.9, 17, 0.1, true).modo, 'galope');   // Garra, mas abaixo de 12 m/s
  assert.strictEqual(M({ modo: 'galope', t: 1 }, 12, 17, 0.1, true).modo, 'galope');     // 12 m/s exatos: ainda não
});
test('troca de galope: com a Garra ativa o esforço fica abaixo de 94%; sem ela (ou a 12 m/s) sai', function () {
  var M = FX.modoGalope;
  assert.strictEqual(M({ modo: 'esforco', t: 1 }, 14, 17, 0.1, true).modo, 'esforco');   // 82% com Garra: fica
  assert.strictEqual(M({ modo: 'esforco', t: 1 }, 14, 17, 0.1, false).modo, 'galope');   // a Garra acabou: sai pela regra dos 94%
  assert.strictEqual(M({ modo: 'esforco', t: 1 }, 16.1, 17, 0.1, false).modo, 'esforco'); // 94,7% sem Garra: a histerese de antes
  assert.strictEqual(M({ modo: 'esforco', t: 1 }, 12, 17, 0.1, true).modo, 'galope');    // Garra, mas a 12 m/s: sai
});
test('troca de galope: a Garra também respeita os 0,7 s mínimos em cada modo', function () {
  var M = FX.modoGalope, e = { modo: 'galope', t: 0 };
  e = M(e, 15, 17, 0.3, true); assert.strictEqual(e.modo, 'galope');                      // 0,3 s: ainda não
  e = M(e, 15, 17, 0.4, true); assert.strictEqual(e.modo, 'esforco'); assert.ok(e.t < 1e-9);
  e = M(e, 15, 17, 0.5, false); assert.strictEqual(e.modo, 'esforco');                    // 0,5 s no esforço: ainda não
  e = M(e, 15, 17, 0.3, false); assert.strictEqual(e.modo, 'galope');                     // 0,8 s e sem Garra: sai
});
// cadência "real" (revisão do galope, 2026-12-06): passadas por segundo como um cavalo de verdade, sem depender da câmera
test('cadência real: ~2,3 passadas/s no cruzeiro (15 a 17 m/s) e no máximo 2,75 no esforço', function () {
  var P = FX.passadasReais;
  [15, 16, 17].forEach(function (v) { assert.ok(P(v, false) >= 2.25 && P(v, false) <= 2.4, v + ' m/s: ' + P(v, false)); });
  assert.ok(Math.abs(P(14, false) - 2.25) < 1e-9);
  for (var v = 0; v <= 40; v += 0.5) {
    assert.ok(P(v, false) <= 2.6 + 1e-9, 'cruzeiro a ' + v);
    assert.ok(P(v, true) <= 2.75, 'esforço a ' + v + ': ' + P(v, true));
    assert.ok(P(v, true) >= P(v, false), 'o esforço nunca é mais lento');
  }
  assert.ok(Math.abs(P(30, true) - 2.6 * 1.05) < 1e-9);       // o teto, com os 5% do esforço
  assert.ok(Math.abs(P(8, false) - 2.04) < 1e-9);             // 2,25 − 0,035 × 6
  assert.ok(Math.abs(P(6, false) - 2.0) < 1e-9);              // o piso
});
test('cadência real: só cresce com a velocidade e desce abaixo de 6 m/s (não galopa no lugar)', function () {
  var P = FX.passadasReais, ant = 0;
  for (var v = 0; v <= 30; v += 0.25) { assert.ok(P(v, false) >= ant - 1e-9, 'desceu em ' + v); ant = P(v, false); }
  assert.ok(Math.abs(P(3, false) - 1.0) < 1e-9);              // metade de 6 m/s: metade do piso
  assert.ok(Math.abs(P(0.5, false) - 0.8) < 1e-9);            // nunca abaixo de 40% do piso
  assert.ok(Math.abs(P(0, false) - 0.8) < 1e-9);
  assert.strictEqual(P(NaN, false), P(0, false));
});

// ponte entre as posturas (2026-12-07): o desenho da troca cruzeiro ↔ esforço espera a suspensão (q = 9) e passa por 5
// quadros com ação sobreposta; a cadência vai de um ritmo ao outro junto; reversão no meio volta pela ponte
var INFO_PONTE = { inicio: 9, quadros: 5, frames: 12 };
// roda a máquina de postura: q0 = quadro inicial, passos = [{ alvo, n (quadros do molde), dq (avanço por tique) }]
function rodaPostura(q0, passos, e) {
  var P = FX.posturaGalope, fase = q0, L = [];
  e = e || P(null, 'galope', q0, INFO_PONTE);
  passos.forEach(function (p) {
    var dq = p.dq || 0.5;
    for (var t = 0; t < p.n / dq - 1e-9; t++) {
      fase += dq;
      var q = Math.floor(fase + 1e-9) % 12;
      e = P(e, p.alvo, q, INFO_PONTE);
      L.push({ q: q, ciclo: FX.posturaCiclo(e), k: e.k, nivel: FX.nivelPostura(e), alvo: p.alvo });
    }
  });
  return { e: e, L: L };
}
test('ponte: os níveis da ação sobreposta (corpo, pescoço liderando, jóquei atrasado; na volta o jóquei sobe primeiro)', function () {
  var N = FX.PONTE_NIVEIS;
  assert.deepStrictEqual(N.ida.map(function (n) { return n[0]; }), [0.12, 0.32, 0.55, 0.78, 0.94]);
  N.ida.forEach(function (n, k) { assert.ok(n[1] >= n[0] && n[2] <= n[0], 'ida ' + k); if (k) assert.ok(n[0] > N.ida[k - 1][0] && n[1] >= N.ida[k - 1][1] && n[2] >= N.ida[k - 1][2], 'ida sobe ' + k); });
  assert.strictEqual(N.ida[0][1], 0.25); assert.strictEqual(N.ida[4][1], 1); assert.strictEqual(N.ida[0][2], 0); assert.strictEqual(N.ida[4][2], 0.88);
  N.volta.forEach(function (n, k) { assert.ok(n[2] <= n[0], 'volta ' + k + ': o jóquei se ergue antes do corpo'); if (k) assert.ok(n[0] < N.volta[k - 1][0], 'volta desce ' + k); });
});
test('ponte: a troca só começa quando a fase chega à suspensão (q = 9) e passa pelos 5 quadros, nas fases 9, 10, 11, 0 e 1', function () {
  // o modo muda no quadro 3: o desenho fica no cruzeiro até o 9
  var r = rodaPostura(2.2, [{ alvo: 'esforco', n: 20 }]);
  var pr = r.L.findIndex(function (x) { return x.ciclo !== 'galope'; });
  assert.strictEqual(r.L[pr].q, 9); assert.strictEqual(r.L[pr].ciclo, 'ponte-ida'); assert.strictEqual(r.L[pr].k, 0);
  var vistos = []; r.L.forEach(function (x) { if (x.ciclo === 'ponte-ida' && vistos.indexOf(x.k) < 0) vistos.push(x.k); });
  assert.deepStrictEqual(vistos, [0, 1, 2, 3, 4]);
  r.L.forEach(function (x) { if (x.ciclo === 'ponte-ida') assert.strictEqual(x.q, (9 + x.k) % 12); });
  assert.strictEqual(r.e.ciclo, 'esforco'); assert.strictEqual(r.e.ponte, null);
  var dep = r.L.findIndex(function (x) { return x.ciclo === 'esforco'; });
  assert.strictEqual(r.L[dep].q, 2, 'depois da ponte, o esforço segue da fase 2');
  // e a volta, também do 9
  var v = rodaPostura(2.2, [{ alvo: 'galope', n: 20 }], r.e);
  var pv = v.L.findIndex(function (x) { return x.ciclo !== 'esforco'; });
  assert.strictEqual(v.L[pv].q, 9); assert.strictEqual(v.L[pv].ciclo, 'ponte-volta');
  assert.strictEqual(v.e.ciclo, 'galope');
});
test('ponte: o modo pedido já na suspensão começa no quadro 0 da ponte; pedido no meio da janela espera o próximo 9', function () {
  var P = FX.posturaGalope, e = P(null, 'galope', 9, INFO_PONTE);
  e = P(e, 'esforco', 9, INFO_PONTE); assert.strictEqual(FX.posturaCiclo(e), 'ponte-ida'); assert.strictEqual(e.k, 0);
  var f = P(null, 'galope', 10, INFO_PONTE);
  f = P(f, 'esforco', 11, INFO_PONTE); assert.strictEqual(FX.posturaCiclo(f), 'galope', 'no 11 não começa (só no 9)');
  f = P(f, 'esforco', 0, INFO_PONTE); assert.strictEqual(FX.posturaCiclo(f), 'galope');
});
test('ponte: cadência alta que pula o 9 entra na ponte pelo quadro em que caiu, nunca no meio da janela por pedido atrasado', function () {
  var P = FX.posturaGalope, e = P(P(null, 'galope', 8, INFO_PONTE), 'esforco', 8, INFO_PONTE);
  e = P(e, 'esforco', 10, INFO_PONTE);
  assert.strictEqual(FX.posturaCiclo(e), 'ponte-ida'); assert.strictEqual(e.k, 1);
});
test('ponte: sem ponte no molde (info null) a troca é a de antes, na hora', function () {
  var e = FX.posturaGalope(null, 'galope', 3, null);
  e = FX.posturaGalope(e, 'esforco', 4, null);
  assert.strictEqual(FX.posturaCiclo(e), 'esforco');
});
test('ponte: reversão no meio volta pela ponte a partir do quadro atual, sem travar e sem quadro fora da fase', function () {
  var N = FX.PONTE_NIVEIS;
  for (var kRev = 0; kRev < 5; kRev++) {
    // ida até o quadro kRev e o modo volta ao cruzeiro
    var r = rodaPostura(8.2, [{ alvo: 'esforco', n: 1 + kRev }, { alvo: 'galope', n: 30 }]);
    var ant = null, niveis = [];
    r.L.forEach(function (x) {
      if (x.ciclo.indexOf('ponte') === 0) assert.strictEqual(x.q, (9 + x.k) % 12, 'kRev ' + kRev + ': quadro da ponte fora da fase');
      var trio = x.ciclo === 'galope' ? [0, 0, 0] : x.ciclo === 'esforco' ? [1, 1, 1] : N[x.ciclo.slice(6)][x.k];
      if (ant && (x.q !== ant.q)) {
        var pulo = Math.max(Math.abs(trio[0] - ant.t[0]), Math.abs(trio[1] - ant.t[1]), Math.abs(trio[2] - ant.t[2]));
        assert.ok(pulo <= 0.5 + 1e-9 || (ant.c === 'ponte-ida' && x.c === 'esforco') || (ant.c === 'ponte-volta' && x.c === 'galope'), 'kRev ' + kRev + ': pulo de ' + pulo + ' de ' + ant.c + ' para ' + x.ciclo);
      }
      ant = { q: x.q, t: trio, c: x.ciclo }; niveis.push(x.nivel);
    });
    assert.strictEqual(r.e.ciclo, 'galope', 'kRev ' + kRev + ': termina no cruzeiro'); assert.strictEqual(r.e.ponte, null);
  }
  // reversão cedo (no quadro 2 da ida, nível 0,55): desce pelo quadro 3 da volta (0,22) e pelo 4 (0,06)
  var c = rodaPostura(8.2, [{ alvo: 'esforco', n: 3 }, { alvo: 'galope', n: 6 }]);
  var seq = []; c.L.forEach(function (x) { var s = x.ciclo + (x.k >= 0 ? x.k : ''); if (seq[seq.length - 1] !== s) seq.push(s); });
  assert.deepStrictEqual(seq.slice(0, 7), ['galope', 'ponte-ida0', 'ponte-ida1', 'ponte-ida2', 'ponte-volta3', 'ponte-volta4', 'galope']);
  // reversão tarde (no quadro 3, 0,78): termina a ida e volta pela ponte na próxima suspensão
  var t = rodaPostura(8.2, [{ alvo: 'esforco', n: 4 }, { alvo: 'galope', n: 20 }]);
  var s2 = []; t.L.forEach(function (x) { var s = x.ciclo + (x.k >= 0 ? x.k : ''); if (s2[s2.length - 1] !== s) s2.push(s); });
  assert.deepStrictEqual(s2.slice(0, 8), ['galope', 'ponte-ida0', 'ponte-ida1', 'ponte-ida2', 'ponte-ida3', 'ponte-ida4', 'esforco', 'ponte-volta0']);
});
test('ponte: ida e volta rápidas (histerese com os 0,7 s mínimos, várias cadências) nunca travam nem saem da fase', function () {
  [0.2, 0.5, 1, 1.6].forEach(function (dq) {
    var passos = [];
    for (var i = 0; i < 12; i++) passos.push({ alvo: i % 2 ? 'galope' : 'esforco', n: 3 + (i * 5) % 11, dq: dq });
    passos.push({ alvo: 'galope', n: 40, dq: dq });
    var r = rodaPostura(0.3, passos);
    r.L.forEach(function (x) { if (x.ciclo.indexOf('ponte') === 0) assert.strictEqual(x.q, (9 + x.k) % 12, 'dq ' + dq); });
    assert.strictEqual(FX.posturaCiclo(r.e), 'galope', 'dq ' + dq + ': assenta no cruzeiro');
  });
});
test('ponte: passo para trás (corrida solo) antes do começo desfaz a ponte', function () {
  var P = FX.posturaGalope, e = P(P(null, 'galope', 8, INFO_PONTE), 'esforco', 9, INFO_PONTE);
  assert.strictEqual(FX.posturaCiclo(e), 'ponte-ida');
  e = P(e, 'esforco', 8, INFO_PONTE);
  assert.strictEqual(FX.posturaCiclo(e), 'galope');
});
test('ponte: a cadência vai de um ritmo ao outro ao longo da ponte, sem degrau maior que 5% (era 16%)', function () {
  // o ritmo do esforço na cadência "meio" é ~16% mais lento (a passada maior); taxa = lerp pelo nível do corpo
  var r = rodaPostura(8.2, [{ alvo: 'esforco', n: 12 }, { alvo: 'galope', n: 24 }]), taxa = function (nv) { return 1 + (0.84 - 1) * nv; };
  var maior = 0;
  for (var i = 1; i < r.L.length; i++) maior = Math.max(maior, Math.abs(taxa(r.L[i].nivel) / taxa(r.L[i - 1].nivel) - 1));
  assert.ok(maior <= 0.05, 'degrau de ' + (100 * maior).toFixed(1) + '%');
  assert.ok(Math.abs(FX.passadasReais(16, 0.5) - (FX.passadasReais(16, false) + FX.passadasReais(16, true)) / 2) < 1e-9, 'real: o nível no meio dá o ritmo do meio');
  assert.strictEqual(FX.passadasReais(16, 1), FX.passadasReais(16, true));
  assert.strictEqual(FX.passadasReais(16, 0), FX.passadasReais(16, false));
});

// ---------------------------------------------------------------------------------------------------------------------
// Clima e efeitos na escala do cavalo de 96 px (P0 de cenário e clima, 2026-12-07). Na Grade 2 a pista tem 2 px do
// aparelho por pixel de arte no celular em pé; os efeitos foram desenhados para a caixa 40×32 do cavalo antigo e ficaram
// com 1 px de pista (0,67 px de CSS). O grão do mundo (FX.GRAO) é o pixel de efeito, em pixels da pista.
section('clima e efeitos na escala do cavalo de 96 px');
// as telas da Grade 2 medidas no jogo: buffer da pista (px de arte), faixa das raias, px do aparelho por px da pista e DPR
var TELAS_G2 = {
  celular: { W: 585, H: 760, laneTop: 330, trackBottom: 738, sTela: 2, dpr: 3 },
  pc: { W: 560, H: 399, laneTop: 178, trackBottom: 377, sTela: 2, dpr: 1 }
};
function natG2(tela, extra) {
  var T = TELAS_G2[tela], o = { W: T.W, H: T.H, P: FX.GRAO, laneTop: T.laneTop, trackBottom: T.trackBottom, seed: 4242, paleta: true, surface: 'grama' }, k;
  for (k in extra) o[k] = extra[k];
  return o;
}
test('grão do mundo: 2 px da pista por pixel de efeito; no celular em pé a partícula tem pelo menos 1 px de CSS', function () {
  assert.strictEqual(FX.GRAO, 2);
  Object.keys(TELAS_G2).forEach(function (k) {
    var T = TELAS_G2[k];
    assert.ok(FX.GRAO * T.sTela / T.dpr >= 1, k + ': ' + (FX.GRAO * T.sTela / T.dpr).toFixed(2) + ' px de CSS');
  });
});
test('partículas da chuva, dos respingos e das folhas: lados de pelo menos 1 grão, na grade do grão', function () {
  ['celular', 'pc'].forEach(function (tela) {
    [0.4, 1.7, 3.3].forEach(function (t) {
      var d = desenha(natG2(tela, { weather: 'chuva', wind: VENTANIA, t: t }));
      assert.ok(d.st.pingos > 20 && d.c.rects.length > 0, tela + ' desenhou');
      d.c.rects.forEach(function (r) {
        if (r.w >= natG2(tela).W) return;   // o clarão do relâmpago (tela inteira)
        assert.ok(r.w >= FX.GRAO && r.h >= FX.GRAO, tela + ' partícula menor que o grão: ' + JSON.stringify(r));
        assert.ok(r.w % FX.GRAO === 0 && r.h % FX.GRAO === 0 && r.x % FX.GRAO === 0, tela + ' fora da grade do grão: ' + JSON.stringify(r));
      });
    });
  });
});
test('chuva no orçamento do guia §9: pingos + respingos + folhas ≤ 150 por quadro e ≤ 450 fillRect (celular e PC)', function () {
  ['celular', 'pc'].forEach(function (tela) {
    var pior = 0, piorR = 0;
    for (var t = 0; t < 6; t += 0.19) {
      FX.resetStats(true);
      var c = ctxNat(), o = natG2(tela, { weather: 'chuva', wind: VENTANIA, t: t });
      o.camada = 'tras'; FX.drawNature(c, o); o.camada = 'frente'; FX.drawNature(c, o);
      var n = FX._stats.natureza, part = n.pingos + n.respingos + n.folhas;
      pior = Math.max(pior, part); piorR = Math.max(piorR, c.rects.length);
    }
    assert.ok(pior <= 150, tela + ': ' + pior + ' partículas no pior quadro');
    assert.ok(piorR <= 450, tela + ': ' + piorR + ' fillRect no pior quadro');
    assert.ok(pior >= 60, tela + ': ainda chove (' + pior + ')');
  });
});
test('chuva: o JavaScript do quadro (as duas camadas) custa menos de 0,25 ms no Node, celular e PC', function () {
  ['celular', 'pc'].forEach(function (tela) {
    var c = { fillRect: function () {}, drawImage: function () {}, save: function () {}, restore: function () {}, fillStyle: '' };
    var o = natG2(tela, { weather: 'chuva', wind: VENTANIA }), N = 400, t0;
    for (var a = 0; a < 50; a++) { o.t = a / 60; o.camada = 'tras'; FX.drawNature(c, o); o.camada = 'frente'; FX.drawNature(c, o); }
    t0 = process.hrtime.bigint();
    for (var q = 0; q < N; q++) { o.t = q / 60; o.camada = 'tras'; FX.drawNature(c, o); o.camada = 'frente'; FX.drawNature(c, o); }
    var ms = Number(process.hrtime.bigint() - t0) / 1e6 / N;
    assert.ok(ms < 0.25, tela + ': ' + ms.toFixed(3) + ' ms por quadro');
  });
});
// âncoras do cavalo do lote 96 (padrão, galope, medidas no jogo com Sprites.anchorsFor, px de arte a partir do canto do
// sprite): a garupa e o focinho; o corpo tem ~100 px entre os dois (a caixa 40×32 antiga tinha 30)
var AN96 = { rear: [-62, 12], nose: [38, 8], saddle: [-17, 2] };
function caixaDe(rects) {
  var b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  rects.forEach(function (r) { b.x0 = Math.min(b.x0, r.x); b.x1 = Math.max(b.x1, r.x + r.w); b.y0 = Math.min(b.y0, r.y); b.y1 = Math.max(b.y1, r.y + r.h); });
  return b;
}
test('aura de tipo proporcional ao cavalo de 96 px: ≥ 60% do corpo, presa a ele e com o chão nos cascos', function () {
  var x = 300, feetY = 400, corpo = AN96.nose[0] - AN96.rear[0];
  var pos = FX.auraNoCavalo(AN96, x, feetY, FX.GRAO);
  assert.strictEqual(pos.escala, FX.GRAO);
  ['fogo', 'grama', 'agua'].forEach(function (el) {
    var larg = 0;
    for (var t = 0; t < 3; t += 0.1) {
      var c = ctxFalso();
      FX.drawTypeAura(c, el, pos.x, pos.y, pos.escala, t, false);
      var b = caixaDe(c.rects);
      larg = Math.max(larg, b.x1 - b.x0);
      // presa ao corpo (a onda da Água fica atrás, mas metade dela ainda sob a garupa): cobre ≥ 30% do corpo
      var cobre = Math.min(b.x1, x + AN96.nose[0]) - Math.max(b.x0, x + AN96.rear[0]);
      assert.ok(cobre >= 0.3 * corpo, el + ': longe do corpo ' + JSON.stringify(b) + ' (cobre ' + cobre + ')');
    }
    assert.ok(larg >= 0.6 * corpo, el + ': aura de ' + larg + ' px para um corpo de ' + corpo);
    // a faixa do contorno (a linha do chão da aura, AURA.chao) acaba nos cascos
    var r0 = ctxFalso(); FX.drawTypeAura(r0, el, pos.x, pos.y, pos.escala, 0, true);
    var linha = pos.y + FX.AURA.chao * pos.escala;
    var chao = r0.rects.filter(function (r) { return r.y <= linha && r.y + r.h > linha; });
    assert.ok(chao.length, el + ': contorno na linha do chão');
    assert.strictEqual(pos.y + (FX.AURA.chao + 1) * pos.escala, feetY, el + ': a linha do chão termina nos cascos');
  });
  // sem âncoras (o sprite por código, 40 × 32): o meio da caixa antiga
  var sem = FX.auraNoCavalo(null, 100, 132, 1);
  assert.deepStrictEqual([sem.x, sem.y, sem.escala], [100, 100, 1]);
});
test('névoa com volume: bancos de névoa altos (≥ 16 px) na pista e no fundo, em pontilhado sólido da paleta', function () {
  ['celular', 'pc'].forEach(function (tela) {
    var T = TELAS_G2[tela];
    FX.resetStats(true);
    var c = ctxNat(), o = natG2(tela, { weather: 'nevoa', wind: BRISA, t: 2.5, camada: 'tras' });
    FX.drawNature(c, o); FX.drawFogFront(c, o);
    assert.ok(FX._stats.natureza.nevoa >= 3 && FX._stats.natureza.nevoaFrente >= 3, tela + ': bancos ' + JSON.stringify(FX._stats.natureza));
    // com a paleta, nada de alfa: só imagens de pontilhado (drawImage) ou retângulos sólidos
    c.rects.forEach(function (r) { assert.ok(/^#[0-9a-f]{6}$/i.test(r.cor) && r.a === 1, tela + ': névoa translúcida ' + JSON.stringify(r)); });
    // a altura coberta: o miolo de cada banco (no navegador, drawImage do pontilhado; no Node, sem canvas, o retângulo
    // sólido do miolo) tem pelo menos 16 px de pista
    var faixas = c.imgs.filter(function (im) { return im.args.length >= 9; }).map(function (im) { return { y: im.args[6], h: im.args[8] }; })
      .concat(c.rects.map(function (r) { return { y: r.y, h: r.h }; }));
    var alto = faixas.reduce(function (a, f) { return Math.max(a, f.h); }, 0);
    assert.ok(alto >= 8 * FX.GRAO, tela + ': faixa mais alta ' + alto);
    var cobre = {};
    faixas.forEach(function (f) { for (var y = f.y; y < f.y + f.h; y++) cobre[y] = 1; });
    var linhasPista = 0;
    for (var y = T.laneTop; y < T.trackBottom; y++) if (cobre[y]) linhasPista++;
    assert.ok(linhasPista >= 0.3 * (T.trackBottom - T.laneTop), tela + ': a névoa cobre ' + linhasPista + ' linhas da pista');
  });
});

section('cenário na escala do cavalo de 96 px (P0 de 2026-12-07)');
var SPC = require('../src/sprites.js');
// L* (CIELAB, D65) de um hex
function lEstrela(hex) {
  var n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
    v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  var Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : Y * 24389 / 27;
}
// L* médio do céu (cada faixa pesada pelas linhas que ocupa) e o da faixa mais escura
function luzDoCeu(clima, alto) {
  var cores = SPC.coresDoCeu(clima), lim = SPC.faixasDoCeu(alto), soma = 0, min = 100;
  for (var i = 0; i < 4; i++) {
    var y0 = i === 0 ? 0 : Math.max(0, lim[i]), y1 = i < 3 ? Math.max(0, lim[i + 1]) : alto, L = lEstrela(cores[i]);
    if (y1 <= y0) continue;
    soma += L * (y1 - y0); min = Math.min(min, L);
  }
  return { media: soma / alto, min: min };
}
test('céu de dia no nublado e na chuva: L* médio ≥ 45 e nenhuma faixa abaixo de 35 (era #323353, L* 23: céu de noite)', function () {
  ['nublado', 'chuva'].forEach(function (cl) {
    [128, 330].forEach(function (alto) {
      var l = luzDoCeu(cl, alto);
      assert.ok(l.media >= 45, cl + ' ' + alto + ': L* médio ' + l.media.toFixed(1));
      assert.ok(l.min >= 35, cl + ' ' + alto + ': faixa mais escura L* ' + l.min.toFixed(1));
    });
    // continua mais escuro que o sol (o clima ainda se lê no céu)
    assert.ok(luzDoCeu(cl, 330).media < luzDoCeu('sol', 330).media + 12, cl + ': não fica mais claro que o sol');
  });
  assert.ok(luzDoCeu('chuva', 330).media < luzDoCeu('nublado', 330).media, 'a chuva é mais escura que o nublado');
});
test('céu alto (celular em pé): as 4 faixas esticam (até 3×) e nenhuma passa de 40% do céu; até 128 de altura, as de sempre', function () {
  assert.deepStrictEqual(SPC.faixasDoCeu(128), [0, 26, 64, 100]);
  [256, 300, 330, 380].forEach(function (alto) {
    var lim = SPC.faixasDoCeu(alto), ini = [0, lim[1], lim[2], lim[3]], fim = [lim[1], lim[2], lim[3], alto];
    for (var i = 0; i < 4; i++) assert.ok(fim[i] - ini[i] <= 0.4 * alto, alto + ': faixa ' + i + ' com ' + (fim[i] - ini[i]) + ' linhas');
  });
});
test('sol acima da faixa das nuvens (lt − 110) e fora da caixa do HUD, no celular e no PC', function () {
  var casos = [[330, 585, { w: 186, h: 116 }], [178, 560, { w: 176, h: 87 }], [178, 560, null], [250, 400, { w: 400, h: 15 }]];
  casos.forEach(function (c) {
    var s = SPC.solNoCeu(c[0], c[1], c[2]), nome = 'lt ' + c[0] + ' hud ' + JSON.stringify(c[2]);
    assert.strictEqual(s.frente, false, nome + ': atrás das nuvens não, por cima delas também não: acima');
    assert.ok(s.y >= 0 && s.y + 25 <= c[0] - 110, nome + ': sol em y ' + s.y + '..' + (s.y + 25));
    assert.ok(s.x >= 0 && s.x + 25 <= c[1], nome + ': sol dentro da tela');
    if (c[2]) assert.ok(s.x >= c[2].w || s.y >= c[2].h, nome + ': sol sob o HUD ' + JSON.stringify(s));
  });
  assert.strictEqual(SPC.solNoCeu(120, 560, null).frente, true, 'céu baixo: o lugar de antes, por cima das nuvens');
  // céu baixo com o HUD (PC 1920 × 1080: lt 118, HUD de 176 × 87): por cima das nuvens e à direita do HUD
  var sb = SPC.solNoCeu(118, 560, { w: 176, h: 87 });
  assert.ok(sb.frente && sb.x >= 176 && sb.x + 25 <= 560 && sb.y >= 0, 'céu baixo fora do HUD ' + JSON.stringify(sb));
});
test('placas numa escala de pixel só: o pixel da placa é o da pista (detalhes de 1 P), tudo na grade de P', function () {
  [1, 2].forEach(function (P) {
    ['g7', 'g11'].forEach(function (f) {
      var rects = [], c = { fillStyle: '', fillRect: function (x, y, w, h) { rects.push([x, y, w, h]); }, drawImage: function () { throw new Error('placa por imagem'); } };
      var cx = 101 * P, top = 40 * P, b = SPC._drawBoard(c, cx, top, '200m', P, '#ffffff', '#2e222f', f);
      assert.ok(rects.length > 10, f + ' P ' + P + ': desenhou a placa');
      // (o x da placa vem do poste: a grade é a do tamanho dos retângulos e da distância à borda da placa)
      rects.forEach(function (r) { [r[0] - b.x, r[1] - b.y, r[2], r[3]].forEach(function (v) { assert.strictEqual(((v % P) + P) % P, 0, f + ' P ' + P + ': fora da grade ' + r); }); });
      assert.ok(rects.some(function (r) { return r[2] === P || r[3] === P; }), f + ' P ' + P + ': nenhum detalhe de 1 pixel da pista');
      assert.strictEqual(b.h, SPC.alturaPlaca(f) * P, f + ': altura');
      if (f === 'g11') assert.strictEqual(b.y + b.h, top + 9 * P, 'g11: o pé da placa fica onde o da placa de antes (top + 9P)');
    });
  });
  assert.ok(SPC.alturaFonte('g11') >= 1.5 * SPC.alturaFonte('g7'), 'a letra da g11 é ≥ 1,5× a da g7 (a placa não encolhe sem ampliar o pixel)');
});
test('subida e curva: a escala kHud multiplica a altura do morro e o teto continua valendo', function () {
  var hills = [[100, 400]], pico = 100 + 300 * 0.9 - 1;
  var h1 = SPC.hillLiftAt(pico, hills), h2 = SPC.hillLiftAt(pico, hills, null, 2), h15 = SPC.hillLiftAt(pico, hills, null, 1.5);
  assert.ok(h1 > 10, 'o morro sobe');
  assert.ok(Math.abs(h2 - 2 * h1) <= 1, 'escala 2: ' + h2 + ' vs ' + h1);
  assert.ok(Math.abs(h15 - 1.5 * h1) <= 2, 'escala 1,5: ' + h15 + ' vs ' + h1);
  // em degraus de round(escala) px: o relevo tem o mesmo número de trechos de colunas de antes (teto de chamadas)
  for (var mm = 101; mm < 400; mm += 7) {
    assert.strictEqual(SPC.hillLiftAt(mm, hills, null, 2) % 2, 0, 'degrau de 2 em ' + mm);
    assert.strictEqual(SPC.hillLiftAt(mm, hills, null, 1.5) % 2, 0, 'degrau de 2 (1,5) em ' + mm);
  }
  assert.ok(SPC.hillLiftAt(pico, hills, 30, 2) <= 30, 'o teto (maxLift) vale com a escala');
  assert.strictEqual(SPC.hillLiftAt(pico, hills, null, 0), h1, 'escala inválida: 1');
  // o jogo manda curveScale até kHud e o teto do arco cresce junto (layout: CURVA.tela × kH)
  var txt = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'sprites.js'), 'utf8');
  // (decisão B de 2026-12-07: os degraus são passoGrao(curveScale, mundo), múltiplos do grão do cenário)
  assert.ok(/var escArco = o\.curveScale >= 0 \? \+o\.curveScale : 1, passoArco = passoGrao\(escArco, mundo\);/.test(txt), 'drawTrack aceita curveScale > 1, em degraus');
  var gtxt = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'game.js'), 'utf8');
  assert.ok(/arcoK: clamp\([^\n]*Math\.round\(FX\.CURVA\.tela \* kH\)\)/.test(gtxt), 'layout: arcoK até kH');
  assert.ok(/maxLift: clamp\(top - hudHP - 12, 4, Math\.round\(24 \* kH\)\)/.test(gtxt), 'layout: teto da subida × kH');
});
// as colunas que um contexto falso recebeu: tela x → [coluna da imagem, espelhada?]
function colunasDesenhadas(fn) {
  var mapa = {}, pilha = [], T = { tx: 0, sx: 1 };
  var c = {
    save: function () { pilha.push({ tx: T.tx, sx: T.sx }); }, restore: function () { T = pilha.pop(); },
    translate: function (x) { T.tx += T.sx * x; }, scale: function (x) { T.sx *= x; },
    drawImage: function (img) {
      var a = [].slice.call(arguments, 1), sx, sw, dx, dw;
      if (a.length >= 8) { sx = a[0]; sw = a[2]; dx = a[4]; dw = a[6]; } else { sx = 0; sw = img.width; dx = a[0]; dw = a[2]; }
      assert.strictEqual(sw, dw, 'sem esticar');
      for (var i = 0; i < dw; i++) {
        var X = T.sx > 0 ? T.tx + dx + i : T.tx - dx - i - 1;
        if (X >= 0 && X < 2000) { assert.ok(!mapa[X], 'coluna ' + X + ' desenhada duas vezes'); mapa[X] = [sx + i, T.sx < 0]; }
      }
    }
  };
  fn(c);
  return mapa;
}
test('ladrilho de 384 sem repetição dentro da tela: cópias alternadas espelhadas (período 768), contínuas, e o recorte por colunas igual', function () {
  var img = { width: 384, height: 10 };
  [0, 17.4, 383, 384, 500, 767.9, 1234.5].forEach(function (d) {
    var W = 585, rep = colunasDesenhadas(function (c) { SPC._camadaRepetida(c, img, d, 0, W, 1, true); });
    var vistos = {};
    for (var x = 0; x < W; x++) {
      assert.ok(rep[x], 'd ' + d + ': coluna ' + x + ' vazia');
      var k = rep[x].join();
      assert.ok(!vistos[k], 'd ' + d + ': a coluna ' + k + ' da imagem aparece duas vezes na tela (x ' + vistos[k] + ' e ' + x + ')');
      vistos[k] = x;
      if (x) {   // emenda contínua: a coluna vizinha da imagem, ou a mesma da ponta (direta ↔ espelhada)
        var a = rep[x - 1], b = rep[x], dif = b[0] - a[0];
        assert.ok(a[1] === b[1] ? dif === (a[1] ? -1 : 1) : a[0] === b[0], 'd ' + d + ': emenda em ' + x + ' ' + a + ' → ' + b);
      }
    }
    // o recorte de colunas (o arco das curvas) põe as mesmas colunas da imagem
    var col = colunasDesenhadas(function (c) { SPC._camadaColunas(c, img, d, 0, 100, 500, 1, true); });
    for (var x2 = 100; x2 < 500; x2++) assert.deepStrictEqual(col[x2], rep[x2], 'd ' + d + ': colunas em ' + x2);
  });
  // sem espelho: o de antes (período 384)
  var sem = colunasDesenhadas(function (c) { SPC._camadaRepetida(c, img, 10, 0, 585, 1, false); });
  assert.deepStrictEqual(sem[0], [10, false]); assert.deepStrictEqual(sem[374], [0, false]); assert.deepStrictEqual(sem[384], [10, false]);
});
test('região viva acompanha o espelho: o rotor, a fumaça e as nuvens com período 768 (fonte do ambiente.js)', function () {
  var txt = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'ambiente.js'), 'utf8');
  assert.ok(/x \+= s\.espelho \? 768 : 384/.test(txt), 'rotor do planalto');
  assert.ok(/x \+ 767 - MR\.x - hw/.test(txt), 'rotor na cópia espelhada');
  assert.ok(/var xe = x \+ 767 - 2 \* p\.o\[k\]/.test(txt), 'partículas na cópia espelhada');
  assert.ok(/rep\(ctx, s\.nuvemAlta, desloc \* 0\.6, y, W, P_, s\.espelho\)/.test(txt), 'nuvens vivas');
});

section('cenário no grão do mundo e raia R3 (decisões B e R3 do Vinicius, 2026-12-07)');
// as medidas das telas de referência (lidas no navegador no HEAD 3355f4a4): HUD de 58 px de arte da interface; PC 1920 × 1080
// @1 (pista de 2 px, HUD de 3: kH 1,5, 399 de altura) e celular 390 × 844 @3 (pista de 2, HUD de 4: kH 2, ≥ 708 de altura)
var TELAS_REF = {
  pc: { artH: 399, hudH: 58, hudHP: 87, kH: 1.5, n: 7 },
  cel: { artH: 708, hudH: 58, hudHP: 116, kH: 2, n: 7 }
};
// o desenho das camadas das regiões (altura, 1ª linha com 10% opaca; posicao.meio), medido nas imagens do build
var CAMADAS_REF = {
  cerrado: { hz: { h: 91, topo: 24 }, me: { h: 112, topo: 11, pos: 0 } },
  varzea: { hz: { h: 52, topo: 0 }, me: { h: 112, topo: 9, pos: 28 } },
  planalto: { hz: { h: 70, topo: 0 }, me: { h: 112, topo: 25, pos: 0 } },
  sertao: { hz: { h: 58, topo: 21 }, me: { h: 112, topo: 12, pos: 0 } },
  litoral: { hz: { h: 96, topo: 22 }, me: { h: 112, topo: 6, pos: 0 } }
};
test('R3: teto da raia = 26 × (1 + (k − 1) / 2) (celular 39, PC 33; kH 1: 26)', function () {
  assert.strictEqual(FX.tetoRaia(1), 26);
  assert.strictEqual(FX.tetoRaia(1.5), 33);
  assert.strictEqual(FX.tetoRaia(2), 39);
  assert.strictEqual(FX.tetoRaia(3), 52);
  assert.strictEqual(FX.tetoRaia(0), 26, 'kH inválido: 1');
});
test('R3 nas telas de referência: raia 33 no PC e 39 no celular; o que a raia perde vira cenário (a cena não encolhe)', function () {
  var pc = FX.raiasDaPista(Object.assign({ grao: FX.GRAO }, TELAS_REF.pc)), cel = FX.raiasDaPista(Object.assign({ grao: FX.GRAO }, TELAS_REF.cel));
  assert.strictEqual(pc.lane, 33, 'PC: ' + JSON.stringify(pc));
  assert.strictEqual(cel.lane, 39, 'celular: ' + JSON.stringify(cel));
  assert.strictEqual(pc.laneR1, 37, 'PC antes (R1): 37');
  assert.strictEqual(cel.laneR1, 52, 'celular antes (R1): 52');
  // o topo sobe n × o que a raia perdeu (PC 118 → 146, celular 322 → 413, num múltiplo do grão: 412)
  assert.strictEqual(pc.top, 146, 'PC: topo');
  assert.strictEqual(cel.top, 412, 'celular: topo');
  [pc, cel].forEach(function (r, i) {
    var T = i ? TELAS_REF.cel : TELAS_REF.pc;
    assert.strictEqual(r.top % FX.GRAO, 0, 'topo no grão');
    assert.ok(r.top + T.n * r.lane + r.bottom <= T.artH, 'cabe na tela');
    assert.ok(r.top >= r.minTop, 'abaixo do HUD');
  });
});
test('R3: o mínimo da raia continua (13 × kH; 12 × kH no compacto) e o teto nunca passa da raia de antes', function () {
  var baixa = FX.raiasDaPista({ artH: 200, hudH: 58, hudHP: 87, kH: 1.5, n: 7, grao: 2 });
  assert.strictEqual(baixa.lane, Math.round(13 * 1.5), 'tela baixa: o piso');
  var comp = FX.raiasDaPista({ artH: 150, hudH: 15, hudHP: 30, kH: 2, n: 8, compact: true, grao: 2 });
  assert.strictEqual(comp.lane, 24, 'compacto: 12 × kH');
  for (var aH = 250; aH <= 900; aH += 37) [1, 1.5, 2].forEach(function (k) {
    var r = FX.raiasDaPista({ artH: aH, hudH: 58, hudHP: Math.ceil(58 * k), kH: k, n: 7, grao: 2 });
    assert.ok(r.lane <= Math.max(FX.tetoRaia(k), Math.round(13 * k)) && r.lane <= r.laneR1, aH + ' kH ' + k + ': ' + JSON.stringify(r));
    assert.ok(r.lane >= Math.round(13 * k), 'piso');
  });
});
test('B: o cenário no grão do mundo (2× o pixel da pista), o arco e a subida na altura de antes, em degraus do grão', function () {
  assert.strictEqual(FX.GRAO, 2);
  var gtxt = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'game.js'), 'utf8');
  var stxt = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'sprites.js'), 'utf8');
  assert.ok(/\n\s+mundo: FX\.GRAO\n\s+\}\);/.test(gtxt), 'a tela manda o grão do mundo ao drawTrack');
  assert.ok(/var Pb = o\.pixel \|\| [^\n]*, mundo = o\.mundo > 1 \? Math\.round\(o\.mundo\) : 1, P = Pb \* mundo;/.test(stxt), 'drawTrack: P = pixel × mundo');
  assert.ok(/SP\.drawSombraCerca\(ctx, W, laneTop, self\.camPx, FX\.GRAO \* S, chaoPista\)/.test(gtxt), 'a sombra da cerca no grão da cerca');
  assert.ok(/self\.placaFonte = kH > 1 && !\(FX\.GRAO > 1\) \? 'g11' : 'g7';/.test(gtxt), 'placa no grão: Galmuri7 com as medidas de sempre');
  assert.ok(/raiasDaPista\(\{ artH: artH, hudH: hudH, hudHP: hudHP, kH: kH, n: n, compact: compact, grao: FX\.GRAO \}\)/.test(gtxt), 'o layout usa o R3');
  // degraus do arco e da subida: round(escala), para cima até um múltiplo do grão
  assert.strictEqual(SPC.passoGrao(1, 2), 2); assert.strictEqual(SPC.passoGrao(1.5, 2), 2); assert.strictEqual(SPC.passoGrao(2, 2), 2);
  assert.strictEqual(SPC.passoGrao(3, 2), 4); assert.strictEqual(SPC.passoGrao(1.5, 1), 2); assert.strictEqual(SPC.passoGrao(0.7, 1), 1);
  var hills = [[100, 400]], pico = 100 + 300 * 0.9 - 1;
  for (var mm = 101; mm < 400; mm += 7) assert.strictEqual(SPC.hillLiftAt(mm, hills, null, 1, 2) % 2, 0, 'subida no grão em ' + mm);
  assert.ok(Math.abs(SPC.hillLiftAt(pico, hills, null, 1.5, 2) - SPC.hillLiftAt(pico, hills, null, 1.5)) <= 0, 'kH 1,5: a mesma altura de antes');
  // os pés dos cavalos (arcoArt) e a pista (arcoEm) no mesmo degrau
  assert.ok(/passo = SP\.passoGrao\(k, FX\.GRAO\)/.test(gtxt), 'arcoArt no degrau da pista');
  ['SP.hillLiftAt(m, hills, lay.maxLift, lay.kHud, FX.GRAO)', 'SP.hillLiftAt(hoofM, hills, lay.maxLift, lay.kHud, FX.GRAO)', 'SP.hillLiftAt(hoof, hills, lay.maxLift, lay.kHud, FX.GRAO)'].forEach(function (k) {
    assert.ok(gtxt.indexOf(k) >= 0, 'subida dos cavalos no grão: ' + k);
  });
});
test('B: céu e horizonte visíveis no PC 1920 × 1080 e no celular 390 × 844 @3, nas 5 regiões', function () {
  ['pc', 'cel'].forEach(function (tela) {
    var r = FX.raiasDaPista(Object.assign({ grao: FX.GRAO }, TELAS_REF[tela])), lt = r.top / FX.GRAO;
    Object.keys(CAMADAS_REF).forEach(function (reg) {
      var C = CAMADAS_REF[reg], F = SPC.fundoNaTela(lt, C.hz, C.me), nome = tela + ' ' + reg + ' ' + JSON.stringify(F);
      var hzTopo = lt - 32 - C.hz.h + C.hz.topo + F.dH, meTopo = lt + 26 + C.me.pos - C.me.h + C.me.topo + F.dM;
      assert.ok(F.dH >= 0 && F.dM >= 0, nome + ': as camadas nunca sobem');
      assert.ok(hzTopo >= SPC.CEU_MIN, nome + ': céu acima do horizonte (' + hzTopo + ' linhas do cenário)');
      // (no lugar de sempre o desenho é o da arte: no sertão o meio já começa acima dos morros e eles aparecem nos vãos)
      if (F.dH) assert.ok(meTopo - hzTopo >= 12, nome + ': o horizonte aparece acima do meio (' + (meTopo - hzTopo) + ')');
      assert.ok(meTopo <= lt - 16 - 8, nome + ': o meio aparece acima da faixa de grama (topo em ' + meTopo + ', grama em ' + (lt - 16) + ')');
      if (tela === 'cel') assert.deepStrictEqual(F, { dH: 0, dM: 0 }, nome + ': com céu bastante, as camadas no lugar de sempre');
    });
  });
  // o sol no céu baixo: inteiro na tela, por cima das nuvens, encostado no horizonte e fora do HUD
  var s = SPC.solBaixo(16, 280, { w: 88, h: 44 });
  assert.ok(s.y >= 0 && s.x >= 88 && s.x + 25 <= 280 && s.frente, JSON.stringify(s));
});

// ---------------------------------------------------------------------------------------------------------------------
// Auras de tipo AO VIVO (escolha do Vinicius em 2026-12-08: Fogo A, Água A, Grama v1; as tiras do PixelLab foram
// aposentadas). A forma de cada quadro sai dos moldes de verdade (Sprites.formaAura nos PNG do lote 96, nos 3 portes, nos
// dois ciclos e nos quadros da ponte, gerados como o build gera: tools/ponte-postura.mjs)
section('auras de tipo ao vivo (partículas)');
var PATH_V = require('path'), FS_V = require('fs'), SPV = require('../src/sprites.js');
var PP_V = require('./ponte-postura.mjs'), PNG_V = require('./png.mjs');
var DIR96V = PATH_V.join(__dirname, '..', 'assets', 'pixellab', 'novos96'), PEL96V = JSON.parse(FS_V.readFileSync(PATH_V.join(DIR96V, 'pelagem.json'), 'utf8')).moldes;
var moldesV = {};
function moldeV(porte) {
  if (moldesV[porte]) return moldesV[porte];
  var J = JSON.parse(FS_V.readFileSync(PATH_V.join(DIR96V, 'molde-' + porte + '-lisa.json'), 'utf8')), pel = PEL96V[porte + '-lisa'];
  var Q = {}, D = { w: J.w, h: J.h, quadros: {} }, foot = 0;
  ['galope', 'esforco'].forEach(function (c) {
    for (var i = 0; i < 12; i++) {
      var d = PNG_V.decodePng(FS_V.readFileSync(PATH_V.join(DIR96V, 'molde-' + porte + '-lisa-' + c + '-' + i + '.png'))), idx = new Uint8Array(J.w * J.h);
      for (var k = 0; k < idx.length; k++) idx[k] = d.rgba[k * 4 + 3] < 128 ? 0 : Math.round(d.rgba[k * 4] / 25);
      var q = pel.quadros[c + '-' + i], a = J.ancoras[c + '-' + i];
      Q[c + '-' + i] = { idx: idx, j: q.j, ancora: a };
      D.quadros[c + '-' + i] = { idx: idx, j: q.j, rot: PP_V.rotulosDe(q.rot, J.w * J.h) };
      foot = Math.max(foot, a.footY);
    }
  });
  var P = PP_V.pontesDoMolde(D);
  PP_V.SENTIDOS.forEach(function (s) { P[s].forEach(function (q, k) { Q['ponte-' + s + '-' + k] = { idx: q.idx, j: q.j, ancora: q.ancora }; }); });
  return (moldesV[porte] = { J: J, Q: Q, foot: foot });
}
var formasV = {};
function formaV(porte, chave) {
  var k = porte + '|' + chave;
  if (formasV[k]) return formasV[k];
  var M = moldeV(porte), q = M.Q[chave];
  return (formasV[k] = SPV.formaAura(q.idx, M.J.w, M.J.h, M.foot, q.ancora, q.j));
}
var CHAVES_V = [];
['galope', 'esforco'].forEach(function (c) { for (var i = 0; i < 12; i++) CHAVES_V.push(c + '-' + i); });
['ida', 'volta'].forEach(function (s) { for (var i = 0; i < 5; i++) CHAVES_V.push('ponte-' + s + '-' + i); });
// a "viva" que a tela monta para um cavalo cujo molde tem o canto em (ox, oy) (S = 1: célula = 2 px = o grão)
function vivaV(porte, chave, o) {
  o = o || {};
  var G = formaV(porte, chave), M = moldeV(porte), ox = o.ox != null ? o.ox : 300, oy = o.oy != null ? o.oy : 200;
  var ciclo = /^esforco/.test(chave) ? 'esforco' : 'galope', q = +chave.split('-').pop();
  return {
    forma: { G: G, ox: ox, oy: oy + G.off, cel: 2, pe: oy + M.foot + 1, F: 12, GF: 6, fase: (q % 12) + 0.5, nome: porte, estado: ciclo, ciclo: ciclo,
      em: function (d) { return formaV(porte, ciclo + '-' + (((Math.floor(q - d) % 12) + 12) % 12)); },
      pousos: function (fq) { return fq % 3 === 0 ? [G.cw >> 1, (G.cw >> 1) - 8] : []; } },
    vChao: o.vChao != null ? o.vChao : 190, taxa: o.taxa != null ? o.taxa : 13, nivel: o.nivel || 0, cam: o.cam != null ? o.cam : 1001,
    max: o.max != null ? o.max : FX.AURA_VIVA.porCavalo, semente: o.semente || 0, usadas: 0
  };
}
function desenhaV(el, V, t, red) {
  var c = ctxFalso(), antes = Math.random;
  Math.random = function () { throw new Error('Math.random na aura'); };
  try {
    FX.resetStats(true);
    c.ok = FX.drawTypeAura(c, el, 0, 0, FX.GRAO, t, !!red, V);
    c.tras = c.rects.length; c.nTras = FX._stats.particulasAura;
    c.nFrente = FX.drawTypeAuraFrente(c, el, V, t, !!red);
    c.part = FX._stats.particulasAura;
  } finally { Math.random = antes; }
  return c;
}
var R64V = {}; Object.keys(R64).forEach(function (h) { R64V['#' + h] = 1; });
test('ao vivo: só fillRect de cor da Resurrect 64, opacos, em células inteiras do grão (o fogo e a água presos ao cavalo, a grama ao chão)', function () {
  ['fogo', 'agua', 'grama'].forEach(function (el) {
    ['esguio', 'padrao', 'robusto'].forEach(function (porte) {
      [0, 0.41, 1.37, 2.9].forEach(function (t) {
        var V = vivaV(porte, 'galope-' + Math.floor(t * 5) % 12, { nivel: t > 2 ? 1 : 0 }), c = desenhaV(el, V, t);
        assert.strictEqual(c.ok, true);
        assert.strictEqual(c.imgs.length, 0, el + ': nada de drawImage');
        assert.ok(c.rects.length > 0, el + ' ' + porte + ' t=' + t + ': desenhou');
        c.rects.forEach(function (r) {
          assert.ok(R64V[r.cor], el + ': cor fora da R64 ' + r.cor);
          assert.strictEqual(r.a, 1, el + ': alfa binário');
          [r.x, r.y, r.w, r.h].forEach(function (v) { assert.ok(Number.isInteger(v), el + ': coordenada inteira ' + v); });
          assert.ok(r.w % FX.GRAO === 0 && r.h === FX.GRAO, el + ': célula do grão ' + JSON.stringify(r));
          var x0 = el === 'grama' ? r.x + V.cam : r.x - V.forma.ox;
          assert.strictEqual(((x0 % FX.GRAO) + FX.GRAO) % FX.GRAO, 0, el + ': fora da grade ' + JSON.stringify(r));
          assert.strictEqual(((r.y - V.forma.oy) % FX.GRAO + FX.GRAO) % FX.GRAO, 0, el + ': fora da grade em y');
        });
      });
    });
  });
});
test('ao vivo: determinístico (hash da partícula, relógio e fase do galope, sem Math.random) e anima', function () {
  ['fogo', 'agua', 'grama'].forEach(function (el) {
    var a = desenhaV(el, vivaV('padrao', 'galope-3'), 5.55), b = desenhaV(el, vivaV('padrao', 'galope-3'), 5.55), c = desenhaV(el, vivaV('padrao', el === 'grama' ? 'galope-4' : 'galope-3'), 5.62);   // (a grama anda com a fase do galope)
    assert.deepStrictEqual(a.rects, b.rects, el + ': o mesmo instante, o mesmo desenho');
    assert.notDeepStrictEqual(a.rects, c.rects, el + ': o desenho anda');
    var r1 = desenhaV(el, vivaV('padrao', 'galope-3', { semente: 1 }), 5.55);
    assert.notDeepStrictEqual(a.rects, r1.rects, el + ': cada raia com o seu sorteio');
  });
});
test('ao vivo: agrupado por cor (um fillStyle por cor, corridas da mesma cor juntas) e as partículas contadas', function () {
  ['fogo', 'agua'].forEach(function (el) {
    var c = desenhaV(el, vivaV('robusto', 'esforco-5', { nivel: 1 }), 3.3), vistas = [], troca = 0;
    c.rects.slice(0, c.tras).forEach(function (r, i) { if (!i || r.cor !== c.rects[i - 1].cor) { troca++; vistas.push(r.cor); } });
    assert.strictEqual(troca, new Set(vistas).size, el + ': cada cor uma vez só');
    assert.ok(c.nTras > 5, el + ': partículas ' + c.nTras);
    assert.ok(FX._stats.auraRects >= c.tras, 'auraRects');
  });
});
test('ao vivo: os brilhos da Água (camada da frente) só no pelo, longe do jóquei, da sela e do contorno, nunca nas patas', function () {
  var total = 0;
  ['esguio', 'padrao', 'robusto'].forEach(function (porte) {
    var M = moldeV(porte), w = M.J.w, h = M.J.h;
    CHAVES_V.forEach(function (chave) {
      var G = formaV(porte, chave), idx = M.Q[chave].idx;
      for (var i = 0; i < G.brilho.length; i += 2) {
        var cx = G.brilho[i], cy = G.brilho[i + 1];
        assert.ok(cy < G.cy + 2, porte + ' ' + chave + ': brilho abaixo do corpo (patas) em ' + cx + ',' + cy);
        for (var py = G.off + 2 * cy - 6; py < G.off + 2 * cy + 8; py++) for (var px = 2 * cx - 6; px < 2 * cx + 8; px++) {
          if (px < 0 || py < 0 || px >= w || py >= h) continue;
          var v = idx[py * w + px], dentro = px >= 2 * cx && px < 2 * cx + 2 && py >= G.off + 2 * cy && py < G.off + 2 * cy + 2;
          if (dentro) assert.ok(v >= 2 && v <= 4, porte + ' ' + chave + ': brilho sobre o papel ' + v + ' (só pelagem e crina)');
          assert.ok(v < 7, porte + ' ' + chave + ': brilho a menos de 4 células do jóquei/sela (papel ' + v + ')');
        }
        total++;
      }
      // e o que a frente desenha sai só dessas células
      [0.3, 1.1, 2.6].forEach(function (t) {
        var V = vivaV(porte, chave, { nivel: 1 }), c = ctxFalso(), ok = {};
        for (var k = 0; k < G.brilho.length; k += 2) ok[G.brilho[k] + ',' + G.brilho[k + 1]] = 1;
        FX.drawTypeAuraFrente(c, 'agua', V, t, false);
        c.rects.forEach(function (r) {
          assert.strictEqual(r.cor, '#ffffff');
          for (var x = r.x; x < r.x + r.w; x += 2) assert.ok(ok[(x - V.forma.ox) / 2 + ',' + (r.y - V.forma.oy) / 2], 'brilho fora do pelo ' + JSON.stringify(r));
        });
      });
    });
  });
  assert.ok(total > 300, 'há brilhos possíveis nos quadros (' + total + ')');
  ['fogo', 'grama'].forEach(function (el) { assert.strictEqual(FX.drawTypeAuraFrente(ctxFalso(), el, vivaV('padrao', 'galope-0'), 1, false), 0, el + ': sem camada da frente'); });
});
test('ao vivo: a Grama fica no chão (tufos de até 5 células, bem abaixo do jóquei) e o Fogo nasce do contorno de cima', function () {
  ['esguio', 'padrao', 'robusto'].forEach(function (porte) {
    var M = moldeV(porte), minSela = 1e9;
    CHAVES_V.forEach(function (ch) { minSela = Math.min(minSela, M.Q[ch].ancora.footY - M.Q[ch].ancora.saddle[1]); });
    for (var t = 0; t < 3; t += 0.13) {
      var V = vivaV(porte, 'galope-' + Math.floor(t * 9) % 12, { nivel: 1 }), c = desenhaV('grama', V, t);
      c.rects.forEach(function (r) {
        assert.ok(V.forma.pe - r.y <= 6 * FX.GRAO, porte + ': grama a ' + (V.forma.pe - r.y) + ' px do chão');
        assert.ok(V.forma.pe - r.y + 10 < minSela, porte + ': grama perto da sela');
        assert.ok(r.y + r.h <= V.forma.pe, porte + ': grama abaixo da linha dos cascos');
      });
    }
    CHAVES_V.forEach(function (ch) {
      var G = formaV(porte, ch);
      assert.ok(G.nEmite > 10, porte + ' ' + ch + ': de onde as chamas nascem');
      for (var i = 0; i < G.nEmite * 2; i += 2) assert.ok(G.anel[i + 1] < G.cy - 1 && !G.m[G.anel[i + 1] * G.cw + G.anel[i]], 'emissão no contorno de cima');
      assert.ok(G.gotas.length >= 10, porte + ' ' + ch + ': de onde as gotas saem');
    });
  });
});
test('ao vivo: intensidade menor no cruzeiro que no esforço, e a ponte no meio', function () {
  ['fogo', 'agua', 'grama'].forEach(function (el) {
    var soma = [0, 0, 0];
    [0, 0.5, 1].forEach(function (nv, k) {
      for (var t = 0; t < 4.8; t += 0.1) soma[k] += desenhaV(el, vivaV('padrao', 'galope-' + Math.floor(t * 7) % 12, { nivel: nv }), t).part;
    });
    assert.ok(soma[0] < soma[1] && soma[1] < soma[2], el + ': cruzeiro ' + soma[0] + ', ponte ' + soma[1] + ', esforço ' + soma[2]);
  });
});
test('ao vivo: orçamento — com 8 cavalos de aura, ≤ 150 partículas por quadro no total (o jogador com a cota cheia)', function () {
  var cot = FX.cotasAura([false, false, false, false, false, false, true, false]);
  assert.strictEqual(cot[6], FX.AURA_VIVA.porCavalo);
  assert.ok(cot.reduce(function (a, b) { return a + b; }, 0) <= FX.AURA_VIVA.orcamento, JSON.stringify(cot));
  assert.deepStrictEqual(FX.cotasAura([true]), [FX.AURA_VIVA.porCavalo]);
  var pior = 0, els = ['agua', 'fogo', 'agua', 'grama', 'agua', 'fogo', 'agua', 'agua'], portes = ['esguio', 'padrao', 'robusto'];
  for (var t = 0; t < 6; t += 0.07) {
    var soma = 0;
    for (var j = 0; j < 8; j++) {
      var V = vivaV(portes[j % 3], 'esforco-' + (j * 5 + Math.floor(t * 9)) % 12, { nivel: 1, max: cot[j], semente: j });
      soma += desenhaV(els[j], V, t + j * 0.37).part;
      assert.ok(V.usadas <= cot[j], 'a cota de cada cavalo');
    }
    pior = Math.max(pior, soma);
  }
  assert.ok(pior <= FX.AURA_VIVA.orcamento && pior > 60, 'pior quadro: ' + pior + ' partículas');
  // um cavalo só, sem corte: a cota cheia nunca passa
  for (var t2 = 0; t2 < 4; t2 += 0.05) assert.ok(desenhaV('agua', vivaV('robusto', 'esforco-' + Math.floor(t2 * 9) % 12, { nivel: 1 }), t2).part <= FX.AURA_VIVA.porCavalo);
});
test('ao vivo: movimento reduzido fica no contorno parado de antes (sem partículas, sem a camada da frente)', function () {
  ['fogo', 'agua', 'grama'].forEach(function (el) {
    var a = desenhaV(el, vivaV('padrao', 'galope-2'), 0.5, true), b = desenhaV(el, vivaV('padrao', 'galope-9'), 3.1, true);
    assert.deepStrictEqual(a.rects, b.rects, el + ': parado');
    assert.ok(a.rects.length >= 2 && a.rects.length <= 8, el + ': só o contorno');
    assert.strictEqual(a.part, 0); assert.strictEqual(a.nFrente, 0);
  });
});
test('pista: as auras antes do primeiro cavalo; a camada da frente logo depois do próprio cavalo (nunca no jóquei, no VOCÊ nem em outro cavalo)', function () {
  var g = FS_V.readFileSync(PATH_V.join(__dirname, '..', 'src', 'game.js'), 'utf8');
  var passo1 = g.indexOf('// 1º passo: a geometria de cada cavalo'), passo2 = g.indexOf('// 2º passo: cada cavalo e o que é dele');
  assert.ok(passo1 > 0 && passo2 > passo1, 'os dois passos do desenho dos cavalos');
  var aura = g.indexOf('FX.drawTypeAura(ctx', passo1), cavalo = g.indexOf('SP.drawHorse(ctx, x, y, cavalo)', passo2);
  assert.ok(aura > passo1 && aura < passo2, 'a aura é desenhada no 1º passo');
  assert.ok(cavalo > passo2, 'os cavalos, no 2º');
  assert.strictEqual(g.slice(0, passo1).indexOf('SP.drawHorse(ctx, x, y, cavalo)'), -1, 'nenhum cavalo antes das auras');
  assert.strictEqual(g.indexOf('FX.drawTypeAura(', aura + 1), -1, 'só uma chamada de aura');
  assert.strictEqual(g.slice(passo1, passo2).indexOf('SP.drawHorse'), -1, 'nenhum cavalo no 1º passo');
  var frente = g.indexOf('FX.drawTypeAuraFrente(ctx', passo2), marca = g.indexOf("FX._stats.ordemContato.push('h' + j)", passo2);
  assert.ok(frente > cavalo && frente < marca, 'a frente logo depois do próprio cavalo, antes do resto da raia');
  assert.strictEqual(g.indexOf('FX.drawTypeAuraFrente(', frente + 1), -1, 'só uma chamada da frente');
  assert.ok(g.indexOf('youTag = {', passo2) > frente && g.indexOf('box(yb.x, yb.y', passo2) > frente, 'o VOCÊ por cima');
  assert.ok(/FX\.cotasAura\(/.test(g.slice(passo1, passo2)), 'as cotas do orçamento antes de desenhar');
});
test('tiras do PixelLab aposentadas: fora do build e dos assets do jogo; os brutos ficam no raw', function () {
  var raiz = PATH_V.join(__dirname, '..');
  assert.ok(!FS_V.existsSync(PATH_V.join(raiz, 'assets', 'arte', 'auras')), 'assets/arte/auras saiu');
  assert.strictEqual(FS_V.readFileSync(PATH_V.join(raiz, 'build.mjs'), 'utf8').indexOf('__AURAS'), -1, 'o build não embute tiras');
  assert.ok(!/setAuras|__AURAS/.test(FS_V.readFileSync(PATH_V.join(raiz, 'src', 'game.js'), 'utf8')), 'o jogo não carrega tiras');
  ['aura-fogo.png', 'aura-agua.png', 'aura-grama.png', 'auras.json'].forEach(function (a) { assert.ok(FS_V.existsSync(PATH_V.join(ARTE, 'raw', 'piloto-cerrado', a)), a + ' no raw'); });
});
test('auraNoCavalo: com as âncoras de qualquer quadro (galope, esforço, ponte) o pé fica no meio do corpo e nos cascos', function () {
  [{ rear: [4, 48], nose: [117, 37] }, { rear: [10, 48], nose: [115, 28] }, { rear: [7.5, 45], nose: [118.5, 30] }].forEach(function (an) {
    var p = FX.auraNoCavalo(an, 200, 300, FX.GRAO);
    assert.strictEqual(p.escala, FX.GRAO);
    assert.ok(Math.abs(p.x + 23 * FX.GRAO - (200 + (an.rear[0] + an.nose[0]) / 2)) <= 0.5, JSON.stringify(p));
    assert.strictEqual(p.y + (FX.AURA.chao + 1) * FX.GRAO, 300);
  });
});

test('vistas de frente e de costas no quadro do molde: as peças do idle andam junto com o desenho (lote 96)', function () {
  // a vista de 64×64 entra centrada no quadro de 128×96 (dx 32, dy 32): orelhas, crina e cauda [x0, y0, x1, y1], respira
  // [x0, x1, y] e olho em pares; sem isso o idle mexia num lugar vazio e a cena do desafio ficava parada
  var a = { footY: 61, bbox: { x: 11, y: 4, w: 42, h: 58 }, olho: [20, 10, 40, 10], orelhas: [27, 5, 34, 8], crina: [40, 7, 45, 13], respira: [17, 43, 35], cauda: [12, 26, 19, 51], nose: [31, 7], rear: [16, 39] };
  var d = SPR._desloca(a, 32, 32);
  assert.deepStrictEqual(d.orelhas, [59, 37, 66, 40]);
  assert.deepStrictEqual(d.crina, [72, 39, 77, 45]);
  assert.deepStrictEqual(d.cauda, [44, 58, 51, 83]);
  assert.deepStrictEqual(d.respira, [49, 75, 67]);
  assert.deepStrictEqual(d.olho, [52, 42, 72, 42]);
  assert.deepStrictEqual(d.nose, [63, 39]);
  assert.strictEqual(d.footY, 93);
  assert.deepStrictEqual(d.bbox, { x: 43, y: 36, w: 42, h: 58 });
  assert.deepStrictEqual(SPR._desloca({ olho: [] }, 32, 32).olho, []);
});

section('pódio em busto (decisão de 2026-12-08)');
test('bustosPodio: o 2º e o 3º em busto, 1:1 (múltiplos de k), sem entrar na caixa do 1º nem sair do canvas', function () {
  // celular de 360 px (k 3, 218 de arte) e PC (k 2, 224 de arte), com caixas de 96 px típicas e as de três robustos
  [[3, 218], [2, 224], [4, 224]].forEach(function (c) {
    var k = c[0], W = c[1] * k;
    [[85, 86, 75], [85, 85, 85], [70, 100, 100]].forEach(function (ws) {
      var g1 = { x: Math.round(W / 2 - ws[0] * k / 2), w: ws[0] * k };
      var bs = FX.bustosPodio(W, k, g1, [{ w: ws[1] * k, h: 86 * k }, { w: ws[2] * k, h: 84 * k }]), r = JSON.stringify([k, ws, bs]);
      bs.forEach(function (b, i) {
        ['corte', 'w', 'h', 'x'].forEach(function (n) { assert.strictEqual(b[n] % k, 0, n + ' fora da grade ' + r); });
        assert.ok(b.w > 0 && b.h > 0 && b.x >= 0 && b.x + b.w <= W, 'fora do canvas ' + r);
        if (i === 0) assert.ok(b.x + b.w <= g1.x, 'o 2º entra na caixa do 1º ' + r);
        else assert.ok(b.x >= g1.x + g1.w, 'o 3º entra na caixa do 1º ' + r);
        assert.strictEqual(b.espelhado, i === 1, 'só o 3º espelhado');
        assert.ok(b.h < 86 * k, 'o busto é mais baixo que a caixa');
      });
    });
  });
});
test('bustosPodio: corta 30% da traseira e fica com 62% da altura; sem espaço, corta mais; sem o lugar, null', function () {
  var b = FX.bustosPodio(224 * 2, 2, { x: 140, w: 170 }, [{ w: 170, h: 172 }, null]);
  assert.strictEqual(b[1], null);
  assert.strictEqual(b[0].corte, 52); assert.strictEqual(b[0].w, 118); assert.strictEqual(b[0].h, 106);
  assert.strictEqual(b[0].x, 12, 'centrado no espaço da esquerda (0..140), na grade');
  var apertado = FX.bustosPodio(100, 1, { x: 30, w: 40 }, [{ w: 60, h: 50 }, { w: 60, h: 50 }]);
  assert.deepStrictEqual([apertado[0].x, apertado[0].w, apertado[0].corte], [0, 30, 30], 'cabe em 30: perde 30 da traseira');
  assert.deepStrictEqual([apertado[1].x, apertado[1].w], [70, 30]);
});

section('foto de chegada (decisão de 2026-12-08, versão C híbrida)');
test('fotoChegada: limiar de 0,10 s nos centésimos; abre na Foto com a chegada apertada, senão no Pódio', function () {
  assert.strictEqual(FX.FOTO_CHEGADA.apertada, 0.10);
  assert.ok(FX.FOTO_CHEGADA.congelaS > 0 && FX.FOTO_CHEGADA.congelaS <= 0.4, 'o clique congela no máximo ~0,4 s');
  var ord = [2, 0, 1, 3];
  function t(dif) { return [50 + dif, 52, 50, 53]; }   // 1º = raia 2 (50 s), 2º = raia 0
  var r = FX.fotoChegada(ord, t(0.02), 3);
  assert.deepStrictEqual([r.vencedor, r.segundo, r.dif, r.apertada, r.linha, r.aba], [2, 0, 0.02, true, true, 'foto']);
  r = FX.fotoChegada(ord, t(0.0949), 3);   // 0,09 nos centésimos: ainda apertada
  assert.deepStrictEqual([r.dif, r.aba], [0.09, 'foto']);
  r = FX.fotoChegada(ord, t(0.0951), 3);   // 0,10: já não é
  assert.deepStrictEqual([r.dif, r.apertada, r.linha, r.aba], [0.1, false, false, 'podio']);
  r = FX.fotoChegada(ord, t(0.5), 3);
  assert.deepStrictEqual([r.dif, r.aba], [0.5, 'podio']);
});
test('fotoChegada: o jogador no lance (1º ou 2º, < 0,10 s do vencedor) abre na Foto; fora do top 2, só a regra da chegada', function () {
  var ord = [2, 0, 1, 3], tempos = [50.04, 52, 50, 53];
  assert.strictEqual(FX.fotoChegada(ord, tempos, 0).noLance, true, 'o 2º a 0,04 s');
  assert.strictEqual(FX.fotoChegada(ord, tempos, 2).noLance, true, 'o vencedor da chegada apertada');
  assert.strictEqual(FX.fotoChegada(ord, tempos, 1).noLance, false, 'o 3º nunca está no lance');
  assert.strictEqual(FX.fotoChegada(ord, tempos, 1).aba, 'foto', 'mas a chegada apertada abre na Foto para todos');
  var longe = [50.3, 52, 50, 53];
  assert.deepStrictEqual([FX.fotoChegada(ord, longe, 2).noLance, FX.fotoChegada(ord, longe, 2).aba], [false, 'podio'], 'vencer folgado: Pódio');
  var so = FX.fotoChegada([0], [40], 0);
  assert.deepStrictEqual([so.vencedor, so.segundo, so.dif, so.aba, so.linha], [0, null, null, 'podio', false], 'um corredor só');
});

console.log('\n' + count + ' testes, ' + fails + ' falhas');
process.exit(fails ? 1 : 0);
