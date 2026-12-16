# Estado do projeto

Regra das duas memórias: fatos do projeto (estado, pendências, decisões, links de artefato, lições técnicas) ficam
aqui em `docs/memoria/`, porque a nuvem só enxerga o que foi commitado. A memória automática do Claude guarda só como
o Vinicius quer trabalhar e ponteiros curtos. Nada de diário de commits: isso já está no git (`git log`).

Só o presente, com menos de 100 linhas. O histórico até 2026-12-15 está inteiro em
`docs/memoria/historico/ESTADO-ate-2026-12-15.md`. Decisões ficam em `decisoes.md`, com um índice no topo.

## Fase atual (conferido com o git em 2026-12-15)
- Protótipo, Fase 2 (visual). Plano em `docs/superpowers/specs/2026-11-29-fase-2-design.md`. V1 a V7 estão na
  `main`, junto com a arte mais rica, as pelagens, a foto de chegada, o Estábulo E1 e a felicidade.
- Em curso: o Estábulo em pasto (P1). Fila da Fase 2: entrada do jogo, V8 (som) e V9 (tutorial).
- Organização do Claude Code: os blocos A (travas), B (CLAUDE.md enxuto) e C (memória única) estão na `main` e no
  GitHub. O D (skills `/revisao-visual`, `/publicar-jogo`, `/fechar-ticket` e o `REVIEW.md`) está no ramo
  `chore/skills-projeto`, sem push.
- CI da `main` verde em `091fb3d5` (2026-12-16), depois de dois consertos: o cartão compacto do Estábulo estourava a
  360 px no Linux (a barra de XP agora encolhe) e o prazo das esperas do `ui-test` agora segue `UI_REGUA_FATOR`
  (60 s no CI).

## Ramos abertos
- `feat/estabulo-pasto` (13 commits à frente da `main`). Spec: `docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md`.
  Plano: `docs/superpowers/plans/2026-12-15-estabulo-pasto.md`. Registro das tarefas:
  `.superpowers/sdd/2026-12-15-estabulo-pasto/progress.md`.
  - Feitas as tarefas 1 a 6 (até `4a47975a`). Parou na tarefa 7, que é a revisão do Fable no esforço alto com 2
    opiniões. Ela espera a cota do Fable, que volta em 2026-12-16 às 7h. As capturas do protótipo estão no scratchpad
    (`pasto/`).
  - Os revisores decidem G1 a G8, listados na tarefa 7 do plano. O G3, o mural no celeiro, já foi aprovado pelo
    Vinicius.
  - Achado aberto G10: com 8 cavalos e a CPU 4× mais lenta, o aquecimento passa de 30 s (timeout em 5 de 6 rodadas
    do `fluidez`; no E1 leva de 9 a 11 s). A troca de aba, quando roda, é mais rápida que a do E1 (114 contra 151–173 ms).
    Uma poda tentada (tirar o vão U dos passos 1 e 3) não entrou no ramo.
  - Depois vêm as tarefas 8 a 10: aplicar a revisão, as regressões herdadas (`itens-diaria-altura`, o `celular` com
    9 linhas, o `icones` com 4), as alturas, as duas capturas, o `check.sh` e a memória.
  - Atenção no merge: o ramo leva 3 commits de guia e travas que entraram na `main` com outro hash (`24d5effe`,
    `39935226`, `f4eaaf58` = `687d410f`, `c0912b01`, `bcc02817`). Tire-os num rebase antes de integrar.
- `chore/skills-projeto`: o bloco D (skills e `REVIEW.md`), sem push.
- Os outros 46 ramos locais já estão na `main` (0 commits à frente). Apagá-los é decisão do Vinicius.
- Fora do git: `.claude/launch.json` e `prototype/tools/servir-dist.mjs` (servidor de teste) estão sem commit. Falta
  decidir se entram.

## Próximos passos, em ordem
1. Revisão do Fable, a partir de 2026-12-16 às 7h, no esforço alto:
   - a tarefa 7 do pasto (G1 a G8 e o G10);
   - a revisão extra do `feat/rancho-estabulo` (`2777c91..97d4e154`, já na `main`);
   - a felicidade (rostinho e barrinha, já na `main`);
   - o custo da troca para o Estábulo, cerca de 2× a da `main` (98 contra 50 ms com a máquina livre; 143–156 contra
     o teto de 130 com carga);
   - os achados menores no ledger `.superpowers/sdd/2026-12-09-estabulo-e1/progress.md`.
2. As tarefas 8 a 10 do pasto, o `check.sh` e o pedido de merge e envio.
3. Rancho, etapa 2 (A4): barra nova sem o Haras, balão "Próximo", Diária no Rancho e a carinha da felicidade sobre o
   cavalo.
4. Entrada do jogo. Relatório em `../reports/Entrada do jogo e menus.md`, na pasta de cima. A prévia da parte 1 está
   no artefato `7NbnBuEK8u9DDFn3EKC4E9`. Esperam as escolhas do Vinicius e as 8 perguntas.
5. V8, o som. O Vinicius decide quais sons, se saem de código ou de geração paga e onde fica o controle.
6. V9, o tutorial.
7. Integrar o bloco D (`chore/skills-projeto`) depois do sim do Vinicius.

## Pendências do Vinicius
- Sim para o merge e o envio de cada ramo pronto (hoje, o `chore/skills-projeto`).
- Achados das revisões A1 e A2 do Fable (2026-12-09), ainda abertos:
  - a passada rápida demais;
  - as pintas piscando;
  - as variantes fracas do oveiro e do salpico;
  - as auras;
  - o enquadramento no PC;
  - o `guia.md` duplicado.
- Teste manual do Estábulo (E1 e pasto). A lista "O que olhar" está no histórico, na entrada do E1.
- Decisões que sobraram do E1:
  - regravar as ~34 capturas oficiais que derivaram desde `dd7199ae`;
  - remover a imagem embutida `telas/estabulo`, sem uso (G8);
  - a arte definitiva e a cor do halo;
  - o logo cortado a 360 px @2.
- Ritmo de testes, propostas ainda não aprovadas:
  - (3) o `ui-test` regravar só as capturas dos blocos do `UI_SO`;
  - (4) paralelizar os 12 blocos que hoje rodam em série.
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
  - apagar as branches `claude/*` no GitHub;
  - a conta de desenvolvedor do Play e os 12 testadores.

## Onde jogar (artefatos privados do claude.ai; republicar a cada etapa)
- Jogo, `prototype/dist/jogo.html`: https://claude.ai/artifact/8ZideWLGVA6dgSCQMXoiqY
- DEV, `prototype/dist/jogo-dev.html`: https://claude.ai/artifact/LaT7L6yjDtGSCGyXe6QXfp
- Medidor do aparelho (T17): https://claude.ai/artifact/7qYeqdvLaTLatJonw1CJLW
- Wiki: https://claude.ai/artifact/Bp47f9qE3tSswu1A9zdF2y (não é republicado desde 2026-11-24)
- Roadmap visual: https://claude.ai/artifact/AaDK5oJ8D4fS1oWJiuujdf
- Antigos, fora de uso: o jogo `MKTKQUYmzBNun92abFzygn` e o DEV `LiMr2cM7FRgFZqJ6dFHPhU`.
- No computador: `prototype/dist/preview.html`. O servidor de teste está em `docs/guia-ferramentas.md`.
