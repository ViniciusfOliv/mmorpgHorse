// prototype/tools/pixellab-cavalos96.mjs — lote dos 12 moldes de cavalo em 96 px, com dois galopes animados pelo
// esqueleto (spec docs/superpowers/specs/2026-12-04-cavalos-96-design.md, seção "Revisão").
//
// Uso:  node prototype/tools/pixellab-cavalos96.mjs --fase mestres|versoes [--only <porte>|<porte>-<estilo>] [--teto N] [--gerar]
//       node prototype/tools/pixellab-cavalos96.mjs --fase … --reprocessar     (refaz os finais só de raw96/, sem rede)
//   Sem --gerar é SEMPRE dry-run: lista as chamadas planejadas e o custo estimado, sem tocar na rede.
//   --gerar gasta a cota do PixelLab: só com confirmação do dono do projeto (CLAUDE.md §7).
//   --teto N: máximo de gerações SOMADAS entre rodadas (novos96/gasto.json; padrão 260).
//   --tentativas-ciclo N: quantas seeds cada ciclo tenta (padrão 3). --seed-ciclo S (só com --only <porte>-<estilo>): a
//   seed base dos ciclos do item nesta rodada (cruzeiro S, esforço S + 50), para regerar um galope sem mexer nas seeds
//   do lote; o ciclo escolhido fica depois fixo no escolha.json ("cruzeiro"/"esforco": o nome do cru).
//
// Receita de cada molde (6 etapas):
//   retrato, parado, corrida  /create-image-pixflux 96×96, cores de papel pedidas por texto (COR e JOQUEI96) e
//                             classificadas como no lote dos portes; as versões (chamas, ondas, folhas) partem da imagem
//                             do mestre (lisa do mesmo porte) como init_image, força FORCA_GUIA;
//   esqueleto                 /estimate-custom-skeleton na pose de corrida (rig de quadrúpede, 34 juntas);
//   cruzeiro, esforco         /animate-with-skeleton-v3 a partir da pose de corrida, com o movimento desenhado por código
//                             (galope-esqueleto.mjs): 12 quadros cada, nas MESMAS fases de pata.
// Cada etapa tenta até 3 seeds (base, +100, +200) e para na 1ª que passa nos critérios automáticos; reprovadas as 3,
// fica a de menos reprovações, marcada (quem decide é o Vinicius, na folha). O esqueleto não tem seed: 1 tentativa.
// Seeds e detalhe (receita 3, 2026-12-04; p = esguio 0, padrao 1, robusto 2; e = chamas 0, ondas 1, folhas 2):
//   mestres: retrato e parado 6101 + p em detalhe alto (os crus da receita 1), corrida 6601 + p em detalhe médio (os da
//   receita 2, que acertam mais as cores pedidas), ciclos 7101 + p (galope novo, sem chão nem sombra);
//   versões: 6701 + 3e + p em todas as etapas.
// Escolha manual: novos96/escolha.json ({ "<chave>": { "<etapa>": "<nome do cru sem extensão>" } }) fixa o cru de uma
// etapa (de qualquer receita), sem chamar a API; o Vinicius escolhe na folha.
// Quadro repetido (revisão do galope, 2026-12-06): "repete": { "<ciclo>": { "<quadro>": <quadro de origem> } } na mesma
// chave do escolha.json troca um quadro do ciclo pronto (depois da limpeza) pela cópia de outro do mesmo ciclo, mantendo
// os 12 quadros (o quadro i do cruzeiro continua na fase do i do esforço). Usado onde a geração fugiu do esqueleto: o
// quadro 11 do cruzeiro do padrão e do esguio saiu esticado ("galope voador") no meio da suspensão recolhida, e segura
// o quadro 10 até a regeneração (o padrão e o esguio já foram regerados na receita 4 do esqueleto e não repetem mais;
// hoje nenhum item usa "repete"). Sem rede: --fase mestres --tentativas-ciclo 1 --reprocessar refaz os finais.
//
// Critérios (por tentativa): forma (validar), pernas (4 no retrato e no parado; ≥ 2 em todo quadro do galope), mesmo
// corpo contra o mestre (versões; |Δ| ≤ 3 px), e nos ciclos: suspensão (algum quadro com os cascos acima do chão do
// ciclo), meio ciclo diferente do outro meio, lombo e comprimento estáveis, e a fidelidade ao esqueleto (cascos no
// lugar pedido e suspensão recolhida: ver criteriosCiclo).
// Limpeza dos finais (depois da classificação de papéis de sempre): o galope é registrado na horizontal pela sela; as
// patas do lado de longe (pelo esqueleto do quadro) vão para a sombra do pelo; pixel isolado vira o papel da vizinhança.
//
// Saídas: crus em prototype/assets/pixellab/raw96/ (nunca sobrescritos; o nome leva a seed), finais em
// prototype/assets/pixellab/novos96/ (molde-<chave>.json, -retrato, -parado, -galope-0..11, -esforco-0..11), que o
// build ainda NÃO lê; registro em novos96/criterios.json e gasto em novos96/gasto.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodeGray, encodePng } from './png.mjs';
import {
  validar, ancoras, olhoMolde, paraCinza, classificarFamilias, corrigirGrupo, limiaresDeTons, posProcessar,
} from './moldes-lib.mjs';
import {
  DIR_MOLDES, HOJE, PIXFLUX, COR, CRINAS, imagem, bufDe, canonico, semBase64, chamar, esperarJob, quadrosDoJob,
  estado, criarOrcamento, pago, saldo, ErroApi, TetoAtingido, recuperavel, fmt,
} from './pixellab-comum.mjs';
import { pernas, medidas, criterioPortes } from './portes-criterios.mjs';
import { cicloGalope, passadaDosQuadros } from './galope-esqueleto.mjs';

// Tela larga (aprovada em 2026-12-05): galopando, o cavalo no tamanho do modelo passa de 96 px de comprimento e a cauda
// saía cortada. Tudo é gerado em 128×128 com o cavalo do MESMO tamanho (as imagens de 96 entram no meio, em x0/y0) e o
// molde final é cortado nas linhas para 128×96.
export const LADO = 128, QUADROS = 12;
export const TELA = Object.freeze({ w: 128, h: 96, x0: 16, y0: 16 });
export const PORTES = ['esguio', 'padrao', 'robusto'];
export const ESTILOS = ['chamas', 'ondas', 'folhas'];
export const ETAPAS = ['retrato', 'parado', 'corrida', 'esqueleto', 'cruzeiro', 'esforco'];
export const ESTIMA = '/estimate-custom-skeleton', ESQUELETO = '/animate-with-skeleton-v3', ESTILO = '/generate-with-style-v2';
export const DIR_NOVOS = path.join(DIR_MOLDES, 'novos96'), DIR_RAW = path.join(DIR_MOLDES, 'raw96');
export const TETO_PADRAO = 260, TENTATIVAS = 3, PASSO_SEED = 100, FORCA_GUIA = 100;
const ESCALA = 96 / 64;   // o cavalo continua desenhado na escala de 96
export const LIMITES = Object.freeze({
  mesmoCorpo: 3, buracos: 9, pernasParada: 3, lombo: 9, comprimento: 12, verde: 0.03, amarelo: 0.02, suspensao: 2, metade: 0.04, galopeMin: 2, margem: 3,
  casco: 10, recolhida: 0.45,
});
// custo esperado (gerações) de cada endpoint, só para o dry-run e a reserva do teto
const CUSTO = { [PIXFLUX]: 1, [ESTIMA]: 1, [ESQUELETO]: 4, [ESTILO]: 10 };

