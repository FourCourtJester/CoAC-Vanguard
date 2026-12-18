import { COAC_SITE, ISSUES_URL, REPO_URL, SUPPORT_LINKS } from '../data/links.ts'
import { Icon } from './icons.tsx'

/** The support links, in a side box as at the foot of Masterwork's sheet. */
export function SupportBox() {
  return (
    <section className="side-box" aria-label="Support Vanguard">
      <div className="side-box-head">
        <h3>Support Vanguard</h3>
        <div className="side-box-links">
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            Source
          </a>
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
            Report a problem
          </a>
        </div>
      </div>
      <div className="side-box-buttons">
        <a className="support-button sponsors" href={SUPPORT_LINKS.sponsors} target="_blank" rel="noopener noreferrer">
          <Icon name="heart" /> Sponsor
        </a>
        <a className="support-button kofi" href={SUPPORT_LINKS.kofi} target="_blank" rel="noopener noreferrer">
          <Icon name="mug" /> Ko-fi
        </a>
      </div>
      <p className="side-box-note" data-tip="Vanguard is a fan project, not made or endorsed by the Conquest of AzerothCore team or by Blizzard. Your plans are kept in this browser only.">
        A fan project for{' '}
        <a href={COAC_SITE} target="_blank" rel="noopener noreferrer">
          CoAC
        </a>
        , not endorsed by its team or Blizzard.
      </p>
    </section>
  )
}
