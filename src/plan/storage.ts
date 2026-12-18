/**
 * Saved plans, as Masterwork keeps its characters: the list and the plan last shown are kept in the
 * browser's local storage, so Vanguard reopens on it. There's no server: a plan leaves the browser
 * only as a share link.
 */
import { cleanPlan, type Plan } from './plan.ts'

export interface PlanStore {
  plans: Plan[]
  /** The plan shown; the first one when unset or gone. */
  activeId?: string
}

const KEY = 'vanguard-plans'

export const EMPTY_STORE: PlanStore = { plans: [] }

/** Reads a stored list, dropping anything malformed rather than failing. */
export function parseStore(text: string | null): PlanStore {
  if (!text) return EMPTY_STORE
  try {
    const raw = JSON.parse(text) as { plans?: unknown; activeId?: unknown }
    const seen = new Set<string>()
    const plans = (Array.isArray(raw.plans) ? raw.plans : [])
      .map(cleanPlan)
      .filter((p): p is Plan => p !== undefined && !seen.has(p.id) && Boolean(seen.add(p.id)))
    const activeId = typeof raw.activeId === 'string' && seen.has(raw.activeId) ? raw.activeId : undefined
    return { plans, ...(activeId && { activeId }) }
  } catch {
    return EMPTY_STORE
  }
}

export function loadStore(): PlanStore {
  try {
    return parseStore(localStorage.getItem(KEY))
  } catch {
    return EMPTY_STORE // storage unavailable (a private window)
  }
}

export function saveStore(store: PlanStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    // Not kept: Vanguard still works for this visit.
  }
}

export function activePlan(store: PlanStore): Plan | undefined {
  return store.plans.find((p) => p.id === store.activeId) ?? store.plans[0]
}

/** Adds the plan, or replaces the one with its ID, and shows it. */
export function upsertPlan(store: PlanStore, plan: Plan): PlanStore {
  const exists = store.plans.some((p) => p.id === plan.id)
  return {
    plans: exists ? store.plans.map((p) => (p.id === plan.id ? plan : p)) : [...store.plans, plan],
    activeId: plan.id,
  }
}

export function removePlan(store: PlanStore, id: string): PlanStore {
  const plans = store.plans.filter((p) => p.id !== id)
  return { plans, ...(store.activeId !== id && store.activeId && { activeId: store.activeId }) }
}
