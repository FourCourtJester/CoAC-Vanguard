/**
 * A line of a game text: some texts carry a second tooltip under a `---` line, with its name first.
 * An empty line is a gap.
 */
export interface TextLine {
  kind: 'text' | 'head' | 'rule' | 'gap'
  text: string
}

export function textLines(text: string): TextLine[] {
  const lines = text.split('\n').map((l) => l.trim())
  return lines.map((line, i) => {
    if (line === '---') return { kind: 'rule', text: '' }
    if (!line) return { kind: 'gap', text: '' }
    return { kind: lines[i - 1] === '---' ? 'head' : 'text', text: line }
  })
}
