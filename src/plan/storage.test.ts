import { describe, expect, it } from 'vitest'
import { activePlan, EMPTY_STORE, parseStore, removePlan, upsertPlan } from './storage.ts'
import type { Plan } from './plan.ts'

const a: Plan = { id: 'paaaa1', name: 'A', members: [] }
const b: Plan = { id: 'pbbbb2', name: 'B', members: [{ name: 'X', classId: 1, group: 2 }] }

describe('plan storage', () => {
  it('reads what it writes', () => {
    const store = upsertPlan(upsertPlan(EMPTY_STORE, a), b)
    expect(parseStore(JSON.stringify(store))).toEqual({ plans: [a, b], activeId: b.id })
  })

  it('survives junk', () => {
    expect(parseStore('not json')).toEqual(EMPTY_STORE)
    expect(parseStore(null)).toEqual(EMPTY_STORE)
    expect(parseStore(JSON.stringify({ plans: [{ id: 'bad' }, a, a], activeId: 'gone' }))).toEqual({ plans: [a] })
  })

  it('replaces a plan with the same ID rather than adding it again', () => {
    const store = upsertPlan(upsertPlan(EMPTY_STORE, a), { ...a, name: 'A2' })
    expect(store.plans).toEqual([{ ...a, name: 'A2' }])
  })

  it('shows the first plan when the active one is removed', () => {
    const store = removePlan(upsertPlan(upsertPlan(EMPTY_STORE, a), b), b.id)
    expect(store.activeId).toBeUndefined()
    expect(activePlan(store)).toEqual(a)
  })
})
