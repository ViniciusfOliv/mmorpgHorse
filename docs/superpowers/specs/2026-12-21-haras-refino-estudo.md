# Refino do Haras: estudo, propostas e prévia (2026-12-21)

Estado: **o Vinicius escolheu a proposta A (H1) em 2026-12-21**; H2 a H13 seguem a recomendação até ele dizer outra coisa.
Plano de implementação: `docs/superpowers/plans/2026-12-21-haras-refino.md` (esperando a aprovação dele). Nada foi implementado no jogo; nenhuma regra, preço, número ou campo do save
muda em nenhuma das propostas. Segue a skill `/revisao-visual`, passos 1 a 6.

- Prévia navegável (artefato privado): https://claude.ai/artifact/TsR8S4e2KV9YKBJdHy4iTc
- Arquivos da prévia: `docs/superpowers/specs/anexos/2026-12-21-haras-previa/` (abrir o `index.html`).
- Conferência da prévia: `node docs/superpowers/specs/anexos/2026-12-21-haras-previa/ferramentas/conferir.mjs <pasta>`
  (percorre os passos das três propostas em 360, 390 e 1280; acusa erro de script, imagem quebrada e peça fora da tela).

## 1. O pedido

O Vinicius, sobre o Haras: "A cor de fundo está bonita, mas não me parece um fundo agradável para um jogo de corrida de
cavalos, e as informações devem vir por menus, e não tudo exposto. Cavalo com movimentos leves igual quando está no pasto.
Refinar menu. E está um pouco confuso visualmente com o que eu devo fazer e qual será o resultado."

Ponto central: a tela precisa dizer **o que fazer agora** e **o que vai sair** (potro previsto e chances) antes de pagar.

## 2. A tela de hoje (medido no jogo)

Capturas em `anexos/2026-12-21-haras-previa/capturas/atual-*.png`; números em `capturas/medidas-atual.json`.

| Estado | Celular 360×780 | PC 1280×800 |
|---|---|---|
| Sem parceiro | 2,2 telas de altura | 2,5 |
| Par escolhido | 3,3 | 3,6 |
| Estábulo cheio | 3,4 | 3,7 |
| Troca | 3,3 | 3,5 |
| Nasceu | 1,3 | 1,3 |

