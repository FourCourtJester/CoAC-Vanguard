# Requests for Masterwork's data

What Vanguard needs from Masterwork's `auras.json` that it doesn't have yet, or that looks off.
Masterwork is edited in its own repository; this list is passed on from here.

## Open (sent 2026-12-18, for the data of release 2026-12-17.2+5)

1. **Support track options with no aura are missing.** `auras.json` only holds auras, so these
   track options aren't in it at all: Neptulon's Wrath (Primalist/Grovekeeper), Surge of Might
   (Stormbringer/Wind), Inspiring Presence (Guardian/Inspiration), Purify Blood
   (Bloodmage/Fleshweaver), Command Aura (Ranger/Farstrider), Flurry (Stormbringer/Wind) and
   Heartbreak (Bloodmage/Fleshweaver). Clanlord's Totem (Barbarian/Ancestry) is only an allyArea
   aura with no group. Please export every track option's spells, aura or not: name, icon, tooltip
   text, cooldown and duration, and the spell groups they're in.
2. **The track as its own list.** For each support spec, its tiers (choiceGroup, level) and both
   options (talent ID, name, icon, spell IDs), and the family each option belongs to. The auras
   suggest the server's 2113xxx spell groups are the families (2113001, 2113003, 2113005, 2113008,
   2113009 and 2113012 appear). Do 2113002, 2113004, 2113006, 2113007, 2113010 and 2113011 exist,
   and are they the families with no aura (the Neptulon's Wrath family, the enemy debuff family)?
3. **The track's enemy debuffs.** To The Bone, Dissonance, Doused and Gutpiercer each have
   `MOD_DAMAGE_PERCENT_TAKEN = -2`, categorised `damageReduction`, which reads as the enemy taking
   less damage: please check the sign. They also share no spell group and have no clashes, so as
   exported, two supports' debuffs both apply. Is that right? Cursed Blood has the same aura at 0.
4. **Guardian/Inspiration's Banner of Swiftness and Knight's Song** lack the 2113008 and 2113003
   groups the other supports' haste and armor options are in. Is that the data or the server?
5. **Tier levels.** Barbarian/Ancestry and Stormbringer/Wind have a level 15 tier where the other
   supports have 20, and Ranger/Farstrider's Battle Screech tier is at 30 where the other supports'
   matching options are at 40. Are these the server's levels?
6. **Talent choices outside the track.** If the talent trees have other either-or picks (the
   octagon nodes), how can Vanguard tell, so it doesn't switch both on? Only the track has
   `choiceGroup` today.

Until these are answered, Vanguard infers a track option's family from its aura's stacking group,
and from the other option in its tier when it has none, and shows options with no aura by talent
name only.
