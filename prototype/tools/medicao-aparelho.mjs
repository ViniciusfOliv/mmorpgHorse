// T17 — Medidor de desempenho no aparelho (linha de base; não muda o jogo).
// Pega o jogo.html de produção como está e cola, logo depois do <title>, um medidor pequeno: tempo até a primeira
// pintura e até a 1ª tela do jogo, e os quadros por segundo de cada corrida (enquanto a tela de corrida estiver aberta).
// Um chip no canto mostra o andamento; tocando nele, o painel mostra o resultado e o botão "Copiar resultado".
//   node prototype/tools/medicao-aparelho.mjs                    -> grava em <pasta temporária>/galope-medicao/jogo-medicao.html
//   node prototype/tools/medicao-aparelho.mjs --saida X.html     -> grava em X.html
//   node prototype/tools/medicao-aparelho.mjs --arquivo Y.html   -> mede outro build (padrão: prototype/dist/jogo.html)
// Nunca grava em prototype/dist/ (o dist só sai do build). Publicado como artefato à parte, o medidor tem armazenamento
// próprio: o save do jogo de sempre não é tocado (o progresso entra pelo código de progresso do T7).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const DIST = resolve(AQUI, '..', 'dist')

function arg(nome, padrao) {
  const i = process.argv.indexOf(nome)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao
}

