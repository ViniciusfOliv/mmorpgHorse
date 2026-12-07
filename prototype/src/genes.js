/*
 * MMORPG Horse — genes de pelagem, onda 1 ("Mendel leve"). Spec: docs/superpowers/specs/2026-12-07-pelagens-geneticas-design.md
 *
 * Genes é PURO e DETERMINÍSTICO: só usa o rng() que recebe (o breed.js passa a sequência própria do passo 11), sem
 * Math.random, sem Date e sem DOM. A pelagem é SÓ DESENHO E COLEÇÃO: não entra em status, Poder, sala, corrida nem preço.
 *
 * ============================== MODELO ======================================
 * GENES (GameData.PELAGEM.loci): 8 genes de 2 alelos — um de cada pai —, gravados com o alelo da frente da lista primeiro
 * (['E', 'e'], nunca ['e', 'E']), e o TOM (0 claro · 1 médio · 2 escuro), que não é par: vem de um dos pais.
 *   E Extensão   e/e = alazão (sem preto no pelo)
 *   A Agouti     com E: A = castanho (preto só nas pontas) · a/a = preto
 *   C Creme      dominância incompleta: 1 dose = palomino (alazão) ou baio (castanho) · 2 doses = cremelo/perlino/creme fumaça
 *   D Dun        gateado (castanho), lobuno (preto), gateado ruivo (alazão) — só a cor, sem listra
 *   G Tordilho   cobre a base; a fase é FIXA pelo tom (2 = ferro · 1 = rodado · 0 = claro), não muda com o nível
 *   Z Prata      só em castanho e preto: crina prateada (no preto, o corpo vira chocolate: "Prata")
 *   F Crina clara  f/f em alazão = crina clara
 *   M Encanto    N/m = crina na cor do elemento · m/m = pelagem na rampa do elemento
 * A frequência de cada alelo é a do "rebanho": vale para a mutação e para o alelo que a cor não mostra nos cavalos antigos.
 *
 * POTRO (potro(f, m, rng[, mut])): SEMPRE 42 chamadas de rng, com ou sem mutação:
 *   por gene, na ordem de GameData.PELAGEM.loci, 5 chamadas: alelo da égua (< 0,5 ⇒ o 1º), alelo do garanhão, porta da
 *   mutação (< PELAGEM.mutacao), qual alelo muda (< 0,5 ⇒ o da égua) e o alelo novo (pelas frequências; pode cair o mesmo);
 *   tom, 2 chamadas: porta da mutação e o valor (com mutação floor(u · 3); sem, < 0,5 ⇒ o da égua, senão o do garanhão).
 *
 * FENÓTIPO (fenotipo(genes, elemento) → { nome, familia, receita }): o que se vê, por regra fixa. Precedência: tordilho >
 * encantada (m/m) > creme duplo > creme simples (alazão e castanho) > dun > base pelo tom; prata e crina clara por cima da
 * base; a crina elemental (N/m ou m/m) vale em qualquer uma, tordilho incluído. Elemento fora de fogo/água/grama: sem encanto.
 * RECEITA (só cores da Resurrect 64): { chave, coat, mane, rampa: [luz, base, sombra, sombra funda],
 *   pontas: { rampa: [4 tons], alto } | null   (o "calçado" da cor das pontas: da junta para baixo, tau ≥ 2 − alto),
 *   rodado: [4 tons] | null                     (as rodas do tordilho rodado, 1 degrau acima da pelagem),
 *   focinho: cor | null }                       (o focinho rosado dos cremes duplos)
 * PALETTE do potro (paletaDe): a cor de livro da pelagem — coat = a base da rampa, coatShade = a sombra, mane e accent.
 *
 * QUEM TEM GENES: só o potro nascido a partir desta versão (campo `genes` no save, opcional). receitaDe(cavalo) devolve a
 * receita SÓ para ele; cavalo sem `genes` é desenhado pela `palette` para sempre. genesDe(cavalo), para cruzar e para o
 * nome da pelagem: os dele → os fixos do modelo do catálogo (GameData.PELAGEM.catalogo, por templateId ou id; o id do rival
 * '<modelo>-b<n>' vale pelo modelo) → a LEITURA DA PALETA (lerPaleta: a cor vai para a mais próxima da Resurrect 64 e é
 * classificada por claridade, croma e matiz no CIELAB; o alelo que a cor não mostra sai do hash da chave do cavalo:
 * mulberry32(FNV-1a(chave) ^ 0x50454C41), 1 chamada por gene na ordem dos loci) → sem paleta, genes do rebanho pelo hash
 * (mulberry32(FNV-1a(chave) ^ 0x50454C42) em selvagem()). A leitura nunca é gravada.
 */
