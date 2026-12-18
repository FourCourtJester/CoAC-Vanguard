/** Names and icons for members and palette entries. */
import type { RaidClass, RaidFile, RaidSpec } from '../data/raidFile.ts'
import type { Member } from '../plan/plan.ts'

/** A class, and a spec of it when one is chosen: what the palette offers and a slot holds. */
export interface Pick {
  classId: number
  specId?: number
}

export function classOf(data: RaidFile, classId: number): RaidClass | undefined {
  return data.classes.find((c) => c.id === classId)
}

export function specOf(data: RaidFile, pick: Pick): RaidSpec | undefined {
  return pick.specId === undefined ? undefined : classOf(data, pick.classId)?.specs.find((s) => s.id === pick.specId)
}

/** "Grovekeeper Primalist", or "Primalist" with no spec. */
export function pickName(data: RaidFile, pick: Pick): string {
  const cls = classOf(data, pick.classId)
  const spec = specOf(data, pick)
  return [spec?.name, cls?.name ?? 'Unknown class'].filter(Boolean).join(' ')
}

/** "Grovekeeper Primalist (G2)". */
export function memberName(data: RaidFile, member: Member): string {
  return `${pickName(data, member)} (G${member.group})`
}

export function pickIcon(data: RaidFile, pick: Pick): string | undefined {
  return specOf(data, pick)?.icon ?? classOf(data, pick.classId)?.icon
}

export function isSupport(data: RaidFile, pick: Pick): boolean {
  return Boolean(specOf(data, pick)?.track?.length)
}
