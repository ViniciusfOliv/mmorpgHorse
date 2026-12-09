/*
 * MMORPG Horse — marcas, jóquei e faíscas nos moldes (protótipo). Spec: docs/superpowers/specs/2026-11-12-cavalos-marcas-design.md §3–§5
 *
 * Módulo PURO: sem DOM, sem canvas, sem estado, sem Math.random; as entradas nunca são mutadas. Mesmas
 * entradas ⇒ mesmas camadas. Recebe os índices de papel de UM quadro de molde (idx[y·w + x]; papéis de
 * tools/moldes-lib.mjs: 0 vazio, 1 contorno, 2 pelagem, 3 pelagem-sombra, 4/5 crina, 6 detalhe, 7 roupa do
 * jóquei, 8 pele, 9 sela) e as âncoras desse quadro (as do JSON do molde: { footY, nose:[x,y], saddle:[x,y]|null,
 * bbox:{x,y,w,h} }, mais o campo opcional larguraUtil do molde) e devolve CAMADAS (Uint8Array w·h) que o
 * sprites.js pinta por cima da recoloração. Sem âncora (ou bbox vazio): zonas e camadas zeradas, sem lançar.
 * Os limites ficam nas constantes de LIMITES (exportadas, só leitura), para o ajuste fino no portão visual.
 *
 * ============================== ZONAS: zonas(idx, w, h, ancora) =============================
 * Só pixels de pelagem (2 e 3); o resto é zona 0. Cada pixel de pelagem cai em uma zona só:
 *   1 cara:  distância (euclidiana) ao nose ≤ caraRaio · L (0,19; L = ancora.larguraUtil, a largura do retrato do
 *            molde, igual em todos os quadros; sem ela, bbox.w) e y ≤ nose.y + caraBaixo (1 px). Raio e corte
 *            presos ao focinho ⇒ a zona não cresce nem encolhe no galope; o alvo é a cabeça, sem pescoço nem
 *            orelhas (nos 4 moldes antigos: borda de baixo sempre nose.y + 1, área variando ≤ 18% nos 9 quadros;
 *            nos 12 dos portes, borda em nose.y ou nose.y + 1 e área variando até 111%: ver PENDENTES_2A no
 *            moldes-test);
 *   2 patas: y > footY − barriga · bbox.h (0,30), a "linha da barriga";
 *   3 corpo: o resto.
 * PERNAS (perna[i] = −1 fora das patas):
 *   - pernas = componentes 4-conexas da zona de patas. Uma componente com cascos separados nas suas
 *     linhasCascos (3) linhas de baixo é partida na coluna do vão entre eles. Cascos = os pedaços 4-conexos da
 *     componente dentro dessas linhas (pedaços cujas colunas se cruzam contam como um); entre dois cascos
 *     seguidos, coluna de corte = floor((última coluna do da esquerda + primeira do da direita + 1) / 2), e
 *     x < corte fica na parte da esquerda. (Projetar as colunas não basta: casco inclinado encosta, em x, na
 *     perna vizinha sem tocar nela — ondas galope-3.)
 *   - lado: traseira se o centro da perna (média dos x) fica à esquerda da referência (x da sela; sem sela, o meio
 *     do bbox), senão dianteira. Lado com mais de 2: a perna menor junta-se à vizinha mais perto (centro) do
 *     mesmo lado (empate: a da esquerda), até sobrarem 2 — pernas que o desenho não separa contam como uma;
 *   - no lado, a de perto é a de MAIS pixels; empate: a que desce mais (maior y), depois a da esquerda.
 *     Lado com uma perna só: é a de perto;
 *   - ordem fixa: 0 traseira de perto, 1 dianteira de perto, 2 traseira de longe, 3 dianteira de longe.
 *   Quadro com menos pernas (ou sem cara) só pinta o que achou.
 *
 * ============== MARCAS: camadaMarcas(idx, w, h, ancora, marcas, semente) =======================
 * A camada DE ANTES, hoje só de reserva: vale para o molde sem o dado da pelagem (os de 64 px e os testes deles). Nos
 * moldes de 96 px quem desenha é a camadaPelagem (a PELAGEM HÍBRIDA, mais abaixo), com os MESMOS ids e outro desenho:
 * patas 0–4 = os CALÇADOS (0 sem calçados · 1 calçado baixo traseiro · 2 calçado baixo nos quatro · 3 calçado alto
 * traseiro · 4 calçado alto nos quatro), malhado = pampa, pintado = manta (appaloosa), ruao = rosilho.
 * marcas = { cara, patas, corpo } (GameData.MARCAS); cada campo fora da lista vale como "sem marca".
 * Camada: 0 nada · 1 branco (sobre o papel 2) · 2 branco-sombra (sobre o papel 3) · 3 escuro (pintado).
 * Só pinta pelagem, e cada marca só na zona dela (contorno, crina, jóquei e sela nunca mudam).
 *   CENTRO DA CARA (S): o pixel de cara mais perto do ponto médio entre o nose e o pixel mais alto da zona da
 *     cara (o primeiro na ordem de leitura); empate: o primeiro na ordem de leitura.
 *   estrela: S e os 2 primeiros pixels de cara entre (x+1,y), (x,y+1), (x−1,y), (x,y−1) ⇒ até 3 px (2 a 3 em
 *            todos os quadros dos 4 moldes antigos; nos 12 dos portes, 1 px em 3 quadros do galope do robusto-ondas;
 *            só 1 se S for um pixel de cara isolado).
 *   listra:  pixels de cara a até 0,75 px do segmento S → F (1 a 2 px de largura, da testa ao focinho), F = o
 *            pixel de cara mais perto do nose (o nose costuma ser contorno, e o focinho pode fazer curva).
 *   frente:  toda a zona da cara.
 *   patas N (só nesta camada de reserva; na pelagem híbrida o mesmo id é um calçado da tabela acima): N "meias" =
 *            as 3 linhas de baixo (fundo − 2 … fundo, fundo = maior y da perna) das N primeiras pernas ACHADAS, na
 *            ordem fixa (quadro sem a perna 1 passa para a 2): o número de meias visíveis fica limitado às pernas
 *            achadas, e cada perna a mais pinta uma meia a mais.
 *   Padrões do corpo, presos à REFERÊNCIA (sela; sem sela, o centro do bbox, arredondado para baixo):
 *     (u, v) = (x − ref.x, y − ref.y), então o padrão é o mesmo em todos os quadros do galope.
 *   malhado: rng = mulberry32(hash2(semente, 0x4D414C48)); 1 chamada: n = 2 + floor(3·rng) manchas; por mancha
 *     4 chamadas: cx = −20 + L·(k + 0,5) + (rng − 0,5)·L/2 (L = 34/n), cy = 2 + 6·rng, rx = 3,5 + 3·rng,
 *     ry = 2,5 + 2,5·rng. Pinta se (du/rx)² + (dv/ry)² ≤ 1 + 0,4·(ruído(u,v) − 0,5) em alguma mancha
 *     (ruído = byte de hash2(hash2(semente ^ 0x52554944, u), v) / 255: borda irregular, presa a (u, v)).
 *   pintado: células 3×3 de (u, v); em cada uma, h = hash2(hash2(semente ^ 0x50494E54, cu), cv): pinta se
 *     (h & 255) < 154 (60%) um ponto de 1 px (escuro) em ((h >>> 8) % 3, (h >>> 16) % 3) da célula (~6,7%).
 *   ruão: blocos 5×2 de (u, v) (posição p = du + 5·dv, 0–9); h = hash2(hash2(semente ^ 0x5255414F, bu), bv),
 *     m = 3 ou 7 (h & 1), d = (h >>> 1) % 10: branco se (m·p + d) % 10 < 3 — exatamente 3 de cada 10 (30%).
 *
 * ================== JÓQUEI: camadaJoquei(idx, w, h, ancora, padrao) ==========================
 * Camada: 0 nada · 1 tom 2 da seda (padrão) · 2 capacete · 3 manta.
 *   manta: todo pixel de sela (9).
 *   capacete: grupos 4-conexos do papel 7; o de cima é o primeiro com ≥ 3 px na ordem de leitura (nenhum com
 *     3: o primeiro). LINHA DO CAPACETE = maior y desse grupo, cortada no fundo do rosto (o grupo 8-conexo de
 *     pele que tem o pixel de pele mais alto) quando o rosto acaba antes — o cabelo pode ligar o capacete à
 *     roupa. Quadro SEM pele (sem rosto para cortar; nos moldes, o galope do robusto-ondas e o parado do
 *     esguio-folhas): a linha fica a no máximo LIMITES.capaceteSemPele − 1 linhas abaixo do topo do grupo — sem
 *     o corte, o grupo de cima é a cabeça e o tronco juntos, e o capacete cobria metade da roupa.
 *     Capacete = os pixels do grupo de cima até a linha.
 *   padrão (GameData.JOQUEI.padroes; fora da lista vale liso): só no papel 7 fora do capacete e abaixo da
 *     linha, em (u, v) relativos à referência (como as marcas do corpo), ~1/3 dos pixels:
 *       liso nada · listras u % 3 = 0 · faixa (u + v) % 6 < 2 · xadrez casas 2×2 alternadas sem o canto de baixo
 *       à direita (3/8) · estrelas cruzes de 5 px numa grade 4×4, fileiras alternadas deslocadas 2 (5/16) ·
 *       losangos (u + v) % 6 = 0 ou (u − v) % 6 = 0, a rede de diagonais (11/36). (% sempre positivo.)
 *     Nos 120 quadros parado/galope dos 12 moldes dos portes o padrão fica entre 15% e 45% da seda (sempre menos
 *     que a base; nos 4 moldes antigos, entre 18% e 44%).
 *
 * ================== FAÍSCAS: faiscas(semente, n) =============================================
 * n faíscas { dx, dy, fase }: dx, dy em [0, 1] na caixa do cavalo com margem (quem desenha escolhe a margem),
 * fase em [0, 1). rng = mulberry32(hash2(semente, 0x46410000)); 1 chamada: giro; por faísca 3 chamadas: posição
 * t = (giro + (k + 0,2 + 0,6·rng) / n) % 1 no perímetro (topo, direita, baixo, esquerda, nesta ordem), recuo para
 * dentro (0,2·rng da distância ao centro) e fase. n inválido ou ≤ 0: []; n é preso a no máximo 16.
 * N_FAISCAS e BRILHO (mistura da cor da raridade na faixa de brilho da crina) são por raridade (spec §5).
 */
