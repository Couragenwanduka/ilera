import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'

export type SelectOption = { value: string; label: string; disabled?: boolean }

type Props = {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  /** Shown when the value matches no option. */
  placeholder?: string
  disabled?: boolean
  /** 'field' matches the form inputs; 'compact' is the short pill in headers and rows; 'cell' fits a table cell. */
  size?: 'field' | 'compact' | 'cell'
  /** Extra classes for the button, e.g. a width. */
  className?: string
  'aria-label'?: string
  id?: string
}

const LOOK = {
  field: 'min-h-[46px] w-full rounded-xl border-[1.5px] px-3.5 py-2.5 text-[15px]',
  compact: 'h-10 rounded-xl border px-3 text-sm font-semibold',
  cell: 'h-9 w-full rounded-lg border px-1.5 text-[13px]',
}

/**
 * The staff app's dropdown: a select-only combobox (WAI-ARIA pattern). Focus stays on the
 * button; arrow keys, Home and End move, letters jump, Enter or Space picks, Escape closes.
 * The list is drawn inside <main>, so Night Shift colours apply and scrolling panels do
 * not cut it off.
 */
const Select = ({ value, onChange, options, placeholder = 'Choose…', disabled = false, size = 'field', className = '', id, ...aria }: Props) => {
  const listId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [place, setPlace] = useState<{ host: HTMLElement; left: number; top?: number; bottom?: number; width: number; maxHeight: number } | null>(null)
  const typed = useRef({ text: '', at: 0 })
  const chosen = options.findIndex((o) => o.value === value)
  const enabled = (i: number) => i >= 0 && i < options.length && !options[i].disabled

  const step = (from: number, by: 1 | -1) => {
    for (let i = from + by; i >= 0 && i < options.length; i += by) if (enabled(i)) return i
    return from
  }
  const first = () => step(-1, 1)
  const last = () => step(options.length, -1)

  const show = (at = chosen >= 0 ? chosen : first()) => { if (!disabled) { setActive(at); setOpen(true) } }
  const close = () => { setOpen(false); setActive(-1) }
  const pick = (i: number) => {
    if (!enabled(i)) return
    if (options[i].value !== value) onChange(options[i].value)
    close()
    button.current?.focus()
  }

  // Where the list goes: under the button, or above it when there is more room there.
  useLayoutEffect(() => {
    if (!open) return
    const measure = () => {
      const r = button.current?.getBoundingClientRect()
      if (!r) return
      const below = window.innerHeight - r.bottom - 8
      const above = r.top - 8
      const up = below < 200 && above > below
      setPlace({ host: button.current?.closest('main') ?? document.body, left: r.left, width: Math.max(r.width, 160), maxHeight: Math.min(300, up ? above : below), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) })
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [open])

  // A click anywhere else closes it.
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      const t = e.target as Node
      if (!button.current?.contains(t) && !list.current?.contains(t)) close()
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  useEffect(() => {
    if (open && active >= 0) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const jump = (key: string) => {
    const now = Date.now()
    typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : '') + key.toLowerCase(), at: now }
    const t = typed.current.text
    const from = open ? active : chosen
    const order = [...options.keys()].map((k) => (k + from + 1) % options.length)
    const hit = order.find((i) => enabled(i) && options[i].label.toLowerCase().startsWith(t))
      ?? order.find((i) => enabled(i) && options[i].label.toLowerCase().startsWith(t[0]))
    if (hit === undefined) return
    if (open) setActive(hit)
    else if (options[hit].value !== value) onChange(options[hit].value)
  }

  const keys = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show() }
      else if (e.key === 'Home') { e.preventDefault(); show(first()) }
      else if (e.key === 'End') { e.preventDefault(); show(last()) }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) jump(e.key)
      return
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(e.altKey ? active : step(active, 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (e.altKey) pick(active); else setActive(step(active, -1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(first()) }
    else if (e.key === 'End') { e.preventDefault(); setActive(last()) }
    else if (e.key === 'PageDown') { e.preventDefault(); let i = active; for (let n = 0; n < 10; n++) i = step(i, 1); setActive(i) }
    else if (e.key === 'PageUp') { e.preventDefault(); let i = active; for (let n = 0; n < 10; n++) i = step(i, -1); setActive(i) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active) }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'Tab') { if (enabled(active)) onChange(options[active].value); close() }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) jump(e.key)
  }

  return (
    <>
      <button ref={button} id={id} type="button" role="combobox" disabled={disabled} {...aria}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        onClick={() => (open ? close() : show())} onKeyDown={keys}
        className={`${LOOK[size]} inline-flex items-center justify-between gap-2 text-left ${/\bbg-/.test(className) ? '' : 'bg-white text-ink'} disabled:cursor-not-allowed disabled:opacity-60 ${open ? 'border-accent' : 'border-line'} ${className}`}>
        <span className={`truncate ${chosen < 0 ? 'text-muted' : ''}`}>{chosen >= 0 ? options[chosen].label : placeholder}</span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className={`shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && place && createPortal(
        <ul ref={list} id={listId} role="listbox" aria-label={aria['aria-label']} tabIndex={-1}
          style={{ position: 'fixed', left: place.left, top: place.top, bottom: place.bottom, width: place.width, maxHeight: place.maxHeight }}
          className="z-50 m-0 list-none overflow-y-auto rounded-xl border border-line bg-white p-1 text-[15px] text-ink shadow-lg">
          {options.length === 0 && <li className="sub px-3 py-2 text-sm">Nothing to choose</li>}
          {options.map((o, i) => (
            <li key={`${o.value}-${i}`} id={`${listId}-${i}`} data-i={i} role="option" aria-selected={o.value === value} aria-disabled={o.disabled || undefined}
              onPointerDown={(e) => e.preventDefault()} onClick={() => pick(i)} onPointerMove={() => enabled(i) && active !== i && setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 ${i === active ? 'bg-accent-soft' : ''} ${o.disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
              <span>{o.label}</span>
              {o.value === value && <span aria-hidden="true" className="text-accent">✓</span>}
            </li>
          ))}
        </ul>,
        place.host,
      )}
    </>
  )
}

export default Select
