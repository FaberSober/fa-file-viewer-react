import { lazy, Suspense, type ComponentProps, type ReactNode } from 'react'
import type { Reader } from './readers/pdf/PdfReader'
import type { ImageReaderProps } from './readers/media/ImageReader'
import type { SheetReaderProps } from './readers/sheet/SheetReader'
import type { MediaReaderProps } from './readers/media/MediaReader'
import type { TextReaderProps } from './readers/text/TextReader'
import type { ZipReaderProps } from './readers/zip/ZipReader'
import { ViewStatus } from './components/ui'
import { ReaderFrame } from './core/ReaderFrame'
import pdf from './readers/pdf/pdf.css?inline'
import media from './readers/media/media.css?inline'
import sheet from './readers/sheet/sheet.css?inline'
import text from './readers/text/text.css?inline'
import zip from './readers/zip/zip.css?inline'

const Pdf = lazy(() => import('./readers/pdf/PdfReader').then(m => ({ default: m.Reader })))
const Image = lazy(() => import('./readers/media/ImageReader').then(m => ({ default: m.ImageReader })))
const Media = lazy(() => import('./readers/media/MediaReader').then(m => ({ default: m.MediaReader })))
const Sheet = lazy(() => import('./readers/sheet/SheetReader').then(m => ({ default: m.SheetReader })))
const Text = lazy(() => import('./readers/text/TextReader').then(m => ({ default: m.TextReader })))
const Zip = lazy(() => import('./readers/zip/ZipReader').then(m => ({ default: m.ZipReader })))

export type FileSource =
  | ({ kind: 'pdf' } & ComponentProps<typeof Reader>)
  | ({ kind: 'image' } & ImageReaderProps)
  | ({ kind: 'media' } & MediaReaderProps)
  | ({ kind: 'sheet' } & SheetReaderProps)
  | ({ kind: 'text' } & TextReaderProps)
  | ({ kind: 'zip' } & ZipReaderProps)

const styles = { pdf, image: media, media, sheet, text, zip }

export interface FileViewerProps {
  source?: FileSource
  dark?: boolean
  standalone?: boolean
  status?: ComponentProps<typeof ViewStatus>['kind']
  message?: ReactNode
  retry?: () => void
  retryLabel?: string
}

function render(source: FileSource) {
  switch (source.kind) {
    case 'pdf': return <Pdf key={source.doc.loadingTask.docId} {...source} />
    case 'image': return <Image {...source} />
    case 'media': return <Media {...source} />
    case 'sheet': return <Sheet {...source} />
    case 'text': return <Text {...source} />
    case 'zip': return <Zip {...source} />
    default: return <ViewStatus kind="file">暂不支持该格式</ViewStatus>
  }
}

/** The host controls loading and authorization. Standalone pages supply their own global CSS. */
export function FileViewer({ source, dark, standalone, status, message, retry, retryLabel = '重试' }: FileViewerProps) {
  const content = source ? <Suspense fallback={<ViewStatus>正在加载阅读器…</ViewStatus>}>
    {render(source)}
  </Suspense> : <ViewStatus kind={status}>
    {message ?? (status === 'alert' ? '文件加载失败' : '正在加载文件…')}
    {retry && <button className="retry" onClick={retry}>{retryLabel}</button>}
  </ViewStatus>
  return standalone ? content : <ReaderFrame dark={dark} styles={source ? styles[source.kind] ?? '' : ''}>{content}</ReaderFrame>
}
