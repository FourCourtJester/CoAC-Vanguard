/**
 * The raid's coverage: for each row, who brings it, and which of them count. A row's best value
 * counts; another source at the same value doubles it, and a smaller one is outclassed. Party rows
 * count group by group. Supports' track picks are made here too, so that together they bring as
 * many of the track's families as they can.
 */
import type { RaidAura, RaidFile, TrackFamily, TrackOption, TrackTier } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { debuffCoverage, debuffKey, debuffKindsOf, type DebuffCoverage } from './debuffs.ts'
import { activeAuras, kitOf, oneOfSets, optionAuras, ownOptionAuras, trackOption, type Kit } from './kit.ts'
import { auraValue, buildRows, isCooldown, rowsOfAura, type Row, type Rows } from './rows.ts'
import type { KitAura } from './strengthen.ts'

/** A cooldown is listed beside the lasting buffs, neither counting for the row nor against them (see `isCooldown`). */
export type SourceState = 'counts' | 'doubles' | 'outclassed' | 'cooldown'

export interface Source {
  /** The member's index in `plan.members`. */
  member: number
  /** As the member's talents make it. */
  aura: KitAura
  value: number
  state: SourceState
  /**
   * It counts neither here nor in another row its aura fills. A member's own second version of the
   * aura that counts (the same buff, by another of its spells) isn't wasted.
   */
  wasted: boolean
}

/** A source of a row, before it's judged against the others, then before the other rows are looked at. */
type Found = Omit<Source, 'state' | 'wasted'>
type Judged = Omit<Source, 'wasted'>

/** A member who could bring a missing row by switching one of its one-at-a-time buffs. */
export interface Swap {
  /** The member's index in `plan.members`. */
  member: number
  /** The buff that would fill the row. */
  aura: RaidAura
  /** The one it keeps up now, which it would give up. */
  instead: RaidAura
}

export interface RowCoverage {
  row: Row
  status: 'missing' | 'covered' | 'redundant'
  /** The value that counts (the largest), 0 when missing. */
  best: number
  /** Who brings it. A missing row can still have cooldowns. */
  sources: Source[]
  /** Party rows: the groups (1 to 8) that have it. */
  groups?: number[]
  /** Missing rows: who could bring it by switching, those who'd give up nothing first. */
  swaps?: Swap[]
}

export interface Coverage {
  rows: RowCoverage[]
  byRow: Map<string, RowCoverage>
  /** The support track's families, in `FAMILIES` order. */
  families: FamilyCoverage[]
  /** Debuffs on the boss, by what they do, in `DEBUFF_KINDS` order. */
  debuffs: DebuffCoverage[]
  /** Each member's kit and its track picks (by hand or made here), by member index. */
  kits: Kit[]
  picks: number[][]
  /** Which picks Vanguard made, rather than the player. */
  autoPicks: Set<number>[]
  /** Each member's sets of buffs it keeps only one of, and the one it keeps of each, by aura ID. */
  buffSets: RaidAura[][][]
  buffPicks: number[][]
  /** Which of those Vanguard picked, rather than the player. */
  autoBuffs: Set<number>[]
}

/** The rows, built once per data file. */
const rowsCache = new WeakMap<RaidFile, Rows>()
export function rowsOf(data: RaidFile): Rows {
  let rows = rowsCache.get(data)
  if (!rows) rowsCache.set(data, (rows = buildRows(data)))
  return rows
}

/** The rows an aura fills for good, leaving out those it's only a cooldown in. */
const lastingRows = (rows: Rows, aura: RaidAura): Row[] => rowsOfAura(rows, aura.id).filter((row) => !isCooldown(aura, row))

/** The track families, in the order they're shown: the level 50 ones first. */
export const FAMILIES: TrackFamily[] = ['burstHaste', 'raidCooldown', 'damageTaken', 'power', 'crit', 'haste', 'hit', 'armor']

export const FAMILY_LABELS: Record<TrackFamily, string> = {
  burstHaste: 'Burst haste',
  raidCooldown: 'Bonus damage',
  damageTaken: 'Damage taken',
  power: 'Attack and spell power',
  crit: 'Critical strike',
  haste: 'Haste',
  hit: 'Hit',
  armor: 'Armor',
}

/** Short names, for the coverage panel's grid. */
export const FAMILY_SHORT: Record<TrackFamily, string> = {
  burstHaste: 'Burst haste',
  raidCooldown: 'Bonus damage',
  damageTaken: 'Damage taken',
  power: 'Power',
  crit: 'Crit',
  haste: 'Haste',
  hit: 'Hit',
  armor: 'Armor',
}

