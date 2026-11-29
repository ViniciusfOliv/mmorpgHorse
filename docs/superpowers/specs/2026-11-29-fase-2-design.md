# Fase 2 — Qualidade visual e experiência (plano)

> **Status: aprovado pelo Vinicius em 2026-11-29.** Cada ticket ainda começa e termina com a aprovação dele. Base: a Fase 2
> do `docs/roadmap.md`, a auditoria (`docs/auditoria/problemas.md`), as pendências do `docs/memoria/bugs.md` e a
> medição do T17 (`docs/auditoria/medicao-t17.md`).

## 1. Para quê

A Fase 1 deixou o núcleo confiável. A Fase 2 é para o jogo **ficar bonito e gostoso de jogar**: a corrida legível e sem
engasgo, o Estábulo como vitrine do cavalo, os moldes sem os defeitos aceitos, o celular sem tropeços, som e um
tutorial curto. O teste fechado no Play vem **depois** desta fase (Vinicius, 2026-11-29); ela não é para testadores.

**Ordem escolhida (Vinicius, 2026-11-29): A, pela corrida**, porque é o que o jogador mais vê e já tem um problema
medido. Depois Estábulo, cavalos (lote pago), celular, som e tutorial. O tutorial fica no fim porque ensina telas que
só ficam prontas antes dele.

### Caminhos considerados

| | Ordem | Ganha | Perde |
|---|---|---|---|
| **A (escolhido)** | corrida → Estábulo → cavalos → celular → som → tutorial | o coração do jogo e o engasgo medido primeiro; gasto do PixelLab só com a corrida no ponto | os moldes novos chegam depois e podem pedir retoque na corrida |
| B | cavalos primeiro | tudo nasce com o cavalo certo | começa gastando créditos e esperando lotes; corrida parada |
| C | o que trava (engasgo, celular) primeiro | o mais seguro | o que muda na tela aparece por último |

## 2. Regras da fase

- **Não muda regra de jogo nem balanceamento.** O visual só lê o que a simulação gravou (`sim.events`, o resultado da
  seed). Nenhum número de `data.js`/`sim.js` muda; se um ticket esbarrar numa regra, para e vira decisão.
- **O save dos jogadores não muda.** Preferências novas (som, volume, mudo, tutorial visto) ficam numa chave à parte do
  armazenamento, fora do save (`galope-elemental:v1`) e da `SAVE_VERSION`. A corrida segue determinística (CLAUDE.md §8).
- **Orçamento de desempenho** do `docs/arte/guia.md` §9: no celular médio, 60 quadros, JavaScript ≤ 2 ms por quadro,
  ≤ 150 partículas, nenhum objeto novo por quadro no laço da corrida. O medidor do T17 é a régua de antes e depois.
- **Sem dependências novas**; **geração paga (PixelLab, ElevenLabs, Retro Diffusion) só com confirmação** e com o custo
  dito antes.
- **Um ticket por ramo**, `check.sh` completo antes de terminar e o jogo publicado para o teste manual. Cada etapa só
  avança com a aprovação do Vinicius; nada vai à `main` sem um "Sim, envie" na hora.
- **Mudança de visual que o Vinicius decide** (HUD, vitrine, som) começa por uma prévia para ele ver (imagens ou uma
  página clicável) e só vira código depois da escolha.
- As **capturas oficiais** (`prototype/screens/`) são regeneradas no ticket que muda a tela de propósito.

## 3. Tickets

### A. Corrida

**V1 — Engasgo na largada.** O T17 achou de 2 a 3 quadros travados (0,1 a 0,4 s) no 1º segundo de toda corrida, no
celular; no PC com a CPU 4× mais lenta, o pior foi de 633 ms.
- Achar a causa com o perfil do DevTools (CPU 4× mais lenta), olhando o que roda só no começo da corrida: montagem do
  atlas dos cavalos, camadas de clima pré-desenhadas, tiras da hachura, retratos, fontes.
