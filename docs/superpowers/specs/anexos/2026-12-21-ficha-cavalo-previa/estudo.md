# Ficha do cavalo: estudo, propostas e prévia (2026-12-21)

Estudo do refino da ficha do cavalo, pela skill `/revisao-visual` (passos 1 a 6). **Nada foi implementado no jogo.**
**F1 decidida em 2026-12-21: proposta A, pasto com gaveta** (Vinicius: "Seguir com a A"). **F2 a F12 aprovadas na recomendação** no mesmo dia (Vinicius: "Aceito todas"). Prévia navegável (artefato privado): https://claude.ai/artifact/CpaooDYmADFreQoFLAGJSM
(os mesmos arquivos estão nesta pasta: abra `index.html`).

## O pedido
"A cor de fundo está bonita, mas não me parece um fundo agradável para um jogo de corrida de cavalos, e as informações
devem vir por menus, e não tudo exposto. Cavalo com movimentos leves igual quando está no pasto. Fundo do cavalo está
feio. Refinar menu."

## O que a tela de hoje mede (`medidas-hoje.json`, `capturas/hoje-*`)
- Celular 360 × 780: 416 px de cabeçalho (retrato na baia, nome, raridade, Poder, liga, XP) antes da primeira ação; as
  subabas começam em 578 px; a página da aba Status tem 1.533 px.
- Aba Status: 45 controles, 18 deles "+1 / +5 / +10", 13 ⓘ.
- PC 1280 × 800: uma coluna de 520 px no meio.
- O cavalo da baia já se mexe, mas é menor que o do pasto (≈ 125 px contra ≈ 165) e não pasta.
- O "Voltar" muda de formato entre telas; sai-se do pasto claro do Estábulo para uma baia de tijolo escura.

## As três propostas (todas na prévia)
Comum às três: pasto de dia do Estábulo como fundo; o cavalo com o "parado" do pasto, na escala da frente; Pontos com
seletor ×1/×5/×10 e um "+" por status (18 botões → 9), rodapé preso com Poder antes → depois, Desfazer e Confirmar em dois
toques; "‹ Estábulo" no canto de cima à esquerda; PC em duas colunas (cena + painel de 440 px).

| | A · Pasto com gaveta (recomendada) | B · Pasto com painel fixo | C · Ficha dentro do Estábulo |
|---|---|---|---|
| Ideia | Cavalo no pasto + placa de identidade + 5 ladrilhos; cada um abre uma gaveta | Cena curta e uma seção sempre aberta; abas de ícone, nome só na ativa | Sem tela de ficha: a gaveta abre sobre o cartão do Estábulo |
| Celular | Cena de 375 a 450 px; aberta a gaveta, cena de 225 px e as seções em ícones ao lado do ✕ | Cena de 225 px, faixa nome/Nv/Poder, abas, seção rola (1.193 px em Pontos) | Pasto com os cavalos; a gaveta cobre o cartão; plaquinhas trocam de cavalo |
| PC | Cena 580 × 700; à direita placa, ladrilhos e a seção (ou o resumo dos status) | Igual, com a seção sempre aberta | O painel da direita do Estábulo vira a gaveta |
| A favor | 1ª tela sem rolagem; cavalo é o assunto; linguagem do Estábulo | Zero toque para Pontos; mais barata | Sem troca de tela nem "Voltar" |
| Contra | Um toque a mais pelo nome (os atalhos do Estábulo abrem na seção); regras de gaveta | Uma seção toda exposta; cavalo com menos de 1/3 da tela | Estábulo com dois modos; ações e seções disputam lugar |
| Custo / risco | Médio / médio-baixo | Baixo a médio / baixo | Alto / alto (84 menções a `t-montaria`, 25 usos de `montaria-voltar` no ui-test, 6 chamadas de `goMontaria`) |

Descartadas: "caderno" (cada assunto uma tela cheia: perde o cavalo, multiplica os "Voltar") e só repintar a baia (não
resolve o excesso).

**Recomendação: A, com o atalho híbrido** (pelo nome abre o menu; "Pontos" e "Equipar" do Estábulo abrem na seção).
B é o plano de segurança; C pode vir depois, com a mesma gaveta.

## Onde cada função de hoje vai parar
- Identidade (nome, sexo, Ativa, estrelas, raridade, tipo, nível, XP, Poder): placa. Liga e XP em número: ⓘ da placa e Dados.
- Pontos: distribuir, "Distribuir sugerido", Desfazer/Confirmar; bloco recolhido "Itens de treino e redistribuir" (Torrão,
  Estrela, Redistribuir, nota de genética e custo).
- Skills: skill de tipo, vagas (subir rank, trocar com Cupom), Garra, Manual de doma; cada linha abre o detalhe.
- Peças: 5 slots em fila, detalhe do slot (equipar, trocar, tirar, melhorar), conjunto, selo "só AFK".
- Dados (a aba "Ficha" de hoje): sexo, corcel, pelagem, porte, marcas, cruzas, liga, XP, linhagem.
- Mais: tornar ativa (também na placa, quando não é a ativa), renomear, liberar (com confirmação e motivo da trava).
- Novo: setas para trocar de cavalo dentro da ficha (F7).

