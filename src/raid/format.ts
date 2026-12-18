/** Words for coverage: values, and what a member's aura does for the raid. */
import type { RaidAura, RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { rowsOf, type Coverage } from './coverage.ts'
import { memberName } from './labels.ts'
import { isPercent, type Row } from './rows.ts'

export function formatValue(row: Row, value: number): string {
  return isPercent(row) ? `${value}%` : String(value)
}

export type AuraState = { state: 'off' | 'counts' | 'doubles' | 'outclassed'; text: string }

/** What a member's aura does for the raid right now. */
export function auraState(data: RaidFile, plan: Plan, coverage: Coverage, member: number, aura: RaidAura): AuraState {
  const row = rowsOf(data).byAura.get(aura.id)
  const rc = row && coverage.byRow.get(row.key)
  const source = rc?.sources.find((s) => s.member === member && s.aura.id === aura.id)
  if (!row || !rc || !source) return { state: 'off', text: 'Not counted' }
  const group = plan.members[member]?.group
  const counting = rc.sources.find(
    (s) => s.state === 'counts' && s.member !== member && (row.scope !== 'party' || plan.members[s.member]?.group === group),
  )
  const other = counting ? memberName(data, plan.members[counting.member]!) : 'another member'
  switch (source.state) {
    case 'counts':
      return { state: 'counts', text: row.scope === 'party' ? `Counts for group ${group}` : 'Counts' }
    case 'doubles':
      return { state: 'doubles', text: `Doubles ${other}` }
    case 'outclassed':
      return { state: 'outclassed', text: `Outclassed by ${other} (${formatValue(row, rc.best)})` }
  }
}
