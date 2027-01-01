/**
 * What's changed, newest first, for the planner's Changelog box, as in Masterwork. Add an entry
 * when something players would notice ships: a short headline, then the details.
 */
export interface ChangelogEntry {
  /** YYYY-MM-DD. */
  date: string
  headline: string
  changes: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2027-01-01',
    headline: 'Debuffs that count on top',
    changes: [
      "Of armor and magic damage taken only the strongest debuff counts, but a few count on top of it: Might and Melt for armor, and Untimely Disposition, Psychic Suppression, Touch of the Spirits, Doused and Flurry for magic damage taken. Their lines on the Debuffs tab now say so.",
      "New on the Debuffs tab: Attack power %. The Domination Reaper's Essence Binder lowers the boss's attack power by 10%, where the other attack power debuffs take off a flat amount.",
    ],
  },
  {
    date: '2026-12-31',
    headline: "Debuffs that don't add up",
    changes: [
      "The game data now says that of most armor debuffs only the strongest counts, and the same for magic damage taken. Open either line on the Debuffs tab to read that, with the few debuffs the data doesn't cover, such as Might. Healing received works the same way and now says so too.",
      "In the member panel, such a debuff says \"Only the strongest counts\" when the raid has another. It isn't called wasted: some of the largest last only 5 seconds, so a smaller one can still count in between.",
    ],
  },
  {
    date: '2026-12-27',
    headline: 'Missing buffs say who could switch',
    changes: [
      "When the raid lacks a buff that one of its members could bring instead of another, the coverage list and the Base stats and stat tiles' details now say so. A lone Seraphim that Vanguard gave Greater Devotion of Dawn, for example, can bring Greater Devotion of Emperors instead. Click the line to open that member and switch.",
      "Buffs that can't be kept up, such as Scroll of Hope, Moonwell or War Cry, now say so in the coverage list and the member panel: how long they last and how often they can be cast, without talents that shorten the wait.",
      "Attack power from percentages and flat attack power (Greater Devotion of Dawn, Song of Steel) now have different names, since they stack. The Attack power % tile says when the raid has flat attack power too, so \"Missing\" there doesn't read as no attack power at all.",
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Shorter optional talents',
    changes: [
      "A member's optional talents now have their checkbox right beside the buff or debuff they bring, instead of naming the talent and then the buff. When the talent has another name, it's in the tooltip.",
      "Gaze of Theradras no longer counts as slowing the boss's attacks by 50%. It's the Primalist's taunt, and slows only the target's next attack.",
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Clearer support track descriptions',
    changes: [
      "Each support option now shows its own description once. Some repeated it, or added lines the game left over from other spells: Jinxes on To The Bone, Dissonance, Douse, Gutpiercer and Flurry, and a second, wrong amount on Douse and Flurry.",
      "Descriptions that come with a second tooltip, such as Infused With Power, show it apart, as in game, and costs such as Flurry's have their own line. Banner of Conquest now says 5%, not 5.",
      "Damage taken no longer says both that its options stack and that they don't: the game data doesn't say, so now Vanguard says that.",
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Groups sort themselves',
    changes: [
      'Every raid group now lists its tanks first, then healers, damage and supports, wherever in the group you drop them. Members with no spec yet come last.',
      'Plans and links you already have are sorted too. Drag one member onto another of the same role to swap their order.',
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Cooldown is now Bonus damage',
    changes: [
      "The support track's Cooldown tile is now called Bonus damage, after what Neptulon's Wrath and its equivalents do: add damage to everyone's direct hits.",
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Vanguard is out of alpha',
    changes: [
      'The planner now covers what it set out to: the buffs, debuffs, support tracks and talents of all 21 classes. The Alpha badge is gone.',
      "It still goes by the game's data, so if something looks different in game, please tell us with Report a problem.",
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Talents that make buffs stronger',
    changes: [
      "Talents that strengthen a buff or debuff now count, for every class: a Sun Cleric with Devotee gives 12% to all stats, not 10%. They're on from the start; click a member to turn one off.",
      "The strip, the coverage lists and the previews use each player's own amounts, so a talent can decide whose buff counts.",
      "A buff's description shows the raised amount and the talent it comes from. One the raid lacks says which talent would make it stronger.",
      'Arcane resistance, mana regeneration and War Cry no longer show a % sign, as their amounts are plain numbers. Slower casting now does.',
    ],
  },
  {
    date: '2026-12-23',
    headline: 'More room for the raid',
    changes: [
      "The plan's name is now the raid panel's title: click it to rename the plan. The menu of plans, the link, the bin and New plan sit beside it. The menu shows how many players each plan has.",
      'Without a row of their own above, the classes, raid and coverage panels are all taller.',
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Debuffs at full stacks',
    changes: [
      "A debuff that stacks now counts at its full stacks even when its text doesn't say so: Bioerosion lowers armor by 20%, not 4%.",
      'Drown and Mind Melt were counted too high, by stacks of something else they do.',
      'The Debuffs tab now comes second, before Party.',
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Debuffs grouped by what they do',
    changes: [
      'The Debuffs tab now has a line for each thing a debuff does to the boss, such as Armor or Magic damage taken, instead of one for each of the 130 or so debuffs. Those that make the raid hit harder come first, then those that weaken the boss.',
      'Each line shows what the raid has, how strong it is and how long it lasts. Click one to see every debuff that does it and who brings it.',
      "The number on each spec, and the preview when you hover one, now count a debuff only when it's a kind the raid lacks or a stronger one.",
      'Whispers of Yogg-Saron is now listed with the raid buffs, not the debuffs.',
    ],
  },
  {
    date: '2026-12-23',
    headline: 'Every buff and debuff has a description',
    changes: [
      'Buffs and debuffs that had no description now say what they do, and so do their tooltips.',
      "Bonuses that only the caster or its pet gets no longer count for the raid. Protection From Light now counts as 3% damage reduction like the others, not 10%, and Eldritch Obelisk and Heroic Deeds are no longer listed.",
      'Buffs that lower resource costs are now listed: Greater Etching of the Magi, Greater Resourceful Wuju and Greater Mark of Zeliek for the raid, Horn of Perseverance and Ancient of Lore for the party.',
      'The debuff list is shorter: 19 that only help the player who casts them, or do nothing for the raid, are gone.',
    ],
  },
  {
    date: '2026-12-23',
    headline: 'A tidier plan bar and first page',
    changes: [
      'The import box is gone: open a plan link, or paste it in the address bar, and the plan is added to the menu, as on Masterwork and Hourglass.',
      'With no raid plan yet, the button to start one sits in the middle of the page.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Works with page translation',
    changes: ["With the page translated by Google Translate, the raid count, buff counts and member details now keep up as you change the raid. Before, they could show old numbers or the wrong player."],
  },
  {
    date: '2026-12-22',
    headline: 'Two descriptions fixed',
    changes: ['Jungle Idol now says it gives 60 Nature resistance, and Bone Toss says how much attack power it takes: 223. The game data is release 2026-12-22+1.'],
  },
  {
    date: '2026-12-22',
    headline: 'More enemy debuffs',
    changes: [
      'Added 32 debuffs the data lacked, such as Psychic Suppression (15% more damage taken), Justicar’s Wrath and Vulnerable (10% more magic damage taken), Terrasurge (half armor) and Precision Shot (4% more physical damage taken).',
      'Heartbreak shows its real 165 attack and spell power, not 1.',
      'Sporelord and Fetid Mark are gone, as the server never casts them, and so is Gaze of Ysera, which gave the raid nothing.',
      'A buff one player brings in two versions, such as Necessary Preparations, no longer looks doubled up.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Abyssal Aura taken out',
    changes: ['The Knight of Xoroth’s Abyssal Aura is no longer listed. Its tooltip says 5% less damage taken, but as the server is set up it reduces nothing.'],
  },
  {
    date: '2026-12-22',
    headline: 'Buffs the data was missing',
    changes: [
      'Added 17 buffs and debuffs the game’s scripts cast, which the data lacked: the Knight of Xoroth’s Pestilences of Conquest and Famine, Guardian standards, Witch Doctor idols and effigies, Primal Totem, Roaring Pyre, Sacred Grove, Blood Mark and more.',
      'Standards, idols, effigies and Pestilences are one at a time: the member panel lets you choose which.',
      'Healing cooldowns such as Moonwell and Sacred Grove are listed under Healing taken as cooldowns. They no longer hide a missing 6% buff, or make one look wasted.',
      'Precision Shot, Scattered Stars and Napalm are gone from the debuffs: they only help the player who casts them.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Physical and spell haste, apart',
    changes: [
      'Physical haste (melee and ranged) and spell haste are now separate stats, as on the server. A 10% physical haste buff no longer hides that the casters have none, or makes a spell haste buff look wasted.',
      'Supports’ haste picks give both kinds, so Vanguard now picks them when either is worth having.',
      'Tailwind shows its 5% haste, not the 10% damage it gives its caster.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Data from Spellbook',
    changes: [
      'The game data now comes from Spellbook, the data the three companion sites share, at release 2026-12-20+5. Nothing in it changes for raids.',
    ],
  },
  {
    date: '2026-12-20',
    headline: 'Base stats, stat by stat',
    changes: [
      'The stat buffs were all called Stats. Each row now names its stat: Strength, Agility, Stamina, Intellect, Spirit, or All stats for the 10% buffs.',
      'They’re different buffs that all stack, so a raid wants one of each. The strip’s Stats tile, which was only Intellect, is now Base stats: it counts how many of the six the raid has, and opens to list them. It also notes that armor buffs add 12 to every stat on top.',
    ],
  },
  {
    date: '2026-12-20',
    headline: 'Only the largest heal counts',
    changes: [
      'Buffs to healing taken don’t stack in the game: only the largest one counts. Shadra’s Presence, Ring of Life, Solar Invigoration, Moonwell and the others now share one Healing taken row, and the separate Shadra’s Presence tile is gone from the strip.',
      'Moonwell keeps its own row too, for its mana regeneration, and counts in Healing taken as well.',
      'Resistance buffs are compared school by school: the largest Fire resistance counts, and so on. The same goes for debuffs that lower healing or spell crit taken.',
      'New game data from 20 December.',
    ],
  },
  {
    date: '2026-12-20',
    headline: 'One frame for all three sites',
    changes: [
      'Masterwork, Hourglass and Vanguard now share a top bar: the other two sites are logos on the right, beside help, CoAC’s crest and GitHub.',
      'The help dialog starts with About Vanguard: what it is, the fan-project note, the companion sites, the source and its licence, and where to report a problem.',
      'The Sponsor and Ko-fi buttons are a deeper shade, so their white text is easier to read.',
      'New game data from 19 December. Ballad of the Dragonslayer is now one debuff, at its level 60 rank.',
      'The coverage row of support track buffs is now labelled Support, not Track.',
    ],
  },
  {
    date: '2026-12-19',
    headline: 'Buffs credited as the game does',
    changes: [
      'Primalists no longer bring Acid Spit, Sting or Demoralizing Screech. They’re abilities of a Wildwalker’s tamed pet, which the planner doesn’t track, and they were showing up for every Primalist spec.',
      'A player keeps only one of a set of buffs up at a time, as in the game: one Edict per Witch Hunter, one Devotion per Sun Cleric, one Rite per Reaper and so on. Vanguard picks the one the raid lacks most, and the member panel lets you choose another under One at a time.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Roles',
    changes: [
      'The raid heading counts its tanks, healers, damage and supports, and every member and spec shows its role icon, from the game’s group finder.',
      'Buff values and descriptions now agree: the descriptions give the numbers at level 60, as the server does.',
      'Frenzy and other buffs a talent gives through a class script now come only from that talent’s spec.',
      'Groups 5 to 8 keep their headings clear of the groups above on smaller screens: the raid scrolls instead.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Coverage at a glance',
    changes: [
      'A strip under the raid has a tile for each support track family and each raid stat: dark while missing, green when the raid has it, amber when a source is wasted. Click one for its details.',
      'Each buff in the coverage list says what it does, with its numbers picked out, and names every aura that could bring it, coloured by class.',
      'The member panel shows the spec in its class colour, boxes either-or talents together and gives everything more room.',
      'A help button in the top bar explains the planner, and CoAC’s crest links to its site.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Vanguard alpha',
    changes: [
      'Plan raids of up to 40 in 8 groups of 5: add classes from the list, then drag a spec into a group or click it and then a slot.',
      'See which buffs and debuffs the raid brings, misses or doubles up, raid-wide and per group, from Masterwork’s class data.',
      'Supports pick their 4 track options to cover what the raid lacks, two supports sharing the work; pick one by hand to override.',
      'Turn off optional talents a player won’t take. Plans are saved in the browser and shared as links.',
    ],
  },
]
