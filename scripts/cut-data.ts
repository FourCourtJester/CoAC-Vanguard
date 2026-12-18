/**
 * Cuts the data Vanguard reads from a Masterwork checkout's generated data, as Hourglass does: run
 * Masterwork's data update first (or pull it), then this.
 *
 *   npm run data                         reads ../CoAC-Masterwork
 *   npm run data -- /path/to/Masterwork  reads that checkout
 *
 * Writes public/data/raid.json (see src/data/raidFile.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cutRaid } from './raid.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const masterwork = resolve(process.argv[2] ?? resolve(root, '..', 'CoAC-Masterwork'))

function readData(name: string): unknown {
  const path = resolve(masterwork, 'public', 'data', name)
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    console.error(`Can't read Masterwork's ${name} at ${path}: ${(e as Error).message}`)
    console.error('Pass the path to your Masterwork checkout: npm run data -- /path/to/CoAC-Masterwork')
    process.exit(1)
  }
}

const out = cutRaid(readData('items.json'), readData('auras.json'))
const target = resolve(root, 'public', 'data', 'raid.json')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, `${JSON.stringify(out)}\n`)
const specs = out.classes.reduce((n, c) => n + c.specs.length, 0)
const supports = out.classes.flatMap((c) => c.specs.filter((s) => s.track)).length
console.log(
  `Wrote ${target}: ${out.classes.length} classes, ${specs} specs (${supports} supports), ${out.auras.length} auras, ` +
    `${Object.keys(out.groups).length} groups, ${out.clashes.length} clashes (Masterwork data ${out.dataVersion}, ${out.release}).`,
)
