# Estado do projeto

Regra das duas memórias: fatos do projeto (estado, pendências, decisões, links de artefato, lições técnicas) ficam
aqui em `docs/memoria/`, porque a nuvem só enxerga o que foi commitado. A memória automática do Claude guarda só como
o Vinicius quer trabalhar e ponteiros curtos. Nada de diário de commits: isso já está no git (`git log`).

Só o presente, com menos de 100 linhas. O histórico até 2026-12-15 está inteiro em
`docs/memoria/historico/ESTADO-ate-2026-12-15.md`. Decisões ficam em `decisoes.md`, com um índice no topo.

## Fase atual (conferido com o git em 2026-12-28)
- Protótipo, Fase 2 (visual). Plano em `docs/superpowers/specs/2026-11-29-fase-2-design.md`. Na `main` (`c29664e9`): V1 a V7,
  o Estábulo em pasto, o Rancho (etapa 2), a Entrada P1, a ficha do cavalo (PR 1), o refino do Haras (PR 2) e a Expedição
  "Ilha viva" (PR 3 e 4) e a Mochila (PR 5). Faltam da Fase 2: a vitrine da Loja (pronta num ramo), V8 (som) e V9 (tutorial).
- Como cada sistema é por dentro: `docs/memoria/sistemas/` (rancho, haras, ficha, expedicao, galope, loja).
- Se o CI falhar, o motivo sai como anotação pública (`scripts/anota-falha.sh`), sem login. Os blocos de tempo por quadro
  (`ambiente`, `expedicao-mapa`, `marcas-corrida`, `portes-corrida`, `fluxo-capturas-ginasio`) falham com a máquina ocupada:
  repita sozinhos. Próximo conserto de testes: passar `ambiente` e `expedicao-mapa` para tempo de CPU.
- Ramos que ficam no GitHub como referência: `claude/nifty-newton-e8u133` (arte paga, D6) e `claude/salas-economia`.

## Próximos passos, em ordem
1. Loja e Mochila (**proposta B, vitrine e grade**; plano `docs/superpowers/plans/2026-12-28-loja-mochila-vitrine-e-grade.md`,
   sistema em `docs/memoria/sistemas/loja.md`). A Entrega 1 (a Mochila) está na `main` (PR 5). A Entrega 2 (a Loja, Tarefas 9 a 15,
   com a L4) está pronta no ramo `feat/loja-vitrine`, sem push. Falta: a revisão visual (coordenação), o Vinicius testar num Android
   o "voltar" com a ficha aberta, e o sim dele para push, PR, merge e publicação.
2. Correr, sala e resultado (**proposta B, cartão do páreo**, escolhida pelo Vinicius em 2026-12-28): estudo e plano prontos no ramo
   `docs/correr-sala-estudo`, sem push. Plano: `docs/superpowers/plans/2026-12-28-correr-sala-cartao-do-pareo.md` (duas entregas: a
   sala e a aba Correr; o resultado e o PC). Estudo com as opiniões de dois revisores (§6) e a prévia:
   `docs/superpowers/specs/2026-12-28-correr-sala-estudo.md`. Falta o sim do Vinicius para o plano e para as decisões C2 a C22
   (lista no topo do plano; nenhuma é mudança de regra). Nada foi implementado. A B resolve duas sobras do item seguinte.
3. Sobras da Entrada P1 (prioridade 2): o número da raia sobre placa escura; a aba Correr em telas baixas ("Procurar corrida"
   fora da 1ª tela a 360 × 640); o estado "medindo" no Treinar; "Primeiros passos" do novato; a coluna "Prêmio" cortada na
   chegada a 360 px; o logo cortado no cabeçalho com Ouro de 4 dígitos.
4. V8, o som. O Vinicius decide quais sons, se saem de código ou de geração paga e onde fica o controle.
5. V9, o tutorial.

## Pendências do Vinicius
- Sim para o merge e o envio de cada ramo pronto.
- Num Android de verdade: o "voltar" com a gaveta aberta (ficha, Haras, Expedição, Mochila e Loja) e a fluidez da ilha.
- Conferir se os dois artefatos (jogo e DEV) têm a `main` de hoje.
- Testes instáveis no `check.sh` daqui (passam sozinhos): `fluxo` (espera de 60 s) e a chuva do `fx-test`.
- Achados das revisões A1 e A2 do Fable (2026-12-09), ainda abertos: a passada rápida demais; as pintas piscando; as
  variantes fracas do oveiro e do salpico; as auras; o enquadramento no PC; o `guia.md` duplicado.
- A arte definitiva do Estábulo (sobra do E1) e o teste manual dele (a lista "O que olhar" está no histórico).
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
