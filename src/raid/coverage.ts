/**
 * The raid's coverage: for each row, who brings it, and which of them count. A row's best value
 * counts; another source at the same value doubles it, and a smaller one is outclassed. Party rows
 * count group by group. Supports' track picks are made here too, so that each covers what the raid
 * lacks.
 */
import type { RaidAura, RaidFile, TrackTier } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { activeAuras, kitOf, optionAuras, type Kit } from './kit.ts'
import { auraValue, buildRows, type Row, type Rows } from './rows.ts'

export type SourceState = 'counts' | 'doubles' | 'outclassed'

export interface Source {
  /** The member's index in `plan.members`. */
  member: number
  aura: RaidAura
  value: number
  state: SourceState
}

export interface RowCoverage {
  row: Row
  status: 'missing' | 'covered' | 'redundant'
  /** The value that counts (the largest), 0 when missing. */
  best: number
  sources: Source[]
  /** Party rows: the groups (1 to 8) that have it. */
  groups?: number[]
}

export interface Coverage {
  rows: RowCoverage[]
  byRow: Map<string, RowCoverage>
  /** Each member's kit and its track picks (by hand or made here), by member index. */
  kits: Kit[]
  picks: number[][]
  /** Which picks Vanguard made, rather than the player. */
  autoPicks: Set<number>[]
}

/** The rows, built once per data file. */
const rowsCache = new WeakMap<RaidFile, Rows>()
export function rowsOf(data: RaidFile): Rows {
  let rows = rowsCache.get(data)
  if (!rows) rowsCache.set(data, (rows = buildRows(data)))
  return rows
}

/**
 * A track option's family: what two supports shouldn't both pick. It's the row of its aura when
 * other supports' options share that row; for an option with no shared row (an aura of its own, or
 * none in the data), it's "the other option" of its tier partner's family.
 */
const familyCache = new WeakMap<RaidFile, Map<number, string>>()
export function trackFamilies(data: RaidFile): Map<number, string> {
  let families = familyCache.get(data)
  if (families) return families
  families = new Map()
  const { byAura } = rowsOf(data)
  const tiers = data.classes.flatMap((c) => c.specs.flatMap((s) => (s.track ?? []).map((t) => ({ spec: s.id, tier: t }))))
  const specsInRow = new Map<string, Set<number>>()
  const rowsOfOption = new Map<number, string[]>()
  for (const { spec, tier } of tiers)
    for (const option of tier.options) {
      const keys = [...new Set(optionAuras(data, option).flatMap((a) => (byAura.get(a.id) ? [byAura.get(a.id)!.key] : [])))]
      rowsOfOption.set(option, keys)
      for (const k of keys) specsInRow.set(k, (specsInRow.get(k) ?? new Set()).add(spec))
    }
  const shared = (option: number) => rowsOfOption.get(option)?.find((k) => (specsInRow.get(k)?.size ?? 0) > 1)
  for (const { tier } of tiers)
    for (const option of tier.options) {
      const own = shared(option)
      const partner = tier.options.find((o) => o !== option)
      const partnerKey = partner !== undefined ? shared(partner) : undefined
      families.set(option, own ?? (partnerKey ? `other:${partnerKey}` : `talent:${option}`))
    }
  familyCache.set(data, families)
  return families
}

/** The valid hand-picked option of a tier, if the member made one. */
const handPick = (tier: TrackTier, track: number[] | undefined) => track?.find((t) => tier.options.includes(t))

