#!/usr/bin/env node
// Hook "Stop" do Claude Code (.claude/settings.json): checagem rápida antes de o Claude encerrar o turno.
// Só roda se houver mudança não commitada em prototype/src/ ou prototype/build.mjs; aí faz o build e o sim-test
// (~5 s). Se falhar, sai com código 2: o Claude Code devolve o erro ao Claude, que precisa consertar ou explicar.
// Bloqueia uma vez só por turno (stop_hook_active), para um erro antigo não prender o Claude num laço.
// A verificação completa continua sendo ./scripts/check.sh no fim do ticket.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let entrada = {};
try { entrada = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* sem entrada: segue */ }
if (entrada.stop_hook_active) process.exit(0);

let mudou = '';
try {
  mudou = execFileSync('git', ['status', '--porcelain', '--', 'prototype/src', 'prototype/build.mjs'],
    { cwd: raiz, encoding: 'utf8' }).trim();
} catch { process.exit(0); } // fora de um repositório git: não checa
if (!mudou) process.exit(0);

for (const [nome, args] of [['build', ['prototype/build.mjs']], ['sim-test', ['prototype/tools/sim-test.js']]]) {
  const r = spawnSync(process.execPath, args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) {
    const saida = `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').slice(-25).join('\n');
    process.stderr.write(`Checagem rápida (hook Stop): o ${nome} falhou com prototype/src alterado.\n${saida}\n`
      + 'Conserte ou diga ao Vinicius por que ficou assim antes de encerrar.\n');
    process.exit(2);
  }
}
process.exit(0);
