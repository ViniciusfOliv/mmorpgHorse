// Prévia do refino de Correr, sala e resultado (2026-12-28). Desenho de tela: nada grava, nada sorteia.
// As três corridas vieram do jogo (assets/lido-do-jogo.json, por ferramentas/exportar-imagens.mjs); o exemplo "nivel" é inventado.
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var S = { prop: Q.get('prop') || 'lado', passo: Q.get('passo') || 'correr', cen: Q.get('cen') || 'vitoria', tam: Q.get('tam') || 'c780',
    relogio: Q.get('relogio') === '1', gaveta: Q.get('gaveta') || null, tier: +(Q.get('tier') || 100), cavalo: 'm1', palco: null, sub: 'chegada', novato: Q.get('novato') === '1', n8: Q.get('n8') === '1', baixa: Q.get('baixa') || 'auto' };
  var resta = 12, timer = 0;

  // ---------- dados ----------
  var CAVALOS = {
    m1: { nome: 'Brasa', el: 'fogo', elNome: 'Fogo', nv: 16, poder: 740, liga: 'Prata' },
    m2: { nome: 'Maré', el: 'agua', elNome: 'Água', nv: 12, poder: 705, liga: 'Prata' },
    m3: { nome: 'Ipê', el: 'grama', elNome: 'Grama', nv: 18, poder: 761, liga: 'Prata' }
  };
  var CLIMA = { sol: { nome: 'Sol', bom: 'fogo', ruim: 'grama' }, chuva: { nome: 'Chuva', bom: 'agua', ruim: 'fogo' } };
  var R = function (raia, cor, cavalo, dono, el, nv, poder, voce) { return { raia: raia, cor: cor, cavalo: cavalo, dono: dono, el: el, nv: nv, poder: poder, voce: !!voce }; };
  var CEN = {
    vitoria: { n: 1, pareo: 1, pista: 'Prado Beira-Rio', clima: 'sol', piso: 'areia', pisoNome: 'Areia', dist: 1900, pede: ['Manobra', 'Estamina'], tracos: 'muitas curvas e pista longa',
      tracado: '47% reta · 42% curva · 11% subida', premios: [252, 108], pote: 400, taxa: 40,
      dicas: ['Clima inicial Sol: +1,5 em cada status para Fogo.', 'Dado da Sorte a 1/3 e 2/3 da pista: quem tira o maior dado puxa o clima para o seu elemento. Sua Sorte (46): 15% de rolar dois dados.', 'Muitas curvas: Manobra segura a velocidade na curva e na saída dela.', 'Pista longa: Estamina segura o ritmo até o fim.'],
      rivais: [R(1, '#fb6b1d', 'Faísca', 'Coxinha_Crocante', 'fogo', 14, 697), R(2, '#f9c22b', 'Brasa', 'Você', 'fogo', 16, 740, 1), R(3, '#e83b3b', 'Mandacaru', 'Cuscuz_Nitro', 'grama', 3, 698), R(4, '#f04f78', 'Lambari', 'Peão_do_Asfalto', 'agua', 19, 713)],
      res: { lugar: 1, premio: 252, xp: 100, xpDe: 0, xpAte: 100, xpMax: 450, saldo: 5152, climas: 'Sol (bom)', frase: 'Chegou <b>0,6 s</b> à frente de Faísca (2º).', leg: ['Brasa vence', 'Faísca +0,61 s'],
        podio: [['Faísca', 'Coxinha_Crocante'], ['Brasa', 'Você'], ['Lambari', 'Peão_do_Asfalto']],
        chegada: [[2, 'Brasa', 'Você', '2:05,48', 'vencedor', 252], [1, 'Faísca', 'Coxinha_Crocante', '2:06,09', '+0,61 s', 108], [4, 'Lambari', 'Peão_do_Asfalto', '2:06,37', '+0,89 s', 0], [3, 'Mandacaru', 'Cuscuz_Nitro', '2:07,77', '+2,29 s', 0]],
        momentos: [['0:00', 2, 'Brasa ativou Arranque e Labareda!'], ['0:00', 1, 'Faísca ativou Arranque e Labareda!'], ['0:48', 2, 'Dado: Brasa tirou 95, o clima segura! Você tirou 95 (15, 95)'], ['0:51', 3, 'Mandacaru ativou Raízes Firmes!'], ['1:30', 2, 'Dado: Brasa tirou 84, o clima segura!'], ['1:32', 4, 'Lambari ativou Maré Alta!'], ['1:45', 2, 'Brasa mostrou GARRA na reta final!']] } },
    premio: { n: 4, pareo: 4, pista: 'Raia da Ventania', clima: 'chuva', piso: 'grama', pisoNome: 'Grama', dist: 2000, pede: ['Força', 'Estamina'], tracos: 'muitas subidas e pista longa',
      tracado: '47% reta · 18% curva · 35% subida', premios: [315, 135], pote: 500, taxa: 50,
      dicas: ['Clima inicial Chuva: −1,5 em cada status para Fogo.', 'Dado da Sorte a 1/3 e 2/3 da pista: quem tira o maior dado puxa o clima para o seu elemento. Sua Sorte (46): 15% de rolar dois dados.', 'Muitas subidas: Força ajuda a não perder ritmo.', 'Pista longa: Estamina segura o ritmo até o fim.', 'Clima ruim para o seu elemento: só o Dado da Sorte pode virá-lo, ou troque para um cavalo seu de outro elemento (Poder até 740).'],
      rivais: [R(1, '#1ebc73', 'Tição', 'Tropeiro_BR', 'fogo', 7, 729), R(2, '#fb6b1d', 'Lambari', 'ZéDaBaia', 'agua', 22, 736), R(3, '#f04f78', 'Mandacaru', 'Oxente_Racing', 'grama', 3, 698), R(4, '#e83b3b', 'Capim', 'Bah_Tchê', 'grama', 14, 694), R(5, '#f9c22b', 'Brasa', 'Você', 'fogo', 16, 740, 1)],
      res: { lugar: 2, premio: 135, xp: 70, xpDe: 250, xpAte: 320, xpMax: 450, saldo: 5239, climas: 'Chuva (ruim) → Sol (bom) → Chuva (ruim)', frase: 'Chegou <b>0,4 s</b> atrás de Lambari (1º).', leg: ['Lambari vence', 'Brasa +0,38 s'],
        podio: [['Brasa', 'Você'], ['Lambari', 'ZéDaBaia'], ['Capim', 'Bah_Tchê']],
        chegada: [[2, 'Lambari', 'ZéDaBaia', '2:04,73', 'vencedor', 315], [5, 'Brasa', 'Você', '2:05,11', '+0,38 s', 135], [4, 'Capim', 'Bah_Tchê', '2:05,82', '+1,09 s', 0], [3, 'Mandacaru', 'Oxente_Racing', '2:06,90', '+2,17 s', 0], [1, 'Tição', 'Tropeiro_BR', '2:09,56', '+4,83 s', 0]],
        momentos: [['0:00', 5, 'Brasa ativou Arranque e Labareda!'], ['0:44', 2, 'Dado: Lambari tirou o maior, o sol abre!'], ['1:20', 2, 'Dado: Lambari tirou o maior, começa a chover!'], ['1:21', 2, 'Lambari ativou Maré Alta!'], ['1:48', 5, 'Brasa mostrou GARRA na reta final!']] } },
    sem: { n: 2, pareo: 2, pista: 'Raia da Ventania', clima: 'chuva', piso: 'areia', pisoNome: 'Areia', dist: 1600, pede: [], tracos: '',
      tracado: '47% reta · 24% curva · 29% subida', premios: [315, 135], pote: 500, taxa: 50,
      dicas: ['Clima inicial Chuva: −1,5 em cada status para Fogo.', 'Dado da Sorte a 1/3 e 2/3 da pista: quem tira o maior dado puxa o clima para o seu elemento. Sua Sorte (46): 15% de rolar dois dados.', 'Clima ruim para o seu elemento: só o Dado da Sorte pode virá-lo, ou troque para um cavalo seu de outro elemento (Poder até 740).'],
      rivais: [R(1, '#a884f3', 'Capim', 'CaipiraTurbo', 'grama', 16, 697), R(2, '#4d65b4', 'Mandacaru', 'Rapadura_Turbo', 'grama', 8, 730), R(3, '#fb6b1d', 'Garoa', 'Mineirinho_Trem', 'agua', 7, 734), R(4, '#f9c22b', 'Brasa', 'Você', 'fogo', 16, 740, 1), R(5, '#f04f78', 'Lambari', 'Bah_Tchê', 'agua', 19, 713)],
      res: { lugar: 3, premio: 0, xp: 50, xpDe: 100, xpAte: 150, xpMax: 450, saldo: 5052, climas: 'Chuva (ruim) → Névoa → Chuva (ruim)', frase: 'Ficou <b>0,7 s</b> atrás de Garoa (2º), o último lugar com prêmio.', leg: ['Mandacaru vence', 'Garoa +0,11 s'],
        podio: [['Garoa', 'Mineirinho_Trem'], ['Mandacaru', 'Rapadura_Turbo'], ['Brasa', 'Você']],
        chegada: [[2, 'Mandacaru', 'Rapadura_Turbo', '1:43,30', 'vencedor', 315], [3, 'Garoa', 'Mineirinho_Trem', '1:43,41', '+0,11 s', 135], [4, 'Brasa', 'Você', '1:44,15', '+0,85 s', 0], [5, 'Lambari', 'Bah_Tchê', '1:44,37', '+1,07 s', 0], [1, 'Capim', 'CaipiraTurbo', '1:44,90', '+1,60 s', 0]],
        momentos: [['0:00', 4, 'Brasa ativou Arranque e Labareda!'], ['0:00', 3, 'Garoa ativou Pé na Chuva!'], ['0:40', 1, 'Dado: Capim tirou 80, a névoa desce! Você tirou 9'], ['1:16', 5, 'Dado: Lambari tirou 80, começa a chover! Você tirou 71'], ['1:28', 4, 'Brasa mostrou GARRA na reta final!'], ['1:33', 3, 'Garoa ativou Segundo Ar!']] } }
  };
  CEN.nivel = JSON.parse(JSON.stringify(CEN.vitoria));
  CEN.nivel.res.xpDe = 380; CEN.nivel.res.xpAte = 30; CEN.nivel.res.xpMax = 480; CEN.nivel.res.nivel = { para: 17, pontos: 3 }; CEN.nivel.res.brindes = [['pedra-negra', 'Pedra Negra +1'], ['ui-estrela', 'Selo do campeão +1']];
  var TETO_ESTREIA = { 50: 157, 100: 315, 250: 787 };   // 5 corredores: pote × 0,9 × 70%, arredondado para baixo
  var FAIXA = { 50: [126, 216], 100: [252, 432], 250: [630, 1080] };   // prêmio do 1º com 4 e com 8 corredores (pote × 0,9 × a parte do 1º)

  // ---------- peças ----------
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var ic = function (n, t) { t = t || 16; return '<img class="ic" src="assets/ic/' + n + '.png" width="' + t + '" height="' + t + '" alt="">'; };
  var ouro = function (n, sinal) { return '<span class="ouro">' + ic('moeda-ouro') + ' ' + (sinal || '') + fmt(n) + '</span>'; };
  var raia = function (r, mini) { return '<span class="raia' + (mini ? ' raia--mini' : '') + '" style="background:' + r.cor + '">' + r.raia + '</span>'; };
  var retrato = function (id, g) { return '<span class="retrato' + (g ? ' retrato--g' : '') + '" style="background-image:url(assets/cavalos/' + id + '.png)"></span>'; };
  var tomDe = function (el, c) { var w = CLIMA[c.clima]; return w.bom === el ? 'bom' : w.ruim === el ? 'ruim' : 'neutro'; };
  var tomTxt = { bom: 'bom', ruim: 'ruim', neutro: 'não muda nada' };
  var eu = function () { return CAVALOS[S.cavalo]; };
  var liq = function (c) { return c.res.premio - S.tier; };
  var sinal = function (n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)); };
  // os rivais com o cavalo escolhido no lugar do jogador
  // "Sala com 8": completa a sala até 8 corredores com rivais de exemplo (nomes das outras salas lidas do jogo), só para medir a altura
  var MAIS = [R(0, '#4d9be6', 'Tição', 'Uai_Sô', 'fogo', 11, 722), R(0, '#a884f3', 'Garoa', 'Mineirinho_Trem', 'agua', 7, 734), R(0, '#1ebc73', 'Capim', 'CaipiraTurbo', 'grama', 16, 701), R(0, '#c7dcd0', 'Faísca', 'Tropeiro_BR', 'fogo', 15, 709)];
  var corredores = function (c) { var l = c.rivais.map(function (r) { return r.voce ? R(r.raia, r.cor, eu().nome, 'Você', eu().el, eu().nv, eu().poder, 1) : r; });
    if (S.n8 && S.passo === 'sala') MAIS.forEach(function (m) { if (l.length < 8) l.push(R(l.length + 1, m.cor, m.cavalo, m.dono, m.el, m.nv, m.poder)); });
    return l; };
  var topoAba = '<div class="g-topo"><span class="g-logo">GALOPE<br>ELEMENTAL</span><span class="g-ouro">' + ic('moeda-ouro') + ' 5.000</span></div>';
  var ABAS = [['rancho', 'Rancho'], ['estabulo', 'Estábulo'], ['correr', 'Correr'], ['expedicao', 'Expedição'], ['loja', 'Loja']];
  var abas = '<div class="g-abas">' + ABAS.map(function (a) { return '<span' + (a[0] === 'correr' ? ' class="on"' : '') + '>' + ic('aba-' + a[0], 24) + a[1] + '</span>'; }).join('') + '</div>';
  var trilho = '<div class="g-trilho">' + ABAS.map(function (a) { return '<span' + (a[0] === 'correr' ? ' class="on"' : '') + '>' + ic('aba-' + a[0], 24) + a[1] + '</span>'; }).join('') + '</div>';
  var casca = function (topo, corpo, comAbas) { return topo + '<div class="g-corpo">' + (comAbas ? trilho : '') + '<div class="g-tela">' + corpo + '</div></div>' + (comAbas ? abas : ''); };
  var relogio = function () { return '<p class="relogio" style="--resta:' + (resta / 12 * 100) + '%">Larga sozinha em <b data-s>' + resta + '</b> s <i></i></p>'; };
  var btnLargar = function (txt) { return '<button type="button" class="btn btn--ouro btn--grande" data-ir="corrida">' + (txt || 'Largar agora') + ' · −' + S.tier + ' ' + ic('moeda-ouro') + '</button>'; };
  var tiers = function (comFaixa) { return '<div class="tiers">' + [50, 100, 250].map(function (t) {
    return '<button type="button" class="tier" data-tier="' + t + '" aria-pressed="' + (S.tier === t) + '"><b>' + ic('moeda-ouro') + ' ' + t + '</b>' + (comFaixa ? '<small>1º leva até ' + fmt(S.novato ? TETO_ESTREIA[t] : FAIXA[t][1]) + '</small>' : '<small>Entrada</small>') + '</button>'; }).join('') + '</div>'; };
  var avisos = '<ul class="avisos"><li>' + ic('aba-correr') + '<span>A sala larga sozinha em 12 s e cobra a entrada.</span></li><li>' + ic('cl-sol') + '<span>O clima ajuda ou atrapalha cada elemento.</span></li><li>' + ic('moeda-ouro') + '<span>Os primeiros colocados dividem o pote.</span></li></ul>';
  var linhaRival = function (r, c, opt) { opt = opt || {};
    var max = Math.max.apply(null, corredores(c).map(function (x) { return x.poder; })), f = Math.round(40 + 60 * (r.poder - 680) / Math.max(1, max - 680));
    return '<li><' + (opt.toque ? 'button type="button" data-gaveta="rival-' + r.raia + '"' : 'div') + ' class="corredor' + (r.voce ? ' voce' : '') + '">' + raia(r) +
      '<span class="corredor-nome"><b>' + r.cavalo + (r.voce ? ' <span class="voce-tag">VOCÊ</span>' : '') + '</b>' + (opt.dono === false ? '' : '<small>' + (r.voce ? 'Nv ' + r.nv : r.dono + ' · Nv ' + r.nv) + '</small>') + '</span>' +
      ic('el-' + r.el) + '<span class="corredor-poder">' + r.poder + (opt.barra ? '<i class="forca" style="--f:' + f + '%"></i>' : '<small>Poder</small>') + '</span>' + (opt.trocar && r.voce ? '<button type="button" class="btn btn--linha" data-gaveta="trocar">Trocar</button>' : '') + '</' + (opt.toque ? 'button' : 'div') + '></li>'; };
  var contaPote = function (c) { return '<dl class="conta"><dt>Entrada ' + S.tier + ' × ' + c.rivais.length + ' corredores</dt><dd>' + fmt(S.tier * c.rivais.length) + '</dd><dt>Taxa da casa (10%)</dt><dd>−' + fmt(S.tier * c.rivais.length / 10) + '</dd>' +
    '<dt class="tot">1º lugar</dt><dd class="tot">' + ouro(premio(c, 0)) + '</dd><dt>2º lugar</dt><dd>' + ouro(premio(c, 1)) + '</dd></dl><p class="nota">Com ' + c.rivais.length + ' corredores só 1º e 2º são pagos. Ao largar, ' + S.tier + ' de Ouro saem do seu saldo.</p>'; };
  var premio = function (c, i) { if (S.n8 && S.passo === 'sala') return Math.floor(S.tier * 8 * 0.9 * [0.6, 0.25, 0.15][i]); return Math.round(c.premios[i] * S.tier / 100); };
  var pistaCorpo = function (c) { return '<img class="mapa" src="assets/cena/mapa-' + c.n + '.png" alt="Mapa da pista visto de cima"><p class="nota">' + c.tracado + '</p><ul class="dicas">' + c.dicas.slice(2).map(function (d) { return '<li>' + d + '</li>'; }).join('') + '</ul>'; };
  var climaCorpo = function (c) { return '<ul class="dicas">' + c.dicas.slice(0, 2).map(function (d) { return '<li>' + d + '</li>'; }).join('') + '<li>O clima pode mudar durante a corrida.</li></ul>'; };
  var tabela = function (c) { var rs = c.rivais; return '<table class="chegada"><tbody>' + c.res.chegada.map(function (l, i) { var r = rs.filter(function (x) { return x.raia === l[0]; })[0];
    return '<tr class="' + (r.voce ? 'voce' : '') + '"><td>' + (i < 3 ? ic('podio-' + (i + 1)) : '') + ' <b>' + (i + 1) + 'º</b></td><td>' + raia(r, 1) + ' <b>' + l[1] + '</b>' + (r.voce ? ' <span class="voce-tag">VOCÊ</span>' : '') + '<small>' + (r.voce ? 'Nv ' + r.nv : l[2] + ' · Nv ' + r.nv) + '</small></td>' +
      '<td class="num">' + l[3] + '<small>' + l[4] + '</small></td><td class="num">' + (l[5] ? ouro(Math.round(l[5] * S.tier / 100)) : '—') + '</td></tr>'; }).join('') + '</tbody></table>'; };
  var momentos = function (c) { var rs = c.rivais; return '<ol class="momentos">' + c.res.momentos.map(function (m) { var r = rs.filter(function (x) { return x.raia === m[1]; })[0];
    return '<li class="' + (r.voce ? 'voce' : '') + '"><time>' + m[0] + '</time>' + raia(r, 1) + '<span>' + m[2] + '</span></li>'; }).join('') + '</ol>'; };
  var abaPalco = function (c) { return S.palco || (c.res.lugar <= 2 ? 'foto' : 'podio'); };
  var palco = function (c, semNomes) { var a = abaPalco(c);
    return '<div class="palco"><img src="assets/cena/' + a + '-' + c.n + '.png" alt="' + (a === 'foto' ? 'Foto de chegada' : 'Pódio') + '">' +
      '<div class="palco-chave">' + [['podio', 'Pódio'], ['foto', 'Foto']].map(function (b) { return '<button type="button" data-palco="' + b[0] + '" aria-pressed="' + (a === b[0]) + '">' + b[1] + '</button>'; }).join('') + '</div>' +
      (a === 'foto' ? '<div class="palco-leg"><b>' + c.res.leg[0] + '</b><span>' + c.res.leg[1] + '</span></div>'
        : semNomes ? '' : '<div class="palco-nomes">' + [0, 1, 2].map(function (i) { var p = c.res.podio[i]; return '<div class="' + (p[1] === 'Você' ? 'voce' : '') + '"><b>' + p[0] + '</b><br>' + p[1] + '</div>'; }).join('') + '</div>') + '</div>'; };
  var xp = function (c) { var r = c.res, sobe = !!r.nivel, antes = sobe ? 0 : r.xpDe / r.xpMax * 100, ganho = (sobe ? r.xpAte : r.xpAte - r.xpDe) / r.xpMax * 100;
    return '<div class="xp" style="--antes:' + antes + '%;--ganho:' + ganho + '%"><span>Nv ' + (sobe ? r.nivel.para : 16) + '</span><i></i><span><b class="mais">+' + r.xp + ' XP</b> · ' + r.xpAte + ' / ' + r.xpMax + '</span></div>'; };
  var extras = function (c) { var r = c.res, h = '';
    if (r.nivel) h += '<div class="nivel"><span><b>Subiu para o nível ' + r.nivel.para + '!</b> +' + r.nivel.pontos + ' pontos livres</span><button type="button" class="btn">Distribuir ›</button></div>';
    if (r.brindes) h += '<div class="brindes">' + r.brindes.map(function (b) { return '<span class="brinde">' + ic(b[0]) + ' ' + b[1] + '</span>'; }).join('') + '</div>';
    return h; };
  var mancheteTxt = function (c) { return c.res.lugar === 1 ? 'Vitória! <em>1º</em> de ' + c.rivais.length : 'Você chegou em <em>' + c.res.lugar + 'º</em> de ' + c.rivais.length; };
  var denovo = function (txt) { return '<button type="button" class="btn btn--ouro btn--grande btn--col" data-ir="sala">Correr de novo<small>' + (txt || 'entrada ' + S.tier + ', paga na largada') + '</small></button>'; };

  // ---------- gavetas ----------
  function gaveta(c) {
    var g = S.gaveta, t, corpo;
    if (!g) return '';
    if (g === 'clima') { t = ic('cl-' + c.clima) + ' ' + CLIMA[c.clima].nome + ': ' + tomTxt[tomDe(eu().el, c)] + ' para ' + eu().nome; corpo = climaCorpo(c); }
    else if (g === 'pista') { t = c.pista + ' · ' + fmt(c.dist) + ' m · ' + c.pisoNome; corpo = pistaCorpo(c); }
    else if (g === 'pote') { t = 'A conta do pote'; corpo = contaPote(c); }
    else if (g === 'como') { t = 'Como funciona a corrida'; corpo = avisos; }
    else if (g === 'trocar') { t = 'Trocar de cavalo'; corpo = '<p class="nota">Só entra cavalo com Poder até o da sala (740). Rivais, pista e clima não mudam.</p>' + Object.keys(CAVALOS).map(function (id) { var h = CAVALOS[id], fora = h.poder > 740, tom = tomDe(h.el, c);
        return '<button type="button" class="opcao-cavalo" data-cavalo="' + id + '" aria-pressed="' + (S.cavalo === id) + '"' + (fora ? ' disabled' : '') + '>' + retrato(id) + '<span class="cavalo-txt"><b>' + h.nome + '</b> ' + ic('el-' + h.el) +
          '<span>Poder ' + h.poder + ' · ' + (fora ? 'acima do Poder da sala' : 'clima <b class="tom-' + tom + '">' + tomTxt[tom] + '</b>') + '</span></span></button>'; }).join(''); }
    else if (g.indexOf('rival-') === 0) { var r = corredores(c).filter(function (x) { return String(x.raia) === g.slice(6); })[0], tom = tomDe(r.el, c);
      t = raia(r) + ' ' + r.cavalo; corpo = '<p>' + (r.voce ? 'Seu cavalo' : 'De ' + r.dono) + ' · Nv ' + r.nv + ' · ' + ic('el-' + r.el) + ' · Poder <b>' + r.poder + '</b></p><p class="nota">Clima de hoje para ele: <b class="tom-' + tom + '">' + tomTxt[tom] + '</b>.</p>'; }
    else if (g === 'detalhes') { t = 'A corrida em detalhes';
      corpo = '<div class="subabas">' + [['chegada', 'Chegada'], ['momentos', 'Momentos']].map(function (a) { return '<button type="button" data-sub="' + a[0] + '" aria-pressed="' + (S.sub === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
        (S.sub === 'momentos' ? momentos(c) : tabela(c) + '<p class="nota">Clima: ' + c.res.climas + '.</p>'); }
    return '<div class="gaveta-fundo" data-fecha><div class="gaveta" role="dialog" aria-label="Detalhe"><div class="gaveta-topo"><h3>' + t + '</h3><button type="button" data-fecha aria-label="Fechar">✕</button></div>' + corpo + '</div></div>';
  }

  // ---------- HOJE ----------
  var HOJE = { correr: 'hoje-01-correr-veterano', sala: 'hoje-03-sala', corrida: 'hoje-06-corrida', resultado: { vitoria: 'hoje-07-resultado-vitoria', nivel: 'hoje-07-resultado-vitoria', premio: 'hoje-07-resultado-premio', sem: 'hoje-07-resultado-sem-premio' } };
  var PROX = { correr: ['sala', 'Procurar corrida ›'], sala: ['corrida', 'Largar ›'], corrida: ['resultado', 'Ver resultado ›'], resultado: ['sala', 'Correr de novo ›'] };
  function hoje() {
    var f = HOJE[S.passo]; if (typeof f !== 'string') f = f[S.cen];
    if (S.passo === 'correr' && S.novato) f = 'hoje-01-correr-novato';
    return '<div class="hoje"><img src="capturas/' + f + '-' + (S.tam === 'pc' ? '1280x800' : '360x780') + '.png" alt="A tela de hoje"></div>' +
      '<div class="hoje-nav"><button type="button" data-ir="' + PROX[S.passo][0] + '">' + PROX[S.passo][1] + '</button></div>';
  }
  function parada(c) {
    return casca('<div class="g-topo"><span class="g-pista">' + c.pista + '</span><span class="g-ouro">Pote ' + ic('moeda-ouro') + ' ' + fmt(S.tier * c.rivais.length) + '</span></div>',
      '<div class="parada"><img src="assets/cena/largada-' + c.n + '.png" alt="A corrida"><p>A corrida animada não muda neste refino.</p></div><div class="barra"><button type="button" class="btn btn--grande" data-ir="resultado">Ver resultado</button></div>');
  }

  // ---------- A · Enxugar ----------
  var A = {
    correr: function () { var h = eu();
      return casca(topoAba, '<div class="rola"><div class="meio"><div class="placa"><b>Correr</b></div>' +
        '<div class="caixa"><div class="cavalo">' + retrato(S.cavalo) + '<div class="cavalo-txt"><b>' + h.nome + '</b> ' + ic('el-' + h.el) + '<span>Nv ' + h.nv + ' · Poder <b>' + h.poder + '</b> · ' + ic('liga-prata') + ' Liga ' + h.liga + '</span></div></div></div>' +
        '<div class="caixa"><span class="rotulo">Entrada da corrida</span>' + tiers(false) + (S.novato ? avisos : '<p class="nota">Paga só na largada. O 1º leva de ' + fmt(FAIXA[S.tier][0]) + ' a ' + fmt(FAIXA[S.tier][1]) + ', conforme a sala.</p>') +
        '<button type="button" class="btn btn--ouro btn--grande" data-ir="sala">Procurar corrida</button></div></div></div>', true); },
    sala: function (c) { var tom = tomDe(eu().el, c), cs = corredores(c);
      return casca('<div class="g-topo"><button type="button" class="g-sair" data-ir="correr">‹ Sair<small>a sala continua</small></button><span class="g-ouro">' + ic('moeda-ouro') + ' 5.000</span></div>',
        '<div class="rola"><div class="meio"><div class="placa"><small>Páreo nº ' + c.pareo + '</small><b>' + c.pista + '</b></div>' +
        '<div class="caixa"><ul class="resumo"><li>' + ic('cl-' + c.clima) + '<span>' + CLIMA[c.clima].nome + ': <b class="tom-' + tom + '">' + tomTxt[tom] + '</b> para ' + eu().nome + '</span></li>' +
          '<li>' + ic('pi-' + c.piso) + '<span>' + fmt(c.dist) + ' m' + (c.pede.length ? ' · pede <b>' + c.pede.join('</b> e <b>') + '</b>' : '') + '</span></li>' +
          '<li>' + ic('moeda-ouro') + '<span>1º <b>' + premio(c, 0) + '</b> · 2º <b>' + premio(c, 1) + '</b> · do 3º em diante, nada</span></li></ul></div>' +
        '<div class="caixa"><div class="titulo-linha"><b>Seu cavalo: ' + eu().nome + '</b><small>Poder ' + eu().poder + '</small></div><div class="troca">' + Object.keys(CAVALOS).filter(function (id) { return id !== S.cavalo; }).map(function (id) { var h = CAVALOS[id];
          return '<button type="button" class="btn" data-cavalo="' + id + '"' + (h.poder > 740 ? ' disabled' : '') + '>Trocar para ' + h.nome + ' · ' + h.poder + '</button>'; }).join('') + '</div></div>' +
        '<div class="caixa"><div class="titulo-linha"><b>Corredores</b><small>' + cs.length + ' na raia</small></div><ol class="corredores">' + cs.map(function (r) { return linhaRival(r, c); }).join('') + '</ol></div>' +
        '<details class="dobra"><summary>Pista e dicas<small>' + c.dicas.length + ' dicas</small></summary><div class="dobra-corpo">' + climaCorpo(c) + pistaCorpo(c) + '</div></details>' +
        '<details class="dobra"><summary>Conta do pote</summary><div class="dobra-corpo">' + contaPote(c) + '</div></details></div></div>' +
        '<div class="barra">' + relogio() + btnLargar('Largar') + '</div>'); },
    resultado: function (c) { var n = premio2(c) - S.tier;
      return casca('<div class="g-topo"><span class="g-pista">' + c.pista + '</span><span class="g-ouro">' + ic('moeda-ouro') + ' ' + fmt(c.res.saldo) + '</span></div>',
        '<div class="rola"><div class="meio">' + palco(c) +
        '<div class="caixa"><h2 class="manchete">' + mancheteTxt(c) + '</h2><div class="balanco"><span>Entrada <b class="menos">−' + S.tier + '</b></span><span>Prêmio <b class="' + (c.res.premio ? 'mais' : '') + '">' + (c.res.premio ? '+' + premio2(c) : '0') + '</b></span><span>Resultado <b class="' + (n > 0 ? 'mais' : 'menos') + '">' + sinal(premio2(c) - S.tier) + '</b></span></div>' +
          '<p class="frase">' + c.res.frase + '</p>' + xp(c) + extras(c) + '</div>' +
        '<div class="acoes">' + denovo() + '<button type="button" class="btn" data-ir="correr">Voltar para Correr</button></div>' +
        '<details class="dobra"><summary>Ordem de chegada</summary><div class="dobra-corpo">' + tabela(c) + '</div></details>' +
        '<details class="dobra"><summary>Momentos da corrida<small>' + c.res.momentos.length + '</small></summary><div class="dobra-corpo"><p class="nota">Clima: ' + c.res.climas + '.</p>' + momentos(c) + '</div></details></div></div>'); }
  };
  var premio2 = function (c) { return Math.round(c.res.premio * S.tier / 100); };

  // ---------- B · Cartão do páreo ----------
  var placar = function (c) { var n = premio2(c) - S.tier;
    return '<div class="placar"><div class="placar-lugar">' + c.res.lugar + 'º<small>de ' + c.rivais.length + '</small></div><div class="placar-ouro"><b class="' + (n > 0 ? 'mais' : 'menos') + '">' + sinal(n) + ' ' + ic('moeda-ouro', 24) + '</b>' +
      '<small>' + (c.res.premio ? 'prêmio ' + premio2(c) + ' − entrada ' + S.tier : 'sem prêmio · entrada ' + S.tier) + '</small></div></div>'; };
  var ladrilhos = function (c) { var tom = tomDe(eu().el, c);
    return '<div class="ladrilhos"><button type="button" class="ladrilho" data-gaveta="clima" data-tom="' + tom + '"><span class="rotulo">Clima</span>' + ic('cl-' + c.clima, 24) + '<b>' + CLIMA[c.clima].nome + '</b><small class="tom-' + tom + '">' + (tom === 'neutro' ? 'neutro' : tom + ' p/ ' + eu().nome) + '</small></button>' +
      '<button type="button" class="ladrilho" data-gaveta="pista"><span class="rotulo">Pista</span><span class="mini-mapa" style="background-image:url(assets/cena/mapa-' + c.n + '.png)"></span>' + '<b>' + fmt(c.dist) + ' m</b><small>' + (c.pede.length ? 'pede ' + c.pede.join(', ') : 'equilibrada') + '</small></button>' +
      '<button type="button" class="ladrilho" data-gaveta="pote"><span class="rotulo">Prêmio</span>' + ic('moeda-ouro', 24) + '<b>1º ' + premio(c, 0) + '</b><small>2º ' + premio(c, 1) + (S.n8 && S.passo === 'sala' ? ' · 3º ' + premio(c, 2) : ' · 3º nada') + '</small></button></div>'; };
  var B = {
    correr: function () { var h = eu();
      return casca(topoAba, '<div class="rola"><div class="meio"><div class="placa"><b>Correr</b></div>' +
        '<div class="caixa"><span class="rotulo">Quem corre</span><div class="cavalo">' + retrato(S.cavalo, 1) + '<div class="cavalo-txt"><b>' + h.nome + '</b> ' + ic('el-' + h.el) + '<span>Nv ' + h.nv + ' · Poder <b>' + h.poder + '</b></span><span>' + ic('liga-prata') + ' Liga ' + h.liga + '</span></div>' +
          '<button type="button" class="btn" data-gaveta="trocar-fora">Trocar</button></div></div>' +
        '<div class="caixa"><span class="rotulo">Quanto vale</span>' + tiers(true) + '<p class="nota">Ao procurar, a sala abre e <b>larga em 12 s</b>. A entrada (' + S.tier + ') sai na largada e <b>não dá para desistir</b>. <button type="button" class="link" style="display:inline;min-height:0" data-gaveta="como">Como funciona ›</button></p></div>' +
        '<button type="button" class="btn btn--ouro btn--grande" data-ir="sala">Procurar corrida</button></div></div>', true); },
    sala: function (c) { var cs = corredores(c);
      var baixa = S.baixa === 'sim' || (S.baixa === 'auto' && cs.length > 6);
      var lista = '<div class="titulo-linha"><b>Quem corre</b><small>' + cs.length + ' na raia · Poder</small></div><ol class="corredores' + (baixa ? ' corredores--baixa' : '') + '">' + cs.map(function (r) { return linhaRival(r, c, { barra: true, trocar: true }); }).join('') + '</ol>';
      return casca('<div class="g-topo"><button type="button" class="g-sair" data-ir="correr">‹ Sair<small>larga e cobra</small></button><span class="g-pista">' + c.pista + '</span><span class="g-ouro">' + ic('moeda-ouro') + ' 5.000</span></div>',
        '<div class="rola"><div class="meio duas"><div>' + ladrilhos(c) +
          '<div class="caixa so-pc">' + pistaCorpo(c) + '</div></div><div>' + lista +
          '<div class="barra barra--pc-dentro so-pc">' + relogio() + btnLargar() + '</div></div></div></div>' +
        '<div class="barra so-cel">' + relogio() + btnLargar() + '</div>'); },
    resultado: function (c) {
      var acoes = '<div class="acoes acoes--pilha">' + denovo('entrada ' + S.tier + ' · larga em 12 s') + '<button type="button" class="btn" data-ir="correr">Voltar para Correr</button></div>';
      return casca('<div class="g-topo"><span class="g-pista">' + c.pista + '</span><span class="g-ouro">' + ic('moeda-ouro') + ' ' + fmt(c.res.saldo) + '</span></div>',
        '<div class="rola"><div class="meio duas"><div>' + palco(c, true) +
          '<div class="caixa">' + placar(c) + '<p class="frase">' + c.res.frase + '</p>' + xp(c) + extras(c) + '</div>' + acoes +
          '<button type="button" class="link so-cel" data-gaveta="detalhes">Ver chegada e momentos ›</button></div>' +
          '<div class="so-pc"><div class="caixa"><div class="titulo-linha"><b>Ordem de chegada</b><small>clima: ' + c.res.climas + '</small></div>' + tabela(c) + '</div>' +
          '<details class="dobra"><summary>Momentos da corrida<small>' + c.res.momentos.length + '</small></summary><div class="dobra-corpo">' + momentos(c) + '</div></details></div></div></div>'); }
  };

  // ---------- C · Portão de largada ----------
  var fita = function (c) { return '<div class="raias-fita">' + corredores(c).map(function (r) {
    return '<button type="button" class="raia-carta' + (r.voce ? ' voce' : '') + '" data-gaveta="rival-' + r.raia + '">' + raia(r, 1) + '<span>' + r.cavalo + '</span><b>' + r.poder + '</b></button>'; }).join('') + '</div>'; };
  var C = {
    correr: function () { var h = eu();
      return casca(topoAba, '<div class="cena-lado"><div class="cena cena-alto"><img src="assets/cena/largada-1.png" alt="A pista"><div class="cena-carimbo">' + ic('el-' + h.el) + ' ' + h.nome + ' · Poder ' + h.poder + ' <button type="button" class="link" style="display:inline;min-height:0" data-gaveta="trocar-fora">trocar</button></div></div>' +
        '<div class="cena-painel"><div class="rola"><div class="meio"><span class="rotulo">Entrada (paga na largada)</span>' + tiers(true) + (S.novato ? '<button type="button" class="link" data-gaveta="como">Como funciona ›</button>' : '') + '</div></div>' +
        '<div class="barra"><button type="button" class="btn btn--ouro btn--grande" data-ir="sala">Ir para o portão</button></div></div></div>', true); },
    sala: function (c) { var tom = tomDe(eu().el, c);
      return casca('<div class="g-topo"><button type="button" class="g-sair" data-ir="correr">‹ Sair<small>a sala continua</small></button><span class="g-pista">' + c.pista + '</span><span class="g-ouro">' + ic('moeda-ouro') + ' 5.000</span></div>',
        '<div class="cena-lado"><div class="cena cena-alto"><img src="assets/cena/largada-' + c.n + '.png" alt="Os cavalos no portão de largada">' +
          '<div class="cena-hud"><button type="button" class="pilula" data-gaveta="clima" data-tom="' + tom + '">' + ic('cl-' + c.clima) + '<span>' + CLIMA[c.clima].nome + '<small class="tom-' + tom + '">' + (tom === 'neutro' ? 'neutro' : tom) + '</small></span></button>' +
          '<button type="button" class="pilula" data-gaveta="pista">' + ic('pi-' + c.piso) + '<span>' + fmt(c.dist) + ' m<small>' + (c.pede.length ? c.pede.join(', ') : 'equilibrada') + '</small></span></button>' +
          '<button type="button" class="pilula" data-gaveta="pote">' + ic('moeda-ouro') + '<span>1º ' + premio(c, 0) + '<small>2º ' + premio(c, 1) + '</small></span></button></div>' +
          '<div class="cena-conta"><span data-s>' + resta + '</span><small>LARGA EM</small></div></div>' +
        '<div class="cena-painel"><div class="rola"><div class="meio">' + fita(c) + '<button type="button" class="btn" data-gaveta="trocar">' + ic('el-' + eu().el) + ' ' + eu().nome + ' corre · Trocar de cavalo</button></div></div>' +
        '<div class="barra">' + btnLargar() + '</div></div></div>'); },
    corrida: function (c) { return parada(c).replace('A corrida animada não muda neste refino.', 'Na C a corrida começa nesta mesma tela: o painel de baixo dá lugar aos controles da corrida, sem troca de tela.'); },
    resultado: function (c) { var a = abaPalco(c);
      return casca('<div class="g-topo"><span class="g-pista">' + c.pista + '</span><span class="g-ouro">' + ic('moeda-ouro') + ' ' + fmt(c.res.saldo) + '</span></div>',
        '<div class="cena-lado"><div class="cena" style="background:var(--painel)">' + palco(c, true) + '</div>' +
        '<div class="cena-painel"><div class="rola"><div class="meio">' + placar(c) + '<p class="frase">' + c.res.frase + '</p>' + xp(c) + extras(c) +
          '<button type="button" class="link" data-gaveta="detalhes">Ver chegada e momentos ›</button></div></div>' +
        '<div class="barra"><div class="acoes">' + denovo() + '<button type="button" class="btn" data-ir="correr">Sair</button></div></div></div></div>'); }
  };
  var PROPS = { a: A, b: B, c: C };
  var NOMES = { hoje: ['Hoje', 'as telas de agora (captura)'], a: ['A · Enxugar', 'conservadora'], b: ['B · Cartão do páreo', 'recomendada'], c: ['C · Portão de largada', 'a mais ousada'] };
  var NOTAS = {
    hoje: { correr: ['Cartão do cavalo ocupa metade da tela.', 'A entrada não diz quanto pode render.', 'No celular baixo, com os avisos do novato, o botão sai da 1ª tela.'],
      sala: ['2,4 a 2,9 telas de altura, 160 palavras e 34 números para 12 s.', 'A única escolha (trocar de cavalo) está na 3ª caixa, fora da 1ª tela.', 'Os rivais vêm por último.', 'A entrada aparece 3 vezes e o Poder do seu cavalo, 3.'],
      corrida: ['Fora deste refino.'],
      resultado: ['1,5 a 2 telas; 144 a 171 palavras e 43 a 49 números.', 'Quatro botões iguais empilhados: ações e abas.', 'Saldo duas vezes; a coluna "Prêmio" corta a 360 px.', '"Voltar" não diz para onde.'] },
    a: { correr: ['Cavalo numa linha.', 'Uma frase diz quando paga e quanto o 1º leva.', 'Os três avisos do novato ficam.'],
      sala: ['Mesma ordem de leitura, com menos texto.', 'A troca de cavalo sobe para logo depois do resumo.', 'Rivais numa linha cada; mapa, dicas e conta em dobras.', 'O relógio vira barra que esvazia.'],
      corrida: ['Fora deste refino.'],
      resultado: ['Uma linha de dinheiro, uma frase, a barra de XP.', 'Um botão principal; "Voltar para Correr" diz o destino.', 'Chegada e momentos viram dobras (somem os 2 botões de aba).'] },
    b: { correr: ['"Quem corre" e "Quanto vale": as duas escolhas antes do relógio.', 'Cada entrada mostra o teto do prêmio da sua faixa de salas (novato: até 315).', 'Trocar de cavalo aqui, sem ir ao Estábulo.', 'Uma frase de compromisso para todos: larga em 12 s, não dá para desistir.'],
      sala: ['Cabe numa tela, sem rolar, até em 360 × 640.', 'Três ladrilhos (clima, pista, prêmio) com cor de bom ou ruim; o detalhe abre no toque.', 'Rivais com barra de Poder; "Trocar" dentro da sua linha.', 'Miniatura do traçado no ladrilho Pista; com 7 ou 8 corredores a lista fica baixa.', 'No PC, duas colunas: o mapa já aberto à esquerda.'],
      corrida: ['Fora deste refino.'],
      resultado: ['Um placar: o lugar e o Ouro líquido, grandes.', 'O recibo (prêmio − entrada) em letra pequena.', 'Chegada e momentos numa gaveta; no PC, ao lado.', 'A foto abre sozinha quando você está no lance.'] },
    c: { correr: ['A pista é o fundo; o cavalo e a entrada por cima.', 'Botão "Ir para o portão".'],
      sala: ['A sala é a própria pista, com os cavalos no portão.', 'Clima, pista e prêmio são pílulas sobre a cena.', 'O relógio é o número grande da cena.', 'Tocar numa raia abre o rival.'],
      corrida: ['A corrida começa sem trocar de tela.'],
      resultado: ['A foto ou o pódio ficam no lugar da cena.', 'O mesmo placar da B, embaixo.', 'Botões fixos no rodapé.'] }
  };

  // ---------- desenho ----------
  function tela(p) {
    var c = CEN[S.cen];
    if (p === 'hoje') return hoje();
    var P = PROPS[p], f = P[S.passo] || (S.passo === 'corrida' ? parada : null);
    return f(c) + (S.gaveta === 'trocar-fora' ? gavetaFora() : gaveta(c));
  }
  function gavetaFora() {
    return '<div class="gaveta-fundo" data-fecha><div class="gaveta" role="dialog"><div class="gaveta-topo"><h3>Quem corre</h3><button type="button" data-fecha aria-label="Fechar">✕</button></div>' + Object.keys(CAVALOS).map(function (id) { var h = CAVALOS[id];
      return '<button type="button" class="opcao-cavalo" data-cavalo="' + id + '" aria-pressed="' + (S.cavalo === id) + '">' + retrato(id) + '<span class="cavalo-txt"><b>' + h.nome + '</b> ' + ic('el-' + h.el) + '<span>Nv ' + h.nv + ' · Poder ' + h.poder + ' · Liga ' + h.liga + '</span></span></button>'; }).join('') + '</div></div>';
  }
  function render() {
    var pal = document.getElementById('palanque'), lista = S.prop === 'lado' ? ['hoje', 'a', 'b', 'c'] : [S.prop];
    pal.setAttribute('data-tam', S.tam);
    pal.innerHTML = lista.map(function (p) {
      return '<section class="coluna" data-prop="' + p + '"><h2>' + NOMES[p][0] + ' <small>' + NOMES[p][1] + '</small></h2><div class="ap" data-tam="' + S.tam + '" data-p="' + p + '">' + tela(p) + '</div>' +
        '<div class="nota-prop"><h3>' + NOMES[p][0] + ': ' + ({ correr: 'aba Correr', sala: 'sala', corrida: 'corrida', resultado: 'resultado' })[S.passo] + '</h3><ul>' + NOTAS[p][S.passo].map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul><p class="medida" data-medida></p></div></section>';
    }).join('');
    document.querySelectorAll('[data-ch]').forEach(function (b) { var k = b.getAttribute('data-ch'); b.setAttribute('aria-pressed', k === 'relogio' ? String(S.relogio) : k === 'n8' ? String(S.n8) : String(String(S[k]) === b.getAttribute('data-v'))); });
    mede();
  }
  // a medida de cada tela desenhada: palavras, botões e se rola
  function mede() {
    document.querySelectorAll('.coluna').forEach(function (col) {
      var ap = col.querySelector('.ap'), m = col.querySelector('[data-medida]'); if (col.getAttribute('data-prop') === 'hoje') { m.textContent = ''; return; }
      var semG = ap.cloneNode(true), g = semG.querySelector('.gaveta-fundo'); if (g) g.remove();
      var vis = Array.prototype.filter.call(ap.querySelectorAll('button, summary'), function (b) { return !b.closest('.gaveta-fundo') && b.getClientRects().length; });
      var rola = ap.querySelector('.rola'), txt = Array.prototype.map.call(ap.querySelectorAll('.g-topo, .g-tela'), function (e) { return e.innerText; }).join(' ');
      if (ap.querySelector('.gaveta-fundo')) txt = txt.replace(ap.querySelector('.gaveta-fundo').innerText, '');
      m.textContent = txt.trim().split(/\s+/).length + ' palavras · ' + vis.length + ' botões · ' + (rola && rola.scrollHeight > rola.clientHeight + 1 ? 'rola ' + (rola.scrollHeight - rola.clientHeight) + ' px' : 'não rola');
      col.setAttribute('data-palavras', txt.trim().split(/\s+/).length); col.setAttribute('data-botoes', vis.length); col.setAttribute('data-rola', rola ? Math.max(0, rola.scrollHeight - rola.clientHeight) : 0);
    });
  }
  function tique() {
    if (!S.relogio || S.passo !== 'sala') return;
    resta -= 1;
    if (resta < 0) { resta = 12; S.passo = 'corrida'; S.gaveta = null; render(); return; }
    document.querySelectorAll('[data-s]').forEach(function (e) { e.textContent = resta; });
    document.querySelectorAll('.relogio').forEach(function (e) { e.style.setProperty('--resta', (resta / 12 * 100) + '%'); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ch], [data-ir], [data-tier], [data-gaveta], [data-fecha], [data-cavalo], [data-palco], [data-sub]');
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-ch')) { var k = b.getAttribute('data-ch'); if (k === 'relogio') { S.relogio = !S.relogio; resta = 12; } else if (k === 'n8') S.n8 = !S.n8; else S[k] = b.getAttribute('data-v'); S.gaveta = null; if (k === 'cen') S.palco = null; }
    else if (b.hasAttribute('data-ir')) { S.passo = b.getAttribute('data-ir'); S.gaveta = null; S.palco = null; resta = 12; if (S.passo === 'sala') S.cavalo = S.cavalo === 'm3' ? 'm1' : S.cavalo; }
    else if (b.hasAttribute('data-tier')) S.tier = +b.getAttribute('data-tier');
    else if (b.hasAttribute('data-gaveta')) S.gaveta = b.getAttribute('data-gaveta');
    else if (b.hasAttribute('data-cavalo')) { S.cavalo = b.getAttribute('data-cavalo'); S.gaveta = null; }
    else if (b.hasAttribute('data-palco')) S.palco = b.getAttribute('data-palco');
    else if (b.hasAttribute('data-sub')) S.sub = b.getAttribute('data-sub');
    else if (b.hasAttribute('data-fecha')) { if (e.target.closest('.gaveta') && !e.target.closest('[data-fecha]:not(.gaveta-fundo)')) return; S.gaveta = null; }
    render();
  });
  render();
  timer = setInterval(tique, 1000);
})();
