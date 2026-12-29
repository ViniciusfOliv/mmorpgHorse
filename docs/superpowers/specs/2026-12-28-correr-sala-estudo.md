# Refino de Correr, sala e resultado: estudo, propostas e prévia (2026-12-28)

Estado: **esperando a escolha do Vinicius.** Nada foi implementado no jogo e não há plano escrito. As três propostas são só de
interface: nenhuma muda regra do §8 do `CLAUDE.md`, número de balanceamento nem campo do save. O que pediria mudança de regra está
separado na seção 8 e nas decisões R1 a R3.

- Prévia navegável: `anexos/2026-12-28-correr-sala-previa/index.html` (abrir no navegador; não depende do build). Ainda não foi
  publicada como artefato.
- Capturas de hoje (84 imagens, fora do repositório):
  `C:\Users\Vinic\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_6085e0ab-2767-48a2-b483-4adc624ff388\correr-sala-capturas\`
  (números em `medidas-hoje.json`, na mesma pasta). Catorze delas, em cópia leve, estão em `anexos/2026-12-28-correr-sala-previa/capturas/`.
- Fotos da prévia (103 imagens, 360 × 640, 360 × 780 e PC, fora do repositório):
  `C:\Users\Vinic\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_6085e0ab-2767-48a2-b483-4adc624ff388\correr-sala-previa-fotos\`
  (números em `medidas-previa.json`). Dez delas estão em `anexos/2026-12-28-correr-sala-previa/fotos/`.
- Relatório completo da pesquisa:
  `C:\Users\Vinic\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_6085e0ab-2767-48a2-b483-4adc624ff388\correr-sala-referencias.md`
- Faltam as opiniões de fora (dois revisores e o Gemini Pro), que nas telas anteriores entraram antes da escolha (seção 6).

## 1. O pedido

"Menu confuso e com muita informação." Do que ele já disse nas outras telas, vale aqui: fundo com cara de jogo de cavalos; informação
em menus, não toda exposta; clareza do que fazer e do resultado.

Dentro do escopo: a aba Correr (cavalo, entrada, "Procurar corrida"), a sala de largada (a preparação de 12 s) e o resultado (pódio,
prêmio, foto de chegada, o que vem depois). Fora: a corrida animada, o chip da sala no cabeçalho e o balão do Rancho (Entrada P1),
os números da economia, a sala dos ginásios e o treino AFK.

## 2. As telas de hoje (medido no jogo)

Save de teste: Brasa nível 16, mais dois cavalos (Maré e Ipê), 5.000 de Ouro, entrada de 100. "Telas" é a altura da página dividida
pela da janela. "Números" é quantos valores numéricos há no texto. Nomes de captura sem a extensão; todas existem em 360×640, 360×780
e 1280×800, com a página inteira e com a 1ª tela (`-1a-tela`).

| Passo (captura) | 360×640 | 360×780 | 1280×800 | Palavras | Números | Botões | O que o jogador decide |
|---|---|---|---|---|---|---|---|
| Aba Correr, veterano (`hoje-01-correr-veterano-*`) | 1,1 tela | 1,0 | 1,0 | 29 | 7 | 7 (3 são ⓘ) | a entrada (3 opções) e ir |
| Aba Correr, novato (`hoje-01-correr-novato-*`) | 1,3 | 1,1 | 1,0 | 53 | 8 | 7 | idem |
| Aba Correr, sem Ouro (`hoje-01-correr-sem-ouro-*`) | 1,3 | 1,05 | 1,0 | 55 | 10 | 7 | treino gratuito |
| Aba Correr com a sala aberta (`hoje-05-correr-sala-aberta-*`) | 1,3 | 1,05 | 1,0 | 58 | 9 | 7 | voltar à sala |
| **Sala** (`hoje-03-sala-*`) | **2,9** | **2,4** | **2,4** | **160** | **34** | 9 | trocar de cavalo (se tiver outro); largar já ou esperar |
| Sala com as duas dobras abertas (`hoje-04-sala-dobras-abertas-*`) | 3,6 | 3,0 | 3,0 | 264 | 56 | 9 | idem |
| Resultado, vitória (`hoje-07-resultado-vitoria-*`) | 1,8 | 1,5 | 1,8 | 144 | 43 | 6 | correr de novo ou sair |
| Resultado, 2º com prêmio (`hoje-07-resultado-premio-*`) | 1,9 | 1,6 | 1,9 | 167 | 49 | 6 | idem |
| Resultado, sem prêmio (`hoje-07-resultado-sem-premio-*`) | 2,0 | 1,6 | 1,9 | 171 | 49 | 6 | idem |
| Resultado, aba Momentos (`hoje-09-resultado-momentos-*`) | 2,2 | 1,8 | 2,0 | 163 | 62 | 6 | idem |

Também na pasta: a aposta trocada (`hoje-02-aposta-100-*`), a corrida no início (`hoje-06-corrida-*`) e o palco do resultado no
Pódio e na Foto (`hoje-08-resultado-*-palco-*`). Não saiu nenhuma subida de nível nas quatro corridas da captura; a prévia mostra
onde ela aparece com um exemplo inventado.

### Onde está o "confuso e com muita informação"

1. **A sala pede 160 palavras e 34 números em 12 segundos.** Lendo a 200 a 250 palavras por minuto, isso leva de 40 a 50 s. É a
   única tela do jogo com relógio e é a mais longa do fluxo (2,4 a 2,9 telas). `hoje-03-sala-360x780`.
2. **A única escolha da sala está fora da 1ª tela.** "Trocar de cavalo" fica na 3ª caixa ("Sua estratégia"), abaixo do resumo, do
   traçado e do mapa. Os rivais, que são o que mais se quer ver numa sala, vêm por último, na 4ª caixa. `hoje-03-sala-360x780`.
3. **A mesma coisa é dita várias vezes na sala.** A entrada de 100 aparece 3 vezes (resumo, relógio e botão); o Poder do cavalo,
   3 (estratégia, nota da troca e corredores); o cavalo do jogador, com nome, raridade e elemento, 3 (resumo, estratégia e
   corredores); a distância, 2; e o traçado em porcentagem repete o que o resumo ("muitas curvas") e a legenda do mapa já dizem.
4. **"Sua estratégia" não tem estratégia.** A caixa tem o retrato grande do cavalo (que o jogador acabou de ver na aba Correr) e os
   botões de troca. O título promete uma decisão que não existe.
5. **A aba Correr gasta a tela com o que não é decisão.** O cartão do cavalo (retrato, raridade, elemento, XP, Poder, liga, dois ⓘ)
   ocupa metade da tela e não tem ação. A entrada, que é a decisão, mostra "Entrada" três vezes e não diz quanto pode render. Para
   trocar de cavalo é preciso ir ao Estábulo. No celular baixo, com os três avisos do novato, "Procurar corrida" sai da 1ª tela
   (y = 654 de 640), sobra já anotada no `ESTADO.md`. `hoje-01-correr-novato-360x640-1a-tela`.
6. **O resultado responde "quanto ganhei?" em três números e dois saldos.** Entrada, Prêmio e Resultado na mesma linha, com o mesmo
   peso; o saldo no topo e de novo na caixa. O número que importa (o líquido) é o terceiro. `hoje-07-resultado-vitoria-360x780`.
7. **Quatro botões iguais empilhados no resultado.** "Correr de novo | Voltar" e, colado embaixo, "Chegada | Momentos": duas ações
   e duas abas com o mesmo desenho. Com a chave "Pódio | Foto" no palco, são três pares de botões. "Voltar" não diz para onde.
8. **A manchete vem depois do pódio.** O lugar em que o jogador chegou só aparece abaixo do palco e dos nomes; quando o jogador não
   está no pódio, a 1ª coisa que a tela mostra são três cavalos dos outros.
9. **"Correr de novo" fica fora da 1ª tela em dois dos três tamanhos:** a 360×640 (y = 598 a 637 de 640) e no PC (y = 777 a 782 de
   800). `hoje-07-resultado-*-1280x800-1a-tela`.
10. **Defeitos de desenho:** a coluna "Prêmio" da chegada corta em "PRÊ" a 360 px (sobra já anotada); a nota do Dado da Sorte se
    repete embaixo de toda tabela; o ⓘ da liga cai sozinho numa linha na aba Correr. `hoje-07-resultado-sem-premio-360x780`.
11. **"Sair sem cancelar"** é um rótulo que precisa de explicação (o nome acessível tem 11 palavras para explicá-lo).
12. **PC:** a mesma coluna de 520 px no meio de 1.280, com a sala em 2,4 telas. `hoje-03-sala-1280x800-1a-tela`.
13. **Fora da linguagem das telas novas** (gaveta, botão que diz o destino, uma ação principal por tela).

O que já está bom e fica: o resumo de três linhas da sala (Entrada P1), a foto de chegada que abre sozinha na chegada apertada, as
duas linhas de "Como foi a corrida", o botão que diz o custo ("Largar! (−100 Ouro)") e o relógio único.

### O que existe hoje e para que serve (nada pode se perder)

| # | O que existe | Para que serve | A | B | C |
|---|---|---|---|---|---|
| 1 | Aba Correr: cartão do cavalo ativo (retrato, raridade, elemento, XP, Poder, liga, ⓘ) | saber quem corre | uma linha | "Quem corre", com "Trocar" | faixa sobre a cena, com "trocar" |
| 2 | Três entradas (50, 100, 250), apagadas sem Ouro | escolher quanto vale | ficam; uma frase diz o prêmio | cada uma com o teto do prêmio | idem B |
| 3 | ⓘ do pote, do Poder e da liga | explicar | o do pote fica; os outros na ficha do cavalo | idem A | idem A |
| 4 | Três avisos do novato | ensinar antes da 1ª sala | ficam | "Como funciona ›" abre os três | idem B |
| 5 | Aviso e botão do treino gratuito (sem Ouro) | não travar o jogador | fica | fica | fica |
| 6 | Sala aberta vista de fora ("larga sozinha em N s", "Voltar à sala") | não perder a sala | fica | fica | fica |
| 7 | "Sair sem cancelar" | sair sem fechar a sala | "‹ Sair · a sala continua" | idem | idem |
| 8 | Placa: sala, páreo nº, nome da pista | saber onde é | fica | o nome no topo; o nº do páreo na gaveta da pista | idem B |
| 9 | Resumo: clima para o seu cavalo | ler a sala de relance | linha mais curta | ladrilho "Clima", com cor | pílula sobre a cena |
| 10 | Resumo: distância e o que a pista pede | idem | linha mais curta | ladrilho "Pista" | pílula |
| 11 | Resumo: entrada e prêmios | saber quanto vale | linha mais curta | ladrilho "Prêmio" | pílula |
| 12 | Dobra "Ver a conta do pote" (pote, taxa, prêmios, saldo depois) | conferir a conta | dobra | gaveta do ladrilho "Prêmio" | gaveta da pílula |
| 13 | Traçado em % e mapa da pista | ver a pista | dobra "Pista e dicas" | gaveta "Pista" (no PC, aberto ao lado) | gaveta |
| 14 | Dobra das dicas (clima em pontos, Dado da Sorte e a sua Sorte, traços, troca sugerida) | entender o porquê | na mesma dobra | gavetas "Clima" e "Pista" | idem B |
| 15 | "Sua estratégia": retrato e dados do cavalo | saber quem corre | uma linha | a linha "VOCÊ" da lista | a raia "VOCÊ" e o cavalo na cena |
| 16 | "Trocar de cavalo", com o motivo de quem não entra | a escolha da preparação | sobe para a 2ª caixa | botão que abre a gaveta, com o clima de cada um | idem B |
| 17 | Corredores: raia, dono, cavalo, elemento, raridade, nível, Poder | conhecer os rivais | uma linha cada (sem a raridade) | uma linha, com barra de Poder | raia com nome e Poder; o resto no toque |
| 18 | Relógio "Larga sozinha em N s (−100 de Ouro)" | saber o prazo e o custo | barra que esvazia | idem A | número grande na cena |
| 19 | Botão "Largar! (−100 Ouro)" | largar já | fica | "Largar agora · −100" | idem B |
| 20 | Resultado: pódio com nomes; chave "Pódio \| Foto"; foto com legenda | o momento da chegada | fica | fica (sem os nomes do pódio na 1ª tela; estão na chegada) | fica, no lugar da cena |
| 21 | Manchete ("Vitória! 1º de 4") | o resultado | fica | vira o placar (lugar grande) | idem B |
| 22 | Entrada, Prêmio, Resultado | a conta do dinheiro | uma linha | o líquido grande; o recibo pequeno | idem B |
| 23 | Brindes (Pedra Negra, Pergaminho, Selo; "mochila cheia") | saber o que caiu | ficam | etiquetas no placar | idem B |
| 24 | "Como foi a corrida": climas e a diferença para o vizinho | o porquê | a frase da chegada; os climas nos momentos | idem; os climas na gaveta | idem B |
| 25 | XP ganho e barra; saldo | progresso | barra numa linha; saldo só no topo | idem A | idem A |
| 26 | Subiu de nível, pontos livres e "Distribuir"; skill nova | progresso | fica | faixa com "Distribuir ›" | idem B |
| 27 | "Correr de novo" e "Voltar" | o que vem depois | "Correr de novo" e "Voltar para Correr" | idem A | "Correr de novo" e "Sair", no rodapé |
| 28 | Abas "Chegada \| Momentos"; tabela com tempo e prêmio; lista de momentos | o detalhe | duas dobras | uma gaveta com as duas abas (no PC, ao lado) | idem B (gaveta) |
| 29 | Nota do Dado da Sorte embaixo da tabela | explicar o Dado | sai da tabela; fica nas dicas da sala | idem A | idem A |

## 3. Referências de fora (só estrutura de interface; nada de arte, tela ou nome copiado)

Páginas abertas e lidas por um subagente (o conteúdo veio resumido pela ferramenta de leitura, não do HTML bruto). São 36 no
relatório completo; aqui, as que sustentam alguma escolha.

| Fonte | Lição |
|---|---|
| [NN/g, revelação progressiva](https://www.nngroup.com/articles/progressive-disclosure/) | O essencial à vista, o resto numa segunda camada com rótulo claro; dois níveis bastam. |
| [W3C, WCAG 2.2.1](https://w3.org/WAI/WCAG21/Understanding/timing-adjustable) | Quando o limite de tempo é necessário, tirar do trecho cronometrado tudo o que puder ser feito antes. |
| [Xbox, diretriz 116](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/116) | Limite de tempo só quando essencial; a contagem de sala multijogador é a exceção aceita. |
| [NN/g, escassez e pressão de tempo](https://www.nngroup.com/articles/scarcity-principle-ux/) | Pressão de tempo faz agir antes de estar pronto. |
| [Laws of UX, Hick](https://lawsofux.com/hicks-law/) | Decidir demora mais com mais opções; destacar a recomendada. |
| [Laws of UX, agrupamento](https://lawsofux.com/chunking/) | Poucos blocos com nome e hierarquia, não uma lista corrida. |
| [Racing Post, Smart View](https://racingpost.com/news/smart-view-is-available-on-the-racing-post-app-how-to-read-the-revolutionary-new-racecard-azxP74r0pITi) | Cartão do páreo: cada corredor com cabeçalho curto e fixo, barras com cor de semáforo, e o atributo que não diferencia fica de fora. |
| [Racing Post, três densidades](https://www.racingpost.com/news/racecards-redefined-on-the-racing-post-app-introducing-standard-expert-and-compact-view-aAl2s6d6ogWg/) | O mesmo cartão em versão enxuta (padrão), completa e compacta. |
| [Flatstudio, cupom de aposta](https://www.flatstudio.co/blog/why-your-betslip-is-wrong-ux-of-a-trading-terminal) | A hesitação saiu reordenando e tirando um passo, sem cortar conteúdo. |
| [Gigwise, apps de aposta no celular](https://www.gigwise.com/seven-mobile-first-design-choices-that-make-betting-apps-faster-and-easier-to-use/) | Valor apostado e retorno possível no mesmo bloco, junto do botão; o botão trava depois do toque. |
| [Baymard, checkout](https://baymard.com/blog/checkout-page-design-examples) | Total à vista antes de pagar; o botão diz exatamente o próximo passo. |
| [GOV.UK, conferir respostas](https://design-system.service.gov.uk/patterns/check-answers/) | Tela de revisão antes de enviar, com "alterar" ao lado de cada escolha. |
| [NN/g, confirmação](https://www.nngroup.com/articles/confirmation-dialog/) | Não confirmar o rotineiro; o botão nomeia o resultado. |
| [ConsenSys, ZED RUN](https://consensys.com/blog/zed-run-the-future-of-horse-breeding-and-racing) | Corrida automática com taxa: poucos campos fixos por corrida; o cavalo que não pode entrar aparece apagado. |
| [uma.guide, tutorial do Umamusume](https://uma.guide/guides/beginners-tutorial) | Antes da corrida, uma decisão só, que já vem escolhida; a compatibilidade com a pista numa nota. |
| [Riot, interface do TFT](https://teamfighttactics.leagueoflegends.com/en-gb/news/game-updates/tft-interface-update/) | Pôr lado a lado o que se relaciona, para não depender de guia de fora. |
| [Game Developer, telas de pós-jogo](https://gamedeveloper.com/design/how-post-game-screens-keep-us-playing-or-don-t-) | Quem quer a próxima partida sai se o pós-jogo o prende (estudo pequeno). |
| [GINX, fim de partida do Marvel Rivals](https://www.ginx.tv/en/players-want-changes-to-end-match-screen-ui) | Dois controles colados fazem abrir sem querer o que é lento. |
| [The Rookies, UX do Clash Royale](https://www.therookies.co/blog/game-design-ux-best-practices-detailed-breakdown-of-clash-royale/) | Uma cor só para a ação principal; detalhe em janela parcial, um nível de profundidade. |
| [DEV, o momento da recompensa](https://dev.to/patilrb/the-reward-moment-is-the-product-43h6) | Revelação curta; o que encanta no 1º dia irrita no 30º. |
| [Tekedia, depois de perder](https://www.tekedia.com/what-a-mobile-cash-game-shows-you-after-you-lose-decides-whether-you-ever-get-better/) | Além do placar, onde a diferença abriu; o detalhe fica acessível, não empilhado. |
| [Laws of UX, pico e fim](https://lawsofux.com/peak-end-rule/) | A experiência é julgada pelo pico e pelo fim; cuidar da tela de quem perdeu. |
| [Laws of UX, gradiente de meta](https://lawsofux.com/goal-gradient-effect/) | A motivação cresce perto da meta: a barra de XP perto do "correr de novo". |

Regras que aparecem em mais de uma fonte, e o que fazem aqui:
- **Decidir antes do relógio.** O cavalo e a entrada se escolhem na aba Correr, sem prazo; a sala fica só com a conferência e a troca.
- **Duas camadas, não mais.** A sala mostra a síntese; o mapa, as dicas e a conta abrem num toque.
- **Custo e retorno juntos, junto do botão.** A entrada mostra quanto pode render; o botão de largar diz o custo.
- **Rival numa linha curta, com uma síntese visual.** Raia, cavalo, elemento e Poder; a raridade e o resto saem da linha.
- **Um botão principal por tela, de uma cor só.** No resultado, "Correr de novo"; abas e chaves deixam de parecer ações.
- **Resultado na ordem: lugar, dinheiro, progresso, próximo passo.** A ordem é síntese minha; cada fonte sustenta um pedaço.
- **Nunca prender no pós-corrida.** Nada de sequência obrigatória; o detalhe é opcional.

Não abriram, e por isso não sustentam nada aqui: Game UI Database, Interface In Game, Apple HIG, Material Design, dois textos sobre
o ZED RUN no Medium, e vários guias (lista no relatório). **Lacunas:** nenhuma página lida descreve a tela pré-corrida nem a de
resultado do Umamusume, de Derby Stallion, Winning Post ou Pocket Card Jockey; nenhum estudo de caso de app de aposta de verdade
abriu (o grupo se apoia em duas notícias de produto do Racing Post, um estudo de agência e um artigo genérico); nenhuma análise da
tela de resultado de Clash Royale, Brawl Stars ou Mario Kart Tour; e nenhum texto diz o que mostrar durante uma contagem
pré-partida ("decidir antes do relógio" é inferência das diretrizes de acessibilidade). Seis das fontes são opinião de blog.

## 4. As três propostas

### Comum às três
- **A sala cabe em 1 tela ou pouco mais**, com no máximo 108 palavras (hoje 160), e a troca de cavalo fica à vista.
- **O relógio vira uma coisa visual** (barra que esvazia ou número grande), não uma frase.
- **A entrada diz quanto pode render** antes da sala: "1º leva até 432" para a entrada de 100 (a conta é pote × 0,9 × a parte do 1º,
  com 4 a 8 corredores; nada da simulação).
- **"‹ Sair · a sala continua"** no lugar de "Sair sem cancelar".
- **No resultado, um botão principal** ("Correr de novo", dizendo a entrada) e um secundário que diz o destino.
- **O saldo aparece uma vez** (no topo). A nota do Dado sai de baixo da tabela.
- Corrige a coluna "Prêmio" cortada, o "Procurar corrida" e o "Correr de novo" fora da 1ª tela.
- Nenhuma regra muda: a sala só é montada no "Procurar corrida"; o resultado só existe depois de pagar; a troca continua limitada ao
  Poder da sala e não muda a sala; os 12 s ficam; a tela nunca diz nada que dependa da simulação antes da largada.

Medido na prévia (palavras · botões · rolagem da área de conteúdo), com a corrida de exemplo de 5 corredores (a coluna Hoje é a sala de 4 corredores da captura):

| Tela | Hoje | A | B | C |
|---|---|---|---|---|
| Aba Correr, 360×640 | 29 · 7 · rola 64 px | 38 · 4 · não rola | 40 · 5 · não rola | 31 · 5 · não rola |
| Sala, 360×640 | 160 · 9 · 2,9 telas | 108 · 6 · rola 187 px | 84 · 6 · não rola | 47 · 11 · não rola |
| Sala, 360×780 | 160 · 9 · 2,4 telas | 108 · 6 · rola 47 px | 84 · 6 · não rola | 47 · 11 · não rola |
| Resultado sem prêmio, 360×640 | 171 · 6 · 2,0 telas | 62 · 6 · não rola | 51 · 5 · não rola | 49 · 5 · não rola |
| Sala, PC | 160 · 9 · 2,4 telas | 108 · 6 · rola 33 px | 134 · 6 · não rola (mapa aberto) | 47 · 11 · não rola |

### A · Enxugar (conservadora)
- **Ideia:** as mesmas três telas, na mesma ordem de leitura, com menos texto e a decisão mais em cima.
- **Aba Correr:** o cavalo numa linha; as três entradas; uma frase ("Paga só na largada. O 1º leva de 252 a 432, conforme a sala.");
  o botão. Os três avisos do novato ficam.
- **Sala:** placa; resumo de três linhas mais curtas; "Seu cavalo" com os botões de troca (sobe da 3ª para a 2ª caixa); corredores
  numa linha cada; "Pista e dicas" e "Conta do pote" em dobras; barra fixa com o relógio em barra e o "Largar".
- **Resultado:** palco; manchete; uma linha de dinheiro; a frase da chegada; a barra de XP; "Correr de novo" e "Voltar para
  Correr"; "Ordem de chegada" e "Momentos" em dobras, no lugar das duas abas.
- **A favor:** barata; quase nada novo para testar; mantém tudo o que a Entrada P1 decidiu; a sala cai de 2,4 para 1,06 tela.
- **Contra:** a sala continua sendo uma pilha de caixas de texto e ainda rola no celular baixo; não muda a cara de "ficha"; o
  resultado melhora menos (a conta do dinheiro continua em três números).
- **Tamanho:** pequeno. **Risco:** baixo.

### B · Cartão do páreo (recomendada)
- **Ideia:** a sala vira um cartão que se lê de relance, sem rolar: três ladrilhos e a lista de quem corre. O detalhe mora em
  gavetas. O resultado vira um placar.
- **Aba Correr:** dois blocos com nome, "Quem corre" (o cavalo, com "Trocar" abrindo os seus cavalos numa gaveta) e "Quanto vale"
  (cada entrada com o teto do prêmio). São as duas escolhas que se fazem sem relógio.
- **Sala:** três ladrilhos, **Clima** (com borda verde ou vermelha: bom ou ruim para o seu cavalo), **Pista** (distância e o que
  pede) e **Prêmio** (1º, 2º); tocar abre a gaveta com o que hoje está nas dobras (pontos do clima e Dado; mapa, traçado e dicas;
  conta do pote). Embaixo, "Quem corre": uma linha por corredor com raia, cavalo, dono, elemento e Poder com uma barrinha para
  comparar. "Trocar de cavalo" abre a gaveta com cada cavalo seu, o Poder, **o clima para ele** e o motivo de quem não entra. Barra
  fixa: relógio em barra e "Largar agora · −100".
- **Resultado:** palco (foto ou pódio); **placar** com o lugar grande ("1º de 4") e o Ouro líquido grande ("+152"), e o recibo em
  letra pequena ("prêmio 252 − entrada 100"); a frase da chegada; a barra de XP; brindes e subida de nível como faixas; "Correr de
  novo" e "Voltar para Correr"; "Ver chegada e momentos ›" abre uma gaveta com as duas abas.
- **PC:** duas colunas. Na sala, os ladrilhos e o mapa já aberto à esquerda, quem corre e o botão à direita. No resultado, o placar
  à esquerda e a ordem de chegada à direita, sem gaveta.
- **A favor:** é o que as referências de cartão de páreo e de revisão antes de pagar recomendam; a sala e o resultado cabem sem
  rolar até em 360×640; a cor responde "esta sala é boa para mim?" sem ler; liga a troca de cavalo ao motivo de trocar (o clima);
  usa a gaveta que já existe na ficha, no Haras, na Mochila e na Loja; desenha o PC.
- **Contra:** com 8 corredores a sala rolava 102 px a 360×640 (medido); com "Trocar" dentro da sua linha e a lista baixa não rola
  mais, mas sobra zero (seção 6); o mapa da pista deixa de estar à vista no celular (um toque); as dicas ficam mais escondidas para o novato; a barra de
  Poder é um desenho novo que pode sugerir favorito (decisão C6); a gaveta dentro da sala precisa conviver com o relógio (se zerar
  com a gaveta aberta, a sala larga e a gaveta fecha) e com o "voltar" do Android.
- **Tamanho:** médio. **Risco:** médio.

### C · Portão de largada (a mais ousada)
- **Ideia:** a sala é a própria pista. Os 12 s passam com os cavalos no portão, na cena que a corrida já desenha antes do "JÁ!"; ao
  largar, a corrida começa na mesma tela, sem troca.
- **Aba Correr:** a pista como fundo, o cavalo numa faixa sobre ela, as entradas e "Ir para o portão".
- **Sala:** a cena em cima, com três pílulas (clima, pista, prêmio) que abrem as mesmas gavetas da B e o relógio como número grande;
  embaixo, uma fita com as raias (nome e Poder; tocar abre o rival) e "Trocar de cavalo"; no rodapé, "Largar agora · −100".
- **Resultado:** a foto ou o pódio no lugar da cena; o mesmo placar da B; botões fixos no rodapé.
- **A favor:** é a que mais tem "cara de jogo de cavalos"; menos texto de todas (47 palavras na sala); o clima se vê na cena; tira
  uma troca de tela (sala → corrida).
- **Contra:** mexe na tela da corrida, que acabou de ser refinada e está fora deste escopo; desenhar a cena antes de pagar exige que
  a corrida saiba se desenhar sem a simulação (hoje ela nasce depois do `settle`), e é o ponto de maior risco para a regra "nada do
  resultado antes de pagar"; trocar de cavalo precisa redesenhar a cena; a aba Correr, antes da sala, não tem pista para mostrar
  (a prévia usa uma foto de largada, o que pediria arte nova ou uma cena genérica); 11 alvos de toque na sala; custo de desenho no
  celular fraco durante a preparação.
- **Tamanho:** grande. **Risco:** alto.

## 5. Recomendação

**B, em duas entregas, cada uma jogável sozinha.**
1. **A sala e a aba Correr:** ladrilhos, lista de quem corre, gavetas, troca com o clima, relógio em barra, entradas com o teto do
   prêmio. É onde está a queixa (160 palavras em 12 s) e o maior ganho.
2. **O resultado:** placar, recibo, faixas de brinde e de nível, gaveta de chegada e momentos, e as duas colunas no PC.

Por que não a A: resolve o tamanho e a ordem, mas a sala continua uma pilha de frases e ainda rola no celular baixo; é um bom plano B
se a gaveta dentro da sala incomodar no teste. Por que não a C agora: o que ela tem de melhor (a cena) custa reabrir a tela da
corrida e encostar na regra do resultado antes de pagar. Ela pode vir depois, por cima da B, sem refazer nada: as pílulas são os
ladrilhos, as gavetas e o placar são os mesmos.

O que a recomendação não resolve sozinha: as referências dizem para tirar a leitura de dentro do trecho com relógio, e a B reduz a
leitura, mas a pista e os rivais continuam aparecendo só quando o relógio já corre. Mudar isso é regra (R1, seção 8).

## 6. Opiniões de fora

Dois revisores Fable independentes, em 2026-12-28, só leitura, com o mesmo briefing (`correr-sala-briefing.md`, na pasta de notas):
as capturas de hoje, as medidas, as referências e o código; nenhum abriu a prévia nem este estudo. O Gemini ficou de fora (pede o
login do Vinicius). Ressalva dos dois: o briefing é um arquivo só, então leram a descrição da B antes de escrever a parte
"independente"; ela saiu das capturas e do código, mas não é cega à B. Os dois conferiram as medidas da seção 2 com o JSON.

**Revisor A (design de interface).** Problema nº 1: "a sala pede 40 s de leitura dentro de um relógio de 12 s". Nº 2: o compromisso
é invisível (quem decide pagar é o "Procurar corrida", e o veterano não recebe aviso nenhum). Proposta própria: faixa do cavalo com
"Trocar ›", três entradas com a faixa do prêmio, uma frase de compromisso para todos; sala com três linhas-resumo, lista de 40 a
44 px com "Trocar" dentro da linha do jogador, barra fixa com relógio em barra; resultado com placar, barra fixa e a saída como
link no topo. Achou um defeito que eu não tinha medido como tal: a barra fixa de hoje tapa metade do mapa na 1ª tela.

**Revisor B (jogador casual e acessibilidade).** Problema nº 1: "o compromisso acontece num botão chamado Procurar" (o prazo começa
no mesmo toque e não dá para cancelar). Proposta própria quase igual à do A: faixa do cavalo com "Trocar", entradas com "1º leva
até N" honesto para a faixa de salas do jogador, linha de compromisso sempre visível, três vereditos, a linha do jogador primeiro
e fixa com "Trocar" dentro, barra fixa. Na derrota, abriria o palco na foto, não no pódio.

**Onde os dois concordam com a B:** "Quem corre" e "Quanto vale" na aba Correr com a troca em gaveta; os três ladrilhos (o
conteúdo); a linha de 44 px sem raridade; a gaveta de troca com o clima e o motivo de quem não entra ("o melhor item da B", disse
o B); a barra fixa com relógio em barra e "Largar agora · −100"; o placar com o líquido grande; chegada e momentos em gaveta; o
PC em duas colunas; não pôr "tem certeza?"; nada que pareça previsão de resultado. Nenhum viu quebra das regras do §8.

**Onde discordam da B (os dois):**
1. **"1º leva até 432" é isca para o novato.** Nas salas 1 a 10 o campo tem 4 ou 5 corredores (`data.js`, `sala.estreia`): o teto
   real é 315. E o prêmio pago leva o bônus da insígnia de Fogo (`comBonusOuro`, `conta.js`), então o "até" pode ficar abaixo do real.
2. **"Você paga 100 só na largada" tranquiliza na direção errada.** É verdade, mas a largada é inevitável 12 s depois do toque.
   Falta dizer "larga em 12 s" e "não dá para desistir", para todos, fora do "Como funciona".
3. **"Trocar de cavalo" deve ir para dentro da linha do jogador** (economiza a altura de um botão e segue o padrão "alterar ao lado").
4. **8 corredores não cabem a 360×640** pela conta dos dois (650 a 688 px). Saída dos dois: linha mais baixa e "Trocar" na linha.
5. **O ladrilho precisa de no máximo duas linhas curtas**; com três prêmios (6 a 8 corredores) o texto aperta.
6. **A gaveta e o relógio:** no zero a sala larga (`prepVence` → `largar`); a gaveta tem de fechar na largada e o relógio tem de
   continuar à vista com ela aberta. A troca redesenha a tela (`rerenderKeepScroll`), então o estado da gaveta precisa ficar em `ui`.
   A barra do relógio tem de sair do prazo por CSS, sem `render()` (o tique só troca texto), e respeitar o movimento reduzido.
7. **Treino e sem Ouro:** o "−100" do botão e o ladrilho do prêmio precisam das variantes de treino (`salaEstado()`).
8. **O mapa:** perda pequena para decidir, real para a identidade. Os dois deram a mesma saída: a miniatura do traçado no ladrilho
   Pista, desenhada pelo mesmo `drawProfileCanvas`, sem arte nova.

**Onde discordam entre si:**
- **Barra de Poder.** O A é contra (os rivais ficam entre 93% e 104,5% do jogador: do zero as barras ficam iguais, de mínimo a
  máximo 43 pontos parecem um abismo; prefere a diferença em número, "−43"). O B é a favor, com escala relativa à sala.
- **"Voltar para Correr" ao lado do principal.** O A é contra (um toque errado em "Correr de novo" compromete a entrada sem
  volta; quer a saída como link no topo). O B concorda com o rótulo e só pede "larga em 12 s" no "Correr de novo".
- **"‹ Sair · a sala continua".** O A aceita; o B quer que diga que cobra.
- **Derrota.** O A acha o "−100" grande e vermelho pesado (lugar grande, líquido em tom neutro). O B quer a foto no lugar do pódio.
- **Rótulo do botão.** O B trocaria "Procurar corrida" por "Entrar na corrida · 100". O A mantém o nome e resolve na frase.

**O que mudei por causa disso (já na prévia, conferida de novo: "99 telas conferidas … prévia sem problema"):**
- **Teto honesto (C3).** A entrada mostra o maior 1º prêmio possível **na faixa de salas do jogador**: "até 315" nas salas 1 a 10,
  "até 432" depois (entrada 100). Na implementação o número sai de `Sala.faixaDaSala` e de `payoutSplitFor`, com o bônus da
  insígnia incluso; nada é sorteado.
- **Frase de compromisso para todos (C17, nova):** "Ao procurar, a sala abre e **larga em 12 s**. A entrada (100) sai na largada e
  **não dá para desistir**." O "Como funciona ›" passa a aparecer para todos.
- **"‹ Sair · larga e cobra" (C18, nova)**, no lugar de "a sala continua".
- **"Trocar" dentro da sua linha (C19, nova)**; o botão "Trocar de cavalo" separado saiu.
- **Lista baixa com 7 ou 8 corredores (C20, nova):** linha de 34 px com dono e nível na mesma linha do cavalo; a sua linha fica com 50 px.
- **Miniatura do traçado no ladrilho Pista (C21, nova)**, no lugar do ícone do piso.
- **Resultado (C13 e C22):** "Voltar para Correr" foi para baixo do "Correr de novo", com a largura toda, e não mais ao lado;
  o "Correr de novo" diz "entrada 100 · larga em 12 s".
- **Ladrilho do prêmio com três lugares:** "1º 432" e, em letra pequena, "2º 180 · 3º 108" (medido: cabe em duas linhas).

**O que mantive e por quê:**
- **A barra de Poder (C6).** O número continua ao lado, então a barra só ajuda a comparar. A escala fica definida e testada: o
  mais forte da sala com a barra cheia, o mais fraco com metade. A diferença em número fica como alternativa na decisão.
- **A ordem das raias.** O B queria a linha do jogador sempre primeiro. Como a lista cabe sem rolar, mantenho a ordem das raias,
  que é a do portão na corrida.
- **O pódio na derrota (C11) e o "−100" na cor de perda (C10).** Ficam como estão na prévia; as duas alternativas entram nas decisões.
- **"Procurar corrida".** O nome fica (está no GDD, nos textos de ajuda e em dezenas de pontos do `ui-test`); a frase de
  compromisso resolve o problema apontado. A troca do rótulo entra como alternativa.
- **R1 a R3.** Os dois revisores repetiram que o problema de fundo é ler dentro do relógio e que a saída de verdade (o relógio
  começar no primeiro toque, ou pausar com a gaveta aberta) é mudança de regra. Continua fora deste refino.

**Sala com 8 corredores, medida na prévia** (`?prop=b&passo=sala&cen=premio&n8=1`, ou o botão "Sala com 8 corredores"):

| Aparelho | B como estava (linha de 44 px e botão "Trocar" separado) | B com "Trocar" na linha, linha de 44 px | B com "Trocar" na linha e lista baixa (34 px) |
|---|---|---|---|
| 360×640 | rola 102 px | rola 54 px | **não rola** (488 de 488 px) |
| 360×780 | não rola | não rola | não rola |
| PC | não rola | não rola | não rola |

Para comparar: a A com 8 corredores rola 339 px a 360×640 e 199 px a 360×780. A lista baixa só entra com 7 ou 8 corredores; com 4
a 6 a linha continua com 44 px. Sobra zero a 360×640: se um texto crescer (nome de pista em duas linhas, por exemplo), a lista
rola alguns pixels, com a barra fixa sempre à vista. Foto: `fotos/previa-b-2-sala-8-corredores-360x640.png`.

## 7. Decisões para o Vinicius (a recomendada vem primeiro)

Só de interface:
- **C1 · Estrutura:** B (cartão do páreo) · A (enxugar) · C (portão de largada).
- **C2 · Entregas:** duas, começando pela sala e pela aba Correr · tudo de uma vez.
- **C3 · Prêmio na entrada:** cada entrada mostra o teto ("1º leva até 432") · mostra a faixa ("de 252 a 432") · não mostra, como hoje.
  O número é só a conta do pote com 4 a 8 corredores.
- **C4 · Trocar de cavalo na aba Correr:** botão "Trocar" que abre os seus cavalos ali mesmo (usa o "tornar ativa" que já existe, e
  só sem sala aberta) · só pelo Estábulo, como hoje.
- **C5 · Troca na sala:** gaveta com o clima de cada cavalo (bom, ruim, não muda) · botões na própria tela, só com o Poder, como hoje.
  O clima por cavalo é o mesmo dado que a dica de hoje já usa.
- **C6 · Barra de Poder na lista de rivais:** entra · só o número, como hoje. Não marca "favorito": é só o Poder desenhado.
- **C7 · O que sai da linha do rival:** a raridade (fica no toque, se a C8 entrar) · fica tudo, como hoje.
- **C8 · Tocar no rival:** não abre nada na B (a linha já diz tudo) · abre uma gaveta com o cavalo dele.
- **C9 · Novato:** os três avisos atrás de "Como funciona ›" · sempre à vista, como hoje (decisão D5 e D6 da Entrada P1).
- **C10 · Resultado:** o líquido grande e o recibo pequeno · os três números na mesma linha, como hoje.
- **C11 · Palco do resultado sem pódio para você:** continua abrindo no pódio dos outros, com o seu lugar no placar logo abaixo ·
  abre sempre na foto.
- **C12 · Chegada e momentos:** gaveta com duas abas no celular e coluna ao lado no PC · dobras na página (é a A) · abas, como hoje.
- **C13 · Segundo botão do resultado:** "Voltar para Correr" (para trocar a entrada ou o cavalo) · "Sair", que leva ao Rancho.
- **C14 · Nº do páreo:** sai da 1ª tela (fica na gaveta da pista) · fica na placa, como hoje.
- **C15 · PC:** duas colunas · a coluna de 520 px, como hoje.
- **C16 · Opiniões de fora antes de fechar:** rodar os dois revisores e o Gemini · seguir sem.

Escolhido pelo Vinicius em 2026-12-28: **C1 = B, "Cartão do páreo"**. A C16 foi feita (dois revisores; o Gemini não). Depois das
opiniões, a C3 e a C13 mudaram e entraram a C17 a C22 (seção 6); a lista inteira, uma por linha, com a alternativa de cada uma,
está no topo do plano: `docs/superpowers/plans/2026-12-28-correr-sala-cartao-do-pareo.md`.

Mudança de regra ou de balanceamento (à parte; a recomendação em todas é **não mudar agora**):
- **R1 · Quando o relógio começa.** Hoje os 12 s começam quando a sala abre. As diretrizes de acessibilidade pedem que a leitura
  fique fora do trecho cronometrado; uma saída seria o relógio só começar no primeiro toque ou depois de alguns segundos de leitura.
  Muda a regra da preparação (D2) e o "larga sozinha, com o jogo aberto ou não". Recomendo manter: com a B a leitura cabe nos 12 s,
  e no online o relógio é necessário.
- **R2 · Duração da preparação** (12 s, em `data.js`). Recomendo manter e medir depois da B.
- **R3 · Entrada escolhida dentro da sala ou "Correr de novo" com outra entrada no mesmo toque.** A primeira muda a regra (a sala
  nasce com a entrada). A segunda não muda regra, mas põe uma escolha de dinheiro num botão de repetição; fica fora da prévia.

## 8. Ideias que exigem regra, save ou arte (à parte; nada foi gerado)

| Ideia | O que exige |
|---|---|
| O relógio começar depois da leitura (R1) | mudança da regra da preparação (D2) |
| Preparação mais longa ou mais curta (R2) | número de balanceamento em `data.js` |
| A sala desenhada como cena antes de pagar (C) | a corrida saber se desenhar sem a simulação; teste novo para a regra do §8 |
| Cena para a aba Correr (C) | arte nova (geração paga ou cena por código) |
| Sequência de vitórias, recorde da pista, histórico de corridas no resultado | campos novos no save |
| "Dica depois da derrota" (ex.: "Maré correria melhor nesta chuva") | só interface, mas é texto de conselho novo; pede revisão de redação e pode soar como promessa de resultado |
| Marcar o favorito da sala | só interface, mas é uma leitura do jogo sobre quem vai ganhar; fica de fora por prudência com a regra do resultado |
| Som de largada e de vitória | V8 |

## 9. Conferência da prévia e pendências

- `ferramentas/conferir.mjs` percorre as três propostas nos três aparelhos (aba Correr, as três salas, os quatro resultados e as
  gavetas da B e da C): sem erro de script, sem imagem quebrada, nada para fora do aparelho, botões com 44 px ou mais. Saída da
  última rodada: "99 telas conferidas … prévia sem problema". Rodada de novo depois dos ajustes da seção 6, com o mesmo resultado.
- `ferramentas/capturar.mjs` refaz as capturas de hoje; `ferramentas/exportar-imagens.mjs` refaz as imagens e os textos lidos do
  jogo (`assets/lido-do-jogo.json`). Os dois rodam com o relógio parado e a seed fixa: as mesmas quatro corridas a cada vez.
- As três corridas da prévia (pista, clima, rivais, prêmios, tempos, XP) são as do jogo. O exemplo "com nível e brindes" é
  inventado. A prévia não sorteia nada; o relógio só anda se ligado no controle.
- A prévia não desenha: o treino gratuito e o estado sem Ouro, a sala aberta vista de fora, a skill nova no resultado, o aviso de
  "mochila cheia", o teclado e o "voltar" do Android. Na C, a cena é uma foto parada e a aba Correr usa a foto de uma largada.
- Na prévia, a sala é sempre a do Brasa (Poder 740): escolher outro cavalo na aba Correr não refaz os rivais.
- Os testes que a implementação vai tocar: os blocos do `ui-test.mjs` que abrem a sala e o resultado (`fluxo`, a preparação D2, os
  da Entrada P1 que medem a sala e a aba Correr) e as capturas oficiais dessas telas; na C, também os da corrida.
- Defeitos de hoje que existem com ou sem este refino: a coluna "Prêmio" cortada a 360 px e o "Procurar corrida" fora da 1ª tela
  no celular baixo (os dois já estão no `ESTADO.md`).