// O medidor (ES5, como o jogo). Tudo dentro de uma função; só expõe window.__medicao (leitura, para conferir aqui).
const MEDIDOR = String.raw`<script>
(function () {
  'use strict';
  if (!window.performance || !window.requestAnimationFrame) return;
  var M = { inicio: performance.now(), fcp: null, primeiraTela: null, carregou: null, corridas: [], atual: null };
  window.__medicao = M;
  var LENTO = 1000 / 30 + 0.5, TRAVADA = 50, PAUSA = 1000;   // ms; acima de PAUSA = aba escondida, não conta

  try {
    new PerformanceObserver(function (l) {
      l.getEntries().forEach(function (e) { if (e.name === 'first-contentful-paint') M.fcp = e.startTime; });
    }).observe({ type: 'paint', buffered: true });
  } catch (e) {}
  window.addEventListener('load', function () { M.carregou = performance.now(); });

  function telaPronta() {
    var t = document.getElementById('tela');
    if (!t) return false;
    for (var c = t.firstElementChild; c; c = c.nextElementSibling) if (c.tagName !== 'NOSCRIPT') return true;
    return false;
  }
  function emCorrida() {
    var a = document.getElementById('app');
    return !!(a && a.classList.contains('app--corrida'));
  }
  function fecha() {
    var c = M.atual; M.atual = null;
    if (!c || c.dt.length < 10) return;
    var o = c.dt.slice().sort(function (a, b) { return a - b; });
    var soma = 0, lentos = 0, travadas = 0;
    for (var i = 0; i < o.length; i++) { soma += o[i]; if (o[i] > LENTO) lentos++; if (o[i] > TRAVADA) travadas++; }
    function p(q) { return o[Math.min(o.length - 1, Math.floor(q * o.length))]; }
    M.corridas.push({ segundos: soma / 1000, quadros: o.length, fps: o.length / (soma / 1000), mediana: p(0.5),
      p95: p(0.95), p99: p(0.99), pior: o[o.length - 1], lentos: lentos, travadas: travadas, pausas: c.pausas, cavalos: null });
  }

  var ultimo = null, chip = null, ultChip = 0;
  function quadro(t) {
    if (M.primeiraTela === null && telaPronta()) M.primeiraTela = t;   // 1º quadro com a tela do jogo já montada
    var dt = ultimo === null ? null : t - ultimo;
    ultimo = t;
    if (emCorrida()) {
      if (!M.atual) M.atual = { dt: [], pausas: 0, desde: t };
      else if (dt !== null) { if (dt > PAUSA) M.atual.pausas++; else M.atual.dt.push(dt); }
    } else if (M.atual) fecha();
    else {   // na tela do resultado: quantos cavalos correram (as linhas da "Ordem de chegada")
      var u = M.corridas[M.corridas.length - 1];
      if (u && u.cavalos === null) {
        var linhasTab = document.querySelectorAll('[aria-labelledby="t-chegada"] tbody tr');
        if (linhasTab.length) u.cavalos = linhasTab.length;
      }
    }
    if (chip && t - ultChip > 500) { ultChip = t; chip.textContent = textoChip(); }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  function ms(v) { return v === null || v === undefined ? '—' : Math.round(v) + ' ms'; }
  function s1(v) { return (Math.round(v * 10) / 10).toString().replace('.', ','); }
  // a 1ª tela aparece quando o jogo já a montou e o navegador já pintou (o que vier por último)
  function visivel() {
    if (M.primeiraTela === null) return null;
    return M.fcp === null ? M.primeiraTela : Math.max(M.fcp, M.primeiraTela);
  }
  function textoChip() {
    var c = M.atual;
    if (c && c.dt.length > 20) {
      var ult = c.dt.slice(-30), soma = 0;
      for (var i = 0; i < ult.length; i++) soma += ult[i];
      return '📏 corrida ' + Math.round(ult.length / (soma / 1000)) + ' q/s';
    }
    var v = visivel();
    return '📏 1ª tela ' + (v === null ? '…' : s1(v / 1000) + ' s') +
      (M.corridas.length ? ' · ' + M.corridas.length + ' corrida(s)' : '');
  }
  function resultado() {
    var n = navigator, sc = window.screen || {}, nav = null, linhas = [];
    try { nav = performance.getEntriesByType('navigation')[0] || null; } catch (e) {}
    linhas.push('Medidor T17 — Galope Elemental');
    linhas.push('Quando: ' + new Date().toISOString());
    linhas.push('Tela: ' + sc.width + '×' + sc.height + ' (janela ' + innerWidth + '×' + innerHeight + '), densidade ' +
      (window.devicePixelRatio || 1) + ', núcleos ' + (n.hardwareConcurrency || '?') + ', memória ' +
      (n.deviceMemory ? n.deviceMemory + ' GB' : '?') + ', rede ' + ((n.connection && n.connection.effectiveType) || '?'));
    linhas.push('Navegador: ' + n.userAgent);
    if (nav) linhas.push('Página: ' + s1((nav.decodedBodySize || 0) / 1048576) + ' MB, transferida ' +
      s1((nav.transferSize || 0) / 1048576) + ' MB (0 = veio do cache)');
    linhas.push('1ª tela visível: ' + ms(visivel()) + ' (jogo montou a tela: ' + ms(M.primeiraTela) +
      '; 1ª pintura: ' + ms(M.fcp) + ')');
    linhas.push('Página carregada: ' + ms(M.carregou));
    if (!M.corridas.length && !M.atual) linhas.push('Corridas: nenhuma medida ainda (abra uma corrida e deixe até o fim).');
    M.corridas.forEach(function (c, i) {
      linhas.push('Corrida ' + (i + 1) + ' (' + (c.cavalos ? c.cavalos + ' cavalos' : 'cavalos: ?') + '): ' + s1(c.segundos) + ' s · ' + c.quadros + ' quadros · média ' + s1(c.fps) +
        ' q/s · mediana ' + s1(c.mediana) + ' ms · p95 ' + s1(c.p95) + ' ms · p99 ' + s1(c.p99) + ' ms · pior ' +
        Math.round(c.pior) + ' ms · lentos (>33 ms) ' + c.lentos + ' · travadas (>50 ms) ' + c.travadas +
        (c.pausas ? ' · pausas (aba escondida) ' + c.pausas : ''));
    });
    if (M.atual) linhas.push('(uma corrida ainda está aberta: ela entra quando a tela de corrida fechar)');
    return linhas.join('\n');
  }

  function monta() {
    var st = 'position:fixed;left:6px;bottom:calc(6px + env(safe-area-inset-bottom,0px));z-index:2147483647;' +
      'font:12px/1.3 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.78);border-radius:8px;';
    chip = document.createElement('button');
    chip.type = 'button';
    chip.setAttribute('aria-label', 'Medidor de desempenho');
    chip.style.cssText = st + 'border:0;padding:4px 8px;';
    chip.textContent = textoChip();
    var painel = document.createElement('div');
    painel.style.cssText = st + 'right:6px;padding:8px;display:none;max-height:70vh;overflow:auto;';
    var pre = document.createElement('textarea');
    pre.readOnly = true;
    pre.style.cssText = 'width:100%;box-sizing:border-box;height:40vh;font:11px/1.3 monospace;color:#fff;' +
      'background:#111;border:1px solid #555;border-radius:4px;';
    var nota = document.createElement('div');
    nota.style.cssText = 'margin:4px 0;';
    function botao(txt, fn) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = txt;
      b.style.cssText = 'margin:6px 6px 0 0;padding:6px 10px;font:inherit;border-radius:6px;border:0;';
      b.addEventListener('click', fn);
      return b;
    }
    function atualiza() { pre.value = resultado(); }
    painel.appendChild(pre);
    painel.appendChild(nota);
    painel.appendChild(botao('Copiar resultado', function () {
      atualiza();
      function manual() { pre.focus(); pre.select(); nota.textContent = 'Copie o texto selecionado.'; }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(pre.value).then(function () { nota.textContent = 'Copiado.'; }, function () {
            pre.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
            if (ok) nota.textContent = 'Copiado.'; else manual();
          });
        } else { pre.select(); if (document.execCommand('copy')) nota.textContent = 'Copiado.'; else manual(); }
      } catch (e) { manual(); }
    }));
    painel.appendChild(botao('Atualizar', atualiza));
    painel.appendChild(botao('Fechar', function () { painel.style.display = 'none'; chip.style.display = ''; }));
    chip.addEventListener('click', function () {
      atualiza(); nota.textContent = ''; painel.style.display = ''; chip.style.display = 'none';
    });
    document.body.appendChild(chip);
    document.body.appendChild(painel);
  }
  if (document.body) monta(); else document.addEventListener('DOMContentLoaded', monta);
})();
</script>
`

const origem = resolve(arg('--arquivo', join(DIST, 'jogo.html')))
const saida = resolve(arg('--saida', join(tmpdir(), 'galope-medicao', 'jogo-medicao.html')))
if (saida.startsWith(DIST + sep)) { console.error('medicao-aparelho: não grava em prototype/dist/ (o dist só sai do build)'); process.exit(1) }

const html = readFileSync(origem, 'utf8')
const fimTitulo = html.indexOf('</title>')
if (fimTitulo < 0) { console.error('medicao-aparelho: não achei o <title> em ' + origem); process.exit(1) }
const corte = fimTitulo + '</title>'.length
const medido = html.slice(0, corte).replace('Galope Elemental</title>', 'Galope Elemental · medição</title>') +
  '\n' + MEDIDOR + html.slice(corte)
mkdirSync(dirname(saida), { recursive: true })
writeFileSync(saida, medido)
console.log('medidor gravado em ' + saida + ' (' + (Buffer.byteLength(medido) / 1048576).toFixed(2) + ' MB; jogo de ' + origem + ')')
