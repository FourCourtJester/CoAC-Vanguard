import { describe, expect, it } from 'vitest'
import { textColor } from './format.ts'

describe('textColor', () => {
  it('lightens only the darkest class colours', () => {
    expect(textColor('#8a3303')).toBe('color-mix(in srgb, #8a3303 60%, white)')
    expect(textColor('#40c7eb')).toBe('#40c7eb')
    expect(textColor(undefined)).toBeUndefined()
  })
})
