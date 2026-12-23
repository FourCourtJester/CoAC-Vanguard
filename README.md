# Vanguard Raid Planner

A raid planner for Conquest of AzerothCore (CoAC). It's the companion to the
[Masterwork gear planner](https://github.com/FourCourtJester/CoAC-Masterwork) and the
[Hourglass sim](https://github.com/FourCourtJester/CoAC-Hourglass). [PLAN.md](PLAN.md) has
the design.

CoAC has 21 classes and 70 specs, and many of their buffs and debuffs overlap or can't be stacked.
Vanguard shows which buffs a raid composition brings, which are missing, and which are wasted.

- **Build the raid.** Flex raids of 10 to 40, in 8 groups of 5. Add classes to the palette, then drag
  a spec into a slot, or click a spec and then a slot. A member can be a class with no spec yet.
- **See the coverage.** The strip under the raid lights up each support track family and each raid
  stat once it's covered, and turns amber when a source is wasted. Click a tile for who brings it.
  The side panel lists the other raid buffs, debuffs and party buffs, each with its value, the classes
  that bring it, and every class that could fill it. Debuffs are grouped by what they do to the boss.
- **Tune each member.** Select a member to move it between groups, switch off optional talents
  (those that bring a buff and those that make one stronger), pick
  either-or talents, and choose a support spec's track options (Vanguard picks the best ones until you
  do).
- **Roles at a glance.** Each slot shows its tank, healer, damage or support role, and the raid
  heading counts them. Groups sort themselves: tanks, healers, damage, then supports.
- **Plan while you browse.** Each spec in the palette shows how many buffs it would add, and hovering
  it marks the tiles it would fill.
- **Keep and share plans.** Plans are saved in your browser. A plan's share link carries the whole
  plan, so opening it (or pasting it into the address bar) gives someone else the same raid.

Live at [fourcourtjester.github.io/CoAC-Vanguard](https://fourcourtjester.github.io/CoAC-Vanguard/). A fan
project for [Conquest of AzerothCore](https://coa-core.org/), not made or endorsed by Blizzard.

Found something wrong? [Open an issue](https://github.com/FourCourtJester/CoAC-Vanguard/issues).

If it's useful to you, you can support it through
[GitHub Sponsors](https://github.com/sponsors/FourCourtJester) or
[Ko-fi](https://ko-fi.com/fourcourtjester).

## Development

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

It's a Vite + React + TypeScript single-page app with no backend. Plans live in the browser's
localStorage and leave it only as share links.

## Raid data

The app reads `public/data/raid.json`. Vanguard doesn't read the game client or the server: it cuts
that file from the data [Spellbook](https://github.com/FourCourtJester/CoAC-Spellbook) generates
(`data/items.json` and `data/auras.json`), the game data all three companion sites share. Spellbook
is a git submodule at `coac-spellbook/`, pinned to a data tag. The generated file is committed, so
you only need this to refresh it, and the build doesn't need the submodule.

To refresh it, fetch the submodule and move it to the new tag, then run the cut:

```bash
git submodule update --init
```

```bash
git -C coac-spellbook fetch --tags
```

```bash
git -C coac-spellbook checkout data-<version>
```

```bash
npm run data
```

That reads `coac-spellbook`. To read another Spellbook checkout, give its path:

```bash
npm run data -- /path/to/CoAC-Spellbook
```

It prints what it wrote and which release and data version it came from. Commit the new pin with
`raid.json`. What the cut keeps and leaves out is in [PLAN.md](PLAN.md#data), and anything Vanguard
still needs from the data is in [docs/spellbook-requests.md](docs/spellbook-requests.md).

Class, spell and role icons and the companion sites' logos are loaded from Spellbook's site rather
than copied here.

## Deployment

Every push to `main` deploys the site to GitHub Pages (`.github/workflows/deploy.yml`): it installs,
tests, builds and publishes `dist`. Work happens on branches and reaches `main` by pull request.

The repository's Pages source must be set to GitHub Actions once (Settings, Pages, Build and
deployment, Source).

## License

The planner's code is under the MIT license ([LICENSE](LICENSE)), the same as
[Masterwork](https://github.com/FourCourtJester/CoAC-Masterwork) and
[Hourglass](https://github.com/FourCourtJester/CoAC-Hourglass).

That license covers only the code written for this project. It doesn't cover the game material the
planner shows, which belongs to its owners and isn't ours to license:

- Class, spec, talent and spell data under `public/data/` comes from Spellbook's data, which is
  extracted from the
  [Conquest of AzerothCore server repository](https://github.com/Conquest-of-AzerothCore/azerothcore-wotlk-coa)
  (GPL-2.0) and the game client. CoAC's custom content (its classes, specs and systems) is the CoAC
  team's.
- Icons and artwork loaded from Spellbook's site are Blizzard Entertainment's. The CoAC crest and
  video are the Conquest of AzerothCore team's, loaded from their site.

World of Warcraft and Blizzard Entertainment are trademarks or registered trademarks of Blizzard
Entertainment, Inc. This is a free, unofficial fan project, not affiliated with or endorsed by
Blizzard Entertainment or the Conquest of AzerothCore team.
