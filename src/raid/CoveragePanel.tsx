import { Fragment, useState } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { FAMILY_LABELS, isGroupedDebuff, type Coverage, type FamilyCoverage, type RowCoverage } from './coverage.ts'
import { CoverageRow, NumberedText } from './CoverageRow.tsx'
import { DebuffRow } from './DebuffRow.tsx'
import { debuffKey, type DebuffHalf } from './debuffs.ts'
import { formatValue, optionText, textColor } from './format.ts'
import { classOf, memberName, pickIcon } from './labels.ts'
import { ATTRIBUTES_KEY, attributeRows, familyKey, familyOptions, flatPowerNote, inStrip, isStripKey } from './rowText.ts'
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
  { scope: 'enemy', label: 'Debuffs' },
  { scope: 'party', label: 'Party' },
]

type Filter = 'all' | 'missing' | 'have'

const KIND_HEADINGS: Record<RowKind, { label: string; hint: string }> = {
  stat: { label: 'Stats: the largest counts', hint: 'The server lets these stack, but only the largest of each counts.' },
  family: { label: 'One of each', hint: "These won't stack: one source of each is enough." },
  single: { label: 'Other buffs', hint: 'One spell each. A second copy from another caster is wasted.' },
}

const STACKING = "Of some kinds only the strongest counts: click one to see. Of the others, the game data doesn't say whether two different debuffs add up."

const HALF_HEADINGS: Record<DebuffHalf, { label: string; hint: string }> = {
  damage: { label: 'The raid hits harder', hint: `Debuffs that raise the raid's damage on the boss. ${STACKING}` },
  weaker: { label: 'The boss is weaker', hint: `Debuffs that protect the raid. ${STACKING}` },
}

const OTHER_DEBUFFS = { label: 'Other debuffs', hint: 'One spell each.' }

/** The raid's coverage, row by row: who brings what, and what's missing or wasted. A strip tile's
 * details take the panel's place while it's selected. */