export function coverageOf(data: RaidFile, plan: Plan): Coverage {
  const { rows, byAura } = rowsOf(data)
  const families = trackFamilies(data)
  const kits = plan.members.map((m) => kitOf(data, m))

  // What the raid has before any track picks: the best value in each row.
  const baseBest = new Map<string, number>()
  plan.members.forEach((m, i) => {
    for (const a of activeAuras(data, m, kits[i]!, [])) {
      const row = byAura.get(a.id)
      if (row) baseBest.set(row.key, Math.max(baseBest.get(row.key) ?? 0, auraValue(a, row)))
    }
  })

  // Hand picks first, then each support in turn takes, in each tier, the option whose family the
  // raid doesn't have yet (the first option when both are taken or neither can be told apart).
  const taken = new Set<string>()
  plan.members.forEach((m, i) => {
    for (const tier of kits[i]!.track) {
      const pick = handPick(tier, m.track)
      if (pick !== undefined) taken.add(families.get(pick) ?? `talent:${pick}`)
    }
  })
  const picks: number[][] = []
  const autoPicks: Set<number>[] = []
  plan.members.forEach((m, i) => {
    const chosen: number[] = []
    const auto = new Set<number>()
    for (const tier of [...kits[i]!.track].sort((a, b) => b.level - a.level)) {
      const pick = handPick(tier, m.track)
      if (pick !== undefined) {
        chosen.push(pick)
        continue
      }
      const covered = (option: number) => {
        const family = families.get(option) ?? `talent:${option}`
        if (taken.has(family)) return true
        const auras = optionAuras(data, option)
        return (
          auras.length > 0 &&
          auras.every((a) => {
            const row = byAura.get(a.id)
            return row !== undefined && (baseBest.get(row.key) ?? 0) >= auraValue(a, row)
          })
        )
      }
      const option = tier.options.find((o) => !covered(o)) ?? tier.options[0]
      if (option === undefined) continue
      chosen.push(option)
      auto.add(option)
      taken.add(families.get(option) ?? `talent:${option}`)
    }
    picks.push(chosen)
    autoPicks.push(auto)
  })

  // Every source of every row.
  const found = new Map<string, Omit<Source, 'state'>[]>()
  plan.members.forEach((m, i) => {
    for (const aura of activeAuras(data, m, kits[i]!, picks[i]!)) {
      const row = byAura.get(aura.id)
      if (!row) continue
      found.set(row.key, [...(found.get(row.key) ?? []), { member: i, aura, value: auraValue(aura, row) }])
    }
  })

  const judge = (row: Row, list: Omit<Source, 'state'>[]): Source[] => {
    const best = Math.max(0, ...list.map((s) => s.value))
    // One aura that several casters each keep on a unit: every copy counts.
    const allCount = row.auras.length === 1 && row.auras[0]!.stacksFromSeveralCasters
    let counted = false
    return [...list]
      .sort((a, b) => b.value - a.value || a.member - b.member)
      .map((s) => {
        if (s.value < best) return { ...s, state: 'outclassed' as const }
        if (allCount || !counted) {
          counted = true
          return { ...s, state: 'counts' as const }
        }
        return { ...s, state: 'doubles' as const }
      })
  }

  const coverage: RowCoverage[] = rows.map((row) => {
    const list = found.get(row.key) ?? []
    if (!list.length) return { row, status: 'missing', best: 0, sources: [] }
    let sources: Source[]
    let groups: number[] | undefined
    if (row.scope === 'party') {
      const byGroup = new Map<number, Omit<Source, 'state'>[]>()
      for (const s of list) {
        const g = plan.members[s.member]!.group
        byGroup.set(g, [...(byGroup.get(g) ?? []), s])
      }
      groups = [...byGroup.keys()].sort((a, b) => a - b)
      sources = groups.flatMap((g) => judge(row, byGroup.get(g)!))
    } else {
      sources = judge(row, list)
    }
    const best = Math.max(...sources.map((s) => s.value))
    const status = sources.some((s) => s.state !== 'counts') ? 'redundant' : 'covered'
    return { row, status, best, sources, ...(groups && { groups }) }
  })

  return { rows: coverage, byRow: new Map(coverage.map((c) => [c.row.key, c])), kits, picks, autoPicks }
}

/**
 * How many rows a plan improves on another: rows that go from missing to covered, or whose best
 * value rises (for party rows, a group that gains one).
 */
export function gains(before: Coverage, after: Coverage): string[] {
  const keys: string[] = []
  for (const a of after.rows) {
    const b = before.byRow.get(a.row.key)
    if (!b || a.status === 'missing') continue
    const newGroup = (a.groups ?? []).some((g) => !(b.groups ?? []).includes(g))
    if (a.best > b.best || (a.row.scope === 'party' && newGroup)) keys.push(a.row.key)
  }
  return keys
}
