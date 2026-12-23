/**
 * The raid's groups as slots, and placing, moving and removing members. A group is always sorted by
 * role, tanks first, and members of one role keep the order they're listed in the plan. The sorting
 * is only in how groups are read: the plan's own order, which links and storage keep, stays as it is.
 */
import type { RaidFile } from '../data/raidFile.ts'
import { GROUP_COUNT, GROUP_SIZE, type Member, type Plan } from '../plan/plan.ts'
import { roleOf, ROLES } from './labels.ts'

/** A member and its index in `plan.members`. */
export interface Placed {
  member: Member
  index: number
}

/** A member's place in its group's order: its role's place in `ROLES`, or last with no spec yet. */
function roleRank(data: RaidFile, member: Member): number {
  const role = roleOf(data, member)
  return role ? ROLES.indexOf(role) : ROLES.length
}

/** Each group's members, in slot order: `GROUP_COUNT` lists of up to `GROUP_SIZE`. */
export function groupsOf(data: RaidFile, plan: Plan): Placed[][] {
  const groups: Placed[][] = Array.from({ length: GROUP_COUNT }, () => [])
  plan.members.forEach((member, index) => groups[member.group - 1]?.push({ member, index }))
  for (const group of groups) group.sort((a, b) => roleRank(data, a.member) - roleRank(data, b.member))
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
 * and places; an empty slot moves the member to the end of its role in that group. Within a group,
 * only members of the same role can swap, as the group stays sorted by role.
 */
export function moveMember(data: RaidFile, plan: Plan, from: number, group: number, slot: number): Placement {
  const moving = plan.members[from]
  if (!moving) return { plan, index: from }
  const occupant = groupsOf(data, plan)[group - 1]?.[slot]
  if (occupant?.index === from) return { plan, index: from }
  if (occupant) {
    if (moving.group === group && roleRank(data, moving) !== roleRank(data, occupant.member)) return { plan, index: from }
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
