import { useEffect, useState } from 'react'
import { Footer } from './ui/Footer.tsx'
import { PlanBar } from './plan/PlanBar.tsx'
import { linkQuery, parsePlan } from './plan/link.ts'
import type { Plan } from './plan/plan.ts'
import { activePlan, loadStore, saveStore, upsertPlan, type PlanStore } from './plan/storage.ts'

/** The plan in the page's address (a share link just opened), if it holds one. */
function planInAddress(): Plan | undefined {
  const params = linkQuery(window.location.hash)
  return params && parsePlan(params)
}

/** Takes an imported plan out of the address, so a reload doesn't import it again. */
function clearAddress(): void {
  history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
}

export function App() {
  // Kept free of side effects: React may call it twice.
  const [store, setStore] = useState<PlanStore>(() => {
    const stored = loadStore()
    const shared = planInAddress()
    return shared ? upsertPlan(stored, shared) : stored
  })

  useEffect(() => saveStore(store), [store])

  useEffect(() => {
    if (planInAddress()) clearAddress()
    // A share link pasted into this tab's address bar changes only the hash.
    const onHash = () => {
      const shared = planInAddress()
      if (!shared) return
      clearAddress()
      setStore((s) => upsertPlan(s, shared))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const plan = activePlan(store)

  return (
    <div className="app">
      <header className="app-header">
        <a className="app-title" href={import.meta.env.BASE_URL}>
          <span>
            Vanguard<span className="app-title-rest"> Raid Planner</span>
          </span>
        </a>
      </header>
      <main className="app-main">
        <PlanBar store={store} onChange={setStore} />
        {plan ? (
          <section className="panel">
            <h2>{plan.name}</h2>
            <p className="muted">
              {plan.members.length} {plan.members.length === 1 ? 'member' : 'members'}. The roster comes next.
            </p>
          </section>
        ) : (
          <section className="panel">
            <h2>No raid plans yet</h2>
            <p className="muted">Start a new plan, or paste a plan link someone shared with you.</p>
          </section>
        )}
        <Footer />
      </main>
    </div>
  )
}
