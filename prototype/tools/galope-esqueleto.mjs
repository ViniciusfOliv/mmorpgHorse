// prototype/tools/galope-esqueleto.mjs — o movimento do galope de corrida para o animate-with-skeleton-v3 do PixelLab
// (lote cavalos96, spec docs/superpowers/specs/2026-12-04-cavalos-96-design.md). Módulo puro, sem rede.
//
// Entrada: o esqueleto que o /estimate-custom-skeleton pôs na pose de corrida de um molde (rig com 34 juntas: hips,
// chest, pescoço, cabeça, cauda, 4 pernas de 4 juntas e o jóquei; x/y em frações 0–1 da imagem). Saída: um esqueleto
// por quadro, no mesmo formato, para o campo `keypoints`.
//
// Galope transverso de quatro tempos (Muybridge): traseira de longe (fase 0), traseira de perto (0,09), dianteira de
// longe (0,36), dianteira de perto (0,47); cada pata apoia ~28 % do ciclo e o resto é balanço. Depois que a dianteira
// de perto sai do chão vem a suspensão, com as quatro patas RECOLHIDAS sob a barriga (não esticadas). O corpo sobe na
// suspensão e desce no apoio; o nariz sobe no empurrão das traseiras e desce no apoio das dianteiras; o pescoço e a
// cabeça acompanham a passada; o jóquei balança menos que o cavalo.
// As pernas são resolvidas por código (cinemática inversa de 2 ossos + a canela num ângulo dado), com comprimentos e
// alcances proporcionais ao próprio esqueleto: o mesmo movimento serve para os 3 portes (o esguio passa mais alto, o
// robusto mais baixo). Os dois modos (cruzeiro e esforço) têm as MESMAS fases de pata: o quadro i de um casa com o
// quadro i do outro, e a troca de modo na corrida não pula.
export const MODOS = Object.freeze({
  // reach: alcance da pata (frente, trás) em frações da distância entre garupa e cernelha. Receita 3 (2026-12-04): volta o
  // alcance longo da receita 1 (o melhor galope do padrão); a pose de cavalete (as 4 abertas) vinha do apoio duplo
  // traseira-dianteira, e não do alcance: agora as dianteiras pousam depois que a traseira de perto sai (PATAS); lift: altura do balanço em
  // frações da altura da raiz ao chão; bob: sobe e desce do corpo (idem); pitch: arfar em graus; pescoco: graus de
  // abaixamento fixo + amplitude; joquei: o quanto o jóquei deita para a frente e abaixa (px a 96)
  cruzeiro: { duty: 0.29, reachTras: [0.34, -0.60], reachFrente: [0.64, -0.30], liftTras: 0.43, liftFrente: 0.64, bob: 0.065, pitch: 3.5, pescoco: [0, 6], cauda: 0, joquei: [0, 0] },
  esforco: { duty: 0.26, reachTras: [0.46, -0.80], reachFrente: [0.86, -0.42], liftTras: 0.45, liftFrente: 0.66, bob: 0.08, pitch: 5, pescoco: [16, 7], cauda: 14, joquei: [-3, 3] },
});
const PATAS = [
  { lado: 'far', tipo: 'hind', toque: 0.00 },
  { lado: 'near', tipo: 'hind', toque: 0.09 },
  { lado: 'far', tipo: 'front', toque: 0.36 },   // receita 3: era 0,30/0,41 (apoio duplo = cavalete no esguio e no robusto)
  { lado: 'near', tipo: 'front', toque: 0.47 },
];
const JUNTAS_PATA = { hind: ['hip', 'knee', 'ankle', 'hoof'], front: ['shoulder', 'elbow', 'wrist', 'hoof'] };
// proporção dos 3 ossos de cada perna em relação à altura da raiz ao chão (medidas num cavalo de corrida de perfil)
const OSSOS = { hind: [0.337, 0.366, 0.307], front: [0.295, 0.40, 0.347] };
const JOQUEI = ['jockey_hip', 'jockey_chest', 'jockey_head', 'jockey_shoulder', 'jockey_elbow', 'jockey_hand', 'jockey_knee', 'jockey_foot'];
const JOQUEI_DEITA = new Set(['jockey_chest', 'jockey_head', 'jockey_shoulder', 'jockey_elbow', 'jockey_hand']);

