/** Loads public/data/raid.json (see `raidFile.ts`) once. */
import { useEffect, useState } from 'react'
import type { RaidFile } from './raidFile.ts'

export type RaidData = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: RaidFile }

export function useRaidData(): RaidData {
  const [state, setState] = useState<RaidData>({ status: 'loading' })
  useEffect(() => {
    let live = true
    fetch(`${import.meta.env.BASE_URL}data/raid.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json() as Promise<RaidFile>
      })
      .then((data) => {
        if (live) setState({ status: 'ready', data })
      })
      .catch((e: unknown) => {
        if (live) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      live = false
    }
  }, [])
  return state
}
