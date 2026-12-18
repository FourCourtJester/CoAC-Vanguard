import { Fragment, useState } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { FAMILY_LABELS, FAMILY_SHORT, type Coverage, type RowCoverage, type Source } from './coverage.ts'
import { formatValue, optionText } from './format.ts'
import { classOf, memberName } from './labels.ts'
import { rowDescription, rowSourceNames, splitNumbers } from './rowText.ts'
import { rowKind, type RowKind, type RowScope } from './rows.ts'

export interface Preview {
  name: string
  /** Rows the previewed entry would fill or raise. */
  adds: Set<string>
  /** Rows where it would only double or be outclassed. */
  doubles: Set<string>
}

export interface CoveragePanelProps {
  data: RaidFile
  plan: Plan
  coverage: Coverage
  preview?: Preview
  highlight?: string
  onHighlight: (key: string | undefined) => void
  onSelectMember: (index: number) => void
}

const TABS: { scope: RowScope; label: string }[] = [
  { scope: 'raid', label: 'Raid' },
  { scope: 'party', label: 'Party' },
  { scope: 'enemy', label: 'Debuffs' },
]

type Filter = 'all' | 'missing' | 'have'

const KIND_HEADINGS: Record<RowKind, { label: string; hint: string }> = {
  stat: { label: 'Stats: the largest counts', hint: 'The server lets these stack, but only the largest of each counts.' },
  family: { label: 'Families: one of each', hint: "These won't stack: one source of each is enough." },
  single: { label: 'Other buffs', hint: 'One spell each. A second copy from another caster is wasted.' },
}

const STATE_TEXT = { counts: 'counts', doubles: 'doubles another', outclassed: 'outclassed' } as const

/** The row's sources by their members' class, in the raid's order: one icon a class. */
function classSources(plan: Plan, rc: RowCoverage): { classId: number; sources: Source[] }[] {
  const out = new Map<number, Source[]>()
  for (const s of rc.sources) {
    const classId = plan.members[s.member]!.classId
    out.set(classId, [...(out.get(classId) ?? []), s])
  }
  return [...out].map(([classId, sources]) => ({ classId, sources }))
}

/** The row's description, its numbers picked out. */
function RowDescription({ rc }: { rc: RowCoverage }) {
  const text = rowDescription(rc)
  if (!text) return null
  return (
    <span className="coverage-desc small muted">
      {splitNumbers(text).map((part, i) => (part.number ? <span key={i} className="num">{part.text}</span> : part.text))}
    </span>
  )
}

/** The raid's coverage, row by row: who brings what, and what's missing or wasted. */
export function CoveragePanel({ data, plan, coverage, preview, highlight, onHighlight, onSelectMember }: CoveragePanelProps) {
  const [scope, setScope] = useState<RowScope>('raid')
  const [filter, setFilter] = useState<Filter>('all')

  const have = coverage.families.filter((f) => f.status !== 'missing').length

  const rows = coverage.rows.filter(
    (r) => r.row.scope === scope && (filter === 'all' || (filter === 'missing' ? r.status === 'missing' : r.status !== 'missing')),
  )

  return (
    <section className="coverage" aria-label="Coverage">
      <h2 className="panel-title">Coverage</h2>
      <div className="coverage-track">
        <p className="small">
          Support track: <strong>{have}</strong> of {coverage.families.length} families
          {have < coverage.families.length && <span className="muted"> (two supports can bring them all)</span>}
        </p>
        <ul className="families">
          {coverage.families.map((f) => (
            <li
              key={f.family}
              className={`family ${f.status}${preview?.adds.has(`family:${f.family}`) ? ' would-add' : ''}`}
              data-tip={
                `${FAMILY_LABELS[f.family]}\n` +
                (f.sources.length
                  ? f.sources
                      .map((s) => `${memberName(data, plan.members[s.member]!)}: ${s.option.name}${s.doubles ? ' (doubles another)' : s.outclassed ? ' (outclassed)' : ''}\n${optionText(s.option)}`)
                      .join('\n\n')
                  : 'No support picks it.')
              }
            >
              <span className={`status-dot ${f.status}`} aria-label={f.status} />
              <span className="family-name small">
                {FAMILY_SHORT[f.family]}
              </span>
              <span className="family-sources">
                {f.sources.map((s) => (
                  <button key={`${s.member}:${s.option.talent}`} type="button" className={`source${s.doubles || s.outclassed ? ' doubles' : ''}`} onClick={() => onSelectMember(s.member)} aria-label={s.option.name}>
                    <GameIcon icon={s.option.icon} name={s.option.name} size={18} />
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {preview && (
        <p className="preview-note small">
          <strong>{preview.name}</strong> would add {preview.adds.size} {preview.adds.size === 1 ? 'buff' : 'buffs'}
          {preview.doubles.size > 0 && <> and double {preview.doubles.size}</>}.
        </p>
      )}
      <div className="tabs" role="tablist">
        {TABS.map((t) => {
          const all = coverage.rows.filter((r) => r.row.scope === t.scope)
          const have = all.filter((r) => r.status !== 'missing').length
          return (
            <button key={t.scope} type="button" role="tab" aria-selected={scope === t.scope} className={scope === t.scope ? 'active' : ''} onClick={() => setScope(t.scope)}>
              {t.label} <span className="muted small">{have}/{all.length}</span>
            </button>
          )
        })}
      </div>
      <label className="coverage-filter small muted">
        Show{' '}
        <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          <option value="all">All</option>
          <option value="missing">Missing only</option>
          <option value="have">What the raid has</option>
        </select>
      </label>
      <ul className="coverage-rows">
        {rows.map((rc, i) => {
          const key = rc.row.key
          const kind = rowKind(rc.row)
          const heading = i === 0 || rowKind(rows[i - 1]!.row) !== kind ? KIND_HEADINGS[kind] : undefined
          const marks = `${preview?.adds.has(key) ? ' would-add' : ''}${preview?.doubles.has(key) ? ' would-double' : ''}${highlight === key ? ' highlighted' : ''}`
          const byClass = classSources(plan, rc)
          return (
            <Fragment key={key}>
              {heading && (
                <li className="coverage-kind small muted" data-tip={heading.hint}>
                  {heading.label}
                </li>
              )}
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
                  <button
                    type="button"
                    className="coverage-row-main"
                    onClick={() => onHighlight(highlight === key ? undefined : key)}
                    aria-pressed={highlight === key}
                  >
                    <span className="coverage-title">{rc.row.title}</span>
                    {rc.status !== 'missing' && <span className="coverage-value">{formatValue(rc.row, rc.best)}</span>}
                    {rc.groups && <span className="coverage-groups small muted">G{rc.groups.join(', G')}</span>}
                  </button>
                </div>
                <RowDescription rc={rc} />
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
            </Fragment>
          )
        })}
        {rows.length === 0 && <li className="muted small">Nothing to show.</li>}
      </ul>
    </section>
  )
}
