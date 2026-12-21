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
 *                            palavras, o nome do cavalo inteiro (até 16 letras); sr: "Próximo: " e a frase inteira, com o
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
    sala: ['pista', 'Sua sala está aberta', 'Entrar'],
    diaria: ['diaria', 'Recompensa do dia!', 'Abrir'],
    bau: ['treino', 'Tem prêmio no baú!', 'Abrir'],
    pontos: ['estabulo', null, 'Usar'],
    revanche: ['expedicao', 'Revanche do líder hoje', 'Ir'],
    correr: ['', 'Hora de correr!', 'Correr']
  };
  // o nome inteiro (o jogo aceita até 16 letras; no balão ele quebra em duas linhas): só um nome maior que isso é cortado
  var NOME_MAX = 16;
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
    if (id === 'corrida' && e.sozinha) frase = sr = 'Sua sala largou sozinha';   // Entrada P1 (D10): a sala largou em segundo plano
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
  // o balão: a altura em pixels de arte é a do desenho (BALAO.baixo / alto[1]) ou, se maior, a do balão de CSS (o botão
  // de 44 px, o respiro e a borda: BALAO.css px de CSS), com BALAO.folga de arte até o que fica acima dele e 4 até a borda
  var ACIMA = 70, BALAO = { baixo: 36, alto: [228, 38], css: 56, folga: 4 }, DIARIA = { w: [254, 240], h: 84, botao: 34 };
  var SPR = { estabulo: [136, 118, 114], haras: [116, 86, 82], expedicao: [40, 52, 50], treino: [110, 44, 40], diaria: [28, 38, 36], loja: [96, 88] };
  // as placas (o texto delas mede a caixa: ~6 de arte por letra e 6 de cada lado, 16 de altura)
  var PLACAS = Object.freeze({ pista: 'Pista', estabulo: 'Estábulo', haras: 'Haras', expedicao: 'Expedição', treino: 'Treino', diaria: 'Diária', loja: 'Loja' });
  var PLACA_H = 16, NOME_W = 12 * 5 + 8;
  function placaW(t) { return t.length * 6 + 12; }
  function molde(W) { return W >= 400 ? 'paisagem' : 'retrato'; }
  function balaoAlt(css, base) { return css ? Math.max(base, Math.ceil(BALAO.css / css)) : base; }
  // a faixa do balão embaixo (retrato): o balão, a folga em cima e 4 até a borda. Sem css, a do molde
  function zonaDe(M, css) { return M.zona ? (css ? balaoAlt(css, BALAO.baixo) + BALAO.folga + 4 : M.zona) : 0; }
  function encaixe(W, H, css) {
    var M = MOLDES[molde(W)], z = zonaDe(M, css), sx = Math.min(1, W / M.TW), abaixo = M.TH - M.zona - M.f, sy = Math.min(1, (H - z - ACIMA) / abaixo);
    return { M: M, z: z, sx: sx, sy: sy, f: Math.round(H - z - abaixo * sy), s: Math.max(0.6, Math.min(1, sx, sy)) };
  }
  // pixels do aparelho por pixel do molde do cavalo, inteiro (todo cavalo cai em pixel inteiro de tela): k, e k − 1 (no
  // mínimo 1) quando a cena não comporta o molde inteiro (D8: a exceção P1 do guia estendida ao Rancho). V3 (revisão de
  // 20/12): no PC com k ≤ 2 (DPR 1 a ~1,3), k − 1 é metade do cavalo ou menos; no lugar dele, 2 cavalos no tamanho cheio
  function escalas(k, W, H, css, pc) {
    k = Math.max(1, Math.round(k));
    var e = encaixe(W, H, css);
    if (e.sy >= 1 && e.sx >= 0.9) return { cavalo: k, max: 3 };
    if (pc && k <= 2) return { cavalo: k, max: 2 };
    return { cavalo: Math.max(1, k - 1), max: 3 };
  }
  // os layouts já feitos, por tamanho (no máximo LAYOUTS_MAX; o mais antigo sai: a janela que muda de tamanho não acumula)
  var LAYOUTS = {}, LAYOUTS_ORDEM = [], LAYOUTS_MAX = 12;
  function layout(o) {
    var W = Math.round(o.W), H = Math.round(o.H), k = Math.max(1, Math.round(o.k)), css = o.css || 1, n = Math.max(1, Math.min(3, o.n | 0));
    var chave = [W, H, k, css, n, o.pc ? 1 : 0].join('|');
    if (LAYOUTS[chave]) return copiaL(LAYOUTS[chave]);
    var e = encaixe(W, H, css), M = e.M, sx = e.sx, sy = e.sy, f = e.f, s = e.s, min = 44 / css, hb;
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
    // o toque cobre o desenho e a placa (a placa também abre o prédio), crescido até o mínimo de toque
    for (var id in P) {
      var c0 = P[id].caixa, pw = placaW(PLACAS[id]), pl = { x: P[id].placa.x - pw / 2, y: P[id].placa.y, w: pw, h: PLACA_H };
      var ux = Math.min(c0.x, pl.x), uy = Math.min(c0.y, pl.y);
      P[id].toque = toque(caixa(ux, uy, Math.max(c0.x + c0.w, pl.x + pl.w) - ux, Math.max(c0.y + c0.h, pl.y + pl.h) - uy));
    }
    L.predios = P;
    // os cavalos: até 3 lugares na cerca (o 0 é a ativa, com a plaquinha); 1 cavalo fica no do meio, 2 nos dos lados
    var ez = escalas(k, W, H, css, o.pc), z = ez.cavalo, r = z / k;
    n = Math.min(n, ez.max);
    var lug = n === 1 ? [M.cavalos[1]] : n === 2 ? [M.cavalos[0], M.cavalos[2]] : M.cavalos;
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
    // a plaquinha do nome da ativa: embaixo do cavalo, com 8 px de CSS até a borda (o ranchoPoe prende pela altura real)
    L.nome = { x: ca[0].cx, y: Math.min(ca[0].base + 3, H - 11 - Math.ceil(8 / css)), w: NOME_W };
    // o balão (D5) e o cartão da Diária no lugar dele (D3): embaixo, na faixa e.z; o cartão cresce para cima da base dele
    if (L.molde === 'retrato') {
      hb = balaoAlt(css, BALAO.baixo);
      L.balao = { onde: 'baixo', x: 8, y: H - 4 - hb, w: W - 16, h: hb };
      L.diaria = { x: 8, y: H - 4 - DIARIA.h, w: W - 16, h: DIARIA.h, botao: Math.max(DIARIA.botao, Math.ceil(min)) };
    } else {
      L.balao = { onde: 'alto', x: W - BALAO.alto[0] - 6, y: 5, w: BALAO.alto[0], h: balaoAlt(css, BALAO.alto[1]) };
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
    LAYOUTS[chave] = L; LAYOUTS_ORDEM.push(chave);
    while (LAYOUTS_ORDEM.length > LAYOUTS_MAX) delete LAYOUTS[LAYOUTS_ORDEM.shift()];
    return copiaL(L);
  }
  function copiaL(L) { return JSON.parse(JSON.stringify(L)); }

  /* ---------- metade de desenho (só no navegador): Rancho.grade, assa, cena, guardados, solta ----------
     A receita A4 da prévia aprovada (anexos/2026-12-20-rancho-a4-previa: js/tinta.js, os prédios; js/cenas.js,
     assaRancho e cenaRancho), portada: grade fina (g 2 nos aparelhos de grade par), contorno colorido, a luz numa camada
     só e a vida (moinho, fumaça, bandeiras, pássaros, borboletas, pólen, capim). Sem o fundo pintado do A2 e sem as horas
     do dia (é sempre a tarde da prévia). Pinta com curva e entrega em pixel: a mesma paleta e a mesma passada do pasto
     (Pasto.tinta). Diferenças da maquete: o acaso é o hash do pasto (a multiplicação da maquete perdia bits); as sombras
     são as de pixel (as suaves tinham alfa parcial no fundo); os raios de sol, a luz do sol e a vinheta vêm numa camada
     só, calculada pixel a pixel nas tintas da paleta (LUZ_TINTAS), parada (a maquete pulsava os raios). */
  var T = PASTO && PASTO.tinta;
  var LUZ_CAVALO = 0.4, LUZ_TINTAS = Object.freeze(['#fdcbb0', '#45293f', '#2e222f']);
  // a paleta pelos nomes da maquete (js/pixel.js): só cores da Resurrect 64
  var C = {
    tinta: '#2e222f', roxo1: '#3e3546', roxo2: '#625565', rosaP: '#966c6c', areiaP: '#ab947a', vio: '#694f62', lilas: '#7f708a',
    cinza: '#9babb2', claro: '#c7dcd0', branco: '#ffffff', vinho: '#6e2727', verm1: '#b33831', verm2: '#ea4f36', lar1: '#f57d4a',
    carm: '#ae2334', verm3: '#e83b3b', lar2: '#fb6b1d', ouro1: '#f79617', ouro2: '#f9c22b', uva: '#7a3045', mad1: '#9e4539',
    mad2: '#cd683d', mad3: '#e6904e', palha: '#fbb954', mad0: '#4c3e24', oliva: '#676633', capim: '#a2a947', lima: '#d5e04b',
    creme: '#fbff86', mata0: '#165a4c', verde1: '#239063', verde2: '#1ebc73', verde3: '#91db69', verde4: '#cddf6c',
    noite0: '#313638', musgo0: '#374e4a', musgo1: '#547e64', musgo2: '#92a984', musgo3: '#b2ba90', mar0: '#0b5e65',
    mar1: '#0b8a8f', mar2: '#0eaf9b', mar3: '#30e1b9', mar4: '#8ff8e2', azul0: '#323353', azul1: '#484a77', azul2: '#4d65b4',
    azul3: '#4d9be6', ceu: '#8fd3ff', ameixa: '#45293f', rox1: '#6b3e75', rox2: '#905ea9', rox3: '#a884f3', rosa0: '#eaaded',
    mag0: '#753c54', mag1: '#a24b6f', mag2: '#cf657f', mag3: '#ed8099', mag4: '#831c5d', mag5: '#c32454', rosa1: '#f04f78',
    rosa2: '#f68181', pele1: '#fca790', pele2: '#fdcbb0'
  };
  // a tarde da prévia: o sol no alto à esquerda (fração da largura e da altura do céu) e o véu de distância
  var TARDE = { ceu: [C.azul3, C.ceu, C.ceu, C.mar4], sol: [0.16, 0.1], forca: 0.7, veu: C.ceu };
  function H(x, y, s) { return T.hs(x, y, s); }
  var ret, pol, lin, elp, grad, rgba, tela, poe;
  if (T) { ret = T.ret; grad = T.grad; rgba = T.rgba; tela = T.tela; poe = T.poe; }
  // o caminho e a elipse da maquete: com curva cúbica (6 números) e elipse girada
  function caminho(c, pts) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else if (p.length === 6) c.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]); else c.lineTo(p[0], p[1]); }
    c.closePath();
  }
  pol = function (c, pts, col) { caminho(c, pts); c.fillStyle = col; c.fill(); };
  elp = function (c, cx, cy, rx, ry, col, rot) { c.fillStyle = col; c.beginPath(); c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, 6.2832); c.fill(); };
  lin = function (c, pts, col, w) { T.lin(c, pts, col, w); };
  function gradR(c, cx, cy, r0, r1, stops) { var g = c.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  // sprite com margem de 2 px de arte; cont: o contorno colorido do pasto (selout); sem cont, sem contorno
  function spr(w, h, g, fn, cont) {
    var cv = tela(w + 4, h + 4, g), c = cv.getContext('2d');
    c.translate(2, 2); fn(c); c.translate(-2, -2);
    T.pixeliza(cv);
    return cont ? T.contorno(cv) : cv;
  }
  // os sprites da cena, guardados por receita, grade, contorno e escala. Só os da última cena assada ficam (cada assa
  // começa uma guarda nova e reaproveita da anterior o que for igual): a janela que muda de tamanho não acumula sprites
  var SPRITES = {}, SPRITES_ANT = {};
  function S(chave, w, h, g, fn, o) {
    var e = o && o.esc || 1, k = chave + '|' + g + '|' + (o && o.cont ? 1 : 0) + '|' + e;
    if (!SPRITES[k]) SPRITES[k] = SPRITES_ANT[k] || spr(Math.ceil(w * e), Math.ceil(h * e), g, function (c) { c.scale(e, e); fn(c); }, o && o.cont);
    return SPRITES[k];
  }

  /* ---------- materiais (js/tinta.js) ---------- */
  var MAD, VERM, ARD, TELHA, FOLHA, IPE, PELO;
  MAD = [C.mad2, C.mad1, C.mad3, C.vinho]; VERM = [C.verm1, C.vinho, C.verm2, C.ameixa]; ARD = [C.roxo2, C.roxo1, C.lilas, C.tinta];
  TELHA = [C.mad1, C.vinho, C.mad2, C.ameixa];
  FOLHA = [C.verde1, C.mata0, C.verde2, null, C.verde3]; IPE = [C.ouro2, C.ouro1, C.creme, null, C.branco];
  PELO = { guara: [C.mad3, C.mad2, C.pele2], mare: [C.cinza, C.lilas, C.azul2], ticao: [C.roxo2, C.roxo1, C.lar2] };
  var PALETAS = { FOLHA: FOLHA, IPE: IPE };
  // tábuas: veio no sentido da tábua, fresta escura, fio de luz, nós
  function tabuas(c, x, y, w, h, p, passo, sem, vert) {
    var u = 1 / c._g, n = Math.ceil((vert ? w : h) / passo), i, k;
    ret(c, x, y, w, h, p[0]);
    for (i = 0; i < n; i++) {
      var a = i * passo, r = H(i, sem, 3), comp = vert ? h : w;
      if (vert) { ret(c, x + a, y, u, h, p[1]); if (r < 0.6) ret(c, x + a + u, y, u, h, p[2]); }
      else { ret(c, x, y + a, w, u, p[1]); if (r < 0.6) ret(c, x, y + a + u, w, u, p[2]); }
      for (k = 0; k < Math.max(1, Math.round(comp / 26)); k++) {
        var t = H(i, k, sem), pos = Math.round(t * (comp - 8)), lado = 2 + Math.round(H(k, i, sem + 1) * (passo - 4)), tam = 3 + Math.round(H(i + 3, k, sem) * 6);
        if (vert) ret(c, x + a + lado, y + pos, u, tam, t < 0.5 ? p[1] : p[2]); else ret(c, x + pos, y + a + lado, tam, u, t < 0.5 ? p[1] : p[2]);
      }
      if (r > 0.86) { if (vert) elp(c, x + a + passo / 2, y + H(i, 9, sem) * h, 1, 1.4, p[1]); else elp(c, x + H(i, 9, sem) * w, y + a + passo / 2, 1.4, 1, p[1]); }
    }
  }
  // sombra que desce de uma beirada, some em pontilhado (a passada de pixel entrega)
  function sombraTopo(c, x, y, w, h, col, forca) { c.fillStyle = grad(c, 0, y, 0, y + h, [[0, rgba(col, forca || 0.85)], [0.45, rgba(col, (forca || 0.85) * 0.55)], [1, rgba(col, 0)]]); c.fillRect(x, y, w, h); }
  // água de telhado: fiadas de telha dentro de um contorno
  function agua(c, pts, p, alt, sem, larg) {
    var u = 1 / c._g, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; larg = larg || 6;
    pts.forEach(function (q) { var X = q[q.length - 2], Y = q[q.length - 1]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); });
    x0 -= 4; x1 += 4; y0 -= 6;
    c.save(); caminho(c, pts); c.clip();
    ret(c, x0, y0, x1 - x0, y1 - y0 + 2, p[0]);
    for (var j = 0, y = y0; y < y1 + alt; y += alt, j++) {
      ret(c, x0, y + alt - u, x1 - x0, u, p[1]);
      for (var x = x0 - (j & 1) * (larg / 2); x < x1; x += larg) {
        var r = H(j, Math.round(x * 2), sem);
        ret(c, x, y, u, alt - u, p[1]);
        if (r < 0.34) ret(c, x + u, y, larg - 2 * u, u, p[2]);
        else if (r > 0.9) ret(c, x + u, y, larg - u, alt - u, p[1]);
        else if (r > 0.82 && p[4]) ret(c, x + u, y + u, larg - 2 * u, alt - 2 * u, p[4]);
      }
    }
    c.restore();
  }
  // copa: massas redondas em 3 tons + folhas soltas (luz de cima e da esquerda)
  function copa(c, cx, cy, r, p, sem, n) {
    n = n || 7; var i, a, d, u = 1 / c._g;
    for (i = 0; i < n; i++) { a = H(i, 1, sem) * 6.28; d = H(i, 2, sem) * r * 0.55; elp(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, r * (0.42 + H(i, 3, sem) * 0.25), r * (0.38 + H(i, 4, sem) * 0.22), p[1]); }
    for (i = 0; i < n; i++) { a = H(i, 1, sem) * 6.28; d = H(i, 2, sem) * r * 0.5; elp(c, cx + Math.cos(a) * d - r * 0.1, cy + Math.sin(a) * d * 0.7 - r * 0.12, r * (0.3 + H(i, 5, sem) * 0.2), r * (0.26 + H(i, 6, sem) * 0.18), p[0]); }
    for (i = 0; i < n - 2; i++) { a = H(i, 7, sem) * 6.28; d = H(i, 8, sem) * r * 0.45; elp(c, cx + Math.cos(a) * d - r * 0.22, cy + Math.sin(a) * d * 0.6 - r * 0.26, r * (0.14 + H(i, 9, sem) * 0.12), r * (0.11 + H(i, 10, sem) * 0.1), p[2]); }
    for (i = 0; i < n * 3; i++) { a = H(i, 11, sem) * 6.28; d = (0.5 + H(i, 12, sem) * 0.55) * r; ret(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.75, u * (1 + (i & 1)), u, a > 3 ? p[2] : p[1]); }
    if (p[4]) for (i = 0; i < n; i++) { a = 3.4 + H(i, 15, sem) * 2.2; d = H(i, 16, sem) * r * 0.6; elp(c, cx + Math.cos(a) * d - r * 0.1, cy + Math.sin(a) * d * 0.7 - r * 0.2, r * 0.1, r * 0.07, p[4]); }
    if (p[3]) for (i = 0; i < n; i++) { a = H(i, 13, sem) * 6.28; d = H(i, 14, sem) * r * 0.7; ret(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, Math.max(u, 1), Math.max(u, 1), p[3]); }
  }
  function arvore(c, x, by, alt, p, sem) {
    var r = alt * 0.3, cy = by - alt * 0.62;
    pol(c, [[x - 4, by], [x - 1.6, by - alt * 0.2, x - 2.4, by - alt * 0.5], [x + 1.4, by - alt * 0.5], [x + 1.8, by - alt * 0.2, x + 4.6, by]], C.mad0);
    lin(c, [[x - 1.2, by - 2], [x - 0.8, by - alt * 0.3, x - 1.4, by - alt * 0.46]], C.rosaP, 1);
    lin(c, [[x, by - alt * 0.36], [x + 6, by - alt * 0.5, x + 9, by - alt * 0.62]], C.mad0, 1.8); lin(c, [[x - 1, by - alt * 0.4], [x - 6, by - alt * 0.5, x - 9, by - alt * 0.6]], C.mad0, 1.6);
    [[-1, 0.12, 0.6], [1, 0.08, 0.62], [-0.5, -0.5, 0.58], [0.55, -0.56, 0.6], [0.05, -0.1, 0.7], [0, -0.92, 0.5]].forEach(function (q, n) { copa(c, x + q[0] * r, cy + q[1] * r, r * q[2], p, sem + n * 7, 5); });
  }
  function moita(c, x, by, r, p, sem, flor) { copa(c, x, by - r * 0.55, r, [p[0], p[1], p[2], flor], sem, 5); }
  function tufo(c, x, y, col, t) { var u = 1 / c._g; t = t || 3; lin(c, [[x, y], [x - 1.5, y - t]], col, u * 1.2); lin(c, [[x + 1, y], [x + 1, y - t - 1]], col, u * 1.2); lin(c, [[x + 2, y], [x + 4, y - t + 0.5]], col, u * 1.2); }
  function flores(c, x, y, sem, n) {
    var cores = [C.branco, C.ouro2, C.rosa1, C.rosa0], u = 1 / c._g;
    for (var i = 0; i < (n || 5); i++) { var fx = x + (H(i, 1, sem) - 0.5) * 16, fy = y + (H(i, 2, sem) - 0.5) * 7, col = cores[Math.floor(H(i, 3, sem) * cores.length)]; ret(c, fx, fy - 2, u, 2.5, C.verde1); ret(c, fx - u, fy - 3, Math.max(1, 2 * u), Math.max(1, 2 * u), col); }
  }
  function fardo(c, x, by, w, h, sem) {
    var u = 1 / c._g, y = by - h, i;
    pol(c, [[x + 1.5, y], [x + w - 1.5, y], [x + w, y + 1.5], [x + w, by], [x, by], [x, y + 1.5]], C.palha);
    ret(c, x + 1, y, w - 2, Math.max(u, 1.5), C.creme); ret(c, x, by - 2.5, w, 2.5, C.ouro1); ret(c, x + w - 2, y + 2, 2, h - 4, C.ouro1);
    for (i = 0; i < w * h / 9; i++) { var fx = x + 1 + H(i, 1, sem) * (w - 4), fy = y + 2 + H(i, 2, sem) * (h - 5); lin(c, [[fx, fy], [fx + 2.5, fy - 1]], H(i, 3, sem) < 0.5 ? C.ouro1 : C.creme, u); }
    ret(c, x + w * 0.28, y, Math.max(u, 0.8), h, C.mad1); ret(c, x + w * 0.7, y, Math.max(u, 0.8), h, C.mad1);
    for (i = 0; i < 4; i++) lin(c, [[x + H(i, 5, sem) * w, y + 1], [x + H(i, 5, sem) * w + (i & 1 ? 2 : -2), y - 2]], C.palha, u);
  }
  function barril(c, x, by, w, h) {
    var u = 1 / c._g, y = by - h;
    pol(c, [[x + 1.5, y], [x + w - 1.5, y], [x + w + 0.5, y + h * 0.5, x + w - 1.5, by], [x + 1.5, by], [x - 0.5, y + h * 0.5, x + 1.5, y]], C.mad1);
    for (var i = 1; i < 4; i++) ret(c, x + w * i / 4, y + 1, u, h - 2, C.vinho);
    ret(c, x + 1.5, y + 1, Math.max(u, 1), h - 2, C.mad2); ret(c, x + 3, y + 2, u, h - 5, C.mad3);
    ret(c, x, y + h * 0.2, w, Math.max(1, 2 * u), C.lilas); ret(c, x, y + h * 0.72, w, Math.max(1, 2 * u), C.lilas); ret(c, x, y + h * 0.2 + Math.max(1, 2 * u), w, u, C.roxo1); ret(c, x, y + h * 0.72 + Math.max(1, 2 * u), w, u, C.roxo1);
    elp(c, x + w / 2, y + 0.8, w / 2 - 1.2, 1.2, C.vinho);
  }
  function forcado(c, x, by, alt) { var u = 1 / c._g; lin(c, [[x, by], [x + alt * 0.22, by - alt]], C.mad3, 1.4); lin(c, [[x + alt * 0.22 - 2.5, by - alt - 5], [x + alt * 0.22 - 2.2, by - alt + 1], [x + alt * 0.22 + 2.8, by - alt], [x + alt * 0.22 + 3.2, by - alt - 6]], C.cinza, Math.max(u, 0.9)); lin(c, [[x + alt * 0.22 + 0.3, by - alt], [x + alt * 0.22 + 0.6, by - alt - 6]], C.cinza, Math.max(u, 0.9)); }
  function caixaFlores(c, x, by, w, sem) {
    var i; ret(c, x, by - 5, w, 5, C.mad1); ret(c, x, by - 5, w, 1, C.mad3); ret(c, x, by - 1, w, 1, C.vinho);
    for (i = 0; i < w / 4; i++) elp(c, x + 2 + i * 4, by - 6.5, 2.6, 2.2, i & 1 ? C.verde1 : C.verde2);
    for (i = 0; i < w / 3; i++) { var fx = x + 1.5 + i * 3 + H(i, 1, sem) * 1.5; elp(c, fx, by - 7.5 - H(i, 2, sem) * 3, 1.1, 1.1, [C.ouro2, C.branco, C.rosa1, C.creme][i % 4]); }
  }
  function lampiao(c, x, y) { ret(c, x - 0.5, y - 3, 1, 3, C.tinta); ret(c, x - 2.5, y, 5, 1.2, C.roxo1); ret(c, x - 2, y + 1.2, 4, 5, C.ouro2); ret(c, x - 1, y + 2, 2, 3, C.creme); ret(c, x - 2.5, y + 6.2, 5, 1.2, C.roxo1); ret(c, x - 2.5, y + 1.2, 0.6, 5, C.roxo1); ret(c, x + 1.9, y + 1.2, 0.6, 5, C.roxo1); }
  function ferradura(c, x, y, r) { c.strokeStyle = C.ouro1; c.lineWidth = Math.max(1.4, r * 0.55); c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r, 0.2, Math.PI - 0.2, true); c.stroke(); c.strokeStyle = C.ouro2; c.lineWidth = Math.max(0.8, r * 0.3); c.beginPath(); c.arc(x - 0.3, y - 0.3, r, 0.5, Math.PI - 0.2, true); c.stroke(); }
  // cabeça de cavalo espiando de uma baia (pequena, de enfeite)
  function cabeca(c, x, y, p, s) {
    s = s || 1; c.save(); c.translate(x, y); c.scale(s, s);
    pol(c, [[0, 18], [1.5, 7, 6, 2.5], [10, 4.5], [9.5, 12, 10, 18]], p[0]);
    elp(c, 11.5, 6.8, 5.6, 3, p[0], 0.42); elp(c, 15, 9, 2.2, 1.9, p[1], 0.3);
    pol(c, [[5.2, 3], [6.3, -1.6], [8.4, 2.4]], p[0]); pol(c, [[7.6, 2.6], [9.2, -1], [10.2, 3]], p[1]);
    lin(c, [[6, 1.5], [2.5, 6, 0.6, 15]], p[2], 2); lin(c, [[8.4, 3], [10.5, 4.4]], p[2], 1.4);
    ret(c, 10.4, 5, 1, 1.2, C.tinta); ret(c, 15.4, 9, 0.8, 0.8, C.tinta); lin(c, [[4.5, 16], [7, 9, 9.5, 8]], p[1], 1);
    c.restore();
  }
  // meia-porta de baia com travessa em X
  function meiaPorta(c, x, y, w, h, p, sem) {
    var u = 1 / c._g; tabuas(c, x, y, w, h, p, Math.max(4, w / 5), sem || 4, true);
    ret(c, x, y, w, Math.max(1.5, h * 0.12), p[2]); ret(c, x, y + h - Math.max(1.5, h * 0.12), w, Math.max(1.5, h * 0.12), p[1]); ret(c, x, y, Math.max(1, w * 0.06), h, p[2]); ret(c, x + w - Math.max(1, w * 0.06), y, Math.max(1, w * 0.06), h, p[1]);
    lin(c, [[x + 1.5, y + 2], [x + w - 1.5, y + h - 2]], p[2], Math.max(u, w * 0.05)); lin(c, [[x + w - 1.5, y + 2], [x + 1.5, y + h - 2]], p[2], Math.max(u, w * 0.05));
    ret(c, x + w * 0.2, y + 1, Math.max(1, w * 0.07), 1, C.roxo1); ret(c, x + w * 0.74, y + 1, Math.max(1, w * 0.07), 1, C.roxo1);
  }
  function pedras(c, x, y, w, h, sem) { ret(c, x, y, w, h, C.lilas); for (var i = 0, px = x; px < x + w; i++) { var pw = 4 + H(i, 1, sem) * 5; ret(c, px, y, 1 / c._g, h, C.roxo2); if (H(i, 2, sem) < 0.4) ret(c, px + 1, y, pw - 2, 1 / c._g, C.cinza); px += pw; } ret(c, x, y + h - 1 / c._g, w, 1 / c._g, C.roxo2); }

  /* ---------- os prédios (js/tinta.js; as caixas e o chão de cada um são os de Rancho.layout, SPR) ---------- */
  // Estábulo: celeiro de madeira, telhado de ardósia em curva, porta em arco, anexo com um cavalo espiando. 136 × 118; chão em 114
  function estabulo(c) {
    var u = 1 / c._g, by = 106, i;
    c.save(); c.translate(8, 8);
    var ax = 84, aw = 40, at = 68;
    tabuas(c, ax, at, aw, by - at, MAD, 6, 21, false); sombraTopo(c, ax, at, aw, 9, C.vinho);
    ret(c, ax + 8, at + 6, 26, by - at - 6, C.vinho); ret(c, ax + 10, at + 8, 22, by - at - 8, C.ameixa);
    c.fillStyle = gradR(c, ax + 21, by - 10, 2, 20, [[0, rgba(C.mad1, 0.9)], [1, rgba(C.ameixa, 0)]]); c.fillRect(ax + 10, at + 8, 22, by - at - 8);
    cabeca(c, ax + 13, at + 10, PELO.mare, 1);
    meiaPorta(c, ax + 9, by - 16, 24, 16, VERM, 6);
    agua(c, [[ax - 4, 56], [ax + aw - 9, 56], [ax + aw - 3, 62, ax + aw + 7, 72], [ax - 4, 72]], ARD, 4, 4);
    ret(c, ax - 4, 71, aw + 10, 1.5, C.roxo1); ret(c, ax - 2, 56, aw - 8, u, C.lilas);
    pedras(c, ax, by - 3, aw, 3, 5);
    var fora = [[-3, 60], [8, 51, 16, 31], [26, 11, 46, 8], [66, 11, 76, 31], [84, 51, 95, 60], [90, 62], [80, 53, 71, 34], [63, 17, 46, 15], [29, 17, 21, 34], [12, 53, 2, 62]];
    var dentro = [[2, 62], [12, 53, 21, 34], [29, 17, 46, 15], [63, 17, 71, 34], [80, 53, 90, 62], [88, by], [4, by]];
    c.save(); caminho(c, dentro); c.clip();
    tabuas(c, 0, 10, 92, by - 10, MAD, 6, 11, true);
    lin(c, [[2, 62], [12, 53, 21, 34], [29, 17, 46, 15], [63, 17, 71, 34], [80, 53, 90, 62]], rgba(C.vinho, 0.75), 5);
    c.fillStyle = grad(c, 70, 0, 90, 0, [[0, rgba(C.mad1, 0)], [0.5, rgba(C.mad1, 0.9)], [1, C.mad1]]); c.fillRect(60, 10, 32, by);
    c.restore();
    pol(c, fora, ARD[0]);
    c.save(); caminho(c, fora); c.clip();
    for (i = -3; i < 96; i += 4) ret(c, i, 6, u, 58, ARD[1]);
    lin(c, [[-3, 60], [8, 51, 16, 31], [26, 11, 46, 8], [66, 11, 76, 31], [84, 51, 95, 60]], ARD[2], 2.2);
    lin(c, [[46, 8], [66, 11, 76, 31], [84, 51, 95, 60]], ARD[0], 2.2);
    c.restore();
    ret(c, 44, 5, 4, 4, ARD[1]); ret(c, 45.5, -3, 1, 8, C.tinta); pol(c, [[40, -2], [47, -4], [47, 0]], C.ouro1); ret(c, 47, -2.6, 5, 1.2, C.ouro1); elp(c, 46, -4, 1.4, 1.4, C.ouro2);
    // janela do feno
    pol(c, [[38, 46], [38, 35], [42, 28, 46, 28], [50, 28, 54, 35], [54, 46]], C.pele2);
    pol(c, [[40, 46], [40, 36], [43, 30.5, 46, 30.5], [49, 30.5, 52, 36], [52, 46]], C.ameixa);
    elp(c, 46, 45, 6.5, 4.6, C.palha); elp(c, 44.5, 43.6, 3.6, 2.2, C.creme); lin(c, [[41, 46], [38, 49]], C.palha, 1); lin(c, [[50, 45], [53.5, 49.5]], C.ouro1, 1); lin(c, [[46, 47], [46.5, 50]], C.palha, 1);
    ret(c, 37, 46, 18, 1.5, C.areiaP); ret(c, 45, 23, 2, 5, C.vinho); elp(c, 46, 23, 1.6, 1.6, C.roxo1);
    // porta em arco, interior quente
    pol(c, [[25, by], [25, 74], [27, 60, 46, 59], [65, 60, 67, 74], [67, by]], C.pele2);
    pol(c, [[28, by], [28, 75], [30, 63, 46, 62], [62, 63, 64, 75], [64, by]], C.ameixa);
    c.save(); caminho(c, [[28, by], [28, 75], [30, 63, 46, 62], [62, 63, 64, 75], [64, by]]); c.clip();
    c.fillStyle = gradR(c, 46, by - 6, 3, 34, [[0, rgba(C.palha, 0.95)], [0.35, rgba(C.mad2, 0.8)], [0.7, rgba(C.vinho, 0.5)], [1, rgba(C.ameixa, 0)]]); c.fillRect(26, 60, 40, 50);
    ret(c, 28, 62, 36, 6, C.tinta); c.fillStyle = grad(c, 0, 66, 0, 78, [[0, C.tinta], [1, rgba(C.tinta, 0)]]); c.fillRect(28, 66, 36, 12);
    ret(c, 36, 76, 1.2, 30, rgba(C.vinho, 0.7)); ret(c, 55, 76, 1.2, 30, rgba(C.vinho, 0.7)); ret(c, 28, 84, 36, 1.2, rgba(C.vinho, 0.6));
    elp(c, 46, by + 1, 19, 5, C.palha); elp(c, 41, by - 1, 9, 2.6, C.creme); for (i = 0; i < 9; i++) lin(c, [[30 + i * 4, by - 2 - (i % 3)], [32 + i * 4, by - 5 - (i % 2)]], i & 1 ? C.ouro1 : C.creme, u);
    c.restore();
    ferradura(c, 46, 53, 3.2);
    // folhas da porta abertas
    [[[25, 71], [13, 74], [13, by + 1.5], [25, by]], [[67, 71], [79, 74], [79, by + 1.5], [67, by]]].forEach(function (q, n) {
      pol(c, q, n ? C.carm : VERM[0]); var x0 = q[1][0], x1 = q[0][0], e = n ? -1 : 1;
      lin(c, [[x1 - e * 1.2, 73], [x0 + e * 1.2, 75.6], [x0 + e * 1.2, by - 0.5], [x1 - e * 1.2, by - 1.6], [x1 - e * 1.2, 73]], C.pele2, 1.3);
      lin(c, [[x1 - e * 1.2, 73.5], [x0 + e * 1.2, by - 1]], C.pele2, 1.1); lin(c, [[x0 + e * 1.2, 76], [x1 - e * 1.2, by - 2]], C.pele2, 1.1);
    });
    lampiao(c, 19, 62);
    pedras(c, 4, by - 3, 9, 3, 2); pedras(c, 79, by - 3, 9, 3, 3);
    // trepadeira no canto esquerdo
    for (i = 0; i < 9; i++) elp(c, 3 + H(i, 1, 8) * 5, 58 + i * 5, 2.6 + H(i, 2, 8) * 1.6, 2.2, [C.verde1, C.verde2, C.verde1][i % 3]);
    for (i = 0; i < 5; i++) ret(c, 2 + H(i, 3, 8) * 6, 60 + i * 9, Math.max(1, u * 2), Math.max(1, u * 2), i & 1 ? C.rosa0 : C.branco);
    // objetos que quebram a linha reta do chão
    fardo(c, -8, by + 1, 15, 10, 3); fardo(c, -5, by - 9, 13, 9, 5); forcado(c, 8, by, 22);
    barril(c, 69, by + 1.5, 9, 13);
    moita(c, ax + aw + 2, by + 2, 6, FOLHA, 6, C.rosa0);
    c.restore();
  }
  // Haras: galpão comprido de madeira clara, telhado de musgo, duas baias e a placa do coração. 116 × 86; chão em 82
  function haras(c) {
    var u = 1 / c._g, by = 82;
    c.save(); c.translate(6, 0);
    tabuas(c, 4, 40, 96, by - 40, [C.mad3, C.mad2, C.palha, C.mad1], 7, 31, true); sombraTopo(c, 4, 40, 96, 10, C.mad1, 0.9);
    c.fillStyle = grad(c, 4, 0, 100, 0, [[0.7, rgba(C.mad1, 0)], [1, rgba(C.mad1, 0.6)]]); c.fillRect(4, 40, 96, by - 40);
    pedras(c, 4, by - 3, 96, 3, 7);
    [[13, PELO.guara], [59, PELO.ticao]].forEach(function (b, n) {
      pol(c, [[b[0] - 2, by], [b[0] - 2, 52], [b[0] + 2, 46, b[0] + 15, 46], [b[0] + 28, 46, b[0] + 32, 52], [b[0] + 32, by]], C.mad1);
      pol(c, [[b[0], by], [b[0], 53], [b[0] + 3, 48.5, b[0] + 15, 48.5], [b[0] + 27, 48.5, b[0] + 30, 53], [b[0] + 30, by]], C.ameixa);
      c.fillStyle = gradR(c, b[0] + 15, by - 14, 2, 20, [[0, rgba(C.mad1, 0.85)], [1, rgba(C.ameixa, 0)]]); c.fillRect(b[0], 48, 30, 30);
      if (n === 0) cabeca(c, b[0] + 6, 51, b[1], 1.05);
      meiaPorta(c, b[0], by - 17, 30, 17, [C.mad2, C.mad1, C.mad3, C.vinho], 9 + n);
    });
    agua(c, [[8, 12], [28, 9, 52, 11.5], [76, 9, 96, 12], [104, 30, 110, 42], [78, 40.5, 52, 42.5], [26, 40.5, -6, 42]], [C.musgo1, C.musgo0, C.musgo2, C.mata0, C.verde1], 5, 13, 7);
    lin(c, [[8, 12], [28, 9, 52, 11.5], [76, 9, 96, 12]], C.musgo2, 1.6); lin(c, [[-6, 42.5], [26, 41, 52, 43], [78, 41, 110, 42.5]], C.musgo0, 1.6);
    ret(c, 45, 41, u, 6, C.tinta); ret(c, 58, 41, u, 6, C.tinta);
    pol(c, [[42, 47], [62, 47], [63, 48], [63, 60], [62, 61], [42, 61], [41, 60], [41, 48]], C.pele2); ret(c, 42, 59, 20, 1.5, C.areiaP);
    pol(c, [[52, 58.5], [46, 53, 46.5, 50.5], [48.5, 48.5, 52, 51.5], [55.5, 48.5, 57.5, 50.5], [58, 53, 52, 58.5]], C.rosa1); elp(c, 49.5, 51.4, 1.1, 0.9, C.pele1);
    caixaFlores(c, 47, by + 1, 11, 9);
    fardo(c, 96, by + 1.5, 13, 9, 8);
    c.restore();
  }
  // Vendinha: barraca com toldo de babado, lampião e mercadoria, em duas partes (o lojista fica no meio). Chão em 76
  function lojaFundo(c) {
    var by = 76, i;
    ret(c, 8, 20, 3, by - 20, C.mad1); ret(c, 81, 20, 3, by - 20, C.mad1); ret(c, 8, 20, 1, by - 20, C.mad3); ret(c, 81, 20, 1, by - 20, C.mad3);
    ret(c, 11, 24, 70, 36, C.ameixa); c.fillStyle = gradR(c, 46, 34, 3, 40, [[0, rgba(C.mad1, 0.9)], [1, rgba(C.ameixa, 0)]]); c.fillRect(11, 24, 70, 36);
    for (var s = 0; s < 2; s++) {
      var sy = 36 + s * 12; ret(c, 11, sy, 70, 1.6, C.mad2); ret(c, 11, sy + 1.6, 70, 0.8, C.vinho);
      for (i = 0; i < 7; i++) { var col = [C.verm3, C.ouro2, C.mar3, C.rox3, C.verde3, C.rosa2, C.azul3][(i + s * 3) % 7], x = 14 + i * 9.5 + (s ? 2 : 0); if (i === 3 && s === 0) continue; pol(c, [[x + 0.8, sy - 6.5], [x + 4.2, sy - 6.5], [x + 5, sy - 5], [x + 5, sy], [x, sy], [x, sy - 5]], col); ret(c, x + 1.3, sy - 8, 2.4, 1.6, C.areiaP); ret(c, x + 0.8, sy - 5.2, 1, 2.4, C.branco); }
    }
  }
  function lojaFrente(c) {
    var u = 1 / c._g, by = 76, i;
    tabuas(c, 5, by - 21, 82, 21, MAD, 9, 41, true); ret(c, 3, by - 23, 86, 3.2, C.mad3); ret(c, 3, by - 23, 86, 1, C.palha); ret(c, 3, by - 19.8, 86, 1.2, C.vinho);
    sombraTopo(c, 5, by - 18.6, 82, 6, C.vinho, 0.7);
    for (i = 0; i < 3; i++) { pol(c, [[13 + i * 3, by - 23], [16 + i * 3, by - 23.6], [14.4 + i * 3, by - 29.5 + i]], C.lar2); lin(c, [[14.6 + i * 3, by - 29 + i], [14 + i * 3, by - 32 + i]], C.verde2, 1); }
    elp(c, 66, by - 25.5, 2.6, 2.6, C.verm3); elp(c, 71, by - 25.3, 2.5, 2.5, C.verm2); elp(c, 68.5, by - 29, 2.5, 2.4, C.carm); ret(c, 65.3, by - 26.8, 1, 1, C.pele2);
    tabuas(c, 70, by - 11, 15, 12.5, [C.mad3, C.mad2, C.palha, C.mad1], 4, 43, false); ret(c, 70, by - 11, 1.5, 12.5, C.mad1); ret(c, 83.5, by - 11, 1.5, 12.5, C.mad1);
    pol(c, [[-2, by + 1.5], [-3, by - 6, 0.5, by - 11], [3, by - 14], [6, by - 14], [8.5, by - 11, 12, by - 6], [11, by + 1.5]], C.areiaP); lin(c, [[2.5, by - 12.4], [6.5, by - 12.4]], C.mad1, 1); lin(c, [[1, by - 6], [3, by - 2]], C.pele2, 1); ret(c, 7, by - 9, 1, 8, C.rosaP);
    var n = 9;
    pol(c, [[-3, 19], [20, 3, 46, 3], [72, 3, 95, 19], [95, 22], [-3, 22]], C.branco);
    c.save(); caminho(c, [[-3, 19], [20, 3, 46, 3], [72, 3, 95, 19], [95, 22], [-3, 22]]); c.clip();
    for (i = 0; i < n; i++) if (!(i & 1)) pol(c, [[46 + (i - 4.5) * 4.4, 1], [46 + (i - 3.5) * 4.4, 1], [-3 + (i + 1) * 98 / n, 23], [-3 + i * 98 / n, 23]], C.verm3);
    c.fillStyle = grad(c, 0, 12, 0, 22, [[0, rgba(C.vio, 0)], [1, rgba(C.vio, 0.5)]]); c.fillRect(-4, 10, 100, 13); lin(c, [[-3, 19], [20, 3, 46, 3]], C.pele2, 1.2);
    c.restore();
    for (i = 0; i < n; i++) { var x0 = -3 + i * 98 / n, w = 98 / n; pol(c, [[x0, 21.5], [x0 + w, 21.5], [x0 + w, 25], [x0 + w / 2, 29.5, x0, 25]], i & 1 ? C.claro : C.verm1); }
    ret(c, -3, 21.2, 98, 1, C.vio);
    ret(c, 39, -2, u, 5, C.tinta); ret(c, 52, -2, u, 5, C.tinta);
    elp(c, 46, -4.5, 9, 6.5, C.mad1); elp(c, 46, -5, 8, 5.6, C.mad3); elp(c, 46, -5, 3.8, 3.8, C.ouro1); elp(c, 45.6, -5.4, 3, 3, C.ouro2); ret(c, 44.6, -7.4, 1.2, 1.6, C.creme);
    lampiao(c, 15, 26);
  }
  // Portão da pista: arco de madeira com a faixa quadriculada (as bandeiras são quadros à parte). 60 × 52; chão em 50
  function portao(c) {
    var by = 50, i, j;
    [[6, 0], [50, 1]].forEach(function (q) { ret(c, q[0], 12, 4.5, by - 12, C.mad2); ret(c, q[0], 12, 1.2, by - 12, C.mad3); ret(c, q[0] + 3.3, 12, 1.2, by - 12, C.mad1); pedras(c, q[0] - 1.5, by - 3, 7.5, 3, 12 + q[1]); elp(c, q[0] + 2.2, 11.5, 3, 2, C.mad1); });
    pol(c, [[2, 17], [30, 6, 58, 17], [58, 23], [30, 12.5, 2, 23]], C.mad1); lin(c, [[2, 17], [30, 6, 58, 17]], C.mad3, 1.2);
    c.save(); caminho(c, [[5, 23.5], [30, 14, 55, 23.5], [55, 32], [30, 23, 5, 32]]); c.clip();
    ret(c, 4, 12, 54, 22, C.branco);
    for (j = 0; j < 6; j++) for (i = 0; i < 14; i++) if ((i + j) & 1) ret(c, 4 + i * 4, 12 + j * 4 - Math.round(Math.abs(i - 6.5) * -0.9), 4, 4, C.tinta);
    c.restore();
    lin(c, [[5, 32], [30, 23, 55, 32]], C.lilas, 1);
  }
  // Canto do treino: salto listrado e fardos. 110 × 44; chão em 40
  function treino(c) {
    var by = 40, i;
    [10, 56].forEach(function (x) { ret(c, x, by - 30, 4, 30, C.claro); ret(c, x + 2.8, by - 30, 1.2, 30, C.cinza); pol(c, [[x - 3, by + 1], [x + 2, by - 5], [x + 7, by + 1]], C.cinza); elp(c, x + 2, by - 30.5, 2.6, 2, C.verm3); });
    [by - 24, by - 14].forEach(function (y) { for (i = 0; i < 7; i++) ret(c, 14 + i * 6, y, 6, 3.2, i & 1 ? C.branco : C.verm3); ret(c, 14, y + 2.4, 42, 0.9, C.vio); });
    fardo(c, 72, by + 1, 17, 11, 12); fardo(c, 76, by - 10, 14, 9, 14);
  }
  // o baú do treino: aberto (com o prêmio) ou fechado. 24 × 24; chão em 22
  function bau(c, aberto) {
    var by = 22;
    pol(c, [[1, by], [1, by - 10], [23, by - 10], [23, by]], C.mad1); ret(c, 1, by - 10, 22, 1.4, C.vinho); ret(c, 1, by - 10, 2.4, 10, C.ouro1); ret(c, 20.6, by - 10, 2.4, 10, C.ouro1); ret(c, 1.6, by - 10, 1, 10, C.ouro2);
    ret(c, 10, by - 9, 4, 5, C.ouro2); ret(c, 11.3, by - 7.5, 1.4, 2, C.tinta); ret(c, 1, by - 1.4, 22, 1.4, C.vinho);
    if (aberto) {
      elp(c, 12, by - 11, 10, 3.6, C.ouro1); elp(c, 10, by - 12.4, 6.5, 2.6, C.ouro2); elp(c, 7.5, by - 13, 2, 1.2, C.creme); ret(c, 15, by - 13.4, 2, 2, C.mar3); ret(c, 5, by - 11.5, 1.6, 1.6, C.verm3);
      pol(c, [[0, by - 13], [2, by - 21, 12, by - 22], [22, by - 21, 24, by - 13], [22, by - 16, 12, by - 17], [2, by - 16, 0, by - 13]], C.mad2); lin(c, [[1, by - 15], [3, by - 20.6, 12, by - 21.4], [21, by - 20.6, 23, by - 15]], C.mad3, 1); ret(c, 10.4, by - 21.6, 3.2, 3.4, C.ouro2);
    } else { pol(c, [[0, by - 9.5], [2, by - 16, 12, by - 16.5], [22, by - 16, 24, by - 9.5]], C.mad2); ret(c, 10.4, by - 16, 3.2, 6, C.ouro2); }
  }
  // Placa da Expedição: poste torto com duas setas e um lampião. 40 × 52; chão em 50
  function placaTrilha(c) {
    var by = 50;
    lin(c, [[19, by], [18, by - 22, 20, by - 45]], C.mad1, 3.4); lin(c, [[18.4, by], [17.4, by - 22, 19.4, by - 45]], C.mad2, 1.2);
    pol(c, [[7, by - 43], [30, by - 44.5], [36, by - 39], [30.5, by - 33.5], [7.5, by - 33]], C.mad3); ret(c, 9, by - 42, 20, 1, C.palha); lin(c, [[8, by - 34], [30, by - 34.6]], C.mad1, 1); lin(c, [[12, by - 39.4], [27, by - 40]], C.vinho, 1.2);
    pol(c, [[31, by - 29], [9, by - 30], [3, by - 24.5], [9, by - 19], [31, by - 20]], C.mad2); ret(c, 10, by - 28.6, 19, 1, C.mad3); lin(c, [[10, by - 20.4], [30, by - 21]], C.mad1, 1); lin(c, [[11, by - 24.6], [25, by - 25]], C.vinho, 1.2);
    lampiao(c, 31, by - 16);
    ret(c, 26, by - 19.6, 6, 1, C.tinta);
    moita(c, 16, by + 2, 6, FOLHA, 4, C.ouro2); elp(c, 26, by, 3.4, 2.2, C.lilas); elp(c, 25.4, by - 0.6, 2, 1.1, C.cinza);
  }
  // Caixa de correio (a recompensa do dia), sem a bandeirinha (ela é um quadro à parte: erguida só com prêmio). 28 × 38; chão em 36
  function correio(c) {
    var by = 36;
    lin(c, [[10, by], [10.5, by - 20]], C.mad1, 3); lin(c, [[9.4, by], [9.9, by - 20]], C.mad2, 1);
    pol(c, [[2, by - 20], [2, by - 26], [3, by - 31, 10, by - 31], [17, by - 31, 18, by - 26], [18, by - 20]], C.azul3); pol(c, [[2, by - 20], [2, by - 26], [3, by - 31, 7, by - 31], [5, by - 28, 5, by - 20]], C.azul2); ret(c, 2, by - 21, 16, 1.2, C.azul1); lin(c, [[6, by - 30], [10, by - 30.4, 15, by - 29]], C.ceu, 1);
    pol(c, [[7, by - 28], [15, by - 29], [15.6, by - 23.4], [7.6, by - 22.6]], C.branco); lin(c, [[7.4, by - 27.6], [11.4, by - 25.4], [15, by - 28.4]], C.cinza, 0.8);
    moita(c, 5, by + 1.5, 4.5, FOLHA, 9, C.rosa0);
  }
  // a bandeirinha da caixa de correio, erguida (no mesmo quadro de 28 × 38 do correio)
  function correioBandeira(c) { var by = 36; ret(c, 18, by - 34, 1.4, 10, C.tinta); pol(c, [[19.4, by - 34], [25, by - 32.6], [19.4, by - 30]], C.verm3); }
  function cocho(c) { var by = 12; pol(c, [[0, by - 9], [30, by - 9], [28, by - 2], [2, by - 2]], C.mad1); ret(c, 0, by - 9, 30, 1.4, C.mad3); ret(c, 1.5, by - 7.6, 27, 2, C.azul3); ret(c, 5, by - 7.6, 7, 0.9, C.ceu); ret(c, 3, by - 2, 2.6, 3, C.vinho); ret(c, 24.4, by - 2, 2.6, 3, C.vinho); }
  // cerca viva: postes de altura e prumo variados, réguas levemente caídas
  function cerca(c, x0, x1, y, alt, p, passo, sem) {
    var u = 1 / c._g, n = Math.round((x1 - x0) / passo), i;
    for (i = 0; i < n; i++) { var xa = x0 + i * passo, xb = xa + passo, d = 0.8 + H(i, 1, sem) * 1.6; [0.22, 0.6].forEach(function (f, k) { var yy = y + alt * f + (H(i, 2 + k, sem) - 0.5) * 1.4; lin(c, [[xa, yy], [(xa + xb) / 2, yy + d, xb, yy + (H(i + 1, 2 + k, sem) - 0.5) * 1.4]], p[1], 2.6); lin(c, [[xa, yy - 0.7], [(xa + xb) / 2, yy + d - 0.7, xb, yy - 0.7 + (H(i + 1, 2 + k, sem) - 0.5) * 1.4]], p[0], 1.3); }); }
    for (i = 0; i <= n; i++) { var x = x0 + i * passo, h = alt + (H(i, 5, sem) - 0.4) * 4, t = (H(i, 6, sem) - 0.5) * 1.6; pol(c, [[x - 1.8, y + alt], [x - 1.8 + t, y + alt - h + 1], [x + t, y + alt - h - 0.6], [x + 1.8 + t, y + alt - h + 1], [x + 1.8, y + alt]], p[0]); lin(c, [[x + 1.1, y + alt], [x + 1.1 + t, y + alt - h + 1.5]], p[1], 1); if (p[2]) lin(c, [[x - 1.2, y + alt - 1], [x - 1.2 + t, y + alt - h + 1.5]], p[2], u); if (H(i, 7, sem) < 0.5) tufo(c, x - 3, y + alt + 1, C.verde1, 3); }
  }
  // Moinho: torre de madeira e pedra (as pás são 8 quadros à parte). 36 × 64; chão em 62; eixo em (18, 20)
  function moinhoTorre(c) {
    var by = 62;
    pol(c, [[9, by], [12, 24], [14, 19, 18, 18], [22, 19, 24, 24], [27, by]], C.areiaP); pol(c, [[19, by], [19, 18.4], [22, 19, 24, 24], [27, by]], C.rosaP);
    for (var j = 0; j < 6; j++) ret(c, 10, 28 + j * 6, 16, 0.8, C.roxo2);
    pol(c, [[9, 20], [18, 9], [27, 20]], C.mad1); pol(c, [[18, 9], [27, 20], [20, 20]], C.vinho); ret(c, 15.5, 30, 5, 7, C.ameixa); ret(c, 16, by - 9, 5, 9, C.vinho); pedras(c, 8, by - 3, 20, 3, 30);
  }
  function moinhoPas(c, ang) {
    c.save(); c.translate(24, 24); c.rotate(ang);
    for (var k = 0; k < 4; k++) { c.rotate(Math.PI / 2); ret(c, -0.8, -22, 1.6, 22, C.mad0); pol(c, [[1, -21], [7, -21], [7, -6], [1, -6]], C.pele2); for (var j = 0; j < 4; j++) ret(c, 1, -18 + j * 3.6, 6, 0.8, C.areiaP); ret(c, 3.6, -21, 0.8, 15, C.areiaP); }
    c.restore(); elp(c, 24, 24, 2.2, 2.2, C.roxo1);
  }
  // Casinha ao longe (de onde sai a fumaça). 36 × 32; chão em 30
  function casinha(c) {
    var by = 30;
    ret(c, 6, 14, 24, by - 14, C.pele2); ret(c, 22, 14, 8, by - 14, C.areiaP); agua(c, [[2, 15], [9, 4], [27, 4], [34, 15]], TELHA, 3, 50, 5); ret(c, 2, 14.4, 32, 1, C.vinho);
    ret(c, 23, 0, 4, 6, C.rosaP); ret(c, 22.4, -1, 5.2, 1.4, C.roxo2); ret(c, 10, 19, 5, 5, C.ouro2); ret(c, 12.2, 19, 0.8, 5, C.mad1); ret(c, 18, 20, 5, by - 20, C.mad1);
  }

  /* ---------- o cenário (js/cenas.js: chaoRancho e longeRancho) ---------- */
  function pronta(im) { return !!im && (im.naturalWidth || im.width) > 0 && im.complete !== false; }
  // uma camada da região repetida na largura W (ou recortada), com o véu de distância por troca de paleta
  function faixa(im, W, g, dx, veu, alfa) {
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, cv = tela(W, ih, g), c = cv.getContext('2d'), x;
    c.imageSmoothingEnabled = false;
    for (x = ((dx % iw) + iw) % iw - iw; x < W; x += iw) c.drawImage(im, x, 0, iw, ih);
    if (veu) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = rgba(veu, alfa); c.fillRect(0, 0, W, ih); c.globalCompositeOperation = 'source-over'; }
    return T.pixeliza(cv, 0);
  }
  // o céu da tarde em faixas e o sol (pixel, na resolução da arte)
  function ceuDe(W, hc) {
    var cv = tela(W, hc, 1), c = cv.getContext('2d'), k = TARDE.ceu, sx = TARDE.sol[0] * W, sy = TARDE.sol[1] * hc;
    c.fillStyle = grad(c, 0, 0, 0, hc, [[0, k[0]], [0.2, k[0]], [0.27, k[1]], [0.5, k[1]], [0.57, k[2]], [0.78, k[2]], [0.85, k[3]], [1, k[3]]]);
    c.fillRect(0, 0, W, hc);
    elp(c, sx, sy, 9, 9, C.creme); elp(c, sx - 1, sy - 1, 6.5, 6.5, C.branco);
    return T.pixeliza(cv);
  }
  function chaoDe(c, Q) {
    var W = Q.W, Hh = Q.H, f = Q.f, u = 1 / c._g, i, x, y;
    function onda(y0, a, s) { var p = [[-2, Hh + 2], [-2, y0]]; for (var xx = 0; xx <= W + 12; xx += 12) p.push([xx - 6, y0 + Math.sin(xx / 31 + s) * a * 1.4 - a, xx, y0 + Math.sin(xx / 31 + s) * a + Math.sin(xx / 13 + s * 2) * a * 0.4]); p.push([W + 2, Hh + 2]); return p; }
    // a pista ao fundo
    ret(c, 0, f - 6, W, 18, C.mad3); ret(c, 0, f - 6, W, 1, C.palha);
    for (i = 0; i < W / 3; i++) ret(c, H(i, 1, 9) * W, f - 4 + H(i, 2, 9) * 11, 3, u, i & 1 ? C.palha : C.mad2);
    // o pasto em três planos ondulados: o de trás mais frio, o da frente mais claro
    pol(c, onda(f + 9, 1.2, 0.5), C.verde2);
    lin(c, onda(f + 9, 1.2, 0.5).slice(1, -1), C.verde1, 1.6);
    c.fillStyle = C.verde3; caminho(c, onda(Q.b1, 3, 1.4)); c.fill();
    lin(c, onda(Q.b1, 3, 1.4).slice(1, -1), C.verde4, 1.2);
    c.fillStyle = grad(c, 0, f + 10, 0, Q.b1, [[0, rgba(C.verde1, 0.3)], [0.3, rgba(C.verde1, 0)]]); c.fillRect(0, f + 10, W, Q.b1 - f - 10);
    c.fillStyle = grad(c, 0, Q.b2 - 22, 0, Q.b2, [[0, rgba(C.verde2, 0)], [1, rgba(C.verde2, 0.5)]]); c.fillRect(0, Q.b2 - 22, W, 22);
    pol(c, onda(Q.b2, 2.4, 3.1), C.verde3); lin(c, onda(Q.b2, 2.4, 3.1).slice(1, -1), C.verde4, 1.2);
    c.fillStyle = grad(c, 0, Q.b3 - 26, 0, Q.b3, [[0, rgba(C.verde2, 0)], [1, rgba(C.verde2, 0.45)]]); c.fillRect(0, Q.b3 - 26, W, 26);
    pol(c, onda(Q.b3, 2.6, 5.2), C.verde3); lin(c, onda(Q.b3, 2.6, 5.2).slice(1, -1), C.verde4, 1.4);
    c.fillStyle = grad(c, 0, Hh - 60, 0, Hh, [[0, rgba(C.verde4, 0)], [1, rgba(C.verde4, 0.6)]]); c.fillRect(0, Hh - 60, W, 60);
    // as trilhas: a principal (do portão ao piquete, alargando)
    function fita(pts, borda, cor) {
      var esq = [], dir = [], n = 26, k, t;
      for (k = 0; k <= n; k++) {
        t = k / n * (pts.length - 1);
        var a = Math.min(pts.length - 2, Math.floor(t)), fr = t - a, p0 = pts[Math.max(0, a - 1)], p1 = pts[a], p2 = pts[a + 1], p3 = pts[Math.min(pts.length - 1, a + 2)], q = [0, 0, 0];
        for (var d = 0; d < 3; d++) q[d] = 0.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * fr + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * fr * fr + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * fr * fr * fr);
        var w = q[2] / 2 + borda + Math.sin(k * 1.7) * 0.8; esq.push([q[0] - w, q[1]]); dir.push([q[0] + w + Math.sin(k * 2.3) * 0.8, q[1]]);
      }
      pol(c, esq.concat(dir.reverse()), cor);
    }
    fita(Q.trilha, 2, C.mad2); fita(Q.trilha, 0, C.mad3);
    var fim = Q.trilha[Q.trilha.length - 1]; elp(c, fim[0], fim[1] + 4, fim[2] * 0.62 + 2, 9, C.mad2); elp(c, fim[0], fim[1] + 3, fim[2] * 0.62, 7.4, C.mad3);
    for (i = 0; i < 60; i++) { var s0 = Q.trilha[i % (Q.trilha.length - 1)], e0 = Q.trilha[i % (Q.trilha.length - 1) + 1], t0 = H(i, 3, 4), px = s0[0] + (e0[0] - s0[0]) * t0 + (H(i, 4, 4) - 0.5) * (s0[2] + (e0[2] - s0[2]) * t0) * 0.7, py = s0[1] + (e0[1] - s0[1]) * t0; ret(c, px, py, 2 + (i % 3), u, i % 4 ? C.palha : C.mad2); }
    // o chão batido: a porta do estábulo, o treino e o cocho
    var es = Q.est[2], ex = Q.est[0] + (8 + 46) * es, ey = Q.est[1] - 8 * es;
    elp(c, ex, ey + 4, 26 * es, 5, C.mad3); elp(c, ex - 3, ey + 3, 16 * es, 2.4, C.palha);
    elp(c, Q.treino[0] + 52, Q.treino[1] - 2, 62, 10, C.mad2); elp(c, Q.treino[0] + 52, Q.treino[1] - 3, 56, 7.4, C.mad3); elp(c, Q.treino[0] + 40, Q.treino[1] - 4, 30, 3, C.palha);
    elp(c, Q.cocho[0] + 15, Q.cocho[1] + 1, 24, 4, C.capim);
    for (i = 0; i < 18; i++) { x = H(i, 12, 6) * W; y = Q.b1 + 8 + H(i, 13, 6) * (Hh - Q.b1 - 30); c.fillStyle = rgba(i % 3 ? C.verde2 : C.capim, 0.3); c.beginPath(); c.ellipse(x, y, 12 + H(i, 14, 6) * 22, 2.5 + H(i, 15, 6) * 4, 0, 0, 6.3); c.fill(); }
    // o capim: tufos claros e escuros, mais ralos ao longe
    for (i = 0; i < W * (Hh - f) / 150; i++) {
      x = H(i, 5, 2) * W; y = f + 14 + H(i, 6, 2) * (Hh - f - 14);
      var longe = (y - f) / (Hh - f), r = H(i, 7, 2);
      if (r > 0.35 + longe * 0.65) continue;
      tufo(c, x, y, H(i, 8, 2) < 0.55 ? (y < Q.b1 ? C.verde3 : C.verde4) : (y < Q.b1 ? C.verde1 : C.verde2), 2 + longe * 2.4);
    }
    for (i = 0; i < 26; i++) { x = H(i, 9, 3) * W; y = Q.b1 + H(i, 10, 3) * (Hh - Q.b1); ret(c, x, y, 3 + H(i, 11, 3) * 5, u, C.capim); }
    Q.flores.forEach(function (q, n) { flores(c, q[0], q[1], n + 3, 6); });
    // as sombras de pixel dos prédios, das árvores e da placa
    elp(c, Q.est[0] + 80 * es, Q.est[1] - 5 * es, 70 * es, 5, C.verde1); elp(c, Q.har[0] + 68 * Q.har[2], Q.har[1] - 1, 60 * Q.har[2], 4.5, C.verde1);
    elp(c, Q.loja[0] + 54 * Q.loja[2], Q.loja[1] - 2, 48 * Q.loja[2], 4.5, C.verde1); elp(c, Q.treino[0] + 60, Q.treino[1] - 2, 50, 3, C.verde1);
    Q.arvores.forEach(function (a) { elp(c, a[0] + 6, a[1], a[2] * 0.34, 2.6, C.verde1); }); elp(c, Q.placa[0] + 26, Q.placa[1], 12, 2.4, C.verde1);
  }
  // o longe: a serra do Cerrado, o campo distante, a mata e o morrinho (o moinho e a casinha ficam nele)
  function longeDe(c, Q, reg, g) {
    var W = Q.W, f = Q.f, i, cv;
    if (reg) { cv = faixa(reg.horizonte, W, g, Q.ox, TARDE.veu, 0.34); c.drawImage(cv, 0, Q.horY, W, cv._h); }
    var campo = tela(W, 50, g), kc = campo.getContext('2d');
    kc.fillStyle = grad(kc, 0, 0, 0, 50, [[0, C.musgo3], [0.3, C.musgo2], [0.7, C.musgo2], [1, C.musgo1]]); kc.fillRect(0, 0, W, 50); T.pixeliza(campo);
    c.drawImage(campo, 0, f - 50, W, 50);
    if (reg) { cv = faixa(reg.meio, W, g, Q.ox + 90, TARDE.veu, 0.2); c.drawImage(cv, 0, f - 8 - 112, W, 112); }
    var m = Q.morro, mw = Q.morroW, p = [[-2, f + 4], [-2, m + 6], [mw * 0.12, m - 5, mw * 0.3, m], [mw * 0.55, m + 6, mw * 0.75, m + 18], [mw * 0.9, f - 6, mw, f + 4]];
    var morro = tela(W, f + 6, g), mc = morro.getContext('2d');
    pol(mc, p, C.musgo1); lin(mc, p.slice(1, -1), C.musgo2, 1.6);
    mc.save(); caminho(mc, p); mc.clip();
    mc.fillStyle = grad(mc, 0, m - 6, 0, f, [[0, rgba(C.musgo2, 0.7)], [0.35, rgba(C.musgo2, 0)], [0.7, rgba(C.verde1, 0)], [1, rgba(C.verde1, 0.7)]]); mc.fillRect(0, 0, W, f + 6);
    for (i = 0; i < 22; i++) elp(mc, H(i, 1, 21) * mw, m + 6 + H(i, 2, 21) * (f - m), 3 + H(i, 3, 21) * 4, 1.6, i & 1 ? C.musgo0 : C.musgo2);
    mc.restore();
    T.pixeliza(morro);
    c.drawImage(morro, 0, 0, W, f + 6);
  }

  /* ---------- a luz: a única camada com alfa parcial, pixel a pixel nas tintas da paleta ---------- */
  // o sol (pele2, do alto à esquerda), os raios dele (parados, a 0,6 da força da prévia) e a vinheta (ameixa e tinta)
  var RGB_TINTAS = LUZ_TINTAS.map(function (h) { return T ? T.rgb(h) : [0, 0, 0]; });
  // o acumulador da conta "over" de um pixel (cor multiplicada pelo alfa): a camada nova por cima do que já tem
  var AC = [0, 0, 0, 0];
  function sobre(q, a) { if (a <= 0) return; var e = 1 - a; AC[0] = q[0] * a + AC[0] * e; AC[1] = q[1] * a + AC[1] * e; AC[2] = q[2] * a + AC[2] * e; AC[3] = a + AC[3] * e; }
  function luzDe(W, Hh, hc) {
    var cv = T.canvas(W, Hh), c = cv.getContext('2d'), d = c.createImageData(W, Hh), p = d.data, x, y, n;
    var sx = TARDE.sol[0] * W, sy = TARDE.sol[1] * hc, fo = TARDE.forca, dir = sx < W / 2 ? 1 : -1;
    var raios = [0, 1, 2, 3].map(function (i) {
      var a = -dir * (0.42 + i * 0.03);
      return { x: sx + dir * (20 + i * W * 0.16), y: -10, dx: -Math.sin(a), dy: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a), larg: 16 + i * 7, comp: Hh * (0.6 + i * 0.1) };
    });
    var vc = [W / 2, Hh * 0.52], v0 = Math.min(W, Hh) * 0.42, v1 = Math.max(W, Hh) * 0.74, s1 = Hh * 0.9;
    function rampa(t, st) { for (var j = 0; j < st.length - 2 && t > st[j + 1][0]; j++); var a = st[j], b = st[j + 1]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); }
    var SOL = [[0, 0.5 * fo], [0.3, 0.22 * fo], [1, 0]], RAIO = [[0, 0.34 * 0.6], [0.5, 0.16 * 0.6], [1, 0]], VIN = [[0, 0], [0.7, 0.2], [1, 0.4]];
    for (y = 0; y < Hh; y++) for (x = 0; x < W; x++) {
      var px = x + 0.5, py = y + 0.5;
      AC[0] = AC[1] = AC[2] = AC[3] = 0;
      var ds = Math.sqrt((px - sx) * (px - sx) + (py - sy) * (py - sy));
      sobre(RGB_TINTAS[0], rampa(Math.max(0, (ds - 4) / (s1 - 4)), SOL));
      for (n = 0; n < raios.length; n++) {
        var r = raios[n], ox = px - r.x, oy = py - r.y, ao = ox * r.dx + oy * r.dy;
        if (ao < 0 || ao > r.comp) continue;
        var tr = ao / r.comp, meia = r.larg / 2 + (r.larg * 1.6 - r.larg / 2) * tr, at = Math.abs(ox * r.nx + oy * r.ny);
        var borda = Math.max(0, Math.min(1, (meia + 3 - at) / 6));
        sobre(RGB_TINTAS[0], rampa(tr, RAIO) * borda);
      }
      var dv = Math.sqrt((px - vc[0]) * (px - vc[0]) + (py - vc[1]) * (py - vc[1])), tv = Math.max(0, Math.min(1, (dv - v0) / (v1 - v0)));
      sobre(tv < 0.7 ? RGB_TINTAS[1] : RGB_TINTAS[2], rampa(tv, VIN));
      var i = (y * W + x) * 4, A = AC[3], a8 = Math.round(A * 255);
      if (!a8) continue;
      p[i] = Math.round(AC[0] / A); p[i + 1] = Math.round(AC[1] / A); p[i + 2] = Math.round(AC[2] / A); p[i + 3] = a8;
    }
    c.putImageData(d, 0, 0);
    return cv;
  }

  /* ---------- assar ---------- */
  // as coordenadas de desenho, do layout (o formato da maquete: [x, base, escala])
  function quadro(L) {
    var P = L.predios, K = L.cenario;
    return {
      W: L.W, H: L.H, f: L.f, ox: K.ox, horY: K.horY, nuvY: K.nuvY, arq: K.arq, morro: K.morro, morroW: K.morroW, b1: K.b1, b2: K.b2, b3: K.b3,
      moinho: K.moinho, casinha: K.casinha, trilha: K.trilha, cocho: K.cocho, frente: K.frente, flores: K.flores, arvores: K.arvores, moitas: K.moitas,
      aves: K.aves, cerca: L.cerca, portao: P.pista.ancora, est: [P.estabulo.ancora[0], P.estabulo.ancora[1], P.estabulo.s],
      har: [P.haras.ancora[0], P.haras.ancora[1], P.haras.s], placa: [P.expedicao.ancora[0], P.expedicao.ancora[1], P.expedicao.s],
      treino: [P.treino.ancora[0], P.treino.ancora[1], P.treino.s], bau: P.treino.bau, npc: P.treino.npc,
      correio: [P.diaria.ancora[0], P.diaria.ancora[1], P.diaria.s], loja: [P.loja.ancora[0], P.loja.ancora[1], P.loja.s], lojista: P.loja.lojista
    };
  }
  var CENAS = [], ASSADAS = 0;
  // o: { L, g, regiao: { nuvens, horizonte, meio, arquibancada, capim }, gente: { peao, lojista }, luz }. As imagens só
  // entram prontas (sem elas, a cena sai sem a serra, a mata, a arquibancada, o capim ou os bonecos; o jogo assa de novo
  // quando chegam). Devolve R = { W, H, g, hc, ceu, nuvens, fundo, frente, luz, pas, bandeiras, bau, bandeira, capim, geo }
  function assa(o) {
    var L = o.L, W = L.W, Hh = L.H, g = o.g === 2 ? 2 : 1, luz = o.luz !== false, rg = o.regiao || {}, gt = o.gente || {}, i;
    var reg = ['nuvens', 'horizonte', 'meio'].every(function (n) { return pronta(rg[n]); }) ? rg : null;
    var arq = pronta(rg.arquibancada) ? rg.arquibancada : null, capim = pronta(rg.capim) ? rg.capim : null;
    var peao = pronta(gt.peao) ? gt.peao : null, lojista = pronta(gt.lojista) ? gt.lojista : null;
    var base = [W, Hh, L.f, L.s, g, luz ? 1 : 0].join('|'), chave = base + '|' + [reg ? 1 : 0, arq ? 1 : 0, capim ? 1 : 0, peao ? 1 : 0, lojista ? 1 : 0].join('|');
    for (i = 0; i < CENAS.length; i++) if (CENAS[i].chave === chave) { var e0 = CENAS.splice(i, 1)[0]; CENAS.push(e0); return e0.R; }
    ASSADAS++;
    SPRITES_ANT = SPRITES; SPRITES = {};
    var Q = quadro(L), f = Q.f, co = { cont: true }, hc = f + 8;
    var R = { W: W, H: Hh, g: g, hc: hc, geo: Q };
    R.ceu = T.comum(ceuDe(W, hc));
    R.nuvens = reg ? T.comum(faixa(reg.nuvens, 384, g, 0, null)) : null;
    // o fundo: tudo que não se mexe, do horizonte aos prédios do meio e à cerca do piquete
    var fundo = tela(W, Hh, g), c = fundo.getContext('2d');
    longeDe(c, Q, reg, g);
    var mo = Q.moinho, ca = Q.casinha;
    poe(c, S('casinha', 36, 36, g, function (k) { k.translate(0, 4); casinha(k); }, { cont: true, esc: ca[2] }), ca[0], ca[1] - 34 * ca[2]);
    poe(c, S('moinho', 36, 64, g, moinhoTorre, { cont: true, esc: mo[2] }), mo[0], mo[1] - 62 * mo[2]);
    if (arq) c.drawImage(arq, Q.arq, f - 104);
    var chao = tela(W, Hh, g); chaoDe(chao.getContext('2d'), Q); T.pixeliza(chao);
    c.drawImage(chao, 0, 0, W, Hh);
    poe(c, S('cercaP' + W, W + 8, 14, g, function (k) { cerca(k, 2, W + 6, 0, 10, [C.branco, C.cinza, null], 11, 3); }), -4, f - 15);
    poe(c, S('portao', 60, 52, g, portao, co), Q.portao[0], f + 6 - 50);
    Q.arvores.forEach(function (a) { poe(c, S('arv' + a[3] + a[4] + a[2], 44, a[2] + 6, g, function (k) { arvore(k, 20, a[2] + 4, a[2], PALETAS[a[3]], a[4]); }, co), a[0] - 20, a[1] - a[2] - 4); });
    poe(c, S('haras', 116, 86, g, haras, { cont: true, esc: Q.har[2] }), Q.har[0], Q.har[1] - 82 * Q.har[2]);
    poe(c, S('estabulo', 136, 118, g, estabulo, { cont: true, esc: Q.est[2] }), Q.est[0], Q.est[1] - 114 * Q.est[2]);
    poe(c, S('placaT', 40, 52, g, placaTrilha, { cont: true, esc: Q.placa[2] }), Q.placa[0], Q.placa[1] - 50 * Q.placa[2]);
    Q.moitas.forEach(function (m) { poe(c, S('moita' + m[2] + m[3], 20, 16, g, function (k) { moita(k, 10, 14, m[2], FOLHA, m[3], [C.rosa0, C.ouro2, C.branco][m[3] % 3]); }, co), m[0] - 10, m[1] - 14); });
    var sCorreio = S('correio', 28, 38, g, correio, { cont: true, esc: Q.correio[2] }), correioAtras = Q.correio[1] < Q.cerca[2];
    if (correioAtras) poe(c, sCorreio, Q.correio[0], Q.correio[1] - 36 * Q.correio[2]);
    var cw = Q.cerca[1] - Q.cerca[0];
    poe(c, S('cercaQ' + cw, cw + 8, Q.cerca[3] + 10, g, function (k) { cerca(k, 4, cw + 4, 4, Q.cerca[3], [C.pele2, C.areiaP, C.branco], 17, 5); }, co), Q.cerca[0] - 4, Q.cerca[2] - 4);
    poe(c, S('cocho', 30, 14, g, cocho, co), Q.cocho[0], Q.cocho[1] - 12);
    R.fundo = T.comum(T.pixeliza(fundo, 0));
    // a frente: o treino, o peão, a vendinha e o lojista (e o correio, quando fica na frente da cerca): passam na frente
    // dos cavalos, como na prévia (os da fila de baixo estão mais perto)
    var fr = tela(W, Hh, g), k = fr.getContext('2d'), ts = Q.treino[2], ls = Q.loja[2];
    poe(k, S('treino', 110, 44, g, treino, { cont: true, esc: ts }), Q.treino[0], Q.treino[1] - 40 * ts);
    if (peao) k.drawImage(peao, Q.npc[0], Q.npc[1]);
    if (!correioAtras) poe(k, sCorreio, Q.correio[0], Q.correio[1] - 36 * Q.correio[2]);
    var lx = Q.loja[0], ly = Q.loja[1] - 76 * ls - 8;
    poe(k, S('lojaF', 96, 88, g, function (q) { q.translate(2, 10); lojaFundo(q); }, { esc: ls }), lx - 2, ly);
    if (lojista) k.drawImage(lojista, Q.lojista[0], Q.lojista[1]);
    poe(k, S('lojaR', 96, 88, g, function (q) { q.translate(2, 10); lojaFrente(q); }, { cont: true, esc: ls }), lx - 2, ly);
    // só a faixa de linhas onde há desenho (R.fy, em pixels de arte, é o topo dela)
    T.pixeliza(fr, 0);
    var fx = faixaOpaca(fr);
    R.fy = fx ? Math.floor(fx.y0) : 0;
    var fh = fx ? Math.ceil(fx.y1) - R.fy : 1, fc = tela(W, fh, g);
    if (fx) fc.getContext('2d').drawImage(fr, 0, R.fy * g, W * g, fh * g, 0, 0, W, fh);
    R.frente = fx ? T.comum(fc) : null;
    // as peças que se mexem (e as que mudam com o estado: o baú e a bandeirinha do correio)
    R.pas = []; for (i = 0; i < 8; i++) R.pas.push(S('pas' + i, 48, 48, g, (function (a) { return function (q) { moinhoPas(q, a); }; })(i * Math.PI / 16), { cont: true, esc: mo[2] }));
    R.bandeiras = [0, 1].map(function (n) {
      return [C.verm3, C.ouro2].map(function (cor, j) {
        return S('band' + n + j, 14, 16, g, function (q) { ret(q, 1, 0, 1.4, 16, C.tinta); pol(q, n ? [[2.4, 1], [7, 2.6, 12, 1.4], [11, 5, 12, 7.4], [7, 8.4, 2.4, 7]] : [[2.4, 1], [7, 0, 12, 2.4], [11.4, 5, 12, 8], [7, 6.4, 2.4, 7]], cor); }, co);
      });
    });
    R.bau = [false, true].map(function (ab) { return S('bau' + (ab ? 1 : 0), 24, 24, g, function (q) { bau(q, ab); }, { cont: true, esc: ts }); });
    R.bandeira = S('correioB', 28, 38, g, correioBandeira, { cont: true, esc: Q.correio[2] });
    R.capim = capim ? T.comum(faixa(capim, 384, g, 0, null)) : null;
    R.luz = luz ? luzDe(W, Hh, hc) : null;
    SPRITES_ANT = {};
    // a cena do mesmo tamanho assada antes de alguma imagem chegar não volta mais: sai do cache
    CENAS = CENAS.filter(function (c0) { return c0.base !== base; });
    CENAS.push({ chave: chave, base: base, R: R });
    while (CENAS.length > 2) CENAS.shift();
    return R;
  }

  /* ---------- o retrato do balão (D10, provisório) ---------- */
  // a cabeça e os ombros do peão (o corpo do treinador, 32 × 48), ampliados 2× num quadro de 32 × 32 com fundo e moldura da
  // paleta; assado uma vez por imagem (sem a imagem pronta ou sem pixel nela, null)
  var RETRATOS = [];
  function retrato(im) {
    if (!pronta(im)) return null;
    for (var i = 0; i < RETRATOS.length; i++) if (RETRATOS[i][0] === im) return RETRATOS[i][1];
    var cv = T.canvas(32, 32), c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.fillStyle = C.ceu; c.fillRect(0, 0, 32, 32);
    c.fillStyle = C.verde3; c.fillRect(0, 24, 32, 8);
    // o recorte: um quadrado de 16 px a partir da 1ª linha com pixel (o chapéu), centrado na largura do que tem pixel
    var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, t = T.canvas(w, h), tc = t.getContext('2d'), d, x, y, x0 = w, x1 = -1, y0 = -1;
    tc.drawImage(im, 0, 0);
    d = tc.getImageData(0, 0, w, h).data;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 0) { if (y0 < 0) y0 = y; if (y < y0 + 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; } }
    if (y0 < 0) return null;
    var cx = Math.round((x0 + x1 + 1) / 2), sx = Math.max(0, Math.min(w - 16, cx - 8)), sy = Math.max(0, Math.min(h - 16, y0 - 1));
    c.drawImage(im, sx, sy, 16, 16, 0, 0, 32, 32);
    c.fillStyle = C.tinta; c.fillRect(0, 0, 32, 1); c.fillRect(0, 31, 32, 1); c.fillRect(0, 0, 1, 32); c.fillRect(31, 0, 1, 32);
    RETRATOS.push([im, cv]);
    if (RETRATOS.length > 2) RETRATOS.shift();
    return cv;
  }

  /* ---------- o quadro ---------- */
  // as camadas paradas no tamanho do aparelho (uma montagem só, por cena e grade k): o fundo com a luz por cima e a frente
  // com a luz só sobre ela (source-atop), na faixa de linhas onde há desenho. O céu não tem camada do aparelho (V4, revisão
  // de 20/12: 3 MB a 360 × 780 @3, e a 1ª tela passava do teto de 16 MB): o de 1× é ampliado a cada quadro
  var BG = null;
  function faixaOpaca(cv) {
    var c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(0, 0, w, h).data, y0 = -1, y1 = -1, x, y;
    for (y = 0; y < h && y0 < 0; y++) for (x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { y0 = y; break; }
    for (y = h - 1; y >= 0 && y1 < 0; y--) for (x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { y1 = y; break; }
    return y0 < 0 ? null : { y0: y0 / cv._g, y1: (y1 + 1) / cv._g };
  }
  function camadasDe(R, k) {
    if (BG && BG.R === R && BG.k === k) return BG;
    var W = R.W, Hh = R.H, c;
    var resto = T.canvas(W * k, Hh * k); c = resto.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(R.fundo, 0, 0, W * k, Hh * k);
    if (R.luz) c.drawImage(R.luz, 0, 0, W * k, Hh * k);
    var frente = null, fy = R.fy || 0;
    if (R.frente) {
      var fh = R.frente._h;
      frente = T.canvas(W * k, fh * k); c = frente.getContext('2d'); c.imageSmoothingEnabled = false;
      c.drawImage(R.frente, 0, 0, W * R.g, fh * R.g, 0, 0, W * k, fh * k);
      if (R.luz) { c.globalCompositeOperation = 'source-atop'; c.drawImage(R.luz, 0, fy, W, fh, 0, 0, W * k, fh * k); c.globalCompositeOperation = 'source-over'; }
    }
    BG = { R: R, k: k, resto: resto, frente: frente, fy: fy };
    return BG;
  }
  function desenha(ctx, im, x, y, k) { ctx.drawImage(im, Math.round(x * k), Math.round(y * k), Math.round(im._w * k), Math.round(im._h * k)); }
  // Um quadro inteiro, em pixels do aparelho (o ctx sem transformação; k pixels do aparelho por pixel de arte).
  // o = { k, parado, L, cavalos(ctx2, t), caras: [{ x, y, img }], bau, correio }. De trás para a frente, só source-over no
  // canvas: o céu, as nuvens e os pássaros, o fundo com a luz, as pás do moinho, a fumaça e as bandeiras, os cavalos (numa
  // camada recortada na união das caixas deles, que recebe LUZ_CAVALO da luz com source-atop e entra no quadro de uma
  // vez), a frente com a luz, o baú (aberto e brilhando só com bau) e a bandeirinha do correio (só com correio), o capim
  // da frente, as borboletas e o pólen, as carinhas. Com parado, t = 0 e sem pássaros, borboletas nem pólen: duas chamadas
  // dão os mesmos pixels.
  function cena(ctx, R, t, o) {
    o = o || {};
    var k = o.k || 1, parado = !!o.parado, Q = R.geo, W = R.W, Hh = R.H, f = Q.f, B = camadasDe(R, k), cv = ctx.canvas, i;
    if (parado) t = 0;
    t = t || 0;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
    function px(x, y, w, h, cor) { ctx.fillStyle = cor; ctx.fillRect(Math.round(x) * k, Math.round(y) * k, w * k, h * k); }
    function vida() {
      if (R.nuvens) { var dx = Math.round((((Q.ox - t * 1.6) % 384) + 384) % 384 - 384); for (; dx < W; dx += 384) desenha(ctx, R.nuvens, dx, Q.nuvY, k); }
      if (!parado) for (var j = 0; j < 3; j++) {
        var bx = ((t * (7 + j * 2) + j * 97) % (W + 60)) - 30, by = Q.nuvY + Q.aves[0] - 51 + j * 13 + Math.sin(t * 0.8 + j) * 4, asa = Math.floor(t * 5 + j) & 1;
        px(bx, by + (asa ? 0 : 2), 2, 1, C.roxo1); px(bx + 2, by + 1, 2, 1, C.roxo1); px(bx + 4, by + (asa ? 0 : 2), 2, 1, C.roxo1);
      }
    }
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(R.ceu, 0, 0, W, R.hc, 0, 0, W * k, R.hc * k);
    vida();
    ctx.drawImage(B.resto, 0, 0);
    // o moinho, a fumaça da casinha e as bandeiras do portão
    var mo = Q.moinho, e = mo[2], q = R.pas[Math.floor(t * 3) % 8];
    desenha(ctx, q, mo[0] + (18 - 24) * e - 2, mo[1] - 62 * e + (20 - 24) * e - 2, k);
    var ca = Q.casinha, cx = ca[0] + 25 * ca[2], cy = ca[1] - 30 * ca[2];
    for (i = 0; i < 5; i++) {
      var ph = (t * 0.22 + i / 5) % 1, fx = cx + Math.sin(ph * 5 + i * 2) * 2.4 + ph * 9, fy = cy - ph * 30, rs = Math.max(1, Math.round(1.6 + ph * 3.4));
      if (ph >= 0.82) continue;
      var cor = ph > 0.55 ? C.cinza : C.claro;
      px(fx - rs, fy - rs * 0.6, rs * 2, Math.max(1, Math.round(rs * 1.2)), cor); px(fx - rs * 0.6, fy - rs, Math.max(1, Math.round(rs * 1.2)), rs * 2, cor);
    }
    var fq = Math.floor(t * 3) & 1, pt = Q.portao;
    desenha(ctx, R.bandeiras[fq][0], pt[0] + 6 - 2, f + 6 - 50 - 4 - 2, k); desenha(ctx, R.bandeiras[1 - fq][1], pt[0] + 50 - 2, f + 6 - 50 - 4 - 2, k);
    // os cavalos, no vão U (a união das caixas, com folga): limpo, os cavalos, a luz só sobre eles e, por trás deles, o
    // que estava no vão (o fundo com a luz, as nuvens e o céu)
    var L = o.L, U = null;
    if (o.cavalos && L && L.cavalos && L.cavalos.length) {
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      L.cavalos.forEach(function (h) { var b = h.caixa; x0 = Math.min(x0, b.x - 6); y0 = Math.min(y0, b.y - 6); x1 = Math.max(x1, b.x + b.w + 6); y1 = Math.max(y1, b.y + b.h + 6); });
      x0 = Math.max(0, Math.floor(x0 * k)); y0 = Math.max(0, Math.floor(y0 * k)); x1 = Math.min(cv.width, Math.ceil(x1 * k)); y1 = Math.min(cv.height, Math.ceil(y1 * k));
      if (x1 > x0 && y1 > y0) U = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    if (U) {
      ctx.save();
      ctx.beginPath(); ctx.rect(U.x, U.y, U.w, U.h); ctx.clip();
      ctx.clearRect(U.x, U.y, U.w, U.h);
      o.cavalos(ctx, t);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
      if (R.luz) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = LUZ_CAVALO; ctx.drawImage(R.luz, U.x / k, U.y / k, U.w / k, U.h / k, U.x, U.y, U.w, U.h); ctx.globalAlpha = 1; }
      ctx.globalCompositeOperation = 'destination-over';
      ctx.drawImage(B.resto, U.x, U.y, U.w, U.h, U.x, U.y, U.w, U.h);
      vida();
      var hU = Math.min(U.h, R.hc * k - U.y);
      if (hU > 0) ctx.drawImage(R.ceu, U.x / k, U.y / k, U.w / k, hU / k, U.x, U.y, U.w, hU);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
    }
    if (B.frente) ctx.drawImage(B.frente, 0, B.fy * k);
    // o baú e a bandeirinha do correio
    var bz = Q.bau, ts = Q.treino[2];
    desenha(ctx, R.bau[o.bau ? 1 : 0], bz[0] - 2, bz[1] - 22 * ts - 2, k);
    if (o.bau && !parado) { var st = [[3, -24], [17, -21], [10, -29]][Math.floor(t * 2) % 3], sx = bz[0] + st[0] * ts, sy = bz[1] + st[1] * ts; px(sx, sy - 2, 1, 5, C.creme); px(sx - 2, sy, 5, 1, C.creme); px(sx, sy, 1, 1, C.branco); }
    if (o.correio) desenha(ctx, R.bandeira, Q.correio[0], Q.correio[1] - 36 * Q.correio[2], k);
    // o capim da frente, balançando em fatias
    if (R.capim) for (var sl = 0; sl < 4; sl++) {
      var off = parado ? 0 : Math.round(Math.sin(t * 1.2 + sl * 0.6) * (3 - sl) * 0.7), yy = Hh - Q.frente + sl * 16, g = R.g, dx2 = ((Q.ox % 384) + 384) % 384 - 384 + off;
      for (; dx2 < W; dx2 += 384) ctx.drawImage(R.capim, 0, sl * 16 * g, 384 * g, 16 * g, dx2 * k, yy * k, 384 * k, 16 * k);
    }
    // as borboletas e o pólen
    if (!parado) {
      for (i = 0; i < 3; i++) {
        var fl = Q.flores[i * 2 % Q.flores.length], ax = fl[0] + Math.sin(t * 0.9 + i * 2) * 14 + Math.sin(t * 2.3 + i) * 4, ay = fl[1] - 12 + Math.cos(t * 1.3 + i) * 7, ab = Math.floor(t * 7 + i) & 1;
        px(ax - (ab ? 2 : 1), ay, ab ? 2 : 1, 2, [C.rosa0, C.ouro2, C.branco][i]); px(ax + 1, ay, ab ? 2 : 1, 2, [C.rosa0, C.ouro2, C.branco][i]); px(ax, ay, 1, 2, C.tinta);
      }
      for (i = 0; i < 16; i++) {
        var mx = (H(i, 1, 40) * W + t * (2 + H(i, 2, 40) * 4)) % W, my = f + 20 + H(i, 3, 40) * (Hh - f - 60) + Math.sin(t * 0.7 + i) * 7;
        if (Math.sin(t * 1.1 + i * 1.9) > -0.3) px(mx, my, 1, 1, C.creme);
      }
    }
    // as carinhas da felicidade (16 × 16, por cima de tudo)
    (o.caras || []).forEach(function (cr) { if (cr && cr.img) ctx.drawImage(cr.img, Math.round(cr.x) * k, Math.round(cr.y) * k, 16 * k, 16 * k); });
    ctx.restore();
  }

  return {
    ORDEM: ORDEM,
    DA_A_VEZ: DA_A_VEZ,
    proximo: proximo,
    pendentes: pendentes,
    escalas: escalas,
    layout: layout,
    PLACAS: PLACAS,
    layoutsGuardados: function () { return LAYOUTS_ORDEM.length; },
    // o desenho (só no navegador)
    grade: function (k) { return k % 2 === 0 ? 2 : 1; },
    LUZ_CAVALO: LUZ_CAVALO,
    LUZ_TINTAS: LUZ_TINTAS,
    assa: assa,
    cena: cena,
    retrato: retrato,
    guardados: function () { return CENAS.length; },
    spritesGuardados: function () { return Object.keys(SPRITES).length; },
    // quantas vezes uma cena nova foi assada (o rancho-predios confere que a troca de tela não assa)
    assadas: function () { return ASSADAS; },
    // as camadas do tamanho do aparelho: quanto ocupam e soltá-las ao sair da tela (como o Pasto.solta)
    camadasBytes: function () { return BG ? (BG.resto.width * BG.resto.height + (BG.frente ? BG.frente.width * BG.frente.height : 0)) * 4 : 0; },
    solta: function () { BG = null; }
  };
}));
