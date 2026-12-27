/** What a coverage row says about itself: its description and the auras that could fill it. */
import type { RaidAura, RaidFile, TrackFamily, TrackOption } from '../data/raidFile.ts'
import type { Coverage, RowCoverage } from './coverage.ts'
import { effectText, isPercentType, namesEffect } from './effectText.ts'
import { plainText, textColor } from './format.ts'
import { ATTRIBUTES, auraValue, isCooldown, rowKind, STAT_LABELS, type Row } from './rows.ts'
import { boostNote, includedNote, type KitAura } from './strengthen.ts'

/** Whether a row raises a primary stat for the raid: these share one strip tile, Base stats. */
export const isAttributeRow = (row: Row) => row.scope === 'raid' && row.attribute !== undefined

/**
 * Whether the coverage strip shows a row as a tile of its own: a raid stat the server's groups count
 * only the largest of. Rows tied only by a largest-only aura type (resistances, say) stay in the side
 * panel, and the primary stats share the Base stats tile.
 */
export const isStripRow = (row: Row) => row.scope === 'raid' && rowKind(row) === 'stat' && row.sameEffectGroups.length > 0 && !isAttributeRow(row)

/** Whether the strip shows a row: as a tile of its own, or in Base stats. The side list leaves these out. */
export const inStrip = (row: Row) => isStripRow(row) || isAttributeRow(row)

/** The rows the coverage strip shows as tiles: the raid's stats, the largest of each counting. */
export function stripRows(coverage: Coverage): RowCoverage[] {
  return coverage.rows.filter((r) => isStripRow(r.row))
}

/**
 * For the percent attack power row: the flat attack power the raid has besides, whose rows are in the
 * side list. "Missing" in the one says nothing about the other, and they stack.
 */
export function flatPowerNote(coverage: Coverage, rc: RowCoverage): string | undefined {
  if (rc.row.scope !== 'raid' || rc.row.title !== STAT_LABELS.MOD_ATTACK_POWER_PCT) return undefined
  const flat = coverage.rows.filter((r) => r.row.scope === 'raid' && r.row.category === 'attackPower' && r.status !== 'missing')
  if (!flat.length) return undefined
  const has = flat.map((r) => `${r.best} from ${r.sources.find((s) => s.state === 'counts')!.aura.name}`)
  return `Flat attack power is a separate buff that stacks with this one: the raid has ${has.join(' and ')}.`
}

/** The key the Base stats tile highlights with. */
export const ATTRIBUTES_KEY = 'attributes'

/** The rows in the Base stats tile, in the character sheet's order. */
export function attributeRows(coverage: Coverage): RowCoverage[] {
  return coverage.rows.filter((r) => isAttributeRow(r.row)).sort((a, b) => ATTRIBUTES.indexOf(a.row.attribute!) - ATTRIBUTES.indexOf(b.row.attribute!))
}

/** The key a family's tile highlights with, beside the rows' keys. */
export const familyKey = (family: TrackFamily) => `family:${family}`

/** Whether a highlight key is one of the strip's tiles: a family, a raid stat or Base stats. */
export function isStripKey(coverage: Coverage, key: string | undefined): boolean {
  if (!key) return false
  if (key.startsWith('family:') || key === ATTRIBUTES_KEY) return true
  const rc = coverage.byRow.get(key)
  return rc !== undefined && isStripRow(rc.row)
}

export interface FamilyOption {
  classId: number
  specId: number
  option: TrackOption
  color?: string
  /** The class and the support spec. */
  tip: string
}

/** Every support track option of a family, in the class dropdown's order. */
export function familyOptions(data: RaidFile, family: TrackFamily): FamilyOption[] {
  return data.classes.flatMap((cls) =>
    cls.specs.flatMap((spec) =>
      (spec.track ?? []).flatMap((tier) =>
        tier.options
          .filter((option) => option.family === family)
          .map((option) => ({ classId: cls.id, specId: spec.id, option, color: textColor(cls.color), tip: `${cls.name}: ${spec.name}` })),
      ),
    ),
  )
}

/** Where a spell's text turns from what it does for the raid to the rest. */
const TEXT_END = /\s+(?=Does not stack|In addition|Additionally|Players may only)/i

/** The game's own text for an aura; undefined when it only repeats the name. */
function gameText(aura: RaidAura): string | undefined {
  const text = aura.text && plainText(aura.text).trim()
  return text && text !== aura.name ? text : undefined
}

/** An aura's text in full, for its tooltip: the game's, or what its effects do, then the talents that strengthen it. */
export const auraText = (data: RaidFile, aura: KitAura): string | undefined =>
  [gameText(aura) ?? effectText(aura), boostNote(data, aura)].filter(Boolean).join('\n') || undefined

/** Whether a text gives the value an aura has in a row. A value a script sets (0) can't be looked for. */
function givesValue(text: string, aura: RaidAura, row: Row): boolean {
  const value = auraValue(aura, row)
  if (value === 0) return true
  const effect = aura.effects.find((e) => Math.abs(e.value) === value)
  // "Unable to critically strike", "cannot be healed": all of it, without the number.
  if (value >= 100 && /unable|cannot|prevent|guaranteed/i.test(text)) return true
  const percent = effect && isPercentType(effect.auraName) ? '%' : ''
  return new RegExp(`(?<![\\d.])${String(value).replace('.', '\\.')}${percent}(?![\\d])`).test(text)
}

/**
 * An aura's text for a row, up to where it stops being about the raid. What its effects do comes
 * first when the game's text is about something else ("Deals Nature Damage", for a slow).
 */
export function raidText(aura: RaidAura, row: Row): string | undefined {
  const text = gameText(aura)?.split(TEXT_END)[0]!.trim()
  if (!text) return effectText(aura)
  if (givesValue(text, aura, row) || namesEffect(text, aura)) return text
  return [effectText(aura), text].filter(Boolean).join(' ')
}

/**
 * The row's description: the text of the aura that counts, or with none in the raid, of the
 * largest the row can have, those that don't do what its title says and cooldowns last. Of equals,
 * one the game has a full text for comes first. A number raised by a talent says so.
 */
export function rowDescription(rc: RowCoverage): string | undefined {
  const { row } = rc
  const counting: KitAura | undefined = rc.sources.find((s) => s.state === 'counts' && s.value === rc.best)?.aura
  const unclear = (a: RaidAura) => {
    const text = gameText(a)
    return Number(!text || !givesValue(text, a, row))
  }
  const offTitle = (a: RaidAura) => Number(row.category !== undefined && !a.effects.some((e) => e.category === row.category))
  const bySize = [...row.auras].sort(
    (a, b) => offTitle(a) - offTitle(b) || Number(isCooldown(a, row)) - Number(isCooldown(b, row)) || auraValue(b, row) - auraValue(a, row) || unclear(a) - unclear(b),
  )
  for (const aura of counting ? [counting, ...bySize] : bySize) {
    const text = raidText(aura, row)
    if (text) return [text, includedNote(aura)].filter(Boolean).join(' ')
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
export function rowSourceNames(data: RaidFile, rc: { row: Pick<Row, 'auras'> }): RowSourceName[] {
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