export function CoveragePanel({ data, plan, coverage, preview, highlight, onHighlight, onSelectMember }: CoveragePanelProps) {
  const [scope, setScope] = useState<RowScope>('raid')
  const [filter, setFilter] = useState<Filter>('all')

  if (isStripKey(coverage, highlight)) {
    return (
      <section className="coverage" aria-label="Coverage">
        <div className="coverage-detail-head">
          <h2 className="panel-title">Coverage</h2>
          <button type="button" className="link-button small" onClick={() => onHighlight(undefined)}>
            Back to the list
          </button>
        </div>
        <div className="coverage-detail">
          {highlight === ATTRIBUTES_KEY ? (
            <AttributesDetail data={data} plan={plan} rows={attributeRows(coverage)} onSelectMember={onSelectMember} />
          ) : highlight!.startsWith('family:') ? (
            <FamilyDetail data={data} plan={plan} family={coverage.families.find((f) => familyKey(f.family) === highlight)!} onSelectMember={onSelectMember} />
          ) : (
            <StatDetail data={data} plan={plan} rc={coverage.byRow.get(highlight!)!} note={flatPowerNote(coverage, coverage.byRow.get(highlight!)!)} onSelectMember={onSelectMember} />
          )}
        </div>
      </section>
    )
  }

  // The raid's stats are tiles in the strip under the raid; debuffs are listed by what they do.
  const listed = (r: RowCoverage) => !inStrip(r.row) && !isGroupedDebuff(r.row)
  const rows = coverage.rows.filter(
    (r) => listed(r) && r.row.scope === scope && (filter === 'all' || (filter === 'missing' ? r.status === 'missing' : r.status !== 'missing')),
  )

  const debuffs = scope === 'enemy' ? coverage.debuffs.filter((d) => filter === 'all' || (filter === 'have') === d.sources.length > 0) : []
  const marksOf = (key: string) =>
    `${preview?.adds.has(key) ? ' would-add' : ''}${preview?.doubles.has(key) ? ' would-double' : ''}${highlight === key ? ' highlighted' : ''}`

  return (
    <section className="coverage" aria-label="Coverage">
      <h2 className="panel-title">Coverage</h2>
      {preview && (
        <p className="preview-note small">
          <strong>{preview.name}</strong> would add {preview.adds.size} {preview.adds.size === 1 ? 'buff' : 'buffs'}
          {preview.doubles.size > 0 && <> and double {preview.doubles.size}</>}.
        </p>
      )}
      <div className="tabs" role="tablist">
        {TABS.map((t) => {
          const had = coverage.rows.filter((r) => listed(r) && r.row.scope === t.scope).map((r) => r.status !== 'missing')
          if (t.scope === 'enemy') had.push(...coverage.debuffs.map((d) => d.sources.length > 0))
          return (
            <button key={t.scope} type="button" role="tab" aria-selected={scope === t.scope} className={scope === t.scope ? 'active' : ''} onClick={() => setScope(t.scope)}>
              {t.label} <span className="muted small">{had.filter(Boolean).length}/{had.length}</span>
            </button>
          )
        })}
      </div>
      <hr className="panel-rule" />
      <label className="coverage-filter small muted">
        Show
        <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          <option value="all">All</option>
          <option value="missing">Missing only</option>
          <option value="have">What the raid has</option>
        </select>
      </label>
      <ul className="coverage-rows">
        {debuffs.map((dc, i) => {
          const key = debuffKey(dc.kind)
          const heading = debuffs[i - 1]?.kind.half !== dc.kind.half ? HALF_HEADINGS[dc.kind.half] : undefined
          return (
            <Fragment key={key}>
              {heading && (
                <li className="coverage-kind small muted" data-tip={heading.hint}>
                  {heading.label}
                </li>
              )}
              <DebuffRow
                data={data}
                plan={plan}
                dc={dc}
                marks={marksOf(key)}
                open={highlight === key}
                onToggle={() => onHighlight(highlight === key ? undefined : key)}
                onSelectMember={onSelectMember}
              />
            </Fragment>
          )
        })}
        {rows.map((rc, i) => {
          const key = rc.row.key
          const kind = rowKind(rc.row)
          const starts = i === 0 || (scope !== 'enemy' && rowKind(rows[i - 1]!.row) !== kind)
          const heading = starts ? (scope === 'enemy' ? OTHER_DEBUFFS : KIND_HEADINGS[kind]) : undefined
          return (
            <Fragment key={key}>
              {heading && (
                <li className="coverage-kind small muted" data-tip={heading.hint}>
                  {heading.label}
                </li>
              )}
              <CoverageRow
                data={data}
                plan={plan}
                rc={rc}
                marks={marksOf(key)}
                highlighted={highlight === key}
                onHighlight={() => onHighlight(highlight === key ? undefined : key)}
                onSelectMember={onSelectMember}
              />
            </Fragment>
          )
        })}
        {rows.length + debuffs.length === 0 && <li className="muted small">Nothing to show.</li>}
      </ul>
    </section>
  )
}

const STATE_TEXT = { counts: 'Counts', doubles: 'Doubles another', outclassed: 'Outclassed', cooldown: 'Cooldown' } as const

/** A raid stat's tile, opened: the row as in the list, then who in the raid brings it. */
function StatDetail({ data, plan, rc, note, onSelectMember }: { data: RaidFile; plan: Plan; rc: RowCoverage; note?: string; onSelectMember: (index: number) => void }) {
  return (
    <>
      <ul className="coverage-rows detail-rows">
        <CoverageRow data={data} plan={plan} rc={rc} highlighted onHighlight={() => {}} onSelectMember={onSelectMember} />
      </ul>
      {note && <p className="muted small">{note}</p>}
      <h3 className="detail-heading">In the raid</h3>
      {rc.sources.length ? (
        <ul className="detail-list">
          {[...rc.sources]
            .sort((a, b) => Number(a.state === 'cooldown') - Number(b.state === 'cooldown') || b.value - a.value)
            .map((s) => {
              const m = plan.members[s.member]!
              const cls = classOf(data, m.classId)
              return (
                <li key={`${s.member}:${s.aura.id}`}>
                  <button type="button" className="detail-member" onClick={() => onSelectMember(s.member)}>
                    <GameIcon icon={pickIcon(data, m)} name={memberName(data, m)} color={cls?.color} size={22} />
                    <span className="detail-member-text">
                      <span style={{ color: textColor(cls?.color) }}>{memberName(data, m)}</span>
                      <span className="muted small">
                        {s.aura.name}, group {m.group}
                      </span>
                    </span>
                    <span className="detail-member-value">
                      {formatValue(rc.row, s.value)}
                      <span className={`aura-state small ${s.state}`}>{STATE_TEXT[s.state]}</span>
                    </span>
                  </button>
                </li>
              )
            })}
        </ul>
      ) : (
        <p className="muted small">Nobody in the raid brings it{rc.swaps ? ' now' : ''}.</p>
      )}
    </>
  )
}

