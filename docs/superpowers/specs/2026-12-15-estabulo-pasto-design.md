# Estábulo em pasto (P1) — design

Status: aguardando a aprovação do dono. O builder check foi feito em 2026-12-15 e as respostas do dono já estão incorporadas.
Data: 2026-12-15.
Maquete escolhida: `research_notes/Interface fazenda e estábulo/exemplos-3/index.html`, variante P1. A pasta fica fora do repositório, ao lado de `mmorpgHorse/`.
Design de base: `docs/superpowers/specs/2026-12-09-rancho-estabulo-design.md`.

## 1. Por quê
O Estábulo E1 aprovado, que já está na `main`, mostra um cavalo dentro de uma baia fechada. As miniaturas ficam à esquerda e, embaixo da tela, há dois blocos: a linha da Diária e a lista "Suas montarias" com "Expandir estábulo".

O dono (Vinicius) quer que a tela pareça um lugar onde **todos os cavalos dele vivem juntos**:
- um pasto aberto, não apertado;
- cada cavalo inteiro;
- o selecionado na frente e os outros atrás.

Ele também quer tirar os blocos de baixo ("não precisamos mais da parte de baixo").

Ele viu duas maquetes em 2026-12-10, P1 (pasto com o celeiro ao fundo) e P2 (campo aberto), e escolheu a **P1**. Ele também disse que a versão atual do celular "está boa também": a baia não tem defeito, e o pasto é uma mudança de direção escolhida.

## 2. Metas, não-metas e antimetas
**Metas**
- A cena do Estábulo vira o pasto P1 com **todos** os cavalos do jogador: 2 a 5 vagas, e até 8 em saves antigos.
- O selecionado fica na frente, inteiro, e os outros ficam atrás, em profundidade. Tocar num cavalo do pasto o seleciona.
- Sem blocos embaixo da tela. A Diária e a compra de vaga viram placas na cena.
- A primeira tela segue as regras do E1:
  - no máximo 30 palavras a 360×780;
  - nada atrás da barra de abas;
  - alvos de toque com 44 px ou mais;
  - o mesmo contraste do E1.

**Não-metas**
- Mudar o cartão, as 5 ações, o "Preparar para a corrida" ou o rostinho e a barrinha da felicidade. Eles ficam como estão na `main`.
- Mudar qualquer regra de jogo ou preço. A vaga segue com `stableSlotPrices` e `stableSlotsMax`, de `data.js`.
- O Rancho (A4), que é a etapa 2. Os cavalos na cerca do Rancho são outra coisa.
- Arte paga. Tudo é desenhado por código, como a baia (`baia.js`), salvo se o dono aprovar um orçamento depois.

**Antimetas** (é falha mesmo que "funcione")
- A troca para o Estábulo ficar mais lenta que hoje. Hoje ela já custa cerca de 2× a da `main`: 98 contra 50 ms com a máquina livre, e acima do teto de 130 ms com a máquina carregada.
- Cavalos cobrindo a cabeça de outro, ou cortados pela borda.
- Cena poluída com 8 cavalos.
- Perder o jeito de comprar vaga ou de resgatar a Diária.

## 3. Restrições
- **Guia de arte (`docs/arte/guia.md`):** valem a paleta RESURRECT64, a grade e as exceções do E1 já aprovadas: grade fina no cenário parado, uma camada de luz suave, contorno colorido e ícones a 2×.
  - **Exceção nova, aprovada em 2026-12-10:** o cavalo da frente aparece em **1,5×** (ver o §6). Ela entra no guia escrita como as outras.
- **Regra visual:** a mudança passa por estudo, revisão do Fable com esforço alto, fontes e 2 opiniões antes da proposta final (ver o §10a). O Fable volta em 2026-12-16.
- **Orçamento do quadro:** valem os limites do §9 do guia, os mesmos que o `baia.js` cumpre: até 16 MB de memória por tela e até 2 ms de JS por quadro.
  - O teto da troca de tela, `TETO_FLUIDEZ.estabulo`, não muda.
  - O alvo é a troca não ficar mais lenta que a do E1 de hoje; de preferência, mais rápida.
