# Vanguard: Project Plan

A static single-page app for planning Conquest of AzerothCore (CoAC) raids. It's the companion to the [Masterwork gear planner](https://github.com/FourCourtJester/CoAC-Masterwork) and the [Hourglass sim](https://github.com/FourCourtJester/CoAC-Hourglass).

## Why

CoAC has 21 classes and over 70 specs. Many buffs exist, and many of them are mutually exclusive, so a raid has to choose its composition to bring the most buffs. Vanguard helps a raid leader work out which buffs a roster covers, and where the gaps and clashes are.

## Data

Vanguard reads the data files that [Spellbook](https://github.com/FourCourtJester/CoAC-Spellbook) generates, the game data Masterwork and Hourglass read too. Spellbook is a git submodule at `coac-spellbook/`, pinned to a data tag (`data-<version>`). `npm run data` (`scripts/cut-data.ts`) reads its `data/items.json` (classes, specs, talents) and `data/auras.json` (schema 1: auras, their exclusive groups and clashes), or those of the checkout given, and writes the part Vanguard uses to `public/data/raid.json`:

- auras that reach the raid, a party or allies around the caster with a friendly effect, and auras on enemies with a hostile one. Procs, damage and heals over time, threat, movement, crowd control, spell modifiers, dummies, effects on only the caster or its pet, debuffs that help only the caster (or the enemy), debuffs one hit uses up (a taunt that slows the next attack), and effects of 0 beside one with a value are left out. Cheaper resource costs and shared damage, which Spellbook files under `other`, are kept;
- the exclusive groups and clashes between them (clashes from the same caster only are left out);
- which effects count only their largest server-wide (the data's `largestOnly` list), with what
  they're compared by: the aura type alone, or per school;
- the talents that bring them, and the talent trees' either-or pairs that touch them;
- the talents that strengthen them for good (`boosts` on an aura, from `scripts/boosts.ts`): Devotee
  adds 20% to a Sun Cleric's Greater Devotions. Spellbook's auras carry only the plain amounts, so
  these come from the talents' own spell modifiers in its `data/spells.json`. A talent whose modifier
  runs out, or that can't change the amount (0, or already 100% less), is left out;
- the classes and specs, with each support spec's track (the data's `tracks`) as tiers sorted
  by level: both options, the talent's own text (the spells it sets off repeat it or carry another
  spell's), their family and any lockout.

The data credits a buff a class script casts for a talent to that talent and its spec (so only a
Farstrider Ranger brings Frenzy), and gives each spec its role (tank, healer, damage or support, from
the client's ChrSpecs.dbc) with an icon for each on Spellbook's site (`role_<role>`). A few such
debuffs name the whole class beside the talent again since release 2026-12-31+1 (Divine Fury,
Vulnerable, Justicar's Wrath); the cut drops the class when one of its talents casts the aura from
the same script.

Who brings an aura: a provider tied to a talent counts only for that talent's spec (and only while
the talent is on); a class spell counts for every spec of the class, as every spec learns it.
The data leaves out spells a class script names only as a pet's (the Primalist pet abilities), and
its scripted groups include the Sun Cleric Devotions and Vows. Pets aren't modelled; that's for
later, if raids ask for it.

The two files must come from the same data version. Icons and the companion sites' logos are loaded from Spellbook's site. Through release 2026-12-20+1 the data came from Masterwork's `public/data`; it moved to Spellbook unchanged. What Vanguard still needs from the data is in [docs/spellbook-requests.md](docs/spellbook-requests.md); data requests go to the Spellbook session, and site questions stay with Masterwork. To move the pin: fetch the submodule's tags, check out the new tag, run `npm run data`, and commit the pin with `raid.json`.

## Architecture

- Vite + React, a single-page app with no backend
- Data is read as static JSON from `public/data/`
- No backend and no accounts. Raid plans are saved in the browser's localStorage, as Masterwork saves
  its characters, and leave the browser only as share links (`src/plan/storage.ts`).
- A share link carries the whole plan in the address after `#/?` (`src/plan/link.ts`). Opening it, or
  pasting it into the address bar, adds the plan to the menu, or replaces the copy with the same plan
  ID. There's no import box, as on Masterwork and Hourglass.
- Google Translate swaps the page's text for its own, which React doesn't see, so
  `src/ui/translate.ts` puts the text back when it changes. It started as Hourglass's file of the
  same name, and also covers sentences made of several texts and text React replaces whole.

## Planner shape

All agreed, and built in the alpha; to be iterated on from there.

**The raid**

- Flex raids are the main raid type: bosses scale from 10 to 40 members, so a plan fills any number
  of the 40 slots, in any groups, with a raid size counter.
- The raid is 8 groups of 5. Members are class representations, not players: a class and, once
  chosen, its spec. No player names. A class with no spec yet counts only what every spec of the
  class brings.
- Several plans per browser, switched from the menu beside the plan's name (one per raid night, say).
  With no plan, the page is a single card in the middle, with a button to start one and a line on
  shared links, and no support box (`src/plan/Welcome.tsx`).

**The page**

- Three columns, like Masterwork's character sheet: the spec palette on the left, the groups in the
  middle (columns of 5, in 2 rows of 4; 4 rows of 2 on narrow screens), and a side panel on the
  right. The panel edits the selected member, or shows the raid's coverage when none is selected.
- The palette starts empty: a dropdown adds a class (each option says how many buffs its best spec
  would add). Each class shown has a heading with its icon (drag it for a member with no spec yet),
  its name and a close button, then its specs as icons with the buffs each would add and their
  names. The classes shown are kept in the browser (`vanguard-palette`), not in the plan.
- The side panel shows a member's group, track and talents, not its spec: the spec is chosen in the
  palette. Only a member added from a class icon, with no spec yet, gets a spec dropdown there.
  Either-or talents are boxed together.
- A member keeps only one aura of a one-per-caster group up at a time: the server's same-caster
  groups (`exclusiveFromSameCaster`: Edicts, Rites, Pheromones, Shouts, Tithes and the like) and
  the data's scripted ones (Felsworn Pacts, Cultist Whispers). The member panel shows each such
  set under "One at a time". Hand picks are kept in the plan (`buffs`, `b<aura>` in a share link);
  Vanguard picks the rest member by member, for a row the raid doesn't have yet, then one the pick
  would raise, else the set's first. Buff picks come before the track picks, which then see them.
  A missing buff that someone in the raid could bring by switching says so in its row ("Your
  Seraphim Sun Cleric can bring ... instead of ..."), and a click opens them. It stays missing.
- Coverage is split. A strip under the raid, beside the support box, has a tile for each support
  track family and each raid stat: dark while missing, lit green when covered, amber when a source
  is wasted, dashed while a hovered spec would add it. Clicking a tile shows its details in the side
  panel (who in the raid brings it and, for a family, every support's option of it) and dims the
  specs that don't bring it. The side panel lists the rest: the other raid buffs, party buffs and
  debuffs.
- The primary stats share one tile, Base stats, so the strip stays one row: Strength, Agility,
  Stamina, Intellect, Spirit and All stats (the 10% buffs) are rows of their own, titled by their
  stat, and they all stack. The tile counts how many the raid has ("3 of 6"), partly lit while it
  has some; its details list the six rows. A row of stat buffs gets its stat's title only when all
  its auras raise that one stat; a single aura keeps its name (Dark Aura's 5% Stamina is not the
  Stamina row).
- Each coverage row is: its status, the icons of the classes in the raid that bring it (click one
  for that member), its name and value; then what it does, from the text of the aura that counts
  (or the largest it could have), cut where the text stops being about the raid, its numbers picked
  out; then every aura that could fill it (for a row of one aura, every class), in the class
  dropdown's order and coloured by class, with the class (and specs, when only some) as tooltip.
  The darkest class colours are lightened for text, there, in the palette and on the slots.
- Roles: the raid's heading counts its tanks, healers, damage and supports (supports amber under
  two), each slot shows its member's role icon, and each palette spec has its role at the icon's top
  left.
- Each group is always sorted by role: tank, healer, damage, support, then members with no spec yet.
  Within a role, members keep the order they were added, and dragging one onto another swaps them.
  Only the display is sorted (`groupsOf`), so older plans and links sort too.
- The member panel: spec and class in the class colour, the group as a full-width dropdown,
  section headings in gold, and room between the lines.
- The top bar, the help dialog's About section and the support box follow the spec all three sites
  share (Masterwork's docs/site-chrome.md; the Masterwork session keeps it and passes changes on).
  Left: Vanguard's mark (a war horn, also the favicon: `public/favicon.svg`, `favicon-32.png`,
  `apple-touch-icon.png`), the title in gold. Right: the Spellbook data version,
  a divider, Masterwork's and Hourglass's logos (from Spellbook's `sites/`), a
  divider, then help, CoAC's crest linking to its site, and GitHub. At 640px and under the data
  version and "Raid Planner" go; at 400px and under the logos, dividers, crest and GitHub go too.
  The help dialog ("How to use Vanguard") starts with About Vanguard, in the shared wording. There
  is no footer: Sponsor and Ko-fi are only in the support box. Action buttons are icons with
  tooltips, as in Masterwork: New plan is the gold primary button, red on hover marks delete, close
  and remove, blue marks sharing.
- CoAC's landing video plays, dimmed, behind the raid groups, as behind Masterwork's stats
  (hotlinked from CoAC's site, left out for reduced motion, hidden if it fails to load).
- Tooltips are the site's own (`data-tip`), as Masterwork's are.
- Native drag and drop (palette to slot, slot to slot to move or swap, off the grid to remove), and
  click a spec then a slot, for touch screens and keyboards. No drag and drop library.
- One page, no routing: the address is used only for share links.
- A full-screen app, as Masterwork is: the page never scrolls, and each panel scrolls inside
  itself. It's sized for 1920x1080 (about 1920x950 inside the browser) first, with Masterwork's
  measures: a 48px header, then 300px columns either side of the raid, 16px apart, at most 1680px
  wide. The plan has no row of its own, so the panels get the height: its name is the raid panel's
  title (click it to rename), beside its menu, share, delete and New plan (`src/plan/PlanBar.tsx`, `PlanMenu.tsx`). The raid's slots share the panel's height. Under the palette,
  as under Masterwork's left column and in one row with the coverage strip, are two side boxes: the
  changelog's latest entry (click it for them all; `src/changelog.ts`, an entry for each change
  players would notice) and the support links. Smaller screens come after;
  under 1201px wide the page scrolls for now.

**Buffs**

- Every buff is either party-wide (it reaches only the caster's group, so the group a member is in
  matters) or raid-wide, as its spell says. Raid buffs are shown in the side panel; party buffs on
  each group.
- Coverage is by row, not by spell. A row is the auras that compete for one place: the server's
  stat groups, where all stay on but only the largest counts (attack power, crit, haste, hit, damage
  done and so on); families of auras that won't stack, by clash or shared group; and single auras
  (one spell, a second caster wasted; auras with the same name from the same classes are one row).
  Some aura types count only their largest effect server-wide, grouped or not (the data's
  `largestOnly` list: healing taken, resistance per school, spell crit taken per school); each such
  kind, by sign, is a row too. An aura joins that row outright only when all of it is about that
  kind; an aura that also does something else (Moonwell's mana regeneration, a Mark's stats) keeps
  its own row and counts in the largest-only row as well (`rowsOfAura`). Resistance rows stay out of
  the strip and show in the side list.
  The raid haste group (2000182) is two rows, Physical haste (melee and ranged) and Spell haste: the
  server takes the largest of each kind on its own, so neither covers or outclasses the other
  (confirmed from the server's code by the Spellbook session). Supports' haste picks give both and
  fill both rows, Tailwind and Horn of Alacrity too, though the server leaves those two out of the
  group. Attack power's melee and ranged halves are apart as well, but nearly every buff gives both,
  so they stay one row.
  Each row is missing, covered or redundant, and each source in it counts, doubles another or is
  outclassed by a larger one. A source outclassed in one row that counts in another isn't wasted, so
  it doesn't make the first redundant, and nor does a member's own second version of the same buff
  (Necessary Preparations is two spells).
  Healing taken mixes lasting 6% buffs with cooldowns of 15% to 25% (Moonwell, Sacred Grove). Its
  auras of 5 to 60 seconds are cooldowns: listed with who brings them, but they don't cover the row
  or waste a lasting buff, and with nothing else the tile reads "Cooldown". Other rows' short
  buffs are kept up in a fight, so this is for Healing taken alone.
  A buff whose cooldown (Spellbook's `spells.json`, the longer of the spell's own and its category's)
  is longer than it lasts says so under its name, "10 sec every 5 min" (Scroll of Hope), in the
  list and the member panel. It still covers its row. Talents that shorten a cooldown aren't
  counted, and a buff that a proc or another spell sets off has no cooldown in the data, so it says
  nothing.
  Percent attack power (a stat tile) and flat attack power (side list) are different server effects
  that stack, so they have different names, and the tile's tooltip and details say what flat attack
  power the raid has.
  Party rows are judged per group. Raid buffs, debuffs on the
  enemy and party buffs each have a tab, in that order.
- Debuffs are listed by what they do, not one by one (`src/raid/debuffs.ts`): 17 kinds, those that
  raise the raid's damage first (armor, damage taken, resistances, crit and hit taken), then those
  that weaken the boss (attack power, speeds, hit, crit, damage, stats, healing). A debuff with
  several effects is in several kinds, and a few that fit none are listed after them. Each line is
  there or missing, never wasted. Of armor, magic damage taken and healing received only the
  strongest counts, by the data's groups 1015 and 1101 and its `largestOnly` list; the opened line
  says so and names the debuffs the rule leaves out, and the member panel says it of a debuff that
  shares the rule with another in the raid. A smaller one still isn't called wasted, as the strongest
  may last only 5 seconds, so those groups don't tie rows as a buff's do (`tieGroup` in
  `src/raid/rows.ts`). Of the other kinds the data doesn't say whether two debuffs add up. Amounts are fully stacked, by Spellbook's `maxStacks` (a text often leaves the count out, or
  gives another effect's), and shown with how long they last, since some of the largest last 5
  seconds. Opening a line lists every debuff of the kind. Gains and previews count kinds too, so a
  spec's number is what the raid lacks, not how many debuffs the spec has. Buffs matter more to a
  raid than debuffs, so the strip has no tile for them.
- Hovering or dragging a spec previews what it would add or double, and each palette icon shows how
  many missing groups it would fill. Clicking a missing group highlights the specs that provide it.
- Each member's buffs are editable in the side panel, by their rule: what the spec always brings is
  listed; optional picks (buffs from talents) are toggles, on by default, each a checkbox beside the
  buff it brings (the talent's own name is in the tooltip when it differs); one-of-a-set choices are
  segmented controls. Of two talents the talent window lets a character learn only one of, the
  first in the data is on, and switching the other on switches it off. Optional picks start **on**: a raid leader turns off what a player doesn't take,
  rather than turning on every talent. A share link stores only the changes (`x<talent>` for a pick
  turned off, `t<talent>` for a track option chosen by hand).
- Talents that strengthen a buff or debuff are optional picks too, on by default, and those every
  player has always count. Each member's own amount is used throughout: which source counts, the
  stats, the debuffs and the previews. Amounts are whole numbers, rounded toward zero (10% and a
  quarter more is 12%). Texts show the raised number and name the talent; what nobody brings yet
  shows the plain one and what would make it stronger.
- Racial buffs aren't counted, Draenei's included.

**Supports**

- Supports aren't a separate kind of member: they're placed and their kit is chosen the same way as
  every other spec's. A support spec has everything its class brings, optional picks included, and
  the support track on top.
- The track is what makes supports matter: its buffs are raid-wide considerations, and only support
  specs have the track. No other spec is thought to bring anything like it (to be confirmed against
  the data).
- The track is tiers at levels 20, 30, 40 and 50, each a choice of two options. A support picks one
  option per tier, so one support brings 4 of the 8 track buffs and two supports can bring all 8;
  with none, the raid has none of them. The level 50 tier (Neptulon's Wrath and its equivalents,
  Bloodlust and its equivalents) matters most, but every tier counts. Two supports is close to
  mandatory.
- The supports are Ancestry Barbarian, Wind Stormbringer, Inspiration Guardian, Fleshweaver
  Bloodmage, Farstrider Ranger and Grovekeeper Primalist.
- Each option belongs to one of 8 families, from the data: burst haste (Bloodlust and its
  equivalents), bonus damage (Neptulon's Wrath and its equivalents: added damage on direct hits for
  15 seconds, then Exhaustion for a minute; the data's key for it is `raidCooldown`),
  damage taken, attack and spell power, crit, haste, hit and armor. Tiers don't line up across
  specs (Ranger's are in another order, and two specs start at 15), so Vanguard picks every
  support's track together: it tries each support's combinations and keeps the one that brings the
  most families, counting an option only when it adds something the rest of the raid doesn't
  already beat. Picks made by hand stay; ties keep each tier's first option. "Let Vanguard pick"
  undoes the hand picks.
- Coverage shows the 8 families above the tabs: missing, covered, or redundant (a second pick in a
  family whose options don't stack, or picks that are all outclassed).

**Releases**

- Work happens on a branch, and a pull request to `main` publishes it. `src/changelog.ts` gets an
  entry with every merge, as in Masterwork, from the first release.

## Phases

1. **Skeleton.** Repo, license, deploy and build. Done.
2. **Roster.** The palette, the groups and the side panel: placing, moving and removing members.
   Done.
3. **Buff model.** Which buffs each class and spec provides, party or raid, their exclusive groups,
   the optional picks and the support track. Done, with the gaps in
   [docs/spellbook-requests.md](docs/spellbook-requests.md).
4. **Coverage.** Missing, covered and doubled buffs, the previews, and the automatic picks. Done.
5. **Alpha feedback.** The layout and the rules, reworked from use. Done: out of alpha on
   2026-12-23. The header carries no version number, as on the other sites.
6. **Upkeep.** Pick up the data's fixes and players' feedback, such as whether party buffs matter.

## Open questions

1. The track's crit, hit and armor options share the server's stat groups with buffs other specs
   bring, so a support's 5% crit outclasses another spec's 3%. Vanguard counts the largest, as the
   server does; nobody has checked it in game.
2. Gutpiercer lowers the damage its target takes by 2% where the other track debuffs raise it: the
   server never patches it as it does the others, so Vanguard counts it as the server has it. Nobody
   has checked it in game.

## Decided against

- Dropping a Masterwork character link into a plan as a member.
