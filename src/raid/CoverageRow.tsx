import { Fragment } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { textLines } from '../ui/textLines.ts'
import type { RowCoverage, Source, Swap } from './coverage.ts'
import { formatValue, uptimeText } from './format.ts'
import { classOf, memberName, pickName } from './labels.ts'
import { rowDescription, rowSourceNames, splitNumbers } from './rowText.ts'

const STATE_TEXT = { counts: 'counts', doubles: 'doubles another', outclassed: 'outclassed', cooldown: 'cooldown' } as const

/** Someone in the raid who brings a row, and the line about it in the icon's tooltip. */
export interface IconSource {
  /** The member's index in `plan.members`. */
  member: number
  state: Source['state']
  text: string
}

/** The sources by their members' class, in the raid's order: one icon a class. */
function classSources(plan: Plan, all: IconSource[]): { classId: number; sources: IconSource[] }[] {
  const out = new Map<number, IconSource[]>()
  for (const s of all) {
    const classId = plan.members[s.member]!.classId
    out.set(classId, [...(out.get(classId) ?? []), s])
  }
  return [...out].map(([classId, sources]) => ({ classId, sources }))
}

/** An icon for each class in the raid that brings a row; a click selects the member. */
export function ClassIcons({ data, plan, sources: all, onSelectMember }: { data: RaidFile; plan: Plan; sources: IconSource[]; onSelectMember: (index: number) => void }) {
  if (!all.length) return null
  return (
    <span className="coverage-classes">
      {classSources(plan, all).map(({ classId, sources }) => {
        const cls = classOf(data, classId)
        const counts = sources.find((s) => s.state === 'counts')
        return (
          <button
            key={classId}
            type="button"
            className={`source ${counts ? 'counts' : sources[0]!.state}`}
            onClick={() => onSelectMember((counts ?? sources[0]!).member)}
            aria-label={cls?.name}
            data-tip={[cls?.name ?? '', ...sources.map((s) => s.text)].join('\n')}
          >
            <GameIcon icon={cls?.icon} name={cls?.name ?? ''} color={cls?.color} size={18} />
          </button>
        )
      })}
    </span>
  )
}

/** A text with its numbers picked out, line by line when it has several. */
export function NumberedText({ text, className }: { text: string; className?: string }) {
  const numbered = (line: string) => splitNumbers(line).map((part, i) => (part.number ? <span key={i} className="num">{part.text}</span> : part.text))
  const lines = textLines(text)
  return (
    <span className={className}>
      {lines.length === 1
        ? numbered(text)
        : lines.map((line, i) => (
            <span key={i} className={`text-${line.kind}`}>
              {numbered(line.text)}
            </span>
          ))}
    </span>
  )
}

/**
 * Under a missing row's name: someone in the raid could bring it by switching a buff it keeps one
 * of. A click opens that member, where the buff is chosen.
 */
function SwapHint({ data, plan, swaps, onSelectMember }: { data: RaidFile; plan: Plan; swaps: Swap[]; onSelectMember: (index: number) => void }) {
  const { member, aura, instead } = swaps[0]!
  const others = swaps.length - 1
  const line = (s: Swap) => `${memberName(data, plan.members[s.member]!)}: ${s.aura.name} instead of ${s.instead.name}`
  return (
    <button
      type="button"
      className="swap-hint small"
      onClick={() => onSelectMember(member)}
      data-tip={['They keep only one of these up at a time.', ...swaps.map(line), '', 'Click to choose it under One at a time.'].join('\n')}
    >
      Your {pickName(data, plan.members[member]!)} can bring {aura.name} instead of {instead.name}
      {others > 0 && `, and ${others} ${others === 1 ? 'other' : 'others'} could switch too`}.
    </button>
  )
}

export interface CoverageRowProps {
  data: RaidFile
  plan: Plan
  rc: RowCoverage
  /** Extra classes: would-add, would-double, highlighted. */
  marks?: string
  highlighted: boolean
  onHighlight: () => void
  onSelectMember: (index: number) => void
}

/**
 * One row of coverage: its status, the classes in the raid that bring it, its name and value; then
 * what it does, who in the raid could switch to it, and every aura (or class) that could bring it.
 */
export function CoverageRow({ data, plan, rc, marks = '', highlighted, onHighlight, onSelectMember }: CoverageRowProps) {
  const description = rowDescription(rc)
  const counting = rc.sources.find((s) => s.state === 'counts')
  const uptime = counting && uptimeText(counting.aura)
  return (
    <li className={`coverage-row ${rc.status}${marks}`}>
      <div className="coverage-row-head">
        <span className={`status-dot ${rc.status}`} aria-label={rc.status} />
        <ClassIcons
          data={data}
          plan={plan}
          sources={rc.sources.map((s) => ({
            member: s.member,
            state: s.state,
            text: `${memberName(data, plan.members[s.member]!)}: ${s.aura.name} ${formatValue(rc.row, s.value)} (${STATE_TEXT[s.state]})`,
          }))}
          onSelectMember={onSelectMember}
        />
        <button type="button" className="coverage-row-main" onClick={onHighlight} aria-pressed={highlighted}>
          <span className="coverage-title">{rc.row.title}</span>
          {rc.status !== 'missing' && <span className="coverage-value">{formatValue(rc.row, rc.best)}</span>}
          {rc.groups && <span className="coverage-groups small muted">G{rc.groups.join(', G')}</span>}
        </button>
      </div>
      {uptime && <span className="coverage-uptime small">{uptime}</span>}
      {description && <NumberedText text={description} className="coverage-desc small muted" />}
      {rc.swaps && <SwapHint data={data} plan={plan} swaps={rc.swaps} onSelectMember={onSelectMember} />}
      <span className="coverage-names small">
        {rowSourceNames(data, rc).map((n, i) => (
          <Fragment key={n.key}>
            {i > 0 && <span className="muted">, </span>}
            <span style={{ color: n.color }} data-tip={n.tip}>
              {n.name}
            </span>
          </Fragment>
        ))}
      </span>
    </li>
  )
}
