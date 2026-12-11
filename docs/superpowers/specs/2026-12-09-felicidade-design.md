# Felicidade do cavalo — spec curta (aprovada pelo Vinicius em 2026-12-09)

## Regra (muda regra de jogo — aprovado)
- Cada cavalo tem `felicidade` de 0 a 100. Cavalo novo, potro e cavalo de save antigo: 50.
- Comer: Feno +10, Cenoura +20, Maçã +40 (além do XP de hoje: 200 / 500 / 1.200). Aveia dourada: não mexe.
  Teto 100 (o excedente se perde).
- Cavalo no nível máximo **pode comer** (decisão do Vinicius em 2026-12-10): ganha só a felicidade, sem XP; a
  mensagem diz que ele já está no nível máximo.
- Queda: −1 a cada 30 min de relógio (−48 por dia), mínimo 0. Calculada sob demanda a partir de um carimbo de tempo
  (`felicidadeMin`, minutos), como o relógio do AFK; relógio do aparelho para trás: não sobe.
- Faixas: **Feliz** 80–100: +10% de XP e +5% de Ouro; **Contente** 40–79: +5% de XP; abaixo de 40: nada (sem castigo).
- **Só no treino AFK** (ao vivo e offline), como o equipamento (CLAUDE.md §8): nunca no PVP, na aposta, na sala, no
  Poder nem nos ginásios. Para o offline, vale a faixa no início do período (sem integrar a queda), arredondamento
  igual ao das insígnias.
- Nada sorteado; nada vendido por Gemas (a comida só cai no treino).

## Save (aprovado explicitamente pelo Vinicius: campo novo, aditivo)
- Campos novos por montaria: `felicidade` (inteiro 0–100) e `felicidadeMin` (número). Saneamento: ausente ou estragado
  → 50 e agora. Migração sem apagar nem alterar nenhum outro campo; `save-referencia.json` regravado de propósito
  (o único diff permitido são os dois campos novos).

## Tela
- Cartão do Estábulo: coração com 3 estados (Feliz / Contente / Triste) e o número ao tocar; Alimentar mostra "+10 ♥".
- Rancho (etapa 2): carinha sobre o cavalo.

## Testes e balanço
- Unidade (afk-test ou novo): ganho por comida, teto, queda por tempo, relógio para trás, faixas, bônus só no AFK
  (XP e Ouro), PVP/ginásio/conta iguais (`corrida-referencia`, `conta-referencia` sem mudança).
- `balance.js` completo: a meta do Ouro do AFK (E1, "Ouro do AFK por hora abaixo de 25%…") com todos os cavalos
  Felizes. Se quebrar: tirar o +5% de Ouro e manter só o XP (decisão já combinada com o Vinicius).
- GDD e wiki atualizados; `decisoes.md`.
