import { useRef, useState } from 'react'
import { Icon } from '../ui/icons.tsx'
import { GROUP_COUNT, GROUP_SIZE, type Plan } from './plan.ts'

export interface PlanMenuProps {
  plans: Plan[]
  /** The open plan's id. */
  activeId: string
  onPick: (id: string) => void
}

/**
 * The menu of plans, under a chevron beside the plan's name. A popover, since the raid panel would
 * cut it off; the browser closes it on Escape or a click elsewhere.
 */
export function PlanMenu({ plans, activeId, onPick }: PlanMenuProps) {
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role=menuitemradio]') ?? [])]

  /** Under the button, moved left where it would leave the window. It scrolls with the page. */
  const place = () => {
    const at = button.current!.getBoundingClientRect()
    const el = menu.current!
    const left = Math.max(8, Math.min(at.left, document.documentElement.clientWidth - el.offsetWidth - 8))
    el.style.left = `${left + window.scrollX}px`
    el.style.top = `${at.bottom + 6 + window.scrollY}px`
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="icon-button plan-menu-button"
        popoverTarget="plan-menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Your plans"
        data-tip={open ? undefined : 'Your plans'}
      >
        <Icon name="chevronDown" />
      </button>
      <div
        ref={menu}
        id="plan-menu"
        className="plan-menu"
        popover="auto"
        role="menu"
        aria-label="Your plans"
        // Before it shows, so that it's never drawn elsewhere, and once its width is known.
        onBeforeToggle={(e) => {
          if (e.newState === 'open') place()
        }}
        onToggle={(e) => {
          const opened = e.newState === 'open'
          setOpen(opened)
          if (!opened) return
          place()
          items()
            .find((i) => i.getAttribute('aria-checked') === 'true')
            ?.focus()
        }}
        onKeyDown={(e) => {
          // The browser closes the menu; the page's own Escape would also drop the picked spec.
          if (e.key === 'Escape') e.stopPropagation()
          if (e.key === 'Tab') menu.current!.hidePopover()
          const all = items()
          const now = all.indexOf(document.activeElement as HTMLElement)
          const to = { ArrowDown: (now + 1) % all.length, ArrowUp: (now - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key]
          if (to === undefined) return
          e.preventDefault()
          all[to]?.focus()
        }}
      >
        {plans.map((p) => (
          <button
            key={p.id}
            type="button"
            role="menuitemradio"
            aria-checked={p.id === activeId}
            tabIndex={-1}
            className="plan-menu-item"
            onClick={() => {
              menu.current!.hidePopover()
              if (p.id !== activeId) onPick(p.id)
            }}
          >
            <span className="plan-menu-check">{p.id === activeId && <Icon name="check" size={14} />}</span>
            <span className="plan-menu-name">{p.name}</span>
            <span className="plan-menu-count">
              {p.members.length} / {GROUP_COUNT * GROUP_SIZE}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
