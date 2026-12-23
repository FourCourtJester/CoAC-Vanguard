/** Checks of the real data file, public/data/raid.json, that a data update could break. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { RaidFile } from '../src/data/raidFile.ts'
import { coverageOf } from '../src/raid/coverage.ts'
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
})
