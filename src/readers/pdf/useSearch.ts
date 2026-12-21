import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'

export type Hit = { page: number; start: number; end: number }

export function findHits(text: string, query: string, page: number) {
  // 忽略排版空白，保留原文 UTF-16 偏移，供跨行、跨文本片段高亮使用。
  const offsets: number[] = []
  let normalized = ''
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) continue
    const part = text[i].toLowerCase()
    normalized += part
    for (let j = 0; j < part.length; j++) offsets.push(i)
  }
  const hits: Hit[] = []
  for (let i = normalized.indexOf(query); i !== -1; i = normalized.indexOf(query, i + query.length)) {
    hits.push({ page, start: offsets[i], end: offsets[i + query.length - 1] + 1 })
  }
  return hits
}

export function hostTarget(data: unknown, version: string, total: number) {
  if (!data || typeof data !== 'object') return
  const msg = data as Record<string, unknown>
  const page = msg.page
  if (msg.version !== version || typeof page !== 'number' || !Number.isInteger(page) || page < 1 || page > total) return
  if (msg.type === 'fa-viewer:jump') return { page, text: '' }
  if (msg.type !== 'fa-viewer:locate' || typeof msg.text !== 'string' || !msg.text.trim() || msg.text.length > 4000) return
  return { page, text: msg.text }
}

export interface ReaderHost {
  /** 相对于本侧定位点的滚动距离，单位为页。 */
  scrollLink?: {
    send: (distance: number) => void
    subscribe: (move: (distance: number) => void) => () => void
  }
  onPoint?: (page: number, x: number, y: number) => void
  onTextClick?: (hit: { page: number; text: string; start: number; end: number }) => void
  annotations?: Partial<Record<number, import('./annotations').PdfAnnotation[]>>
  location?: { page: number; text: string; boxes?: number[][]; boxesByPage?: Partial<Record<number, number[][]>>; preserveScroll?: boolean }
  onPage?: (page: number) => void
  onLocated?: (count: number) => void
}

export function pageBoxes(location: ReaderHost['location'], page: number) {
  return location?.boxesByPage?.[page] ?? (location?.page === page ? location.boxes : undefined)
}

export function useSearch(doc: PDFDocumentProxy, version?: string, host?: ReaderHost) {
  const [target, setTarget] = useState<ReaderHost['location']>()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [pages, setPages] = useState(new Map<number, Hit[]>())
  const [hits, setHits] = useState<Hit[]>([])
  const [index, setIndex] = useState(0)
  const cache = useRef<string[]>([])
  useEffect(() => {
    if (host || !version || window.parent === window) return
    function receive(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== location.origin || !version) return
      const next = hostTarget(event.data, version, doc.numPages)
      if (!next) return
      setQuery(next.text)
      setTarget(next)
    }
    window.addEventListener('message', receive)
    window.parent.postMessage({ type: 'fa-viewer:ready', version }, location.origin)
    return () => window.removeEventListener('message', receive)
  }, [doc, version, !!host])

  useEffect(() => {
    const next = host?.location
    if (!next) return
    if (!Number.isInteger(next.page) || next.page < 1 || next.page > doc.numPages) {
      host?.onLocated?.(0)
      return
    }
    setQuery(pageBoxes(next, next.page)?.length ? '' : next.text)
    setTarget(next)
  }, [doc, host?.location])

  function located(count: number) {
    if (host) host.onLocated?.(count)
    else if (version) window.parent.postMessage({ type: 'fa-viewer:located', version, count }, location.origin)
  }

  useEffect(() => { cache.current = [] }, [doc])

  useEffect(() => {
    const term = query.replace(/\s/g, '').toLowerCase()
    setHits([])
    setPages(new Map())
    setIndex(0)
    setStatus(term ? '搜索中…' : '')
    if (!term) return
    let cancelled = false
    const texts = cache.current
    async function search() {
      const results = new Map<number, Hit[]>()
      let hasText = false
      for (let n = target?.page ?? 1; n <= (target?.page ?? doc.numPages); n++) {
        if (texts[n] === undefined) {
          const page = await doc.getPage(n)
          if (cancelled) return
          const content = await page.getTextContent()
          texts[n] = content.items.map(item => 'str' in item ? item.str : '').join('')
        }
        if (cancelled) return
        hasText ||= /\S/.test(texts[n])
        const matches = findHits(texts[n], term, n)
        if (matches.length) results.set(n, matches)
        if (n % 20 === 0) await new Promise(resolve => setTimeout(resolve, 0))
      }
      if (cancelled) return
      if (target) {
        const count = results.get(target.page)?.length ?? 0
        located(count)
        if (count !== 1) results.clear()
      }
      setPages(results)
      setHits(Array.from(results.values()).flat())
      setStatus(hasText ? '无匹配' : '无可搜索文本')
    }
    const timer = setTimeout(() => search().catch(error => {
      if (cancelled) return
      if (target) located(0)
      console.warn('PDF 搜索失败', error)
      setStatus('搜索失败')
    }), 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [doc, query, target, version])

  function move(step: number) {
    if (hits.length) setIndex(i => (i + step + hits.length) % hits.length)
  }
  return { automatic: !!target, preserveScroll: target?.preserveScroll, targetPage: target?.preserveScroll ? undefined : target?.page, query, setQuery: (value: string) => { setTarget(undefined); setQuery(value) }, pages, active: hits[index], move,
    status: hits.length ? (index + 1) + ' / ' + hits.length : status }
}

export function highlight(root: HTMLElement, hits: Hit[], active?: Hit) {
  const changed: HTMLElement[] = []
  let offset = 0, index = 0
  for (const span of Array.from(root.querySelectorAll('span'))) {
    const text = span.textContent ?? ''
    const end = offset + text.length
    let cursor = 0
    while (index < hits.length && hits[index].start < end) {
      const hit = hits[index]
      const start = Math.max(0, hit.start - offset)
      if (!cursor) {
        changed.push(span)
        span.replaceChildren()
      }
      const mark = document.createElement('mark')
      if (hit === active) mark.className = 'current'
      const previous = cursor
      cursor = Math.min(text.length, hit.end - offset)
      mark.textContent = text.slice(start, cursor)
      span.append(text.slice(previous, start), mark)
      if (hit.end > end) break
      index++
    }
    if (cursor) span.append(text.slice(cursor))
    offset = end
    if (index === hits.length) break
  }
  return () => {
    for (const span of changed) span.textContent = span.textContent
  }
}