// ---------------------------------------------------------------- textos
// jóquei sem rédea e manta lisa (a rédea fina pisca e o número da manta suja os papéis: revisão de 2026-12-04)
export const JOQUEI96 = 'jockey in yellow (#ffff00) silks and yellow helmet with pink (#ffc0cb) skin, grey (#808080) saddle and plain saddle pad without numbers or letters, no reins, no bridle';
const PERNAS_SEPARADAS = 'all four legs clearly visible and separated, the far legs offset from the near legs with a gap between every leg, no overlapping legs';
const TEXTO_PORTE = {
  esguio: 'tall slender lean horse inspired by the Mangalarga breed, very long thin legs, long slim neck held high, small refined head, tail set and carried high, narrow light body, clearly taller and thinner than an average horse',
  padrao: 'balanced medium build horse inspired by the Campolina breed, average proportions, slightly convex head profile, medium length neck and legs, well proportioned body, deeper body and shorter legs than a slender thoroughbred',
  robusto: 'very short stocky heavy draft-type horse inspired by the Crioulo breed, massive barrel-shaped body that is very wide and very deep, very short thick sturdy legs that are shorter than the depth of the body, short very thick muscular neck, broad wide chest, low heavy stance close to the ground, large heavy head, full thick mane, clearly much lower, wider and heavier than an average horse',
};
export const DETALHE = { retrato: 'highly detailed', parado: 'highly detailed', corrida: 'medium detail' };
export const POSES96 = {
  retrato: `standing still horse, ${PERNAS_SEPARADAS}, no rider, no saddle, no bridle`,
  parado: `horse standing still, ${PERNAS_SEPARADAS}, with a small jockey riding, ${JOQUEI96}`,
  // a cauda saía cortada na borda (estilo, 2026-12-05): o cavalo inteiro, com margem vazia dos dois lados
  corrida: `racing horse at full gallop, body stretched low, front legs reaching far forward and hind legs pushing far back, jockey crouched low, the entire horse fully visible from nose to the tip of the tail, small in frame with empty space on the left and right sides, ${JOQUEI96}`,
};
const REFORCO_MESTRE = 'bright green (#00ff00) long straight mane and tail clearly visible';
// a aparência para o esqueleto (o movimento vem dos esqueletos, não do texto)
// receita 3: sem chão e sem sombra (a receita 2 saiu com a sombra do chão desenhada sob as patas)
const APARENCIA = item => `racehorse, red coat with dark red shading, green ${CRINAS[item.estilo].replace(/^mane and tail /, 'mane and tail ')}, small jockey in yellow silks and yellow helmet with pink skin, grey saddle, no ground, no shadow, no cast shadow, transparent background`;

export function pedidoPixflux(item, etapa, seed, guiaBuf) {
  const crina = CRINAS[item.estilo], pose = POSES96[etapa], porte = TEXTO_PORTE[item.porte];
  const description = item.mestre
    ? `side view, facing right, ${porte}, ${pose}, ${crina}${etapa !== 'retrato' ? `, ${REFORCO_MESTRE}` : ''}, ${COR}`
    : `side view, facing right, ${crina}, ${porte}, ${pose}, ${crina} clearly visible and distinct, ${COR}`;
  const corpo = {
    description, image_size: { width: LADO, height: LADO }, view: 'side', direction: 'east',
    outline: 'single color black outline', shading: 'basic shading', detail: item.mestre ? DETALHE[etapa] : 'medium detail', no_background: true, seed,
  };
  if (guiaBuf) { corpo.init_image = imagem(guiaBuf); corpo.init_image_strength = FORCA_GUIA; }
  return corpo;
}
// Estilo único (pedido do Vinicius, 2026-12-04: "todos os tipos devem ter o mesmo estilo de desenho"): os mestres saem do
// /generate-with-style-v2 com o retrato e o parado do esguio da receita 1 (seed 6201) como referência: contorno preto,
// pelagem saturada e músculos em dois tons. Cada chamada em 96 px devolve 4 opções.
export const REF_ESTILO = ['esguio-lisa-retrato-s6201', 'esguio-lisa-parado-s6201'];
const DESC_ESTILO = 'same pixel art style as the reference images: crisp single color black outline, saturated colors, muscles drawn with two-tone shading, same level of detail, side view facing right';
// a referência de 96 no meio da tela de 128 (o endpoint copia o enquadramento: assim sobra lugar para a cauda)
const refLarga = b => encodePng(encaixar(decodePng(fs.readFileSync(path.join(DIR_RAW, b + '.png')))));
export function pedidoEstilo(item, etapa, seed) {
  const pose = POSES96[etapa], porte = TEXTO_PORTE[item.porte], crina = CRINAS[item.estilo];
  return {
    style_images: REF_ESTILO.map(b => ({ image: imagem(refLarga(b)), width: LADO, height: LADO })),
    description: `side view, facing right, ${porte}, ${pose}, ${crina}${etapa !== 'retrato' ? `, ${REFORCO_MESTRE}` : ''}, ${COR}`,
    style_description: DESC_ESTILO, no_background: true, seed,
  };
}
// O rig é sempre o mesmo (assets/pixellab/esqueleto/rig.json, 34 juntas com as 4 pernas): um rig novo por pose vinha
// com outros nomes e às vezes sem uma perna (padrao-lisa, 2026-12-04). O estimate só o põe na pose, a partir da referência.
export const DIR_ESQUELETO = path.join(DIR_MOLDES, 'esqueleto');
export const RIG = JSON.parse(fs.readFileSync(path.join(DIR_ESQUELETO, 'rig.json'), 'utf8'));
// a referência é de 96: entra no meio da tela de 128 e as juntas (frações) vão junto (o endpoint exige o mesmo tamanho)
export const juntasLargas = kps => kps.map(j => ({ ...j, x: (j.x * 96 + TELA.x0) / LADO, y: (j.y * 96 + TELA.y0) / LADO }));
const REF = encodePng(encaixar(decodePng(fs.readFileSync(path.join(DIR_ESQUELETO, 'referencia.png')))));
export const pedidoEstima = corrida => ({ images: [imagem(corrida)], rig: RIG.rig, reference: { image: imagem(REF), keypoints: juntasLargas(RIG.keypoints) }, description: 'racehorse with a jockey riding', action: 'gallop', view: 'side', direction: 'east' });
export function pedidoCiclo(item, corrida, rig, modo, seed) {
  const { keypoints } = cicloGalope(rig.frames[0], modo, QUADROS, LADO, { px96: 1 });
  return {
    description: APARENCIA(item), action: 'gallop', view: 'side', direction: 'east', first_frame: imagem(corrida),
    first_frame_keypoints: rig.frames[0], rig: rig.rig, template_id: 'dog', keypoints, seed, no_background: true,
  };
}

