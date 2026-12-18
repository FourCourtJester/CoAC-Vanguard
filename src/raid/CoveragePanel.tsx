import { Fragment, useState } from 'react'
import type { RaidAura, RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { FAMILY_LABELS, FAMILY_SHORT, type Coverage } from './coverage.ts'
import { formatValue, optionText, textColor } from './format.ts'
import { classOf, memberName, pickIcon } from './labels.ts'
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

/** The colour of the class that brings an aura, when one class does; several classes keep the text colour. */
function auraColor(data: RaidFile, aura: RaidAura): string | undefined {
  const classes = new Set(aura.providers.map((p) => p.classId))
  return classes.size === 1 ? textColor(classOf(data, [...classes][0]!)?.color) : undefined
}

/** A row's auras, one per name (ranks and copies share one), as the row's detail lists them. */
function namedAuras(auras: RaidAura[]): RaidAura[] {
  const seen = new Set<string>()
  return auras.filter((a) => !seen.has(a.name) && seen.add(a.name))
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
          return (
            <Fragment key={key}>
              {heading && (
                <li className="coverage-kind small muted" data-tip={heading.hint}>
                  {heading.label}
                </li>
              )}
              <li className={`coverage-row ${rc.status}${marks}`}>
                <button
                  type="button"
                  className="coverage-row-main"
                  onClick={() => onHighlight(highlight === key ? undefined : key)}
                  data-tip={`${rc.row.title}\n${rc.row.detail}\n\nClick to show which specs bring it.`}
                >
                  <span className={`status-dot ${rc.status}`} aria-label={rc.status} />
                  <span className="coverage-title" style={rc.row.auras.length === 1 ? { color: auraColor(data, rc.row.auras[0]!) } : undefined}>
                    {rc.row.title}
                  </span>
                  {rc.status !== 'missing' && <span className="coverage-value">{formatValue(rc.row, rc.best)}</span>}
                  {rc.groups && <span className="coverage-groups small muted">G{rc.groups.join(', G')}</span>}
                </button>
                {rc.row.auras.length > 1 && rc.row.detail !== rc.row.title && (
                  <span className="coverage-detail small muted">
                    {namedAuras(rc.row.auras).map((a, n) => (
                      <Fragment key={a.id}>
                        {n > 0 && ', '}
                        <span style={{ color: auraColor(data, a) }}>{a.name}</span>
                      </Fragment>
                    ))}
                  </span>
                )}
                {rc.sources.length > 0 && (
                  <span className="coverage-sources">
                    {rc.sources.map((s) => {
                      const m = plan.members[s.member]!
                      return (
                        <button
                          key={`${s.member}:${s.aura.id}`}
                          type="button"
                          className={`source ${s.state}`}
                          onClick={() => onSelectMember(s.member)}
                          data-tip={`${memberName(data, m)}: ${s.aura.name} ${formatValue(rc.row, s.value)} (${s.state === 'counts' ? 'counts' : s.state === 'doubles' ? 'doubles another' : 'outclassed'})`}
                        >
                          <GameIcon icon={pickIcon(data, m)} name={memberName(data, m)} color={classOf(data, m.classId)?.color} size={20} />
                        </button>
                      )
                    })}
                  </span>
                )}
              </li>
            </Fragment>
          )
        })}
        {rows.length === 0 && <li className="muted small">Nothing to show.</li>}
      </ul>
    </section>
  )
}
