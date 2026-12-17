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
- Organização do Claude Code: os blocos A (travas), B (CLAUDE.md enxuto), C (memória única) e D (skills
  `/revisao-visual`, `/publicar-jogo`, `/fechar-ticket` e o `REVIEW.md`) estão na `main` e no GitHub.
- CI da `main` verde em `76321436` (2026-12-16). Consertos: o cartão compacto do Estábulo a 360 px (a barra de XP
  encolhe) e a guarda do "Pular", que agora conta da hora do toque (o 2º clique do duplo clique no "Largar!" pulava a
  corrida quando ela abria em mais de 1 s). Ainda pode falhar às vezes: o `largada-aquecida` no CI (quadro de 1150 ms
  contra o teto de 800, run #35).

## Ramos abertos
- `feat/estabulo-pasto` (13 commits à frente da `main`). Spec: `docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md`.
  Plano: `docs/superpowers/plans/2026-12-15-estabulo-pasto.md`. Registro das tarefas:
  `.superpowers/sdd/2026-12-15-estabulo-pasto/progress.md`.
  - Feitas as tarefas 1 a 7 (código até `4a47975a`; a 7 é a revisão do Fable, resumida no passo 1 abaixo).
  - Depois vêm as tarefas 8 a 10: aplicar a revisão, as regressões herdadas (`itens-diaria-altura`, o `celular` com
    9 linhas, o `icones` com 4), as alturas, as duas capturas, o `check.sh` e a memória.
  - Atenção no merge: o ramo leva 3 commits de guia e travas que entraram na `main` com outro hash (`24d5effe`,
    `39935226`, `f4eaaf58` = `687d410f`, `c0912b01`, `bcc02817`). Tire-os num rebase antes de integrar.
- Os outros 46 ramos locais já estão na `main` (0 commits à frente). Apagá-los é decisão do Vinicius.
- Fora do git: `.claude/launch.json` e `prototype/tools/servir-dist.mjs` (servidor de teste) estão sem commit. Falta
  decidir se entram.

## Próximos passos, em ordem
1. Revisão do Fable feita em 2026-12-16 (veredito completo no `progress.md` do pasto, fora do git):
   - O pasto segue, com correções antes da `main`. Aceitos: G1, G5, G6, G7. Corrigir: G2, G3 (contraste) e G10.
   - Erro achado: com 6+ cavalos, os do fundo ficam com o desenho antigo (a chave do assado não vê os moldes).
   - Também corrigir: profundidade, placas sobre cavalos, marcas, capim num canto só, véu, anel e painéis.
   - G10: o trabalho é o mesmo (~2 s); cresce a espera por folga, por causa dos cavalos animados.
   - Troca para o Estábulo (máquina ocupada): pasto 122 ms, `main` 182, antes do E1 84. Remedir com ela livre.
   - Rancho aceito. Felicidade aceita, menos a boca do "Contente". Triagem dos menores do E1 no registro.
   - Esperam o Vinicius: tamanhos da maquete (G4/G9), 1,33× a 360×640, `telas/estabulo` (G8), o texto do
     Preparar quando a ativa não está na frente e regravar as capturas oficiais.
   - Estudo de profundidade e movimentos leves feito em 2026-12-16 (folha no `progress.md` do pasto). Proposta para a
     tarefa 8: profundidade e cavalos pastando. Espera o Vinicius: o degrau e a mudança das §6 e §8 da spec.
2. As tarefas 8 a 10 do pasto, o `check.sh` e o pedido de merge e envio.
3. Rancho, etapa 2 (A4): barra nova sem o Haras, balão "Próximo", Diária no Rancho e a carinha da felicidade sobre o
   cavalo.
4. Entrada do jogo. Relatório em `../reports/Entrada do jogo e menus.md`, na pasta de cima. A prévia da parte 1 está
   no artefato `7NbnBuEK8u9DDFn3EKC4E9`. Esperam as escolhas do Vinicius e as 8 perguntas.
5. V8, o som. O Vinicius decide quais sons, se saem de código ou de geração paga e onde fica o controle.
6. V9, o tutorial.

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
  - a arte definitiva (a cor do halo sai da lista: o lampião some com o pasto);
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
