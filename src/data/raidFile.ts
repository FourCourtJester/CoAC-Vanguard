/**
 * public/data/raid.json: what Vanguard reads, cut by `npm run data` from Spellbook's generated data
 * (items.json for the classes and talents, auras.json for the auras and their stacking rules). IDs
 * are Spellbook's, as Masterwork's are, so plans and Masterwork's share links agree. Types only: the cut script reads
 * them too. See coac-spellbook/schema/auraSchema.ts for what the aura fields mean.
 */

export const RAID_SCHEMA_VERSION = 2

export type AuraTarget = 'self' | 'pet' | 'owner' | 'ally' | 'allyArea' | 'party' | 'raid' | 'enemy' | 'enemyArea'

export type GroupRule =
  | 'default'
  | 'exclusive'
  | 'exclusiveFromSameCaster'
  | 'exclusiveSameEffect'
  | 'exclusiveHighest'
  | 'exclusiveStrongest'
  | 'scripted'

/**
 * What a support track option gives, which other support specs' options in the same family give
 * too: a raid stat (hit, crit, armor, haste, or attack and spell power), a haste burst, more damage
 * taken by the enemy, or a raid cooldown that leaves Exhaustion.
 */
export type TrackFamily = 'hit' | 'crit' | 'armor' | 'haste' | 'power' | 'burstHaste' | 'damageTaken' | 'raidCooldown'

/** A spell a track option gives that says what it does. */
export interface TrackSpell {
  id: number
  name: string
  icon?: string
  text: string
  /** In ms, when it has one. */
  cooldown?: number
  duration?: number
}

export interface TrackOption {
  /** Its talent, in `talents`. */
  talent: number
  name: string
  icon?: string
  family?: TrackFamily
  /**
   * The server's spell group for the family, when the option is in it. A few options are left out
   * of their family's group, and stack with the family's others.
   */
  familyGroup?: number
  /** For a raid cooldown: the debuff it leaves on everyone it reaches. */
  lockout?: { id: number; name: string; duration?: number }
  /** What it does: one spell, the talent's own. */
  spells: TrackSpell[]
}

/** One tier of a support's track: pick one of its two options. */
export interface TrackTier {
  choiceGroup: number
  level: number
  options: TrackOption[]
}

/** A spec's role in a group, from Masterwork (the client's ChrSpecs.dbc). Its icon is `role_<role>`. */
export type SpecRole = 'tank' | 'healer' | 'damage' | 'support'

export interface RaidSpec {
  id: number
  name: string
  /** Icon file name on Masterwork's site, without .png. */
  icon?: string
  /** A support spec (one with a track) is "support", though most also deal damage. */
  role?: SpecRole
  /** Support specs only: the support track, tiers by level. */
  track?: TrackTier[]
}

export interface RaidClass {
  id: number
  name: string
  token?: string
  /** The class colour from the client, as #rrggbb. */
  color?: string
  icon?: string
  /** In the game's order. */
  specs: RaidSpec[]
}

export interface RaidTalent {
  id: number
  name: string
  icon?: string
  classId: number
  /** The spec whose tree it's in; missing for the class tree. */
  spec?: number
  /** Granted without spending points: always learned. */
  automatic?: true
  /** The specs that learn it with the spec: always learned by them. */
  signature?: number[]
  /** A support track option. */
  choiceGroup?: number
  level?: number
}

export interface RaidEffect {
  aura: number
  auraName: string
  misc: number
  value: number
  target: AuraTarget
  hostile?: true
  category: string
  sameEffectGroup?: number
  /**
   * The server counts only the largest effect of this aura type on a unit (Masterwork's
   * `largestOnly`): of every one of the type, of each misc value, or of each school mask. Positive
   * and negative values are counted apart.
   */
  largestOnly?: LargestOnlyPer
}

/** What the server takes the largest of, for a largest-only aura type. */
export type LargestOnlyPer = 'type' | 'misc' | 'school'

export interface RaidProvider {
  classId: number
  /** The specs that get it; missing for every spec of the class. */
  specs?: number[]
  /** The talent that grants it, when one does (see `talents`). */
  talent?: number
  via: string
}

export interface RaidAura {
  /** The first rank. */
  id: number
  name: string
  icon?: string
  text?: string
  kind: 'buff' | 'debuff' | 'mixed'
  target: AuraTarget
  targets: AuraTarget[]
  duration?: number
  /** A buff that can't be kept up: how long until it can be cast again, in ms (always longer than it lasts). */
  cooldown?: number
  /** The most stacks it builds to; missing when it doesn't stack. The effects' values are for one. */
  maxStacks?: number
  stacksFromSeveralCasters: boolean
  groups?: number[]
  providers: RaidProvider[]
  /** Only the effects that matter to a raid: on friends for a buff, on enemies for a debuff. */
  effects: RaidEffect[]
  /** The talents of its casters that make it stronger. The effects' values are without them. */
  boosts?: RaidBoost[]
}

/** What a talent adds to an aura's amounts: a percentage of them, or a fixed amount. */
export interface RaidBoost {
  /** In `talents`. */
  talent: number
  pct?: number
  flat?: number
  /** The aura's effects it changes, by their place in `effects`. */
  effects: number[]
}

export interface RaidGroup {
  id: number
  rule: GroupRule
  auraTypeNames?: string[]
  areaOnly?: true
}

export interface RaidClash {
  auras: [number, number]
  group?: number
  rule?: GroupRule
  specific?: string
}

export interface RaidFile {
  schemaVersion: number
  /** Spellbook's data version and release it was cut from. */
  dataVersion: string
  release: string
  level: number
  /** By name. */
  classes: RaidClass[]
  /** The talents the auras (boosts included) and tracks name, by ID. */
  talents: Record<number, RaidTalent>
  /** Buffs that reach the party or raid, and debuffs on enemies that help the whole raid. */
  auras: RaidAura[]
  groups: Record<number, RaidGroup>
  /** Pairs of the auras here that can't both be on a unit, whoever cast them. */
  clashes: RaidClash[]
  /**
   * Talents the talent window lets a character learn only one of (two in one spot of a tree), when
   * either brings or strengthens an aura here. Both are in `talents`.
   */
  choices: [number, number][]
}
