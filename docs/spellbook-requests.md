# Requests for Spellbook's data

What Vanguard needs from Spellbook's `auras.json` or `items.json` that it doesn't have yet, or that
looks off. Spellbook is edited in its own repository; this list is passed on from here. Through
release 2026-12-20+1 the data came from Masterwork, so the answers below were Masterwork's.

## Open

Seen in release 2026-12-20+7:

- Abyssal Aura (302580): its damage taken effect has school mask 0, and the server matches the mask
  against the damage's school, so it does nothing (Spellbook read the code; not tested in game). The
  tooltip says 5%, so the server may fix it. Spellbook plans to stop counting it while the mask is 0,
  two releases on; until then the cut leaves such effects out.
- Texts: Abyssal Aura's is the client's placeholder, which the cut drops, and Jungle Idol's (505212)
  is about critical damage where its effect is 60 Nature resistance. Spellbook plans to use the
  client's tooltip for both, in the same release.

## Answered in release 2026-12-20+7

- Knight of Xoroth's Pestilences: the slows they put on enemies (Famine 802347, Conquest 801071) are
  in, one per Knight (group -10), with other area auras only class scripts cast. A script cast them,
  which the reader didn't follow.

## Answered in release 2026-12-19.2+1

Vanguard's cut no longer works around them.

- Primalist pet abilities: a script that names a spell only through a `SPELL_PET_…` constant no
  longer counts as a class source, so Demoralizing Screech, Poison Spit, Spore Cloud, Acid Spit and
  Sting drop out. `spells.json`'s `server.scriptSpells` rows gain an optional `pet` (the files that
  name the spell only as a pet's).
- Sun Cleric: Vows (`SunClericVows`) are scripted group -6 and Devotions (`SunClericDevotions`) -7.
- Ballad of the Dragonslayer: trainer offers follow the chain to its first rank, so the eight ranks
  are one aura, 501066, at its top rank by level 60 (574364, level 58, -225). The old file had that
  value already, filed one rank back as 574341, so the value Vanguard shows was right.
- Greater buffs with no same-caster group (Knight of Xoroth Marks, Witch Doctor Wujus, Ranger
  Adaptations, Starcaller's Arcane Protection and Celestial Mind, Stormbringer's Call of the
  Lightning, the resistance buffs): one player can keep them all up, as Vanguard has it. No script
  removes them and no spell group links them; their only groups are category groups. The devs may
  mean the classes' shared same-caster groups to be exclusive, but the server doesn't enforce more.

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
