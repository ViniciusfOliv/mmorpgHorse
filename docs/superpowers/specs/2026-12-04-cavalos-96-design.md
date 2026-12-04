# Cavalos em 96 px com dois galopes — design

Data: 2026-12-04 · Ramo: `feat/cavalos-96` · Status: aguardando aprovação do Vinicius

## Por quê

O galope atual (64 px, 9 quadros) parece trote e tem pouco detalhe. O teste de hoje mostrou, numa cópia do jogo, cavalos de 96 px com
dois ciclos (cruzeiro e esforço). Eles ficaram mais ricos e a troca pela velocidade passou a sensação de "acelerou e se esforçou".
O Vinicius escolheu adotar 96 px.

## Decisões do Vinicius (2026-12-04)

- **Tamanho na tela:** cavalos cerca de 1,5× maiores, como no teste. Isso vem de graça: a corrida e o estábulo desenham o molde 1:1
  em pixels de arte.
- **Escopo:** todos os estados em 96 px: retrato, parado, galope de cruzeiro e galope de esforço, nos 12 moldes
  (3 portes × 4 estilos).
- **Troca de ciclo (só visual):**
  - entra em esforço a partir de 97% da maior velocidade que a raia já atingiu, e só acima de 12 m/s;
  - volta ao cruzeiro abaixo de 94%.
  - Não muda velocidade nem nenhuma regra de corrida.

## Metas e limites

- **Metas:**
  - os 12 moldes em 96 px, recoloridos pela paleta de cada cavalo, como hoje;
  - cruzeiro com 12 quadros e esforço com 8 quadros;
  - gestos de ócio refeitos em 96 px.
- **Não-metas:**
  - mudar física, pontos, sorteio ou save;
  - jóquei com cor nova;
  - arte diferente por clima.
- **Anti-metas:**
  - cavalo cortado em retrato, pódio ou estábulo;
  - cabeça da raia de cima invadindo o HUD;
  - o jogo cair no desenho por código porque um molde ou uma vista faltou.
- **Save:** guarda só `mount.porte`. Nada de tamanho ou de quadros vai para o save, então não há migração.

## Abordagens consideradas

1. **Refazer tudo pelo pipeline dos portes, com o tamanho como parâmetro (escolhida).**
   - Mantém as checagens, as sementes registradas e o recolor por papel.
   - Custo: ajustar os limites em pixels (×1,5) e acrescentar a etapa de esforço.
2. **Usar direto as artes do teste (cores naturais).**
   - Descartada: perde a paleta de cada cavalo e os 3 portes.
3. **Ampliar os moldes de 64 px.**
   - Descartada: não ganha detalhe nenhum.

## Como fica

### 1. Gerador (sem custo, dry-run primeiro)

- `LADO` passa a ser 96 (`pixellab-comum.mjs`).
- Os limites absolutos em pixels sobem ×1,5:
  - `portes-criterios.mjs`: `mesmoCorpo`, `lombo`, `nose`, `comprimento`, `VAO_MAX`;
  - `moldes-lib.mjs`: olho, jóquei, crina, pele do rosto, frestas e furos.
  - Os limites em proporção ficam como estão.
- Quadros:
  - galope de cruzeiro com `frame_count` 12 (13 quadros; o último, igual ao primeiro, sai);
  - etapa nova **esforço**: uma pose em pixflux com imagem inicial a partir da corrida aceita (força perto de 350, como no teste)
    e depois uma animação de 8 quadros.
  - Critérios do esforço: os mesmos do galope, mais "cabeça mais baixa que no cruzeiro".
- Registro novo:
  - pasta de espera `assets/pixellab/novos96/` com o próprio `gasto.json`;
  - o antigo já soma 155 gerações e travaria no teto.
  - Os `OLHO_MANUAL` antigos saem e são refeitos se preciso.

### 2. Geração paga (com confirmação antes de cada fase)

- **Fases:** `mestres` (lisa de cada porte), depois `piloto` (chamas), depois `versoes` (ondas e folhas), depois os gestos de ócio.
- **Custo por molde:** cerca de 8 gerações (cada animação de 96 px custa 2).
- **Estimativa total:**
  - 12 moldes, com repetições: 150 a 200 gerações;
  - gestos: cerca de 90.
  - Saldo hoje: 776. Amanhã volta a 2000.
- **Vistas de frente e de costas (desafio):** são 64 px e, hoje, uma vista de tamanho diferente desliga todos os moldes.
  - O carregador passa a decodificar cada vista no tamanho dela.
  - Refazer as vistas fica para depois, se ficarem pequenas demais ao lado.

### 3. Jogo (`sprites.js`, `marcas.js`, `game.js`, `fx.js`, `mapa.js`, `ambiente.js`)

- **Molde:**
  - novo estado `esforco` (quadros próprios, âncoras, passada e cache);
  - `drawHorse` recebe `esforco: true/false`.