// ---------------------------------------------------------------- itens e seeds
export function itensDaFase(fase, only = null) {
  const pares = fase === 'mestres' ? ['padrao', 'esguio', 'robusto'].map(p => [p, 'lisa'])
    : PORTES.flatMap(p => ESTILOS.map(e => [p, e]));
  const itens = pares.map(([porte, estilo]) => {
    const p = PORTES.indexOf(porte), mestre = estilo === 'lisa';
    const v = 6701 + 3 * ESTILOS.indexOf(estilo) + p;
    const seeds = mestre ? { retrato: 7601 + p, parado: 7601 + p, corrida: 8701 + p, ciclo: 8401 + p } : { retrato: v, parado: v, corrida: v, ciclo: v };
    return { chave: `${porte}-${estilo}`, porte, estilo, mestre, seedBase: seeds.retrato, seeds, chaveMestre: mestre ? null : `${porte}-lisa` };
  });
  return only ? itens.filter(it => it.porte === only || it.chave === only) : itens;
}
// a pose de corrida varia muito de cor entre seeds e é dela que saem as cores dos 24 quadros: 5 tentativas
// (receita 3: 8; o robusto reprovou as 5 da receita 2)
export const TENTATIVAS_CORRIDA = 8;
// mestres por estilo: cada chamada traz 4 opções, então 2 chamadas (8 opções) por etapa parada
export const TENTATIVAS_ESTILO = 2;
export const ajuste = { tentativasCiclo: TENTATIVAS, tentativasEstilo: TENTATIVAS_ESTILO, seedCiclo: null };   // --tentativas-ciclo N / --tentativas-estilo N   // --tentativas-ciclo N (o estilo custa 10 por chamada: 2026-12-04 foi 1)
export const seedsDe = (item, etapa = 'ciclo') => Array.from({ length: etapa === 'ciclo' ? ajuste.tentativasCiclo : item.mestre ? ajuste.tentativasEstilo : etapa === 'corrida' ? TENTATIVAS_CORRIDA : TENTATIVAS }, (_, k) => (etapa === 'ciclo' && ajuste.seedCiclo != null ? ajuste.seedCiclo : item.seeds[etapa]) + PASSO_SEED * k);

// ---------------------------------------------------------------- papéis
/** Imagem de 96×96 no meio da tela de 128×128 (x0, y0); a de 128 passa como está. */
export function encaixar(d) {
  if (d.width === LADO && d.height === LADO) return d;
  if (d.width !== 96 || d.height !== 96) return d;
  const rgba = new Uint8Array(LADO * LADO * 4);
  for (let y = 0; y < 96; y++) rgba.set(d.rgba.subarray(y * 96 * 4, (y + 1) * 96 * 4), ((y + TELA.y0) * LADO + TELA.x0) * 4);
  return { width: LADO, height: LADO, rgba };
}
/** Papéis de 128×128 cortados nas linhas da tela final (128×96). */
export function recortar(idx) {
  return Uint8Array.from(idx.subarray(TELA.y0 * LADO, (TELA.y0 + TELA.h) * LADO));
}
/** Pixels da figura fora das linhas da tela final (somem no corte). */
export function foraDaTela(idx) {
  let n = 0;
  for (let i = 0; i < idx.length; i++) if (idx[i] && (i < TELA.y0 * LADO || i >= (TELA.y0 + TELA.h) * LADO)) n++;
  return n;
}
export function decodificar(buf, onde) {
  const d = encaixar(decodePng(buf));
  if (d.width !== LADO || d.height !== LADO) throw new ErroApi(`${onde}: imagem ${d.width}×${d.height}, esperado ${LADO}×${LADO}`, { fatal: true });
  return d;
}
/** Classifica um grupo de imagens (uma geração) em papéis: { quadros, tons, ruins }. */
export function classificar(bufs, comJoquei, onde, contorno, { semChao = false } = {}) {
  const { fams } = corrigirGrupo(bufs.map((b, i) => {
    const { rgba } = decodificar(b, `${onde} ${i}`);
    if (semChao) tirarSombra(rgba, LADO, LADO);
    return classificarFamilias(rgba, LADO, LADO);
  }), { comJoquei });
  const tons = limiaresDeTons(fams);
  const quadros = fams.map(f => posProcessar(f, tons, { comJoquei, contorno }));
  const ruins = [];
  quadros.forEach((q, i) => { const v = validar(q, { exigeJoquei: comJoquei, maxBuracos: LIMITES.buracos }); if (!v.ok) ruins.push((bufs.length > 1 ? `quadro ${i}: ` : '') + v.motivo); });
  return { quadros, tons, ruins };
}

// ---------------------------------------------------------------- critérios
const crit = (criterio, ok, valor, limite) => ({ criterio, ok, valor, limite });
/** Fração dos pixels opacos em verde vivo (crina pedida) e em amarelo vivo (seda do jóquei), na imagem crua. */
export function coresPedidas(buf) {
  const { rgba } = decodificar(buf, 'cores');
  let n = 0, verde = 0, amarelo = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    n++;
    const r = rgba[i] / 255, g = rgba[i + 1] / 255, b = rgba[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) continue;
    const s = l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
    let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
    h = (h * 60 + 360) % 360;
    if (s > 0.35 && l > 0.15 && l < 0.85) { if (h >= 85 && h <= 160) verde++; else if (h >= 42 && h <= 68) amarelo++; }
  }
  return { verde: n ? verde / n : 0, amarelo: n ? amarelo / n : 0 };
}
/** Colunas vazias à esquerda e à direita da figura (papéis). */
export function margens(idx) {
  let esq = LADO, dir = -1;
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (idx[y * LADO + x]) { if (x < esq) esq = x; if (x > dir) dir = x; }
  return dir < 0 ? { esq: LADO, dir: LADO } : { esq, dir: LADO - 1 - dir };
}
export function criteriosParada(etapa, q, mestreQ, buf = null) {
  const out = [crit(`forma no ${etapa}`, q.ruins.length === 0, q.ruins.join('; ') || null, 'sem falha')];
  const idx = q.quadros[0].idx, a = ancoras(idx, LADO, LADO), n = pernas(idx, LADO, LADO, a);
  out.push(etapa === 'corrida' ? crit('pernas na corrida', n >= LIMITES.galopeMin, n, `≥ ${LIMITES.galopeMin}`) : crit(`pernas no ${etapa}`, n >= LIMITES.pernasParada, n, `≥ ${LIMITES.pernasParada} (as de longe encostam a 96 px)`));
  // virado para a direita: o focinho na metade direita do bbox (um parado saiu virado para a esquerda em 2026-12-04)
  out.push(crit(`virado para a direita no ${etapa}`, !!a.nose && a.nose[0] > a.bbox.x + a.bbox.w / 2, a.nose && a.nose[0], 'focinho na metade direita'));
  // a pose de corrida é o 1º quadro dos dois ciclos: as cores dela viram as dos 24 quadros (o jóquei saiu escuro com uma
  // corrida sem o amarelo e o verde pedidos, padrao-lisa 2026-12-04)
  // a corrida é o 1º quadro dos ciclos: encostada na borda, a cauda sai cortada em todo o galope
  if (etapa === 'corrida') out.push(crit('corrida cabe na tela 128×96', foraDaTela(idx) === 0, foraDaTela(idx), '0 px cortados em cima/embaixo'));
  if (etapa === 'corrida') { const m = margens(idx); out.push(crit('margem da corrida', Math.min(m.esq, m.dir) >= LIMITES.margem, `${m.esq}/${m.dir}`, `≥ ${LIMITES.margem} px dos dois lados`)); }
  if (etapa === 'corrida' && buf) {
    const c = coresPedidas(buf), pct = v => Math.round(v * 1000) / 10;
    out.push(crit('cores da corrida: crina verde', c.verde >= LIMITES.verde, pct(c.verde), `≥ ${LIMITES.verde * 100}%`));
    out.push(crit('cores da corrida: seda amarela', c.amarelo >= LIMITES.amarelo, pct(c.amarelo), `≥ ${LIMITES.amarelo * 100}%`));
  }
  if (mestreQ && etapa !== 'corrida') {
    const v = medidas(idx, LADO, LADO, a), m = medidas(mestreQ, LADO, LADO);
    for (const [nome, x, y] of [['footY', v.footY, m.footY], ['altura', v.altura, m.altura], ['comprimento', v.comprimento, m.comprimento], ['nose.x', v.nose && v.nose[0], m.nose && m.nose[0]]]) {
      const d = x == null || y == null ? null : x - y;
      out.push(crit(`mesmo corpo no ${etapa}: ${nome}`, d != null && Math.abs(d) <= LIMITES.mesmoCorpo, d, `|Δ| ≤ ${LIMITES.mesmoCorpo} px`));
    }
  }
  return out;
}
/**
 * Os cascos desenhados num quadro: grupos (8-vizinhança, 3 px ou mais) do papel 6 (extra: casco e focinho) abaixo do
 * lombo pedido e longe do focinho pedido. Devolve [{ n, x, y }]: o tamanho, o x do meio e a linha de baixo de cada um.
 */
