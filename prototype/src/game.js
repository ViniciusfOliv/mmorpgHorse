/*
 * Galope Elemental — interface jogável do protótipo (descartável).
 *
 * Depende de window.GameData (data.js), window.RaceSim (sim.js), window.Gear (gear.js),
 * window.Sprites (sprites.js) e window.RaceFx (fx.js, efeitos da corrida); no modo DEV (?dev=1 ou o build
 * de teste jogo-dev.html), também do script do modo DEV — ver a seção "Modo DEV" (o jogo de produção,
 * dist/jogo.html, sai sem ela: ver build.mjs).
 * Fluxo: Escolha do inicial -> Estábulo -> Sala de largada -> Corrida -> Resultado.
 *
 * Sala de largada: o campo (seed, condições, rivais, entrada) é sorteado UMA vez e fica salvo em
 * state.pending até ser corrido. Voltar à aba Correr ou recarregar reabre a mesma sala (sem
 * re-sorteio grátis). O Poder da sala (pareamento) é o da montaria ativa com os pontos de quando a sala
 * abriu; com páreo aberto, nenhum ponto passa desse Poder. O equipamento está suspenso (GEAR_ON, bloco 1b).
 * A corrida é calculada por RaceSim.simulate (função pura da seed) só quando o jogador aperta
 * "Largar!", depois de pagar a entrada, como um servidor faria; a tela de corrida só anima os
 * frames. Ouro e XP são liquidados nesse momento: recarregar no meio da corrida não muda nada.
 * A seed base é sorteada por save (crypto), fora da simulação.
 */
(function () {
  'use strict';

  var GD = window.GameData, RS = window.RaceSim, SP = window.Sprites, GR = window.Gear, FX = window.RaceFx, IT = window.Itens, CT = window.Conta, SV = window.Save, GN = window.Ginasio, AF = window.Afk, FJ = window.Forja, MP = window.Mapa, SL = window.Sala, PEL = window.Genes;
  var telaEl = document.getElementById('tela');
  var appEl = document.getElementById('app');
  if (!GD || !RS || !SP || !GR || !FX || !IT || !SV || !GN || !AF || !telaEl) {
    if (telaEl) telaEl.textContent = 'Não foi possível carregar o jogo (faltam data.js, sim.js, gear.js, itens.js, save.js, ginasio.js, afk.js, sprites.js ou fx.js).';
    return;
  }
  // Modo DEV: decidido uma vez, na carga. O código DEV fica entre marcadores de bloco "@dev" (e o gancho de
  // teste entre "@teste"), que o build tira do jogo de produção (dist/jogo.html, ver build.mjs): lá estas
  // variáveis ficam como abaixo e devHooks continua null. Fora dos blocos, nada chama código de dentro deles
  // a não ser por devHooks.
  var DV = null, DEV_MODE = false, DEV_BUILD = false, devHooks = null;
  // Preparação (D2): relógio parado = a sala nunca larga sozinha (os testes de interface; o jogo de produção nunca para)
  var relogioParado = false;
  // V1: o aquecimento da tela "Largar!" desligado (só os testes de interface, para comparar a imagem com e sem ele)
  var semAquecerLargada = false;
  /*@teste:inicio*/
  relogioParado = window.__GALOPE_SEM_RELOGIO === true;
  semAquecerLargada = window.__GALOPE_SEM_AQUECER === true;
  /*@teste:fim*/
  // ?quadro=<segundos>: o relógio da animação ambiente parado nesse instante (cenas das abas, arena do desafio, cavalos
  // parados), para as capturas oficiais saírem iguais a cada vez; a corrida não muda. Só apresentação (vale também no jogo de produção: a captura do jogo.html).
  var QUADRO_FIXO = (function () { var m = /[?&]quadro=([0-9]+(?:\.[0-9]+)?)(&|$)/.exec(window.location.search); return m ? Number(m[1]) : null; }());
  /*@dev:inicio*/
  // ?dev=1 ou o build de teste (prototype/dist/jogo-dev.html, que traz window.__GALOPE_DEV = true: o artefato do
  // claude.ai não repassa a query). Nele o jogo só lê e grava o save de teste.
  DV = window.Dev;
  DEV_MODE = /[?&]dev=1(&|$)/.test(window.location.search) || window.__GALOPE_DEV === true;
  DEV_BUILD = window.__GALOPE_DEV === true;   // jogo-dev.html: não há "jogo real" para onde voltar
  if (DEV_MODE && !DV) {
    telaEl.textContent = 'Não foi possível carregar o jogo (falta dev.js).';
    return;
  }
  /*@dev:fim*/

  // ===========================================================================
  // Constantes
  // ===========================================================================
  var SAVE_KEY = 'galope-elemental:v1';
  /*@dev:inicio*/
  if (DEV_MODE) SAVE_KEY = DV.SAVE_KEY;   // modo DEV: só o save de teste; o real ('galope-elemental:v1') não é lido nem gravado
  /*@dev:fim*/
  // Build dos testadores (dist/jogo-teste.html, que liga o modo rápido; pedido do Vinicius, 2026-11-23): para
  // testes rápidos de outras pessoas, sem o modo DEV. Evolução ×10 (XP da corrida, do ginásio e do AFK), iniciais Raros
  // com genética nota A em todos os status e rivais da sala Mágicos com um só Raro, um pouco abaixo do Poder do jogador.
  // Save próprio. O build tira este bloco do jogo de produção; as regras dos módulos não mudam.
  var RAPIDO = null;
  /*@dev:inicio*/
  if (!DEV_MODE && window.__GALOPE_RAPIDO === true) {
    RAPIDO = { xp: 10, genetica: 22, alvo: [0.90, 0.96] };
    SAVE_KEY = 'galope-elemental:teste-rapido';
    GD.ECONOMY.xpPerPlace = GD.ECONOMY.xpPerPlace.map(function (x) { return x * RAPIDO.xp; });
    GD.GYM.xp = { vence: GD.GYM.xp.vence * RAPIDO.xp, perde: GD.GYM.xp.perde * RAPIDO.xp };
    GD.AFK.xpBase = GD.AFK.xpBase * RAPIDO.xp;
    GD.STARTERS.forEach(function (h) {
      h.rarity = 'raro';
      Object.keys(h.potential).forEach(function (k) { h.potential[k] = RAPIDO.genetica; });
    });
  }
  /*@dev:fim*/
  var E = GD.ECONOMY;
  var GE = E.gear;
  // Equipamento só no PVE (spec 2026-11-23-afk-drops §5.7; antes, suspenso desde o bloco 1b). A corrida valendo, a sala,
  // o Poder e os duelos de ginásio ignoram as peças (sim.js): elas só valem no treino AFK (afk.js).
  // GEAR_ON = true liga as telas do equipamento: a seção Peças da ficha (com o selo "só AFK"), a loja de peças
  //   e de Pedras Negras, o saldo de Pedras e as ações de peça (equipar, tirar, melhorar, vender, comprar, reforjar).
  // GEAR_PVP = false, e fica: nada de peça na aba Correr, na largada, nos rivais nem no resultado; os bots sem peças; a
  //   Pedra Negra do pódio não cai (o pódio dá o Pergaminho de técnica; a Pedra vem da loja, do treino e da forja).
  var GEAR_ON = true, GEAR_PVP = false;
  var STAT_KEYS = GD.STAT_KEYS || ['vel', 'acel', 'man', 'forca', 'est', 'garra', 'sorte'];
  var TRAINING_GOLD = E.trainingGold;   // o Ouro do treino por lugar (data.js desde o T14)
  var MIN_ENTRY = Math.min.apply(null, E.entryTiers);
  // os selvagens de exemplo: o jogo só mostra o bloco recolhido "em breve" (ajustes 1); a lista fica para o wiki (wiki.mjs)
  var WILD_SHOWCASE = ['w-faisca', 'w-mandacaru', 'w-ventania', 'w-fogareu', 'w-iara', 'w-boitata'];
  var PLAYER_NAME = 'Você';
  // Quanto a corrida dura na tela em x1, sem as câmeras lentas: TELA_S_MIN segundos numa pista de 1000 m até TELA_S_MAX
  // numa de 2400 m (em linha reta entre os dois). Só a animação: a simulação e o resultado não mudam.
  // 2026-11-18: +25% a pedido do Vinicius ("as corridas estão muito rápidas"; era de 20 a 34 s) e, no mesmo dia, mais
  // +20% ("adicione um pouco mais de tempo"): 50% acima do original.
  var TELA_S_MIN = 30, TELA_S_MAX = 51;
  // câmera da corrida e cadência do galope (guia §8a, etapa 2.4 da direção de arte): 12 px de arte por metro (o chão a
  // 16 m/s passa a ~190 px/s) e 14 quadros por segundo no ciclo de 6 do código = 21 no ciclo de 9 do molde, a 17 m/s
  // câmera da corrida: PPM_ARTE pixels de arte por metro de perto; afasta para caber os rivais (RaceFx.CAMERA: centrada no
  // jogador, até RaceFx.CAMERA.limite metros; ajustes 1, 2026-11-23)
  var PPM_ARTE = 12, GALOPE_QPS = 14;
  var PLAYER_SILKS = '#f2c230';
  var BOT_SILKS = SP.SILKS.filter(function (c) { return c.toLowerCase() !== PLAYER_SILKS; });
  var PORTRAIT_SCALE = 3;        // escala dos retratos (portraitHtml sem opts.tamanho)
  var PORTRAIT_SCALE_PEQUENO = 2; // retrato pequeno: a linha do Estábulo (3b §4)
  var CANVAS_MAX_PX = 1500000;   // teto (pixels) do canvas da corrida antes de desenhar numa escala menor
  // Grade da pista ("Grade 2", decisão do Vinicius em 2026-12-06, depois de testar no DEV): a pista (cavalos, cenário e
  // efeitos do mundo) é desenhada GRADE_PISTA degraus mais fina que a grade da interface, sempre inteira e nunca abaixo
  // de 2 pixels do aparelho por pixel de arte (tela que já está em 2 ou menos não muda). O cavalo do lote 96 (~116 px de
  // arte de largura) é sempre desenhado 1:1 na grade de arte: afastar a câmera não o diminui; a grade mais fina sim, sem
  // perder nitidez. O HUD e os textos da pista continuam na grade da interface (createRaceView, layout): é a exceção
  // escrita do guia de arte §2. sInterface = pixels do aparelho por pixel de arte da interface; menos = quantos degraus
  // (0 a 2; fora disso, o padrão do jogo). Vale em toda corrida do createRaceView (normal, treino AFK, ginásio, solo).
  var GRADE_PISTA = 2, GRADE_PISTA_PISO = 2;
  function gradeDaPista(sInterface, menos) {
    var m = inteiroOu(Number(menos), GRADE_PISTA, 0, 2);
    return sInterface <= GRADE_PISTA_PISO ? sInterface : Math.max(GRADE_PISTA_PISO, sInterface - m);
  }

  // Movimento: opção "Animações" do Perfil (state.settings.motion). 'sistema' (padrão) segue o
  // prefers-reduced-motion do aparelho; 'completas' e 'reduzidas' mandam. Toda checagem de movimento do
  // jogo passa por reduced() — também o CSS, pelas classes html.mov-reduzido e html.mov-completo (syncMotionClass).
  var MOTIONS = SV.MOTIONS;   // ['sistema', 'completas', 'reduzidas'] (save.js: o sanitize lê a mesma lista)
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function systemReduced() { return !!(motionQuery && motionQuery.matches); }
  // sem save (tela de escolha depois de "Recomeçar"), vale a escolha guardada em ui.motionKeep
  function motionPref() {
    var m = state ? state.settings && state.settings.motion : ui.motionKeep;
    return MOTIONS.indexOf(m) >= 0 ? m : 'sistema';
  }
  // dentro do laço de animação vale a leitura do começo do quadro (reducedQuadro): a corrida pergunta várias
  // vezes por cavalo por quadro e matchMedia não é de graça
  var reducedQuadro = null;
  function reduced() {
    if (reducedQuadro !== null) return reducedQuadro;
    var m = motionPref(); return m === 'reduzidas' || (m === 'sistema' && systemReduced());
  }
  // V7: as duas classes ficam sempre opostas depois do 1º render; antes dele, sem nenhuma, o CSS segue o aparelho
  function syncMotionClass() { var r = reduced(), h = document.documentElement.classList; h.toggle('mov-reduzido', r); h.toggle('mov-completo', !r); }
  function dpr() { return Math.max(1, window.devicePixelRatio || 1); }
  // Grade de pixel da interface (guia de arte §2): 1 pixel de arte = s pixels do aparelho, com s inteiro tal que a
  // coluna do app (até 520 px de CSS) tenha pelo menos 240 pixels de arte (com o arredondamento puro, a densidade 3
  // de 390 px dava 234 e o rótulo "Expedição" não cabia na aba); o CSS recebe --px = s / densidade e mede
  // letras, molduras e sombras em múltiplos dele (a Galmuri só fica nítida no tamanho nativo em pixels inteiros)
  var gradeS = 0;
  function aplicaGrade() {
    // a coluna fica com 240 a 479 pixels de arte; deitado (pouca altura), a altura também manda: pelo menos 300 pixels de
    // arte na vertical, senão a letra fica grande demais para a tela (780 × 360: s = 2 em vez de 4)
    var L = Math.min(window.innerWidth || 390, 520) * dpr(), A = (window.innerHeight || 844) * dpr();
    var s = Math.max(1, Math.min(Math.floor(L / 240), Math.floor(A / 300)));
    if (s === gradeS && document.documentElement.style.getPropertyValue('--px')) return;
    gradeS = s;
    document.documentElement.style.setProperty('--px', (s / dpr()) + 'px');
  }

  // Cores de cena lidas dos tokens CSS (fonte única de verdade).
  var C = {};
  function readTokens() {
    var cs = getComputedStyle(document.documentElement);
    function t(name, fallback) { var v = cs.getPropertyValue(name).trim(); return v || fallback; }
    C = {
      noite: t('--noite', '#0f1c17'), painel: t('--painel', '#16271f'), painel2: t('--painel-2', '#1e3329'),
      painel3: t('--painel-3', '#284438'), linha: t('--linha', '#335446'), sombra: t('--sombra', '#060d0a'),
      texto: t('--texto', '#f1e9d4'), texto2: t('--texto-2', '#b3c2b2'), texto3: t('--texto-3', '#95a99b'),
      tinta: t('--tinta', '#1a1405'), ouro: t('--ouro', '#f2c230'), ouroClaro: t('--ouro-claro', '#ffe27a'),
      ouroEscuro: t('--ouro-escuro', '#9c7210'), prata: t('--prata', '#c9d3dc'), bronze: t('--bronze', '#c98a52'),
      ganho: t('--ganho', '#7be07a'), perda: t('--perda', '#ff6b5e'),
      palha: t('--palha', '#a5823f'), palha2: t('--palha-2', '#6f5526'), tabua: t('--tabua', '#243a31'),
      fogo: t('--fogo', '#ff8a4c'), agua: t('--agua', '#62b8ff'), grama: t('--grama', '#91db69'),
      veu: t('--veu', 'rgba(6,13,10,0.74)'), escuro: t('--escuro-25', 'rgba(0,0,0,0.25)'),
      brilho: t('--brilho-33', 'rgba(255,255,255,0.33)'), brilho08: t('--brilho-08', 'rgba(255,255,255,0.08)'), holofote: t('--holofote', 'rgba(255,226,122,0.06)')
    };
  }

  // ===========================================================================
  // Utilidades
  // ===========================================================================
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  // A fonte de interface desenha "º" como um "o" na linha de base; troca por um "o" sobrescrito
  // apenas no texto (nunca dentro de atributos). O sobrescrito é escondido dos leitores de tela, que leem o "º" do .sr.
  // (o .sr é absoluto: num texto cortado, o elemento que corta precisa de position: relative, senão ele estoura a
  // rolagem lateral — ex.: a narração e a faixa de ordem da corrida)
  function ordFix(html) {
    return html.replace(/>([^<]*)</g, function (m, t) { return '>' + t.replace(/º/g, '<sup class="ord" aria-hidden="true">o</sup><span class="sr">º</span>') + '<'; });
  }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function fmt(n) { return Math.round(n).toLocaleString('pt-BR'); }
  function signed(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)); }
  function fmtSec(s) {
    if (!isFinite(s)) return '—';
    var m = Math.floor(s / 60), r = s - m * 60;
    var rs = r.toFixed(2).replace('.', ',');
    if (m > 0) return m + ':' + (r < 10 ? '0' : '') + rs;
    return rs + 's';
  }
  function fmtClock(s) {
    s = Math.max(0, s);
    var m = Math.floor(s / 60), r = Math.floor(s - m * 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function allHorses() { return GD.STARTERS.concat(GD.WILD_HORSES); }
  function horseById(id) { return allHorses().filter(function (h) { return h.id === id; })[0] || null; }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function hexLum(hex) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  // Seed base por save: aleatoriedade de UI (fora da simulação), com reserva sem crypto.
  function freshSeedBase(idx) {
    try {
      if (window.crypto && window.crypto.getRandomValues) return window.crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
    } catch (e) { /* segue */ }
    var t = (typeof performance !== 'undefined' && performance.now ? performance.now() * 1000 : 0);
    return RS.hash2((Date.now() >>> 0) ^ (t >>> 0), idx + 1);
  }

  // Moeda e ícones de status em SVG pixelado (8x8, crispEdges).
  var COIN = '<svg viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges">' +
    '<path style="fill:var(--ouro-escuro)" d="M2 0h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z"/>' +
    '<path style="fill:var(--ouro)" d="M2 1h4v1h1v4h-1v1h-4v-1h-1v-4h1z"/>' +
    '<path style="fill:var(--ouro-claro)" d="M3 2h2v1h-2zM2 3h1v2h-1z"/>' +
    '<path style="fill:var(--ouro-escuro)" d="M4 3h1v3h-1z"/></svg>';
  // Ícone do PixelLab (window.__ICONES, embutido pelo build): <img> pixelado e decorativo. Sem o ícone
  // (ou sem o mapa), devolve o fallback (o caractere/SVG de antes), nunca um <img> quebrado.
  // Em 32 px leva também a classe icone--32 (tamanho cheio, sem redução).
  function iconeSrc(nome) {
    var m = window.__ICONES;
    if (!m || typeof m !== 'object' || !hasOwn(m, nome) || typeof m[nome] !== 'string' || !m[nome]) return '';
    return m[nome];
  }
  // Ícones da corrida (canvas): desde a etapa 4 da direção de arte a pista usa só os 8 × 8 em código do fx.js (guia §7:
  // os PNG de 16 e 24 não encolhem); o RaceFx.setIconImages continua para quem quiser passar imagens 1:1.
  // Camadas das regiões na corrida (window.__REGIOES, embutidas pelo build; etapa 2.3 da direção de arte): uma Image por
  // camada; a cada onload o Sprites recebe as regiões (só desenha a que tem as 5 camadas; antes disso, o cenário por código).
  // O pasto do Estábulo (pasto.js) usa três camadas do Cerrado (nuvens, horizonte e meio): pastoRegiao guarda as mesmas
  // Image, e quando o Cerrado chega inteiro o pasto é refeito com elas (pastoRegiaoChegou)
  var pastoRegiao = {};
  var ranchoRegiao = {};   // a arquibancada do Cerrado e o capim da frente do Planalto, para o Rancho (rancho.js)
  function carregarRegioes() {
    var m = window.__REGIOES;
    if (typeof Image !== 'function' || !m || typeof m !== 'object') return;
    var prontas = {};
    Object.keys(m).forEach(function (r) {
      var cam = m[r] && m[r].camadas;
      if (!cam || typeof cam !== 'object') return;
      // nevoa: cor crua -> cor do horizonte embutido (a animação ambiente lê as rampas cruas do manifesto)
      var reg = { posicao: m[r].posicao || {}, camadas: {}, nevoa: m[r].nevoa && typeof m[r].nevoa === 'object' ? m[r].nevoa : null };
      var chaves = Object.keys(cam).filter(function (k) { return typeof cam[k] === 'string'; }), faltam = chaves.length;
      chaves.forEach(function (k) {
        var img = new Image();
        if (r === 'cerrado' && (k === 'nuvens' || k === 'horizonte' || k === 'meio')) pastoRegiao[k] = img;
        if (r === 'cerrado' && k === 'arquibancada') ranchoRegiao.arquibancada = img;
        if (r === 'planalto' && k === 'frente') ranchoRegiao.capim = img;
        // a região entra quando todas as imagens dela chegaram (o meio sem as pás do Planalto junto com as 5 camadas)
        img.onload = function () { reg.camadas[k] = img; if (--faltam === 0) { prontas[r] = reg; SP.setRegioes(prontas); if (r === 'cerrado') pastoRegiaoChegou(); if (r === 'cerrado' || r === 'planalto') ranchoChegou(); } };
        img.src = cam[k];
      });
    });
  }
  carregarRegioes();
  // a animação ambiente das regiões na corrida (ambiente.js, etapa 5): o Sprites pede ao motor uma região viva por clima
  if (window.Ambiente && SP.setAmbiente) SP.setAmbiente(function (id, imgs, lut, opts) {
    if (!window.Ambiente.REGIOES_VIVAS[id]) return null;
    window.Ambiente.dados({ manifesto: window.__ANIM_MANIFESTO });
    return window.Ambiente.regiao(id, imgs, lut, opts);
  });
  // a região do cenário de uma corrida: a do ginásio (Fornalha no Sertão, Remanso no Litoral, Capoeira no Cerrado, as
  // mesmas paletas das arenas) ou a da pista (regioes.json, "pistas"); senão o Cerrado
  // V4: a poeira (pouso, subida) é o chão alguns degraus ABAIXO na rampa dele, até separar ΔL* >= POEIRA_DL do chão; borda =
  // um degrau mais claro que a cor (o topo iluminado). Chão escuro demais para descer: sobe. Cache por cor de chão
  var POEIRA_DL = 22, poeiraCache = {};
  function poeiraDoChao(chao) {
    var Lz = window.Luz, r = poeiraCache[chao];
    if (r) return r;
    var l0 = Lz.claridade(chao), k, c = null;
    for (k = 2; k <= 4 && !c; k++) { var d = Lz.degrau(chao, -k); if (Math.abs(l0 - Lz.claridade(d)) >= POEIRA_DL) c = { cor: d, borda: Lz.degrau(chao, 1 - k) }; }
    // sem os 22 descendo: o mais escuro da rampa, se ele separar ao menos 12 (a poeira continua mais escura que o chão);
    // só um chão já escuro demais sobe
    if (!c && Math.abs(l0 - Lz.claridade(Lz.degrau(chao, -4))) >= 12) c = { cor: Lz.degrau(chao, -4), borda: Lz.degrau(chao, -3) };
    for (k = 2; k <= 4 && !c; k++) { var u = Lz.degrau(chao, k); if (Math.abs(l0 - Lz.claridade(u)) >= POEIRA_DL) c = { cor: u, borda: Lz.degrau(chao, k - 1) }; }
    return (poeiraCache[chao] = c || { cor: Lz.degrau(chao, -4), borda: Lz.degrau(chao, -3) });
  }
  var GIN_REGIAO = { fogo: 'sertao', agua: 'litoral', grama: 'cerrado' };
  function regiaoDaPista(L) {
    var m = window.__REGIOES;
    if (L && L.regiao) return L.regiao;
    if (DEV_MODE && ui.dev.regiao && m && hasOwn(m, ui.dev.regiao)) return ui.dev.regiao;   // o cenário escolhido na gaveta DEV
    if (m && typeof m === 'object' && L) for (var r in m) if (hasOwn(m, r) && m[r] && (m[r].pistas || []).indexOf(L.trackName) >= 0) return r;
    return 'cerrado';
  }
  // Etapa 4 da direção de arte: o ícone aparece 1:1 na grade, no tamanho nativo (16 ou 24 pixels de arte × --px, pelo
  // CSS); tam = 32 só marca o uso "cheio" (cartão de skill, insígnia), que não amplia mais nada (guia §7)
  function iconeHtml(nome, fallback, tam) {
    var src = iconeSrc(nome);
    if (!src) return fallback || '';
    var T = window.__ICONES_TAM, n = T && T[nome] === 24 ? 24 : 16;
    return '<img class="icone icone--' + esc(nome) + ' icone--n' + n + (tam === 32 ? ' icone--32' : '') + '" src="' + esc(src) + '" alt="" width="' + n + '" height="' + n + '">';
  }
  // A marca (window.__MARCA, etapa 7 da direção de arte): <img> com o título como alt; sem arquivo, o texto de antes.
  // mini: o letreiro pequeno (sem o emblema) no cabeçalho, 1:1 na grade; senão o logo inteiro (emblema e letreiro)
  // na tela inicial, em 2× da grade quando a coluna tem largura para isso (escala inteira, guia §2), senão 1×. O CSS dá o
  // tamanho em --px (width/height do <img> só reservam o espaço antes de decodificar).
  function logoHtml(fallback, mini) {
    var m = window.__MARCA;
    if (!m || typeof m !== 'object' || typeof m.logo !== 'string' || !m.logo) return fallback;
    var src = m.logo, w = m.w, h = m.h;
    if (mini) {
      // o cabeçalho tem 46 px de CSS por dentro: o letreiro pequeno (22 de altura) cabe em toda grade; se não couber, o texto
      if (typeof m.mini !== 'string' || m.miniH > Math.floor(46 * dpr() / (gradeS || 1))) return fallback;
      src = m.mini; w = m.miniW; h = m.miniH;
    }
    var colArte = Math.floor(Math.min(window.innerWidth || 390, 520) * dpr() / (gradeS || 1));
    var x = mini ? 1 : colArte >= 2 * w + 24 ? 2 : 1;   // (24: as margens da tela)
    return '<img class="logo-img logo-img--x' + x + '" src="' + esc(src) + '" alt="Galope Elemental" width="' + (w * x) + '" height="' + (h * x) + '"' +
      ' style="--logo-w:' + (w * x) + ';--logo-h:' + (h * x) + '">';
  }
  function ouroHtml(n, extraClass) {
    return '<span class="ouro' + (extraClass ? ' ' + extraClass : '') + '">' + iconeHtml('moeda-ouro', COIN) + '<span>' + fmt(n) + '</span><span class="sr">Ouro</span></span>';
  }
  function pixelSvg(rows, cls) {
    var d = '';
    for (var y = 0; y < rows.length; y++) {
      var x = 0;
      while (x < rows[y].length) {
        if (rows[y][x] === '#') { var x0 = x; while (x < rows[y].length && rows[y][x] === '#') x++; d += 'M' + x0 + ' ' + y + 'h' + (x - x0) + 'v1h-' + (x - x0) + 'z'; }
        else x++;
      }
    }
    return '<svg class="' + cls + '" viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges"><path d="' + d + '"/></svg>';
  }
  var STAT_ICON_ROWS = {
    vel: ['........', '#...#...', '.#...#..', '..#...#.', '..#...#.', '.#...#..', '#...#...', '........'],
    acel: ['....##..', '...##...', '..##....', '.######.', '....##..', '...##...', '..##....', '.#......'],
    est: ['........', '.##.##..', '#######.', '#######.', '.#####..', '..###...', '...#....', '........'],
    forca: ['........', '...#....', '..###...', '..####..', '.######.', '.#######', '########', '........'],
    garra: ['...#..#.', '..#..#..', '..#..#.#', '.#..#..#', '.#..#.#.', '#..#..#.', '#..#.#..', '........'],
    man: ['..####..', '.#....#.', '#......#', '#.......', '#.....#.', '.#...###', '..#..#.#', '........'],
    sorte: ['.##..##.', '#..##..#', '#..##..#', '.######.', '.######.', '#..##..#', '#..##..#', '.##..##.']
  };
  // ---- Ícones das telas (spec 2026-11-12-icones §4): cada função cai na reserva de hoje sem o arquivo ----
  // O ícone é decorativo (alt=""): o texto fica ao lado (ou no aria-label do pai, como nas estrelas).
  function statIcon(k) {
    return iconeHtml('st-' + k, pixelSvg(STAT_ICON_ROWS[k] || STAT_ICON_ROWS.vel, 'icone-status icone-status--' + k), 16);
  }
  // ---- Explicações curtas (spec 1b §11): botão "ⓘ" ao lado do rótulo ----
  // No computador o texto aparece com o mouse (title); no toque, abrir/fechar mostra a frase embaixo do rótulo
  // (aria-expanded no botão, texto com role="note"). Os textos são os de GameData.HELP, os mesmos do wiki.
  // nome: o que o botão explica, para o nome acessível ("O que é Velocidade?").
  // O botão não tem texto: o "ⓘ" é a peça de pixel do ::before (acabamento 3a §4.13; o caractere não existe nas fontes).
  // conteudo (opcional): o rótulo à vista vira o próprio botão (.ajuda--nome, 3b §6: o nome do status), com a peça ⓘ
  // pequena junto dele; cls vai junto da classe. Sem o texto em GD.HELP, o rótulo fica num <span> com a mesma classe.
  // Textos de ⓘ que são só da tela (não estão no GD.HELP nem no wiki): a nota do pote da aba Correr virou ⓘ (Entrada P1,
  // Tarefa 8), palavra por palavra
  var AJUDA_TELA = {
    pote: 'Todos pagam a mesma entrada; a casa fica com 10% do pote. Com 4–5 corredores pagam 1º e 2º (70/30); com 6–7, 1º/2º/3º (50/30/20); com 8, 60/25/15. Quem leva prêmio nunca sai no prejuízo.'
  };
  function ajudaTxt(chave) { return hasOwn(GD.HELP, chave) ? GD.HELP[chave] : hasOwn(AJUDA_TELA, chave) ? AJUDA_TELA[chave] : null; }
  function ajudaBtn(chave, nome, conteudo, cls) {
    if (ajudaTxt(chave) == null) return conteudo ? '<span class="' + (cls || '') + '">' + conteudo + '</span>' : '';
    return '<button type="button" class="ajuda' + (conteudo ? ' ajuda--nome' : '') + (cls ? ' ' + cls : '') + '" data-ajuda="' + esc(chave) +
      '" aria-expanded="false" aria-label="' + esc('O que é ' + nome + '?') + '" title="' + esc(ajudaTxt(chave)) + '">' + (conteudo || '') + '</button>';
  }
  // onde o texto aberto entra: 'dt' depois da linha de status (a grade do <dl>), 'in' no fim do bloco, 'after' logo depois dele
  var AJUDA_ONDE = [['li', 'in'], ['.sala-linha', 'after'], ['.vaga-tipo', 'in'], ['.redistribuir', 'in'], ['.tela-cabeca', 'in'],
    ['dt', 'dt'], ['.linha-meta', 'after'], ['.chips', 'after'], ['.build-topo', 'after'], ['.estb-cartao', 'in']];
  // ---- Botão indisponível com motivo (3b §7): aria-disabled em vez de disabled, para o toque e o teclado mostrarem
  // o porquê. O atributo só avisa: cada ação confere a condição de novo e nunca executa com o botão forçado.
  function indisponivel(motivo) {
    if (!motivo) return '';
    return ' aria-disabled="true" data-motivo="' + esc(motivo) + '" title="' + esc(motivo) + '"';
  }
  // onde a linha do motivo entra: 'in' no fim do bloco, 'after' logo depois dele (a 1ª regra que casar)
  var MOTIVO_ONDE = [['.troca-lista > li', 'in'], ['.item-escolha > li', 'in'], ['.item-uso', 'in'], ['.build-linha', 'in'], ['.barra-acao', 'in'], ['.build-acoes', 'after'], ['.redistribuir', 'in'],
    ['.montaria-acoes', 'after'], ['.estb-cartao', 'in'], ['.estb-acoes', 'after'], ['.estb-comida', 'in'], ['.acoes', 'after'], ['.item-linha', 'in'], ['.loja-cartao', 'in'], ['.diaria', 'in'], ['.vit-palco', 'after']];
  // região viva fixa (fora da tela que redesenha): leitores de tela anunciam o texto escrito nela, e o .motivo criado já
  // com o texto muitas vezes passa em silêncio. Limpa antes de escrever, para o mesmo texto ser anunciado de novo.
  var motivoVivoTimer = 0;
  function motivoVivo(txt) {
    var el = document.getElementById('motivo-vivo');
    if (!el) return;
    clearTimeout(motivoVivoTimer);
    el.textContent = '';
    if (txt) motivoVivoTimer = setTimeout(function () { el.textContent = txt; }, 60);
  }
  // destaque parado (3c §9.1) da frase do motivo que já estava na tela: a classe .motivo-alvo por MOTIVO_ALVO_MS. Um toque
  // novo reinicia o tempo; tiraMotivo() e o render() o tiram antes (o elemento pode já ter saído da tela: nada quebra)
  var MOTIVO_ALVO_MS = 2000;
  var motivoAlvoTimer = 0;
  function tiraAlvo() {
    clearTimeout(motivoAlvoTimer);
    motivoAlvoTimer = 0;
    var alvos = telaEl.querySelectorAll('.motivo-alvo');
    for (var i = 0; i < alvos.length; i++) alvos[i].classList.remove('motivo-alvo');
  }
  // alvo: o elemento tocado. Se a .motivo removida estava acima dele na página, a lista subiria e o tirava de baixo do dedo
  // (3c §9.2): rola de volta o que ele andou (a página ou, na gaveta, o corpo dela). Só mede quando algo acima saiu
  function tiraMotivo(alvo) {
    motivoVivo('');
    tiraAlvo();
    var velhas = telaEl.querySelectorAll('.motivo:not(.motivo--fixo)');   // --fixo: a linha da barra do Haras é da tela, não do toque
    if (!velhas.length) return;
    // mede só com o alvo na tela, fora das .motivo que saem e abaixo de alguma delas
    var y0 = alvo && telaEl.contains(alvo) ? alvo.getBoundingClientRect().top : null, acima = false, i;
    for (i = 0; i < velhas.length && y0 !== null; i++) {
      if (velhas[i].contains(alvo)) y0 = null;
      else if (velhas[i].getBoundingClientRect().bottom <= y0) acima = true;
    }
    for (i = 0; i < velhas.length; i++) if (velhas[i].parentNode) velhas[i].parentNode.removeChild(velhas[i]);
    if (y0 !== null && acima) {
      var subiu = y0 - alvo.getBoundingClientRect().top;
      if (subiu > 0) (alvo.closest('.gaveta-corpo') || window).scrollBy(0, -subiu);
    }
  }
  // a frase do motivo já à vista no contêiner do botão (o mesmo do MOTIVO_ONDE: ele mesmo no 'in', o pai no 'after'): o
  // elemento mais de dentro com exatamente aquele texto, ou null
  function fraseNaTela(caixa, txt, btn) {
    var limpa = function (x) { return String(x).replace(/\s+/g, ' ').trim(); };
    var alvo = limpa(txt), achado = null, els = caixa.querySelectorAll('*');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.contains(btn) || !e.getClientRects().length || limpa(e.textContent) !== alvo) continue;
      if (!achado || achado.contains(e)) achado = e;
    }
    return achado;
  }
  function mostraMotivo(btn) {
    tiraMotivo();
    var txt = btn.getAttribute('data-motivo');
    if (!txt) return;
    var host = null, modo = '';
    for (var i = 0; i < MOTIVO_ONDE.length && !host; i++) {
      host = btn.closest(MOTIVO_ONDE[i][0]);
      if (host) modo = MOTIVO_ONDE[i][1];
    }
    motivoVivo(txt);
    if (!host) return;
    // a frase já está na tela (Confirmar travado, Redistribuir, Expandir com reserva): não repete, destaca a que está lá
    var ja = fraseNaTela(modo === 'in' ? host : host.parentNode, txt, btn);
    if (ja) {
      ja.classList.add('motivo-alvo');
      motivoAlvoTimer = setTimeout(function () { motivoAlvoTimer = 0; ja.classList.remove('motivo-alvo'); }, MOTIVO_ALVO_MS);
      return;
    }
    var p = document.createElement('p');
    p.className = 'motivo';
    p.setAttribute('role', 'status');
    p.textContent = txt;
    if (modo === 'in') host.appendChild(p);
    else host.parentNode.insertBefore(p, host.nextSibling);
  }
  var ajudaSeq = 0;
  function alternaAjuda(btn) {
    var chave = btn.getAttribute('data-ajuda');
    if (ajudaTxt(chave) == null) return;
    var aberto = btn.getAttribute('aria-expanded') === 'true', nid = btn.getAttribute('data-nota');
    if (nid) {
      var velha = document.getElementById(nid);
      if (velha && velha.parentNode) velha.parentNode.removeChild(velha);
      btn.removeAttribute('data-nota');
    }
    btn.setAttribute('aria-expanded', aberto ? 'false' : 'true');
    if (aberto) return;
    var host = null, modo = '';
    for (var i = 0; i < AJUDA_ONDE.length && !host; i++) {
      host = btn.closest(AJUDA_ONDE[i][0]);
      if (host) modo = AJUDA_ONDE[i][1];
    }
    if (!host) { btn.setAttribute('aria-expanded', 'false'); return; }
    var ref = host;
    if (modo === 'dt' && host.nextElementSibling && host.nextElementSibling.nextElementSibling) ref = host.nextElementSibling.nextElementSibling;   // depois do valor
    var nota = document.createElement(modo === 'dt' ? 'dd' : 'div');
    nota.className = 'ajuda-txt';
    nota.id = 'ajuda-' + (++ajudaSeq);
    nota.setAttribute('role', 'note');
    nota.textContent = ajudaTxt(chave);
    if (modo === 'in') host.appendChild(nota);
    else host.parentNode.insertBefore(nota, ref.nextSibling);
    btn.setAttribute('data-nota', nota.id);
  }
  // grau do cavalo: três estrelas, cheias e vazias (reserva ★/☆), lidas como "N de 3 estrelas"
  function estrelasHtml(grau) {
    var g = clamp(Math.floor(Number(grau) || 0), 0, 3), out = '';
    for (var i = 0; i < 3; i++) out += i < g ? iconeHtml('ui-estrela', '★', 16) : iconeHtml('ui-estrela-vazia', '☆', 16);
    return '<span class="estrelas" role="img" aria-label="' + g + ' de 3 estrelas">' + out + '</span>';
  }
  function sexoHtml(sexo) {
    return sexo === 'f' ? iconeHtml('ui-femea', '♀', 16) + ' Fêmea' : iconeHtml('ui-macho', '♂', 16) + ' Macho';
  }
  // o símbolo do sexo ao lado do nome (Estábulo e cabeça da ficha; ajustes 1, 2026-11-23): o ícone 16×16 decorativo num
  // <span role="img"> com "macho"/"fêmea" (sem o arquivo, o ♂/♀ de reserva, também com o texto acessível)
  function sexoNomeTxt(sexo) { return sexo === 'f' ? 'fêmea' : 'macho'; }
  function sexoIconeHtml(sexo) {
    var f = sexo === 'f';
    return '<span class="sexo-icone sexo-icone--' + (f ? 'f' : 'm') + '" role="img" aria-label="' + sexoNomeTxt(sexo) + '" title="' + (f ? 'Fêmea' : 'Macho') + '">' +
      (f ? iconeHtml('ui-femea', '♀', 16) : iconeHtml('ui-macho', '♂', 16)) + '</span>';
  }
  function corcelHtml() { return iconeHtml('ui-corcel', '⚑', 16) + ' Corcel'; }
  // skill de vaga (sk-<id>) ou de tipo (sk-tipo-<elemento>); reserva: o selo do elemento da skill
  function skillIcone(id, tam) {
    if (hasOwn(GD.SKILLS, id)) return iconeHtml('sk-' + id, iconHtml(GD.SKILLS[id].element), tam || 16);
    for (var e in GD.TYPE_SKILLS) {
      if (hasOwn(GD.TYPE_SKILLS, e) && GD.TYPE_SKILLS[e].id === id) return iconeHtml('sk-tipo-' + e, iconHtml(e), tam || 16);
    }
    return '';
  }
  // clima, piso, liga, raridade e pódio: o nome já está ao lado, então sem arquivo não fica nada no lugar
  function climaIcone(id) { return iconeHtml('cl-' + id, '', 16); }
  function pisoIcone(id) { return iconeHtml('pi-' + id, '', 16); }
  function ligaIcone(id) { return iconeHtml('liga-' + id, '', 16); }
  function raridadeIcone(id) { return iconeHtml('rar-' + id, '', 16); }
  function podioIcone(lugar) { return lugar >= 1 && lugar <= 3 ? iconeHtml('podio-' + lugar, '', 16) : ''; }
  // texto de evento da simulação (narração e momentos): o "🎲 " dos eventos do tipo 'dado' vira o ícone ui-dado
  // (sem o arquivo, fica o emoji); o resto passa por esc
  var DADO_PREFIXO = '🎲 ';
  function eventoHtml(txt, tipo) {
    var s = txt == null ? '' : String(txt);
    if (tipo === 'dado' && s.indexOf(DADO_PREFIXO) === 0) return iconeHtml('ui-dado', '🎲', 16) + ' ' + esc(s.slice(DADO_PREFIXO.length));
    return esc(s);
  }
  // "Clima: X" do painel da corrida, montado por DOM (o nome vem do catálogo; nada de innerHTML)
  function climaNoPainel(el, id) {
    if (!el || !hasOwn(GD.WEATHERS, id)) return;
    while (el.firstChild) el.removeChild(el.firstChild);
    var src = iconeSrc('cl-' + id);
    if (src) {
      var img = document.createElement('img');
      img.className = 'icone icone--cl-' + id;
      img.src = src; img.alt = ''; img.width = 16; img.height = 16;
      el.appendChild(img);
    }
    // V2: só o ícone e o nome à vista (o cabeçalho não corta no celular); o "Clima: " fica para o leitor de tela
    var sr = document.createElement('span');
    sr.className = 'sr'; sr.textContent = 'Clima: ';
    el.appendChild(sr);
    el.appendChild(document.createTextNode(GD.WEATHERS[id].name));
  }

  // ===========================================================================
  // Persistência (localStorage é opcional: tudo funciona sem ele)
  // Cada gravação leva uma revisão (state.rev): uma aba antiga não sobrescreve a mais nova.
  // ===========================================================================
  // Save que não se lê (JSON inválido): antes de o jogo recomeçar e gravar por cima, o texto bruto vai para
  // SAVE_KEY + ':corrompido' (uma cópia só, a mais recente) e a tela inicial avisa (start).
  var CORROMPIDO_KEY = SAVE_KEY + ':corrompido';
  var saveCorrompido = false;   // false | 'guardado' (a cópia foi gravada) | 'sem-copia' (não coube)
  function guardaCorrompido(raw) {
    try { window.localStorage.setItem(CORROMPIDO_KEY, String(raw)); saveCorrompido = 'guardado'; } catch (e) { saveCorrompido = 'sem-copia'; }
  }
  // T5 (PER-1): antes de gravar por cima um save migrado (versão antiga) ou um de que o sanitize tirou cavalo ou peça, o
  // texto original vai para SAVE_KEY + ':pre-v<N>' (N: a versão do save lido; uma cópia por versão, a mais recente). O jogo
  // nunca lê essa chave: ela fica para recuperar à mão. Devolve true se guardou.
  function guardaCopiaPre(v) {
    var n = Math.floor(Number(v));
    n = isFinite(n) && n >= 1 ? Math.min(n, SAVE_VERSION) : 1;
    try {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (raw == null) return false;
      window.localStorage.setItem(SAVE_KEY + ':pre-v' + n, raw);
      return true;
    } catch (e) { return false; }
  }
  // O que o último sanitize() deixou de fora: cavalos e peças que não se leem (o aviso do start usa o do save do disco)
  var descarteSanitize = { cavalos: 0, pecas: 0 };
  // "1 cavalo e 2 peças do seu save não puderam ser lidos e ficaram de fora." (onde: 'do seu save', 'do código')
  function descarteFrase(d, onde) {
    var partes = [], total = d.cavalos + d.pecas, femininas = !d.cavalos;
    if (d.cavalos) partes.push(d.cavalos + (d.cavalos === 1 ? ' cavalo' : ' cavalos'));
    if (d.pecas) partes.push(d.pecas + (d.pecas === 1 ? ' peça' : ' peças'));
    var verbo = total === 1 ? (femininas ? 'não pôde ser lida e ficou de fora' : 'não pôde ser lido e ficou de fora') :
      (femininas ? 'não puderam ser lidas e ficaram de fora' : 'não puderam ser lidos e ficaram de fora');
    return partes.join(' e ') + ' ' + onde + ' ' + verbo + '.';
  }
  function avisoDescarte(d, copiou) {
    return descarteFrase(d, 'do seu save') + ' ' +
      (copiou ? 'Uma cópia do save original foi guardada.' : 'Não foi possível guardar uma cópia do save original.');
  }
  function loadSave() {
    var raw = null;
    try { raw = window.localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e2) { guardaCorrompido(raw); return null; }
  }
  // O save guardado: { rev, novo } (novo: é de uma versão mais nova que a deste código, saveMaisNovo).
  function storedInfo() {
    try {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return { rev: -1, novo: false };
      var s = JSON.parse(raw);
      return { rev: s && isFinite(s.rev) ? Number(s.rev) : 0, novo: saveMaisNovo(s) };
    } catch (e) { return { rev: -1, novo: false }; }
  }
  // Há armazenamento? Sem ele (iframe sem localStorage, acesso bloqueado) o jogo roda só em memória e
  // persist() não tem o que gravar. Com ele, uma gravação que lança (cota cheia) é uma FALHA: quem gasta
  // desfaz a ação (gravaGasto).
  var STORAGE_OK = (function () {
    try { var ls = window.localStorage; if (!ls) return false; ls.getItem(SAVE_KEY); return true; } catch (e) { return false; }
  })();
  // T6 (PER-2): sem armazenamento, o aviso fica à vista no topo das telas com casca e na escolha do 1º cavalo (não nas
  // telas cheias: corrida, desafio, resultado), enquanto a página estiver aberta
  var AVISO_SEM_ARMAZENAMENTO = 'Este navegador não está guardando o seu progresso (navegação anônima ou dados do site bloqueados). ' +
    'Ao fechar a página, tudo se perde.';
  function avisoArmazenamentoHtml() {
    return STORAGE_OK ? '' : '<p class="aviso aviso--perda aviso-armazenamento" role="status">' + esc(AVISO_SEM_ARMAZENAMENTO) + '</p>';
  }
  // Grava o state. Devolve true se gravou (ou se não há armazenamento: tudo segue em memória) e false se a
  // gravação falhou ou se outra aba tinha gravado depois (aí o state já é o adotado: quem chama compara).
  // Save guardado de versão mais nova (qualquer revisão): não grava por cima; o jogo passa à tela de bloqueio
  // (o state vira null: quem chama compara com o de antes e para).
  function persist() {
    if (!state || saveBloqueado) return !saveBloqueado;
    /*@dev:inicio*/
    if (DEV_MODE && ui.dev.ouroInf) DV.refillGold(state);   // Ouro infinito do perfil DEV: repõe depois de cada gasto
    /*@dev:fim*/
    var guardado = storedInfo(), sr = guardado.rev;
    if (guardado.novo) { bloqueiaSaveNovo(); return false; }
    if (sr > state.rev) { adoptExternal(loadSave()); return false; }   // outra aba gravou depois: não sobrescreve
    var revAntes = state.rev;
    state.rev = Math.max(state.rev, sr) + 1;
    if (!STORAGE_OK) return true;
    // a gravação que falha não muda a revisão: a da memória nunca fica à frente do disco (senão a gravação de outra aba,
    // com revisão menor ou igual à desta, seria sobrescrita em vez de adotada)
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch (e) { state.rev = revAntes; return false; }
  }
  var FALHA_SALVAR = 'Não foi possível salvar. Libere espaço e tente de novo.';
  // Grava uma ação que gasta (o débito e o resultado vão juntos na mesma gravação). s0: o state de antes da
  // ação (para saber se outra aba gravou por cima); antes: clone(state) tirado antes da mudança.
  // 'ok'; 'outra-aba' (adoptExternal já navegou); 'falhou' (o state volta a ser o de antes; quem chama avisa
  // com FALHA_SALVAR e não mostra resultado nenhum).
  function gravaGasto(s0, antes) {
    var ok = persist();
    if (state !== s0) return 'outra-aba';
    if (ok) return 'ok';
    state = antes;
    return 'falhou';
  }
  // Apaga o save ("Recomeçar", "Zerar perfil de teste"). Se o guardado é de versão mais nova, não apaga: vai à tela de
  // bloqueio e devolve false (quem chama para).
  function wipeSave() {
    if (storedInfo().novo) { bloqueiaSaveNovo(); return false; }
    try { window.localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignora */ }
    return true;
  }
  // Opção "Animações" enquanto não há save (de "Recomeçar" até escolher o inicial): numa chave própria,
  // para não se perder se a aba fechar na tela de escolha. Só existe nesse intervalo.
  var MOTION_KEY = SAVE_KEY + ':animacoes';
  function guardaMotionKeep(m) {
    try {
      if (m && m !== 'sistema') window.localStorage.setItem(MOTION_KEY, m);
      else window.localStorage.removeItem(MOTION_KEY);
    } catch (e) { /* sem armazenamento: vale só nesta aba */ }
  }
  function leMotionKeep() {
    try { var m = window.localStorage.getItem(MOTION_KEY); return MOTIONS.indexOf(m) >= 0 ? m : null; } catch (e) { return null; }
  }
  // O jóquei também passa para o save novo (decisão de 2026-11-13: é a identidade do jogador, como a opção Animações),
  // numa chave própria pelo mesmo motivo; só existe de "Recomeçar" até escolher o inicial. Lixo na chave: o inicial.
  var JOQUEI_KEY = SAVE_KEY + ':joquei';
  function guardaJoqueiKeep(j) {
    try {
      if (j) window.localStorage.setItem(JOQUEI_KEY, JSON.stringify(j));
      else window.localStorage.removeItem(JOQUEI_KEY);
    } catch (e) { /* sem armazenamento: vale só nesta aba */ }
  }
  function leJoqueiKeep() {
    try {
      var raw = window.localStorage.getItem(JOQUEI_KEY);
      return raw ? validJoquei(JSON.parse(raw)) : null;
    } catch (e) { return null; }
  }

  // ===========================================================================
  // O save: o saneamento e a migração (sanitize) e o save novo (newState) são do save.js desde o T16 (Save.sanear,
  // Save.novo; as versões do save, de v1 a v10, estão descritas lá). Aqui ficam só as chamadas, com o que o módulo precisa
  // de fora: o modo DEV, a seed sorteada de um save novo, o dia e o "agora" do AFK.
  // ===========================================================================
  var SAVE_VERSION = SV.SAVE_VERSION;
  var AVISO_V6 = 'As regras de crescimento mudaram: os pontos dos seus cavalos voltaram para distribuir.';
  var REDEAS_MAX = SV.REDEAS_MAX;
  var MOCHILA_IDS = SV.MOCHILA_IDS;   // torrao, estrela, cupom, manual, pergaminho
  var AFK_IDS = SV.AFK_IDS;           // os itens do AFK (materiais, incomuns, comidas, Pergaminho de reforja, troféus)
  var LOJA_ITENS = SV.LOJA_ITENS;     // os itens à venda, na ordem fixa da loja (GameData.SHOP_ORDER)
  var BR = E.breeding;
  var MAX_LEVEL = E.maxLevel || 50;
  function saveCtx() { return { dev: DEV_MODE, seedNova: freshSeedBase, hojeDia: hojeDia, agoraMin: agoraMin }; }
  // (o descarteSanitize, o que o último sanitize deixou de fora, mora junto do aviso de descarte, acima)
  function sanitize(s) {
    var r = SV.sanear(s, saveCtx());
    descarteSanitize = r.descarte;
    return r.state;
  }
  function newState(starterId) { return SV.novo(starterId, saveCtx()); }
  function instanceFromTemplate(tpl, uid) { return SV.instanceFromTemplate(tpl, uid, agoraMin()); }
  function marcasDe(marcas, templateId, chave) { return SV.marcasDe(marcas, templateId, chave); }
  function joqueiInicial() { return SV.joqueiInicial(); }
  function validJoquei(j) { return SV.validJoquei(j); }
  function zeroAlloc() { return SV.zeroAlloc(); }
  function addItem(st, id, linhas, origem) { return SV.addItem(st, id, linhas, origem); }
  function lojaItensVazia() { return SV.lojaItensVazia(); }
  function validSkills(list, mount) { return SV.validSkills(list, mount, DEV_MODE); }

  function num(v, d, lo, hi) { v = Number(v); return isFinite(v) ? clamp(Math.floor(v), lo, hi) : d; }
  // inteiro de lo a hi, como está; qualquer outra coisa (fora da faixa, fração, texto, null, objeto) vale d
  function inteiroOu(v, d, lo, hi) { return typeof v === 'number' && v === Math.floor(v) && v >= lo && v <= hi ? v : d; }
  function objetoOu(o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : null; }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // Retrato do equipamento da montaria ativa quando a sala abre (state.pending.gear): [{ slot, id, plus }].
  // Não aponta para as peças do inventário (que podem ser vendidas ou melhoradas depois), só copia. Com o
  // equipamento suspenso (GEAR_ON) ele continua gravado e saneado, mas não entra no Poder da sala.
  function gearSnapshot(gear) {
    return gear.pieces.map(function (p) { return { slot: p.slot, id: p.id, plus: p.plus }; });
  }

  // Montaria ativa: a instância viva (para mutar). playerHorse() devolve um clone dela.
  function activeMount() {
    for (var i = 0; i < state.mounts.length; i++) if (state.mounts[i].uid === state.activeId) return state.mounts[i];
    return state.mounts[0];
  }
  function playerHorse() {
    return clone(activeMount());
  }
  function mountByUid(uid) {
    for (var i = 0; i < state.mounts.length; i++) if (state.mounts[i].uid === uid) return state.mounts[i];
    return null;
  }

  // Equipamento: peças em state.items, equipadas por montaria em mount.equip (slot -> uid|null).
  function emptyEquip() { return GR.emptyEquip(); }
  function itemsByUid() {
    var o = {};
    state.items.forEach(function (it) { o[it.uid] = it; });
    return o;
  }
  function itemByUid(uid) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].uid === uid) return state.items[i];
    return null;
  }
  function gearOf(mount) { return GR.resolve(mount, itemsByUid()); }
  function playerGear() { return gearOf(activeMount()); }
  function newItem(id) { return addItem(state, id); }
  // onde a peça está equipada: { mount, slot } ou null
  function isEquipped(uid) {
    for (var i = 0; i < state.mounts.length; i++) {
      var eq = state.mounts[i].equip || {};
      for (var j = 0; j < GR.SLOTS.length; j++) if (eq[GR.SLOTS[j]] === uid) return { mount: state.mounts[i], slot: GR.SLOTS[j] };
    }
    return null;
  }

  // Bônus das insígnias (spec dos ginásios §9): da conta, nunca da simulação. { ouro, xp, skill }, a soma das
  // insígnias conquistadas (Ginasio.bonus; sem insígnia, tudo 0 e o jogo é o de antes dos ginásios).
  function bonusConta() { return GN.bonus(state.ginasios); }
  // Todo XP somado a um cavalo passa por aqui uma vez (corrida valendo, treino e, na Tarefa 5, os duelos): o XP mais o
  // bônus da insígnia de Água, arredondado.
  function xpComBonus(xp) { return CT.comBonusXp(xp, bonusConta()); }
  // A chance de aprender uma skill nova a cada nível, com o bônus da insígnia de Grama: o applyXp sorteia com este bônus
  // (RaceSim.learnSkill soma learnChance + bônus) e a aba Skills mostra chanceSkillNivel (a mesma conta)
  function bonusSkillNivel() { return bonusConta().skill; }
  function chanceSkillNivel() { return RS.TUNING.learnChance + bonusSkillNivel(); }
  // O prêmio de Ouro da corrida valendo mais o bônus da insígnia de Fogo, arredondado para baixo (o 1e-9 só segura o
  // erro do ponto flutuante: 0,03 × 100 não pode dar 2,999…).
  function ouroComBonus(premio) { return CT.comBonusOuro(premio, bonusConta()); }

  // XP ganho -> níveis (até o máximo) e, a cada nível, chance de aprender uma skill
  // (sorteio determinístico pela seed do save, pelo seedTag (nº do páreo) e pelo nível alcançado). A chance soma o
  // bônus da insígnia de Grama (o XP chega aqui já com o bônus de Água: xpComBonus).
  // (a conta é do conta.js desde o T14: Conta.aplicarXp, com a seed do save e o bônus de Grama daqui)
  function applyXp(mount, xpGain, seedTag) {
    return CT.aplicarXp(mount, xpGain, { seedBase: state.seedBase, seedTag: seedTag, bonusSkill: bonusSkillNivel() });
  }

  // ===========================================================================
  // Estado de UI (não persistido)
  // ===========================================================================
  var state = null;
  var ui = { screen: 'inicial', lobby: null, result: null, resultAba: 'chegada',
    pareoSozinho: null,     // Entrada P1 (D10): a sala largou em segundo plano ({ fee, treino }) e a corrida não foi vista; só memória
    confirmReset: false, confirmLiberar: null, notice: null, haras: null, montaria: null, gym: null, exp: null, tab: 'rancho',
    harasDe: null,          // de onde o Haras (subtela) foi aberto: 'rancho' (o prédio) ou 'estabulo' (o Cruzar)
    // a gaveta aberta (peça comum: ver gavetaHtml): { id, de: { acao, id } }, de = o botão que a abriu (o foco volta a ele), ou null
    gaveta: null,
    perfilSobre: null,      // 'haras' quando o Perfil foi aberto de dentro do Haras (o Voltar dele volta ao Haras)
    montariaSobre: null,    // o mesmo para a ficha ("Ver a ficha" do potro que nasceu)
    lojaParte: 'comprar',   // parte aberta da aba Loja: 'comprar' | 'mochila'
    // a Mochila: o filtro aberto (MOCH_FIN), se "Ainda não tem" está aberto e o botão que levou a outra tela (o foco volta a
    // ele). Só interface; volta ao começo ao entrar na aba
    moch: { fin: 'tudo', falta: false, de: null },
    // vitrine do Estábulo (V5): o cavalo mostrado na cena, { uid, ativo (a ativa na hora da escolha) } ou null (mostra a
    // ativa). Só interface: nunca entra no save; navegar não grava nada
    vit: null,
    lojaMsg: null,          // aviso da última compra da Loja de itens: { id, txt } (na linha do item)
    // uso de um item (seção "Usar os itens"): { id, mountUid, skillId, passo: 'cavalo' | 'skill' | 'confirma' | 'fim', origem:
    // 'mochila' | 'ficha' } ou null. Pela Mochila ele nasce com a ficha do item (a gaveta "item:<id>"), que é o passo 'cavalo',
    // e vale para qualquer item dela; no 'fim', txt é o resultado, e aviso, o motivo do último toque que não deu certo; itemMsg: o aviso do último uso, em duas formas: { id, uid, origem, txt } (o resultado,
    // na linha do item ou na ficha) ou { passo: true, txt } (a gravação que falhou, no passo de confirmação). Zerados em
    // toda troca de tela
    item: null, itemMsg: null,
    estbComida: false,  // o painel do Alimentar aberto no Estábulo (as comidas da mochila); fecha ao trocar de tela
    pasto: null,        // { uids }: a tabela lugar -> uid da cena do Estábulo (pastoAtrib); volta ao começo ao trocar de tela
    diariaVer: false,   // "Ver os 7 dias" aberto no cartão da recompensa diária (Rancho); fecha ao trocar de tela
    diariaAberta: false,   // o cartão da Diária aberto sobre a cena do Rancho (a caixa de correio); fecha ao trocar de tela
    vagaConfirma: false,   // o painel "Comprar 1 vaga por P de Ouro?" da placa de vaga do pasto; fecha ao trocar de tela
    diaTela: null,      // o dia (hojeDia) do último desenho da tela: o dia que vira com o jogo aberto (diaVirou)
    motionKeep: null,   // "Recomeçar": a opção Animações passa para o save novo
    iniMarca: null, iniDetalhes: null, iniAjustes: false,   // a tela inicial (Entrada P1): a carta marcada, o "Ver detalhes" e os Ajustes
    joqueiKeep: null,   // e o jóquei também (padrão e capacete)
    // modo DEV (só com DEV_MODE): gaveta, confirmação do "Zerar" e valores armados para a próxima corrida
    // (ver a seção "Modo DEV"); grade: quantos degraus a grade da pista fica mais fina (2 = a do jogo; 0 = a antiga, a
    // da interface); solo: a corrida
    // solo de avaliação do galope que está na tela (null fora dela) e soloPref: as escolhas dela para a próxima
    dev: { aberto: false, ouroInf: true, cadencia: 'meio', grade: GRADE_PISTA, regiao: '', msg: '', f: null, confirmZerar: false, solo: null, soloPref: null }, devNext: null };
  var live = [];          // canvases animados da tela atual
  var raceView = null;
  var portraitQueue = [];

  // ===========================================================================
  // O dia (spec de itens §9) e o save de versão mais nova (§10)
  // ===========================================================================
  // O dia do jogo: a data local do aparelho em dias inteiros (Itens.diaLocal; o mês do Date vai de 0 a 11). É o
  // ÚNICO lugar do jogo que lê o relógio para as regras (diária e limites da loja). No modo DEV soma o deslocamento
  // da gaveta (guardado só no save de teste); o jogo de produção sai sem ele (build.mjs proíbe o nome do campo). st: o
  // save do deslocamento (padrão: o state).
  function hojeDia(st) {
    var d = new Date(), dia = IT.diaLocal(d.getFullYear(), d.getMonth(), d.getDate());
    /*@dev:inicio*/
    st = st || state;
    if (DEV_MODE && st) dia += inteiroOu(st.devDias, 0, -DEV_DIAS_MAX, DEV_DIAS_MAX);
    /*@dev:fim*/
    return dia;
  }
  // O "agora" do AFK, em minutos desde 1970, com fração (o relógio do aparelho, como o dia da diária): o ÚNICO lugar que lê
  // o relógio para as regras do AFK (o afk.js recebe o número). No modo DEV soma o deslocamento de dias da gaveta e o de
  // minutos do AFK (só no save de teste). st: o save do deslocamento (padrão: o state).
  function agoraMin(st) {
    var min = Date.now() / 60000;
    /*@dev:inicio*/
    st = st || state;
    if (DEV_MODE && st) min += inteiroOu(st.devDias, 0, -DEV_DIAS_MAX, DEV_DIAS_MAX) * 1440 + inteiroOu(st.devMin, 0, 0, DEV_MIN_MAX);
    /*@dev:fim*/
    return min;
  }
  // O dia virou com o jogo aberto (decisão 19 do controlador): sem temporizador, o dia só é conferido quando a aba volta a
  // ficar visível (visibilitychange, no start) e no começo de um toque (o clique delegado da tela). Se hojeDia() mudou desde
  // o último desenho, a tela é desenhada de novo (redesenhaDia) e esse toque não vale (o alvo era da tela de ontem). Nunca
  // na corrida nem no resultado (a corrida não para nem é redesenhada por isso), nem na tela de bloqueio ou sem save.
  function diaVirou() {
    return !!state && !saveBloqueado && ui.screen !== 'corrida' && ui.screen !== 'desafio' && ui.screen !== 'resultado' && ui.screen !== 'bloqueio' &&
      ui.diaTela !== null && hojeDia() !== ui.diaTela;
  }
  // a tela atual de novo, com a rolagem; o uso de um item aberto continua aberto e é conferido de novo (como com o save de
  // outra aba); o aviso da última compra ("Comprou 1 …") é de ontem e sai
  function redesenhaDia() {
    ui.lojaMsg = null;
    if (ui.item && (ui.screen === 'loja' || ui.screen === 'montaria')) itemPasso(); else rerenderKeepScroll();
    motivoVivo('Virou o dia: a tela foi atualizada.');
  }
  // Save gravado por uma versão mais nova do jogo: Number(v) > SAVE_VERSION (vale também "8" em texto, que o sanitize
  // leria como v7+; v ausente ou lixo dá NaN e segue o caminho de sempre do sanitize).
  function saveMaisNovo(s) {
    return !!s && typeof s === 'object' && Number(s.v) > SAVE_VERSION;
  }
  // Achou um save mais novo (na leitura ao abrir, no evento de outra aba, no estado do hot ou ao gravar): o jogo
  // larga o state (nada mais grava: persist() sai sem tocar na chave) e mostra só a tela de bloqueio, com o
  // "Recarregar". Não há volta sem recarregar a página.
  var saveBloqueado = false;
  // naCarga: chamado no start(), antes do primeiro desenho (o start desenha).
  function bloqueiaSaveNovo(naCarga) {
    saveBloqueado = true;
    state = null; ui.lobby = null; ui.pareoPronto = false; ui.pareoSozinho = null; ui.result = null; ui.notice = null; ui.montaria = null; ui.devNext = null; ui.vit = null;
    if (naCarga) ui.screen = 'bloqueio';
    else go('bloqueio');
  }
  function renderBloqueio() {
    return '<section class="tela tela--bloqueio" aria-labelledby="t-bloqueio">' +
      '<div class="caixa"><h1 class="titulo" id="t-bloqueio" tabindex="-1" data-foco>Save de uma versão mais nova</h1>' +
      '<p>O seu progresso foi salvo por uma versão mais nova do Galope Elemental. Esta página é de uma versão anterior e não vai abrir nem mudar esse save.</p>' +
      '<p>Atualize a página para jogar na versão nova. Nada foi apagado.</p>' +
      '<button type="button" class="btn btn--ouro btn--grande" data-acao="recarregar">Recarregar</button></div></section>';
  }

  // Outra aba gravou um save mais novo: adota e volta para um ponto seguro. Save de versão mais nova: bloqueio.
  function adoptExternal(raw) {
    if (saveBloqueado) return;
    if (saveMaisNovo(raw)) { bloqueiaSaveNovo(); return; }
    var s = sanitize(raw);
    if (!s && devHooks) s = devHooks.novoPerfil();   // perfil DEV apagado em outra aba: nasce de novo com a Brasa
    if (!s) {
      state = null; ui.lobby = null; ui.pareoPronto = false; ui.pareoSozinho = null; ui.result = null; ui.vit = null;
      iniZera(); go('inicial');
      return;
    }
    state = s;
    if (!(ui.screen === 'loja' && ui.item)) ui.gaveta = null;   // a lista aberta era do save de antes (a ficha do item fica e confere tudo de novo)
    ui.vit = null;   // a vitrine do Estábulo volta para a ativa do save adotado (o uid mostrado era do save de antes)
    if (ui.afk) { ui.afk.vivo = {}; ui.afk.ult = {}; ui.afk.coleta = null; ui.afk.confirmaPerda = false; }   // o treino AFK segue o save adotado
    // o resultado já mostrado continua válido (também os duelos de um desafio já gravado, a tela do duelo)
    if (ui.screen === 'corrida' || ui.screen === 'resultado' || ui.screen === 'desafio') return;
    ui.notice = 'O jogo foi atualizado em outra aba; este é o progresso mais recente.';
    ui.lobby = null; ui.pareoPronto = false; ui.pareoSozinho = null;
    // com o uso de um item aberto (escolha do cavalo, da skill ou a confirmação), a tela fica: ela é desenhada de novo com o
    // save adotado e confere tudo outra vez (o cavalo que saiu, virou o ativo com a sala aberta ou o item que acabou)
    if (ui.item && (ui.screen === 'loja' || ui.screen === 'montaria')) { itemPasso(); return; }
    // na subtela do ginásio, também: o preparo é desenhado de novo com o save adotado e confere tudo outra vez (o "Desafiar"
    // apagado com o motivo); o progresso que andou volta à trilha; o resumo de um desafio já gravado continua
    // (o aviso de uma gravação que falhou nesta aba sai: o save agora é o da outra aba)
    // (na Loja, a vitrine e a mochila se atualizam no lugar: o cartão confere o limite e o Ouro de novo)
    if (ui.screen === 'loja') { ui.item = null; ui.lojaMsg = null; rerenderKeepScroll(); return; }
    if (ui.screen === 'ginasio' && ui.gym) { ui.gym.msg = null; rerenderKeepScroll(); return; }
    go(ui.screen === 'inicial' ? 'inicial' : 'rancho');
  }

  // ===========================================================================
  // Canvas nítido (escala inteira em pixels de dispositivo)
  // ===========================================================================
  function setupCanvas(cv, artW, artH, cssScale) {
    var r = dpr();
    var k = Math.max(1, Math.round(cssScale * r));
    cv.width = artW * k;
    cv.height = artH * k;
    cv.style.width = (artW * k / r) + 'px';
    cv.style.height = (artH * k / r) + 'px';
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { ctx: ctx, k: k };
  }

  function iconHtml(element) {
    return iconeHtml('el-' + element, '<canvas class="icone" data-icon="' + esc(element) + '" aria-hidden="true"></canvas>');
  }

  // Retrato: baia com parede de tábuas e palha; cavalo parado (respira, pisca, abana o rabo,
  // descansa um posterior e abaixa a cabeça de vez em quando).
  var PORTRAIT_W = 48, PORTRAIT_H = 36;
  // opts.parado: um desenho só, sem animação (as linhas das gavetas);
  // opts.selo: moldura com o selo "Nv N" no canto (e, com opts.pontos > 0, o aviso "+N" dos pontos que sobram para
  // distribuir enquanto algum cabe: pontosQueCabem);
  // opts.jockey: montado (seda opts.silks, a sua por padrão; jóquei opts.joquei, o seu por padrão). Marcas e raridade
  // do cavalo sempre (opcoesVisuais).
  // opts.tamanho: 'pequeno' (linha do Estábulo) desenha na PORTRAIT_SCALE_PEQUENO, no lugar da PORTRAIT_SCALE. O canvas
  // sai do tamanho da escala: nunca é encolhido pelo CSS (fica nítido).
  function escalaRetrato(tamanho) {
    return tamanho === 'pequeno' ? PORTRAIT_SCALE_PEQUENO : PORTRAIT_SCALE;
  }
  // Na grade de pixel (etapa 1b da direção de arte, guia §2 e §7): o retrato tem um tamanho em pixels de arte e sai na
  // escala da grade (gradeS); o cavalo aparece 1:1 (1 pixel do molde = 1 pixel de arte) em todos os tamanhos.
  // Lote 96 (2026-12-06): o cavalo parado tem ~86 px de altura e ~85 de largura (era ~52 até as orelhas): a baia tem pelo
  // menos 92 de altura (eram 56 e 72).
  var RETRATO_ARTE = { normal: [112, 96], pequeno: [96, 92] };
  function setupCanvasGrade(cv, artW, artH) {
    var r = dpr(), k = gradeS || Math.max(1, Math.round(1.5 * r));
    cv.width = artW * k; cv.height = artH * k;
    cv.style.width = (artW * k / r) + 'px'; cv.style.height = (artH * k / r) + 'px';
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { ctx: ctx, k: k };
  }
  // O canvas na resolução de arte (um pixel do canvas = um pixel de arte), ampliado pelo CSS até o mesmo tamanho na tela
  // do setupCanvasGrade (image-rendering: pixelated: vizinho mais próximo, os mesmos pixels). Para os canvas que só copiam
  // um buffer de arte inteiro (mapa-múndi, trilha, cena de desafio): a cópia ampliada de 256 × 384 para ~1000 × 1500, a
  // cada quadro, sai da linha principal (era metade do custo do quadro e da troca de tela no celular simples) e a memória
  // cai k² vezes. Quem desenha recebe k = 1. A cena das abas continua na grade: o cavalo dela (efeito de raridade, sombra)
  // não sai igual desenhado a 1× e ampliado.
  function setupCanvasArte(cv, artW, artH) {
    var r = dpr(), k = gradeS || Math.max(1, Math.round(1.5 * r));
    cv.width = artW; cv.height = artH;
    cv.style.width = (artW * k / r) + 'px'; cv.style.height = (artH * k / r) + 'px';
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { ctx: ctx, k: 1 };
  }
  function portraitHtml(horse, opts) {
    opts = opts || {};
    var id = portraitQueue.length;
    portraitQueue.push({ horse: horse, opts: opts });
    var tam = opts.tamanho === 'pequeno' ? opts.tamanho : '';
    var cv = '<canvas class="retrato' + (tam ? ' retrato--' + tam : '') + '" data-retrato="' + id + '" role="img" aria-label="' +
      esc('Retrato de ' + horse.name) + '"></canvas>';
    if (!opts.selo) return cv;
    var pts = opts.pontos > 0 ? '<span class="pontos-livres pontos-livres--selo" title="' +
      esc((opts.pontos === 1 ? 'Sobra 1 ponto' : 'Sobram ' + opts.pontos + ' pontos') + ' para distribuir na seção Pontos') + '">+' + esc(opts.pontos) + '</span>' : '';
    return '<span class="retrato-moldura">' + cv + '<span class="selo-nivel">Nv ' + esc(horse.level) + '</span>' + pts + '</span>';
  }

  // Opções da parte 2a (spec 2026-11-12-cavalos-marcas) para o Sprites.drawHorse de qualquer cavalo (montaria,
  // modelo do catálogo ou rival): marcas (marcasDe), semente do padrão (Breed.hashChave da chave: o uid da montaria
  // ou o id do modelo; o rival usa o id do modelo, sem o sufixo da raia), jóquei ({ padrao, capacete }; null quando o desenho não tem jóquei), raridade e
  // movimento reduzido; e o porte da parte 2b (Breed.porteDe, com a mesma chave das marcas: o rival, cópia do modelo,
  // fica com o porte do modelo). Só desenho. Usada no retrato (estábulo, ficha, sala, Haras...), na corrida (com rastro:
  // true; o porte vai também às âncoras e à caixa do cavalo) e no pódio; quem desenha várias vezes calcula uma vez e
  // atualiza o `reduzido` a cada quadro.
  function opcoesVisuais(horse, joquei) {
    var chave = horse.uid || horse.id;
    // rival: o id da raia é id do modelo + '-b<n>'; a semente (e as manchas) vêm do modelo, como no Haras e no catálogo
    var sem = horse.uid ? chave : String(chave).replace(/-b\d+$/, '');
    return {
      marcas: marcasDe(horse.marcas, horse.templateId, chave), semente: BRD.hashChave(sem), joquei: joquei || null,
      raridade: horse.rarity, reduzido: reduced(), porte: BRD.porteDe(horse.porte, horse.templateId, chave),
      // pelagens genéticas (2026-12-07): só o cavalo com `genes` próprios (potro novo) tem a receita de desenho (pontas
      // pretas, rodado, crina do fenótipo); sem genes vem null e o desenho é o da `palette`, igual ao de sempre
      pelagem: PEL.receitaDe(horse)
    };
  }
  // copia as opções visuais (vis) para as opções de desenho (o) e devolve o
  function comVisuais(o, vis) {
    for (var k in vis) if (hasOwn(vis, k)) o[k] = vis[k];
    return o;
  }
  // O seu jóquei vale para todos os seus cavalos; os rivais têm o deles, da seed da sala e da raia j (índice em
  // L.racers): 1 sorteio para o padrão e 1 para o capacete. Calculado ao desenhar: a sala (salva ou não) não guarda.
  function joqueiDoJogador() { return state && state.joquei ? state.joquei : joqueiInicial(); }
  function joqueiDoCorredor(L, j) {
    if (L.racers[j].isPlayer) return joqueiDoJogador();
    var J = GD.JOQUEI, rng = RS.mulberry32(RS.hash2(L.seed, 0x4A4F0000 + j));
    var padrao = J.padroes[Math.floor(rng() * J.padroes.length)];
    return { padrao: padrao, capacete: J.capacetes[Math.floor(rng() * J.capacetes.length)] };
  }

  function drawStall(ctx, k, w, h, seed) {
    ctx.fillStyle = C.painel2; ctx.fillRect(0, 0, w * k, h * k);
    ctx.fillStyle = C.tabua;
    for (var y = 5; y < 31; y += 6) ctx.fillRect(0, y * k, w * k, k);
    for (var row = 0; row < 5; row++) {
      var off = (row * 13 + seed * 7) % 17;
      for (var x = off; x < w; x += 17) ctx.fillRect(x * k, (row * 6 + 6) * k, k, 5 * k);
    }
    // palha
    ctx.fillStyle = C.palha2; ctx.fillRect(0, 31 * k, w * k, (h - 31) * k);
    ctx.fillStyle = C.palha;
    for (var i = 0; i < 26; i++) {
      var px = (i * 11 + seed * 5) % w, py = 32 + (i * 7) % (h - 32);
      ctx.fillRect(px * k, py * k, 2 * k, k);
    }
    ctx.fillStyle = C.escuro; ctx.fillRect(0, 31 * k, w * k, k);
  }

  // 1º desenho dos retratos (fluidez da troca de tela): sai no 1º quadro depois da troca (requestAnimationFrame, antes da
  // pintura), só para os que estão na tela ou perto dela; os de fora da primeira dobra saem depois do 2º quadro, um por
  // tarefa, ou na hora em que entram na tela (o IntersectionObserver do laço). O 1º quadro pintado é o mesmo de antes: só o
  // desenho que ninguém vê ainda fica para depois. render() descarta os pendentes da tela anterior (adiadosGer).
  var ADIADO_MARGEM = 120;   // px além da borda da janela que já contam como "na tela"
  var adiados = [], adiadosGer = 0;
  function adiaDesenho(item, cv) {
    if (typeof window.requestAnimationFrame !== 'function') { item.draw(0); return; }
    cv.__adiado = item;
    adiados.push(item);
    if (adiados.length > 1) return;
    var g = adiadosGer;
    window.requestAnimationFrame(function () { if (g === adiadosGer) desenhaAdiadosNaTela(g); });
  }
  function desenhaAdiado(item) {
    if (!item.cv || item.cv.__adiado !== item) return;
    item.cv.__adiado = null;
    if (!item.drawn) item.draw(0);
  }
  function desenhaAdiadosNaTela(g) {
    var alt = window.innerHeight || document.documentElement.clientHeight || 0, resto = [];
    var lista = adiados, i, dentro = [];
    adiados = [];
    // primeiro todas as leituras (um layout só), depois os desenhos
    for (i = 0; i < lista.length; i++) {
      var r = lista[i].cv.getBoundingClientRect();
      if (r.bottom >= -ADIADO_MARGEM && r.top <= alt + ADIADO_MARGEM) dentro.push(lista[i]);
      else resto.push(lista[i]);
    }
    for (i = 0; i < dentro.length; i++) desenhaAdiado(dentro[i]);
    if (!resto.length) return;
    // os de fora da tela: depois do 2º quadro (a tela nova já pintada), um por tarefa
    function proximo() {
      var it = resto.shift();
      while (it && it.cv.__adiado !== it) it = resto.shift();
      if (!it) return;
      setTimeout(function () { if (g !== adiadosGer) return; desenhaAdiado(it); proximo(); }, 0);
    }
    window.requestAnimationFrame(function () { if (g === adiadosGer) proximo(); });
  }
  function hydrate(root) {
    var icons = root.querySelectorAll('canvas[data-icon]');
    for (var i = 0; i < icons.length; i++) {
      var cv = icons[i];
      var s = setupCanvas(cv, 10, 10, 2);
      SP.drawElementIcon(s.ctx, 0, 0, cv.getAttribute('data-icon'), s.k);
    }
    var ps = root.querySelectorAll('canvas[data-retrato]');
    for (var j = 0; j < ps.length; j++) {
      (function (cv) {
        var entry = portraitQueue[Number(cv.getAttribute('data-retrato'))];
        if (!entry) return;
        var o = entry.opts, horse = entry.horse;
        var dim = RETRATO_ARTE[o.tamanho === 'pequeno' ? 'pequeno' : 'normal'], RW = dim[0], RH = dim[1];
        var s = setupCanvasGrade(cv, RW, RH);
        var seed = (horse.name.charCodeAt(0) || 0) + (horse.name.length * 3);
        var phase = (seed % 10) * 0.37;
        var vis = opcoesVisuais(horse, o.jockey ? (o.joquei || joqueiDoJogador()) : null);
        var item = {
          drawn: false,
          draw: function (t) {
            var parado = o.parado || reduced();
            if (item.drawn && parado) return;
            item.drawn = true;
            drawStall(s.ctx, s.k, RW, RH, seed);
            // o molde 1:1 na grade, com os cascos na palha e o corpo no meio da baia (sem moldes, o desenho por código)
            vis.reduzido = parado;
            SP.drawHorse(s.ctx, Math.round((RW - 40) / 2) * s.k, (RH - 37) * s.k, comVisuais({
              palette: horse.palette, element: horse.element, idle: true, t: parado ? 0.5 : t + phase,
              scale: s.k, jockey: !!o.jockey, silks: o.silks || PLAYER_SILKS, chao: C.palha2,   // sombra na palha da baia
              quadro: { topo: 0, base: (RH - 3) * s.k, grade: s.k, centro: Math.round(RW / 2) * s.k }
            }, vis));
          }
        };
        if (o.parado) item.cv = cv; else vivo(item, cv);
        adiaDesenho(item, cv);
      })(ps[j]);
    }
    var perfis = root.querySelectorAll('canvas[data-perfil]');
    for (var q = 0; q < perfis.length; q++) drawProfileCanvas(perfis[q]);
    var podios = root.querySelectorAll('canvas[data-podio]');
    for (var z = 0; z < podios.length; z++) setupPodium(podios[z]);
    var cenas = root.querySelectorAll('canvas[data-cena]');
    for (var w = 0; w < cenas.length; w++) drawGinCena(cenas[w]);
    var abas = root.querySelectorAll('canvas[data-cena-aba]');
    for (var wa = 0; wa < abas.length; wa++) drawCenaAba(abas[wa]);
    var vits = root.querySelectorAll('canvas[data-vitrine]');
    for (var wv = 0; wv < vits.length; wv++) drawVitrine(vits[wv]);
    var fichas = root.querySelectorAll('canvas[data-ficha-cena]');
    for (var wc = 0; wc < fichas.length; wc++) drawFichaCena(fichas[wc]);
    var ranchos = root.querySelectorAll('canvas[data-rancho]');
    for (var wr = 0; wr < ranchos.length; wr++) drawRancho(ranchos[wr]);
    var casais = root.querySelectorAll('canvas[data-haras-cena]');
    for (var wh = 0; wh < casais.length; wh++) drawHaras(casais[wh]);
    var treinos = root.querySelectorAll('canvas[data-treino]');
    for (var wt = 0; wt < treinos.length; wt++) drawTreino(treinos[wt]);
    var barras = root.querySelectorAll('canvas[data-barra]');
    for (var wf = 0; wf < barras.length; wf++) drawPastoBarra(barras[wf]);
    var mundos = root.querySelectorAll('canvas[data-mapa-mundo]');
    for (var wn = 0; wn < mundos.length; wn++) drawMapaMundo(mundos[wn]);
    var mapas = root.querySelectorAll('canvas[data-mapa]');
    for (var wm = 0; wm < mapas.length; wm++) drawMapaTrilha(mapas[wm]);
  }

  // ===========================================================================
  // Fragmentos de UI
  // ===========================================================================
  // Elemento para mostrar: o do catálogo ou, para as skills gerais (element 'geral') e qualquer valor
  // desconhecido, o grupo "Geral" (ícone el-geral).
  var EL_GERAL = { id: 'geral', name: 'Geral' };
  function elementOf(element) { return hasOwn(GD.ELEMENTS, element) ? GD.ELEMENTS[element] : EL_GERAL; }
  function elementHtml(element) {
    var el = elementOf(element);
    return '<span class="el el--' + esc(el.id) + '">' + iconHtml(el.id) + esc(el.name) + '</span>';
  }
  // comMedalha: a medalha de 24 px (1:1 na grade) só na ficha do cavalo; nas linhas de lista e nas tabelas a pílula
  // vai só com o nome na cor da raridade (com a medalha, cada linha crescia ~30 px: etapa 4 da direção de arte)
  function rarityHtml(rarity, comMedalha) {
    var r = GD.RARITIES[rarity] || GD.RARITIES.comum;
    return '<span class="raridade raridade--' + esc(r.id) + '">' + (comMedalha ? raridadeIcone(r.id) : '') + esc(r.name) + '</span>';
  }
  function leagueHtml(rating) {
    var L = RS.leagueFor(rating), ic = ligaIcone(L.id);
    // com o ícone, o quadradinho colorido (::before) sai: o escudo faz o papel dele
    return '<span class="liga liga--' + esc(L.id) + (ic ? ' liga--icone' : '') + '">' + ic + 'Liga ' + esc(L.name) + '</span>';
  }
  // Barras até o teto único dos status (RaceSim.TUNING.statMax, 150) em 30 segmentos inteiros (cada um = 5
  // pontos): nada de meio segmento. b (opcional): o valor de antes; o que passa dele fica .extra (o rascunho).
  var BARRA_SEG = 30;
  function barHtml(v, b) {
    var porSeg = RS.TUNING.statMax / BARRA_SEG;
    var fill = clamp(Math.round(v / porSeg), 0, BARRA_SEG), base = b == null ? fill : clamp(Math.round(b / porSeg), 0, BARRA_SEG);
    var out = '';
    for (var i = 0; i < BARRA_SEG; i++) {
      var cls = '';
      if (i < Math.min(fill, base)) cls = 'on';
      else if (i < fill) cls = 'on extra';
      else if (i < base) cls = 'menos';
      out += '<i' + (cls ? ' class="' + cls + '"' : '') + '></i>';
    }
    return out;
  }
  function statsHtml(stats, baseStats) {
    var out = '<dl class="status">';
    STAT_KEYS.forEach(function (k) {
      var info = GD.STATS[k];
      var v = stats[k], b = baseStats ? baseStats[k] : v, d = v - b;
      var delta = d ? '<span class="delta ' + (d > 0 ? 'mais' : 'menos-t') + '">' + (d > 0 ? '+' : '−') + Math.abs(d) + '</span>' : '';
      out += '<dt title="' + esc(info.name + ': ' + info.desc) + '">' + statIcon(k) + '<span>' + esc(info.short) + '</span>' + ajudaBtn(k, info.name) + '</dt>' +
        '<dd><div class="barra barra--seg" role="img" aria-label="' + esc(info.name + ' ' + v) + '">' + barHtml(v, b) + '</div></dd>' +
        '<dd class="valor">' + v + delta + '</dd>';
    });
    return out + '</dl>';
  }
  // semNivel: o nível já está no selo do retrato (a linha diz só "XP")
  // quanto do nível já foi (0 a 100; 100 no nível máximo)
  function xpPct(level, xp) {
    return level >= (E.maxLevel || 50) ? 100 : clamp(xp / E.xpToLevel(level) * 100, 0, 100);
  }
  function xpHtml(level, xp, semNivel) {
    var need = E.xpToLevel(level);
    var maxed = level >= (E.maxLevel || 50);
    var pct = xpPct(level, xp);
    return '<div class="xp"><div class="xp-linha">' + (semNivel ? '<span>XP</span>' : '<span class="nivel">Nv ' + level + '</span>') + '<span>' +
      (maxed ? 'Nível máximo' : fmt(xp) + ' / ' + fmt(need) + ' XP') + '</span></div>' +
      '<div class="barra barra--xp" role="img" aria-label="' + esc('Experiência ' + Math.round(pct) + '%') + '"><i style="width:' + (Math.round(pct / 5) * 5) + '%"></i></div></div>';
  }
  // tam: tamanho do ícone (32 na aba Skills; 16 no resto)
  // rank (opcional, 1 a 5): o texto do efeito com os números do rank (RaceSim.skillDesc), as 5 marcas e o selo em
  // romano; extra (opcional): HTML a mais dentro do bloco (a linha do próximo rank)
  function skillHtml(id, tam, quando, rank, extra) {
    var sk = hasOwn(GD.SKILLS, id) ? GD.SKILLS[id] : null;
    if (!sk) return '';
    return '<div class="habilidade' + (rank >= GD.SKILL_RANKS.max ? ' habilidade--max' : '') + '">' +
      skillDicaHtml(id, { tam: tam, rank: rank, quando: quando, extra: extra }) + '</div>';
  }
  // ---- Skill em resumo, texto completo sob demanda (ajustes 1, 2026-11-23): na tela ficam o ícone, o nome, o rank e o
  // resumo curto (GameData.SKILLS[id].resumo, sem números); o texto completo (o efeito com os números do rank, quando ativa e
  // o próximo rank) fica num balão ligado ao gatilho por aria-describedby. Com o mouse (só em aparelho com hover) ou com o
  // foco do teclado ele aparece por cima, sem empurrar a tela; no toque (ou clique) o gatilho alterna aria-expanded e o
  // texto abre embaixo do resumo, como as explicações "ⓘ" (alternaDica). O balão está sempre no DOM: o leitor de tela lê a
  // descrição sem abrir nada.
  // o: { tam (16/32), rank, quando, extra (HTML a mais no balão), cabeca (HTML do topo quando o nome não pode ser o
  // gatilho, como na escolha do Cupom, onde o nome é o botão da ação: aí o gatilho é um "ⓘ" ao lado) }
  var dicaSeq = 0;
  function skillDicaHtml(id, o) {
    var sk = hasOwn(GD.SKILLS, id) ? GD.SKILLS[id] : null;
    if (!sk) return '';
    o = o || {};
    var rank = o.rank;
    return dicaAreaHtml({
      nome: sk.name, cabeca: o.cabeca,
      gatilho: '<b>' + skillIcone(id, o.tam || 16) + esc(sk.name) + (rank ? rankMarcasHtml(rank) : '') + '</b>',
      resumo: esc(sk.resumo || ''),
      balao: '<span class="habilidade-efeito">' + esc(rank ? RS.skillDesc(id, rank) : sk.desc) + '</span>' +
        (o.quando ? '<span class="habilidade-quando">' + esc(o.quando) + '</span>' : '') + (o.extra || '')
    });
  }
  // o bloco genérico (skill de vaga, skill de tipo, Garra): o.gatilho (HTML do botão) ou o.cabeca (HTML do topo, com o "ⓘ"
  // ao lado), o.nome (para o "Detalhes de …"), o.resumo e o.balao (HTML), o.resumoCls (classe a mais no resumo)
  function dicaAreaHtml(o) {
    var did = 'dica-' + (++dicaSeq);
    var attrs = ' data-dica aria-expanded="false" aria-describedby="' + did + '"';
    var topo = o.cabeca != null
      ? '<span class="skill-dica-topo">' + o.cabeca + '<button type="button" class="ajuda skill-dica-btn skill-dica-btn--i"' + attrs + ' aria-label="' + esc('Detalhes de ' + o.nome) + '" title="' + esc(o.nome) + '"></button></span>'
      : '<button type="button" class="ajuda skill-dica-btn"' + attrs + '>' + o.gatilho + '</button>';
    return '<span class="skill-dica-area">' + topo + '<span class="habilidade-resumo' + (o.resumoCls ? ' ' + o.resumoCls : '') + '">' + o.resumo + '</span>' +
      '<span class="skill-dica" id="' + did + '" role="tooltip">' + o.balao + '</span></span>';
  }
  // o toque (ou clique, ou Enter/Espaço) no gatilho: abre ou fecha o texto completo embaixo do resumo, sem re-renderizar
  function alternaDica(btn) {
    btn.setAttribute('aria-expanded', btn.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
  }
  // as 5 marcas do rank (cheias até o rank) e o algarismo romano; o leitor de tela lê "Rank III de V"
  var ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V'];   // o rank das skills na tela (1 a 5)
  function rankMarcasHtml(rank) {
    var max = GD.SKILL_RANKS.max, pips = '';
    for (var i = 1; i <= max; i++) pips += '<i class="rank-pip' + (i <= rank ? ' rank-pip--on' : '') + '"></i>';
    return '<span class="rank-marcas' + (rank >= max ? ' rank-marcas--max' : '') + '" role="img" aria-label="Rank ' + ROMANOS[rank] + ' de ' + ROMANOS[max] + '">' +
      '<span class="rank-romano" aria-hidden="true">' + ROMANOS[rank] + '</span>' + pips + '</span>';
  }
  // Porcentagem para texto: inteira quando é redonda, senão com uma casa ("44,5%").
  function pctTxt(x) {
    var v = Math.round(x * 1000) / 10;
    return (v === Math.round(v) ? String(v) : v.toFixed(1).replace('.', ',')) + '%';
  }
  // Quando cada skill de vaga ativa (o gatilho dela, GameData.SKILLS[id].trigger; sem sorteio: o gatilho aconteceu, ela
  // ativa), com os números da corrida (RaceSim.TUNING, e os do rank do cavalo) e, na arrancada final, o ponto da pista
  // deste cavalo (RaceSim.garraInfo). Cada skill ativa uma vez por corrida; as de bloco (blockScoped: Drift, Fôlego de
  // Montanha, Casco Firme), uma vez em cada curva ou subida.
  function skillQuandoTxt(id, m) {
    var sk = hasOwn(GD.SKILLS, id) ? GD.SKILLS[id] : null;
    if (!sk) return '';
    var t = sk.trigger, T = RS.TUNING, bloco = !!(sk.effect && sk.effect.blockScoped), q;
    var ef = RS.skillEffect(id, RS.rankOf(m, id));   // o marco do rank V pode mudar o gatilho (reta de 100 m, estamina a 35%)
    if (t === 'start') q = 'na largada';
    else if (t === 'straight') q = 'na 1ª reta de ' + (ef.minStraightM || T.straightMinM) + ' m ou mais (fora a da largada)';
    else if (t === 'curve') q = bloco ? 'ao entrar em cada curva' : 'ao entrar na 1ª curva';
    else if (t === 'curveExit') q = 'ao sair da 1ª curva';
    else if (t === 'hill') q = bloco ? 'ao entrar em cada subida' : 'ao entrar na 1ª subida';
    else if (t === 'lowStamina') q = 'quando a estamina cai a ' + pctTxt(ef.lowStaminaAt || T.lowStaminaAt);
    else if (t === 'final') q = 'na arrancada final, aos ' + pctTxt(RS.garraInfo(m).from) + ' da pista (junto com a Garra)';
    else if (t === 'dice') q = 'antes do 1º Dado da Sorte';
    else if (t.indexOf('weather:') === 0 && hasOwn(GD.WEATHERS, t.slice(8))) q = 'quando o clima for ' + GD.WEATHERS[t.slice(8)].name;
    else return '';
    return 'Ativa sempre: ' + q + (bloco ? '' : ' · 1 vez por corrida') + '.';
  }
  // "2 de 3 vagas · rank III, I" (linha da ficha) e "skills rank II" (a linha do resultado: o rank médio arredondado, o
  // mesmo número que vale para os bots; sem skill de vaga, nada)
  function skillsFichaTxt(h) {
    var slots = RS.rarityOf(h).skillSlots, ids = (h.skills || []).filter(function (id) { return hasOwn(GD.SKILLS, id); });
    return '<b>' + ids.length + '</b> de ' + slots + (slots === 1 ? ' vaga' : ' vagas') + (ids.length ? ' · rank ' + ids.map(function (id) { return ROMANOS[RS.rankOf(h, id)]; }).join(', ') : '');
  }
  function skillsRankTxt(h) {
    var ids = ((h && h.skills) || []).filter(function (id) { return hasOwn(GD.SKILLS, id); });
    return ids.length ? 'skills rank ' + ROMANOS[RS.botRank(h)] : '';
  }
  // O topo das skills de vaga: elas ativam sempre (sem sorteio), o ⓘ do rank e quantos Pergaminhos de técnica há.
  function skillRankTopoHtml() {
    var n = itemQtd('pergaminho');
    return '<div class="linha-meta rank-topo"><span>Skills de vaga: <strong>ativam sempre</strong>' + ajudaBtn('rank', 'o rank das skills') + '</span>' +
      '<span class="rank-tem">' + itemIconeHtml('pergaminho') + '<span class="sr">' + esc(GD.ITEMS.pergaminho.plural) + ': </span><b>' + fmt(n) + '</b></span></div>';
  }
  // A Garra deste cavalo (RaceSim.garraInfo, as contas da corrida, sem clima): onde a arrancada começa, a chance e o teto;
  // com a Arrancada Final, os números se ela ativar.
  function garraInfoHtml(m) {
    var g = RS.garraInfo(m), st = RS.computeStats(m), linhas = [];
    var vz = function (x) { return '×' + x.toFixed(2).replace('.', ','); };
    linhas.push('Sempre, 1 vez por corrida, aos ' + pctTxt(g.from) + ' da pista: velocidade máxima ' + vz(g.boost) + ' em média até a chegada' +
      (g.tipo ? ' (com a ' + RS.typeSkill(m).name + ')' : '') + '. A cada corrida ela vem mais fraca ou mais forte: de ' + vz(g.boostMin) + ' a ' + vz(g.boostMax) + '.');
    if (m.skills.indexOf('arrancada-final') >= 0 && hasOwn(GD.SKILLS, 'arrancada-final')) {
      var e = RS.skillEffect('arrancada-final', RS.rankOf(m, 'arrancada-final')), gb = RS.garraInfo(m, { boost: e.garraBoostBonus });
      linhas.push('Com a ' + GD.SKILLS['arrancada-final'].name + ': ' + vz(gb.boost) + ' em média.');
    }
    linhas.push('Mais Garra: começa antes e empurra mais.');
    // ajustes 1: o resumo à vista (onde a arrancada começa) e as linhas completas no balão
    return '<div class="habilidade habilidade--garra">' + dicaAreaHtml({
      nome: 'Garra', gatilho: '<b>' + iconeHtml('st-garra', '', 32) + 'Garra ' + st.garra + ' · todo cavalo tem</b>',
      resumo: esc('Arrancada final aos ' + pctTxt(g.from) + ' da pista'),
      balao: linhas.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('')
    }) + '</div>';
  }
  // Skill de tipo: vaga própria, sempre ativa, num terço da pista; o efeito já multiplicado pela força P
  // (RaceSim.typeSkill), os mesmos números que a simulação usa.
  var TERCOS = ['primeiro terço', 'terço do meio', 'último terço'];
  function num1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); }
  function tercoTxt(ts) { return TERCOS[clamp(Math.round(ts.zone[0] * 3), 0, 2)]; }
  function efeitoTipoTxt(ts, el) {
    var e = ts.effect, P = ts.power, out = [];
    // bloco 1b: os dois status do tipo valem × (1 + statMul·P) no terço (RaceSim.TYPE_STATS)
    if (e.statMul) {
      var nomes = (RS.TYPE_STATS[el] || []).map(function (k) { return GD.STATS[k].name; }).join(' e ');
      out.push(nomes + ' +' + num1(e.statMul * P * 100) + '%');
    }
    if (e.accelMult) out.push('+' + num1(e.accelMult * P * 100) + '% de aceleração');
    if (e.forcaAdd) out.push('+' + num1(e.forcaAdd * P * 100) + ' de Força' + (e.manAdd ? ' e de Manobra' : ''));
    if (e.drainCut) out.push('−' + num1(e.drainCut * P * 100) + '% de gasto de fôlego');
    if (e.speedMult) out.push('+' + num1(e.speedMult * P * 100) + '% de velocidade');
    if (e.staminaRestore) out.push('recupera ' + num1(e.staminaRestore * P * 100) + '% do fôlego ao entrar');
    return out.join(' · ');
  }
  // Efeito da skill de tipo em pontos de status para este cavalo (spec 1b §5 e §11): no terço, cada status do tipo
  // vale status × (1 + statMul·P), então ganha status × statMul·P, dos status atuais (sem o clima, que a corrida soma
  // por fora). "Velocidade e Aceleração +12 no 1º terço"; se os dois ganhos diferem, um número para cada status.
  // '' para skill sem statMul (chaves antigas, sem uso).
  var TERCO_ORD = ['1º', '2º', '3º'];
  function efeitoTipoPontosTxt(horse, ts) {
    var e = ts.effect, keys = e.statKeys || RS.TYPE_STATS[horse.element] || [];
    if (!e.statMul || !keys.length) return '';
    var st = RS.computeStats(horse), mul = e.statMul * ts.power;
    var ganhos = keys.map(function (k) { return Math.round(st[k] * mul); });
    var nomes = keys.map(function (k) { return GD.STATS[k].name; });
    var onde = ' no ' + TERCO_ORD[clamp(Math.round(ts.zone[0] * 3), 0, 2)] + ' terço';
    if (ganhos.every(function (g) { return g === ganhos[0]; })) return nomes.join(' e ') + ' +' + ganhos[0] + onde;
    return nomes.map(function (n, i) { return n + ' +' + ganhos[i]; }).join(' e ') + onde;
  }
  function vagaTipoHtml(horse) {
    var ts = RS.typeSkill(horse);
    if (!ts) return '';
    var el = elementOf(horse.element), def = GD.TYPE_SKILLS[horse.element];
    var pontos = efeitoTipoPontosTxt(horse, ts);
    // ajustes 1: o nome e o efeito em pontos (o resumo) à vista; a descrição e a intensidade no balão
    var forca = '<span class="vaga-tipo-forca">' + esc('Intensidade ×' + ts.power.toFixed(2).replace('.', ',')) + '</span>';
    return '<div class="vaga-tipo vaga-tipo--' + esc(el.id) + '"><span class="vaga-tipo-rotulo">Skill de tipo · sempre ativa' + ajudaBtn('skillTipo', 'a skill de tipo') + '</span>' +
      dicaAreaHtml({
        nome: ts.name, gatilho: '<b>' + skillIcone(ts.id, 32) + esc(ts.name) + '</b>',
        resumo: esc(pontos || ('Age no ' + tercoTxt(ts) + ' da pista')), resumoCls: pontos ? 'vaga-tipo-pontos' : '',
        balao: (pontos ? '<span>' + esc(def.desc) + '</span>' : '<span>' + esc('Age no ' + tercoTxt(ts) + ' da pista: ' + efeitoTipoTxt(ts, horse.element) + '.') + '</span>') + forca
      }) + '</div>';
  }
  function silkClass(r) { return r.isPlayer ? 'seda-voce' : 'seda-' + r.silkIdx; }
  function laneChip(r, i, extra) {
    return '<span class="raia ' + silkClass(r) + (extra ? ' ' + extra : '') + '" aria-label="Raia ' + (i + 1) + '">' + (i + 1) + '</span>';
  }

  // selo do conjunto (a partir de 3 peças, quando o bônus começa)
  function setBadgeHtml(gear) {
    if (!gear || !gear.set || !gear.set.id || gear.set.count < 3 || !hasOwn(GD.GEAR_SETS, gear.set.id)) return '';
    return '<span class="set-badge">' + esc(GD.GEAR_SETS[gear.set.id].name + ' ×' + gear.set.count) + '</span>';
  }
  // resumo do equipamento de uma montaria: um quadrinho por slot (+N ou vazio) e o selo do conjunto
  function gearSummaryHtml(mount) {
    var gear = gearOf(mount);
    var bySlot = {};
    gear.pieces.forEach(function (p) { bySlot[p.slot] = p; });
    var slots = GR.SLOTS.map(function (slot) {
      var p = bySlot[slot], info = GD.GEAR_SLOT_INFO[slot];
      if (!p) return '<span class="slot slot--vazio" title="' + esc(info.name + ': vazio') + '">' + iconeHtml('slot-' + slot, '') + '—</span>';
      return '<span class="slot slot--cheio" title="' + esc(GD.GEAR[p.id].name + ' +' + p.plus) + '">' + iconeHtml('slot-' + slot, '') + '+' + p.plus + '</span>';
    }).join('');
    return '<div class="slots" aria-label="Equipamento">' + slots + setBadgeHtml(gear) + '</div>';
  }

  // ===========================================================================
  // Navegação (+ botão Voltar do Android/navegador)
  // ===========================================================================
  // Tipos de tela: 'aba' (raiz, com cabeçalho e barra; não empilha histórico), 'sub' (com cabeçalho e barra;
  // empilha um estado e o Voltar devolve a ui.tab) e 'full' (tela cheia, sem casca).
  var SCREEN_KIND = { bloqueio: 'full', inicial: 'full', rancho: 'aba', estabulo: 'aba', correr: 'aba', expedicao: 'aba', loja: 'aba', haras: 'sub', montaria: 'sub', perfil: 'sub', ginasio: 'sub', afk: 'sub', bestiario: 'sub', forja: 'sub', largada: 'full', corrida: 'full', desafio: 'full', resultado: 'full' };
  // as 5 abas da barra (o handler 'aba' só abre as desta lista; o wiki lê esta linha). A Loja (itens e mochila, spec de
  // itens §6) fica sempre: o que é do equipamento dentro dela (peças e Pedras Negras) continua atrás do GEAR_ON. O Rancho
  // (plano 2026-12-20-rancho-a4) entrou no lugar do Haras, que virou subtela: abre pelo prédio dele e pelo Cruzar
  var ABAS = [{ id: 'rancho', icone: '🏡', rotulo: 'Rancho' }, { id: 'estabulo', icone: '🐴', rotulo: 'Estábulo' }, { id: 'correr', icone: '🏁', rotulo: 'Correr' }, { id: 'expedicao', icone: '🧭', rotulo: 'Expedição' }, { id: 'loja', icone: '🛒', rotulo: 'Loja' }];
  function abaVisivel(id) { return ABAS.some(function (a) { return a.id === id; }); }
  function kindOf(screen) { return hasOwn(SCREEN_KIND, screen) ? SCREEN_KIND[screen] : 'full'; }
  var guardPushed = false, ignorePop = false;
  // a rolagem é do jogo (go() volta ao topo; o "Voltar" da ficha rola até a linha do cavalo no Estábulo): o navegador não
  // a restaura por cima quando o history.back() do guarda volta à entrada da aba
  try { if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'; } catch (e) { /* ignora */ }
  function isRoot(screen) { return kindOf(screen) === 'aba' || screen === 'inicial' || screen === 'bloqueio'; }
  // A folha aberta numa aba (a ficha do item na Mochila) também precisa da guarda: sem ela, o voltar do aparelho sairia do
  // jogo. O history.back() que solta a guarda só anda depois: até o popstate dele (ignorePop), nada de novo entra no
  // histórico (senão o back levaria a guarda nova); ao chegar, confere de novo o que a tela de agora pede
  function folhaAberta() { return !!ui.gaveta && !!telaEl.querySelector('.gaveta-fundo'); }
  function syncHistory(screen) {
    var quer = !isRoot(screen) || folhaAberta();
    if (ignorePop) return;
    try {
      if (quer && !guardPushed) { window.history.pushState({ galope: 1 }, ''); guardPushed = true; }
      else if (!quer && guardPushed) { guardPushed = false; ignorePop = true; window.history.back(); }
    } catch (e) { guardPushed = false; ignorePop = false; }
  }
  window.addEventListener('popstate', function () {
    if (ignorePop) { ignorePop = false; syncHistory(ui.screen); return; }
    guardPushed = false;
    if (folhaAberta()) { gavetaFecha(); syncHistory(ui.screen); return; }   // o voltar fecha a folha e a tela fica (a guarda volta para o próximo); o painel fixo não é folha
    if (ui.screen === 'corrida') corridaAtual().voltar();
    else if (ui.screen === 'desafio') ginPulaTudo();   // o duelo já está pago: vale como "Pular para o resultado" (Ruling 23)
    // a ficha: fecha a seção aberta pelo menu, sai ou, com rascunho, pergunta; se ficou na ficha, o guarda do histórico é reposto
    else if (ui.screen === 'montaria' && state && ui.montaria) { fichaSaida('aparelho', null, true); syncHistory(ui.screen); }
    else if (!isRoot(ui.screen) && state) voltaDaSubtela();
  });

  // Toque duplo no "Largar!": o 2º toque não pode cair no "Pular" da corrida que acabou de abrir (com a Galmuri, a tela da
  // corrida ficou mais baixa e o "Pular" passou a ficar onde estava o "Largar!"). Um clique que é o 2º de um toque duplo
  // (event.detail ≥ 2) até PULAR_GUARDA_MS depois de a corrida abrir não pula; um toque de propósito no "Pular", por mais
  // rápido que seja, é um clique simples (detail 1) e vale, como o teclado (detail 0).
  // A guarda conta da hora em que o toque aconteceu (event.timeStamp) até a tela da corrida ficar desenhada (fim do go),
  // não da hora em que o clique é tratado: num aparelho lento a abertura da corrida (a simulação, o desenho e o 1º quadro)
  // passa de 1 s, e o 2º toque, que esperou na fila, chegava com mais de PULAR_GUARDA_MS e pulava a corrida (CI #32–#35).
  var PULAR_GUARDA_MS = 1000, corridaDesde = -Infinity;
  // o mesmo nas telas do desafio (preparo, duelo e resultado), onde o botão principal fica sempre no mesmo lugar: o 2º toque de um
  // toque duplo, até GIN_GUARDA_MS depois de a tela abrir, não aciona a tela que acabou de abrir (nem paga o desafio seguinte)
  var GIN_GUARDA_MS = 400, ginTelaDesde = -Infinity;
  // a hora do toque, na base do performance.now(); navegador antigo com timeStamp em ms desde 1970 (ou sem) usa o agora
  function horaDoToque(e) {
    var agora = performance.now(), t = e && e.timeStamp;
    return typeof t === 'number' && t > 0 && t <= agora + 1000 ? t : agora;
  }
  function go(screen) {
    var abreCorrida = screen === 'corrida' && ui.screen !== 'corrida';
    if (saveBloqueado) screen = 'bloqueio';   // a tela de bloqueio não tem saída (só o Recarregar)
    // sem o que mostrar, a navegação leva a um lugar que existe: sem duelo, o resultado (ou o Rancho); sem corrida, a aba
    // Correr (não acontece: só garante que a tela de corrida e a do duelo nunca são desenhadas vazias)
    if (screen === 'desafio' && !(ui.gym && ui.gym.ver && ui.gym.res && ui.gym.res.duelos[ui.gym.ver.k])) { if (ui.gym) ui.gym.ver = null; screen = ui.gym && ui.gym.res ? 'ginasio' : 'rancho'; }
    if (screen === 'corrida' && !corridaAtual().L) screen = state ? 'correr' : 'inicial';
    if (raceView && screen !== 'corrida') { raceView.destroy(); raceView = null; }
    /*@dev:inicio*/
    // a corrida solo de avaliação do galope só vive na tela de corrida (e a perna de lá volta ao padrão do jogo)
    if (DEV_MODE && screen !== 'corrida') { ui.dev.solo = null; if (SP.pernaDeLa) SP.pernaDeLa(2); }
    /*@dev:fim*/
    ui.gaveta = null;   // a gaveta é da tela que a abriu
    ui.item = null; ui.itemMsg = null;   // o uso de item aberto e o aviso dele não passam para outra tela
    ui.comidaMsg = null;   // nem o aviso da comida
    ui.estbComida = false;   // nem o painel do Alimentar (o Estábulo volta com ele fechado)
    ui.pasto = null;         // nem as trocas de lugar do pasto (spec do pasto §5.7: a cena recomeça do jeito inicial)
    ui.diariaAberta = false; // nem o painel da Diária
    ui.vagaConfirma = false; // nem a confirmação da vaga
    // treino AFK: a corrida assistida só vive na tela de corrida; a escolha do treino e os avisos, só na tela dele
    if (ui.afk && screen !== 'corrida') { window.clearTimeout(afkEsperaTimer); ui.afk.ver = null; }
    if (ui.afk && screen !== 'afk') { ui.afk.escolha = null; ui.afk.msg = null; ui.afk.coleta = null; ui.afk.confirmaPerda = false; }
    if (state && !saveBloqueado && screen !== 'corrida') afkConfere();   // cavalo que saiu do estábulo, fase que fechou: a vaga esvazia
    if (screen !== ui.screen) {
      ui.confirmReset = false; ui.confirmLiberar = null; ui.diariaVer = false; ui.codigo = null;
      // os moldes recoloridos saem só ao entrar e ao sair da corrida (ela enche o cache com os quadros do galope, que os
      // menus não usam, e não aproveita os deles). Entre os menus ficam: os mesmos cavalos voltam (Estábulo ↔ ficha ↔
      // Expedição) e repintar cada um a cada troca custava a maior parte do tempo dela (fluidez, 2026-11-25). Os caches
      // têm teto em bytes (LRU), então não crescem sem limite. Vindo da tela "Largar!", a limpeza já foi feita ao entrar
      // nela: o que ela aqueceu para a corrida fica (V1 da Fase 2).
      if ((screen === 'corrida' && ui.screen !== 'largada') || ui.screen === 'corrida' || screen === 'largada') SP.limparCacheMoldes();
      // saiu da tela "Largar!": o aquecimento dela acaba aqui (pronto ou não); ao voltar, a entrada limpa o cache e ele roda
      // de novo, mesmo para a mesma sala
      if (ui.screen === 'largada') aqueceLarg = null;
    }
    // voltar de uma sub-tela (Perfil, Montaria) para a mesma aba de origem preserva o estado da Loja
    var voltaMesmaAba = kindOf(ui.screen) === 'sub' && screen === ui.tab;
    // o Haras é subtela (aberto pelo prédio do Rancho ou pelo Cruzar do Estábulo; ui.harasDe diz de onde): o estado dele
    // é novo a cada entrada e continua enquanto o Perfil ou a ficha do potro, abertos de dentro dele, estão por cima
    // (ui.perfilSobre, ui.montariaSobre)
    var voltaAoHaras = screen === 'haras' && ((ui.screen === 'perfil' && ui.perfilSobre === 'haras') || (ui.screen === 'montaria' && ui.montariaSobre === 'haras'));
    if (screen === 'haras' && ui.screen !== 'haras' && !voltaAoHaras) ui.haras = newHaras();
    if (screen === 'perfil' && ui.screen !== 'perfil') ui.perfilSobre = ui.screen === 'haras' ? 'haras' : null;
    if (screen === 'montaria' && ui.screen !== 'montaria') ui.montariaSobre = ui.screen === 'haras' ? 'haras' : null;
    if (screen !== 'haras' && !(screen === 'perfil' && ui.perfilSobre === 'haras') && !(screen === 'montaria' && ui.montariaSobre === 'haras')) ui.harasDe = null;
    if (screen !== 'montaria') ui.montaria = null;   // sair da Montaria descarta o "Desfazer venda" e a confirmação
    // a trilha (e o detalhe da etapa) só vive na subtela do ginásio; os duelos de um desafio pago (ui.gym.ver) passam na
    // tela do duelo e na de corrida, e saem ao ir a qualquer outra tela
    var assiste = !!(ui.gym && ui.gym.ver) && (screen === 'corrida' || screen === 'desafio');
    if (screen !== 'bestiario') ui.bestiario = null;
    ui.exp = null;
    if (screen !== 'forja') ui.forja = null;
    if (screen !== 'ginasio' && !assiste) ui.gym = null;
    else if (!assiste && ui.gym) ui.gym.ver = null;
    // a Loja guarda o estado enquanto uma sub-tela aberta a partir dela está por cima
    if (screen !== 'loja' && !(kindOf(screen) === 'sub' && ui.tab === 'loja')) ui.loja = null;
    // entrar na aba Loja abre na parte Comprar (voltar de uma sub-tela aberta a partir dela mantém a parte)
    if (screen === 'loja' && ui.screen !== 'loja' && !voltaMesmaAba) { ui.lojaParte = 'comprar'; ui.lojaMsg = null; ui.loja = null; ui.moch = { fin: 'tudo', falta: false, de: null }; }
    if (screen !== 'perfil') { ui.perfilVer = null; ui.licencaAberta = false; }   // os Créditos só vivem dentro do Perfil
    if (kindOf(screen) === 'aba') ui.tab = screen;   // a barra de abas lê ui.tab
    ui.screen = screen;
    if (appEl) appEl.classList.toggle('app--corrida', screen === 'corrida');
    render();
    if (ui.screen === 'desafio' || ui.screen === 'ginasio') ginTelaDesde = performance.now();
    if (abreCorrida && ui.screen === 'corrida') corridaDesde = performance.now();   // a tela da corrida já desenhada (guarda do Pular)
    try { window.scrollTo(0, 0); } catch (e) { /* ignora */ }
    if (ui.screen === 'expedicao' || ui.screen === 'ginasio') expEnquadra();   // o mapa abre com o ginásio (ou a parada) da vez à vista
    var h = telaEl.querySelector('[data-foco]');
    if (h) { try { h.focus({ preventScroll: true }); } catch (e2) { h.focus(); } }
    syncHistory(screen);
  }
  // "Voltar" (ou o voltar do aparelho) de uma sub-tela (Montaria, Perfil) para a aba de origem. Da ficha para o Estábulo
  // o foco vai para o nome daquele cavalo no cartão (ou para o atalho Pontos ou Equipar que a abriu), com ele na cena (Estábulo E1; antes, o "Ver ficha" da vitrine e, antes
  // da V5, a linha dele), não para o título (3b, Review Focus 2), e a página rola só o que precisar para o botão aparecer (o scroll-padding desconta o cabeçalho e a barra de abas)
  function voltaDaSubtela() {
    // dos Créditos, de volta ao Perfil (foco no botão "Créditos")
    if (ui.screen === 'perfil' && ui.perfilVer) { ui.perfilVer = null; ui.licencaAberta = false; go('perfil'); focoNaLinha('perfil-creditos', 'creditos'); return; }
    // o Perfil aberto de dentro do Haras volta ao Haras, como estava
    if (ui.screen === 'perfil' && ui.perfilSobre === 'haras' && ui.haras) { go('haras'); return; }
    // a ficha do potro aberta do nascimento volta a ele, com o foco no "Ver a ficha" (sem o potro, liberado na ficha, ao piquete)
    if (ui.screen === 'montaria' && ui.montariaSobre === 'haras' && ui.haras) { go('haras'); focusAction('haras-ficha', null); return; }
    // o Haras volta para onde foi aberto: o Rancho (foco no prédio dele) ou o Estábulo (foco no Cruzar)
    if (ui.screen === 'haras') {
      var deH = ui.harasDe || ui.tab;
      go(deH);
      if (ui.screen === 'rancho') focoNoPredio('haras');
      else if (ui.screen === 'estabulo') focusAction('estb-cruzar', null);
      return;
    }
    // ginásio: do detalhe da etapa volta à trilha (foco na etapa); da trilha, à aba (foco no cartão do ginásio)
    // do resumo do desafio, à trilha (já atualizada), mostrando a etapa próxima como ao abrir
    if (ui.screen === 'ginasio' && ui.gym) {
      var gym = ui.gym;
      if (gym.res && gym.passo) { gym.passo = null; go('ginasio'); return; }   // da insígnia, à vitória (como o "Receber")
      if (gym.res) {
        gym.res = null; gym.etapa = null; gym.time = []; gym.msg = null; gym.sel = undefined;
        go('ginasio');
        if (telaEl.querySelector('[data-acao="ginasio-etapa"]')) focusAction('ginasio-etapa', null);   // sem etapa a jogar hoje, o foco fica no título
        return;
      }
      if (gym.etapa !== null) { var ie = gym.etapa; gym.etapa = null; gym.sel = ie; go('ginasio'); focusAction('ginasio-etapa', String(ie)); return; }
      go(ui.tab);
      if (ui.screen === 'expedicao') { focoNaLinha('ginasio-abrir', gym.id); mostraInteiro(document.activeElement); }
      return;
    }
    // treino AFK: da escolha do treino volta às vagas; das vagas e do bestiário, à Expedição (as vagas abertas pelo
    // "Treinar" do Estábulo voltam ao Estábulo, com o foco no "Treinar")
    if (ui.screen === 'afk' && ui.afk && ui.afk.escolha) {
      var Ev = ui.afk.escolha;
      if (Ev.passo === 2) { Ev.passo = 1; Ev.aba = Ev.gymId; Ev.msg = null; go('afk'); focoNaLinha('afk-esc-fase', Ev.gymId + ':' + Ev.etapa); return; }
      ui.afk.escolha = null; go('afk');
      if (!Ev.vagaFixa) return;
      if (state.afk.vagas[Ev.vaga].uid) focoNaLinha('gaveta-abrir', 'afk-vaga-' + Ev.vaga); else focoNaLinha('afk-escolher', String(Ev.vaga));
      return;
    }
    if (ui.screen === 'afk' && ui.tab === 'estabulo') { go('estabulo'); focoNaLinha('estb-treinar', vitMostrado().uid); return; }
    if (ui.screen === 'afk' && ui.tab === 'rancho') { go('rancho'); focoNoPredio('treino'); return; }
    if (ui.screen === 'forja' && ui.tab === 'loja') { go('loja'); mochFocoVolta(); return; }   // a Forja aberta pela Mochila
    if (ui.screen === 'afk' || ui.screen === 'bestiario' || ui.screen === 'forja') {
      var volta = ui.screen === 'bestiario' ? 'bestiario-abrir' : ui.screen === 'forja' ? 'forja-abrir' : 'afk-abrir';
      go('expedicao');
      focoNaLinha(volta, null);
      return;
    }
    var uid = ui.screen === 'montaria' && ui.montaria ? ui.montaria.uid : null, entrada = uid && ui.montaria.entrada;
    if (uid && ui.tab === 'estabulo' && state) vitEscolhe(uid);   // a cena mostra o cavalo da ficha que fechou
    go(ui.tab);
    if (ui.screen === 'loja') mochFocoVolta();
    if (!uid || ui.screen !== 'estabulo') return;
    // o botão do cartão que abriu a ficha: o Pontos, o Equipar ou o nome dele
    focoNaLinha(entrada === 'status' ? 'estb-pontos' : entrada === 'equip' ? 'estb-equipar' : 'montaria', uid);
  }
  // rola a página na hora (sem animação) só o que precisar para el ficar inteiro entre o cabeçalho fixo (com a faixa DEV
  // acima dele) e a barra de abas. A barra é a de baixo quando o topo dela está na metade de baixo da janela; senão é a
  // coluna da esquerda (900 px ou mais) e o limite é o fim da janela. Decide pela posição, não pela largura: com a barra de
  // rolagem clássica a barra de baixo fica mais estreita que a janela. Não mexe no foco; sem el, ou já inteiro, não rola.
  function mostraInteiro(el) {
    if (!el) return;
    var topoEl = document.querySelector('.app-topo'), abasEl = document.querySelector('.app-abas');
    var topo = topoEl ? topoEl.getBoundingClientRect().bottom : 0, base = window.innerHeight;
    if (abasEl) { var ab = abasEl.getBoundingClientRect(); if (ab.top > window.innerHeight / 2) base = ab.top; }
    if (el.closest('.exp-esq')) { el.scrollIntoView({ block: 'nearest' }); return; }   // no PC o mapa rola dentro da coluna dele
    // nas telas do mapa e nas sem cena (.exp-lisa), a barra presa embaixo também tapa (deitado ela fica ao lado do mapa, e não conta)
    var bar = el.closest('.mapa-palco, .exp-lisa:not(.exp-tela--pc)') && !el.closest('.exp-acao') && telaEl.querySelector('.exp-acao'), rb = bar && bar.getBoundingClientRect();
    if (rb && rb.left <= el.getBoundingClientRect().left && rb.top > topo) base = Math.min(base, rb.top);
    var r = el.getBoundingClientRect(), dy = 0;
    if (r.bottom > base) dy = r.bottom - base;
    if (r.top - dy < topo) dy = r.top - topo;   // mais alto que o espaço: o topo dele fica à vista
    if (dy) window.scrollTo({ top: window.scrollY + dy, left: 0, behavior: 'instant' });
  }
  // o foco no botão (acao, id) e a página rolando só o que precisar para ele aparecer
  function focoNaLinha(acao, id) {
    focusAction(acao, id);
    var el = document.activeElement;
    if (!el || el.getAttribute('data-id') !== id || !el.scrollIntoView) return;
    try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { el.scrollIntoView(false); }
  }

  // ---- Gaveta (peça comum): o painel de um assunto só, com o cabeçalho, o corpo que rola por dentro e, se houver, o rodapé preso ----
  // gavetaHtml é pura: desenha o que recebe e não lê ui.gaveta nem outro estado. titulo é texto, corpoHtml é HTML pronto. Três
  // modos, pelas opts:
  //   (nenhuma)  a folha que sobe de baixo, por cima da tela e da barra de abas: role dialog, com o fundo escuro. Uma por vez:
  //              ui.gaveta guarda qual está aberta, e a tela a desenha. Fecha no ✕, no fundo, com Esc, com o voltar do aparelho
  //              (popstate), ao trocar de tela (go) e com o save de outra aba (adoptExternal)
  //   fixa       o painel do PC, sempre aberto: sem fundo e sem ✕
  //   embutida   fica no fluxo da tela, que dá a altura e guarda o estado (não usa ui.gaveta): sem fundo e sem prender o Tab
  // e, em qualquer modo:
  //   fechar     { acao, id }: a ação do ✕, do fundo e do voltar (padrão: gaveta-fechar)
  //   voltar     na fixa, o texto do botão que faz a ação de fechar (volta ao conteúdo padrão do painel)
  //   tira       html no lugar do título à vista (o h2 fica só para o leitor de tela), antes do ✕
  //   pe         html do rodapé, fora da rolagem
  function gavetaHtml(id, titulo, corpoHtml, opts) {
    var o = opts || {}, f = o.fechar || { acao: 'gaveta-fechar' }, t = 'gaveta-t-' + esc(id), folha = !o.fixa && !o.embutida;
    var fecha = ' data-acao="' + esc(f.acao) + '"' + (f.id != null ? ' data-id="' + esc(f.id) + '"' : '');
    return (folha ? '<div class="gaveta-fundo"' + fecha + '></div>' : '') +
      '<section class="gaveta' + (o.fixa ? ' gaveta--fixa' : o.embutida ? ' gaveta--embutida' : '') + '"' + (folha ? ' role="dialog" aria-modal="true"' : o.fixa ? ' role="region"' : '') + ' data-gaveta="' + esc(id) + '" aria-labelledby="' + t + '">' +
      '<div class="gaveta-cab' + (o.tira ? ' gaveta-cab--tira' : '') + '">' + (o.fixa && o.voltar ? '<button type="button" class="gaveta-volta"' + fecha + '>' + esc(o.voltar) + '</button>' : '') +
        '<h2 class="' + (o.tira ? 'titulo sr' : 'gaveta-titulo') + '" id="' + t + '"' + (o.embutida ? '' : ' tabindex="-1"') + '>' + esc(titulo) + '</h2>' + (o.tira || '') +
        (o.fixa ? '' : '<button type="button" class="gaveta-x"' + fecha + ' aria-label="' + esc('Fechar ' + titulo) + '">✕</button>') + '</div>' +
      '<div class="gaveta-corpo">' + corpoHtml + '</div>' + (o.pe ? '<div class="gaveta-pe">' + o.pe + '</div>' : '') + '</section>';
  }
  // a gaveta de ui.gaveta na tela (a folha ou o painel fixo), nunca a embutida; e o título dela, que recebe o foco ao abrir
  function gavetaEl() { return telaEl.querySelector('.gaveta:not(.gaveta--embutida)'); }
  function gavetaTitulo() { var g = gavetaEl(); return g && g.querySelector('.gaveta-cab > h2'); }
  function gavetaFoco() {
    var h = gavetaTitulo();
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } }
  }
  function gavetaAbre(id, de) {
    var tinha = !!ui.gaveta;
    ui.gaveta = { id: id, de: de };
    rerenderKeepScroll();
    var g = gavetaEl();
    if (g && !tinha && !g.classList.contains('gaveta--fixa')) g.classList.add('gaveta--sobe');   // só ao abrir: os redesenhos com ela aberta não repetem a subida
    gavetaFoco();
    gavetaAbriu = performance.now();
  }
  var GAVETA_GUARDA_MS = 400, gavetaAbriu = -Infinity, gavetaFechou = -Infinity;   // quando a última abriu e fechou (a guarda do toque duplo, no clique da tela)
  function gavetaFecha() {
    var de = ui.gaveta && ui.gaveta.de;
    ui.gaveta = null;
    if (ui.screen === 'loja') { ui.item = null; ui.itemMsg = null; }   // a ficha do item e o uso dele são a mesma gaveta
    rerenderKeepScroll();
    if (de) focusAction(de.acao, de.id, de.n);
    // o item acabou e a célula saiu da grade: o foco fica no filtro aberto
    if (de && ui.screen === 'loja' && document.activeElement === document.body) focusAction('moch-fin', ui.moch.fin);
    gavetaFechou = performance.now();
  }
  // com a folha aberta: Esc fecha e o Tab dá a volta dentro dela
  document.addEventListener('keydown', function (e) {
    if (!ui.gaveta || !telaEl.querySelector('.gaveta-fundo')) return;
    if (e.target !== document.body && !telaEl.contains(e.target)) return;   // o foco está fora da tela do jogo (o painel DEV)
    if (e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      if (ui.screen === 'loja' && (e.repeat || mochEsc())) return;   // no uso de um item, o Esc volta um passo; segurado, não desce várias camadas
      gavetaFecha(); return;
    }
    if (e.key !== 'Tab') return;
    var g = gavetaEl(), a = document.activeElement;
    var els = g.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]');
    if (!els.length) { e.preventDefault(); return; }
    var pri = els[0], ult = els[els.length - 1], fora = !g.contains(a), vai = null;
    if (e.shiftKey ? fora || a === pri || a === gavetaTitulo() : fora || a === ult) vai = e.shiftKey ? ult : pri;
    if (vai) { e.preventDefault(); vai.focus(); }
  });
  // o cartão da Diária (Rancho) e a confirmação da vaga (Estábulo) fecham com Esc e com um toque fora deles (e fora do botão
  // que os abriu, que fecha no próprio toque)
  document.addEventListener('keydown', function (e) {
    if ((e.key !== 'Escape' && e.key !== 'Esc') || e.defaultPrevented) return;   // um Esc fecha uma camada só: outra já o usou
    if (ui.screen === 'rancho' && ui.diariaAberta) { e.preventDefault(); diariaFecha(); }
    else if (ui.screen === 'estabulo' && ui.vagaConfirma) { e.preventDefault(); vagaFecha(); }
  });
  document.addEventListener('click', function (e) {
    if ((ui.screen !== 'estabulo' && ui.screen !== 'rancho') || !e.target || !e.target.closest) return;
    var solto = !e.target.closest('button, a, input, select, textarea, [data-acao], [tabindex]');
    if (ui.screen === 'rancho' && ui.diariaAberta && !e.target.closest('#rancho-diaria') && !e.target.closest('.rancho-predio[data-id="diaria"]')) diariaFecha(solto);
    if (ui.screen === 'estabulo' && ui.vagaConfirma && !e.target.closest('#estb-vaga-painel') && !e.target.closest('.estb-vaga')) vagaFecha(solto);
  }, true);

  /*@dev:inicio*/
  // ===========================================================================
  // Modo DEV (DEV_MODE: ?dev=1 ou o build jogo-dev.html): perfil de teste, faixa no topo, botão "DEV" e gaveta
  // ---------------------------------------------------------------------------
  // - Save: SAVE_KEY = Dev.SAVE_KEY ('galope-elemental:dev'); o save real nunca é lido nem gravado.
  //   Perfil novo (ou apagado) nasce com a Brasa, sem a escolha inicial (devNovoPerfil). "Zerar perfil de
  //   teste" (confirmação em dois passos na gaveta: window.confirm não abre num iframe sem allow-modals) faz o
  //   mesmo (devZerarPerfil). O "Recomeçar com outro inicial" do Perfil volta à escolha, como no jogo real
  //   (devRecomecaEscolha, com a marca devEscolha).
  // - "Voltar ao jogo real" é um link para a página sem dev=1; no build jogo-dev.html vira um aviso curto.
  // - Ouro infinito (ui.dev.ouroInf, ligado por padrão): persist() chama Dev.refillGold.
  // - O painel cria cavalos fora das regras: sanitize aceita o templateId 'dev-<n>' e qualquer skill
  //   do catálogo (devTemplateId, validSkills); o estábulo cresce sem limite de vagas.
  // - Próxima corrida: ui.devNext = { seed, cond, wind } (cond = filtro de Dev.conditions,
  //   sem a sala; null = nada armado). buildLobby aplica seed e condições e grava L.dev = { wind } para a tela da
  //   corrida; settle limpa ui.devNext. O antigo "skills sempre ativam" saiu (toda skill já ativa quando o gatilho
  //   acontece); no lugar, a aba Cavalo escolhe o rank (I a V) de cada skill.
  // - A gaveta mora em #dev (fora de #tela): re-renderizar a tela não perde a rolagem dela; os campos
  //   ficam em ui.dev.f (lidos do DOM a cada mudança e antes de cada ação).
  // - Revisão do galope (2026-12-06): a "Corrida solo (avaliar galope)" (ver "Corrida solo de avaliação do galope",
  //   mais abaixo; também por ?dev=1&solo=1), a 4ª cadência "real" (RaceFx.passadasReais) e o seletor da grade da pista
  //   (ui.dev.grade). O jogo de produção não tem a corrida solo nem a cadência "real" (continua na "meio"); a grade da
  //   pista 2 degraus mais fina virou o padrão do jogo em 2026-12-06 (gradeDaPista, GRADE_PISTA), e o seletor do DEV
  //   ficou só para comparar com a −1 e com a antiga.
  // As funções puras (cavalo, peça, condições, vento, seed, Ouro) estão em dev.js.
  // ===========================================================================
  var DEV_SKILL_VAGAS = 5;   // selects de skill na gaveta (o máximo de vagas, Mítico)
  var DEV_MIN_MAX = SV.DEV_MIN_MAX;   // "AFK: avançar o relógio": deslocamento de 0 a 600.000 minutos (state.devMin, só no save de teste)
  var DEV_DIAS_MAX = SV.DEV_DIAS_MAX;   // "Avançar/Voltar 1 dia": deslocamento de −400 a 400 dias (state.devDias, só no save de teste)
  var devEl = null;
  if (DEV_MODE) {
    devEl = document.createElement('div');
    devEl.className = 'dev-painel';
    devEl.id = 'dev';
    devEl.setAttribute('role', 'region');
    devEl.setAttribute('aria-label', 'Modo DEV');
    (appEl || document.body).appendChild(devEl);
  }

  function devTemplateId(id) { return DEV_MODE && /^dev-\d{1,9}$/.test(String(id)); }

  // perfil de teste novo: a Brasa (com o Ouro infinito já aplicado); quem chama decide se grava
  function devNovoPerfil() {
    var st = newState('brasa');
    if (ui.dev.ouroInf) DV.refillGold(st);
    return st;
  }
  // "Recomeçar com outro inicial" (Perfil) no modo DEV, como no jogo real (pedido do Vinicius, 2026-11-18): o save de
  // teste é apagado e a tela volta à escolha do inicial. A marca em SAVE_KEY + ':escolha' segura a escolha se a aba
  // recarregar antes de escolher (sem ela, a abertura do DEV criaria a Brasa); o "Escolher" apaga a marca.
  // devEscolha(): a marca existe? devEscolha(true/false): põe ou tira.
  var DEV_ESCOLHA_KEY = SAVE_KEY + ':escolha';
  function devEscolha(liga) {
    try {
      if (liga === undefined) return window.localStorage.getItem(DEV_ESCOLHA_KEY) === '1';
      if (liga) window.localStorage.setItem(DEV_ESCOLHA_KEY, '1');
      else window.localStorage.removeItem(DEV_ESCOLHA_KEY);
    } catch (e) { /* sem armazenamento: vale só nesta aba */ }
    return false;
  }
  // depois de apagar o save de teste para a escolha: a gaveta, a próxima corrida armada e os campos voltam ao começo
  function devRecomecaEscolha() {
    ui.devNext = null; ui.dev.f = null; ui.dev.confirmZerar = false; ui.dev.aberto = false; ui.dev.msg = '';
    devEscolha(true);
  }
  // "Zerar perfil de teste" (gaveta) no modo DEV: o save de teste volta à Brasa, sem a escolha inicial; a opção
  // Animações e o jóquei continuam. Quem chama navega.
  function devZerarPerfil() {
    var motion = motionPref(), joquei = validJoquei(joqueiDoJogador());
    if (!wipeSave()) return;   // save de versão mais nova: tela de bloqueio
    state = devNovoPerfil(); ui.vit = null;
    state.settings.motion = motion;
    state.joquei = joquei;   // o jóquei continua, como no "Recomeçar" do jogo real
    ui.lobby = null; ui.pareoPronto = false; ui.pareoSozinho = null; ui.result = null; ui.devNext = null; ui.dev.f = null; ui.dev.confirmZerar = false; ui.confirmReset = false;
    persist();
    ui.dev.msg = 'Perfil de teste zerado: começa de novo com a Brasa.';
    ui.dev.aberto = false;        // a gaveta fecha (senão cobre a barra de abas); o aviso aparece no estábulo
    ui.notice = ui.dev.msg;
  }

  // condições da sala com o filtro do painel por cima; o que não foi forçado segue a sala normal
  function devCondicoes(f, base, seed) {
    var forced = DV.conditions(f, base), c = {}, k;
    for (k in base) if (hasOwn(base, k)) c[k] = base[k];
    for (k in forced) if (hasOwn(forced, k)) c[k] = forced[k];
    return RS.normalizeConditions(c, seed);
  }

  // cavalos prontos que o painel copia: os iniciais e os aluguéis do Haras
  function devProntos() {
    return GD.STARTERS.concat(GD.WILD_HORSES.filter(function (h) { return h.rarity !== 'mitico' && BRD.rentalPrice(h) != null; }));
  }

  // campos da gaveta (strings, como no DOM; checkboxes como booleanos)
  function devForm() {
    if (!ui.dev.f) {
      ui.dev.f = {
        pedras: null, redeas: null, 'mochila-torrao': null, 'mochila-estrela': null, 'mochila-cupom': null, 'mochila-manual': null, 'mochila-pergaminho': null,
        copiar: GD.STARTERS[0].id,
        slot: GR.SLOTS[0], conjunto: 'sol', rpeca: 'lendario', melhoria: '0', equipar: false,
        clima: '', piso: '', distancia: '', tracado: 'normal', blocos: '', vento: '', direcao: '1', seed: ''
      };
      devCavaloDaAtiva();
    }
    return ui.dev.f;
  }
  // o grupo Cavalo mostra a ativa (ao abrir, depois de criar/copiar/aplicar e em "Carregar a ativa")
  function devCavaloDaAtiva() {
    var f = ui.dev.f, a = activeMount();
    var pal = a.palette || DV.horseTemplate({ element: a.element }).palette;
    f.nome = a.name; f.elemento = a.element; f.raridade = a.rarity; f.sexo = a.sex;
    // genética toda 31: "Máximo"; senão "Por status" (trocar só as estrelas ou o nível não a apaga)
    var todo31 = STAT_KEYS.every(function (k) { return a.potential[k] === 31; });
    f.nivel = String(a.level); f.potencial = todo31 ? 'max' : 'cada'; f.estrelas = String(RS.starsOf(a));
    // genética por status (vale com "Genética: por status") e pontos distribuídos, da ativa
    var al = RS.validAlloc(a, a.alloc);
    STAT_KEYS.forEach(function (k) { f['gen-' + k] = String(a.potential[k]); f['pt-' + k] = String(al[k]); });
    for (var i = 0; i < DEV_SKILL_VAGAS; i++) { f['skill' + i] = a.skills[i] || ''; f['rank' + i] = String(a.skills[i] ? RS.rankOf(a, a.skills[i]) : 1); }
    f.coat = pal.coat.toLowerCase(); f.coatshade = pal.coatShade.toLowerCase();
    f.mane = pal.mane.toLowerCase(); f.accent = pal.accent.toLowerCase();
    var mk = marcasDe(a.marcas, a.templateId, a.uid);
    f.cara = mk.cara; f.patas = String(mk.patas); f.corpo = mk.corpo;
    f.porte = BRD.porteDe(a.porte, a.templateId, a.uid);
  }
  // caixas que agem na hora (não são campos de formulário): o Ouro infinito e a redistribuição grátis da ativa
  var DEV_CAIXAS_NA_HORA = { ouroinf: 1, respecfree: 1 };
  function devLerCampos() {
    var f = devForm();
    if (!devEl) return f;
    Array.prototype.forEach.call(devEl.querySelectorAll('[data-dev-campo]'), function (el) {
      var k = el.getAttribute('data-dev-campo');
      if (!hasOwn(DEV_CAIXAS_NA_HORA, k)) f[k] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return f;
  }
  function devCavaloEscolhido(f) {
    var skills = [];
    for (var i = 0; i < DEV_SKILL_VAGAS; i++) if (f['skill' + i]) skills.push(f['skill' + i]);
    var gen = {}, pts = {};
    STAT_KEYS.forEach(function (k) { gen[k] = f['gen-' + k]; pts[k] = f['pt-' + k]; });
    return {
      name: f.nome, element: f.elemento, rarity: f.raridade, sex: f.sexo,
      potential: f.potencial === 'max' ? 'max' : f.potencial === 'cada' ? gen : Number(f.potencial), skills: skills,
      grau: f.estrelas, alloc: pts,
      palette: { coat: f.coat, coatShade: f.coatshade, mane: f.mane, accent: f.accent },
      marcas: { cara: f.cara, patas: f.patas, corpo: f.corpo },
      porte: f.porte
    };
  }
  // o rank escolhido para cada skill da gaveta: { id: 1..5 } (o Itens.sanearRanks corta o que não vale)
  function devRanks(f) {
    var out = {};
    for (var i = 0; i < DEV_SKILL_VAGAS; i++) if (f['skill' + i]) out[f['skill' + i]] = Math.floor(Number(f['rank' + i])) || 1;
    return out;
  }
  // pontos do template (inteiros ≥ 0) cortados pelo teto de 150 e pelo custo, com os pontos do nível da instância
  function devAplicaPontos(m, tpl) { m.alloc = RS.validAlloc(m, tpl.alloc); }
  function devNivel(f) { return clamp(Math.floor(Number(f.nivel)) || 1, 1, MAX_LEVEL); }
  function devDescreveCavalo(m) {
    return m.name + ' (' + GD.RARITIES[m.rarity].name + ', ' + GD.ELEMENTS[m.element].name + ', Nv ' + m.level + ')';
  }

  // entra no estábulo (sem limite de vagas no perfil DEV) e vira a ativa
  function devAdicionaCavalo(m) {
    state.mounts.push(m);
    state.stableSlots = Math.max(state.stableSlots, state.mounts.length);
    state.activeId = m.uid;
  }

  // "Próxima corrida": filtro dos campos -> ui.devNext (ou null se nada foi pedido)
  function devArmar(f) {
    var cond = {}, erros = [];
    if (f.clima) cond.weather = f.clima;
    if (f.piso) cond.surface = f.piso;
    if (f.distancia) cond.distance = Number(f.distancia);
    if (f.tracado === 'curvas' || f.tracado === 'subidas') cond.tracado = f.tracado;
    else if (f.tracado === 'lista') {
      var lista = String(f.blocos || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
      if (DV.conditions({ tracado: lista }).blocks) cond.tracado = lista;
      else erros.push('lista de blocos inválida (use reta, curva e subida, até 12)');
    }
    var seed = DV.parseSeed(f.seed);
    if (seed == null && String(f.seed || '').trim()) erros.push('seed inválida (inteiro de 0 a 4294967295)');
    var wind = f.vento ? DV.wind({ intensity: f.vento, dir: Number(f.direcao) }) : null;
    var hasCond = false;
    for (var k in cond) if (hasOwn(cond, k)) hasCond = true;
    var dv = (hasCond || seed != null || wind)
      ? { seed: seed, cond: hasCond ? cond : null, wind: wind } : null;
    return { next: dv, erros: erros };
  }
  function devResumoArmado(dv) {
    if (!dv) return 'Nada armado: a próxima sala segue o normal.';
    var p = [], c = dv.cond || {};
    if (c.weather) p.push('clima ' + GD.WEATHERS[c.weather].name);
    if (c.surface) p.push('piso ' + GD.SURFACES[c.surface].name);
    if (c.distance) p.push(DV.conditions({ distance: c.distance }).distance + ' m');
    if (c.tracado === 'curvas') p.push('mais curvas');
    else if (c.tracado === 'subidas') p.push('mais subidas');
    else if (Array.isArray(c.tracado)) p.push('blocos ' + c.tracado.join(' '));
    if (dv.wind) p.push('vento ' + dv.wind.intensity + (dv.wind.dir > 0 ? ' →' : ' ←'));
    if (dv.seed != null) p.push('seed ' + dv.seed);
    return 'Armado para a próxima corrida: ' + p.join(' · ') + '.';
  }
  // a sala aberta na tela reflete o que acabou de ser armado (o resultado ainda não existe)
  function devAtualizaSala() {
    if (ui.screen === 'largada' && ui.lobby && !ui.lobby.sim && state.pending) ui.lobby = buildLobby(state.pending);
  }

  // ---- HTML da gaveta ----
  function devOpcoes(list, sel) {
    return list.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(sel) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('');
  }
  function devSelect(campo, rotulo, list, sel) {
    return '<label class="dev-campo" for="dev-' + campo + '"><span class="rotulo">' + esc(rotulo) + '</span>' +
      '<select id="dev-' + campo + '" data-dev-campo="' + campo + '">' + devOpcoes(list, sel) + '</select></label>';
  }
  function devEntrada(campo, rotulo, attrs, val) {
    return '<label class="dev-campo" for="dev-' + campo + '"><span class="rotulo">' + esc(rotulo) + '</span>' +
      '<input id="dev-' + campo + '" data-dev-campo="' + campo + '" ' + attrs + ' value="' + esc(val == null ? '' : val) + '"></label>';
  }
  function devCheck(campo, rotulo, on) {
    return '<label class="dev-check" for="dev-' + campo + '"><input type="checkbox" id="dev-' + campo + '" data-dev-campo="' + campo + '"' +
      (on ? ' checked' : '') + '><span>' + esc(rotulo) + '</span></label>';
  }
  function devBotao(acao, texto, cls) {
    return '<button type="button" class="btn btn--pequeno' + (cls ? ' ' + cls : '') + '" data-acao="' + acao + '">' + esc(texto) + '</button>';
  }
  function devGrupo(id, titulo, corpo) {
    return '<section class="caixa dev-grupo" aria-labelledby="dev-g-' + id + '"><h3 class="titulo" id="dev-g-' + id + '">' + esc(titulo) + '</h3>' + corpo + '</section>';
  }
  function devListaDe(obj, nome) {
    return Object.keys(obj).map(function (k) { return [k, nome ? nome(obj[k]) : obj[k].name]; });
  }

  function devGavetaHtml() {
    var f = devForm();
    var nomeDe = function (o) { return o.name; };
    var elementos = devListaDe(GD.ELEMENTS, nomeDe), raridades = devListaDe(GD.RARITIES, nomeDe);
    var vagas = GD.RARITIES[f.raridade] ? GD.RARITIES[f.raridade].skillSlots : 1;
    var potenciais = [['max', 'Máximo (31)'], ['cada', 'Por status (abaixo)']];
    for (var pv = 31; pv >= 0; pv--) potenciais.push([String(pv), String(pv)]);
    var skillOpts = [['', '— vazia —']].concat(Object.keys(GD.SKILLS).map(function (id) {
      var sk = GD.SKILLS[id];
      return [id, sk.name + ' · ' + elementOf(sk.element).name];
    }));
    var skillSel = '';
    var rankOpts = [1, 2, 3, 4, 5].map(function (r) { return [String(r), 'Rank ' + ROMANOS[r]]; });
    for (var i = 0; i < DEV_SKILL_VAGAS; i++) skillSel += devSelect('skill' + i, 'Skill ' + (i + 1), skillOpts, f['skill' + i]) + devSelect('rank' + i, 'Rank da skill ' + (i + 1), rankOpts, f['rank' + i] || '1');
    var prontos = devProntos().map(function (h) {
      return [h.id, h.name + ' (' + GD.RARITIES[h.rarity].name + ', ' + GD.ELEMENTS[h.element].name + ', Nv ' + (h.level || 1) + ')'];
    });
    var raridadesPeca = Object.keys(GE.price).map(function (r) { return [r, GD.RARITIES[r].name]; });
    var melhorias = [];
    for (var mv = 0; mv <= GE.plusMax; mv++) melhorias.push([String(mv), '+' + mv]);
    // marcas da montaria (parte 2a), com nomes sem símbolos. Os ids do save não mudam (malhado, pintado, ruao; patas 0–4):
    // só o nome mostrado segue o desenho de hoje — pampa, manta, rosilho e os calçados (CALCADO_ROT)
    var MARCA_NOMES = { nenhuma: 'Sem marca', estrela: 'Estrela', listra: 'Listra', frente: 'Frente branca',
      malacara: 'Malacara', liso: 'Liso', malhado: 'Pampa', pintado: 'Manta', ruao: 'Rosilho',
      leopardo: 'Leopardo', oveiro: 'Oveiro', salpico: 'Salpico' };
    var marcaOpts = function (gene) {
      return GD.MARCAS[gene].map(function (v) {
        return [String(v), gene === 'patas' ? CALCADO_ROT[v] || String(v) : MARCA_NOMES[v] || String(v)];
      });
    };
    // porte da montaria (parte 2b): os nomes do GameData, sem símbolos
    var porteOpts = GD.PORTES.valores.map(function (p) { return [p, GD.PORTES.nomes[p]]; });
    var distancias = [['', '— da sala —']];
    for (var dd = 1000; dd <= 2400; dd += 100) distancias.push([String(dd), dd + ' m']);

    var moedas = devGrupo('moedas', 'Moedas',
      devCheck('ouroinf', 'Ouro infinito (volta a ' + fmt(DV.GOLD_INF) + ' depois de cada gasto)', ui.dev.ouroInf) +
      '<div class="dev-campos">' + devEntrada('pedras', 'Pedras Negras', 'type="number" min="0" max="1000000" inputmode="numeric"', f.pedras != null ? f.pedras : state.pedras) +
        '<div class="dev-acoes dev-acoes--base">' + devBotao('dev-pedras', 'Definir Pedras') + '</div></div>' +
      // Rédeas novas (bloco 1b §9): pagam a redistribuição depois da primeira; no jogo normal vêm no 7º dia da diária
      '<div class="dev-campos">' + devEntrada('redeas', 'Rédeas novas', 'type="number" min="0" max="' + REDEAS_MAX + '" inputmode="numeric"', f.redeas != null ? f.redeas : state.redeas) +
        '<div class="dev-acoes dev-acoes--base">' + devBotao('dev-redeas', 'Definir Rédeas') + '</div></div>' +
      '<div class="dev-acoes">' + devBotao('dev-ouro', '+' + fmt(1000) + ' Ouro') + '</div>');

    // Itens e dia (spec de itens §12): a mochila, o deslocamento do dia (só no save de teste) e zerar a diária e os limites
    var desloc = inteiroOu(state.devDias, 0, -DEV_DIAS_MAX, DEV_DIAS_MAX);
    var itensDia = devGrupo('itensdia', 'Itens e dia',
      '<div class="dev-campos">' + MOCHILA_IDS.map(function (id) {
        var v = f['mochila-' + id];
        return devEntrada('mochila-' + id, GD.ITEMS[id].name, 'type="number" min="0" max="' + GD.BAG_MAX + '" inputmode="numeric"', v != null ? v : state.mochila[id]);
      }).join('') + '</div>' +
      '<div class="dev-acoes">' + devBotao('dev-mochila', 'Definir mochila') + '</div>' +
      '<p class="nota" id="dev-dia">Dia do jogo: ' + (desloc === 0 ? 'o do aparelho' : (desloc > 0 ? '+' : '−') + Math.abs(desloc) + (Math.abs(desloc) === 1 ? ' dia' : ' dias') + ' do aparelho') +
        ' (de −' + DEV_DIAS_MAX + ' a +' + DEV_DIAS_MAX + '; só no save de teste).</p>' +
      '<div class="dev-acoes">' + devBotao('dev-dia-menos', 'Voltar 1 dia') + devBotao('dev-dia-mais', 'Avançar 1 dia') + '</div>' +
      '<div class="dev-acoes">' + devBotao('dev-zerar-diaria', 'Zerar diária e limites') + '</div>');

    // Ginásios (spec dos ginásios §15): a etapa de cada trilha (5 = as cinco vencidas, com a insígnia), liberar a revanche
    // de hoje nos três e zerar o progresso (o contador de desafios fica: as seeds dos desafios nunca se repetem)
    var etapasGin = [];
    for (var ge = 0; ge <= 5; ge++) etapasGin.push([String(ge), ge === 0 ? '0 (nenhuma vencida)' : ge === 5 ? '5 (insígnia)' : ge + ' vencida' + (ge > 1 ? 's' : '')]);
    var ginasios = devGrupo('ginasios', 'Ginásios',
      '<p class="nota">Etapas vencidas de cada trilha; a 5ª é o líder e dá a insígnia (o bônus da conta vale na hora).</p>' +
      '<div class="dev-campos">' + GD.GYM_ORDER.map(function (id) {
        var v = f['gin-' + id];
        return devSelect('gin-' + id, GD.GYMS[id].name + ' (' + GD.ELEMENTS[GD.GYMS[id].element].name + ')', etapasGin, v != null ? v : String(state.ginasios[id].etapa));
      }).join('') + '</div>' +
      '<div class="dev-acoes">' + devBotao('dev-gin-etapas', 'Definir etapas') + devBotao('dev-gin-revanche', 'Liberar revanche') +
        devBotao('dev-gin-zerar', 'Zerar ginásios', 'btn--perigo') + '</div>');

    // Treino AFK (spec do AFK): o relógio do treino (só anda para a frente, em minutos, no save de teste), as vitórias que
    // liberam as dificuldades e os itens que caem
    var dMin = inteiroOu(state.devMin, 0, 0, DEV_MIN_MAX);
    var afkDev = devGrupo('afk', 'Treino AFK',
      '<p class="nota" id="dev-afk-relogio">Relógio do treino: ' + (dMin ? '+' + afkTempoTxt(dMin) + ' do aparelho' : 'o do aparelho') + ' (só no save de teste).</p>' +
      '<div class="dev-acoes">' + devBotao('dev-afk-2min', 'Avançar 2 min') + devBotao('dev-afk-2h', 'Avançar 2 h') + devBotao('dev-afk-9h', 'Avançar 9 h') + '</div>' +
      '<div class="dev-acoes">' + devBotao('dev-afk-vitorias', '+50 vitórias nas fases liberadas') + devBotao('dev-afk-itens', '+20 de cada item do treino') +
        devBotao('dev-afk-zerar', 'Zerar treino AFK', 'btn--perigo') + '</div>');

    var cavalo = devGrupo('cavalo', 'Cavalo',
      '<p class="nota">Cria um cavalo novo (entra no estábulo sem limite de vagas e vira a ativa) ou substitui a ativa (status, skills, cores, marcas e porte; mantém equipamento e cruzas).</p>' +
      '<div class="dev-campos dev-campos--1">' + devEntrada('nome', 'Nome', 'type="text" maxlength="16" autocomplete="off"', f.nome) + '</div>' +
      '<div class="dev-campos">' +
        devSelect('elemento', 'Elemento', elementos, f.elemento) + devSelect('raridade', 'Raridade', raridades, f.raridade) +
        devSelect('sexo', 'Sexo', [['m', 'Macho'], ['f', 'Fêmea']], f.sexo) +
        devEntrada('nivel', 'Nível (1–' + MAX_LEVEL + ')', 'type="number" min="1" max="' + MAX_LEVEL + '" inputmode="numeric"', f.nivel) +
        devSelect('potencial', 'Genética', potenciais, f.potencial) +
        devSelect('estrelas', 'Estrelas', [['1', '1 estrela'], ['2', '2 estrelas'], ['3', '3 estrelas']], f.estrelas) +
      '</div>' +
      '<p class="nota">Genética por status (0–31, com "Genética: por status") e pontos distribuídos (cortados pelo teto de 150 e pelo custo por faixa, com os pontos do nível; a Sorte não recebe pontos).</p>' +
      '<div class="dev-campos dev-campos--4">' + STAT_KEYS.map(function (k) {
        return devEntrada('gen-' + k, 'Gen. ' + GD.STATS[k].short, 'type="number" min="0" max="31" inputmode="numeric"', f['gen-' + k]);
      }).join('') + '</div>' +
      '<div class="dev-campos dev-campos--4">' + STAT_KEYS.map(function (k) {
        return devEntrada('pt-' + k, 'Pontos ' + GD.STATS[k].short, 'type="number" min="0" max="' + RS.TUNING.statMax + '" inputmode="numeric"', f['pt-' + k]);
      }).join('') + '</div>' +
      '<p class="nota">Skills: qualquer uma do catálogo; ' + GD.RARITIES[f.raridade in GD.RARITIES ? f.raridade : 'comum'].name + ' usa até ' + vagas + '.</p>' +
      '<div class="dev-campos dev-campos--1">' + skillSel + '</div>' +
      '<div class="dev-campos dev-campos--4">' +
        devEntrada('coat', 'Pelagem', 'type="color"', f.coat) + devEntrada('coatshade', 'Sombra', 'type="color"', f.coatshade) +
        devEntrada('mane', 'Crina', 'type="color"', f.mane) + devEntrada('accent', 'Detalhe', 'type="color"', f.accent) +
      '</div>' +
      '<div class="dev-campos">' +
        devSelect('cara', 'Marca na cara', marcaOpts('cara'), f.cara) + devSelect('patas', 'Calçados', marcaOpts('patas'), f.patas) +
        devSelect('corpo', 'Pelagem do corpo', marcaOpts('corpo'), f.corpo) + devSelect('porte', 'Porte', porteOpts, f.porte) +
      '</div>' +
      '<div class="dev-acoes">' + devBotao('dev-criar', 'Criar cavalo', 'btn--ouro') + devBotao('dev-aplicar', 'Aplicar na ativa') + devBotao('dev-carregar', 'Carregar a ativa') + '</div>' +
      '<div class="dev-campos dev-campos--1">' + devSelect('copiar', 'Copiar cavalo pronto (iniciais e aluguéis do Haras)', prontos, f.copiar) + '</div>' +
      '<div class="dev-acoes">' + devBotao('dev-copiar', 'Copiar para o estábulo') + devBotao('dev-niveis', '+10 níveis (ativa)') + devBotao('dev-cruz', '+1 cruzamento (ativa)') + devBotao('dev-devolver', 'Devolver pontos (ativa)') + '</div>' +
      // redistribuição grátis do cavalo ativo (mount.respecFree): vale na hora, como o Ouro infinito
      devCheck('respecfree', 'Redistribuição grátis (' + activeMount().name + ', ativa)', activeMount().respecFree === true));

    var itens = devGrupo('itens', 'Itens',
      '<p class="nota">Qualquer peça do catálogo, inclusive Lendária (só no perfil DEV). Comum e Mágico são peças soltas; Raro e Lendário usam o conjunto.' +
        ' As peças só valem no treino AFK: não entram na corrida valendo nem no Poder.' + '</p>' +
      '<div class="dev-campos">' +
        devSelect('slot', 'Slot', GR.SLOTS.map(function (sl) { return [sl, GD.GEAR_SLOT_INFO[sl].name]; }), f.slot) +
        devSelect('conjunto', 'Conjunto', devListaDe(GD.GEAR_SETS, nomeDe), f.conjunto) +
        devSelect('rpeca', 'Raridade', raridadesPeca, f.rpeca) + devSelect('melhoria', 'Melhoria', melhorias, f.melhoria) +
      '</div>' + devCheck('equipar', 'Equipar na ativa', f.equipar) +
      '<div class="dev-acoes">' + devBotao('dev-peca', 'Dar peça') + devBotao('dev-conjunto', 'Conjunto completo (5 peças)') + '</div>');

    var corrida = devGrupo('corrida', 'Próxima corrida',
      '<p class="nota">Vale só para a próxima corrida; campo vazio segue a sala normal.</p>' +
      '<div class="dev-campos">' +
        devSelect('clima', 'Clima inicial', [['', '— da sala —']].concat(devListaDe(GD.WEATHERS, nomeDe)), f.clima) +
        devSelect('piso', 'Piso', [['', '— da sala —']].concat(devListaDe(GD.SURFACES, nomeDe)), f.piso) +
        devSelect('distancia', 'Distância', distancias, f.distancia) +
        devSelect('tracado', 'Traçado', [['normal', 'Da sala'], ['curvas', 'Mais curvas'], ['subidas', 'Mais subidas'], ['lista', 'Lista de blocos']], f.tracado) +
      '</div>' +
      '<div class="dev-campos dev-campos--1">' + devEntrada('blocos', 'Lista de blocos (traçado "Lista")', 'type="text" autocomplete="off" placeholder="reta curva subida reta"', f.blocos) + '</div>' +
      '<div class="dev-campos">' +
        devSelect('vento', 'Vento', [['', '— sorteado —']].concat(DV.WIND_INTENSITIES.map(function (w) { return [w, w.charAt(0).toUpperCase() + w.slice(1)]; })), f.vento) +
        devSelect('direcao', 'Direção do vento', [['1', '→ Direita'], ['-1', '← Esquerda']], f.direcao) +
        devEntrada('seed', 'Seed', 'type="text" inputmode="numeric" autocomplete="off" placeholder="da sala"', f.seed) +
      '</div>' +
      // a cadência do galope (guia de integração, Regra 12), para comparar as 3 opções; o jogo usa a do meio (Vinicius,
      // 2026-11-24)
      '<div class="dev-campos dev-campos--1">' + devSelect('cadencia', 'Cadência do galope', [['meio', 'Meio-termo (padrão do jogo)'],
        ['natural', 'Natural (casco patina)'], ['casada', 'Casada com o chão (casco não patina; pernas bem mais rápidas)'],
        ['real', 'Real (2,0 a 2,6 passadas por segundo, como um cavalo de verdade; casco patina mais)']], ui.dev.cadencia) + '</div>' +
      // a grade da pista (revisão do galope, 2026-12-06): o jogo usa a −2 (dois degraus mais fina que a da interface, o
      // cavalo menor na tela sem perder nitidez; nunca abaixo de 2 pixels do aparelho por pixel de arte). Aqui dá para
      // comparar com a −1 e com a antiga (a da interface). Fica até mudar
      '<div class="dev-campos dev-campos--1">' + devSelect('grade', 'Grade da pista (tamanho do cavalo na tela)', [['2', '−2 (padrão do jogo)'],
        ['1', '−1 (um degrau mais fina)'], ['0', 'Normal (antiga: a grade da interface)']], String(ui.dev.grade)) + '</div>' +
      // o cenário das corridas (só desenho; a animação ambiente de cada região): fica até mudar de novo
      '<div class="dev-campos dev-campos--1">' + devSelect('regiao', 'Cenário das corridas', [['', 'O da pista (padrão do jogo)']].concat(
        Object.keys(window.__REGIOES || {}).map(function (r) { return [r, (window.__REGIOES[r] && window.__REGIOES[r].nome) || r]; })), ui.dev.regiao) + '</div>' +
      '<p class="dev-armado' + (ui.devNext ? ' dev-armado--on' : '') + '" id="dev-armado">' + esc(devResumoArmado(ui.devNext)) + '</p>' +
      '<div class="dev-acoes">' + devBotao('dev-armar', 'Armar', 'btn--ouro') + devBotao('dev-limpar', 'Limpar') + '</div>');

    // Perfil: "Zerar perfil de teste" em dois passos, na própria gaveta (volta à Brasa; o "Recomeçar" do Perfil volta à escolha), e
    // "Voltar ao jogo real" (a página sem dev=1; no build de teste jogo-dev.html, um aviso: não há para onde voltar)
    var acoes = [];
    if (!ui.dev.confirmZerar) acoes.push(devBotao('dev-zerar', 'Zerar perfil de teste', 'btn--perigo'));
    if (!DEV_BUILD) {
      var parts = window.location.search.replace(/^\?/, '').split('&').filter(function (q) { return q && q !== 'dev=1'; });
      var realUrl = window.location.pathname + (parts.length ? '?' + parts.join('&') : '') + window.location.hash;
      acoes.push('<a class="btn btn--pequeno dev-real" href="' + esc(realUrl) + '">Voltar ao jogo real</a>');
    }
    var perfil = devGrupo('perfil', 'Perfil',
      '<p class="nota">O perfil de teste fica em "' + esc(DV.SAVE_KEY) + '"; o save do jogo real não é lido nem gravado aqui.</p>' +
      (ui.dev.confirmZerar
        ? '<div class="confirma" role="group" aria-label="Confirmar zerar o perfil de teste"><span>Zerar o perfil de teste? Cavalos, peças e progresso do save DEV voltam ao começo (o save do jogo real não é tocado).</span>' +
          devBotao('dev-zerar-sim', 'Sim, zerar', 'btn--perigo') + devBotao('dev-zerar-nao', 'Cancelar') + '</div>'
        : '') +
      (acoes.length ? '<div class="dev-acoes">' + acoes.join('') + '</div>' : '') +
      (DEV_BUILD ? '<p class="nota dev-real-aviso">Este é o build de teste; abra o jogo normal.</p>' : ''));

    // Corrida solo de avaliação do galope (revisão do galope, 2026-12-06): o primeiro grupo da gaveta
    var soloG = devGrupo('solo', 'Avaliar o galope',
      '<p class="nota">Uma corrida só com ' + esc(activeMount().name) + ' (a ativa), numa reta de terra com sol, para olhar o galope: porte, ciclo, câmera lenta, pausa e quadro a quadro. Só desenho: não gasta nem ganha nada e não grava o save.</p>' +
      '<div class="dev-acoes">' + devBotao('dev-solo', 'Corrida solo (avaliar galope)', 'btn--ouro') + '</div>');

    return '<div class="dev-gaveta" id="dev-gaveta" role="region" aria-labelledby="dev-titulo">' +
      '<div class="dev-cabeca"><h2 class="titulo" id="dev-titulo" tabindex="-1">Modo DEV</h2>' + devBotao('dev-fechar', 'Fechar') + '</div>' +
      '<p class="' + (ui.dev.msg ? 'aviso' : 'sr') + '" role="status" id="dev-msg">' + esc(ui.dev.msg) + '</p>' +
      soloG + moedas + itensDia + ginasios + afkDev + cavalo + itens + corrida + perfil +
    '</div>';
  }

  // Faixa (sempre), botão DEV (fora da corrida) e gaveta (aberta). Guarda a rolagem e o foco da gaveta.
  function renderDev() {
    if (!devEl) return;
    var semBotao = ui.screen === 'corrida' || !state;
    if (semBotao) ui.dev.aberto = false;
    var g = devEl.querySelector('.dev-gaveta'), top = g ? g.scrollTop : 0;
    var ae = document.activeElement, foco = null;
    if (ae && ae !== devEl && devEl.contains(ae)) {
      foco = ae.id ? '#' + ae.id : (ae.getAttribute('data-acao') ? '[data-acao="' + ae.getAttribute('data-acao') + '"]' : null);
    }
    var armado = !!ui.devNext;
    var html = '<div class="dev-faixa">MODO DEV — save de teste</div>';
    if (!semBotao) {
      html += '<button type="button" class="btn btn--pequeno dev-botao' + (armado ? ' dev-botao--armado' : '') + '" data-acao="dev-abrir"' +
        ' aria-expanded="' + ui.dev.aberto + '" aria-controls="dev-gaveta">DEV' +
        (armado ? '<span aria-hidden="true"> ●</span><span class="sr"> (próxima corrida armada)</span>' : '') + '</button>';
      if (ui.dev.aberto) html += devGavetaHtml();
    }
    devEl.innerHTML = html;
    g = devEl.querySelector('.dev-gaveta');
    if (g) g.scrollTop = top;
    var el = foco ? devEl.querySelector(foco) : null;
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  }
  function devFoca(sel) {
    var el = devEl && devEl.querySelector(sel);
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  }

  // Ação do painel que mexeu no save: grava (com o Ouro infinito) e redesenha a tela e a gaveta.
  function devGrava(msg) {
    var s0 = state;
    ui.dev.msg = msg;
    persist();
    if (state !== s0) return;   // outra aba gravou um save mais novo: adoptExternal já navegou
    if (ui.lobby && !ui.lobby.sim) refreshPlayerEntry(ui.lobby);
    rerenderKeepScroll();
  }

  function devAcao(acao) {
    var f = devLerCampos(), a = activeMount(), m, tpl;
    switch (acao) {
      case 'dev-solo':
        devSoloAbre(); break;
      case 'dev-ouro':
        state.gold += 1000;
        devGrava('+' + fmt(1000) + ' Ouro.'); break;
      case 'dev-pedras': {
        var pv = Math.floor(Number(f.pedras));
        if (String(f.pedras).trim() === '' || !isFinite(pv)) { ui.dev.msg = 'Pedras: digite um número.'; renderDev(); break; }
        state.pedras = clamp(pv, 0, 1e6); f.pedras = null;
        devGrava('Pedras Negras: ' + fmt(state.pedras) + '.'); break;
      }
      case 'dev-redeas': {
        var rv = Math.floor(Number(f.redeas));
        if (String(f.redeas).trim() === '' || !isFinite(rv)) { ui.dev.msg = 'Rédeas: digite um número.'; renderDev(); break; }
        state.redeas = clamp(rv, 0, REDEAS_MAX); f.redeas = null;
        devGrava('Rédeas novas: ' + fmt(state.redeas) + '.'); break;
      }
      case 'dev-mochila': {
        var mq = {};
        for (var mi = 0; mi < MOCHILA_IDS.length; mi++) {
          var mv = String(f['mochila-' + MOCHILA_IDS[mi]] == null ? state.mochila[MOCHILA_IDS[mi]] : f['mochila-' + MOCHILA_IDS[mi]]).trim();
          if (mv === '' || !isFinite(Number(mv))) { mq = null; break; }
          mq[MOCHILA_IDS[mi]] = clamp(Math.floor(Number(mv)), 0, GD.BAG_MAX);
        }
        if (!mq) { ui.dev.msg = 'Mochila: digite um número em cada item.'; renderDev(); break; }
        MOCHILA_IDS.forEach(function (id) { state.mochila[id] = mq[id]; f['mochila-' + id] = null; });
        devGrava('Mochila: ' + MOCHILA_IDS.map(function (id) { return fmt(mq[id]) + ' ' + GD.ITEMS[id].name; }).join(', ') + '.'); break;
      }
      case 'dev-dia-mais':
      case 'dev-dia-menos':
        state.devDias = clamp(inteiroOu(state.devDias, 0, -DEV_DIAS_MAX, DEV_DIAS_MAX) + (acao === 'dev-dia-mais' ? 1 : -1), -DEV_DIAS_MAX, DEV_DIAS_MAX);
        devGrava('Dia do jogo: ' + (state.devDias > 0 ? '+' : state.devDias < 0 ? '−' : '') + Math.abs(state.devDias) + ' dia(s) do aparelho.'); break;
      case 'dev-gin-etapas': {
        var ge2 = {};
        for (var gi = 0; gi < GD.GYM_ORDER.length; gi++) {
          var gid = GD.GYM_ORDER[gi], gv = Number(f['gin-' + gid] == null ? state.ginasios[gid].etapa : f['gin-' + gid]);
          ge2[gid] = inteiroOu(gv, state.ginasios[gid].etapa, 0, 5);
          f['gin-' + gid] = null;
        }
        GD.GYM_ORDER.forEach(function (id) { state.ginasios[id].etapa = ge2[id]; });
        devGrava('Ginásios: ' + GD.GYM_ORDER.map(function (id) { return GD.ELEMENTS[GD.GYMS[id].element].name + ' ' + ge2[id] + '/5'; }).join(', ') + '.'); break;
      }
      case 'dev-afk-2min':
      case 'dev-afk-2h':
      case 'dev-afk-9h': {
        var mais = acao === 'dev-afk-2min' ? 2 : acao === 'dev-afk-2h' ? 120 : 540;
        state.devMin = clamp(inteiroOu(state.devMin, 0, 0, DEV_MIN_MAX) + mais, 0, DEV_MIN_MAX);
        devGrava('Relógio do treino AFK: +' + afkTempoTxt(mais) + '.');
        if (state && afkNaTela()) afkTick();   // a tela do treino acerta o tempo na hora
        break;
      }
      case 'dev-afk-vitorias': {
        var libs = AF.liberadas(state.ginasios, state.afk.vitorias);
        libs.forEach(function (fid) { state.afk.vitorias[fid] = (state.afk.vitorias[fid] || 0) + 50; });
        devGrava(libs.length ? '+50 vitórias em ' + libs.length + (libs.length === 1 ? ' fase' : ' fases') + ' do treino AFK.' : 'Nenhuma fase liberada: vença uma etapa de ginásio (grupo Ginásios).'); break;
      }
      case 'dev-afk-itens':
        AFK_IDS.forEach(function (id) { state.mochila[id] = Math.min(GD.ITEMS[id].cap, itemQtd(id) + 20); });
        devGrava('+20 de cada item do treino AFK na mochila.'); break;
      case 'dev-afk-zerar':
        state.afk = AF.sanear({ vagas: state.afk.vagas.map(function (v) { return { contador: v.contador }; }) }, afkCtx());
        if (ui.afk) { ui.afk.vivo = {}; ui.afk.ult = {}; ui.afk.resumo = null; ui.afk.coleta = null; }
        devGrava('Treino AFK zerado: vagas vazias, baú, vitórias e bestiário limpos (os contadores das vagas ficam).'); break;
      case 'dev-gin-revanche':
        GD.GYM_ORDER.forEach(function (id) { state.ginasios[id].revDia = null; f['gin-' + id] = null; });
        devGrava('Revanche liberada hoje nos três ginásios.'); break;
      case 'dev-gin-zerar':
        state.ginasios = GN.sanear(null, 0);
        GD.GYM_ORDER.forEach(function (id) { f['gin-' + id] = null; });
        devGrava('Ginásios zerados: nenhuma etapa vencida.'); break;
      case 'dev-zerar-diaria':
        state.diaria = { prox: 0, ciclos: 0, ultimo: null };
        state.lojaItens = lojaItensVazia();
        devGrava('Diária no dia 1 para resgatar e limites da loja zerados.'); break;
      case 'dev-niveis': {
        var alvo = Math.min(MAX_LEVEL, a.level + 10), need = 0;
        for (var dl = a.level; dl < alvo; dl++) need += E.xpToLevel(dl);
        need -= a.xp;
        if (need > 0) applyXp(a, need, 9000000 + state.breedCounter);
        devCavaloDaAtiva();
        devGrava(a.name + ' está no nível ' + a.level + '.'); break;
      }
      case 'dev-cruz':
        a.breedLeft = Math.min(4, a.breedLeft + 1);
        devGrava(a.name + ' tem ' + a.breedLeft + ' cruza(s).'); break;
      case 'dev-devolver':
        a.alloc = zeroAlloc();
        devCavaloDaAtiva();
        devGrava(a.name + ': ' + RS.freePoints(a) + ' ponto(s) livre(s) para distribuir.'); break;
      case 'dev-criar':
        tpl = DV.horseTemplate(devCavaloEscolhido(f), state.nextUid);
        m = instanceFromTemplate(tpl, 'm' + state.nextUid);
        m.skillRanks = IT.sanearRanks(m.skills, devRanks(f));
        m.level = devNivel(f); m.xp = 0;
        devAplicaPontos(m, tpl);
        state.nextUid += 1;
        devAdicionaCavalo(m);
        devCavaloDaAtiva();
        devGrava('Criado: ' + devDescreveCavalo(m) + '. Agora é a ativa.'); break;
      case 'dev-aplicar':
        tpl = DV.horseTemplate(devCavaloEscolhido(f), uidNum(a.uid));
        a.name = tpl.name; a.element = tpl.element; a.rarity = tpl.rarity; a.sex = tpl.sex; a.grau = tpl.grau;
        a.level = devNivel(f); a.xp = 0;
        a.skills = tpl.skills.slice(); a.skillRanks = IT.sanearRanks(a.skills, devRanks(f)); a.potential = clone(tpl.potential); a.palette = clone(tpl.palette);
        delete a.genes;   // a cor escolhida à mão vale pela palette: sem genes próprios (ao cruzar, são lidos da cor)
        a.marcas = clone(tpl.marcas);
        a.porte = tpl.porte;
        devAplicaPontos(a, tpl);
        devCavaloDaAtiva();
        devGrava('Ativa substituída: ' + devDescreveCavalo(a) + '.'); break;
      case 'dev-carregar':
        devCavaloDaAtiva();
        ui.dev.msg = 'Campos com os dados da ativa.'; renderDev(); break;
      case 'dev-copiar':
        tpl = devProntos().filter(function (h) { return h.id === f.copiar; })[0];
        if (!tpl) break;
        m = instanceFromTemplate(tpl, 'm' + state.nextUid);
        m.level = clamp(tpl.level || 1, 1, MAX_LEVEL); m.xp = 0;
        state.nextUid += 1;
        devAdicionaCavalo(m);
        devCavaloDaAtiva();
        devGrava('Copiado: ' + devDescreveCavalo(m) + '. Agora é a ativa.'); break;
      case 'dev-peca':
      case 'dev-conjunto': {
        var slots = acao === 'dev-peca' ? [f.slot] : GR.SLOTS.slice();
        if (acao === 'dev-conjunto' && (f.rpeca === 'comum' || f.rpeca === 'magico')) {
          ui.dev.msg = 'Conjunto completo: escolha Raro ou Lendário (Comum e Mágico não têm conjunto).'; renderDev(); break;
        }
        var ids = slots.map(function (sl) { return DV.itemId({ slot: sl, set: f.conjunto, rarity: f.rpeca }); });
        if (ids.some(function (id) { return !id; })) { ui.dev.msg = 'Essa peça não existe no catálogo.'; renderDev(); break; }
        var plus = clamp(Math.floor(Number(f.melhoria)) || 0, 0, GE.plusMax);
        if (!a.equip) a.equip = emptyEquip();
        ids.forEach(function (id) {
          var it = newItem(id);
          it.plus = plus;
          if (f.equipar) a.equip[GD.GEAR[id].slot] = it.uid;   // a peça que estava no slot volta ao inventário
        });
        devGrava((ids.length > 1 ? 'Conjunto: 5 peças ' : 'Peça: ' + GR.piece(ids[0]).name + ' ') + '+' + plus +
          (f.equipar ? ', equipada(s) na ativa.' : ', no inventário.')); break;
      }
      case 'dev-armar': {
        var r = devArmar(f);
        if (r.erros.length) { ui.dev.msg = 'Não armado: ' + r.erros.join('; ') + '.'; renderDev(); break; }
        ui.devNext = r.next;
        devAtualizaSala();
        ui.dev.msg = devResumoArmado(ui.devNext);
        rerenderKeepScroll(); break;
      }
      case 'dev-limpar':
        ui.devNext = null;
        devAtualizaSala();
        ui.dev.msg = devResumoArmado(null);
        rerenderKeepScroll(); break;
      case 'dev-zerar':
        ui.dev.confirmZerar = true; ui.dev.msg = '';
        renderDev(); devFoca('[data-acao="dev-zerar-nao"]'); break;
      case 'dev-zerar-nao':
        ui.dev.confirmZerar = false;
        renderDev(); devFoca('[data-acao="dev-zerar"]'); break;
      case 'dev-zerar-sim':
        devZerarPerfil();
        go('rancho'); break;
    }
  }

  // ---------------------------------------------------------------------------
  // Grade da pista: o seletor do modo DEV (revisão do galope, 2026-12-06)
  // ---------------------------------------------------------------------------
  // A regra é do jogo (gradeDaPista, no topo: a −2 é o padrão desde 2026-12-06); aqui ficam só os nomes das opções do
  // seletor (o índice é quantos degraus a pista fica mais fina que a interface), para comparar com a −1 e com a antiga.
  var DEV_GRADE_NOME = ['Normal (antiga)', '−1', '−2 (padrão do jogo)'], DEV_GRADE_ORDEM = [2, 1, 0];

  // ---------------------------------------------------------------------------
  // Corrida solo de avaliação do galope (revisão do galope, 2026-12-06; só no modo DEV)
  // ---------------------------------------------------------------------------
  // Uma corrida de UM cavalo, só para olhar o galope: a montaria ativa clonada no porte escolhido, numa reta de terra com
  // sol e vento calmo, seed e distância fixas. Só desenho: a simulação roda à parte (como o duelo assistido do ginásio),
  // nada é pago, liquidado nem gravado (sem Ouro, XP, contador de páreos ou save), e a sala aberta (ui.lobby), se houver,
  // não é tocada. Os Dados da Sorte saem da linha do tempo desta corrida (a câmera lenta e as faixas deles atrapalham a
  // avaliação; a velocidade continua a da simulação). Por ora só existem os moldes lisos: o elemento fica nas cores.
  // Abre pelo botão da gaveta ou por ?dev=1&solo=1. Controles (o painel embaixo da pista, devSoloPainelHtml): ciclo
  // (automático pela regra do jogo, só cruzeiro, só esforço), velocidade de reprodução (×0,25, ×0,5, ×1), pausa e passo de
  // 1 quadro do molde para trás e para a frente (teclado: P ou espaço, ← e →), porte, cadência e grade da pista. O
  // mostrador (createRaceView, soloMostra) diz o quadro e o ciclo que estão na tela.
  // ui.dev.solo = { L, ciclo, vel, pausa, passo, porte, cadencia, grade } enquanto a corrida solo está na tela (go() tira
  // ao sair); as escolhas ficam em ui.dev.soloPref para a próxima. Padrões: porte padrão, ciclo automático, ×1, a grade
  // do jogo (−2) e — só aqui, para o dono comparar — a cadência "real" (o jogo continua em "meio").
  // Pelagem híbrida (2026-12-06): mais dois seletores, só desta corrida — "Marcas" (as da montaria, ou uma pelagem de
  // teste no clone: pampa com 4 calçados altos, só os 4 calçados, manta ou rosilho) e "Perna de lá" (o calçado da perna de longe 2
  // degraus abaixo do branco, o padrão do jogo, ou 1; Sprites.pernaDeLa). Ao sair da corrida a perna de lá volta a 2.
  // Pelagens genéticas (2026-12-07): mais o seletor "Pelagem" (a cor da montaria, ou genes de teste no clone: as cores
  // da onda 1 — castanhos, alazões, preto, cremes, gateado, prata, os 3 tordilhos e as encantadas).
  var DEV_SOLO = { seed: 20261206, distancia: 2000, vels: [0.25, 0.5, 1], ciclos: ['auto', 'galope', 'esforco'], cadencias: ['real', 'meio', 'natural', 'casada'],
    // pelagens de teste do clone ('' = as marcas da montaria)
    marcas: { pampa: { nome: 'Pampa + 4 calçados altos', m: { cara: 'listra', patas: 4, corpo: 'malhado' } }, calcados: { nome: 'Só 4 calçados altos', m: { cara: 'nenhuma', patas: 4, corpo: 'liso' } },
      baixos: { nome: 'Pampa + 4 calçados baixos', m: { cara: 'estrela', patas: 2, corpo: 'malhado' } },
      // manta e rosilho (2026-12-07; o rosilho de pelagem preta ou escura sai azulego)
      manta: { nome: 'Manta + 2 calçados baixos', m: { cara: 'estrela', patas: 1, corpo: 'pintado' } }, rosilho: { nome: 'Rosilho', m: { cara: 'nenhuma', patas: 0, corpo: 'ruao' } },
      rosilhoAltos: { nome: 'Rosilho + 4 calçados altos', m: { cara: 'frente', patas: 4, corpo: 'ruao' } },
      // onda 2 (2026-12-07): leopardo, oveiro, salpico e malacara
      leopardo: { nome: 'Leopardo', m: { cara: 'nenhuma', patas: 0, corpo: 'leopardo' } }, oveiro: { nome: 'Oveiro', m: { cara: 'nenhuma', patas: 0, corpo: 'oveiro' } },
      salpico: { nome: 'Salpico', m: { cara: 'nenhuma', patas: 0, corpo: 'salpico' } }, malacara: { nome: 'Malacara + 2 calçados baixos', m: { cara: 'malacara', patas: 1, corpo: 'liso' } } },
    // pelagens genéticas (2026-12-07): genes de teste do clone ('' = a cor da montaria); só o que difere do castanho
    // E/E A/A sem diluição; o nome do seletor é o do jogo (Genes.fenotipo, no elemento da montaria)
    pelagens: { castClaro: { tom: 0 }, castanho: {}, zaino: { tom: 2 }, alazClaro: { E: ['e', 'e'], tom: 0 }, alazao: { E: ['e', 'e'] }, tostado: { E: ['e', 'e'], tom: 2 },
      crinaClara: { E: ['e', 'e'], F: ['f', 'f'] }, preto: { A: ['a', 'a'] }, palomino: { E: ['e', 'e'], C: ['n', 'C'] }, baio: { C: ['n', 'C'] },
      cremelo: { E: ['e', 'e'], C: ['C', 'C'] }, perlino: { C: ['C', 'C'] }, gateado: { D: ['n', 'D'] }, lobuno: { A: ['a', 'a'], D: ['n', 'D'] },
      prata: { A: ['a', 'a'], Z: ['n', 'Z'] }, ferro: { G: ['n', 'G'], tom: 2 }, rodado: { G: ['n', 'G'], tom: 1 }, tordClaro: { G: ['n', 'G'], tom: 0 },
      crinaElem: { M: ['N', 'm'] }, encClara: { M: ['m', 'm'], tom: 0 }, encantada: { M: ['m', 'm'] }, encEscura: { M: ['m', 'm'], tom: 2 } } };
  // os genes completos de uma pelagem de teste (null se a chave não existe)
  function devSoloGenes(k) {
    var o = hasOwn(DEV_SOLO.pelagens, k) ? DEV_SOLO.pelagens[k] : null, g = { tom: 1 };
    if (!o) return null;
    GD.PELAGEM.loci.forEach(function (l) { g[l.id] = [l.alelos[0], l.alelos[0]]; });
    for (var c in o) if (hasOwn(o, c)) g[c] = clone(o[c]);
    return PEL.sanear(g);
  }
  var DEV_SOLO_CAB = { titulo: 'Corrida solo', linha: null, pular: 'Sair', pularFim: 'Sair', placa: '<span class="rotulo">DEV</span><span>avaliação</span>',
    extra: '<button type="button" class="btn btn--pequeno" data-acao="solo-recomecar">Recomeçar</button>' };
  var devSoloNaCarga = DEV_MODE && /[?&]solo=1(&|$)/.test(window.location.search);   // ?dev=1&solo=1: abre na carga, com os moldes prontos
  function devSoloPref() {
    if (!ui.dev.soloPref) ui.dev.soloPref = { porte: GD.PORTES.padrao, ciclo: 'auto', vel: 1, cadencia: 'real', grade: GRADE_PISTA, marcas: '', pernaDeLa: 2, pelagem: '' };
    return ui.dev.soloPref;
  }
  function devSoloMonta(p) {
    var h = playerHorse(), D = DEV_SOLO.distancia, seed = DEV_SOLO.seed;
    h.porte = p.porte;
    if (DEV_SOLO.marcas[p.marcas]) h.marcas = clone(DEV_SOLO.marcas[p.marcas].m);
    var genesTeste = devSoloGenes(p.pelagem);   // só no clone: a cor de livro vai na palette, como num potro
    if (genesTeste) { h.genes = genesTeste; h.palette = PEL.paletaDe(PEL.fenotipo(genesTeste, h.element)); }
    if (SP.pernaDeLa) SP.pernaDeLa(p.pernaDeLa === 1 ? 1 : 2);
    var cond = RS.normalizeConditions(DV.conditions({ weather: 'sol', surface: 'terra', distance: D, tracado: ['reta'] }, null), seed);
    var sim = RS.simulate({ seed: seed, conditions: cond, recordFrames: true, racers: [{ horse: h, gear: null, name: PLAYER_NAME, isPlayer: true }] });
    sim.events = sim.events.filter(function (ev) { return ev.type !== 'dado' && ev.type !== 'clima'; });
    var cab = clone(DEV_SOLO_CAB);
    cab.aria = 'Corrida solo de avaliação do galope: ' + h.name + ', porte ' + p.porte;
    return {
      porte: p.porte, ciclo: p.ciclo, vel: p.vel, cadencia: p.cadencia, grade: p.grade, marcas: DEV_SOLO.marcas[p.marcas] ? p.marcas : '', pelagem: genesTeste ? p.pelagem : '', pernaDeLa: p.pernaDeLa === 1 ? 1 : 2, pausa: false, passo: 0, cab: cab,
      L: {
        counter: 0, seed: sim.seed, training: true, fee: 0, n: 1, cond: withRanges(sim.conditions), trackName: 'Pista de avaliação', regiao: null,
        racers: [{ isPlayer: true, name: PLAYER_NAME, horse: h, gear: null, silks: PLAYER_SILKS, silkIdx: -1 }],
        playerIdx: 0, sim: sim, dev: { wind: { intensity: 'calmo', dir: 1 } }
      }
    };
  }
  function devSoloAbre() {
    if (!state || saveBloqueado) return;
    ui.dev.aberto = false; ui.dev.msg = ''; ui.dev.confirmZerar = false;
    ui.dev.solo = devSoloMonta(devSoloPref());
    go('corrida');
  }
  // a corrida solo acabou, foi pulada ("Sair") ou o voltar do aparelho: de volta ao Rancho, sem acerto nenhum
  function devSoloSai() {
    ui.dev.solo = null;
    if (state) go('rancho');
  }
  function devSoloPainelHtml(S) {
    function seg(rotulo, botoes) {
      return '<div class="controles dev-solo-seg" role="group" aria-label="' + esc(rotulo) + '"><span class="rotulo">' + esc(rotulo) + '</span><div class="vel">' + botoes + '</div></div>';
    }
    function bt(acao, id, texto, apertado, nome) {
      return '<button type="button" class="btn btn--pequeno" data-acao="' + acao + '" data-id="' + esc(id) + '"' + (apertado == null ? '' : ' aria-pressed="' + !!apertado + '"') +
        (nome ? ' aria-label="' + esc(nome) + '" title="' + esc(nome) + '"' : '') + '>' + esc(texto) + '</button>';
    }
    function sel(campo, rotulo, lista, atual) {
      return '<label class="dev-campo"><span class="rotulo">' + esc(rotulo) + '</span><select data-solo="' + campo + '">' + devOpcoes(lista, atual) + '</select></label>';
    }
    var portes = GD.PORTES.valores.map(function (p) { return [p, p === GD.PORTES.padrao ? 'Padrão' : p.charAt(0).toUpperCase() + p.slice(1)]; });
    var L0 = S.L.racers[0].horse;   // o clone desta corrida: o elemento dá o nome das encantadas
    return '<section class="dev-solo" aria-label="Avaliação do galope (modo DEV)">' +
      '<p class="dev-solo-mostrador"><b id="solo-quadro">&nbsp;</b><span id="solo-dados">&nbsp;</span></p>' +
      seg('Ciclo', bt('solo-ciclo', 'auto', 'Automático', S.ciclo === 'auto') + bt('solo-ciclo', 'galope', 'Cruzeiro', S.ciclo === 'galope') + bt('solo-ciclo', 'esforco', 'Esforço', S.ciclo === 'esforco')) +
      seg('Reprodução', DEV_SOLO.vels.map(function (v) { return bt('solo-vel', String(v), '×' + String(v).replace('.', ','), S.vel === v); }).join('')) +
      seg('Quadro a quadro', bt('solo-pausa', '', S.pausa ? 'Continuar' : 'Pausar', S.pausa) + bt('solo-passo', '-1', '◀', null, 'Voltar 1 quadro') + bt('solo-passo', '1', '▶', null, 'Avançar 1 quadro')) +
      '<div class="dev-campos">' +
        sel('porte', 'Porte', portes, S.porte) +
        sel('cadencia', 'Cadência', DEV_SOLO.cadencias.map(function (c) { return [c, DEV_CADENCIA_NOME[c]]; }), S.cadencia) +
        sel('grade', 'Grade', DEV_GRADE_ORDEM.map(function (i) { return [String(i), DEV_GRADE_NOME[i]]; }), String(S.grade)) +
        sel('marcas', 'Marcas', [['', 'Marcas da montaria']].concat(Object.keys(DEV_SOLO.marcas).map(function (k) { return [k, DEV_SOLO.marcas[k].nome]; })), S.marcas) +
        sel('pelagem', 'Pelagem', [['', 'Pelagem da montaria']].concat(Object.keys(DEV_SOLO.pelagens).map(function (k) { return [k, PEL.fenotipo(devSoloGenes(k), L0.element).nome]; })), S.pelagem) +
        sel('pernadela', 'Perna de lá', [['2', 'Perna de lá: 2 degraus (padrão)'], ['1', 'Perna de lá: 1 degrau']], String(S.pernaDeLa)) +
      '</div>' +
      '<p class="nota">Teclado: P ou espaço pausa; ← e → andam 1 quadro (◀ ▶). Trocar o porte recomeça a corrida. Automático = a regra do jogo (esforço a 97% da velocidade máxima ou com a Garra). Grade = quantos degraus a pista fica mais fina que a interface (−2 é a do jogo). Marcas = uma pelagem de teste só nesta corrida (recomeça). Pelagem = genes de cor de teste só nesta corrida (recomeça). Perna de lá = quantos degraus o calçado da perna de longe fica abaixo do branco (só aparece com calçado nas 4 patas).</p>' +
    '</section>';
  }
  var DEV_CADENCIA_NOME = { real: 'Real (2,0–2,6 passadas/s)', meio: 'Meio-termo (a do jogo)', natural: 'Natural', casada: 'Casada com o chão' };
  // os botões do painel mostram a escolha de agora (sem redesenhar a tela: a corrida continua)
  function devSoloSincroniza() {
    var S = ui.dev.solo, el = telaEl.querySelector('.dev-solo');
    if (!S || !el) return;
    Array.prototype.forEach.call(el.querySelectorAll('[data-acao="solo-ciclo"]'), function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-id') === S.ciclo)); });
    Array.prototype.forEach.call(el.querySelectorAll('[data-acao="solo-vel"]'), function (x) { x.setAttribute('aria-pressed', String(Number(x.getAttribute('data-id')) === S.vel)); });
    var pb = el.querySelector('[data-acao="solo-pausa"]');
    if (pb) { pb.textContent = S.pausa ? 'Continuar' : 'Pausar'; pb.setAttribute('aria-pressed', String(S.pausa)); }
  }
  // os botões do painel (o clique chega pela tela) e as teclas
  function devSoloAcao(acao, id) {
    var S = ui.dev.solo, p = devSoloPref();
    if (!S || ui.screen !== 'corrida') return;
    switch (acao) {
      case 'solo-ciclo': if (DEV_SOLO.ciclos.indexOf(id) >= 0) S.ciclo = p.ciclo = id; break;
      case 'solo-vel': if (DEV_SOLO.vels.indexOf(Number(id)) >= 0) S.vel = p.vel = Number(id); break;
      case 'solo-pausa': S.pausa = !S.pausa; S.passo = 0; break;
      case 'solo-passo': S.pausa = true; S.passo = id === '-1' ? -1 : 1; break;   // o passo pausa (se ainda não estava) e anda 1 quadro
      case 'solo-recomecar': devSoloAbre(); return;
    }
    devSoloSincroniza();
  }
  // os seletores do painel: o porte e as marcas de teste recomeçam a corrida (o cavalo é montado na largada); a cadência
  // e a perna de lá valem no quadro seguinte; a grade refaz o layout da pista
  telaEl.addEventListener('change', function (e) {
    var k = e.target && e.target.getAttribute ? e.target.getAttribute('data-solo') : null, S = ui.dev.solo, p;
    if (!k || !S || ui.screen !== 'corrida') return;
    p = devSoloPref();
    if (k === 'porte' && GD.PORTES.valores.indexOf(e.target.value) >= 0) { p.porte = e.target.value; devSoloAbre(); }
    else if (k === 'cadencia' && DEV_SOLO.cadencias.indexOf(e.target.value) >= 0) S.cadencia = p.cadencia = e.target.value;
    else if (k === 'grade') { S.grade = p.grade = inteiroOu(Number(e.target.value), GRADE_PISTA, 0, 2); if (raceView) raceView.relayout(); }
    else if (k === 'marcas') { p.marcas = DEV_SOLO.marcas[e.target.value] ? e.target.value : ''; devSoloAbre(); }
    else if (k === 'pelagem') { p.pelagem = hasOwn(DEV_SOLO.pelagens, e.target.value) ? e.target.value : ''; devSoloAbre(); }
    // a perna de lá entra na chave dos moldes recoloridos: o quadro seguinte já sai com o tom novo
    else if (k === 'pernadela') { S.pernaDeLa = p.pernaDeLa = e.target.value === '1' ? 1 : 2; if (SP.pernaDeLa) SP.pernaDeLa(S.pernaDeLa); }
  });
  document.addEventListener('keydown', function (e) {
    if (!ui.dev.solo || ui.screen !== 'corrida' || e.ctrlKey || e.metaKey || e.altKey) return;
    var tg = e.target && e.target.tagName;
    if (tg === 'SELECT' || tg === 'INPUT' || tg === 'TEXTAREA') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); devSoloAcao('solo-passo', '1'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); devSoloAcao('solo-passo', '-1'); }
    else if (e.key === 'p' || e.key === 'P' || ((e.key === ' ' || e.key === 'Spacebar') && tg !== 'BUTTON')) { e.preventDefault(); devSoloAcao('solo-pausa', ''); }
  });

  if (devEl) {
    devEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-acao]') : null;
      if (!b || b.disabled || !devEl.contains(b)) return;
      var acao = b.getAttribute('data-acao');
      if (acao === 'dev-abrir' || acao === 'dev-fechar') {
        ui.dev.aberto = acao === 'dev-abrir' ? !ui.dev.aberto : false;
        ui.dev.msg = ''; ui.dev.confirmZerar = false;
        renderDev();
        devFoca(ui.dev.aberto ? '#dev-titulo' : '.dev-botao');
        return;
      }
      if (state) devAcao(acao);
    });
    devEl.addEventListener('change', function (e) {
      var k = e.target && e.target.getAttribute ? e.target.getAttribute('data-dev-campo') : null;
      if (!k || !state) return;
      if (k === 'regiao') {
        ui.dev.regiao = hasOwn(window.__REGIOES || {}, e.target.value) ? e.target.value : '';
        ui.dev.msg = 'Cenário das corridas: ' + (ui.dev.regiao ? window.__REGIOES[ui.dev.regiao].nome : 'o da pista') + '.';
        renderDev();
        return;
      }
      if (k === 'cadencia') {
        ui.dev.cadencia = ['natural', 'meio', 'casada', 'real'].indexOf(e.target.value) >= 0 ? e.target.value : 'meio';
        ui.dev.msg = 'Cadência do galope: ' + { natural: 'natural', meio: 'meio-termo', casada: 'casada com o chão', real: 'real' }[ui.dev.cadencia] + '.';
        renderDev();
        return;
      }
      if (k === 'grade') {
        ui.dev.grade = inteiroOu(Number(e.target.value), GRADE_PISTA, 0, 2);
        ui.dev.msg = 'Grade da pista: ' + DEV_GRADE_NOME[ui.dev.grade] + ' (vale nas próximas corridas deste modo DEV; em tela que já usa 2 pixels do aparelho por pixel de arte, as três são iguais).';
        renderDev();
        return;
      }
      if (k === 'ouroinf') {
        ui.dev.ouroInf = !!e.target.checked;
        if (ui.dev.ouroInf) devGrava('Ouro infinito ligado.');
        else { ui.dev.msg = 'Ouro infinito desligado.'; renderDev(); }
        return;
      }
      if (k === 'respecfree') {
        var ra = activeMount();
        ra.respecFree = !!e.target.checked;
        if (ui.montaria) ui.montaria.confirmaRedist = false;
        devGrava(ra.name + ': redistribuição grátis ' + (ra.respecFree ? 'ligada' : 'desligada') + '.');
        return;
      }
      devLerCampos();
      if (k === 'raridade') renderDev();   // a nota das vagas de skill muda com a raridade
    });
    devEl.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && ui.dev.aberto) { ui.dev.aberto = false; ui.dev.confirmZerar = false; renderDev(); devFoca('.dev-botao'); }
    });
  }
  // o que o resto do jogo chama do modo DEV (no jogo de produção, devHooks fica null)
  if (DEV_MODE) devHooks = { templateId: devTemplateId, novoPerfil: devNovoPerfil, zerarPerfil: devZerarPerfil, condicoes: devCondicoes, render: renderDev,
    escolha: devEscolha, recomecaEscolha: devRecomecaEscolha, soloAcao: devSoloAcao,
    // ?dev=1&solo=1: a corrida solo abre uma vez, quando os moldes chegam (ou logo, sem moldes)
    soloNaCarga: function () { if (devSoloNaCarga && state && !saveBloqueado && ui.screen !== 'corrida') { devSoloNaCarga = false; devSoloAbre(); } } };
  /*@dev:fim*/

  // A barra dos pontos (o rodapé da gaveta na seção Pontos; 3b §6) aparece no 1º +N do rascunho e pode surgir por cima do
  // botão que acabou de ser tocado (os +N das linhas de baixo). Por BARRA_GUARDA_MS depois de aparecer, os botões dela não
  // pegam toque (.barra-acao--chegando: pointer-events none): um 2º toque rápido nunca cai em Desfazer nem em Confirmar. Do
  // mesmo jeito, quando o 1º toque no Confirmar arma o pedido de confirmação (que entra em cima dos botões, com o rodapé
  // preso no lugar), eles não pegam toque por BARRA_GUARDA_MS (.barra-acao--armando): um toque duplo não grava sem o
  // pedido ser lido. O teclado não muda (nenhuma das duas mexe no foco nem no Enter).
  var BARRA_GUARDA_MS = 400, barraDesde = 0, armadaDesde = 0, barraNaTela = false, barraArmada = false, timerChegando = 0, timerArmando = 0;
  function barraGuarda(barra, cls, desde, timer) {
    var resta = BARRA_GUARDA_MS - (Date.now() - desde);
    clearTimeout(timer);
    if (resta <= 0) return 0;
    barra.classList.add(cls);
    return setTimeout(function () { barra.classList.remove(cls); }, resta);
  }
  function barraPontosChegou(barra) {
    var armada = !!(barra && ui.montaria && ui.montaria.confirmaPontos);
    if (!barraNaTela && barra) barraDesde = Date.now();
    if (armada && !barraArmada) armadaDesde = Date.now();
    barraNaTela = !!barra; barraArmada = armada;
    if (!barra) return;
    timerChegando = barraGuarda(barra, 'barra-acao--chegando', barraDesde, timerChegando);
    timerArmando = armada ? barraGuarda(barra, 'barra-acao--armando', armadaDesde, timerArmando) : 0;
  }
  // depois de devolver o foco a um botão sem rolar (focusAction): se o foco é de teclado (:focus-visible) e ficou fora da
  // parte à vista do corpo da gaveta (o rodapé dos pontos apareceu e o encurtou), o corpo rola o mínimo para ele aparecer.
  // No toque, a lista não anda sob o dedo.
  function focoNoCorpo(el) {
    var corpo = el && el.closest('.gaveta-corpo');
    if (!corpo) return;
    var teclado = false;
    try { teclado = el.matches(':focus-visible'); } catch (e) { teclado = false; }
    if (!teclado) return;
    var r = el.getBoundingClientRect(), c = corpo.getBoundingClientRect();
    if (r.bottom > c.bottom || r.top < c.top) el.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    ui.avisoNaTela = null;   // noticeHtml() o preenche se a tela desenhar um aviso
    ui.diaTela = hojeDia();  // o dia que esta tela mostra (diária, limites da loja): diaVirou compara com ele
    tiraAlvo();   // o destaque da frase do motivo não passa para a tela nova
    if (visObs) visObs.disconnect();
    live = [];
    portraitQueue = [];
    adiados = []; adiadosGer++;
    cenaQueue = []; cenaItems = []; telaItems = [];
    if (saveBloqueado) ui.screen = 'bloqueio';
    // o cavalo da ficha sumiu (liberado, save de outra aba): volta à aba de origem. Antes das conferências abaixo, que olham a tela
    if (ui.screen === 'montaria' && !(ui.montaria && mountByUid(ui.montaria.uid))) { ui.montaria = null; ui.item = null; ui.screen = ui.tab; syncHistory(ui.tab); }
    if (ui.screen !== 'estabulo') pastoConfere();
    fichaConfere();
    if (ui.screen !== 'estabulo' && ui.screen !== 'montaria' && ui.screen !== 'haras' && ui.screen !== 'afk' && window.Pasto) window.Pasto.solta();   // as camadas do aparelho saem com a tela (a ficha, o Haras e o Treino usam as mesmas)
    if (ui.screen !== 'rancho') { ranchoConfere(); if (window.Rancho && window.Rancho.solta) window.Rancho.solta(); }
    if (state && ui.ranchoVistos && ui.ranchoVistos.length) ranchoVistosLimpa();   // D11: o visto sai quando a condição apaga
    var html;
    switch (ui.screen) {
      case 'bloqueio': html = renderBloqueio(); break;
      case 'rancho': html = renderRancho(); break;
      case 'estabulo': html = renderEstabulo(); break;
      case 'largada': html = renderLargada(); break;
      case 'corrida': html = renderCorrida(); break;
      case 'desafio': html = renderDesafio(); break;
      case 'resultado': html = renderResultado(); break;
      case 'haras': html = renderHaras(); break;
      case 'montaria': html = renderMontaria(); break;
      case 'loja': html = renderLoja(); break;
      case 'correr': html = renderCorrer(); break;
      case 'expedicao': html = renderExpedicao(); break;
      case 'perfil': html = renderPerfil(); break;
      case 'ginasio': html = renderGinasio(); break;
      case 'afk': html = renderAfk(); break;
      case 'bestiario': html = renderBestiario(); break;
      case 'forja': html = renderForja(); break;
      default: html = renderInicial();
    }
    var comCasca = kindOf(ui.screen) !== 'full';
    if (comCasca) html = appTopoHtml() + '<main class="app-conteudo">' + avisoArmazenamentoHtml() + html + '</main>' + appAbasHtml();
    if (appEl) appEl.classList.toggle('app-com-abas', comCasca);
    document.documentElement.classList.toggle('app-com-abas', comCasca);   // scroll-padding do foco (CSS)
    document.documentElement.classList.toggle('app-no-rancho', ui.screen === 'rancho');   // o botão DEV sobe acima do balão (CSS)
    document.documentElement.classList.toggle('app-na-ficha', ui.screen === 'montaria');   // a página da ficha não rola (CSS)
    document.documentElement.classList.toggle('dev-ativo', DEV_MODE);   // faixa no topo e botão DEV (seção "Modo DEV")
    syncMotionClass();
    // folga no fim da tela para o conteúdo rolar acima do botão DEV fixo
    if (DEV_MODE && ui.screen !== 'corrida') html += '<div class="dev-espaco" aria-hidden="true"></div>';
    // a ficha redesenhada (abrir ou fechar uma seção, um ponto a mais): o canvas da cena passa para a tela nova, e o
    // drawFichaCena só troca o que mudou (a altura, o cavalo) em vez de começar a cena de novo
    var cenaFicha = ui.screen === 'montaria' ? telaEl.querySelector('canvas[data-ficha-cena]') : null;
    // o mesmo para a arena do preparo (e do duelo): trocar um cavalo do time não recria o canvas (data-arena diz qual é)
    var arenaV = telaEl.querySelector('canvas[data-arena]');
    // e o do pasto do Treino: o redesenho a cada corrida que acaba não recomeça a cena
    var treinoV = telaEl.querySelector('canvas[data-treino]');
    // e o dos mapas (com a beira): escolher um ginásio ou uma parada não recomeça a animação da ilha nem da trilha
    var mapasV = telaEl.querySelectorAll('.mapa-palco > canvas');
    telaEl.innerHTML = ordFix(html);
    if (ui.gaveta && !gavetaEl()) ui.gaveta = null;   // a tela não a desenhou (não há mais o que mostrar)
    if (isRoot(ui.screen)) syncHistory(ui.screen);   // numa aba, a guarda do voltar existe só com a folha aberta
    var cenaNova = cenaFicha && cenaFicha.__ficha ? telaEl.querySelector('canvas[data-ficha-cena]') : null;
    if (cenaNova) cenaNova.parentNode.replaceChild(cenaFicha, cenaNova);
    var arenaN = arenaV && telaEl.querySelector('canvas[data-arena="' + arenaV.getAttribute('data-arena') + '"]');
    if (arenaN) {
      arenaV.setAttribute('data-cena', arenaN.getAttribute('data-cena')); arenaV.setAttribute('aria-label', arenaN.getAttribute('aria-label'));
      arenaN.parentNode.replaceChild(arenaV, arenaN);
    }
    var treinoN = treinoV && treinoV.__treino && telaEl.querySelector('canvas[data-treino]');
    if (treinoN) treinoN.parentNode.replaceChild(treinoV, treinoN);
    var mapasN = mapasV.length ? telaEl.querySelectorAll('.mapa-palco > canvas') : [];
    for (var im = 0; im < mapasN.length; im++) {
      if (mapasV[im] && mapasV[im].className === mapasN[im].className && mapasV[im].getAttribute('data-mapa') === mapasN[im].getAttribute('data-mapa')) mapasN[im].parentNode.replaceChild(mapasV[im], mapasN[im]);
    }
    barraPontosChegou(telaEl.querySelector('.barra-acao--pontos'));
    hydrate(telaEl);
    if (ui.screen === 'corrida') {
      if (raceView) raceView.destroy();
      var cor = corridaAtual();
      raceView = createRaceView(cor.L, telaEl, cor.fim, cor.cab.pularFim, { foto: !!cor.foto });
    }
    if (devHooks) devHooks.render();
    afkLaco();   // o laço do treino AFK (só nas telas dele) e a medição da chance
    prepLaco();   // o relógio da preparação (D2), com o páreo aberto
    if (ui.screen === 'largada') aqueceLargada(ui.lobby);   // V1: os cavalos e a região da corrida, antes do toque
    // a tela acabou de ser desenhada (hydrate): o 1º passo da animação dos canvas vivos vem um intervalo depois (~70 ms),
    // e não no quadro seguinte, colado na troca (fluidez)
    if (window.performance && ui.screen !== 'corrida') lastIdle = performance.now();
    acordaLaco();
  }

  // ===========================================================================
  // Casca: cabeçalho fixo e barra de abas (abas e sub-telas)
  // ===========================================================================
  function appTopoHtml() {
    var comChip = !!topoSala();
    return '<header class="app-topo' + (comChip ? ' app-topo--sala' : '') + '">' + topoEsquerdaHtml() +
      '<span class="topo-saldos">' + (GEAR_ON ? pedrasSaldoHtml() : '') +
      '<span class="saldo" aria-label="Saldo">' + ouroHtml(state.gold) + '</span></span>' +
      '<button type="button" class="btn btn--pequeno app-perfil" data-acao="perfil" aria-label="Perfil">' + iconeHtml('ui-perfil', '👤', 16) + '</button></header>';
  }
  // o canto esquerdo do cabeçalho: o logo, ou o chip da sala aberta (Entrada P1, D9 e D10) em toda tela com cabeçalho
  // menos a aba Correr, que já diz a sala inteira
  function topoEsquerdaHtml() {
    var e = topoSala();
    return e ? salaChipHtml(e) : '<span class="logo-mini">' + logoHtml('Galope Elemental', true) + '</span>';
  }
  // o estado da sala que o cabeçalho mostra: nada na aba Correr (a frase da aba já diz a contagem e, depois da largada
  // sozinha, que a corrida está pronta, com o "Ver a corrida": V3 da revisão de 22/12/2026)
  function topoSala() {
    var e = salaEstado();
    return e && ui.screen !== 'correr' ? e : null;
  }
  // saldo de Pedras Negras ("🪨 N"), igual no cabeçalho e no Perfil
  function pedrasSaldoHtml() {
    return '<span class="pedras" aria-label="' + esc(pedrasTxt(state.pedras) + (state.pedras === 1 ? ' negra' : ' negras')) + '">' + iconeHtml('pedra-negra', '🪨') + ' ' + fmt(state.pedras) + '</span>';
  }
  function appAbasHtml() {
    return '<nav class="app-abas" role="navigation" aria-label="Seções">' + ABAS.map(function (a) {
      var ativa = ui.tab === a.id;
      // o ponto: na aba Correr com o páreo aberto; na aba Rancho com a recompensa do dia para resgatar (menos com o Rancho
      // aberto, que já a mostra); na aba Estábulo com pontos livres; na Expedição com a revanche de algum líder livre hoje (o
      // dia é lido agora) ou com o baú do treino cheio (algum prêmio não cabe mais na mochila), menos com ela aberta (E10)
      var ponto = a.id === 'correr' ? !!state.pending || corridaPronta() : a.id === 'rancho' ? ui.screen !== 'rancho' && IT.diariaEstado(state.diaria, hojeDia()).pode :
        a.id === 'estabulo' ? ranchoPontosTotal() > 0 : a.id === 'expedicao' && !ativa && (ginAlgumaRevanche() || afkBauCheio());
      var cls = 'app-aba' + (ativa ? ' app-aba--ativa' : '') + (ponto ? ' app-aba--ponto' : '');
      return '<button type="button" class="' + cls + '" data-acao="aba" data-id="' + esc(a.id) + '"' + (ativa ? ' aria-current="page"' : '') + '>' +
        '<span class="app-aba-icone" aria-hidden="true">' + iconeHtml('aba-' + a.id, a.icone, 32) + '</span><span class="app-aba-rotulo">' + esc(a.rotulo) + '</span></button>';
    }).join('') + '</nav>';
  }
  // Linha "Marcas: ..." (ficha da Montaria e Haras): nomes em português, sem símbolos
  // (2026-12-07: os ids de marcas.corpo e marcas.patas são os de sempre; o nome mostrado é o do desenho de hoje — o
  // malhado é a pampa, o pintado é a manta, o ruão é o rosilho, e patas 0–4 são os calçados da tabela do marcas.js)
  var CARA_ROT = { nenhuma: 'nenhuma', estrela: 'estrela', listra: 'listra', frente: 'frente branca', malacara: 'malacara' };
  var CORPO_ROT = { liso: 'liso', malhado: 'pampa', pintado: 'manta', ruao: 'rosilho', leopardo: 'leopardo', oveiro: 'oveiro', salpico: 'salpico' };
  var CALCADO_ROT = ['Sem calçados', 'Calçado baixo traseiro', 'Calçado baixo nos quatro', 'Calçado alto traseiro', 'Calçado alto nos quatro'];
  // só o que existe (cara, patas, corpo); sem marca nenhuma: "Marcas: nenhuma"
  function marcasTexto(h) {
    var m = marcasDe(h.marcas, h.templateId, h.uid || h.id), t = [];
    if (m.cara !== 'nenhuma') t.push(CARA_ROT[m.cara]);
    if (m.patas > 0 && CALCADO_ROT[m.patas]) t.push(CALCADO_ROT[m.patas].toLowerCase());
    if (m.corpo !== 'liso') t.push(CORPO_ROT[m.corpo]);
    return 'Marcas: ' + (t.length ? t.join(', ') : 'nenhuma');
  }
  // Linha "Pelagem: Castanho zaino" (ficha da Montaria, Haras e placa da vitrine): o nome da cor pelos genes do cavalo —
  // os dele (potro novo), os fixos do modelo do catálogo ou os lidos da cor (Genes.nomeDe). Só o nome: sem previsão em %
  // e sem tabela de genes.
  function pelagemNome(h) { return PEL.nomeDe(h); }
  function pelagemTexto(h) { return 'Pelagem: ' + pelagemNome(h); }
  // Linha "Porte: Robusto" (ficha da Montaria e Haras, antes da das marcas): o porte pela escada do Breed.porteDe,
  // com a mesma chave das marcas, e o nome do GameData
  function porteTexto(h) {
    return 'Porte: ' + GD.PORTES.nomes[BRD.porteDe(h.porte, h.templateId, h.uid || h.id)];
  }
  // Editor do jóquei (Perfil): padrão da seda e cor do capacete; a prévia é o cavalo ativo, parado e montado
  var PADRAO_ROT = { liso: 'Liso', listras: 'Listras', faixa: 'Faixa', xadrez: 'Xadrez', estrelas: 'Estrelas', losangos: 'Losangos' };
  var CAPACETE_ROT = GD.JOQUEI.nomes;   // hex → nome (data.js)
  function joqueiHtml() {
    var j = joqueiDoJogador();
    var pads = GD.JOQUEI.padroes.map(function (p) {
      return '<button type="button" class="btn opcao opcao--centro" data-acao="joquei-padrao" data-id="' + esc(p) + '" data-v="' + esc(p) +
        '" aria-pressed="' + (j.padrao === p) + '"><span class="opcao-nome">' + esc(PADRAO_ROT[p] || p) + '</span></button>';
    }).join('');
    var caps = GD.JOQUEI.capacetes.map(function (c) {
      return '<button type="button" class="btn capacete-btn" data-acao="joquei-capacete" data-id="' + esc(c) + '" data-v="' + esc(c) +
        '" aria-pressed="' + (j.capacete === c) + '" aria-label="' + esc(CAPACETE_ROT[c] || 'Capacete') + '" title="' + esc(CAPACETE_ROT[c] || 'Capacete') +
        '" style="background:' + esc(c) + '"></button>';
    }).join('');
    var m = activeMount();
    var previa = m ? '<div class="joquei-previa">' + portraitHtml(m, { jockey: true, joquei: j }) + '</div>' : '';
    return '<section class="caixa" aria-labelledby="r-joquei"><div class="tela-cabeca">' +
      '<h2 class="titulo" id="r-joquei">Seu jóquei</h2>' + previa +
      '<span class="rotulo" id="r-joq-padrao">Seda</span>' +
      '<div class="opcoes opcoes--3" role="group" aria-labelledby="r-joq-padrao">' + pads + '</div>' +
      '<span class="rotulo" id="r-joq-cap">Capacete</span>' +
      '<div class="capacetes" role="group" aria-labelledby="r-joq-cap">' + caps + '</div>' +
      '<p class="nota">O jóquei só muda o visual: vale para todos os seus cavalos e não afeta a corrida.</p>' +
      '</div></section>';
  }
  // Perfil: estatísticas, saldo, inventário e "Recomeçar com outro inicial"
  function renderPerfil() {
    if (ui.perfilVer === 'creditos') return renderCreditos();
    return '<section class="tela" aria-labelledby="t-perfil">' +
      '<button type="button" class="btn btn--pequeno" data-acao="perfil-voltar">Voltar</button>' +
      '<h1 class="titulo titulo--tela" id="t-perfil" tabindex="-1" data-foco>Perfil</h1>' + noticeHtml() +
      '<div class="caixa">' +
        '<div class="linha-meta"><span>Corridas <b>' + fmt(state.races) + '</b></span><span>Vitórias <b>' + fmt(state.wins) + '</b></span>' +
          '<span>Pódios <b>' + fmt(state.podiums) + '</b></span><span>Prêmios ' + ouroHtml(state.goldWon) + '</span></div>' +
        // com o equipamento suspenso (GEAR_ON), sem o saldo de Pedras e sem a contagem de peças (as telas delas somem)
        '<div class="linha-meta"><span>Ouro ' + ouroHtml(state.gold) + '</span>' + (GEAR_ON ? '<span>Pedras ' + pedrasSaldoHtml() + '</span>' : '') + '</div>' +
        '<div class="linha-meta"><span>' + esc(state.mounts.length) + (state.mounts.length === 1 ? ' montaria' : ' montarias') +
          (GEAR_ON ? ' · ' + esc(state.items.length) + (state.items.length === 1 ? ' peça' : ' peças') : '') + '</span></div>' +
      '</div>' +
      perfilInsigniasHtml() + joqueiHtml() + animacoesHtml() + progressoHtml() +
      '<section class="caixa" aria-labelledby="t-sobre"><h2 class="titulo" id="t-sobre">Sobre o jogo</h2>' +
        '<button type="button" class="btn" data-acao="perfil-creditos" data-id="creditos">Créditos</button></section>' +
      '<footer class="caixa">' + resetHtml() + '</footer></section>';
  }
  // Créditos (etapa 8 da direção de arte; texto de docs/arte/creditos.md): quem fez o jogo e a arte, as fontes e a paleta.
  // As licenças da Nunito e da Galmuri (SIL OFL 1.1) têm de acompanhar as fontes, que o jogo embute: o botão "Licenças das
  // fontes" mostra o texto inteiro (window.__OFL, embutido pelo build) num painel que rola. Uma vista do Perfil (ui.perfilVer): o "Voltar"
  // e o voltar do aparelho levam de volta ao Perfil, com o foco no botão "Créditos".
  function renderCreditos() {
    var ofl = typeof window.__OFL === 'string' ? window.__OFL : '';
    return '<section class="tela" aria-labelledby="t-creditos">' +
      '<button type="button" class="btn btn--pequeno" data-acao="perfil-voltar">Voltar</button>' +
      '<h1 class="titulo titulo--tela" id="t-creditos" tabindex="-1" data-foco>Créditos</h1>' +
      '<div class="caixa creditos">' + logoHtml('<b>Galope Elemental</b>') +
        '<p><b>Jogo, regras e código:</b> Vinicius</p></div>' +
      '<section class="caixa creditos" aria-labelledby="t-cred-arte"><h2 class="titulo" id="t-cred-arte">Arte</h2>' +
        '<p>Direção de arte, acabamento e composição por código.</p>' +
        '<p>Arte gerada com ajuda de IA (PixelLab, Retro Diffusion), escolhida e acabada à mão. Nada é gerado por IA durante o jogo.</p></section>' +
      '<section class="caixa creditos" aria-labelledby="t-cred-fonte"><h2 class="titulo" id="t-cred-fonte">Fontes</h2>' +
        '<p>Nunito, de The Nunito Project (Vernon Adams e colaboradores), na interface.</p>' +
        '<p>Galmuri, de Lee Minseo, no texto da corrida.</p>' +
        '<p>As duas sob a SIL Open Font License 1.1.</p>' +
        (ofl ? '<button type="button" class="btn" data-acao="creditos-licenca" aria-expanded="' + !!ui.licencaAberta + '" aria-controls="licenca-fonte">Licenças das fontes</button>' +
          (ui.licencaAberta ? '<pre class="licenca" id="licenca-fonte" tabindex="0" aria-label="Licenças das fontes Nunito e Galmuri">' + esc(ofl) + '</pre>' : '') : '') +
      '</section>' +
      '<section class="caixa creditos" aria-labelledby="t-cred-paleta"><h2 class="titulo" id="t-cred-paleta">Paleta</h2>' +
        '<p>Resurrect 64, de Kerrie Lake (Lospec).</p></section>' +
      '</section>';
  }
  // As insígnias no Perfil (spec §9), as três na ordem de GYM_ORDER: a conquistada com o ícone, o nome e o bônus (o mesmo
  // texto da trilha, ginBonusTxt); a que falta apagada, sem o bônus, com o que falta escrito
  function perfilInsigniasHtml() {
    var n = GD.GYM_ORDER.filter(ginTemInsignia).length;
    var lis = GD.GYM_ORDER.map(function (id) {
      var g = GD.GYMS[id], tem = ginTemInsignia(id);
      return '<li class="perfil-insignia' + (tem ? '' : ' perfil-insignia--falta') + '" data-gym="' + esc(id) + '">' + ginInsigniaIcone(id) +
        '<span><b>' + esc(g.insignia.name) + '</b><br>' + esc(tem ? ginBonusTxt(id) + '.' : 'Vença o líder do ' + g.name + '.') + '</span></li>';
    }).join('');
    return '<section class="caixa" aria-labelledby="t-insignias"><h2 class="titulo" id="t-insignias">Insígnias (' + n + ' de ' + GD.GYM_ORDER.length + ')</h2>' +
      '<ul class="perfil-insignias">' + lis + '</ul></section>';
  }
  // opção "Animações": mesmo controle de escolhas (aria-pressed) da entrada e das abas internas
  var MOTION_ROTULOS = { sistema: 'Seguir o sistema', completas: 'Completas', reduzidas: 'Reduzidas' };
  function animacoesHtml() {
    var m = motionPref();
    var opts = MOTIONS.map(function (k) {
      return '<button type="button" class="btn opcao opcao--centro" data-acao="motion" data-id="' + k + '" aria-pressed="' + (m === k) + '">' +
        '<span class="opcao-nome">' + esc(MOTION_ROTULOS[k]) + '</span></button>';
    }).join('');
    var agora = m === 'sistema' ? ' Agora o aparelho pede animações ' + (systemReduced() ? 'reduzidas' : 'completas') + '.' : '';
    return '<section class="caixa" aria-labelledby="r-animacoes"><div class="tela-cabeca">' +
      '<span class="rotulo" id="r-animacoes">Animações</span>' +
      '<div class="opcoes opcoes--3" role="group" aria-labelledby="r-animacoes">' + opts + '</div>' +
      '<p class="nota">Reduzidas: a chuva cai mais devagar e mais rala; sem relâmpagos, clarões, faíscas nem giro dos dados.' + esc(agora) + '</p>' +
      '</div></section>';
  }

  // Cópia do progresso (T7, spec 2026-11-27-t7-exportar-importar): o código do progresso em texto (Save.codigo), para
  // guardar fora do jogo, e restaurar colando um código (Save.lerCodigo, a checagem de versão mais nova e o mesmo sanitize
  // da abertura). No Perfil e na escolha do 1º cavalo (quem limpou o navegador ou trocou de aparelho cai nela).
  // ui.codigo: null | { parte: 'ver' | 'colar', texto, erro, conf: { state, descarte } | null }; sai em toda troca de tela.
  // Restaurar por cima de um progresso guarda o save de antes em SAVE_KEY + ':antes-importar' (uma cópia, a mais recente;
  // o jogo nunca lê essa chave). Offline, restaurar um código antigo "volta no tempo": aceito até o online (decisão A da
  // spec, 2026-11-27).
  var CODIGO_ERROS = {
    formato: 'Isto não é um código de progresso do Galope Elemental.',
    soma: 'O código está incompleto ou com erro. Copie de novo, inteiro.',
    novo: 'Este código é de uma versão mais nova do jogo. Atualize a página e tente de novo.',
    ilegivel: 'Não foi possível ler este código.'
  };
  function progressoHtml() {
    var C = ui.codigo, corpo;
    if (C && C.parte === 'ver') {
      corpo = '<label class="rotulo" for="codigo-ver">Código do progresso</label>' +
        '<textarea id="codigo-ver" class="campo campo--codigo" rows="5" readonly spellcheck="false">' + esc(SV.codigo(state)) + '</textarea>' +
        '<div class="confirma"><button type="button" class="btn btn--ouro" data-acao="codigo-copiar">Copiar</button>' +
        '<button type="button" class="btn" data-acao="codigo-fechar">Fechar</button></div>' +
        '<p class="nota" id="codigo-msg" role="status"></p>';
    } else if (C && C.parte === 'colar') corpo = restauraHtml();
    else {
      corpo = '<div class="confirma"><button type="button" class="btn" data-acao="codigo-mostrar">Mostrar código do progresso</button>' +
        '<button type="button" class="btn" data-acao="codigo-colar">Restaurar de um código</button></div>';
    }
    return '<section class="caixa codigo-progresso" aria-labelledby="t-progresso"><h2 class="titulo" id="t-progresso">Cópia do progresso</h2>' +
      '<p class="nota">Guarde o código fora do jogo. Com ele, você restaura o progresso deste momento neste ou em outro aparelho.</p>' +
      corpo + '</section>';
  }
  // colar e conferir; conferido, o resumo do que vai entrar e a confirmação
  function restauraHtml() {
    var C = ui.codigo, tem = !!state;
    if (C.conf) {
      var s = C.conf.state, at = s.mounts[0];
      s.mounts.forEach(function (m) { if (m.uid === s.activeId) at = m; });
      var ins = GD.GYM_ORDER.filter(function (id) { return s.ginasios[id].etapa === GD.GYMS[id].etapas.length; }).length;
      var resumo = 'No código: ' + fmt(s.mounts.length) + (s.mounts.length === 1 ? ' montaria' : ' montarias') +
        ' (ativa: ' + at.name + ', nível ' + at.level + ') · ' + fmt(s.gold) + ' de Ouro · ' +
        fmt(s.races) + (s.races === 1 ? ' corrida' : ' corridas') + ', ' + fmt(s.wins) + (s.wins === 1 ? ' vitória' : ' vitórias') + ' · ' +
        ins + (ins === 1 ? ' insígnia' : ' insígnias') + '.';
      var d = C.conf.descarte, desc = d.cavalos || d.pecas ? descarteFrase(d, 'do código') : '';
      return '<div class="codigo-resumo" role="group" aria-labelledby="codigo-pergunta">' +
        '<p>' + esc(resumo) + '</p>' + (desc ? '<p class="aviso">' + esc(desc) + '</p>' : '') +
        '<p id="codigo-pergunta"><b>' + esc(tem ? 'Substituir o progresso deste aparelho por este? O progresso atual será guardado numa cópia.' : 'Restaurar este progresso?') + '</b></p>' +
        '<div class="confirma"><button type="button" class="btn ' + (tem ? 'btn--perigo' : 'btn--ouro') + '" data-acao="codigo-sim">' + (tem ? 'Sim, substituir' : 'Restaurar') + '</button>' +
        '<button type="button" class="btn" data-acao="codigo-nao">Cancelar</button></div></div>';
    }
    return '<label class="rotulo" for="codigo-colar">Cole o código do progresso</label>' +
      '<textarea id="codigo-colar" class="campo campo--codigo" rows="5" spellcheck="false" autocomplete="off"' +
        (C.erro ? ' aria-invalid="true" aria-describedby="codigo-erro"' : '') + '>' + esc(C.texto || '') + '</textarea>' +
      (C.erro ? '<p class="aviso" id="codigo-erro" role="alert">' + esc(C.erro) + '</p>' : '') +
      '<div class="confirma"><button type="button" class="btn btn--ouro" data-acao="codigo-conferir">Conferir</button>' +
      '<button type="button" class="btn" data-acao="codigo-fechar">Cancelar</button></div>';
  }
  function focaCodigo(id) {
    var el = document.getElementById(id);
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  }
  // o texto colado -> o save conferido e saneado (ui.codigo.conf) ou o erro (ui.codigo.erro); nada é gravado
  function codigoConfere() {
    var C = ui.codigo, el = document.getElementById('codigo-colar');
    if (!C) return;
    C.texto = el ? el.value : C.texto;
    C.erro = null; C.conf = null;
    var r = SV.lerCodigo(C.texto);
    if (r.erro) C.erro = CODIGO_ERROS[r.erro];
    else if (saveMaisNovo(r.save)) C.erro = CODIGO_ERROS.novo;
    else {
      var s = sanitize(r.save);
      if (!s) C.erro = CODIGO_ERROS.ilegivel;
      else C.conf = { state: s, descarte: { cavalos: descarteSanitize.cavalos, pecas: descarteSanitize.pecas } };
    }
    rerenderKeepScroll();
    if (C.erro) focaCodigo('codigo-colar'); else focusAction('codigo-sim');
  }
  // confirmado: guarda o save de antes, grava o do código com a revisão acima da do disco (outra aba adota este, e não
  // grava o antigo por cima) e volta ao Estábulo
  function codigoRestaura() {
    var C = ui.codigo;
    if (!C || !C.conf) return;
    var novo = C.conf.state;
    try {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (raw != null) window.localStorage.setItem(SAVE_KEY + ':antes-importar', raw);
    } catch (e) { /* sem armazenamento: não há o que guardar */ }
    var info = storedInfo();
    if (info.novo) { bloqueiaSaveNovo(); return; }
    novo.rev = Math.max(novo.rev, info.rev);
    var aviso = 'Progresso restaurado.';
    if (novo.avisoV6) { aviso += ' ' + AVISO_V6; novo.avisoV6 = false; }   // código de antes da v6: o mesmo aviso da abertura
    saveCorrompido = false;
    iniZera();
    state = novo; ui.codigo = null; ui.lobby = null; ui.pareoPronto = false; ui.pareoSozinho = null; ui.result = null; ui.montaria = null; ui.haras = null; ui.vit = null;
    if (ui.afk) { ui.afk.vivo = {}; ui.afk.ult = {}; ui.afk.coleta = null; ui.afk.confirmaPerda = false; }
    var ok = persist();
    if (state !== novo) return;   // (não acontece: a revisão acima da do disco não deixa adotar outra aba)
    ui.motionKeep = null; ui.joqueiKeep = null; guardaMotionKeep(null); guardaJoqueiKeep(null);   // as preferências vêm no código
    if (devHooks) devHooks.escolha(false);   // modo DEV: como escolher um inicial, tira a marca do "Recomeçar"
    ui.notice = ok ? aviso : aviso + ' ' + FALHA_SALVAR;
    go('rancho');
  }
  // Copiar: a área de transferência do aparelho; se o navegador não deixar (o artefato pode bloquear), o texto fica todo
  // selecionado para copiar à mão
  function codigoCopia() {
    var el = document.getElementById('codigo-ver'), msg = document.getElementById('codigo-msg');
    if (!el) return;
    function diz(t) { if (msg) msg.textContent = t; }
    function aMao() {
      try { el.focus(); el.select(); } catch (e) { /* segue */ }
      var foi = false;
      try { foi = document.execCommand && document.execCommand('copy'); } catch (e2) { foi = false; }
      diz(foi ? 'Código copiado.' : 'Copie o texto selecionado.');
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(el.value).then(function () { diz('Código copiado.'); }, aMao);
        return;
      }
    } catch (e3) { /* segue */ }
    aMao();
  }

  // ===========================================================================
  // Tela 1 — Escolha do inicial (Entrada P1, D1 a D4)
  // ===========================================================================
  // Celular: as três cartas curtas num grupo de opções (role="radiogroup"), nenhuma marcada ao abrir, e o botão preso
  // embaixo, que começa apagado ("Toque num cavalo") e vira "Escolher <nome>" com uma carta marcada. PC (≥ 900 px): lado a
  // lado, cada carta com o seu "Escolher <nome>", sem a barra (o CSS esconde o que não é do tamanho). "Ver detalhes" abre a
  // carta inteira de antes por cima; "Ajustes", a opção Animações (que já vale sem save). ui.iniMarca, ui.iniDetalhes e
  // ui.iniAjustes são só da tela (memória).
  function inicialFortes(h) {
    // os dois status de genética mais alta (empate: a ordem de STAT_KEYS)
    var fortes = [];
    for (var f = 0; f < 2; f++) {
      var best1 = null;
      STAT_KEYS.forEach(function (k) { if (fortes.indexOf(k) < 0 && (best1 == null || h.potential[k] > h.potential[best1])) best1 = k; });
      fortes.push(best1);
    }
    return '<span class="inicial-fortes">Fortes: <b>' + esc(GD.STATS[fortes[0]].name) + '</b> e <b>' + esc(GD.STATS[fortes[1]].name) + '</b></span>';
  }
  function inicialClimas(h) {
    var el = GD.ELEMENTS[h.element];
    return {
      bom: el.weather && GD.WEATHERS[el.weather] ? [el.weather] : [],
      ruim: Object.keys(GD.WEATHERS).filter(function (w) { return GD.WEATHERS[w].penalizes === h.element; })
    };
  }
  // a carta inteira de antes (raridade, estrelas, Poder, liga, os 7 status, a skill de tipo, a bio, o clima bom e ruim e a
  // nota dos elementos), com todos os ⓘ: o "Ver detalhes"
  function inicialCheiaHtml(h) {
    var stats = RS.computeStats(h);
    var rating = RS.powerRating(h);
    // D3: o clima soma pontos fixos em cada status (não %): (m − 1) · weatherAdd · 100 = +1,5 para o dono do clima
    var wPts = statNum2((RS.TUNING.weatherMult - 1) * RS.TUNING.weatherAdd * 100);
    var cl = inicialClimas(h);
    var best = cl.bom.map(function (w) { return climaIcone(w) + esc(GD.WEATHERS[w].name + ' (+' + wPts + ')'); }).join(', ') || '—';
    var worst = cl.ruim.map(function (w) { return climaIcone(w) + esc(GD.WEATHERS[w].name + ' (−' + wPts + ')'); }).join(', ') || '—';
    return '<div class="retrato-palco">' + portraitHtml(h) + '</div>' +
      '<div class="inicial-topo"><h2 class="cavalo-nome" id="ini-det-t" tabindex="-1">' + esc(h.name) + '</h2>' + elementHtml(h.element) + '</div>' +
      '<p class="cavalo-titulo"><b>' + esc(h.title) + '.</b> ' + esc(h.bio) + '</p>' +
      '<div class="linha-meta">' + rarityHtml(h.rarity, true) + ajudaBtn('raridade', 'a raridade') + estrelasHtml(h.grau) + ajudaBtn('estrelas', 'as estrelas') +
        '<span>Poder <b>' + rating + '</b>' + ajudaBtn('poder', 'o Poder') + '</span>' + leagueHtml(rating) + ajudaBtn('liga', 'a liga') + '</div>' +
      '<p class="inicial-fortes-p">' + inicialFortes(h) + '</p>' +
      statsHtml(stats) +
      vagaTipoHtml(h) +
      '<dl class="afinidade"><dt>Clima bom</dt><dd class="mais">' + best +
      '</dd><dt>Clima ruim</dt><dd class="menos-t">' + worst + '</dd></dl>' +
      '<p class="nota">Elementos não batem de frente: Fogo, Água e Grama ganham ou perdem conforme o clima de cada corrida, que pode virar no Dado da Sorte.</p>';
  }
  function renderInicial() {
    var marca = ui.iniMarca, n = GD.STARTERS.length;
    var temMarca = GD.STARTERS.some(function (h) { return h.id === marca; });
    var cards = GD.STARTERS.map(function (h, idx) {
      var on = h.id === marca, cl = inicialClimas(h);
      var clima = function (lista, rot) {
        return '<span>' + lista.map(function (w) { return climaIcone(w); }).join('') + esc(rot + ': ' + (lista.map(function (w) { return GD.WEATHERS[w].name; }).join(', ') || '—')) + '</span>';
      };
      return '<div class="caixa inicial' + (on ? ' inicial--marcada' : '') + '" id="ini-' + esc(h.id) + '">' +
        '<button type="button" class="ini-carta" role="radio" data-acao="inicial-marca" data-id="' + esc(h.id) + '" aria-checked="' + on + '"' +
          ' tabindex="' + (on || (!temMarca && idx === 0) ? '0' : '-1') + '" aria-label="' + esc(h.name + ', ' + (idx + 1) + ' de ' + n) + '"' +
          ' aria-describedby="ini-info-' + esc(h.id) + '">' +
          '<span class="ini-retrato">' + portraitHtml(h, { tamanho: 'pequeno' }) + '<span class="ini-check" aria-hidden="true">✓</span></span>' +
          '<span class="ini-info" id="ini-info-' + esc(h.id) + '">' +
            '<span class="ini-nome-linha"><b class="cavalo-nome">' + esc(h.name) + '</b>' + elementHtml(h.element) + '</span>' +
            '<span class="ini-lema">' + esc(h.title + '.') + '</span>' + inicialFortes(h) +
            '<span class="ini-clima">' + clima(cl.bom, 'Bom') + ' ' + clima(cl.ruim, 'Ruim') + '</span>' +
          '</span></button>' +
        '<button type="button" class="ajuda ini-det" data-acao="inicial-detalhes" data-id="' + esc(h.id) + '" aria-label="' + esc('Ver detalhes de ' + h.name) + '"></button>' +
        '<button type="button" class="btn btn--ouro btn--grande ini-escolher" data-acao="escolher" data-id="' + esc(h.id) + '">Escolher ' + esc(h.name) + '</button>' +
        '</div>';
    }).join('');
    var hm = temMarca ? GD.STARTERS.filter(function (h) { return h.id === marca; })[0] : null;
    var principal = hm
      ? '<button type="button" class="btn btn--ouro btn--grande" data-acao="escolher" data-id="' + esc(hm.id) + '">Escolher ' + esc(hm.name) + '</button>'
      : '<button type="button" class="btn btn--ouro btn--grande" data-acao="escolher" aria-disabled="true">Toque num cavalo</button>';
    var colar = ui.codigo && ui.codigo.parte === 'colar';
    var link = colar ? '' : '<button type="button" class="btn btn--texto" data-acao="codigo-colar">Tenho um código de progresso</button>';
    var det = '';
    var hd = GD.STARTERS.filter(function (h) { return h.id === ui.iniDetalhes; })[0];
    if (hd) {
      det = '<div class="ini-detalhes-fundo"><div class="caixa ini-detalhes inicial-cheia" role="dialog" aria-modal="true" aria-labelledby="ini-det-t">' +
        inicialCheiaHtml(hd) +
        '<div class="acoes ini-detalhes-acoes"><button type="button" class="btn" data-acao="inicial-fechar">Fechar</button>' +
        '<button type="button" class="btn btn--ouro" data-acao="escolher" data-id="' + esc(hd.id) + '">Escolher ' + esc(hd.name) + '</button></div>' +
        '</div></div>';
    }
    // A6: com o "Ver detalhes" aberto, o resto da tela fica inerte (o foco e o toque não chegam às cartas por baixo)
    return '<section class="tela tela--larga tela--inicial" aria-labelledby="t-inicial"><div class="ini-corpo"' + (hd ? ' inert' : '') + '>' +
      '<header class="tela-cabeca ini-cabeca"><div class="ini-cabeca-topo"><h1 class="logo" id="t-inicial" tabindex="-1" data-foco>' + logoHtml('Galope Elemental') + '</h1>' +
        '<button type="button" class="btn btn--pequeno" data-acao="inicial-ajustes" aria-expanded="' + !!ui.iniAjustes + '">Ajustes</button></div>' +
      avisoArmazenamentoHtml() +
      (saveCorrompido ? '<p class="aviso" role="status">Não foi possível ler o seu progresso salvo (o arquivo está corrompido). O jogo recomeçou; ' +
        (saveCorrompido === 'guardado' ? 'uma cópia do arquivo antigo foi guardada.' : 'não foi possível guardar uma cópia do arquivo antigo.') + '</p>' : '') +
      '<p class="sub">Escolha seu primeiro cavalo. Ele corre sozinho valendo Ouro; você treina, cruza e cria campeões.</p></header>' +
      (ui.iniAjustes ? animacoesHtml() : '') +
      // T7: quem limpou o navegador ou trocou de aparelho cai aqui: restaurar de um código
      (colar ? '<section class="caixa codigo-progresso" aria-labelledby="t-restaurar"><h2 class="titulo" id="t-restaurar">Restaurar o progresso</h2>' + restauraHtml() + '</section>' : '') +
      '<div class="iniciais" role="radiogroup" aria-label="Escolha o primeiro cavalo">' + cards + '</div>' +
      (link ? '<p class="codigo-entrada ini-rodape">' + link + '</p>' : '') +
      '<div class="barra-acao ini-barra">' + principal + (link ? '<p class="codigo-entrada">' + link + '</p>' : '') + '</div></div>' +
      det + '</section>';
  }
  // A11: a escolha do inicial começa do zero (sem carta marcada, sem Ajustes nem "Ver detalhes" abertos) a cada vez que se
  // entra nela: depois de restaurar por código no inicial e recomeçar, a marca de antes não volta
  function iniZera() { ui.iniMarca = null; ui.iniAjustes = false; ui.iniDetalhes = null; }
  // marca uma carta sem redesenhar a tela (o foco e a rolagem ficam; sem animação): as cartas, a ordem do Tab e o botão preso
  function iniMarca(id, foca) {
    var h = GD.STARTERS.filter(function (x) { return x.id === id; })[0];
    if (!h) return;
    ui.iniMarca = id;
    var rs = telaEl.querySelectorAll('[data-acao="inicial-marca"]'), alvo = null;
    for (var i = 0; i < rs.length; i++) {
      var on = rs[i].getAttribute('data-id') === id;
      rs[i].setAttribute('aria-checked', on ? 'true' : 'false');
      rs[i].tabIndex = on ? 0 : -1;
      if (rs[i].parentNode) rs[i].parentNode.classList.toggle('inicial--marcada', on);
      if (on) alvo = rs[i];
    }
    var b = telaEl.querySelector('.ini-barra .btn--grande');
    if (b) { b.removeAttribute('aria-disabled'); b.setAttribute('data-id', id); b.textContent = 'Escolher ' + h.name; }
    if (foca && alvo) { try { alvo.focus({ preventScroll: false }); } catch (e) { alvo.focus(); } }
  }
  function escolheInicial(id) {
    if (!GD.STARTERS.some(function (h) { return h.id === id; })) return;
    saveCorrompido = false;   // o aviso da tela inicial vale até o jogo recomeçar
    state = newState(id); ui.vit = null; ui.iniMarca = null; ui.iniDetalhes = null; ui.iniAjustes = false;
    if (ui.motionKeep) { state.settings.motion = ui.motionKeep; ui.motionKeep = null; }   // "Recomeçar" e os Ajustes da 1ª tela não apagam a preferência
    if (ui.joqueiKeep) { state.joquei = validJoquei(ui.joqueiKeep); ui.joqueiKeep = null; }   // nem o jóquei
    persist();
    guardaMotionKeep(null);   // a preferência agora está no save
    guardaJoqueiKeep(null);
    if (devHooks) devHooks.escolha(false);   // modo DEV: a escolha feita tira a marca do "Recomeçar"
    go('rancho');
  }

  // ===========================================================================
  // Tela 2 — Estábulo
  // ===========================================================================
  function affordableTier(gold, wanted) {
    if (gold >= wanted) return wanted;
    var ok = E.entryTiers.filter(function (t) { return t <= gold; });
    return ok.length ? ok[ok.length - 1] : null;
  }
  // state.tier é a preferência; a entrada efetiva é calculada na hora (sem regravar a preferência).
  function effectiveTier() { return affordableTier(state.gold, state.tier); }

  // Entrada reservada: com uma sala valendo aberta (state.pending, ainda não corrida), a entrada dela fica
  // separada; nenhum gasto de Ouro pode deixar o saldo abaixo dela (senão a sala teria de ser descartada e
  // outra sorteada de graça). ouroLivre() é o que se pode gastar; podeGastar(v) confere um gasto.
  function ouroReservado() {
    var P = state && state.pending;
    return P && !P.training ? P.fee : 0;
  }
  function ouroLivre() { return Math.max(0, state.gold - ouroReservado()); }
  function podeGastar(valor) { return valor <= ouroLivre(); }
  function reservaTxt() { return fmt(ouroReservado()) + ' de Ouro reservados para a entrada do páreo aberto'; }
  // aviso da reserva (Loja, Estábulo), só quando há Ouro reservado
  function reservaHtml() { return ouroReservado() ? '<p class="nota nota--reserva">' + esc(reservaTxt()) + '.</p>' : ''; }

  // preço da próxima vaga do estábulo (D1): cresce a cada compra; null no máximo pelo Ouro
  function precoVaga() { return BRD.precoVaga(state.stableSlots); }
  function uidNum(uid) { return String(uid).replace(/\D+/g, ''); }

  // por que "Tornar ativa" está indisponível ('' quando pode). A ficha da ativa nem mostra o botão (3b §5)
  function motivoAtivar(P) {
    return P ? 'Páreo aberto: troque de cavalo na sala de largada (só até o Poder da sala).' : '';
  }
  // por que a montaria não pode ser liberada ('' quando pode)
  function motivoLiberar(m) {
    var P = state.pending;
    if (m.uid === state.activeId) return 'A montaria ativa não pode ser liberada.';
    if (state.mounts.length <= 1) return 'É o único cavalo do estábulo: não dá para liberar.';
    if (P) return 'Páreo aberto: corra a sala antes de liberar uma montaria.';
    return '';
  }
  // Linha do Estábulo (3b §4): um botão por cavalo, que leva o cavalo para a cena (V5; a ficha abre pelo nome no cartão
  // de madeira, Estábulo E1; nas outras listas, o que o chamador pedir em `o`). À esquerda o retrato pequeno com o selo do nível e
  // o "+N" (escondido do leitor de tela: o nome acessível já diz nome, número, nível e se é a ativa); à direita o nome e o
  // #N, a raridade e as estrelas (e o selo "Ativa" na ativa), o tipo e o Poder (sem equipamento, spec 1b §7), e a seta.
  // Sexo, cruzas, Corcel e XP ficam na ficha; "Tornar ativa" fica no cartão do Estábulo e na ficha.
  var SETA_ROWS = ['..#.....', '..##....', '...##...', '....##..', '...##...', '..##....', '..#.....', '........'];
  // a placa de vaga do pasto (spec do pasto §5.5 e §5.8): "+ vaga · P" com o preço real (precoVaga) e a contagem N/S,
  // posta pelo pastoPoePlaca na cerca (geo.vaga); sem Ouro ou com a reserva do páreo, apagada com o motivo de sempre (o
  // toque só diz o porquê). Com o estábulo no máximo pelo Ouro (precoVaga() == null), só a plaquinha N/S
  function vagaMotivo(preco) {
    if (preco == null || podeGastar(preco)) return '';
    return state.gold >= preco ? reservaTxt() + '.' : 'Falta Ouro para expandir o estábulo.';
  }
  function estbVagaHtml() {
    var preco = precoVaga(), ns = state.mounts.length + '/' + state.stableSlots, sr = state.mounts.length + ' de ' + state.stableSlots + ' vagas ocupadas';
    if (preco == null) return '<p class="estb-vagas" tabindex="-1"><span aria-hidden="true">' + ns + '</span><span class="sr">' + esc(sr) + '</span></p>';
    return '<button type="button" class="estb-vaga" data-acao="vaga-placa" data-preco="' + preco + '" aria-expanded="' + !!ui.vagaConfirma +
      '"' + (ui.vagaConfirma ? ' aria-controls="estb-vaga-painel"' : '') + indisponivel(vagaMotivo(preco)) + '>+ vaga · ' + fmt(preco) +
      ' <span class="estb-vaga-n" aria-hidden="true">' + ns + '</span><span class="sr">. ' + esc(sr) + '</span></button>';
  }
  // a confirmação da compra, sobre a área do cartão (como o painel da Diária): o Comprar leva o preço que mostrou
  function estbVagaPainelHtml() {
    var preco = precoVaga();
    if (!ui.vagaConfirma || preco == null) return '';
    return '<section class="estb-painel estb-vaga-painel" id="estb-vaga-painel" role="dialog" aria-label="Comprar vaga">' +
      '<p class="estb-vaga-pergunta">Comprar 1 vaga por ' + fmt(preco) + ' de Ouro?</p><div class="estb-vaga-botoes">' +
      '<button type="button" class="btn btn--ouro" data-acao="expandir" data-preco="' + preco + '">Comprar</button>' +
      '<button type="button" class="btn" data-acao="vaga-cancelar">Cancelar</button></div></section>';
  }
  // fecha a confirmação sem redesenhar (como a Diária); foca: o foco volta para a placa (ou para a plaquinha N/S, se encheu)
  function vagaFecha(foca) {
    if (!ui.vagaConfirma) return;
    ui.vagaConfirma = false;
    var p = telaEl.querySelector('#estb-vaga-painel'), c = telaEl.querySelector('.estb-vaga');
    if (p) p.parentNode.removeChild(p);
    if (c) { c.setAttribute('aria-expanded', 'false'); c.removeAttribute('aria-controls'); }   // o painel saiu: nada a controlar
    if (foca !== false) vagaFoca();
  }
  function vagaFoca() {
    var el = telaEl.querySelector('.estb-vaga') || telaEl.querySelector('.estb-vagas');
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  }

  // aviso pendente (ex.: "Ouro insuficiente", save de outra aba): mostra uma vez e limpa
  // (ui.avisoNaTela guarda o aviso desenhado agora: um redesenho passivo, sem ação do jogador, o mostra de novo)
  function noticeHtml() {
    var html = ui.notice ? '<p class="aviso">' + esc(ui.notice) + '</p>' : '';
    ui.avisoNaTela = ui.notice;
    ui.notice = null;
    return html;
  }

  // ---- Recompensa diária (spec de itens §7, §8, §9, §13): o cartão no topo do Estábulo. As regras são as do Itens; o dia é
  // lido só ao desenhar (hojeDia), sem temporizador: o dia que vira com o jogo aberto aparece no próximo desenho da tela ----
  // o prêmio em texto, com os nomes do catálogo: "60 de Ouro", "1 Torrão de açúcar", "200 de Ouro, 1 Rédea nova e 1 Estrela de treino"
  function premioTxt(p) {
    var partes = p.ouro ? [fmt(p.ouro) + ' de Ouro'] : [];
    Object.keys(p.itens).forEach(function (id) { partes.push(itemQtdTxt(id, p.itens[id])); });
    return partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1] : partes.join('');
  }
  // o `cabe` do Itens.resgatar: o teto de cada prêmio é de quem chama (o Itens não sabe onde a Rédea mora): 99 de cada item
  // na mochila (GameData.BAG_MAX) e 999 Rédeas novas (state.redeas, REDEAS_MAX)
  function diariaCabe(id, n) {
    return id === 'redea' ? state.redeas + n <= REDEAS_MAX : itemQtd(id) + n <= GD.BAG_MAX;
  }
  function diariaCheiaTxt(id) {
    return (id === 'redea' ? 'Você já tem ' + itemQtdTxt(id, REDEAS_MAX) : 'A mochila já tem ' + itemQtdTxt(id, GD.BAG_MAX)) +
      ', o máximo. O resgate espera até sobrar espaço.';
  }
  // os 7 dias do calendário em curso (o cartão grande: hoje há prêmio): os já resgatados marcados, o de hoje em destaque
  function diariaDiasHtml(e) {
    var ciclos = state.diaria.ciclos, hoje = e.dia - 1;
    return '<ol class="diaria-dias" id="diaria-dias">' + GD.DAILY.dias.map(function (x, i) {
      // o prêmio do dia i deste calendário: o estado de um calendário parado nesse dia (com o mesmo nº de calendários completos)
      var p = IT.diariaEstado({ prox: i, ciclos: ciclos, ultimo: null }, 0).premio, feito = i < hoje, atual = i === hoje;
      return '<li class="diaria-dia' + (feito ? ' diaria-dia--feito' : '') + '"' + (atual ? ' aria-current="date"' : '') + '>' +
        '<span class="diaria-dia-n">Dia ' + (i + 1) + '</span><span class="diaria-dia-premio">' + esc(premioTxt(p)) + '</span>' +
        (feito || atual ? '<span class="diaria-dia-marca">' + (feito ? 'Resgatado' : 'Hoje') + '</span>' : '') + '</li>';
    }).join('') + '</ol>';
  }
  // Grande com prêmio para resgatar: o título; o dia "N / 7" e o prêmio na largura inteira (o do 7º dia pode ocupar duas
  // linhas); o "Ver os 7 dias" e o Resgatar na mesma linha. Depois do resgate, uma linha com o prêmio de amanhã (com o relógio
  // para trás, só "volte amanhã"). A mochila cheia daquele item apaga o botão e o cartão diz por quê. O leitor de tela lê o
  // título, o dia e o prêmio num texto só (o h2).
  // fecho: o botão Fechar do cartão do Rancho, na mesma linha dos outros (Rancho A4, Tarefa 8)
  function diariaCartaoHtml(fecho) {
    var hoje = hojeDia(), e = IT.diariaEstado(state.diaria, hoje), n = GD.DAILY.dias.length;
    fecho = fecho || '';
    if (!e.pode) {
      var atras = state.diaria.ultimo !== null && hoje < state.diaria.ultimo;
      return '<section class="caixa diaria diaria--linha" aria-label="Recompensa do dia"><p class="diaria-linha" tabindex="-1">' +
        esc(atras ? 'Recompensa: volte amanhã' : 'Recompensa: amanhã ' + premioTxt(e.amanha)) + '</p>' + fecho + '</section>';
    }
    var r = IT.resgatar(state.diaria, hoje, diariaCabe), motivo = r && r.cheia ? diariaCheiaTxt(r.cheia) : '', premio = premioTxt(e.premio);
    return '<section class="caixa diaria diaria--grande" aria-label="Recompensa do dia">' +
      '<h2 class="titulo">Recompensa do dia<span class="sr">' + esc(', dia ' + e.dia + ' de ' + n + ': ' + premio) + '</span></h2>' +
      '<p class="diaria-premio" aria-hidden="true"><span class="diaria-num">' + e.dia + ' / ' + n + '</span> ' + esc(premio) + '</p>' +
      (motivo ? '<p class="nota diaria-motivo">' + esc(motivo) + '</p>' : '') +
      '<div class="diaria-acoes"><button type="button" class="btn btn--texto diaria-ver" data-acao="diaria-ver" aria-expanded="' + !!ui.diariaVer +
        // aria-controls só aponta para a lista quando ela está na tela (aberta)
        '"' + (ui.diariaVer ? ' aria-controls="diaria-dias"' : '') + '>Ver os 7 dias</button>' +
        '<button type="button" class="btn btn--ouro btn--pequeno" data-acao="diaria-resgatar"' + indisponivel(motivo) + '>Resgatar' +
          '<span class="sr"> ' + esc(premio) + '</span></button>' + fecho + '</div>' +
      (ui.diariaVer ? diariaDiasHtml(e) : '') + '</section>';
  }

  // ---- Estábulo E1 (2026-12-09; spec docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md §4.5 e §9a) e o pasto
  // (2026-12-15; spec docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md): a cena do pasto (drawVitrine) com todos
  // os cavalos, a plaquinha com o nome do cavalo da frente na estaca e um botão por cavalo de trás, HTML por cima do canvas,
  // postos pela geometria da própria cena (pastoPoePlaca, pastoPoeBotoes); o h1 "Meu Estábulo" só para o leitor de tela;
  // embaixo, o cartão de madeira do cavalo mostrado, as ações dele e o painel da comida (no mesmo [data-vit-info]) e o
  // "Preparar para a corrida". Os botões dos cavalos e as linhas da lista só MOSTRAM: o cavalo mostrado é da interface (ui.vit), nunca do save, e a ativa só
  // muda no "Tornar ativa" do cartão (a ação 'ativar' de sempre, com as mesmas recusas). Sem nada escolhido, a cena mostra
  // a ativa; se a ativa mudar por outro caminho (ficha, sala de largada, Haras) ou o cavalo mostrado sair do estábulo, volta
  // para a ativa. Quando o save inteiro é trocado (outra aba, código importado, perfil zerado, recomeço), ui.vit é zerado
  // junto com o state.
  function vitMostrado() {
    var v = ui.vit, m = v && v.ativo === state.activeId ? mountByUid(v.uid) : null;
    if (!m) { ui.vit = null; return activeMount(); }
    return m;
  }
  function vitEscolhe(uid) { ui.vit = mountByUid(uid) ? { uid: uid, ativo: state.activeId } : null; }
  function vitIndice() {
    var u = vitMostrado().uid;
    for (var i = 0; i < state.mounts.length; i++) if (state.mounts[i].uid === u) return i;
    return 0;
  }
  // o cartão de madeira: o nome (abre a ficha no menu) com o símbolo do sexo; o selo "Ativa" na ativa ou, nos
  // outros, "Tornar ativa" (apagado com o motivo quando há páreo aberto); as estrelas; o nível e a barra de XP (o "x / y XP"
  // fica na ficha); o elemento só pelo ícone (o nome fica para o leitor de tela); a raridade; o Poder (sem equipamento, spec
  // 1b §7); e os 6 status com o ícone, a barra até o teto (RS.TUNING.statMax) e o número, os mesmos da ficha (a Sorte, que
  // não recebe pontos, fica na ficha)
  var ESTB_STATUS = ['vel', 'acel', 'man', 'forca', 'est', 'garra'];
  // a lista dos 6 status (também no resumo da ficha, no PC)
  function estbBarrasHtml(m) {
    var st = RS.computeStats(m), teto = RS.TUNING.statMax;
    return '<ul class="estb-barras">' + ESTB_STATUS.map(function (k) {
      return '<li data-stat="' + k + '"><span class="estb-st-icone" role="img" aria-label="' + esc(GD.STATS[k].name) + '">' + statIcon(k) + '</span>' +
        '<span class="estb-st-nome" aria-hidden="true">' + esc(GD.STATS[k].name) + '</span>' +
        '<span class="barra estb-barra" aria-hidden="true"><i style="width:' + clamp(Math.round(st[k] / teto * 100), 0, 100) + '%"></i></span>' +
        '<b class="estb-num">' + st[k] + '</b></li>';
    }).join('') + '</ul>';
  }
  // o nível, a barra de XP e o elemento só pelo ícone: o começo da 2ª linha do cartão e da placa da ficha
  function estbNivelHtml(m) {
    var el = elementOf(m.element), pct = xpPct(m.level, m.xp);
    return '<span class="estb-nv">Nv ' + esc(m.level) + '</span>' +
      '<span class="barra barra--xp estb-xp" role="img" aria-label="' + esc('Experiência ' + Math.round(pct) + '%') + '"><i style="width:' + (Math.round(pct / 5) * 5) + '%"></i></span>' +
      '<span class="el el--' + esc(el.id) + ' estb-el">' + iconHtml(el.id) + '<span class="sr">' + esc(el.name) + '</span></span>';
  }
  // o selo "Ativa" ou o "Tornar ativa" (apagado com o motivo quando há páreo aberto)
  function estbAtivaHtml(m) {
    return m.uid === state.activeId ? '<span class="badge-ativa">Ativa</span>'
      : '<button type="button" class="btn btn--pequeno estb-ativar" data-acao="ativar" data-id="' + esc(m.uid) + '"' + indisponivel(motivoAtivar(state.pending)) + '>Tornar ativa</button>';
  }
  function estbCartaoHtml(m) {
    var uid = esc(m.uid);
    return '<div class="estb-cartao">' +
      '<div class="estb-cartao-linha">' +
        '<button type="button" class="estb-nome" data-acao="montaria" data-id="' + uid + '" aria-label="' + esc(m.name + ', ' + sexoNomeTxt(m.sex) + '. Abrir ficha.') + '">' +
          '<span class="estb-nome-txt">' + esc(m.name) + '</span>' + sexoIconeHtml(m.sex) + pixelSvg(SETA_ROWS, 'estb-nome-seta') + '</button>' +
        estbAtivaHtml(m) + estrelasHtml(m.grau) + '</div>' +
      '<div class="estb-cartao-linha estb-cartao-meta">' +
        estbNivelHtml(m) + rarityHtml(m.rarity) +
        estbFelHtml(m) +
        '<span class="montaria-linha-poder">Poder <b>' + RS.powerRating(m) + '</b></span></div>' +
      estbBarrasHtml(m) + '</div>';
  }
  // ---- Felicidade (spec 2026-12-09): no cartão, um botão com o rostinho da faixa e a barrinha cheia até o valor; o número
  // fica no aria-label e no aviso do toque (no lugar da mensagem da comida) ----
  var FEL_NOME = { feliz: 'Feliz', contente: 'Contente', triste: 'Triste' };
  var FEL_BONUS_TXT = { feliz: '+10% de XP e +5% de Ouro no treino', contente: '+5% de XP no treino', triste: 'alimente para ganhar bônus' };
  function felDe(m) { var v = AF.felAtual(m, agoraMin()).valor; return { valor: v, faixa: AF.felFaixa(v) }; }
  // os rostinhos (pedido do Vinicius em 2026-12-10, no lugar do coração): 16 × 16 pixels de arte na grade dos ícones,
  // desenhados por código com cores da Resurrect 64 e contorno (guia de arte); as três faixas diferem pela FORMA (olhos e
  // boca), não só pela cor: Feliz com olhos ^ ^ e sorriso, Contente com olhos de ponto e meio sorriso, Triste com
  // sobrancelhas caídas e boca para baixo. Sem arte gerada.
  var ROSTO_CORES = { o: '#2e222f', y: '#f9c22b', s: '#f79617', w: '#fbff86', k: '#2e222f' };
  var ROSTO_TRACOS = {
    feliz: [[4, 7], [5, 6], [6, 7], [9, 7], [10, 6], [11, 7], [4, 10], [11, 10], [5, 11], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11]],
    // Contente: os cantos da boca 1 px acima (a boca reta lia como indiferente; revisão do pasto)
    contente: [[5, 6], [5, 7], [10, 6], [10, 7], [5, 10], [6, 11], [7, 11], [8, 11], [9, 11], [10, 10]],
    triste: [[6, 4], [5, 5], [9, 4], [10, 5], [5, 7], [5, 8], [10, 7], [10, 8], [6, 10], [7, 10], [8, 10], [9, 10], [5, 11], [10, 11]]
  };
  var rostoCache = {};
  // a grade 16 × 16 do rostinho de uma faixa (as letras de ROSTO_CORES; '.' é transparente): a mesma no cartão (SVG) e no
  // Rancho (canvas)
  function rostoGrade(faixa) {
    var g = [], x, y;
    for (y = 0; y < 16; y++) { g.push([]); for (x = 0; x < 16; x++) {
      var dx = x - 7.5, dy = y - 7.5, d = dx * dx + dy * dy;
      g[y].push(d <= 36 ? (dx + dy > 6 ? 's' : (dx + dy < -7 ? 'w' : 'y')) : d <= 52 ? 'o' : '.');
    } }
    (ROSTO_TRACOS[faixa] || []).forEach(function (p) { g[p[1]][p[0]] = 'k'; });
    return g;
  }
  // o mesmo rostinho num canvas de 16 × 16 (a carinha sobre os cavalos do Rancho, desenhada pelo Rancho.cena)
  var rostoCanvasCache = {};
  function rostoCanvas(faixa) {
    if (rostoCanvasCache[faixa]) return rostoCanvasCache[faixa];
    var cv = document.createElement('canvas'), c, g = rostoGrade(faixa), x, y;
    cv.width = 16; cv.height = 16; c = cv.getContext('2d');
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) if (g[y][x] !== '.') { c.fillStyle = ROSTO_CORES[g[y][x]]; c.fillRect(x, y, 1, 1); }
    return (rostoCanvasCache[faixa] = cv);
  }
  function rostoSvg(faixa) {
    if (rostoCache[faixa]) return rostoCache[faixa];
    var g = rostoGrade(faixa), x, y;
    var caminhos = {};
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) { var c = g[y][x]; if (c !== '.') caminhos[c] = (caminhos[c] || '') + 'M' + x + ' ' + y + 'h1v1h-1z'; }
    var html = '<svg class="estb-rosto" data-rosto="' + faixa + '" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">' +
      Object.keys(caminhos).map(function (c) { return '<path fill="' + ROSTO_CORES[c] + '" d="' + caminhos[c] + '"/>'; }).join('') + '</svg>';
    return (rostoCache[faixa] = html);
  }
  function felAvisoTxt(m) { var f = felDe(m); return FEL_NOME[f.faixa] + ' · ' + f.valor + '/100 · ' + FEL_BONUS_TXT[f.faixa]; }
  function estbFelHtml(m) {
    var f = felDe(m);
    return '<button type="button" class="estb-fel" data-acao="estb-fel" data-id="' + esc(m.uid) + '" data-fel="' + f.faixa + '" aria-label="' +
      esc('Felicidade: ' + FEL_NOME[f.faixa] + ', ' + f.valor + ' de 100') + '">' + rostoSvg(f.faixa) +
      '<span class="barra estb-fel-barra" aria-hidden="true"><i style="width:' + f.valor + '%"></i></span></button>';
  }
  // "+10" e o rostinho feliz de uma comida, em HTML e escondido do leitor de tela (que ouve "mais 10 de felicidade" no
  // .sr do botão); a Aveia não mexe na felicidade: vazio. cls: a classe do span
  function comidaFelHtml(id, cls) { var g = GD.ITEMS[id].fel; return g ? '<span class="' + cls + '" aria-hidden="true">+' + g + rostoSvg('feliz') + '</span>' : ''; }
  // as ações do cavalo mostrado: um botão por ação, com o ícone de 16 px em 2× (exceção E1 do guia de arte), o rótulo, o
  // estado (no máximo 2 palavras; o leitor de tela ouve "Treinar, prêmio": a vírgula fica no .sr) e, só quando há
  // algo a fazer, o selo (escondido do leitor de tela, que já ouve o estado). Só levam a telas que já existem; Pontos e
  // Equipar abrem a ficha do cavalo mostrado (data-id), não a da ativa. estado: em HTML; attrs: atributos a mais do botão
  // (indisponivel)
  function estbAcaoHtml(acao, uid, icone, rotulo, estado, selo, attrs) {
    return '<button type="button" class="estb-acao" data-acao="' + acao + '" data-id="' + esc(uid) + '"' + (attrs || '') + '>' +
      '<span class="estb-acao-icone" aria-hidden="true">' + icone + '</span><span class="estb-acao-rotulo">' + esc(rotulo) + '</span>' +
      '<span class="sr">, </span><span class="estb-acao-estado">' + estado + '</span>' + (selo ? '<span class="estb-selo" aria-hidden="true">' + esc(selo) + '</span>' : '') + '</button>';
  }
  // o treino AFK numa palavra: prêmio no baú para coletar, algum cavalo numa vaga, ou nada
  function estbTreinoEstado() {
    if (!AF.bauVazioE(state.afk.bau)) return 'prêmio';
    return state.afk.vagas.some(function (v) { return !!v.uid; }) ? 'treinando' : 'parado';
  }
  function estbAcoesHtml(m) {
    var treino = estbTreinoEstado(), n = pontosQueCabem(m), nc = estbComidaSoma();
    return '<div class="estb-acoes">' +
      estbAcaoHtml('estb-treinar', m.uid, statIcon('forca'), 'Treinar', esc(treino), treino === 'prêmio' ? '!' : '') +
      estbAcaoHtml('estb-pontos', m.uid, '<span class="estb-mais"></span>', 'Pontos', esc(n + ' livres'), n > 0 ? '+' + n : '') +
      estbAcaoHtml('estb-cruzar', m.uid, iconeHtml('aba-haras', ''), 'Cruzar', esc('restam ' + m.breedLeft), '') +
      estbAcaoHtml('estb-equipar', m.uid, iconeHtml('slot-ferraduras', ''), 'Equipar', esc('só treino'), '') +
      estbAcaoHtml('estb-alimentar', m.uid, itemIconeHtml('feno'), 'Alimentar', estbComidaEstado(nc), '',
        nc ? ' aria-expanded="' + !!ui.estbComida + '"' : indisponivel('Sem comida na mochila: comida cai no treino.')) +
      '</div>';
  }
  // ---- Alimentar: um atalho para a comida da Mochila (comidaUsa, as mesmas regras e mensagens), dada ao cavalo MOSTRADO
  // (a Aveia dourada não usa cavalo, como na Mochila). O painel só existe aberto; a mensagem (ui.comidaMsg) fica à vista
  // também com ele fechado (quando a comida acaba no toque) ----
  // os ids de comida que você tem, na ordem do catálogo
  function estbComidas() {
    return AFK_IDS.filter(function (id) { return GD.ITEMS[id].grupo === 'comida' && itemQtd(id) > 0; });
  }
  function estbComidaSoma() {
    return estbComidas().reduce(function (s, id) { return s + itemQtd(id); }, 0);
  }
  // o estado do Alimentar, em HTML: "N comidas"; de 100 para cima só o número fica à vista ("comidas" vai para o leitor
  // de tela), para caber numa linha do botão a 360 px
  function estbComidaEstado(n) {
    if (!n) return 'sem comida';
    return esc(fmt(n)) + (n === 1 ? ' comida' : n < 100 ? ' comidas' : '<span class="sr"> comidas</span>');
  }
  // o motivo de recusa da comida no cavalo mostrado (a Aveia, sem cavalo: o mesmo do "Usar" da Mochila)
  function estbComidaMotivo(id, m) { return comidaMotivo(id, GD.ITEMS[id].aveiaMin ? null : m); }
  function estbComidaHtml(m) {
    // a mensagem fica à vista sem região viva: quem a anuncia é o motivoVivo (com role="status" ela era lida duas vezes);
    // o painel é um grupo com nome (revisão do pasto)
    var msg = ui.comidaMsg ? '<p class="estb-comida-msg">' + esc(ui.comidaMsg.txt) + '</p>' : '';
    var ids = ui.estbComida ? estbComidas() : [];
    if (!ids.length) return msg;
    return '<div class="estb-comida" data-estb-comida role="group" aria-label="Comidas da mochila"><div class="estb-comida-itens">' + ids.map(function (id) {
      var n = itemQtd(id);
      return '<button type="button" class="estb-comida-item" data-acao="estb-dar" data-id="' + esc(id) + '"' + indisponivel(estbComidaMotivo(id, m)) + '>' +
        itemIconeHtml(id) + '<span class="estb-comida-nome">' + esc(GD.ITEMS[id].name) + '</span>' +
        comidaFelHtml(id, 'estb-comida-fel') +
        '<span class="estb-comida-qtd" aria-hidden="true">×' + fmt(n) + '</span><span class="sr">, ' + esc(itemQtdTxt(id, n)) + ' na mochila' +
        (GD.ITEMS[id].fel ? ', mais ' + GD.ITEMS[id].fel + ' de felicidade' : '') + '</span></button>';
    }).join('') + '</div>' + msg + '</div>';
  }
  function estbInfoHtml(m) { return estbCartaoHtml(m) + estbAcoesHtml(m) + estbComidaHtml(m) + estbVagaPainelHtml(); }
  // A Diária no Rancho (Rancho A4, Tarefa 8; antes era a caixa de correio do pasto): o toque na caixa de correio do Rancho
  // abre o cartão sobre a cena, no lugar do balão (L.diaria; o balão some enquanto ele está aberto), com o cartão de sempre
  // (diariaCartaoHtml: o grande com prêmio, a linha de amanhã sem) e o Fechar na mesma linha; depois do Resgatar o cartão
  // continua aberto, com a linha de amanhã. Fecha no Fechar, com um toque fora dele ou com Esc, e o foco volta para a caixa
  // de correio. Não abre sozinho
  function ranchoDiariaHtml() {
    if (!ui.diariaAberta) return '';
    return '<section class="rancho-diaria" id="rancho-diaria" role="dialog" aria-label="Recompensa do dia">' +
      diariaCartaoHtml('<button type="button" class="btn rancho-diaria-fechar" data-acao="diaria-fechar">Fechar</button>') + '</section>';
  }
  // abre o cartão e põe o foco nele (no Resgatar, ou na linha de amanhã)
  function diariaAbre() {
    ui.diariaAberta = true;
    rerenderKeepScroll();
    var pD = telaEl.querySelector('#rancho-diaria'), fD = pD && pD.querySelector('[data-acao="diaria-resgatar"]:not([aria-disabled="true"]), .diaria-linha, [data-acao="diaria-resgatar"]');
    if (fD) { try { fD.focus({ preventScroll: true }); } catch (e4) { fD.focus(); } }
  }
  // fecha e redesenha (o balão volta), com o foco de volta na caixa de correio: no Fechar, no Esc e num toque fora que não
  // caiu num controle. foca === false (um toque fora num controle): só tira o cartão, sem redesenhar no meio do toque, que
  // segue para onde foi dado (o controle redesenha, se mudar de tela)
  function diariaFecha(foca) {
    if (!ui.diariaAberta) return;
    ui.diariaAberta = false; ui.diariaVer = false;
    if (ui.screen !== 'rancho') return;
    if (foca === false) {
      var pD = telaEl.querySelector('#rancho-diaria'), cD = telaEl.querySelector('.rancho-predio[data-id="diaria"]');
      if (pD) pD.parentNode.removeChild(pD);
      if (cD) { cD.setAttribute('aria-expanded', 'false'); cD.removeAttribute('aria-controls'); }   // o cartão saiu: nada a controlar
      return;
    }
    rerenderKeepScroll();
    focoNoPredio('diaria');
  }
  // o que o leitor de tela ouve quando o cavalo da cena muda
  function vitAnuncioTxt(m) {
    return m.name + ' #' + uidNum(m.uid) + ', ' + sexoNomeTxt(m.sex) + ', nível ' + m.level + ', ' + (GD.RARITIES[m.rarity] || GD.RARITIES.comum).name +
      ', ' + elementOf(m.element).name + ', pelagem ' + pelagemNome(m) + ', Poder ' + RS.powerRating(m) + ', felicidade ' + felDe(m).faixa + (m.uid === state.activeId ? ', ativa' : '') + '.';
  }
  // o palco é o pai do canvas (o pastoMedidas mede a largura dele); o h1 fica só para o leitor de tela (a 1ª tela é a cena);
  // a plaquinha repete o nome do cartão (escondida do leitor de tela, que já ouve o nome no cartão); os botões dos cavalos
  // de trás (pastoBotoesHtml). O "Preparar para a corrida" fica fora do [data-vit-info] (o vitTroca não o refaz: não
  // depende do cavalo mostrado) e só leva à aba Correr. aviso: o noticeHtml() da tela, entre o palco e o [data-vit-info]
  // (na 1ª tela: logo abaixo da cena; no PC com a coluna, em cima dela; o vitTroca também não o refaz, e o pastoAltura o
  // deixa fora da conta da altura da cena)
  function vitrineHtml(aviso) {
    var m = vitMostrado();
    return '<div class="caixa cena-painel vit estb" data-vit><div class="vit-palco">' +
        '<h1 class="titulo titulo--tela sr" id="t-estabulo" tabindex="-1" data-foco>Meu Estábulo</h1>' +
        '<canvas class="vit-cena" data-vitrine aria-hidden="true"></canvas>' +
        '<span class="estb-plaquinha" data-vit-nome aria-hidden="true">' + esc(m.name) + '</span>' + pastoBarraHtml() + pastoBotoesHtml() + estbVagaHtml() +
      '</div>' + (aviso || '') + '<div class="estb-info" data-vit-info>' + estbInfoHtml(m) + '</div>' +
      '<button type="button" class="btn btn--grande estb-verde" data-acao="estb-preparar">' + esc(estbVerdeTxt()) + '</button>' +
      '<p class="sr" aria-live="polite" aria-atomic="true" data-vit-anuncio></p></div>';
  }
  // o botão verde: "Preparar para a corrida" com a ativa na frente; com outro cavalo na frente, "Preparar com <ativa>" (quem
  // corre é sempre a ativa: o botão só leva à aba Correr; decisão P4 da revisão do pasto, 2026-12-16)
  function estbVerdeTxt() {
    var a = mountByUid(state.activeId);
    return !a || vitMostrado().uid === a.uid ? 'Preparar para a corrida' : 'Preparar com ' + a.name;
  }
  // O cavalo da cena mudou (ui.vit): troca só o que é dele — os cavalos do canvas, a plaquinha, o cartão (e as ações) e os
  // nomes dos botões dos cavalos —, sem redesenhar a tela (a rolagem e o foco ficam onde estão).
  // dir: -1 | 1, o lado de onde o cavalo novo chega (o deslize curto dele e a entrada do cartão; nada com movimento
  // reduzido)
  function vitTroca(dir) {
    var raiz = ui.screen === 'estabulo' ? telaEl.querySelector('[data-vit]') : null;
    if (!raiz) { rerenderKeepScroll(); return; }
    var m = vitMostrado(), j;
    tiraMotivo();   // a frase do motivo era do cavalo de antes
    ui.comidaMsg = null;   // e o aviso da comida também (o painel aberto é refeito com os motivos do cavalo novo)
    var info = raiz.querySelector('[data-vit-info]'), foco = document.activeElement;
    var acaoFoco = foco && info.contains(foco) ? foco.getAttribute('data-acao') : null;
    info.innerHTML = ordFix(estbInfoHtml(m));
    hydrate(info);
    if (acaoFoco) focusAction(acaoFoco, acaoFoco === 'estb-dar' ? foco.getAttribute('data-id') : m.uid);
    var nome = raiz.querySelector('[data-vit-nome]');
    if (nome) nome.textContent = m.name;
    pastoBotoesAtualiza(raiz);
    var cv = raiz.querySelector('canvas[data-vitrine]');
    if (cv && cv.__vit) cv.__vit.troca(m, dir);
    raiz.classList.remove('vit--entra-e', 'vit--entra-d');
    if (dir && !reduced()) { void raiz.offsetWidth; raiz.classList.add(dir < 0 ? 'vit--entra-e' : 'vit--entra-d'); }
    var verde = raiz.querySelector('.estb-verde');
    if (verde) verde.textContent = estbVerdeTxt();
    var an = raiz.querySelector('[data-vit-anuncio]');
    if (an) an.textContent = vitAnuncioTxt(m);
    acordaLaco();
  }
  // mostra o cavalo uid na cena (o botão do cavalo): ele e o da frente trocam de lugar (Pasto.troca; os
  // outros ficam onde estão), e ele chega do lado em que estava. false fora do Estábulo ou com um uid que não existe (nada
  // muda)
  function vitMostra(uid) {
    if (ui.screen !== 'estabulo' || !mountByUid(uid)) return false;
    var A = pastoAtrib().uids, j = A.indexOf(uid), dir = 0;
    if (j > 0) {
      var cv = telaEl.querySelector('canvas[data-vitrine]'), L = cv && cv.__vit && cv.__vit.L;
      dir = L && L.lugares[j] && L.lugares[j].cx < L.lugares[0].cx ? -1 : 1;
      ui.pasto = { uids: window.Pasto.troca(A, uid) };
    }
    vitEscolhe(uid);
    vitTroca(dir);
    return true;
  }

  // ===========================================================================
  // Rancho, a 1ª aba (spec docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md §4a; plano
  // docs/superpowers/plans/2026-12-20-rancho-a4.md): a cena do rancho de borda a borda, entre o cabeçalho e a barra de
  // abas, com um botão sobre cada prédio. O lugar de tudo é do rancho.js (Rancho.layout), nas medidas do palco
  // (ranchoMedidas). O Rancho só lê o estado: nada aqui grava.
  // ===========================================================================
  // O balão "Próximo" (spec §4a; Rancho.proximo): o resumo do estado, só lendo. A corrida terminada só com a mesma condição
  // da aba Correr (o resultado já existe; o texto nunca o lê); a sala aberta com state.pending e sem isso. Os pontos: os
  // da ativa ou, sem eles, os do primeiro cavalo que tem (o botão abre a ficha dele)
  function ranchoPontosDe() {
    if (!state) return null;
    var a = mountByUid(state.activeId), ms = (a ? [a] : []).concat(state.mounts.filter(function (m) { return m !== a; }));
    for (var i = 0; i < ms.length; i++) if (pontosQueCabem(ms[i]) > 0) return ms[i];
    return null;
  }
  function ranchoEstado() {
    if (!state) return {};
    var corrida = corridaPronta(), m = ranchoPontosDe();
    return { corrida: corrida, sozinha: corrida && !!ui.pareoSozinho, sala: !!state.pending && !corrida, diaria: IT.diariaEstado(state.diaria, hojeDia()).pode,
      bau: !AF.bauVazioE(state.afk.bau), pontos: m ? { nome: m.name, n: pontosQueCabem(m), uid: m.uid } : null, revanche: ginAlgumaRevanche() };
  }
  // os pontos livres de todos os cavalos (o "+N" do Estábulo)
  function ranchoPontosTotal() { return state ? state.mounts.reduce(function (s, m) { return s + pontosQueCabem(m); }, 0) : 0; }
  // D11: o que já foi visitado nesta abertura do jogo (só na memória, nunca no save). O baú entra ao abrir o treino e só
  // sai ao recarregar; os pontos e a revanche entram no toque do balão e saem quando a condição deles apaga (a cada desenho)
  function ranchoVisto(id) { if (!ui.ranchoVistos) ui.ranchoVistos = []; if (ui.ranchoVistos.indexOf(id) < 0) ui.ranchoVistos.push(id); }
  function ranchoVistosLimpa() {
    if (!ui.ranchoVistos || !state) return;
    var e = ranchoEstado();
    ui.ranchoVistos = ui.ranchoVistos.filter(function (v) { return v === 'bau' || (v === 'pontos' ? !!e.pontos : v === 'revanche' ? e.revanche : true); });
  }
  function ranchoProximo() { return window.Rancho.proximo(ranchoEstado(), ui.ranchoVistos || []); }
  // o estado de cada prédio, dito ao leitor de tela no nome dele (os selos são só para os olhos)
  function ranchoEstadoDe(id, e) {
    if (id === 'pista') return e.corrida ? 'Sua corrida terminou' : e.sala ? 'Sua sala está aberta' : '';
    if (id === 'diaria') return e.diaria ? 'Recompensa do dia para pegar' : '';
    if (id === 'treino') return e.bau ? 'Tem prêmio no baú' : '';
    if (id === 'estabulo') { var n = ranchoPontosTotal(); return n > 0 ? n + (n === 1 ? ' ponto livre' : ' pontos livres') : ''; }
    if (id === 'expedicao') return e.revanche ? 'Revanche do líder hoje' : '';
    return '';
  }
  // D4: a carinha da felicidade sobre os cavalos da cerca só em quem está Triste, sem moldura. Uma constante só, para o
  // teste de mesa trocar ('falta': quem não está Feliz; 'todos'; 'nao': nenhuma)
  var RANCHO_CARAS = 'triste';
  function ranchoCaraMostra(faixa) {
    return RANCHO_CARAS === 'todos' || (RANCHO_CARAS === 'falta' && faixa !== 'feliz') || (RANCHO_CARAS === 'triste' && faixa === 'triste');
  }
  // as carinhas de um desenho: no lugar L.cavalos[i].cara, com o rostinho da faixa de agora
  function ranchoCaras(L, A) {
    var out = [];
    A.forEach(function (u, i) {
      var m = mountByUid(u), f = m ? felDe(m).faixa : null, c = L.cavalos[i] && L.cavalos[i].cara;
      if (f && c && ranchoCaraMostra(f)) out.push({ x: c.x, y: c.y, img: rostoCanvas(f), faixa: f, uid: u });
    });
    return out;
  }
  // o balão (V2, a prévia aprovada): o retrato do peão por fora, à esquerda, e o balão de fala creme com o rabicho para ele,
  // a frase e o botão verde com "▶" (fica no lugar do layout, L.balao, posto pelo ranchoPoe)
  function ranchoProximoHtml(P) {
    return '<div class="rancho-prox" data-prox="' + esc(P.id) + '"><canvas class="rancho-prox-retrato" data-rancho-retrato aria-hidden="true"></canvas>' +
      '<div class="rancho-prox-fala"><p class="rancho-prox-frase" aria-hidden="true">' + esc(P.frase) + '</p>' +
      '<button type="button" class="btn rancho-prox-btn" data-acao="rancho-proximo" data-id="' + esc(P.id) + '" aria-label="' + esc(P.sr) + '">' + esc(P.botao) +
      '<span class="rancho-prox-seta" aria-hidden="true"> ▶</span></button></div></div>';
  }
  // o toque no botão do balão: confere de novo (o estado pode ter mudado entre o desenho e o toque; aí só redesenha)
  function ranchoProximoToque(id) {
    var P = ranchoProximo();
    if (P.id !== id) { render(); return; }
    if (id === 'corrida') { ui.pareoPronto = false; ui.pareoSozinho = null; ui.tab = 'correr'; go('corrida'); }
    else if (id === 'sala' || id === 'correr') go('correr');
    else if (id === 'diaria') diariaAbre();   // o mesmo cartão da caixa de correio
    else if (id === 'bau') afkAbre('rancho');
    else if (id === 'pontos') { var e = ranchoEstado(); ranchoVisto('pontos'); goMontaria(e.pontos.uid, 'status'); }
    else if (id === 'revanche') { ranchoVisto('revanche'); go('expedicao'); }
  }
  // os prédios: o id (o data-id do botão), o nome da placa e a frase do leitor de tela
  var RANCHO_PREDIOS = [
    ['pista', 'Pista', 'Pista: correr valendo Ouro'],
    ['estabulo', 'Estábulo', 'Estábulo: seus cavalos'],
    ['haras', 'Haras', 'Haras: cruzar cavalos'],
    ['expedicao', 'Expedição', 'Expedição: o mapa e os ginásios'],
    ['treino', 'Treino', 'Treino: treinar enquanto você está fora'],
    ['diaria', 'Diária', 'Diária: a recompensa do dia'],
    ['loja', 'Loja', 'Loja: itens e mochila']
  ];
  // a cena em pixels de arte: de 240 a 640 de largura e de 340 a 620 de altura (Tarefa 6; 340 desde a revisão de 20/12: em
  // 320 a placa da Expedição encostava nos cavalos, e abaixo do mínimo a página rola); no molde paisagem (a partir de
  // 400 de largura) a altura desce a 280, cortando mais céu (o notebook de 768 px no navegador; revisão de 20/12, C4)
  var RANCHO_W = [240, 640], RANCHO_H = [340, 620], RANCHO_H_PAISAGEM = 280;
  function renderRancho() {
    var e = ranchoEstado(), P = ranchoProximo(), nPontos = ranchoPontosTotal();
    var bs = RANCHO_PREDIOS.map(function (p) {
      // D12: o "!" só no prédio do balão; o "+N" no Estábulo sempre que há pontos livres. Quando o balão aponta para o
      // Estábulo (os pontos), o "+N" é o selo dele, sem o "!" junto (a prévia aprovada; revisão de 20/12, C9)
      var est = ranchoEstadoDe(p[0], e), selos = '';
      if (p[0] === 'estabulo' && nPontos > 0) selos += '<span class="rancho-selo">+' + nPontos + '</span>';
      else if (p[0] === P.alvo) selos += '<span class="rancho-selo rancho-selo--alvo">!</span>';
      var exp = p[0] === 'diaria' ? ' aria-expanded="' + !!ui.diariaAberta + '"' + (ui.diariaAberta ? ' aria-controls="rancho-diaria"' : '') : '';
      return '<button type="button" class="rancho-predio" data-acao="rancho-predio" data-id="' + p[0] + '"' + exp + ' aria-label="' + esc(p[2] + (est ? '. ' + est + '.' : '')) + '">' +
        '<span class="rancho-placa" aria-hidden="true">' + esc(p[1]) + selos + '</span></button>';
    }).join('');
    // o aviso pendente (o progresso restaurado, o save de outra aba): por cima do céu, no topo da cena (no PC, à esquerda
    // do balão), sem empurrar nada; some no próximo desenho, como nas outras telas. A sala que largou sozinha não tem aviso
    // (Entrada P1, D10): o chip do cabeçalho e o balão dizem isso
    var av = noticeHtml(), A = ranchoCavalos().map(mountByUid), at = A[0];
    // os cavalos da cerca: um botão só (abre o Estábulo), e a plaquinha com o nome da ativa
    // cada um com a faixa da felicidade ("Brasa, ativa, feliz; Maré, triste"): a carinha é só para os olhos
    var cav = at ? '<button type="button" class="rancho-cavalos" data-acao="rancho-predio" data-id="cavalos" aria-label="' +
      esc(ranchoCavalosRotulo(A)) + '"></button>' +
      '<span class="estb-plaquinha rancho-nome" aria-hidden="true">' + esc(at.name) + '</span>' : '';
    return '<section class="tela tela--larga rancho" aria-labelledby="t-rancho">' +
      '<h1 class="sr" id="t-rancho" tabindex="-1" data-foco>Rancho</h1>' +
      '<div class="rancho-palco"><canvas class="rancho-cena" data-rancho aria-hidden="true"></canvas>' + cav + bs + (ui.diariaAberta ? ranchoDiariaHtml() : ranchoProximoHtml(P)) +
      (av ? '<div class="rancho-aviso">' + av + '</div>' : '') + '</div>' +
    '</section>';
  }
  // As medidas da cena, lidas da página já montada: a largura do palco (de uma borda à outra; no PC, ao lado da coluna das
  // abas) e a altura da 1ª tela entre o topo do palco e a barra de abas (no PC, o fim da janela), em pixels de arte. k é a
  // grade da interface (gradeS) e css, px de CSS por pixel de arte
  function ranchoMedidas(cv) {
    var r = dpr(), k = gradeS || Math.max(1, Math.round(1.5 * r)), css = k / r, palco = cv.parentElement;
    var pc = (window.innerWidth || 0) >= 900, abas = document.querySelector('.app-abas');
    var W = clamp(Math.floor(palco.getBoundingClientRect().width / css + 1e-6) || RANCHO_W[0], RANCHO_W[0], RANCHO_W[1]);
    var topo = palco.getBoundingClientRect().top + (window.scrollY || 0);
    var fim = !pc && abas ? abas.getBoundingClientRect().top : (window.innerHeight || 0);
    var cabe = Math.floor((fim - topo) / css + 1e-6), H = clamp(cabe, W >= 400 ? RANCHO_H_PAISAGEM : RANCHO_H[0], RANCHO_H[1]);
    // rola: a cena ficou mais alta que o lugar (presa na altura mínima): a página precisa rolar até o fim dela
    return { W: W, H: H, k: k, css: css, pc: pc, rola: H > cabe };
  }
  // o nome acessível do botão dos cavalos: os da cerca, cada um com a faixa da felicidade ("Brasa, ativa, feliz; Maré,
  // triste"); a carinha é só para os olhos
  function ranchoCavalosRotulo(A) {
    return 'Seus cavalos: ' + A.map(function (m, i) { return m.name + (i === 0 ? ', ativa' : '') + ', ' + FEL_NOME[felDe(m).faixa].toLowerCase(); }).join('; ') + '. Abrir o Estábulo.';
  }
  // Os cavalos da cerca (D9): a ativa e os dois primeiros de state.mounts que não são ela
  function ranchoCavalos() {
    if (!state || !state.mounts || !state.mounts.length) return [];
    var a = mountByUid(state.activeId) || state.mounts[0];
    return [a.uid].concat(state.mounts.filter(function (m) { return m.uid !== a.uid; }).map(function (m) { return m.uid; })).slice(0, 3);
  }
  var ranchoUlt = null;   // as medidas da última cena desenhada: o aquecimento assa nelas (ranchoPasso)
  // as gentes da cena: o peão do treino e a dona da vendinha (os corpos dos treinadores, 32 × 48)
  function ranchoGente() { return { peao: treinadorImg('sargento-juazeiro'), lojista: treinadorImg('dona-capineira') }; }
  // as opções do Rancho.assa nas medidas M (o Rancho só usa as imagens prontas)
  function ranchoOpcoes(M) {
    var L = window.Rancho.layout({ W: M.W, H: M.H, k: M.k, css: M.css, n: Math.max(1, ranchoCavalos().length), pc: M.pc });
    return { L: L, g: window.Rancho.grade(M.k), luz: true, gente: ranchoGente(),
      regiao: { nuvens: pastoRegiao.nuvens, horizonte: pastoRegiao.horizonte, meio: pastoRegiao.meio, arquibancada: ranchoRegiao.arquibancada, capim: ranchoRegiao.capim } };
  }
  // um cavalo da cerca: o clone, as opções visuais (só a ativa com o efeito da raridade) e a cor do chão sob os cascos
  function ranchoCavalo(R, l, uid, i) {
    var h = clone(mountByUid(uid)), vis = opcoesVisuais(h, null);
    if (i > 0) delete vis.raridade;
    vis.vista = 'pasto';
    var g = R.g, chao = SP.corDoChaoEm(R.fundo, (l.cx - 16) * g, (l.cx + 16) * g, (l.base + 1) * g, (l.base + 3) * g) || C.palha2;
    return { h: h, vis: vis, chao: chao };
  }
  // A cena do Rancho (rancho.js): o cenário assado (Rancho.assa, do cache) e, a cada quadro do laço vivo, a vida e os
  // cavalos da cerca (Rancho.cena). O custo de cada quadro entra em ambMs.rancho; com movimento reduzido, um quadro parado e
  // nenhuma medida; enquanto o jogo aquece, 2 quadros por segundo (como o pasto). Por cima do canvas, os botões dos prédios,
  // o dos cavalos e a plaquinha da ativa (ranchoPoe). Só nos builds de teste, o layout e os uids em data-rancho
  function drawRancho(cv) {
    var M = ranchoMedidas(cv), s = setupCanvasGrade(cv, M.W, M.H), k = s.k, ctx = s.ctx;
    M.k = k;
    var A = ranchoCavalos(), O = ranchoOpcoes(M), L = O.L, R = null, cav = [];
    // V3: o layout pode mostrar menos cavalos que a lista (2 no tamanho cheio no PC estreito): só os que cabem
    if (L.cavalos.length < A.length) {
      A = A.slice(0, L.cavalos.length);
      var bcv = cv.parentElement.querySelector('.rancho-cavalos');
      if (bcv) bcv.setAttribute('aria-label', ranchoCavalosRotulo(A.map(mountByUid)));
    }
    cv.parentElement.style.height = (M.H * M.css) + 'px';
    cv.setAttribute('data-arte', M.W + 'x' + M.H + ' z' + k);
    ranchoUlt = M; M.uids = ranchoCavalos().join();
    // C3: a cena presa na altura mínima não cabe acima da barra de abas: a página volta a ter a sobra de baixo e rola
    document.documentElement.classList.toggle('app-rancho-rola', !!M.rola);
    function assa() {
      var novo = window.Rancho.assa(ranchoOpcoes(M));
      if (novo === R) return false;
      R = novo;
      cav = A.map(function (u, i) { return ranchoCavalo(R, L.cavalos[i], u, i); });
      return true;
    }
    function cavalos(c2, t) {
      for (var i = 0; i < cav.length; i++) pastoDesenha(c2, k, L.cavalos[i], cav[i], reduced() ? 0.5 : t + i * 7.3, cav[i].vis, 0, null, false);
    }
    var e = ranchoEstado(), op = { k: k, parado: false, L: L, cavalos: cavalos, caras: ranchoCaras(L, A), bau: e.bau, correio: e.diaria };
    var item = {
      drawn: false, rancho: true,
      // as imagens da região ou das gentes chegaram: assa de novo e, se mudou, desenha
      refaz: function () { ranchoRetrato(cv.parentElement); if (assa()) { item.drawn = false; item.draw(item.t || 0); } },
      draw: function (t) {
        if (item.drawn && reduced()) return;
        if (item.drawn && aqueceFila && aqueceFila.length && t !== 0 && t >= (item.tq || 0) && t - (item.tq || 0) < 0.5) return;
        item.tq = t;
        item.drawn = true; item.t = t;
        op.parado = reduced();
        var t0 = window.performance.now();
        window.Rancho.cena(ctx, R, t, op);
        if (!op.parado && t !== 0) ambConta('rancho', t0);   // o quadro do instante 0 (a troca de tela) não é do laço
      }
    };
    assa();
    ranchoPoe(cv, L, M.css);
    ranchoRetrato(cv.parentElement);
    /*@teste:inicio*/
    cv.setAttribute('data-rancho', JSON.stringify({ W: M.W, H: M.H, k: k, uids: A, L: L, caras: op.caras.map(function (c) { return { x: c.x, y: c.y, faixa: c.faixa, uid: c.uid }; }) }));
    /*@teste:fim*/
    item.draw(0);
    vivo(item, cv);
    telaItems.push(item);
  }
  // o retrato do balão: o peão da cena ampliado (D10, provisório; Rancho.retrato, assado uma vez)
  function ranchoRetrato(palco) {
    var cv = palco && palco.querySelector('canvas[data-rancho-retrato]'), im = ranchoGente().peao;
    if (!cv) return;
    var s = setupCanvasGrade(cv, 32, 32), r = window.Rancho.retrato(im);
    s.ctx.clearRect(0, 0, cv.width, cv.height);
    if (r) s.ctx.drawImage(r, 0, 0, cv.width, cv.height);
  }
  // a lista de cavalos da cerca mudou fora do Rancho (a ativa, um cavalo novo, o save de outra aba): o aquecimento ganha o
  // passo do Rancho, para a volta não assar dentro da troca (os cavalos não entram no assado; só a cena do layout novo)
  function ranchoConfere() {
    if (!ranchoUlt || !state || !aqueceFila || aqueceFila.indexOf(ranchoPasso) >= 0) return;
    if (ranchoUlt.uids === ranchoCavalos().join()) return;
    aqueceFila.push(ranchoPasso);
    if (aqueceFila.length === 1) aqueceAgenda(20);
  }
  // o passo do aquecimento: assa o Rancho nas medidas da última cena, esperando as imagens do Cerrado (como o pastoPasso)
  function ranchoPasso() {
    if (!ranchoUlt || !state || !window.Rancho) return true;
    if (pastoRegiaoFalta()) return false;
    var naTela = telaItems.filter(function (it) { return it.rancho; });
    if (naTela.length) naTela.forEach(function (it) { it.refaz(); });
    else window.Rancho.assa(ranchoOpcoes(ranchoUlt));   // fica no cache (Rancho.assa guarda 2)
    ranchoUlt.uids = ranchoCavalos().join();
    return true;
  }
  // as imagens que o Rancho usa chegaram (a região, as gentes): a cena na tela é refeita; fora dela, o passo do Rancho
  function ranchoChegou() {
    var naTela = telaItems.filter(function (it) { return it.rancho; });
    if (naTela.length) { naTela.forEach(function (it) { it.refaz(); }); return; }
    if (!aqueceFila || !ranchoUlt || aqueceFila.indexOf(ranchoPasso) >= 0) return;
    aqueceFila.push(ranchoPasso);
    if (aqueceFila.length === 1) aqueceAgenda(20);
  }
  // os botões dos prédios sobre o canvas: cada um na caixa de toque do layout, com a placa no lugar dela
  function ranchoPoe(cv, L, css) {
    var palco = cv.parentElement, ox = cv.offsetLeft, oy = cv.offsetTop;
    var bs = palco ? palco.querySelectorAll('.rancho-predio') : [];
    for (var i = 0; i < bs.length; i++) {
      var p = L.predios[bs[i].getAttribute('data-id')];
      if (!p) continue;
      var t = p.toque, x = ox + t.x * css, y = oy + t.y * css, st = bs[i].style, pl = bs[i].querySelector('.rancho-placa');
      st.left = x + 'px'; st.top = y + 'px'; st.width = (t.w * css) + 'px'; st.height = (t.h * css) + 'px';
      if (pl) {
        pl.style.left = (ox + p.placa.x * css - x) + 'px'; pl.style.top = (oy + p.placa.y * css - y) + 'px';
        // perto do topo da cena o selo sairia por cima dela (atrás do cabeçalho): vai para o lado da placa (C8)
        pl.classList.toggle('rancho-placa--topo', oy + p.placa.y * css < 18);
      }
    }
    var dc = palco && palco.querySelector('.rancho-diaria');
    if (dc && L.diaria) {
      // o cartão cresce a partir do lugar (o "Ver os 7 dias" aberto, um prêmio de duas linhas), sem sair do palco: no celular
      // para cima, da base do balão; no PC (o balão no alto) para baixo
      var d = L.diaria, alto = !!(L.balao && L.balao.onde === 'alto');
      dc.style.left = (ox + d.x * css) + 'px'; dc.style.width = (d.w * css) + 'px';
      if (alto) {
        dc.style.top = (oy + d.y * css) + 'px'; dc.style.bottom = '';
        dc.style.maxHeight = Math.max(d.h * css, palco.clientHeight - (oy + d.y * css) - 4) + 'px';
      } else {
        dc.style.top = ''; dc.style.bottom = Math.max(0, palco.clientHeight - (oy + (d.y + d.h) * css)) + 'px';
        dc.style.maxHeight = Math.max(d.h * css, oy + (d.y + d.h) * css - 4) + 'px';
      }
      dc.setAttribute('data-onde', alto ? 'alto' : 'baixo');
    }
    var bx = palco && palco.querySelector('.rancho-prox');
    if (bx && L.balao) {
      var b = L.balao;
      // o balão é mais alto que o lugar quando a altura do botão (44 px) passa da do lugar (@3: 36 × 4/3 = 48 px de lugar, 59 de
      // balão): embaixo ele cresce para cima, da base do lugar, e nunca entra atrás da barra de abas; no alto, para baixo
      bx.style.left = (ox + b.x * css) + 'px'; bx.style.width = (b.w * css) + 'px'; bx.style.minHeight = (b.h * css) + 'px';
      if (b.onde === 'alto') { bx.style.top = (oy + b.y * css) + 'px'; bx.style.bottom = ''; }
      else { bx.style.top = ''; bx.style.bottom = Math.max(0, palco.clientHeight - (oy + (b.y + b.h) * css)) + 'px'; }
      bx.setAttribute('data-onde', b.onde);
    }
    var bc = palco && palco.querySelector('.rancho-cavalos'), nm = palco && palco.querySelector('.rancho-nome');
    if (bc) { var q = L.toqueCavalos; bc.style.left = (ox + q.x * css) + 'px'; bc.style.top = (oy + q.y * css) + 'px'; bc.style.width = (q.w * css) + 'px'; bc.style.height = (q.h * css) + 'px'; }
    if (nm) {
      // a plaquinha: no máximo a largura do layout (o nome longo sai com reticências) e 8 px de CSS de cada borda (C10)
      nm.style.maxWidth = ((L.nome.w || 68) * css) + 'px';
      var w = nm.offsetWidth, lim = palco.clientWidth;
      nm.style.left = clamp(ox + L.nome.x * css, w / 2 + 8, Math.max(w / 2 + 8, lim - w / 2 - 8)) + 'px';
      nm.style.top = Math.min(oy + L.nome.y * css, palco.clientHeight - nm.offsetHeight - 8) + 'px';
    }
    // o aviso: no PC, à esquerda do balão, sem cobri-lo (B3); no celular, no topo da cena
    var av = palco && palco.querySelector('.rancho-aviso');
    if (av && L.balao && L.balao.onde === 'alto') { av.style.left = '8px'; av.style.marginLeft = '0'; av.style.right = Math.max(8, palco.clientWidth - (ox + L.balao.x * css) + 8) + 'px'; }
  }
  function focoNoPredio(id) {
    var el = telaEl.querySelector('.rancho-predio[data-id="' + id + '"]');
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  }
  // o toque num prédio: a tela dele (o Haras e o Treino voltam ao Rancho; a Diária abre no lugar do balão, Tarefa 8)
  function ranchoAbre(id) {
    if (id === 'diaria') { if (ui.diariaAberta) diariaFecha(); else diariaAbre(); return; }
    // a Pista com a corrida pronta abre a corrida, como a aba Correr e o "Ver" do balão (revisão de 20/12, B2)
    if (id === 'pista') { if (corridaPronta()) { ui.pareoPronto = false; ui.pareoSozinho = null; ui.tab = 'correr'; go('corrida'); } else go('correr'); }
    else if (id === 'estabulo' || id === 'cavalos') go('estabulo');
    else if (id === 'haras') { ui.harasDe = 'rancho'; go('haras'); }
    else if (id === 'expedicao') go('expedicao');
    else if (id === 'treino') afkAbre('rancho');
    else if (id === 'loja') go('loja');
  }

  // Aba Estábulo: a cena com o cartão do cavalo (e o aviso pendente, dentro do painel da cena: o Estábulo é a tela em que o
  // jogo abre, e o aviso fica na 1ª tela), o cartão da recompensa diária e a lista de montarias
  function renderEstabulo() {
    return '<section class="tela tela--larga estb-tela" aria-labelledby="t-estabulo">' + vitrineHtml(noticeHtml()) + '</section>';
  }

  // ===========================================================================
  // Aba Correr: montaria ativa, entrada e "Procurar corrida" (a sala aberta nunca é re-sorteada)
  // ===========================================================================
  // Cartão do páreo (C9): os três avisos do novato moram na gaveta "Como funciona ›", agora para todos, com a nota do pote e
  // a do Dado da Sorte; o "12" é o do relógio. Na tela fica só a frase do compromisso (compromissoHtml)
  function comoFuncionaHtml() {
    var item = function (ic, txt) { return '<li>' + ic + '<span>' + esc(txt) + '</span></li>'; };
    return '<ul class="tres-avisos" role="list">' +
      item(iconeHtml('aba-correr', ''), 'A sala larga sozinha em ' + E.preparacaoS + ' s e cobra a entrada.') +
      item(climaIcone('sol'), 'O clima ajuda ou atrapalha cada elemento.') +
      item(iconeHtml('moeda-ouro', COIN), 'Os primeiros colocados dividem o pote.') + '</ul>' +
      '<p class="nota"><b>O pote.</b> ' + esc(ajudaTxt('pote')) + '</p><p class="nota"><b>Dado da Sorte.</b> ' + esc(ajudaTxt('dado')) + '</p>';
  }
  // C17: a sala não se cancela, e quem decide pagar é o "Procurar corrida": a frase fica junto do botão, para todos
  function compromissoHtml(entrada) {
    return '<p class="correr-compromisso">Ao procurar, a sala abre e <b>larga em ' + E.preparacaoS + ' s</b>. A entrada (' + fmt(entrada) + ') sai na largada e <b>não dá para desistir</b>.</p>';
  }
  // as linhas de cavalo das gavetas de troca (aba Correr e sala): o que corre agora vem marcado, sem botão; extra(m) é a 2ª
  // linha de cada um e botao(m) os atributos do botão
  function trocaListaHtml(botao, extra, cls) {
    return '<ul class="troca-lista' + (cls ? ' ' + cls : '') + '">' + state.mounts.map(function (m) {
      var on = m.uid === state.activeId, tag = on ? 'div' : 'button';
      return '<li><' + tag + (on ? '' : ' type="button"' + botao(m)) + ' class="troca-linha' + (on ? ' troca-linha--on' : '') + '">' + iconHtml(elementOf(m.element).id) +
        '<span class="troca-txt"><b>' + esc(m.name) + '</b><small>' + (on ? '<span class="troca-agora">Corre agora</span> · ' : '') + extra(m) + '</small></span>' +
        '<span class="troca-poder">Poder <b>' + RS.powerRating(clone(m)) + '</b></span></' + tag + '></li>';
    }).join('') + '</ul>';
  }
  function correrTrocaHtml() {
    return trocaListaHtml(function (m) { return ' data-acao="ativar" data-id="' + esc(m.uid) + '"'; },
      function (m) { return esc(elementOf(m.element).name + ' · Nv ' + m.level); });
  }
  // C3: o maior 1º prêmio que a PRÓXIMA sala do jogador pode pagar com esta entrada: os tamanhos de campo da faixa dela
  // (Sala.faixaDaSala: 4 ou 5 na estreia, até 8 depois), a divisão do pote da simulação e o bônus de insígnia da conta. É só
  // conta: nada é sorteado, montado nem gravado
  function tetoDoPremio(entrada) {
    var f = SL.faixaDaSala(RAPIDO ? null : state.raceCounter + 1), teto = 0;
    for (var n = f.nMin; n <= f.nMax; n++) {
      var ordem = [];
      for (var i = 0; i < n; i++) ordem.push(i);
      teto = Math.max(teto, RS.payouts(entrada, n, ordem).prizes[0].amount);
    }
    return CT.comBonusOuro(teto, bonusConta());
  }
  function renderCorrer() {
    var h = playerHorse();
    var rating = RS.powerRating(h);   // sem equipamento (spec 1b §7)
    var broke = state.gold < MIN_ENTRY;
    var tier = effectiveTier();
    var P = state.pending;

    var tierOpts = E.entryTiers.map(function (t) {
      var can = state.gold >= t && !P;
      var on = P ? (!P.training && P.fee === t) : (state.gold >= t && tier === t);
      return '<button type="button" class="btn opcao opcao--centro" data-acao="tier" data-id="' + t + '" aria-pressed="' + on + '"' + (can ? '' : ' disabled') + '>' +
        '<span class="opcao-nome">' + ouroHtml(t) + '</span><span class="opcao-desc">' + (state.gold < t ? 'Sem Ouro' : P ? 'Entrada' :
          '<span data-teto="' + tetoDoPremio(t) + '">1º leva até ' + fmt(tetoDoPremio(t)) + '</span>') + '</span></button>';
    }).join('');

    var cta, eL = salaEstado();
    if (P) {
      cta = salaForaHtml(eL);   // Entrada P1 (D9): a sala larga sozinha e cobra a entrada, mesmo com você fora dela
    } else if (eL && eL.tipo === 'largou') {
      // V3 (revisão de 22/12/2026): a sala largou com o jogador nesta aba; a corrida pronta é o botão principal, e procurar
      // outra (que descarta a que largou sem ser vista) fica embaixo, como secundário
      cta = salaForaHtml(eL) + (broke
        ? '<button type="button" class="btn" data-acao="treino">Treino gratuito</button>'
        : '<button type="button" class="btn" data-acao="procurar">Procurar corrida</button>');
    } else if (broke) {
      cta = '<p class="aviso aviso--perda">Seu Ouro não cobre a menor entrada (' + MIN_ENTRY + '). Faça um treino gratuito: sem aposta, rende XP e de 10 a 30 de Ouro.</p>' +
        '<button type="button" class="btn btn--ouro btn--grande" data-acao="treino">Treino gratuito</button>';
    } else {
      cta = compromissoHtml(tier) + '<button type="button" class="btn btn--ouro btn--grande" data-acao="procurar">Procurar corrida</button>';
    }
    var gav = !ui.gaveta ? '' : ui.gaveta.id === 'correr-como' ? gavetaHtml('correr-como', 'Como funciona', comoFuncionaHtml()) :
      ui.gaveta.id === 'correr-troca' && !P ? gavetaHtml('correr-troca', 'Trocar de cavalo', correrTrocaHtml()) : '';

    return '<section class="tela tela--correr" aria-labelledby="t-correr">' +
      '<h1 class="titulo titulo--tela" id="t-correr" tabindex="-1" data-foco>Correr</h1>' + noticeHtml() +
      '<article class="caixa correr-quem" aria-label="Montaria ativa"><span class="rotulo">Quem corre</span>' +
        // Entrada P1 (Tarefa 8): abaixo de 900 px a caixa fica compacta (o retrato pequeno ao lado dos dados), para o
        // "Procurar corrida" caber acima das abas; no PC, como antes. XP e os ⓘ de Poder e liga ficam na ficha do cavalo
        '<div class="cavalo-cabeca' + (window.innerWidth < 900 ? ' cavalo-cabeca--compacta' : '') + '">' + portraitHtml(h, window.innerWidth < 900 ? { selo: true, tamanho: 'pequeno' } : { selo: true }) +
          '<div class="cavalo-info"><h2 class="cavalo-nome">' + esc(h.name) + '</h2>' +
          '<div class="linha-meta">' + elementHtml(h.element) + '<span>Poder <b>' + rating + '</b></span></div>' +
          '<div class="linha-meta">' + leagueHtml(rating) + '</div>' +
        '</div>' +
        // C4: trocar de cavalo antes de procurar, sem ir ao Estábulo; com a sala aberta quem troca é ela (só até o Poder dela)
        (!P && state.mounts.length > 1 ? '<button type="button" class="btn btn--pequeno correr-trocar" data-acao="gaveta-abrir" data-id="correr-troca" aria-haspopup="dialog" aria-label="Trocar de cavalo">Trocar</button>' : '') +
        '</div>' +
        (GEAR_PVP ? '<div class="tela-cabeca"><span class="rotulo">Equipamento</span>' + gearSummaryHtml(activeMount()) +
          '<div class="acoes"><button type="button" class="btn btn--pequeno" data-acao="equipar-tela" data-id="' + esc(state.activeId) + '">Equipar</button></div></div>' : '') +
      '</article>' +
      '<section class="caixa correr-vale" aria-labelledby="r-entrada">' +
        '<div class="tela-cabeca"><div class="rotulo-linha correr-vale-cab"><span class="rotulo" id="r-entrada">Quanto vale</span>' +
          '<button type="button" class="link-gaveta" data-acao="gaveta-abrir" data-id="correr-como" aria-haspopup="dialog">Como funciona ›</button></div>' +
          '<div class="opcoes opcoes--3 opcoes--tier" role="group" aria-labelledby="r-entrada">' + tierOpts + '</div></div>' + cta +
      '</section>' + gav +
      '</section>';
  }

  // ===========================================================================
  // Aba Expedição: os ginásios (spec 2026-11-17-ginasios §4, §8–§10) na ilha viva (plano 2026-12-24)
  // ===========================================================================
  // Os textos saem do catálogo (GameData.GYMS, ELEMENTS, SURFACES, BLOCK_TYPES, ITEMS, GYM): nada de nome ou número
  // escrito aqui. O progresso é state.ginasios[id].etapa (0–5: quantas vencidas; 5 é a insígnia).
  function ginEtapasTotal(id) { return GD.GYMS[id].etapas.length; }
  function ginProgresso(id) { return state.ginasios[id].etapa; }
  function ginTemInsignia(id) { return ginProgresso(id) === ginEtapasTotal(id); }
  function ginProgressoTxt(id) { return ginProgresso(id) + ' de ' + ginEtapasTotal(id) + ' vencidos'; }
  // "Ponto fraco: Água vence Fogo" (o elemento que vence o do ginásio)
  function ginFracoTxt(id) { return 'Ponto fraco: ' + elementOf(GD.GYMS[id].fraco).name + ' vence ' + elementOf(GD.GYMS[id].element).name; }
  // O modo da etapa i hoje, perguntado ao Ginasio.podeDesafiar só pela parte da etapa e do dia (Ouro, mochila e time à
  // vontade): { pode: o preparo abre (a etapa próxima, ou a revanche do líder livre hoje), revanche: é a revanche do líder
  // (livre hoje, ou já tentada hoje: o motivo 'revanche-hoje') }. A regra do dia e da revanche fica inteira no módulo: a tela
  // nunca decide sozinha se é revanche (o texto, a entrada mostrada e a cobrada saem daqui ou do mesmo podeDesafiar).
  function ginModo(id, i, hoje) {
    var r = GN.podeDesafiar({ gymId: id, etapa: i, progresso: state.ginasios, hoje: hoje === undefined ? hojeDia() : hoje, ouroLivre: Infinity,
      cabe: function () { return true; }, timeLen: 1 });
    return { pode: r.ok, revanche: r.ok ? r.revanche === true : r.motivo === 'revanche-hoje' };
  }
  // a revanche do líder livre hoje / já tentada hoje (com a insígnia; sem ela, nenhuma das duas)
  function ginRevancheHoje(id) { var m = ginModo(id, ginEtapasTotal(id) - 1); return m.pode && m.revanche; }
  function ginRevancheFeita(id) { var m = ginModo(id, ginEtapasTotal(id) - 1); return !m.pode && m.revanche; }
  function ginAlgumaRevanche() { return GD.GYM_ORDER.some(ginRevancheHoje); }
  // o bônus da insígnia em uma frase (o mesmo do wiki, mais curto)
  function ginBonusTxt(id) {
    var ins = GD.GYM.insignias[id];
    var v = (ins.valor * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    if (ins.tipo === 'ouro') return '+' + v + '% de Ouro nos prêmios das corridas valendo';
    if (ins.tipo === 'xp') return '+' + v + '% de XP para os cavalos';
    if (ins.tipo === 'skill') return '+' + v + ' pontos na chance de aprender skill ao subir de nível';
    return '';
  }
  function ginInsigniaIcone(id) { return iconeHtml(GD.GYMS[id].insignia.icone, '', 32); }
  function ginEtapaRotulo(e, i) { return e.lider ? 'Líder' : 'Soldado ' + (i + 1); }
  function ginCavalosTxt(n) { return n === 1 ? '1 cavalo' : n + ' cavalos'; }
  // "Nível 12" (ou "Nível 12 a 14", se os cavalos da etapa tiverem níveis diferentes)
  function ginNivelTxt(e) {
    var ns = e.cavalos.map(function (c) { return c.level; });
    var lo = Math.min.apply(null, ns), hi = Math.max.apply(null, ns);
    return 'Nível ' + lo + (hi > lo ? ' a ' + hi : '');
  }
  function ginEntradaTxt(e) { return 'Entrada: ' + fmt(e.entrada) + ' de Ouro'; }
  function ginJunta(partes) { return partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1] : partes.join(''); }
  // o prêmio da 1ª vitória: o Ouro, os itens (nomes do catálogo) e, no líder, a insígnia
  function ginPremioTxt(id, e) {
    var partes = e.premio.ouro ? [fmt(e.premio.ouro) + ' de Ouro'] : [];
    e.premio.itens.forEach(function (it) { partes.push(itemQtdTxt(it, 1)); });
    if (e.premio.pergaminhos) partes.push(itemQtdTxt('pergaminho', e.premio.pergaminhos));
    if (e.lider) partes.push('a ' + GD.GYMS[id].insignia.name);
    return ginJunta(partes);
  }
  // a pista da casa numa frase: "1.200 m de terra: subida 650 m, curva 350 m e subida 200 m."
  function ginPistaTxt(p) {
    return fmt(p.distance) + ' m de ' + GD.SURFACES[p.surface].name.toLowerCase() + ': ' +
      ginJunta(p.blocks.map(function (b) { return GD.BLOCK_TYPES[b.type].name.toLowerCase() + ' ' + fmt(b.to - b.from) + ' m'; })) + '.';
  }

  // Ginásio fechado (D4, sequência): tocar nele só diz o motivo
  function ginAberto(id) { return GN.aberto(id, state.ginasios); }
  function ginFechadoTxt(id) { var a = GN.anterior(id); return a ? 'Abre quando você vencer o líder do ' + GD.GYMS[a].name + '.' : ''; }
  // o progresso em cinco quadradinhos: vencida, a da vez (só com o ginásio aberto) e a que falta
  function ginPassosHtml(id) {
    var p = ginProgresso(id), o = '';
    for (var i = 0; i < ginEtapasTotal(id); i++) o += '<i class="' + (i < p ? 'ok' : i === p && ginAberto(id) ? 'vez' : '') + '"></i>';
    return '<span class="gin-passos" aria-hidden="true">' + o + '</span>';
  }
  // ---- A tela da Expedição: a ilha de borda a borda, com um botão em cada ginásio, e embaixo, presos, o cartão do próximo
  // desafio e os três ladrilhos. ui.exp = { sel }: o ginásio fechado que foi tocado (o cartão diz o motivo). Tela raiz: nunca
  // abre uma folha, porque o "voltar" do Android sairia do jogo.
  function expProximo() { return GN.proximo(state.ginasios, hojeDia()); }
  function expSel() { var s = ui.exp && ui.exp.sel; return s && hasOwn(GD.GYMS, s) && !ginAberto(s) ? s : null; }
  // o ginásio com o anel: o fechado que foi tocado ou o da vez
  function expVez() { var P = expProximo(); return expSel() || (P ? P.gymId : null); }
  function expMostraVez() {
    var linha = colunaFixa() && telaEl.querySelector('.exp-rola .gin-item[aria-pressed="true"]');
    if (linha) linha.scrollIntoView({ block: 'nearest' });   // no PC, a linha escolhida sai de baixo do cartão
    mostraInteiro(telaEl.querySelector('.mapa-alvo--vez'));
  }
  // ao abrir a ilha no celular, a página rola o que falta para o ginásio de baixo sair inteiro (com a placa) de trás do cartão;
  // o da vez manda: se os dois não couberem na tela (baixa, com o Fogo na vez), fica o da vez e o alto do mapa
  function expEnquadra() {
    var baixo = !colunaFixa() && ui.screen === 'expedicao' && telaEl.querySelector('.mapa-alvo--ginasio[data-id="' + GD.GYM_ORDER[0] + '"]');
    if (baixo) {
      mostraInteiro(baixo);
      var y = window.scrollY;
      expMostraVez();
      if (window.scrollY === y) return;
      window.scrollTo(0, 0);
    }
    expMostraVez();
  }
  function expCartao(img, sobre, nome, txt) {
    return '<div class="exp-cartao">' + img + '<div>' + (sobre ? '<p class="exp-sobre">' + esc(sobre) + '</p>' : '') + '<h2>' + esc(nome) + '</h2>' + (txt ? '<p>' + txt + '</p>' : '') + '</div></div>';
  }
  function expCartaoHtml() {
    var sel = expSel(), P = expProximo();
    if (sel) return expCartao(ginInsigniaIcone(sel), 'Fechado', GD.GYMS[sel].name, esc(ginFechadoTxt(sel))) + '<button type="button" class="btn btn--grande" data-acao="exp-vez">Ir para a vez</button>';
    if (!P) return '<p class="nota exp-fim-dia">Tudo vencido por hoje. As revanches voltam amanhã.</p>';
    var e = GD.GYMS[P.gymId].etapas[P.etapa];
    return expCartao(treinadorBustoHtml(e.nome), P.revanche ? 'Revanche de hoje' : 'Próximo desafio · ' + (P.etapa + 1) + ' de ' + ginEtapasTotal(P.gymId), e.nome,
      esc(GD.GYMS[P.gymId].name + (e.lider && !P.revanche ? ' · vale a insígnia' : ''))) +
      '<button type="button" class="btn btn--grande estb-verde" data-acao="exp-proximo">Montar o time ›</button>';
  }
  function expLadrilho(acao, icone, nome, extra) { return '<button type="button" class="exp-lad" data-acao="' + acao + '">' + icone + '<span>' + nome + '</span>' + (extra || '') + '</button>'; }
  function expLadrilhosHtml() {
    var n = AF.bauVazioE(state.afk.bau) ? 0 : afkBauLinhasN(state.afk.bau);
    return '<div class="exp-ladrilhos">' +
      expLadrilho('afk-abrir', '<span class="item-icone item-icone--bau" aria-hidden="true"></span>', 'Treino', n ? '<span class="exp-selo"><span class="sr">, no baú: </span>' + fmt(n) + '<span class="sr">' + (n === 1 ? ' prêmio' : ' prêmios') + '</span></span>' : '') +
      expLadBestiario() + expLadForja() + '</div>';
  }
  function expLadBestiario() { return expLadrilho('bestiario-abrir', '<span class="item-icone item-icone--trofeu-grama" aria-hidden="true"></span>', 'Bestiário'); }
  function expLadForja() { return expLadrilho('forja-abrir', iconeHtml('pedra-negra', '', 24), 'Forja'); }
  // os três ginásios em linhas: no PC, ao lado da ilha; no celular, só sem a arte do mapa
  function ginLinhasHtml() {
    var sel = expSel();
    return '<ul class="gin-lista">' + GD.GYM_ORDER.map(function (id) {
      var ins = ginTemInsignia(id), aberto = ginAberto(id);
      return '<li><button type="button" class="gin-item' + (aberto ? '' : ' gin-item--fechado') + '" data-acao="ginasio-abrir" data-id="' + esc(id) + '"' + (aberto ? '' : ' aria-pressed="' + (sel === id) + '"') + '>' + ginInsigniaIcone(id) +
        '<span><b>' + esc(GD.GYMS[id].name) + '</b><small>' + esc(!aberto ? 'Fechado' : ins ? GD.GYMS[id].insignia.name + ' · ' + (ginRevancheHoje(id) ? 'Revanche hoje' : 'Revanche amanhã') : ginProgressoTxt(id)) + '</small></span>' + ginPassosHtml(id) + '</button></li>';
    }).join('') + '</ul>';
  }
  function renderExpedicao() {
    var mapa = mapaMundoHtml(), lista = colunaFixa() || !mapa;
    return expTelaHtml('exp-ilha', 't-expedicao', mapa, (mapa ? '' : EXP_H1) + (lista ? ginLinhasHtml() : ''),
      '<div class="barra-acao haras-acao exp-acao">' + expCartaoHtml() + expLadrilhosHtml() + '</div>', '', '');
  }
  var EXP_H1 = '<h1 class="sr" id="t-expedicao" tabindex="-1" data-foco>Expedição</h1>';

  // Subtela "ginasio" (ui.gym = { id, etapa }): a trilha do ginásio (etapa null) ou o detalhe da etapa próxima (etapa
  // 0–4) ou da revanche do líder. O detalhe só fica aberto enquanto o módulo deixa (ginModo: a etapa próxima, ou a revanche
  // livre hoje); se o progresso mudou (outra aba, gaveta DEV, a revanche de hoje feita em outra aba), volta à trilha.
  // Com o resumo de um desafio pago (ui.gym.res), o resumo. O cavalo do time que saiu do save (outra aba) sai do time.
  function renderGinasio() {
    var G0 = ui.gym;
    if (!G0 || !hasOwn(GD.GYMS, G0.id)) return renderExpedicao();
    if (G0.res) return ginResumoHtml(G0.res);
    G0.time = (G0.time || []).filter(function (u) { return !!mountByUid(u); });
    if (G0.etapa !== null && !ginModo(G0.id, G0.etapa).pode) G0.etapa = null;
    return G0.etapa === null ? trilhaTelaHtml(G0.id) : etapaDetalheHtml(G0.id, G0.etapa);
  }
  // o estado da etapa i na trilha (o cartão e o mapa usam o mesmo)
  function ginEtapaEstado(id, i) {
    var e = GD.GYMS[id].etapas[i], p = ginProgresso(id), modo = e.lider && ginTemInsignia(id) ? ginModo(id, i) : null;
    return modo && modo.revanche ? (modo.pode ? 'revanche' : 'feita') : i < p ? 'vencida' : i === p ? 'proxima' : 'fechada';
  }
  // ---- A trilha em tela cheia: cada parada do mapa é um botão que só escolhe (ui.gym.sel); quem age é o cartão dela, na
  // barra presa: montar o time (a da vez e a revanche), treinar contra um vencido ou voltar à da vez. A placa do ginásio, no
  // canto, tem o progresso, o ponto fraco e o bônus da insígnia (gaveta). No PC, a placa e a lista das cinco ficam ao lado.
  function ginSelPadrao(id) { return Math.min(ginProgresso(id), ginEtapasTotal(id) - 1); }
  function ginSel() { var g = ui.gym, i = g.sel; return i >= 0 && i < ginEtapasTotal(g.id) ? i : ginSelPadrao(g.id); }
  var PARADA_ESTADO_TXT = { vencida: 'vencido', proxima: 'a vez', fechada: 'fechado', revanche: 'revanche hoje', feita: 'revanche amanhã' };
  function ginParadaRotulo(id, i) { return GD.GYMS[id].etapas[i].nome + ', ' + PARADA_ESTADO_TXT[ginEtapaEstado(id, i)]; }
  function ginParadaMeta(id, i) { var e = GD.GYMS[id].etapas[i]; return ginCavalosTxt(e.cavalos.length) + ' · ' + ginNivelTxt(e); }
  function ginParadaHtml(id, i) {
    var g = GD.GYMS[id], e = g.etapas[i], st = ginEtapaEstado(id, i), rev = st === 'revanche', joga = st === 'proxima' || rev;
    var txt = joga ? esc(ginParadaMeta(id, i)) + ' · entrada ' + ouroHtml(ginEntrada(id, i, rev)) + '<br>' + esc((rev ? 'Prêmio de hoje: ' + ginRevPremioTxt(id) : 'Prêmio: ' + ginPremioTxt(id, e)) + '.')
      : st === 'vencida' ? 'Vencido. Agora serve de treino para os seus cavalos.' : st === 'feita' ? 'A revanche de hoje já foi. Volte amanhã.' : esc('Fechado: vença ' + g.etapas[i - 1].nome + ' antes.');
    var treina = i < ginProgresso(id) ? '<button type="button" class="btn btn--grande" data-acao="afk-treinar" data-id="' + esc(id + ':' + i) + '">Treinar aqui<span class="sr"> contra ' + esc(e.nome) + '</span></button>' : '';
    var age = joga ? '<button type="button" class="btn btn--grande estb-verde" data-acao="ginasio-etapa" data-id="' + i + '" aria-current="step">' + (rev ? 'Revanche ›' : 'Montar o time ›') + '</button>'
      : st === 'fechada' ? '<button type="button" class="btn btn--grande" data-acao="ginasio-vez">Ir para a vez</button>' : '';
    return '<div class="barra-acao haras-acao exp-acao' + (treina && age ? ' exp-acao--par' : '') + '" data-parada="' + i + '" data-estado="' + st + '">' +
      expCartao(treinadorBustoHtml(e.nome), ginEtapaRotulo(e, i) + ' · ' + elementOf(g.element).name, e.nome, txt) + treina + age + '</div>';
  }
  function trilhaListaHtml(id) {
    var sel = ginSel();
    return '<ul class="gin-lista">' + GD.GYMS[id].etapas.map(function (e, i) {
      var st = ginEtapaEstado(id, i);
      return '<li><button type="button" class="gin-item gin-item--' + st + '" data-acao="ginasio-parada" data-id="' + i + '" data-estado="' + st + '" aria-pressed="' + (sel === i) + '">' + treinadorBustoHtml(e.nome) +
        '<span><b>' + esc(e.nome) + '</b><small>' + esc(ginEtapaRotulo(e, i) + ' · ' + PARADA_ESTADO_TXT[st]) + '</small><small>' + esc(ginParadaMeta(id, i) + ' · entrada ' + fmt(ginEntrada(id, i, st === 'revanche' || st === 'feita'))) + '</small></span></button></li>';
    }).join('') + '</ul>';
  }
  function ginBonusHtml(id) {
    var g = GD.GYMS[id], tem = ginTemInsignia(id), lider = g.etapas[ginEtapasTotal(id) - 1].nome;
    return '<div class="gin-bonus' + (tem ? '' : ' gin-bonus--falta') + '">' + ginInsigniaIcone(id) + '<div><b>' + esc(g.insignia.name) + '</b><p>' + esc(ginBonusTxt(id)) + '.</p><p class="nota">' +
      esc(tem ? 'Já vale para a conta toda, para sempre.' : 'Começa a valer quando você vencer ' + lider + '.') + '</p></div></div>';
  }
  function trilhaTelaHtml(id) {
    var g = GD.GYMS[id], mapa = trilhaMapaHtml(id), pc = colunaFixa() && !!mapa;
    // sobre o mapa a placa é curta (nome e passos), para não tapar o cavalo ao lado do líder; o ponto fraco aparece na gaveta do Bônus
    var curta = !pc && !!mapa;
    var placa = '<div class="gin-placa' + (curta ? ' gin-placa--curta' : '') + '"><h1 id="t-ginasio" tabindex="-1" data-foco' + (curta ? ' class="sr"' : '') + '>' + esc(g.name) + '</h1>' + (curta ? '<b aria-hidden="true">' + esc(g.name.replace('Ginásio', 'Gin.')) + '</b>' : '') +
      ginPassosHtml(id) + '<span class="sr">' + esc(ginProgressoTxt(id)) + '.</span><p' + (curta ? ' class="sr"' : '') + '>' + esc(ginFracoTxt(id)) + '</p></div>';
    var volta = '<button type="button" class="haras-voltar exp-voltar" data-acao="ginasio-voltar">‹ Ilha</button>';
    var bonus = '<button type="button" class="btn btn--pequeno gin-bonus-btn" data-acao="gaveta-abrir" data-id="gin-insignia" aria-haspopup="dialog">Bônus<span class="peca-i" aria-hidden="true"></span></button>';
    return expTelaHtml('exp-trilha', 't-ginasio', mapa && mapa.replace('</div>', volta + (pc ? '' : placa + bonus) + '</div>'),
      (mapa ? '' : '<div class="gin-topo">' + volta + bonus + '</div>') + (pc || !mapa ? placa : '') + noticeHtml() + (pc ? ginBonusHtml(id) : '') + (pc || !mapa ? trilhaListaHtml(id) : ''),
      ginParadaHtml(id, ginSel()), '', !pc && ui.gaveta && ui.gaveta.id === 'gin-insignia' ? gavetaHtml('gin-insignia', 'Bônus da insígnia', ginBonusHtml(id) + (mapa ? '<p class="gin-fraco">' + esc(ginFracoTxt(id)) + '</p>' : '')) : '');
  }
  // O preparo do desafio numa tela (refino da Expedição, proposta A; medidas da prévia, .cena, .rival, .lh e .acao): a arena com
  // o rival e o 1º do seu time, a faixa do rival, o time (já com a sugestão) e o "Desafiar" preso acima das abas. A pista, os
  // retratos e as estrelas do rival ficam na gaveta "Rival e pista". Na revanche do líder (o módulo diz, ginModo), "Revanche"
  // no título, a entrada da revanche e o prêmio de hoje.
  function etapaDetalheHtml(id, i) {
    var e = GD.GYMS[id].etapas[i], rev = ginModo(id, i).revanche;
    return expTelaHtml('exp-preparo', 't-etapa', '<div class="gin-arena">' + ginArenaCanvasHtml(id, i, ui.gym.time[0]) +
        '<h1 class="sr" id="t-etapa" tabindex="-1" data-foco>' + esc((rev ? 'Revanche: ' : '') + e.nome) + '</h1>' +
        '<button type="button" class="haras-voltar exp-voltar" data-acao="ginasio-voltar">' + esc('‹ ' + GD.GYMS[id].name) + '</button></div>',
      noticeHtml() + ginRivalHtml(id, e) + etapaTimeHtml(id, i), etapaDesafiarHtml(id, i), '<h2>Rival e pista</h2>' + ginPistaGavetaHtml(id, e),
      !colunaFixa() && ui.gaveta && ui.gaveta.id === 'gin-pista' ? gavetaHtml('gin-pista', 'Rival e pista', ginPistaGavetaHtml(id, e)) : '');
  }
  // As telas do desafio (preparo, duelo e resultado): a arena, o corpo e a barra, um embaixo do outro. No PC com a coluna
  // (colunaFixa), duas colunas do tamanho da janela, como o Haras: à esquerda a arena e o quadro (a pista, ou os duelos no
  // resultado); à direita o corpo, que rola por dentro, e a barra no fim
  function expTelaHtml(cls, titulo, arena, corpo, barra, quadro, gaveta) {
    var pc = colunaFixa() && !!arena;
    return '<section class="tela tela--larga exp-tela ' + cls + (pc ? ' exp-tela--pc' : '') + '" aria-labelledby="' + titulo + '">' +
      (pc ? '<div class="exp-esq">' + arena + (quadro ? '<div class="exp-quadro">' + quadro + '</div>' : '') + '</div><div class="exp-dir"><div class="exp-rola">' + corpo + '</div>' + barra + '</div>' : arena + corpo + barra) + (gaveta || '') + '</section>';
  }
  // a cena do preparo sai do catálogo e do time, nunca de um resultado: o 1º cavalo do rival e, se houver, o 1º do seu time
  function ginArenaCanvasHtml(id, i, uid) {
    var e = GD.GYMS[id].etapas[i], a = uid ? mountByUid(uid) : null, b = GN.cavalo(e.cavalos[0]), n = cenaQueue.length;
    cenaQueue.push({ gymId: id, dono: e.nome, a: a, b: b, an: a ? a.name : '', bn: b.name, folA: 1, folB: 1 });
    return '<canvas class="gin-arena-cena" data-cena="' + n + '" data-arena="' + esc('preparo:' + id + ':' + i) + '" role="img" aria-label="' +
      esc(e.nome + ' no ' + GD.GYMS[id].name + (a ? ', contra ' + a.name : '')) + '"></canvas>';
  }
  function ginRivalHtml(id, e) {
    return '<div class="gin-rival">' + treinadorBustoHtml(e.nome) +
      '<div class="gin-rival-quem"><b>' + esc(e.nome) + '</b><span>' + esc('Ponto fraco: ' + elementOf(GD.GYMS[id].fraco).name) + '</span></div>' +
      (colunaFixa() ? '' : '<button type="button" class="btn btn--pequeno gin-rival-pista" data-acao="gaveta-abrir" data-id="gin-pista" aria-haspopup="dialog">' +
        esc(fmt(GD.GYMS[id].pista.distance) + ' m') + ' <i class="peca-i" aria-hidden="true"></i><span class="sr">. Ver o rival e a pista</span></button>') +
      '<ol class="gin-rival-cavalos" aria-label="Cavalos do rival">' + e.cavalos.map(function (c, k) {
        var h = GN.cavalo(c);
        return '<li><span>' + (k + 1) + 'º</span> ' + iconHtml(h.element) + '<span class="sr">' + esc(elementOf(h.element).name + ', ') + '</span><span>' + esc('Nv ' + h.level + ' · ') + '<span class="sr">Poder </span>' + RS.powerRating(h) + '</span></li>';
      }).join('') + '</ol></div>';
  }
  function ginPistaHtml(id) { return '<p class="ginasio-pista">' + esc(ginPistaTxt(GD.GYMS[id].pista)) + '</p><p class="ginasio-fraco">' + esc(ginFracoTxt(id)) + '.</p>'; }
  function ginPistaGavetaHtml(id, e) {
    return '<div class="gin-pista"><ol class="adv-cavalos">' + e.cavalos.map(function (c, k) {
        var h = clone(GN.cavalo(c));
        h.name = (k + 1) + 'º cavalo';   // como na faixa do rival e no duelo (E5): o nome do modelo é o de um cavalo do jogador
        return '<li class="adv-cavalo">' + portraitHtml(h, { tamanho: 'pequeno', parado: true }) +
          '<div class="adv-cavalo-info"><b class="cavalo-nome">' + esc(h.name) + '</b>' +
          '<div class="linha-meta"><span>Nível ' + esc(h.level) + '</span>' + estrelasHtml(h.grau) + '</div>' +
          '<div class="linha-meta">' + elementHtml(h.element) + '<span>Poder <b>' + RS.powerRating(h) + '</b></span></div></div></li>';
      }).join('') + '</ol>' + ginPistaHtml(id) + '</div>';
  }

  // ---- O desafio (spec §5, §7, §8): o time, o pagamento e o resumo ----
  // ui.gym = { id, etapa, time: [uids na ordem dos toques], ordem: [uids na ordem das linhas], res: null | o resumo do desafio já pago e gravado, msg: o
  // aviso da gravação que falhou (no preparo) }. Nada do desafio é calculado antes do toque em "Desafiar": o preparo só
  // mostra o catálogo, o time e a vantagem de elemento (Ginasio.vantagem); o resultado sai no desafia, já pago.
  // Ruling 29: o jogo não tem como fechar uma sala sem correr; a frase diz só o que existe
  var GIN_CORRA_TXT = 'Corra essa corrida primeiro.';
  var GIN_SALA_TXT = 'Está na sala aberta. ' + GIN_CORRA_TXT;
  var GIN_SO_UM_TXT = 'Seu único cavalo está na sala aberta. ' + GIN_CORRA_TXT;
  // o sorteio de skill ao subir de nível num desafio (Ruling 18): seedTag = GIN_SEED_TAG + contador · 4 + posição no time
  var GIN_SEED_TAG = 20000000;
  function ginLimite(id, i) { return GD.GYMS[id].etapas[i].cavalos.length; }
  // o cavalo não entra no time: o ativo de uma sala aberta (ganhar XP mudaria o Poder que a sala viu; spec §5). A aba
  // Correr não tem outro estado em que um cavalo não possa correr.
  function ginPreso(m) { return !!state.pending && m.uid === state.activeId; }
  function ginLivres() { return state.mounts.filter(function (m) { return !ginPreso(m); }); }
  // "Vantagem", "Desvantagem" ou '' contra o elemento do ginásio
  function ginVantTxt(m, id) {
    var v = GN.vantagem(m.element, GD.GYMS[id].element);
    return v === 1 ? 'Vantagem' : v === -1 ? 'Desvantagem' : '';
  }
  function ginCheioTxt(n) { return n === 1 ? 'O time já tem 1 cavalo. Toque nele para tirar.' : 'O time já tem ' + n + ' cavalos. Toque num deles para tirar.'; }
  // a entrada da etapa i, com rev (é a revanche) vindo do Ginasio.podeDesafiar (ginModo ou ginConfere): o botão e o desafia
  // usam esta mesma função com a resposta do módulo
  function ginEntrada(id, i, rev) { return rev ? GD.GYM.revanche.entrada : GD.GYMS[id].etapas[i].entrada; }
  // o prêmio da próxima revanche vencida, perguntado ao módulo (Ginasio.revanchePremio, o mesmo que o acerto paga; Ruling 26)
  function ginRevPremio(id) { return GN.revanchePremio(state.ginasios[id].revVitorias) || {}; }
  function ginRevPremioTxt(id) { var p = ginRevPremio(id); return p.item ? itemQtdTxt(p.item, 1) : fmt(p.ouro || 0) + ' de Ouro'; }
  // os itens que o prêmio da vitória daria (o da revanche, o de hoje do rodízio)
  function ginItensPremio(id, i, rev) {
    if (!rev) return GD.GYMS[id].etapas[i].premio.itens;
    var p = ginRevPremio(id);
    return p.item ? [p.item] : [];
  }
  // o motivo da mochila cheia, com o nome e o teto do catálogo (itemQtdTxt; a Rédea nova mora fora da mochila: 999)
  function ginCheiaTxt(it) {
    return 'Você já tem ' + (it === 'redea' ? itemQtdTxt(it, REDEAS_MAX) + ', o máximo.' : itemQtdTxt(it, GD.BAG_MAX) + ', o máximo da mochila.') +
      ' Use antes de desafiar.';
  }
  // o texto de cada recusa do Ginasio.podeDesafiar
  function ginMotivoTxt(id, i, motivo, rev) {
    switch (motivo) {
      case 'sem-time': return 'Escolha pelo menos 1 cavalo.';
      case 'sem-ouro':
        return 'Falta Ouro: a entrada custa ' + fmt(ginEntrada(id, i, rev)) + ' de Ouro.' +
          (ouroReservado() ? ' ' + reservaTxt() + ': sobram ' + fmt(ouroLivre()) + ' para gastar.' : '');
      case 'cheia': {
        var its = ginItensPremio(id, i, rev);
        for (var k = 0; k < its.length; k++) if (!diariaCabe(its[k], 1)) return ginCheiaTxt(its[k]);
        var pgs = rev ? 0 : GD.GYMS[id].etapas[i].premio.pergaminhos;
        if (pgs && !diariaCabe('pergaminho', pgs)) return 'A mochila não tem espaço para ' + itemQtdTxt('pergaminho', pgs) + ' (o máximo é ' + GD.BAG_MAX + '). Suba o rank de uma skill antes de desafiar.';
        return 'A mochila está cheia. Use um item antes de desafiar.';
      }
      case 'time-grande': return 'O time passou do limite: até ' + ginCavalosTxt(ginLimite(id, i)) + '.';
      case 'vencida': return 'Esta etapa já foi vencida.';
      case 'revanche-hoje': return 'A revanche de hoje já foi feita. Volte amanhã.';
      case 'ginasio-fechado': return ginFechadoTxt(id) || 'Este ginásio ainda não abriu.';
      default: return 'Esta etapa ainda não está aberta.';
    }
  }
  // Confere o desafio: { motivo ('' quando pode), revanche }. Na ordem: nenhum cavalo livre; a regra do Ginasio.podeDesafiar
  // (etapa, dia, Ouro livre, mochila, tamanho do time); o time (cada uid no estábulo, sem repetir, nenhum preso na sala
  // aberta). O botão "Desafiar" (o número e o motivo) e o desafia (a entrada cobrada; de novo, depois de sincronizar com as
  // outras abas) usam esta mesma conferência. revanche: a do podeDesafiar que passou; se ele recusa, a do ginModo (o mesmo
  // módulo, para o número do botão e o texto do motivo). hoje: o dia já lido por quem chama (o desafia lê uma vez só)
  function ginConfere(id, i, uids, hoje) {
    if (!hasOwn(GD.GYMS, id)) return { motivo: ginMotivoTxt(id, i, 'fechada'), revanche: false };
    var hj = hoje === undefined ? hojeDia() : hoje, rev = ginModo(id, i, hj).revanche;
    if (!ginLivres().length) return { motivo: GIN_SO_UM_TXT, revanche: rev };
    var lista = Array.isArray(uids) ? uids : [];
    var r = GN.podeDesafiar({ gymId: id, etapa: i, progresso: state.ginasios, hoje: hj, ouroLivre: ouroLivre(), cabe: diariaCabe, timeLen: lista.length });
    if (!r.ok) return { motivo: ginMotivoTxt(id, i, r.motivo, rev), revanche: rev };
    for (var k = 0; k < lista.length; k++) {
      var m = typeof lista[k] === 'string' ? mountByUid(lista[k]) : null;
      if (!m) return { motivo: 'Um cavalo do time não está mais no estábulo.', revanche: r.revanche };
      if (lista.indexOf(lista[k]) !== k) return { motivo: 'O mesmo cavalo está duas vezes no time.', revanche: r.revanche };
      if (ginPreso(m)) return { motivo: m.name + ' está na sala aberta. ' + GIN_CORRA_TXT, revanche: r.revanche };
    }
    return { motivo: '', revanche: r.revanche };
  }
  // O time sugerido (Ginasio.sugerir: o Poder com os 4% do elemento, sem simular nada), só com os cavalos livres: o preparo
  // abre com ele, e o "Sugerir" o refaz
  function ginTimeSugerido(id, i) {
    return GN.sugerir(ginLivres().map(function (m) { return { uid: m.uid, element: m.element, poder: RS.powerRating(m) }; }), id, ginLimite(id, i));
  }
  // "Seu time": uma linha por cavalo, primeiro o time, na ordem dele, depois os outros, na ordem do estábulo. A ordem é a de
  // quando o preparo abriu ou do último "Sugerir" (ginPoeTime): tocar não muda nenhuma linha de lugar. Tocar põe no fim do
  // time; tocar de novo tira. A linha escolhida mostra a posição e tem aria-pressed. Com o time cheio, as de fora ficam
  // apagadas e o motivo sai uma vez só, embaixo do cabeçalho (#gin-guia; a linha aponta para ele com aria-describedby). O
  // ativo da sala aberta tem o motivo na própria linha (no time, ele ainda pode sair).
  function ginPoeTime(g, time) {
    g.time = time;
    g.ordem = time.concat(state.mounts.map(function (m) { return m.uid; }).filter(function (u) { return time.indexOf(u) < 0; }));
  }
  // o meio da linha: o nome, o Poder, o nível, o elemento e a vantagem (também na escolha do treino)
  function ginLinhaMeioHtml(m, vt) {
    return '<span class="gin-linha-meio"><span class="gin-linha-nome"><b>' + esc(m.name) + '</b><span> · <span class="sr">Poder </span>' + RS.powerRating(m) + '</span></span>' +
      '<span class="gin-linha-meta">' + esc('Nível ' + m.level + ' · ' + elementOf(m.element).name) + '</span>' +
      '<span class="gin-vant' + (vt ? ' gin-vant--' + (vt === 'Vantagem' ? 'mais' : 'menos') : '') + '">' + (vt === 'Vantagem' ? '▲ ' : vt ? '▼ ' : '') + (vt || 'Neutro') + '</span></span>';
  }
  function ginLinhaHtml(m, o) {
    var vt = o.vant, dentro = o.pos >= 0;
    // a linha apagada diz o motivo no lugar da instrução (o toque nela não põe no time)
    var fim = (vt ? vt + ' contra ' + o.contra + '. ' : '') + (dentro ? (o.pos + 1) + 'º do time. Toque para tirar.' : o.guia ? 'Fora do time.' : o.motivo || 'Toque para pôr no time.');
    return '<li><button type="button" class="gin-linha" data-acao="ginasio-time" data-id="' + esc(m.uid) + '" aria-pressed="' + dentro + '"' + indisponivel(o.motivo) + (o.guia ? ' aria-describedby="gin-guia"' : '') +
        ' aria-label="' + esc(m.name + ' #' + uidNum(m.uid) + ', ' + sexoNomeTxt(m.sex) + ', nível ' + m.level + (m.uid === state.activeId ? ', ativa' : '') + '. Poder ' + RS.powerRating(m) + '. ' + fim) + '">' +
      '<span class="retrato-moldura" aria-hidden="true">' + portraitHtml(m, { tamanho: 'pequeno', parado: true }) + '</span>' +
      ginLinhaMeioHtml(m, vt) +
      '<span class="gin-pos" aria-hidden="true">' + (dentro ? (o.pos + 1) + 'º' : '') + '</span></button>' +
      (o.nota ? '<p class="nota">' + esc(o.nota) + '</p>' : '') + '</li>';
  }
  function etapaTimeHtml(id, i) {
    var lim = ginLimite(id, i), time = ui.gym.time, cheio = time.length >= lim, el = elementOf(GD.GYMS[id].element).name, ordem = ui.gym.ordem || [];
    var lugar = function (m) { var k = ordem.indexOf(m.uid); return k < 0 ? ordem.length : k; };   // o que chegou depois (outra aba) vai ao fim
    var linhas = state.mounts.map(function (m, k) { return { m: m, k: k }; }).sort(function (a, b) { return lugar(a.m) - lugar(b.m) || a.k - b.k; });
    return '<div class="gin-time-cab"><h2 id="t-time">' + esc('Seu time: ' + time.length + ' de ' + lim) + '</h2>' +
        (ginLivres().length ? '<button type="button" class="btn btn--pequeno" data-acao="ginasio-sugerir">Sugerir</button>' : '') + '</div>' +
      // sempre no lugar, com o time cheio ou não: a lista não anda debaixo do dedo
      (ginLivres().length ? '<p class="nota gin-guia" id="gin-guia">' + esc(cheio ? ginCheioTxt(lim) : 'Toque num cavalo para pôr no time.') + '</p>' : '') +
      '<ul class="gin-time item-escolha" aria-labelledby="t-time">' + linhas.map(function (x) {
        var m = x.m, pos = time.indexOf(m.uid), preso = ginPreso(m), motivo = pos >= 0 ? '' : preso ? GIN_SALA_TXT : cheio ? ginCheioTxt(lim) : '';
        return ginLinhaHtml(m, { pos: pos, motivo: motivo, nota: preso ? GIN_SALA_TXT : '', guia: !!motivo && !preso, vant: ginVantTxt(m, id), contra: el });
      }).join('') + '</ul>' + (lim > 1 ? '<p class="nota gin-time-nota">O 1º abre o duelo. Quem vence continua, um pouco mais cansado.</p>' : '');
  }
  // a barra presa: o "Desafiar" com a entrada e, embaixo, o prêmio ou o motivo de estar apagado
  function etapaDesafiarHtml(id, i) {
    var G0 = ui.gym, c = ginConfere(id, i, G0.time), premio = c.revanche ? ginRevPremioTxt(id) : ginPremioTxt(id, GD.GYMS[id].etapas[i]);
    return '<div class="barra-acao haras-acao exp-acao">' + (G0.msg ? '<p class="aviso" role="status">' + esc(G0.msg) + '</p>' : '') +
      '<button type="button" class="btn btn--grande estb-verde" data-acao="ginasio-desafiar"' + indisponivel(c.motivo) + '>Desafiar · ' + ouroHtml(ginEntrada(id, i, c.revanche)) + '</button>' +
      '<p class="nota">' + esc(c.motivo || 'Vencendo: ' + premio + '. Perdendo, a entrada não volta.') + '</p></div>';
  }
  // Paga e acerta o desafio, tudo numa gravação só (o padrão do usaItem): sincroniza com as outras abas (persist), confere
  // de novo (ginConfere), só então resolve (Ginasio.resolver, com os cavalos como estão ao pagar) e acerta (Ginasio.acerto);
  // aplica a entrada, o prêmio, os itens, o XP de cada cavalo (com o bônus das insígnias de ANTES: a ganha agora vale dali em
  // diante), o progresso e o contador + 1, e grava (gravaGasto). 'ok' (o resumo em ui.gym.res), 'outra-aba' (um save de outra
  // aba foi adotado: nada foi cobrado nem sorteado) ou o motivo da recusa (FALHA_SALVAR: o state volta ao de antes, sem resumo).
  function desafia(gymId, etapa, uids) {
    var s0 = state;
    persist();
    if (state !== s0) return 'outra-aba';
    var hoje = hojeDia();   // o dia lido uma vez: a conferência e o acerto usam o mesmo
    var c = ginConfere(gymId, etapa, uids, hoje);
    if (c.motivo) return c.motivo;
    var antes = clone(state), contador = state.gymCounter, et = GD.GYMS[gymId].etapas[etapa];
    var res = GN.resolver({ gymId: gymId, etapa: etapa, time: uids.map(function (u) { return clone(mountByUid(u)); }), seedBase: state.seedBase, contador: contador });
    var ac = res ? GN.acerto({ gymId: gymId, etapa: etapa, revanche: c.revanche, progresso: state.ginasios, resultado: res, hoje: hoje, timeLen: uids.length }) : null;
    if (!ac) return 'Este desafio não pode ser feito agora.';   // não acontece: o ginConfere já passou pelo podeDesafiar
    var entrada = ginEntrada(gymId, etapa, c.revanche);   // a entrada cobrada: a mesma conta do número do botão, com o revanche do podeDesafiar
    state.gold = state.gold - entrada + ac.ouro;   // o prêmio do ginásio não leva o bônus de Ouro (só a corrida valendo)
    ac.itens.forEach(function (it) { if (it === 'redea') state.redeas += 1; else state.mochila[it] += 1; });
    state.mochila.pergaminho = Math.min(GD.BAG_MAX, itemQtd('pergaminho') + ac.pergaminhos);   // o podeDesafiar já conferiu que cabem
    var cavalos = uids.map(function (u, k) {
      var m = mountByUid(u), xp = xpComBonus(ac.xp[k]);
      var g = applyXp(m, xp, GIN_SEED_TAG + contador * 4 + k);
      return { uid: u, nome: m.name, correu: res.duelos.some(function (d) { return d.a === k; }), xp: xp, levels: g.levels, nivel: m.level, learned: g.learned };
    });
    state.ginasios = ac.progresso;
    state.gymCounter = contador + 1;
    var gv = gravaGasto(s0, antes);
    if (gv === 'outra-aba') return 'outra-aba';
    if (gv === 'falhou') return FALHA_SALVAR;
    var prox = ac.progresso[gymId].etapa;
    var R = { gymId: gymId, etapa: etapa, revanche: c.revanche, contador: contador, venceu: res.venceu, entrada: entrada, ouro: ac.ouro, itens: ac.itens, pergaminhos: ac.pergaminhos,
      insignia: ac.insignia, proxima: res.venceu && !c.revanche && prox < ginEtapasTotal(gymId) ? prox : null, cavalos: cavalos,
      adversario: et.cavalos.map(function (d) { return GN.cavalo(d).name; }), duelos: res.duelos };
    if (ui.gym) { ui.gym.res = R; ui.gym.passo = R.insignia ? 'insignia' : null; }
    return 'ok';
  }
  // O resumo (só leitura; não é gravado: recarregar mostra a trilha já atualizada). R = ui.gym.res: { gymId, etapa,
  // revanche, contador, venceu, entrada, ouro, itens, insignia, proxima (índice da etapa aberta ou null), cavalos: [{ uid,
  // nome, correu, xp, levels, nivel, learned }], adversario: [nomes], duelos: os do Ginasio.resolver (com a cfg de cada um) }
  function ginDueloHtml(R, d, k) {
    var a = R.cavalos[d.a].nome, b = ginRivalTxt(d.b), jog = d.vencedor === 'jogador', quem = jog ? a : b;
    var prox = R.duelos[k + 1], folego = prox ? (jog ? prox.folegoA : prox.folegoB) : 1;
    return '<li class="gin-duelo gin-duelo--' + (jog ? 'vitoria' : 'derrota') + '">' +
      '<span class="gin-duelo-txt">' + esc('Duelo ' + (k + 1) + ': ' + a + ' × ' + b + '. ' + quem + ' venceu por ' + ginMetrosTxt(d.metros)) + '</span>' +
      '<span class="gin-duelo-tag">' + (jog ? 'Você venceu' : 'Você perdeu') + '</span>' +
      (folego < 1 ? '<span class="gin-duelo-folego">' + esc(quem + ' seguiu com ' + Math.round(folego * 100) + '% do fôlego') + '</span>' : '') + '</li>';
  }
  // uma linha do resultado: o ícone, o texto (com o detalhe embaixo) e o número à direita
  function ginLinhaResHtml(cls, icone, txt, det, valor) {
    return '<p class="gin-res ' + cls + '">' + icone + '<span class="gin-res-txt"><b>' + esc(txt) + '</b>' + (det ? ' <small>' + esc(det) + '</small>' : '') + '</span>' + (valor ? ' <strong>' + valor + '</strong>' : '') + '</p>';
  }
  // o resultado, depois de tudo gravado: primeiro a insígnia (ui.gym.passo, só na tela), se veio uma; depois a vitória ou a derrota
  function ginResumoHtml(R) { return R.insignia && ui.gym.passo === 'insignia' ? ginInsigniaHtml(R) : R.venceu ? ginVitoriaHtml(R) : ginDerrotaHtml(R); }
  function ginInsigniaHtml(R) {
    var g = GD.GYMS[R.gymId], dono = g.etapas[R.etapa].nome, abre = GD.GYM_ORDER[GD.GYM_ORDER.indexOf(R.gymId) + 1];
    return '<section class="tela tela--larga exp-insignia" aria-labelledby="t-insignia">' +
      '<p class="rotulo">' + esc(dono + ' entregou a insígnia') + '</p>' + ginInsigniaIcone(R.gymId) +
      '<h1 class="titulo" id="t-insignia" tabindex="-1" data-foco>' + esc(g.insignia.name) + '</h1>' + noticeHtml() +
      ginLinhaResHtml('', iconeHtml('ui-estrela', '★', 32), ginBonusTxt(R.gymId), 'Vale para a conta toda, para sempre.', '') +
      ginLinhaResHtml('', ginInsigniaIcone(abre || R.gymId), abre ? GD.GYMS[abre].name + ' aberto' : 'Revanche diária', abre ? 'E a revanche diária com ' + dono + '.' : 'Uma por dia, com ' + dono + '.', '') +
      '<button type="button" class="btn btn--grande estb-verde" data-acao="ginasio-resumo" data-id="insignia">Receber</button></section>';
  }
  // a cena do último duelo com quem ficou nela (na vitória, o nosso; na derrota, o do rival), a chapa, as linhas e a barra
  function ginFimHtml(R, titulo, linhas, barra) {
    var xp = R.cavalos.map(function (c) {
      var partes = [c.correu ? '+' + fmt(c.xp) + ' XP' : 'não correu'];
      if (c.levels) partes.push('subiu para o nível ' + c.nivel);
      c.learned.forEach(function (s) { partes.push('aprendeu ' + skillNome(s)); });
      return '<li data-uid="' + esc(c.uid) + '"><b>' + esc(c.nome) + '</b> <span>' + esc(partes.join(' · ')) + '</span></li>';
    }).join('');
    var duelos = '<ol>' + R.duelos.map(function (d, k) { return ginDueloHtml(R, d, k); }).join('') + '</ol>';
    return expTelaHtml('exp-fim', 't-resumo', ginCenaHtml(R, R.duelos.length - 1, titulo), noticeHtml() + '<div class="gin-fim">' + linhas +
        '<section class="gin-res gin-res--time"><h2>Experiência</h2><ul class="gin-xp">' + xp + '</ul></section>' +
        (colunaFixa() ? '' : '<details class="gin-duelos"><summary>Ver os duelos</summary>' + duelos + '</details>') + '</div>',
      '<div class="barra-acao haras-acao exp-acao">' + barra + '</div>', '<h2>Duelos</h2><div class="gin-duelos">' + duelos + '</div>');
  }
  function ginResBtnHtml(id, txt, cls) { return '<button type="button" class="btn ' + cls + '" data-acao="ginasio-resumo" data-id="' + id + '">' + esc(txt) + '</button>'; }
  // a etapa que a vitória abriu, no mesmo ginásio ou no que a insígnia abriu (null: revanche, ou tudo vencido)
  function ginProxima(R) {
    var p = R.venceu && !R.revanche ? GN.proximo(state.ginasios, hojeDia()) : null;
    return p && !p.revanche ? p : null;
  }
  function ginVitoriaHtml(R) {
    var saldo = R.ouro - R.entrada, p = ginProxima(R);
    var itens = R.itens.map(function (it) { return [it, 1]; }).concat(R.pergaminhos ? [['pergaminho', R.pergaminhos]] : []);
    return ginFimHtml(R, 'Vitória!',
      ginLinhaResHtml('gin-saldo', iconeHtml('moeda-ouro', COIN), 'Ouro', 'Prêmio ' + fmt(R.ouro) + ' − entrada ' + fmt(R.entrada), (saldo < 0 ? '−' : '+') + fmt(Math.abs(saldo))) +
      (itens.length ? '<p class="gin-res gin-itens">' + itens.map(function (x) { return '<span>' + itemIconeHtml(x[0]) + esc(itemQtdTxt(x[0], x[1])) + '</span>'; }).join('') + '</p>' : ''),
      (p ? ginResBtnHtml('proximo', 'Próximo: ' + GD.GYMS[p.gymId].etapas[p.etapa].nome + ' ›', 'btn--grande estb-verde') : '') +
        ginResBtnHtml('trilha', 'Voltar à trilha', p ? 'btn--pequeno' : 'btn--grande estb-verde'));
  }
  // o que pesou no último duelo (Ginasio.causaDerrota), só o fato
  function ginCausaTxt(R) {
    var d = R.duelos[R.duelos.length - 1], a = d.cfg.racers[0].horse, b = d.cfg.racers[1].horse, c = GN.causaDerrota(R);
    return c === 'elemento' ? 'Correu em desvantagem: ' + elementOf(b.element).name + ' vence ' + elementOf(a.element).name + '.'
      : c === 'folego' ? 'Largou com ' + Math.round(d.folegoA * 100) + '% do fôlego.'
      : c === 'nivel' ? 'Nível ' + a.level + ' contra ' + b.level + '.' : 'O rival foi mais rápido desta vez.';
  }
  // o que dá para mudar, com o estábulo de agora (sem o cavalo preso na sala): só diz o que é verdade do cavalo que cita
  function ginDicaTxt(R) {
    var correu = R.cavalos.filter(function (c) { return c.correu; }).map(function (c) { return mountByUid(c.uid); }).filter(Boolean);
    var menor = Math.min.apply(null, correu.map(function (m) { return RS.powerRating(m); })), lim = ginLimite(R.gymId, R.etapa);
    var fora = ginTimeSugerido(R.gymId, R.etapa).map(mountByUid).filter(function (m) { return correu.indexOf(m) < 0; });
    for (var i = 0; i < fora.length; i++) {
      if (ginVantTxt(fora[i], R.gymId) === 'Vantagem') return ['Leve ' + fora[i].name + ': tem vantagem de elemento aqui.', ''];
      if (RS.powerRating(fora[i]) > menor) return ['Leve ' + fora[i].name + ': tem mais Poder.', ''];
    }
    if (R.cavalos.length < lim && fora.length) return ['Leve mais cavalos: você correu com ' + R.cavalos.length + ' de ' + lim + '.', ''];
    return ['Treine o time e volte.', 'O cavalo também ganha XP quando perde.'];
  }
  function ginDerrotaHtml(R) {
    var d = R.duelos[R.duelos.length - 1], dica = ginDicaTxt(R), causa = GN.causaDerrota(R);
    // o ícone da causa: o elemento que venceu, o fôlego ou, nas outras, a bandeirada (nunca o dado: não foi sorte)
    var ic = causa === 'elemento' ? 'el-' + d.cfg.racers[1].horse.element : causa === 'folego' ? 'st-est' : 'aba-correr';
    var treina = GD.GYM_ORDER.some(function (id) { return ginProgresso(id) > 0; });   // o treino só tem os oponentes já vencidos
    return ginFimHtml(R, 'Não foi desta vez',
      ginLinhaResHtml('gin-causa', iconeHtml(ic, '', 32), R.cavalos[d.a].nome + ' perdeu por ' + ginMetrosTxt(d.metros) + '.', ginCausaTxt(R), '') +
      ginLinhaResHtml('gin-dica', iconeHtml('ui-estrela', '★', 32), dica[0], dica[1], '') +
      ginLinhaResHtml('gin-saldo gin-saldo--perda', iconeHtml('moeda-ouro', COIN), 'Entrada', '', '−' + fmt(R.entrada)),
      // a revanche perdida gastou a tentativa do dia: sem "Trocar o time"
      (R.revanche ? '<p class="nota">Volte amanhã para tentar de novo.</p>' : ginResBtnHtml('denovo', 'Trocar o time', 'btn--grande')) +
        '<div class="gin-par">' + (treina ? '<button type="button" class="btn btn--pequeno" data-acao="afk-abrir">Treinar</button>' : '') + ginResBtnHtml('trilha', 'Voltar à trilha', 'btn--pequeno') + '</div>');
  }

    // ---------------------------------------------------------------------------------------------
  // Os duelos na tela: depois de pagar (tudo já gravado), tela do duelo → corrida → tela do duelo seguinte → … → resultado. Só
  // animação do que está em ui.gym.res: nada grava nem muda o state. ui.gym.ver = { k (o duelo), tela: 'desafio' | 'duelo', L e
  // cab (a corrida e o cabeçalho que a tela de corrida mostra, só na tela 'duelo') }. Tudo o que a tela diz de um duelo (nomes,
  // vantagem, vencedor, metros, faixa, fôlego) sai do R gravado; a simulação refeita com quadros só desenha a corrida.
  // Nada fala dos duelos seguintes nem de quantos serão (Ruling 22).
  // ---------------------------------------------------------------------------------------------
  var GIN_SEDA = { fogo: 0, agua: 1, grama: 4 };   // a seda dos cavalos de cada ginásio (índice em Sprites.SILKS)
  // metros da chegada truncados para baixo (Ruling 24: as faixas do cansaço têm limites inteiros, e o número nunca as
  // contradiz); abaixo de 1 m, "menos de 1 m" (Ruling 20)
  function ginMetrosTxt(m) { var r = Math.floor(m); return r < 1 ? 'menos de 1 m' : r + ' m'; }
  function ginFolegoTxt(quem, f) { return quem + ' larga com ' + Math.round(f * 100) + '% do fôlego'; }
  // o cavalo do rival é a posição dele no time ("1º cavalo"): os do catálogo têm todos o nome do inicial
  function ginRivalTxt(b) { return (b + 1) + 'º cavalo'; }
  // o duelo k de R: a (o seu cavalo), b (o do rival, com o dono), a vantagem de elemento por escrito e a linha do cabeçalho (com o fôlego de quem larga cansado)
  function ginDueloTxt(R, k) {
    var d = R.duelos[k], dono = GD.GYMS[R.gymId].etapas[R.etapa].nome;
    var a = R.cavalos[d.a].nome, b = ginRivalTxt(d.b) + ' (' + dono + ')';
    var ea = elementOf(d.cfg.racers[0].horse.element).name, eb = elementOf(d.cfg.racers[1].horse.element).name;
    var vant = d.vantagem === 1 ? 'Vantagem: ' + a + ' (' + ea + ' vence ' + eb + ')'
      : d.vantagem === -1 ? 'Vantagem: adversário (' + eb + ' vence ' + ea + ')' : 'Sem vantagem de elemento';
    var fol = d.folegoA < 1 ? ginFolegoTxt(a, d.folegoA) : d.folegoB < 1 ? ginFolegoTxt(b, d.folegoB) : '';
    return { a: a, b: b, vant: vant, linha: fol ? vant + ' · ' + fol : vant };
  }
  // A corrida do duelo k para a tela de corrida (o L que ela lê, como o da sala, e o cabeçalho): a cfg gravada simulada de
  // novo com os quadros (a mesma seed e os mesmos cavalos: o mesmo resultado). O nome do dono no 2º corredor só muda o texto
  // da narração, e o cavalo dele leva o nome da tela ("1º cavalo"): os dois só no clone, a cfg gravada não muda.
  function ginDueloVer(R, k) {
    var d = R.duelos[k], g = GD.GYMS[R.gymId], dono = g.etapas[R.etapa].nome;
    var cfg = clone(d.cfg);
    cfg.recordFrames = true;
    cfg.racers[1].name = dono;
    cfg.racers[1].horse.name = ginRivalTxt(d.b);
    var sim = RS.simulate(cfg);
    // a corrida refeita tem de ser a gravada (o mesmo vencedor e a mesma distância); se não for (regra de outra versão), o
    // duelo não é animado: a tela nunca mostra uma chegada que contradiz o que foi gravado
    if ((sim.finishOrder[0] === 0) !== (d.vencedor === 'jogador') || GN.metros(sim) !== d.metros) {
      if (window.console && window.console.warn) window.console.warn('Duelo ' + (k + 1) + ': a corrida refeita não bate com o gravado; o duelo não é animado.');
      return { k: k, tela: 'duelo', L: null, cab: null };
    }
    var a = cfg.racers[0].horse, b = cfg.racers[1].horse, seda = hasOwn(GIN_SEDA, R.gymId) ? GIN_SEDA[R.gymId] : 0, t = ginDueloTxt(R, k);
    var L = {
      counter: 0, seed: sim.seed, training: false, fee: 0, n: 2, cond: withRanges(sim.conditions), trackName: g.name,
      regiao: hasOwn(GIN_REGIAO, R.gymId) ? GIN_REGIAO[R.gymId] : null,
      racers: [
        { isPlayer: true, name: PLAYER_NAME, horse: a, gear: null, silks: PLAYER_SILKS, silkIdx: -1 },
        { isPlayer: false, name: dono, horse: b, gear: null, silks: SP.SILKS[seda], silkIdx: seda, rotulo: a.name === b.name ? b.name + ' (' + dono + ')' : null }
      ],
      playerIdx: 0, sim: sim, dev: null
    };
    return { k: k, tela: 'duelo', L: L, cab: {
      titulo: g.name, aria: 'Duelo ' + (k + 1) + ': ' + t.a + ' contra ' + t.b, linha: t.linha, pular: 'Pular', pularFim: 'Continuar',
      placa: '<span class="rotulo">' + esc('Duelo ' + (k + 1)) + '</span>',
      extra: '<button type="button" class="btn btn--pequeno" data-acao="ginasio-pular-tudo">Pular tudo</button>'
    } };
  }
  // o recado da tela do duelo k: a entrada paga, no 1º; nos outros, o resultado do anterior e quem entra
  function ginRecadoTxt(R, k) {
    var d = R.duelos[k], ant = R.duelos[k - 1];
    if (!ant) return 'Entrada paga. ' + GD.GYMS[R.gymId].etapas[R.etapa].nome + ' aceitou o desafio.';
    return ant.vencedor === 'jogador' ? R.cavalos[ant.a].nome + ' venceu por ' + ginMetrosTxt(ant.metros) + '. Entra o ' + ginRivalTxt(d.b) + ' do rival.'
      : 'O ' + ginRivalTxt(ant.b) + ' do rival venceu por ' + ginMetrosTxt(ant.metros) + '. Entra ' + R.cavalos[d.a].nome + '.';
  }
  // ---------------------------------------------------------------------------------------------
  // A tela do duelo (a "Cena 2" que o Vinicius escolheu em 2026-11-18, uma só do 1º ao último desde 2026-12-24): a arena com o
  // oponente (arte do PixelLab, window.__TREINADORES, embutida pelo build), o cavalo dele e o seu; o recado; os dois lados, com
  // o nível, o fôlego e a vantagem. Só mostra o duelo que vai largar e o que já aconteceu (Ruling 22). ui.gym.ver = { k, tela:
  // 'desafio' }; "Largar" leva ao duelo k; "Pular para o resultado" e o voltar do aparelho, ao resultado. Sem a arte do
  // oponente, a cena fica só com o cavalo dele. Só desenho: nada grava nem muda o state.
  // ---------------------------------------------------------------------------------------------
  // A cena do desafio (plano do mapa B4): a arena 0 de cada ginásio (window.__ARENAS, 256×160 inteira, com o céu), o
  // treinador e os cavalos 1:1 na grade (Mapa.cena). Numa coluna mais estreita que 256 pixels de arte, a cena corta as
  // laterais (centrada).
  var CENA_W = 256, CENA_H = 160, ARENA_TOPO = 36;   // ARENA_TOPO: a linha logo acima do rival montado (a janela baixa corta o céu)
  // a escada da virada de clima na paleta (Luz.CONDICOES), passo a passo, PASSO_CLIMA_S segundos por degrau
  var ESCADA_CLIMA = ['nevoa', 'sol', 'nublado', 'chuva'], PASSO_CLIMA_S = 0.25;
  var arenaImgs = {};
  function arenaImg(id) {
    var m = window.__ARENAS;
    if (!m || !hasOwn(m, id) || typeof Image !== 'function') return null;
    var im = arenaImgs[id];
    if (!im) {
      im = arenaImgs[id] = new Image();
      im.onload = function () { if (imgEsperada(im)) cenaItems.forEach(function (it) { it.drawn = false; it.draw(it.t || 0); }); };
      im.src = m[id];
    }
    return imgSeChegou(im);
  }
  // ---------------------------------------------------------------------------------------------
  // Etapa 6 da direção de arte: a cena de cada aba (256×160, window.__TELAS.cenas, com o pontilhado de baixo assado no
  // build) numa faixa no topo, com a placa do título por cima da borda de baixo; no Estábulo, a cena é a da vitrine do
  // cavalo (drawVitrine: desde o Estábulo em pasto, o pasto desenhado por código, pasto.js). E o mapa de cada trilha de ginásio (256×384, só o terreno): o caminho, as 5 paradas e os oponentes de pé
  // (corpo 32×48) por código, de baixo para cima. Numa coluna mais estreita, a arte corta as laterais por igual. Só
  // desenho: nada grava nem muda o state. Sem a arte, nada (a tela fica como antes).
  // ---------------------------------------------------------------------------------------------
  var TELA_W = 256, CENA_ABA_H = 160, MAPA_H = 384;
  var telaImgs = {}, telaItems = [];
  // As imagens embutidas (data:) carregam uma vez por chave e, ao chegar, quem está na tela é desenhado de novo — mas só
  // se algum desenho a pediu antes de ela ficar pronta (im.__esperada). O aquecimento (aqueceTelas) pede as imagens
  // adiantado, sem ninguém esperando por elas: aí a chegada não redesenha nada.
  var aquecendo = false;
  function imgSeChegou(im) {
    if (im && im.complete && im.naturalWidth) return im;
    if (im && !aquecendo) im.__esperada = true;
    return null;
  }
  function imgEsperada(im) { var e = !!im.__esperada; im.__esperada = false; return e; }
  function telaImg(tipo, id) {
    var m = window.__TELAS, src = m && m[tipo] && hasOwn(m[tipo], id) ? m[tipo][id] : null;
    if (typeof src !== 'string' || typeof Image !== 'function') return null;
    var key = tipo + ':' + id, im = telaImgs[key];
    if (!im) {
      im = telaImgs[key] = new Image();
      im.onload = function () { if (imgEsperada(im)) telaItems.forEach(function (it) { it.drawn = false; it.draw(it.t || 0); }); };
      im.src = src;
    }
    return imgSeChegou(im);
  }
  // Animação ambiente (spec 2026-11-23-animacao-ambiente; plano, etapa 3): as cenas animadas por código
  // (prototype/src/ambiente.js) no topo das abas. Uma por cena, montada quando a imagem dela chega;
  // o laço "vivo" (~14 q/s) chama. Só apresentação: a RNG é a cosmética do motor, nada da seed. Movimento reduzido ou
  // sem o motor: a imagem parada de sempre. ambMs: o custo de cada cena (o ui-test confere o equivalente por quadro a
  // 60 q/s, o do orçamento da spec §2.4: o tempo gasto por segundo ÷ 60). O Estábulo e o Haras saíram daqui: a cena deles é
  // o pasto do pasto.js (drawVitrine, drawHaras, drawTreino), e o custo dela também entra em ambMs ('estabulo', 'haras', 'treino').
  var AMB_ABA = { loja: ['loja', 'telas/loja'] };   // (a Expedição saiu com a ilha viva: a cena dela é o mapa.js)
  var ambCenas = {}, ambMs = {};
  // soma em ambMs[id] o custo de um quadro que começou em t0 (voltar à tela depois de 2 s recomeça a medida)
  function ambConta(id, t0) {
    var agora = window.performance.now(), st = ambMs[id] || (ambMs[id] = { soma: 0, n: 0, ini: t0, fim: t0 });
    if (agora - st.fim > 2000) { st.soma = 0; st.n = 0; st.ini = t0; }
    st.soma += agora - t0; st.n++; st.fim = agora;
  }
  function ambienteDe(par, img) {
    var AMB = window.Ambiente;
    if (!AMB || !par || !img) return null;
    if (hasOwn(ambCenas, par[0])) return ambCenas[par[0]] || null;
    try {
      AMB.dados({ manifesto: window.__ANIM_MANIFESTO });
      AMB.IMG[par[1]] = img;
      ambCenas[par[0]] = AMB.cena(par[0], { mais: true });
      ambCenas[par[0]].tAnt = null;
    } catch (e) { ambCenas[par[0]] = false; if (window.console) console.warn('ambiente ' + par[0] + ': ' + e.message); }
    return ambCenas[par[0]] || null;
  }
  // O quadro do instante 0 (fluidez, 2026-11-25). O 1º desenho de cada tela pede o instante 0 (hydrate: item.draw(0)) e o
  // laço segue do relógio um intervalo depois. Esse quadro é sempre o mesmo para o mesmo estado (só as partículas, que não
  // andam com dt 0, ficam onde estavam): fica guardado na 1ª vez — ou antes, no aquecimento — e as visitas seguintes só
  // copiam a imagem guardada, em vez de desenhar a cena inteira de novo dentro da troca de tela (de 12 a 36 ms cada, no
  // celular simples). Vale para a cena de cada aba, o mapa-múndi e as trilhas (na viagem, a íris é desenhada por cima da
  // imagem guardada); nunca com movimento reduzido (aí o quadro é um só e sai do desenho de sempre).
  function copiaTela(orig, para) {
    var c = para || document.createElement('canvas');
    if (c.width !== orig.width) c.width = orig.width;
    if (c.height !== orig.height) c.height = orig.height;
    var x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(orig, 0, 0);
    return c;
  }
  // a pose do instante 0 da cena de uma aba, guardada (o aquecimento chama; o 1º desenho da tela também)
  function ambientePose0(c) {
    if (!c.pose0) { c.atualiza(0, c.tAnt == null ? 0.07 : 0); c.desenha(null, 0); c.pose0 = copiaTela(c.buffer); c.tAnt = 0; }
    return c.pose0;
  }
  // um quadro da cena no buffer dela (resolução de arte) e a cópia ampliada em ctx: (x, y) e escala k em pixels do canvas
  function desenhaAmbiente(c, ctx, t, x, y, k) {
    if (t === 0) { ctx.drawImage(ambientePose0(c), x, y, c.W * k, c.H * k); c.tAnt = 0; return; }
    var dt = c.tAnt == null ? 0.07 : Math.min(0.25, Math.max(0, t - c.tAnt)), t0 = window.performance.now();
    c.tAnt = t;
    c.atualiza(t, dt); c.desenha(null, 0);
    ambConta(c.def.id, t0);
    ctx.drawImage(c.buffer, x, y, c.W * k, c.H * k);
  }
  function temTela(tipo, id) { var m = window.__TELAS; return !!(m && m[tipo] && hasOwn(m[tipo], id) && typeof m[tipo][id] === 'string'); }
  // a largura do miolo de el (sem o recuo nem a borda), em px de CSS com a fração: a do getBoundingClientRect. O
  // clientWidth arredonda para o inteiro mais perto: num painel de 318,6 px ele diz 319, e o canvas feito para 319 passava
  // do painel por uma fração de pixel (2026-12-02; no Linux as fontes dão larguras fracionárias ao painel)
  function larguraMiolo(el) {
    if (!el || !el.getBoundingClientRect) return 0;
    var cs = getComputedStyle(el), n = function (v) { return parseFloat(v) || 0; };
    return Math.max(0, el.getBoundingClientRect().width - n(cs.paddingLeft) - n(cs.paddingRight) - n(cs.borderLeftWidth) - n(cs.borderRightWidth));
  }
  // a largura (pixels de arte) que cabe no pai do canvas, até a da arte, e o corte de cada lado
  function larguraTela(cv) {
    var r = dpr(), kG = gradeS || Math.max(1, Math.round(1.5 * r));
    var pai = larguraMiolo(cv.parentElement);   // no painel da cena, sem os 4 px de recuo de cada lado
    var W = Math.max(160, Math.min(TELA_W, pai ? Math.floor(pai * r / kG + 1e-6) : TELA_W));
    return { W: W, ox: Math.floor((TELA_W - W) / 2) };
  }
  // o cavalo parado 1:1 com o corpo centrado em cx e os cascos em base (pixels de arte do canvas)
  // cena: a luz da cena no cavalo (Luz.CONDICOES; padrão o Estábulo); espelha: virado para a esquerda; palha: a linha de
  // palha na frente dos cascos (o Estábulo), senão só os tufos do chão
  function opcoesParado(k, h, vis, cx, base, t, chao, cena, espelha) {
    vis.reduzido = reduced();
    return comVisuais({ palette: h.palette, element: h.element, idle: true, t: t, scale: k,
      jockey: false, silks: PLAYER_SILKS, chao: chao, cena: cena === undefined ? 'estabulo' : cena, anima: 'cena', espelhado: !!espelha,   // vivo: idle e gestos (animação ambiente, etapa 2)
      quadro: { topo: -1e6, base: base * k, grade: k, centro: cx * k } }, vis);
  }
  function cavaloParado(ctx, k, h, vis, cx, base, t, chao, cena, espelha, palha) {
    var o = opcoesParado(k, h, vis, cx, base, t, chao, cena, espelha);
    if (!espelha) SP.drawHorse(ctx, (cx - 20) * k, (base - 36) * k, o);
    else { ctx.save(); ctx.translate(2 * cx * k, 0); ctx.scale(-1, 1); SP.drawHorse(ctx, (cx - 20) * k, (base - 36) * k, o); ctx.restore(); }
    // a palha do chão na frente dos cascos (Regra 7)
    if (chao) SP.drawTufosFrente(ctx, cx, base, 46, chao, k, Math.round(cx), palha !== false);
  }
  // a cena da Loja, na cabeça em faixa: só uma tira dela, da altura do palco; mais larga que a arte, continua espelhada dos lados
  var FAIXA_Y = 44;   // a 1ª linha da cena que a faixa mostra (as prateleiras)
  function drawCenaAba(cv) {
    var aba = cv.getAttribute('data-cena-aba'), css = (gradeS || Math.max(1, Math.round(1.5 * dpr()))) / dpr(), L = { W: Math.max(160, Math.ceil(larguraMiolo(cv.parentElement) / css)) };
    var alt = Math.ceil(cv.parentElement.clientHeight / css), y = -FAIXA_Y;
    L.ox = Math.floor((TELA_W - L.W) / 2);
    var s = setupCanvasGrade(cv, L.W, alt), k = s.k, ctx = s.ctx;
    cv.setAttribute('data-arte', L.W + 'x' + alt);
    var item = {
      drawn: false,
      draw: function (t) {
        if (item.drawn && reduced()) return;
        var img = telaImg('cenas', aba);
        item.drawn = !!img; item.t = t;
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (!img) return;
        var amb = reduced() ? null : ambienteDe(AMB_ABA[aba], img);
        if (amb) desenhaAmbiente(amb, ctx, t, -L.ox * k, y * k, k);
        else ctx.drawImage(img, -L.ox * k, y * k, TELA_W * k, CENA_ABA_H * k);
        if (L.ox < 0) [-L.ox, -L.ox + 2 * TELA_W].forEach(function (x) {   // os lados, espelhados
          ctx.save(); ctx.translate(x * k, y * k); ctx.scale(-1, 1);
          ctx.drawImage(amb ? (t === 0 ? ambientePose0(amb) : amb.buffer) : img, 0, 0, TELA_W * k, CENA_ABA_H * k);
          ctx.restore();
        });
      }
    };
    item.draw(0);
    if (AMB_ABA[aba]) vivo(item, cv);   // a cena animada (Loja)
    telaItems.push(item);
  }
  // A cena do Estábulo: o pasto P1 (Estábulo em pasto, 2026-12-15; spec docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md
  // §5–§8), desenhado por código (pasto.js), com todos os cavalos do jogador: o mostrado inteiro na frente, em 1,5× (2
  // pixels de arte por pixel do molde, como a baia do E1), sobre o anel dourado; até 4 no meio (≈ 2/3) e, com mais de 5, até
  // 3 no fundo (≈ 1/3), atrás da cerca. Os lugares saem do Pasto.lugares (W|H|k|n, determinístico) e a tabela lugar -> uid é
  // da interface (ui.pasto, pastoAtrib): começa na ordem de state.mounts com o mostrado na frente e, a cada toque num cavalo,
  // só ele e o da frente trocam de lugar (Pasto.troca); nada é gravado, e ao trocar de tela volta ao começo (go()).
  // O cenário parado é assado uma vez por tamanho (Pasto.assa) no aquecimento das telas (pastoPasso), como a baia do E1; os
  // cavalos do fundo ficam assados numa tela só (Pasto.assaFundo, guardada em pastoFundoMem) e só são assados de novo quando
  // um deles muda. A cada quadro do laço vivo o Pasto.cena pinta as camadas, a vida (nuvens, pássaros), os cavalos do meio e
  // o da frente (cavaloParado, idle e gestos; os do meio sem o efeito da raridade) e as marcas (fitinha da ativa, balão do
  // "+"). O custo de cada quadro entra em ambMs.estabulo; com movimento reduzido, um quadro parado e nenhuma medida.
  // Por cima do canvas, um botão transparente por cavalo que não está na frente (pastoPoeBotoes), na ordem dos lugares (a do
  // Tab), com o z-index da ordem de desenho (o mais da frente ganha). O jogo anota o tamanho em data-arte ("LxA zK"); só nos
  // builds de teste, os lugares (data-pasto), o cavalo da frente (data-uid), as marcas (data-marcas) e o item.cavalo que o
  // gancho vitrineOcupa usa. O cv.__vit fica na produção: é por ele que o vitTroca troca os cavalos.
  var pastoUlt = null;   // as medidas da última cena desenhada (e o n do último aquecimento): o aquecimento assa nelas
  var pastoFundoMem = [];   // [{ chave, F }]: os cavalos do fundo assados por último (o Estábulo e o Treino)
  // a largura do palco em pixels de arte (de 240 a 580; abaixo de 900 px o palco vai de uma borda à outra da tela), a
  // altura da cena (pastoAltura), a escala k (pixels do aparelho por pixel de arte) e a grade do cenário (Pasto.grade)
  function pastoLargura(palco, css) { return Math.max(240, Math.min(580, Math.floor(larguraMiolo(palco) / css + 1e-6) || 240)); }
  function pastoMedidas(cv) {
    var r = dpr(), k = gradeS || Math.max(1, Math.round(1.5 * r)), css = k / r;   // css: px de CSS por pixel de arte
    return { W: pastoLargura(cv.parentElement, css), H: pastoAltura(cv.parentElement, css), g: window.Pasto.grade(k), k: k };
  }
  // A altura da cena em pixels de arte, com ESTB_FOLGA px de CSS de folga (a sombra de 4 px do botão e 4 de ar), lida da
  // página já montada (só o desenho da cena pede; a mesma tela dá sempre a mesma altura, que o aquecimento usa: pastoUlt):
  //  - PC com a coluna (ESTB_COLUNA px ou mais): a cena inteira na janela, de 286 a 400;
  //  - celular (abaixo de 900 px): o que sobra da 1ª tela (com a página no topo) para o "Preparar para a corrida" caber
  //    inteiro acima da barra de abas, de 240 a 316;
  //  - de 900 a ESTB_COLUNA px (a coluna única): a mesma conta do celular, com o fim da janela como limite (a barra de abas
  //    é a coluna da esquerda), de 240 a 400.
  // Conta o que fica entre a cena e o verde sem o painel da comida e sem o aviso da tela (o painel aberto, a mensagem da
  // comida e o aviso, entre a cena e o cartão, empurram o verde para baixo sem mudar a cena: um aviso nunca faz assar outro
  // pasto; a frase do motivo, dentro do cartão, entra na conta)
  var PASTO_H = [240, 316], PASTO_H_PC = [286, 400], ESTB_FOLGA = 8, ESTB_COLUNA = 1180;
  function pastoAltura(palco, css) {
    var larg = window.innerWidth || 0, janela = window.innerHeight || 0;
    var raiz = palco && palco.closest ? palco.closest('[data-vit]') : null;
    var acoes = raiz && raiz.querySelector('.estb-acoes'), verde = raiz && raiz.querySelector('.estb-verde');
    if (!palco || !(css > 0)) return larg >= 900 ? PASTO_H_PC[1] : PASTO_H[1];
    var p = palco.getBoundingClientRect(), topo = p.top + (window.scrollY || 0);
    if (larg >= ESTB_COLUNA) return clamp(Math.floor((janela - ESTB_FOLGA - topo) / css + 1e-6), PASTO_H_PC[0], PASTO_H_PC[1]);
    var lim = larg >= 900 ? [PASTO_H[0], PASTO_H_PC[1]] : PASTO_H;
    if (!acoes || !verde) return lim[1];
    var a = acoes.getBoundingClientRect(), v = verde.getBoundingClientRect(), abas = document.querySelector('.app-abas');
    var mg = function (el, lado) { return parseFloat(getComputedStyle(el)['margin' + lado]) || 0; };
    var abaixo = (a.bottom - p.bottom) + mg(acoes, 'Bottom') + mg(verde, 'Top') + v.height;
    var aviso = raiz.querySelector(':scope > .aviso');   // no painel (flex, sem margens que se juntam): sai inteiro, com as margens
    if (aviso) abaixo -= aviso.getBoundingClientRect().height + mg(aviso, 'Top') + mg(aviso, 'Bottom');
    var fim = larg < 900 && abas ? abas.getBoundingClientRect().top : janela;
    return clamp(Math.floor((fim - ESTB_FOLGA - topo - abaixo) / css + 1e-6), lim[0], lim[1]);
  }
  // a tabela lugar -> uid da cena (ui.pasto): refeita do começo (Pasto.distribui: o mostrado na frente, os outros na ordem
  // de state.mounts) quando não existe, quando os cavalos do estábulo mudaram ou quando o da frente não é mais o mostrado
  // (a ativa mudou por outro caminho, o mostrado saiu do estábulo)
  function pastoAtrib() {
    var uids = state.mounts.map(function (m) { return m.uid; }), f = vitMostrado().uid, p = ui.pasto;
    var igual = !!p && p.uids.length === uids.length && p.uids[0] === f && uids.every(function (u) { return p.uids.indexOf(u) >= 0; });
    if (!igual) ui.pasto = { uids: window.Pasto.distribui(uids, f) };
    return ui.pasto;
  }
  // o nome do botão de um cavalo na cena (o número separa dois cavalos com o mesmo nome)
  // os pontos são os do selo "+N" (pontosQueCabem: os que sobram enquanto algum cabe), como no Pontos do cartão
  function pastoRotulo(m) {
    var p = pontosQueCabem(m);
    return m.name + ' #' + uidNum(m.uid) + (m.uid === state.activeId ? ', ativa' : '') + (p > 0 ? ', ' + p + (p === 1 ? ' ponto livre' : ' pontos livres') : '');
  }
  // o pasto tem no máximo PASTO_MAX cavalos (as vagas vão até 5 pelo Ouro e até 8 em saves antigos: data.js
  // stableSlotsLegado); com mais (só a gaveta DEV), os da tabela depois do 8º lugar ficam fora da cena
  var PASTO_MAX = 8;
  function pastoNaCena() { return pastoAtrib().uids.slice(0, PASTO_MAX); }
  // os botões dos cavalos que não estão na frente, na ordem dos lugares (1 a n − 1); a posição vem no desenho
  function pastoBotoesHtml() {
    var A = pastoNaCena();
    if (A.length < 2) return '';
    return '<div class="pasto-cavalos" aria-hidden="true">' + A.slice(1).map(function (u, j) {
      return '<button type="button" class="pasto-cavalo" data-acao="pasto-cavalo" data-lugar="' + (j + 1) + '" data-id="' + esc(u) + '" aria-label="' + esc(pastoRotulo(mountByUid(u))) + '" tabindex="-1"></button>';
    }).join('') + '</div>';
  }
  // A barra de fichas sobre o céu da cena (pedido do Vinicius em 2026-12-17, variação V3 da prévia): a cabeça de cada cavalo
  // da cena numa ficha de PASTO_FICHA pixels de arte, na ordem de state.mounts (fixa: não segue a troca de lugares), com o
  // mostrado em aria-current (a borda de ouro e a setinha, no CSS) e a ativa marcada (data-ativa). Ela é a lista que o
  // leitor de tela e o teclado usam (ordem fixa e o da frente incluído); os botões da cena ficam só para o toque (os
  // .pasto-cavalos são aria-hidden e fora do Tab). Com um cavalo só, não há barra (como não há botões na cena)
  var PASTO_FICHA = 24;
  function pastoBarraHtml() {
    var A = pastoNaCena();
    if (A.length < 2) return '';
    var f = vitMostrado().uid;
    var ms = state.mounts.filter(function (m) { return A.indexOf(m.uid) >= 0; });
    // uma tira só (um canvas e um contexto para as fichas todas; 8 canvas custavam ~12 ms na troca com a CPU 4×), por baixo
    // dos botões; cada botão leva o quadro da ficha (.pasto-ficha-q: a borda do mostrado)
    return '<div class="pasto-barra-faixa"><canvas class="pasto-barra-cv" data-barra="' + esc(ms.map(function (m) { return m.uid; }).join(',')) + '" aria-hidden="true"></canvas>' +
      '<ul class="pasto-barra" aria-label="Cavalos do estábulo">' + ms.map(function (m) {
      return '<li><button type="button" class="pasto-ficha" data-acao="pasto-cavalo" data-id="' + esc(m.uid) + '" aria-label="' + esc(pastoRotulo(m)) + '"' +
        (m.uid === f ? ' aria-current="true"' : '') + (m.uid === state.activeId ? ' data-ativa' : '') + '><span class="pasto-ficha-q" aria-hidden="true"></span></button></li>';
    }).join('') + '</ul></div>';
  }
  // a ficha de um cavalo: o fundo de painel, a cabeça e o pescoço (o cavalo parado, encostado no canto de cima à direita e
  // cortado pela ficha, como as miniaturas do E1), o filete do elemento na base e o contorno escuro. Guardada por aparência e
  // tamanho (pastoFichaMem): a troca de tela só copia; as que faltam são feitas no aquecimento (pastoFichas) ou na hora
  var pastoFichaMem = new Map(), PASTO_FICHA_MAX = 24;
  function pastoFichaChave(m, k) { return m.uid + '|' + k + '|' + JSON.stringify([m.palette, m.element, m.marcas || null, m.genes || null, m.porte || null, m.templateId]); }
  function pastoFichaFaz(m, k) {
    var T = PASTO_FICHA, cv = document.createElement('canvas'), ctx = cv.getContext('2d'), vis = opcoesVisuais(m, null);
    cv.width = cv.height = T * k;
    ctx.imageSmoothingEnabled = false;
    delete vis.raridade;
    vis.reduzido = true;
    var op = function (cx, base) {
      return comVisuais({ palette: m.palette, element: m.element, idle: true, t: 0.5, scale: k, jockey: false, silks: PLAYER_SILKS, chao: null,
        quadro: { topo: -1e6, base: base * k, grade: k, centro: cx * k } }, vis);
    };
    var b = SP.horseBox(-20 * k, -36 * k, op(0, 0));
    var cx = Math.round(T - 1 - (b.x + b.w) / k), base = Math.round(1 - b.y / k);
    ctx.fillStyle = C.painel3; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.save(); ctx.beginPath(); ctx.rect(k, k, cv.width - 2 * k, cv.height - 2 * k); ctx.clip();
    SP.drawHorse(ctx, (cx - 20) * k, (base - 36) * k, op(cx, base));
    ctx.restore();
    ctx.fillStyle = C[m.element] || C.texto3; ctx.fillRect(k, (T - 3) * k, (T - 2) * k, 2 * k);
    ctx.fillStyle = C.sombra;
    ctx.fillRect(0, 0, cv.width, k); ctx.fillRect(0, cv.height - k, cv.width, k); ctx.fillRect(0, 0, k, cv.height); ctx.fillRect(cv.width - k, 0, k, cv.height);
    if (pastoFichaMem.size >= PASTO_FICHA_MAX) pastoFichaMem.delete(pastoFichaMem.keys().next().value);
    return cv;
  }
  function pastoFichaDe(m, k) {
    var ch = pastoFichaChave(m, k), f = pastoFichaMem.get(ch);
    if (!f) { f = pastoFichaFaz(m, k); pastoFichaMem.set(ch, f); }
    return f;
  }
  // a tira: cada ficha no meio do alvo de 44 px de CSS dela (em px do aparelho; a grade de cada ficha é a dela)
  function drawPastoBarra(cv) {
    if (!SP.moldsReady) return;
    var us = cv.getAttribute('data-barra').split(','), r = dpr(), k = gradeS || Math.max(1, Math.round(1.5 * r)), passo = 44 * r, T = PASTO_FICHA * k;
    cv.width = Math.round(us.length * passo); cv.height = T;
    cv.style.width = (cv.width / r) + 'px'; cv.style.height = (T / r) + 'px';
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (var i = 0; i < us.length; i++) {
      var m = mountByUid(us[i]);
      if (m) ctx.drawImage(pastoFichaDe(m, k), Math.round(i * passo + (passo - T) / 2), 0);
    }
  }
  // passo do aquecimento: as fichas dos cavalos da cena que faltam, uma por passo, no k da grade
  function pastoFichas() {
    if (!state || !SP.moldsReady) return true;
    var k = gradeS || Math.max(1, Math.round(1.5 * dpr())), A = pastoNaCena();
    if (A.length < 2) return true;
    for (var i = 0; i < A.length; i++) {
      var m = mountByUid(A[i]);
      if (!m || pastoFichaMem.has(pastoFichaChave(m, k))) continue;
      pastoFichaDe(m, k);
      if (aqueceFila) aqueceFila.splice(1, 0, pastoFichas);
      return true;
    }
    return true;
  }
  // depois de uma troca: cada botão passa a nomear o cavalo que está no lugar dele
  function pastoBotoesAtualiza(raiz) {
    var fs = raiz.querySelectorAll('.pasto-ficha'), f = vitMostrado().uid;
    for (var q = 0; q < fs.length; q++) {
      var fu = fs[q].getAttribute('data-id'), fm = mountByUid(fu);
      if (!fm) continue;
      if (fu === f) fs[q].setAttribute('aria-current', 'true'); else fs[q].removeAttribute('aria-current');
      if (fu === state.activeId) fs[q].setAttribute('data-ativa', ''); else fs[q].removeAttribute('data-ativa');
      fs[q].setAttribute('aria-label', pastoRotulo(fm));
    }
    var A = pastoNaCena(), bs = raiz.querySelectorAll('.pasto-cavalo');
    for (var j = 0; j < bs.length; j++) {
      var u = A[Number(bs[j].getAttribute('data-lugar'))], m = u && mountByUid(u);
      if (!m) continue;
      bs[j].setAttribute('data-id', u);
      bs[j].setAttribute('aria-label', pastoRotulo(m));
    }
  }
  function pastoCruza(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
  // as áreas de toque dos lugares (pixels de arte), do mais da frente para o mais de trás (L.ordem ao contrário): a caixa de
  // cada um sem o que fica debaixo dos que são desenhados depois dele (o da frente inteiro e as áreas dos outros), cortando
  // cada vez o maior pedaço que sobra (em cima, embaixo, à esquerda ou à direita); o que ficaria sem nada guarda a cabeça
  // obst: retângulos (pixels de arte) de HTML por cima da cena (a caixa de correio, a placa de vaga): contam como o que
  // está na frente de todos os cavalos
  function pastoAlvos(L, obst) {
    var out = [], frente = (obst || []).slice();
    for (var q = L.ordem.length - 1; q >= 0; q--) {
      var j = L.ordem[q], a = L.lugares[j].caixa;
      if (j > 0) {
        for (var f = 0; f < frente.length && a; f++) {
          var o = frente[f];
          if (!pastoCruza(a, o)) continue;
          var op = [
            { x: a.x, y: a.y, w: a.w, h: o.y - a.y },
            { x: a.x, y: o.y + o.h, w: a.w, h: a.y + a.h - (o.y + o.h) },
            { x: a.x, y: a.y, w: o.x - a.x, h: a.h },
            { x: o.x + o.w, y: a.y, w: a.x + a.w - (o.x + o.w), h: a.h }
          ].filter(function (r) { return r.w > 0 && r.h > 0; });
          op.sort(function (r1, r2) { return r2.w * r2.h - r1.w * r1.h; });
          a = op[0] || null;
        }
        if (!a) a = L.lugares[j].cabeca;
        out[j] = a;
      }
      frente.push(a);
    }
    return out;
  }
  // os botões sobre a cena (px de CSS a partir do canto do palco), com 44 × 44 no mínimo em volta do meio da área de toque,
  // e a plaquinha do nome na estaca (geo.plaquinha), sem sair do palco
  function pastoPoeBotoes(cv, L, css) {
    var palco = cv.parentElement, bs = palco ? palco.querySelectorAll('.pasto-cavalo') : [], ox = cv.offsetLeft, oy = cv.offsetTop;
    // a placa de vaga (já posta pelo pastoPoePlaca), em px de CSS a partir do palco e em pixels de arte
    var obs = palco ? Array.prototype.slice.call(palco.querySelectorAll('.estb-vaga, .estb-vagas')).map(function (e) {
      return { l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight };
    }) : [];
    var alvos = pastoAlvos(L, obs.map(function (o) { return { x: (o.l - ox) / css, y: (o.t - oy) / css, w: (o.r - o.l) / css, h: (o.b - o.t) / css }; }));
    for (var i = 0; i < bs.length; i++) {
      var j = Number(bs[i].getAttribute('data-lugar')), a = alvos[j];
      if (!a) continue;
      var w = Math.max(44, a.w * css), h = Math.max(44, a.h * css), cx = ox + (a.x + a.w / 2) * css, cy = oy + (a.y + a.h / 2) * css;
      // os 44 px de alvo mínimo podem crescer por cima da placa: o botão sai dela pelo lado mais curto
      for (var q = 0; q < obs.length; q++) {
        var o = obs[q], x0 = cx - w / 2, y0 = cy - h / 2;
        if (!(x0 < o.r && o.l < x0 + w && y0 < o.b && o.t < y0 + h)) continue;
        var mv = [[o.r - x0, 0], [o.l - (x0 + w), 0], [0, o.b - y0], [0, o.t - (y0 + h)]];
        mv.sort(function (m1, m2) { return Math.abs(m1[0] + m1[1]) - Math.abs(m2[0] + m2[1]); });
        cx += mv[0][0]; cy += mv[0][1];
      }
      var st = bs[i].style;
      st.left = (cx - w / 2) + 'px'; st.top = (cy - h / 2) + 'px'; st.width = w + 'px'; st.height = h + 'px';
      st.zIndex = String(1 + L.ordem.indexOf(j));
    }
  }
  function pastoPoePlaca(cv, P, css) {
    var palco = cv.parentElement, pl = palco && palco.querySelector('[data-vit-nome]');
    if (!pl || !P) return;
    var x = cv.offsetLeft + P.geo.plaquinha[0] * css, y = cv.offsetTop + (P.geo.plaquinha[1] - 14) * css, w = pl.offsetWidth, lim = palco.clientWidth;
    pl.style.left = clamp(x, w / 2 + 4, Math.max(w / 2 + 4, lim - w / 2 - 4)) + 'px';
    pl.style.top = y + 'px';
    // a placa de vaga, de pé sobre a linha da cerca (a tábua da caixa de correio continua nos lugares: Pasto.placas)
    [['.estb-vaga, .estb-vagas', P.geo.vaga]].forEach(function (q) {
      var el = palco.querySelector(q[0]);
      if (!el) return;
      var ew = el.offsetWidth;
      el.style.left = clamp(cv.offsetLeft + q[1][0] * css - ew / 2, 2, Math.max(2, palco.clientWidth - ew - 2)) + 'px';
      el.style.top = Math.max(2, cv.offsetTop + (q[1][1] + 4) * css - el.offsetHeight) + 'px';
    });
  }
  // as opções do Pasto.assa: a região (as Image do Cerrado; o Pasto só as usa prontas), o pasto cheio (n > 5: o fundo sobe)
  // e o mural do celeiro, com a medalha de cada insígnia conquistada
  function pastoOpcoes(M, n) {
    return { W: M.W, H: M.H, g: M.g, regiao: pastoRegiao, cheio: n > 5, mural: GD.GYM_ORDER.map(ginTemInsignia) };
  }
  // as imagens do Cerrado existem e ainda não chegaram?
  function pastoRegiaoFalta() {
    return ['nuvens', 'horizonte', 'meio'].some(function (n) { var im = pastoRegiao[n]; return !!im && !(im.complete && im.naturalWidth); });
  }
  // um cavalo do pasto: o clone, as opções visuais (fora da frente, sem o efeito da raridade) e a cor do chão sob os cascos
  function pastoCavalo(P, l, uid, i) {
    var c = pastoCavaloDe(P, l, mountByUid(uid));
    if (i > 0) delete c.vis.raridade;
    return c;
  }
  // o mesmo a partir do próprio cavalo (o Haras: a montaria ou o modelo de aluguel, que não está em state.mounts)
  function pastoCavaloDe(P, l, m) {
    var h = clone(m), vis = opcoesVisuais(h, null);
    vis.vista = 'pasto';   // a sombra centrada sob o corpo (Sprites, SOMBRA.ryPasto)
    var g = P.g, chao = SP.corDoChaoEm(P.fundo, (l.cx - 16) * g, (l.cx + 16) * g, (l.base + 1) * g, (l.base + 3) * g) || C.palha2;
    return { h: h, vis: vis, chao: chao };
  }
  // Os quadros do pastar (Pasto.pasta, ~9 ms cada), guardados por cavalo e aparência (o uid, a pelagem, o elemento, o porte
  // e as marcas): 4 por cavalo (a cabeça descendo em 0,35 e 0,7, no chão e mastigando), no máximo PASTO_POSES_MAX cavalos.
  // São feitos no aquecimento (pastoPoses) e no assado do fundo; o laço vivo só usa os prontos (o que falta fica em pé)
  var pastoPosesMem = new Map(), PASTO_POSES_MAX = 10;
  function pastoPoseChave(c, porte) { return c.h.uid + '|' + porte + '|' + JSON.stringify([c.h.palette, c.h.element, c.vis.marcas || null]); }
  function pastoPoseId(q) { return 'p' + q.u + (q.m ? 'm' : ''); }
  function pastoPoseQuadro(c, img, porte, q, faz) {
    var ch = pastoPoseChave(c, porte), m = pastoPosesMem.get(ch), id = pastoPoseId(q);
    if (!m) {
      if (!faz) return null;
      pastoPosesMem.set(ch, m = {});
      while (pastoPosesMem.size > PASTO_POSES_MAX) pastoPosesMem.delete(pastoPosesMem.keys().next().value);
    }
    if (!m[id] && faz) m[id] = window.Pasto.pasta(img, porte, q.u, q.m);
    return m[id] || null;
  }
  // o cavalo do lugar l (cx e base em pixels de arte; l.z pixels do aparelho por pixel do molde) em c2, nas coordenadas da
  // cena inteira; dx: o deslize da entrada (pixels de arte); q: a pose (Pasto.pose: pastando) ou null; faz: monta o quadro
  // da pose se faltar (só no aquecimento e no assado do fundo)
  function pastoDesenha(c2, k, l, c, t, v, dx, q, faz) {
    var u = k / l.z;
    v.troca = q ? function (img, porte) { return pastoPoseQuadro(c, img, porte, q, faz); } : null;
    cavaloParado(c2, l.z, c.h, v, (l.cx + (dx || 0)) * u, l.base * u, t, c.chao, null, l.espelha, false);
    v.troca = null;
  }
  // o passo do aquecimento que monta os quadros do pastar dos cavalos da frente e do meio que podem pastar (nas medidas da
  // última cena), um quadro por vez: enquanto falta algum, o passo volta para a fila logo atrás do atual
  var PASTO_POSES = [{ u: 1, m: 0 }, { u: 1, m: 1 }, { u: 0.35, m: 0 }, { u: 0.7, m: 0 }];
  function pastoPoses() {
    if (!pastoUlt || !state || !SP.moldsReady || reduced()) return true;
    var A = pastoNaCena();   // a tabela de agora (depois das trocas), não a do save
    var L = window.Pasto.lugares({ W: pastoUlt.W, H: pastoUlt.H, k: pastoUlt.k, n: A.length });
    for (var i = 0; i < L.lugares.length; i++) {
      if (!pastoPoseFalta(pastoUlt.k, L.lugares[i], A[i])) continue;
      if (aqueceFila) aqueceFila.splice(1, 0, pastoPoses);
      return true;
    }
    return true;
  }
  // monta um quadro do pastar que ainda falta ao cavalo uid no lugar l; false se não falta nenhum (ou se ele não pasta ali)
  function pastoPoseFalta(k, l, uid) {
    if (l.plano === 'fundo' || !l.pasta) return false;
    var h = clone(mountByUid(uid)), vis = opcoesVisuais(h, null), cav = { h: h, vis: vis };
    delete vis.raridade;
    var q = pastoPoseSem(cav);
    if (!q) return false;
    var cv = document.createElement('canvas');
    cv.width = cv.height = 8;
    vis.reduzido = true;
    pastoDesenha(cv.getContext('2d'), k, l, cav, 0.5, vis, 0, q, true);
    return true;
  }
  // a 1ª pose do pastar sem o quadro pronto do cavalo cav ({ h, vis }), ou null com todos prontos; não monta nada
  function pastoPoseSem(cav) {
    var m = pastoPosesMem.get(pastoPoseChave(cav, cav.vis.porte));
    return PASTO_POSES.filter(function (q) { return !m || !m[pastoPoseId(q)]; })[0] || null;
  }
  // o XP não aparece no desenho e muda a cada duelo: fora da chave, senão a volta de um desafio assava o fundo de novo (~9 ms)
  function semXp(k, v) { return k === 'xp' ? undefined : v; }
  // os cavalos do fundo da tabela A, assados (guardados enquanto forem os mesmos cavalos, nos mesmos lugares e no mesmo tamanho)
  function pastoFundoDe(M, P, L, A) {
    var idx = [];
    L.lugares.forEach(function (l, i) { if (l.plano === 'fundo') idx.push(i); });
    if (!idx.length) return null;
    // com os moldes (sem eles, os cavalos de código; quando chegam, o fundo é assado de novo)
    var chave = [M.W, M.H, M.k, P.g, !!SP.moldsReady].concat(idx.map(function (i) { return L.lugares[i].cx + JSON.stringify(mountByUid(A[i]), semXp); })).join('|');
    var tem = pastoFundoMem.filter(function (e) { return e.chave === chave; })[0];
    if (tem) return tem.F;
    var F = window.Pasto.assaFundo(P, L, M.k, function (c, l, i, u) {
      var cav = pastoCavalo(P, l, A[i], i);
      cav.vis.reduzido = true;
      pastoDesenha(c, M.k, l, cav, 0.5, cav.vis, 0, u && SP.moldsReady ? { u: 1, m: 0 } : null, true);
    });
    pastoFundoMem = pastoFundoMem.slice(-1).concat({ chave: chave, F: F });
    return F;
  }
  // o passo do aquecimento: a cena na tela é refeita (se o cenário dela mudou), senão o pasto é assado nas medidas da
  // última cena, com os lugares e os cavalos do fundo do número de cavalos de agora. Espera as imagens do Cerrado: o
  // aquecimento tenta de novo (20 vezes, ~3 s) e depois larga o passo, sem assar; o pasto fica para quando a cena abrir ou
  // para quando as imagens chegarem (pastoRegiaoChegou)
  function pastoPasso() {
    if (!pastoUlt && state) pastoUlt = pastoMedidasFora();
    if (!pastoUlt || !state) return true;
    if (pastoRegiaoFalta()) return false;
    var naTela = telaItems.filter(function (it) { return it.refaz && !it.rancho && !it.haras && !it.ficha && !it.treino; }), n = state.mounts.length;
    if (naTela.length) naTela.forEach(function (it) { it.refaz(); });
    else {
      var M = pastoUlt, P = window.Pasto.assa(pastoOpcoes(M, n)), L = window.Pasto.lugares({ W: M.W, H: M.H, k: M.k, n: Math.min(n, PASTO_MAX) });
      pastoFundoDe(M, P, L, window.Pasto.distribui(state.mounts.map(function (m) { return m.uid; }), vitMostrado().uid).slice(0, PASTO_MAX));
    }
    pastoUlt.n = n; pastoUlt.mural = pastoMural();
    return true;
  }
  // O Estábulo ainda não desenhado (o jogo abre no Rancho desde o A4): as medidas da cena saem de uma cópia da vitrine
  // montada no lugar da tela de agora, escondida e sem hidratar (sem ids nem aviso), lida e tirada no mesmo passo. Sem a
  // cópia, a 1ª ida ao Estábulo assava o pasto dentro da troca (206 ms de CPU com a CPU 4× mais lenta, Tarefa 10)
  function pastoMedidasFora() {
    var sec = telaEl.querySelector('.app-conteudo > section.tela');
    if (!sec || ui.screen === 'estabulo' || !window.Pasto) return null;
    var cp = document.createElement('div');
    cp.innerHTML = ('<section class="tela tela--larga estb-tela" aria-hidden="true">' + vitrineHtml('') + '</section>').replace(/ id="[^"]*"/g, '');
    var c = cp.firstChild, cv = c.querySelector('canvas.vit-cena'), M = null, sx = window.scrollX || 0, sy = window.scrollY || 0;
    c.style.visibility = 'hidden';
    sec.parentNode.insertBefore(c, sec);
    sec.style.display = 'none';
    // esconder a tela de agora encurta a página e o navegador pode trazer a rolagem para cima: ela volta no fim (C12)
    try { if (cv) M = pastoMedidas(cv); } finally { c.parentNode.removeChild(c); sec.style.display = ''; if ((window.scrollX || 0) !== sx || (window.scrollY || 0) !== sy) window.scrollTo(sx, sy); }
    return M;
  }
  // a troca pôs na frente ou no meio um cavalo sem os quadros do pastar: o aquecimento (já pronto ou não) ganha o passo
  // dos quadros de volta (até eles ficarem prontos, o cavalo fica em pé)
  function pastoPosesConfere() {
    if (!aqueceFila || aqueceFila.indexOf(pastoPoses) >= 0) return;
    aqueceFila.push(pastoPoses);
    if (aqueceFila.length === 1) aqueceAgenda(20);
  }
  // as insígnias do mural do celeiro (a chave do Pasto.assa)
  function pastoMural() { return GD.GYM_ORDER.map(ginTemInsignia).join(); }
  // o número de cavalos (cruzamento, vaga, liberar, save de outra aba) ou o mural (insígnia nova) mudou fora do Estábulo:
  // o aquecimento ganha um passo que assa o pasto, os lugares e o fundo novos, para a volta ao Estábulo não assar dentro da
  // troca
  function pastoConfere() {
    if (!pastoUlt || !state || !aqueceFila || aqueceFila.indexOf(pastoPasso) >= 0) return;
    if (pastoUlt.n === state.mounts.length && pastoUlt.mural === pastoMural()) return;
    aqueceFila.push(pastoPasso);
    if (aqueceFila.length === 1) aqueceAgenda(20);
    aqueceFila.push(harasPasso);   // o mural é o mesmo no pasto do Haras (se nada dele mudou, já está guardado)
    aqueceFila.push(treinoPasso);
  }
  // o Cerrado chegou: a cena na tela (o Estábulo, o Haras ou a ficha) é refeita agora (fora de qualquer troca de tela); as que
  // estão fora dela são assadas com a região num passo do aquecimento (o aquecimento já pronto ganha esse passo de volta)
  function pastoRegiaoChegou() {
    var naTela = telaItems.filter(function (it) { return it.refaz && !it.rancho; });
    naTela.forEach(function (it) { it.refaz(); });
    if (!aqueceFila || !pastoUlt) return;   // o aquecimento ainda não montou a fila: o passo dele já assa com a região
    var parada = !aqueceFila.length;   // com passos na fila, ela já está andando
    if (!naTela.some(function (it) { return !it.haras && !it.ficha && !it.treino; })) aqueceFila.push(pastoPasso);
    if (!naTela.some(function (it) { return it.treino; })) aqueceFila.push(treinoPasso);
    if (!naTela.some(function (it) { return it.haras; })) aqueceFila.push(harasPasso);
    if (aqueceFila.indexOf(fichaPasso) < 0) aqueceFila.push(fichaPasso);   // também com a ficha na tela: falta a outra altura dela
    if (parada) aqueceAgenda(20);
  }
  // ---- o que o quadro do Estábulo (drawVitrine) e o da ficha (drawFichaCena) têm em comum ----
  // os cavalos do meio e o da frente, do fundo para a frente (L.ordem), em c2, nas coordenadas da cena inteira (com movimento
  // reduzido, todos em pé e parados); dx: o deslize do da frente; toque: a pose do da frente tocado (Pasto.poseToque) ou null; com a
  // da agenda ao mesmo tempo, vale a de cabeça mais baixa (Pasto.maisBaixa)
  function pastoCavalos(c2, k, L, cav, t, dx, toque) {
    var parado = reduced(), pode = !parado && SP.moldsReady;
    for (var q = 0; q < L.ordem.length; q++) {
      var i = L.ordem[q], l = L.lugares[i];
      if (l.plano === 'fundo') continue;
      var pose = pode ? window.Pasto.pose(i, l.plano, t, l.pasta) : null;
      if (pode && i === 0 && toque) pose = window.Pasto.maisBaixa(toque, pose);
      pastoDesenha(c2, k, l, cav[i], parado ? 0.5 : t + i * 7.3, cav[i].vis, i === 0 ? dx : 0, pose, false);
    }
  }
  // o quadro do instante t pode ser pulado? (com movimento reduzido, já desenhado; enquanto o jogo aquece — os passos dividem
  // a linha principal com o laço —, 2 quadros por segundo; o deslize da entrada (entrando) e o quadro da troca de tela, t = 0,
  // passam sempre). Se não, o item anota que este foi o último desenhado
  function pastoPula(item, t, entrando) {
    if (item.drawn && reduced()) return true;
    if (item.drawn && !entrando && aqueceFila && aqueceFila.length && t !== 0 && t >= (item.tq || 0) && t - (item.tq || 0) < 0.5) return true;
    item.tq = t; item.drawn = true; item.t = t;
    return false;
  }
  // o quadro, com o custo dele em ambMs[conta] (o do instante 0, a troca de tela, não é do laço)
  function pastoPinta(ctx, P, t, op, conta) {
    op.parado = reduced();
    var t0 = window.performance.now();
    window.Pasto.cena(ctx, P, t, op);
    if (!op.parado && t !== 0) ambConta(conta, t0);
  }
  /*@teste:inicio*/
  function pastoAnota(cv, M, A, P, L, marcas) {
    cv.setAttribute('data-pasto', JSON.stringify({ W: M.W, H: M.H, k: M.k, uids: A, mural: P.mural, z: L.z, cheio: L.cheio, yh: L.yh, folga: L.folga, duro: L.duro, ordem: L.ordem, lugares: L.lugares.map(function (l) { return { plano: l.plano, cx: l.cx, base: l.base, z: l.z, espelha: l.espelha, caixa: l.caixa, cabeca: l.cabeca, pasta: l.pasta }; }), marcas: marcas }));
    cv.setAttribute('data-uid', A[0]);
  }
  /*@teste:fim*/
  // o deslize do cavalo que chega na frente: 6 pixels de arte do lado de onde ele veio, em 4 passos de 40 ms
  var PASTO_ENTRA = 6, PASTO_ENTRA_MS = 160;
  function drawVitrine(cv) {
    var M = pastoMedidas(cv), s = setupCanvasGrade(cv, M.W, M.H), k = s.k, ctx = s.ctx, css = k / dpr();
    var P = null, L = null, F = null, cav = [], A = null, entraDir = 0, entraT0 = 0;
    M.k = k;
    pastoUlt = M;
    cv.setAttribute('data-arte', M.W + 'x' + M.H + ' z' + k);
    function entraAgora() {
      if (!entraDir || reduced()) { entraDir = 0; return 0; }
      var p = (window.performance.now() - entraT0) / PASTO_ENTRA_MS;
      if (p >= 1) { entraDir = 0; return 0; }
      return Math.round(entraDir * PASTO_ENTRA * (1 - Math.floor(p * 4) / 4));
    }
    // o pasto das medidas (do cache, se já assado); devolve se mudou
    function assa() {
      var novo = window.Pasto.assa(pastoOpcoes(M, state.mounts.length));   // cheio com 6 ou mais (n > 5)
      if (novo === P) return false;
      P = novo;
      pastoPoePlaca(cv, P, css);
      return true;
    }
    // os cavalos nos lugares de agora (ui.pasto): os lugares, os cavalos, o fundo assado e as marcas
    function monta() {
      A = pastoNaCena();
      if (!L || L.lugares.length !== A.length) {
        L = window.Pasto.lugares({ W: M.W, H: M.H, k: k, n: A.length });
        item.L = L;
        pastoPoeBotoes(cv, L, css);
      }
      cav = A.map(function (u, i) { return pastoCavalo(P, L.lugares[i], u, i); });
      F = pastoFundoDe(M, P, L, A);
      var marcas = [], dados = [];
      A.forEach(function (u, i) {
        // no dorso, para o lado da garupa (Pasto.marcaDe; a busca dos lugares já a pôs longe das cabeças e das tábuas). A
        // fitinha da ativa não vai no da frente: o cartão logo abaixo já diz "Ativa" (o estudo de profundidade)
        var m = mountByUid(u), l = L.lugares[i], ativa = u === state.activeId, pontos = pontosQueCabem(m) > 0, fita = ativa && i > 0;
        var q = window.Pasto.marcaDe(l.cx, l.base, l.z / k, l.espelha, fita && pontos);
        if (fita && pontos) marcas.push({ x: q.x, y: q.y, tipo: 'ativa' }, { x: q.x2, y: q.y, tipo: 'pontos' });
        else if (fita) marcas.push({ x: q.x, y: q.y, tipo: 'ativa' });
        else if (pontos) marcas.push({ x: q.x, y: q.y, tipo: 'pontos' });
        dados.push({ uid: u, ativa: ativa, pontos: pontos });
      });
      op.L = L; op.fundo = F; op.marcas = marcas;
      /*@teste:inicio*/
      pastoAnota(cv, M, A, P, L, marcas);
      cv.setAttribute('data-marcas', JSON.stringify(dados));
      /*@teste:fim*/
    }
    // os cavalos do meio e o da frente, do fundo para a frente (L.ordem), no ctx dado, nas coordenadas da cena inteira
    // (no máximo 1 da frente e 2 do meio; com movimento reduzido, todos em pé e parados)
    function cavalos(c2, t) { pastoCavalos(c2, k, L, cav, t, entraAgora()); }
    var op = { k: k, parado: false, L: null, fundo: null, marcas: [], entra: 0, cavalos: cavalos };
    var item = {
      drawn: false,
      // os cavalos da cena mudaram (a troca, a ativa, os pontos): dir, o lado de onde o novo da frente chega (-1 | 1; 0 sem
      // deslize, e nenhum com movimento reduzido). Só os cavalos do fundo assados de novo se um deles mudou (pastoFundoDe)
      troca: function (m, dir) {
        var antes = A && A[0];
        pastoPoePlaca(cv, P, css);   // o nome novo na plaquinha tem outra largura: ela volta para dentro do palco
        monta();
        pastoPosesConfere();
        if (dir && antes !== A[0] && !reduced()) { entraDir = dir; entraT0 = window.performance.now(); } else entraDir = 0;
        item.drawn = false;
        item.draw(item.t || 0);
      },
      // o pasto pode ter mudado (as imagens do Cerrado chegaram): assa de novo e, se mudou, monta e desenha
      refaz: function () { if (assa()) { monta(); item.drawn = false; item.draw(item.t || 0); } },
      draw: function (t) {
        if (pastoPula(item, t, !!entraDir)) return;
        op.entra = entraAgora();
        pastoPinta(ctx, P, t, op, 'estabulo');
      }
    };
    /*@teste:inicio*/
    // a medida do ui-test (vitrineOcupa): o cavalo da frente sem o efeito da raridade (faíscas soltas em volta) e com outra
    // semente — o animador do idle é guardado por semente (Sprites, idleRegistro), e assim a medida usa um animador só
    // dela e não adianta ~30 s o do cavalo que está na tela (as marcas mudam de lugar, a silhueta e os gestos são os mesmos)
    item.cavalo = function (c2, t) {
      var v = comVisuais({}, cav[0].vis);
      delete v.raridade;
      v.semente = ((v.semente >>> 0) ^ 0x5eed5eed) >>> 0;
      pastoDesenha(c2, k, L.lugares[0], cav[0], t, v, 0);
    };
    /*@teste:fim*/
    assa();
    cv.__vit = item;
    item.troca(vitMostrado(), 0);
    M.n = state.mounts.length; M.mural = pastoMural();
    vivo(item, cv);
    telaItems.push(item);
  }
  // ---- O palco do casal no Haras (docs/superpowers/plans, refino do Haras 2026-12-21): o pasto do Estábulo (Pasto.assa, com o
  // mesmo cache) e os dois pais de frente um para o outro (Pasto.par), vivos; quem falta é um vulto parado. Sem o anel
  // (semAnel: nenhum dos dois está em foco)
  var harasUlt = null;   // as medidas da última cena do casal: o aquecimento assa nelas quando não há página para medir (harasPasso)
  // A altura em coluna única, [pixels de arte, px de CSS] no mínimo: na janela baixa e com HARAS_JANELA px de CSS ou mais (os
  // dois dão o mesmo em 360 px a 2x). O de CSS, porque o Voltar, o interruptor e as plaquinhas não encolhem com a arte
  // (densidade alta); o de arte, porque os cavalos precisam dele em pé acima das plaquinhas (arte a 2 px de CSS)
  var HARAS_H = [[132, 198], [164, 246]], HARAS_JANELA = 700;
  // O PC em duas colunas (ESTB_COLUNA px ou mais): à esquerda o palco, o cartão e a barra; à direita o painel, de
  // HARAS_PAINEL px. O palco fica com o que sobra da coluna (CSS) e o canvas, preso embaixo dele, tem uma altura que só
  // depende da janela: a faixa de passos ou um aviso corta um pouco do céu, sem assar outro pasto. HARAS_RESTO: o que a coluna
  // tem abaixo do palco (o casal, com o cartão na altura reservada no CSS; o nascimento), e HARAS_H_PC, os limites, em
  // pixels de arte
  var HARAS_PAINEL = 440, HARAS_LARGA = 1120, HARAS_CABECA = 48, HARAS_RESTO = [184, 66], HARAS_H_PC = [164, 316];
  function colunaFixa() { return (window.innerWidth || 0) >= ESTB_COLUNA; }
  function harasAltura(css, nasc) {
    var janela = window.innerHeight || 0;
    if (colunaFixa()) return clamp(Math.floor((janela - HARAS_CABECA) / css + 1e-6) - HARAS_RESTO[nasc ? 1 : 0], HARAS_H_PC[0], HARAS_H_PC[1]);
    var h = HARAS_H[janela >= HARAS_JANELA ? 1 : 0];
    return Math.max(h[0], Math.round(h[1] / css));
  }
  function harasGrade() { return gradeS || Math.max(1, Math.round(1.5 * dpr())); }
  function harasMedidas(cv, nasc) {
    var k = harasGrade(), css = k / dpr();
    return { W: pastoLargura(cv.parentElement, css), H: harasAltura(css, nasc), g: window.Pasto.grade(k), k: k };
  }
  // as mesmas medidas com outra tela aberta (o aquecimento), pela largura do miolo da página; null sem ele. As contas são as
  // do CSS da .haras-tela: no celular o palco vai de borda a borda, na coluna única fica no miolo, no PC perde o painel
  function harasMedidasFora(nasc) {
    var m = telaEl.querySelector('.app-conteudo'), app = m && m.closest('.app');
    if (!app) return null;
    var k = harasGrade(), css = k / dpr(), larg = larguraMiolo(m), bordas = app.getBoundingClientRect().width - larguraMiolo(app);
    if (colunaFixa()) larg = Math.min(HARAS_LARGA, larg + bordas) - HARAS_PAINEL;
    else larg = (window.innerWidth || 0) >= 900 ? Math.min(HARAS_LARGA, larg) : larg + bordas;
    return { W: Math.max(240, Math.min(580, Math.floor(larg / css + 1e-6))), H: harasAltura(css, nasc), g: window.Pasto.grade(k), k: k };
  }
  // Os lugares do casal nas medidas M. A plaquinha fica sob cada cavalo (a prévia), não por cima das patas: o Pasto.par
  // recebe a cena sem a faixa delas, com os cascos (que ele põe HARAS_CASCO acima do fim) logo acima delas: HARAS_FAIXA, o
  // recuo e as margens em px de CSS e as duas linhas de texto em pixels de arte (game.css, .haras-placa); na cena
  // baixa a faixa encolhe até o cavalo do tamanho do meio caber em pé. HARAS_PLACA: o recuo e o min-height da plaquinha, o
  // mínimo da faixa quando a arte é pequena (320 px)
  var HARAS_FAIXA = [28, 22], HARAS_PLACA = 52, HARAS_CASCO = 9;
  function harasLugares(M) {
    var r = dpr() / M.k, faixa = Math.ceil(Math.max(HARAS_FAIXA[0] * r + HARAS_FAIXA[1], HARAS_PLACA * r));
    var base = Math.max(-window.Pasto.CAIXA.topo, M.H - faixa);
    return window.Pasto.par({ W: M.W, H: base + HARAS_CASCO, k: M.k });
  }
  // no nascimento não há plaquinhas: os três usam a cena até embaixo e ficam abaixo do que está em cima (HARAS_TOPO, px de
  // CSS: o fim da faixa "Nasceu X!", sobre o potro, e o do Voltar, sobre um dos pais)
  var HARAS_TOPO = [44, 52];
  function harasLugaresNasc(M) {
    var r = dpr() / M.k;
    return window.Pasto.trio({ W: M.W, H: M.H, k: M.k, topo: Math.ceil(HARAS_TOPO[0] * r), topoPais: Math.ceil(HARAS_TOPO[1] * r) });
  }
  // o vulto de h: a forma dele parado, olhando para a direita, na tinta do contorno a 45% (em trama), com z pixels do
  // aparelho por pixel do molde (a Pasto.CAIXA inteira, com os cascos na borda de baixo). Guardado por modelo e tamanho
  var harasVultoMem = new Map(), HARAS_VULTOS = 6;
  // a trama do vulto: 7 de cada 16 pixels do molde na tinta opaca (Bayer 4 × 4), sem alfa parcial (guia de integração, Regra 2a)
  function harasTrama(z) {
    var B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], cv = document.createElement('canvas'), c = cv.getContext('2d');
    cv.width = cv.height = 4 * z;
    c.fillStyle = C.sombra;
    B.forEach(function (v, i) { if (v < 7) c.fillRect((i % 4) * z, (i >> 2) * z, z, z); });
    return cv;
  }
  function harasVulto(h, vis, z) {
    var ch = [h.uid || h.id, vis.porte, z, !!SP.moldsReady].join('|'), v = harasVultoMem.get(ch);
    if (v) return v;
    v = document.createElement('canvas');
    var q = window.Pasto.CAIXA, c = v.getContext('2d');
    v.width = (q.dir - q.esq) * z; v.height = -q.topo * z;
    c.imageSmoothingEnabled = false;
    var o = opcoesParado(z, h, vis, -q.esq, -q.topo, 0.5, null, null, false);
    o.shadow = false; o.raridade = null; o.reduzido = true;
    SP.drawHorse(c, (-q.esq - 20) * z, (-q.topo - 36) * z, o);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = c.createPattern(harasTrama(z), 'repeat');
    c.fillRect(0, 0, v.width, v.height);
    harasVultoMem.set(ch, v);
    while (harasVultoMem.size > HARAS_VULTOS) harasVultoMem.delete(harasVultoMem.keys().next().value);
    return v;
  }
  // os botões sobre os cavalos (a caixa de cada um), o "?" no corpo do vulto e o clarão do nascimento no meio do potro, em
  // px de CSS a partir do canto do palco
  function harasPoe(cv, L, css) {
    var palco = cv.parentElement, ox = cv.offsetLeft, oy = cv.offsetTop, bs = palco.querySelectorAll('.haras-toque'), q = palco.querySelector('.haras-interroga'), br = palco.querySelector('.haras-brilho');
    for (var i = 0; i < bs.length; i++) {
      var a = L.lugares[i].caixa, st = bs[i].style;
      st.left = (ox + a.x * css) + 'px'; st.top = (oy + a.y * css) + 'px'; st.width = (a.w * css) + 'px'; st.height = (a.h * css) + 'px';
    }
    if (q) { var v = L.lugares[1].caixa; q.style.left = (ox + (v.x + v.w / 2) * css) + 'px'; q.style.top = (oy + (v.y + v.h / 2) * css) + 'px'; }
    if (br) {
      var p = L.lugares[0].caixa, lado = p.w * css;
      br.style.left = (ox + (p.x + p.w / 2) * css - lado / 2) + 'px'; br.style.top = (oy + (p.y + p.h / 2) * css - lado / 2) + 'px';
      br.style.width = br.style.height = lado + 'px';
    }
  }
  function drawHaras(cv) {
    var Q = harasCena(), N = Q.nasc, M = harasMedidas(cv, !!N), s = setupCanvasGrade(cv, M.W, M.H), k = s.k, ctx = s.ctx;
    var L = N ? harasLugaresNasc(M) : harasLugares(M), quem = N ? [Q.meu].concat(N.pais) : [Q.meu, Q.par];
    var P = null, cav = [], vulto = null, iVulto = N ? 0 : 1, comVulto = false;   // no nascimento, o vulto é o potro antes do clarão
    if (!N) harasUlt = M;
    if (colunaFixa()) {   // o palco: até a cena inteira; no mínimo, os cavalos inteiros
      var palco = cv.parentElement, fita = palco.querySelector('.haras-fita'), mais = fita ? fita.offsetHeight : 0, css = k / dpr();
      var alto = Math.min.apply(null, L.lugares.map(function (l) { return l.caixa.y; }));
      palco.style.maxHeight = (M.H * css + mais) + 'px';
      palco.style.minHeight = (Math.min(M.H, Math.ceil(M.H - alto)) * css + mais) + 'px';
    }
    cv.setAttribute('data-arte', M.W + 'x' + M.H + ' z' + k);
    function assa() {
      var novo = window.Pasto.assa(pastoOpcoes(M, quem.length));
      if (novo === P) return false;
      P = novo;
      cav = quem.map(function (h, i) { return h && pastoCavaloDe(P, L.lugares[i], h); });   // a cor do chão sob os cascos vem do pasto
      if (N) { delete cav[1].vis.raridade; delete cav[2].vis.raridade; }   // o efeito da raridade é só do potro
      return true;
    }
    function cavalos(c2, t) {
      L.ordem.forEach(function (i) {
        var l = L.lugares[i];
        if (i === iVulto && comVulto) {
          c2.save(); c2.translate(l.cx * k, l.base * k); if (l.espelha) c2.scale(-1, 1);
          c2.drawImage(vulto, window.Pasto.CAIXA.esq * l.z, window.Pasto.CAIXA.topo * l.z); c2.restore();
        } else if (cav[i]) pastoDesenha(c2, k, l, cav[i], reduced() ? 0.5 : t + i * 7.3, cav[i].vis, 0, null, false);
      });
    }
    function marca() {
      /*@teste:inicio*/
      cv.setAttribute('data-haras', JSON.stringify({ W: M.W, H: M.H, k: k, uids: quem.map(function (h) { return h ? h.uid || h.id : null; }), vulto: comVulto, anel: !op.semAnel,
        lugares: L.lugares.map(function (l) { return { cx: l.cx, base: l.base, z: l.z, espelha: l.espelha, caixa: l.caixa }; }) }));
      /*@teste:fim*/
    }
    var op = { k: k, parado: false, L: L, semAnel: !N, cavalos: cavalos };   // o anel, só sob o potro que nasceu
    var item = {
      drawn: false, haras: true,
      refaz: function () { if (assa()) { item.drawn = false; item.draw(item.t || 0); } },   // as imagens do Cerrado chegaram
      draw: function (t) {
        if (comVulto && N && !harasNascVulto(N)) { comVulto = false; item.drawn = false; marca(); }   // a cor chegou: este quadro sai já
        if (item.drawn && reduced()) return;
        if (item.drawn && aqueceFila && aqueceFila.length && t !== 0 && t >= (item.tq || 0) && t - (item.tq || 0) < 0.5) return;   // 2 quadros por segundo enquanto aquece
        item.tq = t;
        item.drawn = true; item.t = t;
        op.parado = reduced();
        var t0 = window.performance.now();
        window.Pasto.cena(ctx, P, t, op);
        if (!op.parado && t !== 0) ambConta('haras', t0);   // o quadro do instante 0 (a troca de tela) não é do laço
      }
    };
    if (Q.vulto) { vulto = harasVulto(Q.vulto, opcoesVisuais(Q.vulto, null), L.z); comVulto = true; }
    assa();
    harasPoe(cv, L, k / dpr());
    marca();
    item.draw(0);
    vivo(item, cv);
    telaItems.push(item);
  }
  // o passo do aquecimento, depois do pastoPasso: assa o pasto do Haras nas medidas que o palco terá (harasMedidasFora) e o
  // vulto do cavalo que a tela abre escolhido, para a troca de tela não os fazer no toque; no PC, também o do nascimento,
  // que é mais alto
  function harasPasso() {
    if (!state || !window.Pasto || ui.screen === 'haras') return true;
    if (pastoRegiaoFalta()) return false;
    var M = harasMedidasFora() || harasUlt, MN = colunaFixa() && harasMedidasFora(true);
    if (!M) return true;
    if (MN) window.Pasto.assa(pastoOpcoes(MN, 3));
    window.Pasto.assa(pastoOpcoes(M, 2));
    var m = mountByUid(defaultMine('cruzar')), v = m && (rentalList(m)[0] || m);
    if (v && SP.moldsReady) harasVulto(v, opcoesVisuais(v, null), harasLugares(M).z);
    return true;
  }
  // ---- A cena do Treino (plano 2026-12-24-expedicao-ilha-viva, Tarefa 12): o pasto do Estábulo com os cavalos que estão nas
  // vagas (sem o anel: nenhum está em foco); sem nenhum, o pasto vazio. No celular, a altura menor do Haras: as vagas ficam na
  // 1ª tela; no PC, a coluna da esquerda inteira
  var TREINO_COL = 520;
  function treinoAltura(css) {
    if (colunaFixa()) return clamp(Math.floor(((window.innerHeight || 0) - HARAS_CABECA) / css + 1e-6), HARAS_H_PC[0], PASTO_H_PC[1]);
    return Math.max(HARAS_H[0][0], Math.round(HARAS_H[0][1] / css));
  }
  function treinoMedidas(palco) {
    var k = harasGrade(), css = k / dpr();
    return { W: pastoLargura(palco, css), H: treinoAltura(css), g: window.Pasto.grade(k), k: k };
  }
  // com outra tela aberta (o aquecimento): a largura das telas da Expedição (game.css, .exp-tela): de borda a borda no celular,
  // 2/5 dela deitado, a coluna do meio de 900 px até as duas colunas do PC
  function treinoMedidasFora() {
    var M = harasMedidasFora();
    if (!M) return null;
    var css = M.k / dpr(), larg = window.innerWidth || 0, m = telaEl.querySelector('.app-conteudo'), tudo = larguraMiolo(m);
    if (!colunaFixa()) {
      if (larg < 900) tudo += m.closest('.app').getBoundingClientRect().width - larguraMiolo(m.closest('.app'));
      if ((window.innerHeight || 0) <= 500) tudo *= 0.4; else if (larg >= 900) tudo = Math.min(TREINO_COL, tudo);
      M.W = Math.max(240, Math.min(580, Math.floor(tudo / css + 1e-6)));
    }
    M.H = treinoAltura(css);
    return M;
  }
  // os lugares do Pasto.lugares, ou eles no espelho se assim o botão de voltar (o canto de cima, à esquerda; px de CSS) tapa menos
  // as cabeças
  var TREINO_VOLTAR = { x: 0, y: 0, w: 100, h: 52 };
  function treinoLugares(M, n) {
    var L = window.Pasto.lugares({ W: M.W, H: M.H, k: M.k, n: Math.max(1, n) }), r = dpr() / M.k, b = { w: TREINO_VOLTAR.w * r, h: TREINO_VOLTAR.h * r };
    function vira(c) { return { x: M.W - c.x - c.w, y: c.y, w: c.w, h: c.h }; }
    function tapa(f) { return L.lugares.reduce(function (t, l) { var c = f ? vira(l.cabeca) : l.cabeca; return Math.max(t, Math.max(0, Math.min(b.w, c.x + c.w) - Math.max(0, c.x)) * Math.max(0, Math.min(b.h, c.y + c.h) - Math.max(0, c.y)) / (c.w * c.h)); }, 0); }
    if (tapa(true) < tapa(false)) L.lugares.forEach(function (l) { l.cx = M.W - l.cx; l.espelha = !l.espelha; l.caixa = vira(l.caixa); l.cabeca = vira(l.cabeca); });
    return L;
  }
  function treinoNaCena() { return state.afk.vagas.map(function (v) { return v.uid; }).filter(function (u) { return !!u && !!mountByUid(u); }).slice(0, PASTO_MAX); }
  // o passo do aquecimento: o cenário e o fundo do Treino nas medidas que ele terá e, um por vez, os quadros do pastar
  function treinoPasso() {
    if (!state || !window.Pasto || ui.screen === 'afk') return true;
    if (pastoRegiaoFalta()) return false;
    var M = treinoMedidasFora();
    if (!M) return true;
    var P = window.Pasto.assa(pastoOpcoes(M, 1)), A = treinoNaCena();
    if (!A.length || !SP.moldsReady) return true;
    var L = treinoLugares(M, A.length);
    pastoFundoDe(M, P, L, A);
    if (!reduced() && A.some(function (u, i) { return pastoPoseFalta(M.k, L.lugares[i], u); }) && aqueceFila) aqueceFila.splice(1, 0, treinoPasso);
    return true;
  }
  // cv.__treino: o render passa o canvas de um desenho da tela para o seguinte; aqui só muda o que mudou (a janela, os cavalos)
  function drawTreino(cv) {
    var item = cv.__treino;
    if (!item) item = cv.__treino = treinoItem(cv);
    item.troca();
    vivo(item, cv);
    telaItems.push(item);
  }
  function treinoItem(cv) {
    var M = null, ctx = null, P = null, A = [], cav = [], chave = null, op = { semAnel: true };
    function cavalos(c2, t) { pastoCavalos(c2, M.k, op.L, cav, t, 0, null); }
    function monta() {
      P = window.Pasto.assa(pastoOpcoes(M, A.length));
      cav = A.map(function (u, i) { return pastoCavalo(P, op.L.lugares[i], u, i); });
      op.fundo = A.length ? pastoFundoDe(M, P, op.L, A) : null;
      op.cavalos = A.length ? cavalos : null;
      /*@teste:inicio*/
      pastoAnota(cv, M, A, P, op.L, []);
      /*@teste:fim*/
      item.drawn = false;
      item.draw(0);
    }
    var item = {
      treino: true, drawn: false,
      troca: function () {
        var N = treinoMedidas(cv.parentElement), B = treinoNaCena();
        var ch = [N.W, N.H, N.k, pastoMural(), !!SP.moldsReady, reduced()].join('|') + '|' + JSON.stringify(B.map(mountByUid), semXp);
        if (ch === chave) return;
        chave = ch;
        if (!M || M.W !== N.W || M.H !== N.H || M.k !== N.k) {
          ctx = setupCanvasGrade(cv, N.W, N.H).ctx; op.k = N.k;
          cv.setAttribute('data-arte', N.W + 'x' + N.H + ' z' + N.k);
        }
        M = N; A = B;
        op.L = treinoLugares(M, A.length);
        monta();
      },
      refaz: function () { if (window.Pasto.assa(pastoOpcoes(M, A.length)) !== P) monta(); },   // as imagens do Cerrado chegaram
      draw: function (t) { if (!pastoPula(item, t, false)) pastoPinta(ctx, P, t, op, 'treino'); }
    };
    return item;
  }
  // ---- A cena da ficha do cavalo (plano 2026-12-21-ficha-cavalo-pasto-gaveta, Tarefa 2): o mesmo pasto do Estábulo, só com
  // o cavalo da ficha, sem plaquinha, sem botões de cavalo e sem marcas. A altura vem em degraus (fichaAlturas), que não
  // dependem do que está na página: o aquecimento (fichaPasso) assa a cena fechada (o menu) e a aberta (uma seção) antes.
  // As alturas em pixels de arte, com css px de CSS por pixel de arte. Abaixo de ESTB_COLUNA px (uma coluna): aberta, 150;
  // fechada, o maior degrau que cabe na 1ª tela com o cabeçalho (50 px), a barra de abas (62; de 900 px para cima ela é a
  // coluna da esquerda) e a placa com os ladrilhos, que medem 66 + 72 × css (138 a 320 px de largura, 174 a 360, 210 com o
  // pixel de 2), mais 38 de folga. Com as duas colunas, uma só: a janela sem o cabeçalho e as margens (80), nos limites do
  // Estábulo no PC. No modo DEV, a faixa (24) e o botão (58; de 900 px para cima, 56) saem da altura da janela
  var FICHA_ABERTA = 150, FICHA_DEGRAUS = [300, 250, 190];
  function fichaColuna() { return (window.innerWidth || 0) >= ESTB_COLUNA; }
  function fichaAlturas(larg, alt, css) {
    /*@dev:inicio*/
    if (DEV_MODE) alt -= larg >= 900 ? 80 : 82;
    /*@dev:fim*/
    if (larg >= ESTB_COLUNA) { var h = clamp(Math.floor((alt - 80) / css + 1e-6), PASTO_H_PC[0], PASTO_H_PC[1]); return { fechada: h, aberta: h }; }
    var cabe = FICHA_DEGRAUS.filter(function (d) { return d * css <= alt - 50 - (larg >= 900 ? 0 : 62) - (66 + 72 * css + 38) + 1e-6; });
    return { fechada: cabe.length ? cabe[0] : FICHA_DEGRAUS[FICHA_DEGRAUS.length - 1], aberta: FICHA_ABERTA };
  }
  // o cenário da ficha: o do Estábulo com um cavalo, sem a estaca (a ficha não tem a plaquinha do nome)
  function fichaOpcoes(M) { var o = pastoOpcoes(M, 1); o.semEstaca = true; return o; }
  // fichaUlt: as medidas da ficha para uma janela (tela) e o que o aquecimento já fez com elas (feito)
  var fichaUlt = null;
  function fichaTela() { return [window.innerWidth, window.innerHeight, dpr(), gradeS].join('|'); }
  // as medidas da cena no palco dado (a largura dele, como no Estábulo)
  function fichaMedidas(palco) {
    var r = dpr(), k = gradeS || Math.max(1, Math.round(1.5 * r)), css = k / r, H = fichaAlturas(window.innerWidth || 0, window.innerHeight || 0, css);
    return { W: pastoLargura(palco, css), g: window.Pasto.grade(k), k: k, fechada: H.fechada, aberta: H.aberta };
  }
  // com a ficha fora da tela, a largura sai de um palco vazio, escondido e sem altura, posto e tirado no mesmo passo
  function fichaMedidasFora() {
    var c = telaEl.querySelector('.app-conteudo');
    if (!c || !window.Pasto) return null;
    var d = document.createElement('div');
    d.style.cssText = 'height:0;overflow:hidden;visibility:hidden';
    d.innerHTML = fichaCascaHtml(' aria-hidden="true"', '', '', '');
    c.appendChild(d);
    try { return fichaMedidas(d.querySelector('.ficha-palco')); } finally { c.removeChild(d); }
  }
  // o cavalo que o aquecimento prepara: o da ficha aberta ou o ativo
  function fichaUid() { return ui.screen === 'montaria' && ui.montaria && mountByUid(ui.montaria.uid) ? ui.montaria.uid : state.activeId; }
  function fichaChave() { return [fichaTela(), pastoMural(), fichaUid(), !!SP.moldsReady].join('|'); }
  // o passo do aquecimento: assa as duas cenas da ficha e monta os quadros do pastar do cavalo dela, uma coisa por vez
  // (enquanto falta alguma, volta para a fila logo atrás). Espera as imagens do Cerrado, como o pastoPasso
  function fichaPasso() {
    if (!state || !window.Pasto) return true;
    if (pastoRegiaoFalta()) return false;
    if (!fichaUlt || fichaUlt.tela !== fichaTela()) {
      var F = fichaMedidasFora();
      if (!F) return true;
      fichaUlt = { tela: fichaTela(), M: F, feito: null };
    }
    var M = fichaUlt.M, uid = fichaUid(), n = window.Pasto.assadas(), L = null;
    [M.fechada, M.aberta].some(function (H) {
      window.Pasto.assa(fichaOpcoes({ W: M.W, H: H, g: M.g }));
      L = window.Pasto.lugares({ W: M.W, H: H, k: M.k, n: 1 });
      return window.Pasto.assadas() !== n;
    });
    if (window.Pasto.assadas() !== n || (uid && SP.moldsReady && !reduced() && pastoPoseFalta(M.k, L.lugares[0], uid))) {
      if (aqueceFila) aqueceFila.splice(1, 0, fichaPasso);
      return true;
    }
    fichaUlt.feito = fichaChave();
    return true;
  }
  // a janela, o mural, a ativa ou o cavalo da ficha mudou: o aquecimento (já pronto ou não) ganha o passo da ficha de volta
  function fichaConfere() {
    if (!fichaUlt || !state || !aqueceFila || aqueceFila.indexOf(fichaPasso) >= 0 || fichaUlt.feito === fichaChave()) return;
    aqueceFila.push(fichaPasso);
    if (aqueceFila.length === 1) aqueceAgenda(20);
  }
  // a casca da ficha: o palco da cena e o painel com o resto (embaixo ou, no PC, na coluna da direita). A mesma no
  // aquecimento (fichaMedidasFora), para a largura do palco ser a da tela
  function fichaCascaHtml(attrs, cls, cena, painel) {
    return '<section class="tela tela--larga ficha-tela' + cls + '"' + attrs + '><div class="ficha-palco">' + cena + '</div><div class="ficha-painel">' + painel + '</div></section>';
  }
  // o que vai no palco: a cena e, por cima, o voltar, as setas de trocar de cavalo, o botão de tocar no cavalo e, com uma seção
  // aberta na coluna única (a placa dá lugar à gaveta), o selo "Nome · Poder"
  function fichaCenaHtml(m) {
    return '<canvas class="ficha-cena" data-ficha-cena aria-hidden="true"></canvas>' +
      '<button type="button" class="ficha-voltar" data-acao="montaria-voltar">' + pixelSvg(SETA_ROWS) + '<span class="sr">‹ </span>' + esc(fichaVoltarRotulo()) + '</button>' +
      fichaSetaHtml(-1) + fichaSetaHtml(1) +
      '<button type="button" class="ficha-toque" data-acao="ficha-toque" aria-label="' + esc('Fazer ' + m.name + ' pastar') + '"></button>' +
      (ui.montaria.aba && !fichaColuna() ? '<span class="ficha-selo"><span class="ficha-selo-nome">' + esc(m.name) + '</span><span class="ficha-selo-ponto"> · </span><span>Poder <b>' + RS.powerRating(clone(m)) + '</b></span></span>' : '');
  }
  // o cavalo anterior (d = -1) ou o próximo (1) ao da ficha, na ordem do estábulo e dando a volta; null com um só
  function fichaVizinho(d) {
    var n = state.mounts.length, i = state.mounts.indexOf(mountByUid(ui.montaria.uid));
    return n > 1 ? state.mounts[(i + d + n) % n] : null;
  }
  function fichaSetaHtml(d) {
    var v = fichaVizinho(d);
    return v ? '<button type="button" class="ficha-seta ficha-seta--' + (d < 0 ? 'e' : 'd') + '" data-acao="ficha-cavalo" data-id="' + d + '" aria-label="' +
      esc((d < 0 ? 'Cavalo anterior: ' : 'Próximo cavalo: ') + v.name) + '">' + pixelSvg(SETA_ROWS) + '</button>' : '';
  }
  // Desenha a cena da ficha em cv. cv.__ficha: troca(m) (o cavalo ou a altura da cena mudou), refaz() (o cenário mudou), toque()
  // (o jogador tocou no cavalo), draw(t) e L (os lugares). O render() passa o canvas de uma tela da ficha para a seguinte: aqui
  // ele só troca o que mudou
  function drawFichaCena(cv) {
    var m = mountByUid(ui.montaria.uid), item = cv.__ficha;
    if (!item) item = cv.__ficha = fichaItem(cv);
    item.troca(m);
    vivo(item, cv);
    telaItems.push(item);
  }
  // o botão de tocar no cavalo, sobre a caixa dele (px de CSS a partir do canto do palco), com 44 × 44 no mínimo; escondido se
  // o cavalo não pode pastar ali (movimento reduzido, sem o lugar da cabeça baixa ou sem os moldes)
  function fichaPoeToque(cv, l, css) {
    var b = cv.parentElement.querySelector('.ficha-toque'), a = l.caixa, w = Math.max(44, a.w * css), h = Math.max(44, a.h * css), st = b.style;
    b.hidden = reduced() || !l.pasta || !SP.moldsReady;
    st.left = (cv.offsetLeft + (a.x + a.w / 2) * css - w / 2) + 'px'; st.top = (cv.offsetTop + (a.y + a.h / 2) * css - h / 2) + 'px';
    st.width = w + 'px'; st.height = h + 'px';
  }
  // o lugar do cavalo na cena M do palco dado. Com uma seção aberta na coluna única, se o cavalo chega à altura do selo "Nome ·
  // Poder", ele vai para a esquerda (o centro em 37% da largura: a cauda ao lado da seta), e a cabeça sai de baixo do selo
  function fichaLugares(M, palco) {
    var L = window.Pasto.lugares({ W: M.W, H: M.H, k: M.k, n: 1 }), l = L.lugares[0], s = palco.querySelector('.ficha-selo');
    if (s) s.classList.remove('ficha-selo--duas');   // a altura de uma linha
    if (!s || l.caixa.y * M.k / dpr() >= s.offsetTop + s.offsetHeight) return L;
    var d = Math.min(0, Math.max(Math.round(M.W * 0.37) - l.cx, Math.ceil(-l.caixa.x)));
    l.cx += d; l.caixa.x += d; l.cabeca.x += d;
    return L;
  }
  // o selo não entra na caixa do cavalo: ao lado dela, só o espaço até a borda (4 px de vão); o nome que não cabe numa linha
  // com o Poder fica em cima dele e, se ainda não couber, encurta
  function fichaPoeSelo(cv, l, css) {
    var s = cv.parentElement.querySelector('.ficha-selo');
    if (!s) return;
    s.classList.remove('ficha-selo--duas'); s.style.maxWidth = '';
    if (l.caixa.y * css >= s.offsetTop + s.offsetHeight) return;
    s.style.maxWidth = Math.floor(cv.parentElement.clientWidth - 6 - 4 - cv.offsetLeft - (l.caixa.x + l.caixa.w) * css) + 'px';
    var n = s.querySelector('.ficha-selo-nome');
    s.classList.toggle('ficha-selo--duas', n.scrollWidth > n.clientWidth);
  }
  function fichaItem(cv) {
    // tocado: o instante do último toque no cavalo, no relógio do draw(t); null sem toque
    var M = null, ctx = null, P = null, cav = null, uid = null, tocado = null, op = { k: 1, parado: false, L: null, fundo: null, marcas: [], entra: 0 };
    op.cavalos = function (c2, t) { pastoCavalos(c2, M.k, item.L, cav, t, 0, poseTocado(t)); };
    function poseTocado(t) { return tocado === null ? null : window.Pasto.poseToque(t - tocado); }
    // o tamanho da cena (a janela, a seção aberta ou fechada); no mesmo tamanho, o canvas e os lugares ficam
    function mede() {
      var F = fichaMedidas(cv.parentElement), H = ui.montaria.aba ? F.aberta : F.fechada;
      if (!fichaUlt || fichaUlt.tela !== fichaTela() || fichaUlt.M.W !== F.W) fichaUlt = { tela: fichaTela(), M: F, feito: null };
      if (M && M.W === F.W && M.H === H && M.k === F.k) return;
      M = { W: F.W, H: H, g: F.g, k: F.k };
      tocado = null;
      ctx = setupCanvasGrade(cv, M.W, M.H).ctx;
      op.k = M.k;
      item.L = op.L = fichaLugares(M, cv.parentElement);
      cv.setAttribute('data-arte', M.W + 'x' + M.H + ' z' + M.k);
    }
    function monta() {
      P = window.Pasto.assa(fichaOpcoes(M));
      cav = [pastoCavalo(P, item.L.lugares[0], uid, 0)];
      /*@teste:inicio*/
      pastoAnota(cv, M, [uid], P, item.L, []);
      /*@teste:fim*/
      item.drawn = false;
      item.draw(item.t || 0);
    }
    var item = {
      ficha: true, drawn: false, L: null,
      troca: function (m) { if (m.uid !== uid) tocado = null; uid = m.uid; mede(); fichaPoeToque(cv, item.L.lugares[0], M.k / dpr()); fichaPoeSelo(cv, item.L.lugares[0], M.k / dpr()); monta(); },
      // o cavalo pasta por 4 s. Nada acontece se ele não pode pastar, se os quadros ainda não estão prontos (o aquecimento os
      // monta) ou se já está pastando, pelo toque ou pela agenda
      toque: function () {
        var l = item.L.lugares[0], t = relogioQuadro(window.performance.now());
        // sem os quadros prontos (frações de segundo, enquanto o aquecimento os monta) o toque é recusado em silêncio
        if (reduced() || !l.pasta || !SP.moldsReady || pastoPoseSem(cav[0])) return;
        if (poseTocado(t) || window.Pasto.pose(0, l.plano, t, l.pasta)) return;
        tocado = t;
      },
      refaz: function () { if (mountByUid(uid) && window.Pasto.assa(fichaOpcoes(M)) !== P) monta(); },
      draw: function (t) { if (!pastoPula(item, t, false)) pastoPinta(ctx, P, t, op, 'ficha'); }
    };
    return item;
  }
  // O palco dos dois mapas (a ilha e a trilha): o canvas no meio, só imagem (aria-hidden, com a descrição ao lado), a beira
  // atrás (mapaBeira) e, por cima, um botão de verdade em cada ginásio ou parada
  function mapaPalcoHtml(canvas, txt, alvos) {
    return '<div class="mapa-palco"><p class="sr">' + esc(txt) + '</p><canvas class="mapa-beira" aria-hidden="true"></canvas>' + canvas + alvos + '</div>';
  }
  // o botão sobre a caixa `alvo` (Mapa.alvoGinasio, Mapa.alvoParada): o CSS o põe a partir do meio do palco, em pixels de
  // arte, então ele já está no lugar antes de a imagem chegar e continua nele quando a janela muda
  function mapaAlvoHtml(alvo, cls, attrs, rotulo) {
    return '<button type="button" class="mapa-alvo ' + cls + '" style="--x:' + (alvo.x + alvo.w / 2 - TELA_W / 2) + ';--y:' + (alvo.y + alvo.h / 2) + ';--w:' + alvo.w + ';--h:' + alvo.h + '" ' +
      attrs + ' aria-label="' + esc(rotulo) + '"></button>';
  }
  // A beira: o palco maior que a arte (dos lados, no celular de densidade 3, no tablet e no PC; embaixo, numa tela alta) mostra
  // ali a borda da imagem espelhada e um degrau mais escura. Desenhada uma vez por tamanho e imagem, nunca por quadro.
  // ceu: as linhas do alto (o céu da ilha) seguem na cor da arte, senão o céu claro vira um retângulo no meio do palco
  function mapaBeira(palco, img, ceu) {
    var cv = palco && palco.querySelector('.mapa-beira');
    if (!cv || !img || !MP) return;
    var kG = (gradeS || Math.max(1, Math.round(1.5 * dpr()))) / dpr(), W = Math.max(TELA_W, Math.ceil(larguraMiolo(palco) / kG - 1e-3)), H = Math.max(MAPA_H, Math.ceil(palco.clientHeight / kG - 1e-3));
    if (W === TELA_W && H === MAPA_H) { cv.hidden = true; return; }
    W += W % 2;
    var ch = W + 'x' + H + '|' + img.src.length;
    if (cv.__beira === ch) return;
    cv.__beira = ch; cv.hidden = false;
    var ctx = setupCanvasArte(cv, W, H).ctx, p = (W - TELA_W) / 2;
    mapaCentra(cv);
    ctx.drawImage(img, p, 0);
    var fonte = new Uint32Array(ctx.getImageData(p, 0, TELA_W, MAPA_H).data.buffer), im = ctx.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    // o espelho: 0..n-1 e, fora, de volta para dentro (e de novo, se o palco passar de três vezes a arte)
    var espelha = function (v, n) { var m = ((v % (2 * n)) + 2 * n) % (2 * n); return m < n ? m : 2 * n - 1 - m; };
    for (var x = 0; x < W; x++) {
      var fx = espelha(x - p, TELA_W), ladoX = x < p || x >= p + TELA_W;
      for (var y = 0; y < H; y++) {
        var c = fonte[espelha(y, MAPA_H) * TELA_W + fx];
        d[y * W + x] = (ladoX && y >= (ceu || 0)) || y >= MAPA_H ? MP.escurecer(c) : c;
      }
    }
    ctx.putImageData(im, 0, 0);
  }
  // o canvas no meio do palco, num pixel inteiro do aparelho (meio pixel borraria a arte); a beira usa a mesma conta
  function mapaCentra(cv) {
    var r = dpr();
    cv.style.left = Math.floor((larguraMiolo(cv.parentElement) * r - parseFloat(cv.style.width) * r) / 2 + 1e-6) / r + 'px';
  }
  function trilhaMapaHtml(id) {
    if (!temTela('mapas', id) || !MP) return '';
    var g = GD.GYMS[id], sel = ginSel(), pc = colunaFixa();
    return mapaPalcoHtml('<canvas class="trilha-mapa" data-mapa="' + esc(id) + '" aria-hidden="true"></canvas>', 'Mapa da trilha, de baixo para cima. ' + g.etapas.map(function (e, i) { return ginEtapaRotulo(e, i) + ' ' + ginParadaRotulo(id, i); }).join('; ') + '.',
      g.etapas.map(function (e, i) {
        return mapaAlvoHtml(MP.alvoParada(i), 'mapa-alvo--parada' + (i === sel ? ' mapa-alvo--vez' : ''), 'data-acao="ginasio-parada" data-id="' + i + '" data-estado="' + ginEtapaEstado(id, i) + '"' + (pc ? ' tabindex="-1" aria-hidden="true"' : ' aria-pressed="' + (i === sel) + '"'), ginParadaRotulo(id, i));
      }).join(''));
  }
  // ---- O mapa-múndi da aba Expedição (spec 2026-11-24-mapa-ginasios §3.1): a ilha com os três ginásios, viva (água, lava,
  // nuvens, fumaça, névoa sobre o que não foi conquistado). Só desenho (prototype/src/mapa.js); o progresso vem do save e o
  // toque num ginásio é um botão sobre ele (mapaAlvoHtml).
  var mapaArte = { imgs: {}, mundo: null, falhou: false };
  function mapaImg(chave, src) {
    var im = mapaArte.imgs[chave];
    if (!im && typeof Image === 'function') {
      im = mapaArte.imgs[chave] = new Image();
      im.onload = function () { if (imgEsperada(im)) telaItems.forEach(function (it) { it.drawn = false; it.draw(it.t || 0); }); };
      im.src = src;
    }
    return imgSeChegou(im);
  }
  function temMapaMundo() { var m = window.__MAPA_MUNDO; return !!(MP && m && typeof m.terreno === 'string' && m.ginasios); }
  // o mundo é montado uma vez (≈ 0,1 s), quando a ilha, os ginásios e os corpos dos líderes já chegaram; null até lá
  function mapaMundo() {
    if (mapaArte.mundo || mapaArte.falhou || !temMapaMundo()) return mapaArte.mundo;
    var m = window.__MAPA_MUNDO, arte = { terreno: mapaImg('terreno', m.terreno), ginasios: {}, lideres: {} }, falta = !arte.terreno;
    MP.ORDEM.forEach(function (el) {
      arte.ginasios[el] = mapaImg('g-' + el, m.ginasios[el]); if (!arte.ginasios[el]) falta = true;
      var g = GD.GYMS[el], lider = g && g.etapas[g.etapas.length - 1];
      if (lider && window.__TREINADORES && hasOwn(window.__TREINADORES, ginTreinadorId(lider.nome))) { arte.lideres[el] = treinadorImg(ginTreinadorId(lider.nome)); if (!arte.lideres[el]) falta = true; }
    });
    if (falta) return null;
    try { mapaArte.mundo = MP.mundo(arte, { sprites: SP }); } catch (e) { mapaArte.falhou = true; console.warn('mapa-múndi: ' + (e && e.message)); }
    return mapaArte.mundo;
  }
  // o progresso que o mapa mostra (o mesmo dos cartões)
  function mapaProgresso() {
    var out = {};
    GD.GYM_ORDER.forEach(function (id) {
      out[GD.GYMS[id].element] = { vencidas: ginProgresso(id), insignia: ginTemInsignia(id), revanche: ginRevancheHoje(id) ? 'livre' : ginRevancheFeita(id) ? 'feita' : null,
        fechado: !ginAberto(id) };
    });
    return out;
  }
  function ginRotulo(id) { return GD.GYMS[id].name + ': ' + (ginAberto(id) ? ginProgressoTxt(id) : 'fechado') + (ginRevancheHoje(id) ? ', revanche hoje' : ''); }
  function mapaMundoTxt() { return 'Mapa da ilha dos ginásios. ' + GD.GYM_ORDER.map(ginRotulo).join('; ') + '.'; }
  // ---- A viagem entre o mapa e a trilha (spec §3.2, plano A4): zoom e íris ao entrar num ginásio, o inverso ao voltar.
  // As trocas de tela vão por relógio (não dependem de o canvas estar sendo desenhado); os canvas só mostram o passo da
  // hora (Mapa.passoViagem). Com movimento reduzido, ou com o mapa fora da tela, a troca é direta, como antes.
  var viagem = null;   // { tipo: 'entra' | 'sai', id, el, t0 }
  function relogio() { return (window.performance ? performance.now() : 0) / 1000; }
  function naTela(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < (window.innerHeight || 0) && r.height > 0; }
  function comecaViagem(tipo, id, tela, troca, fim) {
    var v = viagem = { tipo: tipo, id: id, el: GD.GYMS[id].element, t0: relogio() };
    acordaLaco();
    setTimeout(function () {
      if (viagem !== v) return;
      if (ui.screen !== tela) { viagem = null; return; }   // o jogador foi para outra aba no meio: a viagem para
      v.trocou = true; troca(); acordaLaco();
    }, MP.VIAGEM[tipo].troca * 1000);
    setTimeout(function () { if (viagem !== v) return; viagem = null; if (fim) fim(); }, MP.VIAGEM[tipo].fim * 1000 + 30);
  }
  // um toque novo durante a viagem: antes da troca de tela é ignorado (true); depois dela, a viagem acaba ali (sem esperar a
  // íris) e o toque segue normalmente (false)
  function viagemSegura() {
    if (!viagem) return false;
    if (viagem.trocou) { viagem = null; return false; }
    return true;
  }
  function passoDaViagem(lado) {
    if (!viagem) return null;
    var V = MP.passoViagem(viagem.tipo, relogio() - viagem.t0);
    return V.lado === lado ? V : null;
  }
  function mapaMundoHtml() {
    if (!temMapaMundo()) return '';
    var vez = expVez(), pc = colunaFixa();   // no PC quem o teclado e o leitor de tela usam é a lista ao lado
    return mapaPalcoHtml(EXP_H1 + '<canvas class="mapa-mundo" data-mapa-mundo="1" aria-hidden="true"></canvas>', mapaMundoTxt(), GD.GYM_ORDER.map(function (id) {
      return mapaAlvoHtml(MP.alvoGinasio(GD.GYMS[id].element), 'mapa-alvo--ginasio' + (id === vez ? ' mapa-alvo--vez' : ''), 'data-acao="ginasio-abrir" data-id="' + esc(id) + '"' + (pc ? ' tabindex="-1" aria-hidden="true"' : ''), ginRotulo(id));
    }).join(''));
  }
  // o canvas de um mapa que passou para a tela redesenhada, do mesmo tamanho: continua no instante em que estava, só com o
  // estado lido de novo
  function mapaContinua(cv, L, dono) {
    var it = cv.__mapa;
    if (!it || it.W !== L.W || it.grade !== gradeS || it.dono !== dono) return false;
    mapaCentra(cv); it.drawn = false; it.draw(it.t || 0);
    telaItems.push(it); vivo(it, cv);
    return true;
  }
  function drawMapaMundo(cv) {
    var L = larguraTela(cv);
    if (mapaContinua(cv, L, null)) return;
    var s = setupCanvasArte(cv, L.W, MAPA_H), k = s.k, ctx = s.ctx, ox = L.ox, tAnt = 0;
    mapaCentra(cv);
    cv.setAttribute('data-arte', L.W + 'x' + MAPA_H);
    var item = cv.__mapa = {
      W: L.W, grade: gradeS, dono: null,
      drawn: false,
      draw: function (t) {
        var m = mapaMundo(), prog = null;
        item.t = t;
        if (!m) return;
        if (!item.drawn) { prog = mapaProgresso(); m.estado(prog); mapaBeira(cv.parentElement, mapaArte.imgs.terreno, MP.CEU); }
        // com ?quadro= (capturas) o t fica parado no instante pedido, mas o que anda por dt (a pista que se pinta, o trote,
        // a viagem) anda no relógio
        var tr0 = QUADRO_FIXO != null ? performance.now() / 1000 : t;
        var r = reduced(), dt = tAnt ? Math.max(0, tr0 - tAnt) : 0;
        tAnt = tr0;
        if (item.drawn && r) return;
        item.drawn = true;
        var t0 = window.performance ? performance.now() : 0, fonte = m.c;
        if (t === 0 && !r) {
          // o quadro do instante 0 deste progresso: o guardado, se houver (ver copiaTela); fora da medição de custo
          var ch0 = JSON.stringify(prog || mapaProgresso()), p0 = mapaArte.pose0;
          if (!p0 || p0.chave !== ch0) { m.quadro(0, 0, false); p0 = mapaArte.pose0 = { chave: ch0, c: copiaTela(m.c, p0 && p0.c) }; }
          fonte = p0.c; t0 = 0;
        } else m.quadro(t, dt, r);
        var t1 = t0 ? performance.now() : 0, V = passoDaViagem('mundo');
        if (V) { var pg = MP.POS[viagem.el], f = [pg[0], pg[1] - 8]; MP.desenhaViagem(ctx, k, ox, L.W, fonte, f, V.z, V.r, f, viagem.el); }
        else ctx.drawImage(fonte, -ox * k, 0, TELA_W * k, MAPA_H * k);
        cv.setAttribute('data-viagem', V ? viagem.tipo : '');
        cv.parentElement.classList.toggle('mapa-palco--viaja', !!V && V.r != null);   // a íris escurece também a beira
        cv.parentElement.classList.toggle('mapa-palco--indo', !!V);   // o anel da vez não acompanha o zoom: some até chegar
        // o custo (média móvel, para o ui-test): o desenho do quadro (data-ms) e a cópia ampliada para a tela (data-ms-copia)
        if (t0) {
          var t2 = performance.now(), ms = t1 - t0, mc = t2 - t1;
          item.ms = item.n ? item.ms * 0.9 + ms * 0.1 : ms; item.mc = item.n ? item.mc * 0.9 + mc * 0.1 : mc; item.n = (item.n || 0) + 1;
          if (item.n > 3) { cv.setAttribute('data-ms', item.ms.toFixed(3)); cv.setAttribute('data-ms-copia', item.mc.toFixed(3)); }
          if (!r) ambConta('expedicao', t0);
        }
      }
    };
    item.draw(0);
    telaItems.push(item);
    vivo(item, cv);
  }
  // ---- A trilha de um ginásio (spec 2026-11-24-mapa-ginasios §3.3): o mapa de hoje, a pista de terra que se pinta até a
  // etapa da vez, as bases de pedra com os oponentes e o estado de cada um, e o cavalo ativo ao lado da próxima parada.
  // Depois de vencer, ao voltar para a trilha, a pista se pinta do ponto que a tela mostrou até o novo e o cavalo trota
  // (a memória é da sessão: recarregar mostra a trilha pronta). O fundo animado é da frente 1 (window.Ambiente), quando
  // existir; sem ele, a imagem parada.
  mapaArte.trilhas = {};
  function trilhaObj(id) {
    var g = GD.GYMS[id], tr = mapaArte.trilhas[id];
    if (tr) return tr;
    if (!MP || !g) return null;
    var mapa = telaImg('mapas', id), corpos = [], falta = !mapa;
    g.etapas.forEach(function (e) {
      var tid = ginTreinadorId(e.nome), tem = window.__TREINADORES && hasOwn(window.__TREINADORES, tid);
      var im = tem ? treinadorImg(tid) : null; if (tem && !im) falta = true; corpos.push(im);
    });
    var ic = function (nome) { var src = iconeSrc(nome); if (!src) return null; var im = mapaImg('ic-' + nome, src); if (!im) falta = true; return im; };
    var estrela = ic('ui-estrela'), insignia = ic('ins-' + g.element);
    if (falta) return null;
    var amb = null;
    try { amb = window.Ambiente && typeof window.Ambiente.cena === 'function' ? window.Ambiente.cena('mapa:' + g.element, { imagem: mapa, caminho: MP.mascaraCaminho() }) : null; } catch (e) { amb = null; }
    var op = { el: g.element, sprites: SP, cavalo: null, ambiente: amb };
    tr = MP.trilha({ mapa: mapa, corpos: corpos, estrela: estrela, insignia: insignia }, op);
    if (tr) { tr.op = op; tr.p = null; mapaArte.trilhas[id] = tr; }
    return tr;
  }
  // o que decide o quadro parado de uma trilha: o estado das 5 etapas, a parada do cavalo e o visual dele
  function trilhaChave(id, tr) {
    return JSON.stringify([GD.GYMS[id].etapas.map(function (e, i) { return ginEtapaEstado(id, i); }), tr.p, tr.op.cavalo]);
  }
  function drawMapaTrilha(cv) {
    var id = cv.getAttribute('data-mapa'), g = GD.GYMS[id];
    if (!g) return;
    var L = larguraTela(cv), h = playerHorse();
    if (mapaContinua(cv, L, h)) return;
    var s = setupCanvasArte(cv, L.W, MAPA_H), k = s.k, ctx = s.ctx, ox = L.ox, tAnt = 0;
    mapaCentra(cv);
    cv.setAttribute('data-arte', L.W + 'x' + MAPA_H);
    var vis = h ? opcoesVisuais(h, joqueiDoJogador()) : null;
    var item = cv.__mapa = {
      W: L.W, grade: gradeS, dono: h,
      drawn: false,
      draw: function (t) {
        var tr = trilhaObj(id);
        item.t = t;
        if (!tr) return;
        // com ?quadro= (capturas) o t fica parado no instante pedido, mas o que anda por dt (a pista que se pinta, o trote,
        // a viagem) anda no relógio
        var tr0 = QUADRO_FIXO != null ? performance.now() / 1000 : t;
        var r = reduced(), dt = tAnt ? Math.max(0, tr0 - tAnt) : 0;
        tAnt = tr0;
        if (!item.drawn) {   // o estado do save (uma vez por tela): as etapas, o cavalo e, se a etapa da vez andou, a pintura
          var p = Math.min(ginProgresso(id), ginEtapasTotal(id) - 1);
          tr.estados(g.etapas.map(function (e, i) { return ginEtapaEstado(id, i); }));
          if (tr.p !== p) { tr.posiciona(p, { de: tr.p != null && tr.p < p ? tr.p : null, reduzido: r }); tr.p = p; }
          mapaBeira(cv.parentElement, telaImg('mapas', id));
          tr.op.cavalo = h ? comVisuais({ palette: h.palette, element: h.element, jockey: true, silks: PLAYER_SILKS }, vis) : null;
        }
        if (item.drawn && r) return;
        var primeiro = !item.drawn;
        item.drawn = true;
        item.rapido = !r && tr.anda();   // a pista se pintando e o trote: desenho a cada quadro
        var t0 = window.performance ? performance.now() : 0, fonte = tr.c;
        if (t === 0 && !r && !item.rapido) {
          // o quadro do instante 0 desta trilha parada (as etapas, a parada e o cavalo de agora): o guardado, se houver
          // (ver copiaTela); fora da medição de custo
          var ch0 = primeiro || !item.ch0 ? (item.ch0 = trilhaChave(id, tr)) : item.ch0, p0 = tr.pose0;
          if (!p0 || p0.chave !== ch0 || p0.x0 > ox || p0.x1 < ox + L.W) {
            tr.quadro(0, 0, false, { x0: ox, x1: ox + L.W, y0: 0, y1: MAPA_H });
            p0 = tr.pose0 = { chave: ch0, x0: ox, x1: ox + L.W, c: copiaTela(tr.c, p0 && p0.c) };
          }
          fonte = p0.c; t0 = 0;
        } else {
          // (com ?quadro=, enquanto a pista se pinta e o cavalo trota, o relógio: a espera da pintura é marcada em t)
          tr.quadro(QUADRO_FIXO != null && item.rapido ? tr0 : t, dt, r, { x0: ox, x1: ox + L.W, y0: 0, y1: MAPA_H });
        }
        var t1 = t0 ? performance.now() : 0, V = passoDaViagem('trilha');
        if (V) { var hp = tr.posCavalo(); MP.desenhaViagem(ctx, k, ox, L.W, fonte, [128, 192], 1, V.r, [hp[0], hp[1] - 20], viagem.el); }
        else ctx.drawImage(fonte, -ox * k, 0, TELA_W * k, MAPA_H * k);
        cv.setAttribute('data-viagem', V ? viagem.tipo : '');
        cv.parentElement.classList.toggle('mapa-palco--viaja', !!V && V.r != null);   // a íris escurece também a beira
        cv.parentElement.classList.toggle('mapa-palco--indo', !!V);   // o anel da vez não acompanha o zoom: some até chegar
        if (t0) {
          var ms = t1 - t0; item.ms = item.n ? item.ms * 0.9 + ms * 0.1 : ms; item.n = (item.n || 0) + 1;
          if (item.n > 3) cv.setAttribute('data-ms', item.ms.toFixed(3));
        }
        cv.setAttribute('data-anda', item.rapido ? '1' : '0');
      }
    };
    item.draw(0);
    telaItems.push(item);
    vivo(item, cv);
  }
  var cenaQueue = [];   // as cenas da tela atual (como o portraitQueue): { gymId, dono, a, b }
  var cenaItems = [];   // os desenhos dessas cenas (para redesenhar só o canvas quando a arte do oponente chega)
  var treinadorImgs = {};
  // o id da arte do oponente: o nome do catálogo sem acento, em minúsculas e com hífen ("Capitã Labareda" → capita-labareda)
  function ginTreinadorId(nome) {
    var s = String(nome);
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  // a imagem do oponente, carregada uma vez; ao chegar, só as cenas na tela são desenhadas de novo (redesenhar a tela
  // inteira tiraria o foco do título). null enquanto não chega (ou sem arte para ele)
  function treinadorImg(id) {
    var m = window.__TREINADORES;
    if (!m || !hasOwn(m, id) || !m[id] || typeof m[id].corpo !== 'string') return null;
    var im = treinadorImgs[id];
    if (!im) {
      im = treinadorImgs[id] = new Image();
      // ao chegar, as cenas do desafio e os mapas da trilha na tela são desenhados de novo
      im.onload = function () { if (imgEsperada(im)) { cenaItems.concat(telaItems).forEach(function (it) { it.drawn = false; it.draw(it.t || 0); }); ranchoChegou(); } };
      im.src = m[id].corpo;
    }
    return imgSeChegou(im);
  }
  // o busto (64×64) do oponente para os cartões da trilha: <img> 1:1 na grade, decorativo; '' sem a arte
  function treinadorBustoHtml(nome) {
    var m = window.__TREINADORES, id = ginTreinadorId(nome);
    if (!m || !hasOwn(m, id) || !m[id] || typeof m[id].busto !== 'string') return '';
    return '<img class="etapa-busto" src="' + esc(m[id].busto) + '" alt="" width="64" height="64">';
  }
  // a cena do duelo k (o canvas é desenhado no hydrate: drawGinCena), com a chapa "Nº duelo" por cima
  // titulo: no resultado, a cena do último duelo já sem quem perdeu
  function ginCenaHtml(R, k, titulo) {
    var d = R.duelos[k], dono = GD.GYMS[R.gymId].etapas[R.etapa].nome, a = d.cfg.racers[0].horse, b = d.cfg.racers[1].horse, an = R.cavalos[d.a].nome, bn = ginRivalTxt(d.b);
    var n = cenaQueue.length;
    cenaQueue.push({ gymId: R.gymId, dono: dono, a: a, b: b, an: an, bn: bn, folA: d.folegoA, folB: d.folegoB, sai: !titulo ? null : d.vencedor === 'jogador' ? 'b' : 'a' });
    return '<div class="gin-arena"><canvas class="gin-arena-cena" data-cena="' + n + '" role="img" aria-label="' + esc(!titulo ? dono + ' e o ' + bn + ' contra você e ' + an : R.venceu ? an + ' na pista, depois de vencer ' + dono : dono + ' e o ' + bn + ' na pista') + '"></canvas>' +
      '<h1 class="gin-chapa' + (titulo && !R.venceu ? ' gin-chapa--perda' : '') + '" id="' + (titulo ? 't-resumo' : 't-desafio') + '" tabindex="-1" data-foco>' + (titulo ? esc(titulo) : (k + 1) + 'º duelo') + '</h1></div>';
  }
  // um lado do duelo k: quem é, o nível, o fôlego com que larga (com a faixa da vitória que o cansou) e, no seu, a vantagem
  function ginLadoHtml(R, k, meu) {
    var d = R.duelos[k], ant = R.duelos[k - 1], h = d.cfg.racers[meu ? 0 : 1].horse, f = Math.round((meu ? d.folegoA : d.folegoB) * 100);
    var vt = d.vantagem === 1 ? 'mais">▲ Vantagem' : d.vantagem === -1 ? 'menos">▼ Desvantagem' : 'neutro">Neutro';
    return '<div class="gin-lado gin-lado--' + (meu ? 'voce' : 'rival') + '"><span class="gin-lado-quem">' + (meu ? 'Você' : 'Rival') + '</span>' +
      '<b>' + esc(meu ? R.cavalos[d.a].nome : ginRivalTxt(d.b)) + '</b><span>' + esc('Nível ' + h.level) + '</span>' +
      '<span>' + esc('Fôlego ' + f + '%') + '</span><span class="gin-folego' + (f <= 50 ? ' gin-folego--pouco' : '') + '" aria-hidden="true"><i style="width:' + f + '%"></i></span>' +
      (f < 100 && ant ? '<small>' + esc('Vitória ' + ant.faixa.name.toLowerCase()) + '</small>' : '') +
      '<span class="gin-lado-selos">' + elementHtml(h.element) + (meu ? '<span class="gin-vant gin-vant--' + vt + '</span>' : '') + '</span></div>';
  }
  // A cena do preparo e do duelo (spec 2026-11-24-mapa-ginasios §3.4, plano B4): a arena 0 do ginásio, o oponente de frente ao
  // fundo com o treinador ao lado e o nosso cavalo de costas na frente (sem time, ele falta), todos pisando no chão (Mapa.cena).
  // Os nomes e o fôlego ficam no HTML da tela. Só mostra o catálogo e o time (no preparo) ou o duelo gravado (já pago).
  var cenasArte = {};
  function cenaObj(gymId) {
    if (cenasArte[gymId]) return cenasArte[gymId];
    if (!MP || !MP.cena) return null;
    var arena = arenaImg(gymId); if (!arena) return null;
    var c = MP.cena({ arena: arena }, { el: GD.GYMS[gymId].element, sprites: SP });
    if (c) cenasArte[gymId] = c;
    return c;
  }
  // os cavalos da cena como a tela os veste: e = { a (o nosso, ou null), b (o do rival), an, bn, sai ('a' ou 'b': quem saiu) }
  function cenaElenco(e) {
    return {
      oponente: e.sai === 'b' ? null : comVisuais({ palette: e.b.palette, element: e.b.element, jockey: true, silks: '#e83b3b', chave: 'b|' + (e.b.id || e.bn) }, opcoesVisuais(e.b, null)),
      nosso: !e.a || e.sai === 'a' ? null : comVisuais({ palette: e.a.palette, element: e.a.element, jockey: true, silks: PLAYER_SILKS, chave: 'a|' + (e.a.uid || e.a.id || e.an) }, opcoesVisuais(e.a, joqueiDoJogador()))
    };
  }
  function drawGinCena(cv) {
    var e = cenaQueue[Number(cv.getAttribute('data-cena'))];
    if (!e) return;
    var r = dpr(), kG = gradeS || Math.max(1, Math.round(1.5 * r)), palcoW = cv.parentElement ? cv.parentElement.clientWidth : 0;
    // a cena cobre o palco inteiro (o CSS dá a altura): a menor escala inteira em que os 256 × 160 pixels de arte chegam às
    // bordas; o que passa é cortado por igual dos lados e, na altura, preso na cabeça do rival (ARENA_TOPO)
    var palcoH = cv.parentElement ? cv.parentElement.clientHeight : 0;
    while (kG < 24 && (CENA_W * kG < palcoW * r || CENA_H * kG < palcoH * r)) kG++;
    var W = palcoW ? Math.min(CENA_W, Math.ceil(palcoW * r / kG)) : CENA_W, H = palcoH ? Math.min(CENA_H, Math.ceil(palcoH * r / kG)) : CENA_H;
    var ox = Math.floor((CENA_W - W) / 2), oy = Math.min(CENA_H - H, ARENA_TOPO);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }   // o canvas reaproveitado não é apagado à toa
    cv.style.width = (W * kG / r) + 'px'; cv.style.height = (H * kG / r) + 'px';
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    cv.setAttribute('data-arte', W + 'x' + H);
    cv.setAttribute('data-folego', e.folA + ',' + e.folB);   // o fôlego das placas (o do duelo gravado), para o ui-test
    var elenco = cenaElenco(e);
    var item = {
      drawn: false,
      draw: function (t) {
        if (item.drawn && reduced()) return;
        item.t = t;
        var c = cenaObj(e.gymId);
        var lider = treinadorImg(ginTreinadorId(e.dono));
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (!c) { ctx.fillStyle = C.painel; ctx.fillRect(0, 0, cv.width, cv.height); return; }
        item.drawn = true;
        var t0 = window.performance ? performance.now() : 0;
        var arte = c.quadro(reduced() ? 0 : t, reduced(), { oponente: elenco.oponente, nosso: elenco.nosso, lider: lider }, { x0: ox, x1: ox + W, y1: oy + H });
        if (t0) {   // o custo do desenho (média móvel, para o ui-test); os 3 primeiros quadros montam os cavalos
          var ms = performance.now() - t0; item.n = (item.n || 0) + 1;
          if (item.n > 3) { item.ms = item.ms ? item.ms * 0.9 + ms * 0.1 : ms; cv.setAttribute('data-ms', item.ms.toFixed(3)); }
        }
        ctx.drawImage(arte, -ox, -oy);
        var cx = lider ? c.caixaLider(lider) : null;
        if (cx) cv.setAttribute('data-treinador', [cx[0] - ox, cx[1] - oy, cx[2], cx[3]].join(','));
        var cn = c.caixaNosso();
        if (cn) cv.setAttribute('data-nosso', [cn[0] - ox, cn[1] - oy, cn[2], cn[3]].join(',')); else cv.removeAttribute('data-nosso');
      }
    };
    item.draw(0);
    vivo(item, cv);
    cenaItems.push(item);
  }
  // ---- Aquecimento das telas (fluidez, 2026-11-25). O que cada tela monta uma vez só — as imagens embutidas, a cena
  // animada de cada aba, o pasto do Estábulo, do Haras e do Rancho, o mapa-múndi, as trilhas e as arenas da cena de
  // desafio — custava de 0,1 a 0,5 s no 1º toque que abria a tela (celular simples). Agora é montado adiantado, um
  // passo por vez, em tempo ocioso depois da carga (requestIdleCallback; sem ele, um temporizador). Só nos menus: nunca na
  // corrida, na sala, nos duelos, no meio da viagem ou com a aba escondida. Quem abrir uma tela antes de o passo dela
  // rodar monta na hora, como antes. Só desenho: nada lê nem grava o save, nada sorteia.
  var aqueceFila = null, aqueceTent = 0;
  function aquecePassos() {
    var passos = [];
    // 1. as imagens (decodificam fora da linha principal; os passos seguintes esperam por elas)
    passos.push(function () {
      ['correr', 'loja'].forEach(function (a) { if (temTela('cenas', a)) telaImg('cenas', a); });
      GD.GYM_ORDER.forEach(function (id) {
        if (temTela('mapas', id)) telaImg('mapas', id);
        arenaImg(id);
        GD.GYMS[id].etapas.forEach(function (e) { treinadorImg(ginTreinadorId(e.nome)); });
      });
      var m = window.__MAPA_MUNDO;
      if (temMapaMundo()) { mapaImg('terreno', m.terreno); MP.ORDEM.forEach(function (el) { mapaImg('g-' + el, m.ginasios[el]); }); }
      return true;
    });
    // 2. a cena animada de cada aba (sem movimento reduzido: aí a imagem fica parada e o motor não é usado)
    Object.keys(AMB_ABA).forEach(function (aba) {
      passos.push(function () {
        if (reduced() || !temTela('cenas', aba)) return true;
        var img = telaImg('cenas', aba);
        if (!img) return false;
        // a cena montada e um quadro dela no buffer (o 1º quadro de cada cena custa de 3 a 5 vezes um quadro normal);
        // fora da medição de custo (ambMs)
        var c = ambienteDe(AMB_ABA[aba], img);
        if (c) ambientePose0(c);
        return true;
      });
    });
    // 2b. o pasto do Estábulo (pasto.js) no tamanho da última cena, com as imagens do Cerrado, os lugares e os cavalos do
    // fundo: assar leva centenas de ms (celular simples) e não pode cair dentro da troca para o Estábulo
    passos.push(pastoPasso);
    passos.push(harasPasso);
    passos.push(treinoPasso);
    passos.push(fichaPasso);   // as duas alturas da cena da ficha e o pastar do cavalo dela
    passos.push(ranchoPasso);
    // 2c. os quadros do pastar dos cavalos da frente e do meio (um por passo)
    passos.push(pastoPoses);
    // 2d. as fichas da barra do pasto (uma por passo)
    passos.push(pastoFichas);
    // 3. o mapa-múndi, com um quadro (o progresso é posto de novo no 1º desenho da tela)
    passos.push(function () {
      if (!temMapaMundo() || mapaArte.falhou) return true;
      var m = mapaMundo();
      if (!m) return false;
      var prog = mapaProgresso();
      m.estado(prog); m.quadro(0, 0, reduced());
      if (!reduced()) mapaArte.pose0 = { chave: JSON.stringify(prog), c: copiaTela(m.c, mapaArte.pose0 && mapaArte.pose0.c) };
      return true;
    });
    // 4. as trilhas, com um quadro. tr.p volta a null: o 1º desenho da tela posiciona de novo pelo save daquela hora, sem
    // a pintura da pista (que é só para quem já viu a trilha nesta sessão)
    GD.GYM_ORDER.forEach(function (id) {
      passos.push(function () {
        if (!MP || !temTela('mapas', id)) return true;
        var tr = trilhaObj(id), g = GD.GYMS[id];
        if (!tr) return false;
        if (tr.p != null) return true;   // a tela já abriu: nada a adiantar
        var h = playerHorse();
        tr.estados(g.etapas.map(function (e, i) { return ginEtapaEstado(id, i); }));
        tr.posiciona(Math.min(ginProgresso(id), ginEtapasTotal(id) - 1), { de: null, reduzido: reduced() });
        tr.op.cavalo = h ? comVisuais({ palette: h.palette, element: h.element, jockey: true, silks: PLAYER_SILKS }, opcoesVisuais(h, joqueiDoJogador())) : null;
        tr.quadro(0, 0, reduced(), { x0: 0, x1: TELA_W, y0: 0, y1: MAPA_H });
        if (!reduced() && !tr.anda()) { tr.p = Math.min(ginProgresso(id), ginEtapasTotal(id) - 1); tr.pose0 = { chave: trilhaChave(id, tr), x0: 0, x1: TELA_W, c: copiaTela(tr.c) }; }
        tr.p = null;
        return true;
      });
    });
    // 5. as arenas da cena de desafio
    GD.GYM_ORDER.forEach(function (id) {
      passos.push(function () { return !MP || !MP.cena || !window.__ARENAS || !hasOwn(window.__ARENAS, id) || !!cenaObj(id); });
    });
    // 5a. a cena do próximo desafio, com o rival e o 1º do time sugerido: é a que o preparo abre (as poses dos cavalos são o caro)
    passos.push(function () {
      var p = MP && MP.cena ? GN.proximo(state.ginasios, hojeDia()) : null, c = p && window.__ARENAS && hasOwn(window.__ARENAS, p.gymId) ? cenaObj(p.gymId) : null;
      if (!c) return true;
      var et = GD.GYMS[p.gymId].etapas[p.etapa], b = GN.cavalo(et.cavalos[0]), a = mountByUid(ginTimeSugerido(p.gymId, p.etapa)[0]);
      var el = cenaElenco({ a: a || null, b: b, an: a ? a.name : '', bn: b.name });
      c.quadro(0, reduced(), { oponente: el.oponente, nosso: el.nosso, lider: treinadorImg(ginTreinadorId(et.nome)) }, { x0: 0, x1: CENA_W });
      return true;
    });
    // 5b. o desenho do piso rico dos 3 pisos (arte mais rica): não depende do clima nem da sala, então fica pronto para
    // qualquer corrida — as que não passam pela tela "Largar!" (ginásio, treino AFK, largada com o jogo em 2º plano)
    // também. 32 linhas do ladrilho por passo; a pintura do clima (uma troca de 5 cores) fica para a corrida.
    if (SP.passosPiso && window.__REGIOES) ['terra', 'grama', 'areia'].forEach(function (piso) {
      var fat = SP.passosPiso(piso, []);
      for (var q = 0; q < fat.length; q += 4) (function (q0) {
        passos.push(function () { for (var z = q0; z < q0 + 4 && z < fat.length; z++) fat[z](); return true; });
      }(q));
    });
    return passos;
  }
  function aqueceTelas() {
    if (aqueceFila) return;
    aqueceFila = aquecePassos();
    aqueceAgenda(400);
  }
  function aqueceAgenda(ms) {
    window.setTimeout(function () {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(aquecePasso, { timeout: 1500 });
      else aquecePasso();
    }, ms);
  }
  // dl: o prazo do requestIdleCallback. Na mesma folga roda quantos passos couberem (sobrando 8 ms): a espera por
  // folga, não o trabalho, é que alongava o aquecimento com o pasto cheio (G10 da revisão do pasto). Sem folga (timeout
  // ou sem requestIdleCallback), um passo só
  function aquecePasso(dl) {
    if (!aqueceFila || !aqueceFila.length) return;
    var tipo = kindOf(ui.screen);
    if (!state || saveBloqueado || viagem || (tipo !== 'aba' && tipo !== 'sub') || document.visibilityState === 'hidden') { aqueceAgenda(1000); return; }
    var ok = true;
    do {
      aquecendo = true;
      try { ok = aqueceFila[0]() !== false; } catch (e) { ok = true; } finally { aquecendo = false; }
      // um passo que espera imagem tenta de novo (até ~3 s); depois disso fica para quando a tela abrir
      if (ok || ++aqueceTent > 20) { aqueceFila.shift(); aqueceTent = 0; }
    } while (ok && aqueceFila.length && dl && !dl.didTimeout && dl.timeRemaining() > 8);
    if (aqueceFila.length) aqueceAgenda(ok ? 20 : 150);
  }
  // A tela do duelo k, a mesma do 1º ao último (go() só chega aqui com o desafio pago e o duelo k gravado): a cena, o recado, os
  // dois lados e a barra. Só o que já aconteceu e o duelo que vai largar: nada dos seguintes nem de quantos serão (Ruling 22)
  function renderDesafio() {
    var k = ui.gym.ver.k, R = ui.gym.res, ant = R.duelos[k - 1];
    return expTelaHtml('exp-duelo', 't-desafio', ginCenaHtml(R, k),
      '<p class="gin-recado' + (!ant ? '' : ant.vencedor === 'jogador' ? ' gin-recado--bom' : ' gin-recado--mau') + '">' + esc(ginRecadoTxt(R, k)) + '</p>' +
      '<div class="gin-versus">' + ginLadoHtml(R, k, true) + '<span aria-hidden="true">×</span>' + ginLadoHtml(R, k, false) + '</div>',
      '<div class="barra-acao haras-acao exp-acao"><button type="button" class="btn btn--grande estb-verde" data-acao="ginasio-comecar">' + (k ? 'Largar o próximo duelo' : 'Largar') + '</button>' +
        '<button type="button" class="btn btn--pequeno" data-acao="ginasio-pular-tudo">Pular para o resultado</button></div>',
      '<h2>Pista</h2><div class="gin-pista">' + ginPistaHtml(R.gymId) + '</div>');
  }
  // abre a tela do duelo k
  function ginDesafio(k) {
    ui.gym.ver = { k: k, tela: 'desafio', L: null, cab: null };
    go('desafio');   // o foco no título
  }
  // o duelo k na tela de corrida; se a corrida refeita não bate com o gravado, direto ao que vem depois dele
  function ginAssiste(k) {
    ui.gym.ver = ginDueloVer(ui.gym.res, k);
    if (ui.gym.ver.L) go('corrida'); else ginDueloAcabou();
  }
  // o duelo acabou (ou foi pulado): a tela do seguinte, que diz o resultado deste; sem outro, o resultado do desafio
  function ginDueloAcabou() {
    var gym = ui.gym, v = gym && gym.ver;
    if (!v || !gym.res) return;
    if (!gym.res.duelos[v.k + 1]) { ginPulaTudo(); return; }
    ginDesafio(v.k + 1);
    motivoVivo(ginRecadoTxt(gym.res, v.k + 1));
  }
  // "Pular para o resultado", o "Pular tudo" da corrida e o voltar do aparelho num duelo pago (Ruling 23)
  function ginPulaTudo() {
    var gym = ui.gym;
    if (!gym || !gym.res) return;
    gym.ver = null;
    go('ginasio');   // o resumo, com o foco no título dele
    motivoVivo(gym.res.venceu ? 'Vitória!' : 'Não foi desta vez');
  }

  // ===========================================================================
  // Corrida AFK (spec 2026-11-23-afk-drops §5): vagas, baú, offline e bestiário. As regras são do afk.js; aqui só se
  // grava e se desenha.
  // ===========================================================================
  // RELÓGIO DE CADA VAGA: vaga.inicioMin é "até onde o treino desta vaga já foi contado". Ao vivo (tela do AFK aberta), a
  //   corrida seguinte larga quando agora ≥ inicioMin: o resultado sai da seed (Afk.correr), o contador e o ganho são
  //   gravados juntos ANTES de qualquer coisa aparecer, e inicioMin passa a ser o fim dessa corrida (agora + duração); a
  //   tela mostra a barra andando e só revela o resultado quando esse tempo passa. Fora da tela (outra aba do jogo, jogo
  //   fechado, aba escondida) nada corre: na volta, o tempo desde inicioMin é acertado pelo Afk.offline (a chance medida),
  //   até o limite, e inicioMin vem para agora. Assim nenhum minuto é contado duas vezes e relógio para trás não rende.
  // ASSISTIR: a tela de corrida anima a corrida em curso da vaga (a cfg guardada, simulada de novo com os quadros: o mesmo
  //   resultado) no tempo real do duelo; quando acaba, larga a seguinte. "Voltar ao treino" sai da tela; x2 só adianta a
  //   animação (a corrida seguinte espera o relógio da vaga).
  // CAVALO ATIVO COM SALA ABERTA: a vaga fica guardada e parada ("na sala"); o tempo com a sala aberta não conta.
  // ui.afk (não persistido) = { ver: a corrida assistida ({ idx, L, cab }), resumo: o último acerto de uma parada longa,
  //   escolha: a escolha do treino aberta, vivo: { vaga: a corrida em curso }, ult: { vaga: o último resultado mostrado },
  //   msg: aviso, coleta: o resumo da última coleta, confirmaPerda: a coleta com perdas espera o 2º toque }.
  var AFK_SEED_TAG = 30000000;   // seedTag do applyXp para o XP do AFK (acima do dos ginásios); + state.afk.xpCounter
  var AFK_FATIA = 10, AFK_FATIA_MS = 40, AFK_GRAVA_A_CADA = 400;   // a medição da chance: duelos por fatia, pausa, gravação
  var AFK_RESUMO_MIN = 10;       // parada de 10 min ou mais: o resumo "Enquanto você estava fora"
  var AFK_PARADA_MIN = 1.5;      // com a tela aberta, um atraso maior que este é parada (aba escondida): acerto offline
  var afkTimer = 0, afkMedeTimer = 0, afkEsperaTimer = 0, afkMedeDesde = 0;
  function afkUi() {
    if (!ui.afk) ui.afk = { ver: null, resumo: null, escolha: null, vivo: {}, ult: {}, msg: null, coleta: null, confirmaPerda: false };
    return ui.afk;
  }
  function afkCtx() { return { uids: state.mounts.map(function (m) { return m.uid; }), progresso: state.ginasios, agoraMin: agoraMin() }; }
  // o save do AFK coerente com o resto (cavalo que saiu do estábulo, fase que deixou de estar liberada): a vaga esvazia
  function afkConfere() { if (state) state.afk = AF.sanear(state.afk, afkCtx()); }
  function afkNaTela() { return ui.screen === 'afk' || (ui.screen === 'corrida' && !!(ui.afk && ui.afk.ver)); }
  // o Rancho com algum cavalo treinando: o laço do treino roda nele, para o baú que enche mudar o balão e o selo do Treino
  // sem trocar de tela (plano do Rancho A4, Tarefa 7: o laço que já existe, sem temporizador novo)
  function afkNoRancho() { return ui.screen === 'rancho' && !!state && state.afk.vagas.some(function (v) { return !!v.uid; }); }
  function afkPresa(v) { return !!state.pending && !!v.uid && v.uid === state.activeId; }
  // os bônus de uma vaga: o bestiário (da conta), as peças do cavalo, a Sorte dele (D8, só no drop raro) e a felicidade
  // (fel) no minuto felMin: ao vivo, agora; no offline, o início do período (sem integrar a queda; spec felicidade)
  function afkBonus(uid, felMin) {
    var b = AF.bestiarioBonus(state.afk.bestiario), m = mountByUid(uid), f = m ? gearOf(m).farm : { material: 0, xp: 0, raro: 0, trofeu: 0, ouro: 0 };
    if (felMin == null) felMin = agoraMin();
    var fel = m ? AF.felBonus(AF.felAtual(m, felMin).valor) : { xp: 0, ouro: 0 };
    return { material: f.material, xp: b.xp + f.xp, raro: b.raro + f.raro + AF.sorteRaro(m), trofeu: b.trofeu + f.trofeu, ouro: f.ouro, fel: fel };
  }
  // o cavalo como o afk.js o recebe: com as peças resolvidas (pve), que só valem aqui
  function afkCavalo(m) { var c = clone(m); c.pve = gearOf(m); return c; }
  function afkLimite() { return AF.limiteOffline(state.afk.aveiaMin, AF.bestiarioBonus(state.afk.bestiario).offlineMin); }
  function afkGinNome(gymId) { return GD.GYMS[gymId].name.replace(/^Ginásio d[aeo] /, ''); }
  function afkDif(id) { return GD.AFK.difs.filter(function (d) { return d.id === id; })[0]; }
  function afkOponente(f) { return GD.GYMS[f.gymId].etapas[f.etapa]; }
  function afkFaseTxt(f) { return afkOponente(f).nome + ' · ' + afkGinNome(f.gymId) + ' · ' + afkDif(f.dif).name; }
  // "7 h 12 min", "45 min", "menos de 1 min"
  function afkTempoTxt(min) {
    var m = Math.floor(min), h = Math.floor(m / 60);
    if (m < 1) return 'menos de 1 min';
    return (h ? h + ' h' : '') + (h && m % 60 ? ' ' : '') + (m % 60 || !h ? (m % 60) + ' min' : '');
  }
  // "2 Carvões, 1 Brasa viva e 1 Pedra Negra" (itens na ordem do catálogo; as peças e as Pedras no fim)
  function afkGanhoTxt(g) {
    var partes = AFK_IDS.filter(function (id) { return g.itens && g.itens[id] > 0; }).map(function (id) { return itemQtdTxt(id, g.itens[id]); });
    if (g.pedras) partes.push(fmt(g.pedras) + (g.pedras === 1 ? ' Pedra Negra' : ' Pedras Negras'));
    var np = typeof g.pecas === 'number' ? g.pecas : (g.pecas || []).length;
    if (np) partes.push(fmt(np) + (np === 1 ? ' peça' : ' peças'));
    return ginJunta(partes);
  }
  // o que o cartão da vaga mostra de uma corrida
  function afkResumoCorrida(r) {
    return { venceu: r.venceu, metros: r.metros, xp: r.xp, ouro: r.ouro, itens: r.itens, pedras: r.pedras, pecas: r.pecas.length };
  }
  function afkUltimaTxt(u) {
    var ganho = afkGanhoTxt(u), partes = ['+' + fmt(u.xp) + ' XP'];
    if (u.ouro) partes.push('+' + fmt(u.ouro) + ' de Ouro');
    if (ganho) partes.push(ganho);
    return (u.venceu ? 'Venceu por ' : 'Perdeu por ') + ginMetrosTxt(u.metros) + ': ' + partes.join(', ') + '.';
  }

  // ---- o relógio: acerto do tempo parado, largada ao vivo e o laço da tela ----
  // Acerta o tempo parado de todas as vagas (menos a assistida e as que têm corrida ao vivo em curso: inicioMin no
  // futuro). Uma gravação só. -> o resumo { minutos (a maior parada, já no limite), corridas, vitorias, xp, ouro, itens,
  // pedras, pecas, vagas, semMedida, noLimite } | null (nada a acertar, ou não gravou)
  function afkAcerto() {
    if (!state || saveBloqueado) return null;
    var U = afkUi(), agora = agoraMin(), ver = U.ver ? U.ver.idx : -1;
    var parada = function (v, i) { return !!v.uid && i !== ver && agora > v.inicioMin; };
    if (!state.afk.vagas.some(parada)) return null;
    var s0 = state;
    persist();
    if (state !== s0 || !state) return null;
    var antes = clone(state), limite = afkLimite(), semAveia = limite - state.afk.aveiaMin, usouAveia = false;
    var R = { minutos: 0, corridas: 0, vitorias: 0, xp: 0, ouro: 0, itens: {}, pedras: 0, pecas: 0, vagas: 0, semMedida: 0, semNomes: [], noLimite: false };
    for (var i = 0; i < state.afk.vagas.length; i++) {
      var v = state.afk.vagas[i], relogio = agora;
      if (!parada(v, i)) continue;
      if (!afkPresa(v)) {
        var gap = agora - v.inicioMin;
        var mv = mountByUid(v.uid), ch = mv ? AF.chanceOffline(v, afkCavalo(mv)) : null;   // a chance da configuração de agora
        if (ch) {
          var off = AF.offline(v, agora, ch, state.seedBase, afkBonus(v.uid, v.inicioMin), limite, i);
          // o relógio anda o tempo fora que as corridas contadas representam (o resto vale para a próxima); passou do limite: agora
          relogio = AF.relogioAposOffline(v.inicioMin, agora, off.corridas, ch.duracaoS, limite);
          if (off.corridas > 0) {
            state.afk = AF.creditar(state.afk, i, off);
            R.vagas += 1; R.corridas += off.corridas; R.vitorias += off.vitorias; R.xp += off.xp; R.ouro += off.ouro; R.pedras += off.pedras; R.pecas += off.pecas.length;
            Object.keys(off.itens).forEach(function (id) { R.itens[id] = (R.itens[id] || 0) + off.itens[id]; });
            if (state.afk.aveiaMin > 0 && gap > semAveia) usouAveia = true;
          }
        } else if (gap >= AFK_RESUMO_MIN) { R.semMedida += 1; if (mv) R.semNomes.push(mv.name); }   // semNomes: só para o texto da volta (Entrada P1, D11)
        if (gap > limite) R.noLimite = true;
        R.minutos = Math.max(R.minutos, Math.min(gap, limite));
      }
      state.afk.vagas[i].inicioMin = relogio;
      delete U.vivo[i];
    }
    if (usouAveia) state.afk = AF.aposOffline(state.afk);
    return gravaGasto(s0, antes) === 'ok' ? R : null;
  }
  // Larga a corrida ao vivo da vaga i com o cavalo como está agora. Só larga com o relógio da vaga em dia (agora ≥
  // inicioMin). O contador novo e o ganho vão na mesma gravação. -> true se largou
  function afkLarga(i) {
    var s0 = state, v = state.afk.vagas[i], m = v && v.uid ? mountByUid(v.uid) : null, agora = agoraMin();
    if (!m || afkPresa(v) || !(agora >= v.inicioMin)) return false;
    var antes = clone(state);
    var r = AF.correr(afkCavalo(m), v.faseId, state.seedBase, v.contador, afkBonus(v.uid), { vaga: i });
    var novo = r ? AF.creditar(state.afk, i, r) : null;
    if (!novo) return false;
    novo.vagas[i].inicioMin = agora + r.duracaoS / 60;
    state.afk = novo;
    if (gravaGasto(s0, antes) !== 'ok') return false;
    afkUi().vivo[i] = { cfg: r.cfg, ini: agora, fim: novo.vagas[i].inicioMin, duracaoS: r.duracaoS, n: v.contador + 1, res: afkResumoCorrida(r) };
    return true;
  }
  // Um passo do laço (a cada segundo, só com a tela do AFK aberta e visível): acerta paradas, revela as corridas que
  // terminaram e larga as seguintes. A vaga assistida larga pela tela de corrida (afkFimDaCorrida).
  function afkTick() {
    if (!state || saveBloqueado || !(afkNaTela() || afkNoRancho()) || document.visibilityState === 'hidden') return;
    var U = afkUi(), agora = agoraMin(), ver = U.ver ? U.ver.idx : -1, mudou = false, bau0 = AF.bauVazioE(state.afk.bau), cheio0 = afkBauCheio();
    if (state.afk.vagas.some(function (v, i) { return !!v.uid && i !== ver && !afkPresa(v) && agora - v.inicioMin >= AFK_PARADA_MIN; })) {
      var R = afkAcerto();
      if (R && R.corridas && R.minutos >= AFK_RESUMO_MIN) U.resumo = R;
      if (!state) return;
      mudou = true; agora = agoraMin();
    }
    for (var i = 0; i < state.afk.vagas.length; i++) {
      var v = state.afk.vagas[i], viv = U.vivo[i];
      if (!v.uid) { if (viv) { delete U.vivo[i]; mudou = true; } continue; }
      if (i === ver) continue;
      if (viv && agora >= viv.fim) { U.ult[i] = viv.res; delete U.vivo[i]; mudou = true; }
      if (!afkPresa(v) && agora >= v.inicioMin && afkLarga(i)) mudou = true;
      if (!state) return;
    }
    if (ui.screen === 'rancho') { if (state && (AF.bauVazioE(state.afk.bau) !== bau0 || afkBauCheio() !== cheio0)) rerenderKeepScroll(); return; }
    if (ui.screen !== 'afk') return;
    if (mudou && !U.escolha) rerenderKeepScroll(); else afkPinta();
  }
  // liga o laço nas telas do AFK e o desliga nas outras (chamado pelo render)
  function afkLaco() {
    var quer = !!state && !saveBloqueado && (afkNaTela() || afkNoRancho());
    if (quer && !afkTimer) afkTimer = window.setInterval(afkTick, 1000);
    else if (!quer && afkTimer) { window.clearInterval(afkTimer); afkTimer = 0; }
    afkMedeAcorda();
  }
  // as barras e os textos que andam sem redesenhar a tela: o progresso da corrida em curso e a medição da chance
  function afkPinta() {
    var U = afkUi(), agora = agoraMin();
    var els = telaEl.querySelectorAll('[data-vaga]');   // a linha da vaga e a gaveta dela
    for (var k = 0; k < els.length; k++) {
      var i = Number(els[k].getAttribute('data-vaga')), v = state.afk.vagas[i], viv = U.vivo[i];
      var bar = els[k].querySelector('.afk-prog > i'), txt = els[k].querySelector('.afk-prog-txt'), md = els[k].querySelector('.afk-medicao'), ch = els[k].querySelector('.afk-linha-chance');
      if (bar && viv) bar.style.width = Math.round(100 * clamp((agora - viv.ini) / Math.max(1e-6, viv.fim - viv.ini), 0, 1)) + '%';
      if (txt && viv) txt.textContent = afkCorrendoTxt(viv, agora);
      if (md && v && v.uid) afkMedicaoPinta(md, v);
      if (ch && v && v.uid && ch.getAttribute('data-estado') !== afkMedicaoEstado(afkMedicao(v))) ch.outerHTML = afkLinhaChanceHtml(v);
    }
  }
  function afkCorrendoTxt(viv, agora) {
    var s = Math.max(0, Math.ceil((viv.fim - agora) * 60));
    return 'Corrida ' + fmt(viv.n) + ' em curso: faltam ' + fmtClock(s);
  }
  // A medição da chance da vaga (Entrada P1, D11): { pronta, p, feitos, rendeFora }. pronta: a medida completa da configuração
  // de agora; feitos: os duelos da medição em andamento; rendeFora: a vaga já rende com o jogo fechado (a mesma chance que o
  // acerto offline usa, AF.chanceOffline: com uma medida de antes, de outra configuração, ela já rende).
  function afkMedicao(v) {
    var m = mountByUid(v.uid), cav = m ? afkCavalo(m) : null, ch = m ? AF.chaveConfig(cav, v.faseId) : null, pronta = !!m && AF.medidaPronta(v.medida) && v.medida.chave === ch;
    return { pronta: pronta, p: pronta ? v.ultima.p : 0, feitos: m && v.medida && v.medida.chave === ch ? v.medida.feitos : 0, rendeFora: !!m && !!AF.chanceOffline(v, cav) };
  }
  // a mesma medição no canto da linha da vaga
  function afkLinhaChanceHtml(v) {
    var M = afkMedicao(v);
    return '<span class="afk-linha-chance" data-estado="' + afkMedicaoEstado(M) + '">' + (M.pronta ? '<b>' + Math.round(M.p * 100) + '%</b> chance' : 'Medindo a chance') + '</span>';
  }
  // o bloco da medição na largura da vaga: medindo (o pedido, a barra e, se ainda não rende fora, a ressalva) ou medida (a
  // chance e o "já rende"). data-estado: o afkPinta troca só este nó quando o estado muda
  function afkMedicaoEstado(M) { return M.pronta ? 'pronta' : M.rendeFora ? 'medindo' : 'medindo-sem'; }
  function afkMedicaoHtml(v) {
    var M = afkMedicao(v), e = afkMedicaoEstado(M), amostra = GD.AFK.amostra;
    if (M.pronta) {
      return '<div class="afk-medicao" data-estado="' + e + '"><p class="afk-chance">' + esc('Chance de vitória: ' + Math.round(M.p * 100) + '%') + '</p>' +
        '<p class="afk-rende">' + esc('Já rende com o jogo fechado (até ' + afkTempoTxt(afkLimite()) + ').') + '</p></div>';
    }
    return '<div class="afk-medicao afk-medindo" data-estado="' + e + '"><p class="afk-medindo-txt">Medindo a chance de vitória: deixe o jogo aberto alguns segundos</p>' +
      '<div class="barra afk-medindo-barra" role="progressbar" aria-label="Medição da chance de vitória" aria-valuemin="0" aria-valuemax="' + amostra + '" aria-valuenow="' + M.feitos + '">' +
        '<i style="width:' + Math.round(100 * clamp(M.feitos / amostra, 0, 1)) + '%"></i></div>' +
      (M.rendeFora ? '' : '<p class="nota afk-medindo-nota">Antes disso, esta vaga não rende com o jogo fechado.</p>') + '</div>';
  }
  // sem redesenhar a tela: a barra anda; quando o estado muda, troca só o bloco
  function afkMedicaoPinta(el, v) {
    var M = afkMedicao(v);
    if (el.getAttribute('data-estado') !== afkMedicaoEstado(M)) { el.outerHTML = afkMedicaoHtml(v); return; }
    if (M.pronta) return;
    var pb = el.querySelector('[role="progressbar"]'), i = pb && pb.querySelector('i');
    if (pb && pb.getAttribute('aria-valuenow') !== String(M.feitos)) {
      pb.setAttribute('aria-valuenow', String(M.feitos));
      if (i) i.style.width = Math.round(100 * clamp(M.feitos / GD.AFK.amostra, 0, 1)) + '%';
    }
  }

  // ---- a medição da chance, aos poucos (fatias de AFK_FATIA duelos; pausa nas corridas, para não pesar na animação) ----
  function afkPrecisaMedir() {
    if (!state || saveBloqueado) return -1;
    for (var i = 0; i < state.afk.vagas.length; i++) {
      var v = state.afk.vagas[i], m = v.uid ? mountByUid(v.uid) : null;
      if (m && !(AF.medidaPronta(v.medida) && v.medida.chave === AF.chaveConfig(afkCavalo(m), v.faseId))) return i;
    }
    return -1;
  }
  function afkMedeAcorda() {
    if (afkMedeTimer || afkPrecisaMedir() < 0) return;
    afkMedeTimer = window.setTimeout(afkMede, AFK_FATIA_MS);
  }
  function afkMede() {
    afkMedeTimer = 0;
    var i = afkPrecisaMedir();
    if (i < 0) return;
    var parado = document.visibilityState === 'hidden' || ui.screen === 'corrida' || ui.screen === 'largada';
    if (parado) { afkMedeTimer = window.setTimeout(afkMede, 1000); return; }
    var v = state.afk.vagas[i];
    state.afk.vagas[i] = AF.medirVaga(v, afkCavalo(mountByUid(v.uid)), AFK_FATIA);
    afkMedeDesde += AFK_FATIA;
    if (AF.medidaPronta(state.afk.vagas[i].medida) || afkMedeDesde >= AFK_GRAVA_A_CADA) { afkMedeDesde = 0; persist(); }
    if (state && ui.screen === 'afk') afkPinta();
    afkMedeAcorda();
  }

  // ---- assistir ----
  // A corrida em curso da vaga i para a tela de corrida (o L que ela lê e o cabeçalho), no tempo real do duelo.
  function afkVer(i) {
    var viv = afkUi().vivo[i], v = state.afk.vagas[i], f = AF.fase(v.faseId), g = GD.GYMS[f.gymId], dono = afkOponente(f).nome;
    var cfg = clone(viv.cfg);
    cfg.recordFrames = true;
    cfg.racers[1].name = dono;
    var sim = RS.simulate(cfg);
    if ((sim.finishOrder[0] === 0) !== viv.res.venceu || GN.metros(sim) !== viv.res.metros) return null;   // nunca uma chegada diferente da gravada
    var a = cfg.racers[0].horse, b = cfg.racers[1].horse, seda = hasOwn(GIN_SEDA, f.gymId) ? GIN_SEDA[f.gymId] : 0;
    var ea = elementOf(a.element).name, eb = elementOf(b.element).name, vt = GN.vantagem(a.element, b.element);
    var vant = vt === 1 ? 'Vantagem: ' + a.name + ' (' + ea + ' vence ' + eb + ')' : vt === -1 ? 'Vantagem: adversário (' + eb + ' vence ' + ea + ')' : 'Sem vantagem de elemento';
    var outras = state.afk.vagas.some(function (o, k) { return k !== i && !!o.uid && !afkPresa(o); });
    return { idx: i,
      L: {
        counter: 0, seed: sim.seed, training: false, fee: 0, n: 2, cond: withRanges(sim.conditions), trackName: g.name,
        regiao: hasOwn(GIN_REGIAO, f.gymId) ? GIN_REGIAO[f.gymId] : null,
        telaS: Math.max(20, viv.duracaoS - 7),   // a corrida na tela dura o tempo do duelo (menos a largada e a chegada)
        racers: [
          { isPlayer: true, name: PLAYER_NAME, horse: a, gear: null, silks: PLAYER_SILKS, silkIdx: -1 },
          { isPlayer: false, name: dono, horse: b, gear: null, silks: SP.SILKS[seda], silkIdx: seda, rotulo: a.name === b.name ? b.name + ' (' + dono + ')' : null }
        ],
        playerIdx: 0, sim: sim, dev: null
      },
      cab: {
        titulo: 'Treino: ' + dono, aria: 'Treino da vaga ' + (i + 1) + ': ' + a.name + ' contra ' + b.name + ' (' + dono + ')',
        linha: afkDif(f.dif).name + ' · corrida ' + fmt(viv.n) + ' · ' + vant, pular: 'Voltar ao treino', pularFim: 'Voltar ao treino',
        placa: '<span class="rotulo">' + esc('Vaga ' + (i + 1)) + '</span>',
        extra: outras ? '<button type="button" class="btn btn--pequeno" data-acao="afk-outra">Outra vaga</button>' : ''
      } };
  }
  function afkAssiste(i) {
    var U = afkUi(), v = state.afk.vagas[i];
    if (!v || !v.uid) return;
    if (afkPresa(v)) { U.msg = 'Esse cavalo está na sala aberta. ' + GIN_CORRA_TXT; rerenderKeepScroll(); return; }
    var agora = agoraMin();
    if (U.vivo[i] && agora >= U.vivo[i].fim) { U.ult[i] = U.vivo[i].res; delete U.vivo[i]; }
    if (!U.vivo[i]) afkLarga(i);
    if (!state) return;
    if (!U.vivo[i]) { U.msg = 'A corrida desta vaga ainda não pode ser assistida. Espere a próxima largar.'; rerenderKeepScroll(); return; }
    U.ver = afkVer(i);
    if (U.ver) go('corrida'); else { U.msg = 'Não foi possível mostrar esta corrida.'; rerenderKeepScroll(); }
  }
  // a corrida assistida terminou na tela: mostra o resultado no cartão e larga a seguinte quando o relógio da vaga deixar
  function afkFimDaCorrida() {
    var U = afkUi(), ver = U.ver;
    if (!ver) return;
    var i = ver.idx;
    window.clearTimeout(afkEsperaTimer);
    var proxima = function () {
      if (!state || !U.ver || U.ver.idx !== i || ui.screen !== 'corrida') return;
      var v = state.afk.vagas[i];
      if (U.vivo[i]) { U.ult[i] = U.vivo[i].res; delete U.vivo[i]; }
      if (!v || !v.uid || afkPresa(v) || !afkLarga(i) || !state) { afkSai(); return; }
      U.ver = afkVer(i);
      if (U.ver) go('corrida'); else afkSai();
    };
    var espera = (state.afk.vagas[i].inicioMin - agoraMin()) * 60000;
    if (espera > 30) afkEsperaTimer = window.setTimeout(proxima, Math.min(espera, 180000)); else proxima();
  }
  // sai da tela de corrida de volta ao treino (o "Voltar ao treino", o voltar do aparelho)
  function afkSai() {
    window.clearTimeout(afkEsperaTimer);
    if (ui.afk) ui.afk.ver = null;
    if (state) go('afk');
  }
  // "Outra vaga": a próxima vaga ocupada que pode ser assistida
  function afkOutra() {
    var U = afkUi(), n = state.afk.vagas.length, de = U.ver ? U.ver.idx : -1;
    for (var k = 1; k <= n; k++) {
      var i = (de + k) % n, v = state.afk.vagas[i];
      if (i !== de && v.uid && !afkPresa(v)) { window.clearTimeout(afkEsperaTimer); U.ver = null; afkAssiste(i); return; }
    }
  }
  // A aba voltou a ficar visível com uma vaga sendo assistida: se o relógio dela ficou para trás (a aba escondida, o
  // celular dormindo), sai da corrida assistida para o acerto offline (afkTick → afkAcerto) contar também essa vaga.
  function afkVoltou() {
    var U = ui.afk, ver = U && U.ver;
    if (!state || saveBloqueado || !ver || ui.screen !== 'corrida') return;
    var v = state.afk.vagas[ver.idx];
    if (v && v.uid && !afkPresa(v) && agoraMin() - v.inicioMin >= AFK_PARADA_MIN) afkSai();
  }
  // Abre a tela do treino (da Expedição, da trilha, do começo do jogo): confere o save, acerta o tempo parado e guarda o
  // resumo de uma parada longa. de = 'estabulo' (o "Treinar" do Estábulo) ou 'rancho' (o prédio do Treino): a aba dele fica
  // marcada e o Voltar volta para ele; sem o argumento, a aba é a Expedição.
  function afkAbre(de) {
    ranchoVisto('bau');   // D11: o balão dá a vez ao seguinte nesta abertura do jogo
    afkConfere();
    var R = afkAcerto();
    if (!state) return;
    if (R && (R.corridas || R.semMedida) && R.minutos >= AFK_RESUMO_MIN) afkUi().resumo = R;
    ui.tab = de === 'estabulo' || de === 'rancho' ? de : 'expedicao';
    go('afk');
  }

  // ---- o baú ----
  function afkPresos() { return state.pending ? [state.activeId] : []; }
  function afkPrevia() { return AF.bauColetar(state.afk.bau, state.mochila, state.mounts.map(function (m) { return m.uid; }), afkPresos()); }
  // o baú tem prêmio que se perderia agora: a mochila não guarda mais dele. O XP de cavalo que saiu não conta (esperar não muda nada)
  function afkBauCheio() { return Object.keys(afkPrevia().perdidos).length > 0; }
  // Coleta o baú inteiro numa gravação: itens até o teto (o resto se perde), Ouro, Pedras, peças e o XP de cada cavalo (o
  // do cavalo preso na sala aberta fica no baú). -> 'ok' | 'outra-aba' | 'falhou'
  function afkColeta() {
    var s0 = state;
    persist();
    if (state !== s0) return 'outra-aba';
    var antes = clone(state), c = afkPrevia(), U = afkUi();
    AFK_IDS.forEach(function (id) { state.mochila[id] = inteiroOu(c.mochila[id], 0, 0, GD.ITEMS[id].cap); });
    state.gold = Math.min(1e9, state.gold + c.ouro);
    state.pedras = Math.min(1e6, state.pedras + c.pedras);
    var pecas = c.pecas.map(function (p) { return addItem(state, p.id, p.linhas, 'afk'); });
    var subiu = [];
    Object.keys(c.xpPorCavalo).forEach(function (uid) {
      var m = mountByUid(uid), g = applyXp(m, c.xpPorCavalo[uid], AFK_SEED_TAG + state.afk.xpCounter);
      state.afk.xpCounter += 1;
      if (g.levels) subiu.push({ nome: m.name, nivel: m.level, learned: g.learned });
    });
    state.afk.bau = c.bau;
    state.afk.bestiario = AF.bestiarioObter(state.afk.bestiario, c.entrou, c.pecas);
    var gv = gravaGasto(s0, antes);
    if (gv !== 'ok') return gv;
    U.coleta = { ouro: c.ouro, pedras: c.pedras, pecas: pecas.length, itens: c.entrou, perdidos: c.perdidos, xp: c.xpPorCavalo, xpDescartado: c.xpDescartado, xpRetido: c.xpRetido, subiu: subiu };
    U.confirmaPerda = false;
    return 'ok';
  }
  // as linhas do baú (Ouro, o XP de cada cavalo, cada item, as Pedras, cada peça): a lista de baixo e a conta da linha do topo
  function afkBauLinhasN(b) {
    return (b.ouro ? 1 : 0) + Object.keys(b.xp).length + AFK_IDS.filter(function (id) { return !!b.itens[id]; }).length + (b.pedras ? 1 : 0) + b.pecas.length;
  }
  // A placa do baú, acima das vagas: o que há nele, "Ver" (a gaveta) e o "Coletar tudo"; vazio, a frase e, depois de uma
  // coleta, o resultado dela. O "Coletar tudo" é um só na tela: com a folha do baú aberta, ele está nela
  function afkBauTopoHtml() {
    var b = state.afk.bau, vazio = AF.bauVazioE(b), n = afkBauLinhasN(b), c = afkUi().coleta, naFolha = ui.gaveta && ui.gaveta.id === 'afk-bau';
    return '<section class="afk-bau-topo" aria-label="Baú do treino"><span class="item-icone item-icone--bau" aria-hidden="true"></span>' +
      '<div class="afk-bau-topo-txt" id="t-afk-bau" tabindex="-1"><b>' + esc(vazio ? 'Baú vazio' : 'Baú: ' + fmt(n) + (n === 1 ? ' prêmio' : ' prêmios')) + '</b>' + (vazio ? '<small>Enche enquanto os cavalos treinam</small>' : '') + '</div>' +
      (vazio ? '' : '<button type="button" class="btn btn--pequeno" data-acao="gaveta-abrir" data-id="afk-bau" aria-haspopup="dialog">Ver<span class="sr"> o baú</span></button>' +
        (naFolha ? '<span class="btn btn--ouro btn--pequeno" aria-hidden="true">Coletar tudo</span>' : AFK_COLETAR)) +
      (c ? afkColetaHtml(c) : '') + '</section>';
  }
  var AFK_COLETAR = '<button type="button" class="btn btn--ouro btn--pequeno" data-acao="afk-coletar">Coletar tudo</button>';
  // a gaveta do baú: o resultado da coleta não cabe aqui (fica na placa); a lista, os avisos do que se perde e, no pé, o
  // "Coletar tudo" ou a confirmação da perda
  function afkBauHtml() {
    var U = afkUi(), b = state.afk.bau, c = afkPrevia(), linhas = [];
    var perde = Object.keys(c.perdidos).length > 0 || c.xpDescartado > 0;
    if (b.ouro) linhas.push('<li class="afk-bau-linha"><span>Ouro</span><b>' + ouroHtml(b.ouro) + '</b></li>');
    Object.keys(b.xp).forEach(function (uid) {
      var m = mountByUid(uid);
      linhas.push('<li class="afk-bau-linha"><span>' + esc('XP de ' + (m ? m.name : 'um cavalo que saiu do estábulo')) + '</span><b>+' + fmt(b.xp[uid]) + '</b></li>');
    });
    AFK_IDS.forEach(function (id) {
      if (b.itens[id]) linhas.push('<li class="afk-bau-linha">' + itemIconeHtml(id) + '<span>' + esc(GD.ITEMS[id].name) + '</span><b>×' + fmt(b.itens[id]) + '</b></li>');
    });
    if (b.pedras) linhas.push('<li class="afk-bau-linha">' + iconeHtml('pedra-negra', '🪨', 16) + '<span>Pedra Negra</span><b>×' + fmt(b.pedras) + '</b></li>');
    b.pecas.forEach(function (p) {
      linhas.push('<li class="afk-bau-linha"><span>' + esc(GD.GEAR[p.id].name) + '</span>' + rarityHtml(GD.GEAR[p.id].rarity) + '</li>');
    });
    var avisos = '';
    if (Object.keys(c.perdidos).length) {
      avisos += '<p class="aviso aviso--perda afk-perda">' + esc('A mochila não tem espaço: ao coletar, ' + afkGanhoTxt({ itens: c.perdidos }) + ' ' +
        (Object.keys(c.perdidos).length === 1 && c.perdidos[Object.keys(c.perdidos)[0]] === 1 ? 'se perde' : 'se perdem') + '. Use ou gaste antes.') + '</p>';
    }
    if (c.xpDescartado) avisos += '<p class="aviso aviso--perda afk-perda">' + esc(fmt(c.xpDescartado) + ' de XP eram de um cavalo que saiu do estábulo: esse XP se perde ao coletar.') + '</p>';
    if (Object.keys(c.xpRetido).length) avisos += '<p class="nota">' + esc('O XP de ' + mountByUid(state.activeId).name + ' fica no baú enquanto a sala estiver aberta. ' + GIN_CORRA_TXT) + '</p>';
    var pe = U.confirmaPerda && perde
      ? '<div class="afk-pe afk-pe--par"><button type="button" class="btn btn--perigo" data-acao="afk-coletar-sim">Coletar e perder</button>' +
        '<button type="button" class="btn" data-acao="afk-coletar-nao">Cancelar</button></div>'
      : '<div class="afk-pe">' + AFK_COLETAR.replace('btn--pequeno', 'btn--grande') + '</div>';
    return afkGavetaHtml('afk-bau', 'Baú do treino', '<div class="afk-bau">' + avisos + '<ul class="afk-bau-lista">' + linhas.join('') + '</ul></div>', pe);
  }
  // as gavetas do Treino: a folha no celular; no PC, o painel da direita, com "‹ Vagas"
  function afkGavetaHtml(id, titulo, corpo, pe) { return gavetaHtml(id, titulo, corpo, { pe: pe, fixa: colunaFixa(), voltar: '‹ Vagas' }); }
  function afkColetaHtml(c) {
    var partes = [];
    if (c.ouro) partes.push('+' + fmt(c.ouro) + ' de Ouro');
    var ganho = afkGanhoTxt({ itens: c.itens, pedras: c.pedras, pecas: c.pecas });
    if (ganho) partes.push(ganho);
    Object.keys(c.xp).forEach(function (uid) { var m = mountByUid(uid); if (m) partes.push('+' + fmt(c.xp[uid]) + ' XP para ' + m.name); });
    var txt = partes.length ? 'Coletado: ' + partes.join('; ') + '.' : 'Nada para coletar.';
    c.subiu.forEach(function (s) { txt += ' ' + s.nome + ' subiu para o nível ' + s.nivel + (s.learned.length ? ' e aprendeu ' + ginJunta(s.learned.map(skillNome)) : '') + '.'; });
    if (Object.keys(c.perdidos).length) txt += ' Não coube na mochila: ' + afkGanhoTxt({ itens: c.perdidos }) + '.';
    if (c.xpDescartado) txt += ' ' + fmt(c.xpDescartado) + ' de XP de um cavalo que saiu do estábulo se perderam.';
    return '<p class="aviso afk-coletado" role="status">' + esc(txt) + '</p>';
  }

  // ---- as vagas ----
  // A linha da vaga: o cavalo, contra quem, a corrida em curso e a chance; tocada, abre a gaveta dela (afkVagaGavetaHtml)
  function afkVagaHtml(v, i) {
    if (!v.uid) {
      var temFase = AF.liberadas(state.ginasios, state.afk.vitorias).length > 0, motivo = temFase ? '' : 'Vença um oponente num ginásio primeiro.';
      return '<li class="afk-vaga afk-vaga--livre" data-vaga="' + i + '"><button type="button" class="afk-linha" data-acao="afk-escolher" data-id="' + i + '"' + indisponivel(motivo) + '>' +
        '<span class="afk-linha-info"><b>' + esc('Vaga ' + (i + 1) + ' livre') + '</b><small>' + esc(motivo || 'Ponha um cavalo para ganhar XP e materiais') + '</small></span><span class="afk-linha-mais">+ Treinar</span></button></li>';
    }
    var m = mountByUid(v.uid), f = AF.fase(v.faseId);
    return '<li class="afk-vaga' + (afkPresa(v) ? ' afk-vaga--sala' : '') + '" data-vaga="' + i + '"><button type="button" class="afk-linha" data-acao="gaveta-abrir" data-id="afk-vaga-' + i + '" aria-haspopup="dialog">' +
      '<span class="afk-vaga-retrato" aria-hidden="true">' + portraitHtml(m, { tamanho: 'pequeno' }) + '</span>' +
      '<span class="afk-linha-info"><b>' + esc(m.name) + '</b><small>' + esc('contra ' + afkOponente(f).nome) + '</small>' + afkEstadoHtml(v, i, true) + '</span>' +
      afkLinhaChanceHtml(v) + '</button></li>';
  }
  // o que a vaga faz agora: a corrida em curso com a barra, na sala, parada ou pronta (curto: na linha)
  function afkEstadoHtml(v, i, curto) {
    var viv = afkUi().vivo[i], agora = agoraMin();
    if (afkPresa(v)) return '<span class="afk-estado afk-estado--sala">' + (curto ? 'Na sala aberta' : 'Na sala aberta: volta ao treino quando a corrida valendo terminar.') + '</span>';
    if (viv && agora < viv.fim) {
      return '<span class="afk-correndo"><span class="afk-prog-txt">' + esc(afkCorrendoTxt(viv, agora)) + '</span>' +
        '<span class="barra afk-prog" aria-hidden="true"><i style="width:' + Math.round(100 * clamp((agora - viv.ini) / Math.max(1e-6, viv.fim - viv.ini), 0, 1)) + '%"></i></span></span>';
    }
    if (v.inicioMin - agora > 5) return '<span class="afk-estado">' + (curto ? 'Parado: relógio atrasado' : 'Parado até o relógio do aparelho passar da última corrida contada.') + '</span>';
    return '<span class="afk-estado">Pronto para a próxima corrida.</span>';
  }
  // a gaveta da vaga i, ou '' com ela vazia (a gaveta fecha sozinha: render)
  function afkVagaGavetaHtml(i) {
    var U = afkUi(), v = state.afk.vagas[i];
    if (!v || !v.uid) return '';
    var m = mountByUid(v.uid), f = AF.fase(v.faseId), ult = U.ult[i], et = afkOponente(f);
    var vit = state.afk.vitorias[v.faseId] || 0, di = GD.AFK.difs.map(function (d) { return d.id; }).indexOf(f.dif), prox = GD.AFK.difs[di + 1];
    var falta = prox ? GD.AFK.liberaApos - vit : 0;
    var corpo = '<div class="afk-ficha" data-vaga="' + i + '">' +
      '<div class="afk-ficha-contra">' + treinadorBustoHtml(et.nome) + '<div><b>' + esc('Contra ' + et.nome) + '</b><p>' + esc(GD.GYMS[f.gymId].name + ' · ' + afkDif(f.dif).name + ', nível ' + f.nivel) + '</p></div></div>' +
      '<section><h3>Agora</h3>' + afkEstadoHtml(v, i, false) + '</section>' +
      '<section><h3>Chance</h3>' + afkMedicaoHtml(v) + '</section>' +
      (ult ? '<section><h3>Última corrida</h3><p class="afk-ultima afk-ultima--' + (ult.venceu ? 'vitoria' : 'derrota') + '">' + esc(afkUltimaTxt(ult)) + '</p></section>' : '') +
      '<section><h3>Vitórias</h3><p class="afk-vitorias">' + esc(fmt(vit) + ' nesta dificuldade' + (falta > 0 ? ' (faltam ' + fmt(falta) + ' para liberar a ' + prox.name + ')' : '') + '.') + '</p>' +
      (AF.sorteRaro(m) > 0 ? '<p class="afk-sorte">' + esc('Sorte de ' + m.name + ': +' + statNum2(AF.sorteRaro(m) * 100) + '% de drop raro.') + '</p>' : '') + '</section></div>';
    return afkGavetaHtml('afk-vaga-' + i, m.name + ' no treino', corpo, '<div class="afk-pe afk-pe--vaga"><button type="button" class="btn btn--grande" data-acao="afk-assistir" data-id="' + i + '"' + indisponivel(afkPresa(v) ? GIN_SALA_TXT : '') + '>Assistir à corrida</button>' +
      '<button type="button" class="btn" data-acao="afk-escolher" data-id="' + i + '">Trocar treino</button>' +
      '<button type="button" class="btn" data-acao="afk-tirar" data-id="' + i + '">Tirar da vaga</button></div>');
  }
  // a vaga à venda: só o botão com o preço compra (a linha não é um botão)
  function afkComprarHtml() {
    var n = state.afk.vagas.length;
    if (n >= GD.AFK.vagaPreco.length) return '';
    var p = AF.podeComprarVaga(n, ouroLivre());
    var motivo = p.ok ? '' : (state.gold >= p.preco && ouroReservado() ? reservaTxt() + '.' : p.motivo + '.');
    return '<li class="afk-vaga afk-vaga--comprar"><div class="afk-linha"><span class="afk-linha-info"><b>' + esc((n + 1) + 'ª vaga') + '</b><small>' + esc(motivo || 'Mais um cavalo treinando ao mesmo tempo') + '</small></span>' +
      '<button type="button" class="btn btn--pequeno" data-acao="afk-comprar"' + indisponivel(motivo) + '>Abrir · ' + ouroHtml(p.preco) + '</button></div></li>';
  }
  function afkResumoHtml(R) {
    var partes = [];
    if (R.xp) partes.push('+' + fmt(R.xp) + ' XP');
    if (R.ouro) partes.push('+' + fmt(R.ouro) + ' de Ouro');
    var ganho = afkGanhoTxt(R);
    if (ganho) partes.push(ganho);
    // Entrada P1 (D11): as vagas que não renderam por falta da medida, com o nome do cavalo
    var nomes = R.semNomes && R.semNomes.length ? R.semNomes : null;
    var semTxt = !R.semMedida ? '' : (nomes ? (nomes.length === 1 ? 'A vaga de ' + nomes[0] + ' não rendeu' : 'As vagas de ' + ginJunta(nomes) + ' não renderam')
        : (R.semMedida === 1 ? 'Uma vaga não rendeu' : R.semMedida + ' vagas não renderam')) +
      ': o jogo fechou antes de terminar de medir a chance de vitória. A medição termina agora, em alguns segundos, com o jogo aberto.';
    var txt = R.corridas
      ? 'Em ' + afkTempoTxt(R.minutos) + ', ' + (R.vagas === 1 ? '1 vaga correu ' : R.vagas + ' vagas correram ') + fmt(R.corridas) + (R.corridas === 1 ? ' corrida' : ' corridas') +
        ' e venceu ' + fmt(R.vitorias) + '.'
      : semTxt || 'O treino ficou parado por ' + afkTempoTxt(R.minutos) + '.';
    return '<section class="caixa afk-resumo" aria-labelledby="t-afk-fora"><h2 class="titulo" id="t-afk-fora">Enquanto você estava fora</h2>' +
      '<p class="afk-resumo-txt">' + esc(txt) + '</p>' +
      (partes.length ? '<p class="afk-resumo-ganho">' + esc('No baú: ' + partes.join('; ') + '.') + '</p>' : '') +
      (R.corridas ? '<p class="nota afk-ritmo">' + esc('Fora da tela, o treino corre em ' + Math.round(GD.AFK.ritmoOffline * 100) +
        '% do ritmo; com a tela do treino aberta, as corridas são de verdade e rendem tudo.') + '</p>' : '') +
      (R.noLimite ? '<p class="nota">' + esc('O treino parado conta até ' + afkTempoTxt(afkLimite()) + '.') + '</p>' : '') +
      (R.semMedida && R.corridas ? '<p class="afk-resumo-txt afk-resumo-sem">' + esc(semTxt) + '</p>' : '') +
      '<div class="acoes"><button type="button" class="btn btn--pequeno" data-acao="afk-resumo-ok">Entendi</button></div></section>';
  }
  function afkVoltarTxt() { return ui.tab === 'rancho' ? '‹ Rancho' : ui.tab === 'estabulo' ? '‹ Estábulo' : '‹ Expedição'; }
  function renderAfk() {
    var U = afkUi(), gid = ui.gaveta && ui.gaveta.id, mv = /^afk-vaga-(\d+)$/.exec(gid || '');
    if (U.escolha) return afkEscolhaHtml();
    if (gid !== 'afk-bau') U.confirmaPerda = false;
    var gav = mv ? afkVagaGavetaHtml(Number(mv[1])) : gid === 'afk-bau' && !AF.bauVazioE(state.afk.bau) ? afkBauHtml() : '';
    var arena = treinoArenaHtml('<h1 class="sr" id="t-afk" tabindex="-1" data-foco>Treino</h1><button type="button" class="haras-voltar exp-voltar" data-acao="afk-voltar">' + afkVoltarTxt() + '</button>');
    var corpo = '<div class="treino-corpo">' + noticeHtml() + (U.msg ? '<p class="aviso" role="status">' + esc(U.msg) + '</p>' : '') +
      (U.resumo ? afkResumoHtml(U.resumo) : '') + afkBauTopoHtml() +
      '<ul class="afk-vagas" aria-label="Vagas de treino">' + state.afk.vagas.map(afkVagaHtml).join('') + afkComprarHtml() + '</ul>' +
      '<p class="nota">' + esc('Com esta tela aberta as corridas são ao vivo; fora dela o treino continua (até ' + afkTempoTxt(afkLimite()) + ') e tudo cai no baú.') + '</p></div>';
    return expTelaHtml('exp-treino', 't-afk', arena, colunaFixa() && gav ? gav : corpo,
      '<div class="barra-acao haras-acao exp-acao"><div class="exp-ladrilhos exp-ladrilhos--dois">' + expLadBestiario() + expLadForja() + '</div></div>', '', colunaFixa() ? '' : gav);
  }

  // ---- a escolha do treino: oponente (os vencidos), dificuldade, vaga e cavalo ----
  // ui.afk.escolha = { gymId, etapa, dif, vaga, uid, msg, passo, aba, vagaFixa }. Dois passos numa tela: 1, contra quem (as
  // abas dos ginásios, em aba); 2, quem treina, a dificuldade e, sem a vaga já dita (vagaFixa: veio de uma vaga), a vaga. O
  // "Treinar aqui" da trilha e do Bestiário abre direto no 2
  function afkVencidos() {
    var out = [];
    GD.GYM_ORDER.forEach(function (g) { for (var e = 0; e < Math.min(5, state.ginasios[g].etapa); e++) out.push({ gymId: g, etapa: e }); });
    return out;
  }
  function afkEscolhe(gymId, etapa, vaga) {
    afkConfere();
    var U = afkUi(), venc = afkVencidos();
    if (!venc.length) { U.msg = 'Vença um oponente num ginásio primeiro.'; return false; }
    var alvo = venc.filter(function (x) { return x.gymId === gymId && x.etapa === etapa; })[0];
    var atual = vaga != null && state.afk.vagas[vaga] && state.afk.vagas[vaga].uid ? state.afk.vagas[vaga] : null, fa = atual ? AF.fase(atual.faseId) : null;
    if (!alvo && fa) alvo = { gymId: fa.gymId, etapa: fa.etapa };
    if (!alvo) alvo = venc[venc.length - 1];
    var livre = -1;
    state.afk.vagas.forEach(function (v, i) { if (livre < 0 && !v.uid) livre = i; });
    var vg = vaga != null && state.afk.vagas[vaga] ? vaga : (livre >= 0 ? livre : 0);
    var ocupante = state.afk.vagas[vg].uid;
    var emVaga = {};
    state.afk.vagas.forEach(function (v) { if (v.uid) emVaga[v.uid] = true; });
    var solto = state.mounts.filter(function (m) { return !emVaga[m.uid]; })[0];
    U.escolha = { gymId: alvo.gymId, etapa: alvo.etapa, dif: fa && fa.gymId === alvo.gymId && fa.etapa === alvo.etapa ? fa.dif : 'normal', vaga: vg,
      uid: ocupante || (solto ? solto.uid : state.mounts[0].uid), msg: null,
      passo: gymId != null ? 2 : 1, aba: alvo.gymId, vagaFixa: vaga != null };
    afkEscolhaAjusta();
    return true;
  }
  // a dificuldade escolhida tem de estar liberada para o oponente escolhido: senão desce
  function afkEscolhaAjusta() {
    var E = afkUi().escolha, lib = AF.liberadas(state.ginasios, state.afk.vitorias);
    while (lib.indexOf(AF.faseId(E.gymId, E.etapa, E.dif)) < 0 && E.dif !== 'normal') {
      E.dif = GD.AFK.difs[GD.AFK.difs.map(function (d) { return d.id; }).indexOf(E.dif) - 1].id;
    }
  }
  function afkOpcao(acao, id, marcada, nome, desc, motivo) {
    return '<button type="button" class="exp-opcao" data-acao="' + acao + '" data-id="' + esc(id) + '" aria-pressed="' + !!marcada + '"' + indisponivel(motivo || '') + '>' +
      '<b>' + esc(nome) + '</b><small>' + esc(desc) + '</small></button>';
  }
  // o cabeçalho das telas sem cena (a escolha do treino, o Bestiário, a Forja): o voltar e o título
  function expCabHtml(id, titulo, acao, volta) {
    return '<header class="exp-cab"><button type="button" class="haras-voltar exp-voltar" data-acao="' + acao + '">' + volta + '</button><h1 id="' + id + '" tabindex="-1" data-foco>' + esc(titulo) + '</h1></header>';
  }
  // as abas dos três ginásios
  function expAbasHtml(acao, gid) {
    return '<div class="exp-abas" role="group" aria-label="Ginásio">' + GD.GYM_ORDER.map(function (g) {
      return '<button type="button" class="exp-aba" data-acao="' + acao + '" data-id="' + esc(g) + '" aria-pressed="' + (g === gid) + '">' + iconHtml(GD.GYMS[g].element) + '<span>' + esc(afkGinNome(g)) + '</span></button>';
    }).join('') + '</div>';
  }
  // no PC, a escolha fica no painel da direita, com o pasto do Treino ao lado
  function treinoArenaHtml(dentro) { return '<div class="gin-arena treino-palco"><canvas class="treino-cena" data-treino aria-hidden="true"></canvas>' + dentro + '</div>'; }
  function afkEscolhaHtml() {
    var E = afkUi().escolha, arena = colunaFixa() ? treinoArenaHtml('') : '';
    if (E.passo === 1) {
      return expTelaHtml('exp-lisa exp-escolha', 't-afk-escolha', arena, expCabHtml('t-afk-escolha', 'Contra quem treinar?', 'afk-esc-voltar', '‹ Treino') + expAbasHtml('afk-esc-aba', E.aba) + afkEscOponentesHtml(E), '', '', '');
    }
    return expTelaHtml('exp-lisa exp-escolha', 't-afk-escolha', arena, expCabHtml('t-afk-escolha', 'Treinar contra ' + GD.GYMS[E.gymId].etapas[E.etapa].nome, 'afk-esc-voltar', '‹ Oponentes') + afkEscTreinoHtml(E), afkEscBarraHtml(E), '', '');
  }
  function afkEscOponentesHtml(E) {
    var g = E.aba, prog = ginProgresso(g);
    return '<ul class="gin-lista exp-oponentes">' + GD.GYMS[g].etapas.map(function (et, i) {
      var livre = i < prog;
      return '<li><button type="button" class="gin-item' + (livre ? '' : ' gin-item--fechada') + '" data-acao="afk-esc-fase" data-id="' + esc(g + ':' + i) + '" aria-pressed="' + (E.gymId === g && E.etapa === i) + '"' + indisponivel(livre ? '' : 'Vença ' + et.nome + ' no ginásio primeiro.') + '>' +
        treinadorBustoHtml(et.nome) + '<span><b>' + esc(et.nome) + '</b><small>' + esc(livre ? ginEtapaRotulo(et, i) + ' · ' + ginNivelTxt(et) : 'Vença no ginásio para treinar aqui') + '</small></span><span aria-hidden="true">' + (livre ? '›' : '') + '</span></button></li>';
    }).join('') + '</ul>';
  }
  function afkEscTreinoHtml(E) {
    var lib = AF.liberadas(state.ginasios, state.afk.vitorias), el = elementOf(GD.GYMS[E.gymId].element).name;
    var difs = GD.AFK.difs.map(function (d, k) {
      var id = AF.faseId(E.gymId, E.etapa, d.id), f = AF.fase(id), motivo = '';
      if (lib.indexOf(id) < 0) {
        var ant = GD.AFK.difs[k - 1], tem = state.afk.vitorias[AF.faseId(E.gymId, E.etapa, ant.id)] || 0;
        motivo = lib.indexOf(AF.faseId(E.gymId, E.etapa, ant.id)) >= 0
          ? 'Faltam ' + fmt(GD.AFK.liberaApos - tem) + ' vitórias na ' + ant.name + ' deste oponente.' : 'Libere a ' + ant.name + ' primeiro.';
      }
      return afkOpcao('afk-esc-dif', d.id, E.dif === d.id, d.name, motivo ? motivo.replace(' deste oponente', '') : 'Nível ' + f.nivel + ' · prêmio ×' + d.mult, motivo);
    }).join('');
    var cavalos = state.mounts.map(function (m) {
      var onde = afkVagaDe(m.uid), vt = ginVantTxt(m, E.gymId), fora = onde >= 0 && onde !== E.vaga, dentro = E.uid === m.uid;
      var nota = (fora ? 'Hoje na vaga ' + (onde + 1) + ': sai de lá.' : '') + (ginPreso(m) ? (fora ? ' ' : '') + 'Na sala aberta: só treina depois da corrida valendo.' : '');
      return '<li><button type="button" class="gin-linha" data-acao="afk-esc-cavalo" data-id="' + esc(m.uid) + '" aria-pressed="' + dentro + '" aria-label="' +
          esc(m.name + ' #' + uidNum(m.uid) + ', ' + sexoNomeTxt(m.sex) + ', nível ' + m.level + (m.uid === state.activeId ? ', ativa' : '') + '. Poder ' + RS.powerRating(m) + '. ' + (vt ? vt + ' contra ' + el + '. ' : '') + (nota ? nota + ' ' : '') + (dentro ? 'Escolhido.' : 'Toque para escolher.')) + '">' +
        '<span class="retrato-moldura" aria-hidden="true">' + portraitHtml(m, { tamanho: 'pequeno', parado: true }) + '</span>' + ginLinhaMeioHtml(m, vt) +
        '<span class="gin-pos" aria-hidden="true">' + (dentro ? '✓' : '') + '</span></button>' + (nota ? '<p class="nota">' + esc(nota) + '</p>' : '') + '</li>';
    }).join('');
    var vagas = E.vagaFixa || state.afk.vagas.length < 2 ? '' : expSecao('Em qual vaga', '<div class="exp-opcoes">' + state.afk.vagas.map(function (v, i) {
      var m = v.uid ? mountByUid(v.uid) : null;
      return afkOpcao('afk-esc-vaga', String(i), E.vaga === i, 'Vaga ' + (i + 1), !m ? 'Livre' : m.uid === E.uid ? m.name + ' está aqui' : m.name + ' sai de lá');
    }).join('') + '</div>');
    return expSecao('Quem treina', '<ul class="montarias item-escolha gin-time">' + cavalos + '</ul>') + expSecao('Dificuldade', '<div class="exp-opcoes">' + difs + '</div>') + vagas;
  }
  function expSecao(titulo, corpo) { return '<section class="exp-secao"><h2>' + esc(titulo) + '</h2>' + corpo + '</section>'; }
  function afkVagaDe(uid) { var onde = -1; state.afk.vagas.forEach(function (v, i) { if (v.uid === uid) onde = i; }); return onde; }
  // a barra: quem, contra quem, onde e, se for o caso, quem sai da vaga; o "Começar" sempre à vista
  function afkEscBarraHtml(E) {
    var f = AF.fase(AF.faseId(E.gymId, E.etapa, E.dif)), dono = state.afk.vagas[E.vaga].uid, sai = dono && dono !== E.uid ? mountByUid(dono) : null;
    return '<div class="barra-acao haras-acao exp-acao">' + (E.msg ? '<p class="aviso" role="status">' + esc(E.msg) + '</p>' : '') +
      '<button type="button" class="btn btn--grande estb-verde" data-acao="afk-esc-comecar">Começar o treino</button>' +
      '<p class="nota afk-escolhido">' + esc(mountByUid(E.uid).name + ' contra ' + afkOponente(f).nome + ' (' + afkDif(E.dif).name + '), na vaga ' + (E.vaga + 1) + '.' + (sai ? ' ' + sai.name + ' sai dela.' : '')) + '</p></div>';
  }
  // grava a escolha: o cavalo na vaga, na fase; o relógio da vaga começa agora
  function afkComeca() {
    var U = afkUi(), E = U.escolha, s0 = state;
    persist();
    if (state !== s0) return;
    afkConfere();
    if (!mountByUid(E.uid) || !state.afk.vagas[E.vaga]) { U.escolha = null; go('afk'); return; }
    var antes = clone(state), r = AF.ocupar(state.afk, E.vaga, E.uid, AF.faseId(E.gymId, E.etapa, E.dif), afkCtx());
    if (!r.ok) { E.msg = r.motivo; rerenderKeepScroll(); return; }
    state.afk = r.afk;
    var gv = gravaGasto(s0, antes);
    if (gv === 'outra-aba') return;
    if (gv !== 'ok') { E.msg = FALHA_SALVAR; rerenderKeepScroll(); return; }
    var vaga = E.vaga;
    U.vivo = {}; U.ult[vaga] = null; U.escolha = null; U.msg = null;
    go('afk');
    focoNaLinha('gaveta-abrir', 'afk-vaga-' + vaga);
  }

  // ---- bestiário (ui.bestiario = { gym }) ----
  function afkBonusTxt() {
    var b = AF.bestiarioBonus(state.afk.bestiario), partes = [];
    if (b.raro) partes.push('+' + Math.round(b.raro * 100) + '% de drop raro');
    if (b.xp) partes.push('+' + Math.round(b.xp * 100) + '% de XP');
    if (b.trofeu) partes.push('+' + Math.round(b.trofeu * 100) + '% de chance de troféu');
    if (b.offlineMin) partes.push('+' + afkTempoTxt(b.offlineMin) + ' de treino fora da tela');
    return partes.length ? ginJunta(partes) : 'nenhum ainda';
  }
  // o item como o bestiário o mostra: não visto é "???", na coleção e na gaveta do oponente
  function bestItemHtml(x) {
    var nome = x.tipo === 'peca' ? GD.GEAR[x.id].name + ' (' + GD.RARITIES[GD.GEAR[x.id].rarity].name + ')' : GD.ITEMS[x.id].name;
    return '<li class="afk-best-item afk-best-item--' + (x.obtido ? 'obtido' : x.visto ? 'visto' : 'oculto') + '">' +
      (x.tipo === 'item' ? itemIconeHtml(x.id) : '<span class="afk-best-peca" aria-hidden="true">' + iconeHtml('slot-' + GD.GEAR[x.id].slot, '◆', 16) + '</span>') +
      '<span class="afk-best-nome">' + esc(x.visto ? nome : '???') + '</span><span class="afk-best-estado">' + (x.obtido ? 'Obtido' : x.visto ? 'Visto' : 'Não visto') + '</span></li>';
  }
  function bestVitTxt(n) { return fmt(n) + (n === 1 ? ' vitória no treino' : ' vitórias no treino'); }
  // o cartão do oponente: a barra vai até o próximo marco ("31 de 100 vitórias")
  function bestOponenteHtml(gid, o) {
    var livre = o.etapa < ginProgresso(gid), prox = GD.AFK.bestiario.marcos.filter(function (m, k) { return !o.marcos[k]; })[0];
    var txt = !livre ? 'Vença no ginásio' : prox ? fmt(o.vitorias) + ' de ' + fmt(prox) + ' vitórias' : 'Completo';
    return '<li><button type="button" class="afk-best-op' + (livre ? '' : ' afk-best-op--fechado') + '" data-acao="gaveta-abrir" data-id="best-' + esc(gid) + '-' + o.etapa + '" aria-haspopup="dialog">' +
      treinadorBustoHtml(o.nome) + '<b>' + esc(o.nome) + '</b>' +
      (livre ? '<span class="barra" aria-hidden="true"><i style="width:' + (prox ? Math.floor(Math.min(1, o.vitorias / prox) * 100) : 100) + '%"></i></span>' : '') +
      '<small>' + esc(txt) + '</small></button></li>';
  }
  // as gavetas: a regra do bônus (best-regra) e a do oponente (best-<ginásio>-<etapa>)
  function bestGavetaHtml(id, gid, pg) {
    var B = GD.AFK.bestiario, o = { fixa: colunaFixa(), voltar: '‹ Coleção' }, m = /^best-([a-z]+)-(\d)$/.exec(id || '');
    if (id === 'best-regra') {
      return gavetaHtml(id, 'Bônus da conta', '<div class="afk-ficha"><p>' + esc('Agora: ' + afkBonusTxt() + '.') + '</p><ul class="best-regra">' +
        ['Cada oponente com ' + fmt(B.raro.vitorias) + ' vitórias: +' + Math.round(B.raro.por * 100) + '% de drop raro.', 'Cada oponente com ' + fmt(B.xp.vitorias) + ' vitórias: +' + Math.round(B.xp.por * 100) + '% de XP.',
          'Cada troféu: +' + Math.round(B.trofeu.por * 100) + '% de chance de troféu.', 'Página completa: +' + afkTempoTxt(B.pagina.min) + ' de treino fora da tela.'].map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') +
        '</ul><p class="nota">Vale só no treino, nunca nas corridas valendo nem nos ginásios.</p></div>', o);
    }
    if (!m || m[1] !== gid || !pg.oponentes[m[2]]) return '';
    var op = pg.oponentes[m[2]], et = GD.GYMS[gid].etapas[op.etapa], M = GD.AFK.materiais[gid], livre = op.etapa < ginProgresso(gid);
    var marcos = B.marcos.map(function (n, k) {
      var premio = [n === B.raro.vitorias ? '+' + Math.round(B.raro.por * 100) + '% de drop raro' : '', n === B.xp.vitorias ? '+' + Math.round(B.xp.por * 100) + '% de XP' : ''].filter(Boolean).join(' e ');
      return '<li class="afk-marco' + (op.marcos[k] ? ' afk-marco--feito' : '') + '"><b>' + esc(fmt(n) + ' vitórias') + '</b><span>' + esc(premio || 'Primeira marca') + '</span><span class="sr">' + (op.marcos[k] ? 'Marco alcançado' : 'Falta') + '</span></li>';
    }).join('');
    var deixa = pg.itens.filter(function (x) { return x.tipo === 'item' && (x.id.indexOf('trofeu-') !== 0 || x.id === 'trofeu-' + gid + '-' + op.etapa); }).map(bestItemHtml).join('');
    o.pe = livre ? '<div class="afk-pe"><button type="button" class="btn btn--grande" data-acao="afk-treinar" data-id="' + esc(op.id) + '">Treinar aqui</button></div>' : '';
    return gavetaHtml(id, op.nome, '<div class="afk-ficha"><div class="afk-ficha-contra">' + treinadorBustoHtml(op.nome) + '<div><b>' + esc(ginEtapaRotulo(et, op.etapa) + ' · ' + GD.GYMS[gid].name) + '</b><p>' + esc(livre ? bestVitTxt(op.vitorias) : 'Vença no ginásio para treinar aqui.') + '</p></div></div>' +
      '<section><h3>Marcos</h3><ul class="afk-marcos">' + marcos + '</ul></section>' +
      '<section><h3>O que deixa</h3><ul class="afk-best-itens">' + deixa + '</ul><p class="nota">' + esc('E peças: soltas na Normal; do conjunto ' + GD.GEAR_SETS[M.conjunto].name + ' na Difícil e na Lendária.') + '</p></section></div>', o);
  }
  function renderBestiario() {
    var B = GD.AFK.bestiario, gid = ui.bestiario && hasOwn(GD.GYMS, ui.bestiario.gym) ? ui.bestiario.gym : GD.GYM_ORDER[0], pc = colunaFixa();
    var pg = AF.bestiarioPagina(state.afk.bestiario, gid), feitos = pg.itens.filter(function (x) { return x.obtido; }).length;
    var gav = ui.gaveta ? bestGavetaHtml(ui.gaveta.id, gid, pg) : '';
    var topo = expCabHtml('t-bestiario', 'Bestiário', 'bestiario-voltar', '‹ Expedição') + expAbasHtml('bestiario-gym', gid) +
      '<div class="afk-best-bonus"><p><b>Bônus da conta:</b> ' + esc(afkBonusTxt()) + '.</p><button type="button" class="btn btn--pequeno" data-acao="gaveta-abrir" data-id="best-regra" aria-haspopup="dialog"><i class="peca-i" aria-hidden="true"></i><span class="sr">Como funciona o bônus da conta</span></button></div>' +
      expSecao('Oponentes', '<ul class="afk-best-ops">' + pg.oponentes.map(function (o) { return bestOponenteHtml(gid, o); }).join('') + '</ul>');
    var colecao = '<section class="exp-secao" aria-labelledby="t-best-itens"><h2 id="t-best-itens">' + esc('Coleção: ' + feitos + ' de ' + pg.itens.length) + '</h2>' +
      '<ul class="afk-best-itens">' + pg.itens.map(bestItemHtml).join('') + '</ul>' +
      '<p class="nota">' + esc(pg.completa ? 'Página completa.' : 'Página completa: tudo obtido e ' + fmt(B.marcos[B.marcos.length - 1]) + ' vitórias em cada oponente.') + '</p></section>';
    return expTelaHtml('exp-lisa exp-bestiario', 't-bestiario', pc ? topo : '', pc ? gav || colecao : topo + colecao, '', '', pc ? '' : gav);
  }

  // ---- forja (ui.forja = { gym, slot, rec: a receita escolhida, confirma: receita | null, msg: texto | null }) ----
  // Receitas fixas (Forja.pode / Forja.forjar): o jogador escolhe o ginásio (os materiais e o conjunto) e o tipo da peça.
  // Só as linhas de farm são sorteadas, pela seed do save e pelo contador de forjas, depois de confirmar.
  var FORJA_ROT = { comum: 'Peça Comum', magico: 'Peça Mágica', raro: 'Peça Rara de conjunto', lendario: 'Peça Lendária de conjunto', pedra: 'Pedra Negra', reforja: 'Pergaminho de reforja' };
  function forjaUi() {
    if (!ui.forja) ui.forja = { gym: GD.GYM_ORDER[0], slot: GD.GEAR_SLOTS[0], rec: 'comum', confirma: null, msg: null };
    return ui.forja;
  }
  function forjaTrofeus(g) {
    var n = 0;
    GD.AFK.trofeus[g].forEach(function (_, e) { n += itemQtd('trofeu-' + g + '-' + e); });
    return n;
  }
  function forjaCustoTxt(rec, g) {
    var R = GD.FORJA[rec], M = GD.AFK.materiais[g], p = [];
    if (R.qualquerGinasio) {
      p.push(R.mat + ' materiais de qualquer ginásio');
      if (R.inc) p.push(R.inc + (R.inc === 1 ? ' material incomum' : ' materiais incomuns') + ' de qualquer ginásio');
    } else {
      p.push(R.mat + ' materiais (' + GD.ITEMS[M.comuns[0]].name + ' + ' + GD.ITEMS[M.comuns[1]].name + ')');
      if (R.inc) p.push(itemQtdTxt(M.incomum, R.inc));
    }
    if (R.trofeu) p.push(R.trofeu + (R.trofeu === 1 ? ' troféu' : ' troféus') + ' ' + GD.GYMS[g].name.replace(/^Ginásio /, ''));
    if (R.selo) p.push(itemQtdTxt('selo', R.selo));
    p.push(fmt(R.ouro) + ' de Ouro');
    return ginJunta(p);
  }
  function forjaSaiTxt(rec, U) {
    if (rec === 'pedra') return 'Pedra Negra';
    if (rec === 'reforja') return 'Pergaminho de reforja';
    var id = FJ.pecaId(rec, U.slot, U.gym), d = GD.GEAR[id];
    return d.name + ' (' + GD.RARITIES[d.rarity].name + ')';
  }
  function forjaPode(rec, U) { return FJ.pode(rec, U.slot, U.gym, state.mochila, ouroLivre()); }
  // -> true se forjou (uma gravação: o gasto e o que saiu)
  function forjaFaz(rec) {
    var U = forjaUi(), s0 = state;
    persist();
    if (state !== s0) return false;
    U.confirma = null;
    var p = forjaPode(rec, U);
    if (!p.ok) { U.msg = p.motivo; return false; }
    var antes = clone(state), c = state.forjaCounter;
    var r = FJ.forjar(rec, U.slot, U.gym, state.mochila, state.seedBase, c), txt;
    if (!r) { U.msg = 'Não foi possível forjar.'; return false; }
    AFK_IDS.forEach(function (id) { state.mochila[id] = inteiroOu(r.mochila[id], 0, 0, GD.ITEMS[id].cap); });
    state.gold -= r.ouro;
    if (r.peca) {
      state.forjaCounter = c + 1;   // o contador novo vai na mesma gravação da peça
      var it = addItem(state, r.peca.id, r.peca.linhas, 'forja');
      state.afk.bestiario = AF.bestiarioObter(state.afk.bestiario, {}, [r.peca]);
      txt = 'Forjou ' + forjaSaiTxt(rec, U) + (it.linhas.length ? ': ' + it.linhas.map(linhaTxt).join(', ') : '') + '. Está no inventário (seção Peças da ficha).';
    } else if (r.pedra) {
      state.pedras = Math.min(1e6, state.pedras + r.pedra);
      txt = 'Forjou 1 Pedra Negra. Você tem ' + pedrasTxt(state.pedras) + '.';
    } else {
      txt = 'Forjou 1 Pergaminho de reforja. Você tem ' + fmt(itemQtd('pergaminho-reforja')) + '.';
    }
    var gv = gravaGasto(s0, antes);
    if (gv === 'outra-aba') return false;
    U.msg = gv === 'ok' ? txt : FALHA_SALVAR;
    return gv === 'ok';
  }
  var FORJA_CURTO = { comum: 'Comum', magico: 'Mágica', raro: 'Rara', lendario: 'Lendária', pedra: 'Pedra Negra', reforja: 'Perg. de reforja' };
  function forjaFaltaTxt(ok, linhas) {
    if (ok) return 'Dá para fazer';
    var f = linhas.filter(function (x) { return x.tem < x.precisa; });
    return !f.length ? 'Mochila cheia' : f[0].id === 'ouro' ? 'Falta Ouro' : 'Falta material';
  }
  // uma linha do que a receita gasta: o ícone, o nome, do que é feita a soma e "tem / precisa"
  function forjaPrecisaHtml(x, g) {
    var M = GD.AFK.materiais[g], c = M.comuns, nome, sub = '', icone = itemIconeHtml(x.id === 'material' ? c[0] : x.id === 'incomum' ? M.incomum : 'selo');
    if (x.id === 'material') { nome = x.qualquer ? 'Materiais de qualquer ginásio' : GD.ITEMS[c[0]].name + ' ou ' + GD.ITEMS[c[1]].name; if (!x.qualquer) sub = itemQtdTxt(c[0], itemQtd(c[0])) + ' e ' + itemQtdTxt(c[1], itemQtd(c[1])); }
    else if (x.id === 'incomum') nome = x.qualquer ? 'Material incomum de qualquer ginásio' : GD.ITEMS[M.incomum].name;
    else if (x.id === 'trofeu') { nome = 'Troféu ' + GD.GYMS[g].name.replace(/^Ginásio /, ''); icone = '<span class="item-icone item-icone--trofeu-' + esc(g) + '" aria-hidden="true"></span>'; }
    else if (x.id === 'selo') nome = GD.ITEMS.selo.name;
    else { nome = 'Ouro'; icone = iconeHtml('moeda-ouro', COIN); if (ouroReservado()) sub = reservaTxt(); }
    return '<li class="forja-gasto' + (x.tem >= x.precisa ? ' forja-gasto--ok' : '') + '" data-id="' + x.id + '">' + icone + '<span class="forja-gasto-nome">' + esc(nome) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' +
      '<b><span class="sr">Tem </span>' + fmt(x.tem) + '<span aria-hidden="true"> / </span><span class="sr"> de </span>' + fmt(x.precisa) + '<span class="sr">' + (x.tem >= x.precisa ? '' : ', falta') + '</span></b></li>';
  }
  function renderForja() {
    var U = forjaUi(), g = U.gym, rec = U.rec, pc = colunaFixa(), conj = GD.GEAR_SETS[GD.AFK.materiais[g].conjunto];
    var p = forjaPode(rec, U), peca = FJ.ehPeca(rec), sai = forjaSaiTxt(rec, U), nl = peca ? GD.ECONOMY.gear.linhas[rec] : 0;
    var topo = expCabHtml('t-forja', 'Forja', 'forja-voltar', ui.tab === 'loja' ? '‹ Loja' : '‹ Expedição') + expAbasHtml('forja-gym', g) +
      expSecao('O que forjar', '<div class="exp-opcoes forja-receitas" role="group" aria-label="Receitas">' + FJ.RECEITAS.map(function (x) {
        var ok = forjaPode(x, U).ok;
        return '<button type="button" class="exp-opcao forja-receita' + (ok ? ' forja-receita--ok' : '') + '" data-acao="forja-receita" data-id="' + x + '" aria-pressed="' + (x === rec) + '" aria-label="' + esc(FORJA_ROT[x] + ': ' + forjaFaltaTxt(ok, FJ.precisa(x, g, state.mochila, ouroLivre()))) + '">' +
          '<b>' + esc(FORJA_CURTO[x]) + '</b><small>' + esc(forjaFaltaTxt(ok, FJ.precisa(x, g, state.mochila, ouroLivre()))) + '</small></button>';
      }).join('') + '</div>') +
      (peca ? expSecao('Peça', '<div class="forja-slots" role="group" aria-label="Tipo da peça">' + GD.GEAR_SLOTS.map(function (sl) {
        return '<button type="button" class="forja-slot" data-acao="forja-slot" data-id="' + esc(sl) + '" aria-pressed="' + (sl === U.slot) + '">' + iconeHtml('slot-' + sl, '◆', 24) + '<span>' + esc(GD.GEAR_SLOT_INFO[sl].name) + '</span></button>';
      }).join('') + '</div>') : '');
    var corpo = '<section class="exp-secao forja-ficha" aria-labelledby="t-forja-sai">' + (U.msg ? '<p class="aviso forja-msg">' + esc(U.msg) + '</p>' : '') +
      '<h2 id="t-forja-sai">' + esc(sai) + '</h2>' +
      '<p class="forja-sai">' + esc(peca ? (nl ? 'Sai com ' + nl + (nl === 1 ? ' linha de farm sorteada.' : ' linhas de farm sorteadas.') : 'Sai sem linha de farm.') + (rec === 'raro' || rec === 'lendario' ? ' Rara e Lendária saem do conjunto ' + conj.name + ', o ' + GD.GYMS[g].name.replace(/^Ginásio /, '') + '.' : '')
        : rec === 'pedra' ? 'Melhora peças na seção Peças da ficha. Você tem ' + pedrasTxt(state.pedras) + '.' : 'Sorteia de novo uma linha de uma peça. Você tem ' + fmt(itemQtd('pergaminho-reforja')) + '.') + '</p>' +
      '<ul class="forja-gastos" aria-label="O que gasta: o que você tem e o que precisa">' + FJ.precisa(rec, g, state.mochila, ouroLivre()).map(function (x) { return forjaPrecisaHtml(x, g); }).join('') + '</ul>' +
      '<p class="nota">Receitas fixas, sem chance de falhar. Os materiais caem no treino de cada ginásio; as peças só valem no treino.</p></section>';
    var barra;
    if (U.confirma === rec) {
      barra = '<div class="barra-acao haras-acao exp-acao forja-confirma"><p class="nota">' + esc('Forjar ' + sai + '? Gasta ' + forjaCustoTxt(rec, g) + '.' + (nl ? ' ' + (nl === 1 ? 'A linha de farm é sorteada' : 'As ' + nl + ' linhas de farm são sorteadas') + ' ao confirmar.' : '')) + '</p>' +
        '<div class="afk-pe afk-pe--par"><button type="button" class="btn" data-acao="forja-cancelar" data-id="' + rec + '">Cancelar</button>' +
        '<button type="button" class="btn btn--ouro" data-acao="forja-confirmar" data-id="' + rec + '"' + indisponivel(p.ok ? '' : p.motivo) + '>Confirmar</button></div></div>';
    } else {
      barra = '<div class="barra-acao haras-acao exp-acao"><button type="button" class="btn btn--grande estb-verde" data-acao="forja-fazer" data-id="' + rec + '"' + indisponivel(p.ok ? '' : p.motivo) + '>Forjar<span class="sr"> ' + esc(sai) + '</span> · ' + ouroHtml(GD.FORJA[rec].ouro) + '</button>' +
        '<p class="nota forja-motivo">' + esc(!p.ok ? p.motivo + '.' : nl ? 'O sorteio só acontece depois de confirmar.' : peca ? 'Pede confirmação antes de gastar.' : 'Sem sorteio: sai na hora.') + '</p></div>';
    }
    return expTelaHtml('exp-lisa exp-forja', 't-forja', pc ? topo : '', pc ? corpo : topo + corpo, barra, '', '');
  }
  // o resultado (ou o motivo) da forja: na tela, à vista, e na região viva
  function forjaMostra(rec) {
    if (!state || ui.screen !== 'forja') return;
    rerenderKeepScroll(); focusAction('forja-fazer', rec);
    var el = telaEl.querySelector('.forja-msg');
    if (el) { mostraInteiro(el); motivoVivo(el.textContent); }
  }
  var forjaPediu = -Infinity;   // quando a confirmação apareceu: o 2º toque de um toque duplo não confirma (a guarda do clique da tela)

  // ---- comidas (Mochila): Feno, Cenoura e Maçã dão XP a um cavalo; a Aveia dourada estica o próximo período fora ----
  // ui.comidaMsg = { id, txt } (o aviso do último uso)
  function comidaMotivo(id, m) {
    if (m && ginPreso(m)) return GIN_SALA_TXT;
    var r = AF.usarComida(id, m, state.afk, AF.bestiarioBonus(state.afk.bestiario).offlineMin, agoraMin());
    return r.ok ? '' : r.motivo;
  }
  // -> true se usou (uma gravação: o item gasto e o efeito)
  function comidaUsa(id, uid) {
    // a comida de cavalo muda a felicidade: o treino AFK parado é acertado ANTES (o offline usa a faixa do início do
    // período; sem isso o período inteiro contaria com a faixa de depois da comida), como no prepTrocar e no openLobby
    if (!GD.ITEMS[id].aveiaMin) { afkAcerto(); if (!state) return false; }
    var s0 = state;
    persist();
    if (state !== s0) return false;
    var m = uid ? mountByUid(uid) : null, it = GD.ITEMS[id];
    if (itemQtd(id) < 1) { ui.comidaMsg = { id: id, txt: 'Você não tem ' + it.name + '.' }; return false; }
    var motivo = comidaMotivo(id, m);
    if (motivo) { ui.comidaMsg = { id: id, txt: motivo }; return false; }
    var antes = clone(state), r = AF.usarComida(id, m, state.afk, AF.bestiarioBonus(state.afk.bestiario).offlineMin, agoraMin()), txt;
    state.mochila[id] -= 1;
    if (r.aveiaMin != null) {
      state.afk.aveiaMin = r.aveiaMin;
      txt = 'O próximo período fora rende até ' + afkTempoTxt(afkLimite()) + '.';
    } else {
      // felicidade (spec 2026-12-09): a queda até agora e o ganho da comida, na mesma gravação do XP
      var f = AF.felComer(m, id, agoraMin());
      m.felicidade = f.valor; m.felicidadeMin = f.min;
      // (em palavras, sem ♥: a mensagem vai também para o leitor de tela, no role=status e na região viva)
      var felTxt = '+' + f.ganho + ' de felicidade';
      if (r.xp === 0) {
        // no nível máximo come só pela felicidade (decisão de 2026-12-10): sem applyXp, o contador do XP fica
        txt = m.name + ' ganhou ' + felTxt + ' (já no nível máximo).';
      } else {
        var g = applyXp(m, r.xp, AFK_SEED_TAG + state.afk.xpCounter), partes = [fmt(r.xp) + ' de XP'];
        state.afk.xpCounter += 1;
        if (f.ganho > 0) partes.push(felTxt);
        if (g.levels) partes.push('subiu para o nível ' + m.level + (g.learned.length ? ', aprendendo ' + ginJunta(g.learned.map(skillNome)) : ''));
        txt = m.name + ' ganhou ' + ginJunta(partes) + (f.ganho === 0 ? ' (felicidade já no máximo)' : '') + '.';
      }
    }
    var gv = gravaGasto(s0, antes);
    if (gv === 'outra-aba') return false;
    ui.comidaMsg = { id: id, txt: gv === 'ok' ? txt : FALHA_SALVAR };
    return gv === 'ok';
  }
  // o cartão do treino na aba Expedição
  // "Recomeçar com outro inicial" com confirmação (vai para o Perfil): apaga o save e volta à escolha do inicial. No modo
  // DEV faz o mesmo com o perfil de teste (desde 2026-11-18; antes voltava direto à Brasa, que segue no "Zerar" da gaveta).
  function resetHtml() {
    return ui.confirmReset
      ? '<div class="confirma" role="group" aria-label="Confirmar recomeço"><span>' +
          (DEV_MODE ? 'Apagar o perfil de teste e escolher outro inicial? (O save do jogo real não é tocado.)' : 'Apagar o progresso e escolher outro inicial?') + '</span>' +
        '<button type="button" class="btn btn--pequeno btn--perigo" data-acao="reset-sim">Sim, recomeçar</button>' +
        '<button type="button" class="btn btn--pequeno" data-acao="reset-nao">Cancelar</button></div>'
      : '<button type="button" class="btn btn--texto" data-acao="reset">Recomeçar com outro inicial</button>';
  }

  // ===========================================================================
  // Haras: cruzar (reprodutor de aluguel ou duas suas) e Troca (dois seus viram um potro)
  // ===========================================================================
  var BRD = window.Breed;

  function defaultMine(mode) {
    var a = activeMount();
    if (mode === 'troca') return a ? a.uid : null;
    if (a && a.breedLeft >= 1) return a.uid;
    for (var i = 0; i < state.mounts.length; i++) if (state.mounts[i].breedLeft >= 1) return state.mounts[i].uid;
    return null;
  }
  function newHaras() {
    return { mine: defaultMine('cruzar'), tab: 'aluguel', partner: null, mode: 'cruzar', ord: 'preco', detAba: 'chances', result: null, nasc: null, confirmTroca: false };
  }
  function rentalById(id) { return GD.WILD_HORSES.filter(function (h) { return h.id === id; })[0] || null; }
  function rentalList(mine) {
    return GD.WILD_HORSES.filter(function (h) { return h.sex !== mine.sex && h.rarity !== 'mitico' && BRD.rentalPrice(h) != null; });
  }
  function ownPartnerList(mine, mode) {
    return state.mounts.filter(function (o) { return o.uid !== mine.uid && o.sex !== mine.sex && (mode === 'troca' || o.breedLeft >= 1); });
  }
  // corrige ui.haras depois de qualquer mudança (montaria liberada, cruzas gastas, troca de modo)
  function harasNormalize() {
    var H = ui.haras || (ui.haras = newHaras());
    var mine = H.mine ? mountByUid(H.mine) : null;
    if (!mine || (H.mode === 'cruzar' && mine.breedLeft < 1)) H.mine = defaultMine(H.mode);
    if (H.mode === 'troca') H.tab = 'minhas';
    if (H.result && !mountByUid(H.result)) { H.result = null; H.nasc = null; }
    var P = harasPartner(H.mine ? mountByUid(H.mine) : null);
    if (!P) { H.partner = null; H.confirmTroca = false; }
    return H;
  }
  function harasPartner(mine) {
    var H = ui.haras, p = H.partner;
    if (!p || !mine) return null;
    if (p.kind === 'rent') {
      if (H.mode === 'troca') return null;
      var t = rentalById(p.id);
      return t && t.sex !== mine.sex && t.rarity !== 'mitico' && BRD.rentalPrice(t) != null ? t : null;
    }
    var o = mountByUid(p.id);
    return o && o.uid !== mine.uid && o.sex !== mine.sex && (H.mode === 'troca' || o.breedLeft >= 1) ? o : null;
  }
  // { mine, partner, kind, f, m, price }: f é sempre a fêmea e m o macho
  function harasPair() {
    var H = harasNormalize();
    var mine = H.mine ? mountByUid(H.mine) : null;
    var partner = harasPartner(mine);
    var out = { mine: mine, partner: partner, kind: null, f: null, m: null, price: null };
    if (!mine || !partner) return out;
    out.kind = H.partner.kind;
    out.f = mine.sex === 'f' ? mine : partner;
    out.m = mine.sex === 'f' ? partner : mine;
    out.price = H.mode === 'troca' ? BR.exchange : (out.kind === 'rent' ? BRD.rentalPrice(partner) : BR.ownRegistration);
    return out;
  }
  // por que o casal P não pode cruzar agora: [{ cod, txt }], vazio quando pode. As ações que gastam conferem o harasProblems;
  // a tela (harasAcaoHtml) escolhe o aviso pelo cod
  function harasProblemas(P) {
    var mode = ui.haras.mode, out = [];
    function poe(cod, txt) { out.push({ cod: cod, txt: txt }); }
    if (state.pending) poe('pareo', 'Termine o páreo aberto antes de cruzar');
    if (!P.mine) poe('sem-meu', 'Nenhuma montaria sua pode cruzar agora');
    else if (!P.partner) poe('sem-par', 'Escolha um parceiro');
    if (mode === 'cruzar' && state.mounts.length >= state.stableSlots) poe('cheio', 'Estábulo cheio: libere uma montaria ou expanda');
    if (P.price != null && !podeGastar(P.price)) { if (state.gold >= P.price) poe('reserva', reservaTxt()); else poe('ouro', 'Ouro insuficiente'); }
    if (P.partner && mode === 'cruzar' && (P.mine.breedLeft < 1 || (P.kind === 'own' && P.partner.breedLeft < 1))) poe('cruzas', 'Uma das montarias não pode mais cruzar');
    if (P.partner && mode === 'troca' && P.kind !== 'own') poe('troca-aluguel', 'A Troca é só entre duas montarias suas');
    return out;
  }
  function harasProblems(P) { return harasProblemas(P).map(function (p) { return p.txt; }); }
  // quem falta para o casal, com o artigo: o sexo oposto ao do seu cavalo
  function harasFaltaTxt(mine) { return mine && mine.sex === 'f' ? 'o parceiro' : 'a parceira'; }

  // percentuais inteiros somando 100 (maiores restos: arredonda para baixo e distribui os pontos
  // que faltam para os maiores restos; empate fica com a ordem da lista). values já em %.
  function pctRound(values) {
    var out = [], rest = [], sum = 0;
    values.forEach(function (raw, k) {
      var fl = Math.floor(raw + 1e-9);
      out.push(fl); sum += fl; rest.push({ k: k, frac: raw - fl });
    });
    rest.sort(function (a, b) { return (b.frac - a.frac) || (a.k - b.k); });
    for (var j = 0; sum < 100 && j < rest.length; j++) { out[rest[j].k]++; sum++; }
    return out;
  }

  // os quadradinhos das cruzas: cheios as que restam, vazados as que já foram
  function harasCruzasHtml(h, attrs) {
    var pts = '';
    for (var i = 0; i < harasCruzasMax(h); i++) pts += '<i' + (i < h.breedLeft ? '' : ' class="gasto"') + '></i>';
    return '<span class="haras-cruzas" ' + attrs + '>' + pts + '</span>';
  }
  function harasCruzasMax(h) { return Math.max(h.breedLeft, GD.BREED_LEFT[h.sex]); }

  // ---- as duas listas do Haras, na gaveta: "Qual cavalo seu?" (haras-meu) e "Escolha a parceira" (haras-parceiro) ----
  // a raridade mais alta que sai em 1% ou mais das vezes: { id, p }
  function harasMelhor(odds) {
    var out = null;
    BRD.RARITY_IDS.forEach(function (id) { var p = odds.rarity[id] || 0; if (p >= 0.01) out = { id: id, p: p }; });
    return out;
  }
  // As chances de raridade do potro para a tela, só as que existem (o Mítico não entra): [{ id, p, txt }], com txt inteiro e
  // somando 100 ("<1" quando arredonda para 0). A mesma conta na lista de parceiros, no cartão e em Detalhes
  function harasRaridades(odds) {
    var ids = BRD.RARITY_IDS, n = pctRound(ids.map(function (id) { return (odds.rarity[id] || 0) * 100; }));
    return ids.map(function (id, i) { var p = odds.rarity[id] || 0; return { id: id, p: p, txt: (p > 0 && !n[i] ? '<1' : n[i]) + '%' }; })
      .filter(function (r) { return r.p > 0; });
  }
  // a barra segmentada das chances (o texto ao lado diz o mesmo)
  function harasBarraHtml(rars, classe) {
    return '<span class="' + classe + '" aria-hidden="true">' + rars.map(function (r) {
      return '<i class="haras-rar--' + esc(r.id) + '" style="width:' + (r.p * 100).toFixed(1) + '%"></i>';
    }).join('') + '</span>';
  }
  // a mini previsão de um parceiro: a barra das chances de raridade e, embaixo, a mais alta delas
  function harasMiniHtml(odds) {
    var m = harasMelhor(odds), rars = harasRaridades(odds), r = rars.filter(function (x) { return x.id === m.id; })[0];
    return '<span class="haras-mini">' + harasBarraHtml(rars, 'haras-mini-barra') + '<span>' + esc(GD.RARITIES[r.id].name + ' ' + r.txt) + '</span></span>';
  }
  // uma linha da lista. o: { acao, kind, id, on, fim (HTML da direita), motivo (indisponível: a linha apagada) }
  function harasLinhaHtml(h, o) {
    return '<button type="button" class="haras-linha" data-acao="' + o.acao + '"' + (o.kind ? ' data-kind="' + o.kind + '"' : '') +
        ' data-id="' + esc(o.id) + '" aria-pressed="' + !!o.on + '"' + indisponivel(o.motivo) + '>' +
      portraitHtml(h, { selo: true, tamanho: 'pequeno', parado: true }) +
      '<span class="haras-linha-meio"><span class="haras-linha-nome"><b>' + esc(h.name) + '</b>' + sexoIconeHtml(h.sex) + '</span>' +
        '<span class="haras-linha-meta">' + rarityHtml(h.rarity) + estrelasHtml(h.grau) + iconHtml(h.element) + '<span class="sr">' + esc(elementOf(h.element).name) + '</span></span></span>' +
      '<span class="haras-linha-fim">' + o.fim + '</span></button>';
  }
  function harasMeuHtml() {
    var H = ui.haras, troca = H.mode === 'troca';
    return '<div class="haras-lista">' + state.mounts.map(function (o) {
      var pode = troca || o.breedLeft >= 1;
      return harasLinhaHtml(o, { acao: 'haras-mine', id: o.uid, on: o.uid === H.mine, motivo: pode ? '' : 'Sem cruzas restantes.',
        fim: (o.uid === state.activeId ? '<span class="badge-ativa">Ativa</span>' : '') +
          (troca ? '' : pode ? '<span>cruzas ' + harasCruzasHtml(o, 'role="img" aria-label="' + o.breedLeft + ' de ' + harasCruzasMax(o) + '"') + '</span>' : '<span>sem cruzas</span>') });
    }).join('') + '</div>';
  }
  function harasParceiroHtml(mine) {
    var H = ui.haras, troca = H.mode === 'troca', aluguel = H.tab === 'aluguel', sel = H.partner;
    var lista = (aluguel ? rentalList(mine) : ownPartnerList(mine, H.mode)).map(function (h) {
      var odds = mine.sex === 'f' ? BRD.odds(mine, h) : BRD.odds(h, mine);
      return { h: h, id: aluguel ? h.id : h.uid, preco: troca ? BR.exchange : aluguel ? BRD.rentalPrice(h) : BR.ownRegistration, odds: odds, melhor: harasMelhor(odds) };
    });
    lista.sort(H.ord === 'chance' ? function (a, b) {
      return BRD.RARITY_IDS.indexOf(b.melhor.id) - BRD.RARITY_IDS.indexOf(a.melhor.id) || b.melhor.p - a.melhor.p;
    } : function (a, b) { return a.preco - b.preco; });
    var aba = function (id, txt) { return '<button type="button" data-acao="haras-tab" data-id="' + id + '" aria-pressed="' + (H.tab === id) + '">' + txt + '</button>'; };
    return '<div class="haras-filtro">' + (troca ? '' : '<div class="haras-seg" role="group" aria-label="Parceiros">' + aba('aluguel', 'Aluguel') + aba('minhas', 'Minhas') + '</div>') +
        '<button type="button" class="haras-ord" data-acao="haras-ord">Ordem: ' + (H.ord === 'chance' ? 'chance' : 'preço') + ' ⇅</button></div>' +
      (lista.length ? '<div class="haras-lista">' + lista.map(function (x) {
        var kind = aluguel ? 'rent' : 'own', caro = !podeGastar(x.preco);
        return harasLinhaHtml(x.h, { acao: 'haras-partner', kind: kind, id: x.id, on: !!sel && sel.kind === kind && sel.id === x.id,
          fim: ouroHtml(x.preco, caro ? 'ouro--caro' : '') + (caro ? '<span class="sr">, falta Ouro</span>' : '') + harasMiniHtml(x.odds) });
      }).join('') + '</div>'
        : '<p class="haras-lista-vazia">' + (aluguel ? 'Nenhum reprodutor de aluguel.' : 'Nenhum cavalo seu de sexo oposto ' + (troca ? 'no estábulo.' : 'com cruzas restantes.')) + '</p>');
  }
  // outra aba ou outra ordem: o conteúdo novo da gaveta começa do alto
  function harasListaNova() {
    rerenderKeepScroll();
    var c = gavetaCorpo();
    if (c) c.el.scrollTop = 0;
  }
  // a gaveta id do Haras, ou '' (sem gaveta, ou sem o que listar)
  function harasUmaGavetaHtml(id, P, opts) {
    if (id === 'haras-meu') return gavetaHtml(id, 'Qual cavalo seu?', harasMeuHtml(), opts);
    if (id === 'haras-parceiro' && P.mine) return gavetaHtml(id, 'Escolha ' + harasFaltaTxt(P.mine) + ' de ' + P.mine.name, harasParceiroHtml(P.mine), opts);
    if (id === 'haras-detalhes' && P.f && P.m) return gavetaHtml(id, 'Detalhes do potro previsto', harasDetalhesHtml(P), opts);
    return '';
  }
  // no celular, a folha aberta; no PC, o painel da direita, sempre com alguma coisa: a gaveta pedida, com o botão que volta
  // à lista, ou a lista de parceiros (sem cavalo que possa cruzar não há a quem dar parceiro: a dos seus)
  function harasGavetaHtml(P) {
    var id = ui.gaveta && ui.gaveta.id, padrao = P.mine ? 'haras-parceiro' : 'haras-meu';
    if (!colunaFixa()) return harasUmaGavetaHtml(id, P);
    var pedida = id && id !== padrao ? harasUmaGavetaHtml(id, P, { fixa: true, voltar: '‹ Parceiros' }) : '';
    if (!pedida) ui.gaveta = null;   // no PC, ui.gaveta é só o que está no lugar da lista
    return pedida || harasUmaGavetaHtml(padrao, P, { fixa: true });
  }

  // D8: a Sorte do par (genética) já está nas chances; a linha diz até quantos pontos ela move (com pais
  // Lendários ou ★★★ não há para onde subir)
  function harasSorteHtml(s) {
    var teto = GD.ECONOMY.breeding.sortePP, pp = Math.round(teto * s * 10) / 10;
    return '<b>' + esc('Sorte dos pais: ' + (pp > 0 ? 'até +' + statNum2(pp) + (pp >= 2 ? ' pontos' : ' ponto') : 'sem efeito')) + '</b>' +
      esc(' para subir de raridade e de estrela (o máximo é +' + teto + ', com Sorte 31 de genética nos dois pais). Já está nos números.');
  }

  // o que o potro pode herdar do casal: { els (elementos possíveis), cands (ids das skills), corceis (pais Corcel) }
  function harasHeranca(P) {
    var els = P.f.element === P.m.element ? [P.f.element] : [P.f.element, P.m.element], cands = [];
    els.forEach(function (e) {
      BRD.skillCandidates(P.f, P.m, e).forEach(function (id) { if (cands.indexOf(id) < 0) cands.push(id); });
    });
    return { els: els, cands: cands, corceis: (BRD.isCorcel(P.f) ? 1 : 0) + (BRD.isCorcel(P.m) ? 1 : 0) };
  }

  // as estrelas do potro contando subir e descer de raridade: [★, ★★, ★★★] em % inteiros. A mesma conta no cartão e em Detalhes
  function harasEstrelasPct(g) { return pctRound([g[1] * 100, g[2] * 100, g[3] * 100]); }
  // O cartão "Potro previsto": as chances do casal, antes de pagar. Só mostra (Breed.odds e Breed.grauTotal, sem RNG); o
  // resto está na gaveta de Detalhes
  function harasPrevistoHtml(P) {
    var cheio = !!(P.f && P.m), miolo;
    if (!cheio) {
      miolo = '<div class="haras-prev-vazio"><span class="haras-vulto-q" aria-hidden="true">?</span><p>' +
        (P.mine ? 'Escolha ' + harasFaltaTxt(P.mine) + ': as chances de raridade, estrelas, elemento e skills do potro aparecem aqui, antes de pagar.'
          : 'As chances do potro aparecem aqui quando houver um casal.') + '</p></div>';
    } else {
      var rars = harasRaridades(BRD.odds(P.f, P.m)), g = BRD.grauTotal(P.f, P.m), H = harasHeranca(P), n = H.cands.length;
      var est = [g[1], g[2], g[3]], gp = harasEstrelasPct(g), top = est.indexOf(Math.max.apply(null, est));
      miolo = '<h3 class="haras-prev-rot">Raridade do potro</h3>' + harasBarraHtml(rars, 'haras-barra') +
        '<div class="haras-legenda">' + rars.map(function (r) {
          return '<span><i class="haras-rar--' + esc(r.id) + '" aria-hidden="true"></i>' + esc(GD.RARITIES[r.id].name + ' ' + r.txt) + '</span>';
        }).join('') + '</div>' +
        '<h3 class="haras-prev-rot">Estrelas</h3><div class="haras-prev-estrelas">' + gp.map(function (p, i) {
          var ic = '';
          for (var k = 0; k <= i; k++) ic += iconeHtml('ui-estrela', '★', 16);
          return '<span class="haras-ficha' + (i === top ? ' haras-ficha--top' : '') + '"><span class="estrelas" role="img" aria-label="' + (i + 1) + ' de 3 estrelas">' + ic + '</span>' + p + '%</span>';
        }).join('') + '</div>' +
        '<div class="haras-prev-extra"><span class="haras-ficha">' + esc(H.els.map(function (e) { return elementOf(e).name; }).join(' ou ')) + '</span>' +
          '<span class="haras-ficha">' + (n ? 'pode herdar ' + n + (n === 1 ? ' skill' : ' skills') : 'sem skill para herdar') + '</span>' +
          (H.corceis ? '<span class="haras-ficha">' + corcelHtml() + '</span>' : '') + '</div>';
    }
    return '<section class="estb-cartao haras-previsto" aria-labelledby="t-previsto"><div class="haras-prev-cab"><h2 id="t-previsto">Potro previsto</h2>' +
      (cheio ? '<button type="button" class="haras-det-btn" data-acao="gaveta-abrir" data-id="haras-detalhes">Detalhes ›</button>' : '') + '</div>' +
      '<div class="haras-prev-miolo">' + miolo + '</div></section>';
  }

  // ---- a gaveta "Detalhes do potro previsto" (haras-detalhes): a conta por extenso, em três abas ----
  var HARAS_DET = [['chances', 'Chances', harasDetChancesHtml], ['heranca', 'Herança', harasDetHerancaHtml], ['aparencia', 'Aparência', harasDetAparenciaHtml]];
  function harasDetalhesHtml(P) {
    var atual = HARAS_DET.filter(function (a) { return a[0] === ui.haras.detAba; })[0] || HARAS_DET[0];
    return '<div class="calc"><div class="haras-det-abas" role="group" aria-label="Detalhes">' + HARAS_DET.map(function (a) {
      return '<button type="button" data-acao="haras-det-aba" data-id="' + a[0] + '" aria-pressed="' + (a === atual) + '">' + a[1] + '</button>';
    }).join('') + '</div><div class="haras-det">' + atual[2](P) + '</div></div>';
  }
  function harasDetChancesHtml(P) {
    var o = BRD.odds(P.f, P.m), E = GD.ECONOMY.breeding, rf = GD.RARITIES[P.f.rarity], rm = GD.RARITIES[P.m.rarity];
    var bars = harasRaridades(o).map(function (r) {
      return '<div class="calc-linha"><span>' + esc(GD.RARITIES[r.id].name + ' ' + r.txt) + '</span>' +
        '<span class="calc-barra calc-barra--' + esc(r.id) + '"><i style="width:' + (r.p * 100).toFixed(1) + '%"></i></span></div>';
    }).join('');
    // estrelas do potro com o mesmo selo das fichas, cada um preso ao seu número ou à pontuação (HTML pronto: o texto passa por esc)
    var par = function (n, txt) { return '<span class="calc-par">' + estrelasHtml(n) + esc(txt) + '</span>'; };
    var tres = function (g) {
      return harasEstrelasPct(g).map(function (p, i) { return par(i + 1, ' ' + p + '%'); }).join(' · ');
    };
    var total = esc('No total, contando subir e descer de raridade: ') + tres(BRD.grauTotal(P.f, P.m));
    // a base da conta é a menor raridade dos dois (breed.js): com pais de raridades diferentes, a frase diz qual é
    var base = P.f.rarity === P.m.rarity ? 'Se a raridade ficar igual à dos pais: '
      : 'Se o potro nascer ' + (rf.order < rm.order ? rf : rm).name + ', a menor raridade dos pais: ';
    var grau = esc(base) + tres(o.grau) + esc('. Se o potro subir de raridade, nasce com ') + par(o.rarityUpGrau, ';') +
      esc(' se descer, com ') + par(o.rarityDownGrau, '.') + esc(' As estrelas multiplicam os pontos livres do treino.');
    return '<h4>Raridade</h4><div class="calc-barras">' + bars + '</div>' +
      '<p>Mítico não nasce de cruzamento.</p>' +
      '<h4>Estrelas</h4><p>' + total + '</p>' +
      '<p>' + grau + '</p>' +
      '<h4>O que move as chances</h4><p><b>' + esc('Nível dos pais: ' + Math.round(o.L * 100) + '% do máximo.') + '</b>' +
        esc(' Chega a 100% com os dois no nível ' + E.levelSaturation + '; a égua pesa mais (' + Math.round(E.mareWeight * 100) + '%).') + '</p>' +
      '<p class="calc-sorte">' + harasSorteHtml(o.sorte) + '</p>';
  }
  function harasDetHerancaHtml(P) {
    var H = harasHeranca(P), cands = H.cands, nc = H.corceis;
    var elName = function (e) { return elementOf(e).name; };
    var elTxt = 'Elemento: ' + (H.els.length === 1 ? elName(H.els[0]) : elName(H.els[0]) + ' ou ' + elName(H.els[1]) + ' (50/50)');
    var skTxt = 'Pode herdar: ' + (cands.length
      ? cands.map(function (id) { return GD.SKILLS[id] ? GD.SKILLS[id].name : id; }).join(', ')
      : 'nenhuma skill dos pais');
    // garantia real = min(g, candidatas), e o corte nas vagas da raridade do potro ainda vale
    var nMax = Math.min(2, cands.length), nTxt;
    if (nc === 1 && nMax === 2) nTxt = '1 skill (50% de chance de 2)';
    else { var nG = Math.min(nc, cands.length); nTxt = nG + (nG === 1 ? ' skill' : ' skills'); }
    var corcel = !nc ? '' : '<p class="corcel">' + corcelHtml() + esc(cands.length
      ? ': herança garantida de até ' + nTxt + ' dos pais (limitado às vagas da raridade do potro)'
      : ', mas nenhuma skill herdável') + '</p>';
    var genTxt = 'Genética: metade herdada. Cada status tem ' + Math.round(BRD.TUNING.potInherit * 100) +
      '% de chance de vir de um dos pais (meio a meio entre os dois); senão, nasce sorteada de 0 a 31.';
    return '<p>' + esc(elTxt) + '</p><p>' + esc(skTxt) + '</p>' + corcel + '<p>' + esc(genTxt) + '</p>';
  }
  function harasDetAparenciaHtml(P) {
    var pai = function (h) { return '<p class="marcas-linha">' + esc(h.name + ' · ' + pelagemTexto(h) + ' · ' + porteTexto(h) + ' · ' + marcasTexto(h)) + '</p>'; };
    // porte do potro (parte 2b): o de um dos pais (na ordem de GameData.PORTES.valores) ou, com a mutação, qualquer um
    var pf = BRD.porteDe(P.f.porte, P.f.templateId, P.f.uid || P.f.id), pm = BRD.porteDe(P.m.porte, P.m.templateId, P.m.uid || P.m.id);
    var porteTxt = 'Porte do potro: ' + GD.PORTES.valores.filter(function (p) { return p === pf || p === pm; })
      .map(function (p) { return GD.PORTES.nomes[p]; }).join(' ou ') +
      ' (' + Math.round(GD.PORTES.mutacao * 100) + '% de chance de mutação)';
    return '<p>' + esc(P.f.name) + ' (' + sexoHtml('f') + ') × ' + esc(P.m.name) + ' (' + sexoHtml('m') + ')</p>' +
      pai(P.f) + pai(P.m) + '<p>' + esc(porteTxt) + '</p>';
  }

  // ---- O nascimento: o potro já está pago, sorteado e gravado; daqui em diante só se mostra ----
  // ui.haras.nasc = { uid (o do potro), pais (clones: na Troca os dois já saíram do estábulo), troca, odds (as chances que o
  // casal tinha), t0, revelado }. A revelação, em ms desde t0: o vulto, o clarão, a cor (debaixo do clarão) e o fim, quando
  // o cartão e os botões aparecem
  var HARAS_NASC = { clarao: 700, cor: 830, fim: 1500 }, harasNascTimer = 0;
  function harasNascVulto(N) { return !N.revelado && window.performance.now() - N.t0 < HARAS_NASC.cor; }
  // P: o casal que acabou de cruzar. Chamada só depois de o gravaGasto dar certo
  function harasNasce(P, potro, troca) {
    var N = ui.haras.nasc = { uid: potro.uid, pais: [clone(P.mine), clone(P.partner)], troca: troca, odds: BRD.odds(P.f, P.m), t0: window.performance.now(), revelado: reduced() };
    ui.haras.result = potro.uid; ui.haras.partner = null; ui.gaveta = null;
    rerenderKeepScroll();
    try { window.scrollTo(0, 0); } catch (e) { /* ignora */ }   // o palco à vista
    N.t0 = window.performance.now();   // conta com a cena já desenhada: num aparelho lento o vulto não some antes de aparecer
    window.clearTimeout(harasNascTimer);
    if (N.revelado) harasNascFoco();
    else harasNascTimer = window.setTimeout(function () { if (ui.haras && ui.haras.nasc === N) harasRevela(); }, HARAS_NASC.fim);
  }
  // o fim da revelação (sozinha ou com um toque no palco): a mesma tela que o renderHaras faz com revelado
  function harasRevela() {
    var N = ui.haras && ui.haras.nasc;
    if (!N || N.revelado) return;
    N.revelado = true;
    window.clearTimeout(harasNascTimer);
    var tela = ui.screen === 'haras' && telaEl.querySelector('.haras-tela--nascendo');
    if (!tela) return;
    tela.classList.remove('haras-tela--nascendo');
    tela.querySelector('.haras-palco').removeAttribute('data-acao');
    var br = tela.querySelector('.haras-brilho');
    if (br) br.parentNode.removeChild(br);
    telaItems.forEach(function (it) { if (it.haras) it.draw(it.t || 0); });
    harasNascFoco();
  }
  // o botão que gastou saiu da tela: o foco solto vai para o "Nasceu X!" (o leitor de tela o diz)
  function harasNascFoco() {
    var a = document.activeElement, h = document.getElementById('t-nasceu');
    if (h && (!a || a === document.body)) { try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } }
  }
  // de onde veio cada skill do potro, comparando com as dos pais
  function harasSkillOrigem(id, N) {
    var de = N.pais.filter(function (p) { return (p.skills || []).indexOf(id) >= 0; });
    return !de.length ? 'nova' : de.length > 1 ? 'dos dois pais' : de[0].sex === 'f' ? 'da mãe' : 'do pai';
  }
  // o cartão do potro (a faixa "Nasceu X!" fica no palco)
  function harasNascHtml(N) {
    var foal = mountByUid(N.uid), rars = harasRaridades(N.odds), antes = 0, saiu = null, x = 0;
    rars.forEach(function (r) { if (r.id === foal.rarity) { saiu = r; x = antes + r.p / 2; } antes += r.p; });
    var ficha = function (txt) { return '<span class="haras-ficha">' + txt + '</span>'; };
    var skills = [ficha(esc(RS.typeSkill(foal).name) + ' · do elemento')].concat(foal.skills.map(function (id) {
      return ficha(esc(GD.SKILLS[id] ? GD.SKILLS[id].name : id) + ' · ' + harasSkillOrigem(id, N));
    }));
    var nomes = N.pais.map(function (p) { return '<b>' + esc(p.name) + '</b>'; });
    var pais = N.troca ? nomes.join(' e ') + ' deixaram o estábulo.' : 'Pais: ' + N.pais.map(function (p, i) {
      var n = p.breedLeft;
      return nomes[i] + ' (' + (!p.uid ? 'aluguel' : n > 0 ? (n === 1 ? 'resta 1 cruza' : 'restam ' + n + ' cruzas') : 'sem cruzas agora') + ')';
    }).join(' e ') + '.';
    return '<section class="estb-cartao haras-previsto haras-nasc" aria-labelledby="t-potro"><div class="haras-prev-cab"><h2 id="t-potro"><span>' + esc(foal.name) + '</span>' + sexoIconeHtml(foal.sex) + '</h2>' +
        rarityHtml(foal.rarity) + estrelasHtml(foal.grau) + '</div><div class="haras-prev-miolo">' +
        '<h3 class="haras-prev-rot">Onde caiu nas chances</h3><div class="haras-marcada">' + harasBarraHtml(rars, 'haras-barra') +
          (saiu ? '<i class="haras-marca" aria-hidden="true" style="left:' + (x * 100).toFixed(1) + '%"></i>' : '') + '</div>' +
        '<div class="haras-legenda haras-nasc-chance"><span><i class="haras-rar--' + esc(foal.rarity) + '" aria-hidden="true"></i>' + esc(GD.RARITIES[foal.rarity].name + (saiu ? ' · tinha ' + saiu.txt + ' de chance' : '')) + '</span></div>' +
        '<div class="haras-prev-extra">' + ficha(iconHtml(foal.element) + esc(elementOf(foal.element).name)) + ficha('Nv ' + esc(foal.level)) +
          ficha('cruzas ' + harasCruzasHtml(foal, 'role="img" aria-label="' + foal.breedLeft + ' de ' + harasCruzasMax(foal) + '"')) +
          ficha('Porte ' + esc(GD.PORTES.nomes[BRD.porteDe(foal.porte, foal.templateId, foal.uid)])) + '</div>' +
        '<h3 class="haras-prev-rot">Skills</h3><div class="haras-prev-extra">' + skills.join('') + '</div>' +
        '<p class="haras-nasc-txt">' + esc(pelagemNome(foal) + ' · ' + marcasTexto(foal).toLowerCase()) + '</p><p class="haras-nasc-txt">' + pais + '</p>' +
      '</div></section>';
  }
  // a barra do nascimento, com os três botões
  function harasNascAcaoHtml(N) {
    var foal = mountByUid(N.uid), ativa = foal.uid === state.activeId;
    return '<div class="barra-acao haras-acao haras-acao--nasc">' +
        '<button type="button" class="btn btn--grande estb-verde" data-acao="haras-ficha">Ver a ficha de ' + esc(foal.name) + '</button>' +
        '<button type="button" class="btn" data-acao="haras-ativar"' + (ativa || state.pending ? ' disabled' : '') + '>' + (ativa ? 'É a ativa ✓' : 'Tornar ativa') + '</button>' +
        '<button type="button" class="btn" data-acao="haras-denovo">Cruzar de novo</button></div>';
  }

  // Quem está no palco: { meu, par, vulto, nasc }. Sem parceiro escolhido, vulto é o cavalo que empresta a forma ao lugar
  // vazio (o 1º candidato de aluguel ou, sem nenhum, o próprio); no nascimento, meu é o potro (e o vulto, até a cor
  // chegar) e os pais estão no nasc
  function harasCena() {
    var N = ui.haras && ui.haras.nasc, foal = N ? mountByUid(N.uid) : null;
    if (foal) return { meu: foal, par: null, vulto: harasNascVulto(N) ? foal : null, nasc: N };
    var P = harasPair();
    return { meu: P.mine, par: P.partner, vulto: P.mine && !P.partner ? rentalList(P.mine)[0] || P.mine : null, nasc: null };
  }
  // a 2ª linha da plaquinha
  function harasPlacaSub(h, aluguel) {
    var nv = 'Nv ' + esc(h.level) + ' · ';
    if (ui.haras.mode === 'troca') return nv + 'sai na troca';
    if (aluguel) return nv + 'aluguel ' + ouroHtml(BRD.rentalPrice(h));
    return nv + 'cruzas ' + harasCruzasHtml(h, 'aria-hidden="true"');
  }
  var HARAS_GAVETA = { meu: 'haras-meu', par: 'haras-parceiro' };   // a gaveta que cada lado do palco abre
  function harasPlacaHtml(lado, h, falta) {
    var ini = '<button type="button" class="haras-placa haras-placa--' + lado + (h ? '' : ' haras-placa--vazia') + '" data-lado="' + lado + '" data-acao="gaveta-abrir" data-id="' + HARAS_GAVETA[lado] + '" aria-label="';
    if (!h) return ini + 'Escolher ' + falta + '"><span class="haras-placa-nome">＋ Escolher ' + falta + '</span><small>toque aqui</small></button>';
    var aluguel = !h.uid, troca = ui.haras.mode === 'troca';
    var rot = (lado === 'meu' ? 'Trocar o seu cavalo: ' : h.sex === 'f' ? 'Trocar a parceira: ' : 'Trocar o parceiro: ') + h.name + ', ' + sexoNomeTxt(h.sex) + ', nível ' + h.level +
      (troca ? ', sai na troca' : aluguel ? ', aluguel de ' + fmt(BRD.rentalPrice(h)) + ' de Ouro' : ', cruzas restantes: ' + h.breedLeft);
    var nome = '<b>' + esc(h.name) + '</b>' + sexoIconeHtml(h.sex), ic = '<span aria-hidden="true">⇄</span>';
    return ini + esc(rot) + '"><span class="haras-placa-nome">' + (lado === 'meu' ? nome + ic : ic + nome) + '</span><small>' + harasPlacaSub(h, aluguel) + '</small></button>';
  }
  // o interruptor Cruzar | Troca, no canto do palco; com a Troca ligada fica vermelho
  function harasModoHtml() {
    var troca = ui.haras.mode === 'troca';
    return '<div class="haras-seg haras-modo' + (troca ? ' haras-modo--perigo' : '') + '" role="group" aria-label="Modo">' +
      '<button type="button" data-acao="haras-mode" data-id="cruzar" aria-pressed="' + !troca + '">Cruzar</button>' +
      '<button type="button" data-acao="haras-mode" data-id="troca" aria-pressed="' + troca + '">Troca</button></div>';
  }
  // a faixa de três passos, só enquanto falta escolher o par (só leitura: a plaquinha e o motivo dizem o mesmo)
  function harasPassosHtml(P) {
    if (!P.mine || P.partner) return '';
    return '<div class="haras-passos" aria-hidden="true"><b class="ok"><i>✓</i>Seu cavalo</b><u></u>' +
      '<b class="agora"><i>2</i>' + (P.mine.sex === 'f' ? 'Parceiro' : 'Parceira') + '</b><u></u>' +
      '<b><i>3</i>' + (ui.haras.mode === 'troca' ? 'Trocar' : 'Cruzar') + '</b></div>';
  }
  // o que cada problema diz na barra e os atalhos dele ([ação, rótulo]); 'sem-par' e 'cruzas' ficam na linha do motivo.
  // semTroca: um aviso de cima já traz o "Usar a Troca"
  function harasAvisoHtml(p, P, semTroca) {
    var usar = ['haras-usar-troca', 'Usar a Troca'], txt = p.txt, bts = [];
    if (p.cod === 'pareo') { txt += '.'; bts = [['haras-pareo', 'Ir ao páreo']]; }
    else if (p.cod === 'sem-meu') { txt = 'Nenhum cavalo seu pode cruzar agora (sem cruzas restantes).'; bts = [usar]; }
    else if (p.cod === 'cheio') {
      txt = 'Estábulo cheio (' + state.mounts.length + '/' + state.stableSlots + '): o potro precisa de uma vaga.';
      bts = precoVaga() == null ? [usar] : [['haras-vaga', 'Abrir vaga'], usar];   // no máximo de vagas não há o que abrir
    } else if (p.cod === 'ouro') txt = 'Falta Ouro: você tem ' + fmt(state.gold) + ' e isto custa ' + fmt(P.price) + '.';
    if (semTroca) bts = bts.filter(function (b) { return b !== usar; });
    return '<div class="aviso"><span id="haras-aviso-' + p.cod + '">' + esc(txt) + '</span>' + (bts.length ? '<div class="haras-atalhos">' : '') + bts.map(function (b) {
      return '<button type="button" class="btn btn--pequeno" data-acao="' + b[0] + '">' + b[1] + '</button>';
    }).join('') + (bts.length ? '</div>' : '') + '</div>';
  }
  // a pergunta da Troca diz o que se perde (H10): os dois pais, o treino AFK e quem fica como ativa
  function harasConfirmaHtml(P) {
    var dois = [P.mine, P.partner], uids = dois.map(function (h) { return h.uid; });
    var treina = state.afk.vagas.some(function (v) { return !!v.uid && uids.indexOf(v.uid) >= 0; });
    return '<div class="confirma" role="group" aria-label="Confirmar a troca"><p>' +
      dois.map(function (h) { return '<b>' + esc(h.name) + ' (Nv ' + esc(h.level) + ')</b>'; }).join(' e ') +
      ' saem do estábulo para sempre e viram um potro de nível 1.' +
      (treina ? ' O treino deles para; o que renderam fica no baú.' : '') +
      (uids.indexOf(state.activeId) >= 0 ? ' O potro passa a ser a sua montaria ativa.' : '') + '</p>' +
      '<button type="button" class="btn btn--pequeno btn--perigo" data-acao="troca-sim">Sim, trocar</button>' +
      '<button type="button" class="btn btn--pequeno" data-acao="troca-nao">Cancelar</button></div>';
  }
  // A barra de ação, presa acima das abas: os avisos, o botão com o preço e a linha do que muda. Botão apagado nunca fica
  // sem motivo à vista: um aviso em cima ou a linha embaixo
  function harasAcaoHtml(P) {
    var troca = ui.haras.mode === 'troca', probs = harasProblemas(P), motivo = '', avisos = '', porque = [];
    function tem(cod) { return probs.some(function (p) { return p.cod === cod; }); }
    probs.forEach(function (p) {
      if (p.cod === 'sem-par' || p.cod === 'cruzas') return;
      avisos += harasAvisoHtml(p, P, avisos.indexOf('haras-usar-troca') >= 0);
      porque.push('haras-aviso-' + p.cod);
    });
    if (troca && ui.haras.confirmTroca && !probs.length) return '<div class="barra-acao haras-acao">' + harasConfirmaHtml(P) + '</div>';
    if (tem('sem-par')) motivo = 'Falta escolher ' + harasFaltaTxt(P.mine) + '.';
    else if (tem('cruzas')) motivo = 'Uma das montarias não pode mais cruzar';
    else if (!probs.length && troca) motivo = 'Os dois pais saem; o potro fica com a vaga de um deles.';
    else if (!probs.length) {
      var n = state.mounts.length, s = state.stableSlots;
      motivo = 'Gasta 1 cruza de ' + P.mine.name + ' (fica com ' + (P.mine.breedLeft - 1) + ')' + (P.kind === 'own' ? ' e 1 de ' + P.partner.name : '') +
        ' · vaga ' + n + '/' + s + ' → ' + (n + 1) + '/' + s;
    }
    if (motivo) porque.push('haras-motivo');   // os avisos e a linha: o que o leitor de tela diz do botão apagado
    return '<div class="barra-acao haras-acao">' + avisos +
      '<button type="button" class="btn btn--grande ' + (troca ? 'btn--perigo" data-acao="troca"' : 'estb-verde" data-acao="cruzar"') + (probs.length ? ' disabled aria-describedby="' + porque.join(' ') + '"' : '') + '>' +
        (troca ? 'Trocar os dois por um potro' : 'Cruzar') + (P.price != null ? ' · ' + ouroHtml(P.price) : '') + '</button>' +
      (motivo ? '<p class="motivo motivo--fixo" id="haras-motivo">' + esc(motivo) + '</p>' : '') + '</div>';
  }
  // O palco do casal (Haras, proposta A): o pasto do Estábulo com os dois pais de frente um para o outro (drawHaras). O h1
  // fica só para o leitor de tela; o Voltar diz para onde volta (ui.harasDe). Sobre cada cavalo, um botão transparente com o
  // mesmo destino da plaquinha dele, só para o toque (o teclado e o leitor de tela usam a plaquinha); posto pelo harasPoe
  function harasPalcoHtml() {
    var c = harasCena(), N = c.nasc, html = '';
    if (N) {
      // o toque no palco pula a revelação; o clarão retoma de onde estava se a tela for desenhada de novo no meio dela
      html = (N.revelado ? '' : '<span class="haras-brilho" aria-hidden="true" style="animation-delay:' + Math.round(HARAS_NASC.clarao - (window.performance.now() - N.t0)) + 'ms"></span>') +
        '<h2 class="haras-nasceu" id="t-nasceu" tabindex="-1">Nasceu ' + esc(c.meu.name) + '!</h2>';
    } else if (c.meu) {
      // as plaquinhas antes: é nelas (o 1º botão com a ação e o id) que o foco volta quando a gaveta fecha
      html = harasPlacaHtml('meu', c.meu) + harasPlacaHtml('par', c.par, c.meu.sex === 'f' ? 'parceiro' : 'parceira') +
        ['meu', 'par'].map(function (l) { return '<button type="button" class="haras-toque" data-lado="' + l + '" data-acao="gaveta-abrir" data-id="' + HARAS_GAVETA[l] + '" tabindex="-1" aria-hidden="true"></button>'; }).join('') +
        (c.vulto ? '<span class="haras-interroga" aria-hidden="true">?</span>' : '');
    }
    return '<div class="haras-palco"' + (N && !N.revelado ? ' data-acao="haras-pular"' : '') + '><h1 class="titulo titulo--tela sr" id="t-haras" tabindex="-1" data-foco>Haras</h1>' +
      '<button type="button" class="haras-voltar" data-acao="haras-voltar">‹ ' + ((ui.harasDe || ui.tab) === 'estabulo' ? 'Estábulo' : 'Rancho') + '</button>' + (N ? '' : harasModoHtml()) +
      '<canvas class="haras-cena" data-haras-cena aria-hidden="true"></canvas>' +
      (!N && ui.haras.mode === 'troca' ? '<p class="haras-fita">Na Troca os dois pais saem do estábulo</p>' : '') + html + '</div>';
  }

  function renderHaras() {
    var N = harasNormalize().nasc, pc = colunaFixa();
    var ini = '<section class="tela tela--larga haras-tela' + (pc ? ' haras-tela--pc' : '') + (N ? ' haras-tela--nasc' : '') + (N && !N.revelado ? ' haras-tela--nascendo' : '') + '" aria-labelledby="t-haras">' + (pc ? '<div class="haras-coluna">' : '') + harasPalcoHtml(), fimCol = pc ? '</div>' : '';
    // no nascimento do PC, o cartão vai para a coluna da direita
    if (N) return ini + noticeHtml() + (pc ? harasNascAcaoHtml(N) + fimCol + harasNascHtml(N) : harasNascHtml(N) + harasNascAcaoHtml(N)) + '</section>';
    var P = harasPair(), acao = harasAcaoHtml(P);
    // no PC, a barra alta (um aviso ou a confirmação da Troca) toma a altura do cartão (game.css, .haras-tela--cheia)
    if (pc && /class="(aviso|confirma)"/.test(acao)) ini = ini.replace('haras-tela--pc', 'haras-tela--pc haras-tela--cheia');
    return ini + harasPassosHtml(P) + noticeHtml() + harasPrevistoHtml(P) + acao + fimCol + harasGavetaHtml(P) + '</section>';
  }

  // gera o potro já com o Ouro debitado; nunca chamada sem validar antes
  function harasFoal(P) {
    var foal = BRD.foal({ f: P.f, m: P.m, seedBase: state.seedBase, breedCounter: state.breedCounter, nextUid: state.nextUid });
    foal.equip = GR.emptyEquip();   // entra no estábulo sem peças (Breed.foal não sabe de equipamento)
    foal.alloc = zeroAlloc();       // e sem pontos distribuídos (nasce no nível 1: nenhum ponto livre)
    foal.respecFree = true;         // com a primeira redistribuição grátis, como todo cavalo (bloco 1b §9)
    foal.felicidade = AF.FEL.inicial;   // felicidade (spec 2026-12-09): o potro nasce com 50, carimbo = agora
    foal.felicidadeMin = agoraMin();
    state.nextUid += 1;
    state.breedCounter += 1;
    return foal;
  }

  // ===========================================================================
  // Equipamento (por montaria): equipar/tirar, melhorar com Pedras Negras, vender e trava parcial
  // ===========================================================================
  // cópia do equip da montaria com um slot trocado (uid ou null)
  function equipWith(mount, slot, uid) {
    var e = {}, cur = mount.equip || {};
    GR.SLOTS.forEach(function (s) { e[s] = cur[s] || null; });
    e[slot] = uid;
    return e;
  }
  // O equipamento só vale no treino AFK: não mexe no Poder nem na sala aberta, então equipar, tirar e melhorar não têm
  // trava de páreo (as travas de quando a peça entrava no Poder saíram com o equipamento de PVE).
  function rarityRank(id) {
    var def = GR.piece(id);
    return def && GD.RARITIES[def.rarity] ? GD.RARITIES[def.rarity].order : -1;
  }
  // peças do slot no inventário (não equipadas em nenhuma montaria), da raridade maior para a menor e por +N
  function freePieces(slot) {
    return state.items.filter(function (it) {
      var def = GR.piece(it.id);
      return def && def.slot === slot && !isEquipped(it.uid);
    }).sort(function (a, b) { return (rarityRank(b.id) - rarityRank(a.id)) || (b.plus - a.plus); });
  }
  // Os mods de UMA peça, pelo mesmo cálculo da simulação (Gear.resolve: main + plus × plusStep no principal);
  // a tela nunca refaz a conta. Peça sozinha não forma conjunto, então só entram principal e secundário.
  function pieceMods(id, plus) {
    var equip = {};
    equip[GR.piece(id).slot] = 'x';
    return GR.resolve({ equip: equip }, { x: { uid: 'x', id: id, plus: plus } }).mods;
  }
  // valor de status para a tela: inteiro sem casa ("8"), meio ponto com uma casa e vírgula ("4,5")
  function statNum(v) {
    var r = Math.round(v * 10) / 10;
    return r === Math.floor(r) ? String(r) : String(r).replace('.', ',');
  }
  var FARM_ROT = { material: 'material', xp: 'XP', raro: 'drop raro', trofeu: 'troféu', ouro: 'Ouro do treino' };
  function linhaTxt(l) { return '+' + l.valor + '% ' + FARM_ROT[l.tipo]; }
  // "+2,65 EST" e as linhas de farm da peça ("+7% XP, +15% troféu")
  function pieceModsText(item) {
    var def = GR.piece(item.id), info = GD.GEAR_SLOT_INFO[def.slot], mods = pieceMods(item.id, item.plus);
    var t = '+' + statNum2(mods[info.main]) + ' ' + GD.STATS[info.main].short;
    (item.linhas || []).forEach(function (l) { t += ', ' + linhaTxt(l); });
    return t;
  }
  // valor do principal com até duas casas e vírgula ("1,25", "2,65", "3")
  function statNum2(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  function pieceLabel(item) {
    var def = GR.piece(item.id);
    return def.name + ' · ' + GD.RARITIES[def.rarity].name + ' · +' + item.plus + ' · ' + pieceModsText(item);
  }
  function setLineHtml(gear) {
    var st = gear.set, sb = GE.setBonus;
    if (!st || !st.id || !st.count || !hasOwn(GD.GEAR_SETS, st.id)) return '<p class="set-linha nota">sem conjunto</p>';
    var bon = [];
    if (st.count >= sb.pieces[0]) bon.push('linhas de farm +' + Math.round(sb.farm * 100) + '%');
    if (st.count >= sb.pieces[1]) bon.push('bônus do clima reforçado (×' + String(sb.clima).replace('.', ',') + ')');
    if (st.count >= sb.pieces[2]) bon.push('sem penalidade de clima');
    return '<p class="set-linha"><span class="set-badge">' + esc(GD.GEAR_SETS[st.id].name + ' ×' + st.count) + '</span> ' +
      '<span class="nota">' + esc(bon.length ? bon.join(' · ') : 'bônus a partir de ' + sb.pieces[0] + ' peças') + '</span></p>';
  }
  // o que as peças equipadas somam no treino AFK: "+3 VEL, +2 EST · farm: +7% XP, +15% troféu"
  function gearTotalTxt(gear) {
    var st = GD.STAT_KEYS.filter(function (k) { return gear.mods[k] > 0; }).map(function (k) { return '+' + statNum2(gear.mods[k]) + ' ' + GD.STATS[k].short; });
    var fm = Object.keys(FARM_ROT).filter(function (t) { return gear.farm[t] > 0; }).map(function (t) { return '+' + statNum2(gear.farm[t] * 100) + '% ' + FARM_ROT[t]; });
    if (!st.length && !fm.length) return 'Nenhuma peça equipada.';
    return 'No treino: ' + (st.length ? st.join(', ') : 'sem status') + (fm.length ? ' · farm: ' + fm.join(', ') : '') + '.';
  }
  // o que a peça vale na venda: só a comprada na loja devolve Ouro; a que caiu no treino ou saiu da forja não tem preço
  // (senão o treino AFK viraria Ouro por fora do teto da meta E1)
  function precoVenda(item) { return item.origem ? 0 : GR.sellPrice(item.id); }
  function pedrasTxt(n) { return n + (n === 1 ? ' pedra' : ' pedras'); }

  // uma peça da lista aberta: equipada (Tirar/Melhorar) ou do inventário (Equipar/Melhorar/Vender), com as linhas de farm
  function equipRowHtml(m, item, equipped) {
    var def = GR.piece(item.id);
    var odds = GR.enhanceOdds(item.plus);
    var uid = esc(item.uid);
    var acoes;
    if (ui.montaria.equip.confirm === item.uid && odds) {
      var falha = odds.dropTo < item.plus ? 'cai para +' + odds.dropTo : 'continua +' + item.plus;
      var semPedras = state.pedras < odds.cost;
      acoes = '<div class="confirma" role="group" aria-label="Confirmar melhoria"><span>' +
          esc('Melhorar ' + def.name + ' +' + item.plus + ' → +' + (item.plus + 1) + ': ' + Math.round(odds.chance * 100) + '% · ' +
            pedrasTxt(odds.cost) + ' · se falhar ' + falha) + '</span>' +
        '<button type="button" class="btn btn--pequeno btn--ouro" data-acao="melhorar-sim" data-id="' + uid + '"' + (semPedras ? ' disabled' : '') + '>' +
          (semPedras ? 'Sem pedras' : 'Tentar') + '</button>' +
        '<button type="button" class="btn btn--pequeno" data-acao="melhorar-nao" data-id="' + uid + '">Cancelar</button></div>';
    } else {
      var mel = '<button type="button" class="btn btn--pequeno" data-acao="melhorar" data-id="' + uid + '"' +
        (!odds ? ' disabled title="Já está no máximo"' : '') + '>Melhorar</button>';
      var pv = precoVenda(item);
      acoes = '<div class="acoes-peca">' + (equipped
        ? '<button type="button" class="btn btn--pequeno" data-acao="tirar" data-id="' + esc(def.slot) + '">Tirar</button>' + mel
        : '<button type="button" class="btn btn--pequeno btn--ouro" data-acao="equipar" data-id="' + uid + '">Equipar</button>' + mel +
          '<button type="button" class="btn btn--pequeno" data-acao="vender" data-id="' + uid + '">' + (pv ? 'Vender (' + fmt(pv) + ')' : 'Descartar') + '</button>') +
        reforjarBtnHtml(item) + '</div>';
    }
    var info = GD.GEAR_SLOT_INFO[def.slot], mods = pieceMods(item.id, item.plus);
    var linhas = (item.linhas || []).length
      ? '<ul class="peca-linhas" aria-label="Linhas de farm">' + item.linhas.map(function (l) { return '<li>' + esc(linhaTxt(l)) + '</li>'; }).join('') + '</ul>'
      : '<span class="nota peca-sem-linhas">sem linha de farm</span>';
    return '<div class="peca' + (equipped ? ' peca--equipada' : '') + '" data-peca="' + uid + '">' +
      '<div class="peca-info"><b>' + esc(def.name + ' +' + item.plus) + '</b>' +
        '<span class="linha-meta">' + rarityHtml(def.rarity) + (equipped ? '<span class="badge-ativa">Equipada</span>' : '') +
          '<span>' + esc('+' + statNum2(mods[info.main]) + ' ' + GD.STATS[info.main].short) + '</span></span>' + linhas + '</div>' +
      acoes + reforjaPainelHtml(item) + '</div>';
  }
  // Reforja (spec AFK §5.9): sorteia de novo uma linha escolhida da peça, com 1 Pergaminho de reforja e Ouro (que cresce
  // a cada reforja na mesma peça). ui.montaria.equip.reforja = { uid, linha: índice | null, selo: bool } | null.
  function reforjaMochila() { return { 'pergaminho-reforja': itemQtd('pergaminho-reforja'), selo: itemQtd('selo') }; }
  function reforjarBtnHtml(item) {
    if (!(item.linhas || []).length) return '';
    return '<button type="button" class="btn btn--pequeno" data-acao="reforjar" data-id="' + esc(item.uid) + '">Reforjar</button>';
  }
  function reforjaPainelHtml(item) {
    var Rf = ui.montaria.equip.reforja;
    if (!Rf || Rf.uid !== item.uid || !(item.linhas || []).length) return '';
    var uid = esc(item.uid), custo = GR.custoReforja(item), def = GR.piece(item.id);
    var linhas = item.linhas.map(function (l, i) {
      return '<button type="button" class="btn btn--pequeno reforja-linha" data-acao="reforja-linha" data-id="' + uid + ':' + i + '" aria-pressed="' + (Rf.linha === i) + '">' + esc(linhaTxt(l)) + '</button>';
    }).join('');
    var p = Rf.linha == null ? { ok: false, motivo: 'Escolha uma linha da peça' } : GR.podeReforjar(item, Rf.linha, Rf.selo, reforjaMochila(), ouroLivre());
    var fx = Rf.linha != null ? GE.faixas[item.linhas[Rf.linha].tipo][def.rarity] : null;
    var oque = Rf.linha == null ? 'Escolha a linha que será sorteada de novo.'
      : Rf.selo ? 'Com o Selo: a linha continua de ' + FARM_ROT[item.linhas[Rf.linha].tipo] + ' e o valor sai de ' + Math.ceil((fx[0] + fx[1]) / 2) + '% a ' + fx[1] + '%.'
        : 'Sorteia o tipo (sem repetir o das outras linhas) e o valor. Pode sair pior.';
    return '<div class="reforja" role="group" aria-label="' + esc('Reforjar ' + def.name) + '">' +
      '<p class="reforja-titulo"><b>Reforjar qual linha?</b></p><div class="reforja-linhas">' + linhas + '</div>' +
      '<button type="button" class="btn btn--pequeno reforja-selo" data-acao="reforja-selo" data-id="' + uid + '" aria-pressed="' + !!Rf.selo + '">' +
        itemIconeHtml('selo') + '<span>' + esc('Usar 1 Selo do campeão (tem ' + fmt(itemQtd('selo')) + ')') + '</span></button>' +
      '<p class="nota reforja-oque">' + esc(oque) + '</p>' +
      '<p class="reforja-custo">' + esc('Custa 1 Pergaminho de reforja (tem ' + fmt(itemQtd('pergaminho-reforja')) + ')' + (Rf.selo ? ', 1 Selo do campeão' : '') + ' e ') + ouroHtml(custo) +
        '<span class="nota">' + esc(' · reforjas nesta peça: ' + fmt(item.rerolls || 0) + ' (o Ouro sobe a cada uma)') + '</span></p>' +
      '<div class="acoes-peca"><button type="button" class="btn btn--pequeno btn--ouro" data-acao="reforja-sim" data-id="' + uid + '"' + indisponivel(p.ok ? '' : p.motivo) + '>Reforjar</button>' +
        '<button type="button" class="btn btn--pequeno" data-acao="reforja-nao" data-id="' + uid + '">Fechar</button></div></div>';
  }
  // -> true se reforjou (uma gravação: o Pergaminho, o Ouro, o Selo, a linha nova e o rerolls)
  function reforjaFaz(uid) {
    var Q = ui.montaria.equip, Rf = Q.reforja, s0 = state;
    persist();
    if (state !== s0) return false;
    var item = itemByUid(uid);
    if (!item || !Rf || Rf.uid !== uid || Rf.linha == null) return false;
    var p = GR.podeReforjar(item, Rf.linha, Rf.selo, reforjaMochila(), ouroLivre());
    if (!p.ok) { Q.msg = p.motivo + '.'; return false; }
    // paga antes de ver: o sorteio sai da seed do save, do uid e do nº de reforjas da peça (recarregar não muda)
    var antes = clone(state), era = item.linhas[Rf.linha], r = GR.reforjar(item, Rf.linha, Rf.selo, state.seedBase);
    if (!r) { Q.msg = 'Não foi possível reforjar.'; return false; }
    state.gold -= p.custo;
    state.mochila['pergaminho-reforja'] = itemQtd('pergaminho-reforja') - 1;
    if (Rf.selo) state.mochila.selo = itemQtd('selo') - 1;
    item.linhas = r.linhas; item.rerolls = r.rerolls;
    var g = gravaGasto(s0, antes);
    if (g === 'outra-aba') return false;
    if (g === 'falhou') { Q.msg = FALHA_SALVAR; return false; }
    Q.msg = GR.piece(item.id).name + ': ' + linhaTxt(era) + ' virou ' + linhaTxt(r.linhas[Rf.linha]) + '.';
    if (Rf.selo && itemQtd('selo') < 1) Rf.selo = false;
    return true;
  }

  // conteúdo da seção Peças da ficha (estado em ui.montaria.equip)
  function montariaEquipHtml(m) {
    var Q = ui.montaria.equip;
    var gear = gearOf(m);
    var avisos = '';
    if (Q.msg) avisos += '<p class="aviso" role="status">' + esc(Q.msg) + '</p>';
    if (Q.undo) {
      avisos += '<div class="acoes"><button type="button" class="btn btn--pequeno" data-acao="vender-desfazer">' +
        esc('Desfazer ' + (Q.undo.price ? 'venda' : 'descarte') + ' de ' + (GR.piece(Q.undo.item.id) || { name: '?' }).name + (Q.undo.price ? ' (−' + fmt(Q.undo.price) + ' de Ouro)' : '')) + '</button></div>';
    }
    var bySlot = {};
    gear.pieces.forEach(function (p) { bySlot[p.slot] = p; });
    var linhas = GR.SLOTS.map(function (slot) {
      var info = GD.GEAR_SLOT_INFO[slot], aberto = Q.slot === slot;
      var cur = bySlot[slot] ? itemByUid(bySlot[slot].uid) : null;
      var lista = '';
      if (aberto) {
        var rows = (cur ? [equipRowHtml(m, cur, true)] : []).concat(freePieces(slot).map(function (it) {
          return equipRowHtml(m, it, false);
        }));
        lista = '<div class="pecas" id="pecas-' + esc(slot) + '">' + (rows.length ? rows.join('')
          : '<p class="nota">' + esc('Nenhuma peça de ' + info.name + ' no inventário.') + '</p>') + '</div>';
      }
      return '<div class="slot-linha' + (aberto ? ' slot-linha--aberta' : '') + '">' +
        '<button type="button" class="btn slot-botao" data-acao="equip-slot" data-id="' + esc(slot) + '" aria-expanded="' + aberto + '">' +
          '<span class="slot-nome">' + iconeHtml('slot-' + slot, '') + esc(info.name) + '</span>' +
          '<span class="slot-peca">' + esc(cur ? pieceLabel(cur) : 'vazio') + '</span></button>' + lista + '</div>';
    }).join('');

    // os slots primeiro; o que as peças somam agora e o conjunto (estado) ficam à vista; a explicação, no bloco recolhido
    return avisos + '<div class="slot-linhas">' + linhas + '</div>' +
      '<p class="equip-total">' + esc(gearTotalTxt(gear)) + '</p>' + setLineHtml(gear) +
      recolheHtml('ficha-como-corpo', 'Como funciona', ui.montaria.como,
      '<p class="nota equip-so-afk"><span class="selo-afk">só no Treino</span> As peças só valem no treino. Na corrida valendo, na sala e no Poder, todo cavalo corre sem elas.</p>' +
      '<p class="nota">Toque num slot para ver as peças do inventário. Melhorar gasta Pedras Negras; só peça comprada na loja tem preço de venda (25%).</p>');
  }

  // ===========================================================================
  // Tela da Montaria (sub-tela): o cavalo no pasto, a placa e um menu de ladrilhos (Pontos, Skills, Peças, Dados, Mais);
  // cada um abre a sua seção numa gaveta (plano 2026-12-21-ficha-cavalo-pasto-gaveta). Os ids são os de sempre; só os rótulos mudaram
  // ===========================================================================
  // a seção Peças some com o equipamento suspenso (GEAR_ON); o handler 'montaria-aba' só abre as desta lista
  var MONTARIA_ABAS = [{ id: 'status', rotulo: 'Pontos' }, { id: 'skills', rotulo: 'Skills' }, { id: 'equip', rotulo: 'Peças' },
    { id: 'ficha', rotulo: 'Dados' }, { id: 'mais', rotulo: 'Mais' }]
    .filter(function (a) { return GEAR_ON || a.id !== 'equip'; });
  function montariaAbaValida(id) { return MONTARIA_ABAS.some(function (a) { return a.id === id; }); }

  // ---- Aba Status: comprar pontos (spec v3 §10 e spec 1b §11) ----
  // Cada status tem um "+" que soma o passo escolhido, ×1, ×5 ou ×10 (a Sorte não: é fixa) e "Distribuir sugerido" põe no rascunho a
  // build dos bots. O rascunho (ui.montaria.rascunho: pontos a somar por status, ou null) fica só na memória da tela:
  // sair da tela, trocar de seção ou fechá-la o descarta. Somado ao que já foi comprado, ele nunca passa do que
  // RaceSim.validAlloc aceita (custo por faixa dentro dos pontos, teto de 150 e Sorte sem pontos). "Confirmar" pede
  // um segundo toque e grava como um gasto (gravaGasto: se a gravação falha, nada muda). Com páreo aberto, o Poder
  // da ativa não passa do da sala (state.pending.pr): os +N que passariam ficam desabilitados e, se o sugerido
  // passar, o Confirmar fica bloqueado (RF3); as outras montarias ficam livres.
  function rascunhoMais(r, k) {
    var out = {};
    STAT_KEYS.forEach(function (j) { out[j] = (r ? r[j] : 0) + (j === k ? 1 : 0); });
    return out;
  }
  function rascunhoSoma(r) {
    var t = 0;
    if (r) STAT_KEYS.forEach(function (k) { t += r[k]; });
    return t;
  }
  // o rascunho cabe nos pontos da montaria? Inteiros ≥ 0 e, somado ao que já foi comprado, um alloc que
  // RaceSim.validAlloc aceita sem cortar nada (custo por faixa dentro dos pontos, base + pontos ≤ 150, Sorte 0).
  function rascunhoOk(m, r) {
    if (!r) return true;
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var v = r[STAT_KEYS[i]];
      if (!(typeof v === 'number' && v >= 0 && v === Math.floor(v))) return false;
    }
    var a = allocComRascunho(m, r), va = RS.validAlloc(m, a);
    return STAT_KEYS.every(function (k) { return va[k] === a[k]; });
  }
  // custo de um alloc (soma de RaceSim.costOf: o ponto fica mais caro a cada TUNING.costStep no mesmo status)
  function custoAlloc(a) {
    var c = 0;
    STAT_KEYS.forEach(function (k) { c += RS.costOf(a[k] || 0); });
    return c;
  }
  // os pontos gravados com o rascunho por cima
  function allocComRascunho(m, r) {
    var a = RS.validAlloc(m, m.alloc), out = {};
    STAT_KEYS.forEach(function (k) { out[k] = a[k] + (r ? r[k] : 0); });
    return out;
  }
  // O selo "+N" do Estábulo: os pontos que sobram, o mesmo número do topo da aba Status ("sobram N"), enquanto algum
  // ponto ainda cabe (RaceSim.allocInfo().room, que já respeita o teto de 150 e a Sorte sem pontos). Quando o que sobra
  // não paga o próximo ponto de nenhum status, dá 0 e o selo some.
  function pontosQueCabem(m) {
    var i = RS.allocInfo(m);
    return algumPontoCabe(i) ? i.left : 0;
  }
  // algum status ainda aceita um ponto? (info: RaceSim.allocInfo dos pontos gravados). Sem isso e sem rascunho, a aba
  // Status esconde os +N e o "Distribuir sugerido"
  function algumPontoCabe(info) {
    return STAT_KEYS.some(function (k) { return info.room[k] > 0; });
  }
  function travaPontos(m, alloc) {
    var P = state.pending;
    if (!P || m.uid !== state.activeId) return { ok: true, limit: null };
    var h = clone(m);
    h.alloc = alloc;
    return { ok: RS.powerRating(h) <= P.pr, limit: P.pr };
  }

  // ---- Redistribuir (bloco 1b §9): devolve todos os pontos comprados (o alloc volta a zero) ----
  // A primeira de cada cavalo é grátis (mount.respecFree, que nasce true e vira false ao usar); as seguintes gastam
  // 1 Rédea nova (state.redeas; vem no 7º dia da recompensa diária, nunca por Ouro). Com páreo aberto, a montaria
  // ativa não redistribui (o retrato dos pontos da sala já foi tirado); as outras podem. Dois toques no mesmo botão,
  // como o Confirmar dos pontos, e grava como um gasto (gravaGasto: se a gravação falha, nada muda).
  // Devolve { ok, motivo, custo: 'gratis' | 'redea' } (motivo: o texto do botão indisponível (aria-disabled); '' quando ok).
  function temPontos(m) {
    var a = RS.validAlloc(m, m.alloc);
    return STAT_KEYS.some(function (k) { return a[k] > 0; });
  }
  function podeRedistribuir(m) {
    var custo = m.respecFree === true ? 'gratis' : 'redea';
    var P = state.pending;
    if (!temPontos(m)) return { ok: false, motivo: 'Nenhum ponto distribuído para devolver.', custo: custo };
    if (P && m.uid === state.activeId) return { ok: false, motivo: 'Páreo aberto: a montaria ativa só redistribui depois de correr.', custo: custo };
    if (custo === 'redea' && !(state.redeas >= 1)) return { ok: false, motivo: 'A redistribuição grátis deste cavalo já foi usada, e você não tem Rédea nova.', custo: custo };
    return { ok: true, motivo: '', custo: custo };
  }
  // o que a redistribuição vai gastar (o texto do segundo toque)
  function custoRedistribuirTxt(pode) {
    return pode.custo === 'gratis' ? 'Grátis: a primeira deste cavalo'
      : 'Usa 1 Rédea nova; você tem ' + state.redeas;
  }
  // o botão (só quando o cavalo tem pontos comprados), dentro do bloco recolhido da seção Pontos. itens: os botões de Torrão
  // e Estrela (itensStatusHtml), que ficam acima do Redistribuir; sem pontos comprados, ficam sozinhos
  function redistribuirHtml(m, itens) {
    if (!temPontos(m)) return itens || '';
    var M = ui.montaria, pode = podeRedistribuir(m);
    if (!pode.ok) M.confirmaRedist = false;
    var conf = M.confirmaRedist && pode.ok
      ? '<p class="aviso" role="status">' + esc(custoRedistribuirTxt(pode) + '. Todos os pontos voltam para distribuir. Toque em Redistribuir pontos de novo para confirmar.') + '</p>' : '';
    return '<div class="redistribuir">' + (itens || '') + conf +
      '<div class="acoes"><button type="button" class="btn btn--pequeno" data-acao="redistribuir"' +
        indisponivel(pode.ok ? '' : pode.motivo) + '>Redistribuir pontos</button>' + ajudaBtn('redea', 'a Rédea nova') + '</div>' +
      (pode.ok ? '' : '<p class="nota">' + esc(pode.motivo) + '</p>') + '</div>';
  }
  function notaGenetica(g) { return g >= 24 ? 'S' : g >= 16 ? 'A' : g >= 8 ? 'B' : 'C'; }
  function pontosTxt(n) { return n + (n === 1 ? ' ponto' : ' pontos'); }
  // o passo "por toque" da seção Pontos (spec 1b §11): o "+" de cada status soma exatamente N pontos ao rascunho
  var BUILD_PASSOS = [1, 5, 10];
  function rascunhoMaisN(r, k, n) {
    var out = {};
    STAT_KEYS.forEach(function (j) { out[j] = (r ? r[j] : 0) + (j === k ? n : 0); });
    return out;
  }
  // o botão "+N" de um status: o custo de N vai no title e no aria-label ("+5 em Velocidade: custa 15 pontos").
  // Indisponível (aria-disabled, o foco fica nele) quando N não cabe, com o motivo no title, nesta ordem: passaria de 150, faltam pontos, trava do
  // páreo (com páreo aberto, o Poder da ativa não passa do da sala). livres: o que sobra com o rascunho.
  function botaoMaisInfo(m, r, k, n, livres) {
    var st = GD.STATS[k], atual = allocComRascunho(m, r)[k];
    var custo = RS.costOf(atual + n) - RS.costOf(atual);
    var txt = '+' + n + ' em ' + st.name + ': custa ' + pontosTxt(custo);
    var motivo = '';
    if (atual + n > RS.maxBuy(m, k)) motivo = 'Passaria de ' + RS.TUNING.statMax + '.';
    else if (custo > livres) motivo = 'Faltam pontos: ' + (livres === 1 ? 'sobra 1.' : 'sobram ' + livres + '.');
    else if (!rascunhoOk(m, rascunhoMaisN(r, k, n))) motivo = 'Não cabe nos pontos desta montaria.';
    else {
      var lock = travaPontos(m, allocComRascunho(m, rascunhoMaisN(r, k, n)));
      if (!lock.ok) motivo = 'Páreo aberto: passaria do Poder ' + lock.limit + ' que a sala viu.';
    }
    return { ok: !motivo, titulo: txt + (motivo ? '. ' + motivo : '') };
  }
  // "Distribuir sugerido" (spec 1b §6 e §11): a build dos bots (RaceSim.botAlloc) continuando dos pontos já
  // comprados mais o rascunho; devolve o rascunho novo (o que passa dos pontos gravados). Não olha a trava do páreo:
  // o rascunho pode passar do Poder da sala, e aí é o Confirmar que fica bloqueado (RF3).
  function rascunhoSugerido(m, r) {
    var gravado = RS.validAlloc(m, m.alloc), b = RS.botAlloc(m, allocComRascunho(m, r)), out = {};
    STAT_KEYS.forEach(function (k) { out[k] = b[k] - gravado[k]; });
    return out;
  }
  // o seletor "por toque" (×1, ×5, ×10): só muda a tela (ui.montaria.passo), nunca o rascunho nem o save
  function pontosPassoHtml(passo) {
    return '<div class="build-passo" role="group" aria-label="Pontos por toque"><span aria-hidden="true">por toque</span>' + BUILD_PASSOS.map(function (n) {
      return '<button type="button" class="btn btn--pequeno' + (n === passo ? ' btn--ouro' : '') + '" data-acao="ponto-passo" data-n="' + n + '" aria-pressed="' + (n === passo) + '">×' + n + '</button>';
    }).join('') + '</div>';
  }
  // um bloco recolhido da ficha (Pontos: itens e redistribuir; Peças: "Como funciona"): o botão (ação ficha-recolhe) e o corpo
  function recolheHtml(id, rotuloHtml, aberto, corpoHtml) {
    return '<div class="ficha-recolhe"><button type="button" class="ficha-recolhe-botao" data-acao="ficha-recolhe" aria-expanded="' + !!aberto + '" aria-controls="' + id + '"><span>' + rotuloHtml + '</span></button>' +
      '<div class="ficha-recolhe-corpo" id="' + id + '"' + (aberto ? '' : ' hidden') + '>' + corpoHtml + '</div></div>';
  }
  // O bloco dos itens de treino e do Redistribuir: só existe com algum dos dois, e o título diz qual ("Itens de treino (N)",
  // "Redistribuir pontos" ou os dois; N: os itens de treino que este cavalo pode usar agora). A nota da genética e do custo
  // fica dentro dele; sem o bloco, solta no fim da lista (é a única que diz até onde a barra vai). Fechado ao abrir a
  // ficha; abre pelo botão, com o 1º toque do Redistribuir dado, com o uso de um item da ficha aberto (a volta dele cai no
  // bloco aberto) ou quando a ficha abre pela Rédea nova (goMontaria)
  function pontosRecolheHtml(m) {
    var M = ui.montaria, itens = itensStatusHtml(m), dentro = redistribuirHtml(m, itens.html);
    if (M.confirmaRedist || (ui.item && ui.item.origem === 'ficha')) M.recolhe = true;
    var nota = '<p class="nota build-rodape">' + esc('Nota de genética (C, B, A ou S): vem do nascimento. A barra vai até ' + RS.TUNING.statMax + '. O custo do ponto sobe a cada ' + RS.TUNING.costStep + ' pontos no mesmo status. A Sorte vem do nascimento e não recebe pontos.') + '</p>';
    if (!dentro) return nota;
    var rotulo = !itens.html ? 'Redistribuir pontos' : temPontos(m) ? 'Itens de treino e redistribuir' : 'Itens de treino';
    return recolheHtml('ficha-recolhe-corpo', rotulo + (itens.n ? ' <span class="ficha-recolhe-n">(' + itens.n + ')</span>' : ''), M.recolhe, dentro + nota);
  }
  // a pergunta antes de uma saída que perderia o rascunho (fichaSaida): no rodapé, no lugar da linha do Confirmar. Enquanto ela
  // está aberta, o rascunho não muda (os "+" e o "Distribuir sugerido" ficam indisponíveis, com o SAIR_MOTIVO)
  var SAIR_MOTIVO = 'Escolha Descartar ou Manter rascunho antes de mudar os pontos.';
  function fichaSairHtml() {
    var n = rascunhoSoma(ui.montaria.rascunho);
    return '<div class="barra-acao barra-acao--sair"><p class="aviso" id="ficha-sair-txt" role="status">' + esc(n === 1 ? 'Descartar o ponto do rascunho?' : 'Descartar os ' + n + ' pontos do rascunho?') + '</p>' +
      '<div class="barra-botoes"><button type="button" class="btn btn--pequeno" data-acao="ficha-sair-sim" aria-describedby="ficha-sair-txt">Descartar</button>' +
      '<button type="button" class="btn btn--pequeno btn--ouro" data-acao="ficha-sair-nao" aria-describedby="ficha-sair-txt">Manter rascunho</button></div></div>';
  }
  // Seção Pontos: o topo (quantos sobram), o seletor "por toque" com o "Distribuir sugerido" e uma linha por status. Na linha: o nome com o ícone (é o
  // próprio botão de ajuda), a nota de genética, a barra embaixo dos dois, o valor (com o rascunho; embaixo dele, o "+N" do
  // rascunho e o custo do próximo ponto, "·2", só quando passa de 1; o leitor de tela ouve a frase sempre) e um "+" com o
  // passo escolhido. A Sorte não tem botão: "fixa". Com rascunho, Desfazer e Confirmar ficam na barra (.barra-acao) do rodapé
  // da gaveta, com o Poder de antes e de depois, os pontos que sobram, o pedido de confirmação e o motivo do Confirmar travado; sem rascunho, ela
  // não existe. Devolve { corpo, pe }: a lista e a barra (vazia sem rascunho).
  function montariaStatusHtml(m) {
    var M = ui.montaria;
    if (M.rascunho && (!rascunhoSoma(M.rascunho) || !rascunhoOk(m, M.rascunho))) { M.rascunho = null; M.confirmaPontos = false; }
    var r = M.rascunho, soma = rascunhoSoma(r);
    if (!soma) M.sair = null;   // sem rascunho não há o que perguntar
    var info = RS.allocInfo(m), comR = allocComRascunho(m, r), livres = info.free - custoAlloc(comR);
    var cap = RS.TUNING.statMax, nb = RS.TUNING.noBuy || [];
    var h = clone(m);
    h.alloc = comR;
    var stats = RS.computeStats(h), antes = RS.computeStats(m);
    var P = state.pending, trava = P && m.uid === state.activeId;
    // sem rascunho e sem nenhum ponto que caiba (nível 1, ou o que sobra não paga ponto nenhum), o seletor, os "+" e o
    // "Distribuir sugerido" não aparecem; com algum ponto cabendo, os que não cabem ficam desabilitados com o motivo (spec 1b §11)
    var compra = !!soma || algumPontoCabe(info);
    var linhas = STAT_KEYS.map(function (k) {
      var st = GD.STATS[k], g = m.potential[k], nota = notaGenetica(g);
      var v = stats[k], rk = r ? r[k] : 0, d = v - antes[k];
      var delta = d > 0 ? '<span class="delta mais" aria-hidden="true">+' + d + '</span>' : '';
      var fixo = nb.indexOf(k) >= 0, custo, botao = '';
      if (fixo) {   // a Sorte não recebe pontos (TUNING.noBuy): sem custo nem botão
        custo = '<span class="build-custo" title="A Sorte vem do nascimento e não recebe pontos."><span aria-hidden="true">fixa</span><span class="sr">de nascimento</span></span>';
      } else {
        // à vista, curto ("·2", nada quando o ponto custa 1, ou "teto" no teto); o leitor de tela ouve a frase inteira, com
        // espaço sem quebra antes do número
        var noTeto = comR[k] >= RS.maxBuy(m, k), pc = RS.pointCost(comR[k]), visto = noTeto ? 'teto' : pc > 1 ? '\u00b7' + pc : '';
        custo = '<span class="build-custo">' + (visto ? '<span aria-hidden="true">' + visto + '</span>' : '') +
          '<span class="sr">' + esc(noTeto ? 'no teto de\u00a0' + cap : 'próximo ponto custa\u00a0' + pc) + '</span></span>';
        if (compra) {
          var bi = M.sair ? { ok: false, titulo: SAIR_MOTIVO } : botaoMaisInfo(m, r, k, M.passo, livres);
          botao = '<button type="button" class="btn btn--pequeno build-mais" data-acao="ponto-mais" data-id="' + k + '" data-n="' + M.passo + '"' +
            ' aria-label="' + esc(bi.titulo) + '"' + (bi.ok ? ' title="' + esc(bi.titulo) + '"' : indisponivel(bi.titulo)) + '>+' + M.passo + '</button>';
        }
      }
      return '<li class="build-linha' + (fixo ? ' build-linha--fixa' : '') + '" data-status="' + k + '">' +
        ajudaBtn(k, st.name, statIcon(k) + '<span class="build-nome-txt">' + esc(st.name) + '</span>', 'build-nome') +
        '<span class="nota-genetica nota-genetica--' + nota.toLowerCase() + '" title="' + esc('Genética ' + g + ' de 31') + '" aria-label="' + esc('Genética ' + nota + ' (' + g + ' de 31)') + '">' + nota + '</span>' +
        '<span class="build-valor"><span class="valor' + (rk ? ' valor--rascunho' : '') + '">' + v + (rk ? '<span class="sr"> (+' + rk + ' no rascunho)</span>' : '') + '</span>' +
          (fixo ? '' : '<span class="build-sub">' + delta + custo + '</span>') + '</span>' +
        (fixo ? custo : botao) +
        '<div class="barra barra--seg build-barra" role="img" aria-label="' + esc(st.name + ' ' + v + ' de ' + cap) + '">' + barHtml(v, antes[k]) + '</div></li>';
    }).join('');
    // com páreo aberto, um rascunho acima do Poder da sala bloqueia o Confirmar (RF3); o motivo vai junto das ações
    var lockR = soma ? travaPontos(m, comR) : { ok: true };
    var motivoConf = lockR.ok ? '' : 'Páreo aberto: com este rascunho o Poder iria a ' + RS.powerRating(h) + ', e a sala viu ' + lockR.limit + '. Use Desfazer ou corra antes de confirmar.';
    if (!lockR.ok) M.confirmaPontos = false;
    var avisos = '';
    if (M.pontosMsg) avisos += '<p class="aviso" role="status">' + esc(M.pontosMsg) + '</p>';
    var algumMais = STAT_KEYS.some(function (k) { return rascunhoOk(m, rascunhoMais(r, k)); });
    if (livres > 0 && !algumMais) avisos += '<p class="nota">' + esc((livres === 1 ? 'Sobra 1 ponto' : 'Sobram ' + livres + ' pontos') + ': não pagam o próximo ponto de nenhum status.') + '</p>';
    // o aviso geral do páreo não se repete quando o motivo do Confirmar bloqueado já está na tela
    if (trava && info.left > 0 && !motivoConf) avisos += '<p class="aviso">' + esc('Páreo aberto: os pontos da montaria ativa não podem passar o Poder de ' + P.pr + ' que a sala viu.') + '</p>';
    // topo numa linha (quebra se precisar): os pontos que sobram e o ⓘ do custo; "Genética" e o ⓘ da nota. O Poder de antes
    // e de depois do rascunho fica na barra presa, junto do Confirmar (aqui ele empurraria a lista no 1º toque de um +N)
    var topo = '<div class="build-topo"><p class="pontos-livres">Pontos: <b>' + esc('sobram ' + livres + ' de ' + info.free) + '</b>' + ajudaBtn('custo', 'o custo dos pontos') + '</p>' +
      '<span class="nota">Genética' + ajudaBtn('genetica', 'a nota de genética') + '</span>' +
      (info.free ? '' : '<span class="nota">Cada nível ganho dá pontos para distribuir.</span>') + '</div>';
    // o seletor "por toque" e, à direita dele, o "Distribuir sugerido" (com algum ponto cabendo ou com rascunho)
    var acoes = '';
    if (compra) {
      var sug = rascunhoSoma(rascunhoSugerido(m, r)) > soma;
      acoes = '<div class="build-acoes">' + pontosPassoHtml(M.passo) + '<button type="button" class="btn btn--pequeno' + (soma ? '' : ' btn--ouro') + '" data-acao="pontos-sugerir" aria-label="Distribuir sugerido"' +
        indisponivel(M.sair ? SAIR_MOTIVO : sug ? '' : livres > 0 ? 'Os pontos que sobram não pagam o próximo ponto de nenhum status.' : 'Nenhum ponto sobrando para distribuir.') + '>Sugerido</button></div>';
    }
    // a barra (só com rascunho): o pedido de confirmação e o motivo do Confirmar travado, o Poder e os dois botões
    var barra = '';
    if (soma) {
      var depois = 'Para mudar depois, use Redistribuir ' + (m.respecFree === true ? '(a primeira deste cavalo é grátis).' : '(gasta uma Rédea nova).');
      barra = '<div class="barra-acao barra-acao--pontos">' +
        (M.confirmaPontos ? '<p class="aviso" role="status">' + esc(depois + ' Toque em Confirmar de novo para gravar.') + '</p>' : '') +
        (motivoConf ? '<p class="aviso" role="status">' + esc(motivoConf) + '</p>' : '') +
        '<div class="barra-pontos"><div class="barra-resumo"><p class="barra-poder">Poder <b>' + RS.powerRating(m) + '</b> → <b class="barra-poder-novo">' + RS.powerRating(h) + '</b></p>' +
            '<p class="barra-sobra">' + (livres === 1 ? 'sobra 1' : 'sobram ' + livres) + '</p></div>' +
          '<div class="barra-botoes"><button type="button" class="btn btn--pequeno" data-acao="pontos-desfazer">Desfazer</button>' +
          '<button type="button" class="btn btn--pequeno btn--ouro" data-acao="pontos-confirmar"' + indisponivel(motivoConf) + '>Confirmar</button></div></div></div>';
    }
    return { corpo: avisos + topo + acoes + '<ul class="build">' + linhas + '</ul>' + pontosRecolheHtml(m), pe: barra };
  }

  // abre a Montaria no menu (aba null) ou direto numa seção; o estado do equipamento (confirmação, Desfazer) começa zerado.
  // recolhe: true abre a seção Pontos com o bloco dos itens e do Redistribuir já aberto (a Rédea nova)
  function goMontaria(uid, aba, recolhe) {
    if (!state || !mountByUid(uid)) return;
    if (aba !== null && !montariaAbaValida(aba)) aba = 'status';   // a seção Peças some com o equipamento suspenso
    ui.montaria = fichaEstado(uid, aba, recolhe);
    go('montaria');
  }
  function fichaEstado(uid, aba, recolhe) {
    return { uid: uid, aba: aba,
      entrada: aba,      // a seção em que a ficha abriu (null: no menu): diz que atalho recebe o foco ao voltar
      sobe: aba !== null,   // a gaveta acabou de abrir: o próximo desenho a faz subir
      peloMenu: false,   // a seção aberta veio do menu: o voltar do aparelho a fecha, em vez de sair da ficha
      passo: 1,          // quantos pontos o "+" soma por toque (BUILD_PASSOS)
      recolhe: !!recolhe,
      como: false,       // Peças: o bloco "Como funciona" aberto
      sair: null,        // { acao, id }: a saída que espera a resposta de "Descartar os pontos do rascunho?" (fichaSaida)
      renomear: null, equip: { slot: null, confirm: null, undo: null, msg: null },
      rascunho: null, confirmaPontos: false, pontosMsg: null,   // rascunho dos pontos livres (só na memória da tela)
      confirmaRedist: false };                                   // 1º toque do "Redistribuir pontos"
  }
  // o que ficou pela metade numa seção não passa para outra nem para o menu: o rascunho dos pontos, as confirmações
  // (redistribuir, liberar, subir rank), o campo de renomear e o uso de item
  function fichaLimpaSecao() {
    var M = ui.montaria;
    M.rascunho = null; M.confirmaPontos = false; M.pontosMsg = null; M.confirmaRedist = false; M.sair = null;
    M.renomear = null; ui.confirmLiberar = null; M.como = false;
    ui.item = null; ui.itemMsg = null;
    M.rank = null;
  }
  // fecha a seção aberta e volta ao menu, com o foco no ladrilho dela
  function fichaFechaSecao() {
    var M = ui.montaria, aba = M && M.aba;
    if (!aba) return;
    fichaLimpaSecao();
    M.aba = null; M.peloMenu = false;
    rerenderKeepScroll(); focusAction('montaria-aba', aba);
  }
  // abre uma seção: do menu, a gaveta sobe; de uma seção para outra, vale como a primeira abriu
  function fichaAbreSecao(id) {
    var M = ui.montaria;
    if (!M.aba) M.peloMenu = M.sobe = true;
    M.aba = id;
    fichaLimpaSecao();
    rerenderKeepScroll(); focusAction('montaria-aba', id);
  }
  // o cavalo anterior ou o próximo, na mesma seção; o resto do estado começa zerado, como no goMontaria, menos o de onde a
  // ficha e a seção foram abertas e o passo por toque. Sem vizinho (o outro saiu do save por outra aba), só redesenha
  function fichaTrocaCavalo(d) {
    var v = fichaVizinho(d), M = ui.montaria;
    if (!v) { rerenderKeepScroll(); return; }
    fichaLimpaSecao();
    ui.montaria = fichaEstado(v.uid, M.aba, false);
    ui.montaria.entrada = M.entrada; ui.montaria.peloMenu = M.peloMenu; ui.montaria.passo = M.passo; ui.montaria.sobe = false;
    rerenderKeepScroll(); focusAction('ficha-cavalo', d);
  }
  // As saídas que perderiam o rascunho passam todas por aqui: outra seção, o ✕ (e o Esc), o voltar da tela, as setas e o
  // voltar do aparelho ('aparelho'). Com rascunho, a saída fica guardada em M.sair e o rodapé pergunta (fichaSairHtml), com o
  // foco em Manter rascunho. semBotao (Esc, voltar do aparelho): com a pergunta já aberta, a saída guardada continua a mesma
  function fichaSaida(acao, id, semBotao) {
    var M = ui.montaria;
    if (!rascunhoSoma(M.rascunho)) { fichaSai(acao, id); return; }
    if (!M.sair || !semBotao) M.sair = { acao: acao, id: id };
    M.confirmaPontos = false;
    rerenderKeepScroll(); focusAction('ficha-sair-nao');
  }
  function fichaSai(acao, id) {
    var M = ui.montaria;
    if (acao === 'montaria-aba') fichaAbreSecao(id);
    else if (acao === 'ficha-cavalo') fichaTrocaCavalo(Number(id));
    else if (acao === 'montaria-fechar' || (acao === 'aparelho' && M.aba && M.peloMenu)) fichaFechaSecao();
    else voltaDaSubtela();
  }
  // o voltar da ficha diz para onde vai: a aba de origem (a mesma da voltaDaSubtela), depois da seta em pixel (fichaCenaHtml)
  function fichaVoltarRotulo() {
    return ABAS.filter(function (a) { return a.id === ui.tab; })[0].rotulo;
  }

  // ---- Seções Dados e Mais (3b §5; separadas no plano 2026-12-21): os dados do cavalo e as ações ----
  // Mais: as ações no contêiner .montaria-acoes (o MOTIVO_ONDE põe o motivo do toque logo depois dele): Tornar ativa só nas
  // outras (trava com páreo aberto), Renomear (o campo na própria tela) e Liberar (com a confirmação; trava na ativa, no
  // único cavalo e com páreo aberto). Os handlers conferem tudo de novo. Dados: sexo (e Corcel), pelagem, porte, marcas,
  // cruzas restantes, vagas de skill, raridade, estrelas, liga, XP e, com m.parents, os pais (no estábulo: nome atual e #n,
  // T13; fora: o nome salvo), com "(fora do estábulo)" quando o uid é null ou não está mais em state.mounts (o critério é o
  // uid: nomes podem repetir).
  function fichaLinha(rotulo, valorHtml) {
    return '<li><span class="ficha-rotulo">' + esc(rotulo) + ':</span> <span class="ficha-valor">' + valorHtml + '</span></li>';
  }
  // "Porte: Robusto" (porteTexto) e "Marcas: ..." (marcasTexto) separados em rótulo e valor
  function fichaLinhaTexto(txt) {
    var i = txt.indexOf(': ');
    return fichaLinha(txt.slice(0, i), esc(txt.slice(i + 2)));
  }
  // T13 (CAV-1): pai ou mãe no estábulo aparece com o nome ATUAL e o #n (como na lista do Estábulo), para a linhagem não
  // ficar ambígua depois de renomear ou com nomes repetidos; fora do estábulo, o nome gravado no nascimento
  function paiHtml(p) {
    var vivo = p.uid == null ? null : mountByUid(p.uid);
    if (vivo) return esc(vivo.name) + ' <small>#' + esc(uidNum(vivo.uid)) + '</small>';
    return esc(p.name || 'sem nome') + ' <span class="ficha-fora">(fora do estábulo)</span>';
  }
  // cruzas restantes em pontinhos: um por cruza com que o cavalo nasce (macho 2, fêmea 1; mais, se ele tiver mais), os que
  // restam cheios; o número fica no texto alternativo
  function cruzasHtml(m) {
    var total = Math.max(GD.BREED_LEFT[m.sex], m.breedLeft), pontos = '';
    for (var i = 0; i < total; i++) pontos += '<i' + (i < m.breedLeft ? ' class="on"' : '') + '></i>';
    return '<span class="ficha-cruzas" role="img" aria-label="' + esc(m.breedLeft + ' de ' + total) + '">' + pontos + '</span>';
  }
  function montariaDadosHtml(m) {
    var corcel = window.Breed && window.Breed.isCorcel(m)
      ? fichaLinha('Corcel', '<span class="corcel" title="Corcel: herança garantida">' + iconeHtml('ui-corcel', '⚑', 16) + ' herança garantida</span>') : '';
    var xp = m.level >= (E.maxLevel || 50) ? 'nível máximo' : fmt(m.xp) + ' / ' + fmt(E.xpToLevel(m.level));
    return '<div class="montaria-ficha">' +
      '<ul class="ficha-dados">' +
        fichaLinha('Sexo', sexoHtml(m.sex)) + corcel +
        fichaLinhaTexto(pelagemTexto(m)) +
        fichaLinhaTexto(porteTexto(m)) +
        fichaLinhaTexto(marcasTexto(m)) +
        fichaLinha('Cruzas restantes', cruzasHtml(m)) +
        // a corrida não usa mais o bônus de chance de skill do conjunto (o equipamento não entra: sim.js)
        fichaLinha('Skills', skillsFichaTxt(clone(m))) +
        fichaLinha('Raridade', rarityHtml(m.rarity) + ajudaBtn('raridade', 'a raridade')) +
        fichaLinha('Estrelas', estrelasHtml(m.grau) + ajudaBtn('estrelas', 'as estrelas')) +
        fichaLinha('Liga', leagueHtml(RS.powerRating(clone(m))) + ajudaBtn('liga', 'a liga')) +
        fichaLinha('XP', esc(xp)) +
        (m.parents ? fichaLinha('Pais', paiHtml(m.parents.f) + ' e ' + paiHtml(m.parents.m)) : '') +
      '</ul></div>';
  }
  function montariaMaisHtml(m) {
    var M = ui.montaria, P = state.pending, uid = esc(m.uid), isActive = m.uid === state.activeId, motL = motivoLiberar(m);
    // renomear: campo na própria tela (window.prompt não abre num iframe sem allow-modals, como o do artefato)
    var R = M.renomear;
    var acoes = R
      ? '<div class="renomear" role="group" aria-label="Renomear montaria">' +
          '<label class="rotulo" for="renomear-campo">Novo nome (2–16 letras)</label>' +
          '<input type="text" id="renomear-campo" class="campo" maxlength="16" autocomplete="off" enterkeyhint="done" value="' + esc(R.valor) + '">' +
          (R.erro ? '<p class="aviso" role="status">' + esc(R.erro) + '</p>' : '') +
          '<div class="montaria-acoes"><button type="button" class="btn btn--pequeno btn--ouro" data-acao="renomear-ok" data-id="' + uid + '">Salvar</button>' +
          '<button type="button" class="btn btn--pequeno" data-acao="renomear-nao" data-id="' + uid + '">Cancelar</button></div></div>'
      : ui.confirmLiberar === m.uid && !motL
      ? '<div class="confirma" role="group" aria-label="Confirmar liberação"><span>Liberar ' + esc(m.name) + '? Ela deixa o estábulo para sempre, sem Ouro de volta.</span>' +
        '<button type="button" class="btn btn--pequeno btn--perigo" data-acao="liberar-sim" data-id="' + uid + '">Sim, liberar</button>' +
        '<button type="button" class="btn btn--pequeno" data-acao="liberar-nao" data-id="' + uid + '">Cancelar</button></div>'
      : '<div class="montaria-acoes">' +
        (isActive ? '' : '<button type="button" class="btn btn--pequeno btn--ouro" data-acao="ativar" data-id="' + uid + '"' + indisponivel(motivoAtivar(P)) + '>Tornar ativa</button>') +
        '<button type="button" class="btn btn--pequeno" data-acao="renomear" data-id="' + uid + '">Renomear</button>' +
        '<button type="button" class="btn btn--pequeno" data-acao="liberar" data-id="' + uid + '"' + indisponivel(motL) + (motL ? ' aria-describedby="liberar-motivo"' : '') + '>Liberar</button>' +
        '</div>' + (motL ? '<p class="nota" id="liberar-motivo">' + esc(motL) + '</p>' : '');   // o porquê já à vista: o toque só o destaca (fraseNaTela)
    return '<div class="montaria-mais">' + acoes + '</div>';
  }
  function montariaSkillsHtml(m) {
    var vagas = (GD.RARITIES[m.rarity] || GD.RARITIES.comum).skillSlots - m.skills.length;
    return vagaTipoHtml(m) +
      (m.skills.length ? skillsVagasHtml(m) : '<p class="nota">Nenhuma skill de vaga ainda.</p>') +
      '<p class="nota">' + (vagas > 0
        ? vagas + (vagas === 1 ? ' vaga livre' : ' vagas livres') + ' · ' + Math.round(chanceSkillNivel() * 100) + '% de chance de aprender uma skill nova a cada nível'
        : 'Sem vagas livres') + '</p>' +
      (itemQtd('manual') > 0 ? itemUsoHtml('manual', m, [naMochilaTxt('manual'), Math.round(GD.ITEMS.manual.chance * 100) + '% de chance de aprender']) : '') +
      garraInfoHtml(m);
  }

  // ---- A casca da ficha: a placa, os ladrilhos (ou a tira de ícones) e o resumo ----
  var MAIS_ROWS = ['........', '........', '........', '##.##.##', '##.##.##', '........', '........', '........'];   // os três pontinhos
  // o ícone, a linha de estado e o selo de cada seção (os mesmos ladrilhos do Estábulo, estbAcaoHtml)
  function fichaAbaInfo(m, id) {
    var n;
    switch (id) {
      case 'status': n = pontosQueCabem(m); return { icone: '<span class="estb-mais"></span>', estado: n > 0 ? n + (n === 1 ? ' livre' : ' livres') : 'em dia', selo: n > 0 ? '+' + n : '' };
      case 'skills': return { icone: skillIcone('arranque', 16), estado: m.skills.length + ' de ' + (GD.RARITIES[m.rarity] || GD.RARITIES.comum).skillSlots, selo: '' };
      case 'equip': return { icone: iconeHtml('slot-ferraduras', ''), estado: gearOf(m).pieces.length + ' de ' + GR.SLOTS.length, selo: '' };
      case 'ficha': return { icone: iconeHtml('aba-haras', ''), estado: 'linhagem', selo: '' };
      default: return { icone: pixelSvg(MAIS_ROWS, 'ficha-pontinhos'), estado: 'ações', selo: '' };
    }
  }
  function fichaMenuHtml(m) {
    return '<div class="estb-acoes ficha-menu" role="group" aria-label="Seções da montaria">' + MONTARIA_ABAS.map(function (a) {
      var x = fichaAbaInfo(m, a.id);
      return estbAcaoHtml('montaria-aba', a.id, x.icone, a.rotulo, esc(x.estado), x.selo, ' aria-pressed="' + (ui.montaria.aba === a.id) + '"');
    }).join('') + '</div>';
  }
  // as mesmas seções no cabeçalho da gaveta, na coluna única: só o ícone, com o nome na aberta
  function fichaTiraHtml(m) {
    return '<div class="ficha-tira" role="group" aria-label="Seções da montaria">' + MONTARIA_ABAS.map(function (a) {
      var on = ui.montaria.aba === a.id;
      return '<button type="button" class="ficha-aba" data-acao="montaria-aba" data-id="' + esc(a.id) + '" aria-pressed="' + on + '"' + (on ? '' : ' aria-label="' + esc(a.rotulo) + '"') + '>' +
        '<span class="ficha-aba-icone" aria-hidden="true">' + fichaAbaInfo(m, a.id).icone + '</span>' + (on ? '<span>' + esc(a.rotulo) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  // o nome no h1, com o sexo e o #n
  function fichaNomeHtml(m) { return '<span class="montaria-nome">' + esc(m.name) + sexoIconeHtml(m.sex) + ' <small>#' + esc(uidNum(m.uid)) + '</small></span>'; }
  function fichaPlacaHtml(m) {
    return '<article class="estb-cartao ficha-placa" aria-label="Montaria">' +
      '<div class="estb-cartao-linha"><h1 class="estb-nome" id="t-montaria" tabindex="-1" data-foco>' + fichaNomeHtml(m) + '</h1>' + estbAtivaHtml(m) + estrelasHtml(m.grau) + '</div>' +
      '<div class="estb-cartao-linha estb-cartao-meta">' + estbNivelHtml(m) + rarityHtml(m.rarity) +
        '<span class="montaria-linha-poder">Poder <b>' + RS.powerRating(clone(m)) + '</b>' + ajudaBtn('poder', 'o Poder') + '</span></div>' +
      (GEAR_PVP ? gearSummaryHtml(m) : '') + '</article>';   // só de PVE: as peças ficam na seção Peças (a placa é a do cavalo no PVP)
  }

  // Ficha da montaria: a cena (fichaCenaHtml, drawFichaCena) e o painel. No menu: a placa e os ladrilhos (e, no PC, o resumo
  // dos status). Com uma seção aberta: a gaveta em [data-ficha-secao]; na coluna única ela toma o lugar da placa e dos
  // ladrilhos, com a tira no cabeçalho e o h1 só para o leitor de tela; no PC eles continuam em cima dela.
  function renderMontaria() {
    var M = ui.montaria, m = mountByUid(M.uid), pc = fichaColuna(), corpo = '', pe = '', painel;
    if (M.aba === 'skills') corpo = montariaSkillsHtml(m);
    else if (M.aba === 'equip') corpo = montariaEquipHtml(m);
    else if (M.aba === 'ficha') corpo = montariaDadosHtml(m);
    else if (M.aba === 'mais') corpo = montariaMaisHtml(m);
    else if (M.aba) { var st = montariaStatusHtml(m); corpo = st.corpo; pe = st.pe; }
    // o uso de um item aberto pela ficha deste cavalo: o passo dele no lugar da seção; o aviso do último uso, em cima dela
    if (ui.item && ui.item.origem === 'ficha' && ui.item.mountUid === m.uid) { corpo = itemPassoHtml(); pe = ''; }
    else if (M.aba === 'skills' && M.rank && m.skills.indexOf(M.rank.skillId) >= 0) corpo = rankPassoHtml(m);   // a confirmação do "Subir rank"
    else if (ui.itemMsg && ui.itemMsg.origem === 'ficha' && ui.itemMsg.uid === m.uid) corpo = '<p class="aviso" role="status">' + esc(ui.itemMsg.txt) + '</p>' + corpo;
    if (M.sair) pe = fichaSairHtml();   // também com o passo de um item no lugar da seção

    painel = M.aba && !pc
      ? '<h1 class="titulo sr" id="t-montaria" tabindex="-1" data-foco>' + fichaNomeHtml(m) + (m.uid === state.activeId ? ' Ativa' : '') + '</h1>'
      : fichaPlacaHtml(m) + fichaMenuHtml(m);
    if (M.aba) {
      var rotulo = MONTARIA_ABAS.filter(function (a) { return a.id === M.aba; })[0].rotulo;
      painel += '<div class="ficha-secao' + (M.sobe ? ' ficha-secao--sobe' : '') + '" data-ficha-secao="' + esc(M.aba) + '">' +
        gavetaHtml(M.aba, rotulo, corpo, { embutida: true, tira: pc ? '' : fichaTiraHtml(m), pe: pe, fechar: { acao: 'montaria-fechar' } }) + '</div>';
    } else if (pc) painel += '<div class="estb-cartao ficha-resumo"><h2>Resumo</h2>' + estbBarrasHtml(m) + '</div>';
    M.sobe = false;   // só ao abrir: um ponto a mais redesenha a tela sem a gaveta subir de novo
    return fichaCascaHtml(' aria-labelledby="t-montaria"', M.aba ? ' ficha-tela--aberta' : '', fichaCenaHtml(m), painel);
  }

  // ===========================================================================
  // Loja de itens e mochila (spec 2026-11-16-itens-loja-diaria §5, §6, §8, §13): a aba Loja, sempre na barra, com
  // as partes Comprar (a vitrine: os itens do dia, as peças e as Pedras, só com Ouro) e Mochila (a grade do que ele tem).
  // As regras (limites do dia, a Estrela a cada 7 dias, a mochila cheia, Ouro e Ouro reservado) são do Itens
  // (itens.js); aqui só se mostra e se grava. Com GEAR_ON, a parte Comprar tem três prateleiras: Do dia, Peças e Pedras; sem
  // ele, só os itens do dia, sem as prateleiras. O preço é o botão da compra; o resto do cartão abre a ficha, na gaveta.
  // ===========================================================================
  var LOJA_PARTES = [{ id: 'comprar', rotulo: 'Comprar' }, { id: 'mochila', rotulo: 'Mochila' }];
  // quantos o jogador tem do item (a Rédea nova fica em state.redeas; a mochila só a mostra)
  function itemQtd(id) {
    if (id === 'redea') return state.redeas;
    return state.mochila && hasOwn(state.mochila, id) ? state.mochila[id] : 0;
  }
  // a quantidade lida como "3 Torrões de açúcar" (spec §13): o plural vem do catálogo
  function itemQtdTxt(id, n) { return fmt(n) + ' ' + (n === 1 ? GD.ITEMS[id].name : GD.ITEMS[id].plural); }
  // o ícone do item (peça de pixel item-<id> do interface-arte.mjs, em background): decorativo, o nome vem ao lado
  function itemIconeHtml(id) {
    if (!hasOwn(GD.ITEMS, id)) return '';
    var it = GD.ITEMS[id], nome = it.grupo === 'trofeu' ? 'trofeu-' + it.gymId : id;   // os 15 troféus usam a taça do ginásio deles
    return '<span class="item-icone item-icone--' + esc(nome) + '" aria-hidden="true"></span>';
  }
  // A linha de um item, na escolha do uso pela ficha do cavalo: ícone, nome, quantos tem e para que serve. O leitor de tela
  // lê a quantidade como "Você tem 3 Torrões de açúcar" (o "tem 3" é aria-hidden).
  function itemLinhaHtml(id) {
    if (!hasOwn(GD.ITEMS, id)) return '';
    var it = GD.ITEMS[id], n = itemQtd(id);
    return '<article class="item-linha" data-item="' + esc(id) + '">' + itemIconeHtml(id) + '<h3 class="item-nome">' + esc(it.name) + '</h3>' +
      '<span class="item-qtd"><span aria-hidden="true">tem ' + fmt(n) + '</span><span class="sr">' + esc('Você tem ' + itemQtdTxt(id, n)) + '</span></span>' +
      '<p class="item-desc">' + esc(it.desc) + '</p></article>';
  }
  // o Ouro dá para o preço? { ok, curto: o motivo no botão, motivo: a frase inteira }
  function ouroSituacao(price, nome) {
    if (podeGastar(price)) return { ok: true, curto: '', motivo: '' };
    if (state.gold >= price) return { ok: false, curto: 'Reservado', motivo: reservaTxt() + ': sobram ' + fmt(ouroLivre()) + ' para gastar.' };
    return { ok: false, curto: 'Faltam ' + fmt(price - state.gold), motivo: 'Faltam ' + fmt(price - state.gold) + ' de Ouro para comprar ' + nome + '.' };
  }
  // por que o item não pode ser comprado agora (p: o { ok: false, motivo, emDias } do Itens.podeComprar)
  function lojaMotivo(id, p) {
    var it = GD.ITEMS[id];
    switch (p.motivo) {
      case 'sem-ouro': case 'reservado': return ouroSituacao(it.price, it.name).motivo;
      case 'cheia': return 'A mochila já tem ' + itemQtdTxt(id, GD.BAG_MAX) + ', o máximo.';
      case 'limite':
        if (it.everyDays && p.emDias) return it.name + ' volta à venda em ' + p.emDias + (p.emDias === 1 ? ' dia.' : ' dias.');
        if (it.perDay) return 'Você já comprou ' + it.perDay + ' hoje, o limite do dia. Amanhã tem de novo.';
        return 'Limite de hoje.';
      default: return it.name + ' não está à venda.';
    }
  }
  // o limite do dia do produto, sem contar Ouro nem mochila ("Restam 1 de 2 hoje", Ruling 10; na Estrela, "disponível" ou "de novo em N dias")
  function lojaLimiteHtml(id, hoje) {
    var it = GD.ITEMS[id], l = IT.podeComprar(id, state.lojaItens, hoje, Infinity, Infinity, 0);
    if (it.everyDays) {
      var txt = l.ok ? 'disponível' : l.emDias ? 'de novo em ' + l.emDias + (l.emDias === 1 ? ' dia' : ' dias') : 'Limite de hoje';
      return esc(txt);
    }
    return esc('Restam ' + (l.ok ? l.restam : 0) + ' de ' + it.perDay + ' hoje');
  }
  // o item do dia pode ser comprado? No formato do ouroSituacao
  function itemSituacao(id) {
    var it = GD.ITEMS[id], p = IT.podeComprar(id, state.lojaItens, hojeDia(), state.gold, ouroLivre(), itemQtd(id));
    if (p.ok) return { ok: true, curto: '', motivo: '' };
    return { ok: false, motivo: lojaMotivo(id, p), curto: p.motivo === 'sem-ouro' || p.motivo === 'reservado' ? ouroSituacao(it.price, it.name).curto
      : p.motivo === 'cheia' ? 'Mochila cheia' : p.motivo !== 'limite' ? 'Indisponível' : it.everyDays && p.emDias > 1 ? 'Em ' + p.emDias + ' dias' : 'Amanhã' };
  }
  // o botão da compra: o preço (ou, sem poder, o motivo curto); rot: o texto antes do preço, na ficha ("Comprar · ")
  function lojaPrecoHtml(acao, id, price, nome, sit, rot) {
    return '<button type="button" class="btn btn--ouro loja-preco" data-acao="' + acao + '" data-id="' + esc(id) + '"' + indisponivel(sit.motivo) + '>' +
      (sit.ok ? (rot ? '<span>' + rot + '</span><span class="sr"> ' + esc(nome) + ' por </span>' : '<span class="sr">Comprar ' + esc(nome) + ' por </span>') + ouroHtml(price)
        : esc(sit.curto) + '<span class="sr">: ' + esc(nome) + '</span>') + '</button>';
  }
  // o cartão da vitrine: em cima, o ícone e o nome (abre a ficha, na gaveta); no meio, uma linha curta; embaixo, o preço.
  // o: { prod: 'item:torrao' | 'peca:<id>' | 'pedra:<n>', gid: a gaveta, n: o data-n (a mesma gaveta em dois cartões), icone,
  // nome, lim, classe da linha, preco: html }
  function lojaCartaoHtml(o, pc) {
    return '<article class="loja-cartao" data-produto="' + esc(o.prod) + '">' +
      '<button type="button" class="loja-topo" data-acao="gaveta-abrir" data-id="' + esc(o.gid) + '"' + (o.n ? ' data-n="' + o.n + '"' : '') +
        (pc ? ' aria-pressed="' + !!(ui.gaveta && ui.gaveta.id === o.gid) + '"' : ' aria-haspopup="dialog"') + '>' + o.icone + '<span class="loja-nome">' + esc(o.nome) + '</span><span class="sr">: ver o que faz</span></button>' +
      '<p class="loja-lim">' + o.lim + '</p>' + o.preco + '</article>';
  }
  // o limite do dia em quadradinhos (cheio: ainda dá para comprar) e num texto curto, sem contar Ouro nem mochila, e quantos ele tem
  function lojaProdutoHtml(id, pc) {
    var it = GD.ITEMS[id], l = IT.podeComprar(id, state.lojaItens, hojeDia(), Infinity, Infinity, 0), resta = l.ok ? (it.everyDays ? 1 : l.restam) : 0, pingos = '', txt;
    for (var i = 0; i < (it.perDay || 1); i++) pingos += '<i' + (i < resta ? '' : ' class="gasto"') + '></i>';
    if (it.everyDays) txt = l.ok ? '1 a cada ' + it.everyDays + ' dias' : l.emDias > 1 ? 'volta em ' + l.emDias + ' dias' : 'volta amanhã';
    else txt = resta > 1 ? 'restam ' + resta + ' hoje' : resta ? 'resta 1 hoje' : 'volta amanhã';
    return lojaCartaoHtml({ prod: 'item:' + id, gid: 'item:' + id, icone: itemIconeHtml(id), nome: it.name,
      lim: '<span class="loja-pingos" aria-hidden="true">' + pingos + '</span><span>' + txt + '</span> <span class="loja-tem">tem ' + fmt(itemQtd(id)) + '</span>',
      preco: lojaPrecoHtml('item-comprar', id, it.price, it.name, itemSituacao(id)) }, pc);
  }
  // o aviso da última compra (ui.lojaMsg: { tipo: 'item' | 'peca' | 'pedra', id, txt, falha }): sobe por cima da vitrine, sem
  // empurrar nada, com o atalho para usar ou equipar; com a folha aberta, fica no rodapé dela. Sai no próximo toque
  function lojaBrindeHtml(dentro) {
    var M = ui.lojaMsg;
    if (!M) return '';
    var ir = M.falha ? '' : M.tipo === 'peca' ? '<button type="button" data-acao="moch-ir" data-id="' + esc('pecas:' + M.id) + '">Equipar ›</button>'
      : M.tipo === 'item' && !dentro ? '<button type="button" data-acao="gaveta-abrir" data-id="' + esc('item:' + M.id) + '">Usar ›</button>' : '';
    return '<div class="loja-brinde' + (M.falha ? ' loja-brinde--falha' : '') + (dentro ? ' loja-brinde--dentro' : '') + '"><span>' + esc(M.txt) + '</span>' + ir + '</div>';
  }
  function lojaAvisa(tipo, id, txt, falha) {
    ui.lojaMsg = { tipo: tipo, id: id, txt: falha ? FALHA_SALVAR : txt, falha: !!falha };
    lojaComprou = performance.now();
    rerenderKeepScroll();
    motivoVivo(ui.lojaMsg.txt);   // a região viva anuncia (o aviso é só para ver)
  }
  // a compra de LOJA_CONFIRMA_DE de Ouro ou mais pede confirmação (L4: é cara, e um toque errado custa muito): o 1º toque no
  // preço abre a gaveta 'compra:<ação>:<id>', e só o botão dela chama a compra. true: abriu a pergunta, não compra
  var LOJA_CONFIRMA_DE = 1000;
  function lojaPergunta(b, acao, id, price) {
    var gid = 'compra:' + acao + ':' + id;
    if (price < LOJA_CONFIRMA_DE) return false;
    if (ui.gaveta && ui.gaveta.id === gid && b.closest('.gaveta')) { gavetaFecha(); return false; }   // (no PC, o cartão segue ao alcance: o preço dele não confirma)
    ui.item = null; ui.itemMsg = null;
    var tinha = !!ui.gaveta;
    gavetaAbre(gid, tinha ? ui.gaveta.de : { acao: acao, id: id });
    return true;
  }
  function lojaCompraHtml(gid, pc) {
    var p = gid.split(':'), it = p[1] === 'item-comprar' ? GD.ITEMS[p[2]] : GD.GEAR[p[2]], sit = p[1] === 'item-comprar' ? itemSituacao(p[2]) : ouroSituacao(it.price, it.name);
    return gavetaHtml(gid, 'Comprar ' + it.name + '?', noticeHtml() + '<div class="moch-topo">' + (p[1] === 'item-comprar' ? itemIconeHtml(p[2]) : pecaLadrilho(it)) + '<div><p>Custa ' + fmt(it.price) + ' de Ouro.</p>' +
        (sit.ok ? '<p><b>Sobram ' + fmt(state.gold - it.price) + ' de Ouro.</b></p>' : '') + '</div></div>',
      { pe: (sit.ok ? '' : '<p class="nota">' + esc(sit.motivo) + '</p>') + '<div class="acoes moch-pe"><button type="button" class="btn" data-acao="gaveta-fechar">Agora não</button>' + lojaPrecoHtml(p[1], p[2], it.price, it.name, sit) + '</div>', fixa: pc, voltar: '‹ Loja' });
  }
  var lojaComprou = -Infinity;   // quando foi a última compra (a guarda do toque duplo no preço, no clique da tela)
  function lojaPartesHtml() {
    return '<div class="haras-seg" role="group" aria-label="Partes da loja">' + LOJA_PARTES.map(function (a) {
      return '<button type="button" data-acao="loja-parte" data-id="' + esc(a.id) + '" aria-pressed="' + (ui.lojaParte === a.id) + '">' + esc(a.rotulo) + '</button>';
    }).join('') + '</div>';
  }
  // a casca da aba, nas duas partes: a cabeça em faixa, o corpo e a gaveta (no PC, o corpo à esquerda e o painel fixo à direita)
  function lojaCascaHtml(corpo, gav, pc, brinde) {
    var faixa = '<div class="loja-faixa">' + (temTela('cenas', 'loja') ? '<canvas data-cena-aba="loja" aria-hidden="true"></canvas>' : '') +
      '<h1 id="t-loja" tabindex="-1" data-foco>Loja</h1>' + lojaPartesHtml() + '</div>';
    corpo = faixa + noticeHtml() + corpo;   // (com a ficha aberta, o aviso já saiu dentro dela)
    return pc ? '<section class="tela loja-tela loja-tela--pc" aria-labelledby="t-loja"><div class="loja-esq">' + corpo + '</div>' + (brinde || '') + gav + '</section>'
      : '<section class="tela loja-tela" aria-labelledby="t-loja">' + corpo + (brinde || '') + gav + '</section>';
  }
  function renderLoja() {
    if (!LOJA_PARTES.some(function (a) { return a.id === ui.lojaParte; })) ui.lojaParte = 'comprar';
    if (ui.lojaParte === 'mochila') return renderMochila();
    var pc = colunaFixa(), Q = lojaEstado(), prat = Q ? Q.prat : 'itens', gav = lojaGavetaHtml(pc), folha = !pc && !!gav;
    var prats = Q ? '<div class="loja-prats" role="group" aria-label="Prateleiras da loja">' + LOJA_PRATS.map(function (p) {
      return '<button type="button" data-acao="loja-tab" data-id="' + p.id + '" aria-pressed="' + (p.id === prat) + '">' + (p.icone ? iconeHtml(p.icone, '') : '') + esc(p.rotulo) + '</button>';
    }).join('') + '</div>' : '';
    var corpo = prat === 'pecas' ? lojaPecasHtml(Q, pc) : prat === 'pedras' ? lojaPedrasHtml(pc)
      : '<div class="loja-vitrine" role="group" aria-label="Itens do dia">' + LOJA_ITENS.map(function (id) { return lojaProdutoHtml(id, pc); }).join('') + '</div>' +
        '<p class="loja-rot">Toque no item para ver o que ele faz; no preço, para comprar.</p>';
    return lojaCascaHtml(prats + reservaHtml() + corpo, gav, pc, folha ? '' : lojaBrindeHtml(false));
  }

  // ===========================================================================
  // A Mochila (plano 2026-12-28-loja-mochila-vitrine-e-grade): a grade do que o jogador tem, com três filtros, e a ficha de
  // cada item numa gaveta (folha no celular, painel fixo no PC), de onde ele também se usa. O que falta fica recolhido em
  // "Ainda não tem". A Pedra Negra (state.pedras) entra só para ver e ir a Peças: não é item do catálogo (MOCH_PEDRA).
  // Os dois mapas daqui (a finalidade e onde usa) são texto de interface; as regras são do Itens, do AFK e da Forja.
  // ===========================================================================
  var MOCH_FIN = [{ id: 'tudo', rotulo: 'Tudo' }, { id: 'cavalo', rotulo: 'Cavalo' }, { id: 'forja', rotulo: 'Forja' }, { id: 'trofeu', rotulo: 'Troféus' }];
  var MOCH_VAZIO = { cavalo: 'Nada para os cavalos ainda.', forja: 'Nenhum material ainda. Eles caem no treino.',
    trofeu: 'Nenhum troféu ainda. Cada oponente vencido no treino pode deixar o dele, raramente.' };
  var MOCH_PEDRA = { name: 'Pedra Negra', plural: 'Pedras Negras', desc: 'Melhora as peças de equipamento, na seção Peças da ficha.',
    origem: 'Compre na loja, em Pedras. Também cai no treino e sai da Forja.' };
  // a ordem da grade: os itens de uso, as comidas, a Pedra Negra, os da forja e os troféus
  var MOCH_ORDEM = ['comida', 'pedra', 'material', 'incomum', 'reforja', 'selo', 'trofeu'];
  function mochDef(id) { return id === 'pedra' ? (GEAR_ON ? MOCH_PEDRA : null) : hasOwn(GD.ITEMS, id) ? GD.ITEMS[id] : null; }
  function mochQtd(id) { return id === 'pedra' ? state.pedras : itemQtd(id); }
  function mochIcone(id) { return id === 'pedra' ? iconeHtml('pedra-negra', '🪨') : itemIconeHtml(id); }
  function itemFin(id) { var g = id === 'pedra' ? 'pedra' : GD.ITEMS[id].grupo; return !g || g === 'comida' ? 'cavalo' : g === 'trofeu' ? 'trofeu' : 'forja'; }
  var MOCH_IDS = GD.ITENS_USO.concat(MOCH_ORDEM.reduce(function (l, g) {
    return l.concat(g === 'pedra' ? (GEAR_ON ? ['pedra'] : []) : AFK_IDS.filter(function (id) { return GD.ITEMS[id].grupo === g; }));
  }, []));
  // onde o item se usa: 'cavalo' (com confirmação), 'comida' (o toque no cavalo já dá), 'redea' (o Redistribuir da ficha),
  // 'skills' (a seção Skills da ficha), 'direto' (a Aveia, sem cavalo), 'forja', 'pecas' e 'varios' (só o texto)
  function itemOnde(id) {
    if (id === 'pedra') return 'pecas';
    var it = GD.ITEMS[id];
    if (id === 'redea') return 'redea';
    if (id === 'pergaminho') return 'skills';
    if (!it.grupo) return 'cavalo';
    if (it.grupo === 'comida') return it.aveiaMin ? 'direto' : 'comida';
    return it.grupo === 'reforja' ? 'pecas' : it.grupo === 'selo' ? 'varios' : 'forja';
  }
  var ITEM_ONDE = { cavalo: 'Num cavalo, por aqui ou pela ficha dele.', comida: 'Num cavalo, por aqui ou em Alimentar, no Estábulo.',
    redea: 'Em Redistribuir, na seção Pontos da ficha do cavalo.', skills: 'Em Subir rank, na seção Skills da ficha do cavalo.',
    direto: 'Aqui mesmo, sem escolher cavalo.', forja: 'Na Forja, na Expedição.', pecas: 'Na seção Peças da ficha do cavalo.',
    varios: 'Na Forja, na reforja de uma peça e no último rank de uma skill.' };
  function mochGuardadas() {
    var em = {};
    state.mounts.forEach(function (m) { Object.keys(m.equip || {}).forEach(function (k) { if (m.equip[k]) em[m.equip[k]] = 1; }); });
    return state.items.filter(function (p) { return !hasOwn(em, p.uid); }).length;
  }
  function mochFocoVolta() {
    var de = ui.moch.de;
    ui.moch.de = null;
    if (de) focoNaLinha(de.acao, de.id);
  }

  // ---- a grade ----
  // o nome curto na célula de ícone repetido: os troféus de um ginásio são a mesma taça, e "Broto", "Tocha"… dizem de quem
  // são (a patente fica na ficha e no aria-label); '' nos outros, que têm ícone próprio
  function mochNome(id) {
    var p = String(id).split('-'), g = p[0] === 'trofeu' ? GD.GYMS[p[1]] : null;
    return g && g.etapas[+p[2]] ? g.etapas[+p[2]].nome.split(' ').pop() : '';
  }
  function mochCelHtml(id, pc) {
    var n = mochQtd(id), d = mochDef(id), g = 'item:' + id, nome = mochNome(id);
    return '<button type="button" class="moch-cel' + (n ? '' : ' moch-cel--falta') + (nome ? ' moch-cel--nome' : '') + '" data-acao="gaveta-abrir" data-id="' + esc(g) + '"' +
      (pc ? ' aria-pressed="' + !!(ui.gaveta && ui.gaveta.id === g) + '"' : ' aria-haspopup="dialog"') + ' aria-label="' + esc(n ? fmt(n) + ' ' + (n === 1 ? d.name : d.plural || d.name) : d.name + ', você não tem') + '">' +
      mochIcone(id) + '<b aria-hidden="true">' + (n ? fmt(n) : '?') + '</b>' + (nome ? '<span class="moch-nome" aria-hidden="true">' + esc(nome) + '</span>' : '') + '</button>';
  }
  function mochGradeHtml(pc) {
    var fin = ui.moch.fin, tem = MOCH_IDS.filter(function (id) { return mochQtd(id) > 0; });
    var falta = MOCH_IDS.filter(function (id) { return mochQtd(id) < 1 && itemFin(id) !== 'trofeu' && (fin === 'tudo' || itemFin(id) === fin); });
    var daqui = tem.filter(function (id) { return fin === 'tudo' || itemFin(id) === fin; });
    var grade = function (ids, rotulo) { return '<div class="moch-grade" role="group" aria-label="' + rotulo + '">' + ids.map(function (id) { return mochCelHtml(id, pc); }).join('') + '</div>'; };
    var html = '<div class="moch-filtros" role="group" aria-label="Filtrar a mochila">' + MOCH_FIN.map(function (f) {
      var n = tem.filter(function (id) { return f.id === 'tudo' || itemFin(id) === f.id; }).length;
      return '<button type="button" data-acao="moch-fin" data-id="' + f.id + '" aria-pressed="' + (f.id === fin) + '">' + esc(f.rotulo) + ' <small>' + n + '</small></button>';
    }).join('') + '</div>';
    if (daqui.length) html += grade(daqui, 'Itens que você tem');
    else if (tem.length) html += '<p class="moch-vazia">' + esc(MOCH_VAZIO[fin]) + '</p>';
    else html += '<div class="moch-vazia"><h2>Mochila vazia</h2><p>Itens vêm da Loja, da recompensa diária, dos ginásios e do treino.</p>' +
      '<button type="button" class="btn btn--ouro" data-acao="loja-parte" data-id="comprar">Ir às compras</button></div>';
    var g = GEAR_ON && (fin === 'tudo' || fin === 'forja') ? mochGuardadas() : 0;
    if (g) html += '<button type="button" class="moch-linha" data-acao="moch-ir" data-id="pecas">' + iconeHtml('slot-sela', '') + 'Peças guardadas: ' + fmt(g) + ' <span aria-hidden="true">›</span></button>';
    if (falta.length) html += '<button type="button" class="moch-linha" data-acao="moch-falta" aria-expanded="' + ui.moch.falta + '"><span aria-hidden="true">' + (ui.moch.falta ? '▾' : '▸') + '</span> Ainda não tem: ' + falta.length + '</button>' +
      (ui.moch.falta ? grade(falta, 'Itens que você ainda não tem') : '');
    return html;
  }
  function renderMochila() {
    var pc = colunaFixa(), gav = mochGavetaHtml(pc);
    return lojaCascaHtml(mochGradeHtml(pc), gav, pc);
  }

  // ---- a ficha do item e o uso, na mesma gaveta (ui.gaveta.id = 'item:<id>', com ui.item) ----
  // (na parte Comprar, a mesma ficha para o que está à venda; e a da peça, 'peca:<id>', que não passa por ui.item)
  function lojaAbre(gid, n) {
    var tipo = String(gid).slice(0, 5), id = String(gid).slice(5), de = { acao: 'gaveta-abrir', id: gid, n: n };
    if (tipo === 'peca:') {
      if (!GEAR_ON || ui.lojaParte !== 'comprar' || !lojaVende(id)) return;
      ui.item = null; ui.itemMsg = null;
      gavetaAbre(gid, de); return;
    }
    if (tipo !== 'item:' || !mochDef(id) || (ui.lojaParte !== 'mochila' && id !== 'pedra' && LOJA_ITENS.indexOf(id) < 0)) return;
    ui.item = { id: id, mountUid: null, skillId: null, passo: 'cavalo', origem: 'mochila' }; ui.itemMsg = null;
    gavetaAbre(gid, de);
  }
  // outro passo na mesma gaveta (ou o mesmo, conferido de novo): o foco no título dela; a guarda do toque duplo recomeça
  function mochPasso() {
    rerenderKeepScroll();
    gavetaFoco();
    gavetaAbriu = performance.now();
  }
  // o Esc e o Cancelar no meio do uso voltam um passo; false: não há passo a voltar (a gaveta fecha)
  function mochEsc() {
    var F = ui.item;
    if (!F || F.origem !== 'mochila' || (F.passo !== 'skill' && F.passo !== 'confirma')) return false;
    if (F.passo === 'confirma' && F.id === 'cupom') F.skillId = null; else F.mountUid = null;
    F.passo = F.passo === 'confirma' && F.id === 'cupom' ? 'skill' : 'cavalo';
    ui.itemMsg = null;
    mochPasso();
    return true;
  }
  // uma linha da lista de cavalos: o busto, o nome, o nível, a raridade e o elemento; quem não pode, com o motivo embaixo
  function mochCavaloHtml(m, acao, id, mot, fim) {
    var ativa = m.uid === state.activeId;
    return '<li><button type="button" class="haras-linha moch-cavalo" data-acao="' + acao + '" data-id="' + esc(id) + '" aria-label="' +
        esc(m.name + ' #' + uidNum(m.uid) + ', ' + sexoNomeTxt(m.sex) + ', nível ' + m.level + (ativa ? ', ativa' : '') + '. ' + fim) + '"' + indisponivel(mot) + '>' +
      portraitHtml(m, { selo: true, tamanho: 'pequeno', parado: true }) +
      '<span class="haras-linha-meio"><span class="haras-linha-nome"><b>' + esc(m.name) + '</b>' + sexoIconeHtml(m.sex) + '</span>' +
        '<span class="haras-linha-meta">' + rarityHtml(m.rarity) + iconHtml(m.element) + (ativa ? '<span class="badge-ativa">Ativa</span>' : '') + '</span></span>' +
      '<span class="haras-linha-fim">' + pixelSvg(SETA_ROWS, 'moch-seta') + '</span></button>' + (mot ? '<p class="nota">' + esc(mot) + '</p>' : '') + '</li>';
  }
  function mochCavalosHtml(id, onde) {
    var nome = GD.ITEMS[id].name;
    return '<h3 class="moch-pergunta">' + (onde === 'skills' ? 'Skills de qual cavalo?' : 'Em qual cavalo?') + '</h3><ul class="montarias item-escolha moch-cavalos">' + state.mounts.map(function (m) {
      if (onde === 'skills') return mochCavaloHtml(m, 'moch-ir', 'skills:' + m.uid, '', 'Abrir as skills.');
      if (onde === 'comida') return mochCavaloHtml(m, 'comida-dar', m.uid, comidaMotivo(id, m), 'Dar ' + nome + '.');
      return mochCavaloHtml(m, 'item-cavalo', m.uid, motivoUso(id, m), 'Usar ' + nome + ' neste cavalo.');
    }).join('') + '</ul>';
  }
  function mochBotao(acao, id, txt, classe, mot) {
    return '<button type="button" class="btn' + (classe ? ' ' + classe : '') + '" data-acao="' + acao + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + indisponivel(mot) + '>' + txt + '</button>';
  }
  // a gaveta da Mochila: { titulo, corpo, pe } do passo aberto. No PC, sem item escolhido, o painel com a dica
  function mochGavetaHtml(pc) {
    var F = ui.item, id = ui.gaveta && String(ui.gaveta.id).slice(5), d = F && F.id === id ? mochDef(id) : null;
    var naLoja = ui.lojaParte === 'comprar';   // a ficha aberta pela vitrine: com o "Comprar" no rodapé
    if (!d) return !pc ? '' : naLoja ? gavetaHtml('loja', 'Loja', '<p class="moch-dica">Toque num produto para ver o que ele faz.</p>', { fixa: true })
      : gavetaHtml('mochila', 'Mochila', '<p class="moch-dica">Toque num item para ver o que ele faz.</p>', { fixa: true });
    var n = mochQtd(id), titulo = d.name, corpo, pe = '', antes = '', P = null;
    if (F.passo === 'cavalo') {
      var onde = itemOnde(id), mot = '';
      corpo = '<div class="moch-topo">' + mochIcone(id) + '<div><p class="moch-tem"><b>' + (n ? 'Você tem ' + fmt(n) : 'Você não tem') + '</b>' + (id === 'pedra' ? '' : comidaFelHtml(id, 'comida-fel')) + '</p><p>' + esc(d.desc) + '</p></div></div>' +
        (F.aviso ? '<p class="aviso">' + esc(F.aviso) + '</p>' : '') +
        '<dl class="moch-dados"><div><dt>De onde vem</dt><dd>' + esc(d.origem) + '</dd></div><div><dt>Onde usa</dt><dd>' + esc(ITEM_ONDE[onde]) + '</dd></div>' +
        (d.price ? '<div><dt>Na loja</dt><dd>' + lojaLimiteHtml(id, hojeDia()) + '</dd></div>' : '') + '</dl>';
      if (n && (onde === 'cavalo' || onde === 'comida' || onde === 'redea' || onde === 'skills')) corpo += mochCavalosHtml(id, onde);
      else if (n && onde === 'direto') { mot = comidaMotivo(id, null); pe = mochBotao('comida-usar', id, 'Usar', 'btn--ouro', mot); }
      else if (n && onde === 'forja') pe = mochBotao('moch-ir', 'forja:' + id, 'Ir para a Forja ›', 'btn--ouro');
      else if (n && onde === 'pecas') pe = mochBotao('moch-ir', 'pecas', 'Ir para Peças ›', 'btn--ouro');
      else if (!n && !naLoja && (d.price || id === 'pedra')) pe = mochBotao('loja-parte', 'comprar', 'Comprar na Loja ›', 'btn--ouro');
      if (mot) corpo += '<p class="nota">' + esc(mot) + '</p>';
      if (naLoja && d.price) { P = itemSituacao(id); antes = lojaPeAntes(pc, P, d.price); pe = lojaPrecoHtml('item-comprar', id, d.price, d.name, P, 'Comprar ·'); }
    } else if (F.passo === 'fim') {
      titulo = 'Pronto';
      corpo = '<div class="item-passo moch-passo"><div class="moch-topo">' + mochIcone(id) + '<div><p>' + esc(F.txt) + '</p><p class="nota">' + esc(n ? (n === 1 ? 'Sobra 1.' : 'Sobram ' + fmt(n) + '.') : 'Era o último.') + '</p></div></div></div>';
      pe = (n ? mochBotao('item-outro', id, 'Usar outro') : '') + mochBotao('gaveta-fechar', null, 'Fechar', 'btn--ouro');
    } else {
      P = itemPassoMiolo(F);
      titulo = F.passo === 'skill' ? 'Qual skill sai?' : P.m ? 'Usar em ' + P.m.name + '?' : 'Usar ' + d.name;
      corpo = '<div class="item-passo moch-passo"><p class="moch-qual">' + mochIcone(id) + '<b>' + esc(d.name) + '</b></p>' + P.corpo + '</div>';
      pe = mochBotao('item-cancelar', null, 'Cancelar') + P.confirmar;
    }
    return gavetaHtml(ui.gaveta.id, titulo, noticeHtml() + corpo, { pe: pe ? antes + '<div class="acoes moch-pe">' + pe + '</div>' : '', fixa: pc, voltar: naLoja ? '‹ Loja' : '‹ Mochila' });
  }
  // o que vem em cima do botão de comprar, no rodapé da ficha: o aviso da compra (na folha) e, sem poder comprar, o preço
  // (o botão está com o motivo no lugar dele) e o porquê
  function lojaPeAntes(pc, sit, price) { return (pc ? '' : lojaBrindeHtml(true)) + (sit.ok ? '' : '<p class="nota">Custa ' + fmt(price) + ' de Ouro. ' + esc(sit.motivo) + '</p>'); }
  // a gaveta da parte Comprar: a ficha da peça ou a do item (a mesma da Mochila)
  function lojaGavetaHtml(pc) {
    var gid = ui.gaveta ? String(ui.gaveta.id) : '';
    if (gid.indexOf('compra:') === 0) return lojaCompraHtml(gid, pc);
    return gid.indexOf('peca:') === 0 && lojaVende(gid.slice(5)) ? pecaFichaHtml(GD.GEAR[gid.slice(5)], pc) : mochGavetaHtml(pc);
  }

  // ===========================================================================
  // Usar os itens (spec de itens §4, §5, §8): pela Mochila (a escolha do cavalo, no Cupom a da skill que sai, e a
  // confirmação) e pela ficha (Torrão e Estrela na aba Status; Manual e "Trocar" na aba Skills; direto à confirmação). As
  // regras são do Itens: aqui cada passo confere de novo com o estado atual, e usaItem grava o uso de uma vez. O resultado
  // do Cupom e do Manual só é sorteado no Confirmar (a confirmação diz o que o item faz e a chance, nunca o resultado). A
  // Rédea nova não passa por usaItem: ela só escolhe o cavalo e leva ao Redistribuir da ficha dele (o custo é o de sempre).
  // ===========================================================================
  var CAVALO_SAIU = 'Este cavalo não está mais no estábulo.';
  var SKILL_SAIU = 'Esta skill não está mais nas vagas deste cavalo.';
  // por que o item não pode ser usado neste cavalo agora ('' quando pode); m null: o cavalo saiu do save
  function motivoUso(id, m) {
    if (!m) return CAVALO_SAIU;
    if (id === 'redea') { var pr = podeRedistribuir(m); return pr.ok ? '' : pr.motivo; }
    var p = IT.podeUsar(id, m, { tem: itemQtd(id), ativaComSala: m.uid === state.activeId && !!state.pending });
    return p.ok ? '' : p.motivo;
  }
  // o Cupom precisa que a skill escolhida continue nas vagas (outra aba pode tê-la trocado)
  function motivoUsoSkill(id, m, skillId) {
    var mot = motivoUso(id, m);
    if (!mot && id === 'cupom' && (m.skills.indexOf(skillId) < 0 || !hasOwn(GD.SKILLS, skillId))) mot = SKILL_SAIU;
    return mot;
  }
  function skillNome(id) { return hasOwn(GD.SKILLS, id) ? GD.SKILLS[id].name : String(id); }
  function torroesTxt(m, rotulo) { return (rotulo || 'Torrões usados') + ': ' + RS.torroesOf(m) + ' de ' + GD.ITEMS.torrao.cap; }
  function naMochilaTxt(id) { return 'Na mochila: ' + fmt(itemQtd(id)); }
  // um botão de uso na ficha ("Usar Torrão de açúcar"), ao lado das linhas de informação (o que o jogador tem, ...) e,
  // quando não pode, com o motivo escrito embaixo
  function itemUsoHtml(id, m, infos) {
    var mot = motivoUso(id, m);
    return '<div class="item-uso"><button type="button" class="btn btn--pequeno" data-acao="item-usar" data-id="' + esc(id) + '" data-mount="' + esc(m.uid) + '"' +
      indisponivel(mot) + '>' + esc('Usar ' + GD.ITEMS[id].name) + '</button><span class="item-uso-info">' +
      infos.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</span>' + (mot ? '<p class="nota">' + esc(mot) + '</p>' : '') + '</div>';
  }
  // seção Pontos: Torrão e Estrela, só quando a mochila tem o item. Devolve { html, n }: n conta os que este cavalo pode usar
  function itensStatusHtml(m) {
    var usos = [], n = ['torrao', 'estrela'].filter(function (id) { return itemQtd(id) > 0 && !motivoUso(id, m); }).length;
    if (itemQtd('torrao') > 0) usos.push(itemUsoHtml('torrao', m, [naMochilaTxt('torrao'), torroesTxt(m, 'Torrões')]));
    if (itemQtd('estrela') > 0) usos.push(itemUsoHtml('estrela', m, [naMochilaTxt('estrela')]));
    return { html: usos.length ? '<div class="item-usos">' + usos.join('') + '</div>' : '', n: n };
  }
  // ---- Rank das skills de vaga (spec 2026-11-19): sobe com Ouro + Pergaminhos de técnica, sem sorteio e sem volta.
  // o contexto do Itens.podeSubirRank: o Ouro fora do reservado para a entrada da sala aberta, o saldo todo, os
  // Pergaminhos da mochila e se o cavalo é o ativo com páreo aberto (o Poder dele não pode passar do que a sala viu)
  function rankCtx(m) {
    return { ouroLivre: ouroLivre(), ouro: state.gold, pergaminhos: itemQtd('pergaminho'), selos: itemQtd('selo'), salaAbertaAtivo: m.uid === state.activeId && !!state.pending };
  }
  function rankCustoHtml(custo) {
    return '<span class="rank-custo">' + ouroHtml(custo.ouro) + '<span class="rank-mais" aria-hidden="true">+</span>' +
      '<span class="rank-perg">' + itemIconeHtml('pergaminho') + '<span class="sr"> e </span><b>' + custo.perg + '</b><span class="sr"> ' +
      esc(custo.perg === 1 ? GD.ITEMS.pergaminho.name : GD.ITEMS.pergaminho.plural) + '</span></span>' +
      (custo.selo ? '<span class="rank-mais" aria-hidden="true">+</span><span class="rank-perg rank-selo">' + itemIconeHtml('selo') + '<span class="sr"> e </span><b>' + custo.selo + '</b><span class="sr"> ' +
        esc(custo.selo === 1 ? GD.ITEMS.selo.name : GD.ITEMS.selo.plural) + '</span></span>' : '') + '</span>';
  }
  // a linha do próximo rank dentro do bloco da skill: o efeito que vem (no IV → V, também o marco); no V, o marco ativo
  function rankProxHtml(id, rank) {
    var max = GD.SKILL_RANKS.max;
    if (rank >= max) return '<span class="rank-prox rank-prox--max">' + esc('Rank máximo. Marco ativo: ' + RS.skillMarcoDesc(id) + '.') + '</span>';
    return '<span class="rank-prox"><b>' + esc('Rank ' + ROMANOS[rank + 1] + ': ') + '</b>' + esc(RS.skillDesc(id, rank + 1)) +
      (rank + 1 === max ? ' <b class="rank-marco">' + esc('Marco: ' + RS.skillMarcoDesc(id) + '.') + '</b>' : '') + '</span>';
  }
  // aba Skills: as skills das vagas, cada uma com o rank (5 marcas), o efeito de agora e o do próximo rank, o custo e
  // "Subir rank"; e "Trocar" quando há Cupom (a skill de tipo não ocupa vaga, não tem rank e nunca troca)
  function skillsVagasHtml(m) {
    var cupom = itemQtd('cupom') > 0, mot = cupom ? motivoUso('cupom', m) : '', algum = false, ctx = rankCtx(m);
    var lista = m.skills.map(function (id) {
      if (!hasOwn(GD.SKILLS, id)) return '';
      var rank = RS.rankOf(m, id), p = IT.podeSubirRank(m, id, ctx), noMax = rank >= GD.SKILL_RANKS.max;
      var subir = noMax ? '<span class="rank-max-selo">Rank máximo</span>'
        : '<button type="button" class="btn btn--pequeno btn--ouro" data-acao="rank-subir" data-mount="' + esc(m.uid) + '" data-skill="' + esc(id) + '"' + indisponivel(p.ok ? '' : p.motivo + '.') + '>' +
          'Subir rank<span class="sr"> ' + esc('de ' + skillNome(id) + ' para ' + ROMANOS[rank + 1]) + '</span></button>';
      var trocar = '';
      if (cupom) {
        algum = true;
        trocar = '<button type="button" class="btn btn--pequeno" data-acao="item-usar" data-id="cupom" data-mount="' + esc(m.uid) + '" data-skill="' + esc(id) + '"' + indisponivel(mot) + '>' +
          'Trocar<span class="sr"> ' + esc(skillNome(id) + ' (usa 1 ' + GD.ITEMS.cupom.name + ')') + '</span></button>';
      }
      return '<div class="item-uso item-uso--skill skill-rank" data-skill="' + esc(id) + '" data-rank="' + rank + '">' + skillHtml(id, 32, skillQuandoTxt(id, m), rank, rankProxHtml(id, rank)) +
        '<div class="rank-acoes">' + (noMax ? '' : rankCustoHtml(p.custo)) + subir + trocar + '</div></div>';
    }).join('');
    return skillRankTopoHtml() + lista + (algum && mot ? '<p class="nota">' + esc('Trocar: ' + mot) + '</p>' : '');
  }
  // o passo de confirmação do "Subir rank" (ui.montaria.rank = { skillId }), no lugar da seção: o antes e o depois, o
  // custo e o Poder; sem sorteio e sem volta. Desenhado com o estado atual (o que mudou aparece apagado, com o motivo).
  function rankPassoHtml(m) {
    var id = ui.montaria.rank.skillId, rank = RS.rankOf(m, id), max = GD.SKILL_RANKS.max;
    var p = IT.podeSubirRank(m, id, rankCtx(m)), mot = p.ok ? '' : p.motivo + '.';
    var falha = ui.itemMsg && ui.itemMsg.passo ? ui.itemMsg.txt : '';
    var corpo = '';
    if (rank < max) {
      var depois = clone(m); depois.skillRanks = IT.subirRank(m, id).skillRanks;
      corpo = '<p class="rank-de-para">' + skillIcone(id, 32) + '<b>' + esc(skillNome(id)) + '</b>' + rankMarcasHtml(rank) + '<span aria-hidden="true">→</span><span class="sr"> para </span>' + rankMarcasHtml(rank + 1) + '</p>' +
        '<dl class="rank-antes-depois"><div><dt>' + esc('Agora (rank ' + ROMANOS[rank] + ')') + '</dt><dd>' + esc(RS.skillDesc(id, rank)) + '</dd></div>' +
        '<div><dt>' + esc('Depois (rank ' + ROMANOS[rank + 1] + ')') + '</dt><dd>' + esc(RS.skillDesc(id, rank + 1)) +
          (rank + 1 === max ? ' <b class="rank-marco">' + esc('Marco: ' + RS.skillMarcoDesc(id) + '.') + '</b>' : '') + '</dd></div></dl>' +
        '<p class="rank-custo-linha">Custo: ' + rankCustoHtml(p.custo) + '</p>' +
        '<p class="nota">' + esc('Poder ' + RS.powerRating(m) + ' → ' + RS.powerRating(depois) + '. Subir rank não falha e não tem volta.') + '</p>';
    }
    return '<section class="item-passo rank-passo" aria-labelledby="t-rank">' + noticeHtml() +
      '<h2 class="titulo" id="t-rank" tabindex="-1" data-foco-item>Subir rank</h2>' + corpo +
      (mot ? '<p class="nota rank-motivo">' + esc(mot) + '</p>' : '') + (falha ? '<p class="aviso" role="status">' + esc(falha) + '</p>' : '') +
      '<div class="acoes"><button type="button" class="btn btn--ouro" data-acao="rank-confirmar"' + indisponivel(mot) + '>Confirmar</button>' +
      '<button type="button" class="btn" data-acao="rank-cancelar">Cancelar</button></div></section>';
  }
  // Sobe o rank: confere de novo (depois de sincronizar com outras abas), desconta o Ouro e os Pergaminhos e grava tudo de
  // uma vez (gravaGasto, o padrão do usaItem). 'ok', 'outra-aba' ou o motivo da recusa (FALHA_SALVAR se não gravou).
  function sobeRank(uid, skillId) {
    var s0 = state;
    persist();
    if (state !== s0) return 'outra-aba';
    var m = mountByUid(uid);
    if (!m) return 'Este cavalo não está mais no estábulo.';
    var p = IT.podeSubirRank(m, skillId, rankCtx(m));
    if (!p.ok) return p.motivo + '.';
    var antes = clone(state), r = IT.subirRank(m, skillId);
    if (!r) return 'Rank máximo.';   // não acontece: o podeSubirRank já conferiu
    m.skillRanks = r.skillRanks;
    state.gold -= r.ouro;
    state.mochila.pergaminho = itemQtd('pergaminho') - r.perg;
    if (r.selo) state.mochila.selo = itemQtd('selo') - r.selo;
    var g = gravaGasto(s0, antes);
    if (g === 'outra-aba') return 'outra-aba';
    if (g === 'falhou') return FALHA_SALVAR;
    var novo = r.skillRanks[skillId];
    ui.itemMsg = { id: 'pergaminho', uid: m.uid, origem: 'ficha', txt: skillNome(skillId) + ' subiu para o rank ' + ROMANOS[novo] + '.' +
      (novo >= GD.SKILL_RANKS.max ? ' Marco liberado: ' + RS.skillMarcoDesc(skillId) + '.' : '') };
    return 'ok';
  }
  // o que o item vai fazer, no passo da confirmação (sem sortear nada)
  function confirmaTxt(F, m) {
    var fim = ' O item é gasto e não tem volta.';
    switch (F.id) {
      case 'torrao': return m.name + ' ganha 1 ponto a mais para distribuir, para sempre (' + torroesTxt(m) + ').' + fim;
      case 'estrela':
        var g = RS.starsOf(m);
        return (g < 3 ? m.name + ' sobe de ' + g + ' para ' + (g + 1) + ' estrelas; os pontos a mais aparecem para distribuir.' : m.name + ' já tem 3 estrelas.') + fim;
      case 'cupom':
        var rkSai = RS.rankOf(m, F.skillId);
        return skillNome(F.skillId) + ' sai das vagas de ' + m.name + ' e entra outra skill, sorteada entre as que ele pode aprender, no rank I.' +
          (rkSai > 1 ? ' Rank ' + ROMANOS[rkSai] + ' de ' + skillNome(F.skillId) + ' será perdido.' : '') + fim;
      default: return m.name + ' tenta aprender uma skill nova na hora: ' + Math.round(GD.ITEMS.manual.chance * 100) + '% de chance. Aprendendo ou não, o manual é gasto e não tem volta.';
    }
  }
  // o miolo do passo aberto do uso (ui.item): a escolha da skill que sai (Cupom) ou a confirmação. Desenhado a cada vez com o
  // estado atual: o que mudou (outra aba) aparece apagado com o motivo. Usado na seção da ficha do cavalo e na gaveta da Mochila
  function itemPassoMiolo(F) {
    var m = F.mountUid ? mountByUid(F.mountUid) : null, corpo = '', confirmar = '';
    if (F.passo === 'skill') {
      var motS = motivoUso(F.id, m);
      if (m) {
        corpo = '<p>' + esc('Qual skill sai das vagas de ' + m.name + '? Entra outra, sorteada entre as que ele pode aprender.') + '</p>' +
          '<div class="opcoes item-skills">' + m.skills.filter(function (s) { return hasOwn(GD.SKILLS, s); }).map(function (s) {
            // ajustes 1: o nome e o rank no botão da escolha; o resumo embaixo e o texto completo no "ⓘ" ao lado
            var rk = RS.rankOf(m, s);
            return '<div class="item-skill-opcao">' + skillDicaHtml(s, { rank: rk, cabeca: '<button type="button" class="btn item-skill" data-acao="item-skill" data-id="' + esc(s) + '"' + indisponivel(motS) + '>' +
              skillIcone(s, 16) + '<span class="item-skill-nome">' + esc(skillNome(s)) + '</span>' + rankMarcasHtml(rk) + '</button>' }) + '</div>';
          }).join('') + '</div>';
      }
      if (motS) corpo += '<p class="nota">' + esc(motS) + '</p>';
    } else {
      var motC = motivoUsoSkill(F.id, m, F.skillId), falha = ui.itemMsg && ui.itemMsg.passo ? ui.itemMsg.txt : '';
      corpo = (m ? '<p class="item-confirma-txt">' + esc(confirmaTxt(F, m)) + '</p>' : '') + (motC ? '<p class="nota">' + esc(motC) + '</p>' : '') +
        (falha ? '<p class="aviso" role="status">' + esc(falha) + '</p>' : '');
      confirmar = '<button type="button" class="btn btn--ouro" data-acao="item-confirmar"' + indisponivel(motC) + '>Confirmar</button>';
    }
    return { m: m, corpo: corpo, confirmar: confirmar };
  }
  // o passo dentro da seção da ficha do cavalo
  function itemPassoHtml() {
    var F = ui.item, P = itemPassoMiolo(F);
    return '<section class="item-passo" aria-labelledby="t-item">' + noticeHtml() +
      '<h2 class="titulo" id="t-item" tabindex="-1" data-foco-item>' + esc('Usar ' + GD.ITEMS[F.id].name) + '</h2>' +
      itemLinhaHtml(F.id) + P.corpo +
      '<div class="acoes">' + P.confirmar + '<button type="button" class="btn" data-acao="item-cancelar">Cancelar</button></div></section>';
  }
  // desenha o passo do uso (ou a tela de origem, sem ele) do topo, com o foco no título do passo
  function itemPasso() {
    if (ui.item && ui.item.origem === 'mochila') { mochPasso(); return; }
    render();
    try { window.scrollTo(0, 0); } catch (e) { /* ignora */ }
    var h = telaEl.querySelector('[data-foco-item]') || telaEl.querySelector('[data-foco]');
    if (h) { try { h.focus({ preventScroll: true }); } catch (e2) { h.focus(); } }
  }
  // de volta à tela de origem (depois de usar ou cancelar): o foco no botão de onde o uso começou, se ele continua lá
  function itemVolta(F) {
    render();
    var el = telaEl.querySelector('[data-acao="item-usar"][data-id="' + F.id + '"]' + (F.skillId ? '[data-skill="' + F.skillId + '"]' : ''));
    if (!el) { itemPasso(); return; }
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }
  // de volta à aba Skills depois de subir o rank ou cancelar: o foco no "Subir rank" da mesma skill (ou no bloco dela,
  // se ela chegou ao rank máximo e o botão saiu)
  function rankVolta(skillId) {
    render();
    var el = telaEl.querySelector('[data-acao="rank-subir"][data-skill="' + skillId + '"]');
    if (!el) { var h = telaEl.querySelector('[data-foco]'); if (h) { try { h.focus({ preventScroll: true }); } catch (e0) { h.focus(); } } return; }
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }
  // toque recusado num passo: desenha de novo (a tela pode estar velha) e diz o porquê, como no botão indisponível
  function recusaItem(sel, txt) {
    rerenderKeepScroll();
    var bt = sel ? telaEl.querySelector(sel) : null;
    if (bt && bt.getAttribute('data-motivo') === txt) mostraMotivo(bt); else motivoVivo(txt);
  }
  function seletorDe(b) {
    var s = '[data-acao="' + b.getAttribute('data-acao') + '"]';
    ['data-id', 'data-mount', 'data-skill'].forEach(function (a) { var v = b.getAttribute(a); if (v != null) s += '[' + a + '="' + v + '"]'; });
    return s;
  }
  // Usa o item no cavalo: confere de novo (depois de sincronizar com outras abas), aplica numa cópia do estado, soma 1 ao
  // contador de usos sorteados (Cupom, Manual: o sorteio é o da seed do save com esse contador), tira 1 da mochila e grava
  // tudo de uma vez (gravaGasto). Devolve 'ok' (o aviso do resultado fica em ui.itemMsg), 'outra-aba' (um save de outra
  // aba foi adotado e a tela já foi desenhada de novo: nada foi gasto nem sorteado) ou o motivo da recusa (FALHA_SALVAR
  // se a gravação falhou: o state volta ao de antes e nenhum resultado aparece).
  function usaItem(id, uid, skillId) {
    if (id !== 'torrao' && id !== 'estrela' && id !== 'cupom' && id !== 'manual') return IT.podeUsar(id, null, {}).motivo;
    var s0 = state;
    persist();
    if (state !== s0) return 'outra-aba';
    var m = mountByUid(uid), mot = motivoUsoSkill(id, m, skillId);
    if (mot) return mot;
    var antes = clone(state), livres0 = RS.freePoints(m), r = null, txt;
    if (id === 'cupom' || id === 'manual') {
      r = id === 'cupom' ? IT.trocarSkill(m, skillId, state.seedBase, state.itemCounter) : IT.tentarDoma(m, state.seedBase, state.itemCounter);
      if (!r) return 'Este item não pode ser usado neste cavalo agora.';   // não acontece: podeUsar já garantiu a skill, a vaga e a candidata
      m.skills = r.skills;
      m.skillRanks = r.skillRanks;   // a que entra (Cupom) ou a aprendida (Manual) fica no rank 1; a que sai perde o rank
      state.itemCounter += 1;
      txt = id === 'cupom' ? skillNome(r.sai) + (r.rankPerdido > 1 ? ' (rank ' + ROMANOS[r.rankPerdido] + ')' : '') + ' saiu e entrou ' + skillNome(r.entra) + (r.rankPerdido > 1 ? ', no rank I.' : '.')
        : r.aprendeu ? m.name + ' aprendeu ' + skillNome(r.aprendeu) + '!' : 'Não foi desta vez: ' + m.name + ' não aprendeu. O manual foi usado.';
    } else if (id === 'torrao') {
      m.torroes = IT.usarTorrao(m).torroes;
      txt = m.name + ' ganhou 1 ponto para distribuir. ' + torroesTxt(m) + '.';
    } else {
      m.grau = IT.usarEstrela(m).grau;
      txt = m.name + ' agora tem ' + m.grau + ' estrelas e ganhou ' + pontosTxt(RS.freePoints(m) - livres0) + ' para distribuir.';
    }
    state.mochila[id] -= 1;
    var g = gravaGasto(s0, antes);
    if (g === 'outra-aba') return 'outra-aba';
    if (g === 'falhou') return FALHA_SALVAR;
    ui.itemMsg = { id: id, uid: m.uid, origem: ui.item ? ui.item.origem : 'mochila', txt: txt };
    return 'ok';
  }

  // ===========================================================================
  // Loja: peças do catálogo (shop) por slot e Pedras Negras. Compra não equipa.
  // ===========================================================================
  var LOJA_PRATS = [{ id: 'itens', rotulo: 'Do dia' }, { id: 'pecas', rotulo: 'Peças', icone: 'slot-ferraduras' }, { id: 'pedras', rotulo: 'Pedras', icone: 'pedra-negra' }];
  // o que a loja-tab aceita: uma prateleira ou um tipo de peça (que abre a prateleira Peças nele)
  var LOJA_TABS = LOJA_PRATS.map(function (p) { return p.id; }).concat(GR.SLOTS);
  // a prateleira aberta e o tipo de peça (ui.loja, não gravado); null com o equipamento suspenso (só os itens do dia)
  function lojaEstado() {
    if (!GEAR_ON) return null;
    if (!ui.loja) ui.loja = { prat: 'itens', slot: GR.SLOTS[0] };
    return ui.loja;
  }
  function lojaVende(id) { return hasOwn(GD.GEAR, id) && !!GD.GEAR[id].shop && GD.GEAR[id].price > 0; }

  // o principal da peça contra o da que a montaria ativa usa no slot (com o +N dela): null com o slot vazio
  function lojaDiff(def) {
    var gear = gearOf(activeMount()), cur = null, main = GD.GEAR_SLOT_INFO[def.slot].main;
    gear.pieces.forEach(function (p) { if (p.slot === def.slot) cur = p; });
    if (!cur) return null;
    var d = pieceMods(def.id, 0)[main] - pieceMods(cur.id, cur.plus)[main];
    return Math.abs(d) < 1e-9 ? 0 : d;
  }
  // por extenso, na ficha da peça
  function lojaDiffTxt(def) {
    var d = lojaDiff(def);
    if (d === null) return 'slot vazio';
    if (!d) return 'igual à equipada';
    return (d > 0 ? '+' : '−') + statNum2(Math.abs(d)) + ' ' + GD.STATS[GD.GEAR_SLOT_INFO[def.slot].main].short + ' em relação à equipada';
  }
  // no cartão: a seta e o número (a cor só reforça)
  function lojaDiffCurtoHtml(def) {
    var d = lojaDiff(def);
    if (!d) return '<span class="loja-diff">' + (d === null ? 'slot vazio' : 'igual à sua') + '</span>';
    return '<span class="loja-diff loja-diff--' + (d > 0 ? 'mais' : 'menos') + '"><span class="sr">' + (d > 0 ? 'melhor em ' : 'pior em ') + '</span><span aria-hidden="true">' + (d > 0 ? '▲ ' : '▼ ') + '</span>' + statNum2(Math.abs(d)) + '</span>';
  }
  function pecaMainTxt(def) { return '+' + statNum2(def.main) + ' ' + GD.STATS[GD.GEAR_SLOT_INFO[def.slot].main].short; }
  // o ícone do tipo num ladrilho com a moldura da cor da raridade
  function pecaLadrilho(def) { return '<span class="loja-ladrilho loja-ladrilho--' + esc(def.rarity) + '" aria-hidden="true">' + iconeHtml('slot-' + def.slot, '◆', 24) + '</span>'; }
  function produtoHtml(def, pc) {
    return lojaCartaoHtml({ prod: 'peca:' + def.id, gid: 'peca:' + def.id, icone: pecaLadrilho(def), nome: def.name, lim: esc(pecaMainTxt(def)) + ' · ' + lojaDiffCurtoHtml(def),
      preco: lojaPrecoHtml('comprar', def.id, def.price, def.name, ouroSituacao(def.price, def.name)) }, pc);
  }
  function lojaPecasHtml(Q, pc) {
    var tipos = '<div class="loja-tipos" role="group" aria-label="Tipo de peça">' + GR.SLOTS.map(function (t) {
      var nome = GD.GEAR_SLOT_INFO[t].name;
      return '<button type="button" data-acao="loja-tab" data-id="' + esc(t) + '" aria-pressed="' + (Q.slot === t) + '" aria-label="' + esc(nome) + '" title="' + esc(nome) + '">' + iconeHtml('slot-' + t, '◆', 24) + '</button>';
    }).join('') + '</div>';
    var produtos = Object.keys(GD.GEAR).filter(function (k) { return lojaVende(k) && GD.GEAR[k].slot === Q.slot; }).map(function (k) { return produtoHtml(GD.GEAR[k], pc); }).join('');
    return tipos + '<p class="loja-rot"><span>só valem no treino</span><span>▲ comparado com ' + esc(activeMount().name) + '</span></p>' +
      '<div class="loja-vitrine" role="group" aria-label="' + esc(GD.GEAR_SLOT_INFO[Q.slot].name) + '">' + produtos + '</div>';
  }
  function lojaPedrasHtml(pc) {
    return '<p class="loja-rot"><span>Você tem ' + fmt(state.pedras) + '</span><span>melhoram as peças, de +1 a +10</span></p><div class="loja-vitrine" role="group" aria-label="Pedras Negras">' + [1, GE.stoneBundle].map(function (n) {
      var nome = 'Pedra Negra ×' + n, preco = n * GE.stonePrice;
      return lojaCartaoHtml({ prod: 'pedra:' + n, gid: 'item:pedra', n: n, icone: iconeHtml('pedra-negra', '🪨'), nome: nome, lim: 'melhora peças',
        preco: lojaPrecoHtml('comprar-pedra', String(n), preco, nome, ouroSituacao(preco, nome)) }, pc);
    }).join('') + '</div>';
  }
  // a ficha da peça à venda, na gaveta 'peca:<id>'
  function pecaFichaHtml(def, pc) {
    var nl = GE.linhas[def.rarity] || 0, conj = def.set && hasOwn(GD.GEAR_SETS, def.set) ? GD.GEAR_SETS[def.set].name : '', sit = ouroSituacao(def.price, def.name);
    var linha = function (t, d) { return '<div><dt>' + esc(t) + '</dt><dd>' + esc(d) + '</dd></div>'; };
    var corpo = '<div class="moch-topo">' + pecaLadrilho(def) + '<div><p class="loja-peca-meta">' + rarityHtml(def.rarity) + ' <span>' + esc(GD.GEAR_SLOT_INFO[def.slot].name) + '</span></p>' + (conj ? '<p>Conjunto ' + esc(conj) + '</p>' : '') + '</div></div>' +
      '<dl class="moch-dados">' + linha('Dá', pecaMainTxt(def) + ' no treino') + linha('Em ' + activeMount().name, lojaDiffTxt(def)) +
        linha('Linhas de farm', nl ? nl + (nl === 1 ? ', sorteada ao comprar' : ', sorteadas ao comprar') : 'nenhuma') + linha('Vale', 'só no treino; não entra no Poder nem na corrida') + '</dl>' +
      '<p class="nota">Comprar não equipa. A peça fica guardada na ficha.</p>';
    return gavetaHtml(ui.gaveta.id, def.name, noticeHtml() + corpo, { pe: lojaPeAntes(pc, sit, def.price) + '<div class="acoes moch-pe">' + lojaPrecoHtml('comprar', def.id, def.price, def.name, sit, 'Comprar ·') + '</div>', fixa: pc, voltar: '‹ Loja' });
  }

  // ===========================================================================
  // Sala de largada: campo sorteado uma vez (state.pending) e simulado só no "Largar!"
  // ===========================================================================
  // Abre a sala pendente ou sorteia uma nova (contador +1). Voltar/recarregar não sorteia de novo.
  function openLobby(training) {
    var P = state.pending;
    // Ouro abaixo da entrada da sala aberta (só com save adulterado: a entrada fica reservada): a MESMA sala
    // (mesma seed, rivais e condições) corre como treino, sem entrada e sem prêmio de aposta. Nunca é
    // descartada, senão seria um re-sorteio de graça. Treino aberto também só some depois de corrido (mesmo que
    // o Ouro volte a cobrir uma entrada, por exemplo vendendo uma peça).
    // Como os gastos, só vale se gravou: senão a memória teria treino e o disco a sala valendo.
    if (P && !P.training && state.gold < P.fee) {
      var sR = state, antesR = clone(state);
      P.training = true; P.fee = 0;
      var gR = gravaGasto(sR, antesR);
      if (gR === 'falhou') ui.notice = FALHA_SALVAR;
      if (gR !== 'ok') return null;
    }
    if (P && !P.prazo) {
      var sP = state, antesP = clone(state);
      prepCompleta(P);
      var gP = gravaGasto(sP, antesP);
      if (gP === 'falhou') ui.notice = FALHA_SALVAR;
      if (gP !== 'ok') return null;
    }
    if (!P) {
      afkAcerto();   // o treino AFK do cavalo ativo conta até aqui; com a sala aberta a vaga dele fica parada
      if (!state) return null;
      var s0 = state, antes = clone(state);
      var fee = training ? 0 : effectiveTier();
      if (fee == null) { training = true; fee = 0; } // sem Ouro para nenhuma entrada (ex.: save editado): vira treino
      state.raceCounter += 1;
      P = {
        // pareamento pelo Poder do cavalo com os pontos de agora; com o páreo aberto, pontos não podem passar dele
        counter: state.raceCounter, training: !!training, fee: fee,
        pr: RS.powerRating(playerHorse()),   // sem equipamento (spec 1b §7)
        gear: gearSnapshot(playerGear()),   // retrato do equipamento: guardado, sem efeito com o equipamento suspenso
        alloc: RS.validAlloc(activeMount(), activeMount().alloc)   // retrato dos pontos (R16): o sanitize limita pr por ele
      };
      prepCompleta(P);
      state.pending = P;
      // a sala só abre se ficou gravada: sem isso, recarregar a sortearia de novo
      var g = gravaGasto(s0, antes);
      if (g === 'falhou') ui.notice = FALHA_SALVAR;
      if (g !== 'ok') return null;
    }
    return buildLobby(P);
  }

  // ---- Preparação (D2, spec 2026-11-26-d2-preparacao): o relógio da sala e a troca de cavalo ----
  // O páreo guarda o prazo (hora do relógio), o cavalo com que abriu, o rank dos bots e os donos: trocar de cavalo não
  // muda a sala. O relógio corre sempre (fechar o jogo não segura a sala); no zero a sala larga com o cavalo escolhido.
  var PREP_MS = E.preparacaoS * 1000, prepTimer = 0, prepDepois = 0;
  function donosAgora() { return state.mounts.map(function (m) { return m.templateId; }); }
  function prepCompleta(P) {
    P.prazo = Date.now() + PREP_MS;
    if (!P.uid) P.uid = state.activeId;
    if (P.rank == null) P.rank = RS.botRank(playerHorse());
    if (!P.donos) P.donos = donosAgora();
  }
  function prepVenceu() { var P = state && state.pending; return !!(P && P.prazo && !relogioParado && Date.now() >= P.prazo); }
  // segundos que faltam (com o relógio parado, o tempo cheio: a tela fica igual a cada vez)
  function prepRestante() {
    var P = state.pending;
    if (!P || !P.prazo || relogioParado) return E.preparacaoS;
    return Math.max(0, Math.ceil((P.prazo - Date.now()) / 1000));
  }
  // por que o cavalo m não pode entrar na sala ('' quando pode)
  function prepMotivo(m) {
    var P = state.pending;
    if (!P) return 'Sem páreo aberto.';
    if (prepVenceu()) return 'O relógio zerou: a sala já largou.';
    var pr = RS.powerRating(clone(m));
    return pr > P.pr ? 'Poder ' + pr + ' acima do da sala (' + P.pr + ').' : '';
  }
  function prepLaco() {
    var quer = !!state && !saveBloqueado && !!state.pending && !!state.pending.prazo && !relogioParado;
    if (quer && !prepTimer) prepTimer = window.setInterval(prepTick, 250);
    else if (!quer && prepTimer) { window.clearInterval(prepTimer); prepTimer = 0; }
  }
  // O tique troca só os números ([data-prep-s], em qualquer tela: a sala, a aba Correr, o chip do cabeçalho) e, quando o
  // estado da sala vira, o chip e a frase no lugar (salaForaSync): nada de render(), o foco e a rolagem ficam onde estão
  function prepTick() {
    if (!state || saveBloqueado || !state.pending || !state.pending.prazo || relogioParado) { prepLaco(); return; }
    if (prepVenceu()) { if (Date.now() >= prepDepois) prepVence(); salaForaSync(); return; }
    var n = prepRestante(), els = telaEl.querySelectorAll('[data-prep-s]'), mudou = false;
    for (var i = 0; i < els.length; i++) if (els[i].textContent !== String(n)) { els[i].textContent = String(n); mudou = true; }
    if (ui.screen !== 'largada') { salaForaSync(); return; }
    if (mudou && n <= 5) motivoVivo('Larga em ' + n + (n === 1 ? ' segundo' : ' segundos'));   // leitor de tela: só nos 5 s finais, na sala
  }
  // O relógio zerou: na sala, larga como o botão; nas telas de corrida (ginásio, AFK, um resultado), espera sair delas; nas
  // outras, larga em segundo plano e avisa (a corrida fica para ver na aba Correr). Nada é sorteado aqui: a seed é da sala.
  function prepVence() {
    if (ui.screen === 'largada' && ui.lobby && !ui.lobby.sim) { largar(ui.lobby, false); return; }
    if (ui.screen === 'corrida' || ui.screen === 'desafio' || ui.screen === 'resultado' || ui.screen === 'largada') return;
    largar(buildLobby(state.pending), true);
  }
  // A corrida trocada para outro cavalo: o tempo do treino AFK conta até agora, a vaga da antiga ativa volta a contar e a
  // nova fica parada (como toda ativa com o páreo aberto). Grava como um gasto: se não gravar, nada muda.
  function prepTrocar(uid) {
    var m = mountByUid(uid);
    if (!state.pending || !m || uid === state.activeId || prepMotivo(m)) return;
    afkAcerto();
    if (!state || !state.pending) return;
    var s0 = state, antes = clone(state), antiga = state.activeId;
    state.afk.vagas.forEach(function (v) { if (v.uid === antiga) v.inicioMin = Math.max(v.inicioMin, agoraMin()); });
    state.activeId = uid;
    var g = gravaGasto(s0, antes);
    if (g === 'outra-aba') return;
    if (g === 'falhou') ui.notice = FALHA_SALVAR;
    // a gaveta da troca fecha e o foco volta para o "Trocar" da linha; o novo veredito do clima vai para o leitor de tela
    gavetaFecha();
    if (ui.lobby) motivoVivo(m.name + ' corre agora. ' + climaVeredito(m.element, ui.lobby.cond.weather).frase + ' para ' + m.name + '.');
  }
  // o corpo da gaveta "Trocar de cavalo" da sala: cada cavalo com o veredito do clima dela; quem passa do Poder fica
  // apagado, com o motivo à vista
  function prepTrocaHtml(L) {
    var P = state.pending;
    if (!P) return '';
    return trocaListaHtml(function (m) { return ' data-acao="prep-trocar" data-id="' + esc(m.uid) + '"' + indisponivel(prepMotivo(m)); }, function (m) {
      var v = climaVeredito(m.element, L.cond.weather), mot = m.uid === state.activeId ? '' : prepMotivo(m);
      return mot ? '<span class="troca-motivo">' + esc(mot) + '</span>' : '<span class="tom-' + v.tom + '">' + esc(v.frase) + '</span>';
    }) + '<p class="nota">' + esc('Só entra cavalo com Poder até o da sala (' + P.pr + '). Rivais, pista e clima não mudam.') + '</p>';
  }
  // a barra do relógio da sala: o número (o único nó que o prepTick troca) e a barra que esvazia, só de CSS, a partir do
  // tempo que já passou; com o relógio parado ou sem prazo ela fica cheia e parada. O valor da entrada está no botão
  function prepRelogioHtml() {
    var P = state.pending;
    if (!P) return '';
    var anda = !!P.prazo && !relogioParado, foi = anda ? clamp(PREP_MS - (P.prazo - Date.now()), 0, PREP_MS) : 0;
    return '<div class="sala-relogio"><p class="prep-relogio">Larga sozinha em <b data-prep-s>' + prepRestante() + '</b> s</p>' +
      '<span class="relogio-barra" aria-hidden="true"><i' + (anda ? ' class="anda" style="animation-duration:' + PREP_MS + 'ms;animation-delay:-' + Math.round(foi) + 'ms"' : '') + '></i></span></div>';
  }

  // ---- Entrada P1 (D9, D10): a sala aberta vista de fora dela ----
  // salaEstado() é a única fonte do que a tela diz sobre a sala aberta: null (sem sala) ou { tipo, seg, fee, treino }.
  // largou (D10): a sala largou em segundo plano e a corrida ainda não foi vista.
  // conta: o relógio corre e o prazo está no futuro; aberta: o relógio parado (gancho de teste), sala de save antigo sem
  // prazo, ou o prazo vencido e a largada ainda não aconteceu (à espera de sair de uma corrida, ou tentando gravar de novo):
  // nunca "0 s". Só lê o que está na memória: nada é sorteado nem simulado aqui.
  // a corrida que largou e ainda não foi vista existe de verdade (a mesma condição do toque no chip, no balão e no portão):
  // depois de Recomeçar, de restaurar por código ou de adotar o save de outra aba, ui.pareoPronto sozinho não basta (A2)
  function corridaPronta() { return !!(ui.pareoPronto && ui.lobby && ui.lobby.sim && ui.result); }
  function salaEstado() {
    if (!state) return null;
    var P = state.pending;
    if (!P) {
      var Z = ui.pareoSozinho;   // largou: a corrida já paga, ainda não vista (D10)
      return Z && corridaPronta() ? { tipo: 'largou', seg: null, fee: Z.fee, treino: Z.treino } : null;
    }
    // A10: sem Ouro para a entrada a largada vira treino e não cobra: o chip e a frase não prometem o valor
    var treino = !!P.training || state.gold < P.fee, fee = treino ? 0 : P.fee;
    if (P.prazo && !relogioParado && Date.now() < P.prazo) return { tipo: 'conta', seg: prepRestante(), fee: fee, treino: treino };
    return { tipo: 'aberta', seg: null, fee: fee, treino: treino };
  }
  function salaSegTxt(n) { return n + (n === 1 ? ' segundo' : ' segundos'); }
  // o nome acessível do chip (o tique o refaz junto com o número)
  function salaChipNome(e) {
    var quem = e.treino ? 'Sua sala de treino' : 'Sua sala';
    if (e.tipo === 'largou') return quem + ' largou sozinha' + (e.treino ? '' : ': ' + fmt(e.fee) + ' de Ouro de entrada') + '. Ver a corrida.';
    var custo = e.treino ? '' : ', com ' + fmt(e.fee) + ' de Ouro de entrada';
    if (e.tipo === 'conta') return quem + ' está aberta e larga sozinha em ' + salaSegTxt(e.seg) + custo + '. Voltar à sala.';
    return quem + ' está aberta' + custo + '. Voltar à sala.';
  }
  // o chip do cabeçalho, no lugar do logo: duas linhas ("Sala: N s" / "−50 ▶"); leva à aba Correr. A 2ª linha é a curta da
  // lacuna G2 do plano ("−50 de Ouro ▶" passava o limite de palavras do Estábulo e do Rancho e cortava a 320 px); o nome
  // acessível diz o valor inteiro
  function salaChipHtml(e) {
    var l1 = e.tipo === 'conta' ? 'Sala: <b data-prep-s>' + e.seg + '</b> s' : e.tipo === 'largou' ? 'Sala largou' : 'Sala aberta';
    var l2 = (e.tipo === 'largou' ? (e.treino ? 'Ver' : '−' + fmt(e.fee) + ' · Ver') : e.treino ? 'treino' : '−' + fmt(e.fee)) + ' <span class="chip-sala-seta">▶</span>';
    return '<button type="button" class="btn btn--pequeno chip-sala" data-acao="sala-chip" data-id="correr" data-sala="' + e.tipo + '" aria-label="' + esc(salaChipNome(e)) + '">' +
      '<span class="chip-sala-l">' + l1 + '</span><span class="chip-sala-l">' + l2 + '</span></button>';
  }
  // a aba Correr com a sala aberta: a frase do estado e o "Voltar à sala"
  function salaForaHtml(e) {
    if (e.tipo === 'largou') {   // V3: sem state.pending; o número vem do páreo que largou e o valor do que foi cobrado
      var fL = (e.treino ? 'Sua sala de treino' : 'Sua sala do Páreo nº ' + ui.lobby.counter) + ' largou sozinha' +
        (e.treino ? '.' : ' (−' + fmt(e.fee) + ' de Ouro).');
      return '<div class="sala-fora" data-sala="largou"><p class="aviso">' + fL + '</p>' +
        '<button type="button" class="btn btn--ouro btn--grande" data-acao="sala-chip" data-id="correr">Ver a corrida</button></div>';
    }
    var P = state.pending, quem = P.training ? 'Sua sala de treino' : 'Sua sala do Páreo nº ' + P.counter, frase;
    if (e.tipo === 'conta') {
      frase = quem + ' <b>larga sozinha em <span data-prep-s>' + e.seg + '</span> s</b>' + (P.training ? '' : ' e cobra <b>' + fmt(P.fee) + ' de Ouro</b>') + ', mesmo com você fora dela.';
    } else frase = quem + ' continua aberta' + (P.training ? '.' : ' e cobra ' + fmt(P.fee) + ' de Ouro ao largar.');
    frase += ' Não dá para cancelar: os rivais e as condições já estão sorteados.';
    var bt = e.tipo === 'conta' ? 'Voltar à sala (larga em <span data-prep-s>' + e.seg + '</span> s)' : 'Voltar à sala';
    return '<div class="sala-fora" data-sala="' + e.tipo + '"><p class="aviso">' + frase + '</p>' +
      '<button type="button" class="btn btn--ouro btn--grande" data-acao="procurar">' + bt + '</button></div>';
  }
  // troca no lugar o que mudou de estado (o chip, ou o logo de volta, e a frase da aba Correr), mantendo o foco nele; o
  // nome acessível do chip acompanha o número. Sem render(): o resto da tela (o canvas do Rancho, a rolagem) fica igual
  function salaForaSync() {
    if (!state || !telaEl || kindOf(ui.screen) === 'full') return;
    var e = salaEstado(), tipo = e ? e.tipo : '', et = topoSala(), tipoT = et ? et.tipo : '';
    var topo = telaEl.querySelector('.app-topo');
    if (topo) {
      var ch = topo.querySelector('.chip-sala');
      if ((ch ? ch.getAttribute('data-sala') : '') !== tipoT) {
        var alvo = ch || topo.querySelector('.logo-mini'), focado = !!ch && document.activeElement === ch;
        if (alvo) {
          alvo.outerHTML = topoEsquerdaHtml();
          topo.classList.toggle('app-topo--sala', !!et);
          var novo = topo.querySelector('.chip-sala');
          if (focado && novo) novo.focus({ preventScroll: true });
        }
      } else if (ch && et) {
        var nome = salaChipNome(et);
        if (ch.getAttribute('aria-label') !== nome) ch.setAttribute('aria-label', nome);
      }
    }
    var fo = ui.screen === 'correr' && telaEl.querySelector('.sala-fora');
    if (fo && e && fo.getAttribute('data-sala') !== tipo) {
      var btF = document.activeElement && fo.contains(document.activeElement);
      fo.outerHTML = ordFix(salaForaHtml(e));
      if (btF) { var b2 = telaEl.querySelector('.sala-fora [data-acao="procurar"]'); if (b2) b2.focus({ preventScroll: true }); }
    }
  }

  // A sala sai do módulo puro Sala (prototype/src/sala.js, T15): aqui só entram o que é da tela (o jogador, as sedas de
  // verdade, o vento forçado do DEV) e as opções do modo DEV e do build dos testadores.
  function buildLobby(P) {
    var counter = P.counter;
    var seed = RS.hash2(state.seedBase, counter);
    // modo DEV: seed e condições armadas no painel valem para esta sala (os campos vazios seguem a normal)
    var dv = DEV_MODE ? ui.devNext : null;
    if (dv && dv.seed != null) seed = dv.seed >>> 0;
    var player = {
      isPlayer: true, name: PLAYER_NAME, horse: playerHorse(), gear: corredorGear(),
      silks: PLAYER_SILKS, silkIdx: -1
    };
    var M = SL.montar({
      seed: seed, contador: counter, pr: P.pr, cavalo: player.horse, nSedas: BOT_SILKS.length, rapido: RAPIDO,
      rankBots: P.rank, donos: P.donos || donosAgora(),
      ajustaCond: dv && dv.cond && devHooks ? function (cond, sd) { return devHooks.condicoes(dv.cond, cond, sd); } : null
    });
    var corredores = [player].concat(M.rivais.map(function (r) {
      var silkIdx = SP.SILKS.indexOf(BOT_SILKS[r.seda]);
      return { isPlayer: false, name: r.nome, horse: r.horse, gear: null, silks: SP.SILKS[silkIdx], silkIdx: silkIdx, rating: r.rating };
    }));
    var racers = M.ordem.map(function (i) { return corredores[i]; });   // ordem = raia
    return {
      counter: counter, seed: M.seed, training: !!P.training, fee: P.fee || 0, n: M.n,
      cond: M.cond, trackName: M.trackName,
      racers: racers, playerIdx: racers.indexOf(player), sim: null,
      // modo DEV: vento forçado (a tela da corrida o desenha)
      dev: dv ? { wind: dv.wind } : null
    };
  }
  // vento da corrida (só visual): o forçado no modo DEV (L.dev é null sem nada armado) ou o da seed da sala
  function ventoDaSala(L) { return (L.dev && L.dev.wind) || FX.wind(L.seed); }
  var VENTO_NOME = { calmo: 'Calmo', brisa: 'Brisa', ventania: 'Ventania' };
  function ventoFala(w) { return VENTO_NOME[w.intensity].toLowerCase() + (w.intensity === 'calmo' ? '' : w.dir > 0 ? ' para a direita' : ' para a esquerda'); }
  // trechos de subida/curva derivados dos blocos (só para desenhar: a simulação lê os blocos)
  function withRanges(cond) {
    cond.hills = RS.hillsFromBlocks(cond.blocks);
    cond.curves = RS.curvesFromBlocks(cond.blocks);
    return cond;
  }
  // o cavalo do jogador na sala reflete a montaria ativa (e o equipamento atual, quando ele não está suspenso)
  function refreshPlayerEntry(L) {
    var r = L.racers[L.playerIdx];
    r.horse = playerHorse(); r.gear = corredorGear();
  }
  // equipamento do jogador na sala e na corrida: com o equipamento suspenso (GEAR_ON), nenhum (a corrida já o ignora)
  function corredorGear() { return GEAR_PVP ? playerGear() : null; }

  // ===========================================================================
  // Tela 3 — Sala de largada
  // ===========================================================================
  // percentuais do traçado somando 100 (maiores restos: arredonda para baixo e distribui
  // os pontos que faltam para os maiores restos; empate fica com a ordem reta/curva/subida)
  function sharePct(cond) {
    var types = ['reta', 'curva', 'subida'];
    var pc = pctRound(types.map(function (t) { return RS.blockShare(cond.blocks, t) * 100; }));
    return { reta: pc[0], curva: pc[1], subida: pc[2] };
  }
  function conditionChips(cond) {
    var sh = sharePct(cond);
    // Entrada P1 (D7): Distância, Piso e Clima inicial saíram (o resumo da sala já diz; os ⓘ foram para as linhas dele)
    return '<div class="chips">' +
      '<span class="chip"><span class="rotulo">Traçado</span><b>' + esc(sh.reta + '% reta · ' + sh.curva + '% curva · ' + sh.subida + '% subida') + '</b></span></div>';
  }

  // os traços da pista que pedem um status (a lista crua das dicas de pista; o resumo da sala usa os dois primeiros)
  function pistaTracos(L) {
    var sh = sharePct(L.cond), t = [];
    if (sh.curva >= 40) t.push({ id: 'curva', traco: 'muitas curvas', status: 'Manobra' });
    if (sh.subida >= 30) t.push({ id: 'subida', traco: 'muitas subidas', status: 'Força' });
    if (L.cond.distance >= 1800) t.push({ id: 'longa', traco: 'pista longa', status: 'Estamina' });   // longa a partir de 1.800 m, como no balance.js (distGroup)
    return t;
  }
  var TRACO_DICA = {
    curva: 'Muitas curvas: Manobra segura a velocidade na curva e na saída dela.',
    longa: 'Pista longa: Estamina segura o ritmo até o fim.'
  };
  // as dicas da pista (a gaveta "Pista") e a do clima ruim (a gaveta "Clima")
  function pistaDicas(L) {
    return pistaTracos(L).map(function (t) {
      return t.id === 'subida' ? 'Muitas subidas: Força ajuda a não perder ritmo' + (GEAR_PVP ? ' (a Armadura dá Força).' : '.') : TRACO_DICA[t.id];
    });
  }
  function climaDicas(L) {
    var tips = [];
    // clima contra o elemento: a penalidade vale sempre (o conjunto de 5 peças não a anula mais, porque o
    // equipamento não entra na corrida), e só o Dado da Sorte pode virar o clima
    var h = playerHorse();
    if (RS.weatherMult(h.element, L.cond.weather, false) < 1) {
      // T11 (COR-1): com a preparação (D2), a dica aponta a troca quando há um cavalo que o clima não penaliza e que cabe
      // no Poder da sala (o mesmo prepMotivo dos botões "Trocar de cavalo")
      var P = state.pending, troca = !!P && state.mounts.some(function (m) {
        return m.uid !== state.activeId && !prepMotivo(m) && RS.weatherMult(m.element, L.cond.weather, false) >= 1;
      });
      tips.push('Clima ruim para o seu elemento: só o Dado da Sorte pode virá-lo durante a corrida' +
        (troca ? ', ou troque para um cavalo seu de outro elemento (Poder até ' + P.pr + ').' : '.'));
    }
    return tips;
  }

  // o que o clima da sala faz com um elemento: o tom (bom, ruim, neutro) e a frase "Chuva: ruim" (nunca só a cor)
  function climaVeredito(element, weather) {
    var m = RS.weatherMult(element, weather, false), tom = m > 1 ? 'bom' : m < 1 ? 'ruim' : 'neutro';
    return { tom: tom, frase: GD.WEATHERS[weather].name + ': ' + (tom === 'neutro' ? 'não muda nada' : tom) };
  }
  function climaHints(L) {
    var h = playerHorse();
    var el = elementOf(h.element);
    var w = GD.WEATHERS[L.cond.weather];
    var m = RS.weatherMult(h.element, L.cond.weather, false);
    // D3: o clima soma (m − 1) · weatherAdd · 100 pontos em cada status de corrida (VEL, ACE, MAN, FOR e GAR), não %
    var pts = (m - 1) * RS.TUNING.weatherAdd * 100, pct = pts > 1e-9 ? 1 : pts < -1e-9 ? -1 : 0;
    var eff = pct > 0 ? '+' + statNum2(pts) + ' em cada status para ' + el.name : pct < 0 ? '−' + statNum2(-pts) + ' em cada status para ' + el.name : 'sem efeito para ' + el.name;
    // chance de rolar o 2º dado, pela mesma conta do RaceSim.rollDice: (Sorte − sorteDiceLo)/(sorteDiceFull − sorteDiceLo)
    var T = RS.TUNING, sorte = RS.computeStats(h).sorte;
    var dois = Math.round(clamp((sorte - T.sorteDiceLo) / (T.sorteDiceFull - T.sorteDiceLo), 0, 1) * 100);
    var items = '<li' + (pct > 0 ? ' class="bom"' : pct < 0 ? ' class="ruim"' : '') + '>' + esc('Clima inicial ' + w.name + ': ' + eff) + '</li>' +
      '<li class="dica">' + esc('Dado da Sorte a 1/3 e 2/3 da pista: quem tira o maior dado puxa o clima para o seu elemento. Sua Sorte (' + sorte + '): ' + dois + '% de rolar dois dados.') + ajudaBtn('dado', 'o Dado da Sorte') + '</li>';
    return '<ul class="dicas">' + items + climaDicas(L).map(function (t) { return '<li class="dica">' + esc(t) + '</li>'; }).join('') + '</ul>';
  }

  // ---- Cartão do páreo: a sala em três ladrilhos (clima, pista, prêmio), e o detalhe de cada um numa gaveta ----
  // Tudo aqui só lê a sala montada (condições, corredores, entrada) e o save: nada da simulação, que só roda ao largar
  function pagoDaSala(L) { return RS.payouts(L.fee, L.n, L.racers.map(function (r, i) { return i; })); }
  function salaLadrilhosHtml(L) {
    var h = playerHorse(), cond = L.cond, w = GD.WEATHERS[cond.weather], v = climaVeredito(h.element, cond.weather);
    var tr = pistaTracos(L).slice(0, 2).map(function (t) { return t.status; }), pede = tr.length ? 'pede ' + tr.join(', ') : 'equilibrada';
    function lad(id, gav, rot, aria, tom, miolo) {
      return '<button type="button" class="ladrilho" data-ladrilho="' + id + '"' + (tom ? ' data-tom="' + tom + '"' : '') + ' data-acao="gaveta-abrir" data-id="' + gav + '" aria-haspopup="dialog" aria-label="' + esc(aria + ' Ver mais.') + '">' +
        '<span class="rotulo">' + rot + '</span>' + miolo + '</button>';
    }
    var premio, ariaP;
    if (L.training) {
      ariaP = 'Prêmio: treino, sem entrada.';
      premio = '<b>Treino</b><small>sem entrada</small>';
    } else {
      var pz = pagoDaSala(L).prizes, resto = pz.slice(1).map(function (p) { return p.place + 'º ' + fmt(p.amount); });
      if (pz.length < 3) resto.push((pz.length + 1) + 'º nada');
      ariaP = 'Prêmio: 1º ' + fmt(pz[0].amount) + ', ' + resto.join(', ') + '.';
      premio = '<b>1º ' + fmt(pz[0].amount) + '</b><small>' + resto.map(function (t) { return '<span class="junto">' + t + '</span>'; }).join(' · ') + '</small>';
    }
    return '<div class="ladrilhos">' +
      lad('clima', 'sala-clima', 'Clima', 'Clima: ' + w.name + ', ' + (v.tom === 'neutro' ? 'não muda nada' : v.tom) + ' para ' + h.name + '.', v.tom,
        climaIcone(cond.weather) + '<b>' + esc(w.name) + '</b><small>' + (v.tom === 'neutro' ? 'neutro' : '<span class="ladrilho-quem">' + v.tom + ' p/ <span class="ladrilho-nome">' + esc(h.name) + '</span></span>') + '</small>') +
      lad('pista', 'sala-pista', 'Pista', 'Pista: ' + cond.distance + ' m, ' + pede + '.', '',
        '<canvas class="perfil perfil--mini" data-perfil="mini" aria-hidden="true"></canvas><b>' + fmt(cond.distance) + ' m</b><small>' + esc(pede) + '</small>') +
      lad('premio', 'sala-pote', 'Prêmio', ariaP, '', iconeHtml('moeda-ouro', COIN) + premio) + '</div>';
  }
  // o corpo de cada gaveta da sala: o texto que a tela mostrava antes, agora sob demanda
  function salaGavetaHtml(L, qual) {
    var h = playerHorse(), cond = L.cond, D = cond.distance, w = GD.WEATHERS[cond.weather], v = climaVeredito(h.element, cond.weather);
    if (qual === 'sala-clima') {
      return gavetaHtml(qual, 'Clima: ' + w.name, '<p class="sala-linha sala-linha-clima" data-tom="' + v.tom + '">' + climaIcone(cond.weather) +
        '<span class="sala-linha-txt">' + esc(w.name + ': ') + (v.tom === 'neutro' ? 'não muda nada' : '<b>' + v.tom + '</b>') +
        esc(' para ' + h.name + ' (' + elementOf(h.element).name + '). Pode mudar na corrida.') + '</span>' + ajudaBtn('clima', 'o clima') + '</p>' + climaHints(L));
    }
    if (qual === 'sala-pista') {
      var dic = pistaDicas(L);
      return gavetaHtml(qual, L.trackName, '<p class="sala-linha sala-linha-pista">' + pisoIcone(cond.surface) + '<span class="sala-linha-txt">' +
        esc('Páreo nº ' + L.counter + ' · Piso ' + GD.SURFACES[cond.surface].name + ' · ' + fmt(D) + ' m') + '</span>' + ajudaBtn('piso', 'o piso') + '</p>' +
        '<canvas class="perfil" data-perfil="1" role="img" aria-label="' + esc('Mapa da pista visto de cima, ' + D + ' metros em ' + cond.blocks.length + ' trechos: ' +
          cond.blocks.map(function (bl) { return GD.BLOCK_TYPES[bl.type].name.toLowerCase(); }).join(', ')) + '"></canvas>' + conditionChips(cond) +
        '<ul class="dicas">' + (dic.length ? dic : ['Pista equilibrada: nenhum trecho pede um status só.']).map(function (t) { return '<li class="dica">' + esc(t) + '</li>'; }).join('') + '</ul>');
    }
    if (qual === 'sala-pote') {
      if (L.training) {
        var ouro = TRAINING_GOLD.slice(0, L.n);
        // V4 (22/12/2026): o treino rende a metade do XP (conta.js: Math.round(xpBase / 2)) e o Ouro de E.trainingGold
        return gavetaHtml(qual, 'Treino', '<p class="sala-linha sala-linha-pote">' + iconeHtml('moeda-ouro', COIN) + '<span class="sala-linha-txt">' +
          esc('Treino: sem entrada. Rende metade do XP e de ' + fmt(Math.min.apply(null, ouro)) + ' a ' + fmt(Math.max.apply(null, ouro)) + ' de Ouro.') + '</span></p>');
      }
      var pay = pagoDaSala(L);
      return gavetaHtml(qual, 'A conta do pote', '<p class="sala-linha sala-linha-pote">' + iconeHtml('moeda-ouro', COIN) + '<span class="sala-linha-txt">' +
        'Entrada <b>' + fmt(L.fee) + '</b>. Prêmio: ' + pay.prizes.map(function (p) { return p.place + 'º <b>' + fmt(p.amount) + '</b>'; }).join(' · ') +
        '. Do ' + (pay.prizes.length + 1) + 'º em diante, nada.</span></p>' +
        '<dl class="pote"><dt>Entrada ' + fmt(L.fee) + ' × ' + L.n + ' corredores</dt><dd>' + ouroHtml(pay.pot) + '</dd>' +
        '<dt>Taxa da casa (' + Math.round(E.houseFee * 100) + '%)</dt><dd>−' + fmt(pay.fee) + '</dd>' +
        '<div class="total" style="display:contents"><dt>Prêmios</dt><dd>' + ouroHtml(pay.pot - pay.fee) + '</dd></div></dl>' +
        '<div class="premios premios--' + pay.prizes.length + '">' + pay.prizes.map(function (p) {
          return '<div class="premio premio--' + p.place + '"><span class="lugar">' + podioIcone(p.place) + p.place + 'º</span>' + ouroHtml(p.amount) + '</div>';
        }).join('') + '</div>' +
        '<p class="nota">' + (pay.prizes.length < 3 ? 'Com ' + L.n + ' corredores só 1º e 2º são pagos. ' : '') +
        'Ao largar, ' + fmt(L.fee) + ' de Ouro saem do seu saldo (fica ' + fmt(state.gold - L.fee) + ').</p>');
    }
    if (qual === 'sala-troca' && state.pending && state.mounts.length > 1) return gavetaHtml(qual, 'Trocar de cavalo', prepTrocaHtml(L));
    return '';
  }

  // uma linha por corredor, na ordem das raias (nunca por força): raia, cavalo, dono e nível, elemento, Poder com a barra
  // (100% no mais forte da sala, 50% no mais fraco: só compara o número que já está ao lado) e, na do jogador, o "Trocar"
  function racerRow(r, i, faixa, trocar) {
    var h = r.horse, pod = r.isPlayer ? RS.powerRating(h) : r.rating;
    var f = faixa.max > faixa.min ? 50 + 50 * (pod - faixa.min) / (faixa.max - faixa.min) : 100;
    return '<li class="corredor' + (r.isPlayer ? ' voce' : '') + '">' + laneChip(r, i) +
      '<div class="corredor-nome"><b><span class="nome">' + esc(h.name) + '</span>' + (r.isPlayer ? '<span class="tag-voce">VOCÊ</span>' : '') + '</b>' +
        '<small>' + esc((r.isPlayer ? '' : r.name + ' · ') + 'Nv ' + h.level) + (GEAR_PVP ? setBadgeHtml(r.gear) : '') + '</small></div>' +
      '<span class="corredor-el">' + iconHtml(elementOf(h.element).id) + '<span class="sr">' + esc(elementOf(h.element).name) + '</span></span>' +
      '<div class="poder"><span class="sr">Poder </span><b>' + pod + '</b><i class="forca" style="--f:' + Math.round(f) + '%" aria-hidden="true"></i></div>' +
      (r.isPlayer && trocar ? '<button type="button" class="btn btn--pequeno corredor-trocar" data-acao="gaveta-abrir" data-id="sala-troca" aria-haspopup="dialog" aria-label="Trocar de cavalo">Trocar</button>' : '') + '</li>';
  }

  function renderLargada() {
    var L = ui.lobby;
    refreshPlayerEntry(L);
    var pods = L.racers.map(function (r) { return r.isPlayer ? RS.powerRating(r.horse) : r.rating; });
    var faixa = { min: Math.min.apply(null, pods), max: Math.max.apply(null, pods) };
    var trocar = !!state.pending && state.mounts.length > 1;
    return '<section class="tela tela--sala" aria-labelledby="t-largada">' +
      // D8: sair não cancela (CLAUDE.md §8); o rótulo diz isso, a ação continua a do Voltar
      '<header class="topo"><button type="button" class="btn btn--pequeno sala-sair" data-acao="voltar" aria-label="Sair sem cancelar. A sala continua aberta e larga sozinha.">‹ Sair<small>' + (L.training ? 'larga sozinha' : 'larga e cobra') + '</small></button>' +
        '<h1 class="sala-pista-nome" id="t-largada" tabindex="-1" data-foco><span class="sr">Sala de largada: </span>' + esc(L.trackName) + '</h1>' +
        '<span class="saldo" aria-label="Saldo">' + ouroHtml(state.gold) + '</span></header>' + noticeHtml() + salaLadrilhosHtml(L) +
      '<section class="sala-corredores" aria-labelledby="t-corredores"><div class="sala-corredores-cab"><h2 class="titulo" id="t-corredores">Quem corre</h2><span class="nota">' + L.n + ' na raia · Poder</span></div>' +
        '<ol class="programa corredores' + (L.n >= 7 ? ' corredores--baixa' : '') + '">' + L.racers.map(function (r, i) { return racerRow(r, i, faixa, trocar); }).join('') + '</ol></section>' +
      '<div class="barra-acao sala-barra">' + prepRelogioHtml() + '<button type="button" class="btn btn--ouro btn--grande" data-acao="largar">' +
        (L.training ? 'Largar treino' : 'Largar agora · −' + fmt(L.fee) + ' ' + iconeHtml('moeda-ouro', COIN) + '<span class="sr">de Ouro</span>') + '</button></div>' +
      (ui.gaveta ? salaGavetaHtml(L, ui.gaveta.id) : '') + '</section>';
  }

  // Mapa da pista: o traçado visto de cima (RaceFx.trackPath / drawTrackMap), com retas na cor do piso, curvas e
  // subidas na cor do tipo, largada (quadrado claro) e chegada (xadrez). A altura do canvas acompanha o formato
  // do traçado (escala única, sem distorcer); embaixo, a legenda dos tipos presentes e a distância.
  var MINI_W = 72, MINI_H = 26;   // px de arte = px de CSS: cabe na altura do ícone dos ladrilhos vizinhos
  function drawProfileCanvas(cv) {
    var L = ui.lobby; if (!L) return;
    var cond = L.cond, D = cond.distance;
    if (cv.getAttribute('data-perfil') === 'mini') {   // a miniatura do ladrilho Pista: só o traçado, sem a legenda
      var mi = setupCanvas(cv, MINI_W, MINI_H, 1);
      FX.drawTrackMap(mi.ctx, FX.trackPath(cond.blocks), { x: 0, y: 0, w: MINI_W, h: MINI_H, P: mi.k }, { piso: (GD.SURFACES[cond.surface] || {}).color || C.palha, linha: 2, semMarcas: true });
      return;
    }
    var par = cv.parentNode, avail = 336;
    if (par) {
      var pcs = getComputedStyle(par);
      avail = par.clientWidth - (parseFloat(pcs.paddingLeft) || 0) - (parseFloat(pcs.paddingRight) || 0);
    }
    var artW = clamp(Math.floor(avail / 2), 120, 240);
    var path = FX.trackPath(cond.blocks), bb = path.bbox, folga = 4;   // folga = a do drawTrackMap com linha 3
    var sW = bb.w > 0 ? (artW - 2 * folga) / bb.w : 0;
    var mapH = clamp(Math.ceil(bb.h * sW) + 2 * folga, 28, 84), artH = mapH + 11;
    var s = setupCanvas(cv, artW, artH, 2), ctx = s.ctx, k = s.k;
    function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x * k, y * k, w * k, h * k); }
    R(0, 0, artW, artH, C.painel2);
    var surf = (GD.SURFACES[cond.surface] || {}).color || C.palha;
    FX.drawTrackMap(ctx, path, { x: 0, y: 0, w: artW, h: mapH, P: k }, { piso: surf, linha: 3 });
    // legenda: tipos presentes (amostra da cor + nome) e a distância à direita
    var ly = mapH + 3, lx = 4;
    ['reta', 'curva', 'subida'].forEach(function (tp) {
      if (!cond.blocks.some(function (bl) { return bl.type === tp; })) return;
      var nome = GD.BLOCK_TYPES[tp].name.toUpperCase();
      R(lx, ly + 2, 5, 3, tp === 'reta' ? FX.corBloco('reta', surf) : GD.BLOCK_TYPES[tp].color);   // V4: a mesma cor do traçado
      SP.drawText(ctx, nome, (lx + 7) * k, ly * k, { fonte: 'g7', scale: k, color: C.texto2 });
      lx += 7 + SP.measureText(nome, 1, 'g7') + 5;
    });
    SP.drawText(ctx, D + 'm', (artW - 4) * k, ly * k, { fonte: 'g7', scale: k, color: C.texto, align: 'right' });
  }

  // ===========================================================================
  // Liquidação (no "Largar!"): debita, simula com a seed da sala e paga
  // ===========================================================================
  // T14: a conta do fim da corrida está no conta.js (Conta.liquidar); aqui fica o que é da tela: a simulação vai para
  // L.sim e as condições, com os trechos de subida e curva para desenhar (withRanges). Quem chama grava (gravaGasto) e, se
  // gravou, limpa ui.devNext (os valores armados no painel DEV valem só para esta corrida)
  function settle(L) {
    var out = CT.liquidar(state, L, { bonus: bonusConta(), agoraMin: agoraMin(), gearPvp: GEAR_PVP, playerGear: GEAR_PVP ? playerGear() : null });
    L.sim = out.sim;
    L.cond = withRanges(L.sim.conditions);
    return out.res;
  }
  // os status que recebem pontos no teto (base + pontos ≥ TUNING.statMax)? A Sorte não recebe (TUNING.noBuy).
  function todosNoTeto(h) { return CT.todosNoTeto(h); }

  // ===========================================================================
  // Tela 4 — Corrida (HUD desenhado dentro do canvas, tela inteira sem rolagem)
  // ===========================================================================
  // A tela de corrida mostra uma corrida só: a da sala (ui.lobby) ou, depois de pagar um desafio de ginásio, o duelo que
  // está passando (ui.gym.ver, Tarefa 6). Este é o único ponto que decide: devolve o que mostrar (L, que a tela e o
  // createRaceView leem, e o cabeçalho cab), o que fazer quando a corrida acaba ou é pulada (fim) e no "Voltar" do aparelho
  // (voltar). cab: { titulo, aria (o começo do nome do canvas), placa (HTML do canto do topo), linha (texto abaixo do topo
  // ou null), pular e pularFim (o texto do botão Pular durante e depois da chegada), extra (HTML de botões a mais) }.
  function corridaAtual() {
    /*@dev:inicio*/
    // modo DEV: a corrida solo de avaliação do galope (só desenho; ao acabar ou sair, volta ao estábulo sem acerto)
    if (DEV_MODE && ui.dev.solo) return { L: ui.dev.solo.L, cab: ui.dev.solo.cab, fim: devSoloSai, voltar: devSoloSai };
    /*@dev:fim*/
    var v = ui.gym && ui.gym.ver;
    if (v && v.tela === 'duelo') return { L: v.L, cab: v.cab, fim: ginDueloAcabou, voltar: ginPulaTudo };
    var av = ui.afk && ui.afk.ver;   // a corrida assistida do treino AFK
    if (av) return { L: av.L, cab: av.cab, fim: afkFimDaCorrida, voltar: afkSai };
    var L = ui.lobby;
    return {
      L: L, fim: function () { go('resultado'); }, voltar: function () { if (raceView) raceView.skip(); else go('resultado'); }, foto: true,
      cab: !L ? null : { titulo: L.trackName, aria: 'Corrida em ' + L.trackName, linha: null, pular: 'Pular para o resultado', pularFim: 'Ver resultado', extra: '',
        placa: L.training ? '<span class="rotulo">Treino</span>' : '<span class="rotulo">Pote</span>' + ouroHtml(L.fee * L.n) }
    };
  }
  function renderCorrida() {
    var cor = corridaAtual(), L = cor.L, cab = cor.cab, D = L.cond.distance;
    var shp = sharePct(L.cond);
    var tracado = ['curva', 'subida'].map(function (tp) {
      return shp[tp] ? shp[tp] + '% ' + tp : '';
    }).filter(Boolean).join(' · ') || 'reta pura';
    // o trecho do clima fica num span próprio: pushFeed troca o texto quando o Dado vira o clima
    var climaTxt = 'Clima: ' + GD.WEATHERS[L.cond.weather].name;
    var condTxt = D + ' m · ' + GD.SURFACES[L.cond.surface].name + ' · ' + climaTxt + ' · Vento (só cenário): ' + ventoFala(ventoDaSala(L)) + ' · ' + tracado;
    var classeDev = '', painelDev = '';   // só a corrida solo do modo DEV põe algo aqui
    /*@dev:inicio*/
    if (DEV_MODE && ui.dev.solo && ui.dev.solo.L === L) { classeDev = ' tela--solo'; painelDev = devSoloPainelHtml(ui.dev.solo); }
    /*@dev:fim*/
    return '<section class="tela tela--larga tela--corrida' + classeDev + '" aria-labelledby="t-corrida">' +
      '<header class="corrida-topo"><div class="corrida-titulo">' +
        '<h1 class="corrida-nome" id="t-corrida" tabindex="-1" data-foco>' + esc(cab.titulo) + '</h1>' +
        '<span class="rotulo">' + esc(D + ' m · ' + GD.SURFACES[L.cond.surface].name + ' · ') +
          '<span id="clima-atual">' + climaIcone(L.cond.weather) + '<span class="sr">Clima: </span>' + esc(GD.WEATHERS[L.cond.weather].name) + '</span>' + esc(' · ' + tracado) + '</span></div>' +
        '<span class="saldo saldo--pote">' + cab.placa + '</span></header>' +
      (cab.linha ? '<p class="corrida-duelo" id="corrida-duelo">' + esc(cab.linha) + '</p>' : '') +
      '<div class="palco"><canvas id="pista" role="img" aria-label="' + esc(cab.aria + ', ' + condTxt) + '"></canvas></div>' +
      '<div class="corrida-baixo">' +
        // faixa de ordem (spec 3c §4), logo abaixo da pista: preenchida por atualizaOrdem (createRaceView); altura fixa
        // no CSS. Fica dentro do .corrida-baixo para, em paisagem, ir para a linha dos controles sem somar altura
        '<section class="ordem" id="ordem" aria-label="Classificação"><ol class="ordem-lista" id="ordem-lista"></ol>' +
          '<p class="ordem-vizinhos" id="ordem-vizinhos"></p></section>' +
        '<ol class="feed" id="feed" aria-label="Narração"></ol>' +
        '<div class="controles" role="group" aria-label="Controles da corrida">' +
          '<div class="vel"><button type="button" class="btn btn--pequeno" data-acao="vel" data-id="1" aria-pressed="true">x1</button>' +
          '<button type="button" class="btn btn--pequeno" data-acao="vel" data-id="2" aria-pressed="false">x2</button></div>' +
          '<button type="button" class="btn btn--pequeno pular" data-acao="pular" id="btn-pular">' + esc(cab.pular) + '</button>' + cab.extra +
        '</div>' +
      '</div>' + painelDev +
      '<p class="sr" aria-live="polite" id="anuncio"></p>' +
      '</section>';
  }

  // fim: chamado uma vez, quando a corrida acaba ou é pulada; fimTxt: o texto do botão Pular depois da chegada
  // o nome do corredor na faixa de ordem e na narração: o do cavalo, ou o rótulo que a corrida der (no duelo de ginásio,
  // "Brasa (Cabo Tocha)" quando os dois cavalos têm o mesmo nome; a sala não tem rótulo)
  function nomeDoCorredor(r) { return r.rotulo || r.horse.name; }
  // As opções de desenho do corredor q na corrida (marcas, jóquei, raridade, porte e o rastro do Mítico, que só a
  // corrida tem) e as do cavalo num clima: a corrida e o aquecimento da tela "Largar!" usam as mesmas, para as chaves
  // do cache dos moldes baterem.
  function visuaisDaCorrida(L, q) {
    var v = opcoesVisuais(L.racers[q].horse, joqueiDoCorredor(L, q));
    v.rastro = true;   // rastro de luz do Mítico: só na corrida
    return v;
  }
  function opcoesCavaloCorrida(L, q, v, clima) {
    var r = L.racers[q];
    return comVisuais({ palette: r.horse.palette, element: r.horse.element, silks: r.silks, clima: clima }, v);
  }

  // ---- Aquecimento da largada (V1 da Fase 2). O toque no "Largar!" recoloria os moldes de todos os corredores e montava
  // a região de uma vez (no celular, de 0,1 a 0,4 s travados no 1º segundo de toda corrida). Agora a tela "Largar!" faz
  // isso antes, em fatias de até AQUECE_FATIA_MS, com as mesmas chamadas do createRaceView (as chaves do cache batem):
  // no toque, a corrida acha o cache pronto; o que faltar é feito na hora, como antes. Só usa o que a sala já mostra
  // (corredores, pista, clima inicial): nunca a simulação, que só existe depois de pagar (as viradas de clima saem dela
  // e continuam preparadas no toque). Só desenho: nada lê nem grava o save, nada sorteia.
  var AQUECE_FATIA_MS = 6, aqueceLarg = null;
  function aqueceLargada(L) {
    if (!L || L.sim || semAquecerLargada) return;
    var eu = L.racers[L.playerIdx], chave = L.seed + '|' + (eu && eu.horse.uid) + '|' + L.cond.weather;
    if (aqueceLarg && aqueceLarg.chave === chave) return;
    var regiao = regiaoDaPista(L), fila = [];
    fila.push(function () { SP.prepararRegiao(regiao, ['nublado', 'chuva', 'nevoa']); });
    if (!reduced() && SP.prepararRegiaoViva) fila.push(function () { SP.prepararRegiaoViva(regiao, [L.cond.weather]); });
    // o piso da corrida (arte mais rica; só com a região pronta, que é quando o piso rico é usado): primeiro o que o 1º
    // quadro precisa — o desenho do ladrilho em fatias, a pintura dele no clima inicial, e a cerquinha com o varal
    var temPiso = !!(SP.passosPiso && SP.regiaoPronta(regiao));
    if (temPiso) fila = fila.concat(SP.passosPiso(L.cond.surface, [L.cond.weather]));
    if (temPiso && SP.prepararVaral) fila.push(function () { SP.prepararVaral(regiao, [L.cond.weather]); });
    // o jogador primeiro (o cavalo que a câmera segue); o clima inicial primeiro e depois os outros climas que mudam a cor
    // do cavalo: as viradas saem da simulação, que ainda não existe, então vão todos (o toque usa os que a corrida tiver)
    var ordem = L.racers.map(function (r, q) { return q; });
    ordem.sort(function (a, b) { return (b === L.playerIdx) - (a === L.playerIdx); });
    var climas = [L.cond.weather].concat(['sol', 'nublado', 'chuva', 'nevoa'].filter(function (c) { return c !== L.cond.weather; }));
    climas.forEach(function (cl, k) {
      ordem.forEach(function (q) { fila = fila.concat(SP.passosCavalo(opcoesCavaloCorrida(L, q, visuaisDaCorrida(L, q), cl))); });
      // depois dos cavalos no clima inicial, o ladrilho dos outros climas (uma virada no meio da corrida acha o dela pronto)
      if (k === 0 && temPiso) fila = fila.concat(SP.passosPiso(L.cond.surface, climas.slice(1)));
    });
    var A = aqueceLarg = { chave: chave, fila: fila, stats: { chave: chave, passos: fila.length, feitos: 0, pronto: !fila.length, maiorFatiaMs: 0 } };
    FX._stats.aquecimento = A.stats;
    function fatia() {
      if (aqueceLarg !== A) return;   // outra sala ou outro cavalo: esta fila foi descartada
      if (ui.screen !== 'largada' || !ui.lobby || ui.lobby.sim) { aqueceLarg = null; return; }   // saiu da tela ou largou
      var t0 = window.performance.now(), dt = 0;
      do {
        try { A.fila.shift()(); } catch (e) { /* um passo que falha fica para o toque, como antes */ }
        A.stats.feitos++;
        dt = window.performance.now() - t0;
      } while (A.fila.length && dt < AQUECE_FATIA_MS);
      A.stats.maiorFatiaMs = Math.max(A.stats.maiorFatiaMs, dt);
      if (A.fila.length) window.setTimeout(fatia, 0); else A.stats.pronto = true;
    }
    if (fila.length) window.setTimeout(fatia, 0);
  }

  // opcoes.foto: a corrida da sala (valendo ou treino) tem foto de chegada (o clique na corrida e a aba Foto do resultado)
  function createRaceView(L, root, fim, fimTxt, opcoes) {
    var sim = L.sim, n = L.n, D = L.cond.distance, hills = L.cond.hills;
    var comFoto = !!(opcoes && opcoes.foto), fotoFases = null;
    var blocks = L.cond.blocks;
    // curvas (só visual): o traçado de cima do minimapa e quanto a raia sobe (pixels de arte inteiros, ≥ 0)
    // no metro m — o mesmo arredondamento do Sprites.drawTrack, então o cavalo fica em cima das linhas da raia.
    // No desenho, blocos de curva colados são UMA curva (RaceFx.curveRuns: arco, placas e tracejados por
    // sequência); L.cond.curves continua por bloco (é o que a simulação usa e o selo ↪CURVA do HUD lê o bloco).
    var curves = FX.curveRuns(L.cond.curves || []);
    var mapa = FX.trackPath(blocks);
    var pisoCor = (GD.SURFACES[L.cond.surface] || {}).color || C.palha;
    var silksCores = L.racers.map(function (r) { return r.silks; });
    // (o fator lay.arcoK encolhe o arco quando falta espaço acima da raia 1, como o maxLift das subidas)
    // (com arcoK > 1, na Grade 2, em degraus de round(arcoK) px, como o Sprites.drawTrack: os pés seguem a raia; e nunca
    // menores que o grão do mundo, FX.GRAO, e múltiplos dele: a cerca e o piso sobem no grão, decisão B de 2026-12-07)
    function arcoArt(m) {
      if (!curves.length) return 0;
      var k = self.lay.arcoK, passo = SP.passoGrao(k, FX.GRAO);
      return Math.round(-FX.curveOffsetTela(curves, m, self.camTela) * k / passo) * passo || 0;
    }
    // clima em cada instante: o inicial, trocado por cada evento 'clima' (Dado da Sorte) já ocorrido
    var climaEvs = sim.events.filter(function (ev) { return ev.type === 'clima'; });
    // o Dado de um evento ('dado', ou a virada de clima com o mesmo t), ou null
    function dadoDoEvento(ev) {
      if (ev.type !== 'dado' && ev.type !== 'clima') return null;
      for (var q = 0; q < dadoItens.length; q++) if (dadoItens[q].t0 === ev.t) return dadoItens[q];
      return null;
    }
    // Ruling 12: a frase do Dado e a virada de clima que ele causa (com o #anuncio, o clima do painel e o clarão, que
    // saem do pushFeed delas) esperam a revelação daquele Dado; as frases seguintes esperam atrás, na ordem de sempre.
    // Com movimento reduzido a revelação é em t0 e nada espera
    function esperaRevelacao(ev) {
      var d = dadoDoEvento(ev);
      return !!d && !FX.diceRevealed(d, self.simT, reduced());
    }
    // o clima que o painel do topo mostra e a pista desenha (chuva, névoa): o da simulação, mas a virada de um Dado só
    // depois da revelação (Ruling 18; a velocidade dos cavalos é a da simulação, que já conta o clima novo)
    // a escada da virada de clima na paleta (Luz.CONDICOES: névoa +1, sol 0, nublado -1, chuva -2): de um clima a outro,
    // os degraus do meio e o destino (sem o de partida)
    function caminhoClima(de, para) {
      var a = ESCADA_CLIMA.indexOf(de), b = ESCADA_CLIMA.indexOf(para), out = [], s = b > a ? 1 : -1;
      if (a < 0 || b < 0 || a === b) return [para];
      for (var i = a + s; i !== b; i += s) out.push(ESCADA_CLIMA[i]);
      out.push(para);
      return out;
    }
    function climaMostrado(simT) {
      var w = L.cond.weather;
      for (var c = 0; c < climaEvs.length && climaEvs[c].t <= simT; c++) {
        var d = dadoDoEvento(climaEvs[c]);
        if (d && !FX.diceRevealed(d, simT, reduced())) break;
        w = climaEvs[c].weather;
      }
      return w;
    }
    var frames = sim.frames, F = frames.length, dt = sim.dt;
    var me = L.playerIdx;
    var cv = root.querySelector('#pista');
    var palco = cv.parentNode;
    var tela = root.querySelector('.tela--corrida');
    // a corrida desenha num canvas do tamanho da arte (etapa 2.1 da direção de arte, guia §2 e §9): 1 pixel de arte = 1
    // pixel do buffer (self.S = 1, o molde do cavalo 1:1), e cada quadro é copiado para o canvas da tela com um drawImage
    // só, ampliado sTela vezes (inteiro: a grade da pista, gradeDaPista), sem suavização.
    // Grade 2 (2026-12-06): a pista é mais fina que a interface, e o HUD e os textos da pista (placar, fôlego, minimapa,
    // relógio, "◀VOCÊ", "Nº", setas, balões, faixas, Dado, contagem) continuam na grade da INTERFACE, para ficarem do
    // tamanho de sempre na tela. Com as grades diferentes (hudDireto), o quadro da pista é copiado para a tela ANTES do
    // HUD, e o HUD é desenhado direto no canvas da tela (hctx = vctx) com a transformação inteira sHud: 1 unidade = 1
    // pixel de arte da interface = sHud pixels do aparelho, em coordenadas inteiras e sem suavização (nítido como a cópia,
    // e sem um 2º buffer nem uma 2ª cópia do canvas inteiro por quadro). Com as duas grades iguais (tela que já está em
    // 2 pixels do aparelho por pixel de arte) hctx é o próprio ctx, e o quadro sai como sempre saiu.
    var vctx = cv.getContext('2d'), buf = document.createElement('canvas'), ctx = buf.getContext('2d');
    var hctx = ctx, hudDireto = false;
    var hud = {
      feed: root.querySelector('#feed'), pular: root.querySelector('#btn-pular'), anuncio: root.querySelector('#anuncio'),
      clima: root.querySelector('#clima-atual'),
      ordem: root.querySelector('#ordem-lista'), vizinhos: root.querySelector('#ordem-vizinhos')
    };
    var fTime = sim.finishTimes;
    var rankOf = new Array(n);
    sim.finishOrder.forEach(function (ri, k) { rankOf[ri] = k; });
    var tWin = fTime[sim.finishOrder[0]];
    var endT = Math.max(fTime[me], fTime[sim.finishOrder[Math.min(2, n - 1)]]) + 2.0;

    // depois da linha o cavalo segue galopando e reduz para um meio-galope (não empilha na chegada)
    var vFin = new Array(n), ffIdx = new Array(n), i;
    for (i = 0; i < n; i++) {
      var ff = F - 1;
      for (var f0 = 0; f0 < F; f0++) if (frames[f0].pos[i] >= D) { ff = f0; break; }
      ffIdx[i] = ff;
      vFin[i] = Math.max(8, frames[Math.max(0, ff - 1)].speed[i]);
    }
    // a maior velocidade de cada raia na corrida: a referência da troca para o galope de esforço (RaceFx.modoGalope)
    var vMaxRaia = new Array(n);
    for (i = 0; i < n; i++) { vMaxRaia[i] = 0; for (var f1 = 0; f1 < F; f1++) vMaxRaia[i] = Math.max(vMaxRaia[i], frames[f1].speed[i]); }
    // os controles da corrida solo de avaliação do galope (modo DEV); null em qualquer outra corrida e no jogo de produção
    var solo = null;
    /*@dev:inicio*/
    if (DEV_MODE && ui.dev.solo && ui.dev.solo.L === L) solo = ui.dev.solo;
    /*@dev:fim*/
    var DEC = 1.1, CANTER = 0.62;
    function afterDist(j, ta) {
      var vf = vFin[j], tk = (1 - CANTER) * vf / DEC;
      if (ta <= tk) return vf * ta - 0.5 * DEC * ta * ta;
      return vf * tk - 0.5 * DEC * tk * tk + CANTER * vf * (ta - tk);
    }
    function afterSpeed(j, ta) { return Math.max(CANTER * vFin[j], vFin[j] - DEC * ta); }

    var feedEvents = [{ t: 0, racer: -1, type: 'largada', text: 'Foi dada a largada!' }].concat(sim.events, narration());
    feedEvents.sort(function (a, b) { return a.t - b.t; });
    var feedPtr = 0, feedShown = [];

    // Narração de passagem: quem lidera aos 25%, 50% e na reta final, e onde você está.
    function narration() {
      var out = [];
      var marks = [[0.25, function (m) { return 'Passagem dos ' + m + ' m'; }], [0.5, function () { return 'Metade da corrida'; }], [0.8, function () { return 'Reta final'; }]];
      marks.forEach(function (mk) {
        var goal = mk[0] * D;
        for (var f2 = 0; f2 < F; f2++) {
          var P = frames[f2].pos, lead = 0;
          for (var j = 1; j < n; j++) if (P[j] > P[lead]) lead = j;
          if (P[lead] < goal) continue;
          var mine = 1;
          for (var q = 0; q < n; q++) if (q !== me && P[q] > P[me]) mine++;
          var txt = mk[1](Math.round(goal)) + ': ' + nomeDoCorredor(L.racers[lead]) + ' na frente' +
            (lead === me ? ' (é você!)' : '; você em ' + mine + 'º') + '.';
          out.push({ t: frames[f2].t, racer: lead, type: 'narracao', text: txt });
          break;
        }
      });
      return out;
    }
    // Reprodução comprimida: a corrida dura 55–170 s no relógio da simulação (que o HUD mostra),
    // mas é assistida em TELA_S_MIN (1000 m) a TELA_S_MAX (2400 m) segundos em x1, mais as câmeras lentas.
    // Só a animação: o resultado da corrida não muda.
    // L.telaS (o treino AFK): a duração na tela dada por quem chama (o tempo real do duelo)
    var realTarget = L.telaS > 0 ? L.telaS : TELA_S_MIN + (TELA_S_MAX - TELA_S_MIN) * clamp((D - 1000) / 1400, 0, 1);
    var ts = sim.duration / realTarget;
    // Efeitos (fx.js): a linha do tempo é montada uma vez. Os Dados recebem a escala de reprodução
    // (segundos de simulação por segundo real em x1): câmera lenta ~2 s, giro ~1 s, brilho do vencedor
    // ~2 s e faixa ~3,6 s reais.
    var fxTl = FX.timeline(sim, L.racers, ts);
    var dadoItens = fxTl.filter(function (it) { return it.kind === 'dado'; });
    // skills e Garra: rastro de elemento e contorno enquanto duram; balões (skill, Garra, cansou) por ~1,5 s.
    // A skill de tipo só entra nos balões (e na faixa do jogador): o efeito dela é a aura do terço inteiro
    // (RaceFx.drawTypeAura, pela posição em racerInfo[j].typeSkill)
    var efeitoItens = fxTl.filter(function (it) { return (it.kind === 'skill' && !it.typeSkill) || it.kind === 'garra'; });
    // a Garra de cada raia (do balão "GARRA!" à chegada): com ela ativa o galope de esforço entra (RaceFx.modoGalope;
    // revisão do galope, 2026-12-06). Só desenho: a linha do tempo sai da corrida já simulada
    var garraDe = new Array(n);
    fxTl.forEach(function (it) { if (it.kind === 'garra' && !garraDe[it.racer]) garraDe[it.racer] = it; });
    // skill de tipo de cada corredor ({ el, from, to, ... }), resolvida como no balão (RaceFx.typeSkillOf): o
    // elemento da aura é o mesmo do balão
    var tipoTerco = L.racers.map(function (r, q) { return FX.typeSkillOf(sim, q, r.horse); });
    var balaoItens = fxTl.filter(function (it) { return it.kind === 'skill' || it.kind === 'garra' || it.kind === 'cansou'; });
    function dadoAtivo(t) {
      for (var q = 0; q < dadoItens.length; q++) if (t >= dadoItens[q].t0 && t < dadoItens[q].t1) return dadoItens[q];
      return null;
    }
    FX.resetStats(true);
    FX._stats.cliqueFoto = null;
    var self = {
      simT: 0, tReal: 0, last: 0, mult: 1, phase: 'contagem', count: reduced() ? 1.2 : 2.4,
      gallop: new Array(n), S: 2, W: 0, H: 0, done: false, endTimer: 0,
      lastHud: {}, flash: 0, winnerSeen: false, finishCam: false, playerRect: null, crossed: false,
      slowK: 1, fx: fxTl,
      lay: null,
      wind: ventoDaSala(L)   // só visual (RaceFx.wind da seed, ou o forçado no DEV)
    };
    for (i = 0; i < n; i++) self.gallop[i] = i * 1.7;
    self.taxaAura = [];   // a cadência do galope por segundo do relógio das auras (simT / ts), para as auras ao vivo
    for (i = 0; i < n; i++) self.taxaAura.push(0);
    var medCav = SP.medidasPista ? SP.medidasPista() : { altura: SP.FOOT_Y + 1, nariz: 20, cauda: 38 };
    FX.ajustaCamera(medCav);
    self.modoG = [];   // o ciclo de cada raia (galope de cruzeiro ou de esforço), só visual
    for (i = 0; i < n; i++) self.modoG.push({ modo: 'galope', t: 0 });
    // o DESENHO da troca (ponte entre as posturas, 2026-12-07; RaceFx.posturaGalope): espera a suspensão do ciclo e passa
    // pelos quadros-ponte; o modo acima continua decidindo quando (só desenho)
    self.postura = [];
    for (i = 0; i < n; i++) self.postura.push({ ciclo: 'galope', ponte: null, k: -1, q: -1 });
    // as camadas da região nos climas que trocam a paleta, pré-desenhadas na largada (uma virada de clima não custa um quadro)
    SP.prepararRegiao(regiaoDaPista(L), ['nublado', 'chuva', 'nevoa']);
    var climasDaCorrida = [L.cond.weather];
    climaEvs.reduce(function (de, e) { climasDaCorrida = climasDaCorrida.concat(caminhoClima(de, e.weather)); return e.weather; }, L.cond.weather);
    climasDaCorrida = climasDaCorrida.filter(function (c, i, a) { return a.indexOf(c) === i; });
    // o piso e a cerquinha com o varal em cada clima que a corrida mostra (a tela "Largar!" já deixou prontos: aqui só
    // o que faltar), para o 1º quadro e as viradas de clima não pagarem a pintura
    var tPiso = window.performance.now();
    if (SP.prepararPiso && SP.regiaoPronta(regiaoDaPista(L))) {
      SP.prepararPiso(L.cond.surface, climasDaCorrida);
      if (SP.prepararVaral) SP.prepararVaral(regiaoDaPista(L), climasDaCorrida);
    }
    FX._stats.pisoMs = window.performance.now() - tPiso;
    // a região viva (animação ambiente) em cada clima que a corrida mostra; em movimento reduzido, as camadas paradas
    if (!reduced() && SP.prepararRegiaoViva) {
      var tViva = window.performance.now();
      SP.prepararRegiaoViva(regiaoDaPista(L), climasDaCorrida);   // (já com os degraus das viradas)
      FX._stats.regiaoVivaMs = window.performance.now() - tViva;
    }
    // marcas, jóquei, raridade (parte 2a) e porte (parte 2b) de cada corredor, calculados uma vez; cada cavalo é
    // montado já na largada, no molde do porte (Sprites.prepararCavalo: o parado e todo o galope recoloridos agora,
    // ~0,8 ms por quadro com marcas e jóquei), e não aos poucos no 1º ciclo do galope. Só desenho: a corrida já foi
    // simulada.
    // a passada e os pousos do galope de cada corredor (Sprites.contatoGalope; null sem moldes) e a poeira de pouso viva
    var passadas = L.racers.map(function (r) {
      var v = opcoesVisuais(r.horse, null), c = SP.contatoGalope(r.horse.element, v.porte), e = SP.contatoGalope(r.horse.element, v.porte, 'esforco');
      return c ? { galope: { passada: c.passada, quadros: c.cascos.length }, esforco: { passada: e.passada, quadros: e.cascos.length } } : null;
    });
    // a ponte entre as posturas do molde de cada corredor ({ inicio, quadros, frames }; null sem ela: troca seca)
    var pontes = L.racers.map(function (r) { return SP.ponteMolde ? SP.ponteMolde(r.horse.element, opcoesVisuais(r.horse, null).porte) : null; });
    var poeiras = L.racers.map(function () { return { q: -1, lista: [] }; });
    var visuais = L.racers.map(function (r, q) {
      var v = visuaisDaCorrida(L, q);
      // e em cada clima que a corrida mostra (o inicial e as viradas, que já saíram da seed): a LUT do clima é pré-assada
      // no cavalo, que escurece junto com o fundo (guia de integração, Regra 8)
      climasDaCorrida.forEach(function (cl) { SP.prepararCavalo(opcoesCavaloCorrida(L, q, v, cl)); });
      return v;
    });

    // minimapa do HUD (fora do layout compacto): caixa em pixels de arte logo abaixo da placa do lugar e da estamina,
    // com a mesma largura dela (V2, versão A, 2026-11-30: 30% da tela, entre 64 e 120)
    function miniCaixa(artW) {
      var w = clamp(Math.round(artW * 0.3), 64, 120);
      return { x: 3, y: 26, w: w, h: clamp(Math.round(w * 0.4), 22, 30) };   // embaixo do lugar (HUD de 20 + 3)
    }

    // maior redutor d (divisor de S, com S/d ≥ 2 e os moldes compatíveis) até o canvas caber em CANVAS_MAX_PX
    function reducaoEscala(S, artPx) {
      var melhor = 1;
      if (artPx * S * S <= CANVAS_MAX_PX) return 1;
      for (var dd = 2; S / dd >= 2; dd++) {
        if (S % dd || !SP.escalaMoldeCompativel(S, S / dd)) continue;
        melhor = dd;
        if (artPx * (S / dd) * (S / dd) <= CANVAS_MAX_PX) break;
      }
      return melhor;
    }

    // ---- layout: o canvas ocupa a altura que sobra na tela (sem rolagem), escala inteira
    // lugar da faixa do Dado (decideLugarDado): o Dado da decisão e se a faixa fica no pé da pista; e o da faixa do
    // lugar na chegada (decideLugarFaixa): decidida ou não, e a caixa dela
    var lugarDado = { item: null, embaixo: false }, lugarFaixa = { decidida: false, embaixo: false, caixa: null };
    function layout() {
      var r = dpr();
      // as decisões do lugar das faixas grandes valem para este layout: girar ou redimensionar no meio de um Dado (ou
      // com a faixa do lugar na tela) muda artH e hudH, e o próximo quadro decide de novo
      lugarDado.item = null; lugarFaixa.decidida = false;
      // as memórias do arranjo (V3) são em pixels de arte do layout antigo
      baloesPrev = {}; baloesAgora = {}; placasPrev = null;
      var cssW = palco.clientWidth || 360;
      // tela baixa (< 700 px): a faixa de ordem só com a linha dos corredores e a narração com 1 frase em 1 linha
      // (spec 3c §4 e §5: senão, a 360×640, a pista cai no layout compacto)
      var baixa = (window.innerHeight || 700) < 700;
      if (baixa) tela.classList.add('tela--baixa'); else tela.classList.remove('tela--baixa');
      if (hud.feed) hud.feed.style.height = '';
      var other = tela.getBoundingClientRect().height - palco.getBoundingClientRect().height;
      var cs = appEl ? getComputedStyle(appEl) : null;
      var padY = cs ? (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) : 16;
      var cssH = Math.max(150, (window.innerHeight || 700) - padY - other);
      // a grade da interface: sInterface pixels do aparelho por pixel de arte (a regra do aplicaGrade: pelo menos 240 de
      // largura e 300 de altura da janela em pixels de arte). É a grade do HUD e dos textos da pista (sHud)
      var sInterface = Math.max(1, Math.min(Math.floor(cssW * r / 240), Math.floor((window.innerHeight || 700) * r / 300)));
      // sTela = a grade da pista (gradeDaPista): no jogo, 2 degraus mais fina que a da interface (cavalo menor na tela,
      // ainda 1:1 e nítido), nunca abaixo de 2; o modo DEV pode escolher a −1 ou a antiga para comparar
      var menos = GRADE_PISTA;
      /*@dev:inicio*/
      if (DEV_MODE) menos = solo ? solo.grade : ui.dev.grade;
      /*@dev:fim*/
      var sTela = gradeDaPista(sInterface, menos);
      // kH = pixels da pista por pixel do HUD (1, 1,5, 2...): tudo o que é medido "na tela" (a altura do HUD, o teto e o
      // piso da raia, o teto da cena) é multiplicado por ele; o que é arte do mundo (a faixa de cenário colada na pista, o
      // capim do primeiro plano, os cavalos) fica em pixels da pista, sem esticar
      var kH = sInterface / sTela;
      var artW = Math.floor(cssW * r / sTela), artH = Math.floor(cssH * r / sTela);   // a pista que cabe, em pixels dela
      var hudW = Math.floor(artW * sTela / sInterface), hudAlt = Math.floor(artH * sTela / sInterface);   // e em pixels do HUD
      var compact = hudAlt < 190;
      var mini = compact ? null : miniCaixa(hudW);
      var hudH = compact ? 15 : Math.max(20 + n, mini.y + mini.h + 2);
      var hudHP = Math.ceil(hudH * kH);   // a altura do HUD em pixels da pista
      // a raia e o topo da pista (RaceFx.raiasDaPista): o capim do primeiro plano embaixo (22 de arte, 8 no compacto), o
      // mínimo de cenário entre o HUD e a pista (30, 12 no compacto), a raia de 13 × kH (12 no compacto) até o teto do R3,
      // 26 × (1 + (kH − 1) / 2) (decisão do Vinicius, 2026-12-07: era 26 × kH, celular 52 e PC 39; agora 39 e 33). A raia
      // tem na tela a altura de sempre vezes kH até esse teto (o chão repete o ladrilho e cobre a altura). O teto do topo: a
      // cena inteira tem na tela, no máximo, a altura que tinha na grade da interface (HUD + cenário + 62 + capim, vezes kH),
      // mais o que as raias perderam para o R3 (vira cenário em cima). O cenário não estica: as camadas ficam presas ao topo
      // da pista (ou descem juntas quando não cabem: Sprites.fundoNaTela) e o que sobra em cima é céu. O topo fica num
      // múltiplo do grão do mundo (o cenário é desenhado nele, FX.GRAO)
      var RP = FX.raiasDaPista({ artH: artH, hudH: hudH, hudHP: hudHP, kH: kH, n: n, compact: compact, grao: FX.GRAO });
      var bottom = RP.bottom, lane = RP.lane, top = RP.top;
      var H = top + n * lane + bottom;
      // lay mistura as duas grades, e cada campo diz a sua: artW, artH, hudH e mini são do HUD (pixels de arte da
      // interface; é neles que o HUD, as faixas, os balões e as etiquetas são arranjados); laneArt, laneTopArt, maxLift,
      // arcoK, pistaW, pistaH e hudHPista são da pista (pixels de arte dela). kHud = pixels da pista por pixel do HUD
      var pick = {
        k: sTela, S: sTela, artW: Math.floor(artW * sTela / sInterface), artH: Math.floor(H * sTela / sInterface), laneArt: lane, laneTopArt: top, hudH: hudH, compact: compact, mini: mini,
        kHud: kH, pistaW: artW, pistaH: H, hudHPista: hudHP, laneHud: Math.floor(lane / kH),
        // a subida não invade o HUD. Na Grade 2 a altura dela é kH vezes a do desenho (Sprites.hillLiftAt, escala kHud):
        // na tela, a mesma de antes (P0 do cenário, 2026-12-07: com o pixel da pista menor, ela tinha caído à metade)
        maxLift: clamp(top - hudHP - 12, 4, Math.round(24 * kH)),
        // arco da curva: o cavalo da raia 1 (pés em top + lane − 3, sprite de FOOT_Y + 1 de altura) não sai
        // por cima do canvas; só o layout compacto (raias de 12) fica abaixo dos 6 px de arte. Na Grade 2 vai até kH
        // (o arco de CURVA.tela px na tela, como antes; P0 de 2026-12-07)
        arcoK: clamp(top + lane - 3 - Math.min(top + lane - 3, medCav.altura), 0, Math.round(FX.CURVA.tela * kH)) / FX.CURVA.tela,
        // a caixa do HUD sobre a pista (pixels da pista; o sol do céu foge dela): a placa do lugar e o minimapa, no canto
        // de cima à esquerda; no compacto, a barra inteira
        hudCaixa: { w: compact ? artW : Math.ceil((mini.x + mini.w + 2) * kH), h: hudHP }
      };
      self.S = 1; self.sTela = sTela; self.sHud = sInterface; self.kHud = kH; self.lay = pick; pick.reducao = 1;
      // nome da skill dos balões em duas linhas só quando o balão alto (BALAO.h2) cabe na raia com a folga de cima (2)
      // e de baixo (1); senão o nome curto numa linha (spec 3c §5). O balão é do HUD: a raia conta em pixels dele
      self.linhasBalao = pick.laneHud >= FX.BALAO.h2 + 3 ? 2 : 1;
      self.W = pick.pistaW; self.H = pick.pistaH;
      buf.width = self.W; buf.height = self.H;
      ctx.imageSmoothingEnabled = false;
      // o HUD e os textos direto no canvas da tela só quando as grades diferem
      hudDireto = kH !== 1; hctx = hudDireto ? vctx : ctx;
      // placas do mundo (distância, CURVA, SUBIDA, LARGADA, CHEGADA e o poste de chegada; Sprites.drawTrack): ficam na
      // camada da pista (atrás dos cavalos), no pixel dela (uma escala de pixel só no plano da pista, guia §7; P0 de
      // 2026-12-07). Com a pista mais fina que a interface (kH > 1), na fonte de 11 px em vez da de 7 (a letra fica do
      // tamanho de antes sem ampliar o pixel); placaK (o inteiro mais perto de kH, a ampliação de antes) fica só para medir
      self.placaK = Math.max(1, Math.round(kH));
      // (decisão B de 2026-12-07: o cenário no grão do mundo, FX.GRAO; a placa vai nele com a Galmuri7 e as medidas de
      // sempre, o dobro da de antes, como a cerca. A g11 no pixel 1 fica para a pista sem o grão)
      self.placaFonte = kH > 1 && !(FX.GRAO > 1) ? 'g11' : 'g7';
      cv.width = self.W * sTela; cv.height = self.H * sTela;
      cv.style.width = (self.W * sTela / r) + 'px';
      cv.style.height = (self.H * sTela / r) + 'px';
      palco.style.height = (self.H * sTela / r) + 'px';
      vctx.imageSmoothingEnabled = false;
      // guia §8a: 12 px de arte por metro de perto (era 2 a 2,5); a câmera que enquadra muda o self.ppmArt a cada quadro
      if (!self.ppmArt) self.ppmArt = PPM_ARTE;
      // a narração ocupa a altura que sobrar (campos pequenos): nada de faixa vazia sob os botões. Só aqui (no
      // redimensionar) a altura dela muda: durante a corrida, a faixa de ordem e a narração têm altura fixa
      if (!baixa && hud.feed && getComputedStyle(hud.feed).display !== 'none') {
        var rest = (window.innerHeight || 700) - padY - tela.getBoundingClientRect().height;
        if (rest > 8) hud.feed.style.height = Math.floor(hud.feed.getBoundingClientRect().height + rest - 4) + 'px';
      }
      ajustaFeed();
    }
    layout();
    // pixels da pista -> pixels do HUD (o inteiro mais perto; paraHudCima arredonda para cima, para caixas e folgas). Com
    // as grades iguais, a identidade (nem arredonda: os números ficam os de sempre)
    function paraHud(v) { return self.kHud === 1 ? v : Math.round(v / self.kHud); }
    function paraHudCima(v) { return self.kHud === 1 ? v : Math.ceil(v / self.kHud - 1e-9); }
    // a caixa de um desenho da pista (x, y, w, h) em pixels do HUD: a menor caixa inteira que a cobre
    function caixaHud(c) {
      if (self.kHud === 1) return c;
      var k = self.kHud, x0 = Math.floor(c.x / k + 1e-9), y0 = Math.floor(c.y / k + 1e-9);
      return { x: x0, y: y0, w: Math.ceil((c.x + c.w) / k - 1e-9) - x0, h: Math.ceil((c.y + c.h) / k - 1e-9) - y0 };
    }
    // um cavalo visível (a entrada de vis, em pixels da pista) como o HUD o vê: posição, caixa e âncoras em pixels do
    // HUD; .pista guarda a entrada original (o sobe-e-desce da janela de um Dado é medido na pista, decideLugar)
    function visHud(v) {
      if (self.kHud === 1) return v;
      var k = self.kHud;
      function pt(a) { return a ? [a[0] / k, a[1] / k] : a; }
      return { j: v.j, x: paraHud(v.x), y: paraHud(v.y), caixa: caixaHud(v.caixa), sobe: paraHud(v.sobe),
        an: { nose: pt(v.an.nose), saddle: pt(v.an.saddle), rear: pt(v.an.rear) }, pista: v };
    }
    // a faixa vertical da raia j (com o sobe-e-desce sobe, já em pixels do HUD) em pixels do HUD: [topo, pé]
    function raiaHud(j, sobe) {
      var lay = self.lay;
      return [paraHud(lay.laneTopArt + j * lay.laneArt) - (sobe || 0), paraHud(lay.laneTopArt + (j + 1) * lay.laneArt) - (sobe || 0)];
    }

    function sample(t) {
      var out = { pos: new Array(n), speed: new Array(n), stamina: new Array(n) };
      var fi = t / dt, a = clamp(Math.floor(fi), 0, Math.max(0, F - 2)), u = clamp(fi - a, 0, 1);
      var A = frames[a], B = frames[Math.min(F - 1, a + 1)];
      for (var j = 0; j < n; j++) {
        var ft = fTime[j];
        if (t >= ft) {
          out.pos[j] = D + afterDist(j, t - ft);
          out.speed[j] = afterSpeed(j, t - ft);
          out.stamina[j] = frames[Math.min(F - 1, ffIdx[j])].stamina[j];
        } else {
          if (B.pos[j] >= D) {
            var ta0 = a * dt, uu = clamp((t - ta0) / Math.max(1e-6, ft - ta0), 0, 1);
            out.pos[j] = lerp(A.pos[j], D, uu);
          } else out.pos[j] = lerp(A.pos[j], B.pos[j], u);
          out.speed[j] = lerp(A.speed[j], B.speed[j], u);
          out.stamina[j] = lerp(A.stamina[j], B.stamina[j], u);
        }
      }
      return out;
    }

    // Quem já cruzou fica na ordem oficial (sim.finishOrder, sem arredondamento); o resto, por posição.
    function ranking(st, t) {
      var idx = [];
      for (var j = 0; j < n; j++) idx.push(j);
      idx.sort(function (a, b) {
        var fa = fTime[a] <= t, fb = fTime[b] <= t;
        if (fa && fb) return rankOf[a] - rankOf[b];
        if (fa) return -1;
        if (fb) return 1;
        return (st.pos[b] - st.pos[a]) || (a - b);
      });
      return idx;
    }

    // rastro de elemento: vem da linha do tempo (skill e Garra); mais forte nos primeiros 1,5 s reais
    function boostIntensity(j, t) {
      var best = 0;
      for (var b = 0; b < efeitoItens.length; b++) {
        var B = efeitoItens[b];
        if (B.racer !== j || t < B.t0 || t > B.t1) continue;
        var e = B.escala || 1, age = t - B.t0, left = B.t1 - t;
        var v = Math.min(1, age / (0.3 * e)) * (age < FX.BALAO.dur * e ? 1 : 0.65) * Math.min(1, left / (0.6 * e) + 0.2);
        if (v > best) best = v;
      }
      return best;
    }

    function pushFeed(ev) {
      feedShown.unshift(ev);
      if (feedShown.length > 6) feedShown.length = 6;
      hud.feed.innerHTML = ordFix(feedShown.map(function (e) {
        var mine = e.racer === me;
        var chip = e.racer >= 0 && L.racers[e.racer] ? laneChip(L.racers[e.racer], e.racer, 'raia--mini') : '';
        return '<li class="tipo-' + esc(e.type) + (mine ? ' voce' : '') + '"><time>' + fmtClock(e.t) + '</time>' + chip + '<span>' + eventoHtml(e.text, e.type) + '</span></li>';
      }).join(''));
      ajustaFeed();
      if (ev.racer === me && (ev.type === 'chegada' || ev.type === 'garra' || ev.type === 'skill')) hud.anuncio.textContent = ev.text;
      if (ev.type === 'clima') {
        // o nome novo pode passar o rótulo do cabeçalho para 2 linhas (ou voltar a 1): a altura que sobra para a pista
        // muda, então refaz o layout, como no redimensionar
        var topo0 = hud.clima ? hud.clima.parentNode.getBoundingClientRect().height : 0;
        climaNoPainel(hud.clima, ev.weather);
        if (hud.clima && hud.clima.parentNode.getBoundingClientRect().height !== topo0) layout();
      }
      if (ev.type === 'dado' && ev.changed && GD.WEATHERS[ev.weather]) {
        // virada de clima: o leitor de tela ouve no #anuncio e a pista ganha um clarão leve (na pista, a faixa do Dado
        // já diz o efeito na linha 2: a faixa "CLIMA: X" que vinha depois saiu, spec 3c §6)
        hud.anuncio.textContent = 'O clima virou: ' + GD.WEATHERS[ev.weather].name + '.';
        if (!reduced()) self.flash = Math.max(self.flash, 0.12);
      }
    }

    // a narração tem altura fixa e cada frase até 2 linhas: mostra as mais novas que cabem inteiras (a que ficaria
    // cortada embaixo some, e as mais velhas com ela). Roda a cada frase nova e no layout, nunca a cada quadro.
    function ajustaFeed() {
      var feed = hud.feed;
      if (!feed) return;
      var lis = feed.children, alt = feed.clientHeight, corta = false;
      for (var q = 0; q < lis.length; q++) lis[q].hidden = false;
      for (q = 0; q < lis.length; q++) {
        if (!corta && q > 0 && lis[q].offsetTop + lis[q].offsetHeight > alt) corta = true;
        if (corta) lis[q].hidden = true;
      }
    }

    // ---- faixa de ordem (spec 3c §4): a mesma ordem do painel do topo, ranking(st, simT) do quadro que a pista
    // mostra (quem já cruzou fica no lugar de chegada; na contagem, a ordem das raias). Nada é reescrito a cada
    // quadro: a lista só quando a ordem muda e no máximo a cada 250 ms; a linha dos vizinhos a cada 500 ms.
    var ORDEM_MS = 250, VIZ_MS = 500, ordemT = -1e9, vizT = -1e9;
    self.ordemEscritas = 0; self.ordemAtual = null; self.quadro = null;
    function mesmaOrdem(a, b) {
      if (!a || !b || a.length !== b.length) return false;
      for (var q = 0; q < a.length; q++) if (a[q] !== b[q]) return false;
      return true;
    }
    function vizinhoHtml(rot, j, m) {
      // os espaços ficam dentro dos spans (o texto lido segue "À frente: Nome +3 m"); na tela, o espaço é o gap do flex
      return '<span class="viz"><span class="viz-rot">' + esc(rot + ' ') + '</span><b class="viz-nome">' + esc(nomeDoCorredor(L.racers[j])) +
        '</b><span class="viz-m">' + esc(' ' + m) + '</span></span>';
    }
    // distância em metros inteiros ("+3 m", "−4 m"); arredondada a 0, "colado" ("+0 m" lê como defeito)
    function metrosTxt(sinal, d) {
      var m = Math.max(0, Math.round(d));
      return m === 0 ? 'colado' : sinal + m + ' m';
    }
    // números do Dado na faixa de ordem (spec 3c §6): com o Dado ativo e revelado (dItem; enquanto os dados giram,
    // null), cada item mostra o best do corredor (embaixo do selo; em tela baixa, no lugar da posição) e o do vencedor
    // ganha .ordem-item--maior; fora disso, nada. Escritos só quando esse estado muda (revelação, fim ou outro Dado),
    // quando a lista é reescrita durante ele ou quando a tela vira baixa/normal no meio dele — nunca a cada quadro (e
    // fora de ordemEscritas, que conta as reescritas da lista)
    var dadoMostrado = null, dadoBaixa = false;
    function marcaDado(dItem, baixa) {
      var lis = hud.ordem.children;
      for (var q = 0; q < lis.length; q++) {
        var li = lis[q], j = Number(li.getAttribute('data-raia')), num = dItem ? '<span class="sr">dado </span>' + esc(String(dItem.rolls[j].best)) : '';
        li.querySelector('.ordem-dado').innerHTML = baixa ? '' : num;
        // em tela baixa o número fica no lugar da posição; a posição continua para o leitor de tela (.sr)
        if (baixa || dadoBaixa) li.querySelector('.ordem-pos').innerHTML = dItem && baixa ? '<span class="sr">' + (q + 1) + 'º </span>' + num : ordFix('>' + (q + 1) + 'º<').slice(1, -1);   // ordFix só troca o º entre tags
        li.classList.toggle('ordem-item--maior', !!dItem && j === dItem.winner);
      }
      dadoMostrado = dItem; dadoBaixa = baixa;
    }
    function atualizaOrdem(order, st, dItem) {
      self.quadro = { order: order, pos: st.pos };
      var agora = window.performance.now(), escreveu = false;
      if (!mesmaOrdem(order, self.ordemAtual) && agora - ordemT >= ORDEM_MS) {
        ordemT = agora; escreveu = true;
        self.ordemAtual = order.slice();
        self.ordemEscritas++;
        hud.ordem.innerHTML = ordFix(order.map(function (j, k) {
          var r = L.racers[j];
          return '<li class="ordem-item' + (r.isPlayer ? ' ordem-item--voce' : '') + '" data-raia="' + j + '">' +
            '<span class="ordem-pos">' + (k + 1) + 'º</span>' + laneChip(r, j, 'raia--mini') + '<span class="ordem-dado"></span>' +
            '<span class="sr">' + esc(nomeDoCorredor(r) + (r.isPlayer ? ' (você)' : '')) + '</span></li>';
        }).join(''));
      }
      var baixa = tela.classList.contains('tela--baixa');
      if (escreveu ? !!(dItem || dadoMostrado) : dItem !== dadoMostrado || (!!dItem && baixa !== dadoBaixa)) marcaDado(dItem, baixa);
      if (agora - vizT < VIZ_MS) return;
      vizT = agora;
      var html;
      if (self.phase === 'contagem') html = esc('Largada em instantes');
      else if (self.crossed) html = ordFix('<span>' + esc('Você chegou em ' + (rankOf[me] + 1) + 'º') + '</span>');
      else {
        var mostrada = self.ordemAtual || order, k = mostrada.indexOf(me), partes = [];
        var frente = k > 0 ? mostrada[k - 1] : -1, atras = k < n - 1 ? mostrada[k + 1] : -1;
        if (frente < 0) partes.push('<span class="viz"><span class="viz-rot">Você lidera</span></span>');
        else partes.push(vizinhoHtml('À frente:', frente, metrosTxt('+', st.pos[frente] - st.pos[me])));
        if (atras >= 0) partes.push(vizinhoHtml('Atrás:', atras, metrosTxt('−', st.pos[me] - st.pos[atras])));
        html = partes.join('<span class="viz-sep"> · </span>');
      }
      hud.vizinhos.innerHTML = html;
    }

    // ---- desenho do HUD e dos textos da pista, em pixels de arte do HUD (hctx: o buffer do HUD, ou o da pista quando as
    // grades são iguais)
    function box(x, y, w, h, bg, border) {
      if (border) borda(x, y, w, h, border);
      hctx.fillStyle = bg; hctx.fillRect(x * self.S, y * self.S, w * self.S, h * self.S);
    }
    // borda de 1 pixel de arte por fora da caixa (x, y, w, h), sem os cantos
    function borda(x, y, w, h, cor) {
      var S = self.S;
      hctx.fillStyle = cor; hctx.fillRect(x * S, (y - 1) * S, w * S, S); hctx.fillRect(x * S, (y + h) * S, w * S, S); hctx.fillRect((x - 1) * S, y * S, S, h * S); hctx.fillRect((x + w) * S, y * S, S, h * S);
    }
    // caixa do painel do topo (spec 3c §5, as caixas da 3a): contorno --sombra por fora, friso opcional entre a caixa e o
    // contorno (o ouro da posição) e bisel de 1 pixel de arte, claro em cima (--brilho-08) e escuro embaixo (--escuro-25)
    function caixaPainel(x, y, w, h, bg, friso) {
      var S = self.S;
      if (friso) { borda(x - 1, y - 1, w + 2, h + 2, C.sombra); box(x, y, w, h, bg, friso); } else box(x, y, w, h, bg, C.sombra);
      // bisel na mestra, sem alfa (guia §3 e a amostra): luz de cima na cor da linha, sombra embaixo
      hctx.fillStyle = C.linha; hctx.fillRect(x * S, y * S, w * S, S);
      hctx.fillStyle = C.sombra; hctx.fillRect(x * S, (y + h - 1) * S, w * S, S);
    }
    // volatil: texto que muda quase a cada quadro (relógio, km/h, distâncias), pintado fora do cache de texto
    // a fonte do texto da corrida (etapa 2.2 da direção de arte): 'g7', 'g9' ou 'g11' (Galmuri no tamanho nativo); um
    // número é a escala antiga da fonte 3×5 — 1 vira a Galmuri7, 2 a Galmuri11 Bold, 3 ou mais continua a 3×5 ampliada
    // (os números grandes da contagem, que são desenho, não letra)
    function fonteDe(f) { return typeof f === 'string' ? f : (f || 1) >= 3 ? null : (f === 2 ? 'g11' : 'g7'); }
    function text(str, x, y, color, f, align, shadow, volatil) {
      var fo = fonteDe(f);
      return SP.drawText(hctx, str, x * self.S, y * self.S, { fonte: fo, scale: fo ? self.S : (f || 1) * self.S, color: color, align: align, shadow: shadow, volatil: volatil });
    }
    function tw(str, f) { var fo = fonteDe(f); return fo ? SP.measureText(str, 1, fo) : SP.measureText(str, f || 1); }
    function digitColor(silk) { return hexLum(silk) > 0.5 ? C.tinta : C.texto; }

    // HUD no céu (guia §8, a amostra aprovada): placas de 20 pixels de arte, o lugar em Galmuri11 Bold, rótulos em
    // Galmuri7 e os números em Galmuri9; o minimapa embaixo do lugar
    var HUD_Y = 3, HUD_H = 20;
    // fora do layout compacto (V2, versão A, escolhida pelo Vinicius em 2026-11-30): o essencial grande e o resto
    // pequeno. Lugar e estamina numa placa só, com friso de ouro, da largura do minimapa logo embaixo; clima, piso,
    // relógio e velocidade numa placa pequena à direita; o vento (só cenário) como ícone, sem placa
    function drawHudLargo(st, order) {
      var lay = self.lay, A = lay.artW, y = HUD_Y, h = HUD_H, S = self.S, mc = lay.mini;
      var place = order.indexOf(me) + 1;
      var big = self.phase === 'contagem' ? '—' : String(place) + 'º', small = '/' + n;
      var stam = clamp(st.stamina[me], 0, 1);
      var col = stam > 0.5 ? C.ganho : stam > 0.25 ? C.ouro : C.perda;
      // essencial: lugar + estamina
      // a largura do lugar é a do mais largo (2º a 8º): "1º" e "—" são mais estreitos, e a barra não pode andar nem
      // mudar de número de segmentos ao assumir ou perder a liderança
      var gw = mc.w, bwp = Math.max(tw(big, 'g11'), tw('8º', 'g11')) + tw(small, 'g7') + 6;
      caixaPainel(3, y, gw, h, C.painel, C.ouro);
      text(big, 6, y + Math.floor((h - 11) / 2), C.ouro, 'g11', null, C.sombra);
      text(small, 6 + tw(big, 'g11') + 1, y + h - 10, C.texto, 'g7');
      var sx = 3 + bwp + 2, segs = Math.max(6, Math.floor((gw - bwp - 6 + 1) / 4)), on = Math.round(stam * segs);   // enche a placa
      for (var s = 0; s < segs; s++) {
        hctx.fillStyle = s < on ? col : C.sombra;
        hctx.fillRect((sx + s * 4) * S, (y + 5) * S, 3 * S, (h - 10) * S);
      }
      // estratégico: clima (vira com o Dado da Sorte) e piso; relógio e velocidade na 2ª coluna
      var wName = GD.WEATHERS[climaMostrado(self.simT)].name.toUpperCase();
      var piso = GD.SURFACES[L.cond.surface].name.toUpperCase();
      var tTxt = fmtClock(Math.min(self.simT, fTime[me])), kmh = Math.round(st.speed[me] * 3.6) + ' KM/H';
      var c1 = Math.max(tw(wName, 'g7'), tw(piso, 'g7'));
      var c2 = Math.max(tw('0:00,0', 'g7'), tw(tTxt, 'g7'), tw('00 KM/H', 'g7'), tw(kmh, 'g7'));
      var pw = c1 + c2 + 14, px = A - 3 - pw;
      caixaPainel(px, y, pw, h, C.painel);
      text(wName, px + 4, y + 3, C.texto, 'g7');
      text(piso, px + 4, y + 11, C.texto2, 'g7');
      text(tTxt, A - 7, y + 3, C.texto, 'g7', 'right', null, true);
      text(kmh, A - 7, y + 11, C.texto2, 'g7', 'right', null, true);
      // vento (T11: só cenário): seta (traço no calmo) e 1–3 barrinhas na cor apagada, sem placa, se couber
      var vw = self.wind, seta = vw.intensity === 'calmo' ? '–' : vw.dir > 0 ? '→' : '←';
      var vwid = tw('→', 'g7') + 11, ix = px - 4 - vwid, iy = y + 6;
      if (ix - 2 > 3 + gw + 4) {
        text(seta, ix, iy, C.texto2, 'g7', null, C.sombra);
        var nivel = ['calmo', 'brisa', 'ventania'].indexOf(vw.intensity) + 1, bx = ix + tw(seta, 'g7') + 2;
        for (var vb = 0; vb < 3; vb++) {
          hctx.fillStyle = C.sombra; hctx.fillRect((bx + vb * 3) * S, (iy + 8 - vb * 2 - 1) * S, 3 * S, (vb * 2 + 3) * S);
          hctx.fillStyle = vb < nivel ? C.texto2 : C.sombra;
          hctx.fillRect((bx + vb * 3) * S, (iy + 8 - vb * 2) * S, 2 * S, (vb * 2 + 2) * S);
        }
        FX._stats.ventoHud = 'icone';
      }
      // tipo do bloco do jogador: SUBIDA ou CURVA (nada na reta), ao lado do minimapa
      var bType = blocks[RS.blockAt(blocks, st.pos[me])].type;
      var lbl = bType === 'subida' ? '▲SUBIDA' : bType === 'curva' ? 'CURVA' : '';   // a Galmuri não tem o ↪
      if (lbl && self.phase !== 'contagem') {
        var lw = tw(lbl, 'g7') + 6;
        caixaPainel(mc.x + mc.w + 4, mc.y + 1, lw, 11, bType === 'curva' ? GD.BLOCK_TYPES.curva.color : C.ouro);
        text(lbl, mc.x + mc.w + 7, mc.y + 3, C.tinta, 'g7');
      }
      // minimapa: o traçado visto de cima (curvas na cor da curva, subidas em ouro, retas na cor do piso) com
      // um ponto por cavalo na cor da raia; o seu é maior, com contorno claro, e vem por cima
      caixaPainel(mc.x, mc.y, mc.w, mc.h, C.painel);
      FX.drawMiniMap(hctx, mapa, st.pos, silksCores, me, { x: mc.x, y: mc.y, w: mc.w, h: mc.h, P: S, piso: pisoCor });
    }
    // layout compacto (tela muito baixa, sem minimapa): a linha de placas de antes
    function drawHud(st, order) {
      if (!self.lay.compact) return drawHudLargo(st, order);
      var lay = self.lay, A = lay.artW, y = HUD_Y, h = 14;
      // posição
      var place = order.indexOf(me) + 1;
      var big = self.phase === 'contagem' ? '—' : String(place) + 'º';
      var small = '/' + n;
      var bw = tw(big, 'g11') + tw(small, 'g7') + 9;
      caixaPainel(3, y, bw, h, C.painel, C.ouro);
      text(big, 7, y + Math.floor((h - 11) / 2), C.ouro, 'g11', null, C.sombra);
      text(small, 7 + tw(big, 'g11') + 1, y + h - 10, C.texto, 'g7');
      // estamina: 12 segmentos (ou o que couber)
      var sx = 3 + bw + 5, segs = clamp(Math.floor((A * 0.28 - 8) / 4), 8, 12), barW = segs * 4 - 1;
      var stam = clamp(st.stamina[me], 0, 1);
      caixaPainel(sx, y, barW + 8, h, C.painel);
      var col = stam > 0.5 ? C.ganho : stam > 0.25 ? C.ouro : C.perda;
      var on = Math.round(stam * segs);
      for (var s = 0; s < segs; s++) {
        hctx.fillStyle = s < on ? col : C.sombra;
        hctx.fillRect((sx + 4 + s * 4) * self.S, (y + h - 8) * self.S, 3 * self.S, 5 * self.S);
      }
      // relógio da corrida
      var tTxt = fmtClock(Math.min(self.simT, fTime[me])), kmh = Math.round(st.speed[me] * 3.6) + ' KM/H';
      var tw2 = Math.max(tw('0:00,0', 'g9'), tw(tTxt, 'g9'), tw(kmh, 'g7'), tw('00 KM/H', 'g7')) + 8, tx = A - 3 - tw2;
      caixaPainel(tx, y, tw2, h, C.painel);
      text(tTxt, A - 7, y + 3, C.texto, 'g9', 'right', null, true);
      // sem placa de clima (o selo CURVA/SUBIDA fica ali, e o cabeçalho da tela mostra o clima); o vento (só visual) é o
      // ícone: seta (traço no calmo) e 1–3 barrinhas, à esquerda do lugar reservado ao selo
      var vw = self.wind, livre = sx + barW + 8 + 4;
      var reserva = Math.max(tw('▲SUBIDA', 'g7'), tw('CURVA', 'g7')) + 8 + 4;
      var iw = 14, ix = tx - 4 - reserva - iw;
      if (ix > livre) {
        caixaPainel(ix, y, iw, h, C.painel);
        var seta = vw.intensity === 'calmo' ? '–' : vw.dir > 0 ? '→' : '←';
        text(seta, ix + Math.round((iw - tw(seta, 'g7')) / 2), y + 2, C.texto, 'g7');
        var nivel = ['calmo', 'brisa', 'ventania'].indexOf(vw.intensity) + 1;
        for (var vb = 0; vb < 3; vb++) {
          hctx.fillStyle = vb < nivel ? C.texto : C.sombra;
          hctx.fillRect((ix + 3 + vb * 3) * self.S, (y + h - 4 - vb * 2) * self.S, 2 * self.S, (vb * 2 + 2) * self.S);
        }
        FX._stats.ventoHud = 'icone';
      }
      // tipo do bloco do jogador: SUBIDA ou CURVA (nada na reta), à esquerda do relógio
      var bType = blocks[RS.blockAt(blocks, st.pos[me])].type;
      var lbl = bType === 'subida' ? '▲SUBIDA' : bType === 'curva' ? 'CURVA' : '';   // a Galmuri não tem o ↪
      if (lbl && self.phase !== 'contagem') {
        var lw = tw(lbl, 'g7') + 6, hx = tx - 4 - lw;
        caixaPainel(hx, y + 2, lw, 11, bType === 'curva' ? GD.BLOCK_TYPES.curva.color : C.ouro);
        text(lbl, hx + 3, y + 4, C.tinta, 'g7');
      }
    }

    // câmera centrada no jogador (ajustes 1, 2026-11-23, pedido do Vinicius; era o meio do grupo): perto (12 px de arte
    // por metro) e afastando para caber os rivais a até RaceFx.CAMERA.limite metros dele, à frente ou atrás; quem passa
    // do limite fica pela seta da borda. A escala anda suave (RaceFx.camSuaviza: afasta em ~0,2 s, aproxima em ~0,6 s), e
    // o deslocamento sai da escala (o jogador fica no meio), então nada pula. Os cavalos e o cenário continuam 1:1 na grade
    // de arte (o buffer na escala inteira do guia §2): só os metros por pixel mudam. Só apresentação: nada aqui volta para a
    // simulação. Devolve a câmera (metro da borda esquerda) e grava self.ppmArt.
    function enquadra(st, p, Wa) {
      var alvo = FX.camZoomAlvo(st.pos, me, Wa);
      var agora = self.tReal, dtc = self.camT == null ? 0 : clamp(agora - self.camT, 0, 0.25);
      self.camT = agora;
      self.ppmArt = self.camT0 ? FX.camSuaviza(self.ppmArt, alvo, dtc) : alvo;
      self.camT0 = true;
      var ppmA = self.ppmArt, visM = Wa / ppmA;
      // na largada (todos juntos) a linha fica a 30 % da tela, como antes, mas nunca tão à esquerda que a cauda do jogador
      // saia da tela (lote 96: o cavalo tem ~120 px de arte do focinho à cauda, e a 360 px de largura 30 % da tela são ~108;
      // RaceFx.CAMERA.cauda é o focinho → a cauda, medido do molde); depois o jogador no meio
      return Math.max(-Math.max(0.3 * Wa, FX.CAMERA.cauda + FX.CAMERA.borda) / ppmA, FX.camEsquerda(p, ppmA, Wa));
    }

    // o visor e o "CLIQUE!" do quadro da foto de chegada (pixels do HUD, na fonte pixel dele): quatro cantos brancos
    // com borda escura dentro da pista e o "CLIQUE!" logo abaixo da etiqueta "FOTO DE CHEGADA"
    function desenhaClique(lay, cxC, byC) {
      var y0 = lay.hudH + 18, y1 = lay.artH - 6, x0 = 6, x1 = lay.artW - 6, a = 10;
      if (y1 - y0 < 3 * a) y0 = Math.max(2, y1 - 3 * a);
      [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(function (q) {
        var hx = q[2] > 0 ? q[0] : q[0] - a, vy = q[3] > 0 ? q[1] : q[1] - a;
        box(hx, q[3] > 0 ? q[1] : q[1] - 2, a, 2, C.texto, C.sombra);
        box(q[2] > 0 ? q[0] : q[0] - 2, vy, 2, a, C.texto, C.sombra);
      });
      var tx = 'CLIQUE!', cw = tw(tx, 'g11'), cx = cxC != null ? cxC : Math.round(lay.artW / 2), by = byC != null ? byC : y0 + 2;
      box(cx - Math.round(cw / 2) - 4, by, cw + 8, 16, C.texto, C.sombra);
      text(tx, cx, by + 3, C.tinta, 'g11', 'center');
    }

    // O lugar da etiqueta "FOTO DE CHEGADA" (bw × 11) e, no clique, do "CLIQUE!" (16 de altura, logo abaixo dela), em
    // pixels do HUD (revisão A2, 9.6: no centro do topo ela cobria a placa nos celulares 720p e, no PC, o jóquei e o
    // cavalo do 1º). Candidatos, nesta ordem: à esquerda sob o HUD, no centro (o de antes), à direita sob o HUD e no pé
    // do visor; fica o 1º que não encosta nos 3 primeiros cavalos, na placa CHEGADA, nas etiquetas "Nº" e no "◀VOCÊ".
    // Nenhum livre: o centro. Devolve { x, y, cx } (x, y: canto da etiqueta; cx: o meio do grupo)
    function lugarFoto(bw, clique, vis, order, youTag, cam, ppm, hudDireto, laneTop) {
      var lay = self.lay, S = self.S, cwC = tw('CLIQUE!', 'g11') + 8, gw = clique ? Math.max(bw, cwC) : bw, gh = clique ? 17 + 16 : 11;
      var obst = caixasPista.slice();
      var top3 = order ? order.slice(0, 3) : [];
      vis.forEach(function (v) {
        if (top3.indexOf(v.j) < 0) return;
        obst.push({ x: v.caixa.x / S, y: v.caixa.y / S, w: v.caixa.w / S, h: v.caixa.h / S });
      });
      if (youTag) { var yb = youTagBox(youTag); obst.push({ x: yb.x, y: yb.y, w: yb.w, h: YOU_H }); }
      // a placa CHEGADA (do topo até a cerca, ~64 px em volta do poste): a linha e o topo da pista convertidos para o HUD
      var hud = function (v) { return (hudDireto ? paraHud(v) : v) / S; };
      var fxH = hud((L.cond.distance - cam) * ppm), ltH = hud(laneTop);
      if (fxH > -40 && fxH < lay.artW + 40) obst.push({ x: fxH - 32, y: lay.hudH, w: 64, h: Math.max(0, ltH - lay.hudH) });
      // a margem de lado passa do canto do visor do clique (desenhaClique: x 6 a 16), com ou sem o clique: assim a
      // etiqueta não pula de lugar quando o CLIQUE! aparece
      var y1 = lay.hudH + 3, ms = 18;
      var cands = [
        { cx: ms + gw / 2, y: y1 },
        { cx: lay.artW / 2, y: y1 },
        { cx: lay.artW - ms - gw / 2, y: y1 },
        { cx: lay.artW / 2, y: lay.artH - 8 - gh }
      ];
      function bate(c) {
        var gx = Math.round(c.cx - gw / 2), r = { x: gx - 1, y: c.y - 1, w: gw + 2, h: gh + 2 };
        return obst.some(function (o) { return o && r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h; });
      }
      var esc = cands[1];
      for (var i = 0; i < cands.length; i++) if (!bate(cands[i])) { esc = cands[i]; break; }
      var cx = Math.round(esc.cx);
      return { x: Math.round(cx - bw / 2), y: esc.y, cx: cx };
    }

    // ---- Foto de chegada (decisão do Vinicius em 2026-12-08, versão C híbrida): o quadro da pista SEM o HUD no instante
    // em que o 1º cruza a linha (t = finishTimes do vencedor), redesenhado da simulação num canvas de Wf × Hf pixels da
    // pista, para a aba Foto do resultado. Existe mesmo quando a corrida foi pulada: as posições e a ordem são as da
    // simulação; as pernas são as que a tela mostrava no instante (fotoFases) ou, sem ele, uma fase fixa por raia. A
    // câmera põe a linha a FOTO_CHEGADA.linha da largura, com o pixel de perto (PPM_ARTE); as raias são as da corrida
    // (self.lay) e a foto é uma janela da altura Hf nelas: com o 1º e o 2º inteiros (da cabeça aos cascos) quando cabem,
    // senão o 1º; o resto da altura vai para o cenário de cima. O poste de chegada nunca passa do topo da janela
    // (Sprites.drawTrack), então a placa CHEGADA fica inteira. Com a chegada apertada, uma linha vermelha de 1 px no
    // focinho do 1º. Só desenho: nada da simulação, do resultado nem do save muda, e a imagem não é guardada (a tela de
    // resultado desenha uma vez e guarda o canvas). Devolve { cv, ms, focinhoX, laneTop, yo, caixas: [{ racer, x, y, w, h }] }
    function fotoDe(Wf, Hf) {
      var t0 = window.performance.now();
      var cvF = document.createElement('canvas'); cvF.width = Wf; cvF.height = Hf;
      var c = cvF.getContext('2d'); c.imageSmoothingEnabled = false;
      var st = sample(tWin), info = FX.fotoChegada(sim.finishOrder, fTime, me), ppm = PPM_ARTE;
      var cam = D - FX.FOTO_CHEGADA.linha * Wf / ppm, camPx = cam * ppm, lay = self.lay;
      var laneH = lay.laneArt, maxLift = lay.maxLift, arcoK = lay.arcoK, bottom = 22;
      var camTelaF = { c: cam + Wf / ppm / 2, meia: Wf / ppm / 2 };
      function arcoF(m) {
        if (!curves.length) return 0;
        var passo = SP.passoGrao(arcoK, FX.GRAO);
        return Math.round(-FX.curveOffsetTela(curves, m, camTelaF) * arcoK / passo) * passo || 0;
      }
      var clima = climaMostrado(tWin), regiao = regiaoDaPista(L), red = reduced(), tF = tWin / ts;
      var chao = SP.corDoPiso(L.cond.surface, clima, regiao);
      // 1º passo: cada cavalo nas raias da corrida (y a partir do topo da raia 1 = 0)
      var geo = [];
      for (var j = 0; j < n; j++) {
        var r = L.racers[j], vj = visuais[j];
        var ciclo = fotoFases ? fotoFases.ciclo[j] : (st.speed[j] >= 0.97 * vMaxRaia[j] ? 'esforco' : 'galope');
        var an = SP.anchorsFor(r.horse.element, 1, ciclo, vj.porte), meioX = an.saddle ? an.saddle[0] : 20;
        var hoofM = st.pos[j] - (an.nose[0] - meioX) / ppm;
        var lift = SP.hillLiftAt ? SP.hillLiftAt(hoofM, hills, maxLift, lay.kHud, FX.GRAO) : 0;
        var feet = (j + 1) * laneH - 3 - lift - arcoF(hoofM);
        var cavalo = comVisuais({
          palette: r.horse.palette, element: r.horse.element, frame: fotoFases ? fotoFases.fase[j] : j * 1.7 + tWin * GALOPE_QPS,
          ciclo: ciclo, scale: 1, silks: r.silks, t: tF, idle: false, chao: chao, clima: clima, anima: false
        }, vj);
        cavalo.reduzido = red;
        // o focinho do quadro desenhado (revisão A2, 9.1): a âncora é a mediana do ciclo, e o quadro desvia até 5 px dela;
        // sem somar o desvio, numa chegada de 0,01 s a foto podia mostrar o 2º na frente do 1º
        var dq = SP.narizQuadro ? SP.narizQuadro(r.horse.element, vj.porte, ciclo, cavalo.frame, 1) : 0;
        var x = Math.round((st.pos[j] - cam) * ppm - an.nose[0] - dq), y = feet - (SP.FOOT_Y + 1);
        geo.push({ j: j, x: x, y: y, feet: feet, an: an, dq: dq, cavalo: cavalo, caixa: SP.horseBox(x, y, cavalo) });
      }
      // a janela: o 1º e o 2º inteiros, com 4 px sob os cascos; sem lugar para os dois, o 1º
      function faixa(lista) {
        var a = Infinity, b = -Infinity;
        lista.forEach(function (g) { if (!g) return; a = Math.min(a, g.caixa.y); b = Math.max(b, g.feet + 4); });
        return { a: a, b: b };
      }
      var fx2 = faixa([geo[info.vencedor], info.segundo != null ? geo[info.segundo] : null]);
      if (fx2.b - fx2.a > Hf) fx2 = faixa([geo[info.vencedor]]);
      var yo = Math.round(fx2.b - Hf);   // o pé da janela no pé de quem importa: a sobra vai para o cenário de cima
      if (fx2.a < yo) yo = Math.round(fx2.a);   // (sem lugar nem para o 1º inteiro: a cabeça antes dos cascos)
      var laneTop = -yo;   // o topo da raia 1 na foto
      var natAntes = FX._stats.natureza;   // a foto não entra nos contadores do quadro da corrida
      FX._stats.natureza = JSON.parse(JSON.stringify(natAntes || {}));
      var chegadaDepois = {};
      SP.drawTrack(c, {
        width: Wf, height: Hf, cameraX: cam, pxPerMeter: ppm, camPx: camPx, lanes: n, laneTop: laneTop, laneH: laneH,
        surface: L.cond.surface, finishM: D, hills: hills, curves: curves, distanceMarkersEvery: D <= 1000 ? 100 : 200,
        t: tF, weather: clima, pixel: 1, highlightLane: me, hillMaxLift: maxLift, wind: self.wind, curveScale: arcoK,
        regiao: regiao, vivo: false, hudH: 0, placaFonte: self.placaFonte, hillScale: lay.kHud, grao: FX.GRAO, hudCaixa: null, mundo: FX.GRAO,
        chegadaDepois: chegadaDepois
      });
      SP.drawSombraCerca(c, Wf, laneTop, camPx, FX.GRAO, chao);
      var natO = {
        weather: clima, wind: self.wind, t: tF, W: Wf, H: Hf, P: FX.GRAO, laneTop: laneTop, trackBottom: laneTop + n * laneH,
        reduced: red, seed: L.seed, cam: camPx, camada: 'tras', surface: L.cond.surface, paleta: !!SP.regiaoPronta(regiao),
        lift: hills.length || curves.length ? function (px) { var m = cam + px / ppm; return SP.hillLiftAt(m, hills, maxLift, lay.kHud, FX.GRAO) + arcoF(m); } : null
      };
      FX.drawNature(c, natO);
      var caixas = [], focinhoX = null, narizes = [];
      geo.forEach(function (g) {
        var y = g.y + laneTop, cx = { x: g.caixa.x, y: g.caixa.y + laneTop, w: g.caixa.w, h: g.caixa.h };
        narizes[g.j] = g.x + Math.round(g.an.nose[0] + g.dq);   // a coluna da ponta do focinho desenhado
        if (g.j === info.vencedor) focinhoX = narizes[g.j];
        if (cx.x > Wf || cx.x + cx.w < 0 || cx.y > Hf || cx.y + cx.h < 0) return;
        SP.drawHorse(c, g.x, y, g.cavalo);
        SP.drawContatoRaia(c, cx.x - 4, cx.x + cx.w + 4, g.feet + laneTop, camPx, 1, chao);
        caixas.push({ racer: g.j, x: cx.x, y: cx.y, w: cx.w, h: cx.h, pe: g.feet + laneTop });
      });
      SP.drawTrackFront(c);
      natO.camada = 'frente';
      FX.drawNature(c, natO);
      FX.drawFogFront(c, natO);
      FX._stats.natureza = natAntes;
      // a placa CHEGADA sem poste (a janela subiu: revisão A2, 9.4) vai por cima dos cavalos, no alto, logo à direita da
      // linha de chegada, onde nada passa no instante da foto
      var placaF = null;
      if (chegadaDepois.adiada) {
        // candidatos, nesta ordem: no tamanho de pixel da pista da foto (ad.P, o da placa no poste) à direita e à esquerda
        // da linha, depois na metade do tamanho, à direita e à esquerda; fica o 1º inteiro na foto, a ≥ 4 px da borda do ▼
        // (que vai até 5 px de cada lado da linha) e sem encostar em cavalo nenhum. Nenhum livre: sem placa (o quadriculado e a linha marcam a chegada)
        var ad = chegadaDepois.adiada, F11 = ad.fonte === 'g11', linhaX = focinhoX != null ? focinhoX : ad.x;
        var cands = [];
        [ad.P || 1, Math.max(1, Math.floor((ad.P || 1) / 2))].forEach(function (Pp, i) {
          if (i && Pp === (ad.P || 1)) return;
          var w = (SP.measureText('CHEGADA', 1, F11 ? 'g11' : 'g7') + 2 * (F11 ? 3 : 2)) * Pp, h = SP.alturaPlaca(F11 ? 'g11' : 'g7') * Pp;
          var pe = F11 ? Math.round(9 * 1.6) * Pp : 9 * Pp, topo = 2 * Pp + (F11 ? h - pe : 2 * Pp);
          [linhaX + 10 + w / 2, linhaX - 10 - w / 2].forEach(function (cx) { cands.push({ cx: cx, topo: topo, P: Pp, pe: pe, w: w, h: h }); });
        });
        var livre = function (k) {
          var x = Math.round(k.cx - k.w / 2) - k.P, y = 2 * k.P - k.P, w = k.w + 2 * k.P, h = k.h + 2 * k.P;
          if (x < 0 || x + w > Wf) return false;
          if (x < linhaX + 9 && linhaX - 9 < x + w) return false;
          return !caixas.some(function (b) { return x < b.x + b.w && b.x < x + w && y < b.y + b.h && b.y < y + h; });
        };
        for (var ip = 0; ip < cands.length && !placaF; ip++) {
          var k = cands[ip];
          if (livre(k)) placaF = SP._drawBoard(c, k.cx, k.topo, 'CHEGADA', k.P, '#2e222f', '#ffffff', ad.fonte, k.pe);
        }
      }
      // a linha do focinho do 1º (a que o juiz põe na foto de verdade), só na chegada apertada: das raias até o pé da foto
      // (revisão A2, 9.2: 1 px some no celular de densidade 3 e no chão de terra/grama) 2 px de vermelho com contorno
      // escuro de 1 px de cada lado, nas colunas do focinho (focinhoX − 1 e focinhoX), e um ▼ vermelho com contorno no topo
      if (info.linha && focinhoX != null) {
        var ly = Math.max(0, laneTop - 12);
        c.fillStyle = '#2e222f'; c.fillRect(focinhoX - 2, ly, 4, Hf - ly);
        c.fillStyle = '#e83b3b'; c.fillRect(focinhoX - 1, ly, 2, Hf - ly);
        [10, 10, 8, 6, 4].forEach(function (w, i) { c.fillStyle = '#2e222f'; c.fillRect(focinhoX - w / 2, ly + i, w, 1); });
        [8, 6, 4, 2].forEach(function (w, i) { c.fillStyle = '#e83b3b'; c.fillRect(focinhoX - w / 2, ly + 1 + i, w, 1); });
      }
      return { cv: cvF, ms: window.performance.now() - t0, focinhoX: focinhoX, narizes: narizes, placa: placaF, laneTop: laneTop, yo: yo, caixas: caixas, W: Wf, H: Hf, bottom: bottom };
    }
    if (comFoto) ui.fotoChegada = { L: L, desenha: fotoDe, foto: null };

    function draw(st, order) {
      var S = self.S, W = self.W, H = self.H, lay = self.lay;
      var p = st.pos[me];
      var follow = enquadra(st, p, W / S);
      var ppm = self.ppmArt * S;
      var visM = W / ppm;
      var lineX = (D - follow) / visM;
      self.finishCam = self.phase === 'corrida' && self.simT > tWin - 1.1 && self.simT < tWin + 0.7 && p < D - 2 && (lineX > 0.95 || lineX < 0.08);
      var cam = self.finishCam ? D - 0.62 * visM : follow;
      // o cenário rola pelo que a câmera andou na escala de agora (sem salto quando a escala muda)
      self.camPx = self.camAnt == null ? cam * ppm : self.camPx + (cam - self.camAnt) * ppm;
      self.camAnt = cam;
      // o arco das curvas é preso à tela (RaceFx.curveOffsetTela): o meio da tela e a meia largura, em metros
      self.camTela = { c: cam + visM / 2, meia: visM / 2 };
      var laneH = lay.laneArt * S, laneTop = lay.laneTopArt * S;
      var tr = self.tReal, red = reduced();
      var clima = climaMostrado(self.simT);
      // a virada de clima na paleta anda de degrau em degrau (sol → nublado → chuva), um passo a cada PASSO_CLIMA_S de
      // tempo real, todos pré-assados na largada; a chuva e a névoa (fx.js) e o painel já mudam na revelação
      if (self.climaAlvo !== clima) {
        self.climaCaminho = self.climaAlvo && !red ? caminhoClima(self.climaAlvo, clima) : [clima];
        self.climaAlvo = clima; self.tVirada = tr;
      }
      var climaCor = self.climaCaminho[Math.min(self.climaCaminho.length - 1, Math.max(0, Math.floor((tr - self.tVirada) / PASSO_CLIMA_S)))];
      FX._stats.climaCor = climaCor;
      var chaoPista = SP.corDoPiso(L.cond.surface, climaCor, regiaoDaPista(L));   // a sombra dos cavalos nesse piso e clima (Regra 2)
      FX._stats.climaPista = clima;   // para o ui-test: o clima desenhado na pista neste quadro
      // em reduced nada congela: o cenário (nuvens, torcida, bandeiras, grama) anda a 40 % e a natureza
      // (fx.js) recebe o tempo real com a marca reduced (chuva a 40 %, metade dos pingos, sem relâmpago)
      SP.drawTrack(ctx, {
        width: W, height: H, cameraX: cam, pxPerMeter: ppm, camPx: self.camPx, lanes: n, laneTop: laneTop, laneH: laneH,
        surface: L.cond.surface, finishM: D, hills: hills, curves: curves, distanceMarkersEvery: D <= 1000 ? 100 : 200,
        t: red ? tr * 0.4 : tr, weather: climaCor, pixel: S, highlightLane: me, hillMaxLift: lay.maxLift, wind: self.wind,
        curveScale: lay.arcoK, regiao: regiaoDaPista(L), vivo: !red, hudH: lay.compact ? lay.hudHPista : 0,   // V3: placas de curva fora do HUD (a barra inteira só no compacto)
        // P0 de 2026-12-07: placas no pixel da pista (fonte de 11 px na Grade 2), a subida kH vezes mais alta, a hachura
        // no grão das partículas e o sol fora da caixa do HUD
        placaFonte: self.placaFonte, hillScale: lay.kHud, grao: FX.GRAO, hudCaixa: lay.hudCaixa,
        // decisão B (Vinicius, 2026-12-07): o cenário (camadas, cerca, piso e placas) no grão do mundo, FX.GRAO px da pista
        // por pixel de arte, como os efeitos; o cavalo fica no pixel da pista (S)
        mundo: FX.GRAO
      });
      // (a cerquinha com o varal sai dentro do cenário, com a região pronta; anotada para o ui-test conferir a ordem)
      if (SP.regiaoPronta(regiaoDaPista(L))) FX._stats.camadas.push('varal');
      // a sombra da cerca de trás sobre a raia de cima (Regra 7)
      SP.drawSombraCerca(ctx, W, laneTop, self.camPx, FX.GRAO * S, chaoPista);   // no grão do mundo, como a cerca
      // natureza, camada de trás (calor, respingos, névoa do fundo): antes dos cavalos. lift acompanha o
      // relevo das subidas e o arco das curvas (os respingos e o calor ficam no chão levantado)
      var natO = {
        // P = o grão do mundo (FX.GRAO, 2 px da pista; P0 de 2026-12-07): pingos, respingos, folhas e névoa na escala do
        // cavalo de 96 px (com P = S, na Grade 2 eram de 0,67 px de CSS no celular)
        weather: clima, wind: self.wind, t: tr, W: W, H: H, P: FX.GRAO * S, laneTop: laneTop, trackBottom: laneTop + n * laneH,
        reduced: red, seed: L.seed, cam: self.camPx, camada: 'tras', surface: L.cond.surface,
        paleta: !!SP.regiaoPronta(regiaoDaPista(L)),   // cenário da região: o clima já está na paleta, sem véus translúcidos
        lift: hills.length || curves.length ? function (px) { var m = cam + px / ppm; return (SP.hillLiftAt(m, hills, lay.maxLift, lay.kHud, FX.GRAO) + arcoArt(m)) * S; } : null
      };
      FX.drawNature(ctx, natO);
      var poeira = clima !== 'chuva' && (L.cond.surface === 'terra' || L.cond.surface === 'areia');
      var tagsR = [], tagsL = [], badges = [], youTag = null, vis = [];
      // 1º passo: a geometria de cada cavalo (âncoras, pés, caixa) e as auras de tipo. As auras vão TODAS antes do primeiro
      // cavalo (2026-12-08): nenhuma cobre cavalo nenhum — nem o próprio (patas, cascos e jóquei por cima), nem o de outra
      // raia (onde se sobrepõem, a aura fica atrás). Ao vivo (escolha do Vinicius em 2026-12-08): partículas a partir da forma
      // do quadro do molde (Sprites.auraDoCavalo), na velocidade do chão sob o cavalo e no nível da postura; a cota de
      // partículas de cada uma (FX.cotasAura: ≤ 150 no total) sai depois de saber quantas auras há no quadro
      var geo = [], pedidosAura = [];
      for (var j = 0; j < n; j++) {
        var r = L.racers[j];
        var standing = self.phase === 'contagem' || st.speed[j] < 0.4;
        // âncoras do sprite por código ou do molde (convertidas): o focinho é sempre o mesmo NOSE
        var ciclo = FX.posturaCiclo(self.postura[j]);   // 'galope', 'esforco' ou um quadro da ponte ('ponte-ida'/'ponte-volta')
        var an = SP.anchorsFor(r.horse.element, S, standing ? 'parado' : ciclo, visuais[j].porte);
        // o meio do corpo (a sela): o relevo e o arco da curva são lidos nele
        var meioX = an.saddle ? an.saddle[0] : 20;
        var hoofM = st.pos[j] - (an.nose[0] - meioX) / self.ppmArt;
        var lift = SP.hillLiftAt ? SP.hillLiftAt(hoofM, hills, lay.maxLift, lay.kHud, FX.GRAO) * S : 0;
        // na curva a raia sobe com a cerca (RaceFx.curveOffset no meio do cavalo, como as colunas da pista)
        var arcoJ = arcoArt(hoofM);
        var feetY = laneTop + (j + 1) * laneH - 3 * S - lift - arcoJ * S;
        var y = feetY - (SP.FOOT_Y + 1) * S;
        var x = Math.round(((st.pos[j] - cam) * ppm - an.nose[0] * S) / S) * S;
        var cavalo = comVisuais({
          // fase contínua do galope: o código usa o quadro inteiro; o molde mapeia o ciclo (mesma duração)
          palette: r.horse.palette, element: r.horse.element, frame: self.gallop[j], ciclo: ciclo,
          scale: S, silks: r.silks, t: tr, idle: standing,
          chao: chaoPista,   // sombra opaca na cor do piso no clima (guia de integração, Regra 2)
          clima: climaCor,   // o cavalo na LUT do clima mostrado, como o fundo (Regra 8)
          anima: standing ? 'cena' : false   // parado na largada: vivo, com o cavar com jóquei (animação ambiente, etapa 2)
        }, visuais[j]);
        cavalo.reduzido = red;
        // caixa do que vai ser desenhado (molde ou código): o corte nas bordas e o monitor de câmera usam ela,
        // então a cauda do molde (que passa do x do sprite) não some de uma vez na borda
        var caixaCav = SP.horseBox(x, y, cavalo);
        var auraP = null;
        if (caixaCav.x <= W - 2 * S && caixaCav.x + caixaCav.w >= 2 * S) {
          // aura da skill de tipo enquanto o cavalo está no terço dela; relógio = segundos de apresentação (simT / ts),
          // deslocado por raia (P0 de 2026-12-07: no grão do mundo e no meio entre a garupa e o focinho, FX.auraNoCavalo)
          auraP = self.phase !== 'contagem' && FX.typeZone(tipoTerco[j], st.pos[j]) != null ? FX.auraNoCavalo(an, x, feetY, FX.GRAO * S) : null;
          if (auraP) {
            auraP.viva = red || standing ? null : { forma: SP.auraDoCavalo ? SP.auraDoCavalo(x, y, cavalo) : null, vChao: st.speed[j] * ts * ppm,
              taxa: self.taxaAura ? self.taxaAura[j] : 0, nivel: FX.nivelPostura(self.postura[j]), cam: self.camPx, max: 0, semente: j, usadas: 0 };
            pedidosAura.push({ j: j, p: auraP });
          }
        }
        geo.push({ standing: standing, ciclo: ciclo, an: an, meioX: meioX, hoofM: hoofM, lift: lift, arcoJ: arcoJ, feetY: feetY, y: y, x: x, cavalo: cavalo, caixaCav: caixaCav, aura: null });
      }
      var cotas = FX.cotasAura(pedidosAura.map(function (pa) { return pa.j === me; }));
      pedidosAura.forEach(function (pa, k) {
        var jA = pa.j, aP = pa.p, el = tipoTerco[jA].el;
        if (aP.viva) aP.viva.max = cotas[k];
        if (FX.drawTypeAura(ctx, el, aP.x, aP.y, aP.escala, self.simT / ts + jA * 0.37, red, aP.viva)) {
          FX._stats.tipoAuras.push({ racer: jA, element: el, x: aP.x, y: aP.y, escala: aP.escala });
          geo[jA].aura = aP;
        }
      });
      // 2º passo: cada cavalo e o que é dele, de cima para baixo
      for (j = 0; j < n; j++) {
        var r = L.racers[j], G0 = geo[j];
        var standing = G0.standing, ciclo = G0.ciclo, an = G0.an, meioX = G0.meioX, hoofM = G0.hoofM, lift = G0.lift, arcoJ = G0.arcoJ;
        var feetY = G0.feetY, y = G0.y, x = G0.x, cavalo = G0.cavalo, caixaCav = G0.caixaCav;
        if (j === me) self.playerRect = { x: caixaCav.x, y: caixaCav.y, w: caixaCav.w, h: caixaCav.h, W: W, H: H };
        // fora da tela: a seta (layoutTags) com o meio na altura do corpo do cavalo
        var dmJ = j === me ? null : st.pos[j] - p;   // a distância até o jogador (a seta dele mesmo, na foto de chegada, vai sem)
        if (caixaCav.x > W - 2 * S) { tagsR.push({ j: j, y: Math.round(caixaCav.y + caixaCav.h / 2), dm: dmJ }); continue; }
        if (caixaCav.x + caixaCav.w < 2 * S) { tagsL.push({ j: j, y: Math.round(caixaCav.y + caixaCav.h / 2), dm: dmJ }); continue; }
        if (j === me) {
          // anel dourado no chão sob os cascos do jogador
          // centrado na sela, com a largura proporcional ao corpo (no sprite por código: x + 8 a x + 32, como antes)
          var ry = feetY - 2 * S, hw = Math.max(9, Math.round((an.nose[0] - an.rear[0]) * 0.3)), ax = x + Math.round(meioX + 2) * S;
          ctx.fillStyle = C.ouro;
          ctx.fillRect(ax - hw * S, ry - S, 2 * hw * S, S); ctx.fillRect(ax - hw * S, ry + 2 * S, 2 * hw * S, S);
          ctx.fillRect(ax - (hw + 3) * S, ry, 3 * S, 2 * S); ctx.fillRect(ax + hw * S, ry, 3 * S, 2 * S);
        }
        var inten = standing ? 0 : boostIntensity(j, self.simT);
        if (inten > 0.02) SP.drawTrail(ctx, x + an.rear[0] * S, y + an.rear[1] * S, r.horse.element, tr + j * 0.31, inten, FX.GRAO * S);
        // poeira dos cascos em terra ou areia (fora da chuva), atrás do cavalo: com os moldes, nasce no quadro em que o
        // casco pousa, no ponto do chão do pouso (presa ao chão: guarda o x de arte do chão), em 2 tons do chão (Regra 12)
        var cascos = standing ? null : SP.cascosNaTela(x, y, cavalo), pj2 = poeiras[j];
        if (cascos) {
          if (cascos.quadro !== pj2.q) {
            if (pj2.q >= 0 && poeira) cascos.pousos.forEach(function (px) { pj2.lista.push({ t0: tr, xa: (px + self.camPx) / S }); });
            pj2.q = cascos.quadro;
          }
          pj2.lista = pj2.lista.filter(function (pz) { return tr - pz.t0 < FX.POUSO_S; });
          var pzC = poeiraDoChao(chaoPista), corP = pzC.cor, bordaP = pzC.borda;
          pj2.lista.forEach(function (pz) { FX.drawPoeiraPouso(ctx, pz.xa * S - self.camPx, feetY, FX.GRAO * S, tr - pz.t0, corP, bordaP); });
          if (j === me) FX._stats.cascoJogador = { q: cascos.quadro, xs: cascos.xs, x: x, camPx: self.camPx, S: S, tr: tr, passada: cascos.passada, quadros: cascos.quadros };
        } else if (poeira && !standing) FX.drawHoofDust(ctx, x + an.rear[0] * S, feetY, FX.GRAO * S, tr + j * 0.37, L.cond.surface, red);
        if (lift > 0 && !standing && !reduced()) {
          // poeira levantada na subida
          var dp = Math.floor(tr * 10 + j) % 3, G = FX.GRAO * S;
          ctx.fillStyle = poeiraDoChao(chaoPista).cor;
          var px0 = x + Math.round(an.rear[0]) * S;
          ctx.fillRect(px0 + (4 - dp) * G, feetY - (2 + dp) * G, 2 * G, G);
          ctx.fillRect(px0 + (1 + dp) * G, feetY - 4 * G, G, G);
        }
        // contorno da silhueta (skill / Garra) atrás do cavalo: o de brilho mais forte, na cor do elemento
        var gl = null;
        for (var gi = 0; gi < efeitoItens.length; gi++) {
          if (efeitoItens[gi].racer !== j) continue;
          var g1 = FX.glow(efeitoItens[gi], self.simT, reduced());
          if (g1 && (!gl || g1.alpha > gl.alpha)) gl = g1;
        }
        if (gl) SP.drawHorseSilhouette(ctx, x, y, cavalo, gl.cor, gl.alpha);
        SP.drawHorse(ctx, x, y, cavalo);
        // a camada da frente da aura (os brilhos do pelo molhado da Água): logo depois do próprio cavalo, só no pelo dele
        if (G0.aura && G0.aura.viva) FX.drawTypeAuraFrente(ctx, tipoTerco[j].el, G0.aura.viva, self.simT / ts + j * 0.37, red);
        FX._stats.ordemContato.push('h' + j);
        // contato da raia logo depois do cavalo dela: sulcos e torrões presos ao chão sobre a linha dos cascos, só na faixa
        // do cavalo (segue o relevo e o arco dele), atrás dos cavalos das raias de baixo (Regra 7)
        SP.drawContatoRaia(ctx, caixaCav.x - 4 * S, caixaCav.x + caixaCav.w + 4 * S, feetY, self.camPx, S, chaoPista);
        FX._stats.ordemContato.push('c' + j);
        if (j === me && cascos) FX._stats.cascoCoberto = cascos.xs.some(function (cx) { for (var u = 0; u < 3; u++) if (SP.contatoEm(cx + u * S, self.camPx, S) > 0) return true; return false; });
        FX._stats.caixasCavalos.push({ racer: j, x: Math.round(caixaCav.x / S), y: Math.round(caixaCav.y / S), w: Math.round(caixaCav.w / S), h: Math.round(caixaCav.h / S), arco: arcoJ });
        // vento, "+" e faíscas da skill / Garra no próprio cavalo (fx.js)
        for (var ei = 0; ei < efeitoItens.length; ei++) {
          if (efeitoItens[ei].racer === j) FX.drawSkillAura(ctx, { x: caixaCav.x, y: caixaCav.y, w: caixaCav.w, h: caixaCav.h, S: FX.GRAO * S }, efeitoItens[ei], self.simT, reduced());
        }
        vis.push({ j: j, x: x, y: y, caixa: caixaCav, an: an, sobe: Math.round(lift / S) + arcoJ });
        var finished = fTime[j] <= self.simT;
        // na altura da cabeça (o focinho − 5; no sprite por código, y + 3 como antes) e o "Nº" sobre o meio do corpo
        if (j === me) youTag = { x: x + (an.nose[0] + 3) * S, y: y + Math.round(an.nose[1] - 5) * S, place: finished ? rankOf[j] + 1 : 0 };
        else if (finished) badges.push({ x: x + Math.round(meioX + 4) * S, y: Math.min(y, caixaCav.y) - 2 * S, j: j, place: rankOf[j] + 1 });
      }
      // primeiro plano da região (capim, paralaxe 1,25) por cima dos cavalos, abaixo das etiquetas
      SP.drawTrackFront(ctx);
      // natureza, camada da frente (véu, pingos, relâmpago, sol, sombras, folhas) e a névoa da frente: antes das etiquetas
      // (V4: pingos e névoa não passam por cima do "◀VOCÊ", dos "Nº" e das setas)
      natO.camada = 'frente';
      FX.drawNature(ctx, natO);
      FX.drawFogFront(ctx, natO);
      FX._stats.camadas.push('natureza-frente');
      // segunda passada: etiquetas por cima de todos os cavalos
      // Grade 2: daqui para baixo tudo é HUD e texto da pista, em pixels de arte do HUD (hctx; box, text e as funções do
      // fx.js recebem hctx). O que veio da pista (cavalos visíveis, "◀VOCÊ", "Nº", setas) é convertido uma vez aqui
      if (hudDireto) {
        // a pista pronta vai para a tela agora (ampliada sTela vezes), e o resto do quadro é pintado por cima dela
        vctx.setTransform(1, 0, 0, 1, 0, 0);
        vctx.drawImage(buf, 0, 0, cv.width, cv.height);
        vctx.setTransform(self.sHud, 0, 0, self.sHud, 0, 0);
        vis = vis.map(visHud);
        // "◀VOCÊ": 3 à frente do focinho e o meio da etiqueta (y − 2 + 5,5) na mesma altura dele, em pixels do HUD
        if (youTag) { youTag.x = paraHud(youTag.x - 3) + 3; youTag.y = Math.round((youTag.y + 3.5) / self.kHud - 3.5); }
        badges.forEach(function (b) { b.x = paraHud(b.x); b.y = paraHud(b.y); });
        tagsR.forEach(function (tg) { tg.y = paraHud(tg.y); }); tagsL.forEach(function (tg) { tg.y = paraHud(tg.y); });
      }
      caixasPista = [];
      FX._stats.camadas.push('etiquetas');
      badges.forEach(function (b) {
        var t = b.place + 'º', w = tw(t) + 3;   // Galmuri7: 7 da maiúscula, 1 de folga em cima (o º sobe 1) e embaixo
        var bx = Math.round(b.x / S) - Math.round(w / 2), by = Math.round(b.y / S) - 9;
        caixasPista.push({ x: bx - 1, y: by - 1, w: w + 2, h: 11 });
        box(bx, by, w, 9, L.racers[b.j].silks, C.sombra);
        text(t, bx + 2, by + 1, digitColor(L.racers[b.j].silks));
      });
      if (youTag) {
        var yb = youTagBox(youTag);
        box(yb.x, yb.y, yb.w, YOU_H, C.painel, C.ouro);
        text(yb.txt, yb.x + 2, yb.y + 3, C.ouro);   // 2 de acento (o Ê) e 1 de folga acima da maiúscula
      }
      // Dado ativo e a caixa da faixa dele, uma vez por quadro: a faixa, as plaquinhas, as etiquetas e os balões usam
      // a mesma. Com a etiqueta "FOTO DE CHEGADA" na tela, a faixa do Dado não é desenhada
      var dItem = self.phase === 'contagem' ? null : dadoAtivo(self.simT), dCaixa = null;
      var foto = self.finishCam || (self.phase !== 'contagem' && Math.abs(self.simT - tWin) < 0.6);
      // a faixa do lugar fica LUGAR_S s depois de o jogador cruzar a linha; a caixa dela é decidida uma vez (Ruling 14).
      // Um Dado que começa com ela na tela evita a caixa dela; ela, a do Dado que já estava na tela
      var lugarNaTela = !!self.lugar && self.tReal < self.lugar.ate;
      var lCaixa = lugarNaTela && lugarFaixa.decidida ? lugarFaixa.caixa : null;
      // a faixa do Dado evita a do lugar e (V3) a etiqueta "◀VOCÊ" (em 844×390 ela cobria a etiqueta)
      var voceObst = null;
      if (youTag) { var ybv = youTagBox(youTag); voceObst = { x: ybv.x - 1, y: ybv.y - 1, w: ybv.w + 2, h: YOU_H + 2 }; }
      if (dItem) { decideLugarDado(dItem, vis, lCaixa ? [lCaixa] : null, [voceObst]); dCaixa = FX.bannerLayout(dItem, L.racers, lay, me, lugarDado.embaixo); }
      if (lugarNaTela) { if (!lugarFaixa.decidida) decideLugarFaixa(vis, youTag, dCaixa); lCaixa = lugarFaixa.caixa; }
      // com uma faixa grande em cima (a do Dado ou a do lugar), as etiquetas de quem está fora da tela ficam abaixo dela
      var tagsTopo = null;
      if (dCaixa && !foto && !lugarDado.embaixo) tagsTopo = dCaixa.y + dCaixa.h + 2;
      if (lCaixa && !lugarFaixa.embaixo) tagsTopo = Math.max(tagsTopo || 0, lCaixa.y + lCaixa.h + 2);
      var tagsObst = [dCaixa && lugarDado.embaixo ? dCaixa : null, lCaixa && lugarFaixa.embaixo ? lCaixa : null];
      layoutTags(tagsR, true, tagsTopo, tagsObst); layoutTags(tagsL, false, tagsTopo, tagsObst);
      // o clarão cobre o canvas inteiro, por cima da pista e das etiquetas (em pixels do HUD, até passar das bordas)
      if (self.flash > 0) {
        hctx.fillStyle = 'rgba(255,255,255,' + (0.55 * self.flash / 0.3).toFixed(3) + ')';
        if (hudDireto) hctx.fillRect(0, 0, Math.ceil(cv.width / self.sHud), Math.ceil(cv.height / self.sHud)); else hctx.fillRect(0, 0, W, H);
      }
      self.voceRect = null;
      if (dItem) drawDadosNaPista(dItem, vis, youTag, dCaixa);
      drawHud(st, order);
      if (foto) {
        var bt = 'FOTO DE CHEGADA', bw = tw(bt) + 5, clq = self.fotoAgora && !reduced();
        var lf = lugarFoto(bw, clq, vis, order, youTag, cam, ppm, hudDireto, laneTop);
        caixasPista.push({ x: lf.x - 1, y: lf.y - 1, w: bw + 2, h: 13 });
        box(lf.x, lf.y, bw, 11, C.sombra, C.ouro);
        text(bt, lf.x + 3, lf.y + 2, C.ouro);
        if (clq) desenhaClique(lay, lf.cx, lf.y + 17);
      } else if (dItem) {
        FX.drawDiceBanner(hctx, dItem, L.racers, lay, S, self.simT, reduced(), me, lugarDado.embaixo, dCaixa);
      }
      if (lCaixa) FX.drawPlaceBanner(hctx, lCaixa, self.lugar.cor, S);
      if (self.phase !== 'contagem') drawSkillsNaPista(vis, youTag, dItem, dCaixa, foto, lCaixa);
      if (self.phase === 'contagem') {
        var c = Math.ceil(self.count / (reduced() ? 0.4 : 0.8));
        var label = c >= 3 ? '3' : c === 2 ? '2' : c === 1 ? '1' : 'JÁ!';
        // Galmuri14 (maiúscula de 14, guia §6: título maior numa fonte maior, nunca ampliada); 4 de acento (o Á) em cima
        var cw = tw(label, 'g14');
        var cy = paraHud(lay.laneTopArt + Math.round((n * lay.laneArt) / 2)) - 7;   // no meio da pista (em pixels do HUD)
        var cx = Math.round(lay.artW / 2);
        box(cx - Math.round(cw / 2) - 5, cy - 7, cw + 11, 7 + 14 + 6, C.painel, C.ouro);
        text(label, cx, cy, C.ouro, 'g14', 'center', C.sombra);
      }
      if (hudDireto) vctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    // Faixa grande no centro com o nome da skill do jogador (1,5·escala cada; duas ao mesmo tempo entram em
    // sequência) e balões de skill / Garra / cansou presos à raia de cada cavalo: à frente do focinho (do
    // "◀VOCÊ", no jogador), na altura do jóquei e dentro da faixa vertical da própria raia. O balão mais novo
    // tem texto; até 2 mais antigos viram chip + ícone, crescendo para a frente.
    var faixasJogador = [];
    (function () {
      var fim = -1e9;
      balaoItens.forEach(function (it) {
        if (it.kind !== 'skill' || it.racer !== me || !it.nome) return;
        var a0 = Math.max(it.t0, fim);
        fim = a0 + FX.BALAO.dur * it.escala;
        faixasJogador.push({ item: it, a: a0, b: fim });
      });
    })();
    var baloesPrev = {}, baloesAgora = {};   // desvio de cada balão (V3, histerese): o do quadro anterior e o deste
    function drawSkillsNaPista(vis, youTag, dItem, dCaixa, topoOcupado, lCaixa) {
      var S = self.S, lay = self.lay, t = self.simT, k;
      var faixa = null, fx0 = null;
      for (k = 0; k < faixasJogador.length; k++) if (t >= faixasJogador[k].a && t < faixasJogador[k].b) fx0 = faixasJogador[k];
      if (fx0) {
        var rmF = fx0.item.typeSkill ? '' : FX.rankRomano(fx0.item.rank);   // "SPRINT III!"; no rank V a faixa fica dourada
        var ft = fx0.item.nome.toUpperCase() + (rmF ? ' ' + rmF : '') + '!', skId = FX.iconNameOf(fx0.item);
        var bl = FX.skillBannerLayout(ft, lay.artW, S, !!FX.iconImage(skId), tw), fs = bl.fs, fw = bl.w, fh = bl.h;
        var fxx = bl.x, fyy = lay.hudH + (lay.compact ? 3 : 12) + (topoOcupado ? 17 : 0);
        // com o Dado na pista, logo abaixo da faixa dele
        if (dItem && !lugarDado.embaixo) fyy = Math.max(fyy, dCaixa.y + dCaixa.h + 2);
        // com a faixa do lugar em cima, logo abaixo dela
        if (lCaixa && !lugarFaixa.embaixo) fyy = Math.max(fyy, lCaixa.y + lCaixa.h + 2);
        var esc0 = (t - fx0.a) / fx0.item.escala, af = esc0 > FX.BALAO.dur - 0.3 ? Math.max(0, (FX.BALAO.dur - esc0) / 0.3) : 1;
        var cor = FX.rankMax(fx0.item) ? C.ouro : ({ fogo: C.fogo, agua: C.agua, grama: C.ganho })[fx0.item.element] || C.ouro;
        hctx.globalAlpha = af;
        box(fxx, fyy, fw, fh, C.painel, cor);
        if (bl.icone) FX.drawIconPng(hctx, skId, bl.iconX * S, (fyy + bl.iconDy) * S, 8, S);   // 1:1 (nada ampliado)
        text(ft, bl.textX, fyy + bl.textDy, C.texto, fs, 'center', C.sombra);
        hctx.globalAlpha = 1;
        faixa = { x: fxx - 1, y: fyy - 1, w: fw + 2, h: fh + 2 };
        FX._stats.faixaSkill = ft;
      }
      // balões ativos por cavalo visível: no máximo os 3 mais novos
      var porCavalo = {};
      for (k = 0; k < balaoItens.length; k++) {
        var it = balaoItens[k];
        if (t >= it.t0 && t < it.t0 + FX.BALAO.dur * it.escala) (porCavalo[it.racer] = porCavalo[it.racer] || []).push(it);
      }
      baloesPrev = baloesAgora; baloesAgora = {};
      var obst = [];
      if (faixa) obst.push(faixa);
      if (lCaixa) obst.push(lCaixa);
      if (dItem) obst.push(dCaixa);
      // as outras caixas da pista neste quadro (V3: a lista do próprio desenho, não a instrumentação _stats): as
      // plaquinhas do Dado (com o halo do vencedor), a "FOTO DE CHEGADA" e as etiquetas "Nº" de quem já chegou
      caixasPista.forEach(function (p) { obst.push(p); });
      function bate(a, o) { return a.x < o.x + o.w + 1 && o.x < a.x + a.w + 1 && a.y < o.y + o.h + 1 && o.y < a.y + a.h + 1; }
      if (youTag && !self.voceRect) { var yb2 = youTagBox(youTag); self.voceRect = { x: yb2.x - 1, y: yb2.y - 1, w: yb2.w + 2, h: YOU_H + 2 }; }
      if (self.voceRect) obst.push(self.voceRect);
      vis.forEach(function (v) {
        var lista = porCavalo[v.j];
        if (!lista) return;
        lista = lista.slice(-3);
        // o nome da skill no balão mais novo: inteiro numa linha, ou em duas quando a raia comporta (self.linhasBalao)
        var novo = lista[lista.length - 1];
        var linhas = novo.kind === 'skill' ? FX.linhasBalao(novo, FX.BALAO.textoMax, self.linhasBalao) : null;   // com o rank em romano (II a V)
        var h0 = FX.balloonSize(novo, 0, linhas).h;
        var rh = raiaHud(v.j, v.sobe), y0 = rh[0], y1 = rh[1];   // a faixa da raia em pixels do HUD
        // na altura do jóquei (como o "◀VOCÊ"), mas sempre dentro da faixa da raia (o de duas linhas, que só existe em
        // raia de BALAO.h2 + 3 ou mais, pode subir até 2 px abaixo do topo dela)
        // (com a pista mais fina, o MEIO do balão fica na altura do cavalo em que ficava: v.pista é o cavalo na pista)
        var byCav = v.pista ? Math.round((v.pista.y + 1 + h0 / 2) / self.kHud - h0 / 2) : Math.round(v.y / S) + 1;
        var by = Math.max(y0 + (h0 > 11 ? 2 : 3), Math.min(y1 - h0 - 1, byCav));
        var bx;
        if (v.j === me && youTag) { var yb = youTagBox(youTag); bx = yb.x + yb.w + 4; }
        else bx = Math.round((v.x + (v.an.nose[0] + 3) * S) / S) + 4;
        var ant = null;
        for (var q = 0; q < lista.length; q++) {
          var item = lista[lista.length - 1 - q], sz = FX.balloonSize(item, q, q ? null : linhas);
          var r = { x: bx, y: by, w: sz.w, h: sz.h };
          // desvia para a frente do que estiver no caminho: faixas do topo, plaquinhas do Dado e a caixa dos
          // outros cavalos (a de um cavalo da raia de baixo invade a de cima em até ~17 px)
          var cavalos = vis.filter(function (o2) { return o2.j !== v.j; }).map(function (o2) {
            return { x: Math.round(o2.caixa.x / S), y: Math.round(o2.caixa.y / S), w: Math.round(o2.caixa.w / S), h: Math.round(o2.caixa.h / S) };
          });
          // V3 (histerese): o desvio do quadro anterior vale enquanto ali está livre, na tela e depois do balão anterior do
          // mesmo cavalo; senão o balão pulava para a frente e para trás quando um obstáculo encostava e desencostava
          // a chave inclui a posição na pilha (q): o desvio é medido a partir do focinho (q = 0) ou do fim do balão mais novo
          // (q > 0), e o mesmo balão muda de base quando nasce outro. Só vale enquanto o lugar desejado continua tomado
          var chaveB = item.racer + ':' + item.t0 + ':' + item.kind + ':' + q, desvio = baloesPrev[chaveB], minX = ant ? ant.x + ant.w + 2 : 0;
          var todosB = obst.concat(cavalos);
          if (desvio != null && todosB.some(function (ob) { return bate(r, ob); })) {
            var tentaP = { x: bx + desvio, y: by, w: sz.w, h: sz.h };
            if (desvio > 0 && tentaP.x >= minX && tentaP.x + tentaP.w <= lay.artW && !todosB.some(function (ob) { return bate(tentaP, ob); })) {
              baloesAgora[chaveB] = desvio;
              if (FX.drawBalloon(hctx, tentaP.x * S, tentaP.y * S, S, item, t, q, q ? null : linhas)) {
                FX._stats.caixasBaloes.push({ racer: item.racer, kind: item.kind, tipo: !!item.typeSkill, texto: q ? '' : linhas ? linhas.join(' ') : (item.nomeCurto || ''), rank: item.rank || 0, dourado: FX.rankMax(item), pilha: q, x: tentaP.x, y: tentaP.y, w: tentaP.w, h: tentaP.h, y0: y0, y1: y1 });
              }
              bx = tentaP.x + tentaP.w + 2; ant = tentaP;
              continue;
            }
          }
          for (var passo = 0; passo < 3; passo++) {
            var movido = false;
            obst.concat(cavalos).forEach(function (ob) { if (bate(r, ob)) { r.x = ob.x + ob.w + 2; movido = true; } });
            if (!movido) break;
          }
          r.x = Math.max(0, Math.min(lay.artW - r.w, r.x));
          // preso à borda da direita (o cavalo da raia de baixo encostado nela), o balão pode voltar para cima do que
          // ele desviou: então vai para logo atrás do primeiro obstáculo que ainda bate, se ali estiver livre
          var todos = obst.concat(cavalos), ruim = null;
          for (var oi = 0; oi < todos.length && !ruim; oi++) if (bate(r, todos[oi])) ruim = todos[oi];
          if (ruim) {
            var tras = { x: ruim.x - r.w - 2, y: r.y, w: r.w, h: r.h };
            if (tras.x >= 0 && !todos.some(function (ob) { return bate(tras, ob); })) r.x = tras.x;
            else {
              // com a câmera afastada (o pelotão junto em pouca tela) a frente e o atrás podem estar tomados: o lugar livre
              // da faixa da raia mais perto de onde o balão queria ficar
              // (V3: nunca antes do balão mais novo do mesmo cavalo, para a pilha não perder a ordem)
              var melhor = null;
              for (var cxb = minX; cxb <= lay.artW - r.w; cxb += 2) {
                var tenta = { x: cxb, y: r.y, w: r.w, h: r.h };
                if (todos.some(function (ob) { return bate(tenta, ob); })) continue;
                if (melhor == null || Math.abs(cxb - bx) < Math.abs(melhor - bx)) melhor = cxb;
              }
              if (melhor != null) r.x = melhor;
            }
          }
          // preso à borda, um balão mais velho pode voltar para cima do anterior do mesmo cavalo (e cobrir o fim do nome
          // no de texto): então ele e os mais velhos ficam de fora
          if (ant && (bate(r, ant) || r.x < ant.x)) break;
          // sem lugar livre na faixa da raia (o pelotão junto, numa tela estreita), o balão nunca fica por cima do "◀VOCÊ" nem
          // das faixas e plaquinhas (obst): vai para o lugar livre delas mais perto, mesmo cruzando a caixa de outro cavalo; sem
          // nenhum, ele e os mais velhos ficam de fora neste quadro (decisão B + R3, 2026-12-07: com o cenário no grão 2 o arco e
          // a subida andam em degraus de 2 px e o pelotão muda de lugar em 1 px, o que já bastava para cair aqui)
          if (self.voceRect && bate(r, self.voceRect)) {
            var livreO = null;
            for (var cxo = minX; cxo <= lay.artW - r.w; cxo += 2) {
              var tentaO = { x: cxo, y: r.y, w: r.w, h: r.h };
              if (obst.some(function (ob) { return bate(tentaO, ob); })) continue;
              if (livreO == null || Math.abs(cxo - bx) < Math.abs(livreO - bx)) livreO = cxo;
            }
            if (livreO == null) break;
            r.x = livreO; r.aperto = true;
          }
          if (r.x !== bx) baloesAgora[chaveB] = r.x - bx;
          if (FX.drawBalloon(hctx, r.x * S, r.y * S, S, item, t, q, q ? null : linhas)) {
            FX._stats.caixasBaloes.push({ racer: item.racer, kind: item.kind, tipo: !!item.typeSkill, texto: q ? '' : linhas ? linhas.join(' ') : (item.nomeCurto || ''), rank: item.rank || 0, dourado: FX.rankMax(item), pilha: q, x: r.x, y: r.y, w: r.w, h: r.h, y0: y0, y1: y1, aperto: !!r.aperto });
          }
          bx = r.x + r.w + 2; ant = r;
        }
      });
    }

    // faixa do lugar na chegada (spec 3c §7): texto e cor por lugar; fica LUGAR_S segundos de tempo real
    var LUGAR_S = 2.5;
    function faixaDoLugar(k) {
      if (k === 1) return { texto: 'VITÓRIA!', cor: C.ouro };
      return { texto: k + 'º LUGAR', cor: k === 2 ? C.prata : k === 3 ? C.bronze : C.texto };
    }

    // etiqueta "◀VOCÊ" (pixels de arte; caixa de 9 de altura, borda por fora): texto e posição
    var YOU_H = 11;   // a etiqueta "◀VOCÊ" (com o acento), em Galmuri7
    function youTagBox(yt) {
      var s = '◀VOCÊ' + (yt.place ? ' ' + yt.place + 'º' : ''), w = tw(s) + 3;
      return { txt: s, x: Math.min(Math.round(yt.x / self.S), self.lay.artW - w - 2), y: Math.round(yt.y / self.S) - 2, w: w };
    }

    // Lugar de uma faixa grande na pista (Rulings 11 e 14): em cima por padrão; se ali ela cobriria a caixa do cavalo do
    // jogador (ou um dos obstáculos obst, como outra faixa já na tela), no pé da pista. caixaDe(embaixo) dá a caixa da
    // faixa em cada posição. A caixa do cavalo vale para a janela [t0, t1] da simulação inteira: o sobe-e-desce dele
    // (subida e arco da curva, as mesmas contas do desenho) é medido nos quadros da simulação, com 1 px de folga (a câmera
    // segue o jogador, então o x não muda). Se as duas posições cobrirem algo, fica a que cobre menos (empate: em cima).
    // Devolve { embaixo, cavalo, sobe }, com cavalo e sobe null quando o jogador não está na tela (aí, em cima).
    // segue (opcional, V3): caixas presas ao cavalo do jogador (o "◀VOCÊ"), que sobem e descem com ele na janela, como a
    // caixa dele
    function decideLugar(vis, t0, t1, caixaDe, obst, segue) {
      var lay = self.lay, S = self.S, v = null, k;
      for (k = 0; k < vis.length; k++) if (vis[k].j === me) v = vis[k];
      if (!v) return { embaixo: false, cavalo: null, sobe: null };
      // (o sobe-e-desce é da pista: medido em pixels dela, com as âncoras dela, e convertido para os do HUD, para cima)
      var vp = v.pista || v, sobeMin = vp.sobe, sobeMax = vp.sobe;
      for (var t = t0; t <= t1 + 1e-9; t += dt) {
        var hoof = sample(t).pos[me] - (vp.an.nose[0] - 20) / self.ppmArt;
        var sobe = Math.round(SP.hillLiftAt ? SP.hillLiftAt(hoof, hills, lay.maxLift, lay.kHud, FX.GRAO) : 0) + arcoArt(hoof);
        sobeMin = Math.min(sobeMin, sobe); sobeMax = Math.max(sobeMax, sobe);
      }
      var acima = paraHudCima(sobeMax - vp.sobe), curso = paraHudCima(sobeMax - sobeMin);
      // subir sobeMax − v.sobe leva o topo para cima; descer até sobeMin leva a base para baixo
      var c = { x: v.caixa.x / S, y: v.caixa.y / S - acima - 1, w: v.caixa.w / S, h: v.caixa.h / S + curso + 2 };
      function area(b, o) {
        var w = Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x), h = Math.min(b.y + b.h, o.y + o.h) - Math.max(b.y, o.y);
        return w > 0 && h > 0 ? w * h : 0;
      }
      var presas = (segue || []).filter(Boolean).map(function (o) { return { x: o.x, y: o.y - acima, w: o.w, h: o.h + curso }; });
      function cobre(b) {
        var a = area(b, c);
        for (var q = 0; obst && q < obst.length; q++) if (obst[q]) a += area(b, obst[q]);
        for (q = 0; q < presas.length; q++) a += area(b, presas[q]);
        return a;
      }
      var cima = cobre(caixaDe(false));
      return { embaixo: cima > 0 && cobre(caixaDe(true)) < cima, cavalo: c, sobe: [sobeMin, sobeMax] };
    }
    // a faixa do Dado (Ruling 11): uma decisão por Dado, no 1º quadro em que ele fica ativo, na janela dele; não muda de
    // lugar até ele acabar (um layout novo esquece a decisão e o quadro seguinte decide de novo). obst = a faixa do lugar,
    // se estiver na tela
    function decideLugarDado(item, vis, obst, segue) {
      if (lugarDado.item === item) return;
      var d = decideLugar(vis, item.t0, item.t1, function (emb) { return FX.bannerLayout(item, L.racers, self.lay, me, emb); }, obst, segue);
      lugarDado.item = item; lugarDado.embaixo = d.embaixo;
      if (d.cavalo) self.lugarDado = { t0: item.t0, embaixo: d.embaixo, cavalo: d.cavalo, sobe: d.sobe };   // para o teste e o relatório
    }
    // a faixa do lugar (Ruling 14): em cima, logo abaixo da etiqueta "FOTO DE CHEGADA" (que vai de hudH + 2 a hudH + 12),
    // ou no pé da pista; decidida no quadro em que o jogador cruza a linha, na janela dos 2,5 s reais até em x2, e parada
    // até sumir. Com a faixa do Dado na tela (dCaixa), fica do lado de fora dela: abaixo, se ela está em cima; acima, se no
    // pé. O "◀VOCÊ Nº" do jogador entra como obstáculo
    function decideLugarFaixa(vis, youTag, dCaixa) {
      var lay = self.lay, topo = lay.hudH + 15, base = lay.artH - 2, dEmCima = !!dCaixa && !lugarDado.embaixo;
      if (dCaixa && dEmCima) topo = Math.max(topo, dCaixa.y + dCaixa.h + 2);
      if (dCaixa && !dEmCima) base = Math.min(base, dCaixa.y - 2);
      function caixaDe(emb) { return FX.lugarLayout(self.lugar.texto, lay, topo, emb, base); }
      var obst = [dCaixa];
      if (youTag) { var yb = youTagBox(youTag); obst.push({ x: yb.x - 1, y: yb.y - 1, w: yb.w + 2, h: YOU_H + 2 }); }
      var d = decideLugar(vis, self.simT, self.simT + LUGAR_S * ts * 2, caixaDe, obst);
      lugarFaixa.decidida = true; lugarFaixa.embaixo = d.embaixo; lugarFaixa.caixa = caixaDe(d.embaixo);
      self.lugarFaixa = { embaixo: d.embaixo, caixa: lugarFaixa.caixa, cavalo: d.cavalo };   // para o teste e o relatório
    }

    // Dado da Sorte sobre cada cavalo visível (fx.js): plaquinha centrada no jóquei, logo acima da caixa do desenho
    // (molde ou código), arranjada sem sobreposição entre a faixa do Dado e o pé da pista (com a faixa no pé, entre o
    // painel e a faixa) e desviando da etiqueta "◀VOCÊ" (obstáculo fixo). faixa = a caixa da faixa no quadro
    // (bannerLayout). Depois da revelação, a do vencedor é o dobro (DADO_MAIOR): o destaque dourado pulsa só sem
    // movimento reduzido (FX.diceState fixa o brilho e o drawDice omite as faíscas)
    var DADO_MAIOR = 2;
    function drawDadosNaPista(item, vis, youTag, faixa) {
      var S = self.S, lay = self.lay, red = reduced(), maior = FX.diceRevealed(item, self.simT, red) ? DADO_MAIOR : 1;
      var topo = lugarDado.embaixo ? lay.hudH + 2 : faixa.y + faixa.h + 2, base = lugarDado.embaixo ? faixa.y - 2 : lay.artH;
      var fixos = [];
      if (youTag) { var yb = youTagBox(youTag); fixos.push({ x: yb.x - 1, y: yb.y - 1 - topo, w: yb.w + 2, h: YOU_H + 2 }); }
      self.voceRect = fixos.length ? { x: fixos[0].x, y: fixos[0].y + topo, w: fixos[0].w, h: fixos[0].h } : null;
      // a caixa que entra no arranjo é a que a plaquinha ocupa de verdade (V3: a do vencedor dourado inclui o halo e as
      // faíscas, FX.badgeBounds); a placa é desenhada dentro dela
      var rects = vis.map(function (v) {
        var sz = FX.badgeSize(item.rolls[v.j]), k = v.j === item.winner ? maior : 1;
        var bb = FX.badgeBounds(item.rolls[v.j], v.j === item.winner && maior > 1, red);
        var cx = v.an.saddle ? Math.round(v.x / S + v.an.saddle[0]) : Math.round((v.caixa.x + v.caixa.w / 2) / S);
        var px = cx - Math.floor(sz.w * k / 2), py = Math.floor(v.caixa.y / S) - 1 - sz.h * k - topo;
        return { j: v.j, x: px + bb.dx * k, y: py + bb.dy * k, w: bb.w * k, h: bb.h * k, dx: bb.dx * k, dy: bb.dy * k, pw: sz.w * k, ph: sz.h * k };
      });
      // memória do quadro anterior (V3, histerese): vale durante o mesmo Dado
      if (!placasPrev || placasPrev.item !== item) placasPrev = { item: item, pos: {} };
      var arr = FX.layoutBadges(rects, lay.artW, base - topo, fixos, placasPrev.pos);
      placasPrev.pos = {};
      arr.forEach(function (r, i) { placasPrev.pos[r.j] = r.y - Math.max(0, Math.min(base - topo - r.h, rects[i].y)); });   // o desvio (dy)
      arr.sort(function (a, b) { return (a.j === item.winner) - (b.j === item.winner); });   // vencedor por cima
      arr.forEach(function (r) {
        var est = FX.diceState(item, self.simT, red, r.j), win = r.j === item.winner;
        var x0 = r.x - r.dx, y0 = r.y - r.dy + topo;
        var num = FX.drawDice(hctx, x0 * S, y0 * S, S * (win ? maior : 1), item.rolls[r.j], est, win, self.simT, L.racers[r.j].silks);
        caixasPista.push({ x: r.x, y: r.y + topo, w: r.w, h: r.h });
        FX._stats.placas.push({ racer: r.j, numero: num, vencedor: win, fase: est.fase, x: x0, y: y0, w: r.pw, h: r.ph, caixa: { x: r.x, y: r.y + topo, w: r.w, h: r.h } });
      });
    }
    var placasPrev = null;
    // caixas desenhadas na pista neste quadro (etiquetas "Nº", plaquinhas do Dado, "FOTO DE CHEGADA"): os balões desviam delas
    var caixasPista = [];

    // quem está fora da tela vira uma seta de 5 × 9 na borda, na altura da raia, na cor da seda (guia §8), com a distância
    // até o jogador ao lado, do lado de dentro ("+12 m" à frente, "–8 m" atrás, Galmuri7; refino de 2026-11-23, escolha do
    // Vinicius: a placa de metros tinha saído na etapa 2.4). topo (opcional) = a primeira linha livre abaixo de uma faixa
    // no alto da pista; obst = caixas que a seta e a distância não cobrem (uma faixa no pé da pista): sobem para cima da
    // caixa. Anota as caixas (seta + distância) em _stats.caixasEtiquetas
    var SETA_W = 5, SETA_H = 9;
    function layoutTags(tags, right, topo, obst) {
      if (!tags.length) return;
      var lay = self.lay, minY = Math.max(lay.hudH + 2, topo || 0);
      tags.forEach(function (t) {
        var y = clamp(Math.round(t.y / self.S), minY, lay.artH - SETA_H - 1);
        var ax = right ? lay.artW - SETA_W - 1 : 1, i, cx;
        var dm = t.dm == null ? null : Math.round(t.dm);
        var dTxt = dm == null ? '' : (dm > 0 ? '+' : dm < 0 ? '\u2013' : '') + Math.abs(dm) + ' m';
        var dw = dTxt ? tw(dTxt, 'g7') + 4 : 0, dx = right ? ax - 1 - dw : ax + SETA_W + 1;
        var bx = right ? dx : ax, bw = SETA_W + (dw ? dw + 1 : 0);
        (obst || []).forEach(function (b) {
          if (b && bx < b.x + b.w && bx + bw > b.x && y < b.y + b.h && y + SETA_H > b.y) y = b.y - SETA_H - 1;
        });
        // contorno escuro e o miolo na cor da seda; a ponta para o lado de fora da tela
        for (i = 0; i < 5; i++) { cx = right ? ax + i : ax + 4 - i; box(cx, y + i, 1, SETA_H - 2 * i, C.tinta); }
        for (i = 0; i < 4; i++) { cx = right ? ax + i : ax + 4 - i; box(cx, y + 1 + i, 1, SETA_H - 2 - 2 * i, L.racers[t.j].silks); }
        // a distância numa plaquinha escura da altura da seta, encostada nela
        if (dw) { box(dx, y, dw, SETA_H, C.painel, C.sombra); text(dTxt, dx + 2, y + 1, C.texto, 'g7'); }
        FX._stats.caixasEtiquetas.push({ racer: t.j, x: bx, y: y, w: bw, h: SETA_H, metros: dTxt });
      });
    }

    /*@dev:inicio*/
    // ---- corrida solo de avaliação do galope (modo DEV): o mostrador e o passo de 1 quadro
    var soloQuadroEl = solo ? root.querySelector('#solo-quadro') : null, soloDadosEl = solo ? root.querySelector('#solo-dados') : null, soloTxt = ['', ''];
    // quantos quadros tem o ciclo do molde que está na tela (sem moldes, os do desenho por código)
    function soloQuadros() { var pq = passadas[me] && passadas[me][self.modoG[me].modo]; return pq ? pq.quadros : SP.GALLOP_FRAMES; }
    // o quadro do molde na tela (o mesmo arredondamento do Sprites: floor(fase × quadros ÷ GALLOP_FRAMES))
    function soloQuadro() { var GF = SP.GALLOP_FRAMES, f = ((self.gallop[me] % GF) + GF) % GF; return Math.min(soloQuadros() - 1, Math.floor(f * soloQuadros() / GF)); }
    function soloMostra(st) {
      if (!soloQuadroEl || !soloDadosEl) return;
      var modo = self.modoG[me].modo, parado = self.phase === 'contagem' || st.speed[me] < 0.4, v = st.speed[me], gj = garraDe[me];
      var pst = self.postura[me], nome = pst.ponte ? 'PONTE ' + (pst.ponte === 'ida' ? 'cruzeiro → esforço' : 'esforço → cruzeiro') + ' ' + (pst.k + 1) + '/5' : modo === 'esforco' ? 'ESFORÇO' : 'CRUZEIRO';
      var arq = pst.ponte ? 'ponte-' + pst.ponte + '-' + pst.k : (pst.ciclo === 'esforco' ? 'esforco-' : 'galope-') + soloQuadro();
      var a = parado ? 'Parado (largada)' : 'Quadro ' + soloQuadro() + ' · ' + nome + (solo.ciclo === 'auto' ? ' (automático)' : ' (fixo)') + ' · ' + arq;
      var b = v.toFixed(1).replace('.', ',') + ' m/s (' + (vMaxRaia[me] > 0 ? Math.round(100 * v / vMaxRaia[me]) : 0) + '% da máxima) · ' +
        (parado ? '0' : ((self.taxaG || 0) / SP.GALLOP_FRAMES).toFixed(2).replace('.', ',')) + ' passadas/s · ' + Math.round(100 * clamp(st.pos[me] / D, 0, 1)) + '% da pista' +
        (gj && self.simT >= gj.t0 && self.simT <= gj.t1 ? ' · Garra ativa' : '') + (solo.pausa ? ' · PAUSADO' : solo.vel < 1 ? ' · ×' + String(solo.vel).replace('.', ',') : '');
      if (a !== soloTxt[0]) { soloTxt[0] = a; soloQuadroEl.textContent = a; }
      if (b !== soloTxt[1]) { soloTxt[1] = b; soloDadosEl.textContent = b; }
    }
    /*@dev:fim*/

    function frame(now) {
      var dtReal = self.last ? Math.min(0.1, (now - self.last) / 1000) : 0;
      self.last = now;
      // o clique da foto de chegada: a tela fica parada no quadro do instante (com o clarão, o visor e o "CLIQUE!") até
      // FOTO_CHEGADA.congelaS de tempo real; nada anda (simulação, pernas, cenário) e nada é redesenhado
      if (self.congela > 0) {
        self.congela -= dtReal;
        if (FX._stats.cliqueFoto) FX._stats.cliqueFoto.parado += dtReal;
        return;
      }
      /*@dev:inicio*/
      // corrida solo: a velocidade de reprodução vale para tudo (corrida, pernas, cenário); em pausa o tempo para, e um
      // passo anda o que dura 1 quadro do galope de agora (para a frente) ou volta o relógio da corrida esse tanto (para
      // trás); a fase das pernas é acertada no meio do quadro vizinho depois do laço do galope (soloPasso)
      var soloPasso = 0, soloG0 = self.gallop[me];
      if (solo) {
        if (solo.pausa) {
          soloPasso = solo.passo; solo.passo = 0;
          var durQ = self.taxaG > 0.01 ? (SP.GALLOP_FRAMES / soloQuadros()) / self.taxaG : 1 / 30;
          dtReal = soloPasso > 0 ? Math.min(0.1, durQ) : 0;
          if (soloPasso < 0 && self.phase === 'corrida') self.simT = Math.max(0, self.simT - Math.min(0.1, durQ) * ts * self.mult * self.slowK);
        } else dtReal *= solo.vel;
      }
      /*@dev:fim*/
      self.tReal += dtReal;
      var slowK = 1;
      if (self.phase === 'contagem') {
        self.count -= dtReal;
        if (self.count <= -0.25) self.phase = 'corrida';
      } else if (self.phase === 'corrida') {
        // câmera lenta quando o vencedor cruza a linha
        if (!reduced() && self.simT > tWin - 0.9 && self.simT < tWin + 0.5) slowK = 0.3;
        // câmera lenta do Dado da Sorte (fx.js); compõe com a da chegada pelo mínimo
        slowK = Math.min(slowK, FX.slowFactor(fxTl, self.simT, reduced()));
        self.simT += dtReal * ts * self.mult * slowK;
        if (self.simT >= endT) { self.phase = 'fim'; self.endTimer = 1.2; hud.pular.textContent = fimTxt; }
      } else if (self.phase === 'fim') {
        self.simT += dtReal * ts * self.mult * 0.5;
        self.endTimer -= dtReal;
        // a faixa do lugar fica os 2,5 s inteiros mesmo quando o jogador é dos últimos a cruzar ("Ver resultado" pula)
        if (self.endTimer <= 0 && !self.done && !(self.lugar && self.tReal < self.lugar.ate)) { self.done = true; fim(); return; }
      }
      if (!self.winnerSeen && self.simT >= tWin) { self.winnerSeen = true; if (!reduced()) self.flash = 0.3; if (comFoto) self.fotoAgora = true; }
      if (self.flash > 0) self.flash = Math.max(0, self.flash - dtReal);
      self.slowK = slowK;
      var relK = self.phase === 'corrida' ? self.mult * slowK : self.phase === 'fim' ? self.mult * 0.5 : 0;
      if (!self.crossed && self.simT >= fTime[me]) {
        self.crossed = true;
        hud.anuncio.textContent = 'Você cruzou a linha em ' + (rankOf[me] + 1) + 'º lugar.';
        // faixa do lugar (spec 3c §7): o lugar do sim.finishOrder, só para quem assiste (pular vai direto ao resultado)
        self.lugar = faixaDoLugar(rankOf[me] + 1);
        self.lugar.ate = self.tReal + LUGAR_S;
      }
      var st = sample(self.simT);
      // galope: cadência em tempo real proporcional à velocidade (mais lenta na câmera lenta)
      // (guia §8a: 21 quadros do molde por segundo a 17 m/s = 14 dos 6 do ciclo do código)
      // Cadência (Regra 12; escolha do Vinicius em 2026-11-24: o meio-termo). "Casada": o casco de apoio anda na tela igual
      // ao chão; quadros do molde por segundo = velocidade na tela (m/s da simulação × segundos de simulação por segundo
      // real) × px de arte por metro ÷ passada do molde (px por quadro), no ciclo do código (GALLOP_FRAMES quadros = os
      // quadros do molde). "Natural": a de antes (21 quadros do molde por segundo a 17 m/s). "Meio": a média geométrica
      // das duas (~1,3× a natural; o casco patina bem menos sem as pernas virarem um borrão). A gaveta DEV compara as 3.
      // "Real" (revisão do galope, 2026-12-06; só no modo DEV, em avaliação): RaceFx.passadasReais passadas por segundo de
      // tela (2,0 a 2,6; +5% no esforço), com o ×1,3 do avanço rápido e o fator de câmera lenta da "natural"; não usa a
      // câmera nem a passada do molde, então as pernas não freiam quando a câmera abre.
      var cad = DEV_MODE ? ui.dev.cadencia : 'meio';
      /*@dev:inicio*/
      if (solo) cad = solo.cadencia;   // a corrida solo tem a própria escolha (padrão: real)
      /*@dev:fim*/
      // a cadência "casada" de um ciclo ({ passada, quadros }) a vTela px de arte por segundo (null sem passada)
      function casadaDe(pj, vTela) { return pj && pj.passada > 0 ? (vTela / pj.passada) * (SP.GALLOP_FRAMES / pj.quadros) : null; }
      for (var j = 0; j < n; j++) {
        // o galope de esforço: a regra de velocidade (97% / 94% da máxima da raia) ou a Garra ativa (só desenho)
        var gj = garraDe[j];
        self.modoG[j] = FX.modoGalope(self.modoG[j], st.speed[j], vMaxRaia[j], dtReal, !!gj && self.simT >= gj.t0 && self.simT <= gj.t1);
        /*@dev:inicio*/
        if (solo && solo.ciclo !== 'auto') self.modoG[j] = { modo: solo.ciclo, t: self.modoG[j].t };   // corrida solo: ciclo fixo
        /*@dev:fim*/
        // a cadência segue o DESENHO (o nível da postura na tela: 0 cruzeiro, 1 esforço, entre os dois na ponte), e não o
        // modo: o ritmo vai de um ciclo ao outro ao longo da ponte, sem o degrau de ~16% da troca seca
        var nvP = FX.nivelPostura(self.postura[j]), pjs = passadas[j], nat = GALOPE_QPS * (st.speed[j] / 17) * (self.mult > 1 ? 1.3 : 1) * Math.max(0.35, slowK);
        var vTela = st.speed[j] * ts * self.mult * slowK * self.ppmArt;
        var cG = pjs ? casadaDe(pjs.galope, vTela) : null, cE = pjs ? casadaDe(pjs.esforco, vTela) : null;
        var cas = cG === null ? null : cE === null ? cG : cG + (cE - cG) * nvP;
        var taxa = cas === null || cad === 'natural' ? nat : cad === 'casada' ? cas : Math.sqrt(nat * cas);
        /*@dev:inicio*/
        if (cad === 'real') taxa = FX.passadasReais(st.speed[j], nvP) * SP.GALLOP_FRAMES * (self.mult > 1 ? 1.3 : 1) * Math.max(0.35, slowK);
        if (j === me) self.taxaG = taxa;   // quadros do ciclo por segundo do cavalo do jogador (o mostrador e o passo da corrida solo)
        /*@dev:fim*/
        self.gallop[j] += dtReal * taxa;
        // as auras de tipo correm no relógio simT / ts (que anda relK por segundo real): a cadência nesse relógio
        self.taxaAura[j] = relK > 0 ? taxa / relK : 0;
      }
      /*@dev:inicio*/
      // corrida solo, passo de 1 quadro: a fase das pernas vai para o meio do quadro vizinho (exatamente 1 quadro do molde)
      if (solo && soloPasso) {
        var qsS = soloQuadros(), GFs = SP.GALLOP_FRAMES;
        self.gallop[me] = (Math.floor(soloG0 * qsS / GFs + 1e-9) + soloPasso + 0.5) * GFs / qsS;
        if (self.gallop[me] < 0) self.gallop[me] += GFs * 1000;
      }
      /*@dev:fim*/
      // a postura na tela de cada raia, no quadro do molde que vai ser desenhado (a ponte espera a suspensão)
      for (var jp = 0; jp < n; jp++) {
        var rp = L.racers[jp], qP = pontes[jp] ? SP.quadroCiclo(rp.horse.element, visuais[jp].porte, self.gallop[jp]) : null;
        self.postura[jp] = FX.posturaGalope(self.postura[jp], self.modoG[jp].modo, qP === null ? 0 : qP, qP === null ? null : pontes[jp]);
      }
      // narração
      while (self.phase !== 'contagem' && feedPtr < feedEvents.length && feedEvents[feedPtr].t <= self.simT && !esperaRevelacao(feedEvents[feedPtr])) pushFeed(feedEvents[feedPtr++]);
      var order = ranking(st, self.simT);
      // o Dado só entra na faixa de ordem na revelação (Ruling 6: os dados pararam, ou movimento reduzido)
      var dVisto = self.phase === 'contagem' ? null : dadoAtivo(self.simT);
      atualizaOrdem(order, st, dVisto && FX.diceRevealed(dVisto, self.simT, reduced()) ? dVisto : null);
      // tempo de desenho do quadro (média móvel em RaceFx._stats.msQuadro)
      var tDes = window.performance.now();
      FX.beginFrame();
      draw(st, order);
      // a única cópia do quadro para a tela, ampliada sTela vezes (com a pista mais fina que a interface, o draw() já a
      // fez, antes de pintar o HUD por cima)
      if (!hudDireto) vctx.drawImage(buf, 0, 0, cv.width, cv.height);
      FX.endFrame(window.performance.now() - tDes, now);
      // o quadro em que o 1º cruzou a linha (foto de chegada): guarda as pernas de cada raia para a foto sair igual ao que
      // foi visto e, fora do movimento reduzido, congela a tela (o "CLIQUE!" já foi desenhado no draw)
      if (self.fotoAgora) {
        self.fotoAgora = false;
        fotoFases = { fase: self.gallop.slice(), ciclo: self.postura.map(function (pp) { return FX.posturaCiclo(pp); }) };
        var congela = reduced() ? 0 : FX.FOTO_CHEGADA.congelaS;
        FX._stats.cliqueFoto = { simT: self.simT, congela: congela, parado: 0, n: (FX._stats.cliqueFoto ? FX._stats.cliqueFoto.n : 0) + 1 };
        self.congela = congela;
      }
      /*@dev:inicio*/
      if (solo) soloMostra(st);
      /*@dev:fim*/
    }

    // primeiro quadro estático
    frame(performance.now());
    // redimensionar: espera 150 ms parar; a altura CRESCENDO menos de 120 px (a barra do navegador do celular
    // sumindo) não refaz o layout — sobra um pouco de espaço embaixo. Encolher refaz sempre: senão o canvas
    // fica mais alto que a janela, a página rola e os controles somem.
    var rzTimer = null, rzW = window.innerWidth, rzH = window.innerHeight, rzDpr = dpr();
    var onResize = function () {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(function () {
        var w = window.innerWidth, h = window.innerHeight, r = dpr();
        if (w === rzW && r === rzDpr && h >= rzH && h - rzH < 120) return;
        rzW = w; rzH = h; rzDpr = r;
        layout();
      }, 150);
    };
    window.addEventListener('resize', onResize);

    return {
      frame: frame,
      setSpeed: function (m) { self.mult = m; },
      relayout: function () { layout(); },
      skip: function () { if (!self.done) { self.done = true; fim(); } },
      destroy: function () { clearTimeout(rzTimer); window.removeEventListener('resize', onResize); FX.resetStats(false); },
      _state: self
    };
  }

  // ===========================================================================
  // Tela 5 — Resultado
  // ===========================================================================
  // Pódio (3c §8; busto, decisão do Vinicius em 2026-12-08): o 1º lugar inteiro, em pé no degrau do meio; o 2º e o 3º só
  // em busto (da sela para a frente, cortado na linha do degrau, como quem está atrás dele), o 3º espelhado olhando para o
  // vencedor. Os três 1:1 na grade (o guia não deixa ampliar nem reduzir o molde) e nada se cobre: cada busto fica no
  // espaço que sobra do seu lado do 1º e, se não couber, perde mais da traseira. O canvas tem até 224 pixels de arte de
  // largura (menos quando o painel é mais estreito: no celular de 360 px, 218) e a altura que o 1º pedir (a caixa dele,
  // mais o lugar da seta do jogador acima). Degraus, números, nomes, holofotes, confete e a seta como antes.
  var PODIUM_W = 224, PODIUM_H_MIN = 84;   // na grade (etapa 1b): até 224 pixels de arte, os cavalos 1:1
  var PODIO_DEGRAU = { 1: 29, 2: 25, 3: 21 };   // altura de cada degrau em arte (o "3" ainda cabe acima da faixa escura)
  var PODIO_BLOCO = { 1: 56, 2: 44, 3: 44 };     // largura de cada degrau em arte
  var PODIO_SETA = 9;                             // arte acima da caixa do cavalo: 1 de folga, a seta (4) e 4 até a caixa
  var HORSE_PE = 32;                              // dos cascos ao topo do sprite por código (FOOT_Y + 1), em px de arte
  function setupPodium(cv) {
    var L = ui.lobby; if (!L || !L.sim) return;
    var top3 = L.sim.finishOrder.slice(0, 3);
    var playerOnPodium = top3.indexOf(L.playerIdx) >= 0;
    var k = gradeS || Math.max(1, Math.round(1.5 * dpr()));   // a escala da grade (setupCanvasGrade abaixo)
    // a largura de arte: 224, ou o que cabe no painel (o palco) em pixels de arte inteiros
    var palco = cv.parentElement, palcoW = palco ? palco.clientWidth : 0;
    var PW = palcoW > 0 ? Math.max(1, Math.min(PODIUM_W, Math.floor(palcoW * dpr() / k + 1e-6))) : PODIUM_W;
    // cada lugar: o cavalo (opções do drawHorse) e a caixa medida com os cascos em y = 0 e o corpo em x = 0
    var slots = [1, 2, 3].map(function (place) {
      var ri = top3[place - 1];
      if (ri == null) return null;
      var r = L.racers[ri], kS = k;
      var opts = comVisuais({
        palette: r.horse.palette, element: r.horse.element, idle: true, t: 0,
        scale: kS, silks: r.silks, quadro: { topo: -1e6, base: 0, grade: k, centro: 0 }
      }, opcoesVisuais(r.horse, joqueiDoCorredor(L, ri)));   // parte 2a
      var b = SP.horseBox(0, -HORSE_PE * kS, opts);
      var alto = Math.max(-b.y, HORSE_PE * kS);   // o desenho por código ocupa HORSE_PE·kS acima dos cascos
      return { place: place, r: r, kS: kS, opts: opts, b: b, bx: b.x, bw: b.w, alto: alto, busto: place > 1,
        col: place === 1 ? C.ouro : place === 2 ? C.prata : C.bronze };
    });
    var W = PW * k, g = slots[0];
    g.left = Math.round(W / 2 - g.bw / 2);
    // os bustos: cada um centrado no espaço do seu lado do 1º, sem passar da caixa dele nem da borda (a caixa do 1º
    // como o horseBox a dá no lugar dele: o mesmo x de tela em qualquer altura de degrau)
    var g1 = SP.horseBox(g.left - g.bx, 0, comVisuais(comVisuais({}, g.opts), { quadro: { topo: -1e6, base: HORSE_PE * g.kS, grade: k, centro: g.left - g.bx } }));
    var bus = FX.bustosPodio(W, k, g1, [slots[1] && slots[1].b, slots[2] && slots[2].b]);
    [slots[1], slots[2]].forEach(function (sl, i) { if (sl) { sl.bu = bus[i]; sl.dx = bus[i].x; sl.alto = Math.max(bus[i].h, 1); } });
    var H = PODIUM_H_MIN;
    slots.forEach(function (sl) { if (sl) H = Math.max(H, PODIO_DEGRAU[sl.place] + Math.ceil(sl.alto / k) + PODIO_SETA); });
    var s = setupCanvasGrade(cv, PW, H), ctx = s.ctx;
    var nomes = palco && palco.querySelector('.podio-nomes');
    if (nomes) nomes.style.maxWidth = cv.style.width;   // os nomes embaixo dos degraus, na largura do canvas
    // o quadro dos bustos: o cavalo inteiro desenhado fora da tela (um canvas, o mesmo a cada quadro) e só o recorte copiado
    var off = null, oc = null;
    var MARGEM = 8 * k;   // folga em volta do cavalo fora da tela (o recorte nunca sai do canvas dele)
    if (slots[1] || slots[2]) {
      off = document.createElement('canvas');
      off.width = Math.max(slots[1] ? slots[1].bw : 0, slots[2] ? slots[2].bw : 0) + 2 * MARGEM; off.height = H * k + MARGEM;
      oc = off.getContext('2d'); oc.imageSmoothingEnabled = false;
    }
    var podio = [];
    slots.forEach(function (sl) {
      if (!sl) return;
      sl.top = H - PODIO_DEGRAU[sl.place];        // topo do degrau, em arte
      sl.opts.chao = sl.col;   // a sombra na cor do degrau do pódio
      if (!sl.busto) {
        sl.cx = (sl.left + sl.bw / 2) / k;           // centro do cavalo e do degrau, em arte
        sl.hx = sl.left - sl.bx;
        sl.hy = sl.top * k - HORSE_PE * sl.kS;
        sl.opts.quadro = { topo: -1e6, base: sl.top * k, grade: k, centro: sl.left - sl.bx };   // em pé no degrau, 1:1
        sl.caixa = SP.horseBox(sl.hx, sl.hy, sl.opts);
      } else {
        // fora da tela: o cavalo inteiro com a caixa começando em x = 0; na tela: o recorte com a base no topo do degrau
        sl.hx = MARGEM - sl.bx;
        sl.hy = sl.top * k - HORSE_PE * sl.kS;
        sl.opts.quadro = { topo: -1e6, base: sl.top * k, grade: k, centro: MARGEM - sl.bx };
        sl.fonte = SP.horseBox(sl.hx, sl.hy, sl.opts);
        sl.caixa = { x: sl.dx, y: sl.top * k - sl.bu.h, w: sl.bu.w, h: sl.bu.h };
        sl.cx = (sl.dx + sl.bu.w / 2) / k;
      }
      podio.push({ lugar: sl.place, busto: sl.busto, espelhado: sl.place === 3, x: sl.caixa.x / dpr(), y: sl.caixa.y / dpr(), w: sl.caixa.w / dpr(), h: sl.caixa.h / dpr(), escala: sl.kS / dpr() });
    });
    /*@teste:inicio*/
    if (window.__galope) window.__galope.podio = podio;   // caixas dos três cavalos (do busto no 2º e no 3º) em px de CSS do canvas (ui-test)
    /*@teste:fim*/
    var confetti = [];
    for (var c = 0; c < 26; c++) confetti.push({ x: (c * 37) % PW, y: (c * 23) % H, v: 6 + (c % 5) * 3, col: [C.ouro, C.ganho, C.agua, C.fogo, C.texto][c % 5] });
    function R(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x) * k, Math.round(y) * k, w * k, h * k); }
    // o busto: o cavalo inteiro fora da tela, a parte da frente copiada 1:1 (o 3º espelhado, olhando para o centro)
    function desenhaBusto(sl) {
      var f = sl.fonte, bu = sl.bu;
      oc.clearRect(0, 0, off.width, off.height);
      SP.drawHorse(oc, sl.hx, sl.hy, sl.opts);
      ctx.save();
      if (sl.place === 3) { ctx.translate(sl.caixa.x * 2 + bu.w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(off, f.x + bu.corte, f.y, bu.w, bu.h, sl.caixa.x, sl.caixa.y, bu.w, bu.h);
      ctx.restore();
    }
    var item = {
      draw: function (t) {
        R(0, 0, PW, H, C.painel);
        // holofotes
        ctx.fillStyle = C.holofote;
        slots.forEach(function (sl) {
          if (!sl) return;
          for (var yy = 0; yy < sl.top - 1; yy += 2) { var hw = 4 + yy * 0.32; ctx.fillRect(Math.round(sl.cx - hw) * k, yy * k, Math.round(hw * 2) * k, 2 * k); }
        });
        if (playerOnPodium && !reduced()) {
          confetti.forEach(function (p, i) {
            var y = (p.y + t * p.v) % H, x = p.x + Math.round(Math.sin(t * 2 + i) * 2);
            R(x, y, 1 + (i % 2), 1, p.col);
          });
        }
        R(0, H - 4, PW, 4, C.sombra);
        // o 3º, o 2º e o 1º por último (as caixas não se tocam; a ordem só importa para a sombra dos degraus)
        slots.slice().reverse().forEach(function (sl) {
          if (!sl) return;
          var bw = PODIO_BLOCO[sl.place], bx = sl.cx - bw / 2;
          R(bx - 1, sl.top - 1, bw + 2, H - sl.top, C.sombra);
          R(bx, sl.top, bw, H - sl.top - 4, sl.col);
          R(bx, sl.top, bw, 1, C.brilho);
          R(bx, H - 7, bw, 3, C.escuro);
          SP.drawText(ctx, String(sl.place), Math.round(sl.cx) * k, (sl.top + 3) * k, { fonte: 'g11', scale: k, color: C.tinta, align: 'center' });
          sl.opts.t = reduced() ? 0.5 : t + sl.place * 0.8;
          sl.opts.reduzido = reduced();
          if (sl.busto) desenhaBusto(sl); else SP.drawHorse(ctx, sl.hx, sl.hy, sl.opts);
          if (sl.r.isPlayer) {
            // seta dourada sobre o seu cavalo: a ponta fica 4 px de arte acima do topo do desenho (o molde pode ser
            // mais alto que o sprite por código, cujo topo é sl.hy; o busto, só a caixa dele)
            var ponta = (sl.busto ? Math.floor(sl.caixa.y / k) : Math.min(Math.floor(sl.hy / k), Math.floor(sl.caixa.y / k))) - 5, ax = Math.round(sl.cx);
            R(ax - 3, ponta - 3, 7, 1, C.ouro); R(ax - 2, ponta - 2, 5, 1, C.ouro); R(ax - 1, ponta - 1, 3, 1, C.ouro); R(ax, ponta, 1, 1, C.ouro);
          }
        });
      }
    };
    item.draw(0);
    var naFoto = !!palco && palco.classList.contains('podio-palco--foto');
    if (!naFoto) vivo(item, cv);   // com a foto na frente, o pódio fica parado embaixo (só ocupa o lugar)
    if (palco) chaveDoPalco(palco, cv, podio, H, k);
    if (naFoto) setupFoto(palco, cv, H, k);
  }
  // a chave "Pódio | Foto" fica no canto de cima, à esquerda, por cima do palco, se não cobrir nenhum cavalo (nem a seta
  // do jogador acima dele); senão vai numa linha própria acima do pódio
  function chaveDoPalco(palco, cv, podio, H, k) {
    var ch = palco.querySelector('.podio-chave');
    if (!ch) return;
    var rc = ch.getBoundingClientRect(), rv = cv.getBoundingClientRect(), seta = PODIO_SETA * k / dpr();
    var cobre = podio.some(function (c) {
      var x = rv.left + c.x, y = rv.top + c.y - seta;
      return rc.left < x + c.w && x < rc.right && rc.top < y + c.h + seta && y < rc.bottom;
    });
    if (cobre) palco.classList.add('podio-palco--chave-linha');
  }
  // a foto de chegada no lugar do pódio: Wf × Hf pixels da pista (a grade da pista deste aparelho, a da corrida), da
  // largura do palco e da altura do canvas do pódio, desenhada UMA vez pela corrida (ui.fotoChegada.desenha) e guardada
  // no ui (só a imagem do tamanho de agora; nada vai para o save). Depois de desenhar, os moldes da corrida saem do cache
  function setupFoto(palco, cvPodio, H, k) {
    var fc = ui.fotoChegada, el = palco.querySelector('canvas[data-foto]'), fig = palco.querySelector('.foto-chegada');
    if (!fc || !el || !fig) return;
    var r = dpr(), menos = GRADE_PISTA;
    /*@dev:inicio*/
    if (DEV_MODE) menos = ui.dev.grade;
    /*@dev:fim*/
    var s = gradeDaPista(k, menos);
    var Wf = Math.max(1, Math.floor(palco.clientWidth * r / s + 1e-6)), Hf = Math.max(1, Math.floor(H * k / s + 1e-6)), chave = Wf + 'x' + Hf;
    if (!fc.foto || fc.foto.chave !== chave) {
      var f = fc.desenha(Wf, Hf);
      f.chave = chave; fc.foto = f;
      fc.medidas = (fc.medidas || []).concat([Math.round(f.ms * 100) / 100]);
      SP.limparCacheMoldes();
    }
    el.width = Wf; el.height = Hf;
    el.style.width = (Wf * s / r) + 'px'; el.style.height = (Hf * s / r) + 'px';
    var g = el.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(fc.foto.cv, 0, 0);
    fig.style.top = cvPodio.offsetTop + 'px';
    var leg = fig.querySelector('.foto-legenda');
    if (leg) leg.style.width = el.style.width;
  }

  var RESULTADO_ABAS = [{ id: 'chegada', rotulo: 'Chegada' }, { id: 'momentos', rotulo: 'Momentos' }];
  // o palco do resultado: o pódio e, com a foto de chegada da corrida (ui.fotoChegada, da sala), a chave "Pódio | Foto"
  // (botões ≥ 44 px com aria-pressed, no canto de cima do palco) e a foto no lugar do pódio, do mesmo tamanho (o pódio fica
  // invisível embaixo: a página não cresce), com a legenda creme fora da imagem. Abre na Foto quando a chegada é apertada
  // ou o jogador está no lance (RaceFx.fotoChegada), senão no Pódio; o clique na chave manda (ui.podioAba)
  function abaDoPalco(L) {
    var fc = ui.fotoChegada && ui.fotoChegada.L === L ? ui.fotoChegada : null;
    if (!fc) return null;
    return ui.podioAba === 'foto' || ui.podioAba === 'podio' ? ui.podioAba : FX.fotoChegada(L.sim.finishOrder, L.sim.finishTimes, L.playerIdx).aba;
  }
  function palcoHtml(L, names) {
    var aba = abaDoPalco(L), sim = L.sim, info = FX.fotoChegada(sim.finishOrder, sim.finishTimes, L.playerIdx);
    var podio = '<canvas data-podio="1" role="img" aria-label="Pódio com os três primeiros"' + (aba === 'foto' ? ' aria-hidden="true"' : '') + '></canvas>' +
      '<div class="podio-nomes"' + (aba === 'foto' ? ' aria-hidden="true"' : '') + '>' + names + '</div>';
    if (!aba) return '<div class="podio-palco">' + podio + '</div>';
    // o nome do cavalo; com dois do mesmo nome no lance, o dono junto (a tabela os separa pela raia)
    var igual = info.segundo != null && L.racers[info.vencedor].horse.name === L.racers[info.segundo].horse.name;
    var curto = function (ri) { return (igual ? laneChip(L.racers[ri], ri, 'raia--mini') : '') + esc(L.racers[ri].horse.name); };
    var nome = function (ri) { var r = L.racers[ri]; return r.horse.name + (r.isPlayer ? ' (você)' : igual ? ' (' + r.name + ')' : ''); };
    var difTxt = info.dif == null ? '' : '+' + info.dif.toFixed(2).replace('.', ',') + ' s';
    var chave = '<div class="podio-chave" role="group" aria-label="Pódio ou foto de chegada">' + [['podio', 'Pódio'], ['foto', 'Foto']].map(function (b) {
      return '<button type="button" class="btn opcao opcao--centro" data-acao="podio-aba" data-id="' + b[0] + '" aria-pressed="' + (aba === b[0]) + '">' + b[1] + '</button>';
    }).join('') + '</div>';
    var foto = '';
    if (aba === 'foto') {
      var aria = 'Foto de chegada: ' + nome(info.vencedor) + ' cruza a linha em 1º' +
        (info.segundo != null ? '; ' + nome(info.segundo) + ' chega ' + info.dif.toFixed(2).replace('.', ',') + ' s depois' : '') +
        (info.linha ? ', chegada apertada (linha vermelha no focinho do vencedor)' : '') + '.';
      foto = '<figure class="foto-chegada"><canvas data-foto="1" role="img" aria-label="' + esc(aria) + '"></canvas>' +
        '<figcaption class="foto-legenda" aria-hidden="true"><span class="foto-vence"><b>' + curto(info.vencedor) + '</b> vence</span>' +
        (info.segundo != null ? '<span class="foto-dif">' + curto(info.segundo) + ' <b>' + esc(difTxt) + '</b></span>' : '') + '</figcaption></figure>';
    }
    return '<div class="podio-palco podio-palco--chave' + (aba === 'foto' ? ' podio-palco--foto' : '') + '">' + chave + podio + foto + '</div>';
  }
  // "Como foi a corrida" (Entrada P1, D13): duas linhas, só com o que a simulação gravou (L.sim, depois de pago). O clima
  // inicial e cada virada do Dado (eventos 'dado' com changed), com "bom"/"ruim" pela afinidade do elemento do cavalo do
  // jogador (neutro sem veredito); e a chegada em relação ao vizinho que importa: o 2º (vencedor), o 1º (com prêmio) ou o
  // último lugar com prêmio (sem prêmio). O nome é o do cavalo, como no pódio; uma casa decimal; diferença de 0,0 s: "junto com".
  function comoFoiHtml(L, R) {
    var sim = L.sim, eu = L.racers[L.playerIdx].horse;
    var ver = function (w) { var m = RS.weatherMult(eu.element, w, false); return m > 1 ? ' (bom)' : m < 1 ? ' (ruim)' : ''; };
    var climas = [L.cond.weather].concat(sim.events.filter(function (ev) { return ev.type === 'dado' && ev.changed; }).map(function (ev) { return ev.weather; }));
    var l1 = 'Clima: ' + climas.map(function (w) { return '<b>' + esc(GD.WEATHERS[w].name) + '</b>' + ver(w); }).join(' → ') + '.';
    var o = sim.finishOrder, t = sim.finishTimes, k = o.indexOf(L.playerIdx), pago = R.payouts ? R.payouts.prizes.length : L.n;   // o treino paga todo lugar (E.trainingGold)
    var nome = function (i) { return esc(L.racers[o[i]].horse.name) + ' (' + (i + 1) + 'º)'; };
    var dif = function (a, b) { return Math.abs(t[o[a]] - t[o[b]]).toFixed(1).replace('.', ','); };
    var junto = function (a, b) { return dif(a, b) === '0,0'; };
    var l2;
    if (k === 0) l2 = junto(0, 1) ? 'Chegou junto com ' + nome(1) + '.' : 'Chegou <b>' + dif(0, 1) + ' s</b> à frente de ' + nome(1) + '.';
    else if (k < pago) l2 = junto(k, 0) ? 'Chegou junto com ' + nome(0) + '.' : 'Chegou <b>' + dif(k, 0) + ' s</b> atrás de ' + nome(0) + '.';
    else l2 = (junto(k, pago - 1) ? 'Ficou junto com ' : 'Ficou <b>' + dif(k, pago - 1) + ' s</b> atrás de ') + nome(pago - 1) + ', o último lugar com prêmio.';
    return '<div class="como-foi"><span class="rotulo">Como foi a corrida</span><p>' + l1 + '</p><p>' + l2 + '</p></div>';
  }
  function renderResultado() {
    var L = ui.lobby, R = ui.result, sim = L.sim;
    var order = sim.finishOrder, winT = sim.finishTimes[order[0]];
    var top3 = order.slice(0, 3);
    var names = [1, 0, 2].map(function (k) {
      var ri = top3[k]; if (ri == null) return '<div></div>';
      var r = L.racers[ri];
      return '<div class="' + (r.isPlayer ? 'voce' : '') + '"><b>' + esc(r.horse.name) + '</b><span>' + esc(r.isPlayer ? PLAYER_NAME : r.name) + '</span></div>';
    }).join('');

    var head = R.place === 1 ? 'Vitória! <em>1º</em> de ' + L.n
      : 'Você chegou em <em>' + R.place + 'º</em> de ' + L.n;
    // frase embaixo da manchete só quando explica algo (3c §8): as de enfeite saíram (a pista está no topo e o lugar
    // na manchete)
    // a frase "Pódio sem prêmio" saiu (Entrada P1, D13): a linha da chegada do "Como foi a corrida" diz o último lugar com prêmio
    var sub = '';

    // entrada, prêmio e resultado numa linha que quebra se precisar; o saldo vai ao lado do XP
    var net = R.prize - R.fee;
    var par = function (dt, dd, cls) { return '<div><dt>' + dt + '</dt><dd' + (cls ? ' class="' + cls + '"' : '') + '>' + dd + '</dd></div>'; };
    var balanco = '<dl class="balanco">' + (R.training
      ? par('Entrada', 'Treino, sem aposta') + par('Ouro do treino', '+' + fmt(R.prize), 'mais')
      : par('Entrada', '−' + fmt(R.fee), 'menos-t') +
        par('Prêmio (' + R.place + 'º lugar)', R.prize ? '+' + fmt(R.prize) : '0', R.prize ? 'mais' : '') +
        par('Resultado', signed(net), net > 0 ? 'mais' : net < 0 ? 'menos-t' : '') +
        (R.stone ? par('Pedra Negra', iconeHtml('pedra-negra', '🪨') + ' +1', 'mais') : '') +
        (R.pergaminho ? par(GD.ITEMS.pergaminho.name, itemIconeHtml('pergaminho') + ' +' + R.pergaminho, 'mais') : '') +
        (R.pergCheia ? par(GD.ITEMS.pergaminho.name, 'Mochila cheia (' + GD.BAG_MAX + '): não coube') : '') +
        (R.selo ? par(GD.ITEMS.selo.name, itemIconeHtml('selo') + ' +' + R.selo, 'mais') : '') +
        (R.seloCheio ? par(GD.ITEMS.selo.name, 'Mochila cheia (' + GD.ITEMS.selo.cap + '): não coube') : '')) + '</dl>';

    var lvl = '';
    if (R.levels > 0) {
      var ups = STAT_KEYS.map(function (k) {
        var d = R.after.stats[k] - R.before.stats[k];
        return d ? '<span>' + esc(GD.STATS[k].short) + ' ' + R.before.stats[k] + ' → ' + R.after.stats[k] + ' <b class="mais">+' + d + '</b></span>' : '';
      }).join('');
      // pontos livres ganhos (subir mais de um nível soma); com os status que recebem pontos no teto de 150,
      // nenhum ponto rende: aí só a frase do teto. Sem status que mude e fora do teto, não diz nada sobre teto.
      var ganhos = R.after.free - R.before.free;
      // Entrada P1 (D13): o botão "Distribuir" abre a ficha do cavalo na aba Status (o texto de antes apontava uma aba que não existe)
      var pontos = ganhos > 0 && !R.after.allCap
        ? '<span>' + esc('+' + ganhos + (ganhos === 1 ? ' ponto livre' : ' pontos livres')) + '</span>' : '';
      var teto = R.after.allCap ? '<span>' + esc('Os status já estão no teto de ' + RS.TUNING.statMax + '.') + '</span>' : '';
      var corpoNivel = ups + pontos + teto;
      // com pontos livres, o botão fica ao lado do título e dos ganhos (a caixa não cresce: "Correr de novo" à vista, M11)
      lvl = '<div class="levelup' + (pontos ? ' levelup--pontos' : '') + '" role="status"><b>Subiu para o nível ' + R.after.level + '!</b>' +
        (corpoNivel ? '<div class="ganhos">' + corpoNivel + '</div>' : '') +
        (pontos ? '<button type="button" class="btn btn--pequeno levelup-btn" data-acao="resultado-pontos">Distribuir</button>' : '') + '</div>';
    }
    if (R.learned && R.learned.length) {
      // ajustes 1: o nome, o rank (I) e o resumo de cada skill nova; o texto completo no balão
      var skNames = R.learned.map(function (id) { return GD.SKILLS[id] ? GD.SKILLS[id].name : id; }).join(', ');
      lvl += '<div class="levelup" role="status"><b>' + esc('Nova skill: ' + skNames + '!') + '</b>' +
        R.learned.filter(function (id) { return hasOwn(GD.SKILLS, id); }).map(function (id) {
          return '<div class="habilidade habilidade--nova">' + skillDicaHtml(id, { tam: 16, rank: 1 }) + '</div>';
        }).join('') + '</div>';
    }
    // momentos da corrida (spec §10): skills, garra, cansaço, Dados da Sorte e viradas de clima,
    // de todos os corredores; sem ultrapassagens/chegadas/narração (a tabela já conta isso)
    var MOMENTOS = { skill: 1, garra: 1, cansou: 1, dado: 1, clima: 1 };
    var momentos = sim.events.filter(function (ev) { return MOMENTOS[ev.type]; }).map(function (ev) {
      var txt = ev.text;
      if (ev.type === 'dado') {
        var mine = ev.rolls && ev.rolls[L.playerIdx];
        if (mine) txt += ' · você tirou ' + mine.best + (mine.dice.length > 1 ? ' (' + mine.dice.join(', ') + ')' : '') + (mine.rerolls > 0 ? ' (desempate)' : '');
      }
      var chip = ev.racer >= 0 && L.racers[ev.racer] ? laneChip(L.racers[ev.racer], ev.racer, 'raia--mini') : '';
      return '<li class="tipo-' + esc(ev.type) + (ev.racer === L.playerIdx ? ' voce' : '') + '"><time>' + esc(fmtClock(ev.t)) + '</time>' + chip + '<span>' + eventoHtml(txt, ev.type) + '</span></li>';
    }).join('');

    var broke = state.gold < MIN_ENTRY;
    var actions = broke
      ? '<p class="aviso aviso--perda">Seu Ouro acabou abaixo da menor entrada (' + MIN_ENTRY + '). O treino gratuito não cobra nada e paga de 10 a 30 de Ouro.</p>' +
        '<div class="acoes acoes--linha"><button type="button" class="btn btn--ouro" data-acao="treino">Treino gratuito</button>' +
        '<button type="button" class="btn" data-acao="voltar">Voltar</button></div>'
      : '<div class="acoes acoes--linha"><button type="button" class="btn btn--ouro" data-acao="denovo">Correr de novo</button>' +
        '<button type="button" class="btn" data-acao="voltar">Voltar</button></div>';

    var prizeOf = {};
    if (R.payouts) R.payouts.prizes.forEach(function (p) { prizeOf[p.racer] = p.amount; });
    var rows = order.map(function (ri, k) {
      var r = L.racers[ri], info = sim.racerInfo ? sim.racerInfo[ri] : null;
      var t = sim.finishTimes[ri];
      var gap = k === 0 ? 'vencedor' : '+' + (t - winT).toFixed(2).replace('.', ',') + 's';
      // a linha do jogador mostra o prêmio pago (com o bônus da insígnia de Fogo); a dos rivais, o da tabela do pote
      var prize = R.training ? (r.isPlayer ? '+' + R.prize : '—') : r.isPlayer ? (R.prize ? fmt(R.prize) : '—') : (prizeOf[ri] ? fmt(prizeOf[ri]) : '—');
      return '<tr class="' + (r.isPlayer ? 'voce' : '') + '"><td class="pos" aria-label="' + (k + 1) + ' lugar">' + podioIcone(k + 1) + (k + 1) + 'º</td>' +
        // duas linhas de texto (3c §8): o nome numa; dono, nível e chance de skill na outra. Esta quebra só entre os
        // pedaços (Ruling 17): cada um sem quebra por dentro e o " ·" no fim do pedaço de cima
        '<td><div class="quem"><b>' + laneChip(r, ri, 'raia--mini') + esc(r.horse.name) +
        (r.isPlayer ? ' <span class="tag-voce">VOCÊ</span>' : '') + '</b>' +
        '<small>' + (r.isPlayer ? [] : [r.name]).concat(['Nv ' + r.horse.level]).concat(skillsRankTxt(r.horse) ? [skillsRankTxt(r.horse)] : [])
          .map(function (p, i, ps) { return '<span class="quem-peca">' + esc(p + (i < ps.length - 1 ? ' ·' : '')) + '</span>'; }).join(' ') + '</small></div></td>' +
        '<td class="num"><span class="tempo">' + fmtSec(t) + '</span><small>' + gap + '</small></td><td class="num">' + prize + '</td></tr>';
    }).join('');

    // abas Chegada | Momentos (como as sub-abas da ficha): só a aberta vai para a página
    var aba = ui.resultAba === 'momentos' ? 'momentos' : 'chegada';
    var subabas = '<div class="subabas" role="group" aria-label="Detalhes da corrida">' + RESULTADO_ABAS.map(function (a) {
      return '<button type="button" class="btn opcao opcao--centro" data-acao="resultado-aba" data-id="' + a.id + '" aria-pressed="' + (aba === a.id) + '">' + a.rotulo + '</button>';
    }).join('') + '</div>';
    var corpo = aba === 'momentos'
      ? (momentos ? '<section class="caixa" aria-labelledby="t-dados"><h2 class="titulo" id="t-dados">Momentos da corrida</h2>' +
          '<ol class="feed feed--estatica">' + momentos + '</ol></section>' : '<p class="nota">Nenhum momento marcante nesta corrida.</p>')
      : '<section class="caixa" aria-labelledby="t-chegada"><h2 class="titulo" id="t-chegada">Ordem de chegada</h2>' +
          '<div class="rolagem"><table class="tabela"><thead><tr><th>Pos</th><th>Cavalo</th><th class="num">Tempo</th><th class="num">Prêmio</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table></div>' +
          '<p class="nota">' + iconeHtml('ui-dado', '🎲', 16) + ' Dado da Sorte: a 1/3 e 2/3 da pista o maior dado puxa o clima para o elemento de quem tirou.</p>' +
        '</section>';

    return '<section class="tela tela--resultado" aria-labelledby="t-resultado">' +
      '<header class="topo topo--fixo"><span class="logo-mini">' + esc(L.trackName) + '</span><span class="saldo" aria-label="Saldo">' + ouroHtml(state.gold) + '</span></header>' +
      palcoHtml(L, names) +
      '<section class="caixa resultado-caixa"><h1 class="manchete" id="t-resultado" tabindex="-1" data-foco>' + head + '</h1>' +
        (sub ? '<p class="sub">' + sub + '</p>' : '') + balanco + comoFoiHtml(L, R) +
        '<div class="resultado-xp"><div class="tela-cabeca"><span class="rotulo">Experiência ' + '<span class="mais">+' + R.xpGain + ' XP</span>' + (R.training ? ' (treino: metade)' : '') + '</span>' +
          xpHtml(R.after.level, R.after.xp) + '</div>' +
          '<dl class="saldo-final"><dt>Saldo</dt><dd>' + ouroHtml(R.after.gold) + '</dd></dl></div>' +
        lvl + '</section>' +
      actions + subabas + corpo +
      '</section>';
  }

  // ===========================================================================
  // Ações
  // ===========================================================================
  // "Largar!" (o botão, ou o relógio zerado na sala) e a largada em segundo plano (fundo: o relógio zerou fora da sala;
  // a corrida fica pronta para ver na aba Correr). Paga, simula com a seed da sala e grava numa gravação só.
  function largar(L, fundo) {
    if (!L || L.sim) { if (!fundo) go('correr'); return; }
    var s1 = state;
    persist();                    // sincroniza com outras abas antes de debitar
    if (state !== s1 || !state || !state.pending || (!fundo && ui.lobby !== L)) return;   // save mais novo adotado: adoptExternal já navegou
    if (!L.training && state.gold < L.fee) {
      // Ouro abaixo da entrada (outra aba, save adulterado): a mesma sala vira treino e a tela mostra isso
      var LR = openLobby(false);
      if (!LR) { if (ui.notice === FALHA_SALVAR) rerenderKeepScroll(); prepDepois = Date.now() + 5000; return; }   // não gravou (ou outra aba)
      if (!fundo) {
        ui.lobby = LR;
        ui.notice = 'Seu Ouro ficou abaixo da entrada: este páreo corre como treino, sem aposta.';
        go('largada'); return;
      }
      L = LR;
    }
    var sAntes = state, antesL = clone(state), condAntes = L.cond;
    var resL = settle(L);
    var gL = gravaGasto(sAntes, antesL);
    if (gL === 'outra-aba') { ui.result = null; return; } // conflito no meio da liquidação: descarta o resultado misto
    if (gL === 'falhou') {   // sem gravar o débito, nada de resultado: a sala continua aberta como estava
      L.sim = null; L.cond = condAntes;
      ui.notice = FALHA_SALVAR;
      prepDepois = Date.now() + 5000;   // o relógio tenta de novo daqui a pouco, sem repetir o aviso a cada passo
      rerenderKeepScroll(); return;
    }
    if (DEV_MODE) ui.devNext = null;
    ui.result = resL;
    ui.result.uid = state.activeId;   // o cavalo que correu (só memória): o "Distribuir" do resultado abre a ficha dele
    ui.resultAba = 'chegada';   // cada resultado novo abre na aba Chegada
    ui.podioAba = null;         // e o palco no Pódio ou na Foto pela regra da chegada (RaceFx.fotoChegada)
    ui.lobby = L;
    if (fundo) {
      // Entrada P1 (D10): sem o aviso comprido (ele contava a colocação antes da corrida): o chip "Sala largou" / "−N · Ver ▶"
      // no cabeçalho e o balão do Rancho levam à corrida já paga; o leitor de tela ouve uma vez
      ui.pareoPronto = true;
      ui.pareoSozinho = { fee: L.training ? 0 : L.fee, treino: !!L.training };
      rerenderKeepScroll();
      motivoVivo(L.training ? 'Sua sala de treino largou sozinha.' : 'Sua sala largou sozinha: ' + fmt(L.fee) + ' de Ouro de entrada.');
      return;
    }
    go('corrida');
  }

  function startLobby(training) {
    var s = state;
    var lobby = openLobby(training);
    // sem sala: não gravou (o aviso está em ui.notice) ou outra aba gravou um save mais novo (adoptExternal já navegou)
    if (!lobby) { if (ui.notice === FALHA_SALVAR) rerenderKeepScroll(); return; }
    if (state !== s) return;
    ui.lobby = lobby; ui.pareoPronto = false; ui.pareoSozinho = null;
    go('largada');
  }

  // ações de peça e da Loja: com o equipamento suspenso (GEAR_ON) não fazem nada, nem com o botão forçado (nada é
  // equipado, melhorado, vendido nem comprado; peças e Pedras ficam no save como estão)
  var ACOES_EQUIP = { 'loja-tab': 1, comprar: 1, 'comprar-pedra': 1, 'equipar-tela': 1, 'equip-slot': 1, equipar: 1, tirar: 1,
    melhorar: 1, 'melhorar-nao': 1, 'melhorar-sim': 1, vender: 1, 'vender-desfazer': 1 };
  telaEl.addEventListener('click', function (e) {
    if (saveBloqueado) {   // tela de bloqueio: só o Recarregar faz alguma coisa
      var rb = e.target.closest ? e.target.closest('[data-acao="recarregar"]') : null;
      if (rb) window.location.reload();
      return;
    }
    // o 2º toque de um toque duplo que fechou a gaveta não cai no que estava atrás dela (o Cruzar, que gasta Ouro)
    if (e.detail >= 2 && horaDoToque(e) - gavetaFechou < GAVETA_GUARDA_MS) return;
    // nem o de um toque duplo que a abriu a fecha (no fundo) ou escolhe uma linha dela
    if (e.detail >= 2 && horaDoToque(e) - forjaPediu < GAVETA_GUARDA_MS && e.target.closest && e.target.closest('.forja-confirma')) return;
    if (e.detail >= 2 && horaDoToque(e) - gavetaAbriu < GAVETA_GUARDA_MS && e.target.closest && e.target.closest('.gaveta, .gaveta-fundo')) return;
    // nem o de um toque duplo no preço compra de novo
    if (e.detail >= 2 && horaDoToque(e) - lojaComprou < GAVETA_GUARDA_MS && e.target.closest && e.target.closest('.loja-preco')) return;
    // nem o de um toque duplo no "Trocar os dois" aceita a confirmação que abriu debaixo do dedo (ela não tem volta)
    if (e.detail >= 2 && e.target.closest && e.target.closest('[data-acao="troca-sim"]')) return;
    // nem o de um toque duplo no Cruzar aciona os botões do nascimento, que com movimento reduzido abrem no lugar dele
    if (e.detail >= 2 && ui.screen === 'haras' && ui.haras && ui.haras.nasc && horaDoToque(e) - ui.haras.nasc.t0 < GAVETA_GUARDA_MS) return;
    // nem o de um toque duplo no "Desafiar", no "Largar" ou no "Próximo" aciona a tela do desafio que abriu (GIN_GUARDA_MS)
    if (e.detail >= 2 && (ui.screen === 'desafio' || ui.screen === 'ginasio') && horaDoToque(e) - ginTelaDesde < GIN_GUARDA_MS) return;
    if (diaVirou()) { redesenhaDia(); return; }   // o dia virou desde o último desenho: a tela nova, e este toque não vale
    if (ui.lojaMsg) {   // o aviso da compra sai no próximo toque (o botão dele ainda age: o redesenho o tira)
      ui.lojaMsg = null;
      var br = telaEl.querySelector('.loja-brinde');
      if (br && !br.contains(e.target)) br.parentNode.removeChild(br);
    }
    tiraMotivo(e.target);   // qualquer toque tira a linha do motivo (também o do ⓘ, que abre a ajuda); nunca há duas na tela
    var dc = e.target.closest ? e.target.closest('[data-dica]') : null;
    if (dc) { alternaDica(dc); return; }   // skill em resumo: abre/fecha o texto completo, sem acionar o cartão em volta
    var aj = e.target.closest ? e.target.closest('[data-ajuda]') : null;
    if (aj) { alternaAjuda(aj); return; }   // "ⓘ" (ou o nome do status): abre/fecha o texto, sem re-renderizar nem acionar o cartão em volta
    var b = e.target.closest ? e.target.closest('[data-acao]') : null;
    if (!b || b.disabled) return;
    if (b.getAttribute('aria-disabled') === 'true') { mostraMotivo(b); return; }   // indisponível: só diz o porquê, sem ação
    var id = b.getAttribute('data-id');
    var acaoClicada = b.getAttribute('data-acao');
    /*@dev:inicio*/
    if (devHooks && acaoClicada.indexOf('solo-') === 0) { devHooks.soloAcao(acaoClicada, id || ''); return; }   // o painel da corrida solo (modo DEV)
    /*@dev:fim*/
    if (!GEAR_ON && hasOwn(ACOES_EQUIP, acaoClicada)) return;
    switch (acaoClicada) {
      case 'sala-chip':   // o chip da sala no cabeçalho (Entrada P1, D9 e D10): o mesmo que a aba Correr
        id = 'correr';
        /* falls through */
      case 'aba':
        if (state && id === 'correr' && corridaPronta()) { ui.pareoPronto = false; ui.pareoSozinho = null; ui.tab = 'correr'; go('corrida'); break; }
        if (state && hasOwn(SCREEN_KIND, id) && SCREEN_KIND[id] === 'aba' && abaVisivel(id)) go(id);
        break;
      // ---- a gaveta (peça comum): data-id = qual ----
      case 'gaveta-abrir':
        if (ui.screen === 'loja') lojaAbre(id, b.getAttribute('data-n')); else gavetaAbre(id, { acao: acaoClicada, id: id });
        break;
      case 'gaveta-fechar': gavetaFecha(); break;
      case 'rancho-proximo':
        if (state && ui.screen === 'rancho') ranchoProximoToque(id);
        break;
      case 'perfil':
        if (state) go('perfil');
        break;
      case 'perfil-creditos':
        if (ui.screen !== 'perfil') break;
        ui.perfilVer = 'creditos'; ui.licencaAberta = false;
        go('perfil'); break;
      case 'creditos-licenca':
        if (ui.screen !== 'perfil' || ui.perfilVer !== 'creditos') break;
        ui.licencaAberta = !ui.licencaAberta;
        rerenderKeepScroll(); break;   // o foco volta ao botão
      // ---- Loja de itens (fora do portão do equipamento): a parte aberta e a compra de um toque ----
      case 'loja-parte':
        if (ui.screen !== 'loja' || !LOJA_PARTES.some(function (a) { return a.id === id; })) break;
        if (id === 'comprar' && ui.gaveta && ui.gaveta.id === 'item:pedra' && lojaEstado()) ui.loja.prat = 'pedras';   // "Comprar na Loja" da Pedra Negra
        ui.lojaParte = id; ui.lojaMsg = null; ui.item = null; ui.itemMsg = null; ui.gaveta = null;
        rerenderKeepScroll(); break;   // o foco volta ao botão da parte
      // ---- a Mochila: o filtro, "Ainda não tem" e os atalhos para onde o item se usa ----
      case 'moch-fin':
        if (ui.screen !== 'loja' || !MOCH_FIN.some(function (f) { return f.id === id; })) break;
        ui.moch.fin = id; rerenderKeepScroll(); break;
      case 'moch-falta':
        if (ui.screen !== 'loja') break;
        ui.moch.falta = !ui.moch.falta; rerenderKeepScroll(); break;
      case 'moch-ir': {
        if (ui.screen !== 'loja' || !state) break;
        var irP = String(id).split(':'), irDe = ui.gaveta ? ui.gaveta.de : irP[0] === 'pecas' && irP[1] ? { acao: 'gaveta-abrir', id: 'peca:' + irP[1] } : { acao: 'moch-ir', id: id };
        ui.moch.de = irDe;
        if (irP[0] === 'forja') {
          ui.forja = null;
          var irI = mochDef(irP[1]);
          if (irI && hasOwn(GD.GYMS, irI.gymId)) forjaUi().gym = irI.gymId;   // a Forja abre no ginásio do material
          go('forja');
        } else goMontaria(irP[0] === 'skills' ? irP[1] : state.activeId, irP[0] === 'skills' ? 'skills' : 'equip');
        break;
      }
      case 'item-comprar': {
        // nunca confia no botão: confere de novo pelas regras do Itens, depois de sincronizar com outras abas; um toque
        // recusado só diz o porquê (não grava nada, nem toca na sala aberta)
        if (ui.screen !== 'loja' || !hasOwn(GD.ITEMS, id)) break;
        var sI = state;
        persist();
        if (state !== sI) break;
        var hojeI = hojeDia(), itI = GD.ITEMS[id];
        var pI = IT.podeComprar(id, state.lojaItens, hojeI, state.gold, ouroLivre(), itemQtd(id));
        if (!pI.ok) {
          // a tela estava velha (outra aba, o dia virou): redesenha e diz o porquê como no botão indisponível
          recusaItem((b.closest('.gaveta') ? '.gaveta ' : '') + seletorDe(b), lojaMotivo(id, pI));
          break;
        }
        if (lojaPergunta(b, 'item-comprar', id, itI.price)) break;
        var antesI = clone(state);
        state.gold -= itI.price;
        state.mochila[id] += 1;
        state.lojaItens = IT.comprar(id, state.lojaItens, hojeI);
        var gI = gravaGasto(sI, antesI);
        if (gI === 'outra-aba') break;
        lojaAvisa('item', id, '+1 ' + itI.name + ' · agora tem ' + fmt(state.mochila[id]), gI === 'falhou');
        break;
      }
      // ---- Recompensa diária (o cartão do Rancho): o resgate no padrão do item-comprar e o "Ver os 7 dias" ----
      case 'diaria-resgatar': {
        // nunca confia no botão: sincroniza com outras abas, confere de novo pelo Itens com o dia deste instante, e o Ouro, os
        // itens e a diária vão numa gravação só; um toque recusado só diz o porquê (não grava nada)
        if (ui.screen !== 'rancho' || !ui.diariaAberta) break;
        var sD = state;
        persist();
        if (state !== sD) break;      // outra aba gravou depois: adoptExternal já levou ao Rancho com o save dela
        var hojeD = hojeDia();
        var rD = IT.resgatar(state.diaria, hojeD, diariaCabe);
        if (!rD || rD.cheia) {
          // a tela estava velha (o dia virou, voltou) ou a mochila está cheia: redesenha e diz o porquê
          var txtD = rD ? diariaCheiaTxt(rD.cheia) : 'A recompensa de hoje já foi resgatada. Volte amanhã.';
          rerenderKeepScroll();
          var bD = telaEl.querySelector('[data-acao="diaria-resgatar"]');
          if (bD && bD.getAttribute('data-motivo') === txtD) mostraMotivo(bD); else motivoVivo(txtD);
          break;
        }
        var antesD = clone(state);
        state.gold += rD.ouro;
        Object.keys(rD.itens).forEach(function (iid) {
          if (iid === 'redea') state.redeas += rD.itens[iid]; else state.mochila[iid] += rD.itens[iid];
        });
        state.diaria = rD.diaria;
        var gD = gravaGasto(sD, antesD);
        if (gD === 'outra-aba') break;
        if (gD === 'falhou') { ui.notice = FALHA_SALVAR; rerenderKeepScroll(); motivoVivo(FALHA_SALVAR); break; }
        ui.diariaVer = false;
        rerenderKeepScroll();
        var lD = telaEl.querySelector('.diaria-linha');   // o botão saiu: o foco fica no cartão de uma linha
        if (lD) { try { lD.focus({ preventScroll: true }); } catch (e3) { lD.focus(); } }
        motivoVivo('Você recebeu ' + premioTxt({ ouro: rD.ouro, itens: rD.itens }) + '.');
        break;
      }
      case 'diaria-fechar':
        diariaFecha(); break;
      case 'diaria-ver':
        if (ui.screen !== 'rancho' || !ui.diariaAberta) break;
        ui.diariaVer = !ui.diariaVer;
        rerenderKeepScroll(); break;   // o foco volta ao botão, agora com o aria-expanded novo
      // ---- Usar os itens (seção "Usar os itens"): nunca confia no botão; cada passo confere de novo com o estado atual ----
      case 'item-usar': {
        // da ficha do cavalo (data-mount), direto à confirmação, ou à escolha da skill no Cupom ("Trocar" já traz a skill em
        // data-skill). Pela Mochila o uso começa na ficha do item (lojaAbre)
        var uidU = b.getAttribute('data-mount'), skU = b.getAttribute('data-skill');
        if (!hasOwn(GD.ITEMS, id) || id === 'redea' || uidU == null || ui.screen !== 'montaria' || !ui.montaria || ui.montaria.uid !== uidU) break;
        var sU = state;
        persist();                    // tela velha (outra aba): adota o save mais novo antes de abrir o uso
        if (state !== sU) break;
        ui.itemMsg = null;
        var motU = itemQtd(id) < 1 ? 'Você não tem ' + GD.ITEMS[id].name + '.' : skU ? motivoUsoSkill(id, mountByUid(uidU), skU) : motivoUso(id, mountByUid(uidU));
        if (motU) { recusaItem(seletorDe(b), motU); break; }
        ui.montaria.rank = null;
        ui.item = { id: id, mountUid: uidU, skillId: skU || null, passo: id === 'cupom' && !skU ? 'skill' : 'confirma', origem: 'ficha' };
        itemPasso(); break;
      }
      case 'item-cavalo': {
        var FC = ui.item;
        if (!FC || FC.passo !== 'cavalo' || ui.screen !== 'loja') break;
        var sC = state;
        persist();                    // tela velha (outra aba): adota o save mais novo antes de abrir o uso
        if (state !== sC) break;
        var motCv = motivoUso(FC.id, mountByUid(id));
        if (motCv) { recusaItem(seletorDe(b), motCv); break; }
        if (FC.id === 'redea') {   // a Rédea nova: a seção Pontos do cavalo, com o bloco aberto e o foco no Redistribuir (o custo é o de sempre)
          ui.moch.de = ui.gaveta && ui.gaveta.de;
          goMontaria(id, 'status', true);
          var bRd = telaEl.querySelector('[data-acao="redistribuir"]');
          if (bRd) { try { bRd.focus({ preventScroll: true }); } catch (e1) { bRd.focus(); } if (bRd.scrollIntoView) bRd.scrollIntoView({ block: 'center' }); }
          break;
        }
        FC.mountUid = id; FC.aviso = ''; FC.passo = FC.id === 'cupom' ? 'skill' : 'confirma';
        itemPasso(); break;
      }
      case 'item-outro':   // "Usar outro": de volta à ficha do item, com os cavalos
        if (ui.screen !== 'loja' || !ui.item || ui.item.passo !== 'fim') break;
        ui.item = { id: ui.item.id, mountUid: null, skillId: null, passo: 'cavalo', origem: 'mochila' }; ui.itemMsg = null;
        mochPasso(); break;
      case 'item-skill': {
        var FS = ui.item;
        if (!FS || FS.passo !== 'skill' || FS.id !== 'cupom') break;
        var motSk = motivoUsoSkill('cupom', mountByUid(FS.mountUid), id);
        if (motSk) { recusaItem(seletorDe(b), motSk); break; }
        FS.skillId = id; FS.passo = 'confirma';
        itemPasso(); break;
      }
      case 'item-confirmar': {
        var FF = ui.item;
        if (!FF || FF.passo !== 'confirma') break;
        ui.itemMsg = null;
        var rU = usaItem(FF.id, FF.mountUid, FF.skillId);
        if (rU === 'outra-aba') break;   // o save de outra aba foi adotado e a tela já foi desenhada de novo
        if (rU !== 'ok') {               // recusado (o motivo fica no Confirmar apagado) ou a gravação falhou (nada mudou)
          if (rU === FALHA_SALVAR) ui.itemMsg = { passo: true, txt: rU };
          recusaItem('[data-acao="item-confirmar"]', rU); break;
        }
        if (FF.origem === 'mochila') { FF.passo = 'fim'; FF.txt = ui.itemMsg.txt; mochPasso(); motivoVivo(FF.txt); break; }
        ui.item = null;
        itemVolta(FF);
        motivoVivo(ui.itemMsg.txt);   // a região viva anuncia; o aviso fica na tela
        break;
      }
      case 'rank-subir': {
        // abre a confirmação (o antes e o depois, o custo); botão indisponível só diz o motivo
        var uidR = b.getAttribute('data-mount'), skR = b.getAttribute('data-skill');
        if (ui.screen !== 'montaria' || !ui.montaria || ui.montaria.uid !== uidR || ui.montaria.aba !== 'skills') break;
        var sR0 = state;
        persist();                    // tela velha (outra aba): adota o save mais novo antes de abrir
        if (state !== sR0) break;
        var mR = mountByUid(uidR), pR = mR ? IT.podeSubirRank(mR, skR, rankCtx(mR)) : null;
        if (!pR) break;
        ui.itemMsg = null;
        if (!pR.ok) { recusaItem(seletorDe(b), pR.motivo + '.'); break; }
        ui.item = null;
        ui.montaria.rank = { skillId: skR };
        itemPasso(); break;
      }
      case 'rank-confirmar': {
        var MR = ui.montaria;
        if (ui.screen !== 'montaria' || !MR || !MR.rank) break;
        ui.itemMsg = null;
        var skC = MR.rank.skillId, rR = sobeRank(MR.uid, skC);
        if (rR === 'outra-aba') break;
        if (rR !== 'ok') {
          if (rR === FALHA_SALVAR) ui.itemMsg = { passo: true, txt: rR };
          recusaItem('[data-acao="rank-confirmar"]', rR); break;
        }
        MR.rank = null;
        rankVolta(skC);
        motivoVivo(ui.itemMsg.txt);
        break;
      }
      case 'rank-cancelar': {
        if (!ui.montaria || !ui.montaria.rank) break;
        var skX = ui.montaria.rank.skillId;
        ui.montaria.rank = null; ui.itemMsg = null;
        rankVolta(skX); break;
      }
      case 'item-cancelar': {
        var FX = ui.item;
        if (!FX || mochEsc()) break;
        ui.item = null; ui.itemMsg = null;
        itemVolta(FX); break;
      }
      case 'loja-tab':
        if (!ui.loja || LOJA_TABS.indexOf(id) < 0) break;
        if (GR.SLOTS.indexOf(id) < 0) ui.loja.prat = id; else { ui.loja.prat = 'pecas'; ui.loja.slot = id; }
        ui.lojaMsg = null; ui.item = null; ui.itemMsg = null; ui.gaveta = null;
        rerenderKeepScroll(); break;
      case 'comprar': {
        // nunca confia no botão: confere catálogo, flag da loja e Ouro de novo
        if (!ui.loja) break;
        var sC = state;
        persist();                    // sincroniza com outras abas antes de debitar
        if (state !== sC) break;
        var pd = hasOwn(GD.GEAR, id) ? GD.GEAR[id] : null;
        if (!pd || !pd.shop || !(pd.price > 0) || !podeGastar(pd.price)) {
          recusaItem((b.closest('.gaveta') ? '.gaveta ' : '') + seletorDe(b), pd ? ouroSituacao(pd.price, pd.name).motivo : ''); break;
        }
        if (lojaPergunta(b, 'comprar', id, pd.price)) break;
        var antesC = clone(state);
        state.gold -= pd.price;
        newItem(id);
        var gC = gravaGasto(sC, antesC);
        if (gC === 'outra-aba') break;
        lojaAvisa('peca', id, 'Peça guardada: ' + pd.name, gC === 'falhou'); break;
      }
      case 'comprar-pedra': {
        var pn = id === '1' ? 1 : id === String(GE.stoneBundle) ? GE.stoneBundle : 0;
        if (!ui.loja || !pn) break;
        var sP = state;
        persist();
        if (state !== sP) break;
        var pc = pn * GE.stonePrice;
        if (!podeGastar(pc)) { recusaItem(seletorDe(b), ouroSituacao(pc, 'Pedra Negra ×' + pn).motivo); break; }
        var antesP = clone(state);
        state.gold -= pc;
        state.pedras += pn;
        var gP = gravaGasto(sP, antesP);
        if (gP === 'outra-aba') break;
        lojaAvisa('pedra', id, '+' + pn + (pn === 1 ? ' Pedra Negra' : ' Pedras Negras') + ' · agora tem ' + fmt(state.pedras), gP === 'falhou'); break;
      }
      case 'montaria':                // o nome no cartão do Estábulo: a ficha do cavalo mostrado, no menu
        goMontaria(id, null); break;
      case 'pasto-cavalo':            // um cavalo do pasto (na cena ou na barra de fichas): ele vem para a frente e troca de
        if (id === vitMostrado().uid) break;   // lugar com o da frente (nada é gravado); o foco fica no mesmo botão (o da
        vitMostra(id); break;                  // cena passa a nomear o cavalo que saiu da frente); a ficha do mostrado não faz nada
      case 'equipar-tela':            // "Equipar" da aba Correr e da largada
        goMontaria(id, 'equip'); break;
      case 'podio-aba':               // Pódio | Foto do palco do resultado
        if (ui.screen !== 'resultado' || (id !== 'podio' && id !== 'foto')) break;
        ui.podioAba = id;
        rerenderKeepScroll(); break;
      case 'resultado-aba':           // Chegada | Momentos do resultado
        if (ui.screen !== 'resultado' || !RESULTADO_ABAS.some(function (a) { return a.id === id; })) break;
        ui.resultAba = id;
        rerenderKeepScroll(); break;
      case 'montaria-aba':
        if (!ui.montaria || !montariaAbaValida(id)) break;
        if (id === ui.montaria.aba && rascunhoSoma(ui.montaria.rascunho)) break;   // a seção já aberta: o rascunho fica
        fichaSaida(acaoClicada, id); break;
      case 'ficha-cavalo':            // as setas da cena: o cavalo anterior (-1) ou o próximo (1)
        if (!ui.montaria || (id !== '-1' && id !== '1')) break;
        fichaSaida(acaoClicada, id); break;
      case 'ficha-toque': {           // o cavalo da cena: ele baixa a cabeça e pasta (só o desenho)
        var cvT = telaEl.querySelector('canvas[data-ficha-cena]');
        if (cvT && cvT.__ficha) cvT.__ficha.toque();
        break;
      }
      case 'montaria-fechar':         // a seção aberta fecha: volta o menu da ficha
      case 'montaria-voltar':
        if (ui.montaria) fichaSaida(acaoClicada, null);
        break;
      case 'ficha-sair-sim': {        // "Descartar": a saída guardada, como se não houvesse rascunho
        var sF = ui.montaria && ui.montaria.sair;
        if (!sF) break;
        ui.montaria.rascunho = null; ui.montaria.sair = null;
        fichaSai(sF.acao, sF.id); break;
      }
      case 'ficha-sair-nao': {        // "Manter rascunho": o foco volta ao botão que pediu a saída (no voltar do aparelho, o ✕)
        var nF = ui.montaria && ui.montaria.sair;
        if (!nF) break;
        ui.montaria.sair = null;
        rerenderKeepScroll(); focusAction(nF.acao === 'aparelho' ? 'montaria-fechar' : nF.acao, nF.id); break;
      }
      case 'ponto-passo': {           // "por toque": ×1, ×5 ou ×10 (data-n); só a tela muda
        var np = Number(b.getAttribute('data-n'));
        if (!ui.montaria || ui.montaria.aba !== 'status' || BUILD_PASSOS.indexOf(np) < 0) break;
        ui.montaria.passo = np;
        rerenderKeepScroll(); break;
      }
      case 'ficha-recolhe': {         // Pontos: os itens e o Redistribuir (fechar desarma o 1º toque dele); Peças: "Como funciona"
        var MB = ui.montaria, naPecas = !!MB && MB.aba === 'equip';
        if (!MB || (!naPecas && MB.aba !== 'status')) break;
        if (naPecas) MB.como = !MB.como;
        else { MB.recolhe = !MB.recolhe; MB.confirmaRedist = false; }
        rerenderKeepScroll();
        var blR = telaEl.querySelector('.ficha-recolhe');   // aberto no pé da gaveta: o corpo rola o mínimo para ele aparecer
        if ((naPecas ? MB.como : MB.recolhe) && blR && blR.scrollIntoView) blR.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'ponto-mais': {
        // +1, +5 ou +10 (data-n): soma exatamente N ao rascunho, ou nada
        var pm = ui.montaria ? mountByUid(ui.montaria.uid) : null, pn = Number(b.getAttribute('data-n'));
        if (!pm || ui.montaria.aba !== 'status' || STAT_KEYS.indexOf(id) < 0 || BUILD_PASSOS.indexOf(pn) < 0 || ui.montaria.sair) break;   // só na aba Status
        var pr2 = rascunhoMaisN(ui.montaria.rascunho, id, pn);
        if (!rascunhoOk(pm, pr2) || !travaPontos(pm, allocComRascunho(pm, pr2)).ok) break;   // nunca confia no botão
        ui.montaria.rascunho = pr2; ui.montaria.confirmaPontos = false; ui.montaria.pontosMsg = null; ui.montaria.confirmaRedist = false;
        rerenderKeepScroll();   // o +N que ficou indisponível (aria-disabled) continua no lugar: o foco volta para ele
        break;
      }
      case 'pontos-sugerir': {
        // "Distribuir sugerido": a build dos bots a partir dos pontos gravados + o rascunho; ainda pede o Confirmar
        var MS = ui.montaria, sm = MS ? mountByUid(MS.uid) : null;
        if (!sm || MS.aba !== 'status' || MS.sair) break;   // só na aba Status
        var rs0 = MS.rascunho && rascunhoOk(sm, MS.rascunho) ? MS.rascunho : null;
        var rs1 = rascunhoSugerido(sm, rs0);
        if (rascunhoSoma(rs1) <= rascunhoSoma(rs0) || !rascunhoOk(sm, rs1)) break;   // nada a somar (nunca confia no botão)
        MS.rascunho = rs1; MS.confirmaPontos = false; MS.pontosMsg = null; MS.confirmaRedist = false;
        rerenderKeepScroll();   // o "Distribuir sugerido" indisponível (aria-disabled) continua no lugar: o foco volta para ele
        break;
      }
      case 'pontos-desfazer':
        if (!ui.montaria || ui.montaria.sair) break;
        ui.montaria.rascunho = null; ui.montaria.confirmaPontos = false; ui.montaria.pontosMsg = null; ui.montaria.confirmaRedist = false;
        rerenderKeepScroll(); focusAction('ponto-mais', 'vel'); break;
      case 'pontos-confirmar': {
        var MQ = ui.montaria, cq = MQ ? mountByUid(MQ.uid) : null;
        if (!cq || MQ.aba !== 'status' || MQ.sair || !rascunhoSoma(MQ.rascunho)) break;   // só na aba Status
        MQ.confirmaRedist = false;
        // nunca confia no botão: com páreo aberto, um rascunho acima do Poder da sala não arma nem grava (RF3)
        if (!rascunhoOk(cq, MQ.rascunho) || !travaPontos(cq, allocComRascunho(cq, MQ.rascunho)).ok) { MQ.confirmaPontos = false; rerenderKeepScroll(); break; }
        if (!MQ.confirmaPontos) {   // primeiro toque: só o aviso de como mudar depois (Redistribuir)
          MQ.confirmaPontos = true; MQ.pontosMsg = null;
          rerenderKeepScroll(); focusAction('pontos-confirmar'); break;
        }
        MQ.confirmaPontos = false;
        var sQ = state;
        persist();                    // sincroniza com outras abas antes de gravar
        if (state !== sQ) break;      // save mais novo adotado: adoptExternal já navegou
        cq = mountByUid(MQ.uid);
        var rq = MQ.rascunho;
        MQ.rascunho = null;
        if (!cq || !rascunhoOk(cq, rq) || !travaPontos(cq, allocComRascunho(cq, rq)).ok) {
          MQ.pontosMsg = 'Os pontos não cabem mais nesta montaria; o rascunho foi descartado.';
          rerenderKeepScroll(); break;
        }
        var antesQ = clone(state);
        cq.alloc = allocComRascunho(cq, rq);
        var gQ = gravaGasto(sQ, antesQ);
        if (gQ === 'outra-aba') break;
        // gravação que falhou: o rascunho volta (o jogador só toca "Confirmar" de novo, o aviso já foi dado)
        if (gQ === 'falhou') { MQ.rascunho = rq; MQ.confirmaPontos = true; }
        MQ.pontosMsg = gQ === 'falhou' ? FALHA_SALVAR : 'Pontos distribuídos.';
        rerenderKeepScroll(); break;
      }
      case 'redistribuir': {
        // 1º toque: o texto do que vai gastar; 2º toque: devolve os pontos e grava (Rédea ou a grátis na mesma gravação)
        var MR = ui.montaria, rm = MR ? mountByUid(MR.uid) : null;
        if (!rm || MR.aba !== 'status') break;   // só na aba Status
        if (!podeRedistribuir(rm).ok) { MR.confirmaRedist = false; rerenderKeepScroll(); break; }   // nunca confia no botão
        if (!MR.confirmaRedist) {
          MR.confirmaRedist = true; MR.confirmaPontos = false; MR.pontosMsg = null;
          rerenderKeepScroll(); focusAction('redistribuir'); break;
        }
        MR.confirmaRedist = false;
        var sR = state;
        persist();                    // sincroniza com outras abas antes de gravar
        if (state !== sR) break;      // save mais novo adotado: adoptExternal já navegou
        rm = mountByUid(MR.uid);
        var podeR = rm ? podeRedistribuir(rm) : null;
        if (!podeR || !podeR.ok) {
          MR.pontosMsg = 'Não deu para redistribuir: ' + (podeR ? podeR.motivo : 'a montaria não está mais no estábulo.');
          rerenderKeepScroll(); break;
        }
        var antesR = clone(state), rqR = MR.rascunho;
        if (podeR.custo === 'gratis') rm.respecFree = false; else state.redeas -= 1;
        rm.alloc = zeroAlloc();
        MR.rascunho = null; MR.confirmaPontos = false;
        var gR = gravaGasto(sR, antesR);
        if (gR === 'outra-aba') break;
        // gravação que falhou: nada mudou (state voltou ao de antes); o 1º toque continua valendo, como no Confirmar
        if (gR === 'falhou') { MR.rascunho = rqR; MR.confirmaRedist = true; }
        MR.pontosMsg = gR === 'falhou' ? FALHA_SALVAR : 'Pontos devolvidos: distribua de novo.';
        rerenderKeepScroll();
        if (!telaEl.contains(document.activeElement)) focusAction('ponto-mais', 'vel');   // o botão sumiu (sem pontos)
        break;
      }
      // ---- Ginásios (aba Expedição): abrir a trilha, abrir o detalhe da etapa próxima, voltar ----
      case 'ginasio-abrir': {
        if (!state || ui.screen !== 'expedicao' || !hasOwn(GD.GYMS, id) || viagemSegura()) break;
        if (!ginAberto(id)) {   // fechado: não viaja; o cartão embaixo diz o motivo
          ui.exp = { sel: id }; motivoVivo(ginFechadoTxt(id));
          rerenderKeepScroll(); focusAction('ginasio-abrir', id); break;
        }
        var abreGin = function () { ui.gym = { id: id, etapa: null, time: [], res: null, msg: null }; go('ginasio'); };
        if (MP && !reduced() && mapaArte.mundo && naTela(telaEl.querySelector('canvas[data-mapa-mundo]'))) { comecaViagem('entra', id, 'expedicao', abreGin, null); break; }
        abreGin();
        break;
      }
      // o cartão da ilha: "Ir para a vez" (sai do ginásio fechado) e "Montar o time" (o preparo do próximo desafio, direto)
      case 'exp-vez':
        if (ui.screen !== 'expedicao' || viagemSegura()) break;
        ui.exp = null; rerenderKeepScroll(); expMostraVez(); focusAction('exp-proximo', null); break;
      case 'exp-proximo': {
        var pX = state && ui.screen === 'expedicao' && !viagemSegura() ? expProximo() : null;
        if (!pX || !ginModo(pX.gymId, pX.etapa).pode) break;
        ui.gym = { id: pX.gymId, etapa: pX.etapa, time: [], res: null, msg: null };
        ginPoeTime(ui.gym, ginTimeSugerido(pX.gymId, pX.etapa));
        go('ginasio'); break;
      }
      // a parada tocada: só escolhe (o cartão dela muda); "Ir para a vez" volta à próxima
      case 'ginasio-parada':
      case 'ginasio-vez': {
        var gPa = ui.gym, iPa = acaoClicada === 'ginasio-vez' ? -1 : Number(id);
        if (ui.screen !== 'ginasio' || !gPa || gPa.etapa !== null || gPa.res || viagemSegura()) break;
        gPa.sel = iPa >= 0 ? iPa : undefined;
        rerenderKeepScroll();
        // no celular volta ao topo antes: só rola a parada que precisa, e o "‹ Ilha" não fica cortado à toa
        if (!colunaFixa() && telaEl.querySelector('.mapa-alvo--vez')) window.scrollTo(0, 0);
        expMostraVez();
        if (iPa < 0) focusAction('ginasio-etapa', null); else motivoVivo(telaEl.querySelector('.exp-cartao').textContent);
        break;
      }
      case 'ginasio-etapa': {
        // só abre o que o módulo deixa hoje (ginModo): a etapa próxima ou a revanche do líder livre hoje (o aria-disabled só
        // avisa: confere de novo pelo progresso salvo e pelo dia)
        var gE = ui.gym, iE = Number(id);
        if (ui.screen !== 'ginasio' || !gE || gE.etapa !== null || !(iE >= 0 && iE < ginEtapasTotal(gE.id)) || !ginModo(gE.id, iE).pode) break;
        gE.etapa = iE; ginPoeTime(gE, ginTimeSugerido(gE.id, iE)); gE.res = null; gE.msg = null;   // o preparo abre com o time sugerido
        go('ginasio'); break;
      }
      // o time do preparo: tocar põe no fim, tocar de novo tira (os de trás sobem). Confere de novo: o cavalo existe, não está
      // preso na sala aberta e cabe no time (o aria-disabled só avisa)
      case 'ginasio-time': {
        var gT = ui.gym, mT = mountByUid(id);
        if (ui.screen !== 'ginasio' || !gT || gT.etapa === null || gT.res || !mT) break;
        var pT = gT.time.indexOf(id);
        if (pT >= 0) gT.time.splice(pT, 1);
        else if (!ginPreso(mT) && gT.time.length < ginLimite(gT.id, gT.etapa)) gT.time.push(id);
        else break;
        gT.msg = null;
        rerenderKeepScroll(); break;
      }
      case 'ginasio-sugerir': {
        var gSg = ui.gym;
        if (ui.screen !== 'ginasio' || !gSg || gSg.etapa === null || gSg.res) break;
        ginPoeTime(gSg, ginTimeSugerido(gSg.id, gSg.etapa)); gSg.msg = null;
        rerenderKeepScroll(); break;
      }
      case 'ginasio-desafiar': {
        var gDf = ui.gym;
        if (ui.screen !== 'ginasio' || !gDf || gDf.etapa === null || gDf.res) break;
        var rDf = desafia(gDf.id, gDf.etapa, gDf.time.slice());
        if (rDf === 'ok') {
          // tudo já gravado: a tela do duelo e a corrida, um a um, e depois o resultado
          ginDesafio(0);
          break;
        }
        var bDf;
        if (rDf === 'outra-aba') {
          // o save da outra aba já foi adotado e a tela, desenhada de novo: diz por que o "Desafiar" ficou apagado, se ficou
          bDf = telaEl.querySelector('[data-acao="ginasio-desafiar"]');
          if (bDf && bDf.getAttribute('aria-disabled') === 'true') mostraMotivo(bDf);
          break;
        }
        if (ui.gym) ui.gym.msg = rDf === FALHA_SALVAR ? FALHA_SALVAR : null;
        rerenderKeepScroll();
        bDf = telaEl.querySelector('[data-acao="ginasio-desafiar"]');
        if (bDf && bDf.getAttribute('data-motivo') === rDf) mostraMotivo(bDf); else motivoVivo(rDf);
        break;
      }
      // os botões do resultado: "Receber" (a insígnia), "Próximo" (o preparo da etapa que abriu, com o time sugerido), "Trocar o
      // time" (o preparo com o mesmo time, só os cavalos que ainda podem entrar) e "Voltar à trilha"
      case 'ginasio-resumo': {
        var gR2 = ui.gym;
        if (ui.screen !== 'ginasio' || !gR2 || !gR2.res) break;
        if (gR2.passo) { if (id === 'insignia') voltaDaSubtela(); break; }
        var pR2 = id === 'proximo' ? ginProxima(gR2.res) : null;
        if (pR2 && ginModo(pR2.gymId, pR2.etapa).pode) {
          ui.gym = { id: pR2.gymId, etapa: pR2.etapa, time: [], res: null, msg: null };
          ginPoeTime(ui.gym, ginTimeSugerido(pR2.gymId, pR2.etapa));
          go('ginasio');
        } else if (id === 'denovo' && !gR2.res.venceu && !gR2.res.revanche && gR2.etapa === ginProgresso(gR2.id)) {
          ginPoeTime(gR2, gR2.res.cavalos.map(function (c) { return c.uid; }).filter(function (u) { var m = mountByUid(u); return !!m && !ginPreso(m); }));
          gR2.res = null; gR2.msg = null;
          go('ginasio');
        } else if (id === 'trilha' || id === 'denovo' || id === 'proximo') voltaDaSubtela();
        break;
      }
      // a tela do duelo: "Largar" (o duelo k na tela de corrida)
      case 'ginasio-comecar': {
        var gCm = ui.gym, vCm = gCm && gCm.ver;
        if (ui.screen !== 'desafio' || !vCm || !gCm.res || !gCm.res.duelos[vCm.k]) break;
        ginAssiste(vCm.k);
        break;
      }
      case 'ginasio-pular-tudo':
        if ((ui.screen === 'corrida' || ui.screen === 'desafio') && ui.gym && ui.gym.ver &&
          !(ui.screen === 'corrida' && e.detail >= 2 && horaDoToque(e) - corridaDesde < PULAR_GUARDA_MS)) ginPulaTudo();   // o 2º toque do "Largar" (ver PULAR_GUARDA_MS)
        break;
      case 'ginasio-voltar': {
        if (viagemSegura()) break;
        // da trilha para o mapa: a viagem de volta (do detalhe, do preparo e do resumo, a volta é direta, como antes)
        var gV = ui.gym;
        if (MP && !reduced() && ui.screen === 'ginasio' && gV && gV.etapa === null && !gV.res && mapaArte.trilhas[gV.id] && temMapaMundo() &&
          naTela(telaEl.querySelector('canvas[data-mapa]'))) { comecaViagem('sai', gV.id, 'ginasio', voltaDaSubtela, null); break; }
        voltaDaSubtela(); break;
      }
      case 'perfil-voltar':
      case 'haras-voltar':
        voltaDaSubtela(); break;
      case 'rancho-predio':           // um prédio do Rancho (data-id): a tela dele
        if (state && ui.screen === 'rancho') ranchoAbre(id);
        break;
      case 'equip-slot':
        if (!ui.montaria || GR.SLOTS.indexOf(id) < 0) break;
        ui.montaria.equip.slot = ui.montaria.equip.slot === id ? null : id;
        ui.montaria.equip.confirm = null; ui.montaria.equip.msg = null;
        rerenderKeepScroll(); break;
      case 'equipar': {
        var qm = ui.montaria ? mountByUid(ui.montaria.uid) : null;
        var qi = itemByUid(id), qd = qi ? GR.piece(qi.id) : null;
        if (!qm || !qd || isEquipped(id)) break;
        var qe = equipWith(qm, qd.slot, id);
        ui.montaria.equip.confirm = null; ui.montaria.equip.msg = null;
        qm.equip = qe; persist();
        rerenderKeepScroll(); break;
      }
      case 'tirar': {
        var tm = ui.montaria ? mountByUid(ui.montaria.uid) : null;
        if (!tm || GR.SLOTS.indexOf(id) < 0 || !tm.equip || !tm.equip[id]) break;
        var te = equipWith(tm, id, null);
        ui.montaria.equip.confirm = null; ui.montaria.equip.msg = null;
        tm.equip = te; persist();
        rerenderKeepScroll(); break;
      }
      case 'melhorar': {
        var mi0 = itemByUid(id);
        if (!ui.montaria || !mi0 || !GR.enhanceOdds(mi0.plus)) break;
        ui.montaria.equip.confirm = id; ui.montaria.equip.msg = null;
        rerenderKeepScroll(); focusAction('melhorar-nao', id); break;
      }
      case 'reforjar': {
        if (!ui.montaria || !itemByUid(id) || !(itemByUid(id).linhas || []).length) break;
        var Qr = ui.montaria.equip, aberto = Qr.reforja && Qr.reforja.uid === id;
        Qr.reforja = aberto ? null : { uid: id, linha: itemByUid(id).linhas.length === 1 ? 0 : null, selo: false };
        Qr.confirm = null; Qr.msg = null;
        rerenderKeepScroll(); focusAction(aberto ? 'reforjar' : 'reforja-nao', id); break;
      }
      case 'reforja-linha': {
        var pl = String(id).split(':'), il = Number(pl[1]), itl = ui.montaria ? itemByUid(pl[0]) : null, Ql = ui.montaria && ui.montaria.equip.reforja;
        if (!itl || !Ql || Ql.uid !== pl[0] || !(il >= 0 && il < (itl.linhas || []).length) || il !== Math.floor(il)) break;
        Ql.linha = il;
        rerenderKeepScroll(); focusAction('reforja-linha', id); break;
      }
      case 'reforja-selo': {
        var Qs = ui.montaria && ui.montaria.equip.reforja;
        if (!Qs || Qs.uid !== id) break;
        Qs.selo = !Qs.selo;
        rerenderKeepScroll(); focusAction('reforja-selo', id); break;
      }
      case 'reforja-sim':
        if (!ui.montaria || !ui.montaria.equip.reforja) break;
        ui.montaria.equip.msg = null;
        reforjaFaz(id);
        if (state && ui.montaria) { rerenderKeepScroll(); focusAction('reforja-sim', id); }
        break;
      case 'reforja-nao':
        if (!ui.montaria) break;
        ui.montaria.equip.reforja = null;
        rerenderKeepScroll(); focusAction('reforjar', id); break;
      case 'melhorar-nao':
        if (ui.montaria) ui.montaria.equip.confirm = null;
        rerenderKeepScroll(); focusAction('melhorar', id); break;
      case 'melhorar-sim': {
        if (!ui.montaria || ui.montaria.equip.confirm !== id) break;
        ui.montaria.equip.confirm = null;
        var sM = state;
        persist();                    // sincroniza com outras abas antes de debitar
        if (state !== sM) break;      // save mais novo adotado: adoptExternal já navegou
        var mi = itemByUid(id);
        var mo = mi ? GR.enhanceOdds(mi.plus) : null;
        if (!mo || state.pedras < mo.cost) { rerenderKeepScroll(); break; }
        // paga antes de ver: debita as pedras e avança o contador, só então sorteia (um sorteio por tentativa)
        var antesM = clone(state);
        state.pedras -= mo.cost;
        var mc = state.enhanceCounter;
        state.enhanceCounter += 1;
        var mr = GR.enhance(mi, state.seedBase, mc);
        var mAntes = mi.plus;
        mi.plus = mr.plus;
        var gM = gravaGasto(sM, antesM);
        if (gM === 'outra-aba') break;
        if (gM === 'falhou') { ui.montaria.equip.msg = FALHA_SALVAR; rerenderKeepScroll(); break; }
        var mNome = GR.piece(mi.id).name;
        ui.montaria.equip.msg = mr.success ? 'Sucesso! ' + mNome + ' agora é +' + mr.plus
          : mr.plus < mAntes ? 'Falhou e ' + mNome + ' caiu para +' + mr.plus : 'Falhou. ' + mNome + ' continua +' + mr.plus;
        rerenderKeepScroll(); focusAction('melhorar', id); break;
      }
      case 'vender': {
        if (!ui.montaria) break;
        var sV = state;
        persist();
        if (state !== sV) break;
        var vi = itemByUid(id);
        if (!vi || isEquipped(id)) { rerenderKeepScroll(); break; }
        var vp = precoVenda(vi), antesV = clone(state);
        state.gold += vp;
        state.items = state.items.filter(function (x) { return x.uid !== id; });
        var gV = gravaGasto(sV, antesV);
        if (gV === 'outra-aba') break;
        if (gV === 'falhou') { ui.montaria.equip.msg = FALHA_SALVAR; rerenderKeepScroll(); break; }
        ui.montaria.equip.undo = { item: vi, price: vp };
        ui.montaria.equip.confirm = null;
        ui.montaria.equip.msg = vp ? 'Vendida por ' + fmt(vp) + ' de Ouro' : 'Peça descartada.';
        rerenderKeepScroll(); focusAction('vender-desfazer'); break;
      }
      case 'vender-desfazer': {
        if (!ui.montaria || !ui.montaria.equip.undo) break;
        var un = ui.montaria.equip.undo;
        var sU = state;
        persist();
        if (state !== sU) break;
        ui.montaria.equip.undo = null;
        if (!podeGastar(un.price)) { ui.montaria.equip.msg = state.gold >= un.price ? reservaTxt() + '.' : 'Sem Ouro para desfazer a venda.'; rerenderKeepScroll(); break; }
        if (itemByUid(un.item.uid)) { rerenderKeepScroll(); break; }
        var antesU = clone(state);
        state.items.push(un.item);
        state.gold -= un.price;
        var gU = gravaGasto(sU, antesU);
        if (gU === 'outra-aba') break;
        if (gU === 'falhou') { ui.montaria.equip.undo = un; ui.montaria.equip.msg = FALHA_SALVAR; rerenderKeepScroll(); break; }
        ui.montaria.equip.msg = 'Venda desfeita: ' + GR.piece(un.item.id).name + ' voltou ao inventário';
        rerenderKeepScroll(); break;
      }
      case 'escolher':
        escolheInicial(id); break;
      // Entrada P1 (D1 a D4): a tela inicial
      case 'inicial-marca':
        iniMarca(id, false); break;
      case 'inicial-detalhes':
        ui.iniDetalhes = id; rerenderKeepScroll();
        (function () { var t = document.getElementById('ini-det-t'); if (t) { try { t.focus({ preventScroll: true }); } catch (e3) { t.focus(); } } })();
        break;
      case 'inicial-fechar': {
        var era = ui.iniDetalhes;
        ui.iniDetalhes = null; rerenderKeepScroll(); focusAction('inicial-detalhes', era); break;
      }
      case 'inicial-ajustes':
        ui.iniAjustes = !ui.iniAjustes; rerenderKeepScroll(); focusAction('inicial-ajustes'); break;
      case 'joquei-padrao':
      case 'joquei-capacete': {
        if (!state) break;
        var campoJ = b.getAttribute('data-acao') === 'joquei-padrao' ? 'padrao' : 'capacete';
        var vJ = b.getAttribute('data-v');
        var novoJ = validJoquei(joqueiDoJogador());
        novoJ[campoJ] = vJ;
        if (validJoquei(novoJ)[campoJ] !== (campoJ === 'capacete' ? String(vJ).toLowerCase() : vJ)) break;   // valor fora das listas
        novoJ = validJoquei(novoJ);
        var sJ = state, antesJ = clone(state);
        state.joquei = novoJ;
        var gJ = gravaGasto(sJ, antesJ);
        if (gJ === 'outra-aba') break;
        if (gJ === 'falhou') ui.notice = FALHA_SALVAR;
        rerenderKeepScroll(); break;
      }
      case 'motion':
        if (MOTIONS.indexOf(id) < 0) break;
        if (!state) {   // os Ajustes da 1ª tela (D4): na chave própria de antes do save, que passa para o save novo ao escolher
          ui.motionKeep = id; guardaMotionKeep(id); syncMotionClass(); rerenderKeepScroll(); focusAction('motion', id); break;
        }
        state.settings = { motion: id };
        persist(); syncMotionClass(); rerenderKeepScroll(); break;
      case 'tier':
        if (state.pending) break;
        state.tier = Number(id); persist(); rerenderKeepScroll(); break;
      case 'procurar':
        if (!state.pending && state.gold < MIN_ENTRY) { rerenderKeepScroll(); break; }
        startLobby(false); break;
      case 'treino':
        startLobby(true); break;
      case 'voltar':
        go('correr'); break;
      case 'largar':
        largar(ui.lobby, false); break;
      case 'resultado-pontos':
        if (ui.result) goMontaria(ui.result.uid || state.activeId, 'status');
        break;
      case 'prep-trocar':
        if (ui.screen === 'largada') prepTrocar(id);
        break;
      case 'vel':
        if (raceView) raceView.setSpeed(Number(id));
        Array.prototype.forEach.call(telaEl.querySelectorAll('[data-acao="vel"]'), function (x) {
          x.setAttribute('aria-pressed', String(x === b));
        });
        break;
      // ---- treino AFK ----
      case 'afk-abrir':
        if (state) afkAbre();
        break;
      case 'afk-voltar':
      case 'bestiario-voltar':
      case 'forja-voltar':
      case 'afk-esc-voltar':
        if (ui.screen === 'afk' || ui.screen === 'bestiario' || ui.screen === 'forja') voltaDaSubtela();
        break;
      // ---- forja ----
      case 'forja-abrir':
        if (!state) break;
        ui.tab = 'expedicao'; ui.forja = null; forjaUi();
        go('forja'); break;
      case 'forja-gym':
        if (ui.screen !== 'forja' || !hasOwn(GD.GYMS, id)) break;
        forjaUi().gym = id; ui.forja.confirma = null; ui.forja.msg = null;
        rerenderKeepScroll(); focusAction('forja-gym', id); break;
      case 'forja-slot':
        if (ui.screen !== 'forja' || GD.GEAR_SLOTS.indexOf(id) < 0) break;
        forjaUi().slot = id; ui.forja.confirma = null; ui.forja.msg = null;
        rerenderKeepScroll(); focusAction('forja-slot', id); break;
      case 'forja-receita':
        if (ui.screen !== 'forja' || FJ.RECEITAS.indexOf(id) < 0) break;
        forjaUi().rec = id; ui.forja.confirma = null; ui.forja.msg = null;
        rerenderKeepScroll(); focusAction('forja-receita', id); break;
      case 'forja-fazer':
        if (ui.screen !== 'forja' || FJ.RECEITAS.indexOf(id) < 0 || forjaUi().rec !== id) break;
        ui.forja.msg = null;
        if (FJ.ehPeca(id)) { ui.forja.confirma = id; rerenderKeepScroll(); focusAction('forja-confirmar', id); forjaPediu = performance.now(); break; }   // a peça sorteia as linhas: pede confirmação
        forjaFaz(id); forjaMostra(id);
        break;
      case 'forja-confirmar':
        if (ui.screen !== 'forja' || !FJ.ehPeca(id) || forjaUi().confirma !== id) break;
        forjaFaz(id); forjaMostra(id);
        break;
      case 'forja-cancelar':
        if (ui.screen !== 'forja') break;
        forjaUi().confirma = null; rerenderKeepScroll(); focusAction('forja-fazer', id); break;
      case 'afk-resumo-ok':
        if (ui.screen !== 'afk') break;
        afkUi().resumo = null; rerenderKeepScroll(); break;
      case 'afk-treinar': {   // da trilha do ginásio: "<ginásio>:<etapa>"
        var pt = String(id).split(':');
        if (!state || !afkEscolhe(pt[0], Number(pt[1]), null)) { rerenderKeepScroll(); break; }
        ui.tab = 'expedicao';
        go('afk'); break;
      }
      case 'afk-escolher': {   // de uma vaga (livre: escolher; ocupada: trocar)
        if (ui.screen !== 'afk') break;
        var ve = Number(id);
        if (!state.afk.vagas[ve] || !afkEscolhe(null, null, ve)) { rerenderKeepScroll(); break; }
        go('afk'); break;
      }
      case 'afk-esc-aba':
        if (ui.screen !== 'afk' || !ui.afk || !ui.afk.escolha || !hasOwn(GD.GYMS, id)) break;
        ui.afk.escolha.aba = id; rerenderKeepScroll(); break;
      case 'afk-esc-fase':
      case 'afk-esc-dif':
      case 'afk-esc-vaga':
      case 'afk-esc-cavalo': {
        var Es = ui.afk && ui.afk.escolha;
        if (ui.screen !== 'afk' || !Es) break;
        if (acaoClicada === 'afk-esc-fase') { var pf = String(id).split(':'); if (AF.faseId(pf[0], Number(pf[1]), 'normal') && Number(pf[1]) < state.ginasios[pf[0]].etapa) { Es.gymId = pf[0]; Es.etapa = Number(pf[1]); Es.passo = 2; Es.msg = null; afkEscolhaAjusta(); go('afk'); } break; }
        if (acaoClicada === 'afk-esc-dif') { if (AF.liberada(AF.faseId(Es.gymId, Es.etapa, id), state.ginasios, state.afk.vitorias)) Es.dif = id; }
        else if (acaoClicada === 'afk-esc-vaga') { if (state.afk.vagas[Number(id)]) Es.vaga = Number(id); }
        else if (mountByUid(id)) Es.uid = id;
        Es.msg = null;
        afkEscolhaAjusta();
        rerenderKeepScroll(); break;
      }
      case 'afk-esc-comecar':
        if (ui.screen === 'afk' && ui.afk && ui.afk.escolha) afkComeca();
        break;
      case 'afk-assistir':
        if (ui.screen === 'afk') { afkUi().msg = null; afkAssiste(Number(id)); }
        break;
      case 'afk-outra':
        if (ui.screen === 'corrida' && ui.afk && ui.afk.ver) afkOutra();
        break;
      case 'afk-tirar': {
        if (ui.screen !== 'afk') break;
        var sTi = state;
        persist();
        if (state !== sTi) break;
        var antesTi = clone(state), semV = AF.esvaziar(state.afk, Number(id));
        if (!semV) break;
        state.afk = semV;
        var gTi = gravaGasto(sTi, antesTi);
        if (gTi === 'outra-aba') break;
        delete afkUi().vivo[Number(id)]; afkUi().ult[Number(id)] = null;
        afkUi().msg = gTi === 'ok' ? null : FALHA_SALVAR;
        ui.gaveta = null;
        rerenderKeepScroll();
        if (gTi === 'ok') focusAction('afk-escolher', id);
        break;
      }
      case 'afk-comprar': {
        if (ui.screen !== 'afk') break;
        var sCv = state;
        persist();
        if (state !== sCv) break;
        var pcv = AF.podeComprarVaga(state.afk.vagas.length, ouroLivre());
        if (!pcv.ok) { rerenderKeepScroll(); break; }
        var antesCv = clone(state);
        state.gold -= pcv.preco;
        state.afk = AF.comprarVaga(state.afk);
        var gCv = gravaGasto(sCv, antesCv);
        if (gCv === 'outra-aba') break;
        afkUi().msg = gCv === 'ok' ? null : FALHA_SALVAR;
        rerenderKeepScroll();
        if (gCv === 'ok') focusAction('afk-escolher', String(state.afk.vagas.length - 1));
        break;
      }
      case 'afk-coletar':
      case 'afk-coletar-sim': {
        if (ui.screen !== 'afk') break;
        var Uc = afkUi(), prev = afkPrevia();
        if (AF.bauVazioE(state.afk.bau)) break;
        // com perdas, o 1º toque só pede a confirmação
        if (acaoClicada === 'afk-coletar' && (Object.keys(prev.perdidos).length || prev.xpDescartado)) {
          // a confirmação fica na gaveta do baú, com o foco em "Cancelar"
          if (!ui.gaveta || ui.gaveta.id !== 'afk-bau') gavetaAbre('afk-bau', { acao: 'afk-coletar', id: null });
          Uc.confirmaPerda = true; Uc.coleta = null; rerenderKeepScroll(); focusAction('afk-coletar-nao', null);
          break;
        }
        var rc = afkColeta();
        if (rc === 'outra-aba') break;
        if (rc !== 'ok') Uc.msg = FALHA_SALVAR;
        ui.gaveta = null;   // o resultado aparece na placa do baú
        rerenderKeepScroll();
        // A5: com o baú vazio o botão some; o foco vai ao título do Baú (com o resumo da coleta)
        if (telaEl.querySelector('[data-acao="afk-coletar"]')) focusAction('afk-coletar', null);
        else { var tBau = telaEl.querySelector('#t-afk-bau'); if (tBau) { try { tBau.focus({ preventScroll: true }); } catch (e) { tBau.focus(); } } }
        break;
      }
      case 'afk-coletar-nao':   // o foco volta ao "Coletar tudo" do topo, como estava antes do 1º toque
        if (ui.screen !== 'afk') break;
        afkUi().confirmaPerda = false;
        if (ui.gaveta && ui.gaveta.de && ui.gaveta.de.acao === 'afk-coletar') { gavetaFecha(); break; }
        rerenderKeepScroll(); focusAction('afk-coletar', null); break;
      case 'bestiario-abrir':
        if (!state) break;
        ui.tab = 'expedicao'; ui.bestiario = { gym: GD.GYM_ORDER[0] };
        go('bestiario'); break;
      case 'bestiario-gym':
        if (ui.screen !== 'bestiario' || !hasOwn(GD.GYMS, id)) break;
        ui.bestiario = { gym: id }; rerenderKeepScroll(); break;
      // ---- comidas (Mochila): o toque no cavalo já dá (a Aveia não pede cavalo), sem confirmação, como no Alimentar ----
      case 'comida-usar':
      case 'comida-dar': {
        var FM = ui.item;
        if (ui.screen !== 'loja' || !FM || FM.passo !== 'cavalo' || !hasOwn(GD.ITEMS, FM.id) || GD.ITEMS[FM.id].grupo !== 'comida' || !!GD.ITEMS[FM.id].aveiaMin !== (acaoClicada === 'comida-usar')) break;
        ui.comidaMsg = null;
        var deu = comidaUsa(FM.id, acaoClicada === 'comida-dar' ? id : null), dito = ui.comidaMsg && ui.comidaMsg.txt;
        if (!state || ui.item !== FM || !dito) break;   // o save de outra aba foi adotado e a tela já foi desenhada de novo
        if (deu) { FM.passo = 'fim'; FM.txt = dito; } else FM.aviso = dito;
        mochPasso(); motivoVivo(dito); break;
      }
      case 'pular':
        if (ui.afk && ui.afk.ver) { afkSai(); break; }   // treino AFK: "Voltar ao treino" (o tempo do treino é o do relógio, não se pula)
        if (e.detail >= 2 && horaDoToque(e) - corridaDesde < PULAR_GUARDA_MS) break;   // o 2º toque do "Largar!" (ver PULAR_GUARDA_MS)
        if (raceView) raceView.skip(); else corridaAtual().fim();
        break;
      case 'denovo':
        if (state.gold < MIN_ENTRY) startLobby(true); else startLobby(false);
        break;
      case 'ativar':
        if (state.pending || !mountByUid(id) || id === state.activeId) break;   // nunca confia no botão
        state.activeId = id; persist();
        if (ui.screen === 'correr' && ui.gaveta) { gavetaFecha(); motivoVivo(mountByUid(id).name + ' corre agora.'); break; }   // a gaveta "Trocar": fecha, e o foco volta ao botão
        rerenderKeepScroll();
        if (ui.screen === 'estabulo') focusAction('montaria', id);   // o "Tornar ativa" do cartão virou o selo "Ativa": o foco vai para o nome
        if (ui.screen === 'montaria') {   // o "Tornar ativa" some da seção Mais da nova ativa: o foco iria para o body
          var hf = telaEl.querySelector('[data-foco]');
          if (hf) { try { hf.focus({ preventScroll: true }); } catch (e) { hf.focus(); } }
        }
        break;
      // ---- as ações do cartão do Estábulo: só abrem telas que já existem, pelos mesmos caminhos de sempre ----
      case 'estb-treinar':
        if (state && ui.screen === 'estabulo') afkAbre('estabulo');
        break;
      case 'estb-pontos':             // a ficha do cavalo mostrado (data-id), na seção Pontos
        if (ui.screen === 'estabulo') goMontaria(id, 'status');
        break;
      case 'estb-cruzar': {           // o Haras com o cavalo mostrado em "Sua montaria", se o próprio Haras o aceitar
        if (!state || ui.screen !== 'estabulo') break;
        ui.harasDe = 'estabulo';
        go('haras');   // o Haras de sempre, no padrão (defaultMine)
        if (ui.screen !== 'haras' || !ui.haras || ui.haras.mine === id || !mountByUid(id)) break;
        ui.haras.mine = id;
        if (harasNormalize().mine !== id) break;   // recusado (sem cruzas): o harasNormalize já o trocou pelo padrão da tela
        render();
        var hH = telaEl.querySelector('[data-foco]');
        if (hH) { try { hH.focus({ preventScroll: true }); } catch (eH) { hH.focus(); } }
        break;
      }
      case 'estb-equipar':            // a ficha do cavalo mostrado, na seção Peças
        if (ui.screen === 'estabulo') goMontaria(id, 'equip');
        break;
      case 'estb-alimentar':          // abre e fecha o painel das comidas (sem comida o botão fica indisponível)
        if (!state || ui.screen !== 'estabulo') break;
        ui.estbComida = !ui.estbComida && estbComidas().length > 0;
        rerenderKeepScroll();
        break;
      case 'estb-fel': {              // o coração do cartão: a faixa, o número e o bônus, no lugar da mensagem da comida
        var mF = !state || ui.screen !== 'estabulo' ? null : mountByUid(id);
        if (!mF) break;
        ui.comidaMsg = { id: 'fel', txt: felAvisoTxt(mF) };
        rerenderKeepScroll();
        focusAction('estb-fel', id);
        motivoVivo(ui.comidaMsg.txt);
        break;
      }
      case 'estb-dar': {              // a comida do painel: a mesma do "Usar" da Mochila, no cavalo mostrado
        if (!state || ui.screen !== 'estabulo' || !ui.estbComida || !hasOwn(GD.ITEMS, id) || GD.ITEMS[id].grupo !== 'comida') break;
        // outra aba gravou (persist -> adoptExternal): o Estábulo já foi desenhado com o save dela e o aviso "atualizado em
        // outra aba", e o foco já está no título; desenhar de novo aqui apagaria o aviso (mostra uma vez). A gravação que
        // falhou também troca o state (gravaGasto volta ao clone de antes), mas deixa a mensagem FALHA_SALVAR: essa segue e
        // desenha o aviso (a adoção nunca deixa ui.comidaMsg: o go() a apaga)
        var antesD = estbComidas(), uidD = vitMostrado().uid, sD = state;
        ui.comidaMsg = null;
        comidaUsa(id, GD.ITEMS[id].aveiaMin ? null : uidD);
        if (!state || (state !== sD && !ui.comidaMsg)) break;
        var restoD = estbComidas();
        if (!restoD.length) ui.estbComida = false;   // a comida acabou: o painel fecha (a mensagem fica)
        rerenderKeepScroll();
        // o foco: o mesmo item; se ele acabou, o que ficou no lugar dele (o seguinte, ou o de antes); sem nenhum, o Alimentar
        var iD = Math.max(antesD.indexOf(id), 0), ordemD = [id].concat(antesD.slice(iD + 1), antesD.slice(0, iD).reverse(), restoD);
        var focoD = ordemD.filter(function (x) { return restoD.indexOf(x) >= 0; })[0];
        if (focoD) focusAction('estb-dar', focoD); else focusAction('estb-alimentar', vitMostrado().uid);
        if (ui.comidaMsg) motivoVivo(ui.comidaMsg.txt);   // a região viva anuncia; o aviso fica na tela
        break;
      }
      case 'estb-preparar':           // só a aba Correr: a sala sai lá, no "Procurar corrida" (ou é a do páreo aberto); nunca startLobby aqui
        if (!state || ui.screen !== 'estabulo') break;
        ui.tab = 'correr'; go('correr');
        break;
      case 'renomear': {
        if (!ui.montaria || !mountByUid(id)) break;
        ui.montaria.renomear = { valor: mountByUid(id).name, erro: null };
        render(); focaRenomear(); break;
      }
      case 'renomear-ok':
        renomearConfirma(); break;
      case 'renomear-nao':
        renomearCancela(); break;
      case 'liberar':
        if (!mountByUid(id) || motivoLiberar(mountByUid(id))) break;   // nunca confia no botão
        ui.confirmLiberar = id; rerenderKeepScroll(); focusAction('liberar-nao', id); break;
      case 'liberar-nao':
        ui.confirmLiberar = null; rerenderKeepScroll(); focusAction('liberar', id); break;
      case 'liberar-sim':
        ui.confirmLiberar = null;
        if (mountByUid(id) && !motivoLiberar(mountByUid(id))) {
          state.mounts = state.mounts.filter(function (m) { return m.uid !== id; });
          afkConfere();   // a vaga do treino AFK dele esvazia; o que ele rendeu fica no baú
          persist();
        }
        if (ui.screen === 'montaria') go(ui.tab); else rerenderKeepScroll();
        break;
      case 'vaga-placa':              // a placa "+ vaga" do pasto: abre a confirmação (o motivo, se apagada, já saiu acima)
        if (ui.screen !== 'estabulo' || precoVaga() == null || vagaMotivo(precoVaga())) { rerenderKeepScroll(); break; }
        if (ui.vagaConfirma) { vagaFecha(); break; }
        ui.vagaConfirma = true;
        rerenderKeepScroll();
        focusAction('expandir');
        break;
      case 'vaga-cancelar':
        vagaFecha(); break;
      case 'expandir':
        // nunca confia no botão: o preço e o Ouro são conferidos agora. O Comprar da confirmação leva o preço que mostrou
        // (data-preco): se outra aba comprou uma vaga nesse meio tempo, nada é cobrado e o painel mostra o preço novo
        var precoE = precoVaga(), pedidoE = b.getAttribute('data-preco');
        if (pedidoE != null && precoE != null && Number(pedidoE) !== precoE) {
          rerenderKeepScroll(); focusAction('expandir');
          motivoVivo('O preço da vaga mudou para ' + fmt(precoE) + ' de Ouro.');
          break;
        }
        if (precoE == null || !podeGastar(precoE)) {
          if (precoE != null && state.gold >= precoE) ui.notice = reservaTxt() + '.';
          ui.vagaConfirma = false;
          rerenderKeepScroll(); vagaFoca(); break;
        }
        var sE = state, antesE = clone(state);
        state.gold -= precoE; state.stableSlots += 1;
        var gE = gravaGasto(sE, antesE);
        if (gE === 'outra-aba') break;
        if (gE === 'falhou') ui.notice = FALHA_SALVAR;
        ui.vagaConfirma = false;
        rerenderKeepScroll(); vagaFoca(); break;
      case 'haras-mine':
        if (!ui.haras || !mountByUid(id)) break;
        ui.haras.mine = id; ui.haras.partner = null; ui.haras.confirmTroca = false; gavetaFecha(); break;
      case 'haras-tab':
        if (!ui.haras || (id !== 'aluguel' && id !== 'minhas')) break;
        ui.haras.tab = id; ui.haras.partner = null; ui.haras.confirmTroca = false; harasListaNova(); break;
      case 'haras-ord':
        if (!ui.haras) break;
        ui.haras.ord = ui.haras.ord === 'chance' ? 'preco' : 'chance'; harasListaNova(); break;
      case 'haras-det-aba':
        if (!ui.haras || !HARAS_DET.some(function (a) { return a[0] === id; })) break;
        ui.haras.detAba = id; harasListaNova(); break;
      case 'haras-usar-troca':        // o atalho dos avisos: o mesmo que tocar em Troca no interruptor
        id = 'troca';
        /* falls through */
      case 'haras-mode':
        if (!ui.haras || (id !== 'cruzar' && id !== 'troca') || id === ui.haras.mode) break;
        ui.haras.mode = id; ui.haras.partner = null; ui.haras.confirmTroca = false;
        ui.haras.tab = id === 'troca' ? 'minhas' : 'aluguel';
        rerenderKeepScroll(); focusAction('haras-mode', id); break;
      case 'haras-pareo': go('correr'); break;
      case 'haras-vaga': go('estabulo'); vagaFoca(); break;
      case 'haras-partner': {
        var kind = b.getAttribute('data-kind');
        if (!ui.haras || (kind !== 'own' && kind !== 'rent')) break;
        ui.haras.partner = { kind: kind, id: id }; ui.haras.confirmTroca = false; gavetaFecha(); break;
      }
      case 'cruzar': {
        if (!ui.haras || ui.haras.mode !== 'cruzar') break;
        var sC = state;
        persist();                    // sincroniza com outras abas antes de debitar
        if (state !== sC) break;      // save mais novo adotado: adoptExternal já navegou
        var PC = harasPair();
        if (!PC.f || harasProblems(PC).length) { rerenderKeepScroll(); break; }
        var antesCz = clone(state);
        state.gold -= PC.price;
        var potro = harasFoal(PC);
        PC.mine.breedLeft -= 1;
        if (PC.kind === 'own') PC.partner.breedLeft -= 1;
        state.mounts.push(potro);
        var gCz = gravaGasto(sC, antesCz);
        if (gCz === 'outra-aba') break;
        if (gCz === 'falhou') { ui.notice = FALHA_SALVAR; rerenderKeepScroll(); break; }
        harasNasce(PC, potro, false); break;
      }
      case 'troca': {
        if (!ui.haras || ui.haras.mode !== 'troca') break;
        var PT = harasPair();
        ui.haras.confirmTroca = !!PT.f && PT.kind === 'own' && !harasProblems(PT).length;
        rerenderKeepScroll(); focusAction('troca-nao'); break;
      }
      case 'troca-nao':
        if (ui.haras) ui.haras.confirmTroca = false;
        rerenderKeepScroll(); focusAction('troca'); break;
      case 'troca-sim': {
        if (!ui.haras || ui.haras.mode !== 'troca' || !ui.haras.confirmTroca) break;
        ui.haras.confirmTroca = false;
        var sT = state;
        persist();
        if (state !== sT) break;
        var PX = harasPair();
        if (!PX.f || PX.kind !== 'own' || harasProblems(PX).length) { rerenderKeepScroll(); break; }
        var antesT = clone(state);
        state.gold -= BR.exchange;
        var potroT = harasFoal(PX);
        var gone = [PX.mine.uid, PX.partner.uid];
        state.mounts = state.mounts.filter(function (m) { return gone.indexOf(m.uid) < 0; });
        state.mounts.push(potroT);
        if (gone.indexOf(state.activeId) >= 0) state.activeId = potroT.uid;
        afkConfere();   // as vagas do treino AFK dos dois esvaziam; o que renderam fica no baú
        var gT = gravaGasto(sT, antesT);
        if (gT === 'outra-aba') break;
        if (gT === 'falhou') { ui.notice = FALHA_SALVAR; rerenderKeepScroll(); break; }
        harasNasce(PX, potroT, true); break;
      }
      case 'haras-ativar':
        if (!ui.haras || state.pending || !mountByUid(ui.haras.result)) break;
        state.activeId = ui.haras.result; persist(); rerenderKeepScroll(); break;
      case 'haras-pular': harasRevela(); break;
      case 'haras-ficha':             // a ficha do potro que nasceu; o Voltar dela volta ao nascimento (ui.montariaSobre)
        if (ui.haras && ui.haras.nasc) goMontaria(ui.haras.nasc.uid, 'status');
        break;
      case 'haras-denovo':
        if (ui.haras) { ui.haras.result = null; ui.haras.nasc = null; ui.haras.partner = null; }
        rerenderKeepScroll(); focusAction('gaveta-abrir', 'haras-parceiro'); break;
      // T7: o código do progresso (ver progressoHtml)
      case 'codigo-mostrar':
        if (!state) break;
        ui.codigo = { parte: 'ver' }; rerenderKeepScroll(); focaCodigo('codigo-ver'); break;
      case 'codigo-colar':
        ui.codigo = { parte: 'colar', texto: '', erro: null, conf: null }; rerenderKeepScroll(); focaCodigo('codigo-colar'); break;
      case 'codigo-copiar':
        codigoCopia(); break;
      case 'codigo-conferir':
        codigoConfere(); break;
      case 'codigo-nao':
        if (ui.codigo) { ui.codigo.conf = null; ui.codigo.erro = null; }
        rerenderKeepScroll(); focaCodigo('codigo-colar'); break;
      case 'codigo-sim':
        codigoRestaura(); break;
      case 'codigo-fechar': {
        var deOnde = ui.codigo && ui.codigo.parte === 'ver' ? 'codigo-mostrar' : 'codigo-colar';
        ui.codigo = null; rerenderKeepScroll(); focusAction(deOnde); break;
      }
      case 'reset':
        ui.confirmReset = true; rerenderKeepScroll(); focusAction('reset-nao'); break;
      case 'reset-nao':
        ui.confirmReset = false; rerenderKeepScroll(); focusAction('reset'); break;
      case 'reset-sim':
        ui.motionKeep = motionPref();
        guardaMotionKeep(ui.motionKeep);
        ui.joqueiKeep = validJoquei(joqueiDoJogador());
        guardaJoqueiKeep(ui.joqueiKeep);
        ui.confirmReset = false;
        if (!wipeSave()) break;   // save de versão mais nova: tela de bloqueio
        if (devHooks) devHooks.recomecaEscolha();   // perfil de teste: a escolha fica marcada (recarregar não cria a Brasa)
        state = null; ui.lobby = null; ui.pareoPronto = false; ui.pareoSozinho = null; ui.result = null; ui.vit = null; iniZera(); go('inicial'); break;
    }
  });

  // campo de renomear (tela da Montaria): mesmas regras de antes (espaços juntados, 2 a 16 letras; o nome é
  // escapado ao desenhar). Enter confirma, Esc cancela.
  function focaRenomear() {
    var el = document.getElementById('renomear-campo');
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } el.select(); }
  }
  function renomearConfirma() {
    var M = ui.montaria, rm = M && M.renomear ? mountByUid(M.uid) : null;
    if (!rm) return;
    var el = document.getElementById('renomear-campo');
    var nome = String(el ? el.value : M.renomear.valor).replace(/\s+/g, ' ').trim().slice(0, 16);
    if (nome.length < 2) {
      M.renomear = { valor: el ? el.value : '', erro: 'O nome precisa ter de 2 a 16 letras.' };
      rerenderKeepScroll(); focaRenomear(); return;
    }
    rm.name = nome; M.renomear = null; persist();
    rerenderKeepScroll(); focusAction('renomear', rm.uid);
  }
  function renomearCancela() {
    if (!ui.montaria || !ui.montaria.renomear) return;
    ui.montaria.renomear = null;
    rerenderKeepScroll(); focusAction('renomear', ui.montaria.uid);
  }
  // Esc no gatilho de uma skill em resumo: fecha o texto aberto e esconde o balão do foco/mouse até o gatilho perder o foco
  // ou o mouse (o balão some sem mover o foco, WCAG 1.4.13)
  telaEl.addEventListener('keydown', function (e) {
    if (!e.target || !e.target.hasAttribute || !e.target.hasAttribute('data-dica') || (e.key !== 'Escape' && e.key !== 'Esc')) return;
    e.preventDefault(); e.stopImmediatePropagation();   // A6: o Esc fecha só o balão, não o diálogo em volta
    e.target.setAttribute('aria-expanded', 'false');
    e.target.classList.add('dica-esc');
  });
  function tiraDicaEsc(e) { if (e.target && e.target.classList && e.target.hasAttribute('data-dica')) e.target.classList.remove('dica-esc'); }
  telaEl.addEventListener('focusout', tiraDicaEsc);
  telaEl.addEventListener('mouseout', tiraDicaEsc);
  // Esc no ⓘ aberto (com o foco nele) fecha o texto (Entrada P1, Tarefa 8)
  telaEl.addEventListener('keydown', function (e) {
    if ((e.key !== 'Escape' && e.key !== 'Esc') || !e.target || !e.target.matches || !e.target.matches('.ajuda[data-ajuda][aria-expanded="true"]')) return;
    e.preventDefault(); e.stopImmediatePropagation(); alternaAjuda(e.target);   // A6: só o ⓘ, não o "Ver detalhes" em volta
  });
  // a escolha do inicial pelo teclado (Entrada P1): as setas trocam a carta marcada (e o foco), Enter escolhe a marcada;
  // Esc fecha o "Ver detalhes"
  telaEl.addEventListener('keydown', function (e) {
    if (saveBloqueado || !e.target || !e.target.getAttribute) return;
    if ((e.key === 'Escape' || e.key === 'Esc') && ui.screen === 'inicial' && ui.iniDetalhes) {
      e.preventDefault(); var era = ui.iniDetalhes; ui.iniDetalhes = null; rerenderKeepScroll(); focusAction('inicial-detalhes', era); return;
    }
    if (e.target.getAttribute('data-acao') !== 'inicial-marca') return;
    var ids = GD.STARTERS.map(function (h) { return h.id; }), k = ids.indexOf(e.target.getAttribute('data-id'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      var passo = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      iniMarca(ids[(k + passo + ids.length) % ids.length], true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.target.getAttribute('aria-checked') === 'true') escolheInicial(ids[k]); else iniMarca(ids[k], true);
    }
  });
  telaEl.addEventListener('keydown', function (e) {
    if (saveBloqueado || !e.target || e.target.id !== 'renomear-campo') return;
    if (e.key === 'Enter') { e.preventDefault(); renomearConfirma(); }
    else if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); e.stopPropagation(); renomearCancela(); }
  });

  // Esc na ficha fecha a seção aberta, como o ✕, e com rascunho pergunta como ele (o ⓘ, o balão da skill e o campo de renomear abertos fecham antes, sozinhos)
  document.addEventListener('keydown', function (e) {
    if ((e.key !== 'Escape' && e.key !== 'Esc') || e.defaultPrevented || saveBloqueado) return;
    if (ui.screen !== 'montaria' || !ui.montaria || !ui.montaria.aba) return;
    /*@dev:inicio*/
    if (devEl && devEl.contains(e.target)) return;   // o Esc na gaveta do modo DEV fecha só ela
    /*@dev:fim*/
    e.preventDefault(); fichaSaida('montaria-fechar', null, true);
  });
  // Esc na Mochila do PC, onde a ficha do item é o painel fixo: volta um passo do uso ou fecha a ficha; sem ficha, nada
  document.addEventListener('keydown', function (e) {
    if ((e.key !== 'Escape' && e.key !== 'Esc') || e.defaultPrevented || e.repeat || saveBloqueado || !state) return;
    if (ui.screen !== 'loja' || !ui.gaveta || folhaAberta()) return;
    /*@dev:inicio*/
    if (devEl && devEl.contains(e.target)) return;
    /*@dev:fim*/
    e.preventDefault();
    if (!mochEsc()) gavetaFecha();
  });
  // os filtros da Mochila andam com as setas
  telaEl.addEventListener('keydown', function (e) {
    if (!e.target || !e.target.getAttribute || e.target.getAttribute('data-acao') !== 'moch-fin' || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    e.preventDefault();
    var k = MOCH_FIN.map(function (f) { return f.id; }).indexOf(ui.moch.fin) + (e.key === 'ArrowRight' ? 1 : -1);
    ui.moch.fin = MOCH_FIN[(k + MOCH_FIN.length) % MOCH_FIN.length].id;
    rerenderKeepScroll(); focusAction('moch-fin', ui.moch.fin);
  });
  // Esc nas subtelas da Expedição: uma camada, como o voltar do aparelho (a gaveta e o ⓘ abertos fecham antes, sozinhos; no meio
  // da viagem, nada). A tecla segurada não desce várias camadas
  document.addEventListener('keydown', function (e) {
    if ((e.key !== 'Escape' && e.key !== 'Esc') || e.defaultPrevented || e.repeat || saveBloqueado || !state) return;
    if (['ginasio', 'afk', 'bestiario', 'forja', 'desafio'].indexOf(ui.screen) < 0 || telaEl.querySelector('.gaveta-fundo') || viagemSegura()) return;
    /*@dev:inicio*/
    if (devEl && devEl.contains(e.target)) return;
    /*@dev:fim*/
    e.preventDefault();
    if (ui.screen === 'desafio') ginPulaTudo(); else if (ui.gaveta) gavetaFecha(); else voltaDaSubtela();   // no PC a gaveta é o painel fixo, sem fundo
  });

  // n (opcional): data-n, para os botões que repetem a ação e o id (o "+" de cada status e o passo da seção Pontos)
  // dentro: o botão da gaveta, se ele também existir atrás dela (o preço na ficha e no cartão da Loja)
  function focusAction(acao, id, n, dentro) {
    var sel = '[data-acao="' + acao + '"]' + (id != null ? '[data-id="' + id + '"]' : '') + (n != null ? '[data-n="' + n + '"]' : '');
    // A7: o mesmo botão pode existir duas vezes (um escondido pelo CSS, como o link do código no inicial): o visível
    var todos = dentro ? telaEl.querySelectorAll('.gaveta ' + sel) : [];
    if (!todos.length) todos = telaEl.querySelectorAll(sel);
    var el = todos[0] || null;
    // (e, dos visíveis, o que o Tab alcança: no PC o botão do mapa sai do Tab e a lista fica com ele; o fundo da gaveta também não é um botão)
    var visto = null;
    for (var iv = 0; iv < todos.length; iv++) if (todos[iv].getClientRects().length) { visto = visto || todos[iv]; if (todos[iv].tabIndex >= 0) { visto = todos[iv]; break; } }
    if (visto) el = visto;
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    focoNoCorpo(el);
  }
  // Redesenho que não vem do jogador (moldes carregados, largura da janela mudou): o aviso da tela continua.
  function redesenhoPassivo() {
    if (ui.avisoNaTela && !ui.notice) ui.notice = ui.avisoNaTela;
    rerenderKeepScroll();
  }
  // a rolagem da página e a do corpo da gaveta ficam (a do corpo, só se a mesma gaveta continua com o mesmo conteúdo: um
  // passo aberto dentro dela, ou outra seção, começa do topo)
  function gavetaCorpo() {
    var g = telaEl.querySelector('.gaveta'), c = g && g.querySelector('.gaveta-corpo');
    return c ? { el: c, id: g.getAttribute('data-gaveta') + (c.querySelector('.item-passo') ? '|passo' : '') } : null;
  }
  function rerenderKeepScroll() {
    var y = window.scrollY, gv = gavetaCorpo(), gy = gv ? gv.el.scrollTop : 0, er = telaEl.querySelector('.exp-rola, .loja-esq'), ey = er ? er.scrollTop : 0;
    var active = document.activeElement;
    var acao = active && active.getAttribute && active.getAttribute('data-acao');
    var id = active && active.getAttribute && active.getAttribute('data-id');
    var n = active && active.getAttribute && active.getAttribute('data-n');
    var naGav = !!(acao && active.closest('.gaveta'));
    var naDiaria = !!(active && active.classList && active.classList.contains('diaria-linha'));   // o foco depois do resgate
    var noTitulo = !!active && active === gavetaTitulo();   // o foco no título da gaveta volta para ele
    render();
    window.scrollTo(0, y);
    if (ey && (er = telaEl.querySelector('.exp-rola, .loja-esq'))) er.scrollTop = ey;   // no PC, o painel do desafio e a grade da Mochila
    var gn = gavetaCorpo();
    if (gn && gy && gn.id === gv.id) gn.el.scrollTop = gy;
    if (gn && noTitulo) gavetaFoco();
    if (acao) focusAction(acao, id, n, naGav);
    else if (naDiaria) { var ld = telaEl.querySelector('.diaria-linha'); if (ld) { try { ld.focus({ preventScroll: true }); } catch (e) { ld.focus(); } } }
  }

  // ===========================================================================
  // Laço de animação
  // ===========================================================================
  // Só roda com corrida na tela ou retrato animado visível (IntersectionObserver); parado nos menus sem
  // animação e no resultado depois do pódio sair da tela. acordaLaco() religa (render, rolagem, preferência).
  var lastIdle = 0, lacoAtivo = false;
  var visObs = window.IntersectionObserver ? new window.IntersectionObserver(function (ents) {
    for (var e = 0; e < ents.length; e++) {
      ents[e].target.__visivel = ents[e].isIntersecting;
      if (ents[e].isIntersecting && ents[e].target.__adiado) desenhaAdiado(ents[e].target.__adiado);   // entrou na tela antes da vez
    }
    acordaLaco();
  }) : null;
  function vivo(item, cv) {
    item.cv = cv;
    cv.__visivel = !visObs;
    if (visObs) visObs.observe(cv);
    live.push(item);
  }
  function precisaLaco() {
    if (raceView) return true;
    if (reduced()) return false;   // em movimento reduzido os retratos ficam parados (já desenhados)
    // a aba escondida: as cenas vivas (o Rancho, o pasto, as das abas) param; voltam no visibilitychange (acordaLaco)
    if (document.visibilityState === 'hidden') return false;
    for (var i = 0; i < live.length; i++) if (live[i].cv.__visivel) return true;
    return false;
  }
  function acordaLaco() {
    if (lacoAtivo || !precisaLaco()) return;
    lacoAtivo = true;
    window.requestAnimationFrame(loop);
  }
  // o instante das cenas vivas (o t do draw), em segundos
  function relogioQuadro(now) { return QUADRO_FIXO != null ? QUADRO_FIXO : now / 1000; }
  function loop(now) {
    reducedQuadro = null;
    reducedQuadro = reduced();
    try {
      if (!precisaLaco()) { lacoAtivo = false; return; }
      window.requestAnimationFrame(loop);
      if (raceView) raceView.frame(now);
      if (live.length && !reducedQuadro) {
        // o ritmo de sempre (~14 q/s) e, a cada quadro, só os itens marcados como rápidos (a viagem e a trilha se pintando)
        var t = relogioQuadro(now), todos = now - lastIdle > 70;
        if (todos) lastIdle = now;
        for (var i = 0; i < live.length; i++) if (live[i].cv.__visivel && (todos || live[i].rapido || viagem)) live[i].draw(t);
      }
    } finally { reducedQuadro = null; }
  }

  // ===========================================================================
  // Início (com suporte opcional a window.claude.hot)
  // ===========================================================================
  // start() ignora data.screen (sempre abre no Estábulo ou no inicial): o snapshot só leva o save
  function snapshot() {
    return { save: state, dev: DEV_MODE };   // o snapshot de um modo nunca é adotado pelo outro
  }

  // O saneamento consertou o dia da revanche de algum ginásio? (o do disco, bruto, contra o saneado) Ginásio ausente não
  // conta (vira novo, revDia null, sem dia para consertar); presente e não objeto, ou com revDia que não é null nem um dia
  // válido, conta (o saneado vale hoje).
  function revDiaConsertado(bruto, gs) {
    var b = objetoOu(bruto);
    if (!b) return false;
    return GD.GYM_ORDER.some(function (id) {
      if (!hasOwn(b, id) || b[id] === undefined) return false;
      var o = objetoOu(b[id]);
      return !o || o.revDia !== gs[id].revDia;
    });
  }

  var started = false;
  function start(data) {
    if (started) return;   // nunca dois laços de animação
    started = true;
    readTokens();
    data = data || {};
    var lido = loadSave(), doHot = !!data.dev === DEV_MODE ? data.save : null;
    // save de versão mais nova no disco ou no estado do hot: nada é saneado, migrado nem gravado (tela de bloqueio)
    if (saveMaisNovo(doHot) || saveMaisNovo(lido)) bloqueiaSaveNovo(true);
    if (!saveBloqueado) {
      var doHotOk = sanitize(doHot);
      state = doHotOk || sanitize(lido);
      // JSON válido mas que não vira save (sanitize null): também guarda a cópia antes de recomeçar
      if (!state && lido != null && !saveCorrompido) { try { guardaCorrompido(window.localStorage.getItem(SAVE_KEY)); } catch (e) { /* ignora */ } }

      // save migrado para a v6 (bloco 1b): o Estábulo avisa uma vez que os pontos voltaram para distribuir; o aviso
      // sai do save na mesma gravação da migração (logo abaixo), então recarregar não o mostra de novo
      var gravaAviso = false;
      if (state && state.avisoV6) { ui.notice = AVISO_V6; state.avisoV6 = false; gravaAviso = true; }
      // T5: cópia do save do disco antes de gravar por cima a migração ou o que o sanitize tirou; o descarte avisa uma vez (a
      // gravação logo abaixo já tira o que não se leu, então recarregar não avisa de novo)
      var migra = !!state && !!lido && typeof lido === 'object' && !(Number(lido.v) >= SAVE_VERSION);
      var desc = state && !doHotOk && lido && typeof lido === 'object' && (descarteSanitize.cavalos || descarteSanitize.pecas) ? descarteSanitize : null;
      if (migra || desc) {
        var copiou = guardaCopiaPre(lido.v);
        if (desc) { ui.notice = (ui.notice ? ui.notice + ' ' : '') + avisoDescarte(desc, copiou); gravaAviso = true; }
      }
      // save de versão anterior migrado: grava já a versão nova (a migração acontece uma vez só; o Neutro
      // convertido, os pontos devolvidos e o Poder da sala recalculado ficam no disco)
      if (state && ((lido && typeof lido === 'object' && !(Number(lido.v) >= SAVE_VERSION)) || gravaAviso)) persist();
      // save da versão atual do disco com dia ou limite corrompido (diária, limites da loja): grava já o consertado, para o bloqueio durar
      // um dia (Rulings 8 e 21); sem isso, cada abertura tornava a valer "hoje". O persist() de sempre (guarda do save mais novo)
      // O mesmo para o dia da revanche de um ginásio (save v8; Ruling 3 dos ginásios): estragado vale hoje e vai já ao disco
      else if (state && !doHotOk && lido && typeof lido === 'object' && Number(lido.v) >= SAVE_VERSION &&
        (JSON.stringify(lido.diaria) !== JSON.stringify(state.diaria) || JSON.stringify(lido.lojaItens) !== JSON.stringify(state.lojaItens) ||
          revDiaConsertado(lido.ginasios, state.ginasios))) persist();
      // perfil DEV novo: Brasa, sem a escolha inicial (menos depois do "Recomeçar com outro inicial": aí a escolha continua)
      if (!state && !saveBloqueado && devHooks && !devHooks.escolha()) { state = devHooks.novoPerfil(); persist(); }
      if (!state && !saveBloqueado) { ui.motionKeep = leMotionKeep(); ui.joqueiKeep = leJoqueiKeep(); }   // "Recomeçar" e a aba fechou na escolha: as escolhas continuam
    }
    ui.screen = saveBloqueado ? 'bloqueio' : state ? 'rancho' : 'inicial';
    // treino AFK: o tempo com o jogo fechado é acertado ao abrir; se rendeu (ou ficou parado sem medida), o jogo abre na
    // tela do treino com o resumo "Enquanto você estava fora"
    var foraAfk = null;
    if (state && !saveBloqueado) {
      var Rf = afkAcerto();
      if (state && Rf && (Rf.corridas || Rf.semMedida) && Rf.minutos >= AFK_RESUMO_MIN) { afkUi().resumo = Rf; ui.screen = 'afk'; ui.tab = 'expedicao'; foraAfk = true; ranchoVisto('bau'); }
      if (!state) ui.screen = saveBloqueado ? 'bloqueio' : 'inicial';
    }
    // moldes do PixelLab (embutidos pelo build): decodificam em segundo plano; até lá (ou sem eles, ou
    // com ?semmoldes=1) os cavalos saem do desenho por código. Ao chegarem, a tela é redesenhada — menos
    // a corrida, que redesenha sozinha a cada quadro (re-renderizar recriaria a corrida).
    if (!/[?&]semmoldes=1(&|$)/.test(window.location.search) && window.__MOLDES) {
      // (na corrida, refaz só o layout: a escala de trabalho do canvas depende da escala dos moldes)
      SP.loadMolds(window.__MOLDES, function () {
        if (ui.screen !== 'corrida') redesenhoPassivo(); else if (raceView) raceView.relayout(); aqueceTelas();
        /*@dev:inicio*/
        if (devHooks) devHooks.soloNaCarga();   // ?dev=1&solo=1: a corrida solo abre com os moldes prontos
        /*@dev:fim*/
      });
    } else aqueceTelas();
    try {
      var hot = window.claude && window.claude.hot;
      if (hot && typeof hot.snapshot === 'function') hot.snapshot(snapshot);
    } catch (e) { /* opcional */ }
    aplicaGrade();
    render();   // liga o laço de animação se a tela tiver o que animar
    if (state && !saveBloqueado) prepTick();   // o relógio zerou com o jogo fechado: o páreo larga agora e o aviso aparece
    /*@dev:inicio*/
    if (devHooks && (SP.moldsReady || !window.__MOLDES || /[?&]semmoldes=1(&|$)/.test(window.location.search))) devHooks.soloNaCarga();   // sem moldes a esperar
    /*@dev:fim*/
    if (foraAfk) syncHistory('afk');   // subtela aberta direto: o voltar do aparelho leva à Expedição
    // só a largura (ou a densidade) muda o layout fora da corrida: a barra de endereço do celular (e do tablet deitado, de
    // 900 px para cima) mudando a altura não reconstrói a tela no meio da rolagem. No PC com mouse (hover e ponteiro fino:
    // sem barra de endereço que some) e a partir de 900 px, só a altura mudando refaz a tela com a cena do Estábulo, da ficha,
    // do Rancho ou do Haras, que têm a altura da janela (pastoAltura, fichaAlturas, harasAltura). A altura ignorada vira a de referência (lastH): com outra tela (também a corrida), a
    // cena é medida de novo quando o Estábulo abre, e a próxima mudança é notada
    var resizeTimer = null, lastW = window.innerWidth, lastH = window.innerHeight, lastDpr = dpr();
    var comMouse = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
    window.addEventListener('resize', function () {
      aplicaGrade();
      if (ui.screen === 'corrida') { lastH = window.innerHeight; return; }
      var soAltura = window.innerWidth === lastW && dpr() === lastDpr;
      if (soAltura && (window.innerWidth < 900 || !(comMouse && comMouse.matches) || window.innerHeight === lastH || !telaEl.querySelector('canvas[data-vitrine], canvas[data-ficha-cena], canvas[data-rancho], canvas[data-haras-cena], canvas[data-treino], canvas[data-cena]'))) { lastH = window.innerHeight; return; }
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (ui.screen === 'corrida') return;
        lastW = window.innerWidth; lastH = window.innerHeight; lastDpr = dpr();
        redesenhoPassivo();
      }, 150);
    });
    // a preferência de movimento do aparelho mudou: vale na hora para quem segue o sistema
    if (motionQuery) {
      var onMotion = function () { syncMotionClass(); if (ui.screen === 'perfil') rerenderKeepScroll(); acordaLaco(); };
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotion);
      else if (motionQuery.addListener) motionQuery.addListener(onMotion);
    }
    // outra aba gravou: adota o save mais novo em vez de sobrescrevê-lo depois; save de versão mais nova (qualquer
    // revisão): tela de bloqueio (adoptExternal); já bloqueado, nada mais é adotado
    window.addEventListener('storage', function (ev) {
      if (saveBloqueado || (ev.key !== SAVE_KEY && ev.key !== null)) return;
      var raw = null;
      try { raw = ev.newValue ? JSON.parse(ev.newValue) : null; } catch (e) { raw = null; }
      if (raw && state && !saveMaisNovo(raw) && Number(raw.rev) <= state.rev) return;
      adoptExternal(raw);
    });
    // a aba voltou a ficar visível (o jogo ficou aberto de um dia para o outro): se o dia virou, a tela é desenhada de novo
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && diaVirou()) redesenhaDia();
      if (document.visibilityState === 'visible') { afkVoltou(); afkTick(); prepTick(); }   // o treino AFK: o tempo com a aba escondida é acertado na volta
      if (document.visibilityState === 'visible') acordaLaco();   // as cenas vivas voltam a andar (precisaLaco)
    });
    /*@teste:inicio*/
    // ganchos para testes automatizados (fora do jogo de produção)
    window.__galope = {
      get state() { return state; }, get ui() { return ui; }, get race() { return raceView; },
      // monta a sala de um pending ({ counter, training, fee, pr }) sem gravar nada (medição do pareamento no ui-test)
      buildLobby: function (P) { return buildLobby(P); },
      // T14: liquida uma sala de um pending num save dado (cópia), sem gravar nada nem mexer no jogo aberto: devolve o
      // texto do save depois, do resumo do resultado e da sala (com a simulação), e a entrada (save e sala antes)
      liquidaTeste: function (s, P) {
        var s0 = state;
        state = JSON.parse(JSON.stringify(s));
        try {
          var L = buildLobby(P), entrada = JSON.stringify({ state: state, L: L, agoraMin: agoraMin() });
          var res = settle(L);
          return { entrada: entrada, saida: JSON.stringify({ state: state, res: res, L: L }) };
        } finally { state = s0; }
      },
      // T16: saneia um save dado (texto JSON), sem gravar nada nem mexer no jogo aberto: devolve o texto do save saneado
      // (null se não vira save) e do que ficou de fora (cavalos e peças que não se leem)
      saneiaTeste: function (txt) {
        var s = sanitize(JSON.parse(txt));
        return JSON.stringify({ state: s, descarte: descarteSanitize });
      },
      hojeDia: function () { return hojeDia(); },
      agoraMin: function () { return agoraMin(); },
      // a navegação direta (o rancho-chegadas confere os recuos do go(): sem cartão de duelo, o Rancho)
      go: function (t) { go(t); },
      // um aviso na tela de agora (o estabulo-metas confere o lugar do aviso no Estábulo: o jogo abre no Rancho desde o A4)
      aviso: function (txt) { ui.notice = txt; render(); },
      // o balão do Rancho: o resumo do estado, o que ele diz e os vistos (D11)
      rancho: function () { return { e: ranchoEstado(), p: ranchoProximo(), vistos: (ui.ranchoVistos || []).slice() }; },
      // a D4 trocada para o teste ('triste' | 'falta' | 'todos' | 'nao'); redesenha
      ranchoCaras: function (v) { RANCHO_CARAS = v; render(); },
      // a grade e as cores do rostinho de uma faixa (o teste confere os pixels da carinha do Rancho)
      rosto: function (f) { return { g: rostoGrade(f), cores: ROSTO_CORES }; },
      afkTick: function () { afkTick(); },
      afkVoltou: function () { afkVoltou(); },
      // relógio da preparação (D2): liga (true) ou para (false) e dá um passo dele
      relogio: function (on) { relogioParado = !on; prepLaco(); prepTick(); },
      prepTick: function () { prepTick(); },
      bonusConta: function () { return bonusConta(); },
      // vitrine do Estábulo (V5): quantos pixels o cavalo (com a sombra e a palha dos cascos; sem as faíscas da raridade,
      // que são enfeite solto em volta dele) pinta dentro de cada caixa [x, y, l, a] (px de CSS a partir do canto do canvas),
      // somando os instantes `ts` (s) de um animador só da medida (outra semente: o cavalo da tela não é adiantado), e a
      // caixa de tudo o que ele pinta nesses instantes (px de CSS); null sem a vitrine na tela
      vitrineOcupa: function (caixas, ts) {
        var cv = telaEl.querySelector('canvas[data-vitrine]'), it = cv && cv.__vit;
        if (!it) return null;
        var c2 = document.createElement('canvas'), q = dpr(), tot = caixas.map(function () { return 0; }), x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        c2.width = cv.width; c2.height = cv.height;
        var ctx2 = c2.getContext('2d', { willReadFrequently: true });
        ctx2.imageSmoothingEnabled = false;
        (ts || [0]).forEach(function (t) {
          ctx2.clearRect(0, 0, c2.width, c2.height);
          it.cavalo(ctx2, t);
          var d = ctx2.getImageData(0, 0, c2.width, c2.height).data, x, y;
          for (y = 0; y < c2.height; y++) for (x = 0; x < c2.width; x++) {
            if (!d[(y * c2.width + x) * 4 + 3]) continue;
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
            for (var i = 0; i < caixas.length; i++) {
              var b = caixas[i];
              if (x >= b[0] * q && x < (b[0] + b[2]) * q && y >= b[1] * q && y < (b[1] + b[3]) * q) tot[i]++;
            }
          }
        });
        return { dentro: tot, caixa: x1 < 0 ? null : [x0 / q, y0 / q, (x1 + 1 - x0) / q, (y1 + 1 - y0) / q] };
      },
      // os quadros do pastar prontos: { chave do cavalo: quantos } (o passo do aquecimento engole erro; o teste confere)
      pastoPosesProntas: function () { var o = {}; pastoPosesMem.forEach(function (v, k) { o[k.split('|')[0]] = Object.keys(v).length; }); return o; },
      // o aquecimento das telas acabou? (fluidez: a medição espera por ele; null = nem começou)
      aquecido: function () { return aqueceFila ? !aqueceFila.length : null; },
      // custo das cenas animadas (etapa 3): por desenho e o equivalente por quadro a 60 q/s (ms gastos por segundo ÷ 60)
      ambienteMs: function () {
        var o = {};
        Object.keys(ambMs).forEach(function (k) { var st = ambMs[k], seg = (st.fim - st.ini) / 1000; o[k] = { porDesenho: st.n ? st.soma / st.n : 0, n: st.n, por60: seg > 0.5 ? st.soma / seg / 60 : null }; });
        return o;
      },
      GEAR_ON: GEAR_ON, GEAR_PVP: GEAR_PVP
    };
    // rascunho dos pontos livres da tela da Montaria (null sem rascunho), para o teste ler
    Object.defineProperty(ui, 'rascunho', { configurable: true, get: function () { return ui.montaria ? ui.montaria.rascunho : null; } });
    /*@teste:fim*/
  }

  var hotApi = window.claude && window.claude.hot;
  if (hotApi && hotApi.ready) hotApi.ready(start);
  else start((hotApi && hotApi.data) || {});
})();
