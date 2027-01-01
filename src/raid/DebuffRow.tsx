import { Fragment } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { ClassIcons, NumberedText } from './CoverageRow.tsx'
import { debuffOptions, debuffText, debuffTime, debuffValue, strongestNote, type DebuffCoverage, type DebuffOption } from './debuffs.ts'
import { memberName } from './labels.ts'
import { rowSourceNames } from './rowText.ts'

/** How many of the raid's debuffs a closed line names; opened, it lists them all. */
const NAMED = 4

export interface DebuffRowProps {
  data: RaidFile
  plan: Plan
  dc: DebuffCoverage
  /** Extra classes: would-add, highlighted. */
  marks?: string
  /** Opened: every debuff that does it is listed. */
  open: boolean
  onToggle: () => void
  onSelectMember: (index: number) => void
}

/**
 * What a debuff can do to the boss, on one line: whether the raid has it, from whom, and how much.
 * Opened, it lists every debuff that does it, the raid's own first.
 */
export function DebuffRow({ data, plan, dc, marks = '', open, onToggle, onSelectMember }: DebuffRowProps) {
  const { kind, sources } = dc
  const status = sources.length ? 'covered' : 'missing'
  const options = debuffOptions(data.auras, dc)
  const inRaid = options.filter((o) => o.members.length > 0)
  const others = options.filter((o) => o.members.length === 0)
  return (
    <li className={`coverage-row ${status}${marks}`}>
      <div className="coverage-row-head">
        <span className={`status-dot ${status}`} aria-label={status} />
        <button type="button" className="coverage-row-main" onClick={onToggle} aria-expanded={open}>
          <span className="coverage-title">{kind.title}</span>
          {dc.best > 0 && <span className="coverage-value">{debuffValue(kind, dc.best)}</span>}
        </button>
      </div>
      {!open && (
        <span className="coverage-desc small muted">
          {inRaid.length === 0
            ? kind.hint
            : inRaid.slice(0, NAMED).map((o, i) => (
                <Fragment key={o.aura.id}>
                  {i > 0 && ', '}
                  <span style={{ color: nameColor(data, o) }}>{o.aura.name}</span> <span>{amountAndTime(dc, o)}</span>
                </Fragment>
              ))}
          {inRaid.length > NAMED && ` and ${inRaid.length - NAMED} more`}
        </span>
      )}
      {open && (
        <div className="debuff-options">
          <span className="small muted">{[kind.hint, strongestNote(kind, data.auras)].filter(Boolean).join(' ')}</span>
          <OptionList data={data} plan={plan} dc={dc} heading="In the raid" options={inRaid} onSelectMember={onSelectMember} />
          <OptionList data={data} plan={plan} dc={dc} heading={inRaid.length ? 'Could also bring it' : 'Could bring it'} options={others} onSelectMember={onSelectMember} />
        </div>
      )}
    </li>
  )
}

/** "15% for 10 sec": so that a large one that barely lasts doesn't pass for a lasting one. */
const amountAndTime = (dc: DebuffCoverage, o: DebuffOption) =>
  [debuffValue(dc.kind, o.amount), debuffTime(o.aura) && `for ${debuffTime(o.aura)}`].filter(Boolean).join(' ')

/** The colour of the class that brings it; none when several do. */
function nameColor(data: RaidFile, o: DebuffOption): string | undefined {
  const classes = rowSourceNames(data, { row: { auras: [o.aura] } })
  return classes.length === 1 ? classes[0]!.color : undefined
}

interface OptionListProps extends Pick<DebuffRowProps, 'data' | 'plan' | 'dc' | 'onSelectMember'> {
  heading: string
  options: DebuffOption[]
}

function OptionList({ data, plan, dc, heading, options, onSelectMember }: OptionListProps) {
  if (!options.length) return null
  return (
    <>
      <h3 className="detail-heading">{heading}</h3>
      <ul className="detail-list">
        {options.map((o) => (
          <li key={o.aura.id} className="detail-option">
            <span className="debuff-option-head">
              <ClassIcons
                data={data}
                plan={plan}
                sources={o.members.map((member) => ({ member, state: 'counts', text: memberName(data, plan.members[member]!) }))}
                onSelectMember={onSelectMember}
              />
              <span style={{ color: nameColor(data, o) }}>{o.aura.name}</span>
              <span className="coverage-value">{debuffValue(dc.kind, o.amount)}</span>
            </span>
            <span className="small debuff-option-classes">
              {rowSourceNames(data, { row: { auras: [o.aura] } }).map((c, i) => (
                <Fragment key={c.key}>
                  {i > 0 && <span className="muted">, </span>}
                  <span style={{ color: c.color }}>{c.tip}</span>
                </Fragment>
              ))}
            </span>
            <NumberedText text={debuffText(data, o.aura)} className="coverage-desc small muted" />
          </li>
        ))}
      </ul>
    </>
  )
}
