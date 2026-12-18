import { useEffect, useMemo, useState } from 'react'
import { useRaidData } from './data/raidData.ts'
import { HOURGLASS_URL, MASTERWORK_URL, REPO_URL } from './data/links.ts'
import { Icon } from './ui/icons.tsx'
import { SupportBox } from './ui/SupportBox.tsx'
import { TipLayer } from './ui/TipLayer.tsx'
import { PlanBar } from './plan/PlanBar.tsx'
import { linkQuery, parsePlan } from './plan/link.ts'
import type { Plan } from './plan/plan.ts'
import { activePlan, loadStore, saveStore, upsertPlan, type PlanStore } from './plan/storage.ts'
import { fitToData } from './raid/members.ts'
import { Planner } from './raid/Planner.tsx'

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
  const raidData = useRaidData()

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
  // A link or an old plan can name a class or spec the data doesn't have.
  const fitted = useMemo(() => (plan && raidData.status === 'ready' ? fitToData(plan, raidData.data) : plan), [plan, raidData])

  return (
    <div className="app">
      <header className="app-header">
        <a className="app-title" href={import.meta.env.BASE_URL}>
          <span>
            Vanguard<span className="app-title-rest"> Raid Planner</span>
          </span>
        </a>
        <span className="alpha-badge" data-tip="An early version: expect gaps, and please report what looks wrong.">
          Alpha
        </span>
        <nav className="app-nav" aria-label="Companion sites">
          <a className="app-nav-external" href={MASTERWORK_URL} target="_blank" rel="noopener noreferrer" data-tip="Masterwork, the gear planner, in a new tab">
            Masterwork <Icon name="external" size={12} />
          </a>
          <a className="app-nav-external" href={HOURGLASS_URL} target="_blank" rel="noopener noreferrer" data-tip="Hourglass, the raid sim, in a new tab">
            Hourglass <Icon name="external" size={12} />
          </a>
        </nav>
        <div className="app-header-end">
          {raidData.status === 'ready' && (
            <span className="app-data" data-tip={`Masterwork data ${raidData.data.dataVersion}`}>
              Data {raidData.data.release}
            </span>
          )}
          <a className="app-github" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="Vanguard on GitHub" data-tip="Vanguard on GitHub">
            <Icon name="github" size={20} />
          </a>
        </div>
      </header>
      <main className="app-main">
        <PlanBar store={store} onChange={setStore} />
        {plan && raidData.status === 'ready' ? (
          <Planner key={plan.id} data={raidData.data} plan={fitted ?? plan} onChange={(p) => setStore((s) => upsertPlan(s, p))} />
        ) : (
          <div className="app-status">
            {!plan ? (
              <section className="panel">
                <h2>No raid plans yet</h2>
                <p className="muted">Start a new plan, or paste a plan link someone shared with you.</p>
              </section>
            ) : raidData.status === 'error' ? (
              <p className="error-text" role="alert">
                Couldn't load the class data ({raidData.message}). Reload to try again.
              </p>
            ) : (
              <p className="muted">Loading the class data…</p>
            )}
            <SupportBox />
          </div>
        )}
      </main>
      <TipLayer />
    </div>
  )
}
