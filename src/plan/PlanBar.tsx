import { useState } from 'react'
import { Icon } from '../ui/icons.tsx'
import { planLink } from './link.ts'
import { cleanName, NAME_MAX, newPlan, type Plan } from './plan.ts'
import { removePlan, upsertPlan, type PlanStore } from './storage.ts'

export interface PlanBarProps {
  store: PlanStore
  /** The open plan. */
  plan: Plan
  onChange: (store: PlanStore) => void
}

/**
 * The raid panel's title and plan controls: the plan's name (click it to rename), the menu of plans,
 * share, delete and New plan. A share link opened in the browser adds its plan (`App.tsx`).
 */
export function PlanBar({ store, plan, onChange }: PlanBarProps) {
  const [copied, setCopied] = useState(false)
  const [renaming, setRenaming] = useState(false)

  const copyLink = async () => {
    const link = planLink(plan, window.location.href)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link to share the plan:', link)
    }
  }

  return (
    <div className="plan-bar">
      {renaming ? (
        <input
          className="plan-name-input"
          aria-label="Plan name"
          defaultValue={plan.name}
          maxLength={NAME_MAX}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              e.currentTarget.value = plan.name
            }
            if (e.key === 'Escape' || (e.key === 'Enter' && !e.nativeEvent.isComposing)) e.currentTarget.blur()
          }}
          onBlur={(e) => {
            setRenaming(false)
            const name = cleanName(e.currentTarget.value)
            if (name && name !== plan.name) onChange(upsertPlan(store, { ...plan, name }))
          }}
        />
      ) : (
        <h2 className="panel-title plan-name">
          <button type="button" aria-label={`${plan.name}: rename this plan`} data-tip={`${plan.name}\nClick to rename.`} onClick={() => setRenaming(true)}>
            {plan.name}
          </button>
        </h2>
      )}
      {/* The browser's own menu, under a chevron: the title already says which plan is open. */}
      <span className="icon-button plan-menu" data-tip="Your plans">
        <Icon name="chevronDown" />
        <select aria-label="Plan" value={plan.id} onChange={(e) => onChange({ ...store, activeId: e.target.value })}>
          {store.plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </span>
      <button
        type="button"
        className="icon-button icon-button-share"
        onClick={copyLink}
        aria-label={copied ? 'Link copied' : 'Copy a link to this plan'}
        data-tip={copied ? 'Copied' : 'Copy a link to this plan'}
      >
        <Icon name={copied ? 'check' : 'link'} />
      </button>
      <button
        type="button"
        className="icon-button icon-button-danger"
        aria-label="Delete this plan"
        data-tip="Delete this plan"
        onClick={() => {
          if (window.confirm(`Delete "${plan.name}"? This can't be undone, unless you have its link.`)) {
            onChange(removePlan(store, plan.id))
          }
        }}
      >
        <Icon name="trash" />
      </button>
      <button type="button" className="button-primary plan-new" aria-label="New plan" onClick={() => onChange(upsertPlan(store, newPlan()))}>
        <Icon name="plus" /> <span className="plan-new-text">New plan</span>
      </button>
    </div>
  )
}
