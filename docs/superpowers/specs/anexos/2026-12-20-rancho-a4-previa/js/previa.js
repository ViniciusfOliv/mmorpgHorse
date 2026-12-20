/* Prévia do Rancho A4 (etapa 2) — monta as duas telas (celular e PC) por cima da cena da maquete A4 (js/cenas.js),
   com o que a etapa traz de novo: a barra sem o Haras, o balão "Próximo" em cada estado, o cartão da Diária por cima da
   cena e a carinha da felicidade sobre os cavalos. Só apresentação: nenhuma regra do jogo, nada é gravado.
   Parâmetros da URL (para as capturas): prox=1..7, diaria=0|1|2, caras=triste|falta|todos|nao, selos=alvo|todos,
   rot=0|1 (a palavra PRÓXIMO), cav=1|3, casca=jogo|madeira, pcb=ceu|trilho|baixo (o balão no PC), parado=1, k=N. */
(function () {
  'use strict';
  var PX = window.PX, C = PX.C, R = PX.R, CE = window.CENAS, G = CE.G, LR = CE.LR, PARADO = CE.PARADO;
  var CFG = { g: 2, pint: false, luz: true, cont: 'cor', vida: 2, hora: 'tarde' };
  function q(n, d) { var m = new RegExp('[?&]' + n + '=([\\w-]+)').exec(location.search); return m ? m[1] : d; }
  var E = { prox: +q('prox', 4), diaria: +q('diaria', 0), caras: q('caras', 'triste'), selos: q('selos', 'alvo'), rot: +q('rot', 0), cav: +q('cav', 3), casca: q('casca', 'jogo'), pcb: q('pcb', 'ceu') };

  /* ---------- o que o balão diz em cada estado (a ordem recomendada no plano; frase com 4 palavras ou menos) ----------
     Difere da ordem de 9/12 em dois pontos, que o dono decide (D2): entra "sala aberta" em 2º, e a Diária passa à frente do baú. */
  var PROX = [null,
    { id: 'corrida', alvo: 'pista', frase: 'Sua corrida terminou!', botao: 'Ver', abre: 'a corrida que já foi paga e simulada (nunca diz a colocação)' },
    { id: 'sala', alvo: 'pista', frase: 'Sua sala está aberta', botao: 'Voltar', abre: 'a aba Correr, na sala que já está paga (a corrida ainda nem foi simulada)' },
    { id: 'diaria', alvo: 'diaria', frase: 'Recompensa do dia!', botao: 'Abrir', abre: 'o cartão da Diária, no lugar do balão' },
    { id: 'bau', alvo: 'treino', frase: 'Tem prêmio no baú!', botao: 'Abrir', abre: 'a tela do treino, para coletar' },
    { id: 'pontos', alvo: 'estabulo', frase: 'Brasa: 4 pontos livres', botao: 'Usar', abre: 'a ficha da Brasa, na parte Status' },
    { id: 'revanche', alvo: 'expedicao', frase: 'Revanche do líder hoje', botao: 'Ir', abre: 'a aba Expedição' },
    { id: 'correr', alvo: '', frase: 'Hora de correr!', botao: 'Correr', abre: 'a aba Correr (a entrada é vista antes de pagar)' }];
  // o que está pendente em cada estado: tudo o que vem DEPOIS na ordem continua pendente (o balão diz só o 1º)
  function pend(id) { var ordem = ['corrida', 'sala', 'diaria', 'bau', 'pontos', 'revanche'], i = ordem.indexOf(id), at = ordem.indexOf(PROX[E.prox].id); return at >= 0 && i >= at; }
  // o selo de alerta ("!") de um lugar: com selos=alvo, só o lugar para onde o balão aponta; com selos=todos, todo lugar pendente
  function alerta(lugar, ids) { return E.selos === 'alvo' ? PROX[E.prox].alvo === lugar : ids.some(pend); }

  /* ---------- layouts: o da maquete e o que cabe na casca do jogo de hoje ---------- */
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  function layout(pc) {
    var L = copia(pc ? LR.pc : LR.cel);
    if (pc && E.casca === 'jogo') {   // 540 de largura à vista (o trilho do jogo tem 200 px): a vendinha vem para dentro e sobe, o balão fica embaixo dela
      L.loja = [436, 336, 1]; L.lojista = [462, 276]; L.lagoa = null; L.correio = [404, 288];
      L.arvores[2][0] = 520; L.moitas[3][0] = 524; L.flores[4] = [506, 300]; L.flores[7] = [420, 386];
    }
    if (!pc && E.casca === 'jogo') {   // o Treino e a Diária sobem 8 px, e a placa da Loja vai para o balcão: folga entre as placas e o balão
      [L.treino, L.npc, L.bau, L.correio, L.moitas[2], L.flores[4]].forEach(function (p) { p[1] -= 8; });
    }
    if (E.cav === 1) L.cavalos = [[L.cavalos[0][0], L.cavalos[1][1], L.cavalos[1][2], false]];
    return L;
  }
  // onde a cena fica dentro da tela (pixels de arte): a casca do jogo tem cabeçalho opaco e barra mais alta
  function casca(pc) {
    if (E.casca !== 'jogo') return pc ? { ox: 60, oy: 0, topo: 0, barra: 0, trilho: 60, vw: 580 } : { ox: 0, oy: 0, topo: 0, barra: 40, trilho: 0, vw: 270 };
    return pc ? { ox: 100, oy: 0, topo: 23, barra: 0, trilho: 100, vw: 540 } : { ox: 0, oy: -6, topo: 34, barra: 46, trilho: 0, vw: 270 };
  }

  /* ---------- peças de HTML (as da maquete) ---------- */
  function fd(cls) { return '<i class="fd ' + (cls || '') + '"></i>'; }
  function ic(n, k) { return '<img alt="" src="assets/ic/' + n + '.png" data-k="' + (k || 1) + '">'; }
  function iconeRancho() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 16; var c = cv.getContext('2d');
    PX.polyO(c, [[1, 8], [4, 3], [8, 1], [12, 3], [15, 8]], C.roxo2); PX.poly(c, [[3, 8], [5, 4], [8, 3], [11, 4], [13, 8]], C.verm1);
    R(c, 1, 8, 14, 7, C.tinta); R(c, 2, 8, 12, 6, C.verm2); R(c, 2, 8, 12, 1, C.vinho); R(c, 5, 9, 6, 5, C.claro); R(c, 6, 10, 4, 4, C.ameixa); R(c, 7, 4, 2, 2, C.ouro2); R(c, 2, 9, 1, 5, C.claro); R(c, 13, 9, 1, 5, C.cinza);
    return cv.toDataURL();
  }
  // os rostinhos da felicidade, iguais aos do jogo (game.js, ROSTO_TRACOS): 16 × 16, três faixas que diferem pela forma
  var ROSTO_CORES = { o: '#2e222f', y: '#f9c22b', s: '#f79617', w: '#fbff86', k: '#2e222f' };
  var ROSTO_TRACOS = {
    feliz: [[4, 7], [5, 6], [6, 7], [9, 7], [10, 6], [11, 7], [4, 10], [11, 10], [5, 11], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11]],
    contente: [[5, 6], [5, 7], [10, 6], [10, 7], [5, 10], [6, 11], [7, 11], [8, 11], [9, 11], [10, 10]],
    triste: [[6, 4], [5, 5], [9, 4], [10, 5], [5, 7], [5, 8], [10, 7], [10, 8], [6, 10], [7, 10], [8, 10], [9, 10], [5, 11], [10, 11]]
  };
  function rosto(faixa) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 16; var c = cv.getContext('2d'), x, y;
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) {
      var dx = x - 7.5, dy = y - 7.5, d = dx * dx + dy * dy, k = d <= 36 ? (dx + dy > 6 ? 's' : (dx + dy < -7 ? 'w' : 'y')) : d <= 52 ? 'o' : '';
      if (k) { c.fillStyle = ROSTO_CORES[k]; c.fillRect(x, y, 1, 1); }
    }
    c.fillStyle = ROSTO_CORES.k; ROSTO_TRACOS[faixa].forEach(function (p) { c.fillRect(p[0], p[1], 1, 1); });
    return cv.toDataURL();
  }
  var ICONE_RANCHO = iconeRancho(), ROSTOS = { feliz: rosto('feliz'), contente: rosto('contente'), triste: rosto('triste') };
  var ABAS = [['rancho', 'Rancho', null], ['estabulo', 'Estábulo', 'aba-estabulo'], ['correr', 'Correr', 'aba-correr'], ['expedicao', 'Expedição', 'aba-expedicao'], ['loja', 'Loja', 'aba-loja']];
  function pontos() { return { rancho: E.selos === 'todos' && pend('diaria'), estabulo: pend('pontos'), correr: pend('sala'), expedicao: pend('revanche') }; }
  function abaHtml(a, estilo) {
    var on = a[0] === 'rancho', p = pontos()[a[0]];
    var im = a[2] ? '<img alt="" class="' + (a[2] === 'aba-estabulo' ? 'gd' : '') + '" src="assets/ic/' + a[2] + '.png">' : '<img alt="" src="' + ICONE_RANCHO + '">';
    return '<button class="aba pe' + (on ? ' on' : '') + '" data-abre="aba ' + a[1] + '" style="' + estilo + '">' + fd('bt baixo' + (on ? ' ouro' : '')) + im + '<span>' + a[1] + '</span>' + (p ? '<i class="ponto"></i>' : '') + '</button>';
  }
  function abas(K) { return '<nav class="abas" style="height:' + K.barra + 'px">' + ABAS.map(function (a, i) { return abaHtml(a, 'left:' + (4 + i * 53) + 'px;top:' + (K.barra > 40 ? 6 : 4) + 'px'); }).join('') + '</nav>'; }
  function trilho(K) {
    var jogo = E.casca === 'jogo';
    return '<nav class="trilho" style="width:' + K.trilho + 'px">' + ABAS.map(function (a, i) { return abaHtml(a, jogo ? 'top:' + (4 + i * 29) + 'px' : 'top:' + (34 + i * 45) + 'px'); }).join('') + '</nav>';
  }
  function topo(pc, K) {
    var jogo = E.casca === 'jogo';
    return (jogo ? '<i class="cabecalho" style="left:' + K.trilho + 'px;height:' + K.topo + 'px"></i>' : '') +
      '<img class="logo-m" alt="Galope Elemental" src="assets/letreiro-mini.png" style="left:' + (K.trilho + 6) + 'px;top:' + (jogo && !pc ? 9 : jogo ? 4 : 4) + 'px">' +
      '<div class="topo-d" style="right:4px;top:' + (jogo && !pc ? 6 : jogo ? 1 : 3) + 'px;height:21px;display:flex;gap:4px;align-items:center">' +
      '<div class="pil pe">' + fd('esc') + ic('pedra-negra') + '<span>0</span></div><div class="pil ouro pe">' + fd('esc') + ic('moeda-ouro') + '<span>619</span></div>' +
      '<button class="perfil pe" aria-label="Perfil">' + fd('bt baixo') + '<img alt="" src="assets/ic/ui-perfil.png"></button></div>';
  }
  function selo(t, al) { return '<i class="selo pe' + (al ? ' al' : '') + '">' + fd('') + t + '</i>'; }
  function placa(t, x, y, s, al) { return '<button class="placa pe" data-abre="' + t + '" style="left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px">' + fd('') + t + (s ? selo(s, al) : '') + '</button>'; }
  function quente(x, y, w, h, rotulo) { return '<button class="quente" data-abre="' + rotulo + '" aria-label="' + rotulo + '" style="left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;width:' + Math.round(w) + 'px;height:' + Math.round(h) + 'px"></button>'; }
  function rot() { return E.rot ? '<small>PRÓXIMO</small>' : ''; }
  function balaoTrilho() {
    var p = PROX[E.prox];
    return '<div class="prox-trilho"><i class="fala-npc pe" style="left:4px;top:0">' + fd('esc') + '<b><img alt="" src="assets/npc-recruta-broto.png"></b></i>' +
      '<button class="fala pe" data-abre="' + p.abre + '" style="left:4px;top:38px;width:92px;height:66px">' + fd('g claro') + '<span class="txt">' + rot() + p.frase + '</span><span class="ir pe">' + fd('bt baixo verde') + p.botao + ' ▶</span></button></div>';
  }
  function balao(x, y, w, h) {
    var p = PROX[E.prox];
    return '<i class="fala-npc pe" style="left:' + x + 'px;top:' + (y + h - 44) + 'px">' + fd('esc') + '<b><img alt="" src="assets/npc-recruta-broto.png"></b></i>' +
      '<button class="fala pe" data-abre="' + p.abre + '" style="left:' + (x + 42) + 'px;top:' + y + 'px;width:' + (w - 42) + 'px;height:' + h + 'px">' + fd('g claro') + '<i class="rabo"></i>' +
      '<span class="txt' + (E.rot ? '' : ' so') + '">' + rot() + p.frase + '</span><span class="ir pe">' + fd('bt baixo verde') + p.botao + ' ▶</span></button>';
  }
  // a carinha sobre o cavalo: um balãozinho claro com o rostinho da faixa (Feliz, Contente, Triste)
  var FAIXAS = ['feliz', 'contente', 'triste'], NOMES = ['Brasa', 'Guará', 'Maré'];
  function caras(L, K) {
    if (E.caras === 'nao') return '';
    return L.cavalos.map(function (h, n) {
      var f = L.cavalos.length === 1 ? 'contente' : FAIXAS[n];
      if (E.caras === 'falta' && f === 'feliz') return '';
      if (E.caras === 'triste' && f !== 'triste') return '';
      return '<i class="cara" title="' + NOMES[n] + ': ' + f + '" style="left:' + (K.ox + h[1] + (h[3] ? 11 : -9)) + 'px;top:' + (K.oy + h[2] - 70) + 'px"><img alt="" src="' + ROSTOS[f] + '"></i>';
    }).join('');
  }
  // o cartão da Diária por cima da cena (o mesmo conteúdo do cartão de hoje: dia n/7, o prêmio, Ver os 7 dias, Resgatar)
  // fica no lugar do balão (que some enquanto o cartão está aberto), perto do polegar; os botões têm 34 px de arte (45 px de CSS)
  function diaria(pc, B) {
    if (!E.diaria) return '';
    var w = pc ? 240 : 254, h = 84, x = pc ? B.x + B.w - w : B.x, y = B.alto ? B.y : B.y + B.h - h, tem = E.diaria === 1;
    return '<div class="diaria pe" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px">' + fd('g tab') +
      '<b class="d-tit">Recompensa do dia</b>' +
      (tem ? '<span class="d-premio"><b>3 / 7</b> 60 de Ouro</span><button class="d-ver" data-abre="a lista dos 7 dias">Ver os 7 dias</button>' +
        '<button class="d-pega pe" data-abre="resgata o prêmio (o cartão fica aberto com o de amanhã)">' + fd('bt baixo ouro') + 'Resgatar</button>'
        : '<span class="d-premio">Amanhã: 1 Torrão de açúcar</span>') +
      '<button class="d-fecha pe" data-abre="fecha o cartão (o foco volta para a caixa de correio)">' + fd('bt baixo') + 'Fechar</button></div>';
  }

  /* ---------- a tela ---------- */
  function ranchoHtml(pc) {
    var L = layout(pc), K = casca(pc), ox = K.ox, oy = K.oy, e = L.est, h = L.har, lo = L.loja, cid = 'cv-' + (pc ? 'pc' : 'cel'), a = L.cavalos[0];
    var s = '<div class="tela ' + (pc ? 'pc ' : 'cel ') + (E.casca === 'jogo' ? 'azul jogo' : 'mad') + ' suave">' +
      '<canvas id="' + cid + '" width="' + L.W * G + '" height="' + L.H * G + '" style="left:' + ox + 'px;top:' + oy + 'px;width:' + L.W + 'px;height:' + L.H + 'px" aria-hidden="true"></canvas>';
    s += quente(ox + L.portao[0] - 20, oy + L.f - 60, pc ? 340 : 198, 70, 'aba Correr (pela Pista)') + quente(ox + e[0], oy + e[1] - 106 * e[2], 132 * e[2], 110 * e[2], 'aba Estábulo') + quente(ox + h[0], oy + h[1] - 80 * h[2], 114 * h[2], 86 * h[2], 'Haras (com Voltar para o Rancho)') +
      quente(ox + L.placa[0], oy + L.placa[1] - 50, 40, 60, 'aba Expedição') + quente(ox + L.cerca[0], oy + L.cerca[2] - 30, L.cerca[1] - L.cerca[0], 80, 'aba Estábulo (seus cavalos)') + quente(ox + L.treino[0], oy + L.treino[1] - 50, 116, 62, 'tela do Treino') +
      quente(ox + L.correio[0] - 10, oy + L.correio[1] - 40, 48, 54, 'cartão da Diária') + quente(ox + lo[0], oy + lo[1] - 84 * lo[2], 92 * lo[2], 96 * lo[2], 'aba Loja');
    s += placa('Pista', ox + L.portao[0] + 30, oy + L.f - 62, alerta('pista', ['corrida', 'sala']) ? '!' : '', 1) + placa('Estábulo', ox + e[0] + 62 * e[2], oy + e[1] - 6, pend('pontos') ? '+4' : '') + placa('Haras', ox + h[0] + 58 * h[2], oy + h[1] - 6) +
      placa('Expedição', ox + L.placa[0] + 22, oy + L.placa[1] - 3, alerta('expedicao', ['revanche']) ? '!' : '', 1) + placa('Treino', ox + L.treino[0] + 40, oy + L.treino[1] + 2, alerta('treino', ['bau']) ? '!' : '', 1) +
      placa('Diária', ox + L.correio[0] + 12, oy + L.correio[1] + 2, alerta('diaria', ['diaria']) ? '!' : '', 1) + placa('Loja', ox + lo[0] + 46 * lo[2], oy + lo[1] + (!pc && E.casca === 'jogo' ? -7 : 2));
    s += '<i class="etq pe ativa" style="left:' + (ox + a[1] - 16) + 'px;top:' + (oy + a[2] + (pc ? -4 : 3)) + 'px">' + fd('') + 'Brasa</i>' + caras(L, K);
    s += topo(pc, K) + (pc ? trilho(K) : abas(K));
    var pcb = E.casca === 'jogo' ? E.pcb : 'baixo';
    var B = !pc ? { x: 8, y: 585 - K.barra - 40, w: 254, h: 36 } : pcb === 'baixo' ? { x: 640 - 228 - 8, y: 400 - 40 - 4, w: 228, h: 38 } : { x: 640 - 228 - 6, y: K.topo + 5, w: 228, h: 38, alto: true };
    if (!E.diaria) s += pc && pcb === 'trilho' ? balaoTrilho() : balao(B.x, B.y, B.w, B.h);
    s += diaria(pc, B);
    return s + '<i class="pe-toast pe">' + fd('esc') + '<span style="position:static"></span></i></div>';
  }
  function escala() {
    var dpr = window.devicePixelRatio || 1, forca = +(/[?&]k=(\d)/.exec(location.search) || [])[1];
    var larg = document.querySelector('.pagina').clientWidth - 40;
    function melhor(base, alvo, max) { var b = 2, e = 1e9; for (var n = 2; n <= 12; n += 2) { var w = base * n / dpr; if (w > max && n > 2) break; var d = Math.abs(Math.log(w / alvo)); if (d < e) { e = d; b = n; } } return b; }
    var nc = forca || melhor(270, 360, Math.max(270, larg)), np = forca || melhor(640, Math.min(1280, larg), Math.max(560, larg));
    document.querySelectorAll('.tela.cel').forEach(function (t) { t.style.setProperty('--k', nc / dpr); });
    document.querySelectorAll('.tela.pc').forEach(function (t) { t.style.setProperty('--k', np / dpr); });
  }
  function ajustaIcones() {
    document.querySelectorAll('.tela img[data-k]').forEach(function (im) {
      function f() { var k = +im.getAttribute('data-k') || 1; im.style.width = im.naturalWidth * k + 'px'; im.style.height = im.naturalHeight * k + 'px'; }
      if (im.complete && im.naturalWidth) f(); else im.addEventListener('load', f);
    });
  }
  var cenas = [], pronto = false;
  function palavras(tela) {   // as palavras à vista na tela (números não contam), como a conta da meta (20 no Rancho)
    var n = 0, tw = document.createTreeWalker(tela, NodeFilter.SHOW_TEXT), no;
    while ((no = tw.nextNode())) { if (no.parentElement.closest('.pe-toast')) continue; n += no.textContent.split(/\s+/).filter(function (x) { return /[A-Za-zÀ-ÿ]/.test(x); }).length; }
    return n;
  }
  function monta() {
    document.getElementById('alvo-cel').innerHTML = ranchoHtml(false);
    document.getElementById('alvo-pc').innerHTML = ranchoHtml(true);
    ajustaIcones(); escala();
    document.querySelectorAll('[data-palavras]').forEach(function (e) {
      var t = document.querySelector('#alvo-' + e.getAttribute('data-palavras') + ' .tela'), n = palavras(t) - (E.diaria ? palavras(t.querySelector('.diaria')) : 0);
      e.setAttribute('data-n', n);
      e.textContent = n + ' palavras na 1ª tela (meta: 20 ou menos)' + (E.diaria ? ', sem contar o cartão aberto' : '');
      e.className = 'conta ' + (n <= 20 ? 'ok' : 'ruim');
    });
    document.querySelectorAll('.controles button').forEach(function (b) { b.setAttribute('aria-pressed', String(E[b.getAttribute('data-ch')]) === b.getAttribute('data-v') ? 'true' : 'false'); });
    var p = PROX[E.prox]; document.getElementById('prox-abre').textContent = 'O botão "' + p.botao + '" abre ' + p.abre + '.';
    if (pronto) registra();
  }
  function registra() {
    cenas = [['cv-cel', false], ['cv-pc', true]].map(function (x) {
      var cv = document.getElementById(x[0]);
      return { cv: cv, d: CE.cenaRancho(cv, layout(x[1]), CFG), ms: 0, n: 0 };
    });
    desenha(2);
  }
  function desenha(t) { cenas.forEach(function (s) { var a = performance.now(); s.d(t); s.ms += performance.now() - a; s.n++; }); }
  function inicia() {
    monta();
    window.addEventListener('resize', escala);
    document.querySelector('.controles').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-ch]'); if (!b) return;
      var ch = b.getAttribute('data-ch'), v = b.getAttribute('data-v'); E[ch] = isNaN(+v) ? v : +v; monta();
    });
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('.tela [data-abre]'); if (!b) return;
      var t = b.closest('.tela').querySelector('.pe-toast'); t.querySelector('span').textContent = 'abriria: ' + b.getAttribute('data-abre'); t.classList.add('on');
      clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 1800);
    });
    var lista = ['cerrado-nuvens', 'cerrado-horizonte', 'cerrado-meio', 'cerrado-arquibancada', 'planalto-frente', 'npc-sargento-juazeiro', 'npc-dona-capineira', 'h-brasa', 'h-mare', 'h-w-faisca', 'ic/podio-1', 'ic/podio-2', 'ic/liga-bronze'];
    var falta = lista.length;
    lista.forEach(function (n) { var im = new Image(); im.onload = im.onerror = function () { if (!--falta) chegou(); }; im.src = (window.IMGS && window.IMGS[n]) || 'assets/' + n + '.png'; PX.IMG[n] = im; });
    function chegou() {
      pronto = true; registra();
      var t0 = performance.now(), ult = -1, medida = 0;
      function quadro(agora) {
        var t = (agora - t0) / 1000, k = Math.floor(t * 14);
        if (k !== ult) { ult = k; desenha(k / 14 + 2); }
        if (agora - medida > 2000) { medida = agora; cenas.forEach(function (s, i) { var e = document.querySelector('[data-custo="' + (i ? 'pc' : 'cel') + '"]'); if (e && s.n > 4) { e.textContent = 'desenho da maquete: ' + (s.ms / s.n).toFixed(1).replace('.', ',') + ' ms por quadro aqui'; s.ms = 0; s.n = 0; } }); }
        if (!PARADO && !document.hidden) requestAnimationFrame(quadro);
      }
      document.addEventListener('visibilitychange', function () { if (!document.hidden && !PARADO) requestAnimationFrame(quadro); });
      if (!PARADO) requestAnimationFrame(quadro);
      document.documentElement.setAttribute('data-pronto', '1');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia); else inicia();
})();
