import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { textLines } from './textLines.ts'

/** How long the pointer rests on something before its tip shows, in milliseconds. */
const DELAY = 250
/** Room kept from the window's edges, and between the tip and what it's about. */
const MARGIN = 8
const GAP = 10

/** Above the element, left edges aligned; below it when there's no room; kept on screen. */
function placeAbove(rect: DOMRect, size: { width: number; height: number }): { left: number; top: number } {
  const clamp = (v: number, max: number) => Math.max(MARGIN, Math.min(v, max - MARGIN))
  let top = rect.top - GAP - size.height
  if (top < MARGIN) top = rect.bottom + GAP
  return { left: clamp(rect.left, window.innerWidth - size.width), top: clamp(top, window.innerHeight - size.height) }
}

/**
 * The site's own tooltips, in place of the browser's, as in Masterwork: any element with a
 * `data-tip` shows it while the pointer is over it or it has keyboard focus. Moving from one to the
 * next while a tip is up shows the next at once. A tip with several lines (`\n`) shows its first
 * line as a heading.
 */
export function TipLayer() {
  const [tip, setTip] = useState<{ text: string; rect: DOMRect }>()
  const box = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()

  useEffect(() => {
    let timer: number | undefined
    let current: Element | null = null
    let showing = false
    const show = (el: Element | null, delay: number) => {
      if (el === current) return
      current = el
      window.clearTimeout(timer)
      const text = el?.getAttribute('data-tip')
      if (!el || !text) {
        showing = false
        return setTip(undefined)
      }
      timer = window.setTimeout(() => {
        showing = true
        setTip({ text, rect: el.getBoundingClientRect() })
      }, delay)
    }
    const find = (target: EventTarget | null) => (target instanceof Element ? target.closest('[data-tip]') : null)
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') show(find(e.target), showing ? 0 : DELAY)
    }
    const focus = (e: FocusEvent) => {
      // Only keyboard focus: a click's focus would bring the tip back on what was just clicked.
      if (e.target instanceof Element && e.target.matches(':focus-visible')) show(find(e.target), 0)
    }
    const away = () => show(null, 0)
    const out = (e: MouseEvent) => {
      if (!e.relatedTarget) away() // left the window
    }
    document.addEventListener('pointerover', over)
    document.addEventListener('mouseout', out)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', away)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', away)
    document.addEventListener('dragstart', away)
    window.addEventListener('scroll', away, true)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('mouseout', out)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', away)
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', away)
      document.removeEventListener('dragstart', away)
      window.removeEventListener('scroll', away, true)
    }
  }, [])

  // Measure the tip, then place it so it stays on screen.
  useLayoutEffect(() => {
    if (!tip || !box.current) return setPosition(undefined)
    setPosition(placeAbove(tip.rect, box.current.getBoundingClientRect()))
  }, [tip])

  if (!tip) return null
  const [head, ...rest] = tip.text.split('\n')
  return createPortal(
    <div
      ref={box}
      className="tip"
      role="tooltip"
      style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {rest.length ? (
        <>
          <div className="tip-head">{head}</div>
          {textLines(rest.join('\n')).map((line, i) => (
            <div key={i} className={line.kind === 'text' ? undefined : `text-${line.kind}`}>
              {line.text}
            </div>
          ))}
        </>
      ) : (
        head
      )}
    </div>,
    document.body,
  )
}
