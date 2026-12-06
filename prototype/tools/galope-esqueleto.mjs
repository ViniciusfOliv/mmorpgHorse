// prototype/tools/galope-esqueleto.mjs — o movimento do galope de corrida para o animate-with-skeleton-v3 do PixelLab
// (lote cavalos96, spec docs/superpowers/specs/2026-12-04-cavalos-96-design.md). Módulo puro, sem rede.
//
// Entrada: o esqueleto que o /estimate-custom-skeleton pôs na pose de corrida de um molde (rig com 34 juntas: hips,
// chest, pescoço, cabeça, cauda, 4 pernas de 4 juntas e o jóquei; x/y em frações 0–1 da imagem). Saída: um esqueleto
// por quadro, no mesmo formato, para o campo `keypoints`.
//
// Galope transverso de quatro tempos (Muybridge): traseira de longe (fase 0), traseira de perto (0,10), dianteira de
// longe (0,38), dianteira de perto (0,49); cada pata apoia ~1/4 do ciclo e o resto é balanço. Com 12 quadros: 0–3 as
// traseiras, 4 a traseira de perto no fim do empurrão, 5–8 as dianteiras, 9–11 a suspensão, com as quatro patas
// RECOLHIDAS sob a barriga (nunca esticadas: não existe "galope voador"). O corpo sobe na suspensão e desce no apoio; o
// nariz sobe no empurrão das traseiras e desce no apoio das dianteiras; o pescoço e a cabeça acompanham a passada.
//
// Receita 4 (2026-12-06, revisão de biomecânica; refeito primeiro no porte padrão):
//   dianteira  no apoio o carpo fica TRAVADO (ombro → casco por cinemática inversa de 2 ossos: braço e
//              antebraço+canela em linha); antes a canela vinha num ângulo fixo e o carpo dobrava com o casco no chão.
//              No balanço o casco não se adianta (a perna esticada para a frente, parada no ar, virava uma "tábua"), a
//              altura tem o pico cedo (s ≈ 0,4) e a canela segue pontos-chave: sai no ângulo do fim do apoio, dobra
//              para trás até 132° em s = 0,32, abre até 6° antes do ângulo de pouso em s = 0,72 e pousa reta;
//   traseira   no apoio a canela vai de 68° (pouso, casco à frente do jarrete) a 118° (saída, casco atrás): estava
//              invertido. No balanço o pedido é dobrar mais um pouco (128°), ficar acima de 100° até s = 0,85 e só
//              abrir para os 68° do pouso nos últimos 15 %; a altura é um platô. Na suspensão a perna fica em Z (coxa
//              para a frente e para baixo, perna para trás, canela para baixo), não em pé: quando o casco já passou à
//              frente da garupa, a canela pedida deitaria a coxa (a soldra subia para o lombo e a perna virava um "7"),
//              então ela abre antes do pedido, só o que for preciso para a coxa ficar a ≥ 40° do horizontal;
//   limites    carpo ≥ 70°, soldra ≥ 55°, jarrete ≥ 70°, o cotovelo abaixo do ombro e a coxa sem deitar (JUNTAS): a
//              perna não fecha mais que a de um cavalo. Onde o pedido passa de um limite, a canela gira e, se não
//              bastar, o casco de balanço sobe menos;
//   esforço    o cavalo todo inclinado para a frente (`inclina`, graus fixos de nariz para baixo somados ao arfar) e
//              mais baixo (`baixa`), o pescoço estendido, o focinho esticado (`cabeca`) e o jóquei deitado PARA A
//              FRENTE (antes o sinal estava trocado e ele ia para trás); o jóquei recebe a inclinação e a descida do
//              corpo por inteiro (senão flutuava sobre o lombo).
// As pernas são resolvidas por código, com comprimentos e alcances proporcionais ao próprio esqueleto: o mesmo
// movimento serve para os 3 portes. Os dois modos (cruzeiro e esforço) têm as MESMAS fases de pata: o quadro i de um
// casa com o quadro i do outro, e a troca de modo na corrida não pula.
export const MODOS = Object.freeze({
  // duty: fração do ciclo em que cada pata apoia; reach: alcance da pata (frente, trás) em frações da distância entre
  // garupa e cernelha; lift: altura do balanço em frações da altura da raiz ao chão; bob: sobe e desce do corpo (idem);
  // pitch: arfar em graus; inclina: graus fixos de nariz para baixo; baixa: px a 96 que o corpo desce; pescoco: graus de
  // abaixamento fixo + amplitude; cabeca: giro do focinho na junta da cabeça (negativo = esticado para a frente);
  // joquei: o tronco do jóquei vai [x, y] px a 96 para a frente e para baixo e gira [2] graus para a frente no quadril.
  // O duty do esforço era para ser 0,22: com ele a traseira de perto saía do chão em 0,32 e o quadro 4 (fase 0,333)
  // ficava sem apoio nenhum, uma 2ª suspensão esticada entre as traseiras e as dianteiras; 0,235 é o menor que a evita.
  // inclina: 5 e 6 testados na prévia de bonecos; ficou 6 (com 5 a inclinação quase não se lia a 96 px).
  cruzeiro: { duty: 0.25, reachTras: [0.34, -0.60], reachFrente: [0.60, -0.30], liftTras: 0.33, liftFrente: 0.42, bob: 0.05, pitch: 2.5, inclina: 0, baixa: 0, pescoco: [6, 4], cabeca: 0, cauda: 0, joquei: [0, 0, 0] },
  esforco: { duty: 0.235, reachTras: [0.44, -0.78], reachFrente: [0.80, -0.42], liftTras: 0.35, liftFrente: 0.44, bob: 0.04, pitch: 3, inclina: 6, baixa: 2.5, pescoco: [20, 5], cabeca: -10, cauda: 14, joquei: [2, 2, 12] },
});
export const PATAS = Object.freeze([
  { lado: 'far', tipo: 'hind', toque: 0.00 },
  { lado: 'near', tipo: 'hind', toque: 0.10 },
  { lado: 'far', tipo: 'front', toque: 0.38 },   // as dianteiras pousam depois que a traseira de perto sai (sem cavalete)
  { lado: 'near', tipo: 'front', toque: 0.49 },
]);
// limites de junta (graus) e os pontos-chave da canela (graus: 90 = para baixo, > 90 = casco para trás).
// coxaMin/coxaPouso: o quanto a coxa pode deitar no balanço e perto do pouso (graus abaixo do horizontal); canelaMin: até
// onde a canela da traseira abre para a frente; bracoMin: o braço fica pelo menos isso abaixo do horizontal; folga: px a
// que o casco de balanço pode descer do chão ao ceder a um limite; atrasoTras: o casco de trás avança um pouco mais tarde
export const JUNTAS = Object.freeze({ carpoMin: 70, soldraMin: 55, jarreteMin: 70, dobraFrente: 132, pousoTras: 68, saidaTras: 118, dobraTras: 128, zTras: 100, coxaMin: 40, coxaPouso: 26, canelaMin: 58, bracoMin: 15, folga: 5, atrasoTras: 1.1 });
const JUNTAS_PATA = { hind: ['hip', 'knee', 'ankle', 'hoof'], front: ['shoulder', 'elbow', 'wrist', 'hoof'] };
// proporção dos 3 ossos de cada perna em relação à altura da raiz ao chão (medidas num cavalo de corrida de perfil)
const OSSOS = { hind: [0.337, 0.366, 0.307], front: [0.295, 0.40, 0.347] };
const JOQUEI = ['jockey_hip', 'jockey_chest', 'jockey_head', 'jockey_shoulder', 'jockey_elbow', 'jockey_hand', 'jockey_knee', 'jockey_foot'];
const JOQUEI_DEITA = new Set(['jockey_chest', 'jockey_head', 'jockey_shoulder', 'jockey_elbow', 'jockey_hand']);
const CASCOS = ['far_hind_hoof', 'near_hind_hoof', 'far_front_hoof', 'near_front_hoof'];