const rot = (p, c, a) => {
  const s = Math.sin(a), co = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1];
  return [c[0] + x * co - y * s, c[1] + x * s + y * co];
};
const med = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function ik2(raiz, alvo, a, b, sinal) {
  const dx = alvo[0] - raiz[0], dy = alvo[1] - raiz[1], d = Math.max(1e-6, Math.min(Math.hypot(dx, dy), a + b - 0.01));
  const base = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const ang = base + sinal * A, meio = [raiz[0] + a * Math.cos(ang), raiz[1] + a * Math.sin(ang)];
  const ex = alvo[0] - meio[0], ey = alvo[1] - meio[1], l = Math.max(1e-6, Math.hypot(ex, ey));
  return [meio, [meio[0] + ex / l * b, meio[1] + ey / l * b]];
}

/** As juntas do repouso em px: { nome: [x, y] } e o z_index de cada uma. */
export function repouso(quadro, lado) {
  const P = {}, Z = {};
  for (const j of quadro) { P[j.label] = [j.x * lado, j.y * lado]; Z[j.label] = j.z_index; }
  return { P, Z };
}

/**
 * Os quadros do ciclo: n esqueletos (o 1º na fase 0) no formato do PixelLab.
 * @param {Array} quadroRepouso - o frames[0] do estimate-custom-skeleton (a pose de corrida do molde)
 * @param {'cruzeiro'|'esforco'} modo
 * @param {number} n - quadros do ciclo (3–15)
 * @param {number} lado - lado da imagem em px (96)
 * px96: px da imagem por px de um cavalo desenhado a 96 (na tela larga de 128 o cavalo tem o mesmo tamanho: 1)
 * @returns {{ keypoints: Array, px: Array }} keypoints (frações) e as mesmas juntas em px (para a prévia e os testes)
 */
