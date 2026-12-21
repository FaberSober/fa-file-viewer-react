import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { bounds, linkedPosition, pageArea } from './region'
import { pageBoxes, useSearch, type Hit, type ReaderHost } from './useSearch'
import type { ReaderProps, Zoom } from '../../core/types'
import type { PDFDocumentProxy } from 'pdfjs-dist'

import { PdfPage, type Size } from './PdfPage'
import { ThumbnailPanel } from './ThumbnailPanel'
import { FileLabel, Fullscreen, Icon, Popover, SearchBar, Tool } from '../../components/ui'
import { useVisiblePages } from './useVisiblePages'

const steps = [25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 400]

export function Reader({ doc, name, pageStyle, viewer, contentVersion, host, extraActions, themeControl, themeMenu, onLoadResult }: ReaderProps & {
  extraActions?: React.ReactNode
  themeMenu?: React.ReactNode
  host?: ReaderHost
  contentVersion?: string
  doc: PDFDocumentProxy
  viewer: { mode: 'full' | 'compact'; initialPage: number; zoom: Zoom }
}) {
  const compact = viewer.mode === 'compact'
  const scroller = useRef<HTMLDivElement>(null)
  const indicator = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState<Size>()
  const [docked, setDocked] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [outline, setOutline] = useState(false)
  const [searching, setSearching] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const { query, setQuery, pages, active, move, status, targetPage, preserveScroll, automatic } = useSearch(doc, contentVersion, host)
  const pending = useRef<Hit | undefined>(undefined)

  const [current, setCurrent] = useState(Math.min(viewer.initialPage, doc.numPages))
  const [draft, setDraft] = useState<string>()
  const [zoom, setZoom] = useState<Zoom>(viewer.zoom)
  const [percent, setPercent] = useState(100)
  const [angle, setAngle] = useState(0)
  const [drawer, setDrawer] = useState(false)
  const panel = drawer ? drawerOpen : docked
  useLayoutEffect(() => { if (scroller.current) scroller.current.inert = drawer && panel }, [drawer, panel])
  const panelButton = useRef<HTMLButtonElement>(null)
  const searchButton = useRef<HTMLButtonElement>(null)
  const total = doc.numPages
  const anchor = useRef<{ page: number; offset: number; left?: number } | null>(null)

  function showSearch(open: boolean) {
    if (open) setDrawerOpen(false)
    if (!open) {
      setQuery('')
      // The narrow toolbar must show the trigger again before it can receive focus.
      requestAnimationFrame(() => searchButton.current?.focus({ preventScroll: true }))
    }
    setSearching(open)
  }

  useEffect(() => {
    if (compact) return
    function shortcut(e: KeyboardEvent) {
      if (e.isComposing || e.defaultPrevented) return
      if (host && !e.composedPath().includes(scroller.current!.getRootNode())) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        showSearch(true)
        field.current?.select()
      } else if (searching && e.key === 'Escape') {
        e.preventDefault()
        showSearch(false)
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [compact, searching, !!host])

  function remember(preserveLeft = false) {
    const root = scroller.current!
    const page = root.children[current - 1] as HTMLElement
    if (!page) return
    const top = root.scrollTop + parseFloat(getComputedStyle(root).paddingTop)
    anchor.current = {
      page: current,
      offset: Math.max(0, (top - page.offsetTop) / page.offsetHeight),
      left: preserveLeft && root.scrollWidth > root.clientWidth ? root.scrollLeft : undefined,
    }
  }

  const textListener = useRef(host?.onTextClick)
  const beforeResize = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    textListener.current = host?.onTextClick
    beforeResize.current = () => {
      // 定位后滚动条出现也会改变可用宽度，重排时保留页内偏移。
      if (host?.location && ready && !anchor.current) remember(true)
    }
  })
  const textClick = useCallback<NonNullable<ReaderHost['onTextClick']>>(hit => textListener.current?.(hit), [])

  useLayoutEffect(() => {
    const root = scroller.current!
    const resize = new ResizeObserver(() => {
      const gap = parseFloat(getComputedStyle(root).paddingTop)
      const next = pageArea(root.clientWidth, root.clientHeight, gap)
      setArea(next)
      if (!next) return
      beforeResize.current()
      const narrow = root.parentElement!.clientWidth <= 720 || matchMedia('(pointer: coarse)').matches
      setDrawer(narrow)
      if (!narrow) setDrawerOpen(false)
    })
    resize.observe(root)
    return () => resize.disconnect()
  }, [])

  const ready = !!area
  const pageListener = useRef(host?.onPage)
  useLayoutEffect(() => { pageListener.current = host?.onPage }, [host?.onPage])
  useEffect(() => {
    if (ready && host) pageListener.current?.(current)
    if (!host && ready && contentVersion && window.parent !== window) {
      window.parent.postMessage({ type: 'fa-viewer:page', version: contentVersion, page: current }, location.origin)
    }
  }, [ready, current, contentVersion, !!host])
  const visible = useVisiblePages(scroller, ready, '240px 0px')

  function togglePanel() {
    if (drawer && searching) showSearch(false)
    if (panel) panelButton.current?.focus({ preventScroll: true })
    if (drawer) setDrawerOpen(!drawerOpen)
    else {
      remember(true)
      setDocked(!docked)
    }
  }
  useEffect(() => {
    const root = scroller.current!
    const bar = indicator.current!
    const mobile = matchMedia('(max-width: 720px), (pointer: coarse)')
    let previous = root.scrollTop
    let timer: number

    function scroll() {
      if (!mobile.matches || root.scrollTop === previous) return
      previous = root.scrollTop
      const viewport = root.clientHeight
      const range = root.scrollHeight - viewport
      if (range <= 0) {
        bar.classList.remove('scrolling')
        return
      }
      const track = viewport - 8
      const height = Math.min(track, Math.max(24, track * viewport / root.scrollHeight))
      const progress = Math.max(0, Math.min(1, previous / range))
      bar.style.height = height + 'px'
      bar.style.transform = 'translateY(' + (progress * (track - height)) + 'px)'
      bar.classList.add('scrolling')
      clearTimeout(timer)
      timer = window.setTimeout(() => bar.classList.remove('scrolling'), 600)
    }

    root.addEventListener('scroll', scroll, { passive: true })
    return () => {
      root.removeEventListener('scroll', scroll)
      clearTimeout(timer)
    }
  }, [])

  // 只广播用户主动滚动。接收联动、搜索跳转和重新布局都不能反向驱动另一侧。
  const userScroll = useRef(false)
  const link = host?.scrollLink
  const locationTarget = host?.location
  const startBox = locationTarget && pageBoxes(locationTarget, locationTarget.page)?.[0]
  const origin = (locationTarget?.page ?? 1) - 1 + (startBox ? Math.max(0, bounds(startBox, angle)[1] - 0.08) : 0)
  useLayoutEffect(() => {
    userScroll.current = false
    if (!link || !ready) return
    const root = scroller.current!
    const begin = () => { userScroll.current = true }
    const events = ['wheel', 'pointerdown', 'touchstart', 'keydown']
    for (const type of events) root.addEventListener(type, begin, { passive: true })
    const unsubscribe = link.subscribe(distance => {
      const { page, offset } = linkedPosition(origin, distance, total)
      jump(page, offset, root.scrollLeft)
    })
    return () => {
      unsubscribe()
      for (const type of events) root.removeEventListener(type, begin)
    }
  }, [link, ready, origin, total, locationTarget])

  function update(scrolled = false) {
    const root = scroller.current
    if (!root?.childElementCount || !root.clientHeight) return
    const position = root.scrollTop + parseFloat(getComputedStyle(root).paddingTop) + 1
    let low = 0, high = total - 1
    while (low < high) {
      const index = Math.floor((low + high) / 2)
      const page = root.children[index] as HTMLElement
      if (page.offsetTop + page.offsetHeight + 8 < position) low = index + 1
      else high = index
    }
    if (scrolled && link && userScroll.current) {
      const page = root.children[low] as HTMLElement
      if (page.offsetHeight) link.send(low + Math.min(1, Math.max(0, (position - 1 - page.offsetTop) / page.offsetHeight)) - origin)
    }
    setCurrent(low + 1)
    setPercent(Number((root.children[low] as HTMLElement).dataset.percent))
  }

  function jump(n: number, offset = 0, left?: number) {
    userScroll.current = false
    const root = scroller.current!
    const page = root.children[n - 1] as HTMLElement
    if (!page) return
    root.scrollTop = page.offsetTop - parseFloat(getComputedStyle(root).paddingTop) + offset * page.offsetHeight
    root.scrollLeft = left ?? (root.scrollWidth - root.clientWidth) / 2
    update()
  }

  useLayoutEffect(() => {
    if (!ready) return
    const saved = anchor.current
    jump(saved?.page ?? current, saved?.offset, saved?.left)
    if (!preserveScroll && active?.page === current && saved?.left === undefined) pending.current = active
    anchor.current = null
  }, [zoom, angle, area])

  useLayoutEffect(() => {
    if (!ready || !targetPage || host?.location?.preserveScroll || (host && targetPage !== host.location?.page)) return
    const box = pageBoxes(host?.location, targetPage)?.[0]
    jump(targetPage, box ? Math.max(0, bounds(box, angle)[1] - 0.08) : 0)
  }, [ready, targetPage, host?.location])

  useLayoutEffect(() => {
    if (preserveScroll) {
      pending.current = undefined
      return
    }
    pending.current = active
    if (active) jump(active.page)
  }, [active])

  const reveal = useCallback((hit: Hit, mark: HTMLElement) => {
    const root = scroller.current
    if (!root || pending.current !== hit) return
    pending.current = undefined
    const box = mark.getBoundingClientRect()
    const view = root.getBoundingClientRect()
    const top = box.top - view.top
    const left = box.left - view.left
    if (top < 0 || top + box.height > root.clientHeight - 16) {
      root.scrollTop += top - Math.max(16, (root.clientHeight - box.height) / 2)
    }
    if (left < 0 || left + box.width > root.clientWidth) {
      root.scrollLeft += left - Math.max(16, (root.clientWidth - box.width) / 2)
    }
  }, [])

  useEffect(() => {
    const resize = new ResizeObserver(() => update())
    for (const n of visible) {
      const page = scroller.current?.children[n - 1]
      if (page) resize.observe(page)
    }
    return () => resize.disconnect()
  }, [visible, ready])

  function changeZoom(value: Zoom) {
    if (value === zoom) return
    remember()
    setZoom(value)
  }

  function submit(valueText: string) {
    const value = Number(valueText)
    setDraft(undefined)
    if (Number.isInteger(value) && value >= 1 && value <= total) jump(value)
  }

  const smaller = steps.filter(v => v < percent).at(-1)
  const larger = steps.find(v => v > percent)
  const rotate = () => { remember(); setAngle((angle + 90) % 360) }
  const zoomSelect = <label className="zoom">{percent}%<Icon name="next" />
    <select aria-label="缩放比例" value={zoom} onChange={e => {
      const v = e.target.value
      changeZoom(v === 'page' || v === 'width' ? v : Number(v))
    }}>
      <option value="page">适应页面</option><option value="width">适应宽度</option>
      {steps.map(v => <option key={v} value={v}>{v}%</option>)}
    </select>
  </label>
  return <>
    <header data-long={total > 9 || undefined} className={'pdf-tools' + (compact ? ' compact' : '') + (searching ? ' searching' : '')}>
      {!compact && <FileLabel name={name} type="PDF">
        <Tool ref={panelButton} icon="sidebar" label="缩略图与目录" active={panel} action={togglePanel} />
      </FileLabel>}
      <nav aria-label="阅读工具">
        <Tool icon="prev" label="上一页" disabled={current === 1} action={() => jump(current - 1)} />
        <Tool icon="next" label="下一页" disabled={current === total} action={() => jump(current + 1)} />
        <input aria-label="页码" inputMode="numeric" value={draft ?? current}
          onFocus={e => e.target.select()} onChange={e => setDraft(e.target.value)}
          onBlur={e => submit(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') { e.currentTarget.value = String(current); e.currentTarget.blur() }
          }} />
        <span className="total">/ {total}</span>
        <i />
        <Tool className="zoom-step" icon="minus" label="缩小" disabled={!smaller} action={() => changeZoom(smaller!)} />
        {zoomSelect}
        <Tool className="zoom-step" icon="plus" label="放大" disabled={!larger} action={() => changeZoom(larger!)} />
        <i />
        <Tool className="fit-tool" icon="width" label="适应宽度" active={zoom === 'width'} action={() => changeZoom('width')} />
        {!compact && <>
          <Tool className="fit-tool" icon="page" label="适应页面" active={zoom === 'page'} action={() => changeZoom('page')} />
          <Tool className="fit-tool" icon="rotate" label="顺时针旋转" action={rotate} />
        </>}
      </nav>
      <div className="actions">
        {!compact && <>
          {extraActions && <div className="pdf-extra-actions">{extraActions}</div>}
          <Tool ref={searchButton} icon="search" label="全文搜索" active={searching} action={() => showSearch(!searching)} />
          {themeControl}
          <Popover className="more-tools" icon="more" label="更多操作">
            <div className="menu-zoom">
              <Tool icon="minus" label="缩小" disabled={!smaller} action={() => changeZoom(smaller!)} />
              {zoomSelect}
              <Tool icon="plus" label="放大" disabled={!larger} action={() => changeZoom(larger!)} />
            </div>
            <button aria-pressed={zoom === 'width'} onClick={() => changeZoom('width')}><Icon name="width" />适应宽度</button>
            <button aria-pressed={zoom === 'page'} onClick={() => changeZoom('page')}><Icon name="page" />适应页面</button>
            <button onClick={rotate}><Icon name="rotate" />顺时针旋转</button>
            <Fullscreen item />
            {themeMenu && <div className="menu-appearance">{themeMenu}</div>}
          </Popover>
        </>}
        <Fullscreen />
      </div>
      {searching && <SearchBar inputRef={field} autoFocus label="搜索文本" query={query}
        change={setQuery} status={status} move={move} disabled={!active} close={() => showSearch(false)} />}
    </header>
    <div className={'reading-area' + (drawer ? ' drawer' : '')}>
      {panel && <ThumbnailPanel drawer={drawer} outline={outline} onOutline={setOutline} doc={doc} current={current}
        angle={angle} onClose={togglePanel} onSelect={n => {
          jump(n)
          if (drawer) togglePanel()
        }} />}
      <div role="region" data-location-only={automatic && host?.annotations ? true : undefined} data-watermarked={pageStyle ? true : undefined} style={pageStyle} className={typeof zoom === 'number' ? 'pdf-scroll' : 'pdf-scroll fit'}
        ref={scroller} onScroll={() => update(true)} aria-label="文档" tabIndex={0}>
        {ready && Array.from({ length: total }, (_, i) =>
          <PdfPage key={i} doc={doc} number={i + 1} angle={angle} area={area} zoom={zoom} visible={visible.has(i + 1)}
            onLoadResult={i + 1 === Math.min(viewer.initialPage, total) ? onLoadResult : undefined}
            onPoint={host?.onPoint} boxes={host?.annotations ? undefined : pageBoxes(host?.location, i + 1)}
            annotations={host?.annotations?.[i + 1]} onTextClick={host?.onTextClick ? textClick : undefined} hits={pages.get(i + 1)} active={active?.page === i + 1 ? active : undefined} reveal={reveal} />)}
      </div>
      <div ref={indicator} className="scroll-indicator" aria-hidden="true" />
    </div>
  </>
}
