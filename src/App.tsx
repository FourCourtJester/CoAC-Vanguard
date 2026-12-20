import { useEffect, useMemo, useState } from 'react'
import { useRaidData } from './data/raidData.ts'
import { COAC_CREST, COAC_DOMAIN, COAC_SITE, REPO_URL, SIBLING_SITES } from './data/links.ts'
import { HelpDialog } from './ui/HelpDialog.tsx'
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
  const [help, setHelp] = useState(false)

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
          <img className="app-logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />
          <span>
            Vanguard<span className="app-title-rest"> Raid Planner</span>
          </span>
        </a>
        <span className="alpha-badge" data-tip="An early version: expect gaps, and please report what looks wrong.">
          Alpha
        </span>
        <div className="app-header-end">
          {raidData.status === 'ready' && (
            <span className="app-data" data-tip={`Masterwork data ${raidData.data.dataVersion}`}>
              Data {raidData.data.release}
            </span>
          )}
          {/* The companion sites, between dividers, as on all three sites (Masterwork's docs/site-chrome.md). */}
          <span className="app-divider" aria-hidden="true" />
          {SIBLING_SITES.map((site) => (
            <a
              key={site.logo}
              className="app-sibling"
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${site.name}, in a new tab`}
              data-tip={`${site.name}\n${site.tip} Opens in a new tab.`}
            >
              <img src={`${import.meta.env.BASE_URL}sites/${site.logo}.svg`} alt="" width={26} height={26} />
            </a>
          ))}
          <span className="app-divider" aria-hidden="true" />
          <button type="button" className="app-help" aria-label="Help and about" data-tip="Help and about" onClick={() => setHelp(true)}>
            <Icon name="question" size={20} />
          </button>
          <a
            className="app-site"
            href={COAC_SITE}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Conquest of AzerothCore's site, ${COAC_DOMAIN}`}
            data-tip={`Conquest of AzerothCore (${COAC_DOMAIN})`}
          >
            <img className="app-crest" src={COAC_CREST} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />
          </a>
          <a className="app-github" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="Source code on GitHub" data-tip="Source code on GitHub">
            <Icon name="github" size={22} />
          </a>
        </div>
      </header>
      {help && <HelpDialog onClose={() => setHelp(false)} />}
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
