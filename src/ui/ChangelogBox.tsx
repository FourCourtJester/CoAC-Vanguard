import { useState } from 'react'
import { CHANGELOG } from '../changelog.ts'
import { ISSUES_URL } from '../data/links.ts'
import { Dialog } from './Dialog.tsx'

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

/**
 * The changelog's latest entry in a side box, as in Masterwork: clicking the box opens them all,
 * the link inside goes to the issues instead.
 */
export function ChangelogBox() {
  const [open, setOpen] = useState(false)
  const latest = CHANGELOG[0]
  return (
    <>
      <section
        className="side-box side-box-clickable"
        role="button"
        tabIndex={0}
        aria-label="Open the changelog"
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
          e.preventDefault()
          setOpen(true)
        }}
      >
        <h3>
          Changelog{latest && <span className="side-box-date"> · {formatDate(latest.date)}</span>}
        </h3>
        <p className="side-box-text">{latest?.headline ?? 'Nothing yet.'}</p>
        <div className="side-box-links">
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
            Report a problem
          </a>
        </div>
      </section>
      {open && <ChangelogDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function ChangelogDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Changelog" className="changelog" onClose={onClose}>
      {CHANGELOG.map((entry) => (
        <section key={entry.date + entry.headline} className="changelog-entry">
          <h3>
            {entry.headline} <span className="side-box-date">· {formatDate(entry.date)}</span>
          </h3>
          <ul>
            {entry.changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      ))}
    </Dialog>
  )
}
