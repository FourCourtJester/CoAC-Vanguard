/**
 * Debuffs on the boss, by what they do. Some 130 debuffs come down to a few effects (armor, magic
 * damage taken, attack speed and so on), so the side panel lists the effects. An effect is there or
 * it isn't. Of some effects the server counts only the strongest (see `strongestOnly`), and an
 * opened line says so. Of the others the data doesn't say whether two different debuffs add up. A
 * second one is never called wasted here: the strongest may last only 5 seconds.
 */
import type { RaidAura, RaidEffect, RaidFile } from '../data/raidFile.ts'
import { effectText } from './effectText.ts'
import { formatTime, plainText } from './format.ts'
import { largestKey } from './rows.ts'
import { boostNote, type KitAura } from './strengthen.ts'

/** The halves of the list, the one a raid cares for most first. */
export type DebuffHalf = 'damage' | 'weaker'

export interface DebuffKind {
  id: string
  half: DebuffHalf
  title: string
  /** What it's good for, shown while the raid has none. */
  hint: string
  /** Its values are percentages. */
  percent: boolean
  /** Whether an effect is of this kind, whatever its size. */
  is: (e: RaidEffect) => boolean
  /** More is worse for the boss (damage taken); for the rest, less is (armor). */
  up?: true
}

const PHYSICAL = 1
const MAGIC = 126
const BLEED = 15

const ofType =
  (...types: string[]) =>
  (e: RaidEffect) =>
    types.includes(e.auraName)

/** Damage taken, of every school in a mask. One school's alone (Nature, say) is no kind of its own. */
const taken = (mask: number) => (e: RaidEffect) => e.auraName === 'MOD_DAMAGE_PERCENT_TAKEN' && (e.misc & mask) === mask

export const DEBUFF_KINDS: DebuffKind[] = [
  { id: 'armor', half: 'damage', title: 'Armor', hint: 'Physical attacks hit harder.', percent: true, is: (e) => e.auraName === 'MOD_RESISTANCE_PCT' && (e.misc & PHYSICAL) !== 0 },
  { id: 'magicTaken', half: 'damage', title: 'Magic damage taken', hint: 'Every school of magic hits harder.', percent: true, up: true, is: taken(MAGIC) },
  { id: 'physicalTaken', half: 'damage', title: 'Physical damage taken', hint: 'Physical attacks hit harder.', percent: true, up: true, is: taken(PHYSICAL) },
  { id: 'bleedTaken', half: 'damage', title: 'Bleed damage taken', hint: 'Bleeds hit harder.', percent: true, up: true, is: (e) => e.auraName === 'MOD_MECHANIC_DAMAGE_TAKEN_PERCENT' && e.misc === BLEED },
  { id: 'resistances', half: 'damage', title: 'Resistances', hint: 'The boss resists less magic.', percent: false, is: (e) => e.auraName === 'MOD_RESISTANCE' && (e.misc & MAGIC) === MAGIC },
  { id: 'critTaken', half: 'damage', title: 'Crit taken', hint: 'Every attack crits more often.', percent: true, up: true, is: (e) => e.auraName === 'MOD_ATTACKER_SPELL_AND_WEAPON_CRIT_CHANCE' && e.misc !== MAGIC },
  { id: 'spellCritTaken', half: 'damage', title: 'Spell crit taken', hint: 'Spells crit more often.', percent: true, up: true, is: ofType('MOD_ATTACKER_SPELL_AND_WEAPON_CRIT_CHANCE', 'MOD_ATTACKER_SPELL_CRIT_CHANCE') },
  { id: 'spellHitTaken', half: 'damage', title: 'Spell hit taken', hint: 'Spells miss less often.', percent: true, up: true, is: ofType('MOD_ATTACKER_SPELL_HIT_CHANCE') },
  { id: 'hitTaken', half: 'damage', title: 'Melee and ranged hit taken', hint: 'Melee and ranged attacks miss less often.', percent: true, up: true, is: ofType('MOD_ATTACKER_MELEE_HIT_CHANCE', 'MOD_ATTACKER_RANGED_HIT_CHANCE') },
  { id: 'attackPower', half: 'weaker', title: 'Attack power', hint: 'The boss hits tanks for less.', percent: false, is: ofType('ASCENSION_MOD_ATTACK_POWER_FLAT', 'MOD_ATTACK_POWER') },
  { id: 'attackPowerPct', half: 'weaker', title: 'Attack power %', hint: 'The boss hits tanks for less.', percent: true, is: ofType('MOD_ATTACK_POWER_PCT') },
  { id: 'attackSpeed', half: 'weaker', title: 'Attack speed', hint: 'The boss attacks less often.', percent: true, is: ofType('MOD_MELEE_RANGED_HASTE') },
  { id: 'castingSpeed', half: 'weaker', title: 'Casting speed', hint: 'The boss casts slower.', percent: true, is: ofType('MOD_CASTING_SPEED_NOT_STACK', 'HASTE_SPELLS') },
  { id: 'hitChance', half: 'weaker', title: 'Chance to hit', hint: 'The boss misses more often.', percent: true, is: ofType('ASCENSION_MOD_HIT_CHANCE_ALL_PCT', 'MOD_HIT_CHANCE') },
  { id: 'critChance', half: 'weaker', title: 'Chance to crit', hint: 'The boss crits less often.', percent: true, is: ofType('MOD_CRIT_PCT', 'MOD_SPELL_CRIT_CHANCE_SCHOOL') },
  { id: 'damageDone', half: 'weaker', title: 'Damage done', hint: 'The boss deals less damage.', percent: true, is: ofType('MOD_DAMAGE_PERCENT_DONE') },
  { id: 'stats', half: 'weaker', title: 'All stats', hint: "The boss's stats are lower.", percent: true, is: (e) => e.auraName === 'MOD_TOTAL_STAT_PERCENTAGE' && e.misc < 0 },
  { id: 'healing', half: 'weaker', title: 'Healing received', hint: 'The boss heals for less.', percent: true, is: ofType('MOD_HEALING_PCT', 'ASCENSION_MOD_HEALING_RECEIVED_PCT') },
]

