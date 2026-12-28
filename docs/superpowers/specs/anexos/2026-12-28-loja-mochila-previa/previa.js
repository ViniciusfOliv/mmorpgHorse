// Prévia do refino da Loja e da Mochila (2026-12-28). Desenho de tela, não é o jogo: nada grava, nada é sorteado.
// O catálogo (itens, preços, limites, peças) vem de assets/dados.js, gerado do jogo por ferramentas/exportar-dados.mjs.
(function () {
  'use strict';
  var D = window.LM, I = D.itens;
  // a Pedra Negra não é item do catálogo (fica em state.pedras): nas propostas B e C ela aparece na mochila, lida do mesmo número
  I.pedra = { nome: 'Pedra Negra', plural: 'Pedras Negras', grupo: 'pedra', desc: 'Melhora uma peça de +1 a +10, na seção Peças da ficha.', origem: 'Compre na loja; também vem do treino e da forja.', teto: 999999 };
  var PROPS = ['hoje', 'a', 'b', 'c'];
  var TIT = { hoje: ['Hoje', 'capturas do jogo'], a: ['A · Arrumar', 'mesmos lugares, linhas enxutas'], b: ['B · Vitrine e grade', 'recomendada'], c: ['C · Mochila no topo', 'a mais ousada'] };
  var CAV = { m1: ['Brasa', 'fogo'], m2: ['Maré', 'agua'], m3: ['Ipê', 'grama'] };
  var MOM = {
    vazia: { ouro: 500, pedras: 0, pecas: 0, cav: [['m1', 1]], m: {} },
    media: { ouro: 1500, pedras: 2, pecas: 2, cav: [['m1', 16], ['m2', 12], ['m3', 18]],
      m: { torrao: 3, estrela: 1, redea: 1, cupom: 1, manual: 1, pergaminho: 4, feno: 3, cenoura: 2, 'aveia-dourada': 1, fibra: 34, resina: 29, 'seiva-antiga': 4 } },
    cheia: { ouro: 26000, pedras: 14, pecas: 9, cav: [['m1', 44], ['m2', 40], ['m3', 46]],
      m: { torrao: 99, estrela: 2, redea: 3, cupom: 7, manual: 12, pergaminho: 38, selo: 3, 'pergaminho-reforja': 5, feno: 41, cenoura: 17, maca: 6, 'aveia-dourada': 2,
        fibra: 165, resina: 107, junco: 156, concha: 103, carvao: 156, 'ferro-bruto': 103, 'seiva-antiga': 16, 'perola-de-rio': 15, 'brasa-viva': 15,
        'trofeu-grama-0': 3, 'trofeu-grama-1': 1, 'trofeu-grama-4': 1, 'trofeu-agua-0': 3, 'trofeu-agua-2': 1, 'trofeu-fogo-1': 1 } }
  };
  var CARO = 1000;   // B e C: a partir deste preço a compra pede confirmação (decisão L4 do estudo)
  var ver = { prop: 'lado', mom: 'media' }, G, GS, P;   // G: o save de exemplo do aparelho que está sendo desenhado ou tocado (cada proposta tem o seu)

  function zera() {
    var m = MOM[ver.mom];
    GS = {}; P = {};
    PROPS.forEach(function (p) { GS[p] = { ouro: m.ouro, pedras: m.pedras, pecas: m.pecas, cav: m.cav, m: JSON.parse(JSON.stringify(m.m)), comprados: {}, estrela: false }; });
    PROPS.forEach(function (p) { P[p] = { parte: 'comprar', chip: 'itens', slot: 'ferraduras', fin: 'tudo', gav: null, aberta: null, grupos: { cavalo: true }, falta: false, brinde: null, moch: false, cap: 'comprar' }; });
  }
  // ---------- ajudas ----------
  function fmt(n) { return Number(n).toLocaleString('pt-BR'); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function ic(src, w) { return '<img class="ic" src="assets/' + src + '.png" width="' + w + '" height="' + w + '" alt="">'; }
  function itIc(id, w) { return id === 'pedra' ? ic('ic/pedra-negra', w) : ic('item/' + (I[id].icone || id), w); }
  function ouro(n) { return ic('ic/moeda-ouro', 16) + ' ' + fmt(n); }
  function tem(id) { return id === 'pedra' ? G.pedras : G.m[id] || 0; }
  function b(cls, a, v, html, extra) { return '<button type="button" class="' + cls + '" data-a="' + a + '" data-v="' + esc(v == null ? '' : v) + '"' + (extra || '') + '>' + html + '</button>'; }
  function qtdTxt(id, n) { return fmt(n) + ' ' + (n === 1 ? I[id].nome : I[id].plural); }
  function fin(id) { var g = I[id].grupo; return g === 'uso' || g === 'comida' ? 'cavalo' : g === 'trofeu' ? 'trofeu' : 'forja'; }
  var FIN = [['cavalo', 'Para o cavalo', 'Cavalo'], ['forja', 'Forja e peças', 'Forja'], ['trofeu', 'Troféus', 'Troféus']];
  function ids(f, comPedra) { var l = Object.keys(I).filter(function (id) { return id !== 'pedra' && (f === 'tudo' || fin(id) === f); }); if (comPedra && (f === 'tudo' || f === 'forja')) l.push('pedra'); return l; }
  // o que o item faz quando se toca em "usar": escolher cavalo (com ou sem confirmação), usar direto ou ir para a tela onde ele é gasto
  function acao(id) {
    var g = I[id].grupo;
    if (id === 'redea') return { rot: 'Usar num cavalo', t: 'cavalo', ir: 'o Redistribuir da ficha' };
    if (id === 'pergaminho') return { rot: 'Ir para Skills ›', t: 'ir', onde: 'a seção Skills da ficha do cavalo (Subir rank)' };
    if (g === 'uso') return { rot: 'Usar num cavalo', t: 'cavalo', confirma: true };
    if (id === 'aveia-dourada') return { rot: 'Usar', t: 'direto' };
    if (g === 'comida') return { rot: 'Dar a um cavalo', t: 'cavalo' };
    if (g === 'reforja') return { rot: 'Ir para Peças ›', t: 'ir', onde: 'a seção Peças da ficha (Reforjar)' };
    if (g === 'selo') return { rot: 'Ver onde usar', t: 'ir', onde: 'Skills (rank IV → V), a Forja (peça Lendária) e a reforja garantida' };
    if (g === 'pedra') return { rot: 'Ir para Peças ›', t: 'ir', onde: 'a seção Peças da ficha (Melhorar)' };
    return { rot: 'Ir para a Forja ›', t: 'ir', onde: 'a Forja, na Expedição' };
  }
  // ---------- comprar (as regras de hoje: Ouro, limite do dia, a Estrela a cada 7 dias, o teto da mochila) ----------
  function limite(id) {
    var it = I[id];
    if (it.aCadaDias) return { resta: G.estrela ? 0 : 1, de: 1, txt: G.estrela ? 'volta em ' + it.aCadaDias + ' dias' : '1 a cada ' + it.aCadaDias + ' dias' };
    var r = it.porDia - (G.comprados[id] || 0);
    return { resta: r, de: it.porDia, txt: r > 0 ? (r === 1 ? 'resta 1 hoje' : 'restam ' + r + ' hoje') : 'volta amanhã' };
  }
  function pode(id) {
    var it = I[id], l = limite(id);
    if (l.resta <= 0) return it.aCadaDias ? 'Em ' + it.aCadaDias + ' dias' : 'Amanhã';
    if (tem(id) >= it.teto) return 'Mochila cheia';
    if (G.ouro < it.preco) return 'Faltam ' + fmt(it.preco - G.ouro);
    return '';
  }
  function precoBtn(kind, id, preco, motivo) {
    var m = motivo || (G.ouro < preco ? 'Faltam ' + fmt(preco - G.ouro) : '');
    return '<button type="button" class="preco" data-a="comprar" data-k="' + kind + '" data-v="' + esc(id) + '"' + (m ? ' disabled' : '') + ' aria-label="Comprar por ' + fmt(preco) + ' de Ouro">' + (m ? esc(m) : ouro(preco)) + '</button>';
  }
  function peca(id) { return D.pecas.filter(function (x) { return x.id === id; })[0]; }
  function difPeca(x) {   // exemplo: o cavalo ativo usa a peça Comum na ferradura e na sela (o equipamento inicial)
    if (x.slot !== 'ferraduras' && x.slot !== 'sela') return 'slot vazio';
    var base = D.pecas.filter(function (y) { return y.slot === x.slot && y.raridade === 'comum'; })[0].principal, d = x.principal - base;
    return d > 0 ? '<span class="sobe">▲ ' + String(d).replace('.', ',') + '</span>' : 'igual à sua';
  }
  function compra(prop, kind, id, certo) {
    var S = P[prop], preco = kind === 'item' ? I[id].preco : kind === 'peca' ? peca(id).preco : id * D.pedra.preco;
    if (kind === 'item' ? pode(id) : G.ouro < preco) return;
    if ((prop === 'b' || prop === 'c') && preco >= CARO && !certo) { S.gav = { t: 'ccompra', k: kind, id: id, preco: preco }; return; }
    G.ouro -= preco;
    var txt;
    if (kind === 'item') { G.m[id] = tem(id) + 1; if (I[id].aCadaDias) G.estrela = true; else G.comprados[id] = (G.comprados[id] || 0) + 1; txt = '+1 ' + I[id].nome + ' · agora tem ' + fmt(tem(id)); }
    else if (kind === 'peca') { G.pecas += 1; txt = peca(id).nome + ' guardada'; }
    else { G.pedras += Number(id); txt = '+' + id + (Number(id) === 1 ? ' Pedra Negra' : ' Pedras Negras') + ' · agora tem ' + fmt(G.pedras); }
    S.brinde = { txt: txt, k: kind, id: id };
    if (S.gav && (S.gav.t === 'ccompra')) S.gav = null;
  }
  // ---------- a casca ----------
  function casca(prop, tela) {
    var c = prop === 'c', n = Object.keys(G.m).filter(function (k) { return G.m[k] > 0; }).length;
    return '<div class="ap" data-p="' + prop + '"><div class="g-topo"><span class="g-logo">GALOPE<br>ELEMENTAL</span>' +
      (c ? b('g-moch', 'moch', '', ic('item/bau', 32) + (n ? '<i>' + n + '</i>' : ''), ' aria-label="Mochila" aria-pressed="' + !!P.c.moch + '"') : '<span class="g-pedra">' + ic('ic/pedra-negra', 16) + ' ' + fmt(G.pedras) + '</span>') +
      '<span class="g-ouro">' + ouro(G.ouro) + '</span><span class="g-perfil">' + ic('ic/ui-perfil', 24) + '</span></div>' +
      '<div class="g-tela' + (prop === 'hoje' ? ' hoje' : '') + '">' + tela + '</div>' +
      '<div class="g-abas">' + [['rancho', 'Rancho'], ['estabulo', 'Estábulo'], ['correr', 'Correr'], ['expedicao', 'Expedição'], ['loja', 'Loja']].map(function (a) {
        return '<span' + (a[0] === 'loja' ? ' class="on"' : '') + '>' + ic('ic/aba-' + a[0], 24) + a[1] + '</span>'; }).join('') + '</div></div>';
  }
  function faixa(prop) {
    var S = P[prop];
    return '<div class="faixa"><h2>Loja</h2><div class="seg" role="group" aria-label="Partes">' + [['comprar', 'Comprar'], ['mochila', 'Mochila']].map(function (x) {
      return b('', 'parte', x[0], x[1], ' aria-pressed="' + (S.parte === x[0]) + '"'); }).join('') + '</div></div>';
  }
  function chips(prop, lista, atual, a) { return '<div class="chips" role="group">' + lista.map(function (x) { return b('', a, x[0], x[1], ' aria-pressed="' + (atual === x[0]) + '"'); }).join('') + '</div>'; }
  function slotChips(prop) {
    return '<div class="chips chips--slot" role="group" aria-label="Tipo de peça">' + Object.keys(D.slots).map(function (s) {
      return b('', 'slot', s, ic('ic/slot-' + s, 24), ' aria-pressed="' + (P[prop].slot === s) + '" aria-label="' + D.slots[s] + '" title="' + D.slots[s] + '"'); }).join('') + '</div>';
  }
  function brinde(prop) {
    var x = P[prop].brinde; if (!x) return '';
    var ir = x.k === 'item' ? b('', 'ficha', x.id, 'Usar ›') : x.k === 'peca' ? b('', 'ir', 'a seção Peças da ficha do cavalo ativo', 'Equipar ›') : '';
    return '<div class="brinde" role="status"><span>' + esc(x.txt) + '</span>' + (prop === 'a' ? '' : ir) + '</div>';
  }
  var VAZIA = '<div class="vazio"><b>Mochila vazia</b><p class="fraco">Itens vêm da Loja, da recompensa diária, dos ginásios e do treino.</p>';

  // ---------- A · Arrumar: os mesmos lugares, linhas enxutas, o detalhe abre na própria linha ----------
  function telaA() {
    var S = P.a, h = faixa('a');
    if (S.gav) return h + '<div class="passo">' + gavMiolo('a') + '</div>';
    function linha(id, dir, sub, cls) {
      var ab = S.aberta === id, it = I[id];
      return '<div class="linha ' + (cls || '') + '">' + itIc(id, 32) + b('info', 'abre', id, '<span class="nome">' + esc(it.nome) + '</span><br><span class="sub">' + sub + '</span>', ' aria-expanded="' + ab + '"') + dir +
        (ab ? '<div class="mais"><span>' + esc(it.desc) + '</span><span>De onde vem: ' + esc(it.origem) + '</span></div>' : '') + '</div>';
    }
    if (S.parte === 'comprar') {
      h += chips('a', [['itens', 'Itens'], ['pecas', 'Peças'], ['pedras', 'Pedras']], S.chip, 'chip');
      var corpo = '';
      if (S.chip === 'itens') corpo = '<p class="rot">Toque no nome para ver o que o item faz</p>' + D.ordemLoja.map(function (id) { return linha(id, precoBtn('item', id, I[id].preco, pode(id)), 'tem ' + fmt(tem(id)) + ' · ' + limite(id).txt); }).join('');
      else if (S.chip === 'pecas') corpo = slotChips('a') + '<p class="rot">' + D.slots[S.slot] + ' · só valem no treino <span>comparado com Brasa</span></p>' + D.pecas.filter(function (x) { return x.slot === S.slot; }).map(function (x) {
        return '<div class="linha">' + ic('ic/slot-' + x.slot, 32) + '<span><span class="nome">' + esc(x.nome) + '</span><br><span class="sub"><span class="pilula ' + x.raridade + '">' + D.raridades[x.raridade] + '</span> +' + String(x.principal).replace('.', ',') + ' ' + x.stat + ' · ' + difPeca(x) + '</span></span>' + precoBtn('peca', x.id, x.preco) + '</div>'; }).join('');
      else corpo = '<p class="rot">Você tem ' + fmt(G.pedras) + '</p>' + [1, D.pedra.pacote].map(function (n) {
        return '<div class="linha">' + ic('ic/pedra-negra', 32) + '<span><span class="nome">Pedra Negra ×' + n + '</span><br><span class="sub">Melhora peças, na ficha</span></span>' + precoBtn('pedra', n, n * D.pedra.preco) + '</div>'; }).join('');
      return h + '<div class="rola">' + corpo + '</div>' + brinde('a');
    }
    var tenho = ids('tudo').filter(function (id) { return tem(id) > 0; }), falta = ids('tudo').filter(function (id) { return !tem(id) && I[id].grupo !== 'trofeu'; });
    var m = FIN.map(function (f) {
      var l = tenho.filter(function (id) { return fin(id) === f[0]; }); if (!l.length) return '';
      var ab = !!S.grupos[f[0]];
      return '<div class="grupo-a">' + b('', 'grupo', f[0], (ab ? '▾ ' : '▸ ') + f[1] + '<small>' + l.length + (l.length === 1 ? ' tipo' : ' tipos') + '</small>', ' aria-expanded="' + ab + '"') +
        (ab ? '<div>' + l.map(function (id) { var ac = acao(id); return linha(id, b('btn-p' + (ac.t === 'ir' ? ' ir' : ''), 'usar', id, ac.t === 'ir' ? 'Ir ›' : 'Usar'), '×' + fmt(tem(id))); }).join('') + '</div>' : '') + '</div>';
    }).join('');
    if (!tenho.length) m = VAZIA + b('btn-p', 'parte', 'comprar', 'Ir às compras') + '</div>';
    m += '<div class="grupo-a">' + b('', 'falta', '', (S.falta ? '▾ ' : '▸ ') + 'O que você ainda não tem<small>' + falta.length + '</small>', ' aria-expanded="' + S.falta + '"') +
      (S.falta ? '<div>' + falta.map(function (id) { return '<div class="linha falta">' + itIc(id, 32) + '<span><span class="nome">' + esc(I[id].nome) + '</span><br><span class="sub">' + esc(I[id].origem) + '</span></span><span></span></div>'; }).join('') + '</div>' : '') + '</div>';
    return h + '<div class="rola">' + m + '</div>';
  }

  // ---------- B e C: cartões na vitrine, grade na mochila, a ficha do item numa gaveta ----------
  function cartaoItem(prop, id, compacto) {
    var it = I[id], l = limite(id), pingos = '';
    for (var i = 0; i < l.de; i++) pingos += '<i' + (i < l.resta ? '' : ' class="gasto"') + '></i>';
    return '<div class="cartao' + (compacto ? ' cartao--c' : '') + '">' + b('topo', 'ficha', id, itIc(id, compacto ? 32 : 48) + '<span><span class="nome">' + esc(it.nome) + '</span>' + (compacto ? '<br><span class="lim"><span class="pingos">' + pingos + '</span> tem ' + fmt(tem(id)) + '</span>' : '') + '</span>', ' aria-label="' + esc(it.nome) + ': ver o que faz"') +
      (compacto ? '' : '<span class="lim"><span class="pingos">' + pingos + '</span> ' + l.txt + ' · tem ' + fmt(tem(id)) + '</span>') + precoBtn('item', id, it.preco, pode(id)) + '</div>';
  }
  function cartaoPeca(x) {
    return '<div class="cartao">' + b('topo', 'fpeca', x.id, '<span class="ladrilho ' + x.raridade + '">' + ic('ic/slot-' + x.slot, 24) + '</span><span><span class="nome">' + esc(x.nome) + '</span></span>') +
      '<span class="lim">+' + String(x.principal).replace('.', ',') + ' ' + x.stat + ' · ' + difPeca(x) + '</span>' + precoBtn('peca', x.id, x.preco) + '</div>';
  }
  function cartaoPedra(n, compacto) {
    return '<div class="cartao' + (compacto ? ' cartao--c' : '') + '"><span class="topo">' + ic('ic/pedra-negra', compacto ? 32 : 48) + '<span><span class="nome">Pedra Negra ×' + n + '</span></span></span>' + (compacto ? '' : '<span class="lim">melhora peças</span>') + precoBtn('pedra', n, n * D.pedra.preco) + '</div>';
  }
  function gradeMoch(prop) {
    var S = P[prop], todos = ids(S.fin, true), tenho = todos.filter(function (id) { return tem(id) > 0; }), falta = todos.filter(function (id) { return !tem(id) && I[id].grupo !== 'trofeu'; });
    var n = function (f) { return ids(f, true).filter(function (id) { return tem(id) > 0; }).length; };
    var h = chips(prop, [['tudo', 'Tudo <small>' + n('tudo') + '</small>']].concat(FIN.map(function (f) { return [f[0], f[2] + ' <small>' + n(f[0]) + '</small>']; })), S.fin, 'fin').replace('class="chips"', 'class="chips chips--cabe"');
    var cel = function (id, f) { return b('cel' + (f ? ' falta' : ''), 'ficha', id, itIc(id, 48) + '<b>' + (f ? '?' : fmt(tem(id))) + '</b>', ' aria-label="' + esc(f ? I[id].nome + ', você não tem' : qtdTxt(id, tem(id))) + '"'); };
    var corpo = tenho.length ? '<div class="grade">' + tenho.map(function (id) { return cel(id); }).join('') + '</div>'
      : VAZIA + (prop === 'c' ? b('btn-p', 'moch', '', 'Ir à Loja') : b('btn-p', 'parte', 'comprar', 'Ir às compras')) + '</div>';
    if (falta.length) corpo += b('mais-falta', 'falta', '', (S.falta ? '▾ ' : '▸ ') + 'Ainda não tem: ' + falta.length) + (S.falta ? '<div class="grade">' + falta.map(function (id) { return cel(id, true); }).join('') + '</div>' : '');
    if (S.fin === 'tudo' || S.fin === 'forja') corpo += b('mais-falta', 'ir', 'a seção Peças da ficha do cavalo', ic('ic/slot-sela', 24) + ' Peças guardadas: ' + G.pecas + ' ›');
    return h + '<div class="rola">' + corpo + '</div>';
  }
  function telaB() {
    var S = P.b, h = faixa('b');
    if (S.parte === 'comprar') {
      h += chips('b', [['itens', ic('item/torrao', 16) + ' Do dia'], ['pecas', ic('ic/slot-ferraduras', 16) + ' Peças'], ['pedras', ic('ic/pedra-negra', 16) + ' Pedras']], S.chip, 'chip');
      var c;
      if (S.chip === 'itens') c = '<div class="vitrine">' + D.ordemLoja.map(function (id) { return cartaoItem('b', id); }).join('') + '</div><p class="fraco">O preço compra na hora. Toque no item para ver o que ele faz.</p>';
      else if (S.chip === 'pecas') c = slotChips('b') + '<p class="rot">' + D.slots[S.slot] + ' · só valem no treino <span>▲ comparado com Brasa</span></p><div class="vitrine">' + D.pecas.filter(function (x) { return x.slot === S.slot; }).map(cartaoPeca).join('') + '</div>';
      else c = '<p class="rot">Você tem ' + fmt(G.pedras) + '</p><div class="vitrine">' + cartaoPedra(1) + cartaoPedra(D.pedra.pacote) + '</div>';
      h += '<div class="rola">' + c + '</div>';
    } else h += gradeMoch('b');
    return h + brinde('b') + gaveta('b');
  }
  function telaC() {
    var S = P.c;
    var loja = '<div class="faixa"><h2>Loja</h2></div><div class="rola">' +
      '<div class="prat"><h3>' + ic('item/torrao', 16) + ' Treino do cavalo<small>limite por dia</small></h3><div class="vitrine">' + D.ordemLoja.map(function (id) { return cartaoItem('c', id, true); }).join('') + '</div></div>' +
      '<div class="prat"><h3>' + ic('ic/slot-ferraduras', 16) + ' Peças<small>só valem no treino</small></h3><div class="slots">' + Object.keys(D.slots).map(function (s) { return b('', 'gslot', s, ic('ic/slot-' + s, 24) + '<span>' + D.slots[s] + '</span>'); }).join('') + '</div></div>' +
      '<div class="prat"><h3>' + ic('ic/pedra-negra', 16) + ' Pedras Negras<small>você tem ' + fmt(G.pedras) + '</small></h3><div class="vitrine">' + cartaoPedra(1, true) + cartaoPedra(D.pedra.pacote, true) + '</div></div></div>';
    var moch = S.moch ? '<div class="tela-moch"><div class="faixa">' + b('voltar', 'moch', '', '‹ Loja') + '<h2 style="margin-left:10px">Mochila</h2></div>' + gradeMoch('c') + '</div>' : '';
    return loja + moch + brinde('c') + gaveta('c');
  }
  // ---------- a ficha do item, a escolha do cavalo, a confirmação e o resultado (gaveta em B e C; passo de tela inteira em A) ----------
  function cab(icone, titulo, sub) { return '<div class="gav-cab">' + icone + '<h3>' + titulo + (sub ? '<small>' + sub + '</small>' : '') + '</h3>' + b('btn-x', 'fecha', '', '✕', ' aria-label="Fechar"') + '</div>'; }
  function gavMiolo(prop) {
    var g = P[prop].gav, it = g.id && I[g.id], ac = it && acao(g.id), n = it ? tem(g.id) : 0;
    if (g.t === 'ficha') {
      var pe = '';
      if (n > 0) pe += b('btn-g', 'usar', g.id, ac.rot);
      if (it.preco) { var mot = pode(g.id); pe += '<button type="button" class="btn-g ' + (n > 0 ? 'sec' : 'ouro') + '" data-a="comprar" data-k="item" data-v="' + g.id + '"' + (mot ? ' disabled' : '') + '>' + (mot ? esc(mot) : 'Comprar · ' + ouro(it.preco)) + '</button>'; }
      if (!n && !it.preco) pe += '<p class="fraco" style="text-align:center">Você ainda não tem este item.</p>';
      return cab(itIc(g.id, 48), esc(it.nome), n ? 'Você tem ' + fmt(n) : 'Você não tem') + '<div class="gav-corpo"><p>' + esc(it.desc) + '</p><dl>' +
        (it.preco ? '<dt>Na loja</dt><dd>' + limite(g.id).txt + '</dd>' : '') + '<dt>De onde vem</dt><dd>' + esc(it.origem) + '</dd><dt>Onde usa</dt><dd>' + (ac.t === 'ir' ? ac.onde : ac.ir ? 'num cavalo; abre ' + ac.ir : ac.t === 'direto' ? 'aqui mesmo, sem cavalo' : 'num cavalo, por aqui ou pela ficha dele') + '</dd></dl></div><div class="gav-pe">' + pe + '</div>';
    }
    if (g.t === 'fpeca') {
      var x = peca(g.id);
      return cab('<span class="ladrilho ' + x.raridade + '">' + ic('ic/slot-' + x.slot, 24) + '</span>', esc(x.nome), '<span class="pilula ' + x.raridade + '">' + D.raridades[x.raridade] + '</span> ' + D.slots[x.slot] + (x.conjunto ? ' · conjunto ' + esc(x.conjunto) : '')) +
        '<div class="gav-corpo"><dl><dt>Dá</dt><dd>+' + String(x.principal).replace('.', ',') + ' ' + x.stat + ' no treino</dd><dt>Em Brasa</dt><dd>' + difPeca(x) + '</dd><dt>Linhas de farm</dt><dd>' + (x.linhas ? x.linhas + ', sorteadas ao comprar' : 'nenhuma') + '</dd><dt>Vale</dt><dd>só no treino; não entra no Poder nem na corrida</dd></dl></div>' +
        '<div class="gav-pe"><button type="button" class="btn-g ouro" data-a="comprar" data-k="peca" data-v="' + x.id + '"' + (G.ouro < x.preco ? ' disabled>Faltam ' + fmt(x.preco - G.ouro) : '>Comprar · ' + ouro(x.preco)) + '</button><p class="fraco" style="text-align:center">Comprar não equipa. A peça fica guardada na ficha.</p></div>';
    }
    if (g.t === 'gslot') return cab(ic('ic/slot-' + g.slot, 24), D.slots[g.slot], 'só valem no treino · ▲ comparado com Brasa') + '<div class="gav-corpo"><div class="vitrine">' + D.pecas.filter(function (y) { return y.slot === g.slot; }).map(cartaoPeca).join('') + '</div></div><div class="gav-pe"></div>';
    if (g.t === 'ccompra') {
      var nome = g.k === 'item' ? I[g.id].nome : g.k === 'peca' ? peca(g.id).nome : 'Pedra Negra ×' + g.id;
      return cab(g.k === 'item' ? itIc(g.id, 48) : ic('ic/slot-' + (g.k === 'peca' ? peca(g.id).slot : 'sela'), 24), 'Comprar ' + esc(nome) + '?', 'Sobram ' + fmt(G.ouro - g.preco) + ' de Ouro') +
        '<div class="gav-pe"><div class="dois">' + b('btn-g sec', 'fecha', '', 'Agora não') + '<button type="button" class="btn-g ouro" data-a="comprar" data-c="1" data-k="' + g.k + '" data-v="' + g.id + '">' + ouro(g.preco) + '</button></div></div>';
    }
    if (g.t === 'cavalo') return cab(itIc(g.id, 48), esc(it.nome), 'Em qual cavalo? · você tem ' + fmt(n)) + '<div class="gav-corpo">' + G.cav.map(function (c, i) {
      var mot = g.id === 'cupom' && c[0] === 'm2' ? 'Sem skill nas vagas para trocar' : '';
      return '<button type="button" class="cav-linha" data-a="cav" data-v="' + c[0] + '"' + (mot ? ' disabled' : '') + '><span class="mini"><span style="background-image:url(assets/cavalos/' + c[0] + '.png)"></span></span><span class="quem"><b>' + CAV[c[0]][0] + '</b>' + (i === 0 ? ' · ativa' : '') + '<small>' + ic('ic/el-' + CAV[c[0]][1], 16) + ' Nv ' + c[1] + (mot ? ' · ' + mot : '') + '</small></span><span class="ir">›</span></button>'; }).join('') + '</div><div class="gav-pe"></div>';
    if (g.t === 'confirma') {
      var nm = CAV[g.cav][0], o = { torrao: nm + ' ganha 1 ponto a mais para distribuir, para sempre.', estrela: nm + ' sobe 1 estrela; os pontos a mais aparecem para distribuir.',
        cupom: 'Uma skill das vagas de ' + nm + ' sai e entra outra, sorteada entre as que ele pode aprender. No jogo, antes deste passo você escolhe qual sai.', manual: nm + ' tenta aprender uma skill nova: 35% de chance. Aprendendo ou não, o manual é gasto.' }[g.id];
      return cab(itIc(g.id, 48), 'Usar em ' + nm + '?', esc(it.nome)) + '<div class="gav-corpo"><p>' + o + '</p><p class="fraco">O item é gasto e não tem volta.</p></div>' +
        '<div class="gav-pe"><div class="dois">' + b('btn-g sec', 'fecha', '', 'Cancelar') + b('btn-g', 'confirma', '', 'Confirmar') + '</div></div>';
    }
    return cab(g.id ? itIc(g.id, 48) : '', g.tit || 'Pronto', '') + '<div class="gav-corpo"><p>' + g.txt + '</p></div><div class="gav-pe">' + b('btn-g sec', 'fecha', '', 'Fechar') + '</div>';
  }
  function gaveta(prop) { return P[prop].gav ? '<div class="fundo-gav" data-a="fecha"></div><div class="gaveta" role="dialog">' + gavMiolo(prop) + '</div>' : ''; }
  function usa(S, id, cav) {
    var it = I[id], nm = cav ? CAV[cav][0] : '';
    if (id === 'redea') { S.gav = { t: 'fim', id: id, tit: 'Vai para a ficha', txt: 'No jogo, este toque abre o Redistribuir da ficha de ' + nm + '. A Rédea só é gasta lá, com o custo de sempre (a 1ª vez de cada cavalo é grátis).' }; return; }
    G.m[id] = tem(id) - 1;
    var txt = id === 'torrao' ? nm + ' ganhou 1 ponto para distribuir.' : id === 'estrela' ? nm + ' subiu 1 estrela e ganhou pontos para distribuir.'
      : id === 'cupom' || id === 'manual' ? 'No jogo, o resultado aparece aqui. Ele só é sorteado depois do Confirmar, pela seed do save. A prévia não sorteia nada.'
      : id === 'aveia-dourada' ? 'O próximo período fora rende 1 hora a mais no treino.' : nm + ' comeu: ' + esc(it.desc.replace(' a um cavalo', '').replace('Dá ', '+'));
    S.gav = { t: 'fim', id: id, tit: 'Usado', txt: txt + ' <span class="fraco">Sobram ' + fmt(tem(id)) + '.</span>' };
  }
  // ---------- hoje ----------
  var CAPS = [['comprar', 'Comprar'], ['mochila', 'Mochila'], ['usar1', 'Usar: cavalo'], ['usar2', 'Usar: confirmar'], ['usar3', 'Cupom: skill']];
  function telaHoje() {
    var c = P.hoje.cap, arq = c === 'comprar' ? 'hoje-01-comprar-' + ver.mom : c === 'mochila' ? 'hoje-02-mochila-' + ver.mom : c === 'usar1' ? 'hoje-06-usar-torrao-cavalo' : c === 'usar2' ? 'hoje-07-usar-torrao-confirma' : 'hoje-10-usar-cupom-skill';
    return '<div class="hoje-escolha">' + CAPS.map(function (x) { return b('', 'cap', x[0], x[1], ' aria-pressed="' + (c === x[0]) + '"'); }).join('') + '</div><img src="capturas/' + arq + '.png" alt="Captura do jogo de hoje">';
  }
  var NOTAS = {
    hoje: ['Como está', ['Loja: 3,5 telas de altura; 327 palavras; 17 botões.', 'Mochila: de 4,2 telas (vazia) a 6 (cheia); até 559 palavras.', 'O primeiro item começa em y = 417 de 780: a cena ocupa a 1ª tela.', 'Itens, peças e pedras numa rolagem só; as abas das peças ficam 1,5 tela abaixo.', 'A mochila vazia lista 21 itens que você não tem.']],
    a: ['A · Arrumar', ['Fica onde está: aba Loja, Comprar e Mochila.', 'A cena vira uma faixa; cada item, uma linha de 60 px; o texto abre no toque.', 'Comprar ganha três prateleiras: Itens, Peças, Pedras.', 'A mochila só mostra o que você tem, em três grupos que abrem e fecham.', 'Materiais ganham "Ir ›" para a Forja. Usar continua em tela inteira, mais curto.', 'Comprar: 2 toques. Usar o Torrão: 5 toques (igual a hoje).']],
    b: ['B · Vitrine e grade (recomendada)', ['Loja em cartões, dois por linha; o preço é o botão.', 'Tocar no item abre a ficha numa gaveta: o que faz, de onde vem, onde usa.', 'Mochila em grade de ícones com contador, filtrada por "para que serve".', 'A ficha do item leva ao uso: escolher o cavalo e confirmar na mesma gaveta, ou "Ir para a Forja ›".', 'Depois de comprar, um aviso com "Usar ›" liga a compra ao uso.', 'Compra de 1.000 de Ouro ou mais pede confirmação (decisão L4).', 'A Pedra Negra e as peças guardadas aparecem na mochila.']],
    c: ['C · Mochila no topo', ['A mochila sai da aba Loja e vira um botão no topo, em todas as telas (no lugar do contador de pedras).', 'A Loja é só loja: três prateleiras numa tela, sem rolar.', 'As peças abrem por tipo, numa gaveta.', 'A mochila é a mesma grade da B, em tela própria.', 'Mexe no cabeçalho do jogo inteiro: é a mais cara e a de maior risco.']]
  };
  function desenha() {
    var lista = ver.prop === 'lado' ? PROPS : [ver.prop];
    document.getElementById('palanque').innerHTML = lista.map(function (p) {
      G = GS[p];
      var tela = p === 'hoje' ? telaHoje() : p === 'a' ? telaA() : p === 'b' ? telaB() : telaC(), n = NOTAS[p];
      return '<section class="coluna"><h2>' + TIT[p][0] + ' <small>' + TIT[p][1] + '</small></h2>' + casca(p, tela) +
        '<div class="nota-prop"><h3>' + n[0] + '</h3><ul>' + n[1].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div></section>';
    }).join('');
    document.querySelectorAll('[data-ch]').forEach(function (e) { e.setAttribute('aria-pressed', String(ver[e.getAttribute('data-ch')] === e.getAttribute('data-v'))); });
  }
  document.addEventListener('click', function (ev) {
    var ch = ev.target.closest('[data-ch]');
    if (ch) { var k = ch.getAttribute('data-ch'); ver[k] = ch.getAttribute('data-v'); if (k === 'mom') zera(); desenha(); return; }
    var e = ev.target.closest('[data-a]'), ap = ev.target.closest('.ap');
    if (!e || !ap || e.disabled) return;
    var prop = ap.getAttribute('data-p'), S = P[prop], a = e.getAttribute('data-a'), v = e.getAttribute('data-v'), rolagem = ap.querySelector('.rola'), y = rolagem ? rolagem.scrollTop : 0;
    G = GS[prop];
    if (a !== 'comprar') S.brinde = null;
    switch (a) {
      case 'cap': S.cap = v; break;
      case 'parte': S.parte = v; S.gav = null; S.aberta = null; S.moch = false; y = 0; break;
      case 'chip': S.chip = v; y = 0; break;
      case 'slot': S.slot = v; break;
      case 'fin': S.fin = v; y = 0; break;
      case 'abre': S.aberta = S.aberta === v ? null : v; break;
      case 'grupo': S.grupos[v] = !S.grupos[v]; break;
      case 'falta': S.falta = !S.falta; break;
      case 'moch': S.moch = !S.moch; S.gav = null; y = 0; break;
      case 'ficha': S.gav = { t: 'ficha', id: v }; break;
      case 'fpeca': S.gav = { t: 'fpeca', id: v }; break;
      case 'gslot': S.gav = { t: 'gslot', slot: v }; break;
      case 'fecha': S.gav = null; break;
      case 'ir': S.gav = { t: 'fim', tit: 'Vai para outra tela', txt: 'No jogo, este botão leva para ' + v + '.' }; break;
      case 'comprar': compra(prop, e.getAttribute('data-k'), e.getAttribute('data-k') === 'pedra' ? Number(v) : v, e.getAttribute('data-c') === '1'); if (prop !== 'a' && S.gav && S.gav.t !== 'ccompra' && S.gav.t !== 'gslot' && S.brinde) S.gav = null; break;
      case 'usar': { var ac = acao(v); if (ac.t === 'ir') S.gav = { t: 'fim', id: v, tit: 'Vai para outra tela', txt: 'No jogo, este botão leva para ' + ac.onde + '.' }; else if (ac.t === 'direto') usa(S, v, null); else S.gav = { t: 'cavalo', id: v }; break; }
      case 'cav': { var id = S.gav.id, c = acao(id); if (c.confirma) S.gav = { t: 'confirma', id: id, cav: v }; else usa(S, id, v); break; }
      case 'confirma': usa(S, S.gav.id, S.gav.cav); break;
    }
    desenha();
    var r2 = document.querySelector('.ap[data-p="' + prop + '"] .rola'); if (r2) r2.scrollTop = y;
  });
  zera(); desenha();
})();
