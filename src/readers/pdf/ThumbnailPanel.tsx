import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { activeBookmark, readOutline } from './outline'
import { PdfPage } from './PdfPage'
import { useVisiblePages } from './useVisiblePages'
import { Icon, Tool } from '../../components/ui'

const bounds = { width: 112, height: 158 }

type PanelProps = {
  doc: PDFDocumentProxy
  current: number
  angle: number
  onSelect: (page: number) => void
}

function Thumbnails({ doc, current, angle, onSelect }: PanelProps) {
  const list = useRef<HTMLDivElement>(null)
  const visible = useVisiblePages(list, true, '100px 0px')

  useLayoutEffect(() => {
    const root = list.current!
    const button = root.children[current - 1] as HTMLElement
    if (button.offsetTop < root.scrollTop ||
        button.offsetTop + button.offsetHeight > root.scrollTop + root.clientHeight) {
      root.scrollTop = button.offsetTop - (root.clientHeight - button.offsetHeight) / 2
    }
  }, [current])

  return <div className="thumb-list" ref={list}>
    {Array.from({ length: doc.numPages }, (_, i) => {
      const n = i + 1
      return <button key={n} data-page={n} aria-label={'转到第 ' + n + ' 页'}
        aria-current={n === current ? 'page' : undefined} onClick={() => onSelect(n)}>
        <span className="thumb-frame">
          {visible.has(n) && <PdfPage doc={doc} number={n} visible angle={angle}
            zoom="page" area={bounds} thumbnail />}
        </span>
        <span>{n}</span>
      </button>
    })}
  </div>
}

function Outline({ doc, current, onSelect }: PanelProps) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof readOutline>>>()
  const [failed, setFailed] = useState(false)
  const [collapsed, setCollapsed] = useState(new Set<number>())
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    readOutline(doc, controller.signal).then(value => {
      if (!controller.signal.aborted) setResult(value)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [doc])

  const bookmarks = result?.bookmarks ?? []
  const active = activeBookmark(bookmarks, current)
  useLayoutEffect(() => {
    list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [active])
  if (!bookmarks.length) return <div className="outline-empty" role="status">
    {failed ? '目录读取失败，请使用缩略图。' : result ? '文档没有内置目录，可使用缩略图跳转。' : '正在读取目录…'}
  </div>

  let hiddenBelow = Infinity
  return <div className="outline-list" ref={list}>
    {bookmarks.map(({ title, page, depth }, index) => {
      if (depth > hiddenBelow) return null
      const branch = bookmarks[index + 1]?.depth > depth
      const closed = branch && collapsed.has(index)
      hiddenBelow = closed ? depth : Infinity
      const toggle = () => {
        const next = new Set(collapsed)
        if (closed) next.delete(index)
        else next.add(index)
        setCollapsed(next)
      }
      return <div key={index} className="outline-row" style={{ paddingLeft: Math.min(depth, 5) * 12 }}>
        {branch && <button className="outline-toggle" aria-label={(closed ? '展开' : '收起') + title}
          aria-expanded={!closed} onClick={toggle}><Icon name={closed ? 'right' : 'next'} /></button>}
        <button className="outline-link" title={page || branch ? title : '无有效的文档内目标'}
          disabled={!page && !branch} aria-current={active === index ? 'location' : undefined}
          onClick={() => page ? onSelect(page) : toggle()}>
          <span>{title}</span><small>{!branch && page}</small>
        </button>
      </div>
    })}
    {result?.truncated && <div className="outline-empty">目录过长，仅显示部分条目。</div>}
  </div>
}

export function ThumbnailPanel({ onClose, drawer, outline, onOutline, ...props }: PanelProps & {
  drawer: boolean; onClose: () => void; outline: boolean; onOutline: (show: boolean) => void
}) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (drawer) close.current?.focus({ preventScroll: true })
  }, [drawer])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLInputElement)) onClose()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [onClose])

  return <>
    {drawer && <div className="drawer-shade" aria-hidden="true" onClick={onClose} />}
    <aside aria-label="页面导航">
      <div className="thumb-title tab-strip">
        <button aria-pressed={!outline} onClick={() => onOutline(false)}>缩略图</button>
        <button aria-pressed={outline} onClick={() => onOutline(true)}>目录</button>
        <Tool ref={close} icon="close" label="关闭页面导航" action={onClose} />
      </div>
      {outline ? <Outline {...props} /> : <Thumbnails {...props} />}
    </aside>
  </>
}
