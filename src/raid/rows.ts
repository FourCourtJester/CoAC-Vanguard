/**
 * Coverage rows: the auras that compete for one place on a unit. Two auras share a row when the
 * server keeps them from stacking (a clash from any two casters), or when only the largest of their
 * effects counts though all stay on: effects in the same exclusiveSameEffect group, or of an aura
 * type the server takes the largest of (healing taken, say). The raid needs one of each row, and a
 * second source in a row is wasted. Debuffs in an exclusiveSameEffect group keep rows of their own:
 * the debuff list says that only the strongest counts (see `strongestOnly` in debuffs.ts).
 */
import type { RaidAura, RaidEffect, RaidFile } from '../data/raidFile.ts'
import { isPercentType } from './effectText.ts'

/** Who a row's auras reach: the whole raid, the caster's group only, or enemies. */
export type RowScope = 'raid' | 'party' | 'enemy'

export interface Row {
  key: string
  scope: RowScope
  auras: RaidAura[]
  /** The exclusiveSameEffect groups that tie its auras together, if any. */
  sameEffectGroups: number[]
  /**
   * The largest-only kinds of effect that tie its auras together, if any (see `largestKey`). Its
   * auras include the ones whose own row is another, that give one of these kinds besides.
   */
  largestKeys: string[]
  /** For a row of one kind of haste: the aura type it counts (see `HASTE_LABELS`). */
  hasteType?: string
  title: string
  /** For a family titled by what most of its auras do: that category, whose effects give its value. */
  category?: string
  /**
   * The primary stat a row of stat buffs raises ("Strength", or "All stats" for every one), when
   * all its auras raise the same one. It's also the title. These rows stack with each other.
   */
  attribute?: Attribute
  /** The auras' names, to tell rows with the same title apart. */
  detail: string
}

export interface Rows {
  rows: Row[]
  /** The row of each aura, by aura ID. */
  byAura: Map<number, Row>
  /** The rows an aura fills besides its own, largest-only or the other haste, by aura ID (see `buildRows`). */
  alsoByAura: Map<number, Row[]>
}

/** The stats of the server's raid groups, by the aura types they count. */
export const STAT_LABELS: Record<string, string> = {
  MOD_ATTACK_POWER_PCT: 'Attack power %',
  MOD_RANGED_ATTACK_POWER_PCT: 'Attack power %',
  MOD_CRIT_PCT: 'Critical strike',
  MOD_WEAPON_CRIT_PERCENT: 'Critical strike',
  MOD_SPELL_CRIT_CHANCE: 'Critical strike',
  MOD_MELEE_RANGED_HASTE: 'Haste',
  HASTE_SPELLS: 'Haste',
  ASCENSION_MOD_HIT_CHANCE_ALL_PCT: 'Hit',
  MOD_HIT_CHANCE: 'Hit',
  MOD_SPELL_HIT_CHANCE: 'Hit',
  MOD_DAMAGE_PERCENT_DONE: 'Damage done',
  MOD_RESISTANCE: 'Armor',
}

/**
 * The two kinds of haste the raid haste group counts. The server takes the largest of each on its
 * own, so they stack: 10% physical haste doesn't cancel 3% spell haste. Each is a row, and a buff
 * that gives both fills both. (The group's attack power types are apart as well, but the buffs give
 * the two together, so they stay one row.)
 */
const HASTE_LABELS: Record<string, string> = {
  MOD_MELEE_RANGED_HASTE: 'Physical haste',
  HASTE_SPELLS: 'Spell haste',
}

/** Whether an aura gives the raid (not just its caster) a kind of haste. */
const givesHaste = (a: RaidAura, type: string) => a.effects.some((e) => e.auraName === type && e.target !== 'self')

export const CATEGORY_LABELS: Record<string, string> = {
  armor: 'Armor',
  armorReduction: 'Armor reduction',
  resistance: 'Resistance',
  resistanceReduction: 'Resistance reduction',
  penetration: 'Armor penetration',
  damageTaken: 'Damage taken',
  damageReduction: 'Damage reduction',
  critTaken: 'Crit taken',
  hitTaken: 'Hit taken',
  hit: 'Hit',
  crit: 'Critical strike',
  haste: 'Haste',
  attackSpeedSlow: 'Attack speed slow',
  castSpeedSlow: 'Cast speed slow',
  // Its percentages have a stat group of their own, and the two stack (see `STAT_LABELS`).
  attackPower: 'Flat attack power',
  attackPowerReduction: 'Attack power reduction',
  spellPower: 'Spell power',
  damageDone: 'Damage done',
  damageDoneReduction: 'Damage done reduction',
  stats: 'Stats',
  rating: 'Rating',
  expertise: 'Expertise',
  healing: 'Healing',
  healingReduction: 'Healing reduction',
  regen: 'Regeneration',
  absorb: 'Absorb',
  costReduction: 'Cost reduction',
  damageShared: 'Damage shared',
}