export interface FamilySource {
  member: number
  option: TrackOption
  /** A second pick of a family whose options don't stack. */
  doubles: boolean
  /** Its auras are all beaten by bigger ones in their rows: it adds nothing. */
  outclassed: boolean
}

export interface FamilyCoverage {
  family: TrackFamily
  /** Redundant when a pick doubles another, or none adds anything. */
  status: 'missing' | 'covered' | 'redundant'
  sources: FamilySource[]
}

/** The valid hand-picked option of a tier, if the member made one. */
const handPick = (tier: TrackTier, track: number[] | undefined) => tier.options.find((o) => track?.includes(o.talent))

/** Every way a support can fill its track, keeping its hand picks: up to 2 to the power of its tiers. */
function combosOf(tiers: TrackTier[], track: number[] | undefined): TrackOption[][] {
  let combos: TrackOption[][] = [[]]
  for (const tier of tiers) {
    const fixed = handPick(tier, track)
    const options = fixed ? [fixed] : tier.options
    combos = combos.flatMap((c) => options.map((o) => [...c, o]))
  }
  return combos
}

const bitCount = (n: number) => {
  let c = 0
  for (; n; n &= n - 1) c++
  return c
}

/**
 * The supports' track picks: hand picks stay, and the rest are chosen together so the raid gets as
 * many families as it can. An option counts for its family only when it adds something: it has no
 * aura in a row (a raid cooldown, say), or it beats what the rest of the raid brings there. Ties
 * keep each tier's first option.
 */
function pickTracks(
  plan: Plan,
  kits: Kit[],
  useful: (member: number, option: TrackOption) => boolean,
): { picks: number[][]; autoPicks: Set<number>[] } {
  const supports = plan.members.flatMap((_, i) => (kits[i]!.track.length ? [i] : []))
  const bit = (i: number, o: TrackOption) => (o.family && useful(i, o) ? 1 << FAMILIES.indexOf(o.family) : 0)
  const combos = supports.map((i) => {
    // One combo per family mask: the first, which keeps the earlier options.
    const byMask = new Map<number, TrackOption[]>()
    for (const c of combosOf(kits[i]!.track, plan.members[i]!.track)) {
      const mask = c.reduce((m, o) => m | bit(i, o), 0)
      if (!byMask.has(mask)) byMask.set(mask, c)
    }
    return [...byMask.entries()]
  })
  // Best combos per reachable family mask, support by support.
  let states = new Map<number, number[]>([[0, []]])
  for (const list of combos) {
    const next = new Map<number, number[]>()
    for (const [mask, chosen] of states)
      list.forEach(([m], ci) => {
        const reached = mask | m
        if (!next.has(reached)) next.set(reached, [...chosen, ci])
      })
    states = next
  }
  let best: number[] = []
  let bestCount = -1
  for (const [mask, chosen] of states)
    if (bitCount(mask) > bestCount) {
      bestCount = bitCount(mask)
      best = chosen
    }

  const picks: number[][] = plan.members.map(() => [])
  const autoPicks: Set<number>[] = plan.members.map(() => new Set())
  supports.forEach((i, si) => {
    const combo = combos[si]![best[si] ?? 0]?.[1] ?? []
    picks[i] = combo.map((o) => o.talent)
    for (const o of combo) if (!plan.members[i]!.track?.includes(o.talent)) autoPicks[i]!.add(o.talent)
  })
  return { picks, autoPicks }
}

/**
 * The buffs members keep only one of at a time (a Witch Hunter's Edicts, say): hand picks stay, and
 * Vanguard picks the rest, member by member, for what the raid lacks most: a row it doesn't have
 * yet, then a row the pick would raise. Ties keep the set's first.
 */
