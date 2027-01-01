import { describe, expect, it } from 'vitest'
import type { RaidAura, RaidEffect, RaidFile } from '../data/raidFile.ts'
import { DEBUFF_KINDS, debuffAmount, debuffCoverage, debuffKindsOf, debuffOptions, debuffText, debuffValue, sharesStrongest, strongestNote, strongestOnly } from './debuffs.ts'
import { strengthen } from './strengthen.ts'

const effect = (auraName: string, misc: number, value: number, extra: Partial<RaidEffect> = {}): RaidEffect => ({
  aura: 1,
  auraName,
  misc,
  value,
  target: 'enemy',
  hostile: true,
  category: 'test',
  ...extra,
})
const debuff = (id: number, name: string, effects: RaidEffect[], extra: Partial<RaidAura> = {}): RaidAura => ({
  id,
  name,
  kind: 'debuff',
  target: 'enemy',
  targets: ['enemy'],
  stacksFromSeveralCasters: false,
  providers: [{ classId: 1, via: 'class' }],
  effects,
  ...extra,
})
const data = { talents: { 9: { id: 9, name: 'Harbinger', classId: 1 } } } as unknown as RaidFile
const kind = (id: string) => DEBUFF_KINDS.find((k) => k.id === id)!
const ids = (a: RaidAura) => debuffKindsOf(a).map((k) => k.id)

const might = debuff(1, 'Might', [effect('MOD_RESISTANCE_PCT', 1, -15)], { duration: 10_000 })
const sunder = debuff(2, 'Break', [effect('MOD_RESISTANCE_PCT', 1, -4)], { duration: 30_000, maxStacks: 5, text: 'Break', providers: [{ classId: 2, via: 'class' }] })

describe('debuff kinds', () => {
  it('counts a debuff in every kind it has an effect of', () => {
    expect(ids(debuff(3, 'Blood', [effect('MOD_RESISTANCE', 126, -75), effect('MOD_DAMAGE_PERCENT_TAKEN', 126, 2)]))).toEqual(['magicTaken', 'resistances'])
    expect(ids(debuff(4, 'All', [effect('MOD_DAMAGE_PERCENT_TAKEN', 127, 20)]))).toEqual(['magicTaken', 'physicalTaken'])
    expect(ids(debuff(5, 'Nature', [effect('MOD_DAMAGE_PERCENT_TAKEN', 8, 5)]))).toEqual([])
  })

  it('counts crit from every attack for spells too, but not the other way around', () => {
    const crit = 'MOD_ATTACKER_SPELL_AND_WEAPON_CRIT_CHANCE'
    expect(ids(debuff(6, 'Every', [effect(crit, 127, 3)]))).toEqual(['critTaken', 'spellCritTaken'])
    expect(ids(debuff(7, 'Spells', [effect(crit, 126, 3)]))).toEqual(['spellCritTaken'])
  })

  it('leaves out what helps the boss, and effects on allies', () => {
    expect(ids(debuff(8, 'Helps', [effect('MOD_DAMAGE_PERCENT_TAKEN', 126, -2)]))).toEqual([])
    expect(ids(debuff(9, 'Ally', [effect('MOD_HEALING_PCT', 126, -5, { hostile: undefined })]))).toEqual([])
  })

  it('takes amounts fully stacked, no more than all of it, and none for a script', () => {
    expect(debuffAmount(kind('armor'), sunder)).toBe(20)
    expect(debuffAmount(kind('hitChance'), debuff(10, 'Dust', [effect('MOD_HIT_CHANCE', 0, -1000)]))).toBe(100)
    // A text's count can be of something else the spell does.
    const drown = debuff(13, 'Drown', [effect('MOD_HEALING_PCT', 127, -20)], { text: 'Their damage taken from this effect rises, stacking up to 8 times.' })
    expect(debuffAmount(kind('healing'), drown)).toBe(20)
    const melt = debuffAmount(kind('armor'), debuff(11, 'Melt', [effect('MOD_RESISTANCE_PCT', 1, 1)]))
    expect(melt).toBe(0)
    expect(debuffValue(kind('armor'), melt!)).toBe('')
  })
})