const rad = g => g * Math.PI / 180, graus = r => r * 180 / Math.PI;
const rot = (p, c, a) => {
  const s = Math.sin(a), co = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1];
  return [c[0] + x * co - y * s, c[1] + x * s + y * co];
};
const med = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const suave = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
/** O ângulo (graus) na junta b entre os ossos b→a e b→c. */
export function angulo(a, b, c) {
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  return graus(Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(...v1) || 1e-6) * (Math.hypot(...v2) || 1e-6))))));
}
function ik2(raiz, alvo, a, b, sinal) {
  const dx = alvo[0] - raiz[0], dy = alvo[1] - raiz[1], d = Math.max(1e-6, Math.min(Math.hypot(dx, dy), a + b - 0.01));
  const base = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const ang = base + sinal * A, meio = [raiz[0] + a * Math.cos(ang), raiz[1] + a * Math.sin(ang)];
  const ex = alvo[0] - meio[0], ey = alvo[1] - meio[1], l = Math.max(1e-6, Math.hypot(ex, ey));
  return [meio, [meio[0] + ex / l * b, meio[1] + ey / l * b]];
}
// valor por pontos-chave [[s, v], …], com passagem suave entre um e o seguinte
function porChaves(K, s) {
  let k = 0;
  while (k < K.length - 2 && s > K[k + 1][0]) k++;
  return K[k][1] + (K[k + 1][1] - K[k][1]) * suave((s - K[k][0]) / (K[k + 1][0] - K[k][0]));
}

