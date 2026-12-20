#!/usr/bin/env bash
# Publica o motivo de uma verificação que falhou como anotação ::error:: do GitHub Actions (2026-12-20, ramo
# fix/ci-fluidez). O log de um run só abre com login, mas as anotações saem na API pública
# (GET /repos/{dono}/{repo}/check-runs/{id}/annotations) e no resumo do run: assim dá para ver o motivo sem entrar.
#   scripts/anota-falha.sh LOG [NOME]
# LOG é a saída inteira do comando (o workflow grava com tee). A anotação leva:
#   - no título, NOME e a última etapa que o check.sh anunciou ("== 8/8 Interface ... =="), se houver;
#   - no texto, o trecho do último "PROBLEMAS:" até o fim (o que o ui-test e o wiki-test imprimem) ou, sem ele, as
#     últimas 40 linhas do log; no máximo 60 linhas e 6000 caracteres.
# Fora do GitHub Actions imprime a mesma linha (para conferir aqui). Nunca falha: quem falhou foi a verificação.
LOG="${1:-}"
NOME="${2:-check.sh}"
if [ -z "$LOG" ] || [ ! -f "$LOG" ]; then
  echo "::error title=${NOME} falhou::a verificação falhou e o log ($LOG) não existe; veja o log do run"
  exit 0
fi

ETAPA="$(grep -E '^== .+ ==$' "$LOG" | tail -n 1 | sed -E 's/^== (.+) ==$/\1/')"
INI="$(grep -n '^PROBLEMAS:' "$LOG" | tail -n 1 | cut -d: -f1)"
if [ -n "$INI" ]; then
  TRECHO="$(tail -n +"$INI" "$LOG")"
else
  TRECHO="$(printf 'sem a linha PROBLEMAS: as últimas linhas do log\n'; tail -n 40 "$LOG")"
fi
N="$(printf '%s\n' "$TRECHO" | wc -l)"
TRECHO="$(printf '%s\n' "$TRECHO" | head -n 60 | cut -c1-600)"
[ "$N" -gt 60 ] && TRECHO="$TRECHO"$'\n'"(… mais $((N - 60)) linhas no log do run)"
[ "${#TRECHO}" -gt 6000 ] && TRECHO="${TRECHO:0:6000}"$'\n'"(… cortado; o resto no log do run)"

# o formato dos comandos do Actions: no texto, % \r \n viram %25 %0D %0A; no título, também : e ,
esc_texto() { local s="${1//'%'/%25}"; s="${s//$'\r'/%0D}"; printf '%s' "${s//$'\n'/%0A}"; }
esc_prop() { local s; s="$(esc_texto "$1")"; s="${s//:/%3A}"; printf '%s' "${s//,/%2C}"; }

TITULO="$NOME falhou"
[ -n "$ETAPA" ] && TITULO="$TITULO na etapa $ETAPA"
echo "::error title=$(esc_prop "$TITULO")::$(esc_texto "$TRECHO")"
exit 0