- **Corrida:**
  - o `game.js` guarda o modo por raia com a regra 97% / 94% (histerese) e passa o modo para o desenho;
  - a fase do galope continua contínua na troca, para não pular de quadro;
  - cadência: cada ciclo usa a própria passada.
- **Encaixes que hoje supõem um cavalo de cerca de 60 px:**
  - câmera (`cauda`);
  - etiqueta "VOCÊ", setas, anel do jogador, selos de chegada;
  - margem das raias;
  - quadros de retrato, estábulo e pódio;
  - telas do mapa (80×70 e 64×64);
  - cena de ócio;
  - limites dos caches.
  - Cada um passa a ler a altura e a largura do molde em vez do número fixo.
- **Marcas** (estrela, meias, malhado, pintado, ruão, padrões do jóquei): os tamanhos absolutos sobem ×1,5 para não ficarem finos.
- **`PPM_ARTE`** fica 12. Os cavalos se sobrepõem um pouco mais na pista; é só visual.

### 4. Testes

- `moldes-test`, `fx-test` e `ui-test` deixam de supor 64 e 9.
  - Passam a ler `M.w` e `M.frames`.
  - Ganham casos para o esforço e para a troca 97/94.
- O teste de reprocessar `raw/` byte a byte passa a valer para o lote novo.
- `check.sh` completo no fim.

## Entregas (cada uma termina com o jogo publicado para teste manual e espera aprovação)

1. Gerador em 96 px + dry-run (lista de chamadas e custo), sem gastar.
2. Fase `mestres` paga e folha com os 3 lisos (cruzeiro e esforço).
3. `piloto` e `versoes` pagos e folha dos 12.
4. Jogo lendo os moldes de 96 px e os dois ciclos, com os encaixes. Publicado para teste.
5. Gestos de ócio em 96 px, testes e `check.sh`, depois o push (com o seu "Sim, envie").

## Revisão depois das opiniões externas (2026-12-04)

Opiniões ouvidas: Gemini (web), uma revisão de arte e animação por outro modelo Claude, uma revisão de interface e risco
técnico e uma pesquisa na documentação do PixelLab.

### Pontos em comum

- **O galope por texto (animate-with-text-v3) ainda lê como trote:**
  - não tem suspensão clara;
  - o corpo, a cabeça e a cauda mudam de forma a cada quadro;
  - cada um dos 12 moldes sairia com um galope diferente.
- **Patas de perto e de longe no mesmo tom** viram borrão no celular.
- **A troca 97/94 pode piscar** e o esforço difere pouco do cruzeiro.
- **Com 1,5×, os cavalos se sobrepõem nas raias.**

### Teste do animador por esqueleto (10 gerações)

O `animate-with-skeleton-v3` do PixelLab anima a partir de um esqueleto por quadro. Desenhei por código um galope de
corrida de quatro tempos (Muybridge: suspensão com as patas recolhidas, extensão longa, sobe e desce do corpo, cabeça que
acompanha a passada). O resultado tem suspensão de verdade e o corpo firme, sem tremer. Está na folha
`https://claude.ai/artifact/BUmYWCSPmHVX66C9Ds5HEZ`, na seção "Comparação de métodos".

### Mudanças propostas

1. **Galope pelo esqueleto desenhado, não por texto.**
   - O mesmo movimento serve para os 12 moldes.
   - O esqueleto de cada molde é estimado a partir da pose dele (1 geração), e as pernas se ajustam ao porte.
   - Custo: cerca de 4 gerações por ciclo de 12 quadros.
2. **Cruzeiro e esforço com 12 quadros cada, na mesma fase.**
   - A troca não pula de quadro.
   - O esforço fica mais marcado: pescoço bem mais baixo, passada mais longa, jóquei deitado.
   - Cadência mais rápida no esforço.
3. **Troca mais estável (só visual):**
   - continua a regra 97/94;
   - mais um tempo mínimo de cerca de 0,7 s em cada modo.
4. **Limpeza depois da classificação:**
   - estabilizar os quadros pela sela;
   - patas do lado de longe no papel "sombra do pelo";
   - tirar pixels soltos, a rédea fina e o número da manta.
5. **Critério automático de movimento:**
   - pelo menos um quadro de suspensão por ciclo;
   - a metade do ciclo não pode repetir a outra.
6. **Raias:** o desenho continua de trás para a frente, e o anel do jogador fica mais forte. Isso é conferido na entrega 4
   com os moldes novos.

**Custo previsto por molde:** retrato, parado e pose (3), esqueleto (1), cruzeiro (4) e esforço (4), cerca de 12. No total,
de 150 a 200 com as repetições. Os gestos de ócio entram no fim, se sobrar saldo.

## Deixado para quem implementa

- Nomes internos.
- A ordem dos ajustes de encaixe.
- O valor exato de cada limite ×1,5 (arredondado para cima).
