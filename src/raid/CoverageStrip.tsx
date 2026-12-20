import type { RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { FAMILY_LABELS, FAMILY_SHORT, type Coverage } from './coverage.ts'
import type { Preview } from './CoveragePanel.tsx'
import { formatValue } from './format.ts'
import { memberName } from './labels.ts'
import { familyKey, rowDescription, stripRows } from './rowText.ts'

export interface CoverageStripProps {
  data: RaidFile
  plan: Plan
  coverage: Coverage
  preview?: Preview
  highlight?: string
  onHighlight: (key: string | undefined) => void
}

const STATUS_TEXT = { missing: 'Missing', covered: 'Covered', redundant: 'Doubled up' } as const

/**
 * Coverage at a glance, under the raid: a tile for each support track family and each raid stat,
 * lit when the raid has it, amber when a source is wasted. A tile opens its details in the side panel.
 */
export function CoverageStrip({ data, plan, coverage, preview, highlight, onHighlight }: CoverageStripProps) {
  const stats = stripRows(coverage)
  const familiesHad = coverage.families.filter((f) => f.status !== 'missing').length
  const statsHad = stats.filter((r) => r.status !== 'missing').length
  const marks = (key: string) =>
    `${preview?.adds.has(key) ? ' would-add' : ''}${preview?.doubles.has(key) ? ' would-double' : ''}${highlight === key ? ' highlighted' : ''}`
  const toggle = (key: string) => onHighlight(highlight === key ? undefined : key)

  return (
    <section className="strip panel" aria-label="Coverage at a glance">
      <div className="strip-row">
        <span className="strip-label" data-tip="The support track: one support brings 4 of these 8, two can bring them all.">
          <span>Support</span>
          <span>
            <strong>{familiesHad}</strong>/{coverage.families.length}
          </span>
        </span>
        <div className="strip-tiles" style={{ gridTemplateColumns: `repeat(${coverage.families.length}, minmax(0, 1fr))` }}>
          {coverage.families.map((f) => {
            const key = familyKey(f.family)
            const pick = f.sources[0]
            const tip = [
              FAMILY_LABELS[f.family],
              ...(f.sources.length
                ? f.sources.map((s) => `${memberName(data, plan.members[s.member]!)}: ${s.option.name}${s.doubles ? ' (doubles another)' : s.outclassed ? ' (outclassed)' : ''}`)
                : ['No support picks it.']),
              '',
              'Click for the details.',
            ].join('\n')
            return (
              <button key={key} type="button" className={`strip-tile ${f.status}${marks(key)}`} onClick={() => toggle(key)} aria-pressed={highlight === key} data-tip={tip}>
                {pick && <GameIcon icon={pick.option.icon} name={pick.option.name} size={22} />}
                <span className="strip-tile-text">
                  <span className="strip-tile-name">{FAMILY_SHORT[f.family]}</span>
                  <span className="strip-tile-sub">{pick ? pick.option.name : STATUS_TEXT.missing}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="strip-row">
        <span className="strip-label" data-tip="The server lets these stack, but only the largest of each counts.">
          <span>Stats</span>
          <span>
            <strong>{statsHad}</strong>/{stats.length}
          </span>
        </span>
        <div className="strip-tiles" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
          {stats.map((rc) => {
            const key = rc.row.key
            const description = rowDescription(rc)
            const tip = [rc.row.title, ...(description ? [description] : []), '', 'Click for the details.'].join('\n')
            return (
              <button key={key} type="button" className={`strip-tile ${rc.status}${marks(key)}`} onClick={() => toggle(key)} aria-pressed={highlight === key} data-tip={tip}>
                <span className="strip-tile-text">
                  <span className="strip-tile-name">{rc.row.title}</span>
                  <span className="strip-tile-sub">{rc.status === 'missing' ? STATUS_TEXT.missing : formatValue(rc.row, rc.best)}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
