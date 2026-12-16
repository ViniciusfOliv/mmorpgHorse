---
name: publicar-jogo
description: Use quando o Vinicius pedir para publicar ou republicar o jogo e o DEV nos artefatos do claude.ai, ou ao fim de uma etapa, para ele testar jogando.
disable-model-invocation: true
---

# Publicar o jogo

Republica o build atual nos dois artefatos privados onde o Vinicius joga.

## Passos

1. **Gerar o build:** `node prototype/build.mjs`. Ele regrava `prototype/dist/` e `docs/wiki.md`.
2. **Testes rápidos do que mudou** desde a última publicação (por exemplo `sim-test`, `fx-test`, `mapa-test` ou um
   bloco `UI_SO=`; tabela em `docs/comandos.md`). Se falhar, pare e mostre a saída.
3. **Pegar os slugs** em `docs/memoria/ESTADO.md`, seção "Onde jogar": o do jogo e o do DEV (o fim de cada link
   `https://claude.ai/artifact/<slug>`).
4. **Publicar cada um**, sem tocar no título: `get_artifact` com o slug curto (devolve o slug UUID, a versão viva e o
   `read`), `list_files` (o `publish_files` exige) e `publish_files` com o slug UUID:
   - jogo: `prototype/dist/jogo.html` servido como `index.html`;
   - DEV: `prototype/dist/jogo-dev.html` servido como `index.html` (o artefato não repassa `?dev=1`).
   Passe `base_version` e, quando o `read` não for `owner`, `shared_live`. Se der conflito de versão, releia e repita.
5. **Devolver os links** dos dois artefatos e o commit publicado (`git log -1 --oneline`).

## Lembretes

- `prototype/dist/` nunca se edita à mão; só o build o regenera.
- Se o build mudou arquivos de `prototype/dist/` ou `docs/wiki.md`, eles entram no commit do ramo junto com o `src/`.