/**
 * The effects the server takes only the largest of on a unit: the same aura type, for some types
 * of each misc value or school mask too, and of the same sign. A school mask is matched whole, so
 * two auras with overlapping masks (fire, and every school) keep rows of their own. An effect on the
 * enemy never competes with one on an ally.
 */
export function largestKey(e: RaidEffect): string | undefined {
  if (!e.largestOnly) return undefined
  return `L${e.aura}|${e.largestOnly === 'type' ? '' : e.misc}|${e.value < 0 ? '-' : '+'}${e.hostile ? '|enemy' : ''}`
}

/**
 * The exclusiveSameEffect group that ties an aura to a row. A debuff's doesn't: which one is the
 * strongest depends on its stacks and on whether it's up (some of the largest last 5 seconds), so a
 * smaller one isn't wasted as a smaller buff is.
 */
const tieGroup = (e: RaidEffect): number | undefined => (e.hostile ? undefined : e.sameEffectGroup)

/** Row titles for largest-only aura types, by sign. */
const LARGEST_LABELS: Record<string, [string, string]> = {
  MOD_HEALING_PCT: ['Healing taken', 'Healing taken reduction'],
  MOD_ATTACKER_SPELL_CRIT_CHANCE: ['Spell crit taken', 'Spell crit taken reduction'],
}

const SCHOOLS = ['Physical', 'Holy', 'Fire', 'Nature', 'Frost', 'Shadow', 'Arcane']

/** A school mask's name: one school's, "All" for every magic school, else the schools joined. */
function schoolName(mask: number): string {
  if ((mask & 126) === 126) return 'All'
  return SCHOOLS.filter((_, i) => mask & (1 << i)).join(' and ') || 'No school'
}

/** A row title for the largest-only kind of effect a row is tied by. */
function largestTitle(e: RaidEffect): string {
  const label = LARGEST_LABELS[e.auraName]
  if (label) return label[e.value < 0 ? 1 : 0]
  if (e.auraName === 'MOD_RESISTANCE_EXCLUSIVE') return `${schoolName(e.misc)} resistance`
  return CATEGORY_LABELS[e.category] ?? e.auraName
}

/** The primary stats, in the character sheet's order, then all of them at once. */
export const ATTRIBUTES = ['Strength', 'Agility', 'Stamina', 'Intellect', 'Spirit', 'All stats'] as const

export type Attribute = (typeof ATTRIBUTES)[number]

/** The primary stat an effect raises (misc -1: all of them), flat or by a percentage. */
function attributeOf(e: RaidEffect): Attribute | undefined {
  if (e.auraName !== 'MOD_STAT' && e.auraName !== 'MOD_TOTAL_STAT_PERCENTAGE') return undefined
  return e.misc === -1 ? 'All stats' : ATTRIBUTES[e.misc]
}

/** The primary stat every aura raises, if they share exactly one. */
function sharedAttribute(auras: RaidAura[]): Attribute | undefined {
  const shared = auras
    .map((a) => new Set(a.effects.flatMap((e) => attributeOf(e) ?? [])))
    .reduce((acc, set) => new Set([...acc].filter((x) => set.has(x))))
  return shared.size === 1 ? [...shared][0] : undefined
}

const scopeOf = (a: RaidAura): RowScope =>
  a.kind === 'debuff' || a.effects.every((e) => e.hostile) ? 'enemy' : a.targets.some((t) => t === 'raid' || t === 'allyArea') ? 'raid' : 'party'

