/**
 * A plan as a share link, after Masterwork's: the page's address with the plan in a query string
 * after `#/?`, so opening the link imports the plan.
 *
 *   i  the plan's ID, so a plan shared back replaces its own copy rather than adding another
 *   n  the plan's name
 *   m  one member, repeated: `group:class:spec:kit`, spec empty when unset. The kit, when the member
 *      has one, is dot-separated: `x<talent>` for an optional talent switched off, `t<talent>` for
 *      a support track pick made by hand, `b<aura>` for a buff picked by hand where the member keeps
 *      only one of a set. Anything else there (a player name, in early links) is ignored.
 */
import { cleanMember, cleanName, newPlanId, PLAN_ID, type Member, type Plan } from './plan.ts'

/** A plan as a share link's query string (see `parsePlan`). */
export function serializePlan(plan: Plan): string {
  const parts = [`i=${plan.id}`, `n=${encodeURIComponent(plan.name)}`]
  for (const m of plan.members) {
    const kit = [...(m.off ?? []).map((id) => `x${id}`), ...(m.track ?? []).map((id) => `t${id}`), ...(m.buffs ?? []).map((id) => `b${id}`)]
    parts.push(`m=${m.group}:${m.classId}:${m.specId ?? ''}${kit.length ? `:${kit.join('.')}` : ''}`)
  }
  return parts.join('&')
}

function parseMember(text: string): Member | undefined {
  const m = /^(\d+):(\d+):(\d*)(?::(.*))?$/s.exec(text)
  if (!m) return undefined
  const tokens = (m[4] ?? '').split('.')
  const ids = (prefix: 'x' | 't' | 'b') => tokens.filter((t) => t[0] === prefix && /^\d+$/.test(t.slice(1))).map((t) => Number(t.slice(1)))
  return cleanMember({
    group: Number(m[1]),
    classId: Number(m[2]),
    ...(m[3] && { specId: Number(m[3]) }),
    off: ids('x'),
    track: ids('t'),
    buffs: ids('b'),
  })
}

/** The plan in a share link's query, or undefined when it holds none. A plan with no ID gets a new one. */
export function parsePlan(params: URLSearchParams): Plan | undefined {
  if (!params.has('n') && !params.has('m')) return undefined
  const id = params.get('i')
  const members = params
    .getAll('m')
    .map(parseMember)
    .filter((m) => m !== undefined)
  return {
    id: id && PLAN_ID.test(id) ? id : newPlanId(),
    name: cleanName(params.get('n')) ?? 'Shared raid',
    members,
  }
}

/** The query of a share link, a pasted address or a bare query string, or undefined when it has none. */
export function linkQuery(text: string): URLSearchParams | undefined {
  const trimmed = text.trim()
  if (!trimmed) return undefined
  const hash = trimmed.indexOf('#')
  const fromHash = hash >= 0 ? trimmed.slice(hash + 1) : trimmed
  const query = fromHash.indexOf('?')
  const params = new URLSearchParams(query >= 0 ? fromHash.slice(query + 1) : fromHash)
  return params.has('n') || params.has('m') ? params : undefined
}

/** The plan in a pasted link, or undefined when it has none. */
export function planFromLink(text: string): Plan | undefined {
  const params = linkQuery(text)
  return params ? parsePlan(params) : undefined
}

/** The share link for a plan, on the page at `href`. */
export function planLink(plan: Plan, href: string): string {
  const url = new URL(href)
  url.hash = `#/?${serializePlan(plan)}`
  return url.toString()
}