/** As juntas do repouso em px: { nome: [x, y] } e o z_index de cada uma. */
export function repouso(quadro, lado) {
  const P = {}, Z = {};
  for (const j of quadro) { P[j.label] = [j.x * lado, j.y * lado]; Z[j.label] = j.z_index; }
  return { P, Z };
}
/** Os cascos de um quadro (px) que estão no chão: a menos de 1,5 px da linha do chão. */
export const noChao = (o, chao) => CASCOS.filter(k => o[k] && chao - o[k][1] < 1.5);
/**
 * Passada de projeto de um ciclo de esqueletos (px por quadro): o quanto um casco de apoio recua de um quadro para o
 * seguinte (alcance ÷ quadros de apoio), a média de todos os pares de quadros seguidos com o mesmo casco no chão.
 * Vale para os quadros de qualquer receita (os keypoints do pedido cru); 0 se nenhum casco apoia em 2 quadros seguidos.
 */
export function passadaDosQuadros(px, chao = Math.max(...px.flatMap(o => CASCOS.filter(k => o[k]).map(k => o[k][1])))) {
  const recuos = [];
  px.forEach((o, i) => {
    const p = px[(i + 1) % px.length];
    for (const k of noChao(o, chao)) if (p[k] && chao - p[k][1] < 1.5 && o[k][0] - p[k][0] > 0) recuos.push(o[k][0] - p[k][0]);
  });
  return recuos.length ? Math.round(recuos.reduce((s, v) => s + v, 0) / recuos.length * 100) / 100 : 0;
}

/**
 * Os quadros do ciclo: n esqueletos (o 1º na fase 0) no formato do PixelLab.
 * @param {Array} quadroRepouso - o frames[0] do estimate-custom-skeleton (a pose de corrida do molde)
 * @param {'cruzeiro'|'esforco'} modo
 * @param {number} n - quadros do ciclo (3–15)
 * @param {number} lado - lado da imagem em px (96)
 * px96: px da imagem por px de um cavalo desenhado a 96 (na tela larga de 128 o cavalo tem o mesmo tamanho: 1)
 * @returns {{ keypoints: Array, px: Array, chao: number, passada: number }} keypoints (frações), as mesmas juntas em px
 *   (para a prévia, a limpeza e os testes), a linha do chão e a passada de projeto (passadaDosQuadros)
 */
