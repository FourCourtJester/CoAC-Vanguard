import { useState } from 'react'
import { planFromLink } from './link.ts'
import type { Plan } from './plan.ts'

/** A box to paste a share link into, for the plan it holds. */
export function ImportForm({ onImport }: { onImport: (plan: Plan) => void }) {
  const [pasted, setPasted] = useState('')
  const [failed, setFailed] = useState(false)

  return (
    <form
      className="plan-row"
      onSubmit={(e) => {
        e.preventDefault()
        const shared = planFromLink(pasted)
        setFailed(!shared)
        if (!shared) return
        setPasted('')
        onImport(shared)
      }}
    >
      <input
        className="plan-import"
        aria-label="Plan link to import"
        placeholder="Paste a plan link to import it"
        value={pasted}
        onChange={(e) => {
          setPasted(e.target.value)
          setFailed(false)
        }}
      />
      <button type="submit" disabled={!pasted.trim()}>
        Import
      </button>
      {failed && (
        <span className="error-text" role="alert">
          That link holds no plan.
        </span>
      )}
    </form>
  )
}