/** The Base stats tile, opened: each primary stat's row, as in the list. */
function AttributesDetail({ data, plan, rows, onSelectMember }: { data: RaidFile; plan: Plan; rows: RowCoverage[]; onSelectMember: (index: number) => void }) {
  return (
    <>
      <div className="coverage-row-head detail-title">
        <strong>Base stats</strong>
      </div>
      <p className="muted small">
        Each stat is its own buff, and they all stack: a raid wants one of each. Of each stat, only the largest counts. All
        stats raises the others by a share, the buffs included. Armor buffs add 12 to every stat on top.
      </p>
      <ul className="coverage-rows detail-rows">
        {rows.map((rc) => (
          <CoverageRow key={rc.row.key} data={data} plan={plan} rc={rc} highlighted={false} onHighlight={() => {}} onSelectMember={onSelectMember} />
        ))}
      </ul>
    </>
  )
}

/** A support track family's tile, opened: what the raid's supports pick, then every option of it. */
function FamilyDetail({ data, plan, family, onSelectMember }: { data: RaidFile; plan: Plan; family: FamilyCoverage; onSelectMember: (index: number) => void }) {
  return (
    <>
      <div className="coverage-row-head detail-title">
        <span className={`status-dot ${family.status}`} aria-label={family.status} />
        <strong>{FAMILY_LABELS[family.family]}</strong>
      </div>
      <p className="muted small">
        {family.family === 'damageTaken'
          ? "A support track family. Of some options' magic damage taken, only the strongest counts (the Debuffs tab says which). The game data doesn't say whether the rest of what they do adds up, so a second option is never marked as wasted."
          : 'A support track family: its options don’t stack, so one in the raid is enough.'}{' '}
        One support brings 4 of the 8 families.
      </p>
      <h3 className="detail-heading">In the raid</h3>
      {family.sources.length ? (
        <ul className="detail-list">
          {family.sources.map((s) => {
            const m = plan.members[s.member]!
            const cls = classOf(data, m.classId)
            return (
              <li key={`${s.member}:${s.option.talent}`}>
                <button type="button" className="detail-member" onClick={() => onSelectMember(s.member)}>
                  <GameIcon icon={s.option.icon} name={s.option.name} size={22} />
                  <span className="detail-member-text">
                    <span>{s.option.name}</span>
                    <span className="small" style={{ color: textColor(cls?.color) }}>
                      {memberName(data, m)}
                    </span>
                  </span>
                  <span className={`aura-state small ${s.doubles ? 'doubles' : s.outclassed ? 'outclassed' : 'counts'}`}>
                    {s.doubles ? 'Doubles another' : s.outclassed ? 'Outclassed' : 'Counts'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="muted small">No support in the raid picks it.</p>
      )}
      <h3 className="detail-heading">Options</h3>
      <ul className="detail-list">
        {familyOptions(data, family.family).map((o) => (
          <li key={`${o.specId}:${o.option.talent}`} className="detail-option">
            <span style={{ color: o.color }} data-tip={o.tip}>
              {o.option.name}
            </span>
            <span className="muted small"> · {o.tip}</span>
            <NumberedText text={optionText(o.option)} className="coverage-desc small muted" />
          </li>
        ))}
      </ul>
    </>
  )
}
