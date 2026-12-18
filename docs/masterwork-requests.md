# Requests for Masterwork's data

What Vanguard needs from Masterwork's `auras.json` that it doesn't have yet, or that looks off.
Masterwork is edited in its own repository; this list is passed on from here.

## Open

Nothing at the moment.

## Answered in release 2026-12-18.2+1

- Spec roles and role icons: each spec has `role` (tank, healer, damage or support), and the site
  has `icons/role_<role>.png`.
- Spell text against effect values: texts are filled in at level 60, so Protector's Hand reads 1140.
  The track debuffs' 75 is their resistance reduction, as their text now says.
- Class-wide script providers beside a talent: credited to the talent and its spec in the export, so
  Vanguard's cut no longer drops them itself.
- Gutpiercer's sign: kept at -2% damage taken on purpose. The server patches the other four track
  debuffs to +2% when it loads them, but not Gutpiercer, so in game it lowers the damage taken.

## Answered in release 2026-12-18+1

- Support track options with no aura (Neptulon's Wrath and its equivalents): `tracks` gives every
  option's spells, aura or not.
- The track as its own list, with each option's family: `tracks`, with `family`, `familyGroup` and
  `lockout`.
- The track's enemy debuffs: the server's values, but see Gutpiercer above.
- Banner of Swiftness, Knight's Song and Heartbreak: the server leaves them out of their
  family's group, so they stack with the family's others.
- Tier levels: as the data says (15 for Barbarian and Stormbringer, and Ranger's tiers in their
  own order). Vanguard picks the track across all tiers at once, so the order doesn't matter.
- Either-or talents outside the track: `talentChoices`.
