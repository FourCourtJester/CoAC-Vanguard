/**
 * A raid plan: a name and the raid's members, each a character of a class and spec in one of the
 * raid's groups. Plans live in the browser's storage (`storage.ts`) and in share links (`link.ts`).
 */

/** The raid's groups: party buffs reach only the members of their own group. */
export const GROUP_COUNT = 8
export const GROUP_SIZE = 5

/** The longest plan or member name kept. */
export const NAME_MAX = 60

export interface Member {
  name: string
  /** The class, by Masterwork's class ID. */
  classId: number
  /** The spec, by Masterwork's spec ID; unset until chosen. */
  specId?: number
  /** The group the member is in, 1 to `GROUP_COUNT`. */
  group: number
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

/** A member read from storage or a link, or undefined when it's malformed. */
export function cleanMember(raw: unknown): Member | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const m = raw as Record<string, unknown>
  const name = cleanName(m.name)
  if (!name || !positiveId(m.classId)) return undefined
  if (!Number.isInteger(m.group) || (m.group as number) < 1 || (m.group as number) > GROUP_COUNT) return undefined
  return {
    name,
    classId: m.classId,
    ...(positiveId(m.specId) && { specId: m.specId }),
    group: m.group as number,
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
