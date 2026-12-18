import { describe, expect, it } from 'vitest'
import type { RaidAura, RaidFile } from '../data/raidFile.ts'
import type { Member, Plan } from '../plan/plan.ts'
import { coverageOf, gains, trackFamilies } from './coverage.ts'
import { kitOf } from './kit.ts'
import { buildRows } from './rows.ts'

// Two classes: Warrior-like class 1 (spec 10 support, spec 11 not) and class 2 (spec 20).
const aura = (id: number, name: string, value: number, extra: Partial<RaidAura> = {}): RaidAura => ({
  id,
  name,
  kind: 'buff',
  target: 'raid',
  targets: ['raid'],
  stacksFromSeveralCasters: false,
  providers: [],
  effects: [{ aura: 1, auraName: 'MOD_CRIT_PCT', misc: 0, value, target: 'raid', category: 'crit' }],
  ...extra,
})
const crit = (id: number, name: string, value: number, providers: RaidAura['providers']) =>
  aura(id, name, value, {
    providers,
    effects: [{ aura: 1, auraName: 'MOD_CRIT_PCT', misc: 0, value, target: 'raid', category: 'crit', sameEffectGroup: 900 }],
  })

const data: RaidFile = {
  schemaVersion: 1,
  dataVersion: 'test',
  release: 'test',
  level: 60,
  classes: [
    {
      id: 1,
      name: 'One',
      specs: [
        { id: 10, name: 'Support', track: [{ choiceGroup: 5, level: 50, options: [101, 102] }] },
        { id: 11, name: 'Other' },
      ],
    },
    { id: 2, name: 'Two', specs: [{ id: 20, name: 'Twenty' }] },
  ],
  talents: {
    101: { id: 101, name: 'Lust', classId: 1, spec: 10, choiceGroup: 5, level: 50 },
    102: { id: 102, name: 'Wrath', classId: 1, spec: 10, choiceGroup: 5, level: 50 },
    201: { id: 201, name: 'Sharp Eye', classId: 2 },
    202: { id: 202, name: 'Granted', classId: 2, automatic: true },
  },
  auras: [
    crit(1, 'Big Crit', 5, [{ classId: 1, via: 'class' }]),
    crit(2, 'Small Crit', 3, [{ classId: 2, talent: 201, via: 'talent' }]),
    aura(3, 'Lust Buff', 30, { providers: [{ classId: 1, specs: [10], talent: 101, via: 'talent' }] }),
    aura(4, 'Party Song', 10, { target: 'party', targets: ['party'], providers: [{ classId: 2, via: 'class' }] }),
    aura(5, 'Granted Aura', 2, { providers: [{ classId: 2, talent: 202, via: 'talent' }] }),
    aura(6, 'Bleed', 4, {
      kind: 'debuff',
      target: 'enemy',
      targets: ['enemy'],
      stacksFromSeveralCasters: true,
      providers: [{ classId: 2, via: 'class' }],
      effects: [{ aura: 2, auraName: 'MOD_DAMAGE_PERCENT_TAKEN', misc: 0, value: 4, target: 'enemy', hostile: true, category: 'damageTaken' }],
    }),
  ],
  groups: { 900: { id: 900, rule: 'exclusiveSameEffect', auraTypeNames: ['MOD_CRIT_PCT'] } },
  clashes: [],
}

const plan = (members: Member[]): Plan => ({ id: 'ptest1', name: 'T', members })
const row = (p: Plan, title: string) => coverageOf(data, p).rows.find((r) => r.row.title === title)!

describe('rows', () => {
  it('puts auras of one same-effect group in one row, titled by its stat', () => {
    const { rows } = buildRows(data)
    const critRow = rows.find((r) => r.title === 'Critical strike')
    expect(critRow?.auras.map((a) => a.id)).toEqual([1, 2])
    expect(rows.find((r) => r.title === 'Bleed')?.scope).toBe('enemy')
    expect(rows.find((r) => r.title === 'Party Song')?.scope).toBe('party')
  })
})

describe('kits', () => {
  it('splits what a member always has from optional talents and the track', () => {
    const kit = kitOf(data, { classId: 2, specId: 20, group: 1 })
    expect(kit.always.map((a) => a.name)).toEqual(['Party Song', 'Granted Aura', 'Bleed'])
    expect(kit.optional.map((o) => o.talent.name)).toEqual(['Sharp Eye'])
    expect(kitOf(data, { classId: 1, specId: 10, group: 1 }).track).toHaveLength(1)
    expect(kitOf(data, { classId: 1, specId: 11, group: 1 }).track).toHaveLength(0)
  })
})

