/** Checks of the real data file, public/data/raid.json, that a data update could break. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { RaidFile } from '../src/data/raidFile.ts'
import { coverageOf, gains, isGroupedDebuff } from '../src/raid/coverage.ts'
import { DEBUFF_KINDS, debuffAmount, strongestOnly } from '../src/raid/debuffs.ts'
import { auraText, rowDescription } from '../src/raid/rowText.ts'
import { strengthen } from '../src/raid/strengthen.ts'

const data = JSON.parse(readFileSync('public/data/raid.json', 'utf8')) as RaidFile

describe('raid.json', () => {
  it('has a description for every row', () => {
    const { rows } = coverageOf(data, { id: 'ptest', name: 'Test', members: [] })
    expect(rows.length).toBeGreaterThan(100)
    expect(rows.filter((rc) => !rowDescription(rc)).map((rc) => rc.row.title)).toEqual([])
  })

  it('has a text for every aura', () => {
    expect(data.auras.filter((a) => !auraText(data, a)).map((a) => a.name)).toEqual([])
  })

  it('has one text for every support track option, about that option', () => {
    const options = data.classes.flatMap((c) => c.specs.flatMap((s) => (s.track ?? []).flatMap((t) => t.options)))
    expect(options.length).toBeGreaterThan(40)
    expect(options.filter((o) => o.spells.length !== 1).map((o) => o.name)).toEqual([])
    expect(options.filter((o) => /jinx| \?[.,]/i.test(o.spells[0]!.text)).map((o) => o.name)).toEqual([])
    // Only Witch Doctors have Jinxes.
    expect(data.auras.filter((a) => /jinx/i.test(a.text ?? '')).map((a) => a.name).sort()).toEqual(['Mana Jinx', 'Shrinking Jinx'])
    expect(data.auras.find((a) => a.name === 'Banner of Conquest')!.text).toMatch(/by 5%\.$/)
  })

  it('has debuffs of every kind, and few of none', () => {
    const count = (k: (typeof DEBUFF_KINDS)[number]) => data.auras.filter((a) => debuffAmount(k, a) !== undefined).length
    expect(DEBUFF_KINDS.filter((k) => count(k) === 0).map((k) => k.id)).toEqual([])
    const { rows } = coverageOf(data, { id: 'ptest', name: 'Test', members: [] })
    // A new one here wants a kind, or a look at whether it's a debuff at all.
    expect(rows.filter((r) => r.row.scope === 'enemy' && !isGroupedDebuff(r.row)).map((r) => r.row.title).sort()).toEqual(['Mana Jinx', "Shadra's Gift", 'Spirit Glaive'])
  })

  it('has the kinds of debuff of which only the strongest counts', () => {
    // The help dialog names these three. A change here wants a look at its text.
    const rules = DEBUFF_KINDS.flatMap((k) => (strongestOnly(k, data.auras) ? [[k.id, strongestOnly(k, data.auras)]] : []))
    expect(rules).toEqual([
      ['armor', { except: ['Melt', 'Might'], onTop: true }],
      ['magicTaken', { except: ['Doused', 'Flurry', 'Psychic Suppression', 'Touch of the Spirits', 'Untimely Disposition'], onTop: true }],
      ['healing', { except: ['Dismemberment', 'Drown', 'Harrowing Melody', "Mak'gora"], onTop: false }],
    ])
  })

  it("credits a talent's debuff to its spec, not the whole class", () => {
    const names = ['Divine Fury', 'Vulnerable', "Justicar's Wrath"]
    const found = data.auras.filter((a) => names.includes(a.name) && a.kind === 'debuff')
    expect(found.map((a) => a.name).sort()).toEqual([...names].sort())
    for (const a of found) expect(a.providers.every((p) => p.talent !== undefined)).toBe(true)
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

  it('has the talents that strengthen a buff, and a text with the strengthened amount', () => {
    for (const a of data.auras) for (const b of a.boosts ?? []) expect(a.effects[b.effects[0]!]!.value).not.toBe(0)
    const strong = (name: string) => {
      const a = data.auras.find((x) => x.name === name)!
      return auraText(data, strengthen(data, a, a.boosts ?? []))
    }
    expect(strong('Greater Devotion of Emperors')).toMatch(/total stats by 12%.*\nIncludes 20% from Devotee\.$/s)
    expect(strong("Greater Seal of Al'ar")).toContain('restoring 39 mana')
    // Potions a talent doubles for a few seconds aren't stronger for good.
    expect(Object.values(data.talents).map((t) => t.name)).not.toContain('Master Mixologist')
  })
})
