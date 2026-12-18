import { describe, expect, it } from 'vitest'
import { linkQuery, parsePlan, planFromLink, planLink, serializePlan } from './link.ts'
import type { Plan } from './plan.ts'

const plan: Plan = {
  id: 'pabc123',
  name: 'Tuesday: Molten Core & more',
  members: [
    { name: 'Thrall', classId: 3, specId: 12, group: 1 },
    { name: 'Odd:Name, with=stuff&things', classId: 7, group: 8 },
  ],
}

describe('share links', () => {
  it('round-trips a plan through its link', () => {
    const link = planLink(plan, 'https://example.org/CoAC-Vanguard/')
    expect(link.startsWith('https://example.org/CoAC-Vanguard/#/?i=pabc123&')).toBe(true)
    expect(planFromLink(link)).toEqual(plan)
  })

  it('reads a bare query string', () => {
    expect(planFromLink(serializePlan(plan))).toEqual(plan)
  })

  it('drops malformed members and keeps the rest', () => {
    const parsed = parsePlan(new URLSearchParams('i=pabc123&n=Raid&m=1:3::Ok&m=9:3::BadGroup&m=1:0::NoClass&m=junk'))
    expect(parsed?.members).toEqual([{ name: 'Ok', classId: 3, group: 1 }])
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