/**
 * How much of a kind an aura gives, fully stacked: 0 when it does but a script sets how much (the
 * data then has 0, or 1 the wrong way), undefined when it doesn't, or it helps the boss.
 */
export function debuffAmount(kind: DebuffKind, aura: RaidAura): number | undefined {
  const amounts = aura.effects.flatMap((e) => {
    if (!e.hostile || !kind.is(e)) return []
    if (e.value !== 0 && e.value > 0 === (kind.up ?? false)) return [Math.abs(e.value) * (aura.maxStacks ?? 1)]
    return Math.abs(e.value) <= 1 ? [0] : []
  })
  if (!amounts.length) return undefined
  const most = Math.max(...amounts)
  // Nothing goes down by more than all of it.
  return kind.percent && !kind.up ? Math.min(most, 100) : most
}

/** The kinds an aura is of: none, one or several. */
export const debuffKindsOf = (aura: RaidAura): DebuffKind[] => DEBUFF_KINDS.filter((k) => debuffAmount(k, aura) !== undefined)

/** What ties an effect to others of which only the strongest counts: its exclusiveSameEffect group, or its largest-only kind. */
const tieOf = (e: RaidEffect): string | undefined => (e.sameEffectGroup !== undefined ? `G${e.sameEffectGroup}` : largestKey(e))

/**
 * Whether only the strongest of a kind's debuffs counts, by the data's own rules: undefined when it
 * has no such rule for the kind, else the names of the kind's debuffs that the rule leaves out, and
 * whether those count on top of the strongest. Beside a group they do: the server multiplies each
 * ungrouped effect, then the strongest of each group. Beside a largest-only kind, the data doesn't
 * say.
 */
export function strongestOnly(kind: DebuffKind, auras: RaidAura[]): { except: string[]; onTop: boolean } | undefined {
  const ofKind = auras.filter((a) => debuffAmount(kind, a) !== undefined)
  const names = new Map<string, Set<string>>()
  for (const a of ofKind)
    for (const e of a.effects) {
      const tie = e.hostile && kind.is(e) ? tieOf(e) : undefined
      if (tie) names.set(tie, (names.get(tie) ?? new Set()).add(a.name))
    }
  const [tie, tied] = [...names].reduce<[string, Set<string>]>((most, entry) => (entry[1].size > most[1].size ? entry : most), ['', new Set()])
  if (tied.size < 2) return undefined
  const except = [...new Set(ofKind.map((a) => a.name))].filter((n) => !tied.has(n)).sort((a, b) => a.localeCompare(b))
  return { except, onTop: tie.startsWith('G') }
}

const listOf = new Intl.ListFormat('en', { type: 'conjunction' })

/** The rule in words, for an opened line: undefined when the data has none for the kind. */
export function strongestNote(kind: DebuffKind, auras: RaidAura[]): string | undefined {
  const rule = strongestOnly(kind, auras)
  if (!rule) return undefined
  const { except, onTop } = rule
  if (!except.length) return 'Only the strongest counts.'
  if (onTop) return `Only the strongest counts, but ${listOf.format(except)} ${except.length > 1 ? 'count' : 'counts'} on top of it.`
  return `Only the strongest counts, but the game data doesn't say whether ${listOf.format(except)} ${except.length > 1 ? 'add' : 'adds'} to it.`
}

