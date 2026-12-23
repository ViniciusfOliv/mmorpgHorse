/* Prévia da ficha do cavalo (2026-12-21): a tela de MENTIRA das três propostas. Não é o jogo: os números são fixos, nada é
   gravado e nenhuma regra roda aqui. O que é de verdade: o CSS do jogo, os ícones, o pasto do Estábulo e os quadros do
   cavalo parado e pastando (pecas/, tirados do jogo pelo exportar-pecas.mjs).
   A proposta vem no endereço: tela.html#a (pasto com gaveta), #b (pasto com painel fixo), #c (ficha dentro do Estábulo);
   com a seção já aberta: #a-pontos, #c-pecas... */
(function () {
  'use strict';
  var P = window.PECAS, ARTE = P.arte, raiz = document.getElementById('tela');
  var PC = false, PX = 1.5, Z = 2;
  function medidas() {
    PC = window.innerWidth >= 900;
    PX = parseFloat(PC ? P.px.pc : P.px.cel) || 1.5;
    Z = PC ? PX * 1.5 : PX * 4 / 3;   // pixels de CSS por pixel do molde, na escala do cavalo da frente do pasto
    document.documentElement.style.setProperty('--px', PX + 'px');
    document.documentElement.classList.add('app-com-abas');
  }

  /* ---------- peças do jogo ---------- */
  function peca(html) { var d = document.createElement('div'); d.innerHTML = html; return d; }
  var dCartao = peca(P.dom.estbCartao), dAcoes = peca(P.dom.estbAcoes), dStatus = peca(P.dom.corpo.status), dSkills = peca(P.dom.corpo.skills),
    dEquip = peca(P.dom.corpo.equip), dTopo = peca(P.dom.topo);
  function src(d, sel) { var e = d.querySelector(sel); return e ? e.getAttribute('src') : ''; }
  function img(s, cls) { return '<img class="icone ' + (cls || '') + '" src="' + s + '" alt="">'; }
  var ST = ['vel', 'acel', 'man', 'forca', 'est', 'garra', 'sorte'];
  var ST_NOME = { vel: 'Velocidade', acel: 'Aceleração', man: 'Manobra', forca: 'Força', est: 'Estamina', garra: 'Garra', sorte: 'Sorte' };
  var IC = { moeda: src(dTopo, '.icone--moeda-ouro'), macho: src(dCartao, '.icone--ui-macho'), skTipo: src(dSkills, '.icone--sk-tipo-fogo'), skArranque: src(dSkills, '.icone--sk-arranque'),
    treinar: src(dAcoes, '[data-acao="estb-treinar"] img'), cruzar: src(dAcoes, '[data-acao="estb-cruzar"] img'), pecas: src(dAcoes, '[data-acao="estb-equipar"] img') };
  ST.forEach(function (k) { IC[k] = src(dCartao, '[data-stat="' + k + '"] img') || src(dStatus, '[data-status="' + k + '"] img'); });
  var SLOTS = [['ferraduras', 'Ferraduras'], ['sela', 'Sela'], ['estribos', 'Estribos'], ['testeira', 'Testeira'], ['armadura', 'Armadura']];
  SLOTS.forEach(function (s) { IC['slot-' + s[0]] = src(dEquip, '[data-id="' + s[0] + '"] img'); });
  var ESTRELAS = (dCartao.querySelector('.estrelas') || {}).outerHTML || '', EL_FOGO = (dCartao.querySelector('.estb-el') || {}).outerHTML || '';
  var SETA = '<svg viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges"><path d="M2 0h1v1h-1zM2 1h2v1h-2zM3 2h2v1h-2zM4 3h2v1h-2zM3 4h2v1h-2zM2 5h2v1h-2zM2 6h1v1h-1z"></path></svg>';

  /* ---------- os dois cavalos de mentira ---------- */
  var CAV = {
    m1: { uid: 'm1', nome: 'Brasa', n: 1, sexo: 'm', nv: 14, xp: 0, xpTxt: '0 / 400 XP', el: 'Fogo', rar: 'Comum', poder: 648, liga: 'Liga Bronze', livres: 35, total: 35, ativa: true,
      st: { vel: 52, acel: 52, man: 47, forca: 46, est: 46, garra: 47, sorte: 46 }, gen: { vel: 'S', acel: 'S', man: 'B', forca: 'B', est: 'B', garra: 'B', sorte: 'B' },
      pelagem: 'Alazão claro de crina de fogo', porte: 'Padrão', marcas: 'estrela, calçado baixo traseiro', cruzas: 2, corcel: true, pais: null,
      pecas: { ferraduras: ['Ferradura Leve', 'Comum · +0', '+0,75 VEL'], sela: ['Sela de Couro Cru', 'Comum · +0', '+0,75 EST'] } },
    m2: { uid: 'm2', nome: 'Maré', n: 2, sexo: 'f', nv: 6, xp: 40, xpTxt: '96 / 240 XP', el: 'Água', rar: 'Comum', poder: 571, liga: 'Liga Bronze', livres: 11, total: 11, ativa: false,
      st: { vel: 44, acel: 43, man: 45, forca: 41, est: 46, garra: 42, sorte: 40 }, gen: { vel: 'B', acel: 'B', man: 'A', forca: 'C', est: 'A', garra: 'B', sorte: 'C' },
      pelagem: 'Tordilho de crina de ondas', porte: 'Esguio', marcas: 'filete', cruzas: 3, corcel: false, pais: [['Brasa', '#1', 'no estábulo'], ['Serena', '', 'fora do estábulo']],
      pecas: {} }
  };
  var ORDEM = ['m1', 'm2'];
  var S = { prop: 'a', sec: null, cav: 'm1', passo: 1, rasc: {}, conf: false, slot: 'ferraduras', renomear: false, liberar: false, ajuda: false };
  function c() { return CAV[S.cav]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }

  /* ---------- a conta de mentira dos pontos (só para a tela reagir) ---------- */
  function custoDe(n) { var t = 0; for (var i = 0; i < n; i++) t += 1 + Math.floor(i / 10); return t; }
  function gasto() { var t = 0; ST.forEach(function (k) { t += custoDe(S.rasc[k] || 0); }); return t; }
  function somaRasc() { var t = 0; ST.forEach(function (k) { t += S.rasc[k] || 0; }); return t; }
  function cabe(k, n) { var r = S.rasc[k] || 0; return k !== 'sorte' && c().st[k] + r + n <= 150 && custoDe(r + n) - custoDe(r) <= c().livres - gasto(); }
  function poderNovo() { return c().poder + Math.round(2.6 * somaRasc()); }

  /* ---------- a cena ---------- */
  // o pasto de alt pixels de arte de altura; dois: também o 2º cavalo, mais ao fundo, virado para o da frente
  function palco(alt, o) {
    o = o || {};
    var W = PC ? 400 : 280, chave = W + 'x' + alt, m0 = ARTE.pastos[chave], h = alt * PX;
    var m = { cx: m0.cx - (o.dois ? (PC ? 64 : 46) : 0), base: m0.base };   // com dois cavalos, o da frente vai para a esquerda
    var cav = ARTE.cavalos[S.cav], outro = ARTE.cavalos[S.cav === 'm1' ? 'm2' : 'm1'];
    function sprite(a, id, x, base, z, vira) {
      var w = a.fw * z, hh = a.fh * z, ancora = (vira ? a.fw - a.cx : a.cx) * z;
      return '<div class="pv-cavalo' + (vira ? ' pv-cavalo--vira' : '') + '" data-anim="' + id + '" data-z="' + z + '" style="left:calc(50% + ' + ((x - W / 2) * PX - ancora) + 'px);top:' + (base * PX - a.base * z) + 'px;width:' + w + 'px;height:' + hh +
        'px;background-image:url(pecas/cavalo-' + id + '.png);background-size:' + (a.n * w) + 'px ' + hh + 'px"></div>';
    }
    var anel = '<div class="pv-anel" style="left:calc(50% + ' + ((m.cx - W / 2) * PX - 29 * Z) + 'px);top:' + (m.base * PX - 3 * Z) + 'px;width:' + 58 * Z + 'px;height:' + 8 * Z + 'px"></div>';
    return '<div class="pv-palco" style="height:' + h + 'px">' +
      '<img class="pv-pasto" src="pecas/pasto-' + chave + '.png" alt="" style="width:' + W * PX + 'px;height:' + h + 'px">' +
      (o.dois ? sprite(outro, S.cav === 'm1' ? 'm2' : 'm1', m.cx + (PC ? 150 : 96), m.base - (PC ? 84 : 60), Z * 0.75, true) : '') +
      anel + sprite(cav, S.cav, m.cx, m.base, Z, false) +
      '<button type="button" class="pv-toque" data-pasta aria-label="' + esc(c().nome) + '" style="left:calc(50% + ' + ((m.cx - W / 2) * PX - 40 * Z) + 'px);top:' + (m.base * PX - 86 * Z) + 'px;width:' + 86 * Z + 'px;height:' + 86 * Z + 'px"></button>' +
      (o.voltar ? '<button type="button" class="pv-voltar" data-falso="Voltaria ao Estábulo.">' + SETA + 'Estábulo</button>' : '') +
      (o.troca ? '<div class="pv-troca" role="group" aria-label="Trocar de cavalo"><button type="button" class="pv-seta pv-seta--e" data-cav="-1" aria-label="Cavalo anterior">' + SETA +
        '</button><button type="button" class="pv-seta pv-seta--d" data-cav="1" aria-label="Próximo cavalo">' + SETA + '</button></div>' : '') +
      (o.fichas ? fichas() : '') + (o.chip ? '<span class="pv-chip">' + esc(c().nome) + ' · Poder <b>' + c().poder + '</b></span>' : '') + (o.extra || '') + '</div>';
  }
  function fichas() {
    return '<div class="pv-troca" role="group" aria-label="Cavalos do estábulo">' + ORDEM.map(function (id, i) {
      return '<button type="button" class="pv-ficha" data-cav-id="' + id + '" aria-label="' + esc(CAV[id].nome) + '" style="top:6px;left:' + (6 + i * 50) + 'px;' + (id === S.cav ? 'box-shadow:0 0 0 2px var(--sombra), inset 0 0 0 3px var(--ouro)' : '') +
        ';font-family:var(--fonte-display);font-size:var(--t-s)">' + esc(CAV[id].nome.slice(0, 2)) + '</button>';
    }).join('') + '</div>';
  }
  function sexoHtml(h) { return h.sexo === 'm' ? '<span class="sexo-icone sexo-icone--m" title="Macho">' + img(IC.macho) + '</span>' : '<span class="sexo-icone" title="Fêmea" style="color:var(--perda)">♀</span>'; }
  function elHtml(h) { return h.el === 'Fogo' ? EL_FOGO : '<span class="el el--agua estb-el" style="color:var(--agua)">Água</span>'; }

  /* ---------- a placa: só a identidade ---------- */
  function placa(o) {
    o = o || {};
    var h = c();
    return '<div class="estb-cartao pv-placa"><div class="estb-cartao-linha">' +
      '<span class="estb-nome"><span class="estb-nome-txt">' + esc(h.nome) + '</span>' + sexoHtml(h) + ' <small style="font-family:var(--fonte-9);font-size:var(--t-s);margin-left:6px">#' + h.n + '</small></span>' +
      (h.ativa ? '<span class="badge-ativa">Ativa</span>' : '<button type="button" class="btn btn--pequeno btn--ouro pv-ativar" data-faz="ativar">Tornar ativa</button>') + ESTRELAS + '</div>' +
      '<div class="estb-cartao-linha estb-cartao-meta"><span class="estb-nv">Nv ' + h.nv + '</span><span class="barra barra--xp estb-xp" role="img" aria-label="Experiência ' + h.xp + '%"><i style="width:' + h.xp + '%"></i></span>' +
      elHtml(h) + '<span class="raridade raridade--comum">' + h.rar + '</span>' +
      '<button type="button" class="ajuda" data-faz="ajuda" aria-expanded="' + S.ajuda + '" aria-label="O que são raridade, estrelas, Poder e liga"></button>' +
      '<span class="montaria-linha-poder">Poder <b>' + h.poder + '</b></span></div>' +
      (S.ajuda ? '<p class="pv-placa-ajuda"><b>' + h.rar + '</b>, 2 de 3 estrelas, tipo <b>' + h.el + '</b>. <b>' + h.liga + '</b>: a liga sai do Poder. ' + h.xpTxt + '. (As explicações de hoje, num lugar só.)</p>' : '') +
      (o.resumo ? '' : '') + '</div>';
  }
  function resumoStatus() {
    var h = c();
    return '<div class="estb-cartao pv-resumo"><h3>Resumo</h3><ul class="estb-barras">' + ST.slice(0, 6).map(function (k) {
      return '<li data-stat="' + k + '"><span class="estb-st-icone">' + img(IC[k]) + '</span><span class="estb-st-nome">' + ST_NOME[k] + '</span><span class="barra estb-barra"><i style="width:' + Math.round(h.st[k] / 1.5) + '%"></i></span><b class="estb-num">' + h.st[k] + '</b></li>';
    }).join('') + '</ul></div>';
  }

  /* ---------- o menu ---------- */
  var SECOES = [['pontos', 'Pontos'], ['skills', 'Skills'], ['pecas', 'Peças'], ['dados', 'Dados'], ['mais', 'Mais']];
  function secIcone(id) {
    return id === 'pontos' ? '<span class="estb-mais"></span>' : id === 'skills' ? img(IC.skArranque) : id === 'pecas' ? img(IC.pecas) : id === 'dados' ? img(IC.cruzar) : '<span class="pv-pontinhos"><i></i><i></i><i></i></span>';
  }
  function secEstado(id) {
    var h = c();
    return id === 'pontos' ? (h.livres ? h.livres + ' livres' : 'em dia') : id === 'skills' ? (h.uid === 'm1' ? '1 de 1' : '0 de 1') : id === 'pecas' ? Object.keys(h.pecas).length + ' de 5' : id === 'dados' ? 'linhagem' : 'ações';
  }
  function ladrilhos() {
    var h = c();
    return '<div class="estb-acoes pv-menu">' + SECOES.map(function (s) {
      return '<button type="button" class="estb-acao" data-ir="' + s[0] + '" aria-pressed="' + (S.sec === s[0]) + '"><span class="estb-acao-icone" aria-hidden="true">' + secIcone(s[0]) + '</span><span class="estb-acao-rotulo">' + s[1] +
        '</span><span class="estb-acao-estado">' + secEstado(s[0]) + '</span>' + (s[0] === 'pontos' && h.livres ? '<span class="estb-selo" aria-hidden="true">+' + h.livres + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function abasIcone() {
    var h = c();
    return '<div class="pv-abas" role="group" aria-label="Seções do cavalo">' + SECOES.map(function (s) {
      return '<button type="button" class="pv-aba' + (s[0] === 'mais' ? ' pv-aba--mais' : '') + '" data-ir="' + s[0] + '" aria-pressed="' + (S.sec === s[0]) + '" aria-label="' + s[1] + '">' + secIcone(s[0]) + '<span class="pv-aba-nome">' + s[1] + '</span>' +
        (s[0] === 'pontos' && h.livres && S.sec !== 'pontos' ? '<span class="estb-selo" aria-hidden="true">+' + h.livres + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  /* ---------- as seções ---------- */
  function secPontos() {
    var h = c(), livres = h.livres - gasto(), soma = somaRasc();
    var linhas = ST.map(function (k) {
      var r = S.rasc[k] || 0, v = h.st[k], fixo = k === 'sorte', ok = cabe(k, S.passo);
      return '<li data-st="' + k + '">' + img(IC[k]) + '<span class="pv-st-nome">' + ST_NOME[k] + '</span><span class="pv-gen pv-gen--' + h.gen[k].toLowerCase() + '" title="Nota de genética">' + h.gen[k] + '</span>' +
        '<span class="pv-barra"><i style="width:' + (v / 1.5) + '%"></i>' + (r ? '<i class="pv-rasc" style="left:' + (v / 1.5) + '%;width:' + (r / 1.5) + '%"></i>' : '') + '</span>' +
        (fixo ? '<b class="pv-val">' + v + '</b><span class="pv-nasc" title="A Sorte vem do nascimento e não recebe pontos">fixa</span>'
          : '<b class="pv-val">' + (v + r) + (r ? '<small>+' + r + '</small>' : '') + '</b><button type="button" class="pv-mais" data-add="' + k + '"' + (ok ? '' : ' aria-disabled="true" title="Não cabe: faltam pontos."') + ' aria-label="Mais ' + S.passo + ' em ' + ST_NOME[k] + '">+' + S.passo + '</button>') + '</li>';
    }).join('');
    return '<div class="pv-pontos-topo"><p class="pontos-livres">Pontos: <b>sobram ' + livres + ' de ' + h.total + '</b></p>' +
      '<div class="pv-passo" role="group" aria-label="Pontos por toque"><span>por toque</span>' + [1, 5, 10].map(function (n) { return '<button type="button" data-passo="' + n + '" aria-pressed="' + (S.passo === n) + '">×' + n + '</button>'; }).join('') + '</div></div>' +
      '<ul class="pv-build">' + linhas + '</ul>' +
      (soma ? '' : '<div class="pv-linha-acoes"><button type="button" class="btn btn--pequeno btn--ouro" data-faz="sugerir"' + (h.livres ? '' : ' aria-disabled="true"') + '>Distribuir sugerido</button></div>') +
      '<details class="pv-recolhe"><summary>Itens de treino e redistribuir <span style="color:var(--texto-3)">(3)</span></summary><div class="pv-dentro">' +
        '<div class="pv-item-uso"><button type="button" class="btn btn--pequeno" data-falso="Abriria a confirmação do Torrão de açúcar, como hoje.">Usar Torrão de açúcar</button><span>Na mochila: 2 · usados 0 de 10</span></div>' +
        '<div class="pv-item-uso"><button type="button" class="btn btn--pequeno" data-falso="Abriria a confirmação da Estrela de treino, como hoje.">Usar Estrela de treino</button><span>Na mochila: 1</span></div>' +
        '<div class="pv-item-uso"><button type="button" class="btn btn--pequeno" data-falso="Redistribuir pede um 2º toque e devolve todos os pontos, como hoje.">Redistribuir pontos</button><span>A primeira deste cavalo é grátis</span></div>' +
        '<p class="nota">Nota de genética (C, B, A ou S): vem do nascimento. A barra vai até 150. O custo do ponto sobe a cada 10 pontos no mesmo status. A Sorte vem do nascimento e não recebe pontos.</p></div></details>';
  }
  function pePontos() {
    if (S.sec !== 'pontos' || !somaRasc()) return '';
    return '<div class="pv-gaveta-pe">' + (S.conf ? '<p class="pv-conf">Para mudar depois, use Redistribuir (a primeira é grátis). Toque em Confirmar de novo para gravar.</p>' : '') +
      '<p>Poder <b>' + c().poder + '</b> → <b class="novo">' + poderNovo() + '</b></p><button type="button" class="btn btn--pequeno" data-faz="desfazer">Desfazer</button>' +
      '<button type="button" class="btn btn--pequeno btn--ouro" data-faz="confirmar">Confirmar</button></div>';
  }
  function secSkills() {
    var tem = S.cav === 'm1';
    return '<details class="pv-skill pv-skill--fixa"><summary>' + img(IC.skTipo) + '<b>' + (tem ? 'Labareda' : 'Maré alta') + '</b><span class="pv-sub">Skill de tipo · sempre ativa</span><em>ver</em></summary><div class="pv-dentro">' +
        '<p>' + (tem ? 'No primeiro terço da pista, Velocidade e Aceleração valem +9.' : 'No terço do meio da pista, Manobra e Estamina valem mais.') + ' Intensidade ×0,96 (varia com nível e raridade).</p></div></details>' +
      (tem ? '<details class="pv-skill" open><summary>' + img(IC.skArranque) + '<b>Arranque <span class="rank-marcas"><span class="rank-romano">I</span><i class="rank-pip rank-pip--on"></i><i class="rank-pip"></i><i class="rank-pip"></i><i class="rank-pip"></i><i class="rank-pip"></i></span></b>' +
        '<span class="pv-sub">Aceleração na largada</span><em>abrir</em></summary><div class="pv-dentro">' +
        '<p><b>Agora (rank I):</b> +10,8% de aceleração nos primeiros 100 m.</p><p><b>Rank II:</b> +12,4% de aceleração nos primeiros 100 m.</p>' +
        '<div class="pv-linha-acoes"><span class="pv-custo">' + img(IC.moeda) + ' <b style="color:var(--ouro)">150</b> + <span class="item-icone item-icone--pergaminho"></span> 1</span>' +
        '<button type="button" class="btn btn--pequeno btn--ouro" data-falso="Abriria o passo de confirmação do rank (antes e depois, custo e Poder), como hoje." style="flex:0 0 auto">Subir rank</button>' +
        '<button type="button" class="btn btn--pequeno" data-falso="Trocar usa 1 Cupom e abre a confirmação, como hoje." style="flex:0 0 auto">Trocar</button></div></div></details>'
        : '<p class="nota">Nenhuma skill de vaga ainda. 1 vaga livre · 35% de chance de aprender uma skill nova a cada nível.</p>') +
      '<details class="pv-skill pv-skill--fixa"><summary>' + img(IC.garra) + '<b>Garra ' + c().st.garra + '</b><span class="pv-sub">Arrancada final · todo cavalo tem</span><em>ver</em></summary><div class="pv-dentro"><p>Arrancada final aos 80,4% da pista.</p></div></details>' +
      '<div class="pv-item-uso"><button type="button" class="btn btn--pequeno"' + (tem ? ' aria-disabled="true"' : '') + ' data-falso="' + (tem ? 'As vagas de skill deste cavalo estão cheias.' : 'Abriria a confirmação do Manual de doma, como hoje.') + '">Usar Manual de doma</button>' +
      '<span>Na mochila: 1 · 35% de chance de aprender' + (tem ? ' · vagas cheias' : '') + '</span></div>';
  }
  function secPecas() {
    var h = c(), sel = h.pecas[S.slot], nome = SLOTS.filter(function (s) { return s[0] === S.slot; })[0][1];
    var bonus = Object.keys(h.pecas).map(function (k) { return h.pecas[k][2]; }).join(', ');
    return '<div class="pv-pecas-topo"><span class="selo-afk">só AFK</span><span>' + (bonus ? 'No treino AFK: ' + bonus + '.' : 'Nenhuma peça equipada.') + ' Sem conjunto.</span>' +
      '<button type="button" class="ajuda" data-falso="As peças só valem no treino AFK. Na corrida valendo, na sala e no Poder, todo cavalo corre sem elas. Melhorar gasta Pedras Negras; só peça comprada na loja tem preço de venda (25%)." aria-label="Como as peças funcionam"></button></div>' +
      '<div class="pv-slots" role="group" aria-label="Slots">' + SLOTS.map(function (s) {
        var p = h.pecas[s[0]];
        return '<button type="button" class="pv-slot" data-slot="' + s[0] + '" aria-pressed="' + (S.slot === s[0]) + '"' + (p ? '' : ' data-vazio') + '>' + img(IC['slot-' + s[0]]) + '<span>' + s[1] + '</span><span>' + (p ? '+0' : 'vazio') + '</span></button>';
      }).join('') + '</div>' +
      '<div class="pv-slot-det">' + (sel ? '<p><b>' + sel[0] + '</b> · ' + sel[1] + '</p><p>' + sel[2] + ' no treino AFK</p>' : '<p><b>' + nome + '</b>: vazio</p><p>Nenhuma peça deste tipo equipada.</p>') +
      '<div class="pv-linha-acoes"><button type="button" class="btn btn--pequeno" data-falso="Listaria as peças do inventário para este slot, como hoje.">' + (sel ? 'Trocar' : 'Equipar') + '</button>' +
      (sel ? '<button type="button" class="btn btn--pequeno" data-falso="Melhorar gasta Pedras Negras e pede confirmação, como hoje.">Melhorar</button><button type="button" class="btn btn--pequeno" data-falso="Tiraria a peça, como hoje.">Tirar</button>' : '') + '</div></div>';
  }
  function linha(r, v) { return '<li><span class="ficha-rotulo">' + r + ':</span> <span class="ficha-valor">' + v + '</span></li>'; }
  function secDados() {
    var h = c();
    return '<ul class="ficha-dados">' + linha('Sexo', h.sexo === 'm' ? 'Macho' : 'Fêmea') + (h.corcel ? linha('Corcel', 'herança garantida') : '') + linha('Pelagem', h.pelagem) + linha('Porte', h.porte) + linha('Marcas', h.marcas) +
      linha('Cruzas restantes', h.cruzas) + linha('Liga', h.liga) + linha('XP', h.xpTxt) + '</ul>' +
      '<p class="nota" style="margin:4px 0 0">Linhagem</p>' +
      (h.pais ? '<div class="pv-pais">' + h.pais.map(function (p, i) { return '<div class="pv-pai"><span>' + (i ? 'Mãe' : 'Pai') + '</span><b>' + p[0] + ' ' + p[1] + '</b><span>' + p[2] + '</span></div>'; }).join('') + '</div>'
        : '<p class="nota">Cavalo inicial: sem pais registrados.</p>');
  }
  function secMais() {
    var h = c();
    var ren = S.renomear ? '<div class="pv-renomear"><input type="text" class="campo" id="pv-nome" maxlength="16" value="' + esc(h.nome) + '" aria-label="Novo nome (2 a 16 letras)">' +
      '<button type="button" class="btn btn--pequeno btn--ouro" data-faz="renomear-ok">Salvar</button><button type="button" class="btn btn--pequeno" data-faz="renomear-nao">Cancelar</button></div>'
      : '<button type="button" class="btn" data-faz="renomear">Renomear</button>';
    var lib = S.liberar ? '<div class="confirma" role="group"><span>Liberar ' + esc(h.nome) + '? Ela deixa o estábulo para sempre, sem Ouro de volta.</span><button type="button" class="btn btn--pequeno btn--perigo" data-falso="Na prévia ninguém vai embora." data-faz="liberar-nao">Sim, liberar</button>' +
      '<button type="button" class="btn btn--pequeno" data-faz="liberar-nao">Cancelar</button></div>'
      : '<button type="button" class="btn"' + (h.ativa ? ' aria-disabled="true"' : '') + ' data-faz="liberar">Liberar</button>' + (h.ativa ? '<p class="pv-motivo">A montaria ativa não pode ser liberada.</p>' : '');
    return '<div class="pv-acoes-lista">' + (h.ativa ? '<p class="nota">Esta é a montaria ativa: é ela que corre.</p>' : '<button type="button" class="btn btn--ouro" data-faz="ativar">Tornar ativa</button>') + ren + lib + '</div>';
  }
  var CORPO = { pontos: secPontos, skills: secSkills, pecas: secPecas, dados: secDados, mais: secMais };
  // a gaveta (ou o painel) da seção aberta. o.fechar: o ✕; o.tira: as seções em ícones no alto (para trocar sem fechar)
  function gaveta(o) {
    o = o || {};
    var h = c(), nome = SECOES.filter(function (s) { return s[0] === S.sec; })[0][1];
    var x = o.fechar ? '<button type="button" class="pv-fechar" data-fecha aria-label="Fechar">✕</button>' : '';
    // com a tira (gaveta do celular): as seções e o ✕ numa linha só, para trocar de assunto sem fechar (sugestão do Gemini)
    var topo = o.tira ? '<div class="pv-tira">' + abasIcone() + x + '</div>'
      : '<div class="pv-gaveta-topo"><h2>' + nome + ' <small>' + esc(h.nome) + ' · Poder ' + h.poder + '</small></h2>' + x + '</div>';
    return '<section class="pv-gaveta' + (o.fechar && !desenha.mesma ? ' pv-gaveta--sobe' : '') + '" aria-label="' + nome + '">' + topo +
      '<div class="pv-gaveta-corpo">' + CORPO[S.sec]() + '</div>' + pePontos() + '</section>';
  }

  /* ---------- as três propostas ---------- */
  function alturaCena(sobra) {   // a maior cena (pixels de arte) que cabe em `sobra` px
    var ops = [300, 250, 190, 150];
    for (var i = 0; i < ops.length; i++) if (ops[i] * PX <= sobra) return ops[i];
    return 150;
  }
  function telaA() {   // pasto com gaveta: a tela é o cavalo e o menu; cada ladrilho abre uma gaveta
    if (PC) return '<section class="pv-tela"><div class="pv-col">' + palco(350, { voltar: true, troca: true }) + '</div><div class="pv-col">' + placa() + ladrilhos() +
      (S.sec ? gaveta({ fechar: true }) : resumoStatus()) + '</div></section>';
    if (S.sec) return '<section class="pv-tela pv-tela--gaveta">' + palco(150, { voltar: true, troca: true, chip: true }) + gaveta({ fechar: true, tira: true }) + '</section>';
    return '<section class="pv-tela">' + palco(alturaCena(window.innerHeight - 50 - 62 - 212), { voltar: true, troca: true }) + placa() + ladrilhos() + '</section>';
  }
  function telaB() {   // pasto com painel fixo: uma seção sempre aberta, abas de ícone
    if (!S.sec) S.sec = 'pontos';
    var h = c(), mini = '<div class="pv-mini-placa"><span class="pv-nome">' + esc(h.nome) + sexoHtml(h) + '</span>' + (h.ativa ? '<span class="badge-ativa">Ativa</span>' : '') + '<span>Nv ' + h.nv + '</span><span class="pv-poder">Poder <b>' + h.poder + '</b></span></div>';
    if (PC) return '<section class="pv-tela"><div class="pv-col">' + palco(350, { voltar: true, troca: true }) + '</div><div class="pv-col">' + placa() + abasIcone() + gaveta() + '</div></section>';
    return '<section class="pv-tela">' + palco(150, { voltar: true, troca: true }) + mini + abasIcone() + gaveta() + '</section>';
  }
  function telaC() {   // a ficha dentro do Estábulo: não há tela nova; a gaveta abre sobre o cartão
    var cartao = P.dom.estbCartao, acoes = P.dom.estbAcoes, verde = P.dom.estbVerde;
    var hub = '<div data-estb>' + (S.cav === 'm1' ? cartao : placa()) + acoes + verde + '</div>';
    if (PC) return '<section class="pv-tela"><div class="pv-col">' + palco(350, { dois: true, fichas: true }) + '</div><div class="pv-col">' + (S.sec ? placa() + gaveta({ fechar: true, tira: true }) : hub) + '</div></section>';
    if (S.sec) return '<section class="pv-tela pv-tela--gaveta">' + palco(150, { dois: true, fichas: true, chip: true }) + gaveta({ fechar: true, tira: true }) + '</section>';
    return '<section class="pv-tela">' + palco(236, { dois: true, fichas: true }) + hub + '</section>';
  }

  /* ---------- desenhar ---------- */
  var brindeT = 0;
  function brinde(txt) {
    var b = document.getElementById('pv-brinde');
    b.textContent = txt; b.hidden = false;
    clearTimeout(brindeT); brindeT = setTimeout(function () { b.hidden = true; }, 3200);
  }
  function desenha() {
    medidas();
    var corpo = raiz.querySelector('.pv-gaveta-corpo'), rol = corpo ? corpo.scrollTop : 0, aberto = Array.prototype.map.call(raiz.querySelectorAll('details'), function (d) { return d.open; });
    var tela = S.prop === 'b' ? telaB() : S.prop === 'c' ? telaC() : telaA();
    raiz.innerHTML = P.dom.topo + '<main class="app-conteudo">' + tela + '</main>' + P.dom.abas + '<p class="pv-brinde" id="pv-brinde" role="status" hidden></p>';
    // a gaveta do celular começa logo abaixo da cena
    var g = raiz.querySelector('.pv-tela--gaveta .pv-gaveta'), pal = raiz.querySelector('.pv-palco');
    if (g && pal && !PC) g.style.top = (pal.getBoundingClientRect().bottom + window.scrollY + 4) + 'px';
    var novo = raiz.querySelector('.pv-gaveta-corpo');
    if (novo && corpo) novo.scrollTop = rol;
    if (desenha.mesma) Array.prototype.forEach.call(raiz.querySelectorAll('details'), function (d, i) { if (aberto[i] !== undefined) d.open = aberto[i]; });
    desenha.mesma = true;
    anima();
    try { window.parent.postMessage({ previaFicha: { prop: S.prop, sec: S.sec, alt: document.documentElement.scrollHeight } }, '*'); } catch (e) { /* sem moldura */ }
  }
  function abre(sec) { var troca = !!(S.sec && sec); S.sec = sec; S.conf = false; S.rasc = {}; S.renomear = S.liberar = false; desenha.mesma = troca; desenha(); }

  raiz.addEventListener('click', function (e) {
    var t = e.target.closest('button, summary'); if (!t || t.tagName === 'SUMMARY') return;
    var d = t.dataset;
    if (t.getAttribute('aria-disabled') === 'true') { brinde(d.falso || t.title || t.getAttribute('data-motivo') || 'Indisponível agora.'); return; }
    if ('pasta' in d) { t0 = Date.now() - 8900; return; }   // o cavalo responde ao toque: abaixa a cabeça e pasta
    if (d.ir) { if (S.prop === 'a' && S.sec === d.ir && PC) abre(null); else abre(d.ir); return; }
    if ('fecha' in d) { abre(null); return; }
    if (d.cav || d.cavId) {
      var i = ORDEM.indexOf(S.cav); S.cav = d.cavId || ORDEM[(i + Number(d.cav) + ORDEM.length) % ORDEM.length];
      S.rasc = {}; S.conf = false; S.renomear = S.liberar = false; desenha(); return;
    }
    if (d.passo) { S.passo = Number(d.passo); desenha(); return; }
    if (d.add) { if (cabe(d.add, S.passo)) { S.rasc[d.add] = (S.rasc[d.add] || 0) + S.passo; S.conf = false; } desenha(); return; }
    if (d.slot) { S.slot = d.slot; desenha(); return; }
    if (d.faz) {
      var h = c();
      if (d.faz === 'sugerir') { var ord = ['vel', 'acel', 'est', 'man', 'forca', 'garra'], andou = true; while (andou) { andou = false; ord.forEach(function (k) { if (cabe(k, 1)) { S.rasc[k] = (S.rasc[k] || 0) + 1; andou = true; } }); } }
      else if (d.faz === 'desfazer') { S.rasc = {}; S.conf = false; }
      else if (d.faz === 'confirmar') {
        if (!S.conf) S.conf = true;
        else { h.poder = poderNovo(); h.livres -= gasto(); ST.forEach(function (k) { h.st[k] += S.rasc[k] || 0; }); S.rasc = {}; S.conf = false; desenha(); brinde('Pontos gravados (de mentira: recarregar a prévia desfaz).'); return; }
      }
      else if (d.faz === 'ativar') { ORDEM.forEach(function (id) { CAV[id].ativa = id === S.cav; }); desenha(); brinde(h.nome + ' agora é a montaria ativa (de mentira).'); return; }
      else if (d.faz === 'ajuda') S.ajuda = !S.ajuda;
      else if (d.faz === 'renomear') S.renomear = true;
      else if (d.faz === 'renomear-nao') S.renomear = false;
      else if (d.faz === 'renomear-ok') { var v = (document.getElementById('pv-nome').value || '').trim(); if (v.length >= 2) h.nome = v; S.renomear = false; }
      else if (d.faz === 'liberar') S.liberar = true;
      else if (d.faz === 'liberar-nao') { S.liberar = false; desenha(); if (d.falso) brinde(d.falso); return; }
      desenha(); return;
    }
    // os botões do Estábulo de verdade, na proposta C
    var a = d.acao;
    if (S.prop === 'c' && a) {
      if (a === 'montaria') return abre('pontos');
      if (a === 'estb-pontos') return abre('pontos');
      if (a === 'estb-equipar') return abre('pecas');
      if (a === 'pasto-cavalo') return;
    }
    brinde(d.falso || 'De mentira: na prévia este botão não faz nada.');
  });

  /* ---------- o cavalo vivo: os quadros do parado do pasto (respira, pisca, abana o rabo, pasta) ---------- */
  var t0 = Date.now(), parado = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function anima() {
    var t = (Date.now() - t0) / 1000;
    Array.prototype.forEach.call(document.querySelectorAll('.pv-cavalo'), function (el) {
      var a = ARTE.cavalos[el.dataset.anim], z = Number(el.dataset.z), fase = el.dataset.anim === S.cav ? 0 : 9.5;
      var q = parado ? 0 : a.seq[Math.floor((t + fase) * a.fps) % a.seq.length];
      el.style.backgroundPosition = (-q * a.fw * z) + 'px 0';
    });
  }
  setInterval(anima, 125);

  function doEndereco() {
    var p = (location.hash || '#a').slice(1).split('-');
    S.prop = /^[abc]$/.test(p[0]) ? p[0] : 'a';
    S.sec = CORPO[p[1]] ? p[1] : null; S.rasc = {}; S.conf = false; S.cav = 'm1';
    desenha.mesma = false; desenha();
  }
  window.addEventListener('hashchange', doEndereco);
  window.addEventListener('resize', desenha);
  doEndereco();
}());
