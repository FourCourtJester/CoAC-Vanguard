/**
 * Cuts raid.json from Spellbook's items.json (classes, specs, talents), auras.json (auras and their
 * stacking rules) and spells.json (what talents strengthen): only what a raid plan needs.
 *
 * Kept auras: buffs that reach the party or raid (or friends in an area), and debuffs on enemies
 * that help everyone, by their effects' categories. Left out: effects that do nothing for a raid
 * (dummies, procs, movement, crowd control, DoTs and HoTs), effects that reach only the caster or its
 * pet, debuffs that help only their caster (more damage or crit from the caster) or the enemy, and
 * debuffs one hit uses up (a taunt that slows the target's next attack).
 */
import {
  RAID_SCHEMA_VERSION,
  type AuraTarget,
  type GroupRule,
  type LargestOnlyPer,
  type RaidAura,
  type RaidClass,
  type RaidClash,
  type RaidFile,
  type RaidGroup,
  type RaidTalent,
  type SpecRole,
  type TrackFamily,
  type TrackOption,
  type TrackTier,
} from '../src/data/raidFile.ts'
import { isPercentType } from '../src/raid/effectText.ts'
import { boostFinder, type MwSpells } from './boosts.ts'

const IRRELEVANT = new Set(['dummy', 'other', 'proc', 'control', 'movement', 'threat', 'spellModifier', 'dot', 'hot'])
/** Debuffs that help only the player who cast them. */
const CASTER_ONLY = new Set([
  'MOD_DAMAGE_FROM_CASTER',
  'MOD_CRIT_CHANCE_FOR_CASTER',
  'ASCENSION_MOD_CRIT_CHANCE_AGAINST_TARGET',
  'ASCENSION_MOD_IGNORE_ARMOR_PCT',
])
/** Aura types Spellbook files under "other" that a raid wants, with a category of Vanguard's own. */
const OWN_CATEGORIES: Record<string, string> = { MOD_POWER_COST_SCHOOL_PCT: 'costReduction', SPLIT_DAMAGE_PCT: 'damageShared' }
/** Categories that do an enemy good when they go up (a mind-controlled Mechanical's haste). */
const GOOD_FOR_ENEMY = new Set(['damageDone', 'haste', 'crit', 'attackPower', 'spellPower'])
const FRIENDLY_REACH = new Set<AuraTarget>(['raid', 'party', 'allyArea'])
const HOSTILE_REACH = new Set<AuraTarget>(['enemy', 'enemyArea'])

interface MwTalent {
  id: number
  name: string
  icon?: string
  spec?: number
  automatic?: boolean
  signature?: number[]
  choiceGroup?: number
  level?: number
  ranks?: { spell: number; text?: string }[]
}

interface MwClass {
  id: number
  name: string
  token?: string
  color?: string
  icon?: string
  specs?: { id: number; name: string; icon?: string; role?: SpecRole }[]
  talents?: MwTalent[]
}

interface MwItems {
  dataVersion?: string
  release?: string
  characters?: { classes?: MwClass[] }
}

interface MwEffect {
  /** Its place in the spell, 0 to 2. */
  index: number
  aura: number
  auraName: string
  misc: number
  value: number
  target: AuraTarget
  hostile?: true
  category: string
  sameEffectGroup?: number
  largestOnly?: true
}

interface MwLargestOnly {
  aura: number
  per: LargestOnlyPer
}

interface MwProvider {
  classId: number
  specs?: number[]
  talent?: number
  via: string
  /** The class scripts that cast it. */
  scripts?: string[]
}

interface MwAura {
  id: number
  spell: number
  name: string
  icon?: string
  text?: string
  kind: 'buff' | 'debuff' | 'mixed'
  target: AuraTarget
  targets: AuraTarget[]
  duration?: number
  maxStacks?: number | null
  stacksFromSeveralCasters: boolean
  groups?: number[]
  providers: MwProvider[]
  effects: MwEffect[]
}

interface MwTrackSpell {
  id: number
  name: string
  icon?: string
  text?: string
  cooldown?: number
  duration?: number
}

interface MwTrackOption {
  talent: number
  name: string
  icon?: string
  spells: MwTrackSpell[]
  family?: TrackFamily
  familyGroup?: number
  lockout?: number
}

interface MwTrack {
  classId: number
  spec: number
  tiers: { choiceGroup: number; level: number; options: MwTrackOption[] }[]
}

interface MwAuras {
  schemaVersion: number
  dataVersion: string
  release?: string
  level: number
  groups: Record<string, { id: number; rule: GroupRule; auraTypeNames?: string[]; areaOnly?: true }>
  auras: MwAura[]
  clashes: { auras: [number, number]; group?: number; rule?: GroupRule; specific?: string; sameCasterOnly?: true }[]
  tracks?: MwTrack[]
  talentChoices?: { talents: { id: number }[] }[]
  largestOnly?: MwLargestOnly[]
}