O que o estudo e os dois revisores confirmaram:
1. A cena do topo é decoração: mostra até dois cavalos que **não** são os pais escolhidos; os dois pais nunca aparecem juntos.
2. A previsão é texto corrido numa caixa chamada "Calculadora", com linguagem de planilha ("p.p.", "nível efetivo 36% do
   máximo", barra de "Mítico 0%"), 2 a 3 telas abaixo do topo.
3. O aviso "Estábulo cheio" só aparece no fim da página, e o botão apagado não diz por quê.
4. A lista de parceiros é um carrossel lateral sem pista de que rola; o parceiro escolhido pode ficar fora da vista.
5. A Troca parece uma aba comum, mas apaga dois cavalos; a confirmação não diz o que se perde (as vagas do treino AFK dos
   dois esvaziam; se a montaria ativa sair, o potro vira a ativa).
6. O nascimento não é um momento: um cartão parado, sem os pais, sem dizer o que foi herdado.
7. No PC é uma coluna de celular no meio do vazio.
8. **Defeito de hoje** (fora deste ticket, ver seção 9): no celular o botão "Cruzar" fica escondido atrás da barra de abas.

Observação de balanceamento (não é pedido de mudança): alugar a Lendária de 2.250 de Ouro dá 26% de Mágico contra 22% da
Mágica de 313. Com as chances à vista em cada linha (proposta A e C), o jogador vai enxergar isso.

## 3. Referências de outros jogos (só padrão de interface; nada de arte, layout ou nome copiado)

| Jogo | URL aberta | Lição |
|---|---|---|
| Rival Stars Horse Racing | https://www.rivalstarshorseracing.com/breeding-guide | Chance de cada grau do potro ao escolher o casal; o resto só como tendência. |
| Uma Musume (GameTora) | https://gametora.com/umamusume/compatibility · https://gametora.com/umamusume/legacies | Encaixe vazio diz o próximo passo; um símbolo de compatibilidade aparece logo ao escolher. |
| Axie Infinity | https://www.coingecko.com/learn/axie-infinity-how-to-breed-axies | Custo e contagem de cruzas à vista antes do botão; o filho é revelado em etapa própria. |
| Temtem | https://www.pcgamesn.com/temtem/breeding-guide-how-to-breed | Contador de cruzas no próprio pai. |
| Dragon Quest Monsters: The Dark Prince | https://samurai-gamers.com/dragon-quest-monsters-the-dark-prince/synthesis-guide/ | Resultado como lista de possibilidades, com "?" no que não se sabe. |
| Palworld | https://palworld.wiki.gg/wiki/Breed | Limite de vagas dito onde o filhote vai cair. |
| Persona 5 Royal | https://samurai-gamers.com/persona-5/persona-fusion-guide/ | Prévia junto dos pais, antes de confirmar. |
| Monster Hunter Stories 2 | https://www.shacknews.com/article/125518/ | Herança mostrada como encaixes: o que vem de quem. |
| NN/g, revelação progressiva | https://www.nngroup.com/videos/progressive-disclosure/ | Só o principal à vista; o secundário numa tela de apoio. |

Sem captura de tela conferida: Pocket Stables (https://store.steampowered.com/app/1918530/Pocket_Stables/), Howrse,
DragonVale, Game UI Database (os sites recusaram a leitura automática). Resumo completo da pesquisa nas notas da
coordenação (`haras-referencias.md`).

Padrões que se repetem: dois encaixes de pais lado a lado com o filho previsto junto; encaixe vazio que diz o próximo
passo; resultado como possibilidade (%, "?", silhueta), nunca como certeza; contador de cruzas no pai; custo e limite
junto do botão; detalhe em aba ou gaveta; nascimento como etapa própria.

## 4. As três propostas

Comum às três (linguagem da ficha do cavalo, `linguagem-comum-ficha-haras.md`): fundo de pasto de dia; cavalos vivos com o
parado do pasto (parados se o aparelho pede movimento reduzido); placa de madeira com miolo escuro para os números; botão
verde com o preço dentro; a frase de motivo logo abaixo do botão apagado; "‹ Rancho" no canto de cima à esquerda; no PC,
duas colunas. O potro previsto é sempre **silhueta com "?"** (nunca a pelagem prevista). O Mítico não aparece nas barras;
os Detalhes dizem que ele não nasce de cruzamento.

O nascimento é igual nas três: no mesmo palco, os pais vão para o fundo e o potro aparece no meio (silhueta → clarão →
cor, ~1,5 s, pula com um toque, parado com movimento reduzido), faixa "Nasceu X!", cartão com raridade, estrelas,
elemento, cruzas, de quem veio cada skill e **onde o potro caiu na barra de chances**; botões "Ver a ficha" (principal),
"Tornar ativa" e "Cruzar de novo".

### A · Piquete do casal (recomendada)
- **Ideia:** uma tela só, sem rolagem: os dois pais frente a frente no pasto, o potro previsto logo abaixo, o preço no botão.
- **Celular:** palco de 246 px com os dois cavalos na escala da frente, uma plaquinha sob cada um (nome, nível, cruzas);
  faixa de três passos; cartão "Potro previsto"; barra com o botão "Cruzar · 🪙 313" e uma linha do que muda
  ("gasta 1 cruza de Brasa · vaga 3/4 → 4/4"). Cabe em 360×780 sem rolar.
- **PC:** cena, cartão e botão à esquerda; à direita, sempre aberta, a lista de parceiros (ou os Detalhes).
- **Passo a passo:** o seu cavalo já vem escolhido (a montaria ativa, se puder cruzar) → toca em "＋ Escolher parceira" →
  a gaveta sobe com Aluguel | Minhas → escolhe → a parceira entra no pasto e o cartão se preenche → "Cruzar".
- **Previsão:** uma barra única de raridade com legenda, três fichas de estrelas, elemento, quantas skills pode herdar e o
  Corcel. Antes de escolher, o cartão diz o que vai aparecer ali.
- **Vai para menu:** lista de parceiros (gaveta), troca do seu cavalo (gaveta), Detalhes em três abas (Chances, Herança,
  Aparência: genética, pelagem, porte, marcas, sorte, nível dos pais).
- **A favor:** responde aos quatro pedidos de uma vez; os pais viram o centro da tela; menos texto à vista.
- **Contra:** a gaveta é uma peça nova no jogo; em tela mais baixa que 700 px o cartão aperta. Atualização de 2026-12-21: na
  ficha do cavalo o Vinicius escolheu "pasto com gaveta" (nota `linguagem-comum-ficha-haras.md`, da sessão da ficha), então a
  gaveta vai existir de qualquer jeito e o Haras pode usar a mesma peça.
- **Custo:** médio (uma tela, uma gaveta, o momento do nascimento). **Risco:** foco e teclado na gaveta; caber em telas baixas.

### B · Três passos
- **Ideia:** um assistente com uma pergunta por tela: 1 seu cavalo (e Cruzar ou Troca), 2 parceiro, 3 potro previsto e pagar.
- **Celular:** trilha no topo, palco de 132 px, o conteúdo do passo, "Continuar ›". **PC:** os três passos lado a lado.
- **Previsão:** só no passo 3, com "Mais detalhes" que abre ali mesmo.
- **A favor:** a mais clara para a primeira vez; a Troca é explicada antes de tudo.
- **Contra:** a previsão só aparece no fim; comparar parceiros obriga a ir e voltar; cansa quem cruza muito; mais toques.
- **Custo:** médio para grande (estado de passo, três telas, voltar no meio). **Risco:** estado perdido ao sair no meio.

### C · A lista que já prevê
- **Ideia:** a lista de parceiros é a tela, e cada linha já mostra o que aquele parceiro daria e quanto custa.
- **Celular:** palco de 118 px, fichas "Seu cavalo", filtro Aluguel | Minhas | Troca, ordem por preço ou por chance; tocar
  numa linha abre a previsão e o botão ali mesmo. **PC:** lista à direita, cena e previsão à esquerda.
- **A favor:** a melhor para decidir onde gastar o Ouro; menos toques; dá para ordenar por chance.
- **Contra:** continua parecendo lista, com mais número à vista (o contrário do "por menus"); o casal perde espaço.
- **Custo:** médio. **Risco:** linha densa em 360 px; a previsão aberta empurra a lista.

### Onde fica cada função de hoje

| Função | A | B | C |
|---|---|---|---|
| Cruzar / Troca | interruptor no canto do palco | escolha no passo 1 | terceiro filtro da lista |
| Aluguel / Minhas | abas da gaveta | abas do passo 2 | filtro da lista |
| Preço | na linha do parceiro e dentro do botão | idem | idem |
| Cruzas restantes | pontinhos na plaquinha de cada pai | na linha de cada cavalo | nas fichas "Seu cavalo" |
| Vaga cheia | aviso acima do botão, com "Abrir vaga" e "Usar a Troca" | idem, já no passo 1 | aviso acima da lista |
| Chances de raridade | barra do cartão | passo 3 | mini barra em cada linha + previsão aberta |
| Genética, pelagem, porte, marcas | Detalhes | "Mais detalhes" | Detalhes |
| Elemento, skills, Corcel | fichas do cartão | idem | idem |
| Resultado, Tornar ativa, Cruzar de novo | o nascimento, igual nas três | | |

## 5. Recomendação

**A, com a mini previsão, o preço e a ordenação em cada linha da gaveta (emprestado da C)** e os avisos de bloqueio já à vista antes
de escolher (emprestado da B). A prévia da A já vem assim. Motivo: é a única que atende aos quatro pedidos ao mesmo tempo
(fundo de pasto, informação por menu, cavalo vivo, o que fazer e o que vai sair) e é a que os dois revisores e o Gemini
escolheram.

## 6. Opiniões de fora

- **Revisor 1 e revisor 2** (subagentes independentes, só leitura, o mesmo briefing): os dois chegaram, sem combinar, às
  mesmas três direções e recomendaram a A com a mini previsão da C. Concordam também em: silhueta em vez de pelagem
  prevista; nascimento como momento próprio e pulável; nada de texto direto sobre a grama; o que não fariam (assistente
  como padrão, cena decorativa, ovo ou espera, arte paga, pasto com todos os cavalos).
- Divergências entre eles: como entrar na Troca (interruptor, terceira aba ou entrada separada); estrelas já combinadas
  com a raridade ou "se mantiver a raridade"; o botão principal no nascimento ("Ver a ficha" ou "Tornar ativa").
- O revisor 1 achou o defeito do botão escondido (seção 9).
- **Gemini Pro** (gemini.google.com, com o login do Vinicius; só duas imagens com capturas e a descrição do problema; a
  primeira redação foi recusada pelo filtro automático dele e a segunda, com outras palavras, passou). Opinião, não instrução:
  - Escolhe a **A**, trazendo da C o botão de ordenar (preço ou chance) para dentro da gaveta. "A B cria cliques extras sem
    necessidade; a C comprime o pasto e polui a tela de 360 px."
  - Na A, sobra a **faixa de três passos** (parece clicável e rouba altura numa tela única); o ícone ⇄ das plaquinhas é
    pequeno (deixar óbvio que a plaquinha inteira abre a troca); a linha da pelagem no nascimento tinha pouco contraste.
  - O cartão "Potro previsto" é legível, mas denso para casual: diminuir ou tirar o "?" grande para a barra ganhar largura;
    juntar as fichas de skills numa linha só; destacar a estrela mais provável.
  - **Troca: entrada separada** (ou aba com cor de alerta), nunca um interruptor discreto ao lado de "Cruzar", porque apaga cavalos.
  - Faltou: painel fixo no PC e os estados de bloqueio com atalho (os dois já estão na prévia) e **tocar no cavalo do pasto
    para trocá-lo**.

**Onde os três concordam:** proposta A; previsão por chances com silhueta; lista de parceiros com mini previsão; painel fixo
no PC; bloqueios à vista com atalho. **Onde divergem:** a entrada da Troca (H2) e a faixa de passos (H11).

**Já aplicado na prévia depois das opiniões:** ordenar por preço ou chance dentro da gaveta; tocar no cavalo do pasto abre a
mesma gaveta da plaquinha; mais contraste na linha da pelagem. O resto virou decisão (H2, H11, H12).

## 7. Decisões para o Vinicius (a recomendação vem primeiro)

- **H1 · Estrutura:** A (piquete do casal) · B (três passos) · C (lista que já prevê).
- **H2 · Entrada da Troca** (as opiniões divergem): interruptor Cruzar | Troca no palco, em vermelho quando ligado, com
  confirmação que nomeia os dois cavalos (como está na prévia; é o mais barato e mantém uma tela só) · entrada separada
  (o Gemini e um revisor: a Troca apaga cavalos e não deve morar ao lado de "Cruzar") · terceira aba junto de Aluguel | Minhas.
- **H3 · Estrelas na previsão:** já combinadas com a raridade, um número só por estrela (★ 36% · ★★ 41% · ★★★ 23%), com a
  conta completa em Detalhes · como hoje ("se mantiver a raridade…").
- **H4 · Nome do cartão:** "Potro previsto" · "Calculadora" (hoje).
- **H5 · Cartão do potro:** placa de madeira, igual ao Estábulo · papel de registro (creme). A prévia tem o botão para comparar.
- **H6 · Nascimento:** revelação curta e pulável no mesmo palco · cartão parado, como hoje.
- **H7 · Botão principal no nascimento:** "Ver a ficha" (o potro nasce no nível 1, raramente vira a ativa) · "Tornar ativa".
- **H8 · Estábulo cheio:** aviso com "Abrir vaga" (leva ao Estábulo) e "Usar a Troca" · comprar a vaga ali mesmo.
- **H9 · PC:** fazer junto, em duas colunas · celular primeiro, PC em outro ticket.
- **H10 · Aviso da Troca:** a confirmação passa a dizer o que se perde (os dois cavalos, o treino AFK deles, e que o potro
  vira a ativa se a ativa sair) · só os nomes.

- **H11 · Faixa de três passos na A:** manter só enquanto falta escolher (some quando o casal está completo) · manter sempre
  (como na prévia) · tirar (Gemini: sobra numa tela única).
- **H12 · Cartão mais leve:** silhueta menor, skills numa linha só e a estrela mais provável em destaque (sugestões do
  Gemini) · como está na prévia.
- **H13 · Toque no cavalo do pasto** (liga com a F9 da ficha, onde o toque faz o cavalo pastar): no Haras o toque abre a
  troca daquele cavalo, pela regra proposta na linguagem comum v2 ("onde há escolha de cavalo, o toque escolhe ou troca;
  onde só há um, ele reage") · o toque só faz o cavalo reagir, e a troca fica só na plaquinha.

## 8. Ideias boas que exigem regra ou arte paga (à parte, com o custo)

| Ideia | O que exige | Custo |
|---|---|---|
| Potro com sprite de potro (hoje nasce desenhado como adulto) | arte nova de molde no PixelLab + animação | geração paga; meio dia de integração |
| Interior do haras (baia de madeira com coração, como o prédio do Rancho) no lugar do pasto | cenário novo | geração paga ou 1 dia de pixel art à mão |
| "De quem veio cada status" no nascimento | guardar a origem de cada gene no save | campo novo no save (muda formato) |
| Ovo ou espera até nascer | regra nova de tempo | mudança de design; não recomendado |
| Compra da vaga dentro do Haras | fluxo de Gemas fora da loja | revisão da regra da loja (D1) |

## 9. Pendências fora deste ticket

- **Botão "Cruzar" escondido no celular (defeito de hoje):** a `.barra-acao` gruda em `bottom: 0` com `z-index: 5`
  (`prototype/src/game.css`, ~linha 328) e a `.app-abas` é fixa com `z-index: 40` (~linha 1640); só a
  `.barra-acao--pontos` desconta `--abas-alt`. Aparece em `prototype/screens/final-08-haras.png` (só uma lasca amarela).
  Qualquer uma das propostas resolve; se o refino demorar, vale um conserto pequeno antes.
- O celeiro da cena do Haras é vermelho e o prédio "Haras" do Rancho é uma baia de madeira com coração: a mesma coisa com
  duas caras.
