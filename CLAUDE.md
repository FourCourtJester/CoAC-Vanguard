# Vanguard

A raid planner for Conquest of AzerothCore (CoAC), companion to the Masterwork gear planner and the Hourglass sim.

Rules that always hold:

- Read [PLAN.md](PLAN.md) before you start, and keep it current when a decision changes.
- Data comes from Spellbook's generated files (the `coac-spellbook` submodule, pinned to a data tag). Vanguard never reads the game client or the server directly.
- Don't edit Spellbook, Masterwork or Hourglass from this repo. If they need something, say so in the pull request.
- Work on a branch and open a pull request. Pushes to `main` deploy the live site.
- Keep your branch current with `git merge origin/main`. Don't rebase or force-push.
- No model names or IDs in commits, code or docs.
- End every commit message with `Co-Authored-By: Claude <noreply@anthropic.com>`, so Claude is credited as a co-author. Keep the name plain "Claude", with no model name.
- Commit as `FourCourtJester <1457856+FourCourtJester@users.noreply.github.com>`, never a personal email address. Before your first commit, run `git config user.name "FourCourtJester"` and `git config user.email "1457856+FourCourtJester@users.noreply.github.com"`.
- Don't reformat files you didn't otherwise change.

Commands run from the repo root:

- `npm install`, then `npm run dev` for the local site.
- `npm test` and `npm run build` before you open a pull request.
