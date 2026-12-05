import { Check, ChevronDown } from 'lucide-react'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'

export interface SortOption<T extends string = string> {
  value: T
  label: string
}

interface SortDropdownProps<T extends string = string> {
  value: T
  options: SortOption<T>[]
  onChange: (value: T) => void
  label?: string
  id?: string
}

export function SortDropdown<T extends string = string>({
  value,
  options,
  onChange,
  label = 'Sırala',
  id,
}: SortDropdownProps<T>) {
  const reactId = useId()
  const listboxId = id ?? `${reactId}-listbox`
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [visible, setVisible] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [pos, setPos] = useState({ top: 0, left: 0, width: 250 })

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const selectedLabel = options[selectedIndex]?.label ?? options[0]?.label ?? ''

  useEffect(() => {
    if (!open) {
      setVisible(false)
      return
    }
    setActiveIndex(selectedIndex)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setVisible(true)
      return
    }
    const frame = window.requestAnimationFrame(() => setVisible(true))
    return () => window.cancelAnimationFrame(frame)
  }, [open, selectedIndex])

  useLayoutEffect(() => {
    if (!open) return

    function updatePos() {
      const btn = buttonRef.current
      if (!btn) return
      const rect = btn.getBoundingClientRect()
      const panelWidth = Math.min(250, window.innerWidth - 32)
      let left = rect.left
      if (left + panelWidth > window.innerWidth - 16) {
        left = Math.max(16, window.innerWidth - 16 - panelWidth)
      }
      setPos({
        top: rect.bottom + 8,
        left,
        width: panelWidth,
      })
    }

    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (buttonRef.current?.contains(target)) return
      if (panelRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  function closeAndFocusButton() {
    setOpen(false)
    buttonRef.current?.focus()
  }

  function selectAt(index: number) {
    const opt = options[index]
    if (!opt) return
    onChange(opt.value)
    closeAndFocusButton()
  }

  function onButtonKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (
      event.key === 'Enter' ||
      event.key === ' ' ||
      event.key === 'ArrowDown'
    ) {
      event.preventDefault()
      setOpen(true)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex(options.length - 1)
    }
  }

  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeAndFocusButton()
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((i) => Math.min(options.length - 1, i + 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((i) => Math.max(0, i - 1))
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(options.length - 1)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      selectAt(activeIndex)
    }
  }

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
  }, [open])

  const optionId = (index: number) => `${listboxId}-opt-${index}`

  const panel =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={panelRef}
            id={listboxId}
            role="listbox"
            aria-label="Sıralama"
            tabIndex={-1}
            aria-activedescendant={optionId(activeIndex)}
            onKeyDown={onPanelKeyDown}
            className={[
              'fixed z-[70] rounded-[26px] bg-paper p-2 outline-none transition-opacity duration-150 motion-reduce:transition-none',
              'shadow-[0_6px_0_#F2C6D0,0_0_0_2px_#F2C6D0]',
              'max-w-[calc(100vw-32px)]',
              visible ? 'opacity-100' : 'opacity-0',
            ].join(' ')}
            style={{ top: pos.top, left: pos.left, width: pos.width }}
          >
            {options.map((opt, index) => {
              const selected = opt.value === value
              const active = index === activeIndex
              return (
                <div
                  key={opt.value}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  className={[
                    'flex h-[46px] cursor-pointer items-center justify-between rounded-full px-[18px] font-extrabold text-ink',
                    active || selected ? '' : 'hover:bg-cream',
                    selected ? 'bg-butter' : active ? 'bg-cream' : '',
                  ].join(' ')}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectAt(index)}
                >
                  <span>{opt.label}</span>
                  {selected ? (
                    <Check className="size-5 shrink-0 text-ink" aria-hidden />
                  ) : (
                    <span className="size-5 shrink-0" aria-hidden />
                  )}
                </div>
              )
            })}
          </div>,
          document.body,
        )
      : null

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-base font-extrabold text-ink">{label}</span>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onButtonKeyDown}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-paper px-[18px] py-[10px] font-extrabold text-ink shadow-[0_4px_0_#F2C6D0] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
      >
        <span>{selectedLabel}</span>
        <ChevronDown
          className={[
            'size-5 shrink-0 transition-transform duration-150 motion-reduce:transition-none',
            open ? 'rotate-180' : '',
          ].join(' ')}
          aria-hidden
        />
      </button>
      {panel}
    </div>
  )
}