export function cicloGalope(quadroRepouso, modo, n, lado, { agacharJoquei = 0, px96 = lado / 96 } = {}) {
  const M = MODOS[modo];
  if (!M) throw new Error(`modo de galope desconhecido: ${modo}`);
  const { P, Z } = repouso(quadroRepouso, lado);
  // repouso de pé (o parado): o jóquei sentado ereto é agachado para a frente em volta do quadril
  if (agacharJoquei && P.jockey_hip) {
    const ang = agacharJoquei * Math.PI / 180;
    for (const k of ['jockey_chest', 'jockey_head', 'jockey_shoulder', 'jockey_elbow', 'jockey_hand']) if (P[k]) P[k] = rot(P[k], P.jockey_hip, ang);
  }
  const faltam = ['hips', 'chest', 'neck_base', 'near_hind_hip', 'far_hind_hip', 'near_front_shoulder', 'far_front_shoulder'].filter(k => !P[k]);
  if (faltam.length) throw new Error(`esqueleto sem as juntas ${faltam.join(', ')} (o rig não é de quadrúpede?)`);
  const chao = Math.max(...['near_hind_hoof', 'far_hind_hoof', 'near_front_hoof', 'far_front_hoof'].filter(k => P[k]).map(k => P[k][1]));
  const raiz = { hind: med(P.near_hind_hip, P.far_hind_hip), front: med(P.near_front_shoulder, P.far_front_shoulder) };
  const altura = { hind: chao - raiz.hind[1], front: chao - raiz.front[1] };
  const corpo = raiz.front[0] - raiz.hind[0], centro = med(raiz.hind, raiz.front);
  const ossos = t => OSSOS[t].map(f => f * altura[t] * 1.22);
  const reach = { hind: M.reachTras.map(f => f * corpo), front: M.reachFrente.map(f => f * corpo) };
  const lift = { hind: M.liftTras * altura.hind, front: M.liftFrente * altura.front };
  const w = 2 * Math.PI, rad = g => g * Math.PI / 180;
  const ordem = quadroRepouso.map(j => j.label);
  const px = [];
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const bob = M.bob * altura.hind * Math.cos(w * (t - 0.85));   // + = sobe (suspensão perto de 0,85)
    const pitch = rad(M.pitch) * Math.sin(w * (t + 0.05));        // nariz sobe perto de 0,2 e desce perto de 0,7
    const T = p => { const q = rot(p, centro, -pitch); return [q[0], q[1] - bob]; };
    const o = {};
    for (const k of ['hips', 'chest', 'neck_base']) o[k] = T(P[k]);
    const pesc = rad(M.pescoco[0] + M.pescoco[1] * Math.sin(w * (t - 0.30)));
    for (const k of ['neck_mid', 'head', 'muzzle']) if (P[k]) o[k] = rot(T(P[k]), o.neck_base, pesc);
    ['tail_1', 'tail_2', 'tail_3', 'tail_4'].forEach((k, j) => {
      if (!P[k]) return;
      const q = rot(T(P[k]), o.hips, -rad(M.cauda) * (j + 1) / 4);
      o[k] = [q[0], q[1] + j * 0.7 * px96 * Math.sin(w * t - j * 0.9)];
    });
    for (const k of JOQUEI) {
      if (!P[k]) continue;
      const deita = JOQUEI_DEITA.has(k);
      o[k] = [P[k][0] + (deita ? M.joquei[0] : 0) * px96, P[k][1] - bob * 0.4 + (deita ? M.joquei[1] : 0) * px96];
    }
    for (const pata of PATAS) {
      const nomes = JUNTAS_PATA[pata.tipo].map(j => `${pata.lado}_${pata.tipo}_${j}`);
      const [a, b, c] = ossos(pata.tipo), r0 = raiz[pata.tipo], [xf, xb] = reach[pata.tipo];
      const u = ((t - pata.toque) % 1 + 1) % 1;
      let casco, canela;
      if (u < M.duty) {                                  // apoio: o casco no chão, indo da frente para trás
        const s = u / M.duty;
        casco = [r0[0] + xf + (xb - xf) * s, chao];
        canela = rad(90 + 8 - 16 * s);
      } else {                                           // balanço: sobe recolhida sob a barriga e estica para a frente
        const s = (u - M.duty) / (1 - M.duty), dobra = Math.sin(Math.PI * Math.min(1, s * 1.25));
        // receita 3: a pata chega à frente antes (x) e só desce no fim do balanço (y); antes ela descia cedo e raspava o chão
        // esticada enquanto a traseira ainda empurrava (cavalete)
        casco = [r0[0] + xb + (xf - xb) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, s * 1.15))), chao - lift[pata.tipo] * Math.sin(Math.PI * s) ** 0.8];
        canela = rad(90 + (pata.tipo === 'front' ? 80 : -55) * dobra);
      }
      const cv = [Math.cos(canela) * c, Math.sin(canela) * c];
      const r = T(P[nomes[0]]);
      const [meio, fim] = ik2(r, [casco[0] - cv[0], casco[1] - cv[1]], a, b, pata.tipo === 'hind' ? -1 : 1);
      o[nomes[0]] = r; o[nomes[1]] = meio; o[nomes[2]] = fim; o[nomes[3]] = [fim[0] + cv[0], fim[1] + cv[1]];
    }
    for (const k of ordem) if (!o[k]) o[k] = T(P[k]);   // junta que o rig tiver a mais acompanha o corpo
    px.push(o);
  }
  const arred = v => Math.round(Math.min(1, Math.max(0, v)) * 1e4) / 1e4;
  const keypoints = px.map(o => ordem.map(k => ({ x: arred(o[k][0] / lado), y: arred(o[k][1] / lado), label: k, z_index: Z[k] })));
  return { keypoints, px, chao };
}