describe('debuff coverage', () => {
  it('gives each kind its sources, the largest first', () => {
    const armor = debuffCoverage([[might], [], [sunder]]).find((d) => d.kind.id === 'armor')!
    expect(armor.best).toBe(20)
    expect(armor.sources.map((s) => [s.member, s.aura.name])).toEqual([[2, 'Break'], [0, 'Might']])
  })

  it("lists every debuff of a kind once a name, the raid's own first", () => {
    const again = { ...sunder, id: 12 }
    const armor = debuffCoverage([[might]]).find((d) => d.kind.id === 'armor')!
    expect(debuffOptions([sunder, again, might], armor).map((o) => [o.aura.name, o.amount, o.members])).toEqual([
      ['Might', 15, [0]],
      ['Break', 20, []],
    ])
  })

  it('says how it stacks and how long it lasts', () => {
    expect(debuffText(data, sunder)).toBe('Armor reduced by 4%. Stacks 5 times. Lasts 30 sec.')
  })

  it("lists the raid's own as strong as its talents make it", () => {
    const howl = debuff(6, 'Howl', [effect('MOD_MELEE_RANGED_HASTE', 0, -10)], { boosts: [{ talent: 9, pct: 50, effects: [0] }] })
    const speed = (brought: RaidAura[][]) => debuffOptions([howl], debuffCoverage(brought).find((d) => d.kind.id === 'attackSpeed')!)
    const [plain] = speed([])
    expect([plain!.amount, debuffText(data, plain!.aura)]).toEqual([10, 'Attack speed reduced by 10%. 50% stronger with Harbinger.'])
    const [strong] = speed([[howl], [strengthen(data, howl, howl.boosts!)]])
    expect([strong!.amount, strong!.members, debuffText(data, strong!.aura)]).toEqual([15, [1, 0], 'Attack speed reduced by 15%. Includes 50% from Harbinger.'])
  })
})

describe('kinds of which only the strongest counts', () => {
  const grouped = (id: number, name: string, value: number, extra = {}) => debuff(id, name, [effect('MOD_RESISTANCE_PCT', 1, value, { sameEffectGroup: 1015, ...extra })])

  it('reads the rule from the data, with the debuffs it leaves out', () => {
    const all = [grouped(20, 'Ram', -20), grouped(21, 'Pierced', -10), might]
    expect(strongestOnly(kind('armor'), all)).toEqual({ except: ['Might'] })
    expect(strongestNote(kind('armor'), all)).toBe("Only the strongest counts, but the game data doesn't say whether Might adds to it.")
    expect(strongestNote(kind('armor'), all.slice(0, 2))).toBe('Only the strongest counts.')
  })

  it('has none for a kind the data ties nothing in, or only one debuff', () => {
    expect(strongestNote(kind('armor'), [might, sunder])).toBeUndefined()
    expect(strongestNote(kind('armor'), [grouped(20, 'Ram', -20), might])).toBeUndefined()
  })

  it('says a debuff shares it only when the raid has another, and it does nothing else', () => {
    const ram = grouped(20, 'Ram', -20)
    const pierced = grouped(21, 'Pierced', -10)
    const mixed = debuff(22, 'Blood', [effect('MOD_RESISTANCE_PCT', 1, -5, { sameEffectGroup: 1015 }), effect('MOD_RESISTANCE', 126, -75)])
    expect(sharesStrongest(debuffCoverage([[ram], [pierced]]), pierced)).toBe(true)
    expect(sharesStrongest(debuffCoverage([[ram], [ram]]), ram)).toBe(false)
    expect(sharesStrongest(debuffCoverage([[ram], [might]]), ram)).toBe(false)
    expect(sharesStrongest(debuffCoverage([[ram], [mixed]]), mixed)).toBe(false)
  })
})
