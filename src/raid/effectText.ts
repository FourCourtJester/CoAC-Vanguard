/**
 * What an aura does, in a sentence built from its effects. The game leaves many auras (procs, mostly)
 * with a text that's only their name, and others with one about the spell's damage alone.
 */
import type { RaidAura, RaidEffect } from '../data/raidFile.ts'

const SCHOOLS: [mask: number, name: string][] = [
  [1, 'Physical'],
  [2, 'Holy'],
  [4, 'Fire'],
  [8, 'Nature'],
  [16, 'Frost'],
  [32, 'Shadow'],
  [64, 'Arcane'],
]
const ALL_SCHOOLS = 127
const MAGIC = 126
const STATS = ['Strength', 'Agility', 'Stamina', 'Intellect', 'Spirit']
const BLEED = 15
const MANA = 0

/** "a", "a and b", "a, b and c". */
const list = (words: string[]) => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

/** A school mask before a noun: "Fire damage", "Magic damage", or for every school only "damage". */
function ofSchool(mask: number, noun: string): string {
  if (mask === 0 || mask === ALL_SCHOOLS) return noun
  if (mask === MAGIC) return `Magic ${noun}`
  return `${list(SCHOOLS.filter(([m]) => mask & m).map(([, name]) => name))} ${noun}`
}

const statName = (misc: number) => (misc < 0 ? 'all stats' : (STATS[misc] ?? 'stats'))
const resistanceName = (mask: number) => (mask === 1 ? 'armor' : mask === MAGIC ? 'all resistances' : ofSchool(mask, 'resistance'))

/** What each aura type changes, as a sentence's subject. */
const SUBJECTS: Record<string, (e: RaidEffect) => string> = {
  ASCENSION_MOD_ATTACK_POWER_FLAT: (e) => (e.misc === 1 ? 'melee attack power' : 'attack power'),
  ASCENSION_MOD_CRIT_CHANCE: () => 'critical strike chance',
  ASCENSION_MOD_HEALING_RECEIVED_PCT: () => 'healing received',
  ASCENSION_MOD_HIT_CHANCE_ALL_PCT: () => 'chance to hit',
  ASCENSION_MOD_SPELL_POWER_FLAT: () => 'spell power',
  HASTE_SPELLS: (e) => (e.hostile ? 'casting speed' : 'spell haste'),
  MOD_ATTACKER_MELEE_HIT_CHANCE: () => 'chance to be hit by melee attacks',
  MOD_ATTACKER_RANGED_HIT_CHANCE: () => 'chance to be hit by ranged attacks',
  MOD_ATTACKER_SPELL_AND_WEAPON_CRIT_CHANCE: (e) => (e.misc === MAGIC ? 'chance to be critically struck by spells' : 'chance to be critically struck'),
  MOD_ATTACKER_SPELL_CRIT_CHANCE: () => 'chance to be critically struck by spells',
  MOD_ATTACKER_SPELL_HIT_CHANCE: () => 'chance to be hit by spells',
  MOD_ATTACK_POWER: () => 'attack power',
  MOD_ATTACK_POWER_PCT: () => 'attack power',
  MOD_CASTING_SPEED_NOT_STACK: () => 'casting speed',
  MOD_CRIT_PCT: () => 'critical strike chance',
  MOD_DAMAGE_PERCENT_DONE: (e) => ofSchool(e.misc, 'damage done'),
  MOD_DAMAGE_PERCENT_TAKEN: (e) => ofSchool(e.misc, 'damage taken'),
  MOD_HEALING_DONE_PERCENT: () => 'healing done',
  MOD_HEALING_PCT: () => 'healing received',
  MOD_HIT_CHANCE: () => 'chance to hit',
  MOD_INCREASE_HEALTH_PERCENT: () => 'maximum health',
  MOD_MECHANIC_DAMAGE_TAKEN_PERCENT: (e) => (e.misc === BLEED ? 'bleed damage taken' : 'damage taken'),
  MOD_MELEE_RANGED_HASTE: (e) => (e.hostile ? 'attack speed' : 'melee and ranged haste'),
  MOD_POWER_COST_SCHOOL_PCT: () => 'resource costs',
  MOD_RANGED_ATTACK_POWER: () => 'attack power',
  MOD_RANGED_ATTACK_POWER_PCT: () => 'attack power',
  MOD_RESISTANCE: (e) => resistanceName(e.misc),
  MOD_RESISTANCE_EXCLUSIVE: (e) => resistanceName(e.misc),
  MOD_RESISTANCE_PCT: (e) => resistanceName(e.misc),
  MOD_STAT: (e) => statName(e.misc),
  MOD_TOTAL_STAT_PERCENTAGE: (e) => statName(e.misc),
}

