/** Links to the sites Vanguard works with. */

/** Vanguard's repository on GitHub. */
export const REPO_URL = 'https://github.com/FourCourtJester/CoAC-Vanguard'

/** Where to report a problem. */
export const ISSUES_URL = `${REPO_URL}/issues`

/** Masterwork, the gear planner whose data Vanguard reads. */
export const MASTERWORK_URL = 'https://fourcourtjester.github.io/CoAC-Masterwork/'

/** Masterwork's icons, which Vanguard shows rather than carrying its own, as Hourglass does. */
const ICONS_URL = `${MASTERWORK_URL}icons/`

/** An icon from Masterwork's site, by its file name without .png ("classicon_wildwalker"). */
export function iconUrl(name: string): string {
  return `${ICONS_URL}${encodeURIComponent(name.toLowerCase())}.png`
}

/** Hourglass, the raid sim. */
export const HOURGLASS_URL = 'https://fourcourtjester.github.io/CoAC-Hourglass/'

/** Conquest of AzerothCore's website domain, as in Masterwork: change it here when CoAC moves its site. */
export const COAC_DOMAIN = 'coa-core.org'

/** Conquest of AzerothCore's site. */
export const COAC_SITE = `https://${COAC_DOMAIN}/`

/** CoAC's crest, from their site (hotlinked, as Masterwork does). */
export const COAC_CREST = `${COAC_SITE}assets/crest.svg`

/** The video on CoAC's landing page, shown dimmed behind the raid groups as Masterwork does behind its stats. Hotlinked: it plays while CoAC's site serves it. */
export const COA_LANDING_VIDEO = `${COAC_SITE}assets/media/landing2.webm`

/** Where to support Vanguard, as for Masterwork and Hourglass (the same author). */
export const SUPPORT_LINKS = {
  sponsors: 'https://github.com/sponsors/FourCourtJester',
  kofi: 'https://ko-fi.com/fourcourtjester',
} as const