describe('coverage', () => {
  it('counts the largest of a row and marks the smaller outclassed', () => {
    const r = row(plan([{ classId: 1, specId: 11, group: 1 }, { classId: 2, specId: 20, group: 2 }]), 'Critical strike')
    expect(r.status).toBe('redundant')
    expect(r.best).toBe(5)
    expect(r.sources.map((s) => [s.aura.name, s.state])).toEqual([
      ['Big Crit', 'counts'],
      ['Small Crit', 'outclassed'],
    ])
  })

  it('counts an optional talent until it is switched off', () => {
    expect(row(plan([{ classId: 2, specId: 20, group: 1 }]), 'Critical strike').status).toBe('covered')
    expect(row(plan([{ classId: 2, specId: 20, group: 1, off: [201] }]), 'Critical strike').status).toBe('missing')
  })

  it('marks a second source of the same value as doubling', () => {
    const r = row(plan([{ classId: 1, specId: 11, group: 1 }, { classId: 1, specId: 11, group: 2 }]), 'Critical strike')
    expect(r.sources.map((s) => s.state)).toEqual(['counts', 'doubles'])
  })

  it('lets every copy count for an aura several casters keep up', () => {
    const r = row(plan([{ classId: 2, specId: 20, group: 1 }, { classId: 2, specId: 20, group: 2 }]), 'Bleed')
    expect(r.status).toBe('covered')
  })

  it('counts party rows group by group', () => {
    const r = row(plan([{ classId: 2, specId: 20, group: 1 }, { classId: 2, specId: 20, group: 3 }]), 'Party Song')
    expect(r.status).toBe('covered')
    expect(r.groups).toEqual([1, 3])
    const same = row(plan([{ classId: 2, specId: 20, group: 1 }, { classId: 2, specId: 20, group: 1 }]), 'Party Song')
    expect(same.status).toBe('redundant')
  })
})

describe('support track', () => {
  it('gives an option with no aura the family "other" of its partner', () => {
    const families = trackFamilies({
      ...data,
      classes: [
        ...data.classes,
        { id: 3, name: 'Three', specs: [{ id: 30, name: 'Support Two', track: [{ choiceGroup: 6, level: 50, options: [301, 302] }] }] },
      ],
      talents: {
        ...data.talents,
        301: { id: 301, name: 'Lust Two', classId: 3, spec: 30, choiceGroup: 6, level: 50 },
        302: { id: 302, name: 'Wrath Two', classId: 3, spec: 30, choiceGroup: 6, level: 50 },
      },
      auras: [
        ...data.auras,
        aura(7, 'Lust Two Buff', 30, { providers: [{ classId: 3, specs: [30], talent: 301, via: 'talent' }] }),
      ],
      clashes: [{ auras: [3, 7], rule: 'exclusiveStrongest' }],
    })
    expect(families.get(101)).toBe(families.get(301))
    expect(families.get(102)).toBe(`other:${families.get(101)}`)
    expect(families.get(302)).toBe(families.get(102))
  })

  it('gives two supports different options, and keeps a pick made by hand', () => {
    const two = coverageOf(data, plan([{ classId: 1, specId: 10, group: 1 }, { classId: 1, specId: 10, group: 2 }]))
    expect(two.picks).toEqual([[101], [102]])
    expect(two.autoPicks.every((s) => s.size === 1)).toBe(true)
    const byHand = coverageOf(data, plan([{ classId: 1, specId: 10, group: 1 }, { classId: 1, specId: 10, group: 2, track: [101] }]))
    expect(byHand.picks).toEqual([[102], [101]])
    expect(byHand.autoPicks[1]?.size).toBe(0)
  })
})

describe('gains', () => {
  it('lists the rows a new member fills or raises', () => {
    const before = coverageOf(data, plan([{ classId: 2, specId: 20, group: 1 }]))
    const after = coverageOf(data, plan([{ classId: 2, specId: 20, group: 1 }, { classId: 1, specId: 11, group: 2 }]))
    const keys = gains(before, after).map((k) => after.byRow.get(k)!.row.title)
    expect(keys).toContain('Critical strike')
    expect(keys).not.toContain('Bleed')
  })
})
