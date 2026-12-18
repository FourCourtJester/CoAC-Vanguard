import { describe, expect, it } from 'vitest'
import { parseShown } from './shownClasses.ts'

describe('shown classes', () => {
  it('keeps unique class IDs in order', () => {
    expect(parseShown('[23, 12, 23]')).toEqual([23, 12])
  })

  it('drops anything malformed', () => {
    expect(parseShown(null)).toEqual([])
    expect(parseShown('not json')).toEqual([])
    expect(parseShown('{"a":1}')).toEqual([])
    expect(parseShown('[1.5, -2, "3", 4]')).toEqual([4])
  })
})
