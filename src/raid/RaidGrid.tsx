import { useState } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import { GROUP_COUNT, GROUP_SIZE, type Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { PanelVideo } from '../ui/PanelVideo.tsx'
import type { Coverage } from './coverage.ts'
import { isOurDrag, readDrag, startDrag, type Drag } from './dnd.ts'
import { classOf, isSupport, pickIcon, pickName, specOf } from './labels.ts'
import { textColor } from './format.ts'
import { groupsOf } from './members.ts'

export interface RaidGridProps {
  data: RaidFile
  plan: Plan
  coverage: Coverage
  selected?: number
  armed: boolean
  /** A slot was clicked: the member in it, or the empty slot's group. */
  onSlotClick: (group: number, index: number | undefined) => void
  onDrop: (drag: Drag, group: number, slot: number) => void
}

/** The raid's 8 groups of 5. */
export function RaidGrid({ data, plan, coverage, selected, armed, onSlotClick, onDrop }: RaidGridProps) {
  const groups = groupsOf(plan)
  const [over, setOver] = useState<string>()
  const supports = plan.members.filter((m) => isSupport(data, m)).length

  // Party buffs that reach each group.
  const partyBuffs = new Map<number, string[]>()
  for (const row of coverage.rows)
    if (row.row.scope === 'party') for (const g of row.groups ?? []) partyBuffs.set(g, [...(partyBuffs.get(g) ?? []), row.row.title])

  return (
    <section className="raid panel" aria-label="Raid groups">
      <PanelVideo />
      <div className="raid-head">
        <h2 className="panel-title">Raid</h2>
        <span className="raid-count">
          <strong>{plan.members.length}</strong> / {GROUP_COUNT * GROUP_SIZE}
        </span>
        <span className={`raid-supports${supports < 2 ? ' short' : ''}`} data-tip="Supports bring the support track: two cover all of it.">
          Supports <strong>{supports}</strong>
        </span>
        {armed && <span className="muted small">Click an empty slot to place.</span>}
      </div>
      <div className="raid-groups">
        {groups.map((members, g) => {
          const group = g + 1
          const party = partyBuffs.get(group) ?? []
          return (
            <div key={group} className="raid-group">
              <div className="raid-group-head">
                <span>Group {group}</span>
                {party.length > 0 && (
                  <span className="party-dot" data-tip={`Party buffs in this group:\n${party.join('\n')}`}>
                    {party.length} party
                  </span>
                )}
              </div>
              {Array.from({ length: GROUP_SIZE }, (_, slot) => {
                const placed = members[slot]
                const key = `${group}:${slot}`
                const cls = placed && classOf(data, placed.member.classId)
                const spec = placed && specOf(data, placed.member)
                return (
                  <div
                    key={slot}
                    role="button"
                    tabIndex={0}
                    className={`slot${placed ? ' filled' : ' empty'}${placed && placed.index === selected ? ' selected' : ''}${over === key ? ' over' : ''}${!placed && armed ? ' armed' : ''}`}
                    style={cls?.color ? { borderLeftColor: cls.color } : undefined}
                    draggable={Boolean(placed)}
                    onDragStart={(e) => placed && startDrag(e, { kind: 'move', index: placed.index })}
                    onDragOver={(e) => {
                      if (!isOurDrag(e)) return
                      e.preventDefault()
                      setOver(key)
                    }}
                    onDragLeave={() => setOver((o) => (o === key ? undefined : o))}
                    onDrop={(e) => {
                      setOver(undefined)
                      const drag = readDrag(e)
                      if (!drag) return
                      e.preventDefault()
                      onDrop(drag, group, slot)
                    }}
                    onClick={() => onSlotClick(group, placed?.index)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onSlotClick(group, placed?.index)
                      }
                    }}
                    aria-label={placed ? `${pickName(data, placed.member)}, group ${group}` : `Empty slot, group ${group}`}
                  >
                    {placed && cls ? (
                      <>
                        <GameIcon icon={pickIcon(data, placed.member)} name={spec?.name ?? cls.name} color={cls.color} size={28} />
                        <span className="slot-label">
                          <span className="slot-spec">{spec?.name ?? 'Any spec'}</span>
                          <span className="slot-class" style={{ color: textColor(cls.color) }}>
                            {cls.name}
                          </span>
                        </span>
                        {isSupport(data, placed.member) && <span className="support-tag">Support</span>}
                      </>
                    ) : (
                      <span className="slot-empty">Empty</span>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </section>
  )
}
