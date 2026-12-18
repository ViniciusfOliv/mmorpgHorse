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
- `feat/estabulo-pasto` (rebase na `main` `85ae186f` feito em 2026-12-16, só os commits do pasto). Spec:
  `docs/superpowers/specs/2026-12-15-estabulo-pasto-design.md` (§6 e §8 já com a versão mínima do estudo). Plano:
  `docs/superpowers/plans/2026-12-15-estabulo-pasto.md`. Registro: `.superpowers/sdd/2026-12-15-estabulo-pasto/progress.md`.
  - Tarefa 8 feita (2026-12-16, `fc57eb29` a `25c68317`): a versão mínima do estudo (profundidade amarrada ao
    horizonte, fundo com véu e assado já pastando, pastar por código com agenda fixa), as 16 correções da revisão, o
    P3 (a imagem `telas/estabulo` saiu do build) e o P4 ("Preparar com <ativa>"). Escolhas do executor em
    `decisoes.md` (2026-12-16, tarefa 8).
  - Tarefa 9 feita (`db891473`): as conferências antigas do Estábulo (lista, retratos, h1 visível, alturas somadas)
    leem o pasto. A 360×780 @2 a página tem 833 px por causa do espaço sob a barra de abas; o verde acaba em 708 e a
    barra começa em 717. O limite virou a regra da spec: o verde acima da barra e a mesma altura com 3 e 6 cavalos.
  - Tarefa 10: troca para o Estábulo com 8 montarias medida no `fluidez.mjs` (7 rodadas, CPU 4×, nenhum teste rodando;
    a máquina tinha outros node abertos): ramo 106 ms (106 na repetição), `main` 142; carga 1.620 contra 1.840 ms.
    Capturas: só `final-02-estabulo` e `final-22-diaria` regravadas. `check.sh` (2026-12-17, 21 min): tudo ok, menos o
    `largada-aquecida` na fase paralela (667 ms contra o teto de 400, a instabilidade conhecida do CI); sozinho, 4 de 4.
- Os outros 46 ramos locais já estão na `main` (0 commits à frente). Apagá-los é decisão do Vinicius.
- Fora do git: `.claude/launch.json` e `prototype/tools/servir-dist.mjs` (servidor de teste) estão sem commit. Falta
  decidir se entram.

## Próximos passos, em ordem
1. Pasto: o Vinicius testou nos artefatos em 2026-12-17 e aprovou ("parece bom"). Pediu os ícones de cada cavalo,
   na lateral ou numa barra em cima, como atalho de escolha. Feito em 2026-12-17: a barra de fichas sobre o céu (V3 da
   prévia, adendo na spec §6, bloco `estabulo-barra`). `check.sh` de 2026-12-18: tudo ok menos o `largada-aquecida`
   (instável: sozinho, falhou 2 de 3 sem a barra e 1 de 3 com ela). Falta o Vinicius testar a barra nos artefatos;
   depois, o pedido de merge e envio. Sessão do pasto: "Galope: Estábulo em pasto (até o merge)"; a sessão
   "Galope: coordenação" abre as próximas etapas.
2. Rancho, etapa 2 (A4): barra nova sem o Haras, balão "Próximo", Diária no Rancho e a carinha da felicidade sobre o
   cavalo.
3. Entrada do jogo. Relatório em `../reports/Entrada do jogo e menus.md`, na pasta de cima. A prévia da parte 1 está
   no artefato `7NbnBuEK8u9DDFn3EKC4E9`. Esperam as escolhas do Vinicius e as 8 perguntas.
4. V8, o som. O Vinicius decide quais sons, se saem de código ou de geração paga e onde fica o controle.
5. V9, o tutorial.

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
