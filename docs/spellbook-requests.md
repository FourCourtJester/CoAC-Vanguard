# Requests for Spellbook's data

What Vanguard needs from Spellbook's `auras.json` or `items.json` that it doesn't have yet, or that
looks off. Spellbook is edited in its own repository; this list is passed on from here. Through
release 2026-12-20+1 the data came from Masterwork, so the answers below were Masterwork's.

## Open

Vanguard works around all of these; none is urgent.

- 99 of the auras Vanguard uses have a `text` that is only their name (Enraging Howl, say;
  procs, mostly). `spells.json` has the client's aura tooltip for all but one, Psychic Suppression
  (803746), in `toolTip`. With its values filled in it would do for `text`. Vanguard writes a sentence
  from the effects instead.
- Texts lose the line break after what a spell needs, costs or builds ("Depletes 10 Static Command
  your Air Elemental", Flurry 707543, and others). The cut puts it back.
- Banner of Conquest (500264): the client's text says "by 5." without the %, though its tooltip has
  it. The cut adds it.
- The support track's damage taken debuffs (803505, 803513, 803514, 803721, 807464) share a client
  text about Jinxes that leaves out the damage taken. Douse (807559) and Flurry (807555) carry it too,
  with amounts that are their damage. The cut drops it, and keeps only each option's own text.
- Stand Against Darkness (707768): its 10% Holy damage done is on the enemy in the data, but the
  tooltip reads as the caster's. The cut leaves it out.
- Necessary Preparations (503920): the effects raise the enemy's chance to be hit by 3%, but the
  tooltip is about the Venomancer's Wilt critting. Which is right?
- Resource cost reductions (`MOD_POWER_COST_SCHOOL_PCT`) and shared damage (`SPLIT_DAMAGE_PCT`) have
  category `other`. The cut gives them `costReduction` and `damageShared`.

## Answered in release 2026-12-31+3

- Divine Fury (572051), Vulnerable (572056) and Justicar's Wrath (572067) had a class-wide `script`
  provider beside their talent's since release 2026-12-31+1. It's gone, and so is the cut's
  workaround. Pierced (570216) lost its extra one too.
- Groups 1015 (armor) and 1101 (magic damage taken) leave out Might and Melt, and Untimely
  Disposition, Touch of the Spirits, Psychic Suppression, Doused and Flurry. Each of those counts in
  full beside the group's strongest: the server multiplies every ungrouped effect, then the highest
  of each group (read from the code, not tested in game). That Doused and Flurry are left out looks
  like an oversight on the server, which may change it. Melt's real amount, 4% armor per Demonfire
  consumed, is set by a script; the data's 1 is a placeholder.

## Answered in release 2026-12-22+1

- Abyssal Aura (302580): its damage taken effect has school mask 0, and the server matches the mask
  against the damage's school, so it does nothing (read from the code, not tested in game). It now
  has category `other`, so the cut leaves it out for that too. Its text still says 5%, as the
  client's tooltip does: the server may fix it.
- Jungle Idol (505212) has the text for its 60 Nature resistance, and the client's placeholder text
  ("If you are reading this...") is gone. The cut still drops the placeholder, should it come back.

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
