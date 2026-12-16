---
name: fechar-ticket
description: Use quando o trabalho de um ramo de tarefa estiver pronto e for hora de verificar tudo, registrar na memória do projeto, commitar, publicar e pedir o merge.
disable-model-invocation: true
---

# Fechar o ticket

Encerra uma etapa no ramo dela. Merge e push nunca acontecem aqui sem o "Sim, envie" do Vinicius.

## Passos

1. **Verificação completa:** rode `./scripts/check.sh` em segundo plano (cerca de 13 min). Se a etapa mudou número de
   regra, rode também `node prototype/tools/balance.js` completo. Guarde a saída final como prova; se falhar, pare e
   conserte antes de seguir.
2. **Memória do projeto:**
   - `docs/memoria/ESTADO.md`: só o presente, menos de 100 linhas (o que ficou pronto, ramos abertos, próximos passos);
   - `docs/memoria/decisoes.md`: data · decisão · motivo, para cada decisão nova do Vinicius;
   - assets novos em `docs/memoria/assets.md`; sistemas e bugs em `docs/memoria/sistemas/` e `bugs.md`, se houver.
3. **Commit no ramo da etapa:** mensagem curta no imperativo, em português, com `prototype/dist/` e `docs/wiki.md`
   regenerados junto com o `src/`. Nada de segredos.
4. **Publicar o jogo** seguindo `.claude/skills/publicar-jogo/SKILL.md` e anotar os links.
5. **Pedir o merge e o envio**, numa mensagem separada do commit: mostre a saída do `check.sh`, o `git log` do ramo e
   os links, e pergunte se pode integrar na `main` e fazer o `git push`. Só faça depois do "Sim, envie".
6. **Próximo passo:** diga qual é, pelo `ESTADO.md`.
