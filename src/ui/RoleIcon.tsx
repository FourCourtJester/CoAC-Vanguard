import type { SpecRole } from '../data/raidFile.ts'
import { iconUrl } from '../data/links.ts'
import { ROLE_LABELS } from '../raid/labels.ts'

/** A role's icon from Masterwork's site (the game's group finder art), hidden if it fails to load. */
export function RoleIcon({ role, size = 16, tip }: { role: SpecRole; size?: number; tip?: boolean }) {
  return (
    <img
      className="role-icon"
      src={iconUrl(`role_${role}`)}
      alt={ROLE_LABELS[role]}
      width={size}
      height={size}
      draggable={false}
      data-tip={tip ? ROLE_LABELS[role] : undefined}
      onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
    />
  )
}
