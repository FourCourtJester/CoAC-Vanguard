import { COAC_DOMAIN, COAC_SITE, ISSUES_URL, MASTERWORK_URL, REPO_URL } from '../data/links.ts'
import { Dialog } from './Dialog.tsx'

/** How to use the planner, from the top bar's help button. */
export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to use the planner" className="help" onClose={onClose}>
      <section>
        <h3>Vanguard and Conquest of AzerothCore</h3>
        <ul>
          <li>
            Vanguard plans raids for{' '}
            <a href={COAC_SITE} target="_blank" rel="noopener noreferrer">
              Conquest of AzerothCore
            </a>{' '}
            (CoAC): who goes in which group, and which buffs and debuffs the raid brings, misses or doubles up.
          </li>
          <li>
            Its classes, specs, talents and buffs come from{' '}
            <a href={MASTERWORK_URL} target="_blank" rel="noopener noreferrer">
              Masterwork
            </a>
            , the gear planner, which reads them from CoAC&rsquo;s game data.
          </li>
          <li>
            It&rsquo;s a fan project, not made or endorsed by the CoAC team or Blizzard. For the game itself go to{' '}
            <a href={COAC_SITE} target="_blank" rel="noopener noreferrer">
              {COAC_DOMAIN}
            </a>
            ; for a problem with the planner,{' '}
            <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
              report it here
            </a>
            . The{' '}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              source is on GitHub
            </a>
            .
          </li>
        </ul>
      </section>
      <section>
        <h3>Plans</h3>
        <ul>
          <li>
            <strong>New plan</strong> starts an empty raid. Plans are saved in this browser; switch between them from the menu and
            rename one in the box beside it.
          </li>
          <li>The link button copies a link to the plan. Whoever opens it, or pastes it in the import box, gets their own copy.</li>
          <li>The bin deletes the plan. Only its link can bring it back.</li>
        </ul>
      </section>
      <section>
        <h3>Building the raid</h3>
        <ul>
          <li>
            Pick a class from <strong>Add a class</strong> to show its specs on the left. The number on a spec is how many buffs
            it would fill or raise. The × takes the class off the list, not out of the raid.
          </li>
          <li>
            Drag a spec into a group, or click it and then an empty slot. The class&rsquo;s own icon adds a member with no spec
            yet, counting only what every spec of the class brings.
          </li>
          <li>Drag members between groups to move or swap them, and drag one back onto the class list to take it out.</li>
          <li>Raids are 8 groups of 5, up to 40 players. Party buffs reach only the member&rsquo;s own group.</li>
          <li>
            The raid&rsquo;s heading counts its tanks, healers, damage and supports; each member and spec shows its role icon.
          </li>
        </ul>
      </section>
      <section>
        <h3>Members</h3>
        <ul>
          <li>Click a member to see what they bring, change their group or take them out. Escape closes it.</li>
          <li>
            Optional talents start on. Turn one off if the player won&rsquo;t take it. Talents in a box are either-or: taking one
            drops the other, as in the game.
          </li>
          <li>
            Supports have a track of 4 picks. Vanguard picks them to cover what the raid lacks (dashed), with two supports
            sharing the work. Click an option to choose it yourself; <strong>Let Vanguard pick</strong> hands it back.
          </li>
          <li>
            Some buffs a player can only keep one of up at a time, such as a Witch Hunter&rsquo;s Edicts or a Sun
            Cleric&rsquo;s Devotions. They&rsquo;re under <strong>One at a time</strong>: Vanguard picks the one the raid
            lacks most (dashed), and you can choose another.
          </li>
        </ul>
      </section>
      <section>
        <h3>Coverage</h3>
        <ul>
          <li>
            The strip under the raid has a tile for each of the support track&rsquo;s 8 families (one support brings 4, two can
            bring them all) and each raid stat. A tile lights green when the raid has it, amber when a second source is wasted,
            and stays dark while it&rsquo;s missing. Click one for its details on the right.
          </li>
          <li>
            The panel on the right lists the rest: the raid&rsquo;s other buffs, party buffs and debuffs. Each says what it does,
            then every aura that could bring it, coloured by class (hover one for the class).
          </li>
          <li>
            <strong>Stats</strong> stack on the server, but only the largest of each counts; of the buffs under{' '}
            <strong>one of each</strong> a single source is enough; <strong>other buffs</strong> are one spell each.
          </li>
          <li>Clicking a tile or a row dims the specs that don&rsquo;t bring it. Hovering a spec shows what adding it would change.</li>
        </ul>
      </section>
    </Dialog>
  )
}
