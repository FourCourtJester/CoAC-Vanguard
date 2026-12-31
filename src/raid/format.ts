/** Words for coverage: values, and what a member's aura does for the raid. */
import type { RaidAura, RaidFile, TrackFamily, TrackOption } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { rowsOf, type Coverage } from './coverage.ts'
import { sharesStrongest } from './debuffs.ts'
import { memberName } from './labels.ts'
import { isPercent, rowsOfAura, type Row } from './rows.ts'

/** Spell text without the game's colour codes (|cAARRGGBB ... |r). */
export function plainText(text: string): string {
  return text.replace(/\|c[0-9a-f]{8}|\|r/gi, '')
}

/** A time in ms as the game writes it: 15 sec, 1 min, 5 min. */
export function formatTime(ms: number): string {
  const sec = Math.round(ms / 1000)
  return sec >= 60 && sec % 60 === 0 ? `${sec / 60} min` : `${sec} sec`
}

/** "10 sec every 5 min", for a buff that can't be kept up. */
export function uptimeText(aura: RaidAura): string | undefined {
  return aura.cooldown !== undefined && aura.duration !== undefined ? `${formatTime(aura.duration)} every ${formatTime(aura.cooldown)}` : undefined
}

/** Families the server has no group for: that an option is in none says nothing about it. */
const UNGROUPED = new Set<TrackFamily>(['raidCooldown', 'damageTaken'])

/** What a track option does, for its tooltip. */
export function optionText(option: TrackOption): string {
  const lines = option.spells.map((sp) => {
    const cd = sp.cooldown ? ` (${formatTime(sp.cooldown)} cooldown)` : ''
    return `${plainText(sp.text)}${cd}`
  })
  if (option.familyGroup === undefined && option.family && !UNGROUPED.has(option.family)) {
    lines.push("The server leaves it out of its family's group, so it stacks with the others.")
  }
  return lines.join('\n\n') || option.name
}

export function formatValue(row: Row, value: number): string {
  return isPercent(row) ? `${value}%` : String(value)
}

export type AuraState = { state: 'off' | 'counts' | 'doubles' | 'outclassed' | 'cooldown' | 'shared'; text: string; row?: Row }

/**
 * What a member's aura does for the raid right now, and the row it does it in: its own, unless only
 * another it fills counts it. A debuff of which only the strongest counts says so when the raid has
 * another: which one that is depends on stacks and on what's up.
 */
export function auraState(data: RaidFile, plan: Plan, coverage: Coverage, member: number, aura: RaidAura): AuraState {
  const filled = rowsOfAura(rowsOf(data), aura.id)
  const sourceIn = (r: Row | undefined) => r && coverage.byRow.get(r.key)?.sources.find((s) => s.member === member && s.aura.id === aura.id)
  const row = filled.find((r) => sourceIn(r)?.state === 'counts') ?? filled[0]
  const rc = row && coverage.byRow.get(row.key)
  const source = sourceIn(row)
  if (!row || !rc || !source) return { state: 'off', text: 'Not counted', row }
  const group = plan.members[member]?.group
  const counting = rc.sources.find(
    (s) => s.state === 'counts' && s.member !== member && (row.scope !== 'party' || plan.members[s.member]?.group === group),
  )
  const other = counting ? memberName(data, plan.members[counting.member]!) : 'another member'
  switch (source.state) {
    case 'counts':
      if (sharesStrongest(coverage.debuffs, aura)) return { state: 'shared', text: 'Only the strongest counts', row }
      return { state: 'counts', text: row.scope === 'party' ? `Counts for group ${group}` : 'Counts', row }
    case 'cooldown':
      return { state: 'cooldown', text: 'Cooldown', row }
    case 'doubles':
      return { state: 'doubles', text: `Doubles ${other}`, row }
    case 'outclassed':
      return { state: 'outclassed', text: `Outclassed by ${other} (${formatValue(row, rc.best)})`, row }
  }
}

/**
 * A class colour for small text on the dark panels: the darkest (Barbarian, Bloodmage, Witch
 * Hunter) are mixed toward white so they stay readable, the rest are kept as they are.
 */
export function textColor(hex: string | undefined): string | undefined {
  const m = hex && /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return hex
  const [r, g, b] = [m[1]!, m[2]!, m[3]!].map((c) => {
    const v = parseInt(c, 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance < 0.15 ? `color-mix(in srgb, ${hex} 60%, white)` : hex
}
