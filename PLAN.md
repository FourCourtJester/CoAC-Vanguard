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

Decided:

- Flex raids are the main raid type: bosses scale from 10 to 40 members, so a plan fills any number
  of the 40 slots, in any groups.
- The raid is 8 groups of 5. Party buffs reach only their own group, so the group a member is in
  matters.
- Members are class representations, not players: a class and, once chosen, its spec. No player
  names.
- Members are placed by dragging class icons into the groups.
- Supports: only support specs have the support track, a talent track of tiers at levels 20, 30, 40
  and 50, each a choice of two options. A support picks one option per tier, so one support brings 4
  of the 8 track buffs and two supports can bring all 8; with none, the raid has none of them. The
  level 50 tier (Neptulon's Wrath and its equivalents, Bloodlust and its equivalents) matters most,
  but every tier counts. Two supports is close to mandatory.

Proposed, not yet agreed:

- Groups as columns of 5, in 2 rows of 4 (4 rows of 2 on narrow screens), with a raid size counter.
- The palette holds spec icons under their classes, in class colours, since buffs mostly depend on
  spec. Click a spec, then a slot, as well as drag and drop (touch screens and keyboards).
- Coverage by exclusive group, not by spell: each group missing, covered (and by whom) or doubled.
  Raid buffs in a side panel; party buffs on each group.
- Hovering or dragging a spec previews what it would add or double, and each palette icon shows how
  many missing groups it would fill. Clicking a missing group highlights the specs that provide it.
- Buffs from talents are shown as optional, not counted by default.

## Phases

1. **Skeleton.** Repo, license, deploy and build. (Done when the site builds and deploys.)
2. **Buff model.** Which buffs each class and spec provides, their exclusive groups, and the raid and party buffs from other players.
3. **Roster planner.** Pick a roster, see which buffs it covers and which are missing or clashing.
4. **Support classes.** Model the two support classes and how they fit into the composition.

## Open questions

1. Supports: which specs are supports (Masterwork's talent data marks the track with
   `choiceGroup`), whether each track buff reaches the raid or only the support's group, and which
   track options share an exclusive group (a Bloodlust and its equivalent can't both be up).
2. Which buffs count as raid buffs, and whether any are extracted yet by Masterwork.
3. Whether a Masterwork character link can be dropped into a plan as a member (it carries class, spec
   and name).
