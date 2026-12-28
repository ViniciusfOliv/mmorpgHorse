# Estado do projeto

Regra das duas memórias: fatos do projeto (estado, pendências, decisões, links de artefato, lições técnicas) ficam
aqui em `docs/memoria/`, porque a nuvem só enxerga o que foi commitado. A memória automática do Claude guarda só como
o Vinicius quer trabalhar e ponteiros curtos. Nada de diário de commits: isso já está no git (`git log`).

Só o presente, com menos de 100 linhas. O histórico até 2026-12-15 está inteiro em
`docs/memoria/historico/ESTADO-ate-2026-12-15.md`. Decisões ficam em `decisoes.md`, com um índice no topo.

## Fase atual (conferido com o git em 2026-12-20)
- Protótipo, Fase 2 (visual). Plano em `docs/superpowers/specs/2026-11-29-fase-2-design.md`. V1 a V7 estão na
  `main`, junto com a arte mais rica, as pelagens, a foto de chegada, o Estábulo E1, a felicidade e o Estábulo em
  pasto com a barra de fichas (merge `b53ba106`, 2026-12-18). Fila da Fase 2: Rancho etapa 2, entrada do jogo (pronta no ramo), V8 (som)
  e V9 (tutorial).
- Organização do Claude Code: os blocos A (travas), B (CLAUDE.md enxuto), C (memória única) e D (skills
  `/revisao-visual`, `/publicar-jogo`, `/fechar-ticket` e o `REVIEW.md`) estão na `main` e no GitHub.
