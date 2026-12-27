import type { RaidFile } from '../data/raidFile.ts'
import type { Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { FAMILY_LABELS, FAMILY_SHORT, type Coverage, type RowCoverage } from './coverage.ts'
import type { Preview } from './CoveragePanel.tsx'
import { formatValue } from './format.ts'
import { memberName, pickName } from './labels.ts'
import { ATTRIBUTES_KEY, attributeRows, familyKey, flatPowerNote, rowDescription, stripRows } from './rowText.ts'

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
 * The Base stats tile's state: amber when a source in any of its rows is wasted, else green with
 * all of them, partly lit with some and unlit with none.
 */
function attributesStatus(rows: Coverage['rows']): 'missing' | 'partial' | 'covered' | 'redundant' {
  if (rows.some((r) => r.status === 'redundant')) return 'redundant'
  const had = rows.filter((r) => r.status !== 'missing').length
  return had === 0 ? 'missing' : had === rows.length ? 'covered' : 'partial'
}

/**
 * Coverage at a glance, under the raid: a tile for each support track family and each raid stat,
 * and one for the base stats, lit when the raid has it, amber when a source is wasted. A tile opens its details in the side panel.
 */
export function CoverageStrip({ data, plan, coverage, preview, highlight, onHighlight }: CoverageStripProps) {
  const stats = stripRows(coverage)
  const attributes = attributeRows(coverage)
  const attributesHad = attributes.filter((r) => r.status !== 'missing').length
  const attributesState = attributesStatus(attributes)
  const familiesHad = coverage.families.filter((f) => f.status !== 'missing').length
  const statsHad = stats.filter((r) => r.status !== 'missing').length + (attributes.length && attributesHad === attributes.length ? 1 : 0)
  const statTiles = stats.length + (attributes.length ? 1 : 0)
  const marks = (key: string) =>
    `${preview?.adds.has(key) ? ' would-add' : ''}${preview?.doubles.has(key) ? ' would-double' : ''}${highlight === key ? ' highlighted' : ''}`
  /** A tile of several rows: it would add if the preview raises any, and double if it only doubles. */
  const attributeMarks = (keys: string[]) => {
    const adds = keys.some((k) => preview?.adds.has(k))
    const doubles = !adds && keys.some((k) => preview?.doubles.has(k))
    return `${adds ? ' would-add' : ''}${doubles ? ' would-double' : ''}${highlight === ATTRIBUTES_KEY ? ' highlighted' : ''}`
  }
  /** "your Seraphim Sun Cleric can switch to Greater Devotion of Emperors", for a missing row someone could bring. */
  const swapText = (rc: RowCoverage) => {
    const swap = rc.swaps?.[0]
    return swap && `your ${pickName(data, plan.members[swap.member]!)} can switch to ${swap.aura.name}`
  }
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
            <strong>{statsHad}</strong>/{statTiles}
          </span>
        </span>
        <div className="strip-tiles" style={{ gridTemplateColumns: `repeat(${statTiles}, minmax(0, 1fr))` }}>
          {stats.map((rc) => {
            const key = rc.row.key
            const description = rowDescription(rc)
            const swap = swapText(rc)
            const flat = flatPowerNote(coverage, rc)
            const tip = [rc.row.title, ...(description ? [description] : []), ...(swap ? [`Missing: ${swap}.`] : []), ...(flat ? [flat] : []), '', 'Click for the details.'].join('\n')
            return (
              <button key={key} type="button" className={`strip-tile ${rc.status}${marks(key)}`} onClick={() => toggle(key)} aria-pressed={highlight === key} data-tip={tip}>
                <span className="strip-tile-text">
                  <span className="strip-tile-name">{rc.row.title}</span>
                  <span className="strip-tile-sub">{rc.status !== 'missing' ? formatValue(rc.row, rc.best) : rc.sources.length ? 'Cooldown' : STATUS_TEXT.missing}</span>
                </span>
              </button>
            )
          })}
          {attributes.length > 0 && (
            <button
              type="button"
              className={`strip-tile ${attributesState}${attributeMarks(attributes.map((r) => r.row.key))}`}
              onClick={() => toggle(ATTRIBUTES_KEY)}
              aria-pressed={highlight === ATTRIBUTES_KEY}
              data-tip={[
                'Base stats: each is its own buff, and they all stack. Of each, only the largest counts. Armor buffs add 12 to every stat on top.',
                '',
                ...attributes.map((rc) => {
                  const counting = rc.sources.find((s) => s.state === 'counts')
                  const swap = swapText(rc)
                  return `${rc.row.title}: ${counting ? `${formatValue(rc.row, rc.best)}, ${counting.aura.name}${rc.status === 'redundant' ? ' (doubled up)' : ''}` : `${STATUS_TEXT.missing}${swap ? `, but ${swap}` : ''}`}`
                }),
                '',
                'Click for the details.',
              ].join('\n')}
            >
              <span className="strip-tile-text">
                <span className="strip-tile-name">Base stats</span>
                <span className="strip-tile-sub">{attributesHad === 0 ? STATUS_TEXT.missing : `${attributesHad} of ${attributes.length}`}</span>
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