- Levar esse trabalho para antes da largada (a tela "Largar!" ou a contagem), sem mudar o que se vê.
- **Prova:**
  - o medidor do T17 no PC (CPU 4×), com o pior quadro da largada antes e depois;
  - um bloco do `ui-test` que falha se o 1º segundo da corrida tiver um quadro acima de um teto. O número sai da medição
    de antes;
  - o Vinicius mede de novo no celular.

  *Escolha de quem escreveu:* o tempo de quadro varia com a máquina. Por isso o bloco que roda no `check.sh` e no CI usa
  um teto folgado, que só pega a volta do engasgo grande. A medição fina (CPU 4×) fica fora do CI, como o `fluidez.mjs`.

**V2 — HUD em três pesos.** Hoje a faixa de cima põe posição, estamina, vento, clima e tempo/velocidade lado a lado, com
o mesmo peso; o cabeçalho corta o clima ("CLIM…") em 390 px; o vento, que não tem efeito, parece regra (COR-6).
- Proposta: **essencial** (posição, estamina, progresso) grande e sempre no mesmo lugar; **estratégico** (clima, piso,
  elemento, skills) menor, junto; **eventos** (Garra, skills, Dado) na pista e no feed, como hoje. O vento vira cenário:
  ícone pequeno, sem caixa.
- Resolver junto a decisão aberta do `bugs.md`: o minimapa alto encolhe as raias em 360×740 (22 → 20 px).
  *Escolha de quem escreveu:* o minimapa conta como o "progresso" essencial, e não entra uma barra a mais. Uma das
  prévias mostra o minimapa mais baixo, para o Vinicius comparar com as raias de 22 px.
- **Primeiro a prévia:** 2 ou 3 versões do HUD em imagens nas larguras 360, 390 e 1280; o Vinicius escolhe; só então o
  código.
- **Prova:** blocos do `ui-test` atualizados (o cavalo sempre na tela, sem rolagem, texto sem corte), capturas
  oficiais da corrida regeneradas.