export function cicloGalope(quadroRepouso, modo, n, lado, { agacharJoquei = 0, px96 = lado / 96 } = {}) {
  const M = MODOS[modo];
  if (!M) throw new Error(`modo de galope desconhecido: ${modo}`);
  const { P, Z } = repouso(quadroRepouso, lado);
  // repouso de pé (o parado): o jóquei sentado ereto é agachado para a frente em volta do quadril
  if (agacharJoquei && P.jockey_hip) {
    const ang = agacharJoquei * Math.PI / 180;
    for (const k of JOQUEI_DEITA) if (P[k]) P[k] = rot(P[k], P.jockey_hip, ang);
  }
  const faltam = ['hips', 'chest', 'neck_base', 'near_hind_hip', 'far_hind_hip', 'near_front_shoulder', 'far_front_shoulder'].filter(k => !P[k]);
  if (faltam.length) throw new Error(`esqueleto sem as juntas ${faltam.join(', ')} (o rig não é de quadrúpede?)`);
  const chao = Math.max(...CASCOS.filter(k => P[k]).map(k => P[k][1]));
  const raiz = { hind: med(P.near_hind_hip, P.far_hind_hip), front: med(P.near_front_shoulder, P.far_front_shoulder) };
  const altura = { hind: chao - raiz.hind[1], front: chao - raiz.front[1] };
  const corpo = raiz.front[0] - raiz.hind[0], centro = med(raiz.hind, raiz.front);
  const ossos = t => OSSOS[t].map(f => f * altura[t] * 1.22);
  const w = 2 * Math.PI;
  const ordem = quadroRepouso.map(j => j.label);
  // o corpo na fase t: gira em volta do meio (arfar + inclinação fixa) e sobe/desce (balanço + descida fixa)
  const bobDe = t => M.bob * altura.hind * Math.cos(w * (t - 0.85));   // + = sobe (suspensão perto de 0,85)
  const pitchDe = t => rad(M.pitch) * Math.sin(w * (t + 0.05));        // nariz sobe perto de 0,2 e desce perto de 0,7
  const corpoEm = t => {
    const gira = rad(M.inclina) - pitchDe(t), desce = M.baixa * px96 - bobDe(t);
    return p => { const q = rot(p, centro, gira); return [q[0], q[1] + desce]; };
  };
  // a pose fixa do modo (sem o vaivém): a que o jóquei recebe por inteiro
  const fixo = p => { const q = rot(p, centro, rad(M.inclina)); return [q[0], q[1] + M.baixa * px96]; };
  // a altura do balanço conta da raiz já na pose do modo (no esforço o ombro desce uns 4 px: a pata sobe menos)
  const lift = { hind: M.liftTras * (chao - fixo(raiz.hind)[1]), front: M.liftFrente * (chao - fixo(raiz.front)[1]) };

  // ---- uma perna numa pose: raiz r, casco pedido e a canela no ângulo dado; o resto sai por cinemática inversa.
  // No balanço a perna não dobra mais do que a de um cavalo (JUNTAS): se a pose pedida passar de um limite, primeiro a
  // canela gira (o menor giro que resolve, até 60°; a da traseira não passa de canelaMin) e, se não bastar, o casco desce de meio em meio px (nunca até o chão:
  // um casco de balanço não vira apoio). Sem solução, fica a pose que menos passa dos limites.
  const direcao = (de, para) => graus(Math.atan2(para[1] - de[1], para[0] - de[0]));   // 90 = para baixo, 0 = para a frente
  // falta(j): quantos graus a pose passa dos limites (0 = serve)
  const ajustar = (monta, falta, angc, casco, sinais, canelaMin = 0) => {
    const piso = Math.max(casco[1], chao - JUNTAS.folga);
    let melhor = null, menor = Infinity;
    for (let y = casco[1]; ; y = Math.min(piso, y + 0.5)) {
      for (let k = 0; k <= 30; k++) for (const sinal of k ? sinais : [1]) {
        const ang = angc + sinal * rad(2 * k);
        if (k && ang < rad(canelaMin)) continue;
        const j = monta(ang, [casco[0], y]), f = falta(j);
        if (f <= 0) return j;
        if (f < menor - 1e-9) { menor = f; melhor = j; }
      }
      if (y >= piso) return melhor;
    }
  };
  // dianteira: braço + antebraço (o cotovelo para trás) + canela. angc null = apoio, com o carpo travado
  const dianteira = (r, casco, angc, [a, b, c]) => {
    if (angc == null) {
      const [cot, fim] = ik2(r, casco, a, b + c, 1), l = b / (b + c);
      return [r, cot, [cot[0] + (fim[0] - cot[0]) * l, cot[1] + (fim[1] - cot[1]) * l], fim];
    }
    const monta = (ang, hoof) => {
      const cv = [Math.cos(ang) * c, Math.sin(ang) * c], [cot, pul] = ik2(r, [hoof[0] - cv[0], hoof[1] - cv[1]], a, b, 1);
      return [r, cot, pul, [pul[0] + cv[0], pul[1] + cv[1]]];
    };
    // o cotovelo fica abaixo do ombro (o braço não sobe para o lombo) e o carpo não fecha além do limite
    const falta = j => { const d = (direcao(j[0], j[1]) + 450) % 360 - 90; return Math.max(0, JUNTAS.bracoMin - d, d - (180 - JUNTAS.bracoMin), JUNTAS.carpoMin - angulo(j[1], j[2], j[3])); };
    return ajustar(monta, falta, angc, casco, [1, -1]);   // dobra mais (o casco vira para trás) ou abre
  };
  // traseira: coxa + perna (a soldra para a frente) + canela. coxaMin: o quanto a coxa pode deitar para a frente (a
  // soldra não sobe para o lombo: a perna recolhida fica em Z)
  const traseira = (r, casco, angc, [a, b, c], coxaMin) => {
    const monta = (ang, hoof) => {
      const cv = [Math.cos(ang) * c, Math.sin(ang) * c], [joe, fim] = ik2(r, [hoof[0] - cv[0], hoof[1] - cv[1]], a, b, -1);
      return [r, joe, fim, [fim[0] + cv[0], fim[1] + cv[1]]];
    };
    if (coxaMin == null) return monta(angc, casco);      // apoio: o casco preso no chão
    const falta = j => Math.max(0, coxaMin - direcao(j[0], j[1]), JUNTAS.soldraMin - angulo(j[0], j[1], j[2]), JUNTAS.jarreteMin - angulo(j[1], j[2], j[3]));
    return ajustar(monta, falta, angc, casco, [-1], JUNTAS.canelaMin);      // a canela abre para a frente (o Z da perna que alcança)
  };
  const canelaTras = s => rad(s < 0.45 ? JUNTAS.saidaTras + (JUNTAS.dobraTras - JUNTAS.saidaTras) * Math.sin(Math.PI * s / 0.45)
    : s < 0.85 ? JUNTAS.saidaTras + (JUNTAS.zTras - JUNTAS.saidaTras) * suave((s - 0.45) / 0.40)
      : JUNTAS.zTras + (JUNTAS.pousoTras - JUNTAS.zTras) * suave((s - 0.85) / 0.15));
  const canelaApoioTras = s => rad(JUNTAS.pousoTras + (JUNTAS.saidaTras - JUNTAS.pousoTras) * s);

  // ---- alcance que a perna alcança de verdade: no pouso e na saída a raiz está mais baixa ou mais alta, e uma perna
  // curta (o robusto) não chega ao alcance pedido; ele encolhe até o casco tocar o chão (senão o casco "apoiava" no ar)
  const reach = {};
  for (const tipo of ['hind', 'front']) {
    const pedido = (tipo === 'hind' ? M.reachTras : M.reachFrente).map(f => f * corpo), os = ossos(tipo), [a, b, c] = os;
    const alcanca = (pata, t, x, s) => {
      const r = corpoEm(t)(P[`${pata.lado}_${tipo}_${JUNTAS_PATA[tipo][0]}`]), casco = [raiz[tipo][0] + x, chao];
      if (tipo === 'front') return Math.hypot(casco[0] - r[0], casco[1] - r[1]) <= (a + b + c) * 0.985;
      const ang = canelaApoioTras(s), jar = [casco[0] - Math.cos(ang) * c, casco[1] - Math.sin(ang) * c];
      return Math.hypot(jar[0] - r[0], jar[1] - r[1]) <= (a + b) * 0.985;
    };
    let [xf, xb] = pedido;
    const patas = PATAS.filter(p => p.tipo === tipo);
    for (let k = 0; k < 40 && !patas.every(p => alcanca(p, p.toque, xf, 0)); k++) xf -= pedido[0] * 0.02;
    for (let k = 0; k < 40 && !patas.every(p => alcanca(p, p.toque + M.duty, xb, 1)); k++) xb -= pedido[1] * 0.02;
    reach[tipo] = [xf, xb];
  }

  const px = [];
  for (let i = 0; i < n; i++) {
    const t = i / n, T = corpoEm(t);
    const o = {};
    for (const k of ['hips', 'chest', 'neck_base']) o[k] = T(P[k]);
    const pesc = rad(M.pescoco[0] + M.pescoco[1] * Math.sin(w * (t - 0.30)));
    for (const k of ['neck_mid', 'head', 'muzzle']) if (P[k]) o[k] = rot(T(P[k]), o.neck_base, pesc);
    if (o.muzzle && o.head && M.cabeca) o.muzzle = rot(o.muzzle, o.head, rad(M.cabeca));   // o focinho esticado
    ['tail_1', 'tail_2', 'tail_3', 'tail_4'].forEach((k, j) => {
      if (!P[k]) return;
      const q = rot(T(P[k]), o.hips, -rad(M.cauda) * (j + 1) / 4);
      o[k] = [q[0], q[1] + j * 0.7 * px96 * Math.sin(w * t - j * 0.9)];
    });
    // o jóquei: a pose fixa do corpo por inteiro e 40 % do sobe e desce (balança menos que o cavalo); o tronco deita
    // para a frente em volta do quadril
    const sobe = bobDe(t) * 0.4, quadril = P.jockey_hip && fixo(P.jockey_hip);
    for (const k of JOQUEI) {
      if (!P[k]) continue;
      let q = fixo(P[k]);
      if (JOQUEI_DEITA.has(k) && quadril) { q = rot(q, quadril, rad(M.joquei[2] || 0)); q = [q[0] + M.joquei[0] * px96, q[1] + M.joquei[1] * px96]; }
      o[k] = [q[0], q[1] - sobe];
    }
    for (const pata of PATAS) {
      const nomes = JUNTAS_PATA[pata.tipo].map(j => `${pata.lado}_${pata.tipo}_${j}`);
      const os = ossos(pata.tipo), r0 = raiz[pata.tipo], [xf, xb] = reach[pata.tipo], frente = pata.tipo === 'front';
      const u = ((t - pata.toque) % 1 + 1) % 1, r = T(P[nomes[0]]);
      let juntas;
      if (u < M.duty) {                                  // apoio: o casco no chão, indo da frente para trás
        const s = u / M.duty, casco = [r0[0] + xf + (xb - xf) * s, chao];
        juntas = frente ? dianteira(r, casco, null, os) : traseira(r, casco, canelaApoioTras(s), os, null);
      } else {                                           // balanço: sobe recolhida sob a barriga e volta para a frente
        const s = (u - M.duty) / (1 - M.duty), x = r0[0] + xb + (xf - xb) * (0.5 - 0.5 * Math.cos(Math.PI * (frente ? s : s ** JUNTAS.atrasoTras)));
        if (frente) {
          // a canela sai no ângulo da perna reta do fim do apoio e pousa no da perna reta do pouso
          const reta = alvo => { const j = dianteira(r, alvo, null, os); return graus(Math.atan2(j[3][1] - j[1][1], j[3][0] - j[1][0])); };
          const sai = reta([r0[0] + xb, chao]), entra = reta([r0[0] + xf, chao]);
          const angc = rad(porChaves([[0, sai], [0.32, JUNTAS.dobraFrente], [0.72, entra + 6], [1, entra]], s));
          juntas = dianteira(r, [x, chao - lift.front * Math.sin(Math.PI * s ** 0.75)], angc, os);
        } else {
          // perto do pouso a coxa pode deitar mais (a perna alcança o chão à frente)
          const coxaMin = JUNTAS.coxaMin + (JUNTAS.coxaPouso - JUNTAS.coxaMin) * suave((s - 0.65) / 0.35);
          juntas = traseira(r, [x, chao - lift.hind * Math.sin(Math.PI * s ** 0.9) ** 0.6], canelaTras(s), os, coxaMin);
        }
      }
      nomes.forEach((k, j) => { o[k] = juntas[j]; });
    }
    for (const k of ordem) if (!o[k]) o[k] = T(P[k]);   // junta que o rig tiver a mais acompanha o corpo
    px.push(o);
  }
  const arred = v => Math.round(Math.min(1, Math.max(0, v)) * 1e4) / 1e4;
  const keypoints = px.map(o => ordem.map(k => ({ x: arred(o[k][0] / lado), y: arred(o[k][1] / lado), label: k, z_index: Z[k] })));
  return { keypoints, px, chao, passada: passadaDosQuadros(px, chao) };
}