(function (root) {
  'use strict';

  var G = (typeof require === 'function' && typeof module !== 'undefined' && module.exports)
    ? require('./data.js') : root.GameData;
  var S = (typeof require === 'function' && typeof module !== 'undefined' && module.exports)
    ? require('./sim.js') : root.RaceSim;

  // Limites das zonas (ajuste fino no portão visual).
  var CARA_RAIO = 0.19;   // raio da cara a partir do nose, em fração de larguraUtil (sem ela, de bbox.w)
  var CARA_BAIXO = 1;     // a cara vai até nose.y + CARA_BAIXO (corte preso ao focinho)
  var BARRIGA = 0.30;     // linha da barriga = footY − BARRIGA · bbox.h
  var LINHAS_CASCOS = 3;  // linhas de baixo de uma perna onde se procuram cascos separados
  // capacete de um quadro SEM pele do jóquei (sem rosto para cortar a linha): no máximo estas linhas a partir do topo da
  // roupa. É o 3º quartil da altura do capacete nos 110 quadros com pele dos 12 moldes dos portes (mediana 3; 75 % até 4)
  var CAPACETE_SEM_PELE = 4;
  var MAX_FAISCAS = 16;
  // Lote 96 (2026-12-06, spec 2026-12-04-cavalos-96 §3): no cavalo de 96 (larguraUtil de 79 a 86; os de 64 ficam até ~62)
  // os tamanhos absolutos em pixels sobem ×1,5, arredondados para cima, para as marcas não ficarem finas. Os padrões
  // (pintado, ruão, jóquei) leem a coordenada dividida pelo fator: o desenho do padrão fica 1,5× maior.
  var MARCAS_96 = { largura: 70, fator: 1.5 };
  function fatorMarcas(a) { var L = a && (a.larguraUtil > 0 ? a.larguraUtil : a.bbox && a.bbox.w); return L > MARCAS_96.largura ? MARCAS_96.fator : 1; }
  function emPx(v, f) { return Math.ceil(v * f - 1e-9); }
  var LIMITES = { caraRaio: CARA_RAIO, caraBaixo: CARA_BAIXO, barriga: BARRIGA, linhasCascos: LINHAS_CASCOS, capaceteSemPele: CAPACETE_SEM_PELE };
  if (Object.freeze) Object.freeze(LIMITES);

  var N_FAISCAS = { comum: 0, magico: 0, raro: 3, lendario: 5, mitico: 5 };
  var BRILHO = { comum: 0, magico: 0.25, raro: 0.30, lendario: 0.45, mitico: 0.45 };

  function mod(a, n) { return ((a % n) + n) % n; }
  function pelagem(v) { return v === 2 || v === 3; }
  function ancoraValida(a) { return !!(a && a.bbox && a.bbox.w > 0 && a.bbox.h > 0); }
  function emLista(lista, v) { return lista.indexOf(v) >= 0; }
  function vazias(n) {
    var perna = new Int8Array(n);
    for (var i = 0; i < n; i++) perna[i] = -1;
    return { zona: new Uint8Array(n), perna: perna };
  }
  // Referência dos padrões: a sela; sem sela (retrato), o centro do bbox.
  function referencia(a) {
    if (a.saddle) return [a.saddle[0], a.saddle[1]];
    return [Math.floor(a.bbox.x + a.bbox.w / 2), Math.floor(a.bbox.y + a.bbox.h / 2)];
  }

  // ------------------------------------------------------------------ zonas
  function zonas(idx, w, h, ancora) {
    var n = w * h, Z = vazias(n), zona = Z.zona, perna = Z.perna;
    if (!ancoraValida(ancora)) return Z;
    var bb = ancora.bbox, nose = ancora.nose;
    var L = ancora.larguraUtil > 0 ? ancora.larguraUtil : bb.w, raio2 = Math.pow(CARA_RAIO * L, 2), caraBaixo = emPx(CARA_BAIXO, fatorMarcas(ancora));
    var barriga = (typeof ancora.footY === 'number' && ancora.footY >= 0) ? ancora.footY - BARRIGA * bb.h : Infinity;
    var x, y, i;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      if (!pelagem(idx[i])) continue;
      if (nose && y <= nose[1] + caraBaixo && (x - nose[0]) * (x - nose[0]) + (y - nose[1]) * (y - nose[1]) <= raio2) zona[i] = 1;
      else if (y > barriga) zona[i] = 2;
      else zona[i] = 3;
    }
    marcarPernas(zona, perna, w, h, ancora);
    return Z;
  }

  // Componentes 4-conexas da zona 2, cada uma uma lista de índices (na ordem de leitura do primeiro pixel).
  function componentesPatas(zona, w, h) {
    var n = w * h, visto = new Uint8Array(n), lista = [], i;
    for (i = 0; i < n; i++) {
      if (zona[i] !== 2 || visto[i]) continue;
      var px = [], pilha = [i];
      visto[i] = 1;
      while (pilha.length) {
        var j = pilha.pop(), x = j % w, y = (j / w) | 0;
        px.push(j);
        var viz = [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1];
        for (var k = 0; k < 4; k++) if (viz[k] >= 0 && zona[viz[k]] === 2 && !visto[viz[k]]) { visto[viz[k]] = 1; pilha.push(viz[k]); }
      }
      lista.push(px);
    }
    return lista;
  }

  // Parte uma componente nos vãos entre cascos das suas LINHAS_CASCOS linhas de baixo: os cascos são os pedaços
  // 4-conexos da componente dentro dessas linhas; pedaços com colunas que se cruzam contam como um casco só.
  function partirCascos(px, w, linhas) {
    linhas = linhas || LINHAS_CASCOS;
    var fundo = -1, k, x, y, dentro = {}, visto = {};
    for (k = 0; k < px.length; k++) { y = (px[k] / w) | 0; if (y > fundo) fundo = y; }
    for (k = 0; k < px.length; k++) if (((px[k] / w) | 0) > fundo - linhas) dentro[px[k]] = 1;
    var cascos = [];
    for (k = 0; k < px.length; k++) {
      if (!dentro[px[k]] || visto[px[k]]) continue;
      var c = { x0: Infinity, x1: -1 }, pilha = [px[k]];
      visto[px[k]] = 1;
      while (pilha.length) {
        var j = pilha.pop();
        x = j % w;
        if (x < c.x0) c.x0 = x;
        if (x > c.x1) c.x1 = x;
        var viz = [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w];
        for (var v = 0; v < 4; v++) if (dentro[viz[v]] && !visto[viz[v]]) { visto[viz[v]] = 1; pilha.push(viz[v]); }
      }
      cascos.push(c);
    }
    cascos.sort(function (a, b) { return a.x0 - b.x0; });
    var cortes = [], fim = cascos.length ? cascos[0].x1 : -1;
    for (k = 1; k < cascos.length; k++) {
      if (cascos[k].x0 > fim) cortes.push(Math.floor((fim + cascos[k].x0 + 1) / 2));
      if (cascos[k].x1 > fim) fim = cascos[k].x1;
    }
    if (!cortes.length) return [px];
    var partes = [];
    for (k = 0; k <= cortes.length; k++) partes.push([]);
    for (k = 0; k < px.length; k++) {
      x = px[k] % w;
      var p = 0;
      while (p < cortes.length && x >= cortes[p]) p++;
      partes[p].push(px[k]);
    }
    return partes;
  }

  function resumo(px, w) {
    var soma = 0, fundo = -1;
    for (var k = 0; k < px.length; k++) { soma += px[k] % w; if (((px[k] / w) | 0) > fundo) fundo = (px[k] / w) | 0; }
    return { px: px, n: px.length, fundo: fundo, cx: soma / px.length };
  }

  function marcarPernas(zona, perna, w, h, ancora) {
    var comps = componentesPatas(zona, w, h), pernas = [], k, j;
    for (k = 0; k < comps.length; k++) {
      var partes = partirCascos(comps[k], w, emPx(LINHAS_CASCOS, fatorMarcas(ancora)));
      for (j = 0; j < partes.length; j++) pernas.push(resumo(partes[j], w));
    }
    var refX = referencia(ancora)[0], tras = [], frente = [];
    for (k = 0; k < pernas.length; k++) (pernas[k].cx < refX ? tras : frente).push(pernas[k]);
    // lado com mais de 2: a menor junta-se à vizinha mais perto do mesmo lado
    function juntar(lado) {
      while (lado.length > 2) {
        var m = 0;
        for (var a = 1; a < lado.length; a++) if (lado[a].n < lado[m].n) m = a;
        var alvo = -1;
        for (var b = 0; b < lado.length; b++) {
          if (b === m) continue;
          var d = Math.abs(lado[b].cx - lado[m].cx);
          if (alvo < 0 || d < Math.abs(lado[alvo].cx - lado[m].cx) ||
              (d === Math.abs(lado[alvo].cx - lado[m].cx) && lado[b].cx < lado[alvo].cx)) alvo = b;
        }
        lado[alvo] = resumo(lado[alvo].px.concat(lado[m].px), w);
        lado.splice(m, 1);
      }
      // de perto primeiro: mais pixels; empate: desce mais; depois a da esquerda (e, por fim, o 1º pixel)
      return lado.sort(function (p, q) { return (q.n - p.n) || (q.fundo - p.fundo) || (p.cx - q.cx) || (p.px[0] - q.px[0]); });
    }
    tras = juntar(tras); frente = juntar(frente);
    var ordem = [tras[0], frente[0], tras[1], frente[1]];
    for (k = 0; k < 4; k++) if (ordem[k]) for (j = 0; j < ordem[k].px.length; j++) perna[ordem[k].px[j]] = k;
  }

  // ------------------------------------------------------------------ marcas
  // O pixel de cara mais perto de (px, py); empate: o primeiro na ordem de leitura. −1 sem cara.
  function maisPerto(zona, w, h, px, py) {
    var melhor = -1, dMin = Infinity;
    for (var i = 0; i < w * h; i++) {
      if (zona[i] !== 1) continue;
      var dx = i % w - px, dy = ((i / w) | 0) - py, d = dx * dx + dy * dy;
      if (d < dMin) { dMin = d; melhor = i; }
    }
    return melhor;
  }
  // Centro da cara: o pixel de cara mais perto do meio entre o nose e o pixel mais alto da zona.
  function centroCara(zona, w, h, nose) {
    var topo = -1;
    for (var i = 0; i < w * h && topo < 0; i++) if (zona[i] === 1) topo = i;
    if (topo < 0 || !nose) return -1;
    return maisPerto(zona, w, h, (topo % w + nose[0]) / 2, (((topo / w) | 0) + nose[1]) / 2);
  }

  function distSegmento2(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    var t = l2 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    var dx = px - (ax + t * vx), dy = py - (ay + t * vy);
    return dx * dx + dy * dy;
  }

  // ruído de 0 a 1 preso a (u, v)
  function ruido(semente, u, v) { return (S.hash2(S.hash2(semente ^ 0x52554944, u), v) & 255) / 255; }

  function manchasMalhado(semente, f) {
    f = f || 1;
    var rng = S.mulberry32(S.hash2(semente, 0x4D414C48)), n = 2 + Math.floor(3 * rng()), L = 34 / n, out = [];
    for (var k = 0; k < n; k++) {
      out.push({
        cx: f * (-20 + L * (k + 0.5) + (rng() - 0.5) * L / 2),
        cy: f * (2 + 6 * rng()),
        rx: f * (3.5 + 3 * rng()),
        ry: f * (2.5 + 2.5 * rng())
      });
    }
    return out;
  }

  function camadaMarcas(idx, w, h, ancora, marcas, semente) {
    var n = w * h, out = new Uint8Array(n);
    if (!marcas || !ancoraValida(ancora)) return out;
    var M = G.MARCAS;
    var cara = emLista(M.cara, marcas.cara) ? marcas.cara : 'nenhuma';
    var patas = emLista(M.patas, marcas.patas) ? marcas.patas : 0;
    var corpo = emLista(M.corpo, marcas.corpo) ? marcas.corpo : 'liso';
    // (onda 2 das pelagens, 2026-12-07: esta camada de reserva não conhece os valores novos — a malacara vale pela
    // "frente" daqui, que é a zona da cara inteira, e o leopardo, o oveiro e o salpico ficam sem desenho no corpo)
    if (cara === 'malacara') cara = 'frente';
    if (corpo !== 'malhado' && corpo !== 'pintado' && corpo !== 'ruao') corpo = 'liso';
    semente = semente >>> 0;
    var Z = zonas(idx, w, h, ancora), zona = Z.zona, perna = Z.perna, i, x, y, k, fm = fatorMarcas(ancora);
    function branco(j) { out[j] = idx[j] === 2 ? 1 : 2; }

    // cara
    if (cara === 'frente') {
      for (i = 0; i < n; i++) if (zona[i] === 1) branco(i);
    } else if (cara === 'estrela' || cara === 'listra') {
      var s = centroCara(zona, w, h, ancora.nose);
      if (s >= 0) {
        var sx = s % w, sy = (s / w) | 0;
        if (cara === 'estrela') {
          branco(s);
          var viz = [[1, 0], [0, 1], [-1, 0], [0, -1]], postos = 0;
          for (k = 0; k < viz.length && postos < emPx(2, fm); k++) {
            x = sx + viz[k][0]; y = sy + viz[k][1];
            if (x >= 0 && y >= 0 && x < w && y < h && zona[y * w + x] === 1) { branco(y * w + x); postos++; }
          }
        } else {
          var f = maisPerto(zona, w, h, ancora.nose[0], ancora.nose[1]), fx = f % w, fy = (f / w) | 0;
          for (i = 0; i < n; i++) {
            if (zona[i] === 1 && distSegmento2(i % w, (i / w) | 0, sx, sy, fx, fy) <= 0.5625 * fm * fm) branco(i);
          }
        }
      }
    }

    // meias: as 3 linhas de baixo das N primeiras pernas achadas, na ordem fixa
    if (patas > 0) {
      var fundo = [-1, -1, -1, -1], comMeia = [false, false, false, false], postas = 0;
      for (i = 0; i < n; i++) if (perna[i] >= 0 && ((i / w) | 0) > fundo[perna[i]]) fundo[perna[i]] = (i / w) | 0;
      for (k = 0; k < 4 && postas < patas; k++) if (fundo[k] >= 0) { comMeia[k] = true; postas++; }
      for (i = 0; i < n; i++) if (perna[i] >= 0 && comMeia[perna[i]] && ((i / w) | 0) >= fundo[perna[i]] - (emPx(3, fm) - 1)) branco(i);
    }

    // corpo, preso à referência
    if (corpo !== 'liso') {
      var ref = referencia(ancora), manchas = corpo === 'malhado' ? manchasMalhado(semente, fm) : null;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        i = y * w + x;
        if (zona[i] !== 3) continue;
        var u = x - ref[0], v = y - ref[1], hh;
        if (corpo !== 'malhado') { u = Math.floor(u / fm); v = Math.floor(v / fm); }   // pintado e ruão: o padrão ampliado
        if (corpo === 'malhado') {
          var borda = 1 + 0.4 * (ruido(semente, u, v) - 0.5);
          for (k = 0; k < manchas.length; k++) {
            var du = (u - manchas[k].cx) / manchas[k].rx, dv = (v - manchas[k].cy) / manchas[k].ry;
            if (du * du + dv * dv <= borda) { branco(i); break; }
          }
        } else if (corpo === 'pintado') {
          var cu = Math.floor(u / 3), cv = Math.floor(v / 3);
          hh = S.hash2(S.hash2(semente ^ 0x50494E54, cu), cv);
          if ((hh & 255) < 154 && u - 3 * cu === (hh >>> 8) % 3 && v - 3 * cv === (hh >>> 16) % 3) out[i] = 3;
        } else { // ruao
          var bu = Math.floor(u / 5), bv = Math.floor(v / 2), p = (u - 5 * bu) + 5 * (v - 2 * bv);
          hh = S.hash2(S.hash2(semente ^ 0x5255414F, bu), bv);
          if (((hh & 1 ? 3 : 7) * p + (hh >>> 1) % 10) % 10 < 3) branco(i);
        }
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ jóquei
  var PADROES = {
    liso: function () { return false; },
    listras: function (u) { return mod(u, 3) === 0; },
    faixa: function (u, v) { return mod(u + v, 6) < 2; },
    xadrez: function (u, v) {
      return ((Math.floor(u / 2) + Math.floor(v / 2)) & 1) === 0 && !(mod(u, 2) === 1 && mod(v, 2) === 1);
    },
    estrelas: function (u, v) {
      var a = mod(u + 2 * (Math.floor(v / 4) & 1), 4), b = mod(v, 4);
      return (b === 2 && a !== 0) || (a === 2 && b !== 0);
    },
    losangos: function (u, v) { return mod(u + v, 6) === 0 || mod(u - v, 6) === 0; }
  };

  // Grupos conexos (4 ou 8) dos pixels com papel `papel`, na ordem de leitura do primeiro pixel de cada um.
  function grupos(idx, w, h, papel, oito) {
    var n = w * h, rot = new Int32Array(n), lista = [], i;
    for (i = 0; i < n; i++) rot[i] = -1;
    for (i = 0; i < n; i++) {
      if (idx[i] !== papel || rot[i] >= 0) continue;
      var g = { px: [], y1: -1 }, pilha = [i];
      rot[i] = lista.length;
      while (pilha.length) {
        var j = pilha.pop(), x = j % w, y = (j / w) | 0;
        g.px.push(j); if (y > g.y1) g.y1 = y;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || (!oito && dx && dy)) continue;
          var xx = x + dx, yy = y + dy, k = yy * w + xx;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && idx[k] === papel && rot[k] < 0) { rot[k] = lista.length; pilha.push(k); }
        }
      }
      lista.push(g);
    }
    return lista;
  }

  function camadaJoquei(idx, w, h, ancora, padrao) {
    var n = w * h, out = new Uint8Array(n), i;
    if (!ancoraValida(ancora)) return out;
    for (i = 0; i < n; i++) if (idx[i] === 9) out[i] = 3;
    var roupa = grupos(idx, w, h, 7, false);
    if (!roupa.length) return out;
    var cima = roupa[0];
    for (i = 0; i < roupa.length; i++) if (roupa[i].px.length >= 3) { cima = roupa[i]; break; }
    var linha = cima.y1, pele = grupos(idx, w, h, 8, true), topo = h;
    for (i = 0; i < cima.px.length; i++) topo = Math.min(topo, (cima.px[i] / w) | 0);
    if (pele.length && pele[0].y1 < linha) linha = pele[0].y1;
    else if (!pele.length) linha = Math.min(linha, topo + emPx(CAPACETE_SEM_PELE, fatorMarcas(ancora)) - 1);
    for (i = 0; i < cima.px.length; i++) if (((cima.px[i] / w) | 0) <= linha) out[cima.px[i]] = 2;
    var f = Object.prototype.hasOwnProperty.call(PADROES, padrao) && emLista(G.JOQUEI.padroes, padrao) ? PADROES[padrao] : PADROES.liso;
    var ref = referencia(ancora), fm = fatorMarcas(ancora);
    for (i = 0; i < n; i++) {
      var y = (i / w) | 0;
      if (idx[i] === 7 && out[i] !== 2 && y > linha && f(Math.floor((i % w - ref[0]) / fm), Math.floor((y - ref[1]) / fm))) out[i] = 1;
    }
    return out;
  }

  // ------------------------------------------------------------------ faíscas
  function faiscas(semente, n) {
    n = Math.floor(Number(n));
    if (!(n > 0)) return [];
    if (n > MAX_FAISCAS) n = MAX_FAISCAS;
    var rng = S.mulberry32(S.hash2(semente >>> 0, 0x46410000)), giro = rng(), out = [];
    for (var k = 0; k < n; k++) {
      var t = (giro + (k + 0.2 + 0.6 * rng()) / n) % 1, s = 4 * t, lado = Math.floor(s), f = s - lado;
      var px = lado === 0 ? f : (lado === 1 ? 1 : (lado === 2 ? 1 - f : 0));
      var py = lado === 0 ? 0 : (lado === 1 ? f : (lado === 2 ? 1 : 1 - f));
      var dentro = 0.2 * rng();
      out.push({ dx: px + (0.5 - px) * dentro, dy: py + (0.5 - py) * dentro, fase: rng() });
    }
    return out;
  }

  // ==================================================================================================================
  // PELAGEM HÍBRIDA (2026-12-06; docs/memoria/decisoes.md e a nota de revisão da spec 2026-11-12-cavalos-marcas)
  // ==================================================================================================================
  // As marcas dos moldes de 96 px deixam de ser presas à sela e às linhas de baixo da perna: cada quadro tem um MAPA DO
  // CORPO, tirado das JUNTAS do quadro (o esqueleto pedido ao PixelLab, com o registro da limpeza; no parado e no retrato,
  // juntas anotadas à mão), e as marcas são desenhadas na coordenada do corpo, que não muda quando o cavalo se mexe.
  // O que não depende da pelagem vem pronto do build (tools/pelagem-dados.mjs → assets/pixellab/novos96/pelagem.json,
  // embutido no molde pela arte-embutida.mjs): as juntas de cada quadro, as de repouso e o RÓTULO de cada pixel da parte
  // de baixo das pernas e dos cascos (de que perna ele é; o desenho decide, não o tamanho da mancha).
  //
  // mapaCorpo(mascara, w, h, J, J0, extra) → { U, V, parte, perna, T [, tau, dono] }   (só nos pixels com mascara[i] ≠ 0)
  //   J, J0 = { nome da junta: [x, y] } em px do molde (as do quadro e as de repouso). Referencial do TRONCO: origem na
  //   junta hips, eixo U para a junta chest, V perpendicular (para baixo); unidade = o comprimento do tronco. Tronco e
  //   pescoço: (U, V) rígidos com o osso; coxa e braço: mistura suave osso ↔ tronco, levada à pose de repouso (a garupa e
  //   a espádua são do tronco; a coxa e o braço só puxam a pele da metade de baixo deles). parte = PARTE do osso mais
  //   perto (em raios do osso); perna = 0 traseira de perto · 1 dianteira de perto · 2 traseira de longe · 3 dianteira de
  //   longe (a ordem das zonas), −1 fora das pernas. A coxa e o braço de LONGE só valem onde o tronco não cobre.
  //   extra: também tau (0 quadril/espádua · 1 joelho/cotovelo · 2 jarrete/joelho da frente · 3 casco) e dono (o osso que
  //   mais pesa: 0 tronco · 1 pescoço · 2 + perna), para o build e os testes.
  //
  // MALHAS (o "malhado" vira PAMPA, tobiano): máscaras CANÔNICAS desenhadas à mão no referencial do tronco (DESENHOS:
  //   grade 72×56, 1 célula = 1/32 do tronco, célula (22, 30) = a junta do quadril; a variante A é o decalque das malhas
  //   que o PixelLab gerou), lidas por um campo de distância com sinal e interpolação bilinear em (U, V). pampaDe(semente):
  //   rng = mulberry32(hash2(semente, 0x50414D50)); 1 chamada escolhe a variante (A, B, C) e, por malha, 7 chamadas:
  //   deslocamento (±0,04 e ±0,025 do tronco), escala (0,92 a 1,08), engordar a borda (±0,6 célula) e uma ondulação lenta
  //   (amplitude 0,012 a 0,028, duas fases). semente 0 = a variante A como foi desenhada.
  //   A malha cobre a pelagem fora da cabeça, da canela e dos calçados (o membro de longe não leva malha), e a borda é
  //   limpa: sem pixel solto, sem furo de 1 px, sem ilha com menos de MIN_ILHA pixels.
  // CALÇADOS (marcas.patas, os mesmos ids): CALCADOS[patas] = a altura do calçado de cada perna (null = sem): 0 nenhum ·
  //   1 dois traseiros baixos · 2 quatro baixos · 3 dois traseiros altos · 4 quatro altos. O calçado vai do casco até
  //   tau = 2 − altura na perna do RÓTULO do pixel (baixo: a metade de baixo da canela; alto: até pouco acima do jarrete).
  //   A perna de lá é acinzentada: tomLonge degraus abaixo (1 ou 2; padrão TOM_LONGE = 2).
  // MANTA (2026-12-07; o id "pintado", appaloosa): o branco na garupa, pendurado no dorso, com pintas da cor da pelagem
  //   por dentro. A mesma técnica das malhas: 3 máscaras canônicas no (U, V) do tronco (MANTAS: A = a manta do estudo
  //   aprovado, B = manta grande que desce a coxa, C = manta pequena no alto da garupa), mantaDe(semente):
  //   rng = mulberry32(hash2(semente, 0x4D414E54)); 1 chamada escolhe a manta e 7 a deformam (deslocamento ±0,03 e
  //   ±0,02 do tronco, escala 0,94 a 1,06, borda ±0,6 célula, ondulação 0,010 a 0,022 e duas fases); depois 4 chamadas
  //   por pinta (1 em 6 some, anda até 1 célula, 1 em 4 troca de forma). semente 0 = a manta A como foi desenhada.
  //   As PINTAS são carimbos de forma fixa (FORMAS_PINTA, 3 a 7 px, irregulares; os índices 0–6 guardam o papel dos
  //   pontos postos à mão): cada uma tem a origem no pixel da manta mais perto do ponto dela no corpo e só entra
  //   inteira (pintasManta); a que isola um pedaço de branco com menos de MIN_ILHA px sai inteira (tirarIlhas, o
  //   pós-passe do leopardo). Borda limpa como a das malhas, e o resto de pelagem com menos de MIN_ILHA px entre a manta
  //   e o contorno é fechado. Os 4 tons do branco, como nas malhas; em volta das pintas, só a BORDA SUAVE nos degraus.
  // PINTAS IRREGULARES E BORDA SUAVE (2026-12-07; manta e leopardo; feito com o Opus, entra na revisão do Fable de
  //   9/12): FORMAS_PINTA e FORMAS_RODA são bibliotecas de formas desenhadas à mão (carimboDe: '#' = pinta) — ovais de
  //   cantos cortados, feijão, gota, a dupla e os espelhos delas —, sem retângulo cheio e sem a cruz "+"; o espelho sai
  //   do MESMO sorteio da forma (mais entradas na lista), as chamadas de rng não mudam. O carimbo tem a ORIGEM no pixel
  //   da forma mais perto do centro dela (a pinta fica centrada no ponto). BORDA SUAVE (bordaSuave, só no leopardo e na
  //   manta; o rodado não tem): 1 tom do branco no pixel branco com 2 ou mais vizinhos em cruz na pinta (o degrau), nunca
  //   o anel inteiro; 2 degraus abaixo do branco do lugar nas pelagens escuras, 1 nas claras (BORDA_SUAVE.claro), e só
  //   se ficar mais claro que a pinta ali. opc.tons = os 4 tons da pelagem (o sprites.js manda); opc.bordaSuave = false
  //   desliga (para comparar).
  // ROSILHO (2026-12-07; o id "ruao"): o corpo passa para a RAMPA DO RUÃO (rampaRuao(cor da pelagem): a neutra quente
  //   da Resurrect 64 — rosilho — ou, com a pelagem preta, escura ou fria, a neutra fria — azulego), no degrau que a
  //   pelagem tem em cada pixel (luz, base, sombra, sombra funda). A cabeça (da junta neck_mid para a frente) e as
  //   pernas de TAU_ROSILHO para baixo ficam na cor de base; a divisa é uma FRANJA EM DENTES (pelagens, onda 1,
  //   2026-12-07; antes eram 3 px de xadrez de 1 px): dentes de 2 px de largura e 0 a FAIXA_ROSILHO px de altura, na
  //   sequência fixa DENTES_ROSILHO, presos ao osso (a posição do dente é a distância ao osso, de 2 em 2 px) — desenho,
  //   não ruído. Nada de pelo branco solto, de xadrez nem de bloco: o ruão é tom, não textura.
  // PONTAS (pelagens genéticas, onda 1; opc.pelagem.pontas = { rampa, alto }): o "calçado" da cor das pontas (pretas no
  //   castanho, no baio e no gateado; chocolate nos prateados; cinza no tordilho) nas 4 pernas, pela mesma junta e pelo
  //   mesmo rótulo de perna dos calçados: do casco até tau = 2 − alto, no degrau que a pelagem tem em cada pixel. O
  //   calçado branco fica por cima; na perna em que ele chega a menos de PONTAS_FOLGA do alto das pontas, elas não
  //   aparecem (sobraria um fio escuro de 1 px acima da meia).
  // RODADO (o tordilho rodado; opc.pelagem.rodado = a rampa das rodas): CARIMBOS inteiros de 5 a 9 px (FORMAS_RODA), 1
  //   degrau acima do tom que a pelagem tem ali (a roda inteira num tom só: o degrau mais comum dos pixels dela; no
  //   empate, o mais claro), presos a pontos fixos do (U, V) do tronco: uma grade hexagonal de passo
  //   RODADO.passo com tremor (rodasDe(semente): rng = mulberry32(hash2(semente, 0x524F4441)), 4 chamadas por ponto —
  //   tremor em U, tremor em V, a densidade e a forma). Como as pintas da manta: cada roda vai para o pixel do corpo
  //   mais perto do ponto dela e só entra INTEIRA, a 1 px ou mais de outra roda. Nunca 1 px, nunca xadrez. O branco das
  //   marcas, as pontas e o rosilho ficam por cima (cavalo rosilho não mostra as rodas).
  // CARA: estrela e listra como antes (zonas pela âncora do focinho); a frente vira a FAIXA DO CHANFRO: os pixels de cara
  //   a até FRENTE_PX px (×1,5 no 96) do perfil da frente da cabeça (o lado de cima do osso head → muzzle).
  // ONDA 2 DAS PELAGENS (2026-12-07; spec 2026-12-07-pelagens-geneticas-design.md, "Onda 2"): mais um valor de cara e
  //   três de corpo, no fim das listas de GameData.MARCAS. Só branco nos 4 tons de sempre; nenhuma cor nova no corpo.
  //   MALACARA (cara): a zona da cara inteira branca (a "frente" da camada de antes) e o focinho rosado.
  //   LEOPARDO (corpo): o cavalo inteiro branco — tronco, pescoço, cabeça e pernas, as de longe também —, menos o fim
  //     das canelas (do ponto LEOPARDO.tau do osso para baixo, pelo rótulo da perna: a quartela fica na cor da pelagem,
  //     ou das pontas), com PINTAS da cor da pelagem pelo corpo: os carimbos inteiros da manta (FORMAS_PINTA, 3 a 7 px),
  //     presos a pontos fixos do (U, V) numa grade hexagonal de passo LEOPARDO.passo com tremor. leopardoDe(semente):
  //     rng = mulberry32(hash2(semente, 0x4C454F50)); fora da semente 0, 1 chamada sorteia a densidade (LEOPARDO.dens);
  //     depois 4 chamadas por ponto da grade (tremor em U, tremor em V, a densidade e a forma). Semente 0 = a densidade
  //     do estudo aprovado. Cada pinta tenta os LEOPARDO.tentativas pixels mais perto do ponto dela (a até LEOPARDO.longe
  //     células) no tronco, no pescoço ou na coxa e no braço de perto e só entra INTEIRA no branco, sem encostar em outra
  //     nem na beira dele, e só num pedaço de branco de LEOPARDO.pedaco px ou mais (nunca num filete entre contornos).
  //     No tronco o ponto é lido no referencial RÍGIDO do tronco (C.T.para), não no (U, V): perto das pernas o (U, V) é
  //     puxado pelos ossos delas e uma pinta presa a ele andava até 10 px; assim ela anda no máximo ~1 px. Depois,
  //     a pinta que deixa um pedaço de branco com menos de MIN_ILHA px isolado sai inteira (tirarIlhas), e as que
  //     ficam ganham a borda suave nos degraus. O tordilho rodado leopardo não mostra as rodas.
  //   OVEIRO (corpo; frame): malhas HORIZONTAIS de borda recortada no flanco e no pescoço, em máscaras canônicas como as
  //     da pampa (OVEIROS: 3 desenhos, cada um com 2 malhas: o flanco e o pescoço) — nenhuma chega à linha do dorso
  //     nem desce a perna. O branco cai no tronco, no pescoço e no braço de perto; na coxa e nas pernas ele só fecha
  //     furo de 1 px (limparMalha com `pode`), para a perna ficar escura.
  //     oveiroDe(semente): rng = mulberry32(hash2(semente, 0x4F564549)); 1 chamada escolhe o desenho e 7 por malha a
  //     deformam (deslocamento ±0,03 e ±0,012 do tronco — pouco na vertical, para não chegar ao dorso —, escala 0,94 a
  //     1,06, borda ±0,3 célula, ondulação 0,008 a 0,018 e duas fases). Semente 0 = o desenho A sem deformar. A cara é
  //     a da malacara (o que separa o oveiro da pampa no tamanho de jogo: cara branca e pernas escuras).
  //   SALPICO (corpo; splash): o branco "de baixo para cima" — as 4 pernas inteiras (a zona dos calçados toda, como um
  //     calçado sem fim, com os cascos claros; acima dela, a perna e a canela; a coxa e o braço só do ponto SALPICO_TAU
  //     do osso para baixo), a barriga e o peito abaixo de uma LINHA desenhada em máscara canônica (SALPICOS: 3 alturas)
  //     — e a cara da malacara. A limpeza (limparMalha) vê o calçado como branco, para não abrir faixa escura na perna.
  //     salpicoDe(semente): rng = mulberry32(hash2(semente, 0x53414C50)); 1 chamada escolhe a linha e 7 a deformam
  //     (deslocamento ±0,04 e ±0,02, escala 0,97 a 1,03, borda ±0,5 célula, ondulação 0,008 a 0,02 e duas fases).
  //     Semente 0 = a linha A.
  //   TONS do branco do leopardo e do salpico (tonsMalha com `membros`): no tronco, no pescoço, na coxa e no braço de
  //     perto, a sombra que a pelagem tem ali + 1 na borda de baixo/direita ou sob o jóquei, + 1 na barriga (só no
  //     tronco); na perna, a regra do calçado: a de perto nos tons 0 e 1, o membro de longe em tomLonge e tomLonge + 1.
  // BRANCO em 4 tons da Resurrect 64 (BRANCOS), seguindo a luz da pelagem: malha = sombra que a pelagem tem ali (luz/base
  //   0 · sombra 1 · sombra funda 2) + 1 na borda de baixo/direita da malha, ou + 1 sob o jóquei/sela (até SOB_JOQUEI px)
  //   + 1 na barriga (V > V_BARRIGA); calçado de perto 0 e de longe tomLonge, + 1 no lado de baixo/direita.
  // CASCOS e FOCINHO (o papel 6): casco claro (a cor de detalhe) só sob calçado — o de longe 1 degrau abaixo —, casco
  //   escuro nas outras pernas e focinho escuro.
  //
  // camadaPelagem(idx, w, h, ancora, marcas, semente, dados, opc) → Uint8Array (códigos PELAGEM_COD):
  //   0 nada · 1–4 branco nos tons 0–3 · 5 escuro (o pintado de antes; a manta não usa) · 6 casco escuro · 7 focinho
  //   escuro · 8 casco claro (a cor de detalhe, sob calçado) · 9 casco claro da perna de lá · 10–13 o ruão nos degraus
  //   0–3 da rampa (luz, base, sombra, sombra funda; as cores saem de rampaRuao no sprites.js) · 14–17 as pontas e
  //   18–21 as rodas do rodado, nos mesmos 4 degraus (as cores saem da receita da pelagem, Genes.fenotipo) · 22 o
  //   focinho rosado (sob a cara branca da malacara, do oveiro e do salpico).
  //   dados = { J, J0, rot, corpo } (rot: Uint8Array w·h com 0 nada · 1–4 perna + 1 na zona dos calçados · 5–8 casco da
  //   perna − 5 · 9 focinho; corpo: o mapaCorpo do quadro, opcional — quem chama guarda); opc = { sb (os índices
  //   sombreados do sprites.js, para os tons), tomLonge, pelagem (a receita das pelagens genéticas: pontas, rodado e,
  //   sem tons, a rampa), tons ([luz, base, sombra, sombra funda] da pelagem, para a borda suave), bordaSuave (false
  //   desliga) }. Sem marcas, sem dados ou sem âncora: camada vazia.
  var PERNAS = [
    { id: 0, nome: 'traseira de perto', j: ['near_hind_hip', 'near_hind_knee', 'near_hind_ankle', 'near_hind_hoof'], longe: 0, frente: 0 },
    { id: 1, nome: 'dianteira de perto', j: ['near_front_shoulder', 'near_front_elbow', 'near_front_wrist', 'near_front_hoof'], longe: 0, frente: 1 },
    { id: 2, nome: 'traseira de longe', j: ['far_hind_hip', 'far_hind_knee', 'far_hind_ankle', 'far_hind_hoof'], longe: 1, frente: 0 },
    { id: 3, nome: 'dianteira de longe', j: ['far_front_shoulder', 'far_front_elbow', 'far_front_wrist', 'far_front_hoof'], longe: 1, frente: 1 }
  ];
  // a ordem das juntas no dado do build (pelagem.json: [x0, y0, x1, y1, …])
  var JUNTAS = ['hips', 'chest', 'neck_base', 'neck_mid', 'head', 'muzzle'].concat(PERNAS[0].j, PERNAS[1].j, PERNAS[2].j, PERNAS[3].j);
  var PARTE = { nada: 0, tronco: 1, pescoco: 2, cabeca: 3, coxa: 4, perna: 5, canela: 6 };   // coxa = o osso de cima (coxa ou braço)
  // raios dos ossos em frações do tronco (a meia-largura do membro desenhado; medidos no molde padrão de 96)
  var RAIO = { tronco: 0.50, pescoco1: 0.27, pescoco2: 0.22, cabeca: 0.17, coxaT: 0.30, coxaD: 0.24, perna: 0.13, canela: 0.10 };
  var PESO = { coxa: [0.45, 0.95], pescoco: [0.0, 0.6] };   // o trecho do osso (0 = junta de cima) em que ele passa a mandar
  var BRANCOS = ['#ffffff', '#c7dcd0', '#9babb2', '#7f708a'];
  var TOM_LONGE = 2, SOB_JOQUEI = 2, V_BARRIGA = 0.16, MIN_ILHA = 8, MIN_PEDACO = 5;
  var CALCADO_BAIXO = -0.5, CALCADO_ALTO = 0.22;
  var CALCADOS = [null, [CALCADO_BAIXO, null, CALCADO_BAIXO, null], [CALCADO_BAIXO, CALCADO_BAIXO, CALCADO_BAIXO, CALCADO_BAIXO],
    [CALCADO_ALTO, null, CALCADO_ALTO, null], [CALCADO_ALTO, CALCADO_ALTO, CALCADO_ALTO, CALCADO_ALTO]];
  var PELAGEM_COD = { branco: 1, escuro: 5, cascoEscuro: 6, focinho: 7, cascoClaro: 8, cascoClaroLonge: 9, ruao: 10, pontas: 14, rodado: 18, focinhoRosa: 22 };
  var FOCINHO_ROSA = '#fca790';   // o focinho sob a cara branca (Resurrect 64)
  var PONTAS_FOLGA = 0.25;   // em tau: o calçado branco a menos disso do alto das pontas esconde as pontas da perna
  var FRENTE_PX = 2;   // largura da faixa do chanfro (px a 64; ×1,5 no 96)

  function degrau01(z) { z = z < 0 ? 0 : z > 1 ? 1 : z; return z * z * (3 - 2 * z); }
  /** Referencial do tronco de um conjunto de juntas: { L, o, ex, ey, para(p) → [U, V], de(q) → [x, y] }. */
  function troncoDe(J) {
    var a = J.hips, b = J.chest, L = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) || 1e-9, ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L;
    return {
      L: L, o: a, ex: ex, ey: ey,
      para: function (p) { return [((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / L, (-(p[0] - a[0]) * ey + (p[1] - a[1]) * ex) / L]; },
      de: function (q) { return [a[0] + (q[0] * ex - q[1] * ey) * L, a[1] + (q[0] * ey + q[1] * ex) * L]; }
    };
  }
  function ossosDe(J, J0, L) {
    var ossos = [];
    function osso(ja, jb, r, pt, pn, k, uv) {
      var a = J[ja], b = J[jb], a0 = J0[ja], b0 = J0[jb], vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1e-9;
      var l0 = Math.sqrt((b0[0] - a0[0]) * (b0[0] - a0[0]) + (b0[1] - a0[1]) * (b0[1] - a0[1])) || 1e-9;
      var o = { ax: a[0], ay: a[1], vx: vx, vy: vy, l2: l2, len: Math.sqrt(l2), r: r * L, pt: pt, pn: pn, k: k, uv: uv, base: false,
        longe: pn >= 0 && !!PERNAS[pn].longe, a0x: a0[0], a0y: a0[1], d0x: (b0[0] - a0[0]) / l0, d0y: (b0[1] - a0[1]) / l0, l0: l0 };
      ossos.push(o);
      return o;
    }
    osso('hips', 'chest', RAIO.tronco, PARTE.tronco, -1, 0, true);
    osso('neck_base', 'neck_mid', RAIO.pescoco1, PARTE.pescoco, -1, 0, true).base = true;
    osso('neck_mid', 'head', RAIO.pescoco2, PARTE.pescoco, -1, 0, true);
    osso('head', 'muzzle', RAIO.cabeca, PARTE.cabeca, -1, 0, false);
    for (var p = 0; p < 4; p++) {
      var P = PERNAS[p], f = P.longe ? 0.9 : 1;   // a perna de longe é desenhada mais fina e perde o empate
      osso(P.j[0], P.j[1], (P.frente ? RAIO.coxaD : RAIO.coxaT) * f, PARTE.coxa, P.id, 0, true);
      osso(P.j[1], P.j[2], RAIO.perna * f, PARTE.perna, P.id, 1, false);
      osso(P.j[2], P.j[3], RAIO.canela * f, PARTE.canela, P.id, 2, false);
    }
    return ossos;
  }
  function mapaCorpo(mascara, w, h, J, J0, extra) {
    var n = w * h, T = troncoDe(J), T0 = troncoDe(J0), L = T.L, ossos = ossosDe(J, J0, L), nb = ossos.length, tr = ossos[0], rT = RAIO.tronco * L;
    var parte = new Uint8Array(n), perna = new Int8Array(n), U = new Float32Array(n), V = new Float32Array(n);
    var tau = extra ? new Float32Array(n) : null, dono = extra ? new Int8Array(n) : null, i, x, y, b;
    for (i = 0; i < n; i++) { perna[i] = -1; U[i] = NaN; V[i] = NaN; if (extra) { tau[i] = NaN; dono[i] = -1; } }
    var o0x = T0.o[0], o0y = T0.o[1], e0x = T0.ex, e0y = T0.ey, L0 = T0.L;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      if (!mascara[i]) continue;
      var px = x + 0.5, py = y + 0.5, best = null, bt = 0, bnd = Infinity, sU = 0, sV = 0, sW = 0, wMax = 0, wDono = -1;
      // distância ao osso do tronco, em raios dele (a coxa e o braço de longe ficam atrás do tronco)
      var tt = ((px - tr.ax) * tr.vx + (py - tr.ay) * tr.vy) / tr.l2; tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
      var tdx = px - (tr.ax + tt * tr.vx), tdy = py - (tr.ay + tt * tr.vy), ndT = Math.sqrt(tdx * tdx + tdy * tdy) / rT;
      for (b = 0; b < nb; b++) {
        var o = ossos[b], rx = px - o.ax, ry = py - o.ay, t = (rx * o.vx + ry * o.vy) / o.l2, lado = (-rx * o.vy + ry * o.vx) / o.len;
        var tc = t < 0 ? 0 : t > 1 ? 1 : t, dx = rx - tc * o.vx, dy = ry - tc * o.vy, nd = Math.sqrt(dx * dx + dy * dy) / o.r;
        if (o.pt === PARTE.coxa && o.longe && ndT < 1 && nd < 1.25) nd = 1.25;
        if (nd < bnd) { bnd = nd; best = o; bt = t; }
        if (!o.uv) continue;   // (U, V) só de tronco, pescoço, coxa e braço
        // o ponto na pose de repouso por este osso, e dele para o referencial do tronco de repouso
        var t0 = t * o.l0, qx = o.a0x + t0 * o.d0x - lado * o.d0y - o0x, qy = o.a0y + t0 * o.d0y + lado * o.d0x - o0y;
        var nd2 = nd * nd, wgt = 1 / (nd2 * nd2 * nd2 + 1e-3);
        if (o.pt === PARTE.coxa) wgt *= degrau01((t - PESO.coxa[0]) / (PESO.coxa[1] - PESO.coxa[0]));
        else if (o.base) wgt *= degrau01((t - PESO.pescoco[0]) / (PESO.pescoco[1] - PESO.pescoco[0]));
        sU += wgt * (qx * e0x + qy * e0y) / L0; sV += wgt * (-qx * e0y + qy * e0x) / L0; sW += wgt;
        if (wgt > wMax) { wMax = wgt; wDono = o.pt === PARTE.tronco ? 0 : o.pt === PARTE.pescoco ? 1 : 2 + o.pn; }
      }
      parte[i] = best.pt;
      if (best.pn >= 0) { perna[i] = best.pn; if (extra) tau[i] = best.k + Math.max(-0.5, Math.min(1.5, bt)); }
      U[i] = sU / sW; V[i] = sV / sW;
      if (extra) dono[i] = wDono;
    }
    var out = { parte: parte, perna: perna, U: U, V: V, T: T };
    if (extra) { out.tau = tau; out.dono = dono; }
    return out;
  }

  // ------------------------------------------------------------------ máscaras canônicas das malhas (dado, não fórmula)
  // Cada item é "b:a0-a1" (linha b da grade, colunas a0..a1 inclusive). A máscara que encosta na beira da grade segue
  // branca para fora dela, até a silhueta (a amostra repete a beira).
  var MALHA = { RES: 32, GW: 72, GH: 56, GX: 22, GY: 30 };
  var DESENHOS = {
    // A: decalque do PixelLab. Garupa: meia-lua que abraça a borda de trás, com a borda de dentro recortada
    'garupa-A': '8:0-16 9:0-17 10:0-17 11:0-18 12:0-18 13:0-19 14:0-20 15:0-20 16:0-21 17:0-22 18:0-22 19:0-21 20:0-21 21:0-19 22:0-18 ' +
      '23:0-19 24:0-17 25:0-14 26:0-11 27:0-10 28:0-11 29:0-13 30:0-12 31:0-10 32:0-7 33:0-4',
    // espádua: faixa que desce da cernelha na diagonal e acaba em ponta atrás do cotovelo
    // (a borda de trás só encosta na sela lá em cima, sob a mão do jóquei; da linha 20 para baixo ela se afasta da cilha
    // na diagonal — no esguio e no robusto a borda reta de antes acompanhava a cilha e parecia um corte)
    'espadua-A': '5:53-54 6:52-56 7:51-57 8:50-58 9:49-59 10:48-60 11:47-60 12:46-60 13:45-60 14:44-60 15:43-59 16:42-59 17:42-58 ' +
      '18:43-58 19:44-57 20:46-57 21:47-56 22:48-56 23:48-55 24:48-55 25:48-54 26:49-54 27:49-53 28:49-53 29:50-52 30:50-52 31:50-51',
    // B: manta alta na garupa (escorre pelo flanco, a nádega fica na cor da pelagem) + mancha larga da espádua ao peito
    'garupa-B': '8:4-24 9:4-25 10:4-25 11:4-26 12:5-26 13:5-27 14:5-27 15:6-28 16:6-28 17:7-28 18:8-29 19:10-29 20:11-29 21:13-29 ' +
      '22:14-28 23:14-28 24:15-27 25:17-27 26:18-27 27:18-26 28:19-26 29:20-25 30:20-24 31:21-24 32:21-23',
    'espadua-B': '14:47-52 15:45-55 16:44-57 17:43-58 18:42-60 19:42-61 20:41-62 21:41-63 22:41-63 23:42-64 24:42-64 25:43-63 ' +
      '26:43-63 27:44-62 28:46-62 29:47-60 30:47-59 31:49-58 32:50-56 33:51-54',
    // C: malhas pequenas
    'garupa-C': '10:0-12 11:0-13 12:0-14 13:0-15 14:0-16 15:0-17 16:0-17 17:0-18 18:0-17 19:0-17 20:0-15 21:0-14 22:0-12 23:0-12 ' +
      '24:0-10 25:0-8 26:0-7',
    'espadua-C': '8:50-56 9:49-57 10:48-58 11:47-58 12:46-58 13:45-57 14:44-57 15:43-56 16:42-55 17:40-54 18:38-53 19:36-53 ' +
      '20:36-51 21:36-51 22:37-50 23:39-49 24:41-49 25:43-48 26:44-47'
  };
  var VARIANTES = [['garupa-A', 'espadua-A'], ['garupa-B', 'espadua-B'], ['garupa-C', 'espadua-C']];
  // MANTAS (appaloosa, o "pintado"): o branco pendurado no dorso, sobre a garupa. A máscara sobe até a beira de cima da
  // grade (a linha do dorso é a da silhueta) e a beira de baixo é desenhada em lóbulos. As PINTAS são dado também:
  // [coluna, linha, forma] na mesma grade (a origem do carimbo; até 2026-12-07 era o canto de cima à esquerda), com a
  // pinta inteira a 1,5 célula ou mais da beira da manta e sem encostar em outra (com as formas irregulares, 2026-12-07,
  // 3 pontos de cada manta andaram 1 célula: na A 10,24 → 9,24, 6,26 → 5,25 e 7,29 → 6,29; na B 26,28 → 27,28 e
  // 25,29 → 24,30; na C 13,19 → 12,19, 18,20 → 18,19 e 7,23 → 7,22).
  DESENHOS['manta-A'] = '0:0-31 1:0-31 2:0-31 3:0-31 4:0-31 5:0-31 6:0-31 7:0-31 8:0-31 9:0-31 10:0-31 11:0-31 12:0-31 13:0-31 14:0-31 15:0-31 16:0-31 17:0-31 18:0-31 19:0-31 20:0-31 21:0-31 22:0-31 23:0-31 24:0-30 25:0-30 26:0-29 27:0-29 28:0-28 29:0-27 30:0-9 30:13-21 30:24-27 31:0-8 31:14-20 31:25-26 32:5-7 32:14-20 33:15-19 34:16-18';
  DESENHOS['manta-B'] = '0:0-42 1:0-42 2:0-42 3:0-42 4:0-42 5:0-42 6:0-42 7:0-42 8:0-42 9:0-42 10:0-42 11:0-42 12:0-42 13:0-42 14:0-42 15:0-42 16:0-42 17:0-42 18:0-42 19:0-42 20:0-41 21:0-41 22:0-41 23:0-40 24:0-40 25:0-40 26:0-38 27:0-32 27:36-38 28:0-32 29:0-29 30:0-29 31:0-17 31:21-29 32:0-17 32:24-26 33:0-16 33:24-26 34:0-16 35:9-12';
  DESENHOS['manta-C'] = '0:0-25 1:0-25 2:0-25 3:0-25 4:0-25 5:0-25 6:0-25 7:0-25 8:0-25 9:0-25 10:0-25 11:0-25 12:0-25 13:0-25 14:0-25 15:0-25 16:0-25 17:0-25 18:0-25 19:0-25 20:0-25 21:0-23 22:0-23 23:4-20 24:4-20 25:7-10 25:14-17 26:14-17';
  // Um carimbo desenhado à mão ('#' = pinta, '|' = linha nova) → [[dx, dy], …] em volta do pixel de ORIGEM: o pixel da
  // forma mais perto do centro dela (o carimbo é posto com a origem no pixel mais perto do ponto da pinta, então a pinta
  // fica centrada no ponto, não pendurada nele pelo canto). Pintas irregulares (2026-12-07).
  function carimboDe(arte) {
    var ls = arte.split('|'), F = [], mx = 0, my = 0, k, o = 0, od = Infinity;
    for (var y = 0; y < ls.length; y++) for (var x = 0; x < ls[y].length; x++) if (ls[y][x] === '#') { F.push([x, y]); mx += x; my += y; }
    mx /= F.length; my /= F.length;
    for (k = 0; k < F.length; k++) { var d = (F[k][0] - mx) * (F[k][0] - mx) + (F[k][1] - my) * (F[k][1] - my); if (d < od - 1e-9) { od = d; o = k; } }
    var ox = F[o][0], oy = F[o][1];
    return F.map(function (c) { return [c[0] - ox, c[1] - oy]; });
  }
  // FORMAS DAS PINTAS (manta e leopardo; pintas irregulares, 2026-12-07): de 3 a 7 px, desenhadas à mão — ovais de cantos
  // cortados, feijão, gota e a dupla (duas pintas encostadas); nenhuma enche a própria caixa e nenhuma é a cruz "+".
  // Os índices 0–6 guardam o PAPEL das formas de antes, porque a manta tem pontos postos à mão (MANTAS): 0 a redonda (era
  // 2×2), 1 a deitada pequena (2×1), 2 a em pé pequena (1×2), 3 a deitada grande (3×2), 4 o canto (o L de 3 px), 5 a em pé
  // grande (2×3; a gota em pé), 6 o feijão (o S de 4 px). Depois, 7 a dupla, 8 o pontinho e 9–17 os ESPELHOS (na
  // horizontal) de 0–8: o espelho sai do mesmo sorteio da forma (o índice; mais entradas na lista), sem chamada nova de
  // rng. Média de 4,8 px por forma (antes 3,9): a quantidade de pintas por quadro cai pouco.
  var ARTE_PINTA = ['.##|###', '##.|.##', '#.|##|.#', '.###|###.', '##|#.', '.#|##|##', '.##|##.|##.', '##..|###.|..##', '#.|##'];
  function espelhoArte(a) { return a.split('|').map(function (l) { return l.split('').reverse().join(''); }).join('|'); }
  var FORMAS_PINTA = ARTE_PINTA.concat(ARTE_PINTA.map(espelhoArte)).map(carimboDe);
  var MANTAS = [
    { nome: 'manta-A', pintas: [[8, 20, 0], [13, 19, 1], [18, 21, 0], [23, 19, 2], [9, 24, 3], [16, 25, 0], [22, 24, 0], [26, 22, 1], [5, 25, 1], [12, 27, 2], [17, 29, 1], [25, 26, 2], [6, 29, 2]] },
    { nome: 'manta-B', pintas: [[8, 20, 0], [14, 19, 3], [20, 21, 0], [25, 19, 1], [10, 24, 0], [16, 25, 4], [23, 25, 0], [7, 29, 3], [13, 30, 0], [19, 27, 1], [27, 28, 0], [10, 32, 1], [24, 30, 2], [5, 25, 2]] },
    { nome: 'manta-C', pintas: [[8, 20, 0], [12, 19, 1], [18, 19, 0], [11, 22, 1], [15, 22, 0], [21, 19, 2], [7, 22, 1]] }
  ];
  var PINTA_LONGE = 1.5;   // a pinta só é desenhada se o pixel mais perto do ponto dela está a até PINTA_LONGE células
  // quantos pixels (os mais perto do ponto, a até PINTA_LONGE células) a pinta da manta tenta, como LEOPARDO.tentativas:
  // com as formas irregulares (maiores), só o mais perto deixava 16% das pintas de fora (pintas irregulares, 2026-12-07)
  var MANTA_TENTATIVAS = 4;
  // ---- onda 2 das pelagens: oveiro (frame) e salpico (splash) em máscaras canônicas; o leopardo não tem máscara
  // OVEIRO: malhas horizontais de borda recortada. 1 = o flanco (da garupa, sobre a coxa, até atrás do cotovelo: a
  // malha começa lá atrás porque o (U, V) da frente da coxa é puxado pelo osso dela e uma borda ali andaria), 2 = o
  // pescoço. Nenhuma passa da linha 21 para cima no tronco (o dorso fica na cor da pelagem) nem desce a perna.
  //@oveiro
  DESENHOS['oveiro-A1'] = '24:16-30 25:13-36 26:11-40 27:10-42 28:8-43 29:9-45 30:10-48 31:9-45 32:9-47 33:11-44 34:12-45 35:15-46 36:18-44 37:22-41 38:27-36';
  DESENHOS['oveiro-A2'] = '10:62-66 11:57-70 12:57-68 13:59-70 14:56-71 15:57-69 16:59-69 17:61-67';
  DESENHOS['oveiro-B1'] = '24:29-43 25:25-47 26:18-52 27:19-50 28:15-53 29:17-56 30:19-52 31:15-55 32:17-52 33:19-55 34:17-51 35:23-46 36:29-42';
  DESENHOS['oveiro-B2'] = '9:59-69 10:58-69 11:57-71 12:57-71 13:57-69 14:57-71 15:57-70 16:57-71 17:59-67';
  DESENHOS['oveiro-C1'] = '26:19-26 27:17-27 28:14-29 29:17-31 30:15-28 31:14-29 32:16-30 33:16-27 34:20-25';
  DESENHOS['oveiro-C2'] = '13:59-66 14:56-66 15:57-68 16:58-67 17:58-65';
  //@/oveiro
  var OVEIROS = [['oveiro-A1', 'oveiro-A2'], ['oveiro-B1', 'oveiro-B2'], ['oveiro-C1', 'oveiro-C2']];
  // SALPICO: tudo o que fica abaixo de uma linha (a máscara segue branca para fora da grade, para baixo e para os lados):
  // A = a barriga e o peito; B = a linha alta (meio do flanco, o peito até a base do pescoço); C = a linha baixa.
  //@salpico
  DESENHOS['salpico-A'] = '25:67-71 26:65-71 27:60-71 28:58-71 29:55-71 30:52-71 31:51-71 32:12-15 32:29-34 32:48-71 33:10-18 33:27-37 33:46-71 34:8-71 35:6-71 36:0-71 37:0-71 38:0-71 39:0-71 40:0-71 41:0-71 42:0-71 43:0-71 44:0-71 45:0-71 46:0-71 47:0-71 48:0-71 49:0-71 50:0-71 51:0-71 52:0-71 53:0-71 54:0-71 55:0-71';
  DESENHOS['salpico-B'] = '21:57-60 22:56-62 22:69-71 23:54-71 24:53-71 25:52-71 26:51-71 27:32-34 27:50-71 28:10-15 28:29-37 28:49-71 29:8-17 29:27-39 29:49-71 30:7-21 30:24-42 30:46-71 31:5-71 32:3-71 33:0-71 34:0-71 35:0-71 36:0-71 37:0-71 38:0-71 39:0-71 40:0-71 41:0-71 42:0-71 43:0-71 44:0-71 45:0-71 46:0-71 47:0-71 48:0-71 49:0-71 50:0-71 51:0-71 52:0-71 53:0-71 54:0-71 55:0-71';
  DESENHOS['salpico-C'] = '30:59-62 30:71-71 31:57-71 32:56-71 33:55-71 34:6-8 34:23-24 34:40-41 34:54-71 35:3-11 35:20-28 35:37-45 35:53-71 36:0-71 37:0-71 38:0-71 39:0-71 40:0-71 41:0-71 42:0-71 43:0-71 44:0-71 45:0-71 46:0-71 47:0-71 48:0-71 49:0-71 50:0-71 51:0-71 52:0-71 53:0-71 54:0-71 55:0-71';
  //@/salpico
  var SALPICOS = ['salpico-A', 'salpico-B', 'salpico-C'], SALPICO_PERNAS = [1, 1, 1, 1], SALPICO_TAU = 0.85;   // (calçado de altura 1 = a zona toda)
  // LEOPARDO: a grade das pintas no (U, V) e até onde o branco desce a canela (tau: 2 = jarrete/joelho, 3 = casco)
  var LEOPARDO = { passo: 0.18, tremor: 0.035, densidade: 0.9, dens: [0.72, 0.96], caixa: [-0.8, 2.05, -1.3, 0.9], tau: 2.35, tentativas: 4, rigido: true, longe: 1.2, pedaco: 24 };
  function gradeMalha(txt) {
    var m = new Uint8Array(MALHA.GW * MALHA.GH), linhas = txt.split(' ');
    for (var k = 0; k < linhas.length; k++) {
      var p = linhas[k].split(':'), b = Number(p[0]), fx = p[1].split('-'), a0 = Number(fx[0]), a1 = Number(fx[1]);
      for (var a = a0; a <= a1; a++) if (a >= 0 && a < MALHA.GW && b >= 0 && b < MALHA.GH) m[b * MALHA.GW + a] = 1;
    }
    return m;
  }
  // distância euclidiana ao quadrado, de cada célula, até a célula marcada mais perto (transformada exata em 2 passadas:
  // as colunas e depois a envoltória de parábolas em cada linha — Felzenszwalb e Huttenlocher)
  function dist2Grade(alvo, gw, gh) {
    var INF = 1e12, n = gw * gh, g = new Float64Array(n), d = new Float64Array(n), x, y, q, k, ult;
    for (x = 0; x < gw; x++) {
      ult = INF;
      for (y = 0; y < gh; y++) { ult = alvo[y * gw + x] ? 0 : ult + 1; g[y * gw + x] = ult; }
      ult = INF;
      for (y = gh - 1; y >= 0; y--) { ult = alvo[y * gw + x] ? 0 : ult + 1; if (ult < g[y * gw + x]) g[y * gw + x] = ult; }
    }
    var v = new Int32Array(gw), z = new Float64Array(gw + 1), f = new Float64Array(gw);
    for (y = 0; y < gh; y++) {
      for (x = 0; x < gw; x++) { var c = g[y * gw + x]; f[x] = c >= INF ? INF : c * c; }
      k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (q = 1; q < gw; q++) {
        var s;
        for (;;) {
          s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
          if (s <= z[k] && k > 0) k--; else break;
        }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (q = 0; q < gw; q++) { while (z[k + 1] < q) k++; d[y * gw + q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
    }
    return d;
  }
  var mascaras = {};
  /** A máscara de um desenho: { nome, m (0/1), d (campo de distância com sinal, em células; > 0 dentro), cu, cv (centro) }. */
  function mascaraMalha(nome) {
    if (mascaras[nome]) return mascaras[nome];
    var GM = MALHA, n = GM.GW * GM.GH, m = gradeMalha(DESENHOS[nome]), fora = new Uint8Array(n), i, cu = 0, cv = 0, nc = 0;
    for (i = 0; i < n; i++) { fora[i] = m[i] ? 0 : 1; if (m[i]) { cu += i % GM.GW; cv += (i / GM.GW) | 0; nc++; } }
    var dFora = dist2Grade(fora, GM.GW, GM.GH), dDentro = dist2Grade(m, GM.GW, GM.GH), d = new Float32Array(n);
    for (i = 0; i < n; i++) d[i] = m[i] ? Math.sqrt(dFora[i]) - 0.5 : -(Math.sqrt(dDentro[i]) - 0.5);
    return (mascaras[nome] = { nome: nome, m: m, d: d, cu: (cu / nc + 0.5 - GM.GX) / GM.RES, cv: (cv / nc + 0.5 - GM.GY) / GM.RES });
  }
  function amostraMalha(M, U, V) {
    var GM = MALHA, x = U * GM.RES + GM.GX - 0.5, y = V * GM.RES + GM.GY - 0.5;
    x = x < 0 ? 0 : x > GM.GW - 1.001 ? GM.GW - 1.001 : x; y = y < 0 ? 0 : y > GM.GH - 1.001 ? GM.GH - 1.001 : y;
    var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = y0 * GM.GW + x0, d = M.d;
    return (d[i] * (1 - fx) + d[i + 1] * fx) * (1 - fy) + (d[i + GM.GW] * (1 - fx) + d[i + GM.GW + 1] * fx) * fy;
  }
  /** As malhas de uma semente: { semente, variante, malhas: [{ nome, M, du, dv, esc, gordo, onda, f1, f2 }] }. */
  function pampaDe(semente, variante) {
    semente = semente >>> 0;
    var rng = S.mulberry32(S.hash2(semente, 0x50414D50)), v = semente === 0 ? 0 : Math.floor(rng() * VARIANTES.length);
    if (variante != null && VARIANTES[variante]) v = variante;
    var malhas = VARIANTES[v].map(function (nome) {
      var m = { nome: nome, M: mascaraMalha(nome), du: 0, dv: 0, esc: 1, gordo: 0, onda: 0, f1: 0, f2: 0 };
      if (semente === 0) return m;
      m.du = (rng() - 0.5) * 0.08; m.dv = (rng() - 0.5) * 0.05; m.esc = 0.92 + rng() * 0.16; m.gordo = (rng() - 0.5) * 1.2;
      m.onda = 0.012 + rng() * 0.016; m.f1 = rng() * 6.283; m.f2 = rng() * 6.283;
      return m;
    });
    return { semente: semente, variante: v, malhas: malhas };
  }
  /** As pelagens de manta de uma semente: { semente, variante, malha (como as do pampa), pintas: [{ u, v, forma }] }
   * (u, v = o ponto da pinta na coordenada da MÁSCARA, antes da deformação: a pinta acompanha a manta). */
  function mantaDe(semente, variante) {
    semente = semente >>> 0;
    var rng = S.mulberry32(S.hash2(semente, 0x4D414E54)), v = semente === 0 ? 0 : Math.floor(rng() * MANTAS.length);
    if (variante != null && MANTAS[variante]) v = variante;
    var D = MANTAS[v], m = { nome: D.nome, M: mascaraMalha(D.nome), du: 0, dv: 0, esc: 1, gordo: 0, onda: 0, f1: 0, f2: 0 }, pintas = [];
    if (semente !== 0) {
      m.du = (rng() - 0.5) * 0.06; m.dv = (rng() - 0.5) * 0.04; m.esc = 0.94 + rng() * 0.12; m.gordo = (rng() - 0.5) * 1.2;
      m.onda = 0.010 + rng() * 0.012; m.f1 = rng() * 6.283; m.f2 = rng() * 6.283;
    }
    for (var k = 0; k < D.pintas.length; k++) {
      var p = D.pintas[k], a = p[0], b = p[1], f = p[2];
      if (semente !== 0) {
        // 4 chamadas por pinta: 1 em 6 some, anda até 1 célula e 1 em 4 troca de forma
        var r1 = rng(), r2 = rng(), r3 = rng(), r4 = rng();
        if (r1 < 1 / 6) continue;
        a += Math.round((r2 - 0.5) * 2); b += Math.round((r3 - 0.5) * 2);
        if (r4 < 0.25) f = Math.floor(r4 * 4 * FORMAS_PINTA.length) % FORMAS_PINTA.length;
      }
      pintas.push({ u: (a + 0.5 - MALHA.GX) / MALHA.RES, v: (b + 0.5 - MALHA.GY) / MALHA.RES, forma: f });
    }
    return { semente: semente, variante: v, malha: m, pintas: pintas };
  }
  // uma malha deformada pela semente (7 chamadas de rng), nos limites de `lim` = [du, dv, escala, gordo, onda0, onda1]
  function malhaDe(nome, rng, lim) {
    var m = { nome: nome, M: mascaraMalha(nome), du: 0, dv: 0, esc: 1, gordo: 0, onda: 0, f1: 0, f2: 0 };
    if (!rng) return m;
    m.du = (rng() - 0.5) * 2 * lim[0]; m.dv = (rng() - 0.5) * 2 * lim[1]; m.esc = 1 - lim[2] + rng() * 2 * lim[2]; m.gordo = (rng() - 0.5) * 2 * lim[3];
    m.onda = lim[4] + rng() * (lim[5] - lim[4]); m.f1 = rng() * 6.283; m.f2 = rng() * 6.283;
    return m;
  }
  /** As malhas do oveiro de uma semente: { semente, variante, malhas } (como pampaDe). */
  function oveiroDe(semente, variante) {
    semente = semente >>> 0;
    var rng = S.mulberry32(S.hash2(semente, 0x4F564549)), v = semente === 0 ? 0 : Math.floor(rng() * OVEIROS.length);
    if (variante != null && OVEIROS[variante]) v = variante;
    return { semente: semente, variante: v, malhas: OVEIROS[v].map(function (nome) { return malhaDe(nome, semente === 0 ? null : rng, [0.03, 0.012, 0.06, 0.3, 0.008, 0.018]); }) };
  }
  /** A linha do salpico de uma semente: { semente, variante, malha }. */
  function salpicoDe(semente, variante) {
    semente = semente >>> 0;
    var rng = S.mulberry32(S.hash2(semente, 0x53414C50)), v = semente === 0 ? 0 : Math.floor(rng() * SALPICOS.length);
    if (variante != null && SALPICOS[variante]) v = variante;
    return { semente: semente, variante: v, malha: malhaDe(SALPICOS[v], semente === 0 ? null : rng, [0.04, 0.02, 0.03, 0.5, 0.008, 0.02]) };
  }
  var leopCache = {}, leopN = 0;
  /** As pintas do leopardo de uma semente: { semente, densidade, pintas: [{ u, v, forma }] } em unidades do tronco. */
  function leopardoDe(semente) {
    semente = semente >>> 0;
    if (leopCache[semente]) return leopCache[semente];
    var rng = S.mulberry32(S.hash2(semente, 0x4C454F50)), L = LEOPARDO, cx = L.caixa, pts = [], lin = 0;
    var dens = semente === 0 ? L.densidade : L.dens[0] + rng() * (L.dens[1] - L.dens[0]);
    for (var v = cx[2]; v <= cx[3]; v += L.passo * 0.87, lin++) for (var u = cx[0] + (lin & 1 ? L.passo / 2 : 0); u <= cx[1]; u += L.passo) {
      var r1 = rng(), r2 = rng(), r3 = rng(), r4 = rng();
      if (r3 < dens) pts.push({ u: u + (r1 - 0.5) * 2 * L.tremor, v: v + (r2 - 0.5) * 2 * L.tremor, forma: Math.min(FORMAS_PINTA.length - 1, Math.floor(r4 * FORMAS_PINTA.length)) });
    }
    if (leopN >= 64) { leopCache = {}; leopN = 0; }
    leopN++;
    return (leopCache[semente] = { semente: semente, densidade: dens, pintas: pts });
  }
  /** (U, V) do corpo → a coordenada na máscara de uma malha (desfaz o deslocamento, a ondulação e a escala); em `para`. */
  function coordMalha(m, U, V, para) {
    var u = U - m.du, v = V - m.dv;
    if (m.onda) { var u0 = u; u += m.onda * Math.sin(5.1 * v + m.f1); v += m.onda * Math.sin(4.3 * u0 + m.f2); }
    para[0] = m.M.cu + (u - m.M.cu) / m.esc; para[1] = m.M.cv + (v - m.M.cv) / m.esc;
    return para;
  }
  var coordTmp = [0, 0];
  /** O campo de uma malha em (U, V): > 0 = branco. */
  function campoMalha(m, U, V) {
    coordMalha(m, U, V, coordTmp);
    return amostraMalha(m.M, coordTmp[0], coordTmp[1]) + m.gordo;
  }
  // As pintas de uma manta num quadro: cada pinta é um CARIMBO de forma fixa (FORMAS_PINTA), com a origem no pixel da
  // manta mais perto do ponto dela na máscara — anda com o corpo em pixels inteiros e não muda de forma. Só entra
  // inteira: toda na manta, sem encostar na beira dela (viraria um entalhe) nem em outra pinta, e sem deixar um pixel
  // branco sozinho entre ela e o contorno; se não cabe, tenta o pixel seguinte (até MANTA_TENTATIVAS). Depois, como no leopardo, a pinta que isola um pedaço pequeno de branco sai
  // inteira (tirarIlhas; pintas irregulares, 2026-12-07). Devolve Uint8Array (1 = pinta).
  function pintasManta(mt, manta, C, idx, w, h) {
    var n = w * h, pinta = new Uint8Array(n), px = [], i, k, c = [0, 0];
    for (i = 0; i < n; i++) if (manta[i]) px.push(i);
    var cu = new Float32Array(px.length), cv = new Float32Array(px.length);
    for (k = 0; k < px.length; k++) { coordMalha(mt.malha, C.U[px[k]], C.V[px[k]], c); cu[k] = c[0]; cv[k] = c[1]; }
    carimbar(mt.pintas, px, cu, cv, manta, idx, w, h, pinta, MANTA_TENTATIVAS);
    tirarIlhas(pinta, manta, w, h);
    return pinta;
  }
  // As pintas do leopardo num quadro: as mesmas regras, com o ponto de cada pinta direto no (U, V) do corpo. `zona` = os
  // pixels brancos em que o (U, V) vale (tronco, pescoço, coxa e braço de perto): só neles uma pinta se prende; o
  // carimbo inteiro tem de caber no branco (`branco`).
  function pintasLeopardo(lp, branco, zona, C, idx, w, h) {
    var n = w * h, pinta = new Uint8Array(n), px = [], i, k;
    for (i = 0; i < n; i++) if (zona[i] && branco[i]) px.push(i);
    var cu = new Float32Array(px.length), cv = new Float32Array(px.length);
    var T = LEOPARDO.rigido ? C.T : null, q = [0, 0];
    for (k = 0; k < px.length; k++) {
      if (T && C.parte[px[k]] === PARTE.tronco) { q = T.para([px[k] % w + 0.5, ((px[k] / w) | 0) + 0.5]); cu[k] = q[0]; cv[k] = q[1]; }
      else { cu[k] = C.U[px[k]]; cv[k] = C.V[px[k]]; }
    }
    // (só em pedaço de branco com LEOPARDO.pedaco px ou mais — num filete entre contornos o resto viraria ilha —, e o
    // carimbo inteiro na zona: nunca entra na perna nem na cabeça)
    var grande = new Uint8Array(n), vg = new Uint8Array(n), dg = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
    for (i = 0; i < n; i++) {
      if (!branco[i] || vg[i]) continue;
      var gp = [], pg = [i]; vg[i] = 1;
      while (pg.length) {
        var jg = pg.pop(); gp.push(jg);
        for (var eg = 0; eg < 8; eg++) { var qg = jg + dg[eg]; if (qg >= 0 && qg < n && Math.abs((qg % w) - (jg % w)) <= 1 && branco[qg] && !vg[qg]) { vg[qg] = 1; pg.push(qg); } }
      }
      if (gp.length >= LEOPARDO.pedaco) for (k = 0; k < gp.length; k++) if (zona[gp[k]]) grande[gp[k]] = 1;
    }
    carimbar(lp.pintas, px, cu, cv, grande, idx, w, h, pinta, LEOPARDO.tentativas, LEOPARDO.longe);
    tirarIlhas(pinta, branco, w, h);
    return pinta;
  }
  // O pós-passe das pintas (leopardo e manta): a pinta que separa do resto um pedaço de branco com menos de MIN_ILHA px
  // (num pescoço fino, num canto da manta) sai inteira — até 3 voltas. Escreve em `pinta`.
  function tirarIlhas(pinta, branco, w, h) {
    var n = w * h, i, k, dg = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
    for (var volta = 0; volta < 3; volta++) {
      var vb = new Uint8Array(n), tira = [];
      for (i = 0; i < n; i++) {
        if (!branco[i] || pinta[i] || vb[i]) continue;
        var gb = [], pb = [i]; vb[i] = 1;
        while (pb.length) {
          var jb = pb.pop(); gb.push(jb);
          for (var eb = 0; eb < 8; eb++) { var qb = jb + dg[eb]; if (qb >= 0 && qb < n && Math.abs((qb % w) - (jb % w)) <= 1 && branco[qb] && !pinta[qb] && !vb[qb]) { vb[qb] = 1; pb.push(qb); } }
        }
        if (gb.length < MIN_ILHA) for (k = 0; k < gb.length; k++) for (var ea = 0; ea < 8; ea++) { var qa = gb[k] + dg[ea]; if (qa >= 0 && qa < n && pinta[qa]) tira.push(qa); }
      }
      if (!tira.length) break;
      while (tira.length) { var jt = tira.pop(); if (!pinta[jt]) continue; pinta[jt] = 0; for (var et = 0; et < 8; et++) { var qt = jt + dg[et]; if (qt >= 0 && qt < n && pinta[qt]) tira.push(qt); } }
    }
  }
  // BORDA SUAVE das pintas (leopardo e manta; pintas irregulares, 2026-12-07): 1 tom intermediário só nos DEGRAUS — o
  // pixel branco com 2 ou mais vizinhos em cruz na pinta (o canto cortado do carimbo, o dente da dupla) —, nunca o anel
  // inteiro em volta (nada de pillow shading). O tom faz parte do carimbo: sai do `pinta` final do quadro (depois do
  // pós-passe), então entra e sai com ele. O tom é um branco mais escuro da Resurrect 64 (BRANCOS), escolhido pelo
  // VALOR: BORDA_SUAVE.passo[0] (2) degraus abaixo do branco do lugar nas pelagens escuras e passo[1] (1) nas claras (a
  // base da pelagem com luminância acima de BORDA_SUAVE.claro: palomino, baio, cremelo — 2 degraus ficariam "sujos"),
  // no máximo o 4º branco; e só se ficar MAIS CLARO que a pinta ali (o degrau da pelagem dos vizinhos dela, + folga):
  // senão volta 1 degrau, e sem lugar, nada (o cremelo fica sem). tons = [luz, base, sombra, sombra funda] da
  // pelagem (opc.tons; sem eles, a rampa da receita; sem nada, uma pelagem escura). Escreve em `tom`.
  var BORDA_SUAVE = { claro: 0.5, passo: [2, 1], folga: 0.04 };
  function bordaSuave(tom, pinta, malha, w, h, nivel, tons) {
    var n = w * h, dl = [-1, 1, -w, w], Lt = tons ? tons.map(lumHex) : null, a, e, muda = [];
    var passo = Lt && Lt[1] > BORDA_SUAVE.claro ? BORDA_SUAVE.passo[1] : BORDA_SUAVE.passo[0];
    for (a = w; a < n - w; a++) {
      if (tom[a] < 0 || !malha[a] || pinta[a]) continue;
      var nv = 0, Lp = 0;
      for (e = 0; e < 4; e++) {
        var b = a + dl[e];
        if (!pinta[b]) continue;
        nv++;
        if (Lt) { var nb = nivel(b); Lp = Math.max(Lp, Lt[nb >= 0 ? nb : 1]); }
      }
      if (nv < 2) continue;
      var t = tom[a], t2 = Math.min(3, t + passo);
      while (t2 > t && lumHex(BRANCOS[t2]) <= Lp + BORDA_SUAVE.folga) t2--;
      if (t2 > t) muda.push(a, t2);
    }
    for (e = 0; e < muda.length; e += 2) tom[muda[e]] = muda[e + 1];
  }
  // O miolo das pintas: cada ponto de `pintas` ({ u, v, forma }) vai para o pixel candidato (px[k], de coordenada
  // (cu[k], cv[k])) mais perto dele, a até PINTA_LONGE células — a ORIGEM do carimbo vai nele —, e o carimbo só entra
  // inteiro em `manta`. Escreve em `pinta`.
  function carimbar(pintas, px, cu, cv, manta, idx, w, h, pinta, tentativas, longe) {
    var k, q, dl = [-1, 1, -w, w], lim = (longe > 0 ? longe : PINTA_LONGE) / MALHA.RES, nt = tentativas > 1 ? tentativas : 1;
    for (q = 0; q < pintas.length; q++) {
      var p = pintas[q], cand = [], md = lim * lim;
      // os nt pixels candidatos mais perto do ponto (a manta: só o mais perto)
      for (k = 0; k < px.length; k++) {
        var d = (cu[k] - p.u) * (cu[k] - p.u) + (cv[k] - p.v) * (cv[k] - p.v);
        if (d >= md) continue;
        var c = cand.length; while (c > 0 && cand[c - 1][0] > d) c--;
        if (c < nt) { cand.splice(c, 0, [d, k]); if (cand.length > nt) cand.pop(); if (cand.length === nt) md = cand[nt - 1][0]; }
      }
      for (var t = 0; t < cand.length; t++) if (carimbo(p, px[cand[t][1]], manta, idx, w, h, pinta, dl)) break;
    }
    return pinta;
  }
  // um carimbo da pinta p com a origem em j0: só entra inteiro (veja carimbar); devolve se entrou
  function carimbo(p, j0, manta, idx, w, h, pinta, dl) {
    var k;
    var x0 = j0 % w, y0 = (j0 / w) | 0, F = FORMAS_PINTA[p.forma] || FORMAS_PINTA[0], ok = true, lista = [];
    for (k = 0; k < F.length && ok; k++) {
      var x = x0 + F[k][0], y = y0 + F[k][1], j = y * w + x;
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || !manta[j]) { ok = false; break; }
      for (var dy = -1; dy <= 1 && ok; dy++) for (var dx = -1; dx <= 1; dx++) {
        var v = j + dy * w + dx;
        if (pinta[v] || ((dx === 0 || dy === 0) && pelagem(idx[v]) && !manta[v])) { ok = false; break; }
      }
      lista.push(j);
    }
    if (!ok) return false;
    for (k = 0; k < lista.length; k++) pinta[lista[k]] = 1;
    // o branco em volta não pode ficar sem vizinho branco
    for (k = 0; k < lista.length && ok; k++) for (var e = 0; e < 4 && ok; e++) {
      var b = lista[k] + dl[e];
      if (!manta[b] || pinta[b]) continue;
      var nb = 0;
      for (var g = 0; g < 4; g++) if (manta[b + dl[g]] && !pinta[b + dl[g]]) nb++;
      if (!nb) ok = false;
    }
    if (!ok) for (k = 0; k < lista.length; k++) pinta[lista[k]] = 0;
    return ok;
  }

  // ROSILHO (o "ruão"): o corpo na rampa do ruão (a pelagem com pelos brancos misturados, dessaturada), a cabeça e as
  // canelas na cor de base. As rampas são as duas neutras da Resurrect 64, do escuro ao claro; a do jogo tem 4 tons
  // [luz, base, sombra, sombra funda]. Base preta ou escura (luminância < RUAO.escuro) ou fria: a neutra FRIA (azulego);
  // senão a QUENTE (rosilho). O tom de base do ruão é o 4º da rampa (os do estudo aprovado: 966c6c e 7f708a) e sobe
  // enquanto for igual à pelagem ou mais escuro que ela (pelagem clara: o ruão nunca escurece o cavalo).
  var RUAO = { quente: ['#2e222f', '#45293f', '#694f62', '#966c6c', '#ab947a', '#c7dcd0', '#ffffff'],
    frio: ['#2e222f', '#3e3546', '#625565', '#7f708a', '#9babb2', '#c7dcd0', '#ffffff'], escuro: 0.30, folga: 0.05 };
  // onde a perna volta à cor de base (1 = joelho/cotovelo, 2 = jarrete), onde o pescoço volta (0 = a junta neck_mid, a
  // garganta; 1 = a nuca) e a largura da passagem, em px
  var TAU_ROSILHO = 1.35, GARGANTA_ROSILHO = 0, FAIXA_ROSILHO = 3;
  // a franja da divisa do rosilho: a altura (px, 0 a FAIXA_ROSILHO) de cada dente de 2 px de largura, em sequência fixa
  var DENTES_ROSILHO = [0, 2, 1, 3, 0, 2, 3, 1, 0, 1, 3, 2], DENTE_LARGURA = 2;
  function denteRosilho(lado) { return DENTES_ROSILHO[mod(Math.floor((lado + 40) / DENTE_LARGURA), DENTES_ROSILHO.length)]; }
  // distância de (px, py) ao segmento a–b, a posição ao longo dele SEM prender (tl: < 0 antes de a, > 1 depois de b), o
  // comprimento dele e o lado (a distância com sinal à reta do osso, em px)
  function ossoSeg(px, py, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1e-9, len = Math.sqrt(l2), t = ((px - a[0]) * vx + (py - a[1]) * vy) / l2;
    var tc = t < 0 ? 0 : t > 1 ? 1 : t, dx = px - a[0] - tc * vx, dy = py - a[1] - tc * vy;
    return { d: Math.sqrt(dx * dx + dy * dy), t: tc, tl: t, len: len, lado: (-(px - a[0]) * vy + (py - a[1]) * vx) / len };
  }
  // Tira os pedaços pequenos de uma máscara de classes sobre a pelagem: o grupo 4-conexo (de "na máscara" ou de "fora
  // dela") com menos de `min` px que encosta na outra classe passa para a classe vizinha mais comum. Duas passadas.
  function limparClasses(m, idx, w, h, min) {
    var n = w * h, dl = [-1, 1, -w, w];
    for (var passo = 0; passo < 2; passo++) {
      var visto = new Uint8Array(n);
      for (var i = 0; i < n; i++) {
        if (!pelagem(idx[i]) || visto[i]) continue;
        var cl = m[i] ? 1 : 0, px = [], pilha = [i], viz = {}, algum = false; visto[i] = 1;
        while (pilha.length) {
          var j = pilha.pop(), jx = j % w; px.push(j);
          for (var e = 0; e < 4; e++) {
            var q = j + dl[e];
            if (q < 0 || q >= n || Math.abs((q % w) - jx) > 1 || !pelagem(idx[q])) continue;
            if ((m[q] ? 1 : 0) === cl) { if (!visto[q]) { visto[q] = 1; pilha.push(q); } } else { viz[m[q]] = (viz[m[q]] || 0) + 1; algum = true; }
          }
        }
        if (px.length >= min || !algum) continue;
        var v = 0, c = -1;
        for (var k in viz) if (viz[k] > c) { c = viz[k]; v = +k; }
        for (var a = 0; a < px.length; a++) m[px[a]] = v;
      }
    }
  }

  // RODADO: as rodas do tordilho rodado. Formas irregulares desenhadas à mão (pintas irregulares, 2026-12-07), de 5 a 8
  // px (o teto do teste é 9): o oval inclinado, o oval deitado, a gota, a gota virada, a pequena, a redonda torta e a
  // dupla, e os espelhos delas
  // (o espelho sai do mesmo sorteio da forma). Numa grade hexagonal com tremor no (U, V) do tronco; a densidade deixa o
  // alto do pescoço, a cabeça e o fim da garupa sem rodas.
  var ARTE_RODA = ['.##|###|##.', '.##.|####|##..', '##.|###|.#.', '.#.|###|##.', '##.|###', '.##|###|.##', '##..|###.|..##|..#.'];
  var FORMAS_RODA = ARTE_RODA.concat(ARTE_RODA.map(espelhoArte)).map(carimboDe);
  var RODADO = { passo: 0.165, tremor: 0.022, densidade: 0.92, caixa: [-0.45, 1.35, -0.6, 0.45], longe: 1.6 / 32 };
  function densidadeRoda(u, v) { return u < -0.32 || u > 1.22 || v < -0.5 || v > 0.36 ? 0 : (u > 1.02 && v < -0.2 ? 0 : RODADO.densidade); }
  var rodasCache = {}, rodasN = 0;
  /** Os pontos das rodas de um cavalo: [{ u, v, forma }] em unidades do tronco, congelados pela semente. */
  function rodasDe(semente) {
    semente = semente >>> 0;
    if (rodasCache[semente]) return rodasCache[semente];
    var rng = S.mulberry32(S.hash2(semente, 0x524F4441)), pts = [], cx = RODADO.caixa, lin = 0;
    for (var v = cx[2]; v <= cx[3]; v += RODADO.passo * 0.87, lin++) for (var u = cx[0] + (lin & 1 ? RODADO.passo / 2 : 0); u <= cx[1]; u += RODADO.passo) {
      var r1 = rng(), r2 = rng(), r3 = rng(), r4 = rng(), uu = u + (r1 - 0.5) * 2 * RODADO.tremor, vv = v + (r2 - 0.5) * 2 * RODADO.tremor;
      if (r3 < densidadeRoda(uu, vv)) pts.push({ u: uu, v: vv, forma: Math.min(FORMAS_RODA.length - 1, Math.floor(r4 * FORMAS_RODA.length)) });
    }
    if (rodasN >= 64) { rodasCache = {}; rodasN = 0; }
    rodasN++;
    return (rodasCache[semente] = pts);
  }
  // As rodas de um quadro: cada uma (a origem do carimbo) vai para o pixel da zona mais perto do ponto dela (anda com o corpo em pixels
  // inteiros e não muda de forma) e só entra inteira na zona, a 1 px ou mais de outra roda. A roda inteira fica num tom
  // só: o degrau da pelagem (nivel(j): 0 luz … 3 sombra funda) mais comum nos pixels dela; no empate, o mais claro.
  // → Uint8Array (0 nada · 1–4 = o degrau + 1)
  function rodasQuadro(pts, zona, C, w, h, nivel) {
    var n = w * h, roda = new Uint8Array(n), px = [], i, k, q, lim = RODADO.longe * RODADO.longe;
    for (i = 0; i < n; i++) if (zona[i]) px.push(i);
    for (q = 0; q < pts.length; q++) {
      var p = pts[q], melhor = -1, md = lim;
      for (k = 0; k < px.length; k++) { var j0 = px[k], d = (C.U[j0] - p.u) * (C.U[j0] - p.u) + (C.V[j0] - p.v) * (C.V[j0] - p.v); if (d < md) { md = d; melhor = j0; } }
      if (melhor < 0) continue;
      var x0 = melhor % w, y0 = (melhor / w) | 0, F = FORMAS_RODA[p.forma], ok = true, lista = [];
      for (k = 0; k < F.length && ok; k++) {
        var x = x0 + F[k][0], y = y0 + F[k][1], j = y * w + x;
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || !zona[j]) { ok = false; break; }
        for (var dy = -1; dy <= 1 && ok; dy++) for (var dx = -1; dx <= 1; dx++) if (roda[j + dy * w + dx]) { ok = false; break; }
        lista.push(j);
      }
      if (!ok) continue;
      var conta = [0, 0, 0, 0], nv = 0;
      for (k = 0; k < lista.length; k++) conta[nivel(lista[k])]++;
      for (k = 1; k < 4; k++) if (conta[k] > conta[nv]) nv = k;
      for (k = 0; k < lista.length; k++) roda[lista[k]] = nv + 1;
    }
    return roda;
  }
  function lumHex(c) { return (0.299 * parseInt(c.slice(1, 3), 16) + 0.587 * parseInt(c.slice(3, 5), 16) + 0.114 * parseInt(c.slice(5, 7), 16)) / 255; }
  /** A rampa do ruão para uma cor de pelagem ('#rrggbb'): [luz, base, sombra, sombra funda]. */
  function rampaRuao(coat) {
    var c = String(coat || '').toLowerCase(), ok = /^#[0-9a-f]{6}$/.test(c), L = ok ? lumHex(c) : 0.4;
    var fria = ok && (L < RUAO.escuro || parseInt(c.slice(5, 7), 16) >= parseInt(c.slice(1, 3), 16));
    var R = fria ? RUAO.frio : RUAO.quente, k = 3;
    while (k < 5 && (R[k] === c || lumHex(R[k]) < L - RUAO.folga)) k++;
    return [R[k + 1], R[k], R[k - 1], R[k - 2]];
  }
  // Borda limpa: tira pixel solto e esporão de 1 px, fecha furo e entalhe de 1 px, apaga ilhas com menos de MIN_ILHA px.
  // pode (opcional; onda 2): só ali o branco pode crescer (fechar furo ou entalhe; com 2, só fechar furo de 1 px) — o
  // oveiro não vaza para a perna
  function limparMalha(m, idx, w, h, pode) {
    var n = w * h, viz = [-1, 1, -w, w], x, y, i, k, passo;
    for (passo = 0; passo < 3; passo++) {
      var novo = new Uint8Array(m);
      for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
        i = y * w + x; if (!pelagem(idx[i])) continue;
        var nb = 0, nc = 0;
        for (k = 0; k < 4; k++) if (pelagem(idx[i + viz[k]])) { if (m[i + viz[k]]) nb++; else nc++; }
        if (m[i]) { if (nb === 0 || (nb === 1 && nc >= 2)) novo[i] = 0; }
        else if (pode && (!pode[i] || (pode[i] === 2 && !(nc === 0 && nb >= 2)))) continue;
        else if (nb >= 3 && nc <= 1) novo[i] = 1;
        else if (nc === 0 && nb >= 1) novo[i] = 1;
      }
      m.set(novo);
    }
    var visto = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      if (!m[i] || visto[i]) continue;
      var px = [], pilha = [i]; visto[i] = 1;
      while (pilha.length) {
        var j = pilha.pop(), jx = j % w; px.push(j);
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var q = j + dy * w + dx;
          if (q >= 0 && q < n && Math.abs((q % w) - jx) <= 1 && m[q] && !visto[q]) { visto[q] = 1; pilha.push(q); }
        }
      }
      if (px.length < MIN_ILHA) for (k = 0; k < px.length; k++) m[px[k]] = 0;
    }
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) { i = y * w + x; if (m[i] && !m[i - 1] && !m[i + 1] && !m[i - w] && !m[i + w]) m[i] = 0; }
  }
  // Os grupos 4-conexos de pixels de pelagem com dentro(i), cada um com `toca` = encosta (4 vizinhos) num pixel de
  // pelagem com fora(i). Para fechar bolsos e tirar restos: fn(px, toca) em cada grupo com menos de `max` pixels.
  function gruposPequenos(idx, w, h, dentro, fora, max, fn) {
    var n = w * h, visto = new Uint8Array(n), dl = [-1, 1, -w, w];
    for (var i = 0; i < n; i++) {
      if (visto[i] || !pelagem(idx[i]) || !dentro(i)) continue;
      var px = [], pilha = [i], toca = false; visto[i] = 1;
      while (pilha.length) {
        var j = pilha.pop(), jx = j % w; px.push(j);
        for (var e = 0; e < 4; e++) {
          var q = j + dl[e];
          if (q < 0 || q >= n || Math.abs((q % w) - jx) > 1 || !pelagem(idx[q])) continue;
          if (dentro(q)) { if (!visto[q]) { visto[q] = 1; pilha.push(q); } } else if (fora(q)) toca = true;
        }
      }
      if (px.length < max) fn(px, toca);
    }
  }
  // distância de (px, py) ao segmento a–b e a posição ao longo dele (0..1, presa)
  function distSeg(px, py, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1e-9, t = ((px - a[0]) * vx + (py - a[1]) * vy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var dx = px - a[0] - t * vx, dy = py - a[1] - t * vy;
    return [Math.sqrt(dx * dx + dy * dy), t];
  }
  // a máscara dos pixels em que o mapa do corpo é preciso: a pelagem; com margem (o idle desloca a barriga e a cabeça
  // 1 px), todo pixel a até `margem` de um pixel desenhado
  function mascaraCorpo(idx, w, h, margem) {
    var n = w * h, m = new Uint8Array(n), i, x, y;
    if (!margem) { for (i = 0; i < n; i++) m[i] = pelagem(idx[i]) ? 1 : 0; return m; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (!idx[y * w + x]) continue;
      for (var dy = -margem; dy <= margem; dy++) for (var dx = -margem; dx <= margem; dx++) {
        var xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) m[yy * w + xx] = 1;
      }
    }
    return m;
  }
  /** As juntas de um quadro do dado do build ([x0, y0, …] na ordem de JUNTAS) → { nome: [x, y] }. */
  function juntasDe(lista) {
    var J = {};
    for (var k = 0; k < JUNTAS.length; k++) J[JUNTAS[k]] = [lista[2 * k], lista[2 * k + 1]];
    return J;
  }
  /** O rótulo das pernas e dos cascos de um quadro do dado do build: [salto, comprimento, valor, …] (salto = pixels sem
   * rótulo desde o fim do trecho anterior, na ordem de leitura). */
  function rotulosDe(rle, n) {
    var rot = new Uint8Array(n), pos = 0;
    for (var k = 0; k + 2 < rle.length; k += 3) {
      pos += rle[k];
      for (var q = 0; q < rle[k + 1] && pos + q < n; q++) rot[pos + q] = rle[k + 2];
      pos += rle[k + 1];
    }
    return rot;
  }

  function camadaPelagem(idx, w, h, ancora, marcas, semente, dados, opc) {
    var n = w * h, out = new Uint8Array(n);
    if (!marcas || !dados || !dados.J || !dados.J0 || !ancoraValida(ancora)) return out;
    opc = opc || {};
    var MG = G.MARCAS, i, x, y, k, J = dados.J, rot = dados.rot || null;
    var cara = emLista(MG.cara, marcas.cara) ? marcas.cara : 'nenhuma';
    var patas = emLista(MG.patas, marcas.patas) ? marcas.patas : 0;
    var corpo = emLista(MG.corpo, marcas.corpo) ? marcas.corpo : 'liso';
    // (onda 2: a cara inteira branca — a malacara — vem também com o oveiro e com o salpico, que são padrões de cara branca)
    var caraBranca = cara === 'malacara' || corpo === 'oveiro' || corpo === 'salpico';
    var tomLonge = opc.tomLonge === 1 ? 1 : TOM_LONGE, sb = opc.sb || idx, fm = fatorMarcas(ancora);
    var pel = opc.pelagem && typeof opc.pelagem === 'object' ? opc.pelagem : null;
    var pontasAlto = pel && pel.pontas && typeof pel.pontas.alto === 'number' ? pel.pontas.alto : null, comRodas = !!(pel && pel.rodado);
    // a borda suave das pintas (leopardo e manta): os 4 tons da pelagem (opc.tons; sem eles, a rampa da receita)
    var tonsPele = opc.tons && opc.tons.length === 4 ? opc.tons : pel && pel.rampa && pel.rampa.length === 4 ? pel.rampa : null, suave = opc.bordaSuave !== false;
    semente = semente >>> 0;
    var tom = new Int8Array(n);   // −1 nada · 0–3 o tom do branco
    for (i = 0; i < n; i++) tom[i] = -1;
    function tomPelo(j) { var v = sb[j]; return v === 3 ? 1 : v === 17 ? 2 : 0; }   // luz (16) e base (2) → 0
    // o degrau da pelagem ali, para a rampa do ruão: 0 luz · 1 base · 2 sombra · 3 sombra funda; −1 = outro índice (o
    // contraluz da cena): o pixel fica como está
    function nivelPelo(j) { var v = sb[j]; return v === 16 ? 0 : v === 2 ? 1 : v === 3 ? 2 : v === 17 ? 3 : -1; }

    // ---- calçados: do casco até tau = 2 − altura, na perna do rótulo do pixel
    // (salpico: as 4 pernas brancas inteiras — a zona dos calçados toda, com os tons e os cascos claros do calçado)
    var alto = corpo === 'salpico' ? SALPICO_PERNAS : CALCADOS[patas] || null, pernaMeia = null;
    if (alto && rot) {
      pernaMeia = new Int8Array(n);
      for (i = 0; i < n; i++) pernaMeia[i] = -1;
      for (i = 0; i < n; i++) {
        var r = rot[i];
        if (r < 1 || r > 4 || alto[r - 1] == null || !(pelagem(idx[i]) || idx[i] === 1)) continue;
        var P = PERNAS[r - 1], cx = i % w + 0.5, cy = ((i / w) | 0) + 0.5, sa = distSeg(cx, cy, J[P.j[1]], J[P.j[2]]), sc = distSeg(cx, cy, J[P.j[2]], J[P.j[3]]);
        if ((sc[0] <= sa[0] ? 2 + sc[1] : 1 + sa[1]) >= 2 - alto[r - 1]) pernaMeia[i] = r - 1;
      }
      // (o corte do calçado pode deixar um resto de 1 a 4 px de uma perna encostado no calçado da outra: passa para ela)
      for (var volta = 0; volta < 2; volta++) {
        var visto = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (pernaMeia[i] < 0 || visto[i]) continue;
          var pn = pernaMeia[i], px = [], pilha = [i], viz = [0, 0, 0, 0], algum = false, dl = [-1, 1, -w, w];
          visto[i] = 1;
          while (pilha.length) {
            var j = pilha.pop(), jx = j % w; px.push(j);
            for (k = 0; k < 4; k++) {
              var q = j + dl[k];
              if (q < 0 || q >= n || Math.abs((q % w) - jx) > 1 || pernaMeia[q] < 0) continue;
              if (pernaMeia[q] === pn) { if (!visto[q]) { visto[q] = 1; pilha.push(q); } } else { viz[pernaMeia[q]]++; algum = true; }
            }
          }
          if (px.length >= MIN_PEDACO || !algum) continue;
          var maior = 0; for (k = 1; k < 4; k++) if (viz[k] > viz[maior]) maior = k;
          if (alto[maior] != null) for (k = 0; k < px.length; k++) pernaMeia[px[k]] = maior;
        }
      }
      for (i = 0; i < n; i++) {
        if (pernaMeia[i] < 0) continue;
        var pm = pernaMeia[i];
        var esq = i % w > 0 && pernaMeia[i - 1] === pm, dir = i % w < w - 1 && pernaMeia[i + 1] === pm, cima = i >= w && pernaMeia[i - w] === pm, baixo = i < n - w && pernaMeia[i + w] === pm;
        tom[i] = Math.min(3, (PERNAS[pm].longe ? tomLonge : 0) + ((!dir && esq) || (!baixo && cima) ? 1 : 0));
      }
    }
    function meia(j) { return pernaMeia !== null && pernaMeia[j] >= 0; }

    // ---- pontas (pelagens genéticas): o "calçado" da cor das pontas, do casco até tau = 2 − alto, nas 4 pernas; some
    // da perna em que o calçado branco chega perto do alto delas. ponta[i]: 0 nada · 1–4 = o degrau da pelagem + 1
    var ponta = null;
    if (pontasAlto !== null && rot) {
      ponta = new Uint8Array(n);
      for (i = 0; i < n; i++) {
        var rp = rot[i];
        if (rp < 1 || rp > 4 || !pelagem(idx[i]) || (alto && alto[rp - 1] != null && alto[rp - 1] > pontasAlto - PONTAS_FOLGA)) continue;
        var Pp = PERNAS[rp - 1], px0 = i % w + 0.5, py0 = ((i / w) | 0) + 0.5, sa0 = distSeg(px0, py0, J[Pp.j[1]], J[Pp.j[2]]), sc0 = distSeg(px0, py0, J[Pp.j[2]], J[Pp.j[3]]);
        if ((sc0[0] <= sa0[0] ? 2 + sc0[1] : 1 + sa0[1]) < 2 - pontasAlto) continue;
        var np = nivelPelo(i);
        if (np >= 0) ponta[i] = np + 1;
      }
      // nada de pixel de ponta sozinho (o corte da junta pode deixar um)
      for (var vp = 0; vp < 2; vp++) for (i = 0; i < n; i++) {
        if (ponta[i] && !(i % w > 0 && ponta[i - 1]) && !(i % w < w - 1 && ponta[i + 1]) && !(i >= w && ponta[i - w]) && !(i < n - w && ponta[i + w])) ponta[i] = 0;
      }
    }

    // ---- corpo: malhas (pampa), manta (o "pintado") e rosilho (o "ruão"), no mapa do corpo
    var ruao = null;   // rosilho: 0 nada · 1–4 = o degrau da rampa do ruão + 1
    var C = null, noCorpo = null;
    if (corpo !== 'liso' || comRodas) {
      C = dados.corpo || mapaCorpo(mascaraCorpo(idx, w, h, 0), w, h, J, dados.J0);
      noCorpo = function (j) {
        // a pelagem fora da cabeça, da canela e dos calçados; o membro de longe fica atrás do tronco
        if (!pelagem(idx[j]) || meia(j) || C.U[j] !== C.U[j]) return false;
        var pt = C.parte[j];
        return pt !== PARTE.cabeca && pt !== PARTE.canela && !(C.perna[j] >= 0 && PERNAS[C.perna[j]].longe);
      };
    }
    if (corpo !== 'liso') {
      // os tons do branco de uma malha (0/1 por pixel); fora (opcional) = os pixels dela que ficam na cor da pelagem (as
      // pintas da manta e do leopardo: não são borda — o branco em volta delas não ganha a sombra da borda; o que elas
      // ganham é a borda suave, só nos degraus, depois: bordaSuave)
      // membros (onda 2: leopardo e salpico, em que o branco pega as pernas): a barriga só escurece no tronco, e a perna
      // segue a regra do calçado, para a de lá nunca se confundir com a de cá — a perna de perto (o rótulo dela, ou o que
      // é de perna pelo osso) fica nos tons 0 e 1, o membro de longe em tomLonge e tomLonge + 1
      var tonsMalha = function (malha, fora, membros) {
        var castanho = function (j) { return pelagem(idx[j]) && !malha[j] && !meia(j); };
        for (var a = 0; a < n; a++) {
          if (!malha[a] || meia(a) || (fora && fora[a])) continue;
          var ax = a % w, ay = (a / w) | 0, t = tomPelo(a);
          // borda de baixo/direita: o vizinho de baixo é da cor da pelagem, ou o da direita E o da diagonal são
          if (ay < h - 1 && (castanho(a + w) || (ax < w - 1 && castanho(a + 1) && castanho(a + w + 1)))) t++;
          else {
            // sombra projetada do jóquei/sela: subindo na coluna, só contorno e, em até SOB_JOQUEI px de pelagem, a roupa
            var s = 1, pl = 0;
            while (ay - s >= 0 && pl < SOB_JOQUEI) {
              var vv = idx[a - s * w];
              if (vv === 7 || vv === 8 || vv === 9) { t++; break; }
              if (vv !== 1) { if (!pelagem(vv)) break; pl++; }
              s++; if (s > SOB_JOQUEI + 3) break;
            }
          }
          if (!membros) { if (C.V[a] > V_BARRIGA) t++; }
          else {
            var ra = rot ? rot[a] : 0, pa = C.parte[a];
            if (ra >= 1 && ra <= 4 ? PERNAS[ra - 1].longe : C.perna[a] >= 0 && PERNAS[C.perna[a]].longe) t = tomLonge + (t > 0 ? 1 : 0);
            else if ((ra >= 1 && ra <= 4) || pa === PARTE.perna || pa === PARTE.canela) t = t > 0 ? 1 : 0;
            else if (pa === PARTE.tronco && C.V[a] > V_BARRIGA) t++;
          }
          tom[a] = Math.min(3, t);
        }
      };
      if (corpo === 'malhado') {
        var pel = pampaDe(semente), malha = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (!noCorpo(i)) continue;
          for (k = 0; k < pel.malhas.length; k++) if (campoMalha(pel.malhas[k], C.U[i], C.V[i]) > 0) { malha[i] = 1; break; }
        }
        limparMalha(malha, idx, w, h);
        tonsMalha(malha, null);
      } else if (corpo === 'pintado') {
        // manta: a máscara da garupa no (U, V) do tronco, com a borda limpa, e as pintas na cor da pelagem por dentro
        var mt = mantaDe(semente), manta = new Uint8Array(n);
        for (i = 0; i < n; i++) if (noCorpo(i) && campoMalha(mt.malha, C.U[i], C.V[i]) > 0) manta[i] = 1;
        limparMalha(manta, idx, w, h);
        // bolso: um resto de pelagem com menos de MIN_ILHA px entre a manta e o contorno pareceria uma pinta torta — fecha
        gruposPequenos(idx, w, h, function (a) { return !manta[a] && !meia(a); }, function (a) { return !!manta[a]; }, MIN_ILHA,
          function (px, toca) { if (toca) for (var a = 0; a < px.length; a++) manta[px[a]] = 1; });
        var pm = pintasManta(mt, manta, C, idx, w, h);
        tonsMalha(manta, pm);
        if (suave) bordaSuave(tom, pm, manta, w, h, nivelPelo, tonsPele);
      } else if (corpo === 'oveiro') {
        // oveiro (frame): como a pampa, com as malhas horizontais dele (o dorso e as pernas ficam fora das máscaras)
        // (só no tronco e no pescoço: a coxa e o braço de perto passam por cima do flanco na cor da pelagem)
        var ov = oveiroDe(semente), mo = new Uint8Array(n), po = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (!pelagem(idx[i]) || meia(i) || (rot && rot[i] >= 1 && rot[i] <= 4) || C.parte[i] === PARTE.cabeca) continue;
          // (fora do tronco e do pescoço de perto — a coxa, o braço, o alto da perna, o membro de longe —: só para fechar
          // um furo de 1 px, que no meio do branco pareceria sujeira)
          // (o braço de perto — a coxa da dianteira de perto — leva a malha do flanco, como no estudo aprovado; a coxa de
          // trás não: ela passa na frente da malha na cor da pelagem)
          var bracoPerto = C.parte[i] === PARTE.coxa && C.perna[i] === 1;
          if (!noCorpo(i) || (C.parte[i] !== PARTE.tronco && C.parte[i] !== PARTE.pescoco && !bracoPerto)) { po[i] = 2; continue; }
          po[i] = 1;
          for (k = 0; k < ov.malhas.length; k++) if (campoMalha(ov.malhas[k], C.U[i], C.V[i]) > 0) { mo[i] = 1; break; }
        }
        limparMalha(mo, idx, w, h, po);
        tonsMalha(mo, null);
      } else if (corpo === 'salpico') {
        // salpico (splash): abaixo da linha da máscara no tronco, no pescoço, na coxa e no braço (os de longe também), e
        // tudo o que é de perna pelo osso, acima da zona dos calçados (que já é branca inteira: alto = SALPICO_PERNAS)
        var sp = salpicoDe(semente), ms = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (!pelagem(idx[i]) || meia(i) || C.U[i] !== C.U[i]) continue;
          var ps = C.parte[i];
          if (ps === PARTE.cabeca) continue;
          if (ps === PARTE.coxa) {
            // a coxa e o braço: do fim do osso de cima (SALPICO_TAU) para baixo, como a perna; a linha não vale neles
            var Ps = PERNAS[C.perna[i]], ts = distSeg(i % w + 0.5, ((i / w) | 0) + 0.5, J[Ps.j[0]], J[Ps.j[1]])[1];
            if (ts >= SALPICO_TAU) ms[i] = 1;
          } else if (ps === PARTE.perna || ps === PARTE.canela || campoMalha(sp.malha, C.U[i], C.V[i]) > 0) ms[i] = 1;
        }
        // (a limpeza vê o calçado como branco: senão raspa a perna entre os pixels da zona dos calçados)
        for (i = 0; i < n; i++) if (meia(i)) ms[i] = 1;
        limparMalha(ms, idx, w, h);
        for (i = 0; i < n; i++) if (meia(i)) ms[i] = 0;
        gruposPequenos(idx, w, h, function (a) { return !ms[a] && !meia(a); }, function (a) { return !!ms[a] || meia(a); }, MIN_ILHA,
          function (px, toca) { if (toca) for (var a = 0; a < px.length; a++) ms[px[a]] = 1; });
        // (o bolso fechado junto do calçado não pode virar ilha: o pedaço de branco — salpico e calçado juntos, 8
        // vizinhos — com menos de MIN_ILHA px perde o branco do salpico)
        var vsp = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (!ms[i] || vsp[i]) continue;
          var gs = [], pss = [i]; vsp[i] = 1;
          while (pss.length) {
            var js = pss.pop(), xs = js % w; gs.push(js);
            for (var dys = -1; dys <= 1; dys++) for (var dxs = -1; dxs <= 1; dxs++) {
              var qs = js + dys * w + dxs;
              if (qs >= 0 && qs < n && Math.abs((qs % w) - xs) <= 1 && !vsp[qs] && pelagem(idx[qs]) && (ms[qs] || meia(qs))) { vsp[qs] = 1; pss.push(qs); }
            }
          }
          if (gs.length < MIN_ILHA) for (k = 0; k < gs.length; k++) ms[gs[k]] = 0;
        }
        tonsMalha(ms, null, true);
      } else if (corpo === 'leopardo') {
        // leopardo: toda a pelagem branca, menos o fim das canelas (pelo rótulo da perna, de LEOPARDO.tau para baixo), e
        // as pintas da cor da pelagem presas ao (U, V) onde ele vale (tronco, pescoço, coxa e braço de perto)
        var lp = leopardoDe(semente), ml = new Uint8Array(n), zl = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (!pelagem(idx[i]) || meia(i)) continue;
          var rl = rot ? rot[i] : 0;
          if (rl >= 1 && rl <= 4) {
            var Pl = PERNAS[rl - 1], lx = i % w + 0.5, ly = ((i / w) | 0) + 0.5, sal = distSeg(lx, ly, J[Pl.j[1]], J[Pl.j[2]]), scl = distSeg(lx, ly, J[Pl.j[2]], J[Pl.j[3]]);
            if ((scl[0] <= sal[0] ? 2 + scl[1] : 1 + sal[1]) >= LEOPARDO.tau) continue;
          }
          ml[i] = 1;
          var pl = C.parte[i];
          if (C.U[i] === C.U[i] && !(rl >= 1 && rl <= 4) && (pl === PARTE.tronco || pl === PARTE.pescoco || (pl === PARTE.coxa && !PERNAS[C.perna[i]].longe))) zl[i] = 1;
        }
        limparMalha(ml, idx, w, h);
        gruposPequenos(idx, w, h, function (a) { return !ml[a] && !meia(a); }, function (a) { return !!ml[a]; }, MIN_ILHA,
          function (px, toca) { if (toca) for (var a = 0; a < px.length; a++) ml[px[a]] = 1; });
        var pl2 = pintasLeopardo(lp, ml, zl, C, idx, w, h);
        tonsMalha(ml, pl2, true);
        if (suave) bordaSuave(tom, pl2, ml, w, h, nivelPelo, tonsPele);
      } else {
        // rosilho: a zona de BASE fica como está — a cabeça (o osso head → muzzle e o que o pescoço tem da junta neck_mid
        // para a frente: a ganacha, a testa e as orelhas) e, em cada perna, de TAU_ROSILHO para baixo (todo pixel com
        // rótulo de perna, que é a parte de baixo dela, e acima do rótulo pelo osso mais perto). O resto da pelagem vai
        // para a rampa do ruão, no degrau que a pelagem tem ali. A divisa é a FRANJA EM DENTES: na garganta (ao longo do
        // osso neck_mid → head) e em cada perna (ao longo do osso de cima dela), a zona de base avança sobre o ruão em
        // dentes de 2 px de largura e 0 a FAIXA_ROSILHO px de altura, na ordem fixa de DENTES_ROSILHO pela distância ao
        // osso — só no próprio membro (a barriga não entra). Depois, os pedaços com menos de MIN_PEDACO px passam para o
        // lado vizinho: nada de xadrez, de bloco nem de pixel solto.
        var zb = new Uint8Array(n);   // zb: 0 corpo · 1 cabeça · 2 + perna
        ruao = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (!pelagem(idx[i])) continue;
          var pt = C.parte[i], rr = rot ? rot[i] : 0, pn = C.perna[i], cx = i % w + 0.5, cy = ((i / w) | 0) + 0.5;
          if (pt === PARTE.cabeca) zb[i] = 1;
          else if (pt === PARTE.pescoco) {
            var sg = ossoSeg(cx, cy, J.neck_mid, J.head);
            if ((sg.tl - GARGANTA_ROSILHO) * sg.len >= -denteRosilho(sg.lado)) zb[i] = 1;
          }
          // (todo pixel com rótulo de perna é a parte de baixo dela — a zona dos calçados —: base, sem dente)
          if (rr >= 1 && rr <= 4) zb[i] = 1 + rr;
          else if (!zb[i] && pn >= 0 && (pt === PARTE.perna || pt === PARTE.canela)) {
            var P = PERNAS[pn], sa = ossoSeg(cx, cy, J[P.j[1]], J[P.j[2]]), sc = ossoSeg(cx, cy, J[P.j[2]], J[P.j[3]]);
            if (((sc.d <= sa.d ? 2 + sc.t : 1 + sa.tl) - TAU_ROSILHO) * sa.len >= -denteRosilho(sa.lado)) zb[i] = 2 + pn;
          }
        }
        limparClasses(zb, idx, w, h, MIN_PEDACO);
        if (rot) for (i = 0; i < n; i++) if (rot[i] >= 1 && rot[i] <= 4 && pelagem(idx[i])) zb[i] = 1 + rot[i];
        for (i = 0; i < n; i++) {
          if (!pelagem(idx[i]) || zb[i]) continue;   // (os calçados ficam dentro da zona de base)
          var nv = nivelPelo(i);
          if (nv >= 0) ruao[i] = nv + 1;
        }
        // resto: um pedaço de ruão com menos de MIN_ILHA px (8 vizinhos) encostado na cor de base volta à cor de base (um
        // dente num membro fino, um pixel de tronco perdido junto da perna); o cercado só de contorno é corpo e fica
        var visto = new Uint8Array(n);
        for (i = 0; i < n; i++) {
          if (!ruao[i] || visto[i]) continue;
          var px = [], pilha = [i], toca = false; visto[i] = 1;
          while (pilha.length) {
            var a = pilha.pop(), ax = a % w; px.push(a);
            for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
              var b = a + dy * w + dx;
              if ((!dx && !dy) || b < 0 || b >= n || Math.abs((b % w) - ax) > 1) continue;
              if (ruao[b]) { if (!visto[b]) { visto[b] = 1; pilha.push(b); } } else if ((!dx || !dy) && pelagem(idx[b])) toca = true;
            }
          }
          if (toca && px.length < MIN_ILHA) for (k = 0; k < px.length; k++) ruao[px[k]] = 0;
        }
        // rosilho com pontas (castanho, baio, gateado…): da divisa do rosilho para baixo a perna inteira é ponta — sem
        // isso sobrava uma faixa na cor de base entre o ruão e as pontas, que parecia uma mancha. A perna em que o
        // calçado branco esconde as pontas continua na cor de base.
        if (ponta) for (i = 0; i < n; i++) {
          if (zb[i] < 2 || ponta[i] || ruao[i] || !pelagem(idx[i]) || (alto && alto[zb[i] - 2] != null && alto[zb[i] - 2] > pontasAlto - PONTAS_FOLGA)) continue;
          var npr = nivelPelo(i);
          if (npr >= 0) ponta[i] = npr + 1;
        }
      }
    }

    // ---- cara: estrela e listra como antes; a frente é a faixa do chanfro (pelo perfil da frente da cabeça)
    if (cara !== 'nenhuma' || caraBranca) {
      var Z = zonas(idx, w, h, ancora), zona = Z.zona, brancoCara = function (j) { tom[j] = idx[j] === 2 ? 0 : 1; };
      if (caraBranca) {
        // malacara: a zona da cara inteira; o pedaço de menos de MIN_ILHA px (8 vizinhos) que ela solta longe do resto
        // do branco — um pixel do queixo que o quadro separa da cara — volta à cor da pelagem
        var mc = new Uint8Array(n), vc = new Uint8Array(n);
        for (i = 0; i < n; i++) if (zona[i] === 1 && pelagem(idx[i])) { brancoCara(i); mc[i] = 1; }
        for (i = 0; i < n; i++) {
          if (!mc[i] || vc[i]) continue;
          var gc = [], pc = [i], so = true; vc[i] = 1;
          while (pc.length) {
            var jc = pc.pop(), xc = jc % w; gc.push(jc); if (!mc[jc]) so = false;
            for (var ey = -1; ey <= 1; ey++) for (var ex = -1; ex <= 1; ex++) {
              var qc = jc + ey * w + ex;
              if (qc >= 0 && qc < n && Math.abs((qc % w) - xc) <= 1 && !vc[qc] && tom[qc] >= 0 && pelagem(idx[qc])) { vc[qc] = 1; pc.push(qc); }
            }
          }
          if (so && gc.length < MIN_ILHA) for (k = 0; k < gc.length; k++) tom[gc[k]] = -1;
        }
        // o pixel dela que só encosta no branco na diagonal (solto) também volta
        for (var vs = 0; vs < 2; vs++) for (i = 0; i < n; i++) {
          if (!mc[i] || tom[i] < 0) continue;
          var nv = 0;
          for (k = 0; k < 4; k++) { var qv = i + (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? -w : w); if (qv >= 0 && qv < n && pelagem(idx[qv]) && tom[qv] >= 0) nv++; }
          if (!nv) tom[i] = -1;
        }
        // e o furo de 1 px na beira dela (pelagem sem branco com toda a pelagem em volta branca: entre a cara e a malha do
        // pescoço do oveiro, por exemplo) fecha
        for (i = 0; i < n; i++) {
          if (tom[i] >= 0 || !pelagem(idx[i]) || meia(i)) continue;
          var fb = 0, fc = 0;
          for (k = 0; k < 4; k++) { var qf = i + (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? -w : w); if (qf < 0 || qf >= n || !pelagem(idx[qf])) continue; if (tom[qf] >= 0) fb++; else fc++; }
          if (!fc && fb >= 2) brancoCara(i);
        }
      } else if (cara === 'frente') {
        var hd = J.head, mz = J.muzzle, dxh = mz[0] - hd[0], dyh = mz[1] - hd[1], lh = Math.sqrt(dxh * dxh + dyh * dyh) || 1;
        var nx = dyh / lh, ny = -dxh / lh, larg = emPx(FRENTE_PX, fm), faixa = new Uint8Array(n), achou = 0;
        var em = function (xx, yy) { xx = Math.floor(xx); yy = Math.floor(yy); return xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : idx[yy * w + xx]; };
        for (i = 0; i < n; i++) {
          if (zona[i] !== 1) continue;
          var fx = i % w + 0.5, fy = ((i / w) | 0) + 0.5;
          for (k = 1; k <= larg; k++) {
            var a = em(fx + nx * k, fy + ny * k);
            if (pelagem(a)) continue;
            // a borda é a da silhueta: depois do contorno, o vazio (o olho e a crina têm corpo do outro lado)
            var b1 = em(fx + nx * (k + 1), fy + ny * (k + 1)), b2 = em(fx + nx * (k + 2), fy + ny * (k + 2));
            if (a === 0 || (a === 1 && (b1 === 0 || (b1 === 1 && b2 === 0)))) { faixa[i] = 1; achou++; }
            break;
          }
        }
        if (achou >= 3) { for (i = 0; i < n; i++) if (faixa[i]) brancoCara(i); }
        else for (i = 0; i < n; i++) if (zona[i] === 1) brancoCara(i);   // perfil não achado (quadro estranho): a cara toda, como antes
      } else if (cara === 'estrela' || cara === 'listra') {
        var ce = centroCara(zona, w, h, ancora.nose);
        if (ce >= 0) {
          var sx = ce % w, sy = (ce / w) | 0;
          if (cara === 'estrela') {
            brancoCara(ce);
            var vz = [[1, 0], [0, 1], [-1, 0], [0, -1]], postos = 0;
            for (k = 0; k < vz.length && postos < emPx(2, fm); k++) {
              x = sx + vz[k][0]; y = sy + vz[k][1];
              if (x >= 0 && y >= 0 && x < w && y < h && zona[y * w + x] === 1) { brancoCara(y * w + x); postos++; }
            }
          } else {
            var ff = maisPerto(zona, w, h, ancora.nose[0], ancora.nose[1]), ffx = ff % w, ffy = (ff / w) | 0;
            for (i = 0; i < n; i++) if (zona[i] === 1 && distSegmento2(i % w, (i / w) | 0, sx, sy, ffx, ffy) <= 0.5625 * fm * fm) brancoCara(i);
          }
        }
      }
    }

    // ---- rodado (pelagens genéticas): as rodas no corpo, fora do branco das marcas e das pontas; o rosilho as cobre
    var roda = null;
    if (comRodas && !ruao && corpo !== 'leopardo' && C) {
      var zonaRoda = new Uint8Array(n);
      // (fora também da parte de baixo das pernas — o rótulo de perna, a zona dos calçados e das pontas)
      for (i = 0; i < n; i++) if (noCorpo(i) && tom[i] < 0 && !(ponta && ponta[i]) && !(rot && rot[i] >= 1 && rot[i] <= 4) && nivelPelo(i) >= 0) zonaRoda[i] = 1;
      roda = rodasQuadro(rodasDe(semente), zonaRoda, C, w, h, nivelPelo);
    }

    // ---- saída: os tons do branco, as pontas, o ruão, as rodas e o papel 6 (cascos e focinho)
    var hd2 = J.head, mz2 = J.muzzle, rc = 0.45 * troncoDe(J).L;
    for (i = 0; i < n; i++) {
      if (tom[i] >= 0) { out[i] = PELAGEM_COD.branco + tom[i]; continue; }
      if (ponta && ponta[i]) { out[i] = PELAGEM_COD.pontas + ponta[i] - 1; continue; }
      if (ruao && ruao[i]) { out[i] = PELAGEM_COD.ruao + ruao[i] - 1; continue; }
      if (roda && roda[i]) { out[i] = PELAGEM_COD.rodado + roda[i] - 1; continue; }
      if (idx[i] !== 6) continue;
      var rr = rot ? rot[i] : 0;
      if (rr >= 5 && rr <= 8) out[i] = alto && alto[rr - 5] != null ? (PERNAS[rr - 5].longe ? PELAGEM_COD.cascoClaroLonge : PELAGEM_COD.cascoClaro) : PELAGEM_COD.cascoEscuro;
      else if (rr === 9) out[i] = caraBranca ? PELAGEM_COD.focinhoRosa : PELAGEM_COD.focinho;
      else {
        // pixel de detalhe sem rótulo (o idle mexe a cabeça 1 ou 2 px): perto da cabeça é focinho; senão, casco escuro
        var qx = i % w + 0.5, qy = ((i / w) | 0) + 0.5;
        var dm = Math.sqrt((qx - mz2[0]) * (qx - mz2[0]) + (qy - mz2[1]) * (qy - mz2[1])), dh = Math.sqrt((qx - hd2[0]) * (qx - hd2[0]) + (qy - hd2[1]) * (qy - hd2[1]));
        out[i] = Math.min(dm, dh) < rc ? (caraBranca ? PELAGEM_COD.focinhoRosa : PELAGEM_COD.focinho) : PELAGEM_COD.cascoEscuro;
      }
    }
    return out;
  }

  // =====================================================================================================================
  // MARCAS NAS VISTAS DE FRENTE E DE COSTAS (cena do desafio; 2026-12-09) — camadaVista
  // As vistas (Meshy, 64 × 64) não têm esqueleto nem rótulo de perna: a camada é uma máscara simples por região, feita à
  // mão, por molde e por vista. Só os 3 moldes ligados (os -lisa) têm tabela; molde sem tabela fica sem marcas na vista.
  // Tudo em px da VISTA (64 × 64); quem chama diz onde a vista entra no quadro do molde (dados.dx, dados.dy).
  //   joquei: caixas [x0, y0, x1, y1] (inclusive) com pixels do JÓQUEI que o Meshy entregou com papel de cavalo — pele:
  //           pelagem que é rosto e nuca; seda: pelagem que é o tronco (o esguio); sedaCrina: crina que são as pernas (o
  //           esguio). O arte-desafio-moldes.mjs lê esta tabela e grava o papel certo nos PNGs (8, 7 e 7): o jogo já
  //           recebe o jóquei com a seda e a pele dele, e nenhuma marca cai em cima;
  //   cabeca: polígono · focinho: [cx, cy, r] · chanfro: [[x, y], [x, y]] (da testa ao focinho) · estrela: [x, y]
  //           (de costas a cara não aparece: sem chanfro, a marca da cara não desenha nada);
  //   pernas: { r: caixa, tras, longe, baixo: y do calçado baixo, alto: y do calçado alto (o joelho / jarrete) };
  //   pampa:  faixas [xa, ya, xb, yb, meia-largura] que descem do dorso (começam acima dele: a malha CRUZA o dorso);
  //   manta:  elipse [cx, cy, rx, ry] na garupa · oveiro: elipses no flanco (não cruzam o dorso) · salpico: y da divisa;
  //   olho:   pares x, y (1 × 2 px, só de frente) — o arte-desafio-ancoras.mjs os põe na âncora e o
  //           arte-desafio-moldes.mjs os desenha no PNG (contorno).
  // Mudou a tabela do jóquei ou o olho: node prototype/tools/arte-desafio-ancoras.mjs && node prototype/tools/arte-desafio-moldes.mjs
  // Saída: os MESMOS códigos da camadaPelagem (PELAGEM_COD), para o sprites.js pintar com as mesmas cores.
  var VISTAS = {
    'padrao-lisa': {
      frente: {
        joquei: { pele: [[27, 4, 36, 14]] },
        cabeca: [[11, 11], [20, 12], [21, 23], [17, 26], [15, 28], [14, 33], [7, 31], [7, 23], [10, 18]],
        focinho: [10.5, 28.5, 2.3], chanfro: [[15, 19], [10, 27]], estrela: [15, 20],
        pernas: [{ r: [19, 41, 24, 60], tras: false, longe: false, baixo: 51, alto: 46 },
          { r: [25, 41, 29, 60], tras: false, longe: false, baixo: 52, alto: 46 },
          { r: [37, 41, 41, 56], tras: true, longe: true, baixo: 48, alto: 44 },
          { r: [42, 41, 47, 56], tras: true, longe: true, baixo: 49, alto: 44 }],
        pampa: [[24, 19, 22, 40, 3.6], [44, 16, 42, 37, 3.6]], manta: [45, 25, 7, 6], oveiro: [[41, 31, 5, 3.5], [22, 29, 3, 3.5]], salpico: 35,
        olho: [17, 21, 17, 22]
      },
      costas: {
        joquei: { pele: [[28, 4, 36, 13]] },
        cabeca: [[43, 4], [52, 4], [55, 15], [55, 21], [47, 22], [43, 16]],
        pernas: [{ r: [17, 44, 21, 59], tras: true, longe: false, baixo: 52, alto: 47 },
          { r: [22, 44, 27, 61], tras: true, longe: false, baixo: 53, alto: 48 },
          { r: [36, 40, 39, 56], tras: false, longe: true, baixo: 50, alto: 45 },
          { r: [40, 40, 46, 57], tras: false, longe: true, baixo: 51, alto: 45 }],
        pampa: [[26, 18.5, 24, 38.5, 4.2], [45, 18, 43, 37, 2.4]], manta: [26, 28, 9, 6], oveiro: [[28, 34, 6, 3.5], [44, 27, 2.5, 4]], salpico: 38
      }
    },
    'esguio-lisa': {
      frente: {
        joquei: { pele: [[28, 9, 34, 12]], seda: [[27, 4, 38, 20]], sedaCrina: [[29, 21, 42, 32]] },
        cabeca: [[13, 12], [21, 12], [22, 20], [20, 25], [18, 28], [17, 31], [11, 30], [11, 23], [13, 17]],
        focinho: [13.5, 27, 2.2], chanfro: [[17, 18], [13, 26]], estrela: [17, 19],
        pernas: [{ r: [21, 40, 25, 60], tras: false, longe: false, baixo: 49, alto: 44 },
          { r: [26, 40, 31, 60], tras: false, longe: false, baixo: 49, alto: 44 },
          { r: [39, 39, 47, 58], tras: true, longe: true, baixo: 46, alto: 42 }],
        pampa: [[26, 20, 24, 39, 3], [43, 15, 41, 34, 3]], manta: [44, 24, 6, 5], oveiro: [[40, 30, 4, 3], [24, 30, 2.5, 3]], salpico: 34,
        olho: [19, 20, 19, 21]
      },
      costas: {
        joquei: { seda: [[25, 4, 35, 22]], sedaCrina: [[30, 25, 38, 32]] },
        cabeca: [[42, 4], [49, 4], [52, 13], [53, 20], [46, 22], [41, 15]],
        pernas: [{ r: [17, 46, 25, 60], tras: true, longe: false, baixo: 51, alto: 47 },
          { r: [32, 39, 36, 57], tras: true, longe: false, baixo: 47, alto: 43 },
          { r: [38, 38, 43, 57], tras: false, longe: true, baixo: 47, alto: 43 }],
        pampa: [[25, 20, 23, 39, 4.2], [41, 17, 39, 36, 2]], manta: [25, 29, 9, 5.5], oveiro: [[26, 35, 6, 3.5], [40, 26, 2, 4]], salpico: 38,
      }
    },
    'robusto-lisa': {
      frente: {
        joquei: { pele: [[23, 4, 34, 13]] },
        cabeca: [[10, 9], [18, 10], [19, 18], [21, 25], [18, 28], [15, 29], [14, 33], [6, 31], [6, 23], [9, 17]],
        focinho: [9.5, 28, 2.4], chanfro: [[14, 18], [9, 26]], estrela: [14, 19],
        pernas: [{ r: [20, 42, 30, 60], tras: false, longe: false, baixo: 50, alto: 45 },
          { r: [38, 42, 48, 58], tras: true, longe: true, baixo: 45, alto: 42 }],
        pampa: [[25, 20, 23, 41, 3.6], [45, 16, 43, 37, 3.6]], manta: [46, 24, 7, 5], oveiro: [[43, 31, 5, 3.5], [23, 31, 3, 3.5]], salpico: 36,
        olho: [16, 21, 16, 22]
      },
      costas: {
        joquei: { pele: [[28, 4, 36, 12]] },
        cabeca: [[45, 3], [53, 4], [57, 14], [57, 21], [49, 22], [44, 15]],
        pernas: [{ r: [18, 46, 26, 61], tras: true, longe: false, baixo: 52, alto: 48 },
          { r: [34, 42, 44, 58], tras: false, longe: true, baixo: 47, alto: 43 }],
        pampa: [[26, 19, 24, 40, 4.8], [43, 17, 41, 36, 2]], manta: [25, 29, 10, 6], oveiro: [[28, 36, 7, 4], [42, 26, 2, 4]], salpico: 39
      }
    }
  };
  var VISTA_LADO = 64;       // o lado das vistas (arte-desafio-moldes.mjs)
  var VISTA_TOM_LONGE = 1;   // a perna de lá nas vistas: 1 tom abaixo (no perfil são 2; aqui as pernas ficam a 1 px uma da outra)
  var VISTA_RODAS = { passo: 6, tremor: 1 };      // as rodas do tordilho rodado: mais juntas que as pintas pedem (7 lia-se pouco no celular)
  var VISTA_PINTAS = { passo: 5, tremor: 1.2 };   // a grade das pintas do leopardo e da manta (versão A da prévia)
  var vistaRegioes = {};
  // a tabela de uma vista posta no quadro do molde (somado o deslocamento); null sem tabela
  function regiaoVista(molde, vista, dx, dy) {
    var T = VISTAS[molde] && VISTAS[molde][vista];
    if (!T) return null;
    var k = molde + '|' + vista + '|' + dx + '|' + dy, R = vistaRegioes[k];
    if (R) return R;
    var pt = function (p) { return [p[0] + dx, p[1] + dy]; }, el = function (e) { return [e[0] + dx, e[1] + dy, e[2], e[3]]; };
    R = { cabeca: T.cabeca.map(pt), focinho: T.focinho ? [T.focinho[0] + dx, T.focinho[1] + dy, T.focinho[2]] : null,
      chanfro: T.chanfro ? T.chanfro.map(pt) : null, estrela: T.estrela ? pt(T.estrela) : null,
      pernas: T.pernas.map(function (p) { return { r: [p.r[0] + dx, p.r[1] + dy, p.r[2] + dx, p.r[3] + dy], tras: p.tras, longe: p.longe, baixo: p.baixo + dy, alto: p.alto + dy }; }),
      pampa: T.pampa.map(function (f) { return [f[0] + dx, f[1] + dy, f[2] + dx, f[3] + dy, f[4]]; }), manta: el(T.manta), oveiro: T.oveiro.map(el), salpico: T.salpico + dy };
    vistaRegioes[k] = R;
    return R;
  }
  function naCaixa(c, x, y) { return x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3]; }
  function noPoligono(P, x, y) {
    var d = false, px = x + 0.5, py = y + 0.5;
    for (var a = 0, b = P.length - 1; a < P.length; b = a++) {
      var xa = P[a][0] + 0.5, ya = P[a][1] + 0.5, xb = P[b][0] + 0.5, yb = P[b][1] + 0.5;
      if ((ya > py) !== (yb > py) && px < (xb - xa) * (py - ya) / (yb - ya) + xa) d = !d;
    }
    return d;
  }
  // as partes de uma vista, por lugar (o papel do pixel não entra): 1 tronco (com o pescoço) · 2 cabeça · 10 + k = a
  // perna k da tabela. A caixa das orelhas da âncora (com 1 px de folga à esquerda: o gesto da orelha anda 1 px) é cabeça.
  // Só depende do molde, da vista e da âncora: o mapa fica guardado com a região e é preenchido aos poucos, só nos
  // lugares que algum quadro pede (0 = ainda não calculado) — parteVista.
  function partesVista(w, h, R, ancora) {
    var o = ancora && ancora.orelhas, ko = (o ? o.join(',') : '') + '|' + w + '|' + h;
    if (!R.partes || R.partesDe !== ko) { R.partes = new Uint8Array(w * h); R.partesDe = ko; R.orelhas = o || null; }
    return R.partes;
  }
  function parteVista(R, PX, i, x, y) {
    var v = PX[i];
    if (v) return v;
    var o = R.orelhas;
    v = 1;
    if (noPoligono(R.cabeca, x, y) || (o && x >= o[0] - 1 && x < o[2] && y >= o[1] && y < o[3])) v = 2;
    for (var k = 0; v === 1 && k < R.pernas.length; k++) if (naCaixa(R.pernas[k].r, x, y)) v = 10 + k;
    return (PX[i] = v);
  }
  // elipse de borda recortada (2 ondas lentas presas à semente): desenho, não ruído
  function naElipse(e, x, y, f1, f2, esc) {
    var dx = (x + 0.5 - e[0]) / (e[2] * esc), dy = (y + 0.5 - e[1]) / (e[3] * esc), r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
    return r <= 1 + 0.16 * Math.sin(2 * a + f1) + 0.10 * Math.sin(3 * a + f2);
  }
  // faixa do pampa: a até meia-largura do eixo (xa, ya)–(xb, yb), com a borda em onda lenta ao longo do eixo
  function naFaixa(f, x, y, f1, esc) {
    var ax = f[0] + 0.5, ay = f[1] + 0.5, bx = f[2] + 0.5, by = f[3] + 0.5, px = x + 0.5, py = y + 0.5;
    var ux = bx - ax, uy = by - ay, L2 = ux * ux + uy * uy, t = L2 ? ((px - ax) * ux + (py - ay) * uy) / L2 : 0;
    if (t < 0) return false;                       // acima do começo não há faixa (o começo fica acima do dorso)
    var tt = t > 1 ? 1 : t, qx = ax + ux * tt - px, qy = ay + uy * tt - py, d = Math.sqrt(qx * qx + qy * qy), s = Math.sqrt(L2) * t;
    var lado = (px - ax) * uy - (py - ay) * ux > 0 ? 1 : -1;
    return d <= f[4] * esc + 0.9 * Math.sin(s * 0.55 + f1 + lado * 1.3) + 0.45 * Math.sin(s * 1.3 + f1 * 2);
  }
  /**
   * A camada das marcas numa vista de frente ou de costas (cena do desafio).
   * dados = { vista: 'frente' | 'costas', molde, dx, dy (onde a vista de 64 entra no quadro), ref (o mapa parado da vista:
   * as pintas e as rodas são escolhidas nele e só recortadas no quadro do idle, para não piscarem com a respiração) }.
   * opc = { sb (o mapa sombreado, para o tom do branco), pelagem (a receita genética: pontas e rodas) }.
   * Regras: leopardo = corpo, cabeça e pernas brancos com pintas inteiras (FORMAS_PINTA) no tronco e no alto das pernas;
   * manta = elipse na garupa com pintas; pampa = faixas que cruzam o dorso; oveiro = malhas no flanco e cara branca;
   * salpico = barriga e pernas brancas e cara branca; rosilho = tronco e alto das pernas na rampa do ruão, cabeça e
   * canelas na cor de base (como no perfil); pontas (a receita) nas canelas; rodas do tordilho rodado (FORMAS_RODA) no
   * tronco, 1 degrau acima da pelagem; calçados por perna (1 e 3 só as de trás); a perna de longe 1 tom abaixo;
   * o tom do branco segue a sombra do molde, sem o pontilhado (moda 3 × 3). Mesmos códigos da camadaPelagem.
   */
  // A parte fixa de um cavalo numa vista (não muda com o estado do idle): o branco pela geometria em cada lugar (geo: 0 =
  // ainda não calculado, 1 = pelagem, 2 = branco; preenchido só onde algum quadro tem pelagem — brancoVista), e as pintas e
  // as rodas escolhidas no mapa parado. Guardada por molde, vista, marcas, semente e rodas (os
  // últimos VISTA_FIXOS_MAX): a cena aquece até 64 estados do idle por cavalo, e refazer isto a cada estado custava
  // ~0,6 ms por estado (a troca "Desafiar → cena" passava do teto da fluidez). vistaContas: quantas vezes cada parte rodou.
  var vistaFixos = new Map(), VISTA_FIXOS_MAX = 16, vistaContas = { fixos: 0, camadas: 0 }; var vistaRasc = null;
  // limpeza do branco: o pixel branco sem vizinho branco e o furo de 1 px (pelagem cercada de branco)
  function limpaVista(m, I, w, n, x0, y0, x1, y1) {
    for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) {
      var j = y * w + x, v = I[j];
      if (v !== 2 && v !== 3) continue;
      var nb = 0, nc = 0, t;
      t = j - 1; if (t >= 0 && (I[t] === 2 || I[t] === 3)) { if (m[t]) nb++; else nc++; }
      t = j + 1; if (t < n && (I[t] === 2 || I[t] === 3)) { if (m[t]) nb++; else nc++; }
      t = j - w; if (t >= 0 && (I[t] === 2 || I[t] === 3)) { if (m[t]) nb++; else nc++; }
      t = j + w; if (t < n && (I[t] === 2 || I[t] === 3)) { if (m[t]) nb++; else nc++; }
      if (m[j] && !nb && nc) m[j] = 0; else if (!m[j] && !nc && nb >= 2) m[j] = 1;
    }
  }
  function fixosVista(w, h, ancora, R, PX, cara, patas, corpo, semente, comRodas, dados, ref, x0, y0, x1, y1) {
    var ch = dados.molde + '|' + dados.vista + '|' + (dados.dx | 0) + '|' + (dados.dy | 0) + '|' + w + '|' + h + '|' + cara + '|' + patas + '|' + corpo + '|' + semente + '|' + (comRodas ? 1 : 0);
    var F = vistaFixos.get(ch);
    if (F && F.ref === ref && F.partes === PX) return F;
    vistaContas.fixos++;
    var n = w * h, i, x, y;
    var caraBranca = cara === 'malacara' || corpo === 'oveiro' || corpo === 'salpico';
    var rng = S.mulberry32(S.hash2(semente, dados.vista === 'frente' ? 0x56465245 : 0x56434F53));
    var f1 = rng() * 6.283, f2 = rng() * 6.283, esc = 0.9 + rng() * 0.25, dxs = Math.round((rng() - 0.5) * 3), dys = Math.round((rng() - 0.5) * 2);
    var g1 = rng() * 6.283, g2 = rng() * 6.283;
    void dys;
    var niv = patas === 1 || patas === 2 ? 'baixo' : patas >= 3 ? 'alto' : null, soTras = patas === 1 || patas === 3;
    // ---- o branco (0/1) pela geometria: vale para qualquer mapa (o parado e o do idle)
    function brancoEm(parte, x, y) {
      var perna = parte >= 10 ? R.pernas[parte - 10] : null;
      if (perna) {
        if (corpo === 'salpico' || corpo === 'leopardo') return 1;
        if (niv && (!soTras || perna.tras) && y >= perna[niv]) return 1;
        return 0;
      }
      if (parte === 2) {
        if (corpo === 'leopardo') return 1;
        if (!R.chanfro) return 0;   // de costas a cara não aparece
        if (caraBranca) return 1;
        var c = R.chanfro, d2 = distSegmento2(x + 0.5, y + 0.5, c[0][0] + 0.5, c[0][1] + 0.5, c[1][0] + 0.5, c[1][1] + 0.5);
        if (cara === 'frente') return d2 <= 2.9 ? 1 : 0;
        if (cara === 'listra') return d2 <= 0.7 ? 1 : 0;
        if (cara === 'estrela') { var ex = x - R.estrela[0], ey = y - R.estrela[1]; return (ex === 0 && (ey === 0 || ey === 1)) || (ex === 1 && ey === 0) ? 1 : 0; }   // 3 px em L, nunca a cruz
        return 0;
      }
      // tronco e pescoço
      if (corpo === 'leopardo') return 1;
      if (corpo === 'malhado') { for (var a = 0; a < R.pampa.length; a++) if (naFaixa(R.pampa[a], x - dxs, y, f1 + a * 2.1, esc)) return 1; return 0; }
      if (corpo === 'pintado') return naElipse(R.manta, x, y, f1, f2, 0.95 + (esc - 0.9) * 0.4) ? 1 : 0;
      if (corpo === 'oveiro') { for (var b = 0; b < R.oveiro.length; b++) if (naElipse(R.oveiro[b], x - dxs, y, g1 + b * 2, g2 + b, esc)) return 1; return 0; }
      if (corpo === 'salpico') return y >= R.salpico + Math.round(1.2 * Math.sin(x * 0.9 + g1)) ? 1 : 0;
      return 0;
    }
    var geo = new Uint8Array(n);
    var temBranco = corpo !== 'liso' && corpo !== 'ruao' || !!niv || (cara !== 'nenhuma' && !!R.chanfro);
    function brancoVista(i, x, y) { var g = geo[i]; if (!g) g = geo[i] = temBranco && brancoEm(parteVista(R, PX, i, x, y), x, y) ? 2 : 1; return g === 2; }
    // ---- pintas (leopardo e manta) e rodas (rodado): escolhidas no mapa parado, inteiras, a 1 px da borda e das outras
    function carimbos(zona, lista, passo, tremor) {
      var m = new Uint8Array(n), bb = ancora && ancora.bbox ? ancora.bbox : { x: 0, y: 0, w: w, h: h }, r2 = S.mulberry32(S.hash2(semente, 0x50494E54)), lin = 0, tem = false;
      for (var gy = bb.y + 2; gy < bb.y + bb.h; gy += passo, lin++) for (var gx = bb.x + 2 + (lin % 2 ? passo / 2 : 0); gx < bb.x + bb.w; gx += passo) {
        var cx = Math.round(gx + (r2() - 0.5) * 2 * tremor), cy = Math.round(gy + (r2() - 0.5) * 2 * tremor), Fm = lista[Math.floor(r2() * lista.length)], ok = true;
        for (var a = 0; a < Fm.length && ok; a++) {
          var px = cx + Fm[a][0], py = cy + Fm[a][1];
          if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1) { ok = false; break; }
          for (var oy = -1; oy <= 1 && ok; oy++) for (var ox = -1; ox <= 1; ox++) {
            var t = (py + oy) * w + px + ox;
            if (m[t] || (!(ox && oy) && !zona[t])) { ok = false; break; }   // encosta em outra pinta, ou sai da zona (em cruz)
          }
        }
        if (ok) { tem = true; for (a = 0; a < Fm.length; a++) m[(cy + Fm[a][1]) * w + cx + Fm[a][0]] = 1; }
      }
      return tem ? m : null;
    }
    var pinta = null, roda = null, zona, comPintas = corpo === 'leopardo' || corpo === 'pintado', comRoda = comRodas && corpo !== 'ruao' && corpo !== 'leopardo';
    if (comPintas || comRoda) {
      // o branco do mapa parado, já limpo (como o de um quadro): as zonas das pintas e das rodas saem dele
      var br0 = new Uint8Array(n);
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { i = y * w + x; if (pelagem(ref[i]) && brancoVista(i, x, y)) br0[i] = 1; }
      limpaVista(br0, ref, w, n, x0, y0, x1, y1);
      if (comPintas) {
        zona = new Uint8Array(n);
        for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { i = y * w + x; if (br0[i] && pelagem(ref[i]) && (PX[i] === 1 || (corpo === 'leopardo' && PX[i] >= 10 && y < R.pernas[PX[i] - 10].alto))) zona[i] = 1; }
        pinta = carimbos(zona, FORMAS_PINTA, VISTA_PINTAS.passo, VISTA_PINTAS.tremor);
      }
      if (comRoda) {
        zona = new Uint8Array(n);
        for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { i = y * w + x; if (pelagem(ref[i]) && !br0[i] && parteVista(R, PX, i, x, y) === 1) zona[i] = 1; }
        roda = carimbos(zona, FORMAS_RODA, VISTA_RODAS.passo, VISTA_RODAS.tremor);
      }
    }
    F = { ref: ref, partes: PX, branco: brancoVista, temBranco: temBranco, pinta: pinta, roda: roda, niv: niv, soTras: soTras, caraBranca: caraBranca };
    while (vistaFixos.size >= VISTA_FIXOS_MAX) vistaFixos.delete(vistaFixos.keys().next().value);
    vistaFixos.set(ch, F);
    return F;
  }
  function camadaVista(idx, w, h, ancora, marcas, semente, dados, opc) {
    var n = w * h, out = new Uint8Array(n);
    var R = dados ? regiaoVista(dados.molde, dados.vista, dados.dx | 0, dados.dy | 0) : null;
    if (!marcas || !R) return out;
    opc = opc || {};
    vistaContas.camadas++;
    var MG = G.MARCAS, i, k, x, y;
    var cara = emLista(MG.cara, marcas.cara) ? marcas.cara : 'nenhuma';
    var patas = emLista(MG.patas, marcas.patas) ? marcas.patas : 0;
    var corpo = emLista(MG.corpo, marcas.corpo) ? marcas.corpo : 'liso';
    var sb = opc.sb || idx, ref = dados.ref && dados.ref.length === n ? dados.ref : idx;
    var pel = opc.pelagem && typeof opc.pelagem === 'object' ? opc.pelagem : null;
    var pontasAlto = pel && pel.pontas && typeof pel.pontas.alto === 'number' ? pel.pontas.alto : null, comRodas = !!(pel && pel.rodado);
    semente = semente >>> 0;
    // a caixa da vista no quadro (64 × 64 a partir de dx, dy): fora dela não há cavalo
    var x0 = Math.max(0, dados.dx | 0), y0 = Math.max(0, dados.dy | 0), x1 = Math.min(w, (dados.dx | 0) + VISTA_LADO), y1 = Math.min(h, (dados.dy | 0) + VISTA_LADO);
    var PX = partesVista(w, h, R, ancora);
    var F = fixosVista(w, h, ancora, R, PX, cara, patas, corpo, semente, comRodas, dados, ref, x0, y0, x1, y1);
    var branco = F.branco, pinta = F.pinta, roda = F.roda, niv = F.niv, soTras = F.soTras, caraBranca = F.caraBranca, v;
    // ---- o branco deste quadro: o da geometria nos pixels de pelagem, e a limpeza
    // (br, tom, de, fila e marca são rascunhos do módulo, zerados a cada chamada: nada disso sai daqui)
    var br = null;
    if (F.temBranco) {
      if (!vistaRasc || vistaRasc.n !== n) vistaRasc = { n: n, br: new Uint8Array(n), tom: new Uint8Array(n), de: new Uint8Array(n), marca: new Uint8Array(n), fila: new Int32Array(n), prox: new Int32Array(n), muda: new Int32Array(n) };
      br = vistaRasc.br; br.fill(0);
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { i = y * w + x; v = idx[i]; if ((v === 2 || v === 3) && branco(i, x, y)) br[i] = 1; }
      limpaVista(br, idx, w, n, x0, y0, x1, y1);
    }
    // ---- o tom do branco: a sombra do molde sem o pontilhado do 3D — a moda dos tons em 3 × 3, só entre pixels brancos
    // da mesma perna, ou do corpo (tronco e cabeça juntos); empate: fica o tom do pixel. Até 4 passadas: cada uma tira o
    // que a anterior deixou solto. (tom e de guardam tom + 1; 0 = sem branco.) Da 2ª passada em diante só se revê quem
    // tem um vizinho que mudou na anterior: para os outros a conta daria o mesmo.
    var tom = null;
    if (br) {
      tom = vistaRasc.tom; tom.fill(0);
      var de = vistaRasc.de, marca = vistaRasc.marca, fila = vistaRasc.fila, prox = vistaRasc.prox, muda = vistaRasc.muda, nf = 0, nm, np, troca;
      var c0, c1, c2, q, cl, t, o, ox, oy, f, melhor, cm, xa, xb, ya, yb, yy;
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { i = y * w + x; if (br[i]) { v = sb[i]; tom[i] = v === 3 ? 2 : v === 17 ? 3 : 1; fila[nf++] = i; } }
      de.set(tom); marca.fill(0);
      for (var passada = 1; nf && passada <= 4; passada++) {
        nm = 0;
        for (f = 0; f < nf; f++) {
          i = fila[f]; o = de[i]; x = i % w; y = (i - x) / w;
          cl = PX[i] >= 10 ? PX[i] : 1; c0 = c1 = c2 = 0;
          xa = x > 0 ? -1 : 0; xb = x < w - 1 ? 1 : 0; ya = y > 0 ? -1 : 0; yb = y < h - 1 ? 1 : 0;
          for (oy = ya; oy <= yb; oy++) for (ox = xa; ox <= xb; ox++) {
            q = i + oy * w + ox; t = de[q];
            if (t && (PX[q] >= 10 ? PX[q] : 1) === cl) { if (t === 1) c0++; else if (t === 2) c1++; else c2++; }
          }
          melhor = o; cm = o === 1 ? c0 : o === 2 ? c1 : c2;
          if (c0 > cm) { melhor = 1; cm = c0; }
          if (c1 > cm) { melhor = 2; cm = c1; }
          if (c2 > cm) { melhor = 3; cm = c2; }
          if (melhor !== o) { tom[i] = melhor; muda[nm++] = i; }
        }
        // a fila da próxima passada: os brancos em volta de quem mudou
        np = 0;
        for (f = 0; f < nm; f++) {
          i = muda[f]; x = i % w; y = (i - x) / w;
          for (oy = -1; oy <= 1; oy++) { yy = y + oy; if (yy < 0 || yy >= h) continue; for (ox = -1; ox <= 1; ox++) { if (x + ox < 0 || x + ox >= w) continue; q = i + oy * w + ox; if (br[q] && marca[q] !== passada) { marca[q] = passada; prox[np++] = q; } } }
        }
        for (f = 0; f < nm; f++) de[muda[f]] = tom[muda[f]];
        troca = fila; fila = prox; prox = troca; nf = np;
      }
    }
    // ---- saída
    var fo = R.focinho, ruao = corpo === 'ruao', nv, perna, pt;
    for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) {
      i = y * w + x; v = idx[i];
      if (v !== 2 && v !== 3) continue;
      pt = PX[i] || parteVista(R, PX, i, x, y); perna = pt >= 10 ? R.pernas[pt - 10] : null;
      if (br && br[i]) {
        if (pinta && pinta[i]) continue;   // a pinta fica na cor da pelagem
        if (pt === 2 && fo && (corpo === 'leopardo' || caraBranca) && (x + 0.5 - fo[0]) * (x + 0.5 - fo[0]) + (y + 0.5 - fo[1]) * (y + 0.5 - fo[1]) <= fo[2] * fo[2]) {
          out[i] = caraBranca ? PELAGEM_COD.focinhoRosa : PELAGEM_COD.focinho; continue;
        }
        k = tom[i] - 1 + (perna && perna.longe ? VISTA_TOM_LONGE : 0);
        // a borda de baixo da malha (o vizinho de baixo é pelagem sem branco) desce 1 tom
        if (!perna && i + w < n && (idx[i + w] === 2 || idx[i + w] === 3) && !br[i + w]) k++;
        out[i] = PELAGEM_COD.branco + Math.min(3, k);
        continue;
      }
      v = sb[i]; nv = v === 16 ? 0 : v === 2 ? 1 : v === 3 ? 2 : v === 17 ? 3 : -1;
      if (nv < 0) continue;
      if (pontasAlto !== null && perna && y >= (pontasAlto >= 0.2 ? perna.alto : perna.baixo) && !(niv === 'alto' && (!soTras || perna.tras))) { out[i] = PELAGEM_COD.pontas + nv; continue; }
      if (ruao && (pt === 1 || (perna && y < perna.alto))) { out[i] = PELAGEM_COD.ruao + nv; continue; }
      if (roda && roda[i]) out[i] = PELAGEM_COD.rodado + nv;
    }
    return out;
  }

  var Marcas = {
    LIMITES: LIMITES,
    N_FAISCAS: N_FAISCAS,
    BRILHO: BRILHO,
    zonas: zonas,
    camadaMarcas: camadaMarcas,
    camadaJoquei: camadaJoquei,
    faiscas: faiscas,
    // pelagem híbrida (lote 96): mapa do corpo por quadro, malhas desenhadas, calçados por junta, branco em 4 tons
    PERNAS: PERNAS, JUNTAS: JUNTAS, PARTE: PARTE, RAIO: RAIO, BRANCOS: BRANCOS, TOM_LONGE: TOM_LONGE, CALCADOS: CALCADOS, PELAGEM_COD: PELAGEM_COD,
    MALHA: MALHA, VARIANTES: VARIANTES, MIN_ILHA: MIN_ILHA, V_BARRIGA: V_BARRIGA,
    troncoDe: troncoDe, mapaCorpo: mapaCorpo, mascaraCorpo: mascaraCorpo, mascaraMalha: mascaraMalha, amostraMalha: amostraMalha, pampaDe: pampaDe,
    campoMalha: campoMalha, limparMalha: limparMalha, juntasDe: juntasDe, rotulosDe: rotulosDe, camadaPelagem: camadaPelagem,
    // manta (o "pintado") e rosilho (o "ruão")
    MANTAS: MANTAS, FORMAS_PINTA: FORMAS_PINTA, mantaDe: mantaDe, coordMalha: coordMalha, RUAO: RUAO, TAU_ROSILHO: TAU_ROSILHO, GARGANTA_ROSILHO: GARGANTA_ROSILHO, FAIXA_ROSILHO: FAIXA_ROSILHO, rampaRuao: rampaRuao,
    // pelagens genéticas (onda 1): a franja do rosilho, as pontas e as rodas do tordilho rodado
    DENTES_ROSILHO: DENTES_ROSILHO, PONTAS_FOLGA: PONTAS_FOLGA, FORMAS_RODA: FORMAS_RODA, RODADO: RODADO, rodasDe: rodasDe,
    // pelagens, onda 2: leopardo, oveiro (frame), salpico (splash) e a malacara
    OVEIROS: OVEIROS, SALPICOS: SALPICOS, LEOPARDO: LEOPARDO, FOCINHO_ROSA: FOCINHO_ROSA, oveiroDe: oveiroDe, salpicoDe: salpicoDe, leopardoDe: leopardoDe,
    // pintas irregulares e borda suave (2026-12-07)
    BORDA_SUAVE: BORDA_SUAVE, carimboDe: carimboDe,
    // marcas nas vistas de frente e de costas (cena do desafio; 2026-12-09)
    VISTAS: VISTAS, VISTA_TOM_LONGE: VISTA_TOM_LONGE, VISTA_PINTAS: VISTA_PINTAS, VISTA_RODAS: VISTA_RODAS, camadaVista: camadaVista, vistaContas: vistaContas
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Marcas;
  else root.Marcas = Marcas;
})(typeof self !== 'undefined' ? self : this);