(function (root) {
  'use strict';

  var G = (typeof require === 'function' && typeof module !== 'undefined' && module.exports)
    ? require('./data.js') : root.GameData;
  var S = (typeof require === 'function' && typeof module !== 'undefined' && module.exports)
    ? require('./sim.js') : root.RaceSim;

  var LOCI = G.PELAGEM.loci, MUT = G.PELAGEM.mutacao, TONS = G.PELAGEM.tons;
  var POR_ID = {};
  LOCI.forEach(function (l) { POR_ID[l.id] = l; });

  function sorteia(l, u) { return u < l.freq[0] ? l.alelos[0] : l.alelos[1]; }
  function ordena(l, a, b) { return l.alelos.indexOf(a) <= l.alelos.indexOf(b) ? [a, b] : [b, a]; }

  /** Genes válidos → cópia normalizada (alelos na ordem do gene, só os campos dos genes); senão null. */
  function sanear(g) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
    var out = {}, i, l, p;
    for (i = 0; i < LOCI.length; i++) {
      l = LOCI[i]; p = g[l.id];
      if (!Array.isArray(p) || p.length !== 2 || l.alelos.indexOf(p[0]) < 0 || l.alelos.indexOf(p[1]) < 0) return null;
      out[l.id] = ordena(l, p[0], p[1]);
    }
    if (typeof g.tom !== 'number' || Math.floor(g.tom) !== g.tom || g.tom < 0 || g.tom >= TONS) return null;
    out.tom = g.tom;
    return out;
  }
  function validos(g) { return sanear(g) !== null; }
  function texto(g) { return LOCI.map(function (l) { return g[l.id][0] + '/' + g[l.id][1]; }).join(' ') + ' tom' + g.tom; }

  /** Genes de um cavalo do rebanho (2 chamadas por gene + 1 do tom). */
  function selvagem(rng) {
    var g = {};
    LOCI.forEach(function (l) { var a = sorteia(l, rng()), b = sorteia(l, rng()); g[l.id] = ordena(l, a, b); });
    g.tom = Math.floor(rng() * TONS);
    return g;
  }

  /** Os genes do potro de f (égua) e m (garanhão): sempre 42 chamadas de rng (ver o cabeçalho). mut: a taxa de mutação
   * (padrão GameData.PELAGEM.mutacao). */
  function potro(f, m, rng, mut) {
    var g = {}, MU = mut == null ? MUT : mut, i, l;
    for (i = 0; i < LOCI.length; i++) {
      l = LOCI[i];
      var a = f[l.id][rng() < 0.5 ? 0 : 1], b = m[l.id][rng() < 0.5 ? 0 : 1], porta = rng(), qual = rng(), novo = sorteia(l, rng());
      if (porta < MU) { if (qual < 0.5) a = novo; else b = novo; }
      g[l.id] = ordena(l, a, b);
    }
    var p = rng(), q = rng();
    g.tom = p < MU ? Math.min(TONS - 1, Math.floor(q * TONS)) : (q < 0.5 ? f.tom : m.tom);
    return g;
  }

  // ------------------------------------------------------------------ fenótipo: nome e receita de desenho
  // as rampas [luz, base, sombra, sombra funda], todas da Resurrect 64 (a tabela da spec, §5)
  var RAMPAS = {
    castanho: [['#e6904e', '#cd683d', '#9e4539', '#6e2727'], ['#cd683d', '#9e4539', '#6e2727', '#45293f'], ['#9e4539', '#6e2727', '#45293f', '#45293f']],
    alazao: [['#e6904e', '#cd683d', '#9e4539', '#6e2727'], ['#ea4f36', '#b33831', '#6e2727', '#45293f'], ['#9e4539', '#6e2727', '#45293f', '#45293f']],
    preto: ['#625565', '#3e3546', '#2e222f', '#2e222f'],
    ouro: ['#fdcbb0', '#fbb954', '#e6904e', '#cd683d'],          // palomino e baio
    ouroEscuro: ['#fbb954', '#e6904e', '#cd683d', '#9e4539'],    // palomino escuro, baio escuro e gateado ruivo
    brancoQuente: ['#ffffff', '#ffffff', '#fdcbb0', '#fca790'],  // cremelo, perlino, creme fumaça
    gateado: ['#c7dcd0', '#ab947a', '#966c6c', '#694f62'],
    lobuno: ['#9babb2', '#7f708a', '#625565', '#3e3546'],
    prata: ['#966c6c', '#694f62', '#45293f', '#2e222f'],
    ferro: ['#7f708a', '#625565', '#3e3546', '#2e222f'],
    rodado: ['#9babb2', '#7f708a', '#625565', '#3e3546'],
    rodas: ['#c7dcd0', '#9babb2', '#7f708a', '#625565'],
    brancoFrio: ['#ffffff', '#ffffff', '#c7dcd0', '#9babb2'],     // tordilho claro
    fogo: [['#f68181', '#e83b3b', '#ae2334', '#7a3045'], ['#e83b3b', '#ae2334', '#7a3045', '#45293f'], ['#ae2334', '#7a3045', '#45293f', '#45293f']],
    agua: [['#8fd3ff', '#4d9be6', '#4d65b4', '#484a77'], ['#4d9be6', '#4d65b4', '#484a77', '#323353'], ['#4d65b4', '#484a77', '#323353', '#2e222f']],
    grama: [['#b2ba90', '#92a984', '#547e64', '#374e4a'], ['#92a984', '#547e64', '#374e4a', '#313638'], ['#547e64', '#374e4a', '#313638', '#313638']]
  };
  var PONTAS = {
    pretas: ['#625565', '#3e3546', '#2e222f', '#2e222f'],
    chocolate: ['#966c6c', '#694f62', '#45293f', '#2e222f'],
    creme: ['#fdcbb0', '#fdcbb0', '#fca790', '#e6904e'],
    ruivas: ['#cd683d', '#9e4539', '#6e2727', '#45293f'],
    cinza: ['#7f708a', '#625565', '#3e3546', '#2e222f'],
    cinzaClaras: ['#c7dcd0', '#c7dcd0', '#9babb2', '#7f708a']
  };
  // até onde as pontas sobem (como o calçado: tau ≥ 2 − alto; 1 = joelho/cotovelo, 2 = jarrete/boleto de cima)
  var PONTAS_ALTO = 0.28, PONTAS_TORDILHO = 0.10, PONTAS_CLARO = 0;
  var CRINA_ELEM = { fogo: '#f79617', agua: '#8fd3ff', grama: '#91db69' };
  var ELEM_NOME = { fogo: 'fogo', agua: 'água', grama: 'grama' };
  var CRINA_ALAZAO = ['#9e4539', '#6e2727', '#45293f'];
  var DETALHE = '#ab947a';   // o accent da palette de livro (a cor do casco claro, sob calçado)

  function doses(g, id, a) { return (g[id][0] === a ? 1 : 0) + (g[id][1] === a ? 1 : 0); }

  function fenotipo(g, element) {
    var base = doses(g, 'E', 'e') === 2 ? 'alazao' : (doses(g, 'A', 'A') > 0 ? 'castanho' : 'preto');
    var cr = doses(g, 'C', 'C'), dun = doses(g, 'D', 'D') > 0, gris = doses(g, 'G', 'G') > 0, prata = doses(g, 'Z', 'Z') > 0 && base !== 'alazao';
    var el = CRINA_ELEM[element] ? element : null, enc = el ? doses(g, 'M', 'm') : 0, flax = doses(g, 'F', 'f') === 2, tom = g.tom;
    var nome, familia, rampa, mane, pontas = null, alto = PONTAS_ALTO, rodado = null, focinho = null;

    if (gris) {
      familia = 'Tordilho';
      if (tom === 2) { nome = 'Tordilho ferro'; rampa = RAMPAS.ferro; mane = '#3e3546'; pontas = PONTAS.pretas; alto = PONTAS_TORDILHO; }
      else if (tom === 1) { nome = 'Tordilho rodado'; rampa = RAMPAS.rodado; mane = '#625565'; pontas = PONTAS.cinza; alto = PONTAS_TORDILHO; rodado = RAMPAS.rodas; }
      else { nome = 'Tordilho claro'; rampa = RAMPAS.brancoFrio; mane = '#c7dcd0'; pontas = PONTAS.cinzaClaras; alto = PONTAS_CLARO; }
    } else if (enc === 2) {
      familia = 'Encantada';
      nome = 'Encantada' + (tom === 0 ? ' clara' : tom === 2 ? ' escura' : '') + ' (' + ELEM_NOME[el] + ')';
      rampa = RAMPAS[el][tom]; mane = CRINA_ELEM[el];
    } else {
      if (cr === 2) {
        nome = familia = base === 'alazao' ? 'Cremelo' : base === 'castanho' ? 'Perlino' : 'Creme fumaça';
        rampa = RAMPAS.brancoQuente; focinho = '#fca790'; mane = base === 'alazao' ? '#ffffff' : '#fdcbb0';
        if (base !== 'alazao') pontas = PONTAS.creme;
      } else if (cr === 1 && base !== 'preto') {
        familia = base === 'alazao' ? 'Palomino' : 'Baio';
        nome = familia + (tom === 2 ? ' escuro' : '');
        rampa = tom === 2 ? RAMPAS.ouroEscuro : RAMPAS.ouro;
        mane = base === 'alazao' ? '#ffffff' : '#2e222f';
        if (base === 'castanho') pontas = PONTAS.pretas;
      } else if (dun) {
        nome = familia = base === 'castanho' ? 'Gateado' : base === 'preto' ? 'Lobuno' : 'Gateado ruivo';
        rampa = base === 'castanho' ? RAMPAS.gateado : base === 'preto' ? RAMPAS.lobuno : RAMPAS.ouroEscuro;
        mane = base === 'alazao' ? '#9e4539' : '#2e222f';
        pontas = base === 'alazao' ? PONTAS.ruivas : PONTAS.pretas;
      } else if (base === 'alazao') {
        familia = 'Alazão'; nome = ['Alazão claro', 'Alazão', 'Alazão tostado'][tom]; rampa = RAMPAS.alazao[tom]; mane = CRINA_ALAZAO[tom];
      } else if (base === 'castanho') {
        familia = 'Castanho'; nome = ['Castanho claro', 'Castanho', 'Castanho zaino'][tom]; rampa = RAMPAS.castanho[tom]; mane = '#2e222f'; pontas = PONTAS.pretas;
      } else { nome = familia = 'Preto'; rampa = RAMPAS.preto; mane = '#2e222f'; }
      // prata: crina prateada em castanho e preto (no preto liso, o corpo chocolate); nos cremes duplos não aparece
      if (prata && cr < 2) {
        if (base === 'preto' && !dun) { nome = familia = 'Prata'; rampa = RAMPAS.prata; }
        else { nome += ' prateado'; if (pontas) pontas = PONTAS.chocolate; }
        mane = '#c7dcd0';
      }
      // crina clara: só no alazão sem creme (no palomino a crina já é branca)
      if (flax && base === 'alazao' && cr === 0 && !enc) { mane = '#fbb954'; nome += ' de crina clara'; }
    }
    if (enc >= 1) { mane = CRINA_ELEM[el]; if (enc === 1 || gris) nome += ' de crina de ' + ELEM_NOME[el]; }

    var receita = { chave: '', coat: rampa[1], mane: mane, rampa: rampa.slice(), pontas: pontas ? { rampa: pontas.slice(), alto: alto } : null,
      rodado: rodado ? rodado.slice() : null, focinho: focinho };
    receita.chave = [receita.rampa.join(''), mane, pontas ? pontas.join('') + '@' + alto : '-', rodado ? rodado.join('') : '-', focinho || '-'].join('|').replace(/#/g, '');
    return { nome: nome, familia: familia, receita: receita };
  }
  /** A palette de livro de um fenótipo (o que o save guarda em `palette`). */
  function paletaDe(fen) {
    var r = fen.receita;
    return { coat: r.coat, coatShade: r.rampa[2], mane: r.mane, accent: DETALHE };
  }

  // ------------------------------------------------------------------ leitura dos cavalos antigos: palette → genes
  var MESTRA = ('2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 ' +
    'e83b3b fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 ' +
    '91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 8fd3ff ' +
    '45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0').split(' ').map(function (h) { return '#' + h; });
  function hex6(c) {
    if (typeof c !== 'string') return null;
    c = c.toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(c)) return c;
    if (/^#[0-9a-f]{3}$/.test(c)) return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    return null;
  }
  function lab(hex) {
    var v = [1, 3, 5].map(function (i) { var c = parseInt(hex.substr(i, 2), 16) / 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; });
    var f = function (t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; };
    var x = f((v[0] * 0.4124 + v[1] * 0.3576 + v[2] * 0.1805) / 0.95047), y = f(v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722), z = f((v[0] * 0.0193 + v[1] * 0.1192 + v[2] * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  var MESTRA_LAB = null, mestraCache = {};
  function naMestra(hex) {
    if (mestraCache[hex]) return mestraCache[hex];
    if (!MESTRA_LAB) MESTRA_LAB = MESTRA.map(lab);
    var a = lab(hex), md = Infinity, best = null;
    for (var i = 0; i < MESTRA_LAB.length; i++) {
      var b = MESTRA_LAB[i], d = (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]);
      if (d < md) { md = d; best = MESTRA[i]; }
    }
    return (mestraCache[hex] = best);
  }
  function lch(hex) { var l = lab(hex); return { L: l[0], C: Math.sqrt(l[1] * l[1] + l[2] * l[2]), h: Math.atan2(l[2], l[1]) * 180 / Math.PI }; }
  // as cores de livro que a regra geral leria errado (o carmim da encantada de fogo é quente como o alazão; o musgo escuro
  // e o chocolate da prata são quase neutros)
  var EXATAS = {
    '#e83b3b': { enc: 1, tom: 0 }, '#ae2334': { enc: 1, tom: 1 }, '#7a3045': { enc: 1, tom: 2 }, '#374e4a': { enc: 1, tom: 2 },
    '#694f62': { preto: 1, prata: 1 }
  };
  // a cor da pelagem (já na mestra) pelo CIELAB (L claridade, C croma, h matiz em graus): natural quente (alazão,
  // castanho, creme, dun), neutra (tordilho), preta ou fora das naturais (encantada)
  function classe(c) {
    if (EXATAS[c]) return EXATAS[c];
    var k = lch(c), quente = k.h >= 0 && k.h <= 100 && k.C >= 15;
    if (quente) {
      if (k.L >= 83) return { cr: 2, tom: 1 };
      if (k.L >= 66 && k.h >= 55) return { cr: 1, tom: k.L >= 75 ? 1 : 2 };
      if (k.C < 24) return k.L >= 45 ? { dun: 1, tom: 1 } : { tom: 2 };
      return { tom: k.L >= 50 ? 0 : k.L >= 34 ? 1 : 2, ruivo: k.C >= 58 ? 1 : 0 };
    }
    if (k.L <= 27 || (k.C < 17 && k.L < 34)) return { preto: 1 };
    if (k.C < 17) return { gris: 1, tom: k.L >= 60 ? 0 : k.L >= 45 ? 1 : 2 };
    return { enc: 1, tom: k.L >= 60 ? 0 : k.L >= 40 ? 1 : 2 };
  }
  // crina natural: neutra (preta, cinza, branca), escura ou quente sem ser o amarelo/laranja vivo dos elementos
  function crinaNatural(m) { var k = lch(m); return k.C < 17 || k.L < 30 || (k.h >= 0 && k.h <= 100 && !(k.C >= 70 && k.h >= 45)); }
  function fnv(str) { var h = 0x811c9dc5; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // o 2º alelo de um fenótipo dominante: heterozigoto com a probabilidade do rebanho, 2pq / (p² + 2pq)
  function dom(l, u) { var p = l.freq[0], q = 1 - p; return u < (2 * p * q) / (p * p + 2 * p * q) ? [l.alelos[0], l.alelos[1]] : [l.alelos[0], l.alelos[0]]; }

  /** Os genes que a paleta de um cavalo antigo indica: { genes, coat, mane } (coat e mane já na Resurrect 64). chave: o
   * uid ou o id do cavalo — o alelo escondido sai do hash dela, sempre o mesmo. */
  function lerPaleta(pal, chave) {
    var r = S.mulberry32(fnv(chave) ^ 0x50454C41), u = {};
    LOCI.forEach(function (l) { u[l.id] = r(); });
    pal = pal || {};
    var c = naMestra(hex6(pal.coat) || '#9e4539'), m = naMestra(hex6(pal.mane) || c), sombra = hex6(pal.coatShade), info = classe(c), km = lch(m);
    // branco puro: creme duplo se a sombra é quente, senão tordilho claro
    if (c === '#ffffff') { var ks = sombra ? lch(naMestra(sombra)) : null; info = ks && ks.h >= 0 && ks.h <= 100 && ks.C >= 15 ? { cr: 2, tom: 1 } : { gris: 1, tom: 0 }; }
    var crinaNat = crinaNatural(m), crinaPreta = km.L < 30 && km.C < 15, enc = !!info.enc, g = {};
    if (info.preto) { g.E = dom(POR_ID.E, u.E); g.A = ['a', 'a']; }
    else if (info.gris) { g.E = dom(POR_ID.E, u.E); g.A = dom(POR_ID.A, u.A); }   // a base do tordilho não se vê: castanho, a mais comum
    else if (info.cr === 2 ? m !== '#ffffff' && crinaNat
      : (crinaPreta && !info.ruivo) || (!crinaNat && (info.dun || (!info.ruivo && !info.cr && u.A < 0.6)))) {
      // crina preta = castanho; a crina elemental não diz se é alazão ou castanho: dun → castanho; o resto, 60% castanho pelo hash
      g.E = dom(POR_ID.E, u.E); g.A = dom(POR_ID.A, r());
    } else { g.E = ['e', 'e']; g.A = u.A < 0.3 ? ['A', 'A'] : u.A < 0.8 ? ['A', 'a'] : ['a', 'a']; }
    g.C = info.cr === 2 ? ['C', 'C'] : info.cr === 1 ? ['n', 'C'] : ['n', 'n'];
    g.D = info.dun ? ['n', 'D'] : ['n', 'n'];
    g.G = info.gris ? ['n', 'G'] : ['n', 'n'];
    g.Z = info.prata || (!enc && g.E[0] === 'E' && !info.gris && !info.cr && km.L > 70 && crinaNat) ? ['n', 'Z'] : ['n', 'n'];
    g.F = g.E[0] === 'e' && km.L > 60 && crinaNat && !info.cr && !enc ? ['f', 'f'] : (u.F < 0.5 ? ['F', 'f'] : ['F', 'F']);
    g.M = enc ? ['m', 'm'] : !crinaNat ? ['N', 'm'] : ['N', 'N'];   // o encanto não se esconde: crina natural = N/N
    g.tom = info.tom == null ? 1 : info.tom;
    return { genes: sanear(g), coat: c, mane: m };
  }

  function chaveDe(h) { return h.uid != null ? h.uid : (h.id != null ? h.id : h.name); }
  /** Os genes de um cavalo (cópia): os dele; senão os do modelo do catálogo; senão a leitura da paleta; senão do rebanho. */
  function genesDe(h) {
    h = h || {};
    var g = sanear(h.genes), cat = G.PELAGEM.catalogo || {}, chave = chaveDe(h);
    if (g) return g;
    if (h.templateId != null && cat[h.templateId]) g = sanear(cat[h.templateId]);
    if (!g && h.id != null) { var id = String(h.id).replace(/-b\d+$/, ''); if (cat[id]) g = sanear(cat[id]); }
    if (g) return g;
    if (h.palette && typeof h.palette === 'object' && hex6(h.palette.coat)) return lerPaleta(h.palette, chave).genes;
    return selvagem(S.mulberry32(fnv(chave) ^ 0x50454C42));
  }
  var fenCache = {}, fenN = 0;
  function fenotipoDe(genes, element) {
    var k = texto(genes) + '|' + element, f = fenCache[k];
    if (!f) { if (fenN >= 512) { fenCache = {}; fenN = 0; } f = fenCache[k] = fenotipo(genes, element); fenN++; }
    return f;
  }
  /** A receita de desenho de um cavalo: só para quem tem `genes` próprios válidos; senão null (desenhado pela palette).
   * O mesmo objeto para os mesmos genes e elemento (não alterar). */
  function receitaDe(h) {
    if (!h || !h.genes) return null;
    var g = sanear(h.genes);
    return g ? fenotipoDe(g, h.element).receita : null;
  }
  /** O nome da pelagem de um cavalo (com genes próprios, do catálogo ou lidos da paleta). */
  function nomeDe(h) { return h ? fenotipoDe(genesDe(h), h.element).nome : ''; }

  var Genes = {
    LOCI: LOCI, MUT: MUT, TONS: TONS, RAMPAS: RAMPAS, PONTAS: PONTAS, CRINA_ELEM: CRINA_ELEM,
    sanear: sanear, validos: validos, texto: texto, selvagem: selvagem, potro: potro,
    fenotipo: fenotipo, paletaDe: paletaDe, lerPaleta: lerPaleta, classe: classe, naMestra: naMestra,
    genesDe: genesDe, receitaDe: receitaDe, nomeDe: nomeDe
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Genes;
  else root.Genes = Genes;
})(typeof self !== 'undefined' ? self : this);