export function cascosGerados(idx, juntas) {
  const visto = new Uint8Array(LADO * LADO), grupos = [];
  const lombo = Math.max(juntas.hips ? juntas.hips[1] : 0, juntas.chest ? juntas.chest[1] : 0), yMin = Math.max(0, Math.round(lombo + 6));
  for (let p = yMin * LADO; p < LADO * LADO; p++) {
    if (idx[p] !== 6 || visto[p]) continue;
    const pilha = [p];
    let n = 0, sx = 0, base = 0;
    visto[p] = 1;
    while (pilha.length) {
      const c = pilha.pop(), cx = c % LADO, cy = (c - cx) / LADO;
      n++; sx += cx; if (cy > base) base = cy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy, v = ny * LADO + nx;
        if (nx < 0 || ny < yMin || nx >= LADO || ny >= LADO || visto[v] || idx[v] !== 6) continue;
        visto[v] = 1; pilha.push(v);
      }
    }
    const g = { n, x: sx / n, y: base };
    if (n >= 3 && !(juntas.muzzle && Math.hypot(g.x - juntas.muzzle[0], g.y - juntas.muzzle[1]) < 12)) grupos.push(g);
  }
  return grupos;
}
const CASCOS = ['far_hind_hoof', 'near_hind_hoof', 'far_front_hoof', 'near_front_hoof'];
/**
 * Critérios de um ciclo (quadros em papéis). kp: as juntas pedidas de cada quadro, em px ({ nome: [x, y] }); com elas
 * entram os dois critérios de fidelidade ao esqueleto (revisão do galope, 2026-12-06: o quadro 11 do cruzeiro do padrão
 * e do esguio saiu num "galope voador", com as patas esticadas longe de onde o esqueleto as pedia recolhidas):
 *   cascos no lugar pedido   todo casco desenhado fica a no máximo LIMITES.casco px de algum casco pedido;
 *   suspensão recolhida      nos quadros que o esqueleto pede sem apoio, os cascos desenhados se espalham por no máximo
 *                            LIMITES.recolhida do comprimento do corpo (a mediana do ciclo).
 * A calibragem (os 6 ciclos de 2026-12-05/06) está no cavalos96-test.mjs.
 */
export function criteriosCiclo(modo, q, kp = null) {
  const out = [crit(`${modo}: forma`, q.ruins.length === 0, q.ruins.slice(0, 3).join('; ') || null, 'sem falha')];
  const qs = q.quadros.map(x => x.idx), as = qs.map(idx => ancoras(idx, LADO, LADO));
  out.push(crit(`${modo}: ${QUADROS} quadros`, qs.length === QUADROS, qs.length, `= ${QUADROS}`));
  const fora = Math.max(...qs.map(foraDaTela));
  out.push(crit(`${modo}: cabe na tela 128×96`, fora <= 2, fora, '≤ 2 px cortados por quadro'));
  const ns = qs.map((idx, i) => pernas(idx, LADO, LADO, as[i]));
  out.push(crit(`${modo}: pernas (todo quadro)`, Math.min(...ns) >= LIMITES.galopeMin, Math.min(...ns), `≥ ${LIMITES.galopeMin}`));
  // suspensão: o casco mais baixo de algum quadro fica ≥ 2 px acima do chão do ciclo (o maior footY)
  const chao = Math.max(...as.map(a => a.footY)), alto = Math.max(...as.map(a => chao - a.footY));
  out.push(crit(`${modo}: suspensão`, alto >= LIMITES.suspensao, alto, `algum quadro ≥ ${LIMITES.suspensao} px acima do chão`));
  // meio ciclo: o quadro i não pode ser quase igual ao i + n/2 (o ciclo de 6 poses repetido duas vezes lê como trote)
  const meia = qs.length >> 1, difs = [];
  for (let i = 0; i < meia; i++) {
    let dif = 0, opa = 0;
    for (let p = 0; p < qs[i].length; p++) { if (qs[i][p] || qs[i + meia][p]) { opa++; if (qs[i][p] !== qs[i + meia][p]) dif++; } }
    difs.push(opa ? dif / opa : 0);
  }
  const menor = Math.min(...difs);
  out.push(crit(`${modo}: metades diferentes`, menor >= LIMITES.metade, Math.round(menor * 1000) / 1000, `diferença ≥ ${LIMITES.metade * 100}% em todo par i, i+${meia}`));
  const ms = qs.map((idx, i) => medidas(idx, LADO, LADO, as[i]));
  const faixa = vs => { const f = vs.filter(v => v != null); return f.length ? Math.max(...f) - Math.min(...f) : null; };
  const vl = faixa(ms.map(m => m.lombo)), vc = faixa(ms.map(m => m.comprimento));
  out.push(crit(`${modo}: lombo`, vl != null && vl <= LIMITES.lombo, vl, `varia ≤ ${LIMITES.lombo} px`));
  out.push(crit(`${modo}: comprimento do corpo`, vc != null && vc <= LIMITES.comprimento, vc, `varia ≤ ${LIMITES.comprimento} px`));
  if (kp && kp.length === qs.length && CASCOS.every(k => kp[0][k])) {
    const chaoPedido = Math.max(...kp.flatMap(o => CASCOS.map(k => o[k][1])));
    const compr = ms.map(m => m.comprimento).filter(v => v > 0).sort((a, b) => a - b), corpo = compr[compr.length >> 1] || 1;
    let longe = 0, quadroLonge = -1, aberto = 0, quadroAberto = -1;
    qs.forEach((idx, i) => {
      const gs = cascosGerados(idx, kp[i]);
      for (const g of gs) {
        const d = Math.min(...CASCOS.map(k => Math.hypot(g.x - kp[i][k][0], g.y - kp[i][k][1])));
        if (d > longe) { longe = d; quadroLonge = i; }
      }
      if (gs.length > 1 && CASCOS.every(k => chaoPedido - kp[i][k][1] >= 1.5)) {
        const xs = gs.map(g => g.x), a = (Math.max(...xs) - Math.min(...xs)) / corpo;
        if (a > aberto) { aberto = a; quadroAberto = i; }
      }
    });
    const r1 = v => Math.round(v * 10) / 10;
    out.push(crit(`${modo}: cascos no lugar pedido`, longe <= LIMITES.casco, quadroLonge < 0 ? 0 : `${r1(longe)} px no quadro ${quadroLonge}`, `todo casco desenhado a ≤ ${LIMITES.casco} px de um casco do esqueleto`));
    out.push(crit(`${modo}: suspensão recolhida`, aberto <= LIMITES.recolhida, quadroAberto < 0 ? 0 : `${Math.round(aberto * 100)} % no quadro ${quadroAberto}`, `cascos espalhados por ≤ ${LIMITES.recolhida * 100} % do corpo nos quadros sem apoio`));
  }
  return out;
}
const falhas = t => (t.criterios || []).filter(c => !c.ok);
// melhor tentativa: a 1ª aprovada; senão a de menos reprovações (forma pesa 3)
export function melhor(tentativas) {
  const comNota = tentativas.filter(t => t.criterios);
  const ok = comNota.find(t => t.ok);
  if (ok) return ok;
  const peso = t => falhas(t).reduce((s, c) => s + (/forma/.test(c.criterio) ? 3 : 1), 0);
  return comNota.slice().sort((a, b) => peso(a) - peso(b))[0] || null;
}

