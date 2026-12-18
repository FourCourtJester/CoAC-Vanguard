import { useState } from 'react'
import { Icon } from '../ui/icons.tsx'
import { planFromLink, planLink } from './link.ts'
import { NAME_MAX, newPlan } from './plan.ts'
import { activePlan, removePlan, upsertPlan, type PlanStore } from './storage.ts'

/** Choose, start, rename, share and delete plans, and import one from a link. */
export function PlanBar({ store, onChange }: { store: PlanStore; onChange: (store: PlanStore) => void }) {
  const plan = activePlan(store)
  const [copied, setCopied] = useState(false)
  const [pasted, setPasted] = useState('')
  const [importError, setImportError] = useState(false)

  const copyLink = async () => {
    if (!plan) return
    const link = planLink(plan, window.location.href)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link to share the plan:', link)
    }
  }

  const importLink = () => {
    const shared = planFromLink(pasted)
    if (!shared) {
      setImportError(true)
      return
    }
    onChange(upsertPlan(store, shared))
    setPasted('')
    setImportError(false)
  }

  return (
    <section className="plan-bar" aria-label="Plans">
      <div className="plan-row">
        {store.plans.length > 0 && (
          <select
            aria-label="Plan"
            value={plan?.id}
            onChange={(e) => onChange({ ...store, activeId: e.target.value })}
          >
            {store.plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {plan && (
          <input
            aria-label="Plan name"
            value={plan.name}
            maxLength={NAME_MAX}
            onChange={(e) => onChange(upsertPlan(store, { ...plan, name: e.target.value }))}
            onBlur={() => {
              if (!plan.name.trim()) onChange(upsertPlan(store, { ...plan, name: 'Raid' }))
            }}
          />
        )}
        {plan && (
          <>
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
          </>
        )}
        <button type="button" className="button-primary" onClick={() => onChange(upsertPlan(store, newPlan()))}>
          <Icon name="plus" /> New plan
        </button>
      </div>
      <form
        className="plan-row"
        onSubmit={(e) => {
          e.preventDefault()
          importLink()
        }}
      >
        <input
          className="plan-import"
          aria-label="Plan link to import"
          placeholder="Paste a plan link to import it"
          value={pasted}
          onChange={(e) => {
            setPasted(e.target.value)
            setImportError(false)
          }}
        />
        <button type="submit" disabled={!pasted.trim()}>
          Import
        </button>
        {importError && (
          <span className="error-text" role="alert">
            That link holds no plan.
          </span>
        )}
      </form>
    </section>
  )
}
