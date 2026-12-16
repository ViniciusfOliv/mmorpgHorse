---
name: revisao-visual
description: Use quando a tarefa mudar algo que o jogador vê como imagem no Galope Elemental (cavalos, pelagens, animações, cenário, clima, ícones, telas desenhadas), antes de propor ou implementar a mudança.
---

# Revisão visual

Roteiro de toda mudança visual. O estudo, as opiniões e a revisão final são do Fable 5.2 no esforço alto; a
implementação é do Opus 5.5. Sem cota do Fable, avise o Vinicius e siga com o Opus no esforço alto.

## Passos

1. **Estudar o que existe.** Leia o código e os assets atuais do que vai mudar (desenho, paleta, animação, onde
   aparece). Tire capturas do estado atual pelo `prototype/dist/preview.html` e guarde no scratchpad.
2. **Buscar fontes variadas, com URL.** Referências reais (fotos, anatomia, vídeo de galope, clima de verdade) e
   outros jogos em pixel art que resolvem o mesmo problema. Anote o que cada fonte ensina, sem copiar arte.
3. **Duas opiniões independentes.** Abra 2 subagentes em paralelo, `model: "fable"`, esforço alto, só leitura (sem
   Edit/Write no código). Cada um recebe o mesmo briefing (o que muda, capturas, fontes), sem ver a opinião do outro.
   Cada um devolve uma folha de evidência.
4. **Folhas de evidência no scratchpad.** Uma por fonte de opinião: o problema visto, as propostas, o que cada uma
   custa e o risco. Caminho completo do scratchpad ao citar para o Vinicius.
5. **Consolidar.** Junte as duas folhas e o estudo: onde concordam, onde divergem e a recomendação.
6. **Propor com prévia.** Mostre as opções lado a lado (captura, widget ou artefato de prévia) com a recomendada em
   primeiro. Espere a escolha do Vinicius; não implemente antes.
7. **Implementar com o Opus**, no ramo da etapa, com os testes rápidos do que mudou (`fx-test`, um bloco `UI_SO=`).
8. **Revisão final com o Fable** (esforço alto, só leitura) comparando antes e depois. Aplique os achados que valem e
   mostre ao Vinicius as capturas finais.

## Lembretes

- Geração paga (PixelLab, Canva, ElevenLabs) só com confirmação explícita; ver `.claude/rules/arte.md`.
- Asset novo vai para `docs/memoria/assets.md`.
- Capturas oficiais em `prototype/screens/` só mudam quando a interface muda de propósito.
