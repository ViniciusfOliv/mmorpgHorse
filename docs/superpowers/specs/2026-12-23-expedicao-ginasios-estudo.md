# Refino da Expedição e dos ginásios: estudo, propostas e prévia (2026-12-23)

Estado: **esperando a escolha do Vinicius.** Nada foi implementado no jogo e não há plano escrito. Nenhuma regra, preço, número
ou campo do save muda em nenhuma das propostas. Segue a skill `/revisao-visual`, passos 1 a 6.

- Prévia navegável (artefato privado): https://claude.ai/artifact/A8KN4UW2Re7PxspZ5a7uvV
- Arquivos: `anexos/2026-12-23-expedicao-ginasios-previa/` (abrir o `index.html`; ferramentas e capturas na mesma pasta).
- Falta uma opinião: o Gemini Pro pediu login no navegador embutido e o Vinicius ainda não entrou (seção 6).

## 1. O pedido

"Nada está 100% legal ainda." Do que ele já disse sobre a ficha e o Haras, vale aqui: fundo com cara de jogo de cavalos;
informação em menus, não toda exposta; cavalo com movimento leve; clareza do que fazer e do resultado. "Menu confuso e com
muita informação."

Fora do escopo: a corrida em si e o resultado comum da corrida.

## 2. As telas de hoje (medido no jogo)

Capturas em `capturas/hoje-*.png`; números em `capturas/medidas-hoje.json`. "Telas" é a altura da página dividida pela da janela.

| Tela | Celular 360×780 | PC 1280×800 | Onde está o botão principal (celular) |
|---|---|---|---|
| Expedição | 2,5 a 2,8 telas | 2,9 a 3,2 | nenhum controle inteiro na 1ª tela |
| Trilha do ginásio | 2,5 a 2,9 | 2,7 a 3,1 | cartão da vez, abaixo do mapa |
| Etapa, com 3 cavalos | 2,6 | 2,7 | "Desafiar" em y = 1.778 (no PC, 2.020) |
| Vitória / insígnia | 1,3 / 1,6 | 1,2 / 1,5 | "Voltar à trilha", fora da 1ª tela |
| Treino | 3,3 | 3,3 | 11 controles, 228 palavras |
| Escolher treino | 3,6 | 3,6 | "Começar" em y = 2.626; 26 controles |
| Bestiário / Forja | 2,7 / 3,0 | 3,0 / 3,1 | Forja: 256 palavras |

### Problemas, do mais ao menos grave

1. **O botão que importa fica a duas telas de distância.** Rival, pista, prêmio e time empilham; o time lista o estábulo inteiro
   em retratos grandes (`game.js` 4158), então cada cavalo novo empurra o "Desafiar" (capturas 03 e 07).
2. **Tudo aparece duas vezes.** Ilha + lista de ginásios; trilha desenhada + cinco cartões. O toque no mapa só aciona o cartão de
   baixo (5506). A cena decorativa e a frase empurram o mapa para y = 413 (capturas 01, 04, 05).
3. **Nada diz o que fazer agora.** A etapa da vez é só mais um cartão. O jogador novo abre a trilha e vê quatro "Fechada"
   (captura 02). Com tudo vencido, a revanche e o baú estão 1,5 a 2,5 telas abaixo (captura 14).
4. **A vitória é um relatório.** Duelos, Ouro, XP e, por último, a insígnia (4245; captura 13). A próxima etapa é uma frase sem botão.
5. **A derrota não explica nem ajuda.** Mostra "por 38 m" e o custo; a desvantagem de elemento, que a tela já conhece, não
   aparece. "Tentar de novo" volta com o mesmo time (11426; captura 09).
6. **Depois de pagar, telas repetidas e vazias.** Cena → corrida → cartão → cena → corrida. Cena e cartão dizem o mesmo e deixam
   metade da tela em branco (capturas 08 e 10).
7. **O time sempre começa vazio** (11383). Com um cavalo só, o novato encontra o "Desafiar" apagado.
8. **Nomes iguais parecem defeito.** "Maré (Sargento Correnteza) saiu. Entra Maré (Sargento Correnteza)", e o jogador pode ter a
   própria Maré (`ginasio.js` 67; captura 10).
9. **O treino fala como máquina.** "Medindo a chance…", "AFK"; três botões por vaga; o baú listado no fim; escolher treino junta
   quatro decisões numa página, e pergunta a vaga mesmo quando se veio dela (capturas 16 e 17).
10. **A forja não mostra "tem / precisa"**: o custo é uma frase e o estoque está em outro bloco (captura 20).
11. **Fora da linguagem das telas novas.** Fundo azul-noite, "Voltar" largo e sem destino, "Desafiar" em ouro e não em verde, coluna
    de 520 px no PC.