/**
 * A track option as Vanguard shows it: the spell that says what it does, and its family. That's the
 * talent's own: the ones it sets off repeat it, or carry texts left from another spell.
 */
function trackOption(o: MwTrackOption): TrackOption {
  const lockout = o.lockout !== undefined ? o.spells.find((sp) => sp.id === o.lockout) : undefined
  return {
    talent: o.talent,
    name: o.name,
    ...(o.icon && { icon: o.icon }),
    ...(o.family && { family: o.family }),
    ...(o.familyGroup !== undefined && { familyGroup: o.familyGroup }),
    ...(o.lockout !== undefined && {
      lockout: { id: o.lockout, name: lockout?.name ?? 'Exhaustion', ...(lockout?.duration !== undefined && { duration: lockout.duration }) },
    }),
    // A spell whose text is only its name says nothing more.
    spells: o.spells
      .filter((sp) => sp.text && sp.text !== sp.name && sp.id !== o.lockout)
      .slice(0, 1)
      .map((sp) => ({
        id: sp.id,
        name: sp.name,
        ...(sp.icon && { icon: sp.icon }),
        text: withCostLines(sp.text!),
        ...(sp.cooldown !== undefined && { cooldown: sp.cooldown }),
        ...(sp.duration !== undefined && { duration: sp.duration }),
      })),
  }
}

/** The client's stand-in for a spell with no text yet. */
const PLACEHOLDER_TEXT = /^If you are reading this you need to update/i

/**
 * The text the support track's damage taken debuffs share. It leaves out the damage taken, and most
 * name a Jinx, which only Witch Doctors have.
 */
const BORROWED_TEXT = /^Curse an enemy, reducing all resistances by/i

/** What a spell needs, costs or builds, which the client gives lines of their own above its text. */
const COST_LINE = /^((?:\|c[0-9a-f]{8}(?:Requires|Depletes|Generates|Drains|Consumes) [^|]*\|r\n)*\|c[0-9a-f]{8}(?:Requires|Depletes|Generates|Drains|Consumes) [^|]*\|r) +/i

/** A text with the line breaks after its costs, which Spellbook's texts run together. */
function withCostLines(text: string): string {
  const broken = text.replace(COST_LINE, '$1\n')
  return broken === text ? text : withCostLines(broken)
}

/** An aura's text when it's about the aura, with the % the client leaves off some ("by 5."). */
function auraTextOf(a: MwAura): string | undefined {
  if (!a.text || PLACEHOLDER_TEXT.test(a.text) || BORROWED_TEXT.test(a.text)) return undefined
  return withCostLines(a.text).replace(/\bby (\d+)(?=\.?$)/, (by, value) => {
    const same = a.effects.filter((e) => Math.abs(e.value) === Number(value))
    return same.length && same.every((e) => isPercentType(e.auraName)) ? `${by}%` : by
  })
}

/**
 * The effects of an aura that matter to a raid, or none when it's not a raid aura. An effect of 0
 * says nothing beside one with a value, or beside one that helps only the caster. On its own it's
 * kept: a script sets its value. A debuff of 0 is kept only if its text says it changes something.
 */
function raidEffects(a: MwAura): MwEffect[] {
  const effects = reachingEffects(a)
  const valued = effects.filter((e) => e.value !== 0)
  if (valued.length || a.effects.some((e) => CASTER_ONLY.has(e.auraName))) return valued
  return effects.filter((e) => !e.hostile || /\b(reduc|increas)/i.test(a.text ?? ''))
}

/**
 * Damage taken changed by 0 (Bramblepatch, whose text says so), or from no school: the server matches
 * the damage's school against the mask, so it does nothing (Abyssal Aura).
 */
const doesNothing = (e: MwEffect) => e.auraName === 'MOD_DAMAGE_PERCENT_TAKEN' && (e.misc === 0 || e.value === 0)

/** An effect on an enemy that does the raid no good: an absorb only keeps count of the caster's damage, to deal it again. */
const helpsEnemy = (e: MwEffect) => !!e.hostile && (e.category === 'absorb' || (e.value > 0 && GOOD_FOR_ENEMY.has(e.category)))

/** The effects with Vanguard's own categories. Only a cheaper cost is one, not a dearer. */
const withCategories = (effects: MwEffect[]): MwEffect[] =>
  effects.map((e) => {
    const category = e.hostile || (e.auraName === 'MOD_POWER_COST_SCHOOL_PCT' && e.value >= 0) ? undefined : OWN_CATEGORIES[e.auraName]
    return category ? { ...e, category } : e
  })

