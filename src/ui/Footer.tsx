import { COAC_SITE, HOURGLASS_URL, ISSUES_URL, MASTERWORK_URL, REPO_URL, SUPPORT_LINKS } from '../data/links.ts'
import { Icon } from './icons.tsx'

/** The support links and the fan-project line, as at the foot of Hourglass. */
export function Footer() {
  return (
    <footer className="app-foot">
      <div className="foot-support">
        <a className="support-button sponsors" href={SUPPORT_LINKS.sponsors} target="_blank" rel="noopener noreferrer">
          <Icon name="heart" /> Sponsor
        </a>
        <a className="support-button kofi" href={SUPPORT_LINKS.kofi} target="_blank" rel="noopener noreferrer">
          <Icon name="mug" /> Ko-fi
        </a>
        <a className="support-button" href={REPO_URL} target="_blank" rel="noopener noreferrer">
          <Icon name="github" /> Source
        </a>
        <a className="support-button" href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
          Report a problem
        </a>
      </div>
      <p className="muted small">
        Vanguard is a fan project for{' '}
        <a href={COAC_SITE} target="_blank" rel="noopener noreferrer">
          Conquest of AzerothCore
        </a>
        , not made or endorsed by its team or by Blizzard. It's the companion to the{' '}
        <a href={MASTERWORK_URL} target="_blank" rel="noopener noreferrer">
          Masterwork gear planner
        </a>{' '}
        and the{' '}
        <a href={HOURGLASS_URL} target="_blank" rel="noopener noreferrer">
          Hourglass raid sim
        </a>
        . Your plans are kept in this browser only.
      </p>
    </footer>
  )
}
