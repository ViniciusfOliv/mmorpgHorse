/*
 * MMORPG Horse — cruzamento (protótipo descartável). Spec: docs/superpowers/specs/2026-11-06-cruzamento-design.md
 *
 * Breed é DETERMINÍSTICO: só usa o rng() que recebe (ex.: RaceSim.mulberry32), sem Math.random
 * nem Date. As funções "odds" só calculam probabilidades e NÃO consomem rng.
 *
 * ============================== MODELO ======================================
 * Fator de nível L = clamp((mareWeight·nível da égua + (1−mareWeight)·nível do garanhão) / levelSaturation, 0, 1)
 * (ECONOMY.breeding: mareWeight 0,6; levelSaturation 30). L=0 é o pior caso, L=1 o melhor.
 *
 * RARIDADE do potro: linha "same" se os pais têm a mesma raridade, senão "mixed". Base = a MENOR
 * ordem entre os pais. Quatro colunas (1 abaixo, igual, 1 acima, 2 acima da base), cada uma
 * interpolada em % entre lv1 e lv30: p = p0 + (p1 − p0)·L. Alvo da coluna k = base − 1 + k;
 * alvo fora de [0, maxRarityOrder] é preso ao limite e SOMA no alvo preso. Mítico nunca nasce
 * de cruzamento (maxRarityOrder = 3).
 *
 * GRAU (1–3 estrelas): gb = round(mareWeight·grau da égua + (1−mareWeight)·grau do garanhão); desce/mantém/sobe
 * interpolados por L; alvo fora de 1–3 soma em "mantém". Se a raridade SUBIU o potro nasce ★1;
 * se DESCEU, ★3 (sem sorteio de grau). No modelo v3 as estrelas só dão os pontos livres do treino
 * (RaceSim.freePoints): não há piso de genética por estrela nem status base sorteado.
 *
 * SORTE (D8, spec 2026-11-26-d8-sorte): sorteOf(cavalo) = genética de Sorte (potential.sorte, 0–31, saneada como no
 * RaceSim) / 31; s do par = mareWeight·s(égua) + (1−mareWeight)·s(garanhão) (sorteFactor). Nas colunas já interpoladas
 * por L, d = min(coluna 0, ECONOMY.breeding.sortePP · s) p.p. saem da coluna 0 ("1 abaixo" / "desce") e entram na
 * coluna 2 ("1 acima" / "sobe"). Só mudam os limites das faixas: o número e a ordem das chamadas de rng() não mudam,
 * e com s = 0 tudo é igual a antes. Mítico continua fora (maxRarityOrder).
 *
 * GENÉTICA (potential, 0–31 por status): por status, potInherit (50%) de herdar a de um dos pais
 * (escolhido por sorteio, 50/50); senão inteiro uniforme de 0 a 31. TIPO: o dos pais se for igual;
 * senão 50% de cada. O potro nasce sem alloc (pontos livres zerados) e sem o campo base.
 *
 * ALUGUEL: Math.round(rentalBase[raridade] · grauMult[grau−1]); Mítico não se aluga (null).
 * ENTRADAS: grau inválido (ausente, não numérico, fora de 1–3) vira ★★ ou é preso a 1–3; level não
 * numérico vale 1 e é preso a 0–50 (grauOf/levelOf).
 * CORCEL: montaria que já tem todas as skills "de linha" da sua raridade (CORCEL_SETS).
 *
 * ORDEM DE CHAMADAS DE rng() em foal() (rng = mulberry32(hash2(seedBase>>>0, 0xB0B0 + breedCounter))):
 *   1. raridade (1 chamada); rarityChanged = sinal(ordem do resultado − menor ordem dos pais)
 *   2. grau (1 chamada, só se a raridade não mudou; subiu ⇒ ★1, desceu ⇒ ★3)
 *   3. elemento (1 chamada, só se os pais têm elementos diferentes: < 0,5 ⇒ égua). Pai com elemento
 *      fora de GameData.ELEMENTS: fica o do outro, sem chamada; os dois inválidos: 1 chamada escolhe
 *      um dos elementos do catálogo (foalElement)
 *   4. sexo (1 chamada: < 0,5 ⇒ fêmea)
 *   5. genética: 2 chamadas por chave de STAT_KEYS, nos dois ramos. 1ª = porta (< potInherit ⇒ herda).
 *      Herda: 2ª escolhe o pai (< 0,5 ⇒ égua). Não herda: 2ª é o valor floor(rng()·32).
 *      (o rank de cada skill do potro, skillRanks, sai sem chamada: herdada = rank do pai − 1, mínimo 1; sorteada = 1)
 *   6. skills: se corcel com 1 pai só (g=1): 1 chamada (< 0,5 ⇒ g=2); depois min(g, candidatas) chamadas
 *      de índice (garantidas, sem reposição); 1 chamada (< skillInherit) por candidata restante, na
 *      ordem égua→garanhão; corte em skillSlots; preenchimento até bornSkills: 1 chamada de índice cada.
 *   7. nome (1 chamada: índice em FOAL_NAMES)
 *   8. paleta (1 chamada, só se os dois pais têm paleta). Desde as pelagens genéticas (2026-12-07) o valor não é mais
 *      usado — a antiga mistura das cores dos pais (hexMix) saiu, e a `palette` do potro é a cor de livro da pelagem dele
 *      (passo 11) —, mas a chamada continua sendo consumida nas mesmas condições, para os passos 1 a 7 e o que vier
 *      depois na sequência principal ficarem idênticos.
 *   9. marcas (sequência própria, mulberry32(hash2(seedBase>>>0, 0x4D410000 + breedCounter)); não muda os passos 1–8):
 *      por gene, na ordem cara, patas, corpo, 2 chamadas: 1ª < GameData.MARCAS.mutacao ⇒ mutação; 2ª com mutação escolhe
 *      o valor na lista do gene (marcaMutada: pelos pesos de GameData.MARCAS.pesos[gene], na ordem da lista — o valor k
 *      sai se u · soma < peso acumulado até k —; gene sem pesos: o índice uniforme floor(u · tamanho)); sem mutação,
 *      < 0,5 ⇒ gene da égua, senão do garanhão. Pai sem marcas válidas vale pelo modelo do catálogo (templateId) ou por
 *      marcasDoId(uid): FNV-1a 32 bits da chave (hashChave) → mulberry32 → 3 sorteios, cada um só entre os valores de
 *      antes da onda 2 das pelagens (GameData.MARCAS.antigas): o cavalo antigo sem marcas gravadas não muda de desenho.
 *      (Onda 2, 2026-12-07: a lista da cara ganhou a malacara e a do corpo o leopardo, o oveiro e o salpico, com pesos no
 *      corpo. O número de chamadas é o mesmo — 2 por gene —; só muda o valor que sai num potro COM mutação na cara ou no
 *      corpo. As patas e todo potro sem mutação ficam idênticos.)
 *  10. porte (sequência própria, mulberry32(hash2(seedBase>>>0, 0x504F0000 + breedCounter)); não muda os passos 1–9, vem depois):
 *      2 chamadas: 1ª < GameData.PORTES.mutacao ⇒ mutação; 2ª com mutação é o índice uniforme em PORTES.valores; sem mutação,
 *      < 0,5 ⇒ porte da égua, senão do garanhão. Pai sem porte válido vale pelo modelo do catálogo (templateId) ou por
 *      porteDoId(uid): hash2(hashChave(chave), 0x504F5254) → mulberry32 → 1 sorteio.
 *  11. pelagem (sequência própria, mulberry32(hash2(seedBase>>>0, 0x50454C00 + breedCounter)); não muda os passos 1–10, vem
 *      depois): Genes.potro(genes da égua, genes do garanhão, rng), SEMPRE 42 chamadas — por gene, na ordem de
 *      GameData.PELAGEM.loci (E, A, C, D, G, Z, F, M), 5 chamadas: alelo da égua (< 0,5 ⇒ o 1º), alelo do garanhão, porta
 *      da mutação (< PELAGEM.mutacao), qual alelo muda (< 0,5 ⇒ o da égua) e o alelo novo (pelas frequências do rebanho);
 *      depois o tom, 2 chamadas: porta da mutação e o valor (com mutação floor(u·3); sem, < 0,5 ⇒ o da égua). Pai sem
 *      `genes` válidos vale por Genes.genesDe: os fixos do modelo do catálogo (templateId ou id), senão a leitura da
 *      paleta dele (o alelo escondido sai do hash do uid), senão genes do rebanho pelo hash. O potro guarda `genes` e a
 *      `palette` = Genes.paletaDe(fenótipo): a cor de livro, sempre na Resurrect 64. Só desenho: nada de status ou Poder.
 * (v3: saiu o antigo passo 5, uma chamada por status para o status base; o piso de genética por
 * estrela saiu sem mudar o número de chamadas.)
 */
