// Exporta do catálogo do jogo (prototype/src/data.js) o que a prévia mostra: itens, preços, limites, peças à venda e pedras.
// Só lê. Os ícones, os cavalos e a fonte vieram da prévia de 2026-12-23 (exportados do jogo); a cena é prototype/assets/arte/telas/cenas/loja-0.png.
//   node docs/superpowers/specs/anexos/2026-12-28-loja-mochila-previa/ferramentas/exportar-dados.mjs
import { createRequire } from 'node:module'
import { writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = resolve(AQUI, '../../../../../..')
const G = createRequire(import.meta.url)(join(RAIZ, 'prototype/src/data.js'))
const itens = {}
for (const [id, it] of Object.entries(G.ITEMS)) itens[id] = { nome: it.name, plural: it.plural, preco: it.price || null, porDia: it.perDay || null, aCadaDias: it.everyDays || null, teto: it.cap && it.grupo ? it.cap : id === 'pergaminho' ? it.cap : G.BAG_MAX, grupo: it.grupo || 'uso', desc: it.desc, origem: it.origem, gym: it.gymId || null, fel: it.fel || null, icone: it.grupo === 'trofeu' ? 'trofeu-' + it.gymId : id }
const pecas = Object.values(G.GEAR).filter((g) => g.shop).map((g) => ({ id: g.id, nome: g.name, slot: g.slot, raridade: g.rarity, conjunto: g.set && G.GEAR_SETS[g.set] ? G.GEAR_SETS[g.set].name : null, principal: g.main, stat: G.STATS[G.GEAR_SLOT_INFO[g.slot].main].short, preco: g.price, linhas: G.ECONOMY.gear.linhas[g.rarity] || 0 }))
const slots = Object.fromEntries(Object.entries(G.GEAR_SLOT_INFO).map(([k, v]) => [k, v.name]))
const D = { itens, ordemLoja: G.SHOP_ORDER, ordemUso: G.ITENS_USO, pecas, slots, pedra: { preco: G.ECONOMY.gear.stonePrice, pacote: G.ECONOMY.gear.stoneBundle }, raridades: Object.fromEntries(Object.entries(G.RARITIES).map(([k, v]) => [k, v.name])) }
await writeFile(resolve(AQUI, '../assets/dados.js'), '// gerado por ferramentas/exportar-dados.mjs a partir de prototype/src/data.js; não editar\nwindow.LM = ' + JSON.stringify(D) + ';\n')
console.log(Object.keys(itens).length + ' itens, ' + pecas.length + ' peças')
