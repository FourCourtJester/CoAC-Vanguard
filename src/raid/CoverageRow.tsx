import { Fragment } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import type { RowCoverage, Source } from './coverage.ts'
import { formatValue } from './format.ts'
import { classOf, memberName } from './labels.ts'
import { rowDescription, rowSourceNames, splitNumbers } from './rowText.ts'

const STATE_TEXT = { counts: 'counts', doubles: 'doubles another', outclassed: 'outclassed', cooldown: 'cooldown' } as const

/** The row's sources by their members' class, in the raid's order: one icon a class. */
function classSources(plan: Plan, rc: RowCoverage): { classId: number; sources: Source[] }[] {
  const out = new Map<number, Source[]>()
  for (const s of rc.sources) {
    const classId = plan.members[s.member]!.classId
    out.set(classId, [...(out.get(classId) ?? []), s])
  }
  return [...out].map(([classId, sources]) => ({ classId, sources }))
}

/** A text with its numbers picked out. */
export function NumberedText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className}>
      {splitNumbers(text).map((part, i) => (part.number ? <span key={i} className="num">{part.text}</span> : part.text))}
    </span>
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
 * what it does and every aura (or class) that could bring it.
 */
export function CoverageRow({ data, plan, rc, marks = '', highlighted, onHighlight, onSelectMember }: CoverageRowProps) {
  const byClass = classSources(plan, rc)
  const description = rowDescription(rc)
  return (
    <li className={`coverage-row ${rc.status}${marks}`}>
      <div className="coverage-row-head">
        <span className={`status-dot ${rc.status}`} aria-label={rc.status} />
        {byClass.length > 0 && (
          <span className="coverage-classes">
            {byClass.map(({ classId, sources }) => {
              const cls = classOf(data, classId)
              const counts = sources.find((s) => s.state === 'counts')
              const tip = [
                cls?.name ?? '',
                ...sources.map((s) => `${memberName(data, plan.members[s.member]!)}: ${s.aura.name} ${formatValue(rc.row, s.value)} (${STATE_TEXT[s.state]})`),
              ].join('\n')
              return (
                <button
                  key={classId}
                  type="button"
                  className={`source ${counts ? 'counts' : sources[0]!.state}`}
                  onClick={() => onSelectMember((counts ?? sources[0]!).member)}
                  aria-label={cls?.name}
                  data-tip={tip}
                >
                  <GameIcon icon={cls?.icon} name={cls?.name ?? ''} color={cls?.color} size={18} />
                </button>
              )
            })}
          </span>
        )}
        <button type="button" className="coverage-row-main" onClick={onHighlight} aria-pressed={highlighted}>
          <span className="coverage-title">{rc.row.title}</span>
          {rc.status !== 'missing' && <span className="coverage-value">{formatValue(rc.row, rc.best)}</span>}
          {rc.groups && <span className="coverage-groups small muted">G{rc.groups.join(', G')}</span>}
        </button>
      </div>
      {description && <NumberedText text={description} className="coverage-desc small muted" />}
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