function pickBuffs(data: RaidFile, plan: Plan, kits: Kit[], rows: Rows): Pick<Coverage, 'buffSets' | 'buffPicks' | 'autoBuffs'> {
  const all = plan.members.map((m, i) => activeAuras(data, m, kits[i]!, []))
  const buffSets = all.map((list) => oneOfSets(data, list))
  const best = new Map<string, number>()
  const places = (i: number, a: RaidAura) =>
    lastingRows(rows, a).map((row) => ({ key: row.scope === 'party' ? `${row.key}|${plan.members[i]!.group}` : row.key, value: auraValue(a, row) }))
  const note = (i: number, a: RaidAura) => {
    for (const p of places(i, a)) best.set(p.key, Math.max(best.get(p.key) ?? 0, p.value))
  }
  all.forEach((list, i) => {
    const inSets = new Set(buffSets[i]!.flat())
    for (const a of list) if (!inSets.has(a)) note(i, a)
  })
  const buffPicks: number[][] = plan.members.map(() => [])
  const autoBuffs: Set<number>[] = plan.members.map(() => new Set())
  const handPicked = (i: number, set: RaidAura[]) => set.find((a) => plan.members[i]!.buffs?.includes(a.id))
  buffSets.forEach((sets, i) =>
    sets.forEach((set) => {
      const hand = handPicked(i, set)
      if (!hand) return
      buffPicks[i]!.push(hand.id)
      note(i, hand)
    }),
  )
  buffSets.forEach((sets, i) =>
    sets.forEach((set) => {
      if (handPicked(i, set)) return
      const score = (a: RaidAura) =>
        Math.max(
          0,
          ...places(i, a).map((p) => {
            const had = best.get(p.key) ?? 0
            return had === 0 ? 2 : p.value > had ? 1 : 0
          }),
        )
      const pick = set.reduce((chosen, a) => (score(a) > score(chosen) ? a : chosen), set[0]!)
      buffPicks[i]!.push(pick.id)
      autoBuffs[i]!.add(pick.id)
      note(i, pick)
    }),
  )
  return { buffSets, buffPicks, autoBuffs }
}

export function coverageOf(data: RaidFile, plan: Plan): Coverage {
  const allRows = rowsOf(data)
  const { rows } = allRows
  const rowsOfA = (id: number) => rowsOfAura(allRows, id)
  const kits = plan.members.map((m) => kitOf(data, m))
  const { buffSets, buffPicks, autoBuffs } = pickBuffs(data, plan, kits, allRows)

  // What the raid has before any track picks: the best value in each row.
  const baseBest = new Map<string, number>()
  plan.members.forEach((m, i) => {
    for (const a of activeAuras(data, m, kits[i]!, [], buffPicks[i]))
      for (const row of lastingRows(allRows, a)) baseBest.set(row.key, Math.max(baseBest.get(row.key) ?? 0, auraValue(a, row)))
  })
  const useful = (member: number, option: TrackOption) => {
    const inRows = ownOptionAuras(data, kits[member]!, option.talent).flatMap((a) => lastingRows(allRows, a).map((row) => ({ a, row })))
    return !inRows.length || inRows.some(({ a, row }) => auraValue(a, row) > (baseBest.get(row.key) ?? 0))
  }
  const { picks, autoPicks } = pickTracks(plan, kits, useful)

  // Every source of every row.
  const found = new Map<string, Found[]>()
  const brought = plan.members.map((m, i) => activeAuras(data, m, kits[i]!, picks[i]!, buffPicks[i]))
  brought.forEach((auras, i) => {
    for (const aura of auras)
      for (const row of rowsOfA(aura.id)) found.set(row.key, [...(found.get(row.key) ?? []), { member: i, aura, value: auraValue(aura, row) }])
  })

  const judge = (row: Row, found: Found[]): Judged[] => {
    const list = found.filter((s) => !isCooldown(s.aura, row))
    const cooldowns = found.filter((s) => isCooldown(s.aura, row)).sort((a, b) => b.value - a.value || a.member - b.member)
    const best = Math.max(0, ...list.map((s) => s.value))
    // One aura that several casters each keep on a unit: every copy counts.
    const allCount = row.auras.length === 1 && row.auras[0]!.stacksFromSeveralCasters
    let counted = false
    const lasting = [...list]
      .sort((a, b) => b.value - a.value || a.member - b.member)
      .map((s) => {
        if (s.value < best) return { ...s, state: 'outclassed' as const }
        if (allCount || !counted) {
          counted = true
          return { ...s, state: 'counts' as const }
        }
        return { ...s, state: 'doubles' as const }
      })
    return [...lasting, ...cooldowns.map((s) => ({ ...s, state: 'cooldown' as const }))]
  }

  const judged = rows.map((row) => {
    const list = found.get(row.key) ?? []
    let sources: Judged[]
    let groups: number[] | undefined
    if (row.scope === 'party') {
      const byGroup = new Map<number, Found[]>()
      for (const s of list) {
        const g = plan.members[s.member]!.group
        byGroup.set(g, [...(byGroup.get(g) ?? []), s])
      }
      groups = [...byGroup.keys()].sort((a, b) => a - b)
      sources = groups.flatMap((g) => judge(row, byGroup.get(g)!))
    } else {
      sources = judge(row, list)
    }
    return { row, sources, groups }
  })

  // An aura that fills several rows (both kinds of haste, say) is wasted only when none counts it.
  const useKey = (s: Judged) => `${s.member}|${s.aura.id}`
  const inUse = new Set(judged.flatMap((r) => r.sources.filter((s) => s.state === 'counts').map(useKey)))
  const coverage: RowCoverage[] = judged.map(({ row, sources: list, groups }) => {
    if (!list.length) return { row, status: 'missing', best: 0, sources: [] }
    const isOwnVersion = (s: Judged) => list.some((o) => o.state === 'counts' && o.member === s.member && o.aura.name === s.aura.name)
    const sources: Source[] = list.map((s) => ({ ...s, wasted: s.state !== 'cooldown' && !inUse.has(useKey(s)) && !isOwnVersion(s) }))
    const best = Math.max(0, ...sources.filter((s) => s.state !== 'cooldown').map((s) => s.value))
    const status = sources.every((s) => s.state === 'cooldown') ? 'missing' : sources.some((s) => s.wasted) ? 'redundant' : 'covered'
    return { row, status, best, sources, ...(groups && { groups }) }
  })

  // Who could fill a missing row with another buff of a set it keeps one of.
  const missing = new Map(coverage.filter((c) => c.status === 'missing').map((c) => [c.row.key, c]))
  buffSets.forEach((sets, member) =>
    sets.forEach((set) => {
      const instead = set.find((a) => buffPicks[member]!.includes(a.id))
      if (!instead) return
      for (const aura of set)
        for (const row of lastingRows(allRows, aura)) {
          const rc = missing.get(row.key)
          if (rc && aura !== instead && !rc.swaps?.some((s) => s.member === member)) rc.swaps = [...(rc.swaps ?? []), { member, aura, instead }]
        }
    }),
  )
  const givesUp = (s: Swap) => Number(inUse.has(`${s.member}|${s.instead.id}`))
  for (const rc of missing.values()) rc.swaps?.sort((a, b) => givesUp(a) - givesUp(b) || a.member - b.member)

  const byRow = new Map(coverage.map((c) => [c.row.key, c]))

  // The families the picks bring. Options in the family's server group don't stack.
  const families: FamilyCoverage[] = FAMILIES.map((family) => {
    const sources: FamilySource[] = []
    picks.forEach((list, member) => {
      for (const talent of list) {
        const option = trackOption(data, talent)
        if (option?.family !== family) continue
        const doubles = option.familyGroup !== undefined && sources.some((s) => s.option.familyGroup === option.familyGroup)
        const counted = optionAuras(data, talent).flatMap((a) =>
          rowsOfA(a.id).flatMap((row) => {
            const source = byRow.get(row.key)?.sources.find((s) => s.member === member && s.aura.id === a.id)
            return source ? [source.state === 'counts'] : []
          }),
        )
        sources.push({ member, option, doubles, outclassed: counted.length > 0 && !counted.includes(true) })
      }
    })
    const status = !sources.length ? 'missing' : sources.some((s) => s.doubles) || sources.every((s) => s.outclassed) ? 'redundant' : 'covered'
    return { family, status, sources }
  })

  return { rows: coverage, byRow, families, debuffs: debuffCoverage(brought), kits, picks, autoPicks, buffSets, buffPicks, autoBuffs }
}

