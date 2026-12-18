import { describe, expect, it } from 'vitest'
import type { Member, Plan } from '../plan/plan.ts'
import { addMember, fitToData, groupsOf, moveMember, removeMember } from './members.ts'

const m = (classId: number, group: number): Member => ({ classId, group })
const plan = (members: Member[]): Plan => ({ id: 'ptest1', name: 'T', members })

describe('raid groups', () => {
  it('lists each group in slot order', () => {
    const groups = groupsOf(plan([m(1, 2), m(2, 1), m(3, 2)]))
    expect(groups).toHaveLength(8)
    expect(groups[1]?.map((p) => p.member.classId)).toEqual([1, 3])
    expect(groups[0]?.map((p) => p.index)).toEqual([1])
  })

  it('adds to a group with room, and not to a full one', () => {
    const full = plan([1, 2, 3, 4, 5].map((c) => m(c, 1)))
    expect(addMember(full, m(9, 1))).toBeUndefined()
    expect(addMember(full, m(9, 2))?.index).toBe(5)
  })

  it('swaps with the member in the slot dropped on', () => {
    const p = plan([m(1, 1), m(2, 3)])
    const { plan: moved, index } = moveMember(p, 0, 3, 0)
    expect(moved.members).toEqual([m(2, 1), m(1, 3)])
    expect(index).toBe(1)
  })

  it('moves to the end of a group when the slot is empty', () => {
    const p = plan([m(1, 1), m(2, 2), m(3, 2)])
    const { plan: moved, index } = moveMember(p, 0, 2, 4)
    expect(groupsOf(moved)[1]?.map((x) => x.member.classId)).toEqual([2, 3, 1])
    expect(moved.members[index]).toEqual(m(1, 2))
  })

  it("doesn't move into a full group's empty slot, which can't exist, or onto itself", () => {
    const p = plan([m(1, 1)])
    expect(moveMember(p, 0, 1, 0).plan).toBe(p)
  })

  it('removes a member', () => {
    expect(removeMember(plan([m(1, 1), m(2, 1)]), 0).members).toEqual([m(2, 1)])
  })
})

describe('fitting a plan to the data', () => {
  const data = { classes: [{ id: 1, specs: [{ id: 10 }] }, { id: 2, specs: [] }] } as unknown as Parameters<typeof fitToData>[1]

  it('keeps a plan that fits as it is', () => {
    const p = plan([{ classId: 1, specId: 10, group: 1 }, m(2, 2)])
    expect(fitToData(p, data)).toBe(p)
  })

  it('drops unknown classes and overflow, and forgets unknown specs', () => {
    const p = plan([m(9, 1), { classId: 1, specId: 99, group: 1 }, ...[1, 2, 1, 2, 1, 2].map((c) => m(c, 2)), m(1, 9)])
    expect(fitToData(p, data).members).toEqual([m(1, 1), ...[1, 2, 1, 2, 1].map((c) => m(c, 2)).slice(0, 5)])
  })
})