- **Determinismo:** o pasto não mexe em save, corrida nem seed. Os lugares dos cavalos dependem só da ordem de `state.mounts` e das trocas feitas na tela, sem nenhum sorteio.
- Build só com `node prototype/build.mjs`, sem dependências e com commit num ramo `feat/...`.

## 4. Abordagens consideradas
| | O quê | Troca | Decisão |
|---|---|---|---|
| P1 | Pasto com cerca baixa, o celeiro pequeno ao fundo, morros e árvores | Ainda passa "seu estábulo"; perde o calor do lampião | **escolhida** |
| P2 | Campo aberto com lago e ipê, sem construção | É a mais arejada e a mais leve, mas vira só cenário | descartada |
| Manter o E1 | A baia atual | Já aprovada e na `main`; mostra um cavalo por vez | fica até o P1 sair |

## 5. O que o dono decidiu
1. **Pasto P1 (2026-12-10).** O selecionado fica inteiro na frente, com um anel dourado na grama e a plaquinha com o nome numa estaca. Os outros ficam atrás, em profundidade.
2. **Cavalo da frente em 1,5× (2026-12-10).** É uma exceção ao guia.
3. **Saem (2026-12-10):**
   - a linha "Recompensa…" (`diariaCartaoHtml`);
   - o bloco "Suas montarias" (`montariasHtml`), com o "Expandir estábulo";
   - as miniaturas da esquerda (`estb-mini`, `drawEstbMini`).
4. **Diária (2026-12-10):** vira uma caixa de correio pequena na cerca do pasto. Ela tem um selo quando há prêmio para pegar, e o toque abre a Diária. Fica ali até o Rancho existir. Os estados estão no §9a.
5. **Comprar vaga (2026-12-10 e 2026-12-15):** uma placa "+ vaga · 2.000" na cerca, com o preço real de `precoVaga()`. Ela aparece só quando ainda existe vaga para comprar (`precoVaga() != null`).
   - O toque **pede confirmação**, com um painel pequeno: "Comprar 1 vaga por 2.000 de Ouro?", e os botões Comprar e Cancelar.
   - Comprar roda a ação `expandir` que já existe, com as mesmas regras, o mesmo preço e `gravaGasto`.
   - Sem Ouro, ou com a reserva do páreo travando, o toque mostra o motivo de hoje ("Falta Ouro…" ou `reservaTxt()`) e não compra.
   - Hoje o "Expandir" cobra no toque; a confirmação é nova e vale só na placa.
6. **Ordem (2026-12-10):** primeiro a felicidade, que já está na `main` em `aaf47a59`, depois o pasto.
7. **Troca de seleção (2026-12-15): os dois cavalos trocam de lugar.**
   - Tocar num cavalo o traz para a frente, e o que estava na frente vai para o lugar exato dele. Os outros não se mexem: fica fácil achar um cavalo de novo, e só dois cavalos mudam.
   - O fundo só é assado de novo quando um dos dois está no plano do fundo.
   - Os lugares iniciais seguem a ordem de `state.mounts`, com o cavalo mostrado na frente.
   - A troca não muda `state.mounts` nem o save; vale só para a tela. Ao voltar para a aba, a cena recomeça do jeito inicial.
8. **Marcas na cena (2026-12-15).** Elas substituem o que só existia em "Suas montarias":
   - uma fitinha "Ativa" sobre o cavalo ativo, mesmo quando ele não é o da frente; o cartão continua mostrando Ativa ou Tornar ativa;
   - um balãozinho "+" sobre cada cavalo com pontos livres;
   - a contagem de vagas, como "3/4", na placa de vaga; com o estábulo cheio, uma plaquinha só com "5/5".

   Nada disso põe palavras novas na primeira tela, porque são números e ícones. O leitor de tela ouve o texto completo.

