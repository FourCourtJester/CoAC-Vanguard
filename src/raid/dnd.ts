/** What a drag carries: a new member from the palette, or a member moving out of its slot. */
import type { DragEvent } from 'react'
import type { Pick } from './labels.ts'

export type Drag = ({ kind: 'new' } & Pick) | { kind: 'move'; index: number }

const TYPE = 'application/x-vanguard'

export function startDrag(e: DragEvent, drag: Drag): void {
  e.dataTransfer.setData(TYPE, JSON.stringify(drag))
  e.dataTransfer.effectAllowed = 'move'
}

/** Whether a drag is one of ours (its data can only be read on drop). */
export function isOurDrag(e: DragEvent): boolean {
  return e.dataTransfer.types.includes(TYPE)
}

export function readDrag(e: DragEvent): Drag | undefined {
  try {
    const d = JSON.parse(e.dataTransfer.getData(TYPE)) as Drag
    if (d.kind === 'new' && Number.isInteger(d.classId)) return d
    if (d.kind === 'move' && Number.isInteger(d.index)) return d
  } catch {
    // Not ours.
  }
  return undefined
}
