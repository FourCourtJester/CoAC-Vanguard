import { describe, expect, it } from 'vitest'
import { boostFinder, type BoostAura, type MwSpells } from './boosts.ts'

type Three = [number, number, number]
const mod = (id: number, type: 107 | 108, op: number, value: number, extra: object = {}) => ({
  id,
  effectApplyAuraName: [type, 0, 0] as Three,
  effectMiscValue: [op, 0, 0] as Three,
  effectBasePoints: [value - 1, 0, 0] as Three,
  effectDieSides: [1, 0, 0] as Three,
  effectSpellClassMask: [[4, 0, 0], [0, 0, 0], [0, 0, 0]] as [Three, Three, Three],
  spellFamilyName: 21,
  ...extra,
})
const zeal: BoostAura = {
  id: 1,
  spell: 1,
  name: 'Zeal',
  classIds: [2],
  effects: [
    { index: 0, auraName: 'MOD_STAT', value: 77 },
    { index: 1, auraName: 'MOD_STAT', value: 0 },
    { index: 2, auraName: 'MOD_HEALING_PCT', value: -200 },
  ],
}
const find = (spell: ReturnType<typeof mod>, { text = '', classId = 2, affects = [] as MwSpells['spellAffects'] } = {}) =>
  boostFinder({ spells: { 1: { id: 1, spellFamilyName: 21, spellFamilyFlags: [4, 0, 0] }, [spell.id]: spell }, spellAffects: affects }, [
    { id: 90, classId, spell: spell.id, text },
  ])(zeal)

describe('boostFinder', () => {
  it('finds a talent whose mask matches, for the effects it can change', () => {
    // Every effect, but not one of 0 or one that's already all of it.
    expect(find(mod(9, 108, 8, 20))).toEqual([{ talent: 90, pct: 20, effects: [0] }])
    expect(find(mod(9, 108, 12, 20))).toEqual([])
    // Another modifier (of its cost, say).
    expect(find(mod(9, 108, 14, 20))).toEqual([])
  })

  it("leaves out another class's or spell family's, and one that runs out", () => {
    expect(find(mod(9, 108, 8, 20), { classId: 3 })).toEqual([])
    expect(find(mod(9, 108, 8, 20, { spellFamilyName: 22 }))).toEqual([])
    expect(find(mod(9, 108, 8, 20, { duration: { base: 10_000 } }))).toEqual([])
    expect(find(mod(9, 108, 8, 20, { duration: { base: -1 } }))).toHaveLength(1)
  })

  it("goes by the server's list for a modifier without a mask", () => {
    const bare = mod(9, 108, 8, 20, { effectSpellClassMask: undefined })
    expect(find(bare)).toEqual([])
    expect(find(bare, { affects: [{ modifier: 9, affected: -1 }] })).toHaveLength(1)
  })

  it('takes a fixed amount only from a talent that names the aura', () => {
    expect(find(mod(9, 107, 8, 5), { text: 'Makes Fury stronger.' })).toEqual([])
    expect(find(mod(9, 107, 8, 5), { text: 'Makes Zeal stronger.' })).toEqual([{ talent: 90, flat: 5, effects: [0] }])
  })
})
