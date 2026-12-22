/** Links to the sites Vanguard works with. */

/** Vanguard's repository on GitHub. */
export const REPO_URL = 'https://github.com/FourCourtJester/CoAC-Vanguard'

/** Where to report a problem. */
export const ISSUES_URL = `${REPO_URL}/issues`

/** Masterwork, the gear planner. */
export const MASTERWORK_URL = 'https://fourcourtjester.github.io/CoAC-Masterwork/'

/** Spellbook, the shared game data Vanguard's data is cut from; its site serves the icons and logos. */
export const SPELLBOOK_URL = 'https://fourcourtjester.github.io/CoAC-Spellbook/'

/** Spellbook's icons, which Vanguard shows rather than carrying its own, as Masterwork and Hourglass do. */
const ICONS_URL = `${SPELLBOOK_URL}icons/`

/** An icon from Spellbook's site, by its file name without .png ("classicon_wildwalker"). */
export function iconUrl(name: string): string {
  return `${ICONS_URL}${encodeURIComponent(name.toLowerCase())}.png`
}

/** A companion site's logo from Spellbook's site, by name ("masterwork"). */
export function siteLogoUrl(name: string): string {
  return `${SPELLBOOK_URL}sites/${name}.svg`
}

/** Hourglass, the raid sim. */
export const HOURGLASS_URL = 'https://fourcourtjester.github.io/CoAC-Hourglass/'

/** Vanguard itself, on the live site. */
export const VANGUARD_URL = 'https://fourcourtjester.github.io/CoAC-Vanguard/'

/**
 * The companion sites in the top bar, in the order all three sites use (Masterwork's
 * docs/site-chrome.md). Their logos are served from Spellbook's site (siteLogoUrl).
 */
export const SIBLING_SITES = [
  {
    name: 'Masterwork Gear Planner',
    url: MASTERWORK_URL,
    logo: 'masterwork',
    tip: 'Plan a character’s gear, talents, buffs and consumables for Conquest of AzerothCore.',
  },
  {
    name: 'Hourglass Raid Sim',
    url: HOURGLASS_URL,
    logo: 'hourglass',
    tip: 'Sim a build’s damage from its Masterwork share link.',
  },
] as const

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