## 6. Como fica
**Celular (360×780).** Tem as mesmas áreas do E1: a cena em cima; o cartão, as ações e o botão verde embaixo; tudo acima da barra de abas.
```
[logo]              [pedras] [ouro] [capacete]
  céu · serra · nuvens
  ── celeiro pequeno no morro ──      [✉ Diária •]
  ═══ cerca baixa ═══ [+ vaga · 2.000 · 3/4] ═══
     🐴(meio) ⁺        🐴(meio) 🎗Ativa
        🐎  (frente, 1,5×, anel dourado)   [BRASA]
[ cartão: nome, sexo, Ativa, estrelas, Nv, elemento, raridade, rosto+barra, Poder, 6 status ]
[ Treinar ][ Pontos ][ Cruzar ][ Equipar ][ Alimentar ]
[        Preparar para a corrida        ]
[ abas ]
```
**PC (1280×800):** a cena fica no centro e o cartão à direita, como no E1.

**Profundidade e tamanhos** (revisão do Fable, P1 e P2, e o estudo de profundidade, versão mínima: decisões de
2026-12-16). São três planos, e todo cavalo cai em pixel inteiro de tela (`Pasto.escalas`).
- **Frente:** só o selecionado, de pé sobre o anel dourado. A 360×780@3 (k = 4) usa 6 pixels do aparelho por pixel do
  molde. A 360×640@2 (k = 3) usa 4, ou seja 1,33× o do meio. No PC (k = 2) usa 3.
- **Meio:** até 2 cavalos, 4, 3 e 2 pixels do aparelho por pixel do molde nos mesmos aparelhos. Respiram, piscam e mexem
  rabo e orelha (idle), e pastam.
- **Fundo:** o resto, parado e assado junto do cenário, em até dois tamanhos: a k = 4, 3 e 2; a k = 3, 2 e 1; a k = 2,
  só 1. Mais claro por um véu de ar (mais forte nos menores), com o contorno escuro também clareado, encaixe na paleta e
  sem alfa parcial. Parte deles já assada pastando.

Tamanho e altura saem da mesma linha do horizonte: a base de cada cavalo fica em
`yh + (baseFrente − yh) × z / zFrente`, com folga de 4,5% de H, e os cascos sempre no pasto. A sombra é centrada sob os
cascos e encolhe com o cavalo. A ordem de desenho é a da base (o mais alto primeiro).

Os lugares não deixam nenhuma cabeça coberta: nem a do cavalo de pé, nem o lugar da cabeça baixa de quem pasta. O "+"
e a fitinha da ativa vão no dorso de cada cavalo. As marcas, a caixa de correio e a placa de vaga contam como
obstáculos, e as tábuas são menores (cerca de 16 pixels de arte), com o toque de 44 px invisível. Só pasta quem tem
livre o lugar da cabeça baixa.

Os gestos novos seguem uma agenda fixa por hash do lugar e do tempo, sem sorteio. O da frente pasta pouco; os do meio,
cerca de metade do tempo. Com movimento reduzido, a cena fica parada. Depois, à parte: um gesto raro no fundo (um
cavalo por vez). O passo de andar fica para depois e só no PC; a paralaxe fica de fora.

**Altura da cena:** é a mesma do E1 em cada tamanho, e a função de lugares recebe esse W×H fixo. Com 6 a 8 cavalos, o conteúdo se aperta dentro da cena: o fundo sobe e o céu encurta. A cena nunca empurra o cartão nem os botões.

**Seleção.**
- Tocar num cavalo faz ele trocar de lugar com o da frente (§5.7). O cartão, a plaquinha e o `vitAnuncioTxt` mudam junto.
- Cada cavalo que não está na frente tem um **botão transparente sobre ele**:
  - a área de toque tem 44×44 px ou mais e pode passar do desenho; onde duas áreas se cruzam, vence o cavalo mais à frente;
  - o `aria-label` traz o nome e o estado, por exemplo "Ventania, ativa, 4 pontos livres";
  - não tem texto visível, então não conta nas 30 palavras.