/**
 * Whether all an aura does is in groups of which only the strongest counts, and the raid has another
 * debuff in one of them. One that also does something else (lower resistances) still helps with that.
 */
export function sharesStrongest(debuffs: DebuffCoverage[], aura: RaidAura): boolean {
  if (!aura.effects.every((e) => e.hostile && e.sameEffectGroup !== undefined)) return false
  const groups = new Set(aura.effects.map((e) => e.sameEffectGroup))
  return debuffs.some((d) => d.sources.some((s) => s.aura.name !== aura.name && s.aura.effects.some((e) => e.hostile && groups.has(e.sameEffectGroup))))
}

/** The key a kind highlights with, beside the rows' keys. */
export const debuffKey = (kind: DebuffKind) => `debuff:${kind.id}`

/** The auras of the kind a highlight key names. */
export function debuffAuras(auras: RaidAura[], key: string): RaidAura[] {
  const kind = DEBUFF_KINDS.find((k) => debuffKey(k) === key)
  return kind ? auras.filter((a) => debuffAmount(kind, a) !== undefined) : []
}

export interface DebuffSource {
  /** The member's index in `plan.members`. */
  member: number
  /** As the member's talents make it. */
  aura: KitAura
  amount: number
}

export interface DebuffCoverage {
  kind: DebuffKind
  /** Who in the raid brings one, the largest first. */
  sources: DebuffSource[]
  /** The largest in the raid; 0 when there's none, or a script sets it. */
  best: number
}

/** Each kind's debuffs in the raid, from the auras each member brings, by member index. */
export function debuffCoverage(brought: KitAura[][]): DebuffCoverage[] {
  return DEBUFF_KINDS.map((kind) => {
    const sources = brought
      .flatMap((auras, member) =>
        auras.flatMap((aura) => {
          const amount = debuffAmount(kind, aura)
          return amount === undefined ? [] : [{ member, aura, amount }]
        }),
      )
      .sort((a, b) => b.amount - a.amount || a.member - b.member)
    return { kind, sources, best: sources[0]?.amount ?? 0 }
  })
}

/** A kind's amount: "20%", "240", or nothing when a script sets it. */
export const debuffValue = (kind: DebuffKind, amount: number) => (amount === 0 ? '' : `${amount}${kind.percent ? '%' : ''}`)

const HOUR = 3_600_000

/** How long a debuff lasts, unless it lasts as long as it's kept on. */
export const debuffTime = (aura: RaidAura) => (aura.duration !== undefined && aura.duration > 0 && aura.duration < HOUR ? formatTime(aura.duration) : undefined)

/** What a debuff does, how often it stacks, how long it lasts and what strengthens it, in the same words for every one. */
export function debuffText(data: RaidFile, aura: KitAura): string {
  const effects = effectText(aura)
  const note = boostNote(data, aura)
  if (!effects) return [plainText(aura.text ?? aura.name), note].filter(Boolean).join(' ')
  const stacks = aura.maxStacks ?? 1
  const lasts = debuffTime(aura)
  return [effects, stacks > 1 && `Stacks ${stacks} times.`, lasts && `Lasts ${lasts}.`, note].filter(Boolean).join(' ')
}

export interface DebuffOption {
  /** The largest of its name, as strong as the raid has it, with everyone who brings one. */
  aura: KitAura
  amount: number
  /** The members who bring it. */
  members: number[]
}

/** Every debuff of a kind, one a name: the raid's own first, then by size. */
export function debuffOptions(auras: RaidAura[], dc: DebuffCoverage): DebuffOption[] {
  const byName = new Map<string, DebuffOption>()
  for (const plain of auras) {
    // The raid's own is as strong as the talents of whoever brings the largest make it.
    const inRaid = dc.sources.filter((s) => s.aura.id === plain.id)
    const aura = inRaid[0]?.aura ?? plain
    const amount = debuffAmount(dc.kind, aura)
    if (amount === undefined) continue
    const members = inRaid.map((s) => s.member)
    // Classes can have debuffs of one name that differ.
    const key = `${aura.name}|${[...new Set(aura.providers.map((p) => p.classId))].sort((a, b) => a - b).join(',')}`
    const had = byName.get(key)
    if (!had) byName.set(key, { aura, amount, members })
    else
      byName.set(key, {
        amount: Math.max(amount, had.amount),
        aura: { ...(amount > had.amount ? aura : had.aura), providers: [...had.aura.providers, ...aura.providers] },
        members: [...new Set([...had.members, ...members])].sort((a, b) => a - b),
      })
  }
  return [...byName.values()].sort((a, b) => Number(b.members.length > 0) - Number(a.members.length > 0) || b.amount - a.amount || a.aura.name.localeCompare(b.aura.name))
}
