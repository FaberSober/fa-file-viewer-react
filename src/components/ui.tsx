import { forwardRef, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'

const paths = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  close: 'M6 6l12 12M6 18L18 6',
  sidebar: 'M3 4h18v16H3zM9 4v16M5.5 8h1M5.5 12h1',
  prev: 'M6 15l6-6 6 6',
  next: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  minus: 'M4 12h16',
  plus: 'M4 12h16M12 4v16',
  width: 'M3 4v16M21 4v16M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3',
  page: 'M5 3h14v18H5zM9 7h6M9 11h6M9 15h3',
  rotate: 'M20 10a8 8 0 1 0 0 5M20 4v6h-6',
  fit: 'M2 5h20v14H2zM6 9h12v6H6z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  exit: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  more: 'M4 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0m7 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0m7 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
  check: 'M5 12l5 5L20 7',
  settings: 'M4 7h7m4 0h5M4 17h3m4 0h9M11 4v6m-4 4v6',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  folder: 'M2 6V4h8l2 3h10v13H2zM2 10h20',
  simple: 'M3 5h18v14H3zM7 9h10',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
  screen: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  drop: 'M12 3C9 7 5 11 5 15a7 7 0 1 0 14 0c0-4-4-8-7-12ZM9 15q0 2 2 3',
  shield: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM9 11l2 2 4-4',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  play: 'M6 4l13 8-13 8z',
  download: 'M4 15v5h16v-5M12 3v13M7 11l5 5 5-5',
  upload: 'M4 15v5h16v-5M12 16V3M7 8l5-5 5 5',
  external: 'M13 4h7v7M20 4L10 14M10 5H4v15h15v-6',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-3m-4-3v3m7-7h.1',
  copy: 'M8 8h12v13H8zM5 16H3V3h12v2',
  freeze: 'M3 4h18v16H3zM3 10h18M9 10v10M15 10v10',
  wrap: 'M3 5h18M3 11h14a4 4 0 1 1 0 8h-4m2-3-3 3 3 3M3 18h4',
  alert: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v6m0 3.5v.1',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  pause: 'M8 5v14M16 5v14',
  compare: 'M3 4h7v16H3zM14 4h7v16h-7z',
}
export type IconName = keyof typeof paths

export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" aria-hidden="true"><path d={paths[name]} /></svg>
}

type ToolProps = {
  icon: IconName; label: string; action: () => void; disabled?: boolean; active?: boolean; className?: string
}

export const Tool = forwardRef<HTMLButtonElement, ToolProps>(function Tool({ icon, label, action, disabled, active, className = '' }, ref) {
  return <button ref={ref} className={'tool ' + className} data-hint={label} aria-label={label}
    aria-pressed={active} onClick={action} disabled={disabled}>
    <Icon name={icon} />
  </button>
})

export function FileLabel({ name, type, children }: { name: string; type?: string; children?: ReactNode }) {
  return <div className="file">
    {children}
    <span className="file-type">{type ?? name.split('.').pop()?.toUpperCase()}</span>
    <strong title={name}>{name}</strong>
  </div>
}

// A disclosure with native buttons: Tab retains its ordinary order, arrows are shortcuts.
export function Popover({ label, icon, children, className, hint = label }: {
  label: string; icon: IconName; className: string; hint?: string; children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const group = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!open) return
    function outside(event: Event) {
      if (group.current && !event.composedPath().includes(group.current)) setOpen(false)
    }
    function blur() { setOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('fullscreenchange', blur)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('fullscreenchange', blur)
      window.removeEventListener('blur', blur)
    }
  }, [open])

  // WebKit leaves focus on the document after a pointer click. Keep Escape and
  // arrow keys scoped to the clicked disclosure, including its keep-open choices.
  return <div className={'popover ' + className} ref={group} onClickCapture={e => {
    (e.target as Element).closest('button')?.focus({ preventScroll: true })
  }} onKeyDown={e => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation()
      close()
    } else if (open && !(e.target instanceof HTMLSelectElement) && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const buttons = Array.from(menu.current!.querySelectorAll<HTMLButtonElement>('button:enabled')).filter(b => b.getClientRects().length)
      if (!buttons.length) return
      e.preventDefault()
      const i = buttons.findIndex(b => b === document.activeElement)
      const next = e.key === 'ArrowDown' ? i + 1 : (i <= 0 ? buttons.length : i) - 1
      buttons[next % buttons.length].focus()
    }
  }}>
    <button ref={trigger} className="tool" data-hint={hint} aria-label={label} aria-expanded={open}
      onClick={() => setOpen(!open)}><Icon name={icon} /></button>
    {open && <div className="menu" ref={menu} role="group" aria-label={label}
      onClick={e => {
        const target = e.target as Element
        if (target.closest('button:not([data-keep])') && !target.closest('.menu-zoom')) close()
      }}>
      {children}
    </div>}
  </div>
}

export function Fullscreen({ item = false }: { item?: boolean }) {
  const [full, setFull] = useState(Boolean(document.fullscreenElement))
  const [unsupported, setUnsupported] = useState(false)
  useEffect(() => {
    function change() { setFull(Boolean(document.fullscreenElement)) }
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  useEffect(() => {
    if (!unsupported) return
    const timer = setTimeout(() => setUnsupported(false), 3000)
    return () => clearTimeout(timer)
  }, [unsupported])
  return <>
    <button className={item ? 'full-item' : 'tool fullscreen'} aria-label={full ? '退出全屏' : '全屏'}
      data-keep={item || undefined}
      data-hint={item ? undefined : full ? '退出全屏' : '全屏'} onClick={async (event) => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else {
          const root = event.currentTarget.getRootNode()
          await (root instanceof ShadowRoot ? root.host : document.documentElement).requestFullscreen()
        }
      } catch { setUnsupported(true) }
    }}><Icon name={full ? 'exit' : 'full'} />{item && (full ? '退出全屏' : '全屏')}</button>
    {unsupported && <span className="toast" role="status">当前浏览器不支持全屏</span>}
  </>
}

export function SearchBar({ label, query, change, status, move, disabled, close, inputRef, autoFocus }: {
  label: string; query: string; change: (value: string) => void; status: string
  move: (step: number) => void; disabled: boolean; close?: () => void; inputRef?: Ref<HTMLInputElement>; autoFocus?: boolean
}) {
  return <div className="search-bar" role="search">
    <input ref={inputRef} autoFocus={autoFocus} aria-label={label} placeholder={label} value={query}
      onChange={e => change(e.target.value)} onKeyDown={e => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Enter') move(e.shiftKey ? -1 : 1)
        if (e.key === 'Escape' && close) { e.stopPropagation(); close() }
      }} />
    <output>{status}</output>
    <Tool icon="prev" label="上一个匹配" disabled={disabled} action={() => move(-1)} />
    <Tool icon="next" label="下一个匹配" disabled={disabled} action={() => move(1)} />
    {close && <Tool icon="close" label="关闭搜索" action={close} />}
  </div>
}

export function ViewStatus({ children, kind = 'loading' }: {
  children: ReactNode; kind?: 'loading' | 'alert' | 'file' | 'clock' | 'lock'
}) {
  return <div className={'view-status ' + kind} role={kind === 'alert' ? 'alert' : 'status'}>
    {kind === 'loading' ? <span className="spinner" aria-hidden="true" /> : <Icon name={kind} />}
    {children}
  </div>
}
