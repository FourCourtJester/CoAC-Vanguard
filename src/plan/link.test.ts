import { describe, expect, it } from 'vitest'
import { linkQuery, parsePlan, planFromLink, planLink, serializePlan } from './link.ts'
import type { Plan } from './plan.ts'

const plan: Plan = {
  id: 'pabc123',
  name: 'Tuesday: Molten Core & more',
  members: [
    { classId: 31, specId: 58, group: 1 },
    { classId: 21, specId: 28, group: 2 },
    { classId: 21, group: 2 },
    { classId: 27, specId: 46, group: 8, off: [11, 300] },
    { classId: 31, specId: 58, group: 3, off: [5], track: [11134, 11243] },
    { classId: 15, specId: 21, group: 4, buffs: [523510] },
  ],
}

describe('share links', () => {
  it('round-trips a plan through its link', () => {
    const link = planLink(plan, 'https://example.org/CoAC-Vanguard/')
    expect(link.startsWith('https://example.org/CoAC-Vanguard/#/?i=pabc123&')).toBe(true)
    expect(planFromLink(link)).toEqual(plan)
  })

  it('writes members as group:class:spec', () => {
    expect(serializePlan(plan)).toContain('&m=1:31:58&m=2:21:28&m=2:21:&m=8:27:46:x11.x300&m=3:31:58:x5.t11134.t11243&m=4:15:21:b523510')
  })

  it('ignores kit tokens it does not know', () => {
    const parsed = parsePlan(new URLSearchParams('i=pabc123&n=Raid&m=1:3:12:x7.y8.t9.x.t1a.b4'))
    expect(parsed?.members).toEqual([{ classId: 3, specId: 12, group: 1, off: [7], track: [9], buffs: [4] }])
  })

  it('reads a bare query string', () => {
    expect(planFromLink(serializePlan(plan))).toEqual(plan)
  })

  it('ignores a player name after the spec, as early links carried', () => {
    const parsed = parsePlan(new URLSearchParams('i=pabc123&n=Raid&m=1:3:12:Thrall&m=2:7::Odd%3AName'))
    expect(parsed?.members).toEqual([
      { classId: 3, specId: 12, group: 1 },
      { classId: 7, group: 2 },
    ])
  })

  it('drops malformed members and keeps the rest', () => {
    const parsed = parsePlan(new URLSearchParams('i=pabc123&n=Raid&m=1:3:&m=9:3:&m=1:0:&m=junk&m=4:5:6'))
    expect(parsed?.members).toEqual([
      { classId: 3, group: 1 },
      { classId: 5, specId: 6, group: 4 },
    ])
  })

  it('gives a plan with a bad or missing ID a new one', () => {
    const parsed = parsePlan(new URLSearchParams('i=nope&n=Raid'))
    expect(parsed?.id).toMatch(/^p[0-9a-z]+$/)
    expect(parsed?.id).not.toBe('nope')
  })

  it('finds no plan in an address without one', () => {
    expect(linkQuery('https://example.org/CoAC-Vanguard/')).toBeUndefined()
    expect(linkQuery('https://example.org/CoAC-Vanguard/#/')).toBeUndefined()
    expect(planFromLink('')).toBeUndefined()
  })
})
