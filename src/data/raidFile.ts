/**
 * public/data/raid.json: what Vanguard reads, cut by `npm run data` from Masterwork's generated data
 * (items.json for the classes and talents, auras.json for the auras and their stacking rules). IDs
 * are Masterwork's, so plans and Masterwork's share links agree. Types only: the cut script reads
 * them too. See Masterwork's src/data/auraSchema.ts for what the aura fields mean.
 */

export const RAID_SCHEMA_VERSION = 1

export type AuraTarget = 'self' | 'pet' | 'owner' | 'ally' | 'allyArea' | 'party' | 'raid' | 'enemy' | 'enemyArea'

export type GroupRule =
  | 'default'
  | 'exclusive'
  | 'exclusiveFromSameCaster'
  | 'exclusiveSameEffect'
  | 'exclusiveHighest'
  | 'exclusiveStrongest'
  | 'scripted'

/** One tier of a support's track: pick one of its options (talent IDs). */
export interface TrackTier {
  choiceGroup: number
  level: number
  options: number[]
}

export interface RaidSpec {
  id: number
  name: string
  /** Icon file name on Masterwork's site, without .png. */
  icon?: string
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
}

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
  stacksFromSeveralCasters: boolean
  groups?: number[]
  providers: RaidProvider[]
  /** Only the effects that matter to a raid: on friends for a buff, on enemies for a debuff. */
  effects: RaidEffect[]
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
  /** Masterwork's data version and release it was cut from. */
  dataVersion: string
  release: string
  level: number
  /** By name. */
  classes: RaidClass[]
  /** The talents the auras and tracks name, by ID. */
  talents: Record<number, RaidTalent>
  /** Buffs that reach the party or raid, and debuffs on enemies that help the whole raid. */
  auras: RaidAura[]
  groups: Record<number, RaidGroup>
  /** Pairs of the auras here that can't both be on a unit, whoever cast them. */
  clashes: RaidClash[]
}
