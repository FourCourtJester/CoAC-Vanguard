import { useRef, useState } from 'react'
import { Icon } from '../ui/icons.tsx'
import { planLink } from './link.ts'
import { PlanMenu } from './PlanMenu.tsx'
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
  /** The pointer is down on one of the bar's buttons. */
  const pressing = useRef(false)

  /** Back from the field to the title: once a click under way is over, or the row would move from under it. */
  const stopRenaming = () => {
    if (!pressing.current) return setRenaming(false)
    const done = () => setTimeout(() => setRenaming(false))
    window.addEventListener('pointerup', done, { once: true })
  }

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
    <div
      className="plan-bar"
      onPointerDown={() => {
        pressing.current = true
        const up = () => {
          pressing.current = false
          window.removeEventListener('pointerup', up)
          window.removeEventListener('pointercancel', up)
        }
        window.addEventListener('pointerup', up)
        window.addEventListener('pointercancel', up)
      }}
    >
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
            stopRenaming()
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
      <PlanMenu plans={store.plans} activeId={plan.id} onPick={(activeId) => onChange({ ...store, activeId })} />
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
