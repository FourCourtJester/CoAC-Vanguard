import { useState, type ReactNode } from 'react'
import type { RaidFile, SpecRole } from '../data/raidFile.ts'
import { GROUP_COUNT, GROUP_SIZE, type Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { PanelVideo } from '../ui/PanelVideo.tsx'
import { RoleIcon } from '../ui/RoleIcon.tsx'
import type { Coverage } from './coverage.ts'
import { isOurDrag, readDrag, startDrag, type Drag } from './dnd.ts'
import { classOf, pickIcon, pickName, roleOf, ROLE_LABELS, ROLES, specOf } from './labels.ts'
import { textColor } from './format.ts'
import { groupsOf } from './members.ts'

export interface RaidGridProps {
  data: RaidFile
  plan: Plan
  /** The plan's name and controls: the panel's heading. */
  planBar: ReactNode
  coverage: Coverage
  selected?: number
  armed: boolean
  /** A slot was clicked: the member in it, or the empty slot's group. */
  onSlotClick: (group: number, index: number | undefined) => void
  onDrop: (drag: Drag, group: number, slot: number) => void
}

/** The raid's 8 groups of 5, each sorted by role. */
export function RaidGrid({ data, plan, planBar, coverage, selected, armed, onSlotClick, onDrop }: RaidGridProps) {
  const groups = groupsOf(data, plan)
  const [over, setOver] = useState<string>()
  const roleCount = (role: SpecRole) => plan.members.filter((m) => roleOf(data, m) === role).length

  // Party buffs that reach each group.
  const partyBuffs = new Map<number, string[]>()
  for (const row of coverage.rows)
    if (row.row.scope === 'party') for (const g of row.groups ?? []) partyBuffs.set(g, [...(partyBuffs.get(g) ?? []), row.row.title])

  return (
    <section className="raid panel" aria-label="Raid groups">
      <PanelVideo />
      <div className="raid-head">
        {planBar}
        {armed && <span className="raid-hint muted small">Click an empty slot to place.</span>}
        <span className="raid-roles">
          <span className="raid-count">
            <strong>{plan.members.length}</strong> / {GROUP_COUNT * GROUP_SIZE}
          </span>
          {ROLES.map((role) => {
            const n = roleCount(role)
            const short = role === 'support' && n < 2
            return (
              <span
                key={role}
                className={`raid-role${short ? ' short' : ''}`}
                data-tip={role === 'support' ? 'Supports: they bring the support track, and two cover all of it.' : `${ROLE_LABELS[role]}s`}
              >
                <RoleIcon role={role} size={18} />
                <strong>{n}</strong>
              </span>
            )
          })}
        </span>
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
                        {roleOf(data, placed.member) && (
                          <span className="slot-role">
                            <RoleIcon role={roleOf(data, placed.member)!} size={20} tip />
                          </span>
                        )}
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
