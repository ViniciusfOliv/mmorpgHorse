---
paths:
  - "prototype/tools/arte-*.mjs"
  - "prototype/tools/pixellab-*.mjs"
  - "prototype/tools/icones-final.mjs"
  - "prototype/assets/**"
  - "assets/**"
  - "docs/arte/**"
---

# Arte e geração de assets

- PixelLab (moldes de cavalo): API v2 via `prototype/tools/pixellab-moldes.mjs --lote moldes|portes`. Dry-run por
  padrão; `--gerar` gasta créditos, `--teto N` limita as gerações, `--reprocessar` refaz sem rede.
- Arte da direção de arte (ícones, treinadores, regiões, telas, marca): os `prototype/tools/arte-*.mjs` e
  `icones-final.mjs`. Guia em `docs/arte/guia.md`; a conferência automática é o `arte-check.mjs`.
- Canva (capa, ícone, imagens de loja) e ElevenLabs (sons, vozes), quando conectados.
- Toda geração paga (PixelLab, Canva, ElevenLabs) só com confirmação explícita do Vinicius antes. O `--gerar` também
  está travado por regra `ask` no `.claude/settings.json`.
- Todo asset gerado: salvar com nome descritivo e registrar em `docs/memoria/assets.md` (ferramenta,
  prompt/parâmetros, custo, uso). Esse registro alimenta a declaração de IA da Steam (conteúdo que o jogador vê/ouve).
