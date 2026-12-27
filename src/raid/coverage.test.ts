import { describe, expect, it } from 'vitest'
import type { RaidAura, RaidFile, TrackFamily, TrackOption } from '../data/raidFile.ts'
import type { Member, Plan } from '../plan/plan.ts'
import { coverageOf, gains } from './coverage.ts'
import { auraState, formatValue, uptimeText } from './format.ts'
import { kitOf, talentGroups, talentOn } from './kit.ts'
import { buildRows } from './rows.ts'
import { ATTRIBUTES_KEY, attributeRows, auraText, familyOptions, flatPowerNote, inStrip, isStripKey, raidText, rowDescription, rowSourceNames, splitNumbers, stripRows } from './rowText.ts'
import { strengthen } from './strengthen.ts'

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

const option = (talent: number, name: string, family: TrackFamily, familyGroup?: number): TrackOption => ({
  talent,
  name,
  family,
  ...(familyGroup !== undefined && { familyGroup }),
  spells: [],
})

const data: RaidFile = {
  schemaVersion: 2,
  dataVersion: 'test',
  release: 'test',
  level: 60,
  classes: [
    {
      id: 1,
      name: 'One',
      specs: [
        { id: 10, name: 'Support', track: [{ choiceGroup: 5, level: 50, options: [option(101, 'Lust', 'burstHaste', 77), option(102, 'Wrath', 'raidCooldown')] }] },
        { id: 11, name: 'Other' },
      ],
    },
    { id: 2, name: 'Two', specs: [{ id: 20, name: 'Twenty' }] },
  ],
  talents: {
    101: { id: 101, name: 'Lust', classId: 1, spec: 10, choiceGroup: 5, level: 50 },
    102: { id: 102, name: 'Wrath', classId: 1, spec: 10, choiceGroup: 5, level: 50 },
    201: { id: 201, name: 'Sharp Eye', classId: 2 },
    203: { id: 203, name: 'Keen Edge', classId: 2 },
    202: { id: 202, name: 'Granted', classId: 2, automatic: true },
  },
  auras: [
    crit(1, 'Big Crit', 5, [{ classId: 1, via: 'class' }]),
    crit(2, 'Small Crit', 3, [{ classId: 2, talent: 201, via: 'talent' }]),
    aura(3, 'Lust Buff', 30, { providers: [{ classId: 1, specs: [10], talent: 101, via: 'talent' }] }),
    aura(4, 'Party Song', 10, { target: 'party', targets: ['party'], providers: [{ classId: 2, via: 'class' }] }),
    aura(5, 'Granted Aura', 2, { providers: [{ classId: 2, talent: 202, via: 'talent' }] }),
    aura(8, 'Keen Buff', 1, { providers: [{ classId: 2, talent: 203, via: 'talent' }] }),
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
  choices: [[201, 203]],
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

describe('largest-only rows', () => {
  // Healing taken and resistances: the server counts only the largest of each, in a group or not.
  const effect = (auraName: string, aura: number, misc: number, value: number, largestOnly: 'type' | 'school', category: string, sameEffectGroup?: number) => ({
    aura,
    auraName,
    misc,
    value,
    target: 'raid' as const,
    category,
    largestOnly,
    ...(sameEffectGroup !== undefined && { sameEffectGroup }),
  })
  const heal = (value: number, group?: number) => effect('MOD_HEALING_PCT', 118, 127, value, 'type', 'healing', group)
  const resist = (school: number, value: number) => effect('MOD_RESISTANCE_EXCLUSIVE', 143, school, value, 'school', 'resistance')
  const one = [{ classId: 1, via: 'class' }]
  const two = [{ classId: 2, via: 'class' }]
  const largest: RaidFile = {
    ...data,
    auras: [
      aura(11, 'Ring', 6, { providers: one, effects: [heal(6, 901)] }),
      aura(12, 'Grove', 6, { providers: two, effects: [heal(6, 901)] }),
      aura(13, 'Presence', 6, { providers: two, effects: [heal(6)] }),
      aura(14, 'Moonwell', 25, {
        providers: two,
        effects: [heal(25), { aura: 85, auraName: 'MOD_POWER_REGEN_PERCENT', misc: 0, value: 100, target: 'raid', category: 'regen' }],
      }),
      aura(15, 'Fire Ward', 60, { providers: one, effects: [resist(4, 60)] }),
      aura(16, 'Nature Ward', 60, { providers: one, effects: [resist(8, 60)] }),
      aura(17, 'Wild Ward', 62, { providers: two, effects: [resist(8, 62)] }),
    ],
    groups: { 901: { id: 901, rule: 'exclusiveSameEffect', auraTypeNames: ['MOD_HEALING_PCT'] } },
  }

  it('puts every aura of a largest-only kind in one row, in a group or not', () => {
    const { rows, byAura } = buildRows(largest)
    const healing = rows.find((r) => r.title === 'Healing taken')!
    expect(healing.auras.map((a) => a.name)).toEqual(['Ring', 'Grove', 'Presence', 'Moonwell'])
    expect(byAura.get(13)).toBe(healing)
    expect(rows.find((r) => r.title === 'Nature resistance')?.auras.map((a) => a.name)).toEqual(['Nature Ward', 'Wild Ward'])
  })

  it('keeps an aura with more to give in its own row, and counts it in the largest-only row besides', () => {
    const { rows, byAura } = buildRows(largest)
    expect(byAura.get(14)?.title).toBe('Moonwell')
    expect(rows.filter((r) => r.auras.some((a) => a.id === 14)).map((r) => r.title)).toEqual(['Healing taken', 'Moonwell'])
    const c = coverageOf(largest, plan([{ classId: 1, specId: 11, group: 1 }, { classId: 2, specId: 20, group: 2 }]))
    const healing = c.rows.find((r) => r.row.title === 'Healing taken')!
    expect(healing.best).toBe(25)
    expect(healing.sources.map((s) => [s.aura.name, s.state])).toEqual([
      ['Moonwell', 'counts'],
      ['Ring', 'outclassed'],
      ['Grove', 'outclassed'],
      ['Presence', 'outclassed'],
    ])
    expect(c.rows.find((r) => r.row.title === 'Moonwell')?.status).toBe('covered')
  })

  it('sets healing cooldowns beside the lasting buffs, neither counting nor wasting them', () => {
    const timed: RaidFile = {
      ...largest,
      auras: [
        aura(11, 'Ring', 6, { providers: one, effects: [heal(6, 901)], duration: -1 }),
        aura(12, 'Grove', 25, { providers: one, effects: [heal(25)], duration: 16000 }),
        aura(13, 'Presence', 6, { providers: two, effects: [heal(6)], duration: -1 }),
        aura(18, 'Brew', 8, { providers: [{ classId: 3, via: 'class' }], effects: [heal(8)], duration: 2000 }),
        aura(19, 'Dawn', 15, { providers: [{ classId: 4, via: 'class' }], effects: [heal(15)], duration: 15000 }),
      ],
    }
    const healing = (...ids: number[]) =>
      coverageOf(timed, plan(ids.map((classId, i) => ({ classId, group: i + 1 })))).rows.find((r) => r.row.title === 'Healing taken')!
    const states = (r: ReturnType<typeof healing>) => [r.status, r.best, r.sources.map((s) => [s.aura.name, s.state, s.wasted])]
    expect(states(healing(1))).toEqual(['covered', 6, [['Ring', 'counts', false], ['Grove', 'cooldown', false]]])
    // A second lasting buff is still wasted, and an aura renewed every 2 seconds is a lasting one.
    expect(healing(1, 2).status).toBe('redundant')
    expect(healing(3).best).toBe(8)
    // A cooldown alone leaves the lasting buff missing.
    expect(states(healing(4))).toEqual(['missing', 0, [['Dawn', 'cooldown', false]]])
    const p = plan([{ classId: 4, group: 1 }])
    expect(auraState(timed, p, coverageOf(timed, p), 0, timed.auras[4]!).text).toBe('Cooldown')
  })

  it('matches resistances school by school, and leaves them out of the strip', () => {
    const { byAura } = buildRows(largest)
    expect(byAura.get(15)?.title).toBe('Fire Ward')
    const c = coverageOf(largest, plan([{ classId: 1, specId: 11, group: 1 }]))
    expect(isStripKey(c, byAura.get(16)!.key)).toBe(false)
    expect(isStripKey(c, byAura.get(11)!.key)).toBe(true)
  })
})

describe('kits', () => {
  it('splits what a member always has from optional talents and the track', () => {
    const kit = kitOf(data, { classId: 2, specId: 20, group: 1 })
    expect(kit.always.map((a) => a.name)).toEqual(['Party Song', 'Granted Aura', 'Bleed'])
    expect(kit.optional.map((o) => o.talent.name)).toEqual(['Keen Edge', 'Sharp Eye'])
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

  it('takes one talent of an either-or pair: the first, unless it is switched off', () => {
    const member = { classId: 2, specId: 20, group: 1 }
    const kit = kitOf(data, member)
    expect([talentOn(data, member, kit, 201), talentOn(data, member, kit, 203)]).toEqual([true, false])
    const other = { ...member, off: [201] }
    expect([talentOn(data, other, kit, 201), talentOn(data, other, kit, 203)]).toEqual([false, true])
    expect(row(plan([member]), 'Keen Buff').status).toBe('missing')
    expect(row(plan([other]), 'Keen Buff').status).toBe('covered')
  })

  it('marks a second source of the same value as doubling', () => {
    const r = row(plan([{ classId: 1, specId: 11, group: 1 }, { classId: 1, specId: 11, group: 2 }]), 'Critical strike')
    expect(r.sources.map((s) => s.state)).toEqual(['counts', 'doubles'])
  })

  it("doesn't call a member's own second version of a buff wasted", () => {
    const by = [{ classId: 1, via: 'class' }]
    const versions: RaidFile = { ...data, auras: [crit(1, 'Big Crit', 5, by), crit(7, 'Big Crit', 5, by), crit(2, 'Small Crit', 3, [{ classId: 2, via: 'class' }])] }
    const one = { classId: 1, specId: 11, group: 1 }
    const status = (...members: Member[]) => coverageOf(versions, plan(members)).rows.find((r) => r.row.title === 'Critical strike')!.status
    expect(status(one)).toBe('covered')
    expect(status(one, { ...one, group: 2 })).toBe('redundant')
    expect(status(one, { classId: 2, specId: 20, group: 2 })).toBe('redundant')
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
  // A second support spec whose tiers don't line up with the first's.
  const withSecond = (extra: Partial<RaidFile> = {}): RaidFile => ({
    ...data,
    classes: [
      ...data.classes,
      {
        id: 3,
        name: 'Three',
        specs: [
          {
            id: 30,
            name: 'Support Two',
            track: [
              { choiceGroup: 6, level: 40, options: [option(301, 'Track Crit', 'crit', 78), option(302, 'Track Hit', 'hit', 79)] },
              { choiceGroup: 7, level: 50, options: [option(303, 'Lust Two', 'burstHaste', 77), option(304, 'Wrath Two', 'raidCooldown')] },
            ],
          },
        ],
      },
    ],
    auras: [...data.auras, crit(9, 'Track Crit Buff', 5, [{ classId: 3, specs: [30], talent: 301, via: 'talent' }])],
    ...extra,
  })

  // The first support's class brings Big Crit 5 already, so Track Crit adds nothing.
  it('picks for every support together, to bring the most families', () => {
    const cov = coverageOf(withSecond(), plan([{ classId: 1, specId: 10, group: 1 }, { classId: 3, specId: 30, group: 2 }]))
    expect(cov.picks).toEqual([[101], [302, 304]])
    expect(cov.families.filter((f) => f.status !== 'missing').map((f) => f.family)).toEqual(['burstHaste', 'raidCooldown', 'hit'])
  })

  it('passes over an option that adds nothing to what the raid has', () => {
    const cov = coverageOf(withSecond(), plan([{ classId: 3, specId: 30, group: 1 }, { classId: 1, specId: 11, group: 2 }]))
    expect(cov.picks[0]).toEqual([302, 303])
  })

  it('marks a family whose options share a server group as doubled', () => {
    const cov = coverageOf(withSecond(), plan([{ classId: 1, specId: 10, group: 1, track: [101] }, { classId: 3, specId: 30, group: 2, track: [303] }]))
    const lust = cov.families.find((f) => f.family === 'burstHaste')!
    expect(lust.status).toBe('redundant')
    expect(lust.sources.map((s) => s.doubles)).toEqual([false, true])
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

  it('lists the track families a support brings', () => {
    const before = coverageOf(data, plan([]))
    const after = coverageOf(data, plan([{ classId: 1, specId: 10, group: 1 }]))
    expect(gains(before, after)).toContain('family:burstHaste')
  })
})

describe('talent groups', () => {
  it('puts an either-or pair together, and names a partner that adds nothing', () => {
    const kit = kitOf(data, { classId: 2, specId: 20, group: 1 })
    const groups = talentGroups(data, kit.optional).map((g) => ({ talents: g.talents.map((o) => o.talent.id), partner: g.partner?.id }))
    expect(groups).toContainEqual({ talents: [203, 201], partner: undefined })
    const alone = talentGroups(data, kit.optional.filter((o) => o.talent.id === 201))
    expect(alone).toEqual([{ talents: [expect.objectContaining({ talent: expect.objectContaining({ id: 201 }) })], partner: data.talents[203] }])
  })
})

describe('row text', () => {
  it('lists a row of several auras by class order, and a row of one aura by its classes', () => {
    const crit = row(plan([]), 'Critical strike')
    expect(rowSourceNames(data, crit).map((n) => [n.name, n.tip])).toEqual([
      ['Big Crit', 'One'],
      ['Small Crit', 'Two'],
    ])
    expect(rowSourceNames(data, row(plan([]), 'Lust Buff')).map((n) => [n.name, n.tip])).toEqual([['One', 'One: Support']])
  })

  it("describes a row by the counting aura's text, cut where it stops being about the raid", () => {
    const withText = (a: RaidAura, text: string) => ({ ...a, text })
    const big = withText(data.auras[0]!, 'Raises crit by 5%. Does not stack with similar effects.')
    const small = withText(data.auras[1]!, 'Raises crit by 3% within 40 yards.')
    const rc = { ...row(plan([]), 'Critical strike'), sources: [] }
    expect(rowDescription({ ...rc, row: { ...rc.row, auras: [small, big] } })).toBe('Raises crit by 5%.')
    expect(rowDescription({ ...rc, best: 3, row: { ...rc.row, auras: [small, big] }, sources: [{ member: 0, aura: small, value: 3, state: 'counts', wasted: false }] })).toBe(
      'Raises crit by 3% within 40 yards.',
    )
    // A text that's only the name says nothing, and one about something else leaves the crit out.
    expect(raidText(withText(data.auras[0]!, 'Big Crit'), rc.row)).toBe('Critical strike chance increased by 5%.')
    expect(raidText(withText(data.auras[0]!, 'Deals Nature Damage.'), rc.row)).toBe('Critical strike chance increased by 5%. Deals Nature Damage.')
    expect(splitNumbers('by 3% within 40 yards').filter((p) => p.number).map((p) => p.text)).toEqual(['3%', '40'])
  })
})

describe('coverage strip', () => {
  it('tiles the raid stats and families, and finds every option of a family', () => {
    const coverage = coverageOf(data, plan([]))
    const stats = stripRows(coverage)
    expect(stats.map((r) => r.row.title)).toEqual(['Critical strike'])
    expect(isStripKey(coverage, stats[0]!.row.key)).toBe(true)
    expect(isStripKey(coverage, 'family:crit')).toBe(true)
    expect(isStripKey(coverage, row(plan([]), 'Party Song').row.key)).toBe(false)
    expect(familyOptions(data, 'burstHaste').map((o) => [o.option.name, o.tip])).toEqual([['Lust', 'One: Support']])
  })
})

describe('base stats', () => {
  // Primary stat buffs: one row per stat, which stack with each other, in one strip tile.
  const stat = (misc: number, value: number, group?: number) => ({
    aura: 29,
    auraName: 'MOD_STAT',
    misc,
    value,
    target: 'raid' as const,
    category: 'stats',
    ...(group !== undefined && { sameEffectGroup: group }),
  })
  const allStats = { aura: 137, auraName: 'MOD_TOTAL_STAT_PERCENTAGE', misc: -1, value: 10, target: 'raid' as const, category: 'stats' }
  const one = [{ classId: 1, via: 'class' }]
  const two = [{ classId: 2, via: 'class' }]
  const stats: RaidFile = {
    ...data,
    auras: [
      aura(21, 'Might', 77, { providers: one, effects: [stat(0, 77)] }),
      aura(22, 'Honor', 77, { providers: two, effects: [stat(0, 77)] }),
      aura(23, 'Wisdom', 31, { providers: one, effects: [stat(3, 31, 902)] }),
      aura(24, 'Seal', 31, { providers: two, effects: [stat(3, 31, 902)] }),
      aura(25, 'Kings', 10, { providers: two, effects: [allStats] }),
      aura(26, 'Emperors', 10, { providers: two, effects: [allStats] }),
    ],
    clashes: [
      { auras: [21, 22], group: 903, rule: 'exclusiveStrongest' },
      { auras: [25, 26], group: 903, rule: 'exclusiveStrongest' },
    ],
    groups: { 902: { id: 902, rule: 'exclusiveSameEffect', auraTypeNames: ['MOD_STAT'] }, 903: { id: 903, rule: 'exclusiveStrongest' } },
  }

  it('titles each row by its stat, and puts them in one strip tile, out of the list', () => {
    const coverage = coverageOf(stats, plan([{ classId: 1, group: 1 }]))
    const rows = attributeRows(coverage)
    expect(rows.map((r) => r.row.title)).toEqual(['Strength', 'Intellect', 'All stats'])
    expect(rows.map((r) => r.status)).toEqual(['covered', 'covered', 'missing'])
    expect(stripRows(coverage).map((r) => r.row.title)).not.toContain('Intellect')
    expect(rows.every((r) => inStrip(r.row))).toBe(true)
    expect(isStripKey(coverage, ATTRIBUTES_KEY)).toBe(true)
  })
})

describe('haste', () => {
  // The server takes the largest physical haste and the largest spell haste apart.
  const physical = (value: number, group?: number) => ({ aura: 192, auraName: 'MOD_MELEE_RANGED_HASTE', misc: 0, value, target: 'raid' as const, category: 'haste', ...(group && { sameEffectGroup: group }) })
  const spell = (value: number, group?: number) => ({ ...physical(value, group), aura: 216, auraName: 'HASTE_SPELLS' })
  const own = { aura: 79, auraName: 'MOD_DAMAGE_PERCENT_DONE', misc: 126, value: 10, target: 'self' as const, category: 'damageDone' }
  const by = (classId: number) => ({ providers: [{ classId, via: 'class' }] })
  const hasted: RaidFile = {
    ...data,
    classes: [1, 2, 3, 4].map((id) => ({ id, name: `Class ${id}`, specs: [{ id: id * 10, name: 'Spec' }] })),
    talents: {},
    choices: [],
    auras: [
      aura(51, 'Swift Blades', 10, { ...by(1), effects: [physical(10, 904)] }),
      aura(52, 'Quick Minds', 3, { ...by(2), effects: [spell(3, 904)] }),
      aura(53, 'Surge', 5, { ...by(3), effects: [spell(5, 904), physical(5, 904)] }),
      // Outside the raid group, tied by a clash, with a bigger effect on its caster only.
      aura(54, 'Breeze', 5, { ...by(4), effects: [physical(5), spell(5), own] }),
    ],
    groups: { 904: { id: 904, rule: 'exclusiveSameEffect', auraTypeNames: ['MOD_MELEE_RANGED_HASTE', 'HASTE_SPELLS'] } },
    clashes: [{ auras: [53, 54], group: 905, rule: 'exclusive' }],
  }
  const withClasses = (...ids: number[]) => coverageOf(hasted, plan(ids.map((classId, i) => ({ classId, group: i + 1 }))))
  const summary = (c: ReturnType<typeof coverageOf>) => stripRows(c).map((r) => [r.row.title, r.status, r.best])

  it('keeps physical and spell haste apart, with buffs that give both in each', () => {
    const rows = stripRows(withClasses())
    expect(rows.map((r) => [r.row.title, r.row.auras.map((a) => a.id)])).toEqual([
      ['Physical haste', [51, 53, 54]],
      ['Spell haste', [52, 53, 54]],
    ])
    expect(new Set(rows.map((r) => r.row.key)).size).toBe(2)
  })

  it("doesn't let one kind cover or outclass the other", () => {
    expect(summary(withClasses(1))).toEqual([['Physical haste', 'covered', 10], ['Spell haste', 'missing', 0]])
    expect(summary(withClasses(1, 2))).toEqual([['Physical haste', 'covered', 10], ['Spell haste', 'covered', 3]])
  })

  it('calls a buff wasted only when neither kind counts it', () => {
    expect(summary(withClasses(1, 3))).toEqual([['Physical haste', 'covered', 10], ['Spell haste', 'covered', 5]])
    expect(summary(withClasses(1, 2, 3))).toEqual([['Physical haste', 'covered', 10], ['Spell haste', 'redundant', 5]])
    expect(summary(withClasses(3, 3)).map((r) => r[1])).toEqual(['redundant', 'redundant'])
  })

  it("reads the haste, not the caster's own bonus", () => {
    expect(summary(withClasses(4))).toEqual([['Physical haste', 'covered', 5], ['Spell haste', 'covered', 5]])
  })

  it("shows a member's buff by the kind that counts", () => {
    const p = plan([{ classId: 1, group: 1 }, { classId: 3, group: 2 }])
    const state = auraState(hasted, p, coverageOf(hasted, p), 1, hasted.auras[2]!)
    expect([state.state, state.row?.title]).toEqual(['counts', 'Spell haste'])
  })
})

describe('buffs a member keeps one of', () => {
  // Class 3 has three edicts in a same-caster group; class 4 brings armor of its own.
  // Armor auras share a same-effect group, so they're one row.
  const armorRow = (category: string) => (category === 'armor' ? { sameEffectGroup: 960 } : {})
  const edict = (id: number, name: string, category: string) =>
    aura(id, name, 10, {
      providers: [{ classId: 3, via: 'class' }],
      groups: [950],
      effects: [{ aura: 1, auraName: 'MOD_STAT', misc: 0, value: 10, target: 'raid', category, ...armorRow(category) }],
    })
  const one: RaidFile = {
    ...data,
    classes: [
      { id: 3, name: 'Three', specs: [{ id: 30, name: 'Thirty' }] },
      { id: 4, name: 'Four', specs: [{ id: 40, name: 'Forty' }] },
    ],
    talents: {},
    auras: [
      edict(31, 'Armor Edict', 'armor'),
      edict(32, 'Stats Edict', 'stats'),
      edict(33, 'Power Edict', 'spellPower'),
      aura(41, 'Plating', 10, { providers: [{ classId: 4, via: 'class' }], effects: [{ aura: 1, auraName: 'MOD_STAT', misc: 0, value: 10, target: 'raid', category: 'armor', sameEffectGroup: 960 }] }),
    ],
    groups: { 950: { id: 950, rule: 'exclusiveFromSameCaster' } },
    clashes: [],
    choices: [],
  }
  const rowOf = (c: ReturnType<typeof coverageOf>, name: string) => c.rows.find((r) => r.row.auras.some((a) => a.name === name))!
  const planOf = (...members: Member[]): Plan => ({ id: 'ptest', name: 'Test', members })

  it('keeps one of the set, the first when the raid lacks them all', () => {
    const c = coverageOf(one, planOf({ classId: 3, specId: 30, group: 1 }))
    expect(c.buffSets[0]!.map((s) => s.map((a) => a.id))).toEqual([[31, 32, 33]])
    expect(c.buffPicks[0]).toEqual([31])
    expect(c.autoBuffs[0]!.has(31)).toBe(true)
    expect(rowOf(c, 'Armor Edict').status).toBe('covered')
    expect(rowOf(c, 'Stats Edict').status).toBe('missing')
    expect(rowOf(c, 'Power Edict').status).toBe('missing')
  })

  it('picks what the raid lacks: a second member, or a member beside another source, takes the next', () => {
    const two = coverageOf(one, planOf({ classId: 3, specId: 30, group: 1 }, { classId: 3, specId: 30, group: 2 }))
    expect(two.buffPicks).toEqual([[31], [32]])
    const plated = coverageOf(one, planOf({ classId: 4, specId: 40, group: 1 }, { classId: 3, specId: 30, group: 1 }))
    expect(plated.buffPicks[1]).toEqual([32])
  })

  it('keeps a pick made by hand', () => {
    const c = coverageOf(one, planOf({ classId: 3, specId: 30, group: 1, buffs: [33] }))
    expect(c.buffPicks[0]).toEqual([33])
    expect(c.autoBuffs[0]!.size).toBe(0)
    expect(rowOf(c, 'Power Edict').status).toBe('covered')
    expect(rowOf(c, 'Armor Edict').status).toBe('missing')
  })

  const swapsOf = (c: ReturnType<typeof coverageOf>, name: string) => rowOf(c, name).swaps?.map((s) => [s.member, s.aura.name, s.instead.name])

  it('says who could bring a missing row by switching', () => {
    const c = coverageOf(one, planOf({ classId: 3, specId: 30, group: 1 }))
    expect(swapsOf(c, 'Stats Edict')).toEqual([[0, 'Stats Edict', 'Armor Edict']])
    expect(swapsOf(c, 'Armor Edict')).toBeUndefined()
    expect(swapsOf(coverageOf(one, planOf({ classId: 4, specId: 40, group: 1 })), 'Stats Edict')).toBeUndefined()
  })

  it('names first the member whose buff now is wasted', () => {
    const c = coverageOf(one, planOf({ classId: 3, specId: 30, group: 1, buffs: [31] }, { classId: 3, specId: 30, group: 2, buffs: [31] }))
    expect(swapsOf(c, 'Stats Edict')).toEqual([
      [1, 'Stats Edict', 'Armor Edict'],
      [0, 'Stats Edict', 'Armor Edict'],
    ])
  })
})

describe('formatValue', () => {
  it('goes by the effect a row counts, not another of the same buff', () => {
    const resist = (id: number, extra: RaidAura['effects'] = []) =>
      aura(id, `Resist ${id}`, 0, {
        providers: [{ classId: 1, via: 'class' }],
        effects: [...extra, { aura: 143, auraName: 'MOD_RESISTANCE_EXCLUSIVE', misc: 64, value: 60, target: 'raid', category: 'resistance', largestOnly: 'school' }],
      })
    const cheaper: RaidAura['effects'][number] = { aura: 72, auraName: 'MOD_POWER_COST_SCHOOL_PCT', misc: 127, value: -5, target: 'raid', category: 'costReduction' }
    const row = buildRows({ ...data, auras: [resist(60, [cheaper]), resist(61)] }).rows.find((r) => r.title === 'Arcane resistance')!
    expect(formatValue(row, 60)).toBe('60')
  })
})

describe('talents that strengthen', () => {
  const talents: RaidFile['talents'] = {
    ...data.talents,
    301: { id: 301, name: 'Devotee', classId: 2 },
    302: { id: 302, name: 'Rival', classId: 2 },
    303: { id: 303, name: 'Twenty Only', classId: 2, spec: 20 },
    304: { id: 304, name: 'Granted Too', classId: 2, automatic: true },
    305: { id: 305, name: 'Other Class', classId: 1 },
  }
  const only = (boosts: RaidAura['boosts'], extra: Partial<RaidAura> = {}): RaidFile => ({
    ...data,
    talents,
    choices: [],
    auras: [{ ...crit(50, 'Zeal', 10, [{ classId: 2, via: 'class' }]), text: 'Raises crit by 10% for 30 min.', boosts, ...extra }],
  })
  const best = (file: RaidFile, member: Partial<Member> = {}) =>
    coverageOf(file, { id: 'p', name: 'P', members: [{ classId: 2, specId: 20, group: 1, ...member }] }).rows.find((r) => r.sources.length)!.best

  it('count from the start, in whole numbers, until switched off', () => {
    const file = only([{ talent: 301, pct: 25, effects: [0] }])
    expect(best(file)).toBe(12)
    expect(best(file, { off: [301] })).toBe(10)
    // Offered before a spec is chosen, as it's in the class tree.
    expect(best(file, { specId: undefined })).toBe(12)
    const kit = kitOf(file, { classId: 2, specId: 20, group: 1 })
    expect(kit.optional.map((o) => [o.talent.name, o.auras.length, o.strengthens.map((s) => s.aura.name)])).toEqual([['Devotee', 0, ['Zeal']]])
  })

  it("count only for the talent's own spec and class, and always when it's granted", () => {
    const ofSpec = only([{ talent: 303, pct: 20, effects: [0] }])
    expect([best(ofSpec), best(ofSpec, { specId: undefined })]).toEqual([12, 10])
    expect(best(only([{ talent: 305, pct: 20, effects: [0] }]))).toBe(10)
    const granted = only([{ talent: 304, pct: 100, effects: [0] }])
    expect(best(granted)).toBe(20)
    expect(kitOf(granted, { classId: 2, specId: 20, group: 1 }).optional).toEqual([])
  })

  it('count one of an either-or pair', () => {
    const file = { ...only([{ talent: 301, pct: 20, effects: [0] }, { talent: 302, pct: 50, effects: [0] }]), choices: [[301, 302]] as [number, number][] }
    expect(best(file)).toBe(12)
    expect(best(file, { off: [301] })).toBe(15)
  })

  it('raise the largest over another class', () => {
    const file = only([{ talent: 301, pct: 20, effects: [0] }])
    file.auras.push(crit(51, 'Rally', 11, [{ classId: 1, via: 'class' }]))
    const members: Member[] = [{ classId: 1, specId: 11, group: 1 }, { classId: 2, specId: 20, group: 1 }]
    const counting = (ms: Member[]) => coverageOf(file, { id: 'p', name: 'P', members: ms }).rows[0]!.sources.find((s) => s.state === 'counts')!.aura.name
    expect(counting(members)).toBe('Zeal')
    expect(counting([members[0]!, { ...members[1]!, off: [301] }])).toBe('Rally')
  })

  it('say the raised amount in the text, and where it comes from', () => {
    const boosts = [{ talent: 301, pct: 20, effects: [0] }]
    const file = only(boosts)
    expect(auraText(file, file.auras[0]!)).toBe('Raises crit by 10% for 30 min.\n20% stronger with Devotee.')
    expect(auraText(file, strengthen(file, file.auras[0]!, boosts))).toBe('Raises crit by 12% for 30 min.\nIncludes 20% from Devotee.')
    // A text that gives the amount twice can't be changed: its effects say it.
    const twice = only(boosts, { text: '10% crit, and 10% more.' })
    expect(auraText(twice, strengthen(twice, twice.auras[0]!, boosts))).toBe('Critical strike chance increased by 12%.\nIncludes 20% from Devotee.')
    const flat = [{ talent: 301, flat: 5, effects: [0] }]
    expect(auraText(file, strengthen(file, file.auras[0]!, flat))).toBe('Raises crit by 15% for 30 min.\nIncludes 5 from Devotee.')
  })
})

describe('attack power', () => {
  const power = (id: number, name: string, auraName: string, value: number, category: string, sameEffectGroup?: number) =>
    aura(id, name, value, {
      providers: [{ classId: id === 70 ? 1 : 2, via: 'class' }],
      effects: [{ aura: 1, auraName, misc: 0, value, target: 'raid', category, ...(sameEffectGroup !== undefined && { sameEffectGroup }) }],
    })
  const file: RaidFile = {
    ...data,
    auras: [
      power(70, 'Percent', 'MOD_ATTACK_POWER_PCT', 10, 'attackPower', 901),
      power(71, 'Dawn', 'MOD_ATTACK_POWER', 232, 'attackPower', 902),
      power(72, 'Wuju', 'MOD_ATTACK_POWER', 200, 'attackPower', 902),
    ],
    groups: {
      901: { id: 901, rule: 'exclusiveSameEffect', auraTypeNames: ['MOD_ATTACK_POWER_PCT'] },
      902: { id: 902, rule: 'exclusiveSameEffect', auraTypeNames: ['MOD_ATTACK_POWER'] },
    },
  }
  const noteFor = (members: Member[]) => {
    const c = coverageOf(file, plan(members))
    return { titles: c.rows.map((r) => r.row.title), notes: c.rows.map((r) => flatPowerNote(c, r)) }
  }

  it('from percentages and flat have their own names, and the first says what the raid has of the second', () => {
    const { titles, notes } = noteFor([{ classId: 2, specId: 20, group: 1 }])
    expect(new Set(titles)).toEqual(new Set(['Attack power %', 'Flat attack power']))
    expect(notes[titles.indexOf('Attack power %')]).toContain('232 from Dawn')
    expect(notes[titles.indexOf('Flat attack power')]).toBeUndefined()
  })

  it('says nothing when the raid has no flat attack power', () => {
    expect(noteFor([{ classId: 1, specId: 11, group: 1 }]).notes.every((n) => n === undefined)).toBe(true)
  })
})

it('says how often a buff that can\'t be kept up can be cast', () => {
  expect(uptimeText(aura(80, 'Scroll', -30, { duration: 10000, cooldown: 300000 }))).toBe('10 sec every 5 min')
  expect(uptimeText(aura(81, 'Song', 5, { duration: 15000 }))).toBeUndefined()
})