/** The effects of an aura that reach the raid or its enemies, of a kind that matters. */
function reachingEffects(a: MwAura): MwEffect[] {
  const useful = (e: MwEffect) =>
    e.target !== 'self' && e.target !== 'pet' && !IRRELEVANT.has(e.category) && !CASTER_ONLY.has(e.auraName) && !doesNothing(e) && !helpsEnemy(e)
  const all = withCategories(a.effects)
  if (a.kind !== 'debuff' && a.targets.some((t) => FRIENDLY_REACH.has(t))) {
    const effects = all.filter((e) => !e.hostile && useful(e))
    if (effects.length) return effects
  }
  if (a.kind !== 'buff' && a.targets.some((t) => HOSTILE_REACH.has(t))) {
    return all.filter((e) => e.hostile && useful(e))
  }
  return []
}

/**
 * How long until a buff can be cast again, in ms, when that's longer than it lasts: it can't be kept
 * up. Buffs another spell or a proc sets off have no cooldown of their own.
 */
function cooldownOf(a: MwAura, spells: MwSpells): number | undefined {
  const spell = spells.spells[a.spell]
  const cooldown = Math.max(spell?.recoveryTime ?? 0, spell?.categoryRecoveryTime ?? 0)
  return a.kind !== 'debuff' && a.duration !== undefined && a.duration > 0 && cooldown > a.duration ? cooldown : undefined
}

/**
 * An aura's providers, without a whole class that has it only because a script names the spell, when
 * a talent of that class casts it from the same script: Divine Fury is the Zealot's, not every
 * Templar's.
 */
function providersOf(a: MwAura): MwProvider[] {
  const byTalent = (p: MwProvider) => a.providers.some((o) => o.talent !== undefined && o.classId === p.classId && o.scripts?.some((s) => p.scripts?.includes(s)))
  return a.providers.filter((p) => p.via !== 'script' || p.talent !== undefined || p.specs?.length || !byTalent(p))
}

