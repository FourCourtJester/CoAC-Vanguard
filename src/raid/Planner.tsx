import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { RaidFile } from '../data/raidFile.ts'
import { GROUP_COUNT, type Plan } from '../plan/plan.ts'
import { coverageOf, gains, isGroupedDebuff, rowsOf, type Coverage } from './coverage.ts'
import { CoveragePanel, type Preview } from './CoveragePanel.tsx'
import { debuffAuras } from './debuffs.ts'
import type { Drag } from './dnd.ts'
import { pickName, type Pick } from './labels.ts'
import { MemberPanel } from './MemberPanel.tsx'
import { addMember, groupIsFull, moveMember, removeMember } from './members.ts'
import { Palette, pickKey } from './Palette.tsx'
import { RaidGrid } from './RaidGrid.tsx'
import { ChangelogBox } from '../ui/ChangelogBox.tsx'
import { SupportBox } from '../ui/SupportBox.tsx'
import { CoverageStrip } from './CoverageStrip.tsx'
import { ATTRIBUTES_KEY, familyKey, isAttributeRow } from './rowText.ts'

/** The first group with room, where a palette entry would go when previewed. */
function firstOpenGroup(plan: Plan): number | undefined {
  for (let g = 1; g <= GROUP_COUNT; g++) if (!groupIsFull(plan, g)) return g
  return undefined
}

/** Every palette entry: each class (spec not chosen) and each spec. */
function allPicks(data: RaidFile): Pick[] {
  return data.classes.flatMap((c) => [{ classId: c.id }, ...c.specs.map((s) => ({ classId: c.id, specId: s.id }))])
}

/** The coverage with a palette entry added to the raid, and its index. */
function withPick(data: RaidFile, plan: Plan, pick: Pick): { coverage: Coverage; index: number } | undefined {
  const group = firstOpenGroup(plan)
  if (group === undefined) return undefined
  const added = addMember(plan, { ...pick, group })
  return added && { coverage: coverageOf(data, added.plan), index: added.index }
}

/** The palette entries that bring any aura of a row (of every base stat row, for Base stats) or of a kind of debuff, or for a family's key, an option of it. */
function providersOf(data: RaidFile, rowKey: string): Set<string> {
  const keys = new Set<string>()
  if (rowKey.startsWith('family:')) {
    for (const c of data.classes)
      for (const s of c.specs)
        if (s.track?.some((t) => t.options.some((o) => familyKey(o.family!) === rowKey))) keys.add(pickKey({ classId: c.id, specId: s.id }))
    return keys
  }
  const rows = rowsOf(data).rows.filter((r) => (rowKey === ATTRIBUTES_KEY ? isAttributeRow(r) : r.key === rowKey))
  for (const a of [...rows.flatMap((r) => r.auras), ...debuffAuras(data.auras, rowKey)])
    for (const p of a.providers) {
      const talent = p.talent !== undefined ? data.talents[p.talent] : undefined
      const specs = p.specs ?? (talent?.spec !== undefined ? [talent.spec] : undefined)
      if (specs) for (const s of specs) keys.add(pickKey({ classId: p.classId, specId: s }))
      else {
        keys.add(pickKey({ classId: p.classId }))
        for (const s of data.classes.find((c) => c.id === p.classId)?.specs ?? []) keys.add(pickKey({ classId: p.classId, specId: s.id }))
      }
    }
  return keys
}

export interface PlannerProps {
  data: RaidFile
  plan: Plan
  /** The plan's name and controls, for the raid panel's heading. */
  planBar: ReactNode
  onChange: (plan: Plan) => void
}

export function Planner({ data, plan, planBar, onChange }: PlannerProps) {
  const [selected, setSelected] = useState<number>()
  const [armed, setArmed] = useState<Pick>()
  const [previewPick, setPreviewPick] = useState<Pick>()
  const [highlight, setHighlight] = useState<string>()

  const coverage = useMemo(() => coverageOf(data, plan), [data, plan])

  // How many rows each palette entry would fill or raise.
  const gainsByPick = useMemo(() => {
    const out = new Map<string, number>()
    for (const pick of allPicks(data)) {
      const after = withPick(data, plan, pick)
      if (after) out.set(pickKey(pick), gains(coverage, after.coverage).length)
    }
    return out
  }, [data, plan, coverage])

  const preview: Preview | undefined = useMemo(() => {
    if (!previewPick) return undefined
    const after = withPick(data, plan, previewPick)
    if (!after) return undefined
    const adds = new Set(gains(coverage, after.coverage))
    const doubles = new Set(
      // A second debuff of a kind may add up, or last when the strongest doesn't, so none is said to double.
      after.coverage.rows.filter((r) => !adds.has(r.row.key) && !isGroupedDebuff(r.row) && r.sources.some((s) => s.member === after.index && s.wasted)).map((r) => r.row.key),
    )
    return { name: pickName(data, previewPick), adds, doubles }
  }, [data, plan, coverage, previewPick])

  const providers = useMemo(() => (highlight ? providersOf(data, highlight) : undefined), [data, highlight])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setArmed(undefined)
      setHighlight(undefined)
      setSelected(undefined)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const place = (pick: Pick, group: number) => {
    const added = addMember(plan, { ...pick, group })
    if (added) onChange(added.plan)
  }

  const onDrop = (drag: Drag, group: number, slot: number) => {
    if (drag.kind === 'new') {
      place({ classId: drag.classId, ...(drag.specId !== undefined && { specId: drag.specId }) }, group)
      return
    }
    const moved = moveMember(data, plan, drag.index, group, slot)
    if (moved.plan === plan) return
    onChange(moved.plan)
    setSelected((s) => (s === drag.index ? moved.index : undefined))
  }

  const remove = (index: number) => {
    onChange(removeMember(plan, index))
    setSelected((s) => (s === undefined || s === index ? undefined : s > index ? s - 1 : s))
  }

  return (
    <div className="planner">
      <Palette
        data={data}
        armed={armed}
        onArm={(pick) => {
          setArmed(pick)
          if (pick) setSelected(undefined)
        }}
        onPreview={setPreviewPick}
        gains={gainsByPick}
        providers={providers}
        onRemove={remove}
      />
      <div className="side-boxes">
        <ChangelogBox />
        <SupportBox />
      </div>
      <RaidGrid
        data={data}
        plan={plan}
        planBar={planBar}
        coverage={coverage}
        selected={selected}
        armed={armed !== undefined}
        onSlotClick={(group, index) => {
          if (index !== undefined) {
            setSelected(index === selected ? undefined : index)
            setArmed(undefined)
          } else if (armed) place(armed, group)
          else setSelected(undefined)
        }}
        onDrop={onDrop}
      />
      <CoverageStrip
        data={data}
        plan={plan}
        coverage={coverage}
        preview={preview}
        highlight={highlight}
        onHighlight={(key) => {
          setHighlight(key)
          if (key) setSelected(undefined)
        }}
      />
      <aside className="side panel">
        {selected !== undefined && plan.members[selected] ? (
          <MemberPanel data={data} plan={plan} coverage={coverage} index={selected} onChange={onChange} onClose={() => setSelected(undefined)} />
        ) : (
          <CoveragePanel
            data={data}
            plan={plan}
            coverage={coverage}
            preview={preview}
            highlight={highlight}
            onHighlight={setHighlight}
            onSelectMember={setSelected}
          />
        )}
      </aside>
    </div>
  )
}
