/**
 * What a member brings: the auras its class and spec always have, the optional talents that bring
 * more (on until switched off, one of an either-or pair), and a support's track.
 */
import type { RaidAura, RaidFile, RaidProvider, RaidTalent, TrackOption, TrackTier } from '../data/raidFile.ts'
import type { Member } from '../plan/plan.ts'

export interface OptionalTalent {
  talent: RaidTalent
  auras: RaidAura[]
}

export interface Kit {
  always: RaidAura[]
  optional: OptionalTalent[]
  /** A support spec's track; empty for every other spec. */
  track: TrackTier[]
}

type How = { how: 'always' } | { how: 'optional'; talent: RaidTalent } | { how: 'track'; talent: RaidTalent } | { how: 'none' }

/** How a provider gives a member an aura. */
function howProvided(data: RaidFile, member: Member, p: RaidProvider): How {
  if (p.classId !== member.classId) return { how: 'none' }
  if (p.specs) {
    if (member.specId === undefined || !p.specs.includes(member.specId)) return { how: 'none' }
  }
  if (p.talent === undefined) return { how: 'always' }
  const talent = data.talents[p.talent]
  if (!talent) return { how: 'always' }
  if (talent.choiceGroup !== undefined) return talent.spec === member.specId ? { how: 'track', talent } : { how: 'none' }
  if (talent.spec !== undefined && talent.spec !== member.specId) return { how: 'none' }
  if (talent.automatic || (member.specId !== undefined && talent.signature?.includes(member.specId))) return { how: 'always' }
  return { how: 'optional', talent }
}

export function kitOf(data: RaidFile, member: Member): Kit {
  const always: RaidAura[] = []
  const optional = new Map<number, OptionalTalent>()
  for (const aura of data.auras) {
    const hows = aura.providers.map((p) => howProvided(data, member, p))
    if (hows.some((h) => h.how === 'always')) {
      always.push(aura)
      continue
    }
    for (const h of hows) {
      if (h.how !== 'optional') continue
      const entry = optional.get(h.talent.id) ?? { talent: h.talent, auras: [] }
      if (!entry.auras.includes(aura)) entry.auras.push(aura)
      optional.set(h.talent.id, entry)
    }
  }
  const spec = data.classes.find((c) => c.id === member.classId)?.specs.find((s) => s.id === member.specId)
  return {
    always,
    optional: [...optional.values()].sort((a, b) => a.talent.name.localeCompare(b.talent.name)),
    track: spec?.track ?? [],
  }
}

/** Track options by talent, built once per data file. */
const optionCache = new WeakMap<RaidFile, Map<number, TrackOption>>()
export function trackOption(data: RaidFile, talentId: number): TrackOption | undefined {
  let options = optionCache.get(data)
  if (!options) {
    options = new Map(data.classes.flatMap((c) => c.specs.flatMap((s) => (s.track ?? []).flatMap((t) => t.options.map((o) => [o.talent, o] as const)))))
    optionCache.set(data, options)
  }
  return options.get(talentId)
}

/** Either-or partners, by talent, built once per data file. */
const partnerCache = new WeakMap<RaidFile, Map<number, number>>()
export function partnerOf(data: RaidFile, talentId: number): number | undefined {
  let partners = partnerCache.get(data)
  if (!partners) {
    partners = new Map((data.choices ?? []).flatMap(([a, b]) => [[a, b] as const, [b, a] as const]))
    partnerCache.set(data, partners)
  }
  return partners.get(talentId)
}

/**
 * Whether a member has an optional talent: on unless switched off. Of an either-or pair that are
 * both optional and both on, only the first in the data counts.
 */
export function talentOn(data: RaidFile, member: Member, kit: Kit, talentId: number): boolean {
  const off = member.off ?? []
  if (off.includes(talentId)) return false
  const partner = partnerOf(data, talentId)
  if (partner === undefined || off.includes(partner) || !kit.optional.some((o) => o.talent.id === partner)) return true
  return (data.choices ?? []).some(([first]) => first === talentId)
}

/** The auras a track option brings (none when the data has no aura for it). */
export function optionAuras(data: RaidFile, talentId: number): RaidAura[] {
  return data.auras.filter((a) => a.providers.some((p) => p.talent === talentId))
}

/** The auras a member brings with its optional talents and the given track picks. */
export function activeAuras(data: RaidFile, member: Member, kit: Kit, trackPicks: number[]): RaidAura[] {
  const auras = new Set(kit.always)
  for (const o of kit.optional) if (talentOn(data, member, kit, o.talent.id)) for (const a of o.auras) auras.add(a)
  for (const pick of trackPicks) for (const a of optionAuras(data, pick)) auras.add(a)
  return [...auras]
}

/**
 * The optional talents in order, an either-or pair together: both when both add to the raid,
 * else the one that does with its partner's name.
 */
export function talentGroups(data: RaidFile, optional: OptionalTalent[]): { talents: OptionalTalent[]; partner?: RaidTalent }[] {
  const byId = new Map(optional.map((o) => [o.talent.id, o]))
  const placed = new Set<number>()
  const out: { talents: OptionalTalent[]; partner?: RaidTalent }[] = []
  for (const o of optional) {
    if (placed.has(o.talent.id)) continue
    placed.add(o.talent.id)
    const partnerId = partnerOf(data, o.talent.id)
    const other = partnerId !== undefined ? byId.get(partnerId) : undefined
    if (other) {
      placed.add(other.talent.id)
      out.push({ talents: [o, other] })
    } else out.push({ talents: [o], partner: partnerId !== undefined ? data.talents[partnerId] : undefined })
  }
  return out
}
