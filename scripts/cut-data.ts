/**
 * Cuts the data Vanguard reads from Spellbook's generated data, as Masterwork and Hourglass read it.
 * Spellbook is a git submodule at coac-spellbook/, pinned to a data tag: move the pin first, then
 * run this.
 *
 *   npm run data                         reads coac-spellbook
 *   npm run data -- /path/to/Spellbook   reads that checkout
 *
 * Writes public/data/raid.json (see src/data/raidFile.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cutRaid } from './raid.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const spellbook = resolve(process.argv[2] ?? resolve(root, 'coac-spellbook'))

function readData(name: string): unknown {
  const path = resolve(spellbook, 'data', name)
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    console.error(`Can't read Spellbook's ${name} at ${path}: ${(e as Error).message}`)
    console.error('Fetch the submodule (git submodule update --init), or pass a Spellbook checkout: npm run data -- /path/to/CoAC-Spellbook')
    process.exit(1)
  }
}

const out = cutRaid(readData('items.json'), readData('auras.json'), readData('spells.json'))
const target = resolve(root, 'public', 'data', 'raid.json')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, `${JSON.stringify(out)}\n`)
const specs = out.classes.reduce((n, c) => n + c.specs.length, 0)
const supports = out.classes.flatMap((c) => c.specs.filter((s) => s.track)).length
console.log(
  `Wrote ${target}: ${out.classes.length} classes, ${specs} specs (${supports} supports), ${out.auras.length} auras, ` +
    `${Object.keys(out.groups).length} groups, ${out.clashes.length} clashes (Spellbook data ${out.dataVersion}, ${out.release}).`,
)
