/**
 * Which talents strengthen an aura, from the spells behind both: a talent's spell changes the
 * amounts of the spells its class mask matches (Devotee makes a Sun Cleric's Greater Blessings 20%
 * stronger). Only a talent that's always at work counts, not one whose spell runs out.
 */
import type { RaidBoost } from '../src/data/raidFile.ts'
import { isPercentType } from '../src/raid/effectText.ts'

type Three = [number, number, number]

/** A spell in Spellbook's spells.json, which leaves out fields of 0. */
interface MwSpell {
  id: number
  effectApplyAuraName?: Three
  effectMiscValue?: Three
  effectBasePoints?: Three
  effectDieSides?: Three
  effectSpellClassMask?: [Three, Three, Three]
  spellFamilyName?: number
  spellFamilyFlags?: Three
  /** In ms; missing, or a negative base, when it doesn't run out. */
  duration?: { base: number }
  /** The spell's own cooldown and the one it shares with its category, in ms. */
  recoveryTime?: number
  categoryRecoveryTime?: number
}

export interface MwSpells {
  dataVersion?: string
  spells: Record<string, MwSpell>
  /** What a modifier without a class mask changes; a negative spell is every rank of it. */
  spellAffects?: { modifier: number; affected: number }[]
  /** The server's own tables. `Charges` is how many hits use an aura up, 0 when they don't. */
  server?: { proc?: { SpellId: number; Charges: number }[] }
}

export interface BoostTalent {
  id: number
  classId: number
  /** The spell of its last rank, and that rank's text. */
  spell: number
  text: string
}

export interface BoostAura {
  id: number
  spell: number
  name: string
  classIds: number[]
  /** The kept effects, by their place in the spell. */
  effects: { index: number; auraName: string; value: number }[]
}

const ADD_FLAT_MODIFIER = 107
const ADD_PCT_MODIFIER = 108
/** The spell effects each modifier for effect amounts changes. */
const EFFECTS_OF_OP: Record<number, number[]> = { 3: [0], 8: [0, 1, 2], 12: [1], 23: [2] }

const NONE: Three = [0, 0, 0]

/** A finder of the talents that strengthen an aura. */
export function boostFinder(source: MwSpells, talents: BoostTalent[]): (aura: BoostAura) => RaidBoost[] {
  const affected = new Set((source.spellAffects ?? []).map((s) => `${s.modifier}|${s.affected}`))
  const mods = talents.flatMap((talent) => {
    const spell = source.spells[talent.spell]
    if (!spell || (spell.duration?.base ?? 0) > 0) return []
    return [0, 1, 2].flatMap((i) => {
      const type = (spell.effectApplyAuraName ?? NONE)[i]!
      const changes = EFFECTS_OF_OP[(spell.effectMiscValue ?? NONE)[i]!]
      const value = (spell.effectBasePoints ?? NONE)[i]! + (spell.effectDieSides ?? NONE)[i]!
      if ((type !== ADD_FLAT_MODIFIER && type !== ADD_PCT_MODIFIER) || !changes || value === 0) return []
      return [{ talent, spell, changes, value, flat: type === ADD_FLAT_MODIFIER, mask: spell.effectSpellClassMask?.[i] ?? NONE }]
    })
  })
  return (aura) => {
    const target = source.spells[aura.spell]
    if (!target) return []
    const flags = target.spellFamilyFlags ?? NONE
    return mods.flatMap(({ talent, spell, changes, value, flat, mask }) => {
      if (!aura.classIds.includes(talent.classId)) return []
      const matches = mask.some((m) => m !== 0)
        ? (spell.spellFamilyName ?? 0) === (target.spellFamilyName ?? 0) && mask.some((m, i) => (m & flags[i]!) !== 0)
        : affected.has(`${spell.id}|${aura.spell}`) || affected.has(`${spell.id}|${-aura.id}`)
      // A flat change is in the units of the buff it's meant for, and a mask can catch others.
      if (!matches || (flat && !talent.text.includes(aura.name))) return []
      // Nothing goes down by more than all of it.
      const spent = (e: BoostAura['effects'][number]) => e.value === 0 || (e.value <= -100 && isPercentType(e.auraName))
      const effects = aura.effects.flatMap((e, i) => (!spent(e) && changes.includes(e.index) ? [i] : []))
      return effects.length ? [{ talent: talent.id, ...(flat ? { flat: value } : { pct: value }), effects }] : []
    })
  }
}