/** The category most of the auras' effects have. */
function dominantCategory(auras: RaidAura[]): string {
  const counts = new Map<string, number>()
  for (const a of auras) for (const e of a.effects) counts.set(e.category, (counts.get(e.category) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'other'
}

export function buildRows(data: Pick<RaidFile, 'auras' | 'clashes' | 'groups'>): Rows {
  const parent = new Map<string, string>()
  const find = (x: string): string => {
    let root = x
    while (parent.get(root) !== undefined && parent.get(root) !== root) root = parent.get(root)!
    parent.set(x, root)
    return root
  }
  const union = (a: string, b: string) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent.set(ra, rb)
  }
  const auraById = new Map(data.auras.map((a) => [a.id, a]))
  for (const a of data.auras) {
    parent.set(`a${a.id}`, `a${a.id}`)
    for (const e of a.effects) if (tieGroup(e) !== undefined) union(`a${a.id}`, `g${tieGroup(e)}`)
  }
  for (const c of data.clashes) if (auraById.has(c.auras[0]) && auraById.has(c.auras[1])) union(`a${c.auras[0]}`, `a${c.auras[1]}`)
  // Auras of one name from the same classes are versions of one buff (a song at each level, say).
  for (const a of data.auras) {
    const classes = [...new Set(a.providers.map((p) => p.classId))].sort((x, y) => x - y).join(',')
    union(`a${a.id}`, `n${a.name}|${classes}`)
  }

  // Largest-only effects tie rows together too, but only rows that are wholly about them: an aura
  // with more to give (Moonwell's mana as well as its healing) keeps its own row, and fills the
  // largest-only row besides. A kind only one row gives ties nothing.
  const keysOf = (a: RaidAura) => [...new Set(a.effects.flatMap((e) => largestKey(e) ?? []))]
  const tied = (e: RaidEffect) => tieGroup(e) !== undefined || largestKey(e) !== undefined
  const wholly = (a: RaidAura, key: string) => a.effects.some((e) => largestKey(e) === key && (tieGroup(e) !== undefined || a.effects.every(tied)))
  const firstRows = new Map<string, RaidAura[]>()
  for (const a of data.auras) {
    const root = find(`a${a.id}`)
    firstRows.set(root, [...(firstRows.get(root) ?? []), a])
  }
  const rowsGiving = new Map<string, Set<string>>()
  for (const [root, auras] of firstRows) for (const a of auras) for (const key of keysOf(a)) rowsGiving.set(key, new Set([...(rowsGiving.get(key) ?? []), root]))
  const joined = new Set<string>()
  for (const [root, auras] of firstRows)
    for (const key of new Set(auras.flatMap(keysOf)))
      if (rowsGiving.get(key)!.size > 1 && auras.every((a) => wholly(a, key))) {
        union(root, key)
        joined.add(key)
      }

  const members = new Map<string, RaidAura[]>()
  for (const a of data.auras) {
    const root = find(`a${a.id}`)
    members.set(root, [...(members.get(root) ?? []), a])
  }
  const joinedBy = new Map<string, string[]>()
  for (const key of joined) joinedBy.set(find(key), [...(joinedBy.get(find(key)) ?? []), key])

  const rows: Row[] = []
  const byAura = new Map<number, Row>()
  const alsoByAura = new Map<number, Row[]>()
  const makeRow = (key: string, auras: RaidAura[], largestKeys: string[]): Row => {
    auras.sort((a, b) => a.id - b.id)
    const sameEffectGroups = [...new Set(auras.flatMap((a) => a.effects.flatMap((e) => tieGroup(e) ?? [])))].sort((a, b) => a - b)
    const stat = sameEffectGroups.flatMap((g) => data.groups[g]?.auraTypeNames ?? []).find((n) => STAT_LABELS[n])
    const tie = largestKeys.length === 1 ? auras.flatMap((a) => a.effects).find((e) => largestKey(e) === largestKeys[0]) : undefined
    const names = [...new Set(auras.map((a) => a.name))]
    const category = !stat && !tie && auras.length > 1 ? dominantCategory(auras) : undefined
    const title = stat
      ? STAT_LABELS[stat]!
      : tie
        ? largestTitle(tie)
        : category === undefined
          ? auras[0]!.name
          : (CATEGORY_LABELS[category] ?? names[0]!)
    // A row of stat buffs is titled by its stat: Strength and Agility are different rows that stack.
    const attribute = title === CATEGORY_LABELS.stats ? sharedAttribute(auras) : undefined
    const scopes = new Set(auras.map(scopeOf))
    return {
      key,
      scope: scopes.has('raid') ? 'raid' : scopes.has('party') ? 'party' : 'enemy',
      auras,
      sameEffectGroups,
      largestKeys,
      title: attribute ?? title,
      ...(category && { category }),
      ...(attribute && { attribute }),
      detail: names.join(', '),
    }
  }
  const rowOfKey = new Map<string, Row>()
  for (const [root, auras] of members) {
    const largestKeys = (joinedBy.get(root) ?? []).sort()
    const row = makeRow(`r${Math.min(...auras.map((a) => a.id))}`, auras, largestKeys)
    const hastes = Object.keys(HASTE_LABELS).filter((type) => row.sameEffectGroups.length && auras.some((a) => givesHaste(a, type)))
    if (hastes.length > 1) {
      for (const type of hastes) {
        const giving = auras.filter((a) => givesHaste(a, type))
        const hasteRow: Row = {
          ...row,
          key: `${row.key}:${type}`,
          auras: giving,
          hasteType: type,
          title: HASTE_LABELS[type]!,
          detail: [...new Set(giving.map((a) => a.name))].join(', '),
        }
        rows.push(hasteRow)
        for (const a of giving) {
          if (byAura.has(a.id)) alsoByAura.set(a.id, [...(alsoByAura.get(a.id) ?? []), hasteRow])
          else byAura.set(a.id, hasteRow)
        }
      }
      continue
    }
    rows.push(row)
    for (const a of auras) byAura.set(a.id, row)
    for (const key of largestKeys) rowOfKey.set(key, row)
  }
  // The auras that give a largest-only kind from a row of their own fill its row besides: the row
  // it joined, or one of their own when no row is wholly about it.
  const also = new Map<string, RaidAura[]>()
  for (const a of data.auras)
    for (const key of keysOf(a)) if (rowsGiving.get(key)!.size > 1 && rowOfKey.get(key) !== byAura.get(a.id)) also.set(key, [...(also.get(key) ?? []), a])
  for (const [key, auras] of also) {
    let row = rowOfKey.get(key)
    if (row) {
      row.auras = [...row.auras, ...auras].sort((a, b) => a.id - b.id)
      row.detail = [...new Set(row.auras.map((a) => a.name))].join(', ')
    } else {
      row = makeRow(`l${key}`, auras, [key])
      row.sameEffectGroups = []
      rows.push(row)
    }
    for (const a of auras) alsoByAura.set(a.id, [...(alsoByAura.get(a.id) ?? []), row])
  }
  rows.sort((a, b) => ROW_KINDS.indexOf(rowKind(a)) - ROW_KINDS.indexOf(rowKind(b)) || a.title.localeCompare(b.title) || a.key.localeCompare(b.key))
  return { rows, byAura, alsoByAura }
}

/** Every row an aura fills: its own, then the ones it fills besides. */
export function rowsOfAura(rows: Rows, auraId: number): Row[] {
  const own = rows.byAura.get(auraId)
  return [...(own ? [own] : []), ...(rows.alsoByAura.get(auraId) ?? [])]
}

/**
 * What ties a row together: a server stat group (only the largest counts), a family of auras that
 * won't stack, or one aura on its own. Rows are sorted in this order.
 */
export type RowKind = 'stat' | 'family' | 'single'

export const ROW_KINDS: RowKind[] = ['stat', 'family', 'single']

export function rowKind(row: Row): RowKind {
  return row.sameEffectGroups.length || row.largestKeys.length ? 'stat' : row.auras.length > 1 ? 'family' : 'single'
}

/** Whether a row counts an effect: one in its group, of its largest-only kind, or its kind of haste. */
function counts(e: RaidEffect, row: Row): boolean {
  // A few supports' haste picks aren't in the group, but their text says they don't stack with it.
  if (row.hasteType) return e.auraName === row.hasteType && e.target !== 'self'
  if (e.sameEffectGroup !== undefined && row.sameEffectGroups.includes(e.sameEffectGroup)) return true
  const key = largestKey(e)
  return key !== undefined && row.largestKeys.includes(key)
}

/** The longest a healing cooldown lasts, and the shortest: an area aura renewed every tick is shorter. */
const COOLDOWN_MS = { min: 5_000, max: 60_000 }

/**
 * Whether an aura is only a cooldown in its row: Healing taken mixes 6% buffs that are always up
 * with 15% to 25% ones that last 15 seconds or so (Moonwell, Sacred Grove). The larger applies while
 * it's up, but the raid still wants the lasting one. Other rows' short buffs are kept up in a
 * fight (supports' haste, say), so only this row tells them apart.
 */
export function isCooldown(aura: RaidAura, row: Row): boolean {
  if (aura.duration === undefined || aura.duration < COOLDOWN_MS.min || aura.duration > COOLDOWN_MS.max) return false
  return aura.effects.some((e) => e.auraName === 'MOD_HEALING_PCT' && e.value > 0 && row.largestKeys.includes(largestKey(e) ?? ''))
}

/** The effect that gives an aura its value in a row: the largest of those the row counts, else of the row's category, else of all. */
function valueEffect(aura: RaidAura, row: Row): RaidEffect | undefined {
  const counted = aura.effects.filter((e) => counts(e, row))
  const ofCategory = counted.length ? counted : aura.effects.filter((e) => e.category === row.category)
  const effects = ofCategory.length ? ofCategory : aura.effects
  return effects.reduce<RaidEffect | undefined>((best, e) => (best && Math.abs(best.value) >= Math.abs(e.value) ? best : e), undefined)
}

/** How much an aura gives in its row. */
export const auraValue = (aura: RaidAura, row: Row): number => Math.abs(valueEffect(aura, row)?.value ?? 0)

/** Whether a row's values read as percentages. */
export function isPercent(row: Row): boolean {
  return row.auras.some((a) => isPercentType(valueEffect(a, row)?.auraName ?? ''))
}
