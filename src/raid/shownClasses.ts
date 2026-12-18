/**
 * The classes shown in the palette, in the order they were added: chosen from its dropdown, and
 * kept in the browser's local storage so the palette reopens as it was left. A view setting, not
 * part of any plan.
 */
import { useEffect, useState } from 'react'

const KEY = 'vanguard-palette'

/** Reads the stored list: unique positive whole numbers, anything else dropped. */
export function parseShown(text: string | null): number[] {
  if (!text) return []
  try {
    const raw = JSON.parse(text) as unknown
    if (!Array.isArray(raw)) return []
    return [...new Set(raw.filter((id): id is number => Number.isInteger(id) && id > 0))]
  } catch {
    return []
  }
}

function load(): number[] {
  try {
    return parseShown(localStorage.getItem(KEY))
  } catch {
    return [] // storage unavailable (a private window)
  }
}

export function useShownClasses(): [number[], (ids: number[]) => void] {
  const [shown, setShown] = useState(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(shown))
    } catch {
      // Not saved: the palette starts empty next time.
    }
  }, [shown])
  return [shown, setShown]
}
