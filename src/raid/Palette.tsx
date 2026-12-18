import { useState } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { isOurDrag, readDrag, startDrag } from './dnd.ts'
import { isSupport, pickName, type Pick } from './labels.ts'

export interface PaletteProps {
  data: RaidFile
  /** The entry picked for click-to-place. */
  armed?: Pick
  onArm: (pick: Pick | undefined) => void
  /** Hovering or dragging an entry: the planner previews it. */
  onPreview: (pick: Pick | undefined) => void
  /** How many rows each entry would fill or raise, by `pickKey`. */
  gains: Map<string, number>
  /** When set, only these entries provide the highlighted row: the rest are dimmed. */
  providers?: Set<string>
  /** A member dragged back onto the palette is removed. */
  onRemove: (index: number) => void
}

export const pickKey = (p: Pick) => `${p.classId}:${p.specId ?? ''}`
const samePick = (a: Pick | undefined, b: Pick) => a !== undefined && pickKey(a) === pickKey(b)

/** The classes and their specs, to drag into the groups or click and then click a slot. */
export function Palette({ data, armed, onArm, onPreview, gains, providers, onRemove }: PaletteProps) {
  const [dropping, setDropping] = useState(false)

  const entry = (pick: Pick, icon: string | undefined, label: string, color: string | undefined, isClass: boolean) => {
    const key = pickKey(pick)
    const gain = gains.get(key) ?? 0
    const dim = providers !== undefined && !providers.has(key)
    return (
      <div
        key={key}
        role="button"
        tabIndex={0}
        className={`palette-entry${isClass ? ' palette-class-entry' : ''}${samePick(armed, pick) ? ' armed' : ''}${dim ? ' dim' : ''}`}
        draggable
        onDragStart={(e) => {
          startDrag(e, { kind: 'new', ...pick })
          onPreview(pick)
        }}
        onDragEnd={() => onPreview(undefined)}
        onMouseEnter={() => onPreview(pick)}
        onMouseLeave={() => onPreview(undefined)}
        onFocus={() => onPreview(pick)}
        onBlur={() => onPreview(undefined)}
        onClick={() => onArm(samePick(armed, pick) ? undefined : pick)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onArm(samePick(armed, pick) ? undefined : pick)
          }
        }}
        aria-label={pickName(data, pick)}
        aria-pressed={samePick(armed, pick)}
        data-tip={[
          pickName(data, pick),
          isClass ? `No spec chosen yet: counts only what every ${label} spec brings.` : isSupport(data, pick) ? 'Support: brings the support track.' : '',
          gain ? `Fills or raises ${gain} ${gain === 1 ? 'buff' : 'buffs'} the raid lacks.` : '',
          'Drag into a group, or click it and then a slot.',
        ]
          .filter(Boolean)
          .join('\n')}
      >
        <GameIcon icon={icon} name={label} color={color} size={28} />
        {gain > 0 && <span className="gain-badge">+{gain}</span>}
      </div>
    )
  }

  return (
    <section
      className={`palette panel${dropping ? ' dropping' : ''}`}
      aria-label="Classes and specs"
      onDragOver={(e) => {
        if (!isOurDrag(e)) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => {
        setDropping(false)
        const drag = readDrag(e)
        if (drag?.kind === 'move') {
          e.preventDefault()
          onRemove(drag.index)
        }
      }}
    >
      <h2 className="panel-title" data-tip="Drag a spec into a group, or click it and then a slot. Drop a member here to take them out of the raid.">
        Classes <span className="muted small palette-hint">{dropping ? 'drop to remove' : 'drag or click'}</span>
      </h2>
      <ul className="palette-list">
        {data.classes.map((c) => (
          <li key={c.id} className="palette-class">
            {entry({ classId: c.id }, c.icon, c.name, c.color, true)}
            <span className="palette-specs">{c.specs.map((s) => entry({ classId: c.id, specId: s.id }, s.icon, s.name, c.color, false))}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
