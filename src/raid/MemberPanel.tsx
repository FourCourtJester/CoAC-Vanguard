import type { RaidAura, RaidFile } from '../data/raidFile.ts'
import { GROUP_COUNT, type Member, type Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { Icon } from '../ui/icons.tsx'
import { rowsOf, type Coverage } from './coverage.ts'
import { auraValue } from './rows.ts'
import { auraState, formatValue } from './format.ts'
import { optionAuras } from './kit.ts'
import { classOf, pickIcon, pickName } from './labels.ts'
import { groupIsFull, removeMember, updateMember } from './members.ts'

export interface MemberPanelProps {
  data: RaidFile
  plan: Plan
  coverage: Coverage
  index: number
  onChange: (plan: Plan) => void
  onClose: () => void
}

/** Edit one member: its spec and group, its optional talents and a support's track. */
export function MemberPanel({ data, plan, coverage, index, onChange, onClose }: MemberPanelProps) {
  const member = plan.members[index]
  if (!member) return null
  const cls = classOf(data, member.classId)
  const kit = coverage.kits[index]!
  const picks = coverage.picks[index] ?? []
  const auto = coverage.autoPicks[index] ?? new Set<number>()
  const off = new Set(member.off ?? [])
  const update = (m: Member) => onChange(updateMember(plan, index, m))

  const auraLine = (aura: RaidAura) => {
    const row = rowsOf(data).byAura.get(aura.id)
    const state = auraState(data, plan, coverage, index, aura)
    const value = row ? auraValue(aura, row) : 0
    return (
      <li key={aura.id} className={`aura-line ${state.state}`} title={aura.text ?? aura.name}>
        <GameIcon icon={aura.icon} name={aura.name} size={20} />
        <span className="aura-name">
          {aura.name}
          {row && row.title !== aura.name && <span className="muted small"> · {row.title}</span>}
        </span>
        {row && <span className="aura-value small">{formatValue(row, value)}</span>}
        <span className={`aura-state small ${state.state}`}>{state.text}</span>
      </li>
    )
  }

  return (
    <section className="member-panel" aria-label="Member">
      <div className="member-head">
        <GameIcon icon={pickIcon(data, member)} name={pickName(data, member)} color={cls?.color} size={36} />
        <div className="member-title">
          <strong>{pickName(data, member)}</strong>
          <span className="muted small">Group {member.group}</span>
        </div>
        <button type="button" onClick={onClose} title="Back to the raid's coverage">
          <Icon name="x" /> Close
        </button>
      </div>

      <div className="member-fields">
        <label>
          Spec{' '}
          <select
            value={member.specId ?? ''}
            onChange={(e) => {
              // Talents and track picks belong to a spec: a new spec starts from its defaults.
              const { off: _off, track: _track, specId: _spec, ...rest } = member
              update(e.target.value ? { ...rest, specId: Number(e.target.value) } : rest)
            }}
          >
            <option value="">Not chosen</option>
            {cls?.specs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.track ? ' (support)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Group{' '}
          <select value={member.group} onChange={(e) => update({ ...member, group: Number(e.target.value) })}>
            {Array.from({ length: GROUP_COUNT }, (_, g) => g + 1).map((g) => (
              <option key={g} value={g} disabled={g !== member.group && groupIsFull(plan, g)}>
                {g}
                {g !== member.group && groupIsFull(plan, g) ? ' (full)' : ''}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            onChange(removeMember(plan, index))
            onClose()
          }}
        >
          <Icon name="trash" /> Remove
        </button>
      </div>

      {kit.track.length > 0 && (
        <div className="kit-section">
          <h3>
            Support track
            {member.track?.length ? (
              <button type="button" className="link-button small" onClick={() => update({ ...member, track: undefined })}>
                Let Vanguard pick
              </button>
            ) : (
              <span className="muted small"> picked by Vanguard</span>
            )}
          </h3>
          <ul className="track-tiers">
            {[...kit.track]
              .sort((a, b) => a.level - b.level)
              .map((tier) => (
                <li key={tier.choiceGroup} className="track-tier">
                  <span className="track-level small muted">Level {tier.level}</span>
                  <span className="segmented" role="radiogroup" aria-label={`Level ${tier.level} pick`}>
                    {tier.options.map((option) => {
                      const talent = data.talents[option]
                      const chosen = picks.includes(option)
                      const auras = optionAuras(data, option)
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={chosen}
                          className={`${chosen ? 'chosen' : ''}${chosen && auto.has(option) ? ' auto' : ''}`}
                          onClick={() => update({ ...member, track: [...(member.track ?? []).filter((t) => !tier.options.includes(t)), option] })}
                          title={auras.length ? auras.map((a) => a.text ?? a.name).join('\n\n') : "Masterwork's data has no aura for this pick yet."}
                        >
                          {talent?.name ?? `Talent ${option}`}
                          {!auras.length && <span className="no-data">?</span>}
                        </button>
                      )
                    })}
                  </span>
                </li>
              ))}
          </ul>
          <ul className="aura-lines">{picks.flatMap((p) => optionAuras(data, p)).map(auraLine)}</ul>
        </div>
      )}

      <div className="kit-section">
        <h3>Always</h3>
        {kit.always.length ? <ul className="aura-lines">{kit.always.map(auraLine)}</ul> : <p className="muted small">Nothing for the raid.</p>}
      </div>

      <div className="kit-section">
        <h3>Optional talents</h3>
        {kit.optional.length ? (
          <ul className="optional-talents">
            {kit.optional.map((o) => (
              <li key={o.talent.id}>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={!off.has(o.talent.id)}
                    onChange={(e) => {
                      const next = new Set(off)
                      if (e.target.checked) next.delete(o.talent.id)
                      else next.add(o.talent.id)
                      const { off: _old, ...rest } = member
                      update(next.size ? { ...rest, off: [...next].sort((a, b) => a - b) } : rest)
                    }}
                  />
                  <GameIcon icon={o.talent.icon} name={o.talent.name} size={20} />
                  {o.talent.name}
                </label>
                <ul className="aura-lines">{o.auras.map(auraLine)}</ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">{member.specId === undefined ? 'Choose a spec to see its talents.' : 'No talents that add to the raid.'}</p>
        )}
      </div>
    </section>
  )
}
