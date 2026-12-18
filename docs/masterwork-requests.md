# Requests for Masterwork's data

What Vanguard needs from Masterwork's `auras.json` that it doesn't have yet, or that looks off.
Masterwork is edited in its own repository; this list is passed on from here.

## Open (for the data of release 2026-12-18+1)

1. **Gutpiercer's sign.** The other support track debuffs (To The Bone, Dissonance, Doused,
   Flurry, Cursed Blood's 803722) now read `MOD_DAMAGE_PERCENT_TAKEN = 2`, but Ranger/Farstrider's
   Gutpiercer (803505) still reads `-2`, categorised `damageReduction`. It looks like it was missed
   by `SERVER_VALUE_PATCHES`.
2. **Class-wide script providers beside a talent.** 24 auras have a provider with `via: "script"`,
   no talent and no specs, next to a provider of the same class that names a talent: Frenzy, Red
   Thirst and Horn of War (Ranger, Bloodmage), Banner of Conquest and Banner of Swiftness
   (Guardian), Frozen Blades and Uniting Voice (Barbarian), and others. Read as written, every
   spec of the class always has the aura, so any Ranger brings Frenzy's 30% haste. The script is how
   the talent works, so Vanguard now drops such a provider when it cuts its data. Could Masterwork
   leave it out, or tie it to the talent? Script providers with no talent beside them (Devotion
   Aura, Moonkin's Presence, the Greater Devotions and so on) are kept as always.
3. **Spec roles and role icons.** Vanguard would like to show each spec's role (tank, healer,
   damage, support) on the palette and in the groups. The data has no role per spec (`specs` has
   `primaryStat` and a description), and `public/icons` has no role icons. CoAC's `ChrSpecs.dbc`
   has over 60 columns and Masterwork reads 9 of them, so a role may already be among the rest;
   failing that, a hand-kept list by spec ID would do. The 3.3.5 client should hold the icons in
   `Interface\LFGFrame\UI-LFG-ICON-ROLES.blp`, one texture with the three side by side; support
   would need its own. Could Masterwork add `role` to each spec in `items.json` and extract the
   role icons as separate PNGs beside the others?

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
