/** What a coverage row says about itself: its description and the auras that could fill it. */
import type { RaidAura, RaidFile } from '../data/raidFile.ts'
import type { RowCoverage } from './coverage.ts'
import { plainText, textColor } from './format.ts'
import { auraValue } from './rows.ts'

/** Where a spell's text turns from what it does for the raid to the rest. */
const TEXT_END = /\s+(?=Does not stack|In addition|Additionally|Players may only)/i

/** An aura's text, up to where it stops being about the raid; undefined when it only repeats the name. */
export function raidText(aura: RaidAura): string | undefined {
  const text = aura.text && plainText(aura.text).trim()
  if (!text || text === aura.name) return undefined
  return text.split(TEXT_END)[0]!.trim()
}

/**
 * The row's description: the text of the aura that counts, or with none in the raid, of the
 * largest the row can have. Auras whose text is just their name are passed over.
 */
export function rowDescription(rc: RowCoverage): string | undefined {
  const counting = rc.sources.find((s) => s.state === 'counts' && s.value === rc.best)?.aura
  const bySize = [...rc.row.auras].sort((a, b) => auraValue(b, rc.row) - auraValue(a, rc.row))
  for (const aura of counting ? [counting, ...bySize] : bySize) {
    const text = raidText(aura)
    if (text) return text
  }
  return undefined
}

/** A text cut into plain runs and numbers ("5%", "40", "1.5"), to show the numbers apart. */
export function splitNumbers(text: string): { text: string; number: boolean }[] {
  return text
    .split(/(\d+(?:\.\d+)?%?)/)
    .filter(Boolean)
    .map((part) => ({ text: part, number: /^\d/.test(part) }))
}

export interface RowSourceName {
  key: string
  /** An aura's name, or for a row of one aura, a class's. */
  name: string
  color?: string
  /** The class, with the specs when only some bring it. */
  tip: string
}

/**
 * What could fill the row, in the order of the class dropdown. A row of several auras lists the
 * auras, each in the colour of the class that brings it (several classes: the text colour); a row of
 * one aura lists the classes that bring it.
 */
export function rowSourceNames(data: RaidFile, rc: RowCoverage): RowSourceName[] {
  const classIndex = new Map(data.classes.map((c, i) => [c.id, i]))
  const classTip = (classId: number, specs: Set<number> | undefined) => {
    const cls = data.classes.find((c) => c.id === classId)
    if (!cls) return `Class ${classId}`
    const names = specs && cls.specs.filter((s) => specs.has(s.id)).map((s) => s.name)
    return names?.length && names.length < cls.specs.length ? `${cls.name}: ${names.join(', ')}` : cls.name
  }
  /** Each class that brings an aura, with its specs (undefined: every spec). */
  const classesOf = (aura: RaidAura) => {
    const out = new Map<number, Set<number> | undefined>()
    for (const p of aura.providers) {
      const talentSpec = p.talent !== undefined ? data.talents[p.talent]?.spec : undefined
      const specs = p.specs ?? (talentSpec !== undefined ? [talentSpec] : undefined)
      if (out.has(p.classId) && out.get(p.classId) === undefined) continue
      if (!specs) out.set(p.classId, undefined)
      else out.set(p.classId, new Set([...(out.get(p.classId) ?? []), ...specs]))
    }
    return out
  }
  const order = (classIds: Iterable<number>) => Math.min(...[...classIds].map((id) => classIndex.get(id) ?? Infinity))

  if (rc.row.auras.length === 1) {
    const classes = classesOf(rc.row.auras[0]!)
    return [...classes]
      .sort(([a], [b]) => (classIndex.get(a) ?? Infinity) - (classIndex.get(b) ?? Infinity))
      .map(([classId, specs]) => {
        const cls = data.classes.find((c) => c.id === classId)
        return { key: `c${classId}`, name: cls?.name ?? `Class ${classId}`, color: textColor(cls?.color), tip: classTip(classId, specs) }
      })
  }

  // One entry per name: an aura's ranks and copies share it.
  const byName = new Map<string, Map<number, Set<number> | undefined>>()
  for (const aura of rc.row.auras) {
    const merged = byName.get(aura.name) ?? new Map<number, Set<number> | undefined>()
    for (const [classId, specs] of classesOf(aura)) {
      const had = merged.get(classId)
      merged.set(classId, merged.has(classId) && had === undefined ? undefined : specs && new Set([...(had ?? []), ...specs]))
    }
    byName.set(aura.name, merged)
  }
  return [...byName]
    .sort(([na, a], [nb, b]) => order(a.keys()) - order(b.keys()) || na.localeCompare(nb))
    .map(([name, classes]) => {
      const ids = [...classes.keys()]
      const color = ids.length === 1 ? textColor(data.classes.find((c) => c.id === ids[0])?.color) : undefined
      return { key: `a${name}`, name, color, tip: [...classes].map(([id, specs]) => classTip(id, specs)).join('\n') }
    })
}