## Opiniões de fora
- **Revisor 1** (`folha-evidencia-1.md`): prefere a B. **Revisor 2** (`folha-evidencia-2.md`): prefere a A. Concordam no
  diagnóstico, na cena do pasto, no seletor de passo, nas duas colunas do PC, em "Dados", em não empilhar gavetas e em que a
  C é cara agora. Divergem em estrutura (painel fixo × gaveta), em onde fica "Tornar ativa" e em trocar de cavalo já ou depois.
- **Gemini Pro** (site, conta do Vinicius, só capturas e a descrição do problema): escolheu a A. Críticas: na A, a gaveta
  escondia os outros ladrilhos (corrigido: seções em ícones ao lado do ✕); a B achata o pasto e repete o título; a C mistura
  gestão do estábulo com ajuste fino. Pediu rodapé preso de Desfazer/Confirmar (já existe) e o custo do ponto ao lado do "+"
  (virou F12). Errou, por ver só imagens, o tamanho das setas e do ✕ (têm 44 a 48 px) e a coluna vazia no PC (entra o
  resumo). Citou Umamusume, AFK Arena e Pokémon Scarlet/Violet, sem link.
- Referências de outros jogos, com URL: `referencias.md`.

## Decisões (recomendação primeiro; todas aprovadas na recomendação em 2026-12-21)
- **F1** Estrutura: A (pasto com gaveta). Ou B, ou C. **Decidida: A.**
- **F2** Entrada: pelo nome abre o menu; pelos atalhos "Pontos"/"Equipar" abre na seção. Ou sempre no menu, ou sempre em Pontos.
- **F3** Pontos: seletor ×1/×5/×10 e um "+" por status. Ou os três botões por linha.
- **F4** Cenário: o pasto de dia do Estábulo. Ou cenário próprio (arte paga).
- **F5** "Tornar ativa" na placa quando não é a ativa; "Renomear" e "Liberar" em Mais. Ou as três em Mais.
- **F6** A seção de aparência e linhagem se chama "Dados". Ou continua "Ficha".
- **F7** Setas para trocar de cavalo dentro da ficha, já. Ou depois.
- **F8** Com rascunho de pontos, sair da seção pergunta antes de descartar. Ou descarta em silêncio, como hoje.
- **F9** Tocar no cavalo faz ele pastar. Ou nada.
- **F10** "‹ Estábulo" como formato único de voltar das telas filhas (Haras incluído). Ou cada tela o seu.
- **F11** No celular, a gaveta aberta mostra as cinco seções em ícones ao lado do ✕. Ou só título e ✕.
- **F12** Custo do próximo ponto ao lado do "+" quando passar de 1. Ou só a nota no bloco recolhido.

### O que veio do Haras e toca a ficha (2026-12-21, linguagem comum v2)
- F9: na prévia do Haras, tocar no cavalo troca o cavalo do par; na ficha, ele pasta. Proposta de regra única: o toque faz a
  ação mais natural da cena (onde há escolha de cavalo, escolhe; onde só há um, ele reage).
- F10: o rótulo do voltar diz de onde a pessoa veio ("‹ Estábulo", "‹ Rancho"), no mesmo lugar e formato.
- Dados: "cruzas" em pontinhos (2 de 2, 1 de 2) com o número no texto alternativo; pai e mãe que estão no estábulo usam a
  mesma linha de cavalo das listas do Haras (64 px, com o busto vivo).
- Botões: ação principal que gasta é verde com o preço dentro; ouro fica para "Subir rank" e "Confirmar" dos pontos.
- Prévia do Haras: https://claude.ai/artifact/TsR8S4e2KV9YKBJdHy4iTc (ramo `claude/haras-refino-cb67f8`).

## À parte (exigiria arte paga; nenhuma regra, preço, número ou campo do save muda em nenhuma proposta)
- Cenário próprio para a ficha (piquete ou baia clara de dia): uma imagem de fundo nova no PixelLab, recorte em camadas e
  revisão visual.
- Reação nova ao toque (relinchar, sacudir a crina): quadros novos por molde no PixelLab.

## Como a prévia é feita
- `capturar-hoje.mjs`: fotografa e mede a ficha de hoje (360, 390 e 1280) → `capturas/hoje-*`, `medidas-hoje.json`.
- `exportar-pecas.mjs`: tira do jogo o CSS, pedaços do DOM, o pasto assado e os quadros do cavalo parado → `pecas/`.
- `tela.html` + `tela.css` + `tela.js`: a tela de mentira (`#a`, `#b`, `#c`, com seção: `#a-pontos`).
- `index.html`: a casca (seletor, molduras de celular e PC, textos e decisões).
- `conferir.mjs` e `conferir-casca.mjs`: conferem tela e casca em 360 × 780, 390 × 844 e 1280 × 800 (rolagem horizontal,
  erros, alvos menores que 40 px). Última rodada: "tudo ok" nas duas.
- O artefato é publicado a partir de uma cópia fora da área de trabalho: o Google Drive cria um segundo vínculo nos
  arquivos desta pasta e a publicação recusa arquivo com dois vínculos.
