import { describe, expect, it } from 'vitest'
import { textLines } from '../ui/textLines.ts'
import { plainText, textColor } from './format.ts'

describe('plainText', () => {
  it("drops the game's colour codes, in either case", () => {
    expect(plainText("Casting a |cffffffffBallad|R grants |CFFFFFFFFKnight's Song|r.")).toBe("Casting a Ballad grants Knight's Song.")
  })
})

describe('textLines', () => {
  it('sets a second tooltip apart: a rule, then its name', () => {
    expect(textLines('Grants Song.\n---\nSong\nMore armor.\n\nStacks.').map((l) => [l.kind, l.text])).toEqual([
      ['text', 'Grants Song.'],
      ['rule', ''],
      ['head', 'Song'],
      ['text', 'More armor.'],
      ['gap', ''],
      ['text', 'Stacks.'],
    ])
  })
})

describe('textColor', () => {
  it('lightens only the darkest class colours', () => {
    expect(textColor('#8a3303')).toBe('color-mix(in srgb, #8a3303 60%, white)')
    expect(textColor('#40c7eb')).toBe('#40c7eb')
    expect(textColor(undefined)).toBeUndefined()
  })
})
