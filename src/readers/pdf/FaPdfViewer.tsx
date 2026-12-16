import { ReaderFrame } from '../../core/ReaderFrame'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { ReaderHost } from './useSearch'
import { Reader } from './PdfReader'
import pdf from './pdf.css?inline'

export interface FaPdfViewerProps extends ReaderHost {
  doc: PDFDocumentProxy
  name?: string
  initialPage?: number
  dark?: boolean
}

/** PDF 加载、鉴权与销毁由宿主负责。每个阅读器独立管理 DOM、焦点与翻页。 */
export function FaPdfViewer({ doc, name = 'document.pdf', dark, initialPage, ...host }: FaPdfViewerProps) {
  return <ReaderFrame dark={dark} styles={pdf}>
    <Reader key={doc.loadingTask.docId} doc={doc} name={name} host={host}
      viewer={{ mode: 'full', zoom: 'page', initialPage: Math.max(1, initialPage ?? 1) }} />
  </ReaderFrame>
}
