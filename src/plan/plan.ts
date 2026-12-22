/**
 * A raid plan: a name and the raid's members, each a class (and its spec, once chosen) in one of
 * the raid's groups. Members have no player names: a plan is about what the raid brings. Plans live
 * in the browser's storage (`storage.ts`) and in share links (`link.ts`).
 */

/** The raid's groups: party buffs reach only the members of their own group. */
export const GROUP_COUNT = 8
export const GROUP_SIZE = 5

/** The longest plan name kept. */
export const NAME_MAX = 60

export interface Member {
  /** The class, by the data's class ID (Masterwork's too). */
  classId: number
  /** The spec, by the data's spec ID (Masterwork's too); unset until chosen. */
  specId?: number
  /** The group the member is in, 1 to `GROUP_COUNT`. */
  group: number
  /** Optional talents switched off, by talent ID: a member's optional talents are on until switched off. */
  off?: number[]
  /** Support track picks chosen by hand, by talent ID. Unset: Vanguard picks the track. */
  track?: number[]
  /**
   * Buffs chosen by hand where a member keeps only one of a set up at a time (a Witch Hunter's
   * Edicts, say), by aura ID. Unset: Vanguard picks.
   */
  buffs?: number[]
}

export interface Plan {
  id: string
  name: string
  members: Member[]
}

/** A plan ID: `p` and a few lowercase letters and digits. */
export const PLAN_ID = /^p[0-9a-z]{4,24}$/

export function newPlanId(): string {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function newPlan(name = 'New raid'): Plan {
  return { id: newPlanId(), name, members: [] }
}

/** A name trimmed and cut to `NAME_MAX`, or undefined when empty or not a string. */
export function cleanName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const name = value.trim().slice(0, NAME_MAX).trim()
  return name || undefined
}

const positiveId = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0

/** A list of IDs, sorted and without repeats, or undefined when it holds none. */
export function cleanIds(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined
  const ids = [...new Set(value.filter(positiveId))].sort((a, b) => a - b)
  return ids.length ? ids : undefined
}

/** A member read from storage or a link, or undefined when it's malformed. */
export function cleanMember(raw: unknown): Member | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const m = raw as Record<string, unknown>
  if (!positiveId(m.classId)) return undefined
  if (!Number.isInteger(m.group) || (m.group as number) < 1 || (m.group as number) > GROUP_COUNT) return undefined
  const off = cleanIds(m.off)
  const track = cleanIds(m.track)
  const buffs = cleanIds(m.buffs)
  return {
    classId: m.classId,
    ...(positiveId(m.specId) && { specId: m.specId }),
    group: m.group as number,
    ...(off && { off }),
    ...(track && { track }),
    ...(buffs && { buffs }),
  }
}

/** A plan read from storage, or undefined when it's malformed. Bad members are dropped, not the plan. */
export function cleanPlan(raw: unknown): Plan | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const p = raw as Record<string, unknown>
  if (typeof p.id !== 'string' || !PLAN_ID.test(p.id)) return undefined
  const members = (Array.isArray(p.members) ? p.members : []).map(cleanMember).filter((m) => m !== undefined)
  return { id: p.id, name: cleanName(p.name) ?? 'Raid', members }
}
