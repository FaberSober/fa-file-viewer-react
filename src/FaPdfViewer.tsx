import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { ReaderHost } from './useSearch'
import { Reader } from './Reader'
import appearance from './appearance.css?inline'
import controls from './style.css?inline'
import reader from './reader.css?inline'
import pdf from './pdf.css?inline'

const styles = [appearance, controls, reader, pdf].join('\n').replaceAll(':root', '.fa-pdf-theme')
  + '\n:host{display:block;width:100%;height:100%;min-height:0}.fa-pdf-theme,#root{height:100%;min-height:0}'

export interface FaPdfViewerProps extends ReaderHost {
  doc: PDFDocumentProxy
  name?: string
  initialPage?: number
  dark?: boolean
}

/** PDF 加载、鉴权与销毁由宿主负责。每个阅读器独立管理 DOM、焦点与翻页。 */
export function FaPdfViewer({ doc, name = 'document.pdf', dark, initialPage, ...host }: FaPdfViewerProps) {
  const container = useRef<HTMLDivElement>(null)
  const [shadow, setShadow] = useState<ShadowRoot>()
  useLayoutEffect(() => {
    const element = container.current!
    setShadow(element.shadowRoot ?? element.attachShadow({ mode: 'open' }))
  }, [])
  return <div ref={container} style={{ width: '100%', height: '100%', minHeight: 0 }}>
    {shadow && createPortal(<>
      <style>{styles}</style>
      <div className="fa-pdf-theme" data-skin="fa-blue" data-palette={dark ? 'dark' : 'light'}>
        <div className="reader" id="root">
          <Reader key={doc.loadingTask.docId} doc={doc} name={name} host={host}
            viewer={{ mode: 'full', zoom: 'page', initialPage: Math.max(1, initialPage ?? 1) }} />
        </div>
      </div>
    </>, shadow)}
  </div>
}
