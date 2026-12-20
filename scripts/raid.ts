/**
 * Cuts raid.json from Masterwork's items.json (classes, specs, talents) and auras.json (auras and
 * their stacking rules): only what a raid plan needs.
 *
 * Kept auras: buffs that reach the party or raid (or friends in an area), and debuffs on enemies
 * that help everyone, by their effects' categories. Left out: effects that do nothing for a raid
 * (dummies, procs, movement, crowd control, DoTs and HoTs), and debuffs that help only their caster
 * (more damage or crit from the caster).
 */
import {
  RAID_SCHEMA_VERSION,
  type AuraTarget,
  type GroupRule,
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

const IRRELEVANT = new Set(['dummy', 'other', 'proc', 'control', 'movement', 'threat', 'spellModifier', 'dot', 'hot'])
/** Debuffs that help only the player who cast them. */
const CASTER_ONLY = new Set(['MOD_DAMAGE_FROM_CASTER', 'MOD_CRIT_CHANCE_FOR_CASTER'])
const FRIENDLY_REACH = new Set<AuraTarget>(['raid', 'party', 'allyArea'])
const HOSTILE_REACH = new Set<AuraTarget>(['enemy', 'enemyArea'])
/**
 * Script credits that aren't real: the Primalist talent script names these hunter-pet abilities only
 * to scale their damage when a Primalist's pet uses them. It doesn't grant them, so Masterwork's
 * script scan credits them to every Primalist spec. Only a Wildwalker can tame a pet (Spirit Beast
 * Master), and which of them it has depends on the pet's family, which a plan doesn't record. Until
 * Masterwork stops crediting them (docs/masterwork-requests.md), the cut drops these credits.
 */
const NOT_SCRIPT_GRANTED: Record<number, Set<number>> = {
  31: new Set([24423, 35387, 50274, 55749, 56626]), // Demoralizing Screech, Poison Spit, Spore Cloud, Acid Spit, Sting
}
/**
 * One-per-caster sets a class script enforces that Masterwork's scripted groups don't have yet
 * (docs/masterwork-requests.md), as more scripted groups, numbered from -100 to stay clear of
 * Masterwork's. Sun Cleric Devotions: putting one on a target takes the caster's others off it
 * (AscensionSunClericAuras.cpp, SunClericDevotions in AscensionSunClericData.h).
 */
const PENDING_SCRIPTED_GROUPS: number[][] = [
  [
    300858, 300859, 300862, 300863, 300864, 300865, 300866, 572384, 572385, 572386, 572387, 572388, 572389, 572390, 572552, 572553,
    575040, 575041, 575042, 575043, 575044, 575045, 681160, 800852,
  ],
]
const pendingGroupsOf = (spell: number) => PENDING_SCRIPTED_GROUPS.flatMap((spells, i) => (spells.includes(spell) ? [-100 - i] : []))

interface MwTalent {
  id: number
  name: string
  icon?: string
  spec?: number
  automatic?: boolean
  signature?: number[]
  choiceGroup?: number
  level?: number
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
  aura: number
  auraName: string
  misc: number
  value: number
  target: AuraTarget
  hostile?: true
  category: string
  sameEffectGroup?: number
}

interface MwAura {
  id: number
  name: string
  icon?: string
  text?: string
  kind: 'buff' | 'debuff' | 'mixed'
  target: AuraTarget
  targets: AuraTarget[]
  duration?: number
  stacksFromSeveralCasters: boolean
  groups?: number[]
  providers: { classId: number; specs?: number[]; talent?: number; via: string }[]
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
}

/** A track option as Vanguard shows it: the spells that say what it does, and its family. */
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
      .map((sp) => ({
        id: sp.id,
        name: sp.name,
        ...(sp.icon && { icon: sp.icon }),
        text: sp.text!,
        ...(sp.cooldown !== undefined && { cooldown: sp.cooldown }),
        ...(sp.duration !== undefined && { duration: sp.duration }),
      })),
  }
}

/** The effects of an aura that matter to a raid, or none when it's not a raid aura. */
function raidEffects(a: MwAura): MwEffect[] {
  const useful = (e: MwEffect) => !IRRELEVANT.has(e.category) && !CASTER_ONLY.has(e.auraName)
  if (a.kind !== 'debuff' && a.targets.some((t) => FRIENDLY_REACH.has(t))) {
    const effects = a.effects.filter((e) => !e.hostile && useful(e))
    if (effects.length) return effects
  }
  if (a.kind !== 'buff' && a.targets.some((t) => HOSTILE_REACH.has(t))) {
    return a.effects.filter((e) => e.hostile && useful(e))
  }
  return []
}

export function cutRaid(itemsRaw: unknown, aurasRaw: unknown): RaidFile {
  const items = itemsRaw as MwItems
  const source = aurasRaw as MwAuras
  const mwClasses = items.characters?.classes
  if (!Array.isArray(mwClasses) || !mwClasses.length) throw new Error("Masterwork's items.json has no classes (characters.classes)")
  if (!Array.isArray(source.auras)) throw new Error("Masterwork's auras.json has no auras")
  if (!Array.isArray(source.tracks) || !source.tracks.length) throw new Error("Masterwork's auras.json has no support tracks (tracks)")
  if (items.dataVersion && source.dataVersion !== items.dataVersion) {
    throw new Error(`auras.json (${source.dataVersion}) and items.json (${items.dataVersion}) are from different data updates`)
  }

  const talentById = new Map<number, { t: MwTalent; classId: number }>()
  for (const c of mwClasses) for (const t of c.talents ?? []) talentById.set(t.id, { t, classId: c.id })

  const auras: RaidAura[] = []
  for (const a of source.auras) {
    const effects = raidEffects(a)
    const providers = a.providers.filter((p) => !(p.via === 'script' && NOT_SCRIPT_GRANTED[p.classId]?.has(a.id)))
    if (!effects.length || !providers.length) continue
    auras.push({
      id: a.id,
      name: a.name,
      ...(a.icon && { icon: a.icon }),
      ...(a.text && { text: a.text }),
      kind: a.kind,
      target: a.target,
      targets: a.targets,
      ...(a.duration !== undefined && { duration: a.duration }),
      stacksFromSeveralCasters: a.stacksFromSeveralCasters,
      ...((a.groups?.length || pendingGroupsOf(a.id).length) && { groups: [...(a.groups ?? []), ...pendingGroupsOf(a.id)] }),
      providers: providers.map((p) => ({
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
      })),
    })
  }
  const kept = new Set(auras.map((a) => a.id))

  const groups: Record<number, RaidGroup> = {}
  for (const a of auras)
    for (const id of [...(a.groups ?? []), ...a.effects.flatMap((e) => (e.sameEffectGroup !== undefined ? [e.sameEffectGroup] : []))]) {
      const g = source.groups[String(id)]
      if (g) groups[id] = { id: g.id, rule: g.rule, ...(g.auraTypeNames && { auraTypeNames: g.auraTypeNames }), ...(g.areaOnly && { areaOnly: g.areaOnly }) }
      else if (id <= -100) groups[id] = { id, rule: 'scripted' }
    }

  const clashes: RaidClash[] = source.clashes
    .filter((c) => !c.sameCasterOnly && kept.has(c.auras[0]) && kept.has(c.auras[1]))
    .map((c) => ({ auras: c.auras, ...(c.group !== undefined && { group: c.group }), ...(c.rule && { rule: c.rule }), ...(c.specific && { specific: c.specific }) }))

  // The talents the auras name, and every track option, aura or not.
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

  // Either-or talents, when either brings an aura: the other is what a member gives up for it.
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