- CI da `main` vermelho em `1685d93f` (merge do Rancho A4, run #42) pelo `afk-abrir` e pela troca `rancho` do
  `fluidez`. Conserto no ramo `fix/ci-rancho` (2026-12-21, sem push): o teste do treino espera a largada ao vivo, e o
  `fluidez` e o `largada-engasgo` medem a CPU sem o freio do Chromium, que no Linux conta como CPU (decisoes.md,
  2026-12-21). Se o CI falhar, o motivo sai como anotação pública (`scripts/anota-falha.sh`), sem login; no `fluidez`,
  com a tabela de todas as trocas.
- Ainda medem em tempo de relógio e falham com a máquina carregada: os blocos `ambiente` e `expedicao-mapa`
  (check.sh local de 2026-12-20). Próximo conserto de testes: passar os dois para tempo de CPU.

## Ramos abertos
- Faxina em 2026-12-18: só a `main` local; no GitHub ficam `claude/nifty-newton-e8u133` (arte paga, D6) e
  `claude/salas-economia` (referência). O detalhe do pasto está em
  `.superpowers/sdd/2026-12-15-estabulo-pasto/progress.md` e em `decisoes.md`.
- Testes rápidos na `main` desde 2026-12-20 (ramo `chore/testes-rapidos`): `largada-engasgo` mede tempo de CPU,
  `UI_SO` só regrava os blocos escolhidos e a interface roda em paralelo (`check.sh` ~18 min).
- `.claude/launch.json` e `prototype/tools/servir-dist.mjs` (servidor de teste da prévia) commitados em `0b7ac7de`.

## Próximos passos, em ordem
1. Rancho, etapa 2 (A4), na `main` desde `1685d93f`: plano aprovado em 2026-12-20 (`docs/superpowers/plans/2026-12-20-rancho-a4.md`, ramo
   `feat/rancho-a4`, sem push; prévia em `docs/superpowers/specs/anexos/2026-12-20-rancho-a4-previa/`). Tarefas 1 a 14
   feitas: a revisão do Fable (Tarefa 11) com as decisões V1 a V4 aceitas, os bloqueios B1 a B3 e os consertos C1 a C13,
   a trava do layout, o GDD e as capturas oficiais regravadas. Sistema em `docs/memoria/sistemas/rancho.md`. Falta o
   sim do Vinicius para o push, o merge na `main` e a publicação dos dois artefatos (Tarefa 14, Passo 7).
2. Entrada do jogo, prioridade 1 (Entrada P1): pronta no ramo `feat/entrada-p1`, sem push (plano
   `docs/superpowers/plans/2026-12-20-entrada-p1.md`, Tarefas 1 a 15; decisões D1 a D15 e V1 a V7 em `decisoes.md`;
   GDD §8.1). Capturas oficiais regravadas de propósito (40), `check.sh` verde. Cinco ficaram de fora, à espera de
   decisão, porque mudaram por causa aprovada mas fora da lista do plano: `final-03`, `final-10` e `final-11` (o chip
   da sala aberta, D9) e `final-19-tracado` e `final-desktop-tracado` (a sala nova, D7/D8). Falta o sim do Vinicius
   para o push, o PR, o merge na `main` e a publicação dos dois artefatos. Ficou para a prioridade 2:
   - o número da raia sobre placa escura, com a seda de moldura (hoje as sedas vermelha e rosa são exceção de contraste);
   - a aba Correr em telas baixas (a 360 × 640 e 320 × 568, "Procurar corrida" fica fora da 1ª tela);
   - o estado "medindo" no botão Treinar;
   - "Primeiros passos" (a lista de passos do novato);
   - já existiam na `main`: a coluna "Prêmio" cortada na chegada a 360 px e o logo cortado no cabeçalho com Ouro de 4
     dígitos na densidade 2.
3. Ficha do cavalo (refino): o Vinicius escolheu a **proposta A, pasto com gaveta**, e aprovou F2 a F12 na recomendação
   (2026-12-21; `decisoes.md`). Nada no jogo ainda. Falta ele aprovar o plano de implementação; depois, implementação
   (Opus) e revisão (Fable). Estudo em `docs/superpowers/specs/anexos/2026-12-21-ficha-cavalo-previa/estudo.md`; prévia em
   https://claude.ai/artifact/CpaooDYmADFreQoFLAGJSM (ramo `claude/ficha-cavalo-cff779`, sem push). O Haras está em estudo em
   paralelo, com a mesma linguagem.
   Expedição e ginásios (**proposta A, Ilha viva**; plano `docs/superpowers/plans/2026-12-24-expedicao-ilha-viva.md`): Entrega 1 (o desafio) na `main` desde `180328e6`. Entrega 2 (o mapa, a trilha, o Treino, o Bestiário e a Forja; Tarefas 9 a 18) pronta no ramo `feat/expedicao-mundo`, sem push; sistema em `docs/memoria/sistemas/expedicao.md`. Falta o Vinicius: testar num Android de verdade (o "voltar" com a gaveta aberta; a fluidez da ilha) e o sim para push, PR, merge e publicação.
   Loja e Mochila (refino): estudo pronto em `docs/superpowers/specs/2026-12-28-loja-mochila-estudo.md`, com a prévia em `anexos/2026-12-28-loja-mochila-previa/` (ramo `claude/estudo-loja-mochila-2f893a`, sem push). O Vinicius escolheu a proposta B (vitrine e grade, 2026-12-28). Plano em `docs/superpowers/plans/2026-12-28-loja-mochila-vitrine-e-grade.md`: duas entregas (Mochila, Tarefas 1 a 8; Loja, 9 a 15). Falta o sim dele ao plano e às decisões L2 a L11 (a L4 é de regra, à parte); nada implementado.
4. V8, o som. O Vinicius decide quais sons, se saem de código ou de geração paga e onde fica o controle.
5. V9, o tutorial.

## Pendências do Vinicius
- Sim para o merge e o envio de cada ramo pronto.
- Refino do Haras (proposta A): PR https://github.com/ViniciusfOliv/mmorpgHorse/pull/2, ramo `claude/haras-refino-cb67f8`, já
  com a `main` (a ficha do cavalo) e uma gaveta só para as duas telas; sistema e achados menores em
  `docs/memoria/sistemas/haras.md`. Falta ele: o sim para o merge; testar num Android o "voltar" duas vezes com a gaveta aberta.
- Testes instáveis no `check.sh` daqui (passam sozinhos): `entrada-metas` (M11), `fluxo` (espera de 60 s) e a chuva do `fx-test`.
- Ficha do cavalo (plano `docs/superpowers/plans/2026-12-21-ficha-cavalo-pasto-gaveta.md`; como a tela é:
  `docs/memoria/sistemas/ficha.md`): pronta no ramo `claude/ficha-cavalo-cff779`, sem push, com as dez decisões da revisão
  visual aplicadas e a `main` trazida para o ramo (2026-12-22). O Vinicius aprovou o push e o PR (a coordenação envia); o merge espera o CI verde e outro sim dele. O
  artefato DEV tem o build deste ramo, não o da `main`. `check.sh` depois do merge: 120 blocos verdes; os 4 de tempo por
  quadro (`ambiente`, `marcas-corrida`, `portes-corrida`, `fluxo-capturas-ginasio`) só passaram repetidos sozinhos, com a
  máquina menos ocupada.
- Achados das revisões A1 e A2 do Fable (2026-12-09), ainda abertos: a passada rápida demais; as pintas piscando; as
  variantes fracas do oveiro e do salpico; as auras; o enquadramento no PC; o `guia.md` duplicado.
- Teste manual do Estábulo (E1 e pasto; o pasto já foi testado nos artefatos). A lista "O que olhar" está no histórico, na entrada do E1.
- Decisões que sobraram do E1 (as capturas oficiais foram regravadas no ramo `feat/rancho-a4`, Tarefa 14):
  - a arte definitiva (a cor do halo sai da lista: o lampião some com o pasto);
  - o logo cortado a 360 px @2.
- Ritmo de testes: próximo ganho seria dividir o bloco `ginasio` (caminho crítico da fase paralela do `ui-test`).
- Arte paga em espera:
  - as amostras 2, 3 e 4 da arte mais rica (`62dTYeCuAfJ4eL18TPiiHE`; lote mínimo de 44 a 45 gerações, `--teto 60`);
  - a 2c, animações novas dos portes, que leva o pedido do galope com mais esforço.
- Balanço: a chuva na grama e na terra está abaixo da meta (+3 fecharia).
- Skills únicas por elemento: estacionadas a pedido dele em 2026-12-03. Não retomar sem ele pedir.
- Antigas, ainda abertas:
  - as listas de gosto 3a, 3b, 3c, itens e ginásios;
  - as 14 escolhas dos treinadores (`escolhas.json`);
  - o empacotador (a pergunta do Capacitor);
  - a rodada longa do teste de engine no celular;
  - a conta de desenvolvedor do Play e os 12 testadores.

## Onde jogar (artefatos privados do claude.ai; republicar a cada etapa)
- Jogo, `prototype/dist/jogo.html`: https://claude.ai/artifact/8ZideWLGVA6dgSCQMXoiqY
- DEV, `prototype/dist/jogo-dev.html`: https://claude.ai/artifact/LaT7L6yjDtGSCGyXe6QXfp
- Medidor do aparelho (T17): https://claude.ai/artifact/7qYeqdvLaTLatJonw1CJLW
- Wiki: https://claude.ai/artifact/Bp47f9qE3tSswu1A9zdF2y (não é republicado desde 2026-11-24)
- Roadmap visual: https://claude.ai/artifact/AaDK5oJ8D4fS1oWJiuujdf
- Prévia do refino do Haras (desenho de tela, não é o jogo): https://claude.ai/artifact/TsR8S4e2KV9YKBJdHy4iTc
- Antigos, fora de uso: o jogo `MKTKQUYmzBNun92abFzygn` e o DEV `LiMr2cM7FRgFZqJ6dFHPhU`.
- No computador: `prototype/dist/preview.html`. O servidor de teste está em `docs/guia-ferramentas.md`.
