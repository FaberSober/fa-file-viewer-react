import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ReaderProps, Zoom } from '../../core/types'
import { FileLabel, Fullscreen, Icon, Popover, Tool, ViewStatus } from '../../components/ui'
import { ReaderFrame } from '../../core/ReaderFrame'
import styles from './media.css?inline'

type Point = { x: number; y: number }
const center = { x: 0, y: 0 }
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))
const distance = ([a,b]: Point[]) => Math.hypot(a.x - b.x, a.y - b.y)

type ImageProps = ReaderProps & { src: string; initialZoom?: Zoom }

export type ImageReaderProps = ImageProps & {
  pages?: { count: number; initialPage?: number; source: (page: number) => string }
}

export function ImageReader({ pages, ...props }: ImageReaderProps) {
  return <ImagePages key={props.src} {...props} pages={pages} />
}

function ImagePages({ pages, ...props }: ImageReaderProps) {
  const pageCount = pages?.count ?? 1
  const initialPage = Math.max(1, pages?.initialPage ?? 1)
  const [page, setPage] = useState(Math.min(initialPage, pageCount))
  if (!pages || pageCount < 1) return <ImageView {...props} />
  return <ImageView key={page} {...props} src={pages.source(page)}>
    <Tool icon="prev" label="上一页" disabled={page === 1} action={() => setPage(page - 1)} />
    <label className="zoom">{page} / {pageCount}
      <select aria-label="图片页码" value={page} onChange={e => setPage(Number(e.target.value))}>
        {Array.from({ length: pageCount }, (_, i) => <option key={i} value={i + 1}>{i + 1} / {pageCount}</option>)}
      </select>
    </label>
    <Tool icon="next" label="下一页" disabled={page === pageCount} action={() => setPage(page + 1)} />
    <i />
  </ImageView>
}

function ImageView({ src, name, initialZoom = 'page', pageStyle, themeControl, onLoadResult, children }: ImageProps & { children?: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const [area, setArea] = useState({ width: 0, height: 0 })
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(initialZoom)
  const [angle, setAngle] = useState(0)
  const [pan, setPan] = useState(center)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setArea(entry.contentRect))
    observer.observe(viewport.current!)
    return () => observer.disconnect()
  }, [])

  const rotated = angle % 180 !== 0
  const width = rotated ? size.height : size.width
  const height = rotated ? size.width : size.height
  const fitWidth = Math.max(1, area.width - 24) / (width || 1)
  const fit = Math.min(fitWidth, Math.max(1, area.height - 24) / (height || 1), /\.(svg|ofd)$/i.test(name) ? 16 : 1)
  const scale = typeof zoom === 'number' ? zoom / 100 : zoom === 'width' ? fitWidth : fit
  const limitX = Math.max(0, (width * scale - area.width) / 2)
  const limitY = Math.max(0, (height * scale - area.height) / 2)
  const x = clamp(pan.x, limitX)
  const y = clamp(pan.y, limitY)

  function reset(value: Zoom) {
    setZoom(value)
    setPan(center)
  }
  function magnify(factor: number) {
    if (!width) return
    const next = Math.max(Math.min(fit, 0.1), Math.min(16, scale * factor))
    setZoom(next * 100)
    setPan({ x: x * next / scale, y: y * next / scale })
  }
  const rotate = () => { setAngle((angle + 90) % 360); setPan(center) }
  const percent = width ? Math.round(scale * 100) + '%' : '—'
  const smaller = <Tool className="zoom-step" icon="minus" label="缩小" action={() => magnify(0.8)} disabled={!width || scale <= Math.min(fit, .1)} />
  const larger = <Tool className="zoom-step" icon="plus" label="放大" action={() => magnify(1.25)} disabled={!width || scale >= 16} />
  const note = children && <small className="ofd-note">静态预览 · 未验签</small>
  return <>
    <header className={children ? 'image-tools ofd' : 'image-tools'}>
      <FileLabel name={name} />
      <nav aria-label="图片工具">
        {children}
        {smaller}
        <button className="image-percent" title="原始尺寸" onClick={() => reset(100)}>{percent}</button>
        {larger}
        <Tool className="fit-tool" icon="fit" label="适应窗口" active={zoom === 'page'} action={() => reset('page')} />
        <Tool className="fit-tool" icon="rotate" label="顺时针旋转" action={rotate} />
      </nav>
      <div className="actions">
        {note}
        {themeControl}
        <Popover className="more-tools" icon="more" label="更多操作">
          <div className="menu-zoom">{smaller}{percent}{larger}</div>
          <button onClick={() => reset('page')}><Icon name="fit" />适应窗口</button>
          <button onClick={rotate}><Icon name="rotate" />顺时针旋转</button>
          <Fullscreen item />
        </Popover>
        <Fullscreen />
      </div>
    </header>
    {note}
    <div className="image-area" ref={viewport} aria-label="图片预览" style={pageStyle}
      onWheel={e => magnify(e.deltaY < 0 ? 1.12 : 1 / 1.12)}
      onDoubleClick={() => reset(zoom === 'page' ? 100 : 'page')}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      }}
      onLostPointerCapture={e => pointers.current.delete(e.pointerId)}
      onPointerMove={e => {
        const points = pointers.current
        const old = points.get(e.pointerId)
        if (!old) return
        const before = [...points.values()]
        points.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (points.size === 2) {
          const start = distance(before)
          if (start) magnify(distance([...points.values()]) / start)
        } else if (points.size === 1) {
          setPan({ x: clamp(x + e.clientX - old.x, limitX), y: clamp(y + e.clientY - old.y, limitY) })
        }
      }}>
      {failed ? <ViewStatus kind="alert">图片加载失败，请检查文件或重新打开。</ViewStatus> :
        <div className="image-frame" style={{ width: width * scale, height: height * scale, transform: 'translate(' + x + 'px,' + y + 'px)' }}>
          <img src={src} alt={name} draggable={false}
            style={{ width: size.width * scale, height: size.height * scale, transform: 'rotate(' + angle + 'deg)' }}
            onLoad={e => {
              setSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })
              onLoadResult?.(true)
            }}
            onError={() => { setFailed(true); onLoadResult?.(false) }} />
        </div>}
    </div>
  </>
}

export function FaImageViewer({ dark, ...props }: ImageReaderProps & { dark?: boolean }) {
  return <ReaderFrame dark={dark} styles={styles}><ImageReader {...props} /></ReaderFrame>
}
