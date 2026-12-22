import { describe, expect, it } from 'vitest'
import { cutRaid } from './raid.ts'

const effect = (auraName: string, value: number, category: string, extra = {}) => ({ aura: 1, auraName, misc: 127, value, target: 'raid', category, ...extra })
const buff = (id: number, name: string, effects: unknown[], extra = {}) => ({
  id,
  spell: id,
  name,
  kind: 'buff',
  target: 'raid',
  targets: ['raid'],
  stacksFromSeveralCasters: false,
  providers: [{ classId: 1, via: 'class' }],
  effects,
  ...extra,
})
const onEnemies = { kind: 'mixed', target: 'enemyArea', targets: ['self', 'enemyArea'] }
const cut = (...auras: unknown[]) =>
  cutRaid(
    { dataVersion: 'test', release: 'test', characters: { classes: [{ id: 1, name: 'One', specs: [], talents: [] }] } },
    { dataVersion: 'test', level: 60, groups: {}, clashes: [], tracks: [{ classId: 1, spec: 1, tiers: [] }], auras },
  ).auras

describe('cutRaid', () => {
  it('drops an effect of 0 beside one with a value, and keeps one on its own', () => {
    const auras = cut(
      buff(1, 'Grove', [effect('MOD_DAMAGE_PERCENT_TAKEN', 0, 'damageTaken'), effect('MOD_HEALING_PCT', 25, 'healing')]),
      buff(2, 'Scripted', [effect('MOD_CRIT_PCT', 0, 'crit')]),
    )
    expect(auras.map((a) => [a.name, a.effects.map((e) => e.auraName)])).toEqual([
      ['Grove', ['MOD_HEALING_PCT']],
      ['Scripted', ['MOD_CRIT_PCT']],
    ])
  })

  it('leaves out a debuff that helps only its caster, whatever empty effects it has', () => {
    const hostile = { target: 'enemyArea', hostile: true }
    const own = buff(3, 'Apocalypse', [effect('MOD_DAMAGE_PERCENT_TAKEN', 0, 'damageTaken', hostile), effect('MOD_DAMAGE_FROM_CASTER', 10, 'damageTaken', hostile)], onEnemies)
    const slow = buff(4, 'Famine', [effect('MOD_MELEE_RANGED_HASTE', -10, 'attackSpeedSlow', hostile), effect('DUMMY', 0, 'dummy')], onEnemies)
    expect(cut(own, slow).map((a) => a.name)).toEqual(['Famine'])
  })

  it('leaves out damage taken from no school, which the server never matches, or by 0', () => {
    const abyssal = buff(6, 'Abyssal', [effect('MOD_DAMAGE_PERCENT_TAKEN', -5, 'damageReduction', { misc: 0 })])
    const every = buff(7, 'Every School', [effect('MOD_DAMAGE_PERCENT_TAKEN', -5, 'damageReduction')])
    const brambles = buff(8, 'Bramblepatch', [effect('MOD_DAMAGE_PERCENT_TAKEN', 0, 'damageTaken')])
    expect(cut(abyssal, brambles, every).map((a) => a.name)).toEqual(['Every School'])
  })

  it('tidies names, and drops the placeholder text', () => {
    const [a] = cut(buff(5, 'Standard ', [effect('MOD_CRIT_PCT', 3, 'crit')], { text: 'If you are reading this you need to update via the launcher.' }))
    expect(a!.name).toBe('Standard')
    expect(a!.text).toBeUndefined()
  })
})