(function (root) {
  'use strict';

  var G = (typeof require === 'function' && typeof module !== 'undefined' && module.exports)
    ? require('./data.js') : root.GameData;
  var S = (typeof require === 'function' && typeof module !== 'undefined' && module.exports)
    ? require('./sim.js') : root.RaceSim;
  var GN = (typeof require === 'function' && typeof module !== 'undefined' && module.exports)
    ? require('./genes.js') : root.Genes;

  var TUNING = {
    // colunas: 1 abaixo, igual, 1 acima, 2 acima (percentuais)
    rarity: {
      same:  { lv1: [45, 54, 1, 0],  lv30: [30, 65, 4.5, 0.5] },
      mixed: { lv1: [35, 50, 15, 0], lv30: [20, 50, 29, 1] }
    },
    // colunas: desce, mantém, sobe
    grau: { lv1: [25, 55, 20], lv30: [10, 50, 40] },
    skillInherit: 0.35,
    potInherit: 0.5,
    maxRarityOrder: 3
  };

  var RARITY_IDS = ['comum', 'magico', 'raro', 'lendario', 'mitico'];

  var CORCEL_SETS = {
    comum: ['arranque'],
    magico: ['arranque', 'sprint'],
    raro: ['arranque', 'sprint', 'drift'],
    lendario: ['arranque', 'sprint', 'drift', 'saida-rapida'],
    mitico: ['arranque', 'sprint', 'drift', 'saida-rapida', 'arrancada-final']
  };

  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function order(m) { return G.RARITIES[m.rarity].order; }

  // Saneamento das entradas (save antigo, montaria montada à mão): grau inteiro 1–3 (sem grau ou
  // não numérico vale ★★, o grau padrão das montarias do catálogo); level número 0–maxLevel (não
  // numérico vale 1). Não muda nada para entradas válidas.
  function grauOf(mount) {
    var g = Number(mount && mount.grau);
    if (!isFinite(g) || (mount && mount.grau == null)) return 2;
    return clamp(Math.round(g), 1, 3);
  }
  function levelOf(mount) {
    var l = Number(mount && mount.level);
    if (!isFinite(l) || (mount && mount.level == null)) return 1;
    return clamp(l, 0, G.ECONOMY.maxLevel || 50);
  }

  // f = égua, m = garanhão (quem chama garante)
  function levelFactor(f, m) {
    var E = G.ECONOMY.breeding;
    return clamp((E.mareWeight * levelOf(f) + (1 - E.mareWeight) * levelOf(m)) / E.levelSaturation, 0, 1);
  }

  // Fator de Sorte (D8): genética de Sorte / 31, de 0 a 1; ausente ou não numérica vale 0.
  function sorteOf(mount) {
    var g = Number(mount && mount.potential && mount.potential.sorte);
    return isFinite(g) ? clamp(g, 0, 31) / 31 : 0;
  }
  function sorteFactor(f, m) {
    var w = G.ECONOMY.breeding.mareWeight;
    return w * sorteOf(f) + (1 - w) * sorteOf(m);
  }
  // tira até sortePP·s p.p. da coluna 0 e põe na coluna 2 (nunca deixa a coluna 0 negativa)
  function sorteShift(cols, s) {
    var d = Math.min(cols[0], G.ECONOMY.breeding.sortePP * s);
    if (d > 0) { cols[0] -= d; cols[2] += d; }
    return cols;
  }

  function lerpCols(a, b, L) {
    var out = [];
    for (var i = 0; i < a.length; i++) out.push(a[i] + (b[i] - a[i]) * L);
    return out;
  }

  // colunas de raridade (em %) para o par
  function rarityCols(f, m) {
    var row = order(f) === order(m) ? TUNING.rarity.same : TUNING.rarity.mixed;
    return sorteShift(lerpCols(row.lv1, row.lv30, levelFactor(f, m)), sorteFactor(f, m));
  }

  function rarityOdds(f, m) {
    var cols = rarityCols(f, m), base = Math.min(order(f), order(m));
    var byOrder = [0, 0, 0, 0, 0], k;
    for (k = 0; k < cols.length; k++) {
      byOrder[clamp(base - 1 + k, 0, TUNING.maxRarityOrder)] += cols[k] / 100;
    }
    var out = {};
    for (k = 0; k < RARITY_IDS.length; k++) out[RARITY_IDS[k]] = byOrder[k];
    return out;
  }

  function grauBase(f, m) {
    var w = G.ECONOMY.breeding.mareWeight;
    return Math.round(w * grauOf(f) + (1 - w) * grauOf(m));
  }

  // u ≥ soma das colunas (só por erro de arredondamento no topo): cai na última coluna com p > 0
  function lastPositive(cols) {
    for (var k = cols.length - 1; k > 0; k--) if (cols[k] > 0) return k;
    return 0;
  }

  function grauCols(f, m) { return sorteShift(lerpCols(TUNING.grau.lv1, TUNING.grau.lv30, levelFactor(f, m)), sorteFactor(f, m)); }

  function grauOdds(f, m) {
    var cols = grauCols(f, m), gb = grauBase(f, m), out = { 1: 0, 2: 0, 3: 0 };
    for (var k = 0; k < 3; k++) {
      var t = gb - 1 + k;
      if (t < 1 || t > 3) t = gb; // fora de 1–3 soma em "mantém"
      out[t] += cols[k] / 100;
    }
    return out;
  }

  function odds(f, m) {
    return { L: levelFactor(f, m), sorte: sorteFactor(f, m), rarity: rarityOdds(f, m), grau: grauOdds(f, m), rarityUpGrau: 1, rarityDownGrau: 3 };
  }

  // As estrelas do potro já combinadas com a raridade (a conta do rollGrau, sem rng): { 1: p, 2: p, 3: p }, soma 1.
  // Raridade acima da base (a menor ordem dos pais) ⇒ ★1; abaixo ⇒ ★3; igual ⇒ reparte pelo grauOdds.
  function grauTotal(f, m) {
    var r = rarityOdds(f, m), g = grauOdds(f, m), base = Math.min(order(f), order(m)), out = { 1: 0, 2: 0, 3: 0 };
    for (var i = 0; i < RARITY_IDS.length; i++) {
      var p = r[RARITY_IDS[i]];
      if (i > base) out[1] += p;
      else if (i < base) out[3] += p;
      else for (var e = 1; e <= 3; e++) out[e] += p * g[e];
    }
    return out;
  }

  // 1 chamada de rng()
  function rollRarity(rng, f, m) {
    var cols = rarityCols(f, m), base = Math.min(order(f), order(m));
    var u = rng() * 100, acc = 0, k;
    for (k = 0; k < cols.length; k++) {
      acc += cols[k];
      if (u < acc) break;
    }
    if (k >= cols.length) k = lastPositive(cols); // erro de arredondamento no topo
    return RARITY_IDS[clamp(base - 1 + k, 0, TUNING.maxRarityOrder)];
  }

  // rarityChanged: 1 subiu, -1 desceu, 0 igual. Só o caso 0 consome rng() (1 chamada).
  function rollGrau(rng, f, m, rarityChanged) {
    if (rarityChanged === 1) return 1;
    if (rarityChanged === -1) return 3;
    var cols = grauCols(f, m), u = rng() * 100, acc = 0, k;
    for (k = 0; k < 3; k++) {
      acc += cols[k];
      if (u < acc) break;
    }
    if (k > 2) k = lastPositive(cols);
    return clamp(grauBase(f, m) - 1 + k, 1, 3);
  }

  function rentalPrice(mount) {
    var E = G.ECONOMY.breeding, base = E.rentalBase[mount.rarity];
    if (base === undefined || mount.rarity === 'mitico') return null;
    return Math.round(base * E.grauMult[grauOf(mount) - 1]);
  }

  function isCorcel(mount) {
    var set = CORCEL_SETS[mount.rarity], sk = mount.skills || [];
    if (!set) return false;
    for (var i = 0; i < set.length; i++) if (sk.indexOf(set[i]) < 0) return false;
    return true;
  }

  // Elemento do potro. Pais válidos: igual ao de sempre (1 chamada só se diferem). Um pai com
  // elemento fora de GameData.ELEMENTS: fica o do outro, sem chamada. Os dois inválidos: 1 chamada
  // escolhe entre os elementos do catálogo (ordem de Object.keys).
  function foalElement(rng, ef, em) {
    var okF = Object.prototype.hasOwnProperty.call(G.ELEMENTS, ef), okM = Object.prototype.hasOwnProperty.call(G.ELEMENTS, em);
    if (okF && okM) return ef === em ? ef : (rng() < 0.5 ? ef : em);
    if (okF) return ef;
    if (okM) return em;
    var all = Object.keys(G.ELEMENTS);
    return all[Math.floor(rng() * all.length)];
  }
  function compatible(id, element) {
    var sk = G.SKILLS[id];
    return !!sk && (sk.element === 'geral' || sk.element === element);
  }

  // ids das skills dos pais (égua depois garanhão) que o potro pode herdar
  function skillCandidates(f, m, element) {
    var out = [], lists = [f.skills || [], m.skills || []];
    for (var l = 0; l < 2; l++) {
      for (var i = 0; i < lists[l].length; i++) {
        var id = lists[l][i];
        if (compatible(id, element) && out.indexOf(id) < 0) out.push(id);
      }
    }
    return out;
  }

  // genética herdada de um pai, saneada para inteiro 0–31 (save antigo ou montaria montada à mão)
  function potOf(mount, k) {
    var v = Number(mount.potential && mount.potential[k]);
    return isFinite(v) ? clamp(Math.floor(v), 0, 31) : 0;
  }

  // ---- marcas (spec 2026-11-12-cavalos-marcas §2) ----
  var MARCA_GENES = ['cara', 'patas', 'corpo'];

  // FNV-1a de 32 bits sobre os code units da string
  function hashChave(chave) {
    var h = 0x811c9dc5, str = String(chave), i;
    for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function marcasValidas(m) {
    if (!m || typeof m !== 'object') return false;
    for (var i = 0; i < MARCA_GENES.length; i++) {
      if (G.MARCAS[MARCA_GENES[i]].indexOf(m[MARCA_GENES[i]]) < 0) return false;
    }
    return true;
  }

  // (só entre os valores de antes da onda 2 das pelagens — GameData.MARCAS.antigas —: as marcas calculadas do
  // identificador de um cavalo antigo são as de sempre; os padrões novos só nascem de cruzamento ou vêm gravados)
  function marcasDoId(chave) {
    var r = S.mulberry32(hashChave(chave)), out = {}, i, lista, n, A = G.MARCAS.antigas || {};
    for (i = 0; i < MARCA_GENES.length; i++) {
      lista = G.MARCAS[MARCA_GENES[i]];
      n = A[MARCA_GENES[i]] > 0 && A[MARCA_GENES[i]] <= lista.length ? A[MARCA_GENES[i]] : lista.length;
      out[MARCA_GENES[i]] = lista[Math.floor(r() * n)];
    }
    return out;
  }

  // Marcas de um cavalo (spec 2026-11-12-cavalos-marcas §2; só desenho): as dele, se válidas; senão as fixas do
  // modelo do catálogo (templateId); senão as calculadas da chave por marcasDoId — o mesmo cavalo fica sempre igual,
  // sem sorteio. Cada chamador passa a sua chave de fallback (uid, id ou nome). Devolve uma cópia só com os 3 genes.
  function marcasDe(marcas, templateId, chave) {
    var m = null, cat, i;
    if (marcasValidas(marcas)) m = marcas;
    else {
      if (templateId != null) {
        cat = G.STARTERS.concat(G.WILD_HORSES);
        for (i = 0; i < cat.length; i++) if (cat[i].id === templateId && marcasValidas(cat[i].marcas)) { m = cat[i].marcas; break; }
      }
      if (!m) m = marcasDoId(chave);
    }
    return { cara: m.cara, patas: m.patas, corpo: m.corpo };
  }
  function marcasDePai(p) { return marcasDe(p.marcas, p.templateId, p.uid != null ? p.uid : (p.id != null ? p.id : p.name)); }

  // O valor de um gene de marca que sofreu mutação, para o sorteio u em [0, 1): pelos pesos de GameData.MARCAS.pesos[gene]
  // (na ordem da lista do gene); gene sem pesos (ou com a tabela de outro tamanho): o índice uniforme, como sempre foi.
  function marcaMutada(g, u) {
    var lista = G.MARCAS[g], pesos = G.MARCAS.pesos && G.MARCAS.pesos[g], i, total = 0, acum = 0;
    if (!pesos || pesos.length !== lista.length) return lista[Math.floor(u * lista.length)];
    for (i = 0; i < pesos.length; i++) total += pesos[i];
    for (i = 0; i < pesos.length; i++) { acum += pesos[i]; if (u * total < acum) return lista[i]; }
    return lista[lista.length - 1];
  }

  function rollMarcas(opts) {
    var r = S.mulberry32(S.hash2(opts.seedBase >>> 0, 0x4D410000 + opts.breedCounter));
    var mf = marcasDePai(opts.f), mm = marcasDePai(opts.m), out = {}, i, g, mut, pick;
    for (i = 0; i < MARCA_GENES.length; i++) {
      g = MARCA_GENES[i];
      mut = r() < G.MARCAS.mutacao;
      pick = r();
      out[g] = mut ? marcaMutada(g, pick) : (pick < 0.5 ? mf[g] : mm[g]);
    }
    return out;
  }

  // ---- porte (spec 2026-11-13-cavalos-portes §3) ----
  function porteValido(p) { return G.PORTES.valores.indexOf(p) >= 0; }

  // fluxo diferente do de marcasDoId, para o porte não acompanhar as marcas
  function porteDoId(chave) {
    var r = S.mulberry32(S.hash2(hashChave(chave), 0x504F5254));
    return G.PORTES.valores[Math.floor(r() * G.PORTES.valores.length)];
  }

  // Porte de um cavalo (só desenho): o dele, se válido; senão o do modelo do catálogo (templateId); senão porteDoId(chave).
  function porteDe(porte, templateId, chave) {
    var cat, i;
    if (porteValido(porte)) return porte;
    if (templateId != null) {
      cat = G.STARTERS.concat(G.WILD_HORSES);
      for (i = 0; i < cat.length; i++) if (cat[i].id === templateId && porteValido(cat[i].porte)) return cat[i].porte;
    }
    return porteDoId(chave);
  }
  function porteDePai(p) { return porteDe(p.porte, p.templateId, p.uid != null ? p.uid : (p.id != null ? p.id : p.name)); }

  function rollPorte(opts) {
    var r = S.mulberry32(S.hash2(opts.seedBase >>> 0, 0x504F0000 + opts.breedCounter));
    var mut = r() < G.PORTES.mutacao, pick = r(), lista = G.PORTES.valores;
    if (mut) return lista[Math.floor(pick * lista.length)];
    return pick < 0.5 ? porteDePai(opts.f) : porteDePai(opts.m);
  }

  // ---- pelagem (spec 2026-12-07-pelagens-geneticas-design §3): os genes do potro, pela sequência própria do passo 11 ----
  function rollGenes(opts) {
    var r = S.mulberry32(S.hash2(opts.seedBase >>> 0, 0x50454C00 + opts.breedCounter));
    return GN.potro(GN.genesDe(opts.f), GN.genesDe(opts.m), r);
  }

  function foal(opts) {
    var f = opts.f, m = opts.m, breedCounter = opts.breedCounter;
    var rng = S.mulberry32(S.hash2(opts.seedBase >>> 0, 0xB0B0 + breedCounter));
    var keys = G.STAT_KEYS, i, k;

    // 1-2. raridade e grau
    var rarity = rollRarity(rng, f, m);
    var diff = G.RARITIES[rarity].order - Math.min(order(f), order(m));
    var rarityChanged = diff > 0 ? 1 : (diff < 0 ? -1 : 0);
    var grau = rollGrau(rng, f, m, rarityChanged);
    var R = G.RARITIES[rarity];

    // 3-4. elemento e sexo
    var element = foalElement(rng, f.element, m.element);
    var sex = rng() < 0.5 ? 'f' : 'm';

    // 5. genética (2 chamadas por chave)
    var potential = {};
    for (i = 0; i < keys.length; i++) {
      k = keys[i];
      if (rng() < TUNING.potInherit) {
        potential[k] = potOf(rng() < 0.5 ? f : m, k);
      } else {
        potential[k] = Math.floor(rng() * 32);
      }
    }

    // 6. skills
    var cands = skillCandidates(f, m, element), inherited = [];
    var g = (isCorcel(f) ? 1 : 0) + (isCorcel(m) ? 1 : 0);
    if (g === 1 && rng() < 0.5) g = 2;
    var n = Math.min(g, cands.length), idx;
    for (i = 0; i < n; i++) {
      idx = Math.floor(rng() * cands.length);
      inherited.push(cands.splice(idx, 1)[0]);
    }
    for (i = 0; i < cands.length; i++) if (rng() < TUNING.skillInherit) inherited.push(cands[i]);
    if (inherited.length > R.skillSlots) inherited.length = R.skillSlots;
    var pool = [], id;
    for (id in G.SKILLS) {
      if (Object.prototype.hasOwnProperty.call(G.SKILLS, id) && compatible(id, element) && inherited.indexOf(id) < 0) pool.push(id);
    }
    var herdadas = inherited.length;   // daqui para a frente, só as sorteadas para completar o mínimo
    while (inherited.length < R.bornSkills && pool.length) {
      idx = Math.floor(rng() * pool.length);
      inherited.push(pool.splice(idx, 1)[0]);
    }
    // rank das skills (sem chamada de rng): a herdada fica um rank abaixo do pai que a tem (o maior, se os dois
    // têm; mínimo 1); a sorteada para completar o mínimo nasce no rank 1
    var skillRanks = {};
    for (i = 0; i < inherited.length; i++) {
      var rk = 1;
      if (i < herdadas) {
        var rf = (f.skills || []).indexOf(inherited[i]) >= 0 ? S.rankOf(f, inherited[i]) : 0;
        var rm = (m.skills || []).indexOf(inherited[i]) >= 0 ? S.rankOf(m, inherited[i]) : 0;
        rk = Math.max(1, Math.max(rf, rm) - 1);
      }
      skillRanks[inherited[i]] = rk;
    }

    // 7. nome
    var name = G.FOAL_NAMES[Math.floor(rng() * G.FOAL_NAMES.length)];

    // 8. paleta: a chamada da antiga mistura continua sendo consumida (ver o cabeçalho); a cor sai dos genes, no passo 11
    if (f.palette && m.palette) rng();

    // 11. pelagem (sequência própria): os genes do potro e a cor de livro deles
    var genes = rollGenes(opts), palette = GN.paletaDe(GN.fenotipo(genes, element));

    return {
      uid: 'm' + opts.nextUid, templateId: null, name: name, especie: 'cavalo', element: element, rarity: rarity, grau: grau, sex: sex,
      level: 1, xp: 0, skills: inherited, skillRanks: skillRanks, potential: potential, palette: palette, breedLeft: G.BREED_LEFT[sex],
      parents: { f: { uid: f.uid || null, name: f.name }, m: { uid: m.uid || null, name: m.name } },
      born: breedCounter,
      marcas: rollMarcas(opts),
      porte: rollPorte(opts),
      genes: genes
    };
  }

  // D1: preço em Ouro da próxima vaga do estábulo para quem tem `vagas` vagas (inteiro): stableSlotPrices[vagas − início];
  // null no máximo pelo Ouro ou acima dele (saves antigos com até 8), e com entrada inválida.
  function precoVaga(vagas) {
    var E = G.ECONOMY.breeding, n = vagas;
    if (typeof n !== 'number' || !isFinite(n) || Math.floor(n) !== n || n >= E.stableSlotsMax) return null;
    var p = E.stableSlotPrices[Math.max(0, n - E.stableSlotsStart)];
    return typeof p === 'number' ? p : null;
  }

  var Breed = {
    TUNING: TUNING,
    RARITY_IDS: RARITY_IDS,
    CORCEL_SETS: CORCEL_SETS,
    levelFactor: levelFactor,
    sorteOf: sorteOf,
    sorteFactor: sorteFactor,
    rarityOdds: rarityOdds,
    grauOdds: grauOdds,
    odds: odds,
    grauTotal: grauTotal,
    rollRarity: rollRarity,
    rollGrau: rollGrau,
    rentalPrice: rentalPrice,
    precoVaga: precoVaga,
    isCorcel: isCorcel,
    skillCandidates: skillCandidates,
    hashChave: hashChave,
    marcasDoId: marcasDoId,
    marcaMutada: marcaMutada,
    marcasDe: marcasDe,
    marcasValidas: marcasValidas,
    porteValido: porteValido,
    porteDoId: porteDoId,
    porteDe: porteDe,
    foal: foal
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Breed;
  else root.Breed = Breed;
})(typeof self !== 'undefined' ? self : this);
