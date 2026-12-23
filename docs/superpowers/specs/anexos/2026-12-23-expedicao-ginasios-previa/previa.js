/* Prévia do refino da Expedição e dos ginásios (2026-12-23). Desenho de tela navegável, NÃO é o jogo: nada aqui grava, sorteia
   nem muda regra. Catálogo, preços e as lutas de exemplo vêm de assets/dados.js (exportado do jogo). */
(function () {
  'use strict';
  var D = window.EXP, Q = D.quadro, FW = Q.fw, FH = Q.fh, OX = Q.ox, ORD = D.ordem;
  var RAR = { comum: 'Comum', magico: 'Mágico', raro: 'Raro', lendario: 'Lendário' };
  var VENCE = { fogo: 'grama', agua: 'fogo', grama: 'agua' };   // quem vence quem
  var PARADAS = [[88, 360], [168, 292], [84, 224], [168, 156], [128, 84]], GINPOS = { grama: [139, 286], agua: [118, 186], fogo: [181, 112] };
  var PARADO = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- peças ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // na versão de um arquivo só (ferramentas/empacotar.mjs) as imagens vêm de window.ARQ; aqui, da pasta
  function poe(h) { return window.ARQ ? h.replace(/(assets|capturas)\/[\w\/-]+\.png/g, function (m) { return window.ARQ[m] || m; }) : h; }
  function fmt(n) { return Number(n).toLocaleString('pt-BR'); }
  function ic(n, t, alt) { t = t || 16; return '<img class="ic" src="assets/ic/' + n + '.png" width="' + t + '" height="' + t + '" alt="' + (alt || '') + '">'; }
  function item(n, t) { t = t || 24; return '<img src="assets/item/' + n + '.png" width="' + t + '" height="' + t + '" alt="">'; }
  function ouro(n, caro) { return '<span class="preco' + (caro ? ' caro' : '') + '">' + ic('moeda-ouro') + fmt(n) + '</span>'; }
  function busto(id, cls) { return '<img class="busto ' + (cls || '') + '" src="assets/gente/' + id + '.png" alt="">'; }
  function folha(src, w, h, s, st) { return '<span class="fl" data-fl="' + w * s + '" style="width:' + w * s + 'px;height:' + h * s + 'px;background-image:url(assets/' + src + '.png);background-size:' + w * s * Q.n + 'px ' + h * s + 'px;' + (st || '') + '"></span>'; }
  function cav(id, s, st) { var n = D.cavalos[id].n; return '<span class="cav" data-cav="' + id + '" data-s="' + s + '" style="width:' + FW * s + 'px;height:' + FH * s + 'px;background-image:url(assets/cavalos/' + id + '.png);background-size:' + n * FW * s + 'px ' + FH * s + 'px;' + (st || '') + '"></span>'; }
  function mini(id) { return '<span class="mini">' + cav(id, 1) + '</span>'; }
  function b(cls, a, id, txt, ex) { return '<button type="button" class="' + cls + '" data-a="' + a + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + (ex || '') + '>' + txt + '</button>'; }
  function et(g, i) { return D.gyms[g].etapas[i]; }
  function vant(el, g) { return VENCE[el] === g ? 1 : VENCE[g] === el ? -1 : 0; }
  function vantChip(v) { return v > 0 ? '<span class="chip bom">▲ Vantagem</span>' : v < 0 ? '<span class="chip mau">▼ Desvantagem</span>' : '<span class="chip">Neutro</span>'; }
  var doG = { grama: 'Ginásio da Grama', agua: 'Ginásio da Água', fogo: 'Ginásio do Fogo' }, curto = { grama: 'Grama', agua: 'Água', fogo: 'Fogo' };

  var HOJE = [['04-expedicao-meio', 'Expedição'], ['05-trilha-meio', 'Trilha'], ['07-etapa-time', 'Etapa e time'], ['08-desafio', 'Cena'], ['10-entre-duelos', 'Entre duelos'], ['11-vitoria', 'Vitória'], ['13-insignia', 'Insígnia'], ['09-derrota', 'Derrota'], ['16-treino', 'Treino'], ['17-escolher-treino', 'Escolher treino'], ['19-bestiario', 'Bestiário'], ['20-forja', 'Forja']];

  /* ---------- uma tela (uma instância por aparelho mostrado) ---------- */
  function Tela(raiz, cfg) {
    var pc = !!cfg.pc, prop = cfg.prop, S, relogio = null;
    function zera() {
      var k = cfg.sit === 'pobre' || cfg.sit === 'sala' ? 'meio' : cfg.sit;
      var P = { comeco: { grama: 0, agua: 0, fogo: 0 }, lider: { grama: 4, agua: 0, fogo: 0 }, meio: { grama: 5, agua: 2, fogo: 0 }, tudo: { grama: 5, agua: 5, fogo: 5 } }[k];
      var x = D.desafios[k];
      S = { k: k, prog: P, feita: { agua: k === 'tudo' }, ouro: { comeco: 120, lider: 640, meio: 1250, tudo: 8400 }[k], v: prop === 'c' ? 'trilha' : 'ilha', g: x.gym, p: x.etapa, time: [], gav: null, d: 0, R: null, ins: false, toast: null, corre: false,
        venceu: false, bau: k === 'comeco' ? 0 : 5, coletou: false, vagas: k === 'comeco' ? [null] : k === 'tudo' ? [['m1', 'fogo', 1], ['m2', 'agua', 4], null] : [['m1', 'agua', 1], null], vaga: 0, tre: null, tcav: null, dif: 'normal', bg: x.gym, fg: 'grama', fs: 'sela', fr: 'magico', hoje: 0, de: 'ilha' };
      if (cfg.sit === 'pobre') S.ouro = 20;
      S.sala = cfg.sit === 'sala' ? 'm1' : null;
      if (prop === 'b') sugere();
    }
    function meus() { return D.meus[S.k]; }
    function meu(u) { return meus().filter(function (c) { return c.uid === u; })[0]; }
    function fechado(g) { var i = ORD.indexOf(g); return i > 0 && S.prog[ORD[i - 1]] < 5; }
    function estado(g, i) { if (fechado(g)) return 'fechada'; var n = S.prog[g]; if (n === 5) return i === 4 ? (S.feita[g] ? 'feita' : 'revanche') : 'vencida'; return i < n ? 'vencida' : i === n ? 'proxima' : 'fechada'; }
    // o próximo passo: a etapa da vez; com tudo vencido, a primeira revanche livre (a do exemplo antes)
    function proximo() {
      for (var i = 0; i < 3; i++) if (!fechado(ORD[i]) && S.prog[ORD[i]] < 5) return { g: ORD[i], p: S.prog[ORD[i]], novo: true };
      var l = ['fogo', 'grama', 'agua'].filter(function (g) { return !S.feita[g]; }); return l.length ? { g: l[0], p: 4 } : null;
    }
    function jogavel(g, i) { var e = estado(g, i); return e === 'proxima' || e === 'revanche'; }
    function entrada(g, i) { return estado(g, i) === 'revanche' ? D.revanche.entrada : et(g, i).entrada; }
    function premio(g, i) { return estado(g, i) === 'revanche' ? D.revanche.premio.ouro : et(g, i).ouro; }
    function sugere() {
      var n = et(S.g, S.p).cavalos.length;
      S.time = meus().filter(function (c) { return c.uid !== S.sala; }).sort(function (a, c) { return vant(c.el, S.g) - vant(a.el, S.g) || c.poder - a.poder; }).slice(0, n).map(function (c) { return c.uid; });
    }
    function sprTrilha(g) { return 'mapa/trilha-' + g + '-' + (fechado(g) ? 'x' : S.prog[g] + (S.prog[g] === 5 && S.feita[g] ? 'f' : '')); }
    function sprIlha() { return 'mapa/ilha-' + S.k + (S.venceu ? '2' : ''); }

    /* ----- casca ----- */
    function casca(conteudo, cls) {
      var abas = [['aba-rancho', 'Rancho'], ['aba-estabulo', 'Estábulo'], ['aba-correr', 'Correr'], ['aba-expedicao', 'Expedição', 1], ['aba-loja', 'Loja']];
      return '<div class="ap ap--' + (pc ? 'pc' : 'cel') + '"><div class="g-topo"><span class="g-logo">GALOPE<br>ELEMENTAL</span><span class="g-ouro">' + ic('moeda-ouro') + fmt(S.ouro) + '</span></div>' +
        '<div class="g-abas" aria-hidden="true">' + abas.map(function (a) { return '<span' + (a[2] ? ' class="on"' : '') + '>' + ic(a[0], 24) + a[1] + '</span>'; }).join('') + '</div>' +
        '<div class="g-tela p' + prop + ' ' + cls + '">' + conteudo + (S.corre ? '<div class="corre">A corrida acontece aqui<small>Ela fica como é hoje: está fora deste estudo.</small></div>' : '') + (S.toast ? '<div class="toast" role="status">' + esc(S.toast) + '</div>' : '') + '</div></div>';
    }
    function voltar(txt, para) { return b('voltar', 'vai', para, '‹ ' + txt); }
    function duas(esq, dir) { return pc ? '<div class="duas"><div class="corpo">' + esq + '</div><div class="lado">' + dir + '</div></div>' : '<div class="corpo">' + esq + dir + '</div>'; }
    function pips(g) { var o = ''; for (var i = 0; i < 5; i++) o += '<i class="' + (i < S.prog[g] ? 'ok' : !fechado(g) && i === S.prog[g] ? 'vez' : '') + '"></i>'; return '<span class="passinhos" role="img" aria-label="' + S.prog[g] + ' de 5 vencidos">' + o + '</span>'; }

    /* ----- o hub ----- */
    function ladrilhos() {
      var tem = S.prog.grama > 0;
      return '<div class="ladrilhos">' + b('lad', 'vai', 'treino', item('bau') + '<span>Treino</span>' + (S.bau ? '<span class="selo">' + S.bau + '</span>' : ''), tem ? '' : ' aria-disabled="true"') +
        b('lad', 'vai', 'bestiario', item('trofeu-grama') + '<span>Bestiário</span>', tem ? '' : ' aria-disabled="true"') + b('lad', 'vai', 'forja', ic('pedra-negra', 24) + '<span>Forja</span>', tem ? '' : ' aria-disabled="true"') + '</div>';
    }
    function cartaoProx() {
      var P = proximo(); if (!P) return '<div class="acao"><p class="motivo">Tudo vencido por hoje. As revanches voltam amanhã.</p></div>';
      var e = et(P.g, P.p);
      return '<div class="acao"><div class="cartao">' + busto(e.id) + '<div><span class="sobre">' + (P.novo ? 'Próximo desafio · ' + (P.p + 1) + ' de 5' : 'Revanche de hoje') + '</span><h2>' + esc(e.nome) + '</h2><p>' + doG[P.g] + (e.lider && P.novo ? ' · vale a insígnia' : '') + '</p></div></div>' +
        b('btn-g', 'prox', null, 'Montar o time ›') + '</div>';
    }
    function gymLinhas() {
      return '<div class="tabua gyms">' + ORD.slice().reverse().map(function (g) {
        var f = fechado(g); return b('gym-l' + (f ? ' fechado' : ''), 'gym', g, '<img src="assets/ic/ins-' + g + '.png" width="40" height="40" alt=""><span>' + doG[g] + '<small>' + (f ? 'Fechado: vença o ' + doG[ORD[ORD.indexOf(g) - 1]] : S.prog[g] === 5 ? (S.feita[g] ? 'Insígnia ganha · revanche amanhã' : 'Insígnia ganha · revanche livre') : S.prog[g] + ' de 5 vencidos') + '</small></span>' + pips(g));
      }).join('') + '</div>';
    }
    function ilha() {
      var s = pc ? 2 : 1.5, P = proximo(), dy = pc ? -8 : -22;
      var m = '<div class="mapa cresce">' + folha(sprIlha(), Q.mw, 384, s, 'margin-left:' + -Q.mw * s / 2 + 'px;top:' + dy + 'px') + ORD.map(function (g) {
        return b('alvo' + (P && P.g === g ? ' aqui' : ''), 'gym', g, '', ' aria-label="' + doG[g] + (fechado(g) ? ', fechado' : ', ' + S.prog[g] + ' de 5') + '" style="left:calc(50% + ' + (GINPOS[g][0] - 128) * s + 'px);top:' + (GINPOS[g][1] * s + dy) + 'px"');
      }).join('') + '</div>';
      return duas(m, (pc ? gymLinhas() : '') + cartaoProx() + ladrilhos());
    }

    /* ----- a parada escolhida ----- */
    function parada() {
      var g = S.g, i = S.p, e = et(g, i), st = estado(g, i), f = fechado(g), o = '', treina = b('btn-g sec', 'treinar-aqui', null, 'Treinar aqui');
      var linha = st === 'proxima' ? 'Entrada ' + ouro(e.entrada) + ' · prêmio ' + ouro(e.ouro) + (e.lider ? ' + insígnia' : '') : st === 'vencida' ? 'Vencido. Agora serve de treino para os seus cavalos.' : st === 'revanche' ? 'Revanche livre: entrada ' + ouro(D.revanche.entrada) + ' · prêmio ' + ouro(D.revanche.premio.ouro) : st === 'feita' ? 'A revanche de hoje já foi. Volta amanhã.' : f ? 'Ginásio fechado: vença o líder do ' + doG[ORD[ORD.indexOf(g) - 1]] + '.' : 'Fechado: vença ' + esc(et(g, i - 1).nome) + ' antes.';
      if (st === 'proxima') o = b('btn-g', 'preparar', null, 'Montar o time ›');
      else if (st === 'revanche') o = '<div class="par-bts">' + treina + b('btn-g', 'preparar', null, 'Revanche ›') + '</div>';
      else if (st === 'vencida' || st === 'feita') o = treina;
      else { var P = proximo(); o = P ? b('btn-g sec', 'ir-vez', null, 'Ir para a vez: ' + esc(et(P.g, P.p).nome)) : ''; }
      return '<div class="acao"><div class="cartao">' + busto(e.id, st === 'fechada' ? 'fechado' : '') + '<div><span class="sobre">' + e.papel + ' · ' + curto[g] + '</span><h2>' + esc(e.nome) + '</h2><p>' + linha + '</p></div></div>' + o + '</div>';
    }
    function alvosTrilha(g, s) {
      return PARADAS.map(function (p, i) { return b('alvo alvo--par' + (S.g === g && S.p === i ? ' aqui' : ''), 'par', g + ':' + i, '', ' aria-label="' + esc(et(g, i).nome) + ', ' + estado(g, i) + '" style="left:calc(50% + ' + (p[0] - 128) * s + 'px);top:' + p[1] * s + 'px"'); }).join('');
    }
    function insigniaInfo(g) { return b('btn-p', 'gav', 'insignia', ic('ins-' + g, 24) + ' Bônus'); }
    function listaParadas(g) {
      return '<div class="tabua gyms">' + D.gyms[g].etapas.map(function (e, i) { var st = estado(g, i); return b('gym-l', 'par', g + ':' + i, busto(e.id, 'p' + (st === 'fechada' ? ' fechado' : '')) + '<span>' + esc(e.nome) + '<small>' + { proxima: 'É a vez', vencida: 'Vencido', fechada: 'Fechado', revanche: 'Revanche livre', feita: 'Revanche amanhã' }[st] + '</small></span>', ' aria-pressed="' + (S.p === i) + '"'); }).reverse().join('') + '</div>';
    }
    function trilha() {
      var g = S.g, s = pc ? 2 : 1.5;
      var topo = '<div class="placar">' + doG[g].replace('Ginásio', 'Gin.') + pips(g) + '</div>';
      if (prop === 'c') {
        var tr = '<div class="estrada">' + ORD.slice().reverse().map(function (x) {
          var t = S.vagas.filter(function (v) { return v && v[1] === x; }).map(function (v) { var p = PARADAS[v[2]], lado = p[0] < 128 ? 26 : -78; return '<span class="tr-aqui" style="left:calc(50% + ' + (p[0] - 128 + lado) * s + 'px);top:' + (p[1] * s - 74) + 'px">' + cav(v[0], 1) + '<span class="et">' + meu(v[0]).nome + ' treinando</span></span>'; }).join('');
          return '<div data-tr="' + x + '" style="height:' + 384 * s + 'px">' + folha(sprTrilha(x), Q.mw, 384, s, 'margin-left:' + -Q.mw * s / 2 + 'px') + '<span class="portao">' + doG[x] + (fechado(x) ? ' · fechado' : '') + '</span>' + alvosTrilha(x, s) + t + '</div>';
        }).join('') + '</div><div class="troca-el" role="group" aria-label="Ir para o ginásio">' + ORD.slice().reverse().map(function (x) { return b(fechado(x) ? 'fechado' : '', 'gym', x, '<img src="assets/ic/ins-' + x + '.png" width="32" height="32" alt="' + doG[x] + '">', ' aria-pressed="' + (g === x) + '"'); }).join('') + '</div>';
        return duas('<div class="mapa cresce">' + tr + '</div>', (pc ? listaParadas(g) : '') + parada() + ladrilhos());
      }
            return duas('<div class="mapa cresce"><div style="position:absolute;' + (S.p < (pc ? 2 : 1) ? 'bottom' : 'top') + ':0;left:0;right:0;height:' + 384 * s + 'px">' + folha(sprTrilha(g), Q.mw, 384, s, 'margin-left:' + -Q.mw * s / 2 + 'px') + alvosTrilha(g, s) + '</div>' + voltar('Ilha', 'ilha') + topo + '</div>',
        (pc ? '<div class="faixa-t"><span>' + doG[g] + '</span>' + insigniaInfo(g) + '</div>' + listaParadas(g) : '') + parada());
    }

    /* ----- o preparo ----- */
    function cena(extra, u) {
      var s = pc ? 3 : S.v === 'duelo' ? 2 : 1.5, src = u && temCena(u) ? 'cena/' + S.k + '-' + u : 'cena/r-' + et(S.g, S.p).id;
      return '<div class="cena"' + (s === 2 ? ' style="height:312px"' : '') + '>' + folha(src, 256, 160, s, 'margin-left:' + -128 * s + 'px') + extra + '</div>';
    }
    function temCena(u) { var x = D.desafios[S.k]; return !S.venceu && x.gym === S.g && x.etapa === S.p && !!meu(u); }
    function rival() {
      var e = et(S.g, S.p), P = D.gyms[S.g].pista;
      return '<div class="rival">' + busto(e.id, 'p') + '<div class="cresce"><b>' + esc(e.nome) + '</b><small class="fraco" style="display:block">Ponto fraco: ' + curto[D.gyms[S.g].fraco] + '</small></div>' + b('chip', 'gav', 'pista', fmt(P.dist) + ' m ⓘ', ' aria-label="Ver a pista"') + '<div class="chips">' + e.cavalos.map(function (c, i) { return '<span class="chip">' + (i + 1) + 'º ' + ic('el-' + S.g) + ' Nv ' + c.nivel + ' · ' + fmt(c.poder) + '</span>'; }).join('') + '</div></div>';
    }
    function nTime() { return Math.min(et(S.g, S.p).cavalos.length, 3); }
    function acaoDesafio() {
      var c = entrada(S.g, S.p), falta = S.ouro < c, vazio = !S.time.length, e = et(S.g, S.p), rev = estado(S.g, S.p) === 'revanche';
      if (!jogavel(S.g, S.p)) return parada();
      var m = falta ? 'Falta Ouro: você tem ' + fmt(S.ouro) + '. Corra no PVE ou colete o baú do Treino.' : vazio ? 'Escolha pelo menos um cavalo.' : 'Vencendo: ' + ouro(premio(S.g, S.p)) + (rev ? '' : (e.itens.length ? ' + ' + e.itens.map(function (x) { return D.itens[x]; }).join(', ') : '') + (e.lider ? ' + insígnia' : '')) + '. Perdendo, a entrada não volta.';
      return '<div class="acao">' + b('btn-g', 'desafiar', null, 'Desafiar · ' + ouro(c), falta || vazio ? ' disabled' : '') + '<p class="motivo">' + m + '</p></div>';
    }
    function quadroPista() { return pc ? '<div class="tabua cresce"><h3 class="tit">Pista do ginásio</h3>' + pista() + '</div>' : ''; }
    function preparo() {
      var n = nTime();
      var linhas = meus().map(function (c) {
        var o = S.time.indexOf(c.uid), sala = c.uid === S.sala;
        return b('lh', 'time', c.uid, mini(c.uid) + '<span>' + c.nome + ' · ' + fmt(c.poder) + '<small>Nível ' + c.nivel + ' · ' + D.elementos[c.el] + '</small>' + (sala ? '<span class="chip mau">Está na sala aberta</span>' : vantChip(vant(c.el, S.g))) + '</span><span class="ordem">' + (o >= 0 ? (o + 1) + 'º' : '+') + '</span>', ' aria-pressed="' + (o >= 0) + '"' + (sala ? ' aria-disabled="true"' : ''));
      }).join('');
      var cab = '<div class="faixa-t"><span>Seu time: ' + S.time.length + ' de ' + n + '</span>' + b('btn-p', 'sugerir', null, 'Sugerir') + '</div>';
      return duas(cena(voltar(doG[S.g], 'trilha'), S.time[0]) + quadroPista(), rival() + cab + '<div class="rol">' + linhas + (n > 1 ? '<p class="txt">O 1º abre o duelo. Quem vence continua, um pouco mais cansado.</p>' : '') + '</div>' + acaoDesafio());
    }
    function pista() {
      var P = D.gyms[S.g].pista;
      return '<p class="txt" style="margin:4px 0 8px">' + fmt(P.dist) + ' m de ' + P.piso + '. É a mesma pista em todas as etapas deste ginásio.</p><div class="pista">' + P.blocos.map(function (q) { return '<i class="' + q[2] + '" style="flex:' + q[1] + '">' + (q[1] >= 200 ? q[0] : '') + '</i>'; }).join('') + '</div>' +
        '<p class="txt" style="margin-top:8px">' + P.blocos.map(function (q) { return q[0] + ' ' + q[1] + ' m'; }).join(' · ') + '</p>';
    }

    /* ----- proposta B: tudo no mesmo quadro ----- */
    function quadro() {
      var g = S.g;
      var tabs = '<div class="tabs">' + ORD.map(function (x) { return b(fechado(x) ? 'trancado' : '', 'gym', x, ic('ins-' + x, 24) + curto[x], ' aria-pressed="' + (x === g) + '"'); }).join('') + '</div>';
      var bus = '<div class="bustos">' + D.gyms[g].etapas.map(function (e, i) { var st = estado(g, i); return b(st === 'vencida' || st === 'feita' || st === 'revanche' ? 'ok' : '', 'par', g + ':' + i, busto(e.id, 'p' + (st === 'fechada' ? ' fechado' : '')) + '<span>' + (e.lider ? 'Líder' : (i + 1) + 'º') + '</span>', ' aria-pressed="' + (S.p === i) + '" aria-label="' + esc(e.nome) + '"'); }).join('') + '</div>';
      var joga = jogavel(g, S.p);
      var time = joga ? '<div class="timeb">' + meus().map(function (c) { var o = S.time.indexOf(c.uid), v = vant(c.el, g), sala = c.uid === S.sala; return b('', 'time', c.uid, mini(c.uid) + c.nome + ' · ' + fmt(c.poder) + '<small>' + (sala ? 'na sala' : v > 0 ? '▲ vantagem' : v < 0 ? '▼ desvantagem' : 'neutro') + '</small>' + (o >= 0 ? '<span class="ordem">' + (o + 1) + 'º</span>' : ''), ' aria-pressed="' + (o >= 0) + '"'); }).join('') + '</div>' : '<div class="cresce" style="background:var(--noite-2)"></div>';
      return duas((pc ? '' : tabs) + cena(b('voltar', 'gav', 'mapa', 'Ver a ilha'), joga ? S.time[0] : null) + bus + quadroPista(), (pc ? tabs : '') + rival() + time + acaoDesafio() + ladrilhos());
    }

    /* ----- depois de pagar ----- */
    function folego(v) { return '<span class="folego">Fôlego ' + Math.round(v * 100) + '%<span class="barra"><i style="width:' + v * 100 + '%"></i></span></span>'; }
    function duelo() {
      var R = S.R, q = R.duelos[S.d], ant = S.d ? R.duelos[S.d - 1] : null, e = et(S.g, S.p), eu = meu(R.time[q.a]), c = e.cavalos[q.b];
      var rec = ant ? '<p class="recado ' + (ant.eu ? 'bom' : 'mau') + '"><b>' + (ant.eu ? meu(R.time[ant.a]).nome + ' venceu por ' : 'O ' + (ant.b + 1) + 'º cavalo de ' + esc(e.nome) + ' venceu por ') + ant.metros + ' m.</b> ' + (ant.eu ? 'Entra o próximo cavalo do rival.' : 'Entra ' + eu.nome + ' no lugar de ' + meu(R.time[ant.a]).nome + '.') + '</p>' : '<p class="recado">Entrada paga. ' + esc(e.nome) + ' aceitou o desafio.</p>';
      return duas(cena('<span class="chapa" style="font-size:15px">' + (S.d + 1) + 'º duelo</span>', eu.uid) + quadroPista(), '<div class="ganhos cresce">' + rec + '<div class="versus"><div class="vs-l eu"><small class="fraco">Você</small><b>' + eu.nome + '</b>Nível ' + eu.nivel + folego(q.folegoA) + vantChip(q.vant) + '</div><em>×</em><div class="vs-l"><small class="fraco">Rival</small><b>' + (q.b + 1) + 'º cavalo</b>Nível ' + c.nivel + folego(q.folegoB) + '<span class="chip">' + ic('el-' + S.g) + ' ' + curto[S.g] + '</span></div></div></div>' +
        '<div class="acao">' + b('btn-g', 'largar', null, S.d ? 'Largar o próximo duelo' : 'Largar') + b('btn-p', 'pular', null, 'Pular para o resultado', ' style="min-height:44px;text-align:center"') + '</div>');
    }
    function porque() {
      var R = S.R, q = R.duelos[R.duelos.length - 1], c = meu(R.time[q.a]), n = nTime(), t = '';
      t = '<b>' + c.nome + ' perdeu por ' + q.metros + ' m' + (q.metros <= 5 ? ': foi por pouco' : '') + '.</b><small>' + (q.vant < 0 ? 'Correu em desvantagem: ' + curto[S.g] + ' vence ' + D.elementos[c.el] + '.' : q.vant > 0 ? 'Tinha a vantagem de elemento; faltou nível: ' + c.nivel + ' contra ' + et(S.g, S.p).cavalos[q.b].nivel + '.' : 'Sem vantagem de elemento; nível ' + c.nivel + ' contra ' + et(S.g, S.p).cavalos[q.b].nivel + '.') + '</small>';
      var bom = meus().filter(function (m) { return R.time.indexOf(m.uid) < 0 && vant(m.el, S.g) > 0 && m.uid !== S.sala; })[0], dica;
      if (bom) dica = '<b>Leve ' + bom.nome + '.</b><small>É de ' + D.elementos[bom.el] + ' e tem vantagem aqui. Ficou de fora.</small>';
      else if (R.time.length < n && meus().length > R.time.length) dica = '<b>Leve mais cavalos.</b><small>Você correu com ' + R.time.length + ' de ' + n + '.</small>';
      else dica = '<b>Treine o time e volte.</b><small>O cavalo também ganha XP quando perde.</small>';
      return '<div class="g-linha">' + ic('ui-dado', 24) + '<span>' + t + '</span></div><div class="g-linha">' + ic('ui-estrela', 24) + '<span>' + dica + '</span></div>';
    }
    function xps() { return '<div class="g-linha"><span>Experiência</span><div class="itens">' + S.R.time.map(function (u, i) { return '<span class="it">' + meu(u).nome + ' +' + S.R.xp[i] + '</span>'; }).join('') + '</div></div>'; }
    function duelos() { var e = et(S.g, S.p); return '<details class="g-linha"><summary>Ver os duelos</summary>' + S.R.duelos.map(function (q, i) { return '<p>' + (i + 1) + 'º: ' + meu(S.R.time[q.a]).nome + ' × ' + (q.b + 1) + 'º cavalo de ' + esc(e.nome) + '. ' + (q.eu ? 'Você venceu' : 'O rival venceu') + ' por ' + q.metros + ' m.</p>'; }).join('') + '</details>'; }
    function fim() {
      var R = S.R, v = R.venceu, e = et(S.g, S.p), P = proximo(), s = pc ? 3 : 1.5;
      if (S.ins) {
        var pr = ORD[ORD.indexOf(S.g) + 1];
        return '<div class="insig"><span class="sobre">' + esc(e.nome) + ' entregou a insígnia</span><img src="assets/ic/ins-' + S.g + '.png" width="128" height="128" alt=""><h2>' + D.gyms[S.g].insignia + '</h2><div class="g-linha">' + ic('ui-estrela', 24) + '<span>' + D.gyms[S.g].bonus + '<small>Vale para a conta toda, para sempre</small></span></div>' + (pr ? '<div class="g-linha"><img src="assets/ic/ins-' + pr + '.png" width="32" height="32" alt=""><span>' + doG[pr] + ' aberto<small>E a revanche diária com ' + esc(e.nome) + '</small></span></div>' : '') + b('btn-g', 'ins-ok', null, 'Receber') + '</div>';
      }
      var c = '<div class="cena">' + folha(v ? 'cena/' + S.k + '-vitoria' : 'cena/r-' + e.id, 256, 160, s, 'margin-left:' + -128 * s + 'px') + '<span class="chapa' + (v ? '' : ' ruim') + '">' + (v ? 'Vitória!' : 'Não foi desta vez') + '</span></div>';
      var saldo = R.ouro - R.pagou, corpo = v ? '<div class="g-linha">' + ic('moeda-ouro', 24) + '<span>Ouro<small>Prêmio ' + fmt(R.ouro) + ' − entrada ' + fmt(R.pagou) + '</small></span><strong>' + (saldo >= 0 ? '+' : '−') + fmt(Math.abs(saldo)) + '</strong></div>' +
        (R.itens.length || R.pergaminhos ? '<div class="g-linha"><div class="itens">' + R.itens.map(function (x) { return '<span class="it">' + item(x) + D.itens[x] + '</span>'; }).join('') + (R.pergaminhos ? '<span class="it">' + item('pergaminho') + '×' + R.pergaminhos + '</span>' : '') + '</div></div>' : '') + xps() + (pc ? '' : duelos())
        : porque() + '<div class="g-linha">' + ic('moeda-ouro', 24) + '<span>Entrada</span><strong style="color:#ff8a80">−' + fmt(R.pagou) + '</strong></div>' + xps() + (pc ? '' : duelos());
      var bt = v ? (P && P.novo ? b('btn-g', 'prox', null, 'Próximo: ' + esc(et(P.g, P.p).nome) + ' ›') : b('btn-g', 'vai', 'ilha', 'Voltar à Expedição')) + (P && P.novo ? b('btn-p', 'vai', prop === 'b' ? 'ilha' : 'trilha', prop === 'b' ? 'Voltar ao quadro' : prop === 'c' ? 'Voltar à estrada' : 'Voltar à trilha', ' style="min-height:44px;text-align:center"') : '')
        : b('btn-g sec', 'vai', prop === 'b' ? 'ilha' : 'preparo', 'Trocar o time') + '<div class="par-bts">' + b('btn-p', 'vai', 'treino', 'Treinar', ' style="min-height:44px;text-align:center"') + b('btn-p', 'vai', prop === 'b' ? 'ilha' : 'trilha', prop === 'b' ? 'Voltar' : prop === 'c' ? 'Voltar à estrada' : 'Voltar à trilha', ' style="min-height:44px;text-align:center"') + '</div>';
      return duas(c + (pc ? '<div class="tabua cresce" style="overflow:auto">' + duelos().replace('<details ', '<details open ') + '</div>' : ''), '<div class="ganhos cresce">' + corpo + '</div><div class="acao">' + bt + '</div>');
    }

    /* ----- treino ----- */
    function vagaGanho(v) { return '+' + (v[2] + 2) * 40 + ' XP por hora'; }
    function treino() {
      var on = S.vagas.filter(Boolean), pos = on.length === 1 ? ['calc(50% - 72px)'] : ['calc(28% - 72px)', 'calc(72% - 72px)'];
      var past = '<div class="pasto">' + on.map(function (v, i) { return cav(v[0], pc ? 3 : 1.5, 'left:' + (pc ? ['4%', '48%'][i] : pos[i])); }).join('') + voltar('Expedição', 'ilha') + '</div>';
      var bau = '<div class="bau">' + item('bau', 32) + '<span>' + (S.bau ? 'Baú: 5 prêmios' : S.coletou ? 'Coletado!' : 'Baú vazio') + '<small>' + (S.bau ? '320 de Ouro, XP e materiais' : S.coletou ? '+320 de Ouro · Junco ×6 · Concha ×4 · XP' : 'Enche enquanto os cavalos treinam') + '</small></span>' + (S.bau ? b('btn-p', 'gav', 'bau', 'Ver', ' style="background:var(--madeira);color:#fff"') + b('btn-p', 'coletar', null, 'Coletar') : '') + '</div>';
      var l = S.vagas.map(function (v, i) {
        if (!v) return b('lh vaz', 'escolher', i, '<span>Vaga ' + (i + 1) + ' livre<small>Ponha um cavalo para ganhar XP e materiais</small></span><span class="chip bom" style="font-size:14px">+ Treinar</span>');
        var sala = v[0] === S.sala;
        return b('lh', 'vaga', i, mini(v[0]) + '<span>' + meu(v[0]).nome + '<small>contra ' + esc(et(v[1], v[2]).nome) + '</small>' + (sala ? '<span class="chip mau">Pausado: está na sala aberta</span>' : '<span class="barra"><i style="width:' + (i ? 35 : 62) + '%"></i></span>') + '</span><span class="fim">' + (sala ? '' : '<small>' + vagaGanho(v) + '</small>') + '›</span>');
      }).join('');
      var preco = D.vagaPreco[S.vagas.length];
      return duas(past, bau + '<div class="rol cresce">' + l + (preco ? b('lh vaz', 'falso', null, '<span>Abrir a ' + (S.vagas.length + 1) + 'ª vaga<small>Mais um cavalo treinando ao mesmo tempo</small></span>' + ouro(preco, S.ouro < preco), ' data-t="Pediria a confirmação da compra da vaga."') : '') + '</div>' + '<div class="ladrilhos" style="padding-top:10px;grid-template-columns:1fr 1fr">' + b('lad', 'vai', 'bestiario', item('trofeu-grama') + '<span>Bestiário</span>') + b('lad', 'vai', 'forja', ic('pedra-negra', 24) + '<span>Forja</span>') + '</div>');
    }
    function gavEscolher() {
      if (S.tre == null) {
        var g = S.bg;
        return ['Contra quem treinar?', '<div class="tabs">' + ORD.map(function (x) { return b(fechado(x) ? 'trancado' : '', 'bg', x, ic('ins-' + x, 24) + curto[x], ' aria-pressed="' + (x === g) + '"'); }).join('') + '</div><div class="rol">' + D.gyms[g].etapas.map(function (e, i) { var ok = !fechado(g) && i < S.prog[g]; return b('lh', ok ? 'tre' : 'nada', g + ':' + i, '<span style="padding-left:4px">' + busto(e.id, ok ? '' : 'fechado') + '</span><span>' + esc(e.nome) + '<small>' + (ok ? 'Deixa ' + D.itens[D.gyms[g].mats.comuns[i % 2]] + ' e peças do conjunto ' + D.gyms[g].conjunto : 'Vença no ginásio para treinar aqui') + '</small></span><span>' + (ok ? '›' : '') + '</span>', ok ? '' : ' aria-disabled="true"'); }).join('') + '</div>'];
      }
      var t = S.tre.split(':'), e = et(t[0], +t[1]), ocup = S.vagas.filter(function (v, i) { return v && i !== S.vaga; }).map(function (v) { return v[0]; });
      if (!S.tcav) { var l = meus().filter(function (c) { return ocup.indexOf(c.uid) < 0; }).sort(function (a, c) { return vant(c.el, t[0]) - vant(a.el, t[0]); }); S.tcav = l.length ? l[0].uid : null; }
      return ['Treinar contra ' + esc(e.nome), '<div class="rol"><h4 class="tit">Quem treina</h4>' + meus().map(function (c) { var oc = ocup.indexOf(c.uid) >= 0; return b('lh', oc ? 'nada' : 'tcav', c.uid, mini(c.uid) + '<span>' + c.nome + ' · ' + fmt(c.poder) + '<small>Nível ' + c.nivel + (oc ? ' · já está treinando' : '') + '</small>' + vantChip(vant(c.el, t[0])) + '</span><span></span>', ' aria-pressed="' + (S.tcav === c.uid) + '"' + (oc ? ' aria-disabled="true"' : '')); }).join('') +
        '<h4 class="tit">Dificuldade</h4><div class="grade" style="grid-template-columns:repeat(3,1fr)">' + D.difs.map(function (d, i) { return b('ladr', i ? 'nada' : 'dif', d.id, d.nome + '<small>' + (i ? D.libera + ' vitórias na ' + D.difs[i - 1].nome : 'Rende ×1') + '</small>', ' aria-pressed="' + (S.dif === d.id) + '"' + (i ? ' aria-disabled="true"' : '')); }).join('') + '</div></div><div class="acao">' + b('btn-g', 'treina', null, 'Começar o treino', S.tcav ? '' : ' disabled') + '<p class="motivo">' + (S.tcav ? 'De graça. Continua com o jogo fechado.' : 'Todos os cavalos já estão treinando.') + '</p></div>'];
    }

    /* ----- bestiário e forja ----- */
    function vitorias(g, i) { return !fechado(g) && i < S.prog[g] ? [64, 31, 12, 7, 3][i] * (g === 'grama' ? 2 : 1) : 0; }
    function bestiario() {
      var g = S.bg, corpo = '<div class="cab-tela">' + voltar('Expedição', 'ilha') + '<h1>Bestiário</h1></div><div class="tabs">' + ORD.map(function (x) { return b(fechado(x) ? 'trancado' : '', 'bg', x, ic('ins-' + x, 24) + curto[x], ' aria-pressed="' + (x === g) + '"'); }).join('') + '</div><div class="rol cresce"><div class="grade so-pc3">' + D.gyms[g].etapas.map(function (e, i) {
        var ok = !fechado(g) && i < S.prog[g], n = vitorias(g, i), m = D.marcos.filter(function (x) { return x > n; })[0];
        return b('ladr', ok ? 'ficha' : 'nada', g + ':' + i, '<span class="topo">' + busto(e.id, 'p' + (ok ? '' : ' fechado')) + '<span>' + (ok ? esc(e.nome) : '???') + '</span></span>' + (ok ? '<span class="barra"><i style="width:' + 100 * n / m + '%"></i></span><small>' + n + ' de ' + m + ' vitórias</small>' : '<small>Vença no ginásio</small>'), ok ? '' : ' aria-disabled="true"');
      }).join('') + '</div></div>'; return '<div class="corpo">' + corpo + '</div>';
    }
    var RECS = [['comum', 'Comum'], ['magico', 'Mágica'], ['raro', 'Rara'], ['lendario', 'Lendária'], ['pedra', 'Pedra Negra'], ['reforja', 'Perg. de reforja']];
    function precisa(r) {
      var f = D.forja[r], M = D.gyms[S.fg].mats, o = [], tem = { mat: 38, inc: 4, trofeu: 1, selo: 0 };
      o.push(['item/' + M.comuns[0], D.itens[M.comuns[0]] + ' ou ' + D.itens[M.comuns[1]], tem.mat, f.mat]);
      if (f.inc) o.push(['item/' + M.incomum, D.itens[M.incomum], tem.inc, f.inc]);
      if (f.trofeu) o.push(['item/trofeu-' + S.fg, 'Troféus da ' + curto[S.fg], tem.trofeu, f.trofeu]);
      if (f.selo) o.push(['item/selo', 'Selo do campeão', tem.selo, f.selo]);
      o.push(['ic/moeda-ouro', 'Ouro', S.ouro, f.ouro]); return o;
    }
    function forja() {
      var r = S.fr, L = precisa(r), pode = L.every(function (x) { return x[2] >= x[3]; }), pc_ = r === 'pedra' || r === 'reforja', nome = r === 'pedra' ? 'Pedra Negra' : r === 'reforja' ? 'Pergaminho de reforja' : D.pecas[S.fg][r][S.fs], nl = D.linhas[r], f0 = L.filter(function (x) { return x[2] < x[3]; })[0];
      var esq = '<div class="cab-tela">' + voltar('Expedição', 'ilha') + '<h1>Forja</h1></div><div class="tabs">' + ORD.map(function (x) { return b('', 'fg', x, ic('ins-' + x, 24) + curto[x], ' aria-pressed="' + (x === S.fg) + '"'); }).join('') + '</div><div class="rol cresce"><h4 class="tit">O que forjar</h4><div class="grade" style="grid-template-columns:repeat(3,1fr)">' + RECS.map(function (x) { var ok = precisa(x[0]).every(function (q) { return q[2] >= q[3]; }); return b('ladr', 'fr', x[0], x[1] + '<small>' + (ok ? 'Dá para fazer' : 'Falta material') + '</small>', ' style="min-height:64px" aria-pressed="' + (x[0] === r) + '"'); }).join('') + '</div>' + (pc_ ? '' : '<h4 class="tit">Peça</h4><div class="slots">' + D.slots.map(function (s) { return b('', 'fs', s[0], ic('slot-' + s[0], 24) + s[1], ' aria-pressed="' + (s[0] === S.fs) + '"'); }).join('') + '</div>') + (pc ? '' : custo()) + '</div>';
      function custo() { return '<h4 class="tit">' + esc(nome) + '</h4>' + (nl ? '<p class="txt">Sai com ' + nl + (nl === 1 ? ' linha sorteada.' : ' linhas sorteadas.') + '</p>' : '') + L.map(function (x) { return '<div class="tem' + (x[2] < x[3] ? ' falta' : '') + '"><span><img src="assets/' + x[0] + '.png" width="24" height="24" alt="" style="image-rendering:pixelated">' + x[1] + '</span><b>' + fmt(x[2]) + ' / ' + fmt(x[3]) + '</b></div>'; }).join(''); }
      return duas(esq, (pc ? '<div class="rol cresce">' + custo() + '</div>' : '') + '<div class="acao">' + b('btn-g', 'falso', null, 'Forjar · ' + ouro(D.forja[r].ouro), ' data-t="Pediria a confirmação e só então sortearia as linhas."' + (pode ? '' : ' disabled')) + '<p class="motivo">' + (pode ? (nl ? 'O sorteio só acontece depois de confirmar.' : 'Sem sorteio.') : 'Falta ' + f0[1] + ': tem ' + fmt(f0[2]) + ', precisa de ' + fmt(f0[3]) + '.') + '</p></div>');
    }

    /* ----- gavetas ----- */
    function gaveta() {
      if (!S.gav) return '';
      var T, h = '';
      if (S.gav === 'pista') T = ['Pista do ginásio', '<div class="rol">' + pista() + '</div>'];
      if (S.gav === 'insignia') { var G = D.gyms[S.g]; T = [G.insignia, '<div class="rol"><div class="g-linha">' + ic('ins-' + S.g, 48) + '<span>' + G.bonus + '<small>' + (S.prog[S.g] === 5 ? 'Ativo na conta toda' : 'Vença o líder para ganhar') + '</small></span></div></div>']; }
      if (S.gav === 'bau') T = ['Baú do treino', '<div class="rol">' + [['ic/moeda-ouro', 'Ouro', '320'], ['ic/ui-estrela', 'XP de Brasa', '+480'], ['item/junco', 'Junco', '×6'], ['item/concha', 'Concha', '×4'], ['item/pergaminho-reforja', 'Pergaminho de reforja', '×1']].map(function (x) { return '<div class="tem"><span><img src="assets/' + x[0] + '.png" width="24" height="24" alt="" style="image-rendering:pixelated">' + x[1] + '</span><b>' + x[2] + '</b></div>'; }).join('') + '</div><div class="acao">' + b('btn-g', 'coletar', null, 'Coletar tudo') + '</div>'];
      if (S.gav === 'vaga') { var v = S.vagas[S.vaga]; T = [meu(v[0]).nome + ' no treino', '<div class="rol"><div class="g-linha">' + busto(et(v[1], v[2]).id, 'p') + '<span>' + esc(et(v[1], v[2]).nome) + '<small>Dificuldade Normal · 64 vitórias</small></span></div><div class="g-linha"><span>Chance de vencer<small>Medida com as corridas do próprio cavalo</small></span><strong>72%</strong></div><div class="g-linha"><span>Última corrida<small>Venceu por 12 m · Junco ×1</small></span></div></div><div class="acao">' + b('btn-g sec', 'falso', null, 'Assistir à corrida', ' data-t="Abriria a corrida do treino, como hoje."') + '<div class="par-bts">' + b('btn-p', 'escolher', S.vaga, 'Trocar treino', ' style="min-height:44px;text-align:center"') + b('btn-p', 'tirar', S.vaga, 'Tirar da vaga', ' style="min-height:44px;text-align:center"') + '</div></div>']; }
      if (S.gav === 'ficha') { var t = S.tre.split(':'), e = et(t[0], +t[1]), n = vitorias(t[0], +t[1]); T = [esc(e.nome), '<div class="rol"><div class="g-linha">' + busto(e.id) + '<span>' + n + ' vitórias no treino<small>Prêmios em ' + D.marcos.map(fmt).join(', ') + '</small></span></div><h4 class="tit">O que ele deixa</h4>' + D.gyms[t[0]].mats.comuns.concat(D.gyms[t[0]].mats.incomum).map(function (x) { return '<div class="tem"><span>' + item(x) + D.itens[x] + '</span></div>'; }).join('') + '<div class="tem"><span>' + item('trofeu-' + t[0]) + e.trofeu + '</span></div></div><div class="acao">' + b('btn-g sec', 'treinar-aqui', S.tre, 'Treinar aqui') + '</div>']; }
      if (S.gav === 'escolher') T = gavEscolher();
      if (S.gav === 'mapa') { var s = 1.5; T = ['A ilha', '<div class="mapa cresce">' + folha(sprIlha(), Q.mw, 384, s, 'margin-left:' + -Q.mw * s / 2 + 'px;top:0') + ORD.map(function (g) { return b('alvo' + (S.g === g ? ' aqui' : ''), 'gym', g, '', ' aria-label="' + doG[g] + '" style="left:calc(50% + ' + (GINPOS[g][0] - 128) * s + 'px);top:' + GINPOS[g][1] * s + 'px"'); }).join('') + '</div>']; h = 'height:94%'; }
      var alto = { escolher: 1, vaga: 1, ficha: 1 }[S.gav] ? 'height:82%' : h;
      return '<div class="fundo-gav" data-a="fecha"></div><div class="gaveta" role="dialog" aria-label="' + T[0] + '" style="' + (pc ? 'left:auto;width:440px;height:100%;' : alto) + '"><div class="gaveta-cab">' + (S.gav === 'escolher' && S.tre != null && !S.treFixo ? b('btn-x', 'tre-volta', null, '‹', ' aria-label="Voltar"') : '') + '<h3>' + T[0] + '</h3>' + b('btn-x', 'fecha', null, '✕', ' aria-label="Fechar"') + '</div>' + T[1] + '</div>';
    }
    function hoje() {
      var h = HOJE[S.hoje]; return '<div class="hoje-escolha">' + HOJE.map(function (x, i) { return b('', 'hoje', i, x[1], ' aria-pressed="' + (i === S.hoje) + '"'); }).join('') + '</div><img src="capturas/hoje-' + h[0] + '-' + (pc ? 'pc' : 'cel') + '.png" alt="Captura do jogo de hoje: ' + h[1] + '">';
    }

    function desenha(rola) {
      var est = raiz.querySelector('.estrada'), y = est ? est.scrollTop : null, r = raiz.querySelector('.rol'), ry = r ? r.scrollTop : 0;
      if (prop === 'hoje') { raiz.innerHTML = poe(casca(hoje(), 'hoje')); return; }
      var V = { ilha: prop === 'b' ? quadro : prop === 'c' ? trilha : ilha, trilha: prop === 'b' ? quadro : trilha, preparo: preparo, duelo: duelo, fim: fim, treino: treino, bestiario: bestiario, forja: forja }[S.v];
      raiz.innerHTML = poe(casca(V() + gaveta(), 'v-' + S.v));
      r = raiz.querySelector('.rol'); if (r && !rola) r.scrollTop = ry;
      est = raiz.querySelector('.estrada');
      if (est) { if (y != null && !rola) est.scrollTop = y; else { var tr = est.querySelector('[data-tr="' + S.g + '"]'); est.scrollTop = tr.offsetTop + PARADAS[S.p][1] * (pc ? 2 : 1.5) - est.clientHeight * .62; } }
    }
    function corre(fn) { S.corre = true; desenha(); clearTimeout(relogio); relogio = setTimeout(function () { S.corre = false; fn(); desenha(true); }, 1100); }
    function termina() {
      S.v = 'fim'; var R = S.R; S.ouro += R.ouro;
      if (R.venceu) { S.ins = estado(S.g, S.p) === 'proxima' && S.p === 4; S.venceu = true; if (S.prog[S.g] < 5) S.prog[S.g]++; else S.feita[S.g] = true; }
    }
    function age(a, id, el) {
      S.toast = null; var P, rola = false;
      if (a === 'vai') { if ((id === 'treino' || id === 'bestiario' || id === 'forja') && !S.prog.grama) { S.toast = 'Abre quando você vencer o primeiro oponente num ginásio.'; } else { S.v = id; S.gav = null; rola = true; if (id === 'ilha' || id === 'trilha') { if (S.venceu || prop === 'b') { P = proximo(); if (P) { S.g = P.g; S.p = P.p; } } if (prop === 'b') sugere(); } } }
      else if (a === 'prox') { P = proximo(); S.g = P.g; S.p = P.p; sugere(); S.v = prop === 'b' ? 'ilha' : 'preparo'; rola = true; }
      else if (a === 'gym') { S.g = id; S.p = fechado(id) ? 0 : Math.min(S.prog[id], 4); S.gav = null; if (prop === 'b') sugere(); S.v = prop === 'b' ? 'ilha' : 'trilha'; rola = true; }
      else if (a === 'par') { S.g = id.split(':')[0]; S.p = +id.split(':')[1]; if (prop === 'b') sugere(); }
      else if (a === 'ir-vez') { P = proximo(); S.g = P.g; S.p = P.p; if (prop === 'b') sugere(); rola = true; }
      else if (a === 'preparar') { sugere(); S.v = 'preparo'; rola = true; }
      else if (a === 'sugerir') { sugere(); S.toast = 'Vantagem de elemento primeiro, depois o Poder.'; }
      else if (a === 'time') { var i = S.time.indexOf(id); if (id === S.sala) S.toast = 'Este cavalo está na sala aberta. Corra ou feche a sala antes.'; else if (i >= 0) S.time.splice(i, 1); else if (S.time.length < nTime()) S.time.push(id); else S.toast = 'O time está cheio: tire um cavalo antes.'; }
      else if (a === 'desafiar') {
        var x = D.desafios[S.k]; if (S.venceu || x.gym !== S.g || x.etapa !== S.p) S.toast = 'A prévia só tem a luta de exemplo do primeiro desafio. Use "Momento do jogo" para recomeçar.';
        else { var r = x[cfg.res] || x.vitoria, c = entrada(S.g, S.p); S.R = Object.assign({ pagou: c, venceu: cfg.res === 'vitoria' }, r); S.ouro -= c; if (S.time.join() !== r.time.join()) S.toast = 'A luta de exemplo usa o time sugerido, não o que você montou.'; S.d = 0; S.v = 'duelo'; rola = true; }
      }
      else if (a === 'largar') { corre(function () { if (S.d < S.R.duelos.length - 1) S.d++; else termina(); }); return; }
      else if (a === 'pular') { termina(); rola = true; }
      else if (a === 'ins-ok') S.ins = false;
      else if (a === 'gav') S.gav = id;
      else if (a === 'fecha') S.gav = null;
      else if (a === 'coletar') { S.bau = 0; S.coletou = true; S.ouro += 320; S.gav = null; }
      else if (a === 'vaga') { S.vaga = +id; S.gav = 'vaga'; }
      else if (a === 'tirar') { S.vagas[+id] = null; S.gav = null; }
      else if (a === 'escolher') { S.vaga = +id; S.tre = null; S.tcav = null; S.treFixo = false; S.gav = 'escolher'; rola = true; }
      else if (a === 'treinar-aqui') { S.tre = id || S.g + ':' + S.p; var l = S.vagas.indexOf(null); S.v = 'treino'; rola = true; if (l < 0) { S.gav = null; S.toast = 'As vagas estão ocupadas: toque numa delas para trocar.'; } else { S.vaga = l; S.tcav = null; S.treFixo = true; S.gav = 'escolher'; } }
      else if (a === 'tre') { S.tre = id; S.tcav = null; rola = true; }
      else if (a === 'tre-volta') { S.tre = null; rola = true; }
      else if (a === 'tcav') S.tcav = id;
      else if (a === 'treina') { var t = S.tre.split(':'); S.vagas[S.vaga] = [S.tcav, t[0], +t[1]]; S.gav = null; S.toast = meu(S.tcav).nome + ' começou a treinar.'; }
      else if (a === 'ficha') { S.tre = id; S.gav = 'ficha'; }
      else if (a === 'bg') { S.bg = id; rola = true; } else if (a === 'fg') S.fg = id; else if (a === 'fs') S.fs = id; else if (a === 'fr') S.fr = id;
      else if (a === 'hoje') { S.hoje = +id; }
      else if (a === 'falso') S.toast = 'Só na prévia: ' + el.getAttribute('data-t');
      else if (a === 'nada') S.toast = 'Ainda fechado.';
      desenha(rola);
    }
    raiz.addEventListener('click', function (ev) { var el = ev.target.closest('[data-a]'); if (!el || !raiz.contains(el) || el.disabled || S.corre) return; age(el.getAttribute('data-a'), el.getAttribute('data-id'), el); });
    zera(); desenha(true);
  }

  /* ---------- a página ---------- */
  var NOTAS = {
    hoje: ['Hoje', 'Capturas do jogo como ele está. Role dentro do aparelho para ver o tamanho de cada tela.', []],
    a: ['A · Ilha viva (recomendada)', 'O mapa é a tela. Embaixo, um cartão diz qual é o próximo desafio, com um botão verde.', ['A ilha e as trilhas, que já estão prontas e animadas, viram o cenário inteiro em vez de um quadro no meio da página.', 'Um assunto por tela: ilha, trilha, time, duelo, resultado.', 'Custo: grande. Risco: médio (o mapa precisa de botões de verdade por cima, para teclado e dedo).']],
    b: ['B · Quadro de desafio', 'Uma tela só: escolha o ginásio, o oponente e o time, e desafie ali mesmo.', ['É a que tem menos toques: a aba já abre pronta para desafiar.', 'A ilha vira um botão, e a tela mostra mais coisas ao mesmo tempo.', 'Custo: médio. Risco: baixo.']],
    c: ['C · Estrada única', 'Os 15 oponentes numa estrada contínua, de baixo para cima, com os seus cavalos treinando nela.', ['Mostra a jornada inteira e onde cada cavalo treina.', 'A ilha deixa de aparecer; são muitas telas de rolagem com tudo aberto.', 'Custo: grande. Risco: alto (três mapas animados ao mesmo tempo no celular).']]
  };
  var U = { prop: 'a', ap: window.innerWidth >= 1000 ? 'pc' : 'cel', sit: 'meio', res: 'vitoria' }, H0 = location.hash.slice(1).split('-');
  if (NOTAS[H0[0]] || H0[0] === 'lado') { U.prop = H0[0]; U.ap = H0.indexOf('pc') > 0 ? 'pc' : 'cel'; }
  ['comeco', 'lider', 'tudo', 'pobre', 'sala'].forEach(function (s) { if (H0.indexOf(s) > 0) U.sit = s; }); if (H0.indexOf('derrota') > 0) U.res = 'derrota';
  function nota(k) { var n = NOTAS[k]; return '<div class="nota-prop"><h3>' + n[0] + '</h3><p>' + n[1] + '</p>' + (n[2].length ? '<ul>' + n[2].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '</div>'; }
  function monta() {
    document.querySelectorAll('[data-ch]').forEach(function (x) { x.setAttribute('aria-pressed', String(U[x.getAttribute('data-ch')] === x.getAttribute('data-v'))); });
    var pal = document.getElementById('palanque'), lado = U.prop === 'lado', L = lado ? ['hoje', 'a', 'b', 'c'] : [U.prop], pc = U.ap === 'pc' && !lado; pal.innerHTML = '';
    L.forEach(function (p) {
      var c = document.createElement('div'); c.className = 'coluna'; if (lado) c.innerHTML = '<h2>' + NOTAS[p][0] + '</h2>';
      var W = pc ? 1280 : 360, HH = pc ? 800 : 780, k = Math.min(1, (pal.clientWidth - 6) / W); if (lado) k = 1;
      var cx = document.createElement('div'); cx.style.cssText = 'width:' + W * k + 'px;height:' + HH * k + 'px'; var e = document.createElement('div'); e.className = 'escala'; e.style.cssText = 'width:' + W + 'px;transform:scale(' + k + ')';
      cx.appendChild(e); c.appendChild(cx); pal.appendChild(c); Tela(e, { pc: pc, prop: p, sit: U.sit, res: U.res });
    });
    document.getElementById('notas').innerHTML = lado ? '<div class="notas-lado">' + L.map(nota).join('') + '</div>' : nota(U.prop);
  }
  document.querySelector('.controles').addEventListener('click', function (ev) { var x = ev.target.closest('[data-ch]'); if (!x) return; U[x.getAttribute('data-ch')] = x.getAttribute('data-v'); monta(); });
  monta();
  var ult = 0;
  function anima(t) {
    if (t - ult > 150) { ult = t; var i = Math.floor(t / 300) % Q.n, j = Math.floor(t / 1000 * 6);
      document.querySelectorAll('[data-fl]').forEach(function (e) { e.style.backgroundPositionX = -i * e.getAttribute('data-fl') + 'px'; });
      document.querySelectorAll('[data-cav]').forEach(function (e) { var c = D.cavalos[e.getAttribute('data-cav')]; e.style.backgroundPositionX = -c.seq[j % c.seq.length] * FW * e.getAttribute('data-s') + 'px'; }); }
    requestAnimationFrame(anima);
  }
  if (!PARADO) requestAnimationFrame(anima);
})();