// ---------------------------------------------------------------- limpeza dos ciclos
/**
 * Tira a sombra de chão que o animador desenha sob as patas (receita 2, 2026-12-04): nas 4 linhas de baixo da figura,
 * um trecho opaco com 7 px ou mais de largura é sombra, menos os pixels logo abaixo de uma pata (o casco que pisa na
 * sombra), que descem no máximo 2 linhas. Trabalha no RGBA cru, antes da classificação. Devolve quantos px tirou.
 */
export function tirarSombra(rgba, w, h, { largura = 7, faixa = 4, desce = 2 } = {}) {
  const op = (x, y) => rgba[(y * w + x) * 4 + 3] >= 128;
  let fundo = -1;
  for (let y = h - 1; y >= 0 && fundo < 0; y--) for (let x = 0; x < w; x++) if (op(x, y)) { fundo = y; break; }
  if (fundo < 0) return 0;
  const desceu = new Uint8Array(w);
  let n = 0;
  for (let y = Math.max(1, fundo - faixa + 1); y <= fundo; y++) {
    for (let x = 0; x < w;) {
      if (!op(x, y)) { x++; continue; }
      let f = x;
      while (f < w && op(f, y)) f++;
      if (f - x >= largura) for (let k = x; k < f; k++) {
        if (op(k, y - 1) && desceu[k] < desce) { desceu[k]++; continue; }   // casco pisando na sombra
        rgba[(y * w + k) * 4 + 3] = 0; n++;
      }
      x = f;
    }
  }
  // depois, os pedaços soltos perto do chão (sem ligação com a figura acima da faixa): restos de sombra
  const zona = fundo - faixa - 1, visto = new Uint8Array(w * h);
  for (let y0 = Math.max(0, zona); y0 <= fundo; y0++) for (let x0 = 0; x0 < w; x0++) {
    if (!op(x0, y0) || visto[y0 * w + x0]) continue;
    const pilha = [y0 * w + x0], comp = [];
    let preso = false;
    visto[y0 * w + x0] = 1;
    while (pilha.length) {
      const i = pilha.pop(), x = i % w, y = (i - x) / w;
      comp.push(i);
      if (y < zona) preso = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || visto[ny * w + nx] || !op(nx, ny)) continue;
        visto[ny * w + nx] = 1; pilha.push(ny * w + nx);
      }
    }
    if (!preso && comp.length <= 60) for (const i of comp) { rgba[i * 4 + 3] = 0; n++; }
  }
  return n;
}
/** Registra os quadros na horizontal pela coluna da sela (a mediana do ciclo). Devolve quantos px cada um andou. */
export function registrar(qs) {
  const xs = qs.map(idx => { const a = ancoras(idx, LADO, LADO); return a.saddle ? a.saddle[0] : null; });
  const val = xs.filter(x => x != null).sort((a, b) => a - b);
  if (!val.length) return qs.map(() => 0);
  const alvo = val[val.length >> 1];
  return qs.map((idx, k) => {
    const d = xs[k] == null ? 0 : alvo - xs[k];
    if (!d || Math.abs(d) > 3) return 0;          // deslocamento grande é passada, não tremor
    const novo = new Uint8Array(idx.length);
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) { const nx = x + d; if (nx >= 0 && nx < LADO) novo[y * LADO + nx] = idx[y * LADO + x]; }
    idx.set(novo);
    return d;
  });
}
const distSeg = (px, py, a, b) => {
  const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / l2));
  return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy);
};
/** Patas do lado de longe para a sombra do pelo (papel 2 → 3), perto dos ossos de baixo das pernas de longe. */
export function sombrearLonge(idx, juntas, footY) {
  const segs = [];
  for (const [a, b, c] of [['far_hind_knee', 'far_hind_ankle', 'far_hind_hoof'], ['far_front_elbow', 'far_front_wrist', 'far_front_hoof']]) {
    if (juntas[a] && juntas[b]) segs.push([juntas[a], juntas[b]]);
    if (juntas[b] && juntas[c]) segs.push([juntas[b], juntas[c]]);
  }
  const raio = 2.2 * ESCALA, topo = Math.min(...segs.flat().map(p => p[1])) - 1;
  let n = 0;
  for (let y = Math.max(0, Math.floor(topo)); y <= footY && y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const i = y * LADO + x;
    if (idx[i] !== 2) continue;
    if (segs.some(([a, b]) => distSeg(x, y, a, b) <= raio)) { idx[i] = 3; n++; }
  }
  return n;
}
/** Pixel isolado (nenhum dos 4 vizinhos com o mesmo papel, todos opacos) vira o papel mais comum entre eles. */
export function limparSoltos(idx) {
  let n = 0;
  const copia = Uint8Array.from(idx);
  for (let y = 1; y < LADO - 1; y++) for (let x = 1; x < LADO - 1; x++) {
    const i = y * LADO + x, v = copia[i];
    if (!v || v === 1) continue;
    const viz = [copia[i - 1], copia[i + 1], copia[i - LADO], copia[i + LADO]];
    if (viz.includes(v) || viz.includes(0)) continue;
    const cont = {};
    for (const u of viz) cont[u] = (cont[u] || 0) + 1;
    idx[i] = Number(Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0]); n++;
  }
  return n;
}

/**
 * Quadros repetidos de um ciclo (escolha.json, "repete"): mapa { "<quadro>": <origem> } troca o quadro pela CÓPIA do
 * quadro de origem do mesmo ciclo (como ele está agora, já limpo). Só índices inteiros dentro do ciclo, sem cadeia (a
 * origem não pode ser um quadro que também é trocado); qualquer outra coisa é erro. Devolve os pares aplicados.
 */
export function aplicarRepete(qs, mapa) {
  const pares = Object.entries(mapa || {}).map(([k, v]) => [Number(k), Number(v)]);
  const dentro = i => Number.isInteger(i) && i >= 0 && i < qs.length;
  for (const [para, de] of pares) {
    if (!dentro(para) || !dentro(de) || para === de) throw new Error(`repete: quadro ${para} ← ${de} fora do ciclo de ${qs.length} quadros`);
    if (pares.some(([p]) => p === de)) throw new Error(`repete: o quadro de origem ${de} também é trocado (sem cadeia)`);
  }
  for (const [para, de] of pares) qs[para] = Uint8Array.from(qs[de]);
  return pares.map(([para, de]) => ({ quadro: para, de }));
}

// ---------------------------------------------------------------- finais
/** Grava o molde em `dir`: PNGs em cinza (papel × 25) e o JSON que o build vai ler. */
export function gravarMolde96(dir, chave, est, { seeds, gerado, passada = null }) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (new RegExp(`^molde-${chave}-(galope|esforco)-\\d+\\.png$`).test(f)) fs.unlinkSync(path.join(dir, f));
  const nomes = ['retrato', 'parado', ...est.cruzeiro.map((_, i) => 'galope-' + i), ...est.esforco.map((_, i) => 'esforco-' + i)];
  const idxDe = n => (n === 'retrato' || n === 'parado' ? est[n] : n.startsWith('galope-') ? est.cruzeiro[+n.slice(7)] : est.esforco[+n.slice(8)]);
  const anc = {};
  for (const n of nomes) {
    const idx = recortar(idxDe(n)), { w, h } = TELA;
    fs.writeFileSync(path.join(dir, `molde-${chave}-${n}.png`), encodeGray({ width: w, height: h, data: paraCinza(idx) }));
    anc[n] = ancoras(idx, w, h);
    if (n === 'retrato' || n === 'parado') anc[n].olho = olhoMolde(idx, w, h, anc[n].nose, `${chave}:${n}:96`);
  }
  const linhas = nomes.map(n => `    "${n}": ${JSON.stringify(anc[n])}`).join(',\n');
  const json = {
    estilo: chave, w: TELA.w, h: TELA.h, footY: anc.retrato.footY, frames: est.cruzeiro.length, esforco: est.esforco.length,
    larguraUtil: anc.retrato.bbox.w, metodo: 'esqueleto',
    // passada de projeto (px de arte por quadro): o que o casco de apoio recua no esqueleto pedido de cada ciclo; o jogo
    // a prefere à medida nos pixels (sprites.js, passadaMolde). Só entra o ciclo cujo desenho seguiu o esqueleto
    ...(passada && Object.keys(passada).length ? { passada } : {}),
    limiares: est.tons, seeds, gerado,
  };
  fs.writeFileSync(path.join(dir, `molde-${chave}.json`), JSON.stringify(json, null, 2).replace(/\n}$/, `,\n  "ancoras": {\n${linhas}\n  }\n}\n`));
  return { nomes, anc };
}

