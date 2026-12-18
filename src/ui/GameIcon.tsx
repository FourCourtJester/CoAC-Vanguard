import { useState } from 'react'
import { iconUrl } from '../data/links.ts'

/** A game icon from Masterwork's site, or the name's initials on the class colour when it has none. */
export function GameIcon({ icon, name, color, size = 32 }: { icon?: string; name: string; color?: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const style = { width: size, height: size, borderColor: color }
  if (!icon || failed) {
    const initials = name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
    return (
      <span className="game-icon game-icon-blank" style={{ ...style, background: color }} aria-hidden="true">
        {initials}
      </span>
    )
  }
  return <img className="game-icon" src={iconUrl(icon)} alt="" draggable={false} width={size} height={size} style={style} loading="lazy" onError={() => setFailed(true)} />
}
