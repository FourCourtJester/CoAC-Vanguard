/**
 * Lets the browser's page translation (Google Translate in Chrome) work alongside React.
 *
 * Translating swaps each text node for a <font> holding the translation. React keeps the text node
 * it made, so adding or removing something beside it throws ("Failed to execute 'insertBefore' on
 * 'Node'") and takes the whole page down, and a change to its text never shows. This remembers which
 * <font> stands in for which text, uses it in the text's place, and puts the text back when it
 * changes, for the browser to translate again.
 *
 * From Hourglass (web/src/ui/translate.ts), with one addition: a sentence of several texts ("3" and
 * " / 40") is translated as one, which can leave some of its <font>s blank, so the whole sentence
 * goes back when one of its texts changes, or when React replaces an element's text whole.
 */
export function surviveTranslation() {
  const standIns = new WeakMap<Node, Element>()
  const originals = new WeakMap<Element, Text>()

  /** Puts back the texts of every sentence in the block `from` is in. */
  const restoreAround = (from: Element | null) => {
    let block = from
    while (block?.parentElement && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement
    for (const f of block?.querySelectorAll('font') ?? []) {
      const text = originals.get(f)
      if (text && !text.isConnected) f.replaceWith(text)
    }
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') {
        const font = standIns.get(r.target)
        if (font?.isConnected && !r.target.isConnected) restoreAround(font.parentElement)
        continue
      }
      // Where an element holds nothing but text, React swaps out its content, <font> and all.
      const swapped = [...r.removedNodes].some((n) => n instanceof Element && originals.has(n))
      if (swapped && [...r.addedNodes].some((n) => n instanceof Text && !standIns.has(n))) restoreAround(r.target as Element)
      // The <font> goes in just before the text, then the text comes out.
      const font = r.previousSibling
      if (!(font instanceof Element) || font.tagName !== 'FONT') continue
      for (const text of r.removedNodes) {
        if (!(text instanceof Text)) continue
        standIns.set(text, font)
        originals.set(font, text)
        observer.observe(text, { characterData: true })
      }
    }
  })
  observer.observe(document.documentElement, { childList: true, subtree: true })

  /** The node that is in `parent` for `child`: itself, its translation, or nothing. */
  const inPlace = (parent: Node, child: Node) => {
    if (child.parentNode === parent) return child
    const font = standIns.get(child)
    return font?.parentNode === parent ? font : null
  }

  const { insertBefore, removeChild } = Node.prototype
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    return insertBefore.call(this, node, before && inPlace(this, before)) as T
  }
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    const there = inPlace(this, child)
    if (there) removeChild.call(this, there)
    return child
  }
}
