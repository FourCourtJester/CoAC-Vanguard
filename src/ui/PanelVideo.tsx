import { useSyncExternalStore } from 'react'
import { COA_LANDING_VIDEO } from '../data/links.ts'

/**
 * CoAC's landing video, the raid panel's base layer as in Masterwork's planner. Left out for
 * visitors who prefer less motion, and hidden if it fails to load.
 */
export function PanelVideo() {
  const reducedMotion = useReducedMotion()
  if (reducedMotion) return null
  return (
    <video
      className="panel-video"
      src={COA_LANDING_VIDEO}
      autoPlay
      muted
      loop
      playsInline
      aria-hidden="true"
      onError={(e) => (e.currentTarget.style.display = 'none')}
    />
  )
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED_MOTION)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
  )
}
