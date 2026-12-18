import { useState } from 'react'
import type { RaidClass, RaidFile } from '../data/raidFile.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { Icon } from '../ui/icons.tsx'
import { RoleIcon } from '../ui/RoleIcon.tsx'
import { isOurDrag, readDrag, startDrag } from './dnd.ts'
import { textColor } from './format.ts'
import { pickName, ROLE_LABELS, type Pick } from './labels.ts'
import { useShownClasses } from './shownClasses.ts'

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

/**
 * The classes chosen from the dropdown, each with its specs, to drag into the groups or click and
 * then click a slot. Each spec shows how many buffs it would add to the raid.
 */
export function Palette({ data, armed, onArm, onPreview, gains, providers, onRemove }: PaletteProps) {
  const [dropping, setDropping] = useState(false)
  const [shownIds, setShownIds] = useShownClasses()
  const shown = shownIds.flatMap((id) => data.classes.filter((c) => c.id === id))
  const picks = (c: RaidClass): Pick[] => [{ classId: c.id }, ...c.specs.map((s) => ({ classId: c.id, specId: s.id }))]
  const bestGain = (c: RaidClass) => Math.max(0, ...picks(c).map((p) => gains.get(pickKey(p)) ?? 0))
  const provides = (c: RaidClass) => providers !== undefined && picks(c).some((p) => providers.has(pickKey(p)))

  /** What makes an icon a palette entry: drag it, or click it and then a slot. */
  const entryProps = (pick: Pick) => ({
    role: 'button',
    tabIndex: 0,
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      startDrag(e, { kind: 'new', ...pick })
      onPreview(pick)
    },
    onDragEnd: () => onPreview(undefined),
    onMouseEnter: () => onPreview(pick),
    onMouseLeave: () => onPreview(undefined),
    onFocus: () => onPreview(pick),
    onBlur: () => onPreview(undefined),
    onClick: () => onArm(samePick(armed, pick) ? undefined : pick),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onArm(samePick(armed, pick) ? undefined : pick)
      }
    },
    'aria-label': pickName(data, pick),
    'aria-pressed': samePick(armed, pick),
  })

  const tip = (pick: Pick, extra: string) => {
    const gain = gains.get(pickKey(pick)) ?? 0
    return [
      pickName(data, pick),
      extra,
      gain ? `Fills or raises ${gain} ${gain === 1 ? 'buff' : 'buffs'} the raid lacks.` : 'Adds nothing the raid lacks.',
      'Drag into a group, or click it and then a slot.',
    ]
      .filter(Boolean)
      .join('\n')
  }

  const stateClass = (pick: Pick) =>
    `${samePick(armed, pick) ? ' armed' : ''}${providers !== undefined && !providers.has(pickKey(pick)) ? ' dim' : ''}`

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
      <h2 className="panel-title">Classes</h2>
      <select
        className="palette-add"
        aria-label="Add a class"
        value=""
        onChange={(e) => {
          const id = Number(e.target.value)
          if (id && !shownIds.includes(id)) setShownIds([...shownIds, id])
        }}
      >
        <option value="">Add a class…</option>
        {data.classes
          .filter((c) => !shownIds.includes(c.id))
          .map((c) => {
            const best = bestGain(c)
            return (
              <option key={c.id} value={c.id}>
                {c.name}
                {best ? ` (up to +${best})` : ''}
                {provides(c) ? ' · brings it' : ''}
              </option>
            )
          })}
      </select>

      <ul className="palette-list">
        {shown.map((c) => {
          const classPick: Pick = { classId: c.id }
          return (
            <li key={c.id} className="palette-class">
              <div className="palette-class-head">
                <span
                  className={`palette-class-icon${stateClass(classPick)}`}
                  {...entryProps(classPick)}
                  data-tip={tip(classPick, `No spec chosen yet: counts only what every ${c.name} spec brings.`)}
                >
                  <GameIcon icon={c.icon} name={c.name} color={c.color} size={22} />
                </span>
                <h3 style={{ color: textColor(c.color) }}>{c.name}</h3>
                <button
                  type="button"
                  className="palette-close"
                  onClick={() => setShownIds(shownIds.filter((id) => id !== c.id))}
                  aria-label={`Take ${c.name} off the panel`}
                  data-tip={`Take ${c.name} off the panel`}
                >
                  <Icon name="x" />
                </button>
              </div>
              <div className="palette-specs">
                {c.specs.map((s) => {
                  const pick: Pick = { classId: c.id, specId: s.id }
                  const gain = gains.get(pickKey(pick)) ?? 0
                  return (
                    <div
                      key={s.id}
                      className={`palette-entry${stateClass(pick)}`}
                      {...entryProps(pick)}
                      data-tip={tip(pick, s.role === 'support' ? 'Support: brings the support track.' : s.role ? ROLE_LABELS[s.role] : '')}
                    >
                      <span className="palette-entry-icon">
                        <GameIcon icon={s.icon} name={s.name} color={c.color} size={32} />
                        {s.role && (
                          <span className="palette-role">
                            <RoleIcon role={s.role} size={16} />
                          </span>
                        )}
                        {gain > 0 && <span className="gain-badge">+{gain}</span>}
                      </span>
                      <span className="palette-entry-name">{s.name}</span>
                    </div>
                  )
                })}
              </div>
            </li>
          )
        })}
        {!shown.length && <li className="muted small palette-empty">Add a class from the list to see its specs here.</li>}
      </ul>
      <hr className="panel-rule" />
      <p className="muted small palette-hint">
        {dropping ? 'Drop here to take them out of the raid.' : 'Drag a spec into a group, or click it, then a slot.'}
      </p>
    </section>
  )
}