- A ordem do Tab vai da frente para o fundo e da esquerda para a direita.
- A troca usa a mesma entrada curta do E1 (`vit--entra-e/d`) no cavalo que vem para a frente. Com movimento reduzido, a troca é seca.

**Adendo de 2026-12-17: barra de fichas sobre o céu.** O dono testou o pasto e pediu os ícones de cada cavalo "na lateral
ou numa barra em cima". Passou pela `/revisao-visual`: as duas opiniões do Fable rejeitaram a coluna lateral (cobre os
cavalos da borda) e a faixa nova (empurra o verde para trás da barra de abas). O dono escolheu a V3 da prévia.
- Uma ficha de 24 pixels de arte por cavalo da cena, soltas sobre o céu no canto de cima à esquerda do palco, cada uma no
  meio de um alvo de 44×44. Com 8 cavalos são 352 px, que cabem em 360. Não acrescenta altura nem palavras.
- A ficha mostra a cabeça do cavalo com a pelagem e as marcas, um filete na cor do elemento na base e, na ativa, o
  quadradinho de ouro no canto. Sem o selo "+", que a cena já mostra.
- Ordem fixa, a de `state.mounts`: a barra não muda com a troca de lugares.
- O mostrado tem a borda de ouro de 2 pixels de arte e uma setinha para a cena. Tocar na ficha dele não faz nada.
- A barra é a lista do leitor de tela e do teclado ("Cavalos do estábulo", `aria-current` no mostrado, o mesmo nome dos
  botões da cena). Os botões transparentes da cena ficam só para o toque (`aria-hidden`, fora do Tab). Isso troca a
  ordem do Tab descrita acima.
- Com um cavalo só, não há barra. A barra nunca cobre a caixa ou a cabeça de um lugar nem as placas (conferido em
  360×780, 360×640 e 1280×800, com 2, 5 e 8 cavalos; bloco `estabulo-barra` do `ui-test`).
- As fichas ficam guardadas por aparência; as que faltam saem no aquecimento. A tela as copia numa tira só (um canvas
  por baixo dos botões): com um canvas por ficha a troca para o Estábulo custava de 15 a 28 ms a mais com a CPU 4×; com
  a tira, a diferença ficou dentro do ruído da medição (2026-12-17, máquina carregada).

## 7. Arte
- **Cenário:** desenhado por código no estilo do `baia.js`, com as camadas assadas uma vez por tamanho (céu, morros, celeiro, cerca, grama) e pintadas a cada quadro.
  - Do `baia.js`, aproveita o que servir: o assado por tamanho, a luz suave e a vida da cena (nuvens, pássaros).
  - A baia em si sai.
- **Região:** os morros vêm das camadas da região do Cerrado que a baia já usa (`baiaRegiao`).
- **Cavalos:** os sprites do próprio jogo, com as pelagens de verdade (`SP.drawHorse`, `comVisuais`), não as cores trocadas da maquete.
- **1,5×:** o cavalo da frente cai em pixels inteiros de tela. Como o construtor garante isso fica com ele (§11), e o guia registra a regra.
- **Placas e marcas:** a caixa de correio da Diária, a placa de vaga, a fitinha "Ativa" e o balãozinho "+" são desenhados por código na paleta. O texto e os números ficam por cima, em HTML, para leitura e toque, como o letreiro do E1.

## 8. Desempenho
- Os cavalos do fundo ficam assados na camada parada e só são redesenhados quando muda a lista de cavalos ou quando uma
  troca envolve o fundo. Os que pastam no fundo já entram assados nessa pose: custo zero por quadro.
- Por quadro, no máximo 1 cavalo da frente e 2 do meio são animados.
- Os quadros do pastar (4 por cavalo da frente ou do meio, gerados por código a partir do molde) e os lugares são feitos
  no aquecimento, nunca na troca de tela. Enquanto o jogo aquece, o laço do pasto desenha 2 quadros por segundo.
