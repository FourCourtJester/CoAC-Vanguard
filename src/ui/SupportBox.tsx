import { SUPPORT_LINKS } from '../data/links.ts'
import { Icon } from './icons.tsx'

/** The support links, in a side box as under Masterwork's sheet. The rest is in the help dialog. */
export function SupportBox() {
  return (
    <section className="side-box" aria-label="Support Vanguard">
      <h3>Support Vanguard</h3>
      <div className="side-box-buttons">
        <a className="support-button sponsors" href={SUPPORT_LINKS.sponsors} target="_blank" rel="noopener noreferrer">
          <Icon name="heart" /> Sponsor
        </a>
        <a className="support-button kofi" href={SUPPORT_LINKS.kofi} target="_blank" rel="noopener noreferrer">
          <Icon name="mug" /> Ko-fi
        </a>
      </div>
    </section>
  )
}