export function cutRaid(itemsRaw: unknown, aurasRaw: unknown, spellsRaw: unknown = { spells: {} }): RaidFile {
  const items = itemsRaw as MwItems
  const source = aurasRaw as MwAuras
  const spells = spellsRaw as MwSpells
  const mwClasses = items.characters?.classes
  if (!Array.isArray(mwClasses) || !mwClasses.length) throw new Error("Spellbook's items.json has no classes (characters.classes)")
  if (!Array.isArray(source.auras)) throw new Error("Spellbook's auras.json has no auras")
  if (!Array.isArray(source.tracks) || !source.tracks.length) throw new Error("Spellbook's auras.json has no support tracks (tracks)")
  if (items.dataVersion && source.dataVersion !== items.dataVersion) {
    throw new Error(`auras.json (${source.dataVersion}) and items.json (${items.dataVersion}) are from different data updates`)
  }

  if (!spells.spells) throw new Error("Spellbook's spells.json has no spells")
  if (spells.dataVersion && spells.dataVersion !== source.dataVersion) {
    throw new Error(`auras.json (${source.dataVersion}) and spells.json (${spells.dataVersion}) are from different data updates`)
  }

  const perByAura = new Map((source.largestOnly ?? []).map((l) => [l.aura, l.per]))
  const largestPer = (aura: number): LargestOnlyPer => {
    const per = perByAura.get(aura)
    if (!per) throw new Error(`auras.json marks an effect of aura type ${aura} largest-only, but its largestOnly list doesn't have the type`)
    return per
  }

  const talentById = new Map<number, { t: MwTalent; classId: number }>()
  for (const c of mwClasses) for (const t of c.talents ?? []) talentById.set(t.id, { t, classId: c.id })

  const boostsOf = boostFinder(
    spells,
    [...talentById.values()].flatMap(({ t, classId }) => {
      const rank = t.ranks?.at(-1)
      return rank ? [{ id: t.id, classId, spell: rank.spell, text: rank.text ?? '' }] : []
    }),
  )

  const usedUp = new Set((spells.server?.proc ?? []).filter((p) => p.Charges === 1).map((p) => p.SpellId))

  const auras: RaidAura[] = []
  for (const a of source.auras) {
    const effects = raidEffects(a)
    const text = auraTextOf(a)
    if (!effects.length || !a.providers.length || (a.kind === 'debuff' && usedUp.has(a.spell))) continue
    const cooldown = cooldownOf(a, spells)
    const boosts = boostsOf({ id: a.id, spell: a.spell, name: a.name.trim(), classIds: a.providers.map((p) => p.classId), effects })
    auras.push({
      id: a.id,
      name: a.name.trim(),
      ...(a.icon && { icon: a.icon }),
      ...(text && { text }),
      kind: a.kind,
      target: a.target,
      targets: a.targets,
      ...(a.duration !== undefined && { duration: a.duration }),
      ...(cooldown !== undefined && { cooldown }),
      ...((a.maxStacks ?? 1) > 1 && { maxStacks: a.maxStacks! }),
      stacksFromSeveralCasters: a.stacksFromSeveralCasters,
      ...(a.groups?.length && { groups: a.groups }),
      providers: providersOf(a).map((p) => ({
        classId: p.classId,
        ...(p.specs?.length && { specs: p.specs }),
        ...(p.talent !== undefined && { talent: p.talent }),
        via: p.via,
      })),
      effects: effects.map((e) => ({
        aura: e.aura,
        auraName: e.auraName,
        misc: e.misc,
        value: e.value,
        target: e.target,
        ...(e.hostile && { hostile: e.hostile }),
        category: e.category,
        ...(e.sameEffectGroup !== undefined && { sameEffectGroup: e.sameEffectGroup }),
        ...(e.largestOnly && { largestOnly: largestPer(e.aura) }),
      })),
      ...(boosts.length && { boosts }),
    })
  }
  const kept = new Set(auras.map((a) => a.id))

  const groups: Record<number, RaidGroup> = {}
  for (const a of auras)
    for (const id of [...(a.groups ?? []), ...a.effects.flatMap((e) => (e.sameEffectGroup !== undefined ? [e.sameEffectGroup] : []))]) {
      const g = source.groups[String(id)]
      if (g) groups[id] = { id: g.id, rule: g.rule, ...(g.auraTypeNames && { auraTypeNames: g.auraTypeNames }), ...(g.areaOnly && { areaOnly: g.areaOnly }) }
    }

  const clashes: RaidClash[] = source.clashes
    .filter((c) => !c.sameCasterOnly && kept.has(c.auras[0]) && kept.has(c.auras[1]))
    .map((c) => ({ auras: c.auras, ...(c.group !== undefined && { group: c.group }), ...(c.rule && { rule: c.rule }), ...(c.specific && { specific: c.specific }) }))

  // The talents the auras name, those that strengthen them, and every track option, aura or not.
  const talents: Record<number, RaidTalent> = {}
  const addTalent = (id: number) => {
    const found = talentById.get(id)
    if (!found || talents[id]) return
    const { t, classId } = found
    talents[id] = {
      id,
      name: t.name,
      ...(t.icon && { icon: t.icon }),
      classId,
      ...(t.spec !== undefined && { spec: t.spec }),
      ...(t.automatic && { automatic: true as const }),
      ...(t.signature?.length && { signature: t.signature }),
      ...(t.choiceGroup !== undefined && { choiceGroup: t.choiceGroup, level: t.level ?? 0 }),
    }
  }
  for (const a of auras) for (const p of a.providers) if (p.talent !== undefined) addTalent(p.talent)
  for (const a of auras) for (const b of a.boosts ?? []) addTalent(b.talent)

  // Either-or talents, when either brings or strengthens an aura: the other is what a member gives up for it.
  const choices: [number, number][] = []
  for (const c of source.talentChoices ?? []) {
    const ids = c.talents.map((t) => t.id)
    if (ids.length !== 2 || !ids.some((id) => talents[id])) continue
    ids.forEach(addTalent)
    if (ids.every((id) => talents[id])) choices.push([ids[0]!, ids[1]!])
  }

  const tracks = new Map<number, TrackTier[]>()
  for (const t of source.tracks) {
    for (const tier of t.tiers) for (const o of tier.options) addTalent(o.talent)
    const tiers = t.tiers
      .map((tier) => ({ choiceGroup: tier.choiceGroup, level: tier.level, options: tier.options.map(trackOption) }))
      .sort((a, b) => a.level - b.level || a.choiceGroup - b.choiceGroup)
    tracks.set(t.spec, tiers)
  }

  const classes: RaidClass[] = mwClasses
    .map((c) => ({
      id: c.id,
      name: c.name,
      ...(c.token && { token: c.token }),
      ...(c.color && { color: c.color }),
      ...(c.icon && { icon: c.icon }),
      specs: (c.specs ?? []).map((s) => {
        const track = tracks.get(s.id)
        return { id: s.id, name: s.name, ...(s.icon && { icon: s.icon }), ...(s.role && { role: s.role }), ...(track && { track }) }
      }),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return {
    schemaVersion: RAID_SCHEMA_VERSION,
    dataVersion: source.dataVersion,
    release: source.release ?? items.release ?? 'unknown',
    level: source.level,
    classes,
    talents,
    auras,
    groups,
    clashes,
    choices,
  }
}