/** Whether the debuff list shows a row under what it does (see `DEBUFF_KINDS`), not on its own. */
export const isGroupedDebuff = (row: Row) => row.scope === 'enemy' && row.auras.some((a) => debuffKindsOf(a).length > 0)

/**
 * What a plan improves on another: rows that go from missing to covered, or whose best value rises
 * (for party rows, a group that gains one), track families it gains (`family:<name>`), and kinds of
 * debuff it gains or raises (`debuff:<kind>`), rather than each debuff's row.
 */
export function gains(before: Coverage, after: Coverage): string[] {
  const keys: string[] = []
  for (const a of after.rows) {
    const b = before.byRow.get(a.row.key)
    if (!b || a.status === 'missing' || isGroupedDebuff(a.row)) continue
    const newGroup = (a.groups ?? []).some((g) => !(b.groups ?? []).includes(g))
    if (a.best > b.best || (a.row.scope === 'party' && newGroup)) keys.push(a.row.key)
  }
  after.families.forEach((f, i) => {
    if (f.status !== 'missing' && before.families[i]?.status === 'missing') keys.push(`family:${f.family}`)
  })
  after.debuffs.forEach((d, i) => {
    const b = before.debuffs[i]
    if (d.sources.length && (!b?.sources.length || d.best > b.best)) keys.push(debuffKey(d.kind))
  })
  return keys
}
