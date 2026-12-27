import type { RaidAura, RaidFile } from '../data/raidFile.ts'
import { GROUP_COUNT, type Member, type Plan } from '../plan/plan.ts'
import { GameIcon } from '../ui/GameIcon.tsx'
import { Icon } from '../ui/icons.tsx'
import { RoleIcon } from '../ui/RoleIcon.tsx'
import { FAMILY_LABELS, rowsOf, type Coverage } from './coverage.ts'
import { auraValue } from './rows.ts'
import { auraState, formatValue, optionText, textColor, uptimeText } from './format.ts'
import { ownOptionAuras, partnerOf, talentGroups, talentOn, type OptionalTalent } from './kit.ts'
import { classOf, pickIcon, pickName, ROLE_LABELS, specOf } from './labels.ts'
import { groupIsFull, removeMember, updateMember } from './members.ts'
import { auraText } from './rowText.ts'
import { boostSize, type KitAura } from './strengthen.ts'

export interface MemberPanelProps {
  data: RaidFile
  plan: Plan
  coverage: Coverage
  index: number
  onChange: (plan: Plan) => void
  onClose: () => void
}

/** An aura's tooltip: its name, then what it does. */
const auraTip = (data: RaidFile, aura: KitAura) => [aura.name, auraText(data, aura)].filter(Boolean).join('\n')

/** "20% stronger: Greater Devotion of Emperors, Greater Devotion of Grace", for a talent that strengthens the member's auras. */
function strengthensText(o: OptionalTalent): string | undefined {
  const first = o.strengthens[0]
  if (!first) return undefined
  const size = boostSize(first.boost)
  return `${first.boost.pct !== undefined ? `${size} stronger` : `Stronger by ${size}`}: ${[...new Set(o.strengthens.map((s) => s.aura.name))].join(', ')}`
}

/** A talent's auras, once each: some cast one of two spells that do the same (Mak'gora). */
const distinctAuras = (auras: KitAura[]): KitAura[] => {
  const does = (a: KitAura) => JSON.stringify([a.name, a.effects])
  return auras.filter((a, i) => auras.findIndex((b) => does(b) === does(a)) === i)
}

