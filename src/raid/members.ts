/**
 * The raid's groups as slots, and placing, moving and removing members. A group's members fill its
 * slots in the order they're listed in the plan, so a member's slot is its place among its group's
 * members.
 */
import type { RaidFile } from '../data/raidFile.ts'
import { GROUP_COUNT, GROUP_SIZE, type Member, type Plan } from '../plan/plan.ts'

/** A member and its index in `plan.members`. */
export interface Placed {
  member: Member
  index: number
}

/** Each group's members, in slot order: `GROUP_COUNT` lists of up to `GROUP_SIZE`. */
export function groupsOf(plan: Plan): Placed[][] {
  const groups: Placed[][] = Array.from({ length: GROUP_COUNT }, () => [])
  plan.members.forEach((member, index) => groups[member.group - 1]?.push({ member, index }))
  return groups
}

/**
 * The plan as the data can show it: drops members whose class isn't in the data and members past
 * a full group, and forgets a spec the class doesn't have. A link or an old plan can hold either.
 * Returns the same plan when nothing changes.
 */
export function fitToData(plan: Plan, data: Pick<RaidFile, 'classes'>): Plan {
  const counts = new Map<number, number>()
  const members: Member[] = []
  let changed = false
  for (const m of plan.members) {
    const cls = data.classes.find((c) => c.id === m.classId)
    const taken = counts.get(m.group) ?? 0
    if (!cls || taken >= GROUP_SIZE || m.group < 1 || m.group > GROUP_COUNT) {
      changed = true
      continue
    }
    counts.set(m.group, taken + 1)
    if (m.specId !== undefined && !cls.specs.some((s) => s.id === m.specId)) {
      changed = true
      members.push({ classId: m.classId, group: m.group })
    } else {
      members.push(m)
    }
  }
  return changed ? { ...plan, members } : plan
}

export function groupIsFull(plan: Plan, group: number): boolean {
  return plan.members.filter((m) => m.group === group).length >= GROUP_SIZE
}

/** A plan and the index of the member just placed or moved, to keep it selected. */
export interface Placement {
  plan: Plan
  index: number
}

/** Adds a member to the end of its group, or undefined when the group is full. */
export function addMember(plan: Plan, member: Member): Placement | undefined {
  if (groupIsFull(plan, member.group)) return undefined
  return { plan: { ...plan, members: [...plan.members, member] }, index: plan.members.length }
}

/**
 * Moves the member at `from` to a slot. A slot that holds another member swaps the two, groups
 * and places; an empty slot moves the member to the end of that group.
 */
export function moveMember(plan: Plan, from: number, group: number, slot: number): Placement {
  const moving = plan.members[from]
  if (!moving) return { plan, index: from }
  const occupant = groupsOf(plan)[group - 1]?.[slot]
  if (occupant?.index === from) return { plan, index: from }
  if (occupant) {
    const members = [...plan.members]
    members[from] = { ...occupant.member, group: moving.group }
    members[occupant.index] = { ...moving, group }
    return { plan: { ...plan, members }, index: occupant.index }
  }
  if (moving.group !== group && groupIsFull(plan, group)) return { plan, index: from }
  const members = plan.members.filter((_, i) => i !== from)
  members.push({ ...moving, group })
  return { plan: { ...plan, members }, index: members.length - 1 }
}

export function removeMember(plan: Plan, index: number): Plan {
  return { ...plan, members: plan.members.filter((_, i) => i !== index) }
}

export function updateMember(plan: Plan, index: number, member: Member): Plan {
  return { ...plan, members: plan.members.map((m, i) => (i === index ? member : m)) }
}
