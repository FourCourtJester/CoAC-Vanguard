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
const cut = (...auras: unknown[]) => cutWith({ spells: {} }, ...auras)
const cutWith = (spells: unknown, ...auras: unknown[]) =>
  cutRaid(
    { dataVersion: 'test', release: 'test', characters: { classes: [{ id: 1, name: 'One', specs: [], talents: [] }] } },
    { dataVersion: 'test', level: 60, groups: {}, clashes: [], tracks: [{ classId: 1, spec: 1, tiers: [] }], auras },
    spells,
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

  it('gives a buff its cooldown only when it can\'t be kept up', () => {
    const spells = { 20: { id: 20, recoveryTime: 300000 }, 21: { id: 21, categoryRecoveryTime: 60000 }, 22: { id: 22, recoveryTime: 10000 } }
    const timed = (id: number, duration?: number) => buff(id, `Buff ${id}`, [effect('MOD_CRIT_PCT', 5, 'crit')], duration ? { duration } : {})
    const cooldowns = cutWith({ spells }, timed(20, 10000), timed(21, 10000), timed(22, 20000), timed(23, 15000)).map((a) => a.cooldown)
    expect(cooldowns).toEqual([300000, 60000, undefined, undefined])
    expect(cutWith({ spells }, timed(20))[0]!.cooldown).toBeUndefined()
  })

  it("credits a debuff a talent's script casts to the talent, not the whole class", () => {
    const onBoss = { kind: 'debuff', target: 'enemy', targets: ['enemy'] }
    const sunder = effect('MOD_RESISTANCE_PCT', -5, 'armorReduction', { target: 'enemy', hostile: true })
    const script = { classId: 1, via: 'script', scripts: ['Abilities.cpp'] }
    const talent = { classId: 1, talent: 5, specs: [3], via: 'triggered', scripts: ['Abilities.cpp'] }
    const viaOf = (...providers: unknown[]) => cut(buff(9, 'Fury', [sunder], { ...onBoss, providers }))[0]!.providers.map((p) => p.via)
    expect(viaOf(script, talent)).toEqual(['triggered'])
    // Another script or class casts it too, or no talent does: the class keeps it.
    expect(viaOf(script, { ...talent, scripts: ['Events.cpp'] })).toEqual(['script', 'triggered'])
    expect(viaOf(script, { ...talent, classId: 2 })).toEqual(['script', 'triggered'])
    expect(viaOf(script, { classId: 1, via: 'triggered', scripts: ['Abilities.cpp'] })).toEqual(['script', 'triggered'])
  })

  it('leaves out effects on the caster or its pet, and keeps what the raid gets', () => {
    const own = buff(9, 'Heroic Deeds', [effect('MOD_DAMAGE_PERCENT_TAKEN', -3, 'damageReduction', { target: 'self' })], { targets: ['self', 'allyArea'] })
    const pet = buff(10, 'Presence', [effect('MOD_DAMAGE_PERCENT_DONE', 150, 'damageDone', { target: 'pet' }), effect('MOD_HEALING_DONE_PERCENT', 10, 'healing')])
    const horn = buff(11, 'Horn', [effect('PERIODIC_ENERGIZE', 3, 'regen', { target: 'self' }), effect('MOD_POWER_COST_SCHOOL_PCT', -10, 'other', { target: 'party' })])
    expect(cut(own, pet, horn).map((a) => [a.name, a.effects.map((e) => [e.category, e.value])])).toEqual([
      ['Presence', [['healing', 10]]],
      ['Horn', [['costReduction', -10]]],
    ])
  })

  it('leaves out debuffs that do the raid no good', () => {
    const hostile = { target: 'enemy', hostile: true }
    const enemy = (id: number, name: string, e: unknown, text = name) => buff(id, name, [e], { kind: 'debuff', target: 'enemy', targets: ['enemy'], text })
    const auras = cut(
      enemy(12, 'Rusty Shiv', effect('SCHOOL_ABSORB', 1, 'absorb', hostile)),
      enemy(13, 'Control', effect('MOD_MELEE_RANGED_HASTE', 25, 'haste', hostile)),
      enemy(14, 'Soulrend', effect('ASCENSION_MOD_IGNORE_ARMOR_PCT', 20, 'penetration', hostile)),
      enemy(15, 'Cleave', effect('MOD_ATTACK_POWER', 0, 'attackPowerReduction', hostile), 'Cleave up to 5 enemies.'),
      enemy(16, 'Glaive', effect('MOD_RESISTANCE_EXCLUSIVE', 0, 'resistance', hostile), 'Hits enemies, reducing their Shadow Resistance by 61.'),
    )
    expect(auras.map((a) => a.name)).toEqual(['Glaive'])
  })

  it('leaves out a debuff one hit uses up', () => {
    const slow = effect('MOD_MELEE_RANGED_HASTE', -50, 'attackSpeedSlow', { target: 'enemy', hostile: true })
    const enemy = (id: number, name: string) => buff(id, name, [slow], { kind: 'debuff', target: 'enemy', targets: ['enemy'] })
    const server = { proc: [{ SpellId: 30, Charges: 1 }, { SpellId: 31, Charges: 0 }] }
    expect(cutWith({ spells: {}, server }, enemy(30, 'Taunt'), enemy(31, 'Slow'), enemy(32, 'Other')).map((a) => a.name)).toEqual(['Slow', 'Other'])
  })

  it('keeps how many times an aura stacks, when it does', () => {
    const crit = [effect('MOD_CRIT_PCT', 3, 'crit')]
    const auras = cut(buff(17, 'Stacks', crit, { maxStacks: 5 }), buff(18, 'Once', crit, { maxStacks: 1 }), buff(19, 'None', crit))
    expect(auras.map((a) => a.maxStacks)).toEqual([5, undefined, undefined])
  })

  it('tidies names, and drops the placeholder text', () => {
    const [a] = cut(buff(5, 'Standard ', [effect('MOD_CRIT_PCT', 3, 'crit')], { text: 'If you are reading this you need to update via the launcher.' }))
    expect(a!.name).toBe('Standard')
    expect(a!.text).toBeUndefined()
  })

  it('puts what a spell needs and costs on lines of their own', () => {
    const text = (t: string) => cut(buff(5, 'One', [effect('MOD_CRIT_PCT', 5, 'crit')], { text: t }))[0]!.text
    expect(text('|cffff3232Requires Soul Infusion|r |cff5ee2ffConsumes 3 Reaped Souls|r Your touch rots.')).toBe(
      '|cffff3232Requires Soul Infusion|r\n|cff5ee2ffConsumes 3 Reaped Souls|r\nYour touch rots.',
    )
    expect(text('|cffffffffMalefic Arrow|r now applies a shield.')).toBe('|cffffffffMalefic Arrow|r now applies a shield.')
  })

  it("drops the text the track's debuffs share, and adds the % a text leaves off", () => {
    const text = (t: string, value = 5, auraName = 'MOD_CRIT_PCT') => cut(buff(5, 'One', [effect(auraName, value, 'crit')], { text: t }))[0]!.text
    expect(text('Curse an enemy, reducing all resistances by 75 for 8 sec. Can only have 1 Jinx active on a target at a time.')).toBeUndefined()
    expect(text('Increasing your critical strike chance by 5.')).toBe('Increasing your critical strike chance by 5%.')
    expect(text('Increasing your critical strike chance by 5%.')).toBe('Increasing your critical strike chance by 5%.')
    expect(text('Increasing your attack power by 5.', 5, 'MOD_ATTACK_POWER')).toBe('Increasing your attack power by 5.')
  })
})