- O assado não pode cair dentro da troca de tela medida; vale a mesma lição do E1 (passo de aquecimento, `baiaPasso`).
- Medir com o `fluidez.mjs` e com as réguas do ui-test já usadas na baia: custo por quadro, memória e troca de tela com a CPU 4× mais lenta. Relatar ao lado da `main` e do E1.

## 9. Testes (mínimo)
- **Função pura de lugares, de 1 a 8 cavalos:**
  - nenhum cavalo cobre a cabeça do da frente;
  - todos ficam inteiros dentro da cena em 360×780@3, 360×640@2 e 1280×800;
  - o resultado é determinístico;
  - uma troca muda só os dois cavalos envolvidos.
- **ui-test do Estábulo:**
  - tocar num cavalo o seleciona e troca só dois lugares;
  - os botões funcionam pelo teclado e pelo leitor de tela;
  - a Diária tem selo só quando dá para resgatar, e o painel abre e resgata;
  - a placa de vaga aparece só quando `precoVaga() != null`, confirma antes de comprar, e Cancelar não gasta nada;
  - sem Ouro, a placa mostra o motivo;
  - a fitinha "Ativa", o "+" e o "3/4" estão certos;
  - no máximo 30 palavras, nada atrás da barra, e a regra dos `icones` e o contraste passam.
- **Regressões:**
  - as conferências antigas que dependiam das miniaturas, do cartão da Diária e de "Suas montarias" são reescritas sem perder cobertura: resgate da Diária, compra de vaga e aviso de reserva;
  - as capturas oficiais `final-02-estabulo` e `final-22-diaria` são regravadas de propósito.

## 9a. Diária (estados)
- A placa da Diária está sempre na cerca.
- O **selo** aparece só quando dá para resgatar (`IT.diariaEstado(...).pode`). Isso vale também com a mochila cheia; nesse caso o painel explica, como hoje.
- O toque abre um painel sobre a área do cartão:
  - com prêmio, o mesmo conteúdo do cartão grande de hoje: dia n/7, o prêmio, "Ver os 7 dias", Resgatar e o motivo de mochila cheia;
  - sem prêmio, a linha de hoje: "Recompensa: amanhã X" ou "volte amanhã".
- Depois de Resgatar, o painel continua aberto e mostra a linha de amanhã.
- O painel fecha com Fechar, com toque fora ou com Esc, e o foco volta para a placa.
- O painel aberto não conta nas 30 palavras da primeira tela, porque é o jogador quem o abre, como o painel da comida.

## 10. Decisões menores minhas (dono, confira)
- A caixa de correio da Diária fica do lado direito da cerca, como no design do Rancho A4 ("caixa de correio Diária"), para as duas cenas combinarem.
- Com o estábulo cheio (5/5, ou 6 a 8 em saves antigos), a placa "+ vaga" some e fica só a plaquinha "5/5". É a mesma regra de hoje: o "Expandir" não aparece quando não dá para comprar.

## 10a. Ordem do trabalho e revisão visual
1. Protótipo no ramo: cena, lugares, marcas e placas funcionando, ainda sem capturas oficiais.
2. Revisão do protótipo pelo Fable com esforço alto, mais 2 opiniões (regra visual), com as medições do §8.
3. Ajustes, lugares e tamanhos travados, e a exceção escrita no guia.
4. Testes finais, capturas oficiais regravadas de propósito, `check.sh` e memória.

## 11. Deixado para o construtor
- **Destino do `baia.js`:** virar `pasto.js` ou conviver com ele. Se a baia sair, decidir também sobre os testes dela e sobre a imagem embutida `telas/estabulo`, que o E1 já apontou como sem uso.
- **Posições:** os lugares e o espaçamento exatos de cada plano, dentro do §9.
- **Pixels inteiros:** como fazer o cavalo da frente cair em pixels inteiros de tela em todos os tamanhos.