/** Edit one member: its spec and group, the buffs it keeps one of, its optional talents and a support's track. */
export function MemberPanel({ data, plan, coverage, index, onChange, onClose }: MemberPanelProps) {
  const member = plan.members[index]
  if (!member) return null
  const cls = classOf(data, member.classId)
  const spec = specOf(data, member)
  const kit = coverage.kits[index]!
  const picks = coverage.picks[index] ?? []
  const auto = coverage.autoPicks[index] ?? new Set<number>()
  const buffSets = coverage.buffSets[index] ?? []
  const buffPicks = coverage.buffPicks[index] ?? []
  const autoBuffs = coverage.autoBuffs[index] ?? new Set<number>()
  const inSets = new Set(buffSets.flat())
  const update = (m: Member) => onChange(updateMember(plan, index, m))

  /** An aura's line, without its element: its icon, name, amount and whether it counts. */
  const auraCells = (aura: RaidAura, from?: string) => {
    const state = auraState(data, plan, coverage, index, aura)
    const row = state.row
    const note = from ? `from ${from}` : row && row.title !== aura.name ? row.title : undefined
    const uptime = uptimeText(aura)
    return {
      state: state.state,
      cells: (
        <>
          <GameIcon icon={aura.icon} name={aura.name} size={20} />
          <span className="aura-name">
            {aura.name}
            {note && <span className="muted small"> · {note}</span>}
          </span>
          {row && <span className="aura-value small">{formatValue(row, auraValue(aura, row))}</span>}
          <span className={`aura-state small ${state.state}`}>
            {state.text}
            {uptime && <span className="muted"> · {uptime}</span>}
          </span>
        </>
      ),
    }
  }

  const auraLine = (aura: RaidAura) => {
    const { state, cells } = auraCells(aura)
    return (
      <li key={aura.id} className={`aura-line ${state}`} data-tip={auraTip(data, aura)}>
        {cells}
      </li>
    )
  }

  /**
   * An optional talent: a checkbox beside what it brings. Its own name is in the tooltip when the
   * buff has another, and on the line when two talents bring the same buff.
   */
  const talentItem = (o: OptionalTalent) => {
    const { talent } = o
    const partnerId = partnerOf(data, talent.id)
    const on = talentOn(data, member, kit, talent.id)
    const strengthens = strengthensText(o)
    return (
      <li key={talent.id}>
        <label className="toggle talent-toggle">
          <input
            type="checkbox"
            checked={on}
            onChange={(e) => {
              const next = new Set(member.off ?? [])
              if (e.target.checked) {
                next.delete(talent.id)
                // Its either-or partner goes, as in the game's talent window.
                if (partnerId !== undefined) next.add(partnerId)
              } else {
                next.add(talent.id)
              }
              const { off: _old, ...rest } = member
              update(next.size ? { ...rest, off: [...next].sort((a, b) => a - b) } : rest)
            }}
          />
          <span className="aura-lines">
            {distinctAuras(o.auras).map((aura) => {
              const renamed = aura.name.toLowerCase() !== talent.name.toLowerCase()
              const shared = kit.optional.some((other) => other !== o && other.auras.some((a) => a.id === aura.id))
              const { state, cells } = auraCells(aura, renamed && shared ? talent.name : undefined)
              return (
                <span key={aura.id} className={`aura-line ${state}`} data-tip={`${auraTip(data, aura)}${renamed ? `\n\nFrom the talent ${talent.name}.` : ''}`}>
                  {cells}
                </span>
              )
            })}
            {strengthens && (
              <span className={`aura-line${on ? '' : ' off'}`}>
                <GameIcon icon={talent.icon} name={talent.name} size={20} />
                <span className="aura-name">{talent.name}</span>
                <span className="aura-state small muted">{strengthens}</span>
              </span>
            )}
          </span>
        </label>
      </li>
    )
  }

  return (
    <section className="member-panel" aria-label="Member">
      <div className="member-head">
        <GameIcon icon={pickIcon(data, member)} name={pickName(data, member)} color={cls?.color} size={36} />
        <div className="member-title">
          <strong style={{ color: textColor(cls?.color) }}>{spec?.name ?? cls?.name}</strong>
          <span className="muted small member-sub">
            {spec?.role && <RoleIcon role={spec.role} size={16} />}
            {spec ? `${cls?.name}${spec.role ? ` · ${ROLE_LABELS[spec.role]}` : ''}` : 'No spec yet'}
          </span>
        </div>
        <button
          type="button"
          className="icon-button icon-button-danger"
          onClick={() => {
            onChange(removeMember(plan, index))
            onClose()
          }}
          aria-label="Take out of the raid"
          data-tip="Take out of the raid"
        >
          <Icon name="trash" />
        </button>
        <button type="button" className="icon-button icon-button-danger" onClick={onClose} aria-label="Close" data-tip="Back to the raid's coverage">
          <Icon name="x" />
        </button>
      </div>

      <div className="member-fields">
        {/* The spec is chosen in the palette; a member added from the class icon picks one here. */}
        {member.specId === undefined && (
          <select
            aria-label="Spec"
            value=""
            onChange={(e) => {
              // Talents, track and buff picks belong to a spec: it starts from its defaults.
              const { off: _off, track: _track, buffs: _buffs, ...rest } = member
              if (e.target.value) update({ ...rest, specId: Number(e.target.value) })
            }}
          >
            <option value="">Choose a spec…</option>
            {cls?.specs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.track ? ' (support)' : ''}
              </option>
            ))}
          </select>
        )}
        <select aria-label="Group" value={member.group} onChange={(e) => update({ ...member, group: Number(e.target.value) })}>
          {Array.from({ length: GROUP_COUNT }, (_, g) => g + 1).map((g) => (
            <option key={g} value={g} disabled={g !== member.group && groupIsFull(plan, g)}>
              Group {g}
              {g !== member.group && groupIsFull(plan, g) ? ' (full)' : ''}
            </option>
          ))}
        </select>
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
                      const chosen = picks.includes(option.talent)
                      const others = tier.options.map((o) => o.talent)
                      return (
                        <button
                          key={option.talent}
                          type="button"
                          role="radio"
                          aria-checked={chosen}
                          className={`${chosen ? 'chosen' : ''}${chosen && auto.has(option.talent) ? ' auto' : ''}`}
                          onClick={() => update({ ...member, track: [...(member.track ?? []).filter((t) => !others.includes(t)), option.talent] })}
                          data-tip={`${option.name}\n${optionText(option)}`}
                        >
                          <span className="option-name">{option.name}</span>
                          {option.family && <span className="option-family">{FAMILY_LABELS[option.family]}</span>}
                        </button>
                      )
                    })}
                  </span>
                </li>
              ))}
          </ul>
          <ul className="aura-lines">{picks.flatMap((p) => ownOptionAuras(data, kit, p)).map(auraLine)}</ul>
          {kit.track
            .flatMap((tier) => tier.options)
            .filter((o) => picks.includes(o.talent) && o.lockout)
            .map((o) => (
              <p key={o.talent} className="muted small lockout-note">
                {o.name} leaves {o.lockout!.name} on everyone it reaches
                {o.lockout!.duration ? ` for ${Math.round(o.lockout!.duration / 1000)} sec` : ''}: no similar buff works on them again until it fades.
              </p>
            ))}
        </div>
      )}

      {buffSets.length > 0 && (
        <div className="kit-section">
          <h3>
            One at a time
            {member.buffs?.length ? (
              <button type="button" className="link-button small" onClick={() => update({ ...member, buffs: undefined })}>
                Let Vanguard pick
              </button>
            ) : (
              <span className="muted small"> picked by Vanguard</span>
            )}
          </h3>
          <ul className="track-tiers">
            {buffSets.map((set) => (
              <li key={set[0]!.id} className="track-tier">
                <span className="segmented stacked" role="radiogroup" aria-label={`Keep one of ${set.map((a) => a.name).join(', ')}`}>
                  {set.map((aura) => {
                    const chosen = buffPicks.includes(aura.id)
                    const row = rowsOf(data).byAura.get(aura.id)
                    return (
                      <button
                        key={aura.id}
                        type="button"
                        role="radio"
                        aria-checked={chosen}
                        className={`${chosen ? 'chosen' : ''}${chosen && autoBuffs.has(aura.id) ? ' auto' : ''}`}
                        onClick={() =>
                          update({ ...member, buffs: [...(member.buffs ?? []).filter((id) => !set.some((a) => a.id === id)), aura.id].sort((a, b) => a - b) })
                        }
                        data-tip={auraTip(data, aura)}
                      >
                        <span className="option-name">{aura.name}</span>
                        {row && row.title !== aura.name && <span className="option-family">{row.title}</span>}
                      </button>
                    )
                  })}
                </span>
              </li>
            ))}
          </ul>
          <ul className="aura-lines">{buffSets.flatMap((set) => set.filter((a) => buffPicks.includes(a.id))).map(auraLine)}</ul>
        </div>
      )}

      <div className="kit-section">
        <h3>Always</h3>
        {kit.always.some((a) => !inSets.has(a)) ? (
          <ul className="aura-lines">{kit.always.filter((a) => !inSets.has(a)).map(auraLine)}</ul>
        ) : (
          <p className="muted small">{buffSets.length ? 'Nothing else for the raid.' : 'Nothing for the raid.'}</p>
        )}
      </div>

      <div className="kit-section">
        <h3>Optional talents</h3>
        {kit.optional.length ? (
          <ul className="optional-talents">
            {talentGroups(data, kit.optional).map(({ talents, partner }) =>
              talents.length > 1 || partner ? (
                <li key={talents[0]!.talent.id} className="either-or-group">
                  <span className="either-or muted small">{partner ? `Either this or ${partner.name}` : 'Either one or the other'}</span>
                  <ul className="optional-talents">{talents.map(talentItem)}</ul>
                </li>
              ) : (
                talentItem(talents[0]!)
              ),
            )}
          </ul>
        ) : (
          <p className="muted small">{member.specId === undefined ? 'Choose a spec to see its talents.' : 'No talents that add to the raid.'}</p>
        )}
      </div>
    </section>
  )
}
