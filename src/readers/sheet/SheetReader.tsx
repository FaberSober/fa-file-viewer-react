import { useState, useRef, useEffect, useLayoutEffect, useMemo, type CSSProperties } from 'react'
import {
  cellArea, columnWidth, contains, copyText, displayedRows, labelWidth, moveCell, pointerCell,
  formatStatistic, numericDisplay, rowHeight, scrollPosition, selectionArea, summarize, type Cell
} from './sheetSelection'
import type { Sheet } from './workbook'
import type { ReaderProps } from '../../core/types'
import { FileLabel, Fullscreen, Icon, SearchBar, Tool, ViewStatus } from '../../components/ui'
import { ReaderFrame } from '../../core/ReaderFrame'
import styles from './sheet.css?inline'

export type SheetReaderProps = ReaderProps & { data: ArrayBuffer; documentShortcuts?: boolean }

export function SheetReader({ data, name, pageStyle, themeControl, documentShortcuts, onLoadResult }: SheetReaderProps) {
  const [result, setResult] = useState<{ data: ArrayBuffer; name: string; sheets: Sheet[] }>()
  const sheets = result?.data === data && result.name === name ? result.sheets : []
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    setResult(undefined)
    setIndex(0)
    setError('')
    let worker: Worker
    try {
      worker = new Worker(new URL('./sheet.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      setError('工作簿解析器加载失败')
      return
    }
    function stop() {
      clearTimeout(timer)
      worker.onmessage = worker.onerror = null
      worker.terminate()
    }
    const timer = setTimeout(() => { stop(); setError('工作簿解析超时') }, 12000)
    worker.onmessage = e => {
      stop()
      if (e.data.error) setError(e.data.error)
      else setResult({ data, name, sheets: e.data.sheets })
    }
    worker.onerror = () => { stop(); setError('工作簿解析失败') }
    try {
      worker.postMessage({ data, name })
    } catch {
      stop()
      setError('无法读取工作簿')
    }
    return stop
  }, [data, name])
  useEffect(() => {
    if (sheets.length || error) onLoadResult?.(sheets.length > 0)
  }, [sheets.length, error, onLoadResult])
  if (!sheets.length) {
    const hint = /\.[ct]sv$/i.test(name) ? '，请检查分隔符、引号和表格大小。' : '，请尝试 PDF 分页模式。'
    return <ViewStatus kind={error ? 'alert' : 'loading'}>{error ? error + hint : '正在解析表格…'}</ViewStatus>
  }
  return <div className="book" style={pageStyle}>
    <Grid themeControl={themeControl} documentShortcuts={documentShortcuts} key={index} sheet={sheets[index]} name={name} />
    <div className="tabs tab-strip" role="group" aria-label="工作表">
      {sheets.map((s,i) => <button key={i} aria-pressed={i === index} onClick={() => setIndex(i)}>{s.name}</button>)}
    </div>
  </div>
}

const numberFormat = new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 15 })
const origin = { r: 0, c: 0 }

function Statistic({ value }: { value: number }) {
  return <span title={numberFormat.format(value)}>{formatStatistic(value)}</span>
}