// ---------------------------------------------------------------- rodada
function lerJson(arq, padrao) {
  if (!fs.existsSync(arq)) return padrao;
  return JSON.parse(fs.readFileSync(arq, 'utf8'));
}
const gravarJson = (arq, v) => { fs.mkdirSync(path.dirname(arq), { recursive: true }); fs.writeFileSync(arq, JSON.stringify(v, null, 2) + '\n'); };
const rel = p => path.relative(process.cwd(), p).replace(/\\/g, '/');

export async function rodar({ fase, only = null, teto = TETO_PADRAO, gerar = false, reprocessar = false, soParadas = false, log = console.log }) {
  if (!['mestres', 'versoes'].includes(fase)) throw new Error('--fase mestres|versoes');
  const itens = itensDaFase(fase, only);
  if (!itens.length) throw new Error(`nenhum item para --only ${only}`);
  const plano = !gerar && !reprocessar;
  estado.reprocessar = reprocessar;
  const gastoArq = path.join(DIR_NOVOS, 'gasto.json'), critArq = path.join(DIR_NOVOS, 'criterios.json');
  const gasto = lerJson(gastoArq, { geracoes: 0, chamadas: 0, rodadas: [] });
  if (typeof gasto.geracoes !== 'number' || !(gasto.geracoes >= 0)) throw new Error(`${rel(gastoArq)} ilegível: não sigo`);
  const registro = lerJson(critArq, { itens: {} });
  const escolha = lerJson(path.join(DIR_NOVOS, 'escolha.json'), {});
  const rodada = { inicio: new Date().toISOString(), fase, only, geracoes: 0, chamadas: 0 };
  const orc = criarOrcamento(teto, {
    gasto: gasto.geracoes, log,
    aoRegistrar: (ep, g) => { gasto.geracoes += g; gasto.chamadas++; rodada.geracoes += g; rodada.chamadas++; gravarJson(gastoArq, gasto); },
  });
  for (const [ep, c] of Object.entries(CUSTO)) orc.maximo[ep] = c;
  let planejado = 0;
  log(`Lote cavalos96, fase ${fase}: ${itens.length} itens (${itens.map(i => i.chave).join(', ')}); teto ${teto} (já gastos ${fmt(gasto.geracoes)})${plano ? ' — DRY-RUN' : ''}`);
  if (gerar) { estado.redeLiberada = true; await saldo('antes'); }

  // uma chamada (ou o cru que já existe com o mesmo pedido): devolve { json, bufs } ou null no dry-run
  async function chamarOuCru(ep, base, corpo, rotulo, varios) {
    const arq = path.join(DIR_RAW, base + '.json');
    if (fs.existsSync(arq)) {
      const reg = JSON.parse(fs.readFileSync(arq, 'utf8'));
      if (canonico(reg.pedido) !== canonico(semBase64(corpo))) throw new ErroApi(`${rel(arq)} existe com outro pedido: não refaço por cima (mude a seed)`, { fatal: true });
      if (reg.erro) return { erro: reg.erro };
      const bufs = [];
      if (varios) for (let i = 0; fs.existsSync(path.join(DIR_RAW, `${base}-${i}.png`)); i++) bufs.push(fs.readFileSync(path.join(DIR_RAW, `${base}-${i}.png`)));
      else if (fs.existsSync(path.join(DIR_RAW, base + '.png'))) bufs.push(fs.readFileSync(path.join(DIR_RAW, base + '.png')));
      log(`    ${rotulo}: reaproveitado de ${rel(arq)}`);
      return { json: reg.resposta, bufs, cru: true, pedido: reg.pedido };
    }
    if (plano) { planejado += CUSTO[ep]; log(`    ${rotulo}: ${ep} (~${CUSTO[ep]} geração(ões))`); return null; }
    const it = { rotulo, geracoes: 0 };
    let r;
    try {
      r = await pago(orc, ep, it, async () => {
        const post = await chamar('POST', ep, corpo);
        const job = post.background_job_id ? await esperarJob(post.background_job_id) : post;
        return { resultado: job, respostas: [post, job] };
      });
    } catch (e) {
      if (!recuperavel(e)) throw e;
      fs.mkdirSync(DIR_RAW, { recursive: true });
      fs.writeFileSync(arq, JSON.stringify({ endpoint: ep, data: new Date().toISOString(), pedido: semBase64(corpo), erro: e.message }, null, 2) + '\n');
      log(`    ${rotulo}: ERRO ${e.message.slice(0, 200)}`);
      return { erro: e.message };
    }
    const lr = r.last_response || r;
    const imgs = ep === PIXFLUX ? [r.image] : ep === ESTIMA ? [] : quadrosDoJob(r);
    const bufs = imgs.map((im, i) => bufDe(im, `${rotulo} ${i}`));
    fs.mkdirSync(DIR_RAW, { recursive: true });
    const resposta = ep === ESTIMA ? { rig: lr.rig, kind: lr.kind, frames: lr.frames, usage: lr.usage || r.usage } : semBase64(lr);
    fs.writeFileSync(arq, JSON.stringify({ endpoint: ep, data: new Date().toISOString(), pedido: semBase64(corpo), resposta }, null, 2) + '\n');
    if (varios) bufs.forEach((b, i) => fs.writeFileSync(path.join(DIR_RAW, `${base}-${i}.png`), b));
    else if (bufs[0]) fs.writeFileSync(path.join(DIR_RAW, base + '.png'), bufs[0]);
    return { json: resposta, bufs, pedido: semBase64(corpo) };
  }
  // o cru escolhido à mão na folha (novos96/escolha.json): de qualquer receita, sem conferir o pedido nem chamar a API
  function cruFixo(base, varios) {
    // uma opção de uma chamada com várias imagens (estilo: <base>-<k>) tem o JSON da chamada em <base>.json
    const pai = !varios && !fs.existsSync(path.join(DIR_RAW, base + '.json')) && /-\d+$/.test(base) ? base.replace(/-\d+$/, '') : base;
    const arq = path.join(DIR_RAW, pai + '.json');
    if (!fs.existsSync(arq) || !fs.existsSync(path.join(DIR_RAW, base + (varios ? '-0' : '') + '.png'))) throw new ErroApi(`escolha.json aponta ${base}, que não existe em raw96/`, { fatal: true });
    const reg = JSON.parse(fs.readFileSync(arq, 'utf8')), bufs = [];
    if (varios) for (let i = 0; fs.existsSync(path.join(DIR_RAW, `${base}-${i}.png`)); i++) bufs.push(fs.readFileSync(path.join(DIR_RAW, `${base}-${i}.png`)));
    else bufs.push(fs.readFileSync(path.join(DIR_RAW, base + '.png')));
    return { json: reg.resposta, bufs, pedido: reg.pedido, seed: reg.pedido && reg.pedido.seed };
  }

  const res = { ok: 0, reprovados: 0, incompletos: 0, parada: null };
  const finais = {};
  try {
    for (const item of itens) {
      log(`\n== ${item.chave} (seed base ${item.seedBase}${item.mestre ? '' : `; init_image do mestre ${item.chaveMestre}, força ${FORCA_GUIA}`}) ==`);
      const reg = registro.itens[item.chave] = { chave: item.chave, etapas: {}, atualizado: new Date().toISOString() };
      const esc = {};
      const mestreReg = item.mestre ? null : registro.itens[item.chaveMestre];
      const mestreCru = etapa => {
        const e = mestreReg && mestreReg.etapas[etapa] && mestreReg.etapas[etapa].escolhida;
        return e && fs.existsSync(path.join(DIR_RAW, e.base + '.png')) ? fs.readFileSync(path.join(DIR_RAW, e.base + '.png')) : null;
      };
      if (!item.mestre && !plano && !mestreCru('retrato')) { reg.incompleto = `sem o mestre ${item.chaveMestre} em raw96/`; log(`  INCOMPLETO: ${reg.incompleto}`); res.incompletos++; continue; }
      let incompleto = false;
      // imagens paradas
      for (const etapa of ['retrato', 'parado', 'corrida']) {
        const guia = item.mestre ? null : mestreCru(etapa);
        const mestreQ = guia && etapa !== 'corrida' ? classificar([guia], etapa !== 'retrato', `${item.chaveMestre}/${etapa}`, false).quadros[0].idx : null;
        const tentativas = [], fixo = escolha[item.chave] && escolha[item.chave][etapa];
        for (let seed of fixo ? [null] : seedsDe(item, etapa)) {
          const porEstilo = !fixo && item.mestre;
          const base = fixo || `${item.chave}-${etapa}-${porEstilo ? 'estilo-' : ''}s${seed}`;
          const r = fixo ? cruFixo(fixo, false)
            : porEstilo ? await chamarOuCru(ESTILO, base, pedidoEstilo(item, etapa, seed), `${item.chave}/${etapa} estilo seed ${seed}`, true)
            : await chamarOuCru(PIXFLUX, base, pedidoPixflux(item, etapa, seed, guia), `${item.chave}/${etapa} seed ${seed}`, false);
          if (fixo) { seed = r.seed; log(`    ${item.chave}/${etapa}: escolhida à mão (${fixo})`); }
          if (!r) { tentativas.push({ seed, base, planejada: true }); break; }
          if (r.erro || !r.bufs.length) { tentativas.push({ seed, base, ok: false, motivo: r.erro || 'sem imagem' }); continue; }
          let achou = false;
          for (let k = 0; k < r.bufs.length; k++) {
            const b = porEstilo ? `${base}-${k}` : base, rot = porEstilo ? `${seed}#${k}` : `${seed}`;
            let q;
            try { q = classificar([r.bufs[k]], etapa !== 'retrato', `${item.chave}/${etapa}`, etapa === 'corrida'); } catch (e) {
              if (!(e instanceof ErroApi)) throw e;
              tentativas.push({ seed, base: b, ok: false, motivo: e.message }); log(`    ${item.chave}/${etapa} ${rot}: ${e.message}`); continue;
            }
            const t = { seed, base: b, criterios: criteriosParada(etapa, q, mestreQ, r.bufs[k]), _buf: r.bufs[k], _q: q };
            t.ok = t.criterios.every(c => c.ok); tentativas.push(t);
            log(`    ${item.chave}/${etapa} ${rot}: ${t.ok ? 'OK' : 'reprovada: ' + falhas(t).map(c => `${c.criterio} (${c.valor})`).join('; ')}`);
            if (t.ok) achou = true;
          }
          if (achou) break;
        }
        const m = melhor(tentativas);
        reg.etapas[etapa] = { tentativas: tentativas.map(({ _buf, _q, ...t }) => t), escolhida: m ? { seed: m.seed, base: m.base, ok: !!m.ok, ...(fixo ? { manual: true } : {}) } : null };
        if (!m) { if (plano) continue; incompleto = true; break; }
        esc[etapa] = m;
      }
      if (incompleto || plano && !esc.corrida) {
        if (plano) {
          // dry-run: o resto do item só como plano
          planejado += CUSTO[ESTIMA] + 2 * CUSTO[ESQUELETO];
          log(`    ${item.chave}/esqueleto: ${ESTIMA} (~${CUSTO[ESTIMA]})\n    ${item.chave}/cruzeiro: ${ESQUELETO}, ${QUADROS} quadros (~${CUSTO[ESQUELETO]})\n    ${item.chave}/esforco: ${ESQUELETO}, ${QUADROS} quadros (~${CUSTO[ESQUELETO]})`);
        } else { reg.incompleto = 'imagem parada sem tentativa'; res.incompletos++; }
        continue;
      }
      if (soParadas) { gravarJson(critArq, registro); continue; }   // --so-paradas: para conferir o estilo antes dos ciclos
      // esqueleto da pose de corrida
      const baseRig = /-estilo-/.test(esc.corrida.base) ? `${item.chave}-esqueleto-fixo-${esc.corrida.base.slice(item.chave.length + 1)}` : `${item.chave}-esqueleto-fixo-c${esc.corrida.seed}`;
      const rr = await chamarOuCru(ESTIMA, baseRig, pedidoEstima(esc.corrida._buf), `${item.chave}/esqueleto`, false);
      if (!rr) { planejado += 2 * CUSTO[ESQUELETO]; log(`    ${item.chave}/cruzeiro e esforco: ${ESQUELETO}, ${QUADROS} quadros cada (~${2 * CUSTO[ESQUELETO]})`); continue; }
      const nomes = new Set(RIG.rig.map(j => j.name)), q0 = rr && rr.json && Array.isArray(rr.json.frames) && rr.json.frames[0];
      const rig = q0 && q0.length === nomes.size && q0.every(j => nomes.has(j.label)) ? { rig: RIG.rig, frames: rr.json.frames } : null;
      if (!rig || rr.erro) {
        reg.etapas.esqueleto = { ok: false, motivo: rr && (rr.erro || 'o esqueleto não veio com as juntas do rig fixo') }; reg.incompleto = 'esqueleto'; res.incompletos++;
        log(`  INCOMPLETO ${item.chave}: esqueleto (${reg.etapas.esqueleto.motivo})`); continue;
      }
      reg.etapas.esqueleto = { ok: true, base: baseRig, juntas: rig.rig.length };
      // os dois ciclos
      for (const modo of ['cruzeiro', 'esforco']) {
        const tentativas = [], fixo = escolha[item.chave] && escolha[item.chave][modo];
        for (const seed of fixo ? [null] : seedsDe(item)) {
          let s = seed + (modo === 'esforco' ? 50 : 0);
          const pose = /-estilo-/.test(esc.corrida.base) ? `e${esc.corrida.base.split('-s').pop()}` : `c${esc.corrida.seed}`;
          const base = fixo || `${item.chave}-${modo}-${pose}-s${s}`;
          const r = fixo ? cruFixo(fixo, true) : await chamarOuCru(ESQUELETO, base, pedidoCiclo(item, esc.corrida._buf, rig, modo, s), `${item.chave}/${modo} seed ${s}`, true);
          if (fixo) { s = r.seed; log(`    ${item.chave}/${modo}: escolhido à mão (${fixo})`); }
          if (!r) { tentativas.push({ seed: s, base, planejada: true }); break; }
          if (r.erro || !r.bufs.length) { tentativas.push({ seed: s, base, ok: false, motivo: r.erro || 'sem quadros' }); continue; }
          const q = classificar(r.bufs, true, `${item.chave}/${modo}`, true, { semChao: true });
          // as juntas de cada quadro, do próprio pedido (vale para um cru de outra receita, com outro movimento)
          const kp = (r.pedido && r.pedido.keypoints || []).map(f => Object.fromEntries(f.map(j => [j.label, [j.x * LADO, j.y * LADO]])));
          const t = { seed: s, base, criterios: criteriosCiclo(modo, q, kp), _bufs: r.bufs, _kp: kp };
          t.ok = t.criterios.every(c => c.ok); tentativas.push(t);
          log(`    ${item.chave}/${modo} seed ${s}: ${t.ok ? 'OK' : 'reprovado: ' + falhas(t).map(c => `${c.criterio} (${c.valor})`).join('; ')}`);
          if (t.ok) break;
        }
        const m = melhor(tentativas);
        reg.etapas[modo] = { tentativas: tentativas.map(({ _bufs, _kp, ...t }) => t), escolhida: m ? { seed: m.seed, base: m.base, ok: !!m.ok, ...(fixo ? { manual: true } : {}) } : null };
        if (m) esc[modo] = m;
      }
      if (!esc.cruzeiro || !esc.esforco) { reg.incompleto = 'ciclo sem tentativa'; res.incompletos++; continue; }
      // finais: os papéis de cada geração; os dois ciclos juntos num grupo só (mesma 1ª imagem: os mesmos tons)
      const retrato = classificar([esc.retrato._buf], false, `${item.chave}/retrato`, false);
      const parado = classificar([esc.parado._buf], true, `${item.chave}/parado`, false);
      const ciclos = classificar([...esc.cruzeiro._bufs, ...esc.esforco._bufs], true, `${item.chave}/ciclos`, true, { semChao: true });
      const nc = esc.cruzeiro._bufs.length, cr = ciclos.quadros.slice(0, nc).map(q => q.idx), ef = ciclos.quadros.slice(nc).map(q => q.idx);
      const limpeza = { registro: [], longe: 0, soltos: 0 };
      for (const [modo, qs] of [['cruzeiro', cr], ['esforco', ef]]) {
        limpeza.registro.push(...registrar(qs));
        const px = esc[modo]._kp.length === qs.length ? esc[modo]._kp : cicloGalope(rig.frames[0], modo, qs.length, LADO, { px96: 1 }).px;
        const chao = Math.max(...qs.map(idx => ancoras(idx, LADO, LADO).footY));
        qs.forEach((idx, i) => { limpeza.longe += sombrearLonge(idx, px[i], chao); limpeza.soltos += limparSoltos(idx); });
      }
      // quadros repetidos pedidos no escolha.json (depois da limpeza: a cópia é do quadro pronto)
      const rep = escolha[item.chave] && escolha[item.chave].repete;
      for (const [modo, qs] of [['cruzeiro', cr], ['esforco', ef]]) {
        const feitos = aplicarRepete(qs, rep && rep[modo]);
        if (!feitos.length) continue;
        (limpeza.repete = limpeza.repete || {})[modo] = feitos;
        log(`    ${item.chave}/${modo}: ${feitos.map(f => `quadro ${f.quadro} = cópia do ${f.de}`).join(', ')} (escolha.json, repete)`);
      }
      const g = gravarMolde96(DIR_NOVOS, item.chave, { retrato: retrato.quadros[0].idx, parado: parado.quadros[0].idx, cruzeiro: cr, esforco: ef, tons: { retrato: retrato.tons, parado: parado.tons, ciclos: ciclos.tons } }, {
        seeds: { retrato: esc.retrato.seed, parado: esc.parado.seed, corrida: esc.corrida.seed, cruzeiro: esc.cruzeiro.seed, esforco: esc.esforco.seed }, gerado: HOJE,
        // a passada de projeto sai dos esqueletos do próprio pedido (vale para um cru de qualquer receita), e só do
        // ciclo que passou em "cascos no lugar pedido": num desenho que fugiu do esqueleto ela não vale
        passada: Object.fromEntries([['galope', esc.cruzeiro], ['esforco', esc.esforco]]
          .filter(([, m]) => m._kp.length && m.criterios.some(c => /cascos no lugar pedido/.test(c.criterio) && c.ok))
          .map(([n, m]) => [n, passadaDosQuadros(m._kp)]).filter(([, v]) => v > 0)),
      });
      reg.final = true; reg.limpeza = limpeza;
      reg.ok = ETAPAS.every(e => e === 'esqueleto' ? reg.etapas.esqueleto.ok : reg.etapas[e].escolhida && reg.etapas[e].escolhida.ok);
      if (reg.ok) res.ok++; else res.reprovados++;
      finais[item.chave] = { retrato: retrato.quadros[0].idx };
      log(`  gravado ${rel(path.join(DIR_NOVOS, `molde-${item.chave}.json`))} (+ ${g.nomes.length} PNGs; limpeza: ${limpeza.longe} px de pata de longe, ${limpeza.soltos} soltos)`);
      gravarJson(critArq, registro);
    }
  } catch (e) {
    if (!(e instanceof TetoAtingido) && !(e instanceof ErroApi && e.fatal)) throw e;
    res.parada = e instanceof TetoAtingido ? `TETO: ${e.message}` : `ERRO FATAL: ${e.message}`;
    log('\n' + res.parada);
  }
  if (!plano) {
    if (fase === 'mestres') {
      const m = p => finais[`${p}-lisa`] && { w: LADO, h: LADO, retrato: finais[`${p}-lisa`].retrato };
      if (m('padrao')) registro.portes = criterioPortes({ esguio: m('esguio'), padrao: m('padrao'), robusto: m('robusto') });
      for (const c of registro.portes || []) log(`  ${c.ok ? 'ok ' : 'NÃO'} ${c.criterio}: ${c.valor} (${c.limite})`);
    }
    rodada.fim = new Date().toISOString(); rodada.parada = res.parada;
    if (rodada.chamadas) { gasto.rodadas.push(rodada); gravarJson(gastoArq, gasto); }
    gravarJson(critArq, registro);
  }
  if (gerar) await saldo('depois');
  log(plano ? `\nDRY-RUN: ~${planejado} gerações na 1ª seed de cada etapa (até ${planejado * TENTATIVAS} se todas reprovarem)` : `\nResumo: ${res.ok} aprovados, ${res.reprovados} com critério reprovado (ficou o melhor), ${res.incompletos} incompletos; gasto da rodada ${fmt(rodada.geracoes)} (total ${fmt(gasto.geracoes)})`);
  return res;
}

// ---------------------------------------------------------------- linha de comando
const ehPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ehPrincipal) {
  const a = process.argv.slice(2), val = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (val('--tentativas-ciclo')) ajuste.tentativasCiclo = Number(val('--tentativas-ciclo'));
  if (val('--tentativas-estilo')) ajuste.tentativasEstilo = Number(val('--tentativas-estilo'));
  if (val('--seed-ciclo')) {
    ajuste.seedCiclo = Number(val('--seed-ciclo'));
    if (!Number.isInteger(ajuste.seedCiclo) || ajuste.seedCiclo < 1) throw new Error('--seed-ciclo N (inteiro)');
    if (!val('--only') || !/-/.test(val('--only'))) throw new Error('--seed-ciclo só com --only <porte>-<estilo> (uma seed por item)');
  }
  rodar({ fase: val('--fase'), only: val('--only'), teto: Number(val('--teto') || TETO_PADRAO), gerar: a.includes('--gerar'), reprocessar: a.includes('--reprocessar'), soParadas: a.includes('--so-paradas') })
    .then(r => { process.exitCode = r.parada || r.incompletos ? 1 : 0; })
    .catch(e => { console.error(e.stack || e.message); process.exitCode = 2; });
}
