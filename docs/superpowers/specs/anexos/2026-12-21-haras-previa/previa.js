/* Prévia do refino do Haras (2026-12-21). Desenho de tela navegável, NÃO é o jogo: nada aqui grava, sorteia de verdade
   nem muda regra. Os números das chances são os do jogo (assets/dados.js, exportado do Breed.odds); o potro de cada par é
   um exemplo fixo, mostrado só depois de "pagar". */
(function () {
  'use strict';
  var H = window.HARAS, FW = H.quadro.fw, FH = H.quadro.fh;
  var RAR = { comum: 'Comum', magico: 'Mágico', raro: 'Raro', lendario: 'Lendário' }, ORD = ['comum', 'magico', 'raro', 'lendario'];
  var EL = { fogo: 'Fogo', agua: 'Água', grama: 'Grama' };
  var T = {};
  H.meus.forEach(function (c) { T[c.id] = Object.assign({ meu: true }, c); });
  H.aluguel.forEach(function (c) { T[c.id] = c; });
  var PARADO = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- peças ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('pt-BR'); }
  function pct(v) { return v <= 0 ? '0%' : v < 1 ? '<1%' : Math.round(v) + '%'; }
  function ic(n, t, alt) { t = t || 16; return '<img class="ic" src="assets/ic/' + n + '.png" width="' + t + '" height="' + t + '" alt="' + (alt || '') + '">'; }
  function ouro(n, caro) { return '<span class="preco' + (caro ? ' caro' : '') + '">' + ic('moeda-ouro') + fmt(n) + '</span>'; }
  function sexo(s) { return ic(s === 'f' ? 'ui-femea' : 'ui-macho', 16, s === 'f' ? 'fêmea' : 'macho'); }
  function estrelas(g) { var o = ''; for (var i = 1; i <= 3; i++) o += ic(i <= g ? 'ui-estrela' : 'ui-estrela-vazia', 16); return '<span class="estrelas" role="img" aria-label="' + g + ' de 3 estrelas">' + o + '</span>'; }
  function soEstrelas(g) { var o = ''; for (var i = 0; i < g; i++) o += ic('ui-estrela', 16); return o; }
  function pil(r) { return '<span class="pilula ' + r + '">' + RAR[r] + '</span>'; }
  function elem(e) { return ic('el-' + e, 16) + ' ' + EL[e]; }
  function cav(id, s, cls, extra) {
    var n = H.cavalos[id].n;
    return '<span class="cav ' + (cls || '') + '" data-cav="' + id + '" data-s="' + s + '"' + (extra || '') + ' style="width:' + FW * s + 'px;height:' + FH * s + 'px;background-image:url(assets/cavalos/' + id + '.png);background-size:' + n * FW * s + 'px ' + FH * s + 'px"></span>';
  }
  function pontos(tem, max) { var o = ''; for (var i = 0; i < max; i++) o += '<i' + (i < tem ? '' : ' class="gasto"') + '></i>'; return '<span class="pontos" role="img" aria-label="' + tem + ' de ' + max + ' cruzas">' + o + '</span>'; }
  function barraRar(d, marca) {
    var o = '', ac = 0, pos = null;
    d.rar.forEach(function (r) { if (r[1] > 0) { o += '<i class="' + r[0] + '" style="width:' + r[1] + '%"></i>'; if (r[0] === marca) pos = ac + r[1] / 2; ac += r[1]; } });
    return '<div class="barra-rar">' + o + (pos != null ? '<em style="left:' + pos + '%"></em>' : '') + '</div>';
  }
  function legenda(d) { return '<div class="legenda">' + d.rar.filter(function (r) { return r[1] > 0; }).map(function (r) { return '<span class="' + r[0] + '">' + RAR[r[0]] + ' ' + pct(r[1]) + '</span>'; }).join('') + '</div>'; }
  function melhor(d) { var m = d.rar[0]; d.rar.forEach(function (r) { if (r[1] >= 1) m = r; }); return m; }
  function minibar(d) { var m = melhor(d); return '<span class="minibar">' + barraRar(d) + '<span>' + RAR[m[0]] + ' ' + pct(m[1]) + '</span></span>'; }
  function corcelTxt(d) {
    var c = d.skills.length; if (!d.corceis || !c) return '';
    var nMax = Math.min(2, c);
    if (d.corceis === 1 && nMax === 2) return '1 skill garantida (50% de virar 2)';
    var g = Math.min(d.corceis, c); return g + (g === 1 ? ' skill garantida' : ' skills garantidas');
  }

  /* ---------- uma tela do Haras (uma instância por aparelho mostrado) ---------- */
  function Haras(raiz, cfg) {
    var pc = !!cfg.pc, prop = cfg.prop;
    var S;
    function zera() {
      S = { modo: 'cruzar', meu: 'm1', parc: null, origem: 'aluguel', gav: null, detAba: 'chances', passo: 1, aberto: null, ord: 'preco', mais: false,
        fase: 'escolha', potro: null, revelado: false, confirma: false, ouro: 1250, vagas: 4, ocupadas: 3, pareo: false,
        cruzas: { m1: 2, m2: 1, m3: 0 }, fora: [], ativa: 'm1', toast: null, hoje: '2-par-escolhido' };
      if (cfg.sit === 'cheio') S.vagas = 3;
      if (cfg.sit === 'pobre') S.ouro = 80;
      if (cfg.sit === 'pareo') S.pareo = true;
    }
    zera();

    function meus() { return H.meus.filter(function (c) { return S.fora.indexOf(c.id) < 0; }).map(function (c) { return T[c.id]; }); }
    function podeSer(c) { return S.modo === 'troca' || S.cruzas[c.id] >= 1; }
    function eu() { return S.meu ? T[S.meu] : null; }
    function maxCruzas(c) { return c.sexo === 'm' ? 2 : 1; }
    function parceiros() {
      var e = eu(); if (!e) return [];
      if (S.origem === 'aluguel' && S.modo === 'cruzar') return H.aluguel.filter(function (c) { return c.sexo !== e.sexo; });
      return meus().filter(function (c) { return c.id !== e.id && c.sexo !== e.sexo && podeSer(c); });
    }
    function normaliza() {
      if (S.modo === 'troca') S.origem = 'minhas';
      var e = eu();
      if (!e || S.fora.indexOf(e.id) >= 0 || !podeSer(e)) { var l = meus().filter(podeSer); S.meu = l.length ? l[0].id : null; S.parc = null; }
      if (S.parc && !parceiros().some(function (c) { return c.id === S.parc; })) S.parc = null;
      if (!S.parc) S.confirma = false;
      if (S.aberto && S.aberto !== S.parc) S.aberto = S.parc;
    }
    function par(pid) {
      var e = eu(), p = (pid || S.parc) ? T[pid || S.parc] : null; if (!e || !p) return null;
      var f = e.sexo === 'f' ? e : p, m = e.sexo === 'f' ? p : e, d = H.pares[f.id + '|' + m.id]; if (!d) return null;
      return { eu: e, p: p, f: f, m: m, d: d, preco: S.modo === 'troca' ? H.precos.troca : (p.meu ? H.precos.registro : p.preco) };
    }
    function pal() { var e = eu(); return e && e.sexo === 'f' ? { s: 'parceiro', a: 'o', pl: 'Parceiros' } : { s: 'parceira', a: 'a', pl: 'Parceiras' }; }
    function problemas(P) {
      var b = [];
      if (S.pareo) b.push({ txt: 'Termine o páreo aberto antes de cruzar.', bts: [['Ir ao páreo', 'falso', 'Abriria a aba Correr, no páreo aberto.']] });
      if (!eu()) b.push({ txt: 'Nenhum cavalo seu pode cruzar agora (sem cruzas restantes).', bts: [['Recomeçar a prévia', 'zera']] });
      if (S.modo === 'cruzar' && S.ocupadas >= S.vagas) b.push({ txt: 'Estábulo cheio (' + S.ocupadas + '/' + S.vagas + '): o potro precisa de uma vaga.', bts: [['Abrir vaga · ' + fmt(H.precos.vagas[1]), 'falso', 'Abriria a compra da vaga, no Estábulo.'], ['Usar a Troca', 'modo-troca']] });
      if (P && S.ouro < P.preco) b.push({ txt: 'Falta Ouro: você tem ' + fmt(S.ouro) + ' e isto custa ' + fmt(P.preco) + '.', bts: [] });
      return b;
    }

    /* ----- partes da tela ----- */
    function casca(conteudo, cls) {
      var abas = [['aba-rancho', 'Rancho', 1], ['aba-estabulo', 'Estábulo'], ['aba-correr', 'Correr'], ['aba-expedicao', 'Expedição'], ['aba-loja', 'Loja']];
      return '<div class="ap ap--' + (pc ? 'pc' : 'cel') + '">' +
        '<div class="g-topo"><span class="g-logo">GALOPE<br>ELEMENTAL</span><span class="g-ouro">' + ic('moeda-ouro') + fmt(S.ouro) + '</span></div>' +
        '<div class="g-abas" aria-hidden="true">' + abas.map(function (a) { return '<span' + (a[2] ? ' class="on"' : '') + '>' + ic(a[0], 24) + a[1] + '</span>'; }).join('') + '</div>' +
        '<div class="g-tela ' + cls + '">' + conteudo + (S.toast ? '<div class="toast" role="status">' + esc(S.toast) + '</div>' : '') + '</div></div>';
    }
    function voltar() { return '<button type="button" class="voltar" data-a="falso" data-t="Voltaria ao Rancho (ou ao Estábulo, se você veio pelo Cruzar).">‹ Rancho</button>'; }
    function segModo() {
      return '<div class="seg' + (S.modo === 'troca' ? ' seg--perigo' : '') + '" role="group" aria-label="Modo">' +
        '<button type="button" data-a="modo-cruzar" aria-pressed="' + (S.modo === 'cruzar') + '">Cruzar</button>' +
        '<button type="button" data-a="modo-troca" aria-pressed="' + (S.modo === 'troca') + '">Troca</button></div>';
    }
    function segOrigem() {
      if (S.modo === 'troca') return '';
      return '<div class="seg" role="group" aria-label="De onde vem">' +
        '<button type="button" data-a="origem" data-id="aluguel" aria-pressed="' + (S.origem === 'aluguel') + '">Aluguel</button>' +
        '<button type="button" data-a="origem" data-id="minhas" aria-pressed="' + (S.origem === 'minhas') + '">Minhas</button></div>';
    }
    function placaMeu(cls) {
      var e = eu(); if (!e) return '';
      return '<button type="button" class="placa ' + cls + '" data-a="gav" data-id="meu" aria-label="Trocar o seu cavalo: ' + esc(e.nome) + '"><span>' + esc(e.nome) + ' ' + sexo(e.sexo) + ' <span class="troca-ic">⇄</span></span>' +
        '<small>Nv ' + e.nivel + (S.modo === 'troca' ? ' · sai na troca' : ' · cruzas ' + pontos(S.cruzas[e.id], maxCruzas(e))) + '</small></button>';
    }
    function placaParc(cls) {
      var P = par(), w = pal();
      if (!P) return '<button type="button" class="placa placa--vazia ' + cls + '" data-a="gav" data-id="parc"><span>＋ Escolher ' + w.s + '</span><small>toque aqui</small></button>';
      return '<button type="button" class="placa ' + cls + '" data-a="gav" data-id="parc" aria-label="Trocar ' + w.a + ' ' + w.s + ': ' + esc(P.p.nome) + '"><span><span class="troca-ic">⇄</span> ' + esc(P.p.nome) + ' ' + sexo(P.p.sexo) + '</span>' +
        '<small>' + (S.modo === 'troca' ? 'Nv ' + P.p.nivel + ' · sai na troca' : P.p.meu ? 'Nv ' + P.p.nivel + ' · cruzas ' + pontos(S.cruzas[P.p.id], maxCruzas(P.p)) : 'Nv ' + P.p.nivel + ' · aluguel ' + ic('moeda-ouro') + fmt(P.p.preco)) + '</small></button>';
    }
    function vulto() { var e = eu(); return e && e.sexo === 'f' ? 'w-lambari' : 'w-capim'; }
    function passosFaixa() {
      var P = par(), w = pal();
      return '<div class="passos" aria-label="Passos"><b class="ok"><i>✓</i>Seu cavalo</b><u></u>' +
        '<b class="' + (P ? 'ok' : 'agora') + '"><i>' + (P ? '✓' : '2') + '</i>' + (w.s === 'parceira' ? 'Parceira' : 'Parceiro') + '</b><u></u>' +
        '<b class="' + (P ? 'agora' : '') + '"><i>3</i>' + (S.modo === 'troca' ? 'Trocar' : 'Cruzar') + '</b></div>';
    }
    function previstoMiolo(P, curto) {
      var w = pal();
      if (!P) return '<div class="pv-linha"><span class="pv-sil">' + cav(vulto(), 1, 'sil') + '<b>?</b></span><span class="fraco">Escolha ' + w.a + ' ' + w.s + ': as chances de raridade, estrelas, elemento e skills do potro aparecem aqui, antes de pagar.</span></div>';
      var d = P.d, t = d.estTotal, els = d.elementos.map(elem).join(' ou ');
      var c = corcelTxt(d);
      return '<div class="pv-linha">' + (curto ? '' : '<span class="pv-sil">' + cav(vulto(), 1, 'sil') + '<b>?</b></span>') +
          '<div style="flex:1;min-width:0"><div class="rotulo">Raridade do potro</div>' + barraRar(d) + legenda(d) + '</div></div>' +
        '<div><div class="rotulo">Estrelas</div><div class="fichas">' + [1, 2, 3].map(function (g) { return '<span class="ficha">' + soEstrelas(g) + ' ' + t[g - 1] + '%</span>'; }).join('') + '</div></div>' +
        '<div class="fichas"><span class="ficha">' + els + '</span>' +
          '<span class="ficha">' + (d.skills.length ? 'pode herdar ' + d.skills.length + (d.skills.length === 1 ? ' skill' : ' skills') : 'sem skill para herdar') + '</span>' +
          (c ? '<span class="ficha">' + ic('ui-corcel') + ' ' + c + '</span>' : '') + '</div>';
    }
    function previstoCard(P) {
      return '<section class="tabua previsto' + (cfg.cartao === 'papel' ? ' papel' : '') + '" aria-label="Potro previsto"><div class="tabua-cab"><h2>Potro previsto</h2>' +
        (P ? '<button type="button" class="btn-p" data-a="gav" data-id="det">Detalhes ›</button>' : '') + '</div><div class="miolo">' + previstoMiolo(P) + '</div></section>';
    }
    function botaoPagar(P, bloq) {
      var troca = S.modo === 'troca', pode = !!P && !bloq.length;
      if (S.confirma && pode) return '<div class="confirma" role="group" aria-label="Confirmar a troca"><span><b>' + esc(P.eu.nome) + ' (Nv ' + P.eu.nivel + ')</b> e <b>' + esc(P.p.nome) + ' (Nv ' + P.p.nivel + ')</b> saem do estábulo para sempre e viram um potro de nível 1. Trocar?</span>' +
        '<div><button type="button" class="btn-p perigo" data-a="troca-sim">Sim, trocar</button><button type="button" class="btn-p" data-a="troca-nao">Cancelar</button></div></div>';
      var rot = troca ? 'Trocar os dois por um potro' : 'Cruzar';
      return '<button type="button" class="btn-g' + (troca ? ' perigo' : '') + '" data-a="' + (troca ? 'troca' : 'cruzar') + '"' + (pode ? '' : ' disabled') + '>' + rot + (P ? ' · ' + ic('moeda-ouro') + ' ' + fmt(P.preco) : '') + '</button>';
    }
    function motivo(P, bloq) {
      var w = pal();
      if (bloq.length) return '';
      if (!P) return '<p class="motivo">Falta escolher ' + w.a + ' ' + w.s + '.</p>';
      if (S.confirma) return '';
      if (S.modo === 'troca') return '<p class="motivo">Os dois pais saem; o potro fica com a vaga de um deles.</p>';
      var c = S.cruzas[P.eu.id];
      return '<p class="motivo">Gasta 1 cruza de ' + esc(P.eu.nome) + ' (fica com ' + (c - 1) + ')' + (P.p.meu ? ' e 1 de ' + esc(P.p.nome) : '') + ' · vaga ' + S.ocupadas + '/' + S.vagas + ' → ' + (S.ocupadas + 1) + '/' + S.vagas + '</p>';
    }
    function avisos(bloq) {
      return bloq.map(function (b) {
        return '<div class="aviso" role="alert"><span>' + esc(b.txt) + '</span>' + b.bts.map(function (x) { return '<button type="button" class="btn-p" data-a="' + x[1] + '"' + (x[2] ? ' data-t="' + esc(x[2]) + '"' : '') + '>' + esc(x[0]) + '</button>'; }).join('') + '</div>';
      }).join('');
    }
    function acaoBarra() {
      var P = par(), bloq = problemas(P);
      return '<div class="acao">' + avisos(bloq) + botaoPagar(P, bloq) + motivo(P, bloq) + '</div>';
    }
    function linha(c, o) {
      return '<div class="linha' + (o.on ? ' on' : '') + (o.dentro ? ' tem-aberta' : '') + '" role="button" tabindex="0" data-a="' + o.a + '" data-id="' + c.id + '" aria-pressed="' + !!o.on + '"' + (o.dis ? ' aria-disabled="true" disabled' : '') + '>' +
        '<span class="mini">' + cav(c.id, 1) + '</span>' +
        '<span class="linha-meio"><span class="linha-nome">' + esc(c.nome) + ' ' + sexo(c.sexo) + ' <small>Nv ' + c.nivel + '</small></span>' +
          '<span class="linha-meta">' + pil(c.raridade) + estrelas(c.estrelas) + ic('el-' + c.elemento, 16, EL[c.elemento]) + '</span></span>' +
        '<span class="linha-fim">' + o.fim + '</span>' + (o.dentro || '') + '</div>';
    }
    function linhaMeu(c, a) {
      var ok = podeSer(c);
      return linha(c, { a: a || 'meu', on: c.id === S.meu, dis: !ok, fim: (c.id === S.ativa ? '<span class="pilula" style="background:var(--ouro)">Ativa</span>' : '') + '<span>' + (S.modo === 'troca' ? '' : ok ? 'cruzas ' + pontos(S.cruzas[c.id], maxCruzas(c)) : 'sem cruzas') + '</span>' });
    }
    function linhaParc(c, comPrev, dentro) {
      var P = par(c.id), preco = P ? P.preco : 0;
      return linha(c, { a: 'parc', on: c.id === S.parc, dentro: dentro, fim: ouro(preco, S.ouro < preco) + (comPrev && P ? minibar(P.d) : (c.meu ? '<span>cruzas ' + pontos(S.cruzas[c.id], maxCruzas(c)) + '</span>' : '')) });
    }
    function listaParc(comPrev) {
      var l = parceiros().slice(), w = pal();
      if (S.ord === 'chance' && comPrev) l.sort(function (a, b) { var x = melhor(par(a.id).d), y = melhor(par(b.id).d); return (ORD.indexOf(y[0]) - ORD.indexOf(x[0])) || (y[1] - x[1]); });
      else l.sort(function (a, b) { return par(a.id).preco - par(b.id).preco; });
      if (!l.length) return '<p class="fraco" style="padding:8px">' + (S.origem === 'aluguel' ? 'Nenhum reprodutor de aluguel.' : 'Nenhum cavalo seu de sexo oposto ' + (S.modo === 'troca' ? 'no estábulo.' : 'com cruzas restantes.')) + '</p>';
      return l.map(function (c) { return linhaParc(c, comPrev); }).join('');
    }
    function detalhes(P) {
      var d = P.d, f = P.f, m = P.m, a = S.detAba, o = '';
      if (a === 'chances') {
        o += '<h4>Raridade</h4>' + d.rar.filter(function (r) { return r[1] > 0; }).map(function (r) { return '<div class="rar-l"><span>' + RAR[r[0]] + '</span><div class="barra-rar"><i class="' + r[0] + '" style="width:' + r[1] + '%"></i></div><span>' + pct(r[1]) + '</span></div>'; }).join('') +
          '<p>Mítico não nasce de cruzamento (só por despertar).</p>' +
          '<h4>Estrelas</h4><p>Se a raridade ficar igual à dos pais: ' + soEstrelas(1) + ' ' + d.est[0] + '% · ' + soEstrelas(2) + ' ' + d.est[1] + '% · ' + soEstrelas(3) + ' ' + d.est[2] + '%. Se o potro subir de raridade, nasce com ' + soEstrelas(1) + '; se descer, com ' + soEstrelas(3) + '. As estrelas multiplicam os pontos livres do treino.</p>' +
          '<h4>O que move as chances</h4><p><b>Nível dos pais: ' + d.nivelEf + '% do máximo.</b> Chega a 100% com os dois no nível 30; a égua pesa mais (60%).</p>' +
          '<p><b>Sorte dos pais: ' + (d.sortePP > 0 ? '+' + String(d.sortePP).replace('.', ',') + ' ponto' + (d.sortePP >= 2 ? 's' : '') : 'sem efeito') + '</b> para subir de raridade e de estrela (o máximo é +5). Já está nos números.</p>';
      } else if (a === 'heranca') {
        o += '<h4>Elemento</h4><p>' + (d.elementos.length === 1 ? elem(d.elementos[0]) + ' (os dois pais são do mesmo elemento).' : d.elementos.map(elem).join(' ou ') + ', meio a meio.') + ' A skill do elemento vem sempre junto.</p>' +
          '<h4>Skills dos pais</h4>' + (d.skills.length ? '<div class="fichas">' + d.skills.map(function (s) { return '<span class="ficha">' + esc(s) + '</span>'; }).join('') + '</div><p>Cada uma tem ' + d.herdaSkill + '% de chance de passar, até as vagas da raridade do potro. A herdada nasce um rank abaixo.</p>' : '<p>Os pais não têm skill que o potro possa herdar.</p>') +
          (corcelTxt(d) ? '<p>' + ic('ui-corcel') + ' <b>Corcel:</b> ' + corcelTxt(d) + '.</p>' : '') +
          '<h4>Genética (os status)</h4><p>Metade herdada: cada status tem ' + d.herdaGen + '% de chance de vir de um dos pais; senão, nasce sorteado de 0 a 31. O potro nasce no nível 1.</p>';
      } else {
        o += '<h4>Os pais</h4><table><tr><th></th><th>' + esc(f.nome) + ' ' + sexo('f') + '</th><th>' + esc(m.nome) + ' ' + sexo('m') + '</th></tr>' +
          '<tr><th>Pelagem</th><td>' + esc(f.pelagem) + '</td><td>' + esc(m.pelagem) + '</td></tr>' +
          '<tr><th>Porte</th><td>' + esc(f.porte) + '</td><td>' + esc(m.porte) + '</td></tr>' +
          '<tr><th>Marcas</th><td>' + esc(f.marcas) + '</td><td>' + esc(m.marcas) + '</td></tr></table>' +
          '<h4>O potro</h4><p><b>Porte:</b> ' + d.portes.join(' ou ') + ' (' + d.mutPorte + '% de chance de mutação). <b>Pelagem:</b> sai dos genes dos dois pais. <b>Marcas:</b> cada uma vem de um dos pais (10% de mutação). Aparência não muda status nem corrida.</p>';
      }
      return '<div class="abas-d" role="group" aria-label="Detalhes">' + [['chances', 'Chances'], ['heranca', 'Herança'], ['aparencia', 'Aparência']].map(function (x) { return '<button type="button" data-a="det-aba" data-id="' + x[0] + '" aria-pressed="' + (a === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="rol det" data-rk="det">' + o + '</div>';
    }
    function gaveta(tipo, comPrev) {
      var e = eu(), w = pal(), P = par(), tit, corpo;
      if (tipo === 'det' && !P) tipo = 'parc';
      if (tipo === 'meu') { tit = 'Qual cavalo seu?'; corpo = '<div class="rol" data-rk="meu">' + meus().map(function (c) { return linhaMeu(c); }).join('') + '</div>'; }
      else if (tipo === 'det') { tit = 'Detalhes do potro previsto'; corpo = detalhes(P); }
      else { tit = e ? 'Escolha ' + w.a + ' ' + w.s + ' de ' + e.nome : 'Parceiros'; corpo = '<div class="filtro">' + segOrigem() + (comPrev ? '<button type="button" class="btn-p ord" data-a="ord">Ordem: ' + (S.ord === 'preco' ? 'preço' : 'chance') + ' ⇅</button>' : '') + '</div><div class="rol" data-rk="parc">' + listaParc(comPrev) + '</div>'; }
      return (pc ? '' : '<div class="fundo-gav" data-a="fecha"></div>') + '<div class="gaveta" role="dialog" aria-label="' + esc(tit) + '"><div class="gaveta-cab"><h3>' + esc(tit) + '</h3>' +
        (pc && tipo !== 'parc' ? '<button type="button" class="btn-p" data-a="gav" data-id="parc">‹ ' + w.pl + '</button>' : '') +
        '<button type="button" class="btn-x" data-a="fecha" aria-label="Fechar">✕</button></div>' + corpo + '</div>';
    }

    /* ----- o nascimento (igual nas três; só muda o tamanho do palco) ----- */
    function palcoNasc(sFrente, sFundo, semVoltar) {
      var N = S.potro, p = T[N.id];
      return '<div class="palco" data-a="pular">' + (semVoltar ? '' : voltar()) +
        (N.troca ? '' : cav(N.eu, sFundo, 'cav-e') + cav(N.outro, sFundo, 'cav-d esp')) +
        '<span class="brilho"></span><span class="anel"></span>' + cav(p.id, sFrente, 'cav-p potro-novo') +
        '<div class="nasceu-faixa">Nasceu ' + esc(p.nome) + '!</div></div>';
    }
    function cardNasc() {
      var N = S.potro, p = T[N.id], d = N.d, f = T[N.f], m = T[N.m];
      var chance = 0; d.rar.forEach(function (r) { if (r[0] === p.raridade) chance = r[1]; });
      var sk = p.skills.map(function (s) { var df = f.skills.indexOf(s) >= 0, dm = m.skills.indexOf(s) >= 0; return '<span class="ficha">' + esc(s) + ' · ' + (df && dm ? 'dos dois pais' : df ? 'da mãe' : dm ? 'do pai' : 'nova') + '</span>'; }).join('');
      return '<section class="tabua previsto' + (cfg.cartao === 'papel' ? ' papel' : '') + '"><div class="tabua-cab"><h2>' + esc(p.nome) + ' ' + sexo(p.sexo) + '</h2>' + pil(p.raridade) + estrelas(p.estrelas) + '</div>' +
        '<div class="miolo depois"><div><div class="rotulo">Onde caiu nas chances</div>' + barraRar(d, p.raridade) + '<div class="legenda" style="margin-top:12px"><span class="' + p.raridade + '">' + RAR[p.raridade] + ' · tinha ' + pct(chance) + ' de chance</span></div></div>' +
        '<div class="fichas"><span class="ficha">' + elem(p.elemento) + '</span><span class="ficha">Nv 1</span><span class="ficha">cruzas ' + pontos(p.cruzas, maxCruzas(p)) + '</span><span class="ficha">Porte ' + esc(p.porte) + '</span></div>' +
        '<div><div class="rotulo">Skills</div><div class="fichas"><span class="ficha">' + esc(p.skillTipo) + ' · do elemento</span>' + sk + '</div></div>' +
        '<div class="fraco">' + esc(p.pelagem) + ' · marcas: ' + esc(p.marcas) + '<br>' + (N.troca ? '<b>' + esc(f.nome) + ' e ' + esc(m.nome) + ' deixaram o estábulo.</b>' : 'Pais: ' + [T[N.eu], T[N.outro]].map(function (x) { return '<b>' + esc(x.nome) + '</b> (' + (x.meu ? (S.cruzas[x.id] > 0 ? 'resta ' + S.cruzas[x.id] + ' cruza' : 'sem cruzas agora') : 'aluguel') + ')'; }).join(' e ') + '.') + '</div></div></section>';
    }
    function acaoNasc() {
      var p = T[S.potro.id], ativa = S.ativa === p.id;
      return '<div class="acao depois"><div class="nasc-botoes">' +
        '<button type="button" class="btn-g" data-a="falso" data-t="Abriria a ficha de ' + esc(p.nome) + '.">Ver a ficha de ' + esc(p.nome) + '</button>' +
        '<button type="button" class="btn-g sec" data-a="ativar"' + (ativa || S.pareo ? ' disabled' : '') + '>' + (ativa ? 'É a ativa ✓' : 'Tornar ativa') + '</button>' +
        '<button type="button" class="btn-g sec" data-a="denovo">Cruzar de novo</button></div></div>';
    }

    /* ----- Proposta A: o piquete do casal ----- */
    function telaA() {
      var s = pc ? 3 : 2;
      if (S.fase === 'nasceu') {
        var e1 = palcoNasc(s, pc ? 2 : 1), cx = '<div class="cx-a">' + cardNasc() + '</div>';
        return casca(pc ? '<div class="col-e">' + e1 + acaoNasc() + '</div><div class="col-d">' + cx + '</div>' : e1 + cx + acaoNasc(), 'pa nasc' + (S.revelado ? ' pulou' : ''));
      }
      var P = par();
      var palco = '<div class="palco">' + voltar() + segModo() + cav(S.meu || 'm1', s, 'cav-e', ' data-a="gav" data-id="meu"') + (P ? cav(P.p.id, s, 'cav-d esp', ' data-a="gav" data-id="parc"') : cav(vulto(), s, 'cav-d esp sil', ' data-a="gav" data-id="parc"')) +
        placaMeu('placa-e') + placaParc('placa-d') + (S.modo === 'troca' ? '<div class="fita">Na Troca os dois pais saem do estábulo</div>' : '') + '</div>';
      var resto = passosFaixa() + '<div class="cx-a">' + previstoCard(P) + '</div>' + acaoBarra();
      if (pc) return casca('<div class="col-e">' + palco + resto + '</div><div class="col-d">' + gaveta(S.gav || 'parc', true) + '</div>', 'pa');
      return casca(palco + resto + (S.gav ? gaveta(S.gav, true) : ''), 'pa');
    }

    /* ----- Proposta B: três passos ----- */
    function trilho() {
      var P = par(), w = pal(), n = S.fase === 'nasceu' ? 4 : S.passo;
      function b(i, rot) { return '<button type="button" data-a="passo" data-id="' + i + '" class="' + (n === i ? 'agora' : n > i ? 'ok' : '') + '"' + (i > n || n === 4 ? ' disabled' : '') + '><i>' + (n > i ? '✓' : i) + '</i>' + rot + '</button>'; }
      return '<div class="trilho">' + b(1, 'Seu cavalo') + '<u></u>' + b(2, w.s === 'parceira' ? 'Parceira' : 'Parceiro') + '<u></u>' + b(3, 'Potro') + '</div>';
    }
    function passo1() {
      return '<div class="passo' + (pc && S.passo !== 1 ? ' apagado' : '') + '"><h3>1. O que você quer fazer?</h3><div class="opcoes">' +
        '<button type="button" data-a="modo-cruzar" aria-pressed="' + (S.modo === 'cruzar') + '"><b>Cruzar</b>Nasce um potro. Os pais ficam.</button>' +
        '<button type="button" class="perigo" data-a="modo-troca" aria-pressed="' + (S.modo === 'troca') + '"><b>Troca</b>Dois seus viram um potro. Os pais saem.</button></div>' +
        '<h3>Qual cavalo seu?</h3><div class="rol" data-rk="p1">' + meus().map(function (c) { return linhaMeu(c, 'meu-b'); }).join('') + '</div></div>';
    }
    function passo2() {
      var e = eu(), w = pal();
      return '<div class="passo' + (pc && S.passo !== 2 ? ' apagado' : '') + '"><h3>2. ' + (e ? 'Escolha ' + w.a + ' ' + w.s + ' de ' + esc(e.nome) : 'Parceiro') + '</h3><div class="sub-seg">' + segOrigem() + '</div><div class="rol" data-rk="p2">' + listaParc(false) + '</div></div>';
    }
    function passo3() {
      var P = par();
      return '<div class="passo' + (pc && S.passo !== 3 ? ' apagado' : '') + '"><h3>3. Potro previsto<small>Confira antes de pagar.</small></h3><div class="rol" data-rk="p3" style="display:block"><div class="miolo" style="display:grid;gap:8px;background:none;padding:2px">' + previstoMiolo(P, true) + '</div>' +
        (P ? '<button type="button" class="btn-p" data-a="mais" style="margin:8px 0">' + (S.mais ? 'Menos detalhes ▴' : 'Mais detalhes ▾') + '</button>' + (S.mais ? detalhes(P) : '') : '') + '</div></div>';
    }
    function acaoB() {
      var P = par(), bloq = problemas(S.passo === 3 ? P : null), w = pal(), av = avisos(bloq), volta = S.passo > 1 ? '<button type="button" class="btn-g sec" data-a="passo" data-id="' + (S.passo - 1) + '">‹</button>' : '<span></span>';
      if (S.passo === 3 || pc) return '<div class="acao">' + av + (pc ? '<span></span>' : volta) + botaoPagar(P, problemas(P)) + motivo(P, problemas(P)) + '</div>';
      var pode = !bloq.length && (S.passo === 1 ? !!eu() : !!P);
      return '<div class="acao">' + av + volta + '<button type="button" class="btn-g ouro" data-a="passo" data-id="' + (S.passo + 1) + '"' + (pode ? '' : ' disabled') + '>Continuar ›</button>' +
        (pode || bloq.length ? '' : '<p class="motivo">Falta escolher ' + w.a + ' ' + w.s + '.</p>') + '</div>';
    }
    function telaB() {
      var s = pc ? 2 : 1;
      if (S.fase === 'nasceu') {
        var e1 = voltarSolto() + trilho() + palcoNasc(pc ? 3 : 2, pc ? 2 : 1, true), cx = '<div class="cx-a">' + cardNasc() + '</div>';
        return casca(pc ? '<div class="col-e">' + e1 + acaoNasc() + '</div><div class="col-d">' + cx + '</div>' : e1 + cx + acaoNasc(), 'pa nasc com-trilho' + (S.revelado ? ' pulou' : ''));
      }
      var P = par();
      var palco = '<div class="palco">' + (S.meu ? cav(S.meu, s, 'cav-e') : '') + (P ? cav(P.p.id, s, 'cav-d esp') : cav(vulto(), s, 'cav-d esp sil')) + (S.modo === 'troca' ? '<div class="fita" style="top:6px">Troca: os dois pais saem</div>' : '') + '</div>';
      if (pc) return casca('<div class="col-e">' + voltarSolto() + trilho() + palco + '<div class="tres">' + passo1() + passo2() + '</div></div><div class="col-d">' + passo3() + acaoB() + '</div>', 'pb');
      return casca(voltarSolto() + trilho() + palco + [passo1, passo2, passo3][S.passo - 1]() + acaoB(), 'pb');
    }
    function voltarSolto() { return voltar(); }

    /* ----- Proposta C: a lista que já prevê ----- */
    function seusFaixa() {
      return '<div class="seus"><span>Seu cavalo</span>' + meus().map(function (c) {
        var ok = podeSer(c);
        return '<button type="button" data-a="meu" data-id="' + c.id + '" aria-pressed="' + (c.id === S.meu) + '"' + (ok ? '' : ' disabled') + '>' + esc(c.nome) + '<small>' + sexo(c.sexo) + ' Nv ' + c.nivel + ' ' + (S.modo === 'troca' ? '' : pontos(S.cruzas[c.id], maxCruzas(c))) + '</small></button>';
      }).join('') + '</div>';
    }
    function filtroC() {
      var o = S.modo === 'troca' ? 'troca' : S.origem;
      return '<div class="filtro"><div class="seg' + (o === 'troca' ? ' seg--perigo' : '') + '" role="group" aria-label="Parceiros">' + [['aluguel', 'Aluguel'], ['minhas', 'Minhas'], ['troca', 'Troca']].map(function (x) { return '<button type="button" data-a="filtro" data-id="' + x[0] + '" aria-pressed="' + (o === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<button type="button" class="btn-p ord" data-a="ord">Ordem: ' + (S.ord === 'preco' ? 'preço' : 'chance') + ' ⇅</button></div>';
    }
    function telaC() {
      var s = pc ? 2 : 1;
      if (S.fase === 'nasceu') {
        var e1 = palcoNasc(pc ? 3 : 2, pc ? 2 : 1), cx = '<div class="cx-a">' + cardNasc() + '</div>';
        return casca(pc ? '<div class="col-e">' + e1 + acaoNasc() + '</div><div class="col-d">' + cx + '</div>' : e1 + cx + acaoNasc(), 'pa nasc' + (S.revelado ? ' pulou' : ''));
      }
      var P = par(), bloq = problemas(P), bloqGeral = problemas(null);
      var palco = '<div class="palco">' + voltar() + (S.meu ? cav(S.meu, s, 'cav-e') : '') + (P ? cav(P.p.id, s, 'cav-d esp') : cav(vulto(), s, 'cav-d esp sil')) + (S.modo === 'troca' ? '<div class="fita" style="top:6px;left:auto;right:6px;transform:none">Troca: os dois pais saem</div>' : '') + '</div>';
      var l = parceiros().slice();
      if (S.ord === 'chance') l.sort(function (a, b) { var x = melhor(par(a.id).d), y = melhor(par(b.id).d); return (ORD.indexOf(y[0]) - ORD.indexOf(x[0])) || (y[1] - x[1]); });
      else l.sort(function (a, b) { return par(a.id).preco - par(b.id).preco; });
      var linhas = l.length ? l.map(function (c) {
        var dentro = !pc && c.id === S.parc ? '<div class="aberta"><div class="miolo" style="display:grid;gap:8px">' + previstoMiolo(P, true) + '</div>' +
          '<button type="button" class="btn-p" data-a="gav" data-id="det" style="justify-self:start">Detalhes ›</button>' + avisos(bloq.filter(function (b) { return bloqGeral.every(function (g) { return g.txt !== b.txt; }); })) + botaoPagar(P, bloq) + motivo(P, bloq) + '</div>' : '';
        return linhaParc(c, true, dentro);
      }).join('') : '<p class="fraco" style="padding:8px">Nenhum cavalo seu de sexo oposto ' + (S.modo === 'troca' ? 'no estábulo.' : 'com cruzas restantes.') + '</p>';
      var lista = seusFaixa() + filtroC() + (pc ? '' : avisos(bloqGeral)) + '<div class="rol" data-rk="c">' + linhas + '</div>';
      if (pc) return casca('<div class="col-e">' + palco + '<div class="cx-a">' + previstoCard(P) + '</div>' + acaoBarra() + '</div><div class="col-d">' + (S.gav === 'det' && P ? gaveta('det') : lista) + '</div>', 'pc3');
      return casca(palco + lista + (S.gav === 'det' && P ? gaveta('det') : ''), 'pc3');
    }

    /* ----- Hoje: as capturas do jogo de hoje ----- */
    function telaHoje() {
      var ops = [['1-sem-parceiro', 'Sem parceiro'], ['2-par-escolhido', 'Par escolhido'], ['4-estabulo-cheio', 'Estábulo cheio'], ['5-troca', 'Troca'], ['3-nasceu', 'Nasceu']];
      return casca('<div class="hoje-escolha">' + ops.map(function (o) { return '<button type="button" data-a="hoje" data-id="' + o[0] + '" aria-pressed="' + (S.hoje === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<img src="capturas/atual-' + S.hoje + '-' + (pc ? 'pc' : 'cel') + '.png" alt="Captura do Haras de hoje: ' + S.hoje + '. Role para ver a página inteira.">', 'hoje').replace('<div class="g-tela hoje">', '<div class="g-tela hoje" data-rk="hoje" tabindex="0">');
    }

    function desenha() {
      var rol = {}; raiz.querySelectorAll('[data-rk]').forEach(function (e) { rol[e.getAttribute('data-rk')] = e.scrollTop; });
      normaliza();
      raiz.innerHTML = prop === 'a' ? telaA() : prop === 'b' ? telaB() : prop === 'c' ? telaC() : telaHoje();
      raiz.querySelectorAll('[data-rk]').forEach(function (e) { var k = e.getAttribute('data-rk'); if (rol[k]) e.scrollTop = rol[k]; });
      pinta();
    }
    function nasce(troca) {
      var P = par(); if (!P || problemas(P).length) return;
      S.ouro -= P.preco;
      var p = P.d.potro; T[p.id] = Object.assign({ meu: true, potro: true }, p);
      if (troca) { S.fora.push(P.eu.id, P.p.id); S.ocupadas -= 1; if (S.fora.indexOf(S.ativa) >= 0) S.ativa = p.id; }
      else { S.cruzas[P.eu.id] -= 1; if (P.p.meu) S.cruzas[P.p.id] -= 1; S.ocupadas += 1; }
      S.potro = { id: p.id, f: P.f.id, m: P.m.id, eu: P.eu.id, outro: P.p.id, d: P.d, troca: !!troca };
      S.fase = 'nasceu'; S.gav = null; S.confirma = false; S.revelado = PARADO;
      var esta = S.potro; setTimeout(function () { if (S.potro === esta && !S.revelado) { S.revelado = true; desenha(); } }, 1900);
    }
    function age(a, id, alvo) {
      S.toast = null;
      switch (a) {
        case 'falso': S.toast = 'Na prévia este botão não sai da tela. ' + (alvo.getAttribute('data-t') || ''); break;
        case 'zera': zera(); break;
        case 'modo-cruzar': S.modo = 'cruzar'; S.origem = 'aluguel'; S.parc = null; S.confirma = false; break;
        case 'modo-troca': S.modo = 'troca'; S.parc = null; S.confirma = false; if (prop === 'a' && !pc) S.gav = null; break;
        case 'filtro': if (id === 'troca') { S.modo = 'troca'; } else { S.modo = 'cruzar'; S.origem = id; } S.parc = null; S.confirma = false; break;
        case 'origem': S.origem = id; S.parc = null; break;
        case 'ord': S.ord = S.ord === 'preco' ? 'chance' : 'preco'; break;
        case 'gav': S.gav = id; break;
        case 'fecha': S.gav = null; break;
        case 'det-aba': S.detAba = id; break;
        case 'mais': S.mais = !S.mais; break;
        case 'meu': S.meu = id; S.parc = null; S.confirma = false; if (!pc) S.gav = null; else S.gav = 'parc'; break;
        case 'meu-b': S.meu = id; S.parc = null; S.confirma = false; break;
        case 'parc': S.parc = (prop === 'c' && !pc && S.parc === id) ? null : id; S.aberto = S.parc; S.confirma = false; if (prop === 'a' && !pc) S.gav = null; if (prop === 'b' && pc) S.passo = 3; break;
        case 'passo': S.passo = Number(id); if (S.passo < 3) S.confirma = false; break;
        case 'cruzar': nasce(false); break;
        case 'troca': S.confirma = true; break;
        case 'troca-nao': S.confirma = false; break;
        case 'troca-sim': nasce(true); break;
        case 'pular': S.revelado = true; break;
        case 'ativar': S.ativa = S.potro.id; break;
        case 'denovo': S.fase = 'escolha'; S.potro = null; S.parc = null; S.passo = 1; S.aberto = null; S.revelado = false; S.modo = 'cruzar'; S.origem = 'aluguel'; break;
        case 'hoje': S.hoje = id; break;
      }
      if (prop === 'b' && pc && S.fase === 'escolha') S.passo = !S.meu ? 1 : S.parc ? 3 : (a === 'meu-b' || a === 'origem' ? 2 : S.passo === 3 ? 2 : S.passo);
      desenha();
      // a linha escolhida fica à vista dentro da lista (a proposta C abre a previsão dentro da linha)
      if (a === 'parc' || a === 'ord' || a === 'filtro') { var on = raiz.querySelector('.rol .linha.on'); if (on) { var rl = on.closest('.rol'); if (on.offsetTop - rl.offsetTop < rl.scrollTop || on.offsetTop - rl.offsetTop + Math.min(on.offsetHeight, rl.clientHeight) > rl.scrollTop + rl.clientHeight) rl.scrollTop = on.offsetTop - rl.offsetTop - 6; } }
    }
    raiz.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-a]'); if (!t || !raiz.contains(t) || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
      age(t.getAttribute('data-a'), t.getAttribute('data-id'), t);
    });
    raiz.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && S.gav && !pc) { S.gav = null; desenha(); return; }
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.getAttribute && ev.target.getAttribute('role') === 'button') { ev.preventDefault(); ev.target.click(); }
    });
    desenha();
    return { desenha: desenha };
  }

  /* ---------- o idle dos cavalos: uma folha de quadros por cavalo, 6 quadros por segundo ---------- */
  var tique = 0;
  function pinta() {
    document.querySelectorAll('.cav').forEach(function (e) {
      var id = e.getAttribute('data-cav'), s = Number(e.getAttribute('data-s')), c = H.cavalos[id]; if (!c) return;
      var fase = 0; for (var i = 0; i < id.length; i++) fase += id.charCodeAt(i) * 7;
      var q = PARADO || e.classList.contains('sil') ? c.seq[0] : c.seq[(tique + fase) % c.seq.length];
      e.style.backgroundPositionX = -(q * FW * s) + 'px';
    });
  }
  setInterval(function () { tique++; pinta(); }, 1000 / 6);

  /* ---------- a página: escolher o que ver ---------- */
  var NOTAS = {
    hoje: ['Hoje', 'O Haras como está no jogo (capturas de 21/12). Role dentro do aparelho: com o par escolhido a página tem 3,3 alturas de tela no celular e 3,6 no PC, a previsão é texto corrido e o botão Cruzar fica atrás da barra de abas.', []],
    a: ['A · Piquete do casal (recomendada)', 'Uma tela só, sem rolagem: os dois pais ficam frente a frente no pasto, o potro previsto logo abaixo e o preço dentro do botão. Escolher e ver detalhes acontece em gaveta.',
      ['A favor: responde aos quatro pedidos (fundo de pasto, informação por menu, cavalo vivo, o que fazer e o que vai sair).', 'Contra: a gaveta é uma peça nova no jogo; em tela baixa o palco aperta.', 'Custo médio. Risco: foco e teclado na gaveta.']],
    b: ['B · Três passos', 'Um assistente: 1 seu cavalo, 2 parceiro, 3 potro previsto e pagar. Uma pergunta por tela, com a trilha no topo.',
      ['A favor: a mais clara para a primeira vez; cada tela cabe sem rolar.', 'Contra: a previsão só aparece no fim e comparar parceiros obriga a ir e voltar; cansa quem cruza muito.', 'Custo médio para grande (estado de passo, três telas).']],
    c: ['C · A lista que já prevê', 'A lista de parceiros é a tela, e cada linha já mostra o que aquele parceiro daria e quanto custa. Tocar abre a previsão e o botão ali mesmo.',
      ['A favor: a melhor para decidir onde gastar o Ouro; menos toques; dá para ordenar por chance.', 'Contra: continua parecendo lista, com mais número à vista; o casal perde espaço no celular.', 'Custo médio. Risco: linha densa em 360 px.']]
  };
  var V = { prop: 'a', ap: 'cel', sit: 'normal', cartao: 'madeira' };
  function leHash() {
    var h = (location.hash || '').replace('#', ''), m = /^(hoje|a|b|c|lado)(-pc)?$/.exec(h);
    if (m) { V.prop = m[1]; V.ap = m[2] ? 'pc' : 'cel'; }
  }
  function monta() {
    document.querySelectorAll('[data-ch]').forEach(function (b) { b.setAttribute('aria-pressed', String(V[b.getAttribute('data-ch')] === b.getAttribute('data-v'))); });
    var pal = document.getElementById('palanque'), nota = document.getElementById('nota'), lista = V.prop === 'lado' ? ['hoje', 'a', 'b', 'c'] : [V.prop], pc = V.ap === 'pc';
    pal.innerHTML = lista.map(function (p) { return '<div class="coluna">' + (lista.length > 1 ? '<h2>' + NOTAS[p][0] + '</h2>' : '') + '<div class="caixa-escala"><div class="escala" id="inst-' + p + '"></div></div></div>'; }).join('');
    lista.forEach(function (p) { Haras(document.getElementById('inst-' + p), { prop: p, pc: pc, sit: V.sit, cartao: V.cartao }); });
    nota.className = lista.length > 1 ? 'notas-lado' : '';
    nota.innerHTML = lista.map(function (p) { var n = NOTAS[p]; return '<div class="nota-prop"><h3>' + n[0] + '</h3><p>' + n[1] + '</p>' + (n[2].length ? '<ul>' + n[2].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '</div>'; }).join('');
    escala();
  }
  function escala() {
    var pc = V.ap === 'pc', larg = document.getElementById('palanque').clientWidth;
    document.querySelectorAll('.caixa-escala').forEach(function (cx) {
      var e = cx.firstChild, n = document.querySelectorAll('.caixa-escala').length, k = pc ? Math.min(1, larg / 1280) : 1;
      // lado a lado em tela larga: os quatro celulares encolhem para caber sem rolagem lateral
      if (!pc && n > 1) { k = Math.min(1, (larg - 20 * (n - 1) - 4) / (360 * n)); if (k < 0.62) k = 1; }
      e.style.transform = k < 1 ? 'scale(' + k + ')' : '';
      cx.style.width = pc ? Math.round(1280 * k) + 'px' : k < 1 ? Math.round(360 * k) + 'px' : ''; cx.style.height = pc ? Math.round(800 * k) + 'px' : k < 1 ? Math.round(780 * k) + 'px' : '';
    });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ch]'); if (!b) return;
    V[b.getAttribute('data-ch')] = b.getAttribute('data-v');
    try { history.replaceState(null, '', '#' + V.prop + (V.ap === 'pc' ? '-pc' : '')); } catch (e) { /* sem histórico no quadro */ }
    monta();
  });
  window.addEventListener('hashchange', function () { leHash(); monta(); });
  window.addEventListener('resize', escala);
  leHash(); monta();
}());
