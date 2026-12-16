# Guia de ferramentas

Consulta rápida, separada do `CLAUDE.md` para não pesar em toda sessão. Comandos e telas do Claude
Code mudam: na dúvida, vale a documentação oficial (https://code.claude.com/docs).

| Ferramenta | Para quê | Como acessar | Custo |
|---|---|---|---|
| Claude Code | planejamento, código, revisão; subagentes para tarefas isoladas | CLI, app, web | plano |
| PixelLab | moldes de cavalo, ícones, futuros cenários | `prototype/tools/pixellab-moldes.mjs` (API v2) | cota do plano |
| Canva | capa, ícone, imagens de loja | conector do claude.ai | plano |
| ElevenLabs | sons e vozes (ainda não usado) | conector, quando ligado | créditos |

## PixelLab
- Moldes de cavalo: `node prototype/tools/pixellab-moldes.mjs --lote portes --fase mestres|piloto|versoes`
  (os 12 moldes dos portes da parte 2b; opções e fluxo no topo do `pixellab-portes.mjs`; a saída vai para
  `assets/pixellab/novos/`). O lote `moldes` (os 4 moldes de 2026-11-08) foi substituído pelo `portes`:
  rodá-lo (ou o `tudo`, que o inclui) regrava os moldes antigos em `assets/pixellab/` (o build os ignora
  com aviso e o `moldes-test` reprova).
- Ícones: `--lote icones|icones2`.
- Sem `--gerar` é sempre dry-run: mostra o que geraria e o custo, sem gastar. `--gerar` gasta; `--teto N`
  limita as gerações; `--reprocessar` refaz os arquivos finais a partir das respostas guardadas em `raw/`,
  sem rede e sem custo.
- Na nuvem, a credencial é injetada pelo proxy do ambiente; rode com `NODE_USE_ENV_PROXY=1` (sem isso
  a API responde 401). Localmente, a chave fica em `PIXELLAB_API_KEY`.
- A API devolve HTTP 502 com frequência, sem cobrar.
- Toda geração paga pede confirmação antes e entra em `docs/memoria/assets.md`.

## Segredos e permissões
- Tokens e chaves nunca vão para a conversa nem para o código: use variáveis de ambiente ou `.env`
  (que está no `.gitignore`).
- Os comandos frequentes e seguros estão liberados em `.claude/settings.json`; ajustes pessoais vão
  em `.claude/settings.local.json` (fora do Git).
- Travas (valem em qualquer modo, inclusive o automático, e só carregam quando a sessão começa). Abra as sessões
  **nesta pasta** (`mmorpgHorse/`), não na de cima; a trava do `dist/` e a do `--gerar` também estão repetidas no
  `~/.claude/settings.json`, como reserva:
  - projeto (`.claude/settings.json`): qualquer comando com `--gerar` (geração paga) pede confirmação; editar
    `prototype/dist/` é negado (regenerar com o build).
  - usuário (`~/.claude/settings.json`, todos os projetos): `git push`, `git merge`, `gh pr merge`, `git reset --hard`,
    `git clean`, `git branch -D` e `rm -r` pedem confirmação; push forçado e leitura de `.env`, `.pem`, `.keystore` e
    `.jks` são negados.
- Hook `Stop` (`scripts/hooks/stop-check.mjs`): se houver mudança não commitada em `prototype/src/` ou no
  `build.mjs`, roda o build e o `sim-test` (~9 s) antes de o Claude encerrar o turno; se falhar, devolve o erro
  uma vez. Não substitui o `check.sh` do fim do ticket.
- Pedem confirmação: apagar arquivos, `git push --force`, ações fora da pasta do projeto e tudo que
  gaste créditos.

## Teste de interface
`prototype/tools/ui-test.mjs` e `wiki-test.mjs` usam o Playwright com Chromium, em versão fixa no
`prototype/tools/package.json` (só ferramentas; o jogo continua sem dependências). Instalar uma vez:
`npm ci --prefix prototype/tools` (o `node_modules/` fica fora do Git). Nas sessões na nuvem ele já vem instalado no
ambiente e também serve.
- No Windows, o bloco `celular` só roda sozinho (em paralelo dá `ERR_NO_BUFFER_SPACE`). As medições de tempo
  (`fluidez`, `largada`, `ambiente`) oscilam com a carga da máquina, e o bloco `portes` já oscilou uma vez no
  `check.sh`: antes de culpar o ramo, meça a `main` na mesma hora.

## Teste manual no navegador do app
- Servidor sem dependências: `prototype/tools/servir-dist.mjs [porta]` (padrão 5179) serve `prototype/dist/` em
  http://127.0.0.1:5179/preview.html (`?dev=1` para o DEV). No app, `preview_start "dist"` usa o
  `.claude/launch.json` desta pasta, e `preview_start "jogo"` usa o da pasta de cima. Os dois arquivos ainda estão sem
  commit.
- O app desliga o servidor de vez em quando. Para religar, rode o `preview_start` de novo.

## CI e git
- O repositório é público, então os minutos do GitHub Actions não têm limite. Para ler o log de um job, é preciso
  estar logado no GitHub no navegador do painel (fetch de `/commit/<sha>/checks/<job>/logs`).
- O modo automático bloqueia o `git push` que vem no mesmo comando do commit. Commite primeiro, mostre o resultado e
  peça o "Sim, envie" para o push separado.
- No bash, não ponha texto com crases dentro de `node -e "..."` entre aspas duplas: a crase vira substituição de
  comando. Para editar arquivos, use a ferramenta Edit.