function Grid({ sheet, name, themeControl, documentShortcuts }: Omit<SheetReaderProps, 'data'> & { sheet: Sheet }) {
  const { columns, merges } = sheet
  const rows = useMemo(() => displayedRows(sheet), [sheet])
  const viewport = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(0)
  const [height, setHeight] = useState(600)
  const [freeze, setFreeze] = useState(true)
  const [query, setQuery] = useState('')
  const [match, setMatch] = useState(-1)
  const [searching, setSearching] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const searchButton = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState(origin)
  const [end, setEnd] = useState(origin)
  const [dragging, setDragging] = useState(false)
  const frame = useRef(0)
  const area = useMemo(() => selectionArea(sheet, anchor, end), [sheet, anchor, end])
  const active = cellArea(sheet, end)
  const multiple = !contains(active, area.s) || !contains(active, area.e)
  const stats = useMemo(() => multiple && !dragging ? summarize(rows, area) : null, [rows, area, multiple, dragging])
  const [manual, setManual] = useState<string | null>(null)
  const [notice, notify] = useState('')
  useLayoutEffect(() => {
    if (searching) search.current?.select()
  }, [searching])
  function closeSearch() {
    setSearching(false)
    setQuery('')
    setMatch(-1)
    requestAnimationFrame(() => {
      const target = searchButton.current?.offsetWidth ? searchButton.current : viewport.current
      target?.focus({ preventScroll: true })
    })
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      const book = viewport.current?.parentElement
      if (!documentShortcuts && (!book || !e.composedPath().includes(book))) return
      if (e.isComposing || e.defaultPrevented) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setSearching(true)
        search.current?.select()
      } else if (e.key === 'Escape' && searching) closeSearch()
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [searching, documentShortcuts])
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height))
    observer.observe(viewport.current!)
    return () => { observer.disconnect(); cancelAnimationFrame(frame.current) }
  }, [])
  const hits = useMemo(() => {
    const result: Cell[] = []
    const q = query.toLowerCase()
    if (q) rows.forEach((row,r) => row.forEach((v,c) => { if (v.toLowerCase().includes(q)) result.push({ r, c }) }))
    return result
  }, [query, rows])
  const hitPositions = useMemo(() => new Set(hits.map(({r,c}) => r * columns.length + c)), [hits, columns])
  const status = !query ? '' : !hits.length ? '无匹配' : match < 0 ? hits.length + ' 处' : (match + 1) + ' / ' + hits.length
  function jump(i: number) {
    if (!hits.length) return
    const n = (i + hits.length) % hits.length
    setMatch(n)
    choose(hits[n], false, true)
  }
  function choose(cell: Cell, extend: boolean, scroll = false) {
    if (!extend) setAnchor(cell)
    setEnd(cell)
    notify('')
    setManual(null)
    const view = viewport.current
    if (scroll && view) view.scrollTo(scrollPosition(cell, view, freeze))
  }
  function drag(view: HTMLDivElement, x: number, y: number) {
    const rect = view.getBoundingClientRect()
    const dx = x - rect.left, dy = y - rect.top
    const beforeX = view.scrollLeft, beforeY = view.scrollTop
    if (dx < 0 || dx >= view.clientWidth) view.scrollLeft += dx < 0 ? -16 : 16
    if (dy < rowHeight || dy >= view.clientHeight) view.scrollTop += dy < rowHeight ? -12 : 12
    const { r, c } = pointerCell(sheet, view, freeze, dx, dy)
    setEnd(prev => prev.r === r && prev.c === c ? prev : { r, c })
    if (beforeX !== view.scrollLeft || beforeY !== view.scrollTop)
      frame.current = requestAnimationFrame(() => drag(view, x, y))
  }
  function selectedText() {
    return copyText(rows, multiple ? area : { s: active.s, e: active.s })
  }
  async function copy() {
    const text = selectedText()
    viewport.current?.focus({ preventScroll: true })
    try {
      await navigator.clipboard.writeText(text)
      notify('已复制')
    } catch {
      setManual(text)
      notify('请按 Ctrl/Cmd+C 复制')
    }
  }
  const first = Math.max(0, Math.floor(top/rowHeight)-3)
  const last = Math.min(rows.length, first+Math.ceil(height/rowHeight)+8)
  const visible = new Set(Array.from({ length: last-first }, (_,i) => first+i))
  if (freeze) visible.add(0)
  const spans = new Map<number, typeof merges[number]>()
  for (const m of merges) {
    if (m.e.r >= first && m.s.r < last) visible.add(m.s.r)
    for (const r of visible) if (r >= m.s.r && r <= m.e.r)
      for (let c=m.s.c; c<=m.e.c; c++) spans.set(r*columns.length+c, m)
  }
  const address = ({ r, c }: Cell) => columns[c] + (r + 1)
  const label = multiple ? address(area.s) + ':' + address(area.e) : address(active.s)
  return <>
    <header className={'sheet-tools' + (searching ? ' searching' : '')}>
      <FileLabel name={name} />
      <SearchBar label="查找当前工作表" inputRef={search} query={query} status={status} disabled={!hits.length}
        change={value => { setQuery(value); setMatch(-1) }}
        move={step => jump(match === -1 && step < 0 ? -1 : match + step)} close={closeSearch} />
      <div className="actions">
        <Tool ref={searchButton} className="find-cell" icon="search" label="查找当前工作表" action={() => setSearching(true)} />
        <button className="sheet-action" aria-label="冻结首行" aria-pressed={freeze} onClick={() => setFreeze(!freeze)}>
          <Icon name="freeze" /><span>冻结首行</span>
        </button>
        <button className="sheet-action" aria-label={multiple ? '复制选区' : '复制单元格'} onClick={copy}>
          <Icon name="copy" /><span>{multiple ? '复制选区' : '复制单元格'}</span>
        </button>
        {themeControl}
        <Fullscreen />
      </div>
    </header>
    <div className="cell-value" aria-live={dragging ? 'off' : 'polite'} aria-atomic="true">
      <span className="cell-address">{label}</span>
      <span className="cell-content">{!multiple && rows[active.s.r][active.s.c]}
        {stats && <>计数 {stats.count}{stats.sum !== null && stats.average !== null &&
          <>　求和 <Statistic value={stats.sum} />　平均值 <Statistic value={stats.average} /></>}</>}
      </span>
      <span className="copy-status" role="status">{notice}</span>
    </div>
    {manual !== null && <textarea aria-label="手动复制选区" readOnly value={manual} autoFocus onFocus={e => e.target.select()}
      onBlur={() => { setManual(null); notify('') }} />}
    <div className="sheet-area" ref={viewport} tabIndex={0} role="group" aria-label={'工作表 ' + sheet.name + '，选中 ' + label}
      style={{ '--row': rowHeight + 'px', '--column': columnWidth + 'px', '--gutter': labelWidth + 'px' } as CSSProperties}
      onScroll={e => setTop(e.currentTarget.scrollTop)}
      onKeyDown={e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return
        const next = moveCell(sheet, end, e.key)
        if (!next) return
        e.preventDefault()
        choose(next, e.shiftKey, true)
      }}
      onCopy={e => {
        e.preventDefault()
        e.clipboardData.setData('text/plain', selectedText())
        notify('已复制')
      }}
      onPointerMove={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId) || e.pointerType !== 'mouse') return
        cancelAnimationFrame(frame.current)
        drag(e.currentTarget, e.clientX, e.clientY)
      }}
      onLostPointerCapture={() => { cancelAnimationFrame(frame.current); setDragging(false) }}>
      <div style={{ width: columns.length*columnWidth+labelWidth, height: (rows.length+1)*rowHeight, position: 'relative' }}>
        <div className="col-head"><b aria-hidden="true" />{columns.map((col,c) =>
          <b key={col} data-selected={c >= area.s.c && c <= area.e.c}>{col}</b>)}</div>
        {[...visible].map(r => <div className="sheet-row" key={r} data-frozen={!r && freeze}
          style={{ top: freeze && !r ? top+rowHeight : (r+1)*rowHeight }}>
          <b data-selected={r >= area.s.r && r <= area.e.r}>{r+1}</b>
          {rows[r].map((v,c) => {
            const m = spans.get(r*columns.length+c)
            if (m && (m.s.r !== r || m.s.c !== c)) return null
            const cell = { r, c }
            const selected = contains(area, cell)
            const hit = hitPositions.has(r * columns.length + c)
            return <button key={c} title={v} tabIndex={-1} aria-pressed={selected}
              aria-label={v.trim() ? undefined : address(cell) + '，空白'}
              data-number={numericDisplay(v) || undefined}
              data-hit={hit ? (hits[match]?.r === r && hits[match].c === c ? 'current' : 'match') : undefined}
              data-start-row={selected && area.s.r === r || undefined}
              data-end-row={selected && area.e.r === (m?.e.r ?? r) || undefined}
              data-start-col={selected && area.s.c === c || undefined}
              data-end-col={selected && area.e.c === (m?.e.c ?? c) || undefined}
              data-active={active.s.r === r && active.s.c === c}
              onPointerDown={e => {
                if (e.button !== 0 || e.ctrlKey || e.pointerType !== 'mouse') return
                e.preventDefault()
                const view = viewport.current!
                view.focus({ preventScroll: true })
                view.setPointerCapture(e.pointerId)
                setDragging(true)
                choose(cell, e.shiftKey)
              }}
              onClick={e => {
                if ('pointerType' in e.nativeEvent && e.nativeEvent.pointerType === 'mouse' && e.detail) return
                viewport.current?.focus({ preventScroll: true })
                choose(cell, e.shiftKey)
              }}
              style={{ left: labelWidth+c*columnWidth, width: ((m?.e.c ?? c)-c+1)*columnWidth, height: ((m?.e.r ?? r)-r+1)*rowHeight }}>{v}</button>
          })}
        </div>)}
      </div>
    </div>
  </>
}

export function FaSheetViewer({ dark, ...props }: SheetReaderProps & { dark?: boolean }) {
  return <ReaderFrame dark={dark} styles={styles}><SheetReader {...props} /></ReaderFrame>
}
