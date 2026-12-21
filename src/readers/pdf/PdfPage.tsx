import { memo, useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import type { Zoom } from '../../core/types'
import { PdfAnnotations } from './PdfAnnotations'
import { bounds, turn } from './region'
import { highlight, type Hit, type ReaderHost } from './useSearch'

export type Size = { width: number; height: number }

const pixelBudget = 12_000_000

function discard(canvas: HTMLCanvasElement) {
  canvas.remove()
  canvas.width = canvas.height = 0
}

export const PdfPage = memo(function Page({ doc, number, visible, angle, zoom, area, thumbnail = false, hits, active, reveal, onLoadResult, onTextClick, onPoint, boxes, annotations }: {
  annotations?: import('./annotations').PdfAnnotation[]
  boxes?: number[][]
  onPoint?: ReaderHost['onPoint']
  onTextClick?: ReaderHost['onTextClick']
  onLoadResult?: (loaded: boolean) => void
  hits?: Hit[]; active?: Hit; reveal?: (hit: Hit, mark: HTMLElement) => void
  doc: PDFDocumentProxy; number: number; visible: boolean; angle: number; zoom: Zoom; area: Size; thumbnail?: boolean
}) {
  const holder = useRef<HTMLSpanElement>(null)
  const textHost = useRef<HTMLDivElement>(null)
  const [textRoot, setTextRoot] = useState<HTMLDivElement>()
  const [page, setPage] = useState<PDFPageProxy>()
  const [error, setError] = useState(false)

  const notify = useRef(onLoadResult)
  useEffect(() => { notify.current = onLoadResult }, [onLoadResult])
  useEffect(() => { if (error) notify.current?.(false) }, [error])

  useEffect(() => {
    if (!visible || page) return
    let cancelled = false
    doc.getPage(number).then(p => {
      if (!cancelled) setPage(p)
    }).catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true }
  }, [doc, number, visible, page])

  const rotation = ((page?.rotate ?? 0) + angle) % 360
  const natural = page?.getViewport({ scale: 4 / 3, rotation }) ??
    (angle % 180 ? { width: 1123, height: 794 } : { width: 794, height: 1123 })
  const fit = area.width / natural.width
  const scale = typeof zoom === 'number' ? zoom / 100 :
    zoom === 'width' ? fit : Math.min(fit, area.height / natural.height)
  const width = natural.width * scale
  const height = natural.height * scale

  useEffect(() => {
    const box = holder.current
    if (!visible || !page || !box) return
    // 限制高倍缩放时的像素总量，布局尺寸仍按原比例显示。
    let ratio = Math.min(thumbnail ? 2 : Math.max(devicePixelRatio, 1.5), 6144 / Math.max(width, height),
      Math.sqrt(pixelBudget / (width * height)))
    // Leave room for whole-pixel rounding on both edges without cropping the page.
    if (Math.ceil(width * ratio) * Math.ceil(height * ratio) > pixelBudget) {
      ratio = Math.min(Math.floor(width * ratio) / width, Math.floor(height * ratio) / height)
    }
    const canvas = document.createElement('canvas')
    const w = Math.ceil(width * ratio), h = Math.ceil(height * ratio)
    // Keep the last good raster during zoom/resize, within the same per-page budget.
    const previous = box.querySelector('canvas')
    if (previous && previous.width * previous.height + w * h > pixelBudget) discard(previous)
    canvas.width = w
    canvas.height = h
    if (!thumbnail) canvas.setAttribute('aria-label', 'PDF 第 ' + number + ' 页')
    if (!previous?.parentElement) box.appendChild(canvas)
    let render: RenderTask | undefined
    let cancelled = false
    let painted = false
    const frame = requestAnimationFrame(() => {
      const viewport = page.getViewport({ scale: scale * 4 / 3 * ratio, rotation })
      render = page.render({ canvas, viewport })
      render.promise.then(() => {
        if (cancelled) return
        if (previous?.parentElement) {
          previous.replaceWith(canvas)
          discard(previous)
        }
        painted = true
        notify.current?.(true)
        setError(false)
      }).catch(() => {
        if (cancelled) return
        discard(canvas)
        setError(true)
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      if (!painted) {
        render?.cancel()
        discard(canvas)
      }
    }
  }, [visible, page, rotation, width, height, scale, number, thumbnail])

  useEffect(() => {
    const box = holder.current
    if (!visible || !page || !box) return
    return () => {
      const canvas = box.querySelector('canvas')
      if (canvas) discard(canvas)
      page.cleanup()
    }
  }, [visible, page, rotation])

  useEffect(() => {
    const host = textHost.current
    if (!visible || !page || !host) return
    let layer: import('pdfjs-dist').TextLayer | undefined
    let cancelled = false
    const container = document.createElement('div')
    container.className = 'text-layer'
    host.appendChild(container)

    // 文本使用 CSS 像素，画布的高清渲染倍率不参与文字定位。
    const viewport = page.getViewport({ scale: scale * 4 / 3, rotation })
    import('pdfjs-dist').then(({ TextLayer }) => {
      if (cancelled) return
      layer = new TextLayer({
        container,
        viewport,
        textContentSource: page.streamTextContent(),
      })
      const unrotated = viewport.clone({ rotation: 0 })
      container.style.width = unrotated.width + 'px'
      container.style.height = unrotated.height + 'px'
      container.style.setProperty('--text-scale', String(viewport.scale * viewport.userUnit))
      return layer.render().then(() => { if (!cancelled) setTextRoot(container) })
    }).catch(error => {
      if (cancelled) return
      container.remove()
      console.warn('第 ' + number + ' 页文本层加载失败', error)
    })

    return () => {
      cancelled = true
      layer?.cancel()
      setTextRoot(undefined)
      container.remove()
    }
  }, [visible, page, scale, rotation, number])

  useEffect(() => {
    if (!textRoot?.isConnected || !hits) return
    const clear = highlight(textRoot, hits, active)
    const mark = textRoot.querySelector<HTMLElement>('mark.current')
    if (active && mark) reveal?.(active, mark)
    return clear
  }, [textRoot, hits, active, reveal])

  // Use the rendered span range, including nested search marks. Ignore selections and page margins.
  useEffect(() => {
    if (!textRoot || !onTextClick) return
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.detail > 1 || !window.getSelection()?.isCollapsed) return
      const span = event.target instanceof Element && event.target.closest('span')
      if (!span || !textRoot.contains(span) || !span.textContent?.trim()) return
      const prefix = document.createRange()
      prefix.selectNodeContents(textRoot)
      prefix.setEndBefore(span)
      const start = prefix.toString().length
      onTextClick({ page: number, text: textRoot.textContent ?? '', start, end: start + span.textContent.length })
    }
    textRoot.addEventListener('click', click)
    return () => textRoot.removeEventListener('click', click)
  }, [textRoot, number, onTextClick])

  if (thumbnail) {
    return <span className="mini-page" ref={holder} style={{ width, height }}>
      {error && '加载失败'}
    </span>
  }

  return <section onClick={onPoint ? e => {
    if (e.detail !== 1 || !window.getSelection()?.isCollapsed) return
    const rect = e.currentTarget.getBoundingClientRect()
    const [x,y] = turn((e.clientX-rect.left)/rect.width, (e.clientY-rect.top)/rect.height, 360-angle)
    onPoint(number, x, y)
  } : undefined} data-page={number} data-percent={Math.round(scale * 100)} style={{ width, height, marginBottom: number === doc.numPages ? Math.max(0, area.height - height) : undefined }}>
    <span ref={holder} />
    <div ref={textHost} />
    {visible && annotations && <PdfAnnotations marks={annotations} root={textRoot} angle={angle} />}
    {boxes?.map((box,i) => {
      const [x,y,w,h] = bounds(box,angle)
      return <div key={i} aria-hidden style={{ position:'absolute', pointerEvents:'none', left:x*100+'%', top:y*100+'%', width:w*100+'%', height:h*100+'%', background:'rgba(255,170,30,.25)', outline:'1px solid rgba(207,122,0,.7)' }} />
    })}
    {error && <p role="alert">第 {number} 页加载失败</p>}
  </section>
})
