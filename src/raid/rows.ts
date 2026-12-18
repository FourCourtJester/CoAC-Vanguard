/**
 * Coverage rows: the auras that compete for one place on a unit. Two auras share a row when the
 * server keeps them from stacking (a clash from any two casters), or when their effects are in the
 * same exclusiveSameEffect group (all stay on, but only the largest counts): the raid needs one of
 * each row, and a second source in a row is wasted.
 */
import type { RaidAura, RaidFile } from '../data/raidFile.ts'

/** Who a row's auras reach: the whole raid, the caster's group only, or enemies. */
export type RowScope = 'raid' | 'party' | 'enemy'

export interface Row {
  key: string
  scope: RowScope
  auras: RaidAura[]
  /** The exclusiveSameEffect groups that tie its auras together, if any. */
  sameEffectGroups: number[]
  title: string
  /** The auras' names, to tell rows with the same title apart. */
  detail: string
}

export interface Rows {
  rows: Row[]
  /** The row of each aura, by aura ID. */
  byAura: Map<number, Row>
}

/** The stats of the server's raid groups, by the aura types they count. */
const STAT_LABELS: Record<string, string> = {
  MOD_ATTACK_POWER_PCT: 'Attack power',
  MOD_RANGED_ATTACK_POWER_PCT: 'Attack power',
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
  attackPower: 'Attack power',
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
    for (const e of a.effects) if (e.sameEffectGroup !== undefined) union(`a${a.id}`, `g${e.sameEffectGroup}`)
  }
  for (const c of data.clashes) if (auraById.has(c.auras[0]) && auraById.has(c.auras[1])) union(`a${c.auras[0]}`, `a${c.auras[1]}`)
  // Auras of one name from the same classes are versions of one buff (a song at each level, say).
  for (const a of data.auras) {
    const classes = [...new Set(a.providers.map((p) => p.classId))].sort((x, y) => x - y).join(',')
    union(`a${a.id}`, `n${a.name}|${classes}`)
  }

  const members = new Map<string, RaidAura[]>()
  for (const a of data.auras) {
    const root = find(`a${a.id}`)
    members.set(root, [...(members.get(root) ?? []), a])
  }

  const rows: Row[] = []
  const byAura = new Map<number, Row>()
  for (const auras of members.values()) {
    auras.sort((a, b) => a.id - b.id)
    const sameEffectGroups = [...new Set(auras.flatMap((a) => a.effects.flatMap((e) => (e.sameEffectGroup !== undefined ? [e.sameEffectGroup] : []))))].sort(
      (a, b) => a - b,
    )
    const stat = sameEffectGroups.flatMap((g) => data.groups[g]?.auraTypeNames ?? []).find((n) => STAT_LABELS[n])
    const names = [...new Set(auras.map((a) => a.name))]
    const title = stat
      ? STAT_LABELS[stat]!
      : auras.length === 1
        ? auras[0]!.name
        : (CATEGORY_LABELS[dominantCategory(auras)] ?? names[0]!)
    const scopes = new Set(auras.map(scopeOf))
    const row: Row = {
      key: `r${auras[0]!.id}`,
      scope: scopes.has('raid') ? 'raid' : scopes.has('party') ? 'party' : 'enemy',
      auras,
      sameEffectGroups,
      title,
      detail: names.join(', '),
    }
    rows.push(row)
    for (const a of auras) byAura.set(a.id, row)
  }
  rows.sort((a, b) => ROW_KINDS.indexOf(rowKind(a)) - ROW_KINDS.indexOf(rowKind(b)) || a.title.localeCompare(b.title) || a.key.localeCompare(b.key))
  return { rows, byAura }
}

/**
 * What ties a row together: a server stat group (only the largest counts), a family of auras that
 * won't stack, or one aura on its own. Rows are sorted in this order.
 */
export type RowKind = 'stat' | 'family' | 'single'

export const ROW_KINDS: RowKind[] = ['stat', 'family', 'single']

export function rowKind(row: Row): RowKind {
  return row.sameEffectGroups.length ? 'stat' : row.auras.length > 1 ? 'family' : 'single'
}

/** How much an aura gives in its row: its effect the row's group counts, else its largest. */
export function auraValue(aura: RaidAura, row: Row): number {
  const counted = aura.effects.filter((e) => e.sameEffectGroup !== undefined && row.sameEffectGroups.includes(e.sameEffectGroup))
  const effects = counted.length ? counted : aura.effects
  return Math.max(0, ...effects.map((e) => Math.abs(e.value)))
}

/** Whether a row's values read as percentages. */
export function isPercent(row: Row): boolean {
  return row.auras.some((a) => a.effects.some((e) => /PCT|PERCENT|HASTE|CRIT|HIT|CHANCE/.test(e.auraName)))
}
