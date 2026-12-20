/*
 * MMORPG Horse — o Rancho (etapa 2, A4), a tela que abre o jogo (prototype/src/rancho.js). Spec
 * docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md §4, §4a (20/12), §5, §7 e §9a; plano
 * docs/superpowers/plans/2026-12-20-rancho-a4.md. Maquete: docs/superpowers/specs/anexos/2026-12-20-rancho-a4-previa/.
 *
 * Só apresentação: sem estado do jogo, sem regra, sem Math.random (o "acaso" do desenho é um hash fixo). Mesma entrada,
 * mesmos pixels e mesmos lugares. O jogo (game.js) monta o resumo do estado e decide o que cada botão abre.
 *
 * Metade pura (o Node faz require; sem document):
 *   Rancho.ORDEM             a ordem fixa do balão "Próximo" (§4a): corrida terminada, sala aberta, recompensa do dia,
 *                            prêmio no baú, pontos livres, revanche do líder e, sem nada disso, "correr".
 *   Rancho.DA_A_VEZ          os ids que, depois de vistos nesta abertura do jogo, dão a vez ao seguinte (D11).
 *   Rancho.proximo(e, vistos) -> { id, alvo, frase, botao, sr }
 *                            e = { corrida, sala, diaria, bau: bool, pontos: { nome, n } | null, revanche: bool }: o resumo
 *                            do estado, que o jogo monta só lendo. vistos: ids já visitados (opcional); só os de DA_A_VEZ
 *                            são pulados. alvo: o prédio onde acende o selo "!" (D12; vazio em "correr"). frase: até 4
 *                            palavras, o nome do cavalo cortado em 12 caracteres; sr: "Próximo: " e a frase inteira, com o
 *                            nome completo (o leitor de tela). Nenhum texto diz colocação, prêmio nem adversário.
 *   Rancho.pendentes(e)      todos os ids ligados, na ordem, sem olhar os vistos (os pontos das abas e o estado de cada
 *                            prédio no nome acessível dele).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./pasto.js'));
  else root.Rancho = factory(root.Pasto);
}(typeof self !== 'undefined' ? self : this, function (PASTO) {
  'use strict';

  /* ---------- metade pura: o balão "Próximo" ---------- */
  var ORDEM = Object.freeze(['corrida', 'sala', 'diaria', 'bau', 'pontos', 'revanche', 'correr']);
  var DA_A_VEZ = Object.freeze(['bau', 'pontos', 'revanche']);
  // o que o balão diz em cada estado: o prédio do selo, a frase e o botão (spec §4a; a frase do pontos leva o nome)
  var TEXTO = {
    corrida: ['pista', 'Sua corrida terminou!', 'Ver'],
    sala: ['pista', 'Sua sala está aberta', 'Voltar'],
    diaria: ['diaria', 'Recompensa do dia!', 'Abrir'],
    bau: ['treino', 'Tem prêmio no baú!', 'Abrir'],
    pontos: ['estabulo', null, 'Usar'],
    revanche: ['expedicao', 'Revanche do líder hoje', 'Ir'],
    correr: ['', 'Hora de correr!', 'Correr']
  };
  var NOME_MAX = 12;
  function ligado(e, id) { return id === 'pontos' ? !!(e.pontos && e.pontos.n > 0) : !!e[id]; }
  function pendentes(e) {
    var out = [];
    e = e || {};
    for (var i = 0; i < ORDEM.length - 1; i++) if (ligado(e, ORDEM[i])) out.push(ORDEM[i]);
    return out;
  }
  function pontosFrase(nome, n) {
    var curto = nome.length > NOME_MAX ? nome.slice(0, NOME_MAX) + '…' : nome;
    return { frase: curto + ': ' + n + (n === 1 ? ' ponto livre' : ' pontos livres'), sr: nome + ': ' + n + (n === 1 ? ' ponto livre' : ' pontos livres') };
  }
  function proximo(e, vistos) {
    e = e || {};
    var pula = {}, id = 'correr', i;
    (vistos || []).forEach(function (v) { if (DA_A_VEZ.indexOf(v) >= 0) pula[v] = true; });
    for (i = 0; i < ORDEM.length - 1; i++) if (!pula[ORDEM[i]] && ligado(e, ORDEM[i])) { id = ORDEM[i]; break; }
    var t = TEXTO[id], frase = t[1], sr = t[1];
    if (id === 'pontos') { var p = pontosFrase(String(e.pontos.nome || ''), e.pontos.n); frase = p.frase; sr = p.sr; }
    return { id: id, alvo: t[0], frase: frase, botao: t[2], sr: 'Próximo: ' + sr };
  }

  /* ---------- metade pura: o layout ----------
     Dois moldes, as tabelas da maquete A4 com os ajustes da prévia de 20/12 (anexos/2026-12-20-rancho-a4-previa,
     js/cenas.js LR e js/previa.js layout()): o retrato (270 × 545, celular em pé, com 40 de balão embaixo) e o
     paisagem (540 × 400, PC e tablet, balão no alto à direita). Coordenadas em pixels de arte: x à esquerda, y da base
     (o pé) de cada coisa; s é a escala do desenho. O molde vai para a cena W × H assim: em x, centrado e encolhido só
     quando W é menor que o molde (sx); em y, preso embaixo (acima da faixa do balão) e encolhido só quando falta altura
     (sy), cortando primeiro o céu. O que fica acima da pista (o longe) não encolhe: sobe junto com ela. */
  var MOLDES = {
    retrato: {
      TW: 270, TH: 545, zona: 40, f: 204, horY: 64, nuvY: 22, arq: 166, ox: -57, portao: [92, 1], moinho: [2, 184, 0.95], casinha: [48, 190, 0.9],
      morro: 168, morroW: 124, est: [-7, 304, 0.9], har: [164, 292, 0.88], placa: [108, 306], b1: 252, b2: 330, b3: 440,
      trilha: [[122, 212, 12], [118, 244, 15], [150, 268, 20], [140, 300, 26], [126, 326, 34]], ramal: [[150, 262, 8], [190, 248, 7], [236, 232, 6], [272, 226, 6]],
      cerca: [-8, 280, 374, 24], cocho: [116, 408], cavalos: [[60, 414, false], [142, 407, false], [216, 415, true]],
      treino: [0, 474], npc: [64, 428], bau: [90, 478], correio: [124, 478], loja: [180, 488, 0.95], lojaPlaca: -7, lojista: [205, 430], frente: 36,
      flores: [[20, 320], [252, 316], [168, 318], [10, 446], [150, 492], [262, 400], [98, 246], [226, 262]],
      arvores: [[262, 300, 40, 'IPE', 5], [-4, 262, 44, 'FOLHA', 7]], moitas: [[160, 296, 7, 3], [258, 296, 6, 5], [126, 476, 5, 8]], aves: [70, 110], lagoa: null
    },
    paisagem: {
      TW: 540, TH: 400, zona: 0, f: 196, horY: 52, nuvY: 20, arq: 262, ox: -20, portao: [176, 1], moinho: [22, 174, 1], casinha: [84, 182, 0.95],
      morro: 158, morroW: 190, est: [22, 290, 1], har: [270, 280, 0.96], placa: [190, 282], b1: 240, b2: 306, b3: 372,
      trilha: [[206, 204, 12], [200, 232, 16], [238, 256, 22], [228, 286, 28], [212, 312, 36]], ramal: [[238, 252, 8], [300, 240, 7], [400, 236, 7], [500, 222, 6], [584, 214, 6]],
      cerca: [128, 452, 346, 24], cocho: [392, 380], cavalos: [[184, 386, false], [272, 379, false], [360, 387, true]],
      treino: [4, 378], npc: [66, 332], bau: [92, 382], correio: [404, 288], loja: [436, 336, 1], lojaPlaca: 2, lojista: [462, 276], frente: 28,
      flores: [[176, 296], [396, 284], [470, 250], [14, 300], [506, 300], [250, 250], [110, 392], [420, 386]],
      arvores: [[392, 282, 46, 'IPE', 5], [8, 262, 50, 'FOLHA', 7], [520, 276, 52, 'FOLHA', 9]], moitas: [[384, 282, 7, 3], [164, 290, 6, 5], [448, 290, 6, 8], [524, 364, 8, 2]], aves: [150, 300], lagoa: null
    }
  };
  // quanto do molde acima da pista tem de caber (a placa da Pista e o portão) e as medidas do que tem toque
  var ACIMA = 70, BALAO = { baixo: 36, alto: [228, 38] }, DIARIA = { w: [254, 240], h: 84, botao: 34 };
  var SPR = { estabulo: [136, 118, 114], haras: [116, 86, 82], expedicao: [40, 52, 50], treino: [110, 44, 40], diaria: [28, 38, 36], loja: [96, 88] };
  function molde(W) { return W >= 400 ? 'paisagem' : 'retrato'; }
  function encaixe(W, H) {
    var M = MOLDES[molde(W)], sx = Math.min(1, W / M.TW), abaixo = M.TH - M.zona - M.f, sy = Math.min(1, (H - M.zona - ACIMA) / abaixo);
    return { M: M, sx: sx, sy: sy, f: Math.round(H - M.zona - abaixo * sy), s: Math.max(0.6, Math.min(1, sx, sy)) };
  }
  // pixels do aparelho por pixel do molde do cavalo, inteiro (todo cavalo cai em pixel inteiro de tela): k, e k − 1 (no
  // mínimo 1) quando a cena não comporta o molde inteiro (D8: a exceção P1 do guia estendida ao Rancho)
  function escalas(k, W, H) {
    k = Math.max(1, Math.round(k));
    var e = encaixe(W, H);
    return { cavalo: e.sy >= 1 && e.sx >= 0.9 ? k : Math.max(1, k - 1) };
  }
  var LAYOUTS = {};
  function layout(o) {
    var W = Math.round(o.W), H = Math.round(o.H), k = Math.max(1, Math.round(o.k)), css = o.css || 1, n = Math.max(1, Math.min(3, o.n | 0));
    var chave = [W, H, k, css, n, o.pc ? 1 : 0].join('|');
    if (LAYOUTS[chave]) return copiaL(LAYOUTS[chave]);
    var e = encaixe(W, H), M = e.M, sx = e.sx, sy = e.sy, f = e.f, s = e.s, min = 44 / css;
    var X = function (x) { return W / 2 + (x - M.TW / 2) * sx; };
    var Y = function (y) { return y <= M.f ? y - M.f + f : f + (y - M.f) * sy; };
    var R = Math.round, L = { molde: molde(W), W: W, H: H, k: k, s: s, f: f };
    function caixa(x, y, w, h) { return { x: R(x), y: R(y), w: R(w), h: R(h) }; }
    function toque(c) {   // a caixa crescida até o mínimo de toque e presa na cena
      var w = Math.max(c.w, Math.ceil(min)), h = Math.max(c.h, Math.ceil(min)), x = c.x - (w - c.w) / 2, y = c.y - (h - c.h) / 2;
      x = Math.max(0, Math.min(W - w, x)); y = Math.max(0, Math.min(H - h, y));
      return caixa(x, y, w, h);
    }
    // um prédio desenhado com escala: o centro e a base vêm do molde; o tamanho encolhe com s
    function predio(a, sp, s0) {
      var sc = s0 * s, w = sp[0] * sc, cx = X(a[0] + sp[0] * s0 / 2), base = Y(a[1]);
      return { x: cx - w / 2, base: base, s: sc, w: w };
    }
    var P = {}, b;
    // a Pista: o portão (de pé na pista, sem escala) e a placa em cima
    var px = R(X(M.portao[0] + 30)) - 30;
    P.pista = { ancora: [px, f], s: 1, caixa: caixa(px, f - 44, 60, 52), placa: { x: px + 30, y: f - 62 } };
    b = predio(M.est, SPR.estabulo, M.est[2]);
    P.estabulo = { ancora: [R(b.x), R(b.base)], s: b.s, caixa: caixa(b.x, b.base - SPR.estabulo[2] * b.s, b.w, SPR.estabulo[1] * b.s), placa: { x: R(b.x + 62 * b.s), y: R(b.base) - 6 } };
    b = predio(M.har, SPR.haras, M.har[2]);
    P.haras = { ancora: [R(b.x), R(b.base)], s: b.s, caixa: caixa(b.x, b.base - SPR.haras[2] * b.s, b.w, SPR.haras[1] * b.s), placa: { x: R(b.x + 58 * b.s), y: R(b.base) - 6 } };
    b = predio(M.placa, SPR.expedicao, 1);
    P.expedicao = { ancora: [R(b.x), R(b.base)], s: b.s, caixa: caixa(b.x, b.base - SPR.expedicao[2] * b.s, b.w, SPR.expedicao[1] * b.s), placa: { x: R(b.x + 22 * b.s), y: R(b.base) - 3 } };
    // o Treino: o picadeiro, o peão e o baú (o baú e o peão andam com ele)
    b = predio(M.treino, SPR.treino, 1);
    var dT = function (q) { return [R(b.x + (q[0] - M.treino[0]) * b.s), R(Y(q[1]))]; };
    var bau = dT(M.bau), npc = dT(M.npc);
    var cT = caixa(b.x, b.base - SPR.treino[2] * b.s, Math.max(b.w, bau[0] + 26 * b.s - b.x), SPR.treino[1] * b.s);
    P.treino = { ancora: [R(b.x), R(b.base)], s: b.s, caixa: cT, placa: { x: R(b.x + 40 * b.s), y: R(b.base) + 2 }, bau: bau, npc: npc };
    b = predio(M.correio, SPR.diaria, 1);
    P.diaria = { ancora: [R(b.x), R(b.base)], s: b.s, caixa: caixa(b.x, b.base - SPR.diaria[2] * b.s, b.w, SPR.diaria[1] * b.s), placa: { x: R(b.x + 12 * b.s), y: R(b.base) + 2 } };
    // a vendinha: o desenho começa 2 à esquerda e 8 acima do balcão (76 de altura até ele)
    b = predio(M.loja, SPR.loja, M.loja[2]);
    var lt = b.base - 76 * b.s - 8;
    P.loja = { ancora: [R(b.x), R(b.base)], s: b.s, caixa: caixa(b.x - 2, lt, b.w, SPR.loja[1] * b.s), placa: { x: R(b.x + 46 * b.s), y: R(b.base) + M.lojaPlaca }, lojista: [R(b.x + (M.lojista[0] - M.loja[0]) * b.s), R(Y(M.lojista[1]))] };
    for (var id in P) P[id].toque = toque(P[id].caixa);
    // a Pista: o toque cobre o portão e a placa
    var pc0 = P.pista.caixa, pw = Math.max(60, 5 * 6 + 12);
    P.pista.toque = toque(caixa(Math.min(pc0.x, P.pista.placa.x - pw / 2), P.pista.placa.y, Math.max(pc0.w, pw), pc0.y + pc0.h - P.pista.placa.y));
    L.predios = P;
    // os cavalos: até 3 lugares na cerca (o 0 é a ativa, com a plaquinha); 1 cavalo fica no do meio, 2 nos dos lados
    var z = escalas(k, W, H).cavalo, r = z / k, lug = n === 1 ? [M.cavalos[1]] : n === 2 ? [M.cavalos[0], M.cavalos[2]] : M.cavalos;
    var CX = PASTO && PASTO.CAIXA, CB = PASTO && PASTO.CABECA, CO = PASTO && PASTO.CORPO;
    function q2(q, cx, base, esp) { var c = PASTO.caixaQ(q, cx, base, r, esp); return caixa(c.x, c.y, c.w, c.h); }
    L.cavalos = lug.map(function (h) {
      var cx = R(X(h[0])), base = R(Y(h[1])), esp = !!h[2];
      return { cx: cx, base: base, z: z, espelha: esp, caixa: q2(CX, cx, base, esp), cabeca: q2(CB, cx, base, esp), corpo: q2(CO, cx, base, esp),
        cara: { x: R(cx + (esp ? 6 : -6) * r - 8), y: R(base - 58 * r - 18) } };
    });
    var ca = L.cavalos, tx = Math.min.apply(null, ca.map(function (h) { return h.caixa.x; })), ty = Math.min.apply(null, ca.map(function (h) { return h.caixa.y; }));
    var tr = Math.max.apply(null, ca.map(function (h) { return h.caixa.x + h.caixa.w; })), tb = Math.max.apply(null, ca.map(function (h) { return h.base; }));
    L.toqueCavalos = caixa(tx, ty, tr - tx, tb - ty);
    L.nome = { x: ca[0].cx, y: Math.min(ca[0].base + 3, H - 13) };
    // o balão (D5) e o cartão da Diária no lugar dele (D3)
    if (L.molde === 'retrato') {
      L.balao = { onde: 'baixo', x: 8, y: H - M.zona, w: W - 16, h: BALAO.baixo };
      L.diaria = { x: 8, y: H - M.zona + BALAO.baixo - DIARIA.h, w: W - 16, h: DIARIA.h, botao: Math.max(DIARIA.botao, Math.ceil(min)) };
    } else {
      L.balao = { onde: 'alto', x: W - BALAO.alto[0] - 6, y: 5, w: BALAO.alto[0], h: BALAO.alto[1] };
      L.diaria = { x: W - DIARIA.w[1] - 6, y: 5, w: DIARIA.w[1], h: DIARIA.h, botao: Math.max(DIARIA.botao, Math.ceil(min)) };
    }
    // o que só o desenho usa (o cenário, nas coordenadas da cena)
    var pt = function (q) { return [R(X(q[0])), R(Y(q[1]))].concat(q.slice(2)); };
    L.cerca = [R(X(M.cerca[0])), R(X(M.cerca[1])), R(Y(M.cerca[2])), M.cerca[3]];
    L.cenario = {
      ox: M.ox, horY: R(Y(M.horY)), nuvY: R(Y(M.nuvY)), arq: R(X(M.arq)), morro: R(Y(M.morro)), morroW: R(M.morroW * sx), b1: R(Y(M.b1)), b2: R(Y(M.b2)), b3: R(Y(M.b3)),
      moinho: pt(M.moinho), casinha: pt(M.casinha), trilha: M.trilha.map(pt), ramal: M.ramal.map(pt), cocho: pt(M.cocho), frente: M.frente,
      flores: M.flores.map(pt), arvores: M.arvores.map(pt), moitas: M.moitas.map(pt), aves: M.aves.slice(), lagoa: M.lagoa
    };
    LAYOUTS[chave] = L;
    return copiaL(L);
  }
  function copiaL(L) { return JSON.parse(JSON.stringify(L)); }

  return {
    ORDEM: ORDEM,
    DA_A_VEZ: DA_A_VEZ,
    proximo: proximo,
    pendentes: pendentes,
    escalas: escalas,
    layout: layout
  };
}));