/** Whether an aura type's value is a percentage. */
export const isPercentType = (auraName: string) => /PCT|PERCENT|HASTE|CRIT|HIT|CHANCE|CASTING_SPEED/.test(auraName)

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1)

/** Enemy effects where more is worse for the enemy; for the rest, less is. */
const WORSE_WHEN_MORE = /TAKEN|ATTACKER/

/** Words for a pair of effects that say one thing together. */
const TOGETHER: [parts: string[], whole: string][] = [
  [['melee and ranged haste', 'spell haste'], 'haste'],
  [['attack speed', 'casting speed'], 'attack and casting speed'],
  [['chance to be hit by melee attacks', 'chance to be hit by ranged attacks', 'chance to be hit by spells'], 'chance to be hit'],
  [['chance to be hit by melee attacks', 'chance to be hit by ranged attacks'], 'chance to be hit by melee and ranged attacks'],
]

/**
 * An aura's effects on the raid or its enemies as a text: "Damage taken increased by 3%. Damage done
 * reduced by 3%." Undefined when none has words here, or when a value is the server's stand-in for one
 * a script sets (an enemy whose armor goes up, say). An effect of 0 is told without its amount.
 */
export function effectText(aura: RaidAura): string | undefined {
  const sentences: string[] = []
  /** The subjects that change alike, by how they change. */
  const changes = new Map<string, string[]>()
  for (const e of aura.effects) {
    if (e.auraName === 'SCHOOL_ABSORB') {
      if (!e.hostile && e.value > 0) sentences.push(`Absorbs ${e.value} damage.`)
      continue
    }
    if (e.auraName === 'SPLIT_DAMAGE_PCT') {
      sentences.push(`${e.value}% of damage taken goes to the caster instead.`)
      continue
    }
    if (e.auraName === 'MOD_POWER_REGEN') {
      if (!e.hostile && e.misc === MANA && e.value > 0) sentences.push(`Restores ${e.value} mana every 5 sec.`)
      continue
    }
    const subject = SUBJECTS[e.auraName]?.(e)
    if (!subject) continue
    const up = e.value === 0 ? !e.hostile || WORSE_WHEN_MORE.test(e.auraName) : e.value > 0
    if (e.hostile && up !== WORSE_WHEN_MORE.test(e.auraName)) continue
    if (e.value <= -100 && subject === 'critical strike chance') sentences.push('Unable to critically strike.')
    else if (e.value <= -100 && subject === 'healing received') sentences.push('Cannot be healed.')
    else {
      const amount = e.value === 0 ? '' : ` by ${Math.min(Math.abs(e.value), isPercentType(e.auraName) && !up ? 100 : Infinity)}${isPercentType(e.auraName) ? '%' : ''}`
      const how = `${up ? 'increased' : 'reduced'}${amount}`
      const subjects = changes.get(how) ?? []
      if (!subjects.includes(subject)) changes.set(how, [...subjects, subject])
    }
  }
  for (const [how, subjects] of changes) {
    let words = subjects
    for (const [parts, whole] of TOGETHER) {
      if (parts.every((p) => words.includes(p))) words = [whole, ...words.filter((w) => !parts.includes(w))]
    }
    sentences.push(`${capital(list(words))} ${how}.`)
  }
  return sentences.length ? [...new Set(sentences)].join(' ') : undefined
}

/** The stats a text can name, to tell whether it covers what an aura does. */
const NAMED = [/armor/i, /resist/i, /critical/i, /\bhit\b|\bmiss/i, /haste|speed/i, /attack power/i, /spell power/i, /heal/i, /absorb/i, /damage taken|damage dealt to them/i, /stats|attributes/i, /cost/i]

/** Whether a text names anything the aura's effects change. An absorb's text gives its own amount, with what it grows by. */
export function namesEffect(text: string, aura: RaidAura): boolean {
  if (aura.effects.some((e) => e.auraName === 'SCHOOL_ABSORB')) return true
  const effects = effectText(aura)
  return !effects || NAMED.some((n) => n.test(effects) && n.test(text))
}
