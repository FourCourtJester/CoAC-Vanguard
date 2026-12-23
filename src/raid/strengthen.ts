/** Auras as a member's talents make them: 20% stronger with Devotee, say. */
import type { RaidAura, RaidBoost, RaidEffect, RaidFile, RaidTalent } from '../data/raidFile.ts'
import { effectText, isPercentType } from './effectText.ts'

/** An aura as one member brings it. */
export interface KitAura extends RaidAura {
  /** The member's talents that its values and text include. */
  strengthened?: { talent: RaidTalent; boost: RaidBoost }[]
}

/** The game's amounts are whole numbers: 25% more than 10% is 12%. */
function boosted(value: number, boosts: RaidBoost[]): number {
  const flat = boosts.reduce((n, b) => n + (b.flat ?? 0), 0)
  const pct = boosts.reduce((n, b) => n + (b.pct ?? 0), 0)
  return Math.trunc(((value + flat) * (100 + pct)) / 100)
}

/** An amount as a text gives it, apart from longer numbers: 5% isn't in 15% or 5.5%. */
function amountIn(e: RaidEffect): RegExp {
  const percent = isPercentType(e.auraName) ? '%' : '(?!%)'
  return new RegExp(`(?<![\\d.])${String(Math.abs(e.value)).replace('.', '\\.')}(?![\\d]|\\.\\d)${percent}`, 'g')
}

/** The game's text with the new amounts for the old; undefined when it doesn't give each old one just once. */
function boostedText(text: string, before: RaidEffect[], after: RaidEffect[]): string | undefined {
  const swaps = new Map<string, { find: RegExp; to: string }>()
  before.forEach((e, i) => {
    const now = after[i]!
    if (now.value === e.value) return
    const find = amountIn(e)
    swaps.set(find.source, { find, to: `${Math.abs(now.value)}${isPercentType(e.auraName) ? '%' : ''}` })
  })
  const edits: { at: number; length: number; to: string }[] = []
  for (const { find, to } of swaps.values()) {
    const found = [...text.matchAll(find)]
    if (found.length !== 1) return undefined
    edits.push({ at: found[0]!.index, length: found[0]![0].length, to })
  }
  return edits.sort((a, b) => b.at - a.at).reduce((t, e) => t.slice(0, e.at) + e.to + t.slice(e.at + e.length), text)
}

/** An aura with some of its boosts at work; the aura itself when there are none. */
export function strengthen(data: RaidFile, aura: RaidAura, boosts: RaidBoost[]): KitAura {
  if (!boosts.length) return aura
  const effects = aura.effects.map((e, i) => ({ ...e, value: boosted(e.value, boosts.filter((b) => b.effects.includes(i))) }))
  const { text: gameText, ...rest } = aura
  const strong: KitAura = { ...rest, effects, strengthened: boosts.map((boost) => ({ talent: data.talents[boost.talent]!, boost })) }
  const text = gameText && (boostedText(gameText, aura.effects, effects) ?? (effectText(strong) ? undefined : gameText))
  return text ? { ...strong, text } : strong
}

/** What a boost adds: "20%", or "5" for a fixed amount. */
export const boostSize = (b: RaidBoost) => (b.pct !== undefined ? `${b.pct}%` : String(Math.abs(b.flat ?? 0)))

/** The talents an aura's amounts include, in words; undefined when they include none. */
export const includedNote = (aura: KitAura): string | undefined =>
  aura.strengthened?.length ? `Includes ${aura.strengthened.map((s) => `${boostSize(s.boost)} from ${s.talent.name}`).join(' and ')}.` : undefined

/** The talents an aura's amounts include, else the ones they'd be higher with; undefined when no talent strengthens it. */
export function boostNote(data: RaidFile, aura: KitAura): string | undefined {
  const included = includedNote(aura)
  if (included) return included
  const notes = (aura.boosts ?? []).map((b) => `${b.pct !== undefined ? `${boostSize(b)} stronger` : `Stronger by ${boostSize(b)}`} with ${data.talents[b.talent]!.name}`)
  return notes.length ? `${notes.join(', ')}.` : undefined
}
