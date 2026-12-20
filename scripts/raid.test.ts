import { describe, expect, it } from 'vitest'
import { cutRaid } from './raid.ts'

const effect = { aura: 101, auraName: 'MOD_RESISTANCE_PCT', misc: 1, value: -10, target: 'enemy', hostile: true, category: 'armorReduction' }
const debuff = (id: number, name: string, providers: object[]) => ({
  id, name, kind: 'debuff', target: 'enemy', targets: ['enemy'], stacksFromSeveralCasters: false, providers, effects: [effect],
})
const items = { dataVersion: 'v', characters: { classes: [{ id: 31, name: 'Primalist', specs: [{ id: 59, name: 'Wildwalker' }], talents: [] }] } }
const auras = (list: object[]) => ({
  schemaVersion: 1, dataVersion: 'v', level: 60, groups: {}, clashes: [], talentChoices: [], auras: list,
  tracks: [{ classId: 31, spec: 99, tiers: [] }],
})

describe('cutRaid', () => {
  it("drops the Primalist pet abilities the talent script only scales, and keeps other script credits", () => {
    const out = cutRaid(items, auras([
      debuff(55749, 'Acid Spit', [{ classId: 31, via: 'script' }]),
      debuff(55750, 'Kept', [{ classId: 31, via: 'script' }]),
    ]))
    expect(out.auras.map((a) => a.name)).toEqual(['Kept'])
  })

  it('keeps an aura with other providers when its script credit goes', () => {
    const out = cutRaid(items, auras([
      debuff(56626, 'Sting', [{ classId: 31, via: 'script' }, { classId: 31, specs: [59], talent: 1, via: 'talent' }]),
    ]))
    expect(out.auras[0]?.providers).toEqual([{ classId: 31, specs: [59], talent: 1, via: 'talent' }])
  })

  it("gives the Sun Cleric Devotions a one-per-caster group until Masterwork's data has one", () => {
    const buff = (id: number, name: string) => ({
      ...debuff(id, name, [{ classId: 31, via: 'class' }]),
      kind: 'buff', target: 'raid', targets: ['raid'],
      effects: [{ aura: 29, auraName: 'MOD_STAT', misc: -1, value: 10, target: 'raid', category: 'stats' }],
    })
    const out = cutRaid(items, auras([buff(572390, 'Greater Devotion of Dawn'), buff(681160, 'Greater Devotion of Grace')]))
    expect(out.auras.map((a) => a.groups)).toEqual([[-100], [-100]])
    expect(out.groups[-100]).toEqual({ id: -100, rule: 'scripted' })
  })
})
