# Ficha do cavalo (tela `montaria`, "pasto com gaveta")

Estudo e prévia: `docs/superpowers/specs/anexos/2026-12-21-ficha-cavalo-previa/` (`estudo.md`, `tela.html#a`); plano
`docs/superpowers/plans/2026-12-21-ficha-cavalo-pasto-gaveta.md`. A ficha não muda regra nem save: o estado dela vive
só em `ui.montaria`.

## Como a tela é montada
- **Menu** (abre aqui): cena do pasto com um cavalo (`canvas[data-ficha-cena]`), placa com a identidade
  (`.ficha-placa`) e cinco ladrilhos (`.ficha-menu`): Pontos, Skills, Peças, Dados, Mais (ids `status`, `skills`,
  `equip`, `ficha`, `mais`). "‹ Estábulo" volta; as setas `ficha-cavalo` trocam de cavalo; tocar no cavalo
  (`.ficha-toque`) o faz pastar por 4 s (`Pasto.poseToque`).
- **Seção aberta**: vai numa gaveta (`gavetaHtml`, modo embutido; `[data-gaveta]`, `.gaveta-corpo`, `.gaveta-pe`).
  No celular a cena encolhe para 150 px de arte, a identidade vira o selo "Nome · Poder" e os ladrilhos viram a tira de
  ícones no cabeçalho da gaveta, com o ✕. A partir de 1180 px são duas colunas (cena à esquerda, painel de 440 px; sem
  seção, o painel mostra o resumo dos seis status). De 900 a 1179 px é uma coluna com o miolo da gaveta até 560 px.
- **Alturas da cena** (`fichaAlturas(larg, alt, css)`): celular fechada = o maior degrau de [300, 250, 190] (px de
  arte) que cabe em `alt − 50 − 62 − (66 + 72·css + 38)`; aberta = 150; PC = `clamp((alt − 80)/css, 286, 400)`. No
  DEV desconta a faixa e o botão DEV (82 px na coluna única, 80 no PC). O cenário é o do Estábulo sem a estaca
  (`semEstaca`); o `Pasto` guarda até 4 cenas (`CENAS_MAX`).
- **Código** (`game.js`): `goMontaria(uid, aba, …)` cria `ui.montaria` (`aba` nula = menu); `fichaCascaHtml` é a
  fonte única da tela e do aquecimento; `fichaCenaHtml`, `drawFichaCena` (`cv.__ficha`: `troca`, `refaz`, `draw`,
  `toque`, `L`), `fichaLugares`, `fichaEstado`/`fichaLimpaSecao`, `fichaTrocaCavalo`. O desenho dos cavalos é comum
  com o Estábulo (`pastoCavalos`, `pastoPinta`, `pastoPula`).

## Pontos
- Seletor "por toque" ×1/×5/×10 (`ponto-passo`; fica ao trocar de cavalo), um "+N" por status
  (`ponto-mais`, `data-n`), "Sugerido" na mesma linha (`pontos-sugerir`). Somar cria um rascunho; o rodapé da gaveta
  mostra "Poder a → b", "sobram N", Desfazer e Confirmar. O custo "·N" só aparece acima de 1.
- Bloco recolhido (`ficha-recolhe`) só quando há item de treino ou redistribuir; o título diz o que há dentro.
- **Rascunho protegido**: toda saída da ficha (outra seção, ✕, "‹ Estábulo", setas, Esc, voltar do aparelho) passa por
  `fichaSaida`; com rascunho ela pergunta "Descartar os N pontos do rascunho?" ("Manter rascunho" / "Descartar").
  A barra de abas do app e o Perfil do cabeçalho saem sem perguntar (navegação do app).
- A trava do páreo aberto vale no "+" (com o `data-n`), no Sugerido e de novo no Confirmar.

## Seletores estáveis (testes e capturas dependem deles)
`#t-montaria`; `[data-acao="montaria-aba"][data-id=…]`; `[data-acao="montaria-voltar"]`;
`[data-acao="montaria-fechar"]`; `[data-acao="ponto-mais"][data-id][data-n]`; `.barra-acao`; `data-status`.

## Testes
Blocos do `ui-test.mjs`: `ficha-menu`, `ficha-cena`, `ficha-layout`, `ficha-rascunho`, `ficha-troca` (e os que
passam pela ficha: `build`, `celular`, `nivel-pontos`, `skills-aba`, `itens`, `acabamento`, `fluidez`).
`pasto-test.mjs` cobre `poseToque` e `maisBaixa`. `fluidez.mjs` mede as trocas `ficha`, `ficha-secao`,
`ficha-fechar` e `ficha-voltar` (17 a 20 ms em 2026-12-22, teto 30).

## Pendências conhecidas (menores, das revisões; nenhuma barra o uso)
- Conferir num Android de verdade: dois "voltar" do aparelho seguidos com rascunho (só testado por `history.back()`).
- O toque no cavalo não responde enquanto os quadros do pastar não estão prontos (segundos depois de abrir o jogo).
- Um ⓘ aberto na placa a 360 px pode empurrar os ladrilhos para trás da barra de abas; o aviso "sem armazenamento"
  acima da ficha não é descontado da altura.
- Acessibilidade: nada anuncia o cavalo novo ao trocar pela seta nem o efeito do toque; com a pergunta aberta o "+"
  perde o nome do status no rótulo; Esc com a pergunta aberta só a mantém.
- Um segundo toque rápido no "+N" é ignorado quando a barra de confirmar surge (guarda de 400 ms; seguro).
- Com `?quadro=N` o toque fica parado em `dt = 0` (só o modo de quadro fixo).
- Cobertura de teste a completar: resize só de altura no PC; fronteiras exatas do `poseToque`; recusas de
  desfazer/confirmar/sugerir com a pergunta aberta; `medir-entrada.mjs` nunca foi executado depois da adaptação.
- A `gavetaHtml` deste ramo e a do Haras diferem (id do título, `embutida` × `fixa`, `tira`/`pe` × `voltar`,
  `rerenderKeepScroll`): a ficha entra primeiro na `main` e o Haras une as duas.