12. **Teclado e leitor de tela.** Esc não volta nestas telas (12119 só cobre a ficha); tocar numa parada fechada da trilha não diz
    nada (5600); ginásio fechado escreve o motivo fora da vista.
13. **Miudezas.** "Cavalos selvagens · em breve" ocupa espaço sem função; "Ponto fraco" repetido; o aviso da aba acende pela
    revanche, mas não pelo baú; ao voltar da vitória o cavalo e a pista ficam cortados sob o cabeçalho (captura 12).

## 3. Referências de outros jogos (só padrão de interface; nada de arte, layout ou nome copiado)

| Fonte aberta e lida | Lição |
|---|---|
| [10 mapas de jogos de celular](https://gamedeveloper.com/design/10-mobile-games-with-the-best-map-screens) | O mapa é a tela, vivo e tocável; um resumo do progresso fica à parte. |
| [Formato de mapa](https://gamedeveloper.com/production/mobile-game-maps-which-format-is-right-for-you) | No celular o mapa vertical cabe melhor; o largo obriga a arrastar. A ilha já é vertical. |
| [Refino de seleção de fase](https://gamedeveloper.com/art/polishing-a-level-select-screen-process-and-implementation) | Páginas de 5 fases; fechada, aberta e atual bem diferentes; depois da vitória o destaque anda até a próxima. |
| [AFK Arena](https://www.ludo.guide/guide/afk-arena/understanding-the-user-interface-ui) | A fase atual e o botão de desafiar no centro; o baú parado na mesma tela. |
| [AFK Journey](https://www.pocketgamer.com/afk-journey/guide/) | A recompensa parada puxa a volta; montar com um toque. |
| [Uma Musume, carreira](https://umamusu.wiki/Game:Career_Mode) | A meta de agora numa caixa, "Detalhes" para o resto. |
| [Legends of IdleOn](https://www.digitaltq.com/wiki/idleon/beginner-guide) | Ganho por hora do treino parado. |
| [NN/g, revelação progressiva](https://www.nngroup.com/articles/progressive-disclosure/) | O principal à vista, o resto atrás de um nome claro; no máximo dois níveis. |
| [NN/g, folha que sobe](https://www.nngroup.com/articles/bottom-sheet/) | Tarefa curta; ✕ visível; não empilhar; nada longo dentro. |

Só pelo resumo da busca, página não aberta: Pokémon GO (escolher o time vendo o rival; o primeiro é o que abre). Não abriram:
Bulbapedia, Clash of Clans Fandom.

## 4. As três propostas

### Comum às três
- **Preparo:** a arena em cima, com o rival e o primeiro cavalo do time; embaixo, o rival numa faixa (cavalos, nível, Poder,
  ponto fraco), os seus cavalos em linhas de 64 px com ▲ ou ▼, e o botão verde "Desafiar · 🪙 45" sempre à vista. A pista abre no ⓘ
  (no PC fica exposta sob a arena). O time já vem preenchido, e "Sugerir" refaz: elemento primeiro, depois o Poder. Não simula nada.
- **Duelo:** cena e cartão viram uma tela só: quem venceu, por quantos metros, quem entra, o fôlego dos dois. Diz "2º duelo",
  nunca quantos faltam (Ruling 22). Cada cavalo do rival é "1º cavalo", "2º cavalo".
- **Insígnia:** momento próprio, antes do recibo: a insígnia grande, o bônus e o que ela abre.
- **Vitória:** "Vitória!" na arena, o saldo numa linha (prêmio − entrada), itens com ícone, XP, "Ver os duelos" recolhido, e o botão
  verde "Próximo: Tenente Cacimba ›".
- **Derrota:** por que perdeu (desvantagem ou nível, só com o que já está gravado), o que mudar, quanto custou, e "Trocar o time",
  "Treinar" e voltar.
- **Treino:** os cavalos em treino no pasto, vivos; o baú no topo com "Coletar"; cada vaga em uma linha; tocar na vaga abre a gaveta com
  chance, última corrida, Assistir, Trocar e Tirar. Escolher treino em dois passos: contra quem; depois cavalo e dificuldade.
- **Bestiário:** abas por ginásio e grade de cinco, com a barra até o próximo prêmio. **Forja:** seis receitas em grade, a peça por
  ícone, "tem / precisa" linha a linha, e o motivo embaixo do botão apagado.
- **Voltar** diz para onde: "‹ Ilha", "‹ Ginásio da Água", "‹ Expedição".

### A · Ilha viva (recomendada)
- **Ideia:** o mapa é a tela, e um cartão embaixo diz qual é o próximo desafio.
- **Celular:** a ilha de borda a borda; embaixo, "Próximo desafio · 3 de 5", o busto e o botão "Montar o time ›"; três ladrilhos: Treino
  (com o número do baú), Bestiário e Forja. **PC:** a ilha à esquerda; à direita, painel de 440 px com os três ginásios, o cartão e os ladrilhos.
- **Passo a passo:** Montar o time → Desafiar → duelos → resultado → Próximo. Ou, pelo mapa: ginásio → trilha em tela cheia → parada
  (vencida: "Treinar aqui"; fechada: o motivo e "Ir para a vez") → time.
- **À vista:** a ilha, a vez, o baú. **Em menu:** pista, bônus da insígnia, etapas vencidas, chance e vitórias do treino.
- **A favor:** usa inteira a arte que já existe; um assunto por tela; é a linguagem do Haras e da ficha.
- **Contra:** mais telas que a B; o preço da entrada só aparece na trilha e no preparo.
- **Custo:** grande. **Risco:** médio: o mapa precisa de botões de verdade por cima (dedo, teclado, leitor de tela), e a ilha maior tem de
  passar no teste de fluidez.

### B · Quadro de desafio
- **Ideia:** uma tela só: escolher o ginásio, o oponente e o time, e desafiar ali.
- **Celular:** abas dos três ginásios, a arena, cinco bustos, o rival, o time em cartões, "Desafiar", ladrilhos. "Ver a ilha" abre o mapa numa
  gaveta. **PC:** arena, bustos e pista à esquerda; o resto à direita.
- **Passo a passo:** a aba abre pronta → Desafiar.
- **À vista:** tudo do desafio da vez. **Em menu:** a ilha, a pista (no celular), detalhes do treino.
- **A favor:** menos toques; mais barata; menor risco de teclado.
- **Contra:** é a mais cheia, o contrário de "informação em menus"; a ilha e a trilha viram enfeite; com muitos cavalos o time rola num
  espaço pequeno.
- **Custo:** médio. **Risco:** baixo.

### C · Estrada única
- **Ideia:** os 15 oponentes numa estrada só, de baixo para cima, com os seus cavalos treinando na beira dela.
- **Celular:** a estrada rola e já abre na vez; três insígnias na lateral pulam de ginásio; o cartão da parada e os ladrilhos presos embaixo.
  **PC:** estrada à esquerda; lista das cinco paradas, cartão e ladrilhos à direita.
- **Passo a passo:** a aba abre na vez → Montar o time → Desafiar.
- **À vista:** a jornada e onde cada cavalo treina. **Em menu:** igual à A.
- **A favor:** a melhor sensação de avanço; liga treino e ginásio.
- **Contra:** a ilha deixa de existir; com tudo aberto são três mapas de rolagem; a parada longe da vista confunde.
- **Custo:** grande. **Risco:** alto: três mapas animados na mesma tela do celular.

### Onde fica cada função de hoje

| Função | A | B | C |
|---|---|---|---|
| Abrir ginásio; motivo do fechado | tocar na ilha (lista no PC) | aba do ginásio | insígnia lateral |
| Progresso, insígnia ganha, revanche livre | ilha, cartão e trilha | bustos com ✓ | estrada e cartão |
| Bônus da insígnia | "Bônus" na trilha¹ e na tela da insígnia | tela da insígnia¹ | tela da insígnia¹ |
| Etapas vencidas e fechadas | paradas da trilha | bustos | paradas da estrada |
| Treinar contra um vencido | "Treinar aqui" no cartão da parada | idem | idem |
| Entrada, prêmio, itens | trilha e preparo | quadro | cartão e preparo |
| Pista, ponto fraco, rivais | preparo (pista no ⓘ) | quadro (pista no ⓘ) | preparo |
| Montar e ordenar o time; cavalo preso na sala | linhas do preparo | cartões do quadro | linhas do preparo |
| Pular tudo | "Pular para o resultado" | idem | idem |
| Fôlego e vantagem entre duelos | tela do duelo | idem | idem |
| Subiu de nível, aprendeu skill | linha do XP² | idem | idem |
| Baú, coletar, aviso de perda, XP retido | topo do Treino; "Ver" abre a lista e os avisos² | idem | idem |
| Vagas: assistir, trocar, tirar, comprar | linha e gaveta da vaga | idem | idem |
| Chance medida, vitórias, sorte, última corrida | gaveta da vaga | idem | idem |
| Resumo de quando ficou fora | placa do baú, na chegada² | idem | idem |
| Prêmios do bestiário e o que cada um deixa | ficha do oponente | idem | idem |
| Receitas, confirmação e resultado da forja | Forja² | idem | idem |
| "Cavalos selvagens · em breve" | sai até existir (E9) | idem | idem |

¹ A prévia só mostra o botão "Bônus" no PC; na implementação, no celular, ele entra na placa do ginásio (A) ou no cartão do líder (B, C).
² Tem lugar certo, mas a prévia não desenha esse estado.

## 5. Recomendação

**A, com o cartão "Próximo desafio" da B na primeira tela.** A prévia da A já vem assim. O cartão resolve o maior ganho da B (entender em
5 segundos e agir na primeira tela), sem abrir mão da ilha, da trilha e do cavalo que anda nela, que já foram feitos e aprovados.

Em duas entregas, cada uma jogável sozinha:
1. **O caminho do desafio:** preparo, duelo, insígnia, vitória e derrota. Resolve os problemas 1, 4, 5, 6 e 7, e serve a qualquer proposta.
2. **O mundo:** ilha e trilha em tela cheia, PC em duas colunas, treino, bestiário e forja.

## 6. Opiniões de fora

Dois subagentes Fable, esforço alto, só leitura, o mesmo briefing, sem ver a folha um do outro nem a prévia:
- **Revisor 1:** escolhe a **A**, com a faixa "Continuar" da B, em duas entregas. O preparo é longo demais para uma gaveta (mudei para tela própria).
- **Revisor 2:** escolhe a **B**: menos toques, menor risco para teclado. Aponta que o time deveria vir preenchido (adotado) e que na A
  os botões sobre o mapa são o ponto frágil.
- **Os dois concordam:** o "Desafiar" fixo; cena e cartão numa tela só; insígnia antes do recibo; botão para a próxima etapa; derrota com
  o motivo; escolher treino em passos; nunca contar duelos restantes; nunca sugerir time por simulação.
- **Divergem:** o mapa como protagonista (1) ou como faixa (2). Também na terceira ideia: treino numa casa própria no Rancho (1) ou como aba de
  cada ginásio (2). Não levei nenhuma das duas à prévia: baú e vagas são da conta, e separar o treino afasta o baú da aba Expedição.
- **Gemini Pro:** não consultado. O site pede login, e quem entra é o Vinicius. Entrando, a consulta é feita com capturas e sem dados pessoais.

## 7. Decisões para o Vinicius (a recomendação vem primeiro)

- **E1 · Estrutura:** A (ilha viva) · B (quadro de desafio) · C (estrada única).
- **E2 · Entregas:** duas, começando pelo caminho do desafio · tudo de uma vez.
- **E3 · Time:** já vem preenchido, por elemento e depois Poder, com "Sugerir" para refazer · lembra o último time · começa vazio, como hoje.
- **E4 · Insígnia:** tela própria, um toque a mais · no topo do resultado.
- **E5 · Cavalos do rival:** "1º cavalo", "2º cavalo" · nome próprio para cada um (texto novo no catálogo) · como hoje.
- **E6 · Derrota:** diz o motivo e uma dica · só o placar, como hoje.
- **E7 · Pular tudo:** botão menor, embaixo de "Largar" · do mesmo tamanho, como hoje.
- **E8 · Nome do treino:** "Treino", sem "AFK" · "Treino AFK".
- **E9 · "Cavalos selvagens · em breve":** sai até existir · fica.
- **E10 · Aviso na aba Expedição:** acende também com o baú cheio · só com a revanche, como hoje.

## 8. Ideias que exigem regra ou arte paga (à parte; nada foi gerado)

| Ideia | O que exige | Custo |
|---|---|---|
| Laterais próprias da ilha e das trilhas no PC (a prévia espelha a borda) | arte nova: 1 ilha + 3 trilhas | geração paga (a estimar antes de pedir) ou ~1 dia de pixel art à mão |
| Treinador reagindo à vitória e à derrota | novos quadros para 15 treinadores | geração paga; ~1 dia de integração |
| "Mesmo time de novo", pagando direto da derrota | confirmação de gasto nova | código pequeno; é regra de gasto, precisa do sim |
| Ganho por hora na vaga | conta nova a partir da chance medida; na prévia o número é inventado | código pequeno; sem mudar o balanço |
| Lembrar o último time entre sessões | campo novo no save | muda o formato do save |

## 9. Conferência da prévia e pendências

- `ferramentas/conferir.mjs` percorre as três propostas em 360, 390 e 1280, mais derrota, treino, bestiário e forja: sem erro de script ou
  de console, sem imagem quebrada, nada fora da tela, botões das propostas com pelo menos 44 px.
- A luta é um exemplo fixo, calculado por `Ginasio.resolver` com o time sugerido. Quantidades do treino, bestiário e forja são inventadas.
- A prévia não simula: teclado (Esc, foco), a viagem animada entre a ilha e a trilha e a pista se pintando depois da vitória. As três
  ficam na implementação.
- Defeitos de hoje que existem com ou sem este refino: Esc não volta nas telas de ginásio; parada fechada da trilha não responde ao toque.
