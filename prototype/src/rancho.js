/*
 * MMORPG Horse — o Rancho (etapa 2, A4), a tela que abre o jogo (prototype/src/rancho.js). Spec
 * docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md §4, §4a (20/12), §5, §7 e §9a; plano
 * docs/superpowers/plans/2026-12-20-rancho-a4.md. Maquete: docs/superpowers/specs/anexos/2026-12-20-rancho-a4-previa/.
 *
 * Só apresentação: sem estado do jogo, sem regra, sem Math.random (o "acaso" do desenho é um hash fixo). Mesma entrada,
 * mesmos pixels e mesmos lugares. O jogo (game.js) monta o resumo do estado e decide o que cada botão abre.
 *
 * Metade pura (o Node faz require; sem document):
 *   Rancho.ORDEM             a ordem fixa do balão "Próximo" (§4a): corrida terminada, sala aberta, recompensa do dia,
 *                            prêmio no baú, pontos livres, revanche do líder e, sem nada disso, "correr".
 *   Rancho.DA_A_VEZ          os ids que, depois de vistos nesta abertura do jogo, dão a vez ao seguinte (D11).
 *   Rancho.proximo(e, vistos) -> { id, alvo, frase, botao, sr }
 *                            e = { corrida, sala, diaria, bau: bool, pontos: { nome, n } | null, revanche: bool }: o resumo
 *                            do estado, que o jogo monta só lendo. vistos: ids já visitados (opcional); só os de DA_A_VEZ
 *                            são pulados. alvo: o prédio onde acende o selo "!" (D12; vazio em "correr"). frase: até 4
 *                            palavras, o nome do cavalo cortado em 12 caracteres; sr: "Próximo: " e a frase inteira, com o
 *                            nome completo (o leitor de tela). Nenhum texto diz colocação, prêmio nem adversário.
 *   Rancho.pendentes(e)      todos os ids ligados, na ordem, sem olhar os vistos (os pontos das abas e o estado de cada
 *                            prédio no nome acessível dele).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rancho = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- metade pura: o balão "Próximo" ---------- */
  var ORDEM = Object.freeze(['corrida', 'sala', 'diaria', 'bau', 'pontos', 'revanche', 'correr']);
  var DA_A_VEZ = Object.freeze(['bau', 'pontos', 'revanche']);
  // o que o balão diz em cada estado: o prédio do selo, a frase e o botão (spec §4a; a frase do pontos leva o nome)
  var TEXTO = {
    corrida: ['pista', 'Sua corrida terminou!', 'Ver'],
    sala: ['pista', 'Sua sala está aberta', 'Voltar'],
    diaria: ['diaria', 'Recompensa do dia!', 'Abrir'],
    bau: ['treino', 'Tem prêmio no baú!', 'Abrir'],
    pontos: ['estabulo', null, 'Usar'],
    revanche: ['expedicao', 'Revanche do líder hoje', 'Ir'],
    correr: ['', 'Hora de correr!', 'Correr']
  };
  var NOME_MAX = 12;
  function ligado(e, id) { return id === 'pontos' ? !!(e.pontos && e.pontos.n > 0) : !!e[id]; }
  function pendentes(e) {
    var out = [];
    e = e || {};
    for (var i = 0; i < ORDEM.length - 1; i++) if (ligado(e, ORDEM[i])) out.push(ORDEM[i]);
    return out;
  }
  function pontosFrase(nome, n) {
    var curto = nome.length > NOME_MAX ? nome.slice(0, NOME_MAX) + '…' : nome;
    return { frase: curto + ': ' + n + (n === 1 ? ' ponto livre' : ' pontos livres'), sr: nome + ': ' + n + (n === 1 ? ' ponto livre' : ' pontos livres') };
  }
  function proximo(e, vistos) {
    e = e || {};
    var pula = {}, id = 'correr', i;
    (vistos || []).forEach(function (v) { if (DA_A_VEZ.indexOf(v) >= 0) pula[v] = true; });
    for (i = 0; i < ORDEM.length - 1; i++) if (!pula[ORDEM[i]] && ligado(e, ORDEM[i])) { id = ORDEM[i]; break; }
    var t = TEXTO[id], frase = t[1], sr = t[1];
    if (id === 'pontos') { var p = pontosFrase(String(e.pontos.nome || ''), e.pontos.n); frase = p.frase; sr = p.sr; }
    return { id: id, alvo: t[0], frase: frase, botao: t[2], sr: 'Próximo: ' + sr };
  }

  return {
    ORDEM: ORDEM,
    DA_A_VEZ: DA_A_VEZ,
    proximo: proximo,
    pendentes: pendentes
  };
}));
