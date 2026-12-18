# Vanguard: Project Plan

A static single-page app for planning Conquest of AzerothCore (CoAC) raids. It's the companion to the [Masterwork gear planner](https://github.com/FourCourtJester/CoAC-Masterwork) and the [Hourglass sim](https://github.com/FourCourtJester/CoAC-Hourglass).

## Why

CoAC has 21 classes and over 70 specs. Many buffs exist, and many of them are mutually exclusive, so a raid has to choose its composition to bring the most buffs. Vanguard helps a raid leader work out which buffs a roster covers, and where the gaps and clashes are.

## Data

Vanguard reads the data files that Masterwork's update scripts generate (items, spells, classes). Until that data moves into its own sub-repo, Vanguard uses the same files Masterwork publishes. Anything Vanguard needs that Masterwork doesn't extract yet is listed under Open questions, to be added to Masterwork's next update.

## Architecture

- Vite + React, a single-page app with no backend
- Data is read as static JSON from `public/data/`
- No backend and no accounts. Raid plans are saved in the browser's localStorage, as Masterwork saves
  its characters, and leave the browser only as share links (`src/plan/storage.ts`).
- A share link carries the whole plan in the address after `#/?` (`src/plan/link.ts`). Opening it, or
  pasting it into the import box, adds the plan, or replaces the copy with the same plan ID.

## Planner shape

All agreed; to be iterated on from the alpha.

**The raid**

- Flex raids are the main raid type: bosses scale from 10 to 40 members, so a plan fills any number
  of the 40 slots, in any groups, with a raid size counter.
- The raid is 8 groups of 5. Members are class representations, not players: a class and, once
  chosen, its spec. No player names. A class with no spec yet counts only what every spec of the
  class brings.
- Several plans per browser, switched from the plan bar (one per raid night, say).

**The page**

- Three columns, like Masterwork's character sheet: the spec palette on the left, the groups in the
  middle (columns of 5, in 2 rows of 4; 4 rows of 2 on narrow screens), and a side panel on the
  right. The panel edits the selected member, or shows the raid's coverage when none is selected.
- The palette holds each class's icon (spec to be decided) and its spec icons, in class colours.
- Native drag and drop (palette to slot, slot to slot to move or swap, off the grid to remove), and
  click a spec then a slot, for touch screens and keyboards. No drag and drop library.
- One page, no routing: the address is used only for share links.

**Buffs**

- Every buff is either party-wide (it reaches only the caster's group, so the group a member is in
  matters) or raid-wide, as its spell says. Raid buffs are shown in the side panel; party buffs on
  each group.
- Coverage is by exclusive group, not by spell: each group missing, covered (and by whom) or doubled
  (a second source is wasted). Buffs first; debuffs on the enemy next.
- Hovering or dragging a spec previews what it would add or double, and each palette icon shows how
  many missing groups it would fill. Clicking a missing group highlights the specs that provide it.
- Each member's buffs are editable in the side panel, by their rule: what the spec always brings is
  listed; optional picks (buffs from talents) are toggles, off by default; one-of-a-set choices are
  segmented controls. Vanguard fills in the setup that covers the most, and keeps anything changed by
  hand. A share link stores only the changes.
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
- Vanguard picks the track: two supports split every tier, and one support takes the level 50 tier
  first. The picks stay editable.

**Releases**

- Work happens on a branch, and a pull request to `main` publishes it. `src/changelog.ts` gets an
  entry with every merge, as in Masterwork, from the first release.

## Phases

1. **Skeleton.** Repo, license, deploy and build. (Done when the site builds and deploys.)
2. **Roster.** The palette, the groups and the side panel: placing, moving and removing members.
3. **Buff model.** Which buffs each class and spec provides, party or raid, their exclusive groups,
   the optional picks and the support track. Needs Masterwork's next data update.
4. **Coverage.** Missing, covered and doubled buffs, the previews, and the automatic picks.

## Open questions

1. Which specs are supports (Masterwork's talent data marks the track with `choiceGroup`), and a
   check that no track option shares an exclusive group with a buff another spec brings (thought not
   to happen). Both from Masterwork's next update.
2. Whether a Masterwork character link can be dropped into a plan as a member (it carries class, spec
   and name).
