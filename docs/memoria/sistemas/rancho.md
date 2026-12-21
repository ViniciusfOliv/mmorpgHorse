# Rancho (a 1ª aba, etapa 2 A4)

Spec `docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md` §4a; plano `docs/superpowers/plans/2026-12-20-rancho-a4.md`.
O Rancho só lê o estado: nada nele grava o save nem sorteia.

## Como a tela é montada
- **Layout puro** (`Rancho.layout`, `rancho.js`; roda no Node). Dois moldes: retrato (270 × 545, celular, balão
  embaixo) e paisagem (540 × 400, PC e tablet, balão no alto à direita). Encaixe na cena W × H: centrado e encolhido só
  quando falta largura; preso embaixo e encolhido só quando falta altura, cortando primeiro o céu. Devolve os prédios
  (toque, que cobre o desenho e a placa; placa; âncora), os cavalos (até 3; `Rancho.escalas` dá o tamanho inteiro), a
  plaquinha, o balão e o cartão da Diária. O balão reserva a altura real (o botão de 44 px de CSS).
- **Regras e travas:** `prototype/tools/rancho-casos.mjs` (regras a–h, os tamanhos medidos no jogo) e `RANCHO_TRAVA`
  no `rancho-test.mjs` (os 3 tamanhos de referência). Mudou o layout de propósito: regerar a trava e dizer por quê.
- **Assado** (`Rancho.assa`): céu, nuvens, fundo, frente (só a faixa com desenho), luz e as peças que mexem, numa grade
  fina quando `k` é par. Cache de 2 cenas; a cena do mesmo tamanho assada antes das imagens sai quando chega a completa.
  Sprites só da última cena; layouts com teto de 12.
- **Quadro** (`Rancho.cena`): o céu de 1× ampliado (sem camada do aparelho, V4), o fundo e a frente do tamanho do
  aparelho (`camadasDe`), a vida, os cavalos num vão recortado e as carinhas. `Rancho.solta()` ao sair da tela.
- **No jogo** (`game.js`): `ranchoMedidas` (a cena entre o cabeçalho e a barra; mínimo 340 de arte em pé e 280 em
  paisagem: abaixo disso a página rola, `app-rancho-rola`), `drawRancho`, `ranchoPoe` (os botões e o balão sobre o
  canvas), `ranchoAbre` e `ranchoProximoToque` (cada toque confere o estado de novo). O laço vivo mede em `ambMs.rancho`.

## Números (2026-12-20)
- Memória da 1ª tela a 360 × 780 @3: 13,98 MB (teto 16, guia §9), a cena assada mais as camadas do aparelho.
- Quadro: 0,15 ms por quadro a 60 q/s (teto 2). Palavras na 1ª tela: 17 a 19 (meta 20).

## Testes
`node prototype/tools/rancho-test.mjs` (balão, layout, trava) e os blocos `rancho-cena`, `rancho-barra`,
`rancho-chegadas`, `rancho-predios`, `rancho-proximo`, `rancho-diaria` e `rancho-metas` do `ui-test.mjs`.

## Pendente
- O jogo abre no Rancho: duas ferramentas de arte fora do `check.sh` ainda esperam `#t-estabulo` ao abrir
  (`arte-telas-previa.mjs`, `prancha-etapa0.mjs`). O `conta-referencia.mjs` já foi acertado.
