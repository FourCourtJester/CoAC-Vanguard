/** Checks of the real data file, public/data/raid.json, that a data update could break. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { RaidFile } from '../src/data/raidFile.ts'
import { coverageOf, gains, isGroupedDebuff } from '../src/raid/coverage.ts'
import { DEBUFF_KINDS, debuffAmount } from '../src/raid/debuffs.ts'
import { auraText, rowDescription } from '../src/raid/rowText.ts'

const data = JSON.parse(readFileSync('public/data/raid.json', 'utf8')) as RaidFile

describe('raid.json', () => {
  it('has a description for every row', () => {
    const { rows } = coverageOf(data, { id: 'ptest', name: 'Test', members: [] })
    expect(rows.length).toBeGreaterThan(100)
    expect(rows.filter((rc) => !rowDescription(rc)).map((rc) => rc.row.title)).toEqual([])
  })

  it('has a text for every aura', () => {
    expect(data.auras.filter((a) => !auraText(a)).map((a) => a.name)).toEqual([])
  })

  it('has debuffs of every kind, and few of none', () => {
    const count = (k: (typeof DEBUFF_KINDS)[number]) => data.auras.filter((a) => debuffAmount(k, a) !== undefined).length
    expect(DEBUFF_KINDS.filter((k) => count(k) === 0).map((k) => k.id)).toEqual([])
    const { rows } = coverageOf(data, { id: 'ptest', name: 'Test', members: [] })
    // A new one here wants a kind, or a look at whether it's a debuff at all.
    expect(rows.filter((r) => r.row.scope === 'enemy' && !isGroupedDebuff(r.row)).map((r) => r.row.title).sort()).toEqual(['Mana Jinx', "Shadra's Gift", 'Spirit Glaive'])
  })

  it('counts what a member adds to the debuffs by kind', () => {
    const empty = coverageOf(data, { id: 'ptest', name: 'Test', members: [] })
    for (const c of data.classes) {
      const one = coverageOf(data, { id: 'ptest', name: 'Test', members: [{ classId: c.id, specId: c.specs[0]!.id, group: 1 }] })
      const keys = gains(empty, one)
      expect(keys.filter((k) => k.startsWith('debuff:')).length).toBe(one.debuffs.filter((d) => d.sources.length).length)
      expect(keys.some((k) => one.byRow.has(k) && isGroupedDebuff(one.byRow.get(k)!.row))).toBe(false)
    }
  })
})