**V3 — Balões, Dado e placas legíveis.** As pendências do `bugs.md` (seções "Dado da Sorte na pista", "Skills
visíveis", "Natureza, curvas e HUD"):
- dados extras em cinza;
- balões que pulam de lugar (sem histerese) ou descem e perdem a ordem;
- a faixa "DADO DA SORTE" sobre o "◀VOCÊ" em 844×390;
- o halo do vencedor fora da caixa;
- até 5 placas "CURVA" juntas em 1280 e as placas sob o HUD no layout compacto.

  Visual apenas; os eventos continuam os mesmos.
- **Prova:** testes no `fx-test` para o desenho do Dado (hoje não há), blocos do `ui-test` com as telas que mostram cada
  caso.

**V4 — Clima legível.** Uma **matriz de legibilidade**: cada clima (sol, chuva, névoa, ventania, e o que mais o jogo
tiver) em cada piso, numa folha de capturas para o Vinicius julgar:
- contraste do cavalo e da pista;
- quantidade de partículas;
- névoa;
- a poeira creme, parecida com a areia;
- reta e subida iguais no minimapa da areia.

Os ajustes saem da folha, dentro do orçamento (§2).
- **Prova:** a folha antes e depois; o bloco do `ui-test` de desenho por quadro continua no teto.

### B. Estábulo

**V5 — Vitrine do cavalo.** Hoje: cena do Estábulo com o cavalo ativo, "Recompensa do dia" no meio e a lista de
cavalos embaixo; a ficha já tem sub-abas (status, skills, itens).
- Antes de propor: o Vinicius diz o que falta na vitrine (o roadmap lista destaque, visualização ampliada, idle
  animado, navegar entre cavalos).
- Depois: prévia e escolha, como no V2.
- **Prova:** blocos do `ui-test` do Estábulo e da ficha, capturas regeneradas.

### C. Cavalos (lote pago)

**V6 — Correção dos moldes (CAV-5).**
- Os defeitos aceitos estão listados no `moldes-test.mjs` (`ACEITOS_NA_FOLHA`):
  - o jóquei sem pele no `esguio-folhas` e no `robusto-ondas`;
  - o laranja fora da paleta no cru de vários moldes;
  - o "mesmo corpo" do esguio;
  - as 5 frestas do `robusto-ondas`.
- Plano do lote com o `pixellab-moldes.mjs` em dry-run, o número de gerações e o custo, e **só com a confirmação do
  Vinicius** gerar.
- *Escolha de quem escreveu:* o plano do lote lista **cada** item aceito do `ACEITOS_NA_FOLHA`, não só os quatro grupos
  acima. Também entram as pernas no parado, as proporções do robusto e o `esguio-lisa` (escolha do Vinicius, seed
  3101). Cada item vem com o jeito de corrigir:
  - **de graça**, por reprocessamento (`--reprocessar`; por exemplo, o laranja fora da paleta);
  - **pago**, por geração nova.

  Cada item mostra também a imagem de antes e a de depois. O Vinicius escolhe quais corrigir e confirma o custo. Os
  cavalos dos jogadores usam os moldes, então uma correção muda a aparência deles. Por isso nada troca sem que ele veja
  o antes e o depois.
- Defeito corrigido sai da lista de aceitos, para o `moldes-test` passar a cobrar.
- **Fora deste ticket:** trote e um galope mais intenso (CAV-6). Fica como decisão do Vinicius depois do V6, com custo
  próprio.

### D. Celular

**V7 — Pendências do celular.**
- Itens do `bugs.md` e do `ESTADO.md`:
  - abas da barra de baixo sem hover/apertado;
  - o "ç" de Expedição encostado no bisel;
  - o CSS de movimento reduzido que depende do JavaScript até o 1º render;
  - o canvas grande em densidade 2 (2240×1248 em 1280×800).
- Tudo o que os tickets A a C já não resolverem.
- *Escolha de quem escreveu:* se reduzir o canvas grande mudar o que se vê (o pixel mais mole, outra escala), essa parte
  vira uma decisão do Vinicius, com captura de antes e depois. Só sai direto o que não muda a imagem.
- **Prova:** blocos do `ui-test` e o `fluidez.mjs` sem piorar.

### E. Som

**V8 — Som com volume e mudo.** Hoje o jogo não tem nenhum som.
- **Spec curta primeiro**, com três decisões do Vinicius:
  - quais sons (largada, galope, chegada, Ouro, toque nos botões, ginásio);
  - de onde vêm: sintetizados em código (Web Audio, de graça) ou gerados no ElevenLabs (pago);
  - onde ficam o volume e o mudo (Perfil).
- O som só toca depois do primeiro toque do jogador (regra dos navegadores). A preferência fica fora do save (§2).
- **Prova:** testes do controle de volume e do mudo no `ui-test`; o laço da corrida no orçamento com o som ligado.

### F. Tutorial

**V9 — Tutorial curto e jogável.** Por último, quando as telas estiverem prontas.
- Spec curta: o que ensinar, a 1ª corrida guiada, como pular; "tutorial visto" fora do save.
- Ninguém perde nada por pular, e o tutorial não dá Ouro nem item fora das regras de hoje.

## 4. Decisões do Vinicius ao longo da fase

| Quando | Decisão |
|---|---|
| V2 | qual HUD (pela prévia); a altura das raias com o minimapa em 360×740 |
| V4 | o que ajustar em cada clima (pela folha) |
| V5 | o que falta na vitrine; depois, qual prévia |
| V6 | quais defeitos corrigir (pelo antes e depois de cada um) e o custo do lote do PixelLab |
| V7 | reduzir o canvas, se mudar o que se vê |
| depois do V6 | trote e galope mais intenso (CAV-6), com custo próprio |
| V8 | quais sons, de onde vêm (código ou pago) e onde fica o controle |
| V9 | o que o tutorial ensina |

## 5. Fica com quem constrói

- O teto exato do bloco do V1, a partir da medição de antes.
- Como organizar as prévias (imagens ou página clicável) e onde publicá-las (artefato).
- A ordem interna de cada ticket e a divisão em commits.
- Itens pequenos do `bugs.md` que caiam naturalmente dentro de um ticket podem entrar nele, ditos no relatório.

## 6. Fora desta fase

- Teste fechado no Play, empacotamento, a D11 (fica para o Play).
- Regras e balanceamento (Fase 3), conteúdo novo (Fase 4), servidor (Fase 5).
- Decisões de jogo da auditoria ainda abertas (COR-1 a COR-5, ECO-*): não entram aqui só porque mexem na tela.
