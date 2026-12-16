import { lazy, Suspense, type ComponentProps, type ReactNode } from 'react'
import type { Reader } from './Reader'
import type { ImageReaderProps } from './ImageReader'
import type { SheetReaderProps } from './SheetReader'
import type { MediaReaderProps } from './MediaReader'
import type { TextReaderProps } from './TextReader'
import type { ZipReaderProps } from './ZipReader'
import { ViewStatus } from './ui'
import { ReaderFrame } from './ReaderFrame'
import pdf from './pdf.css?inline'
import media from './media.css?inline'
import sheet from './sheet.css?inline'
import text from './text.css?inline'
import zip from './zip.css?inline'

const Pdf = lazy(() => import('./Reader').then(m => ({ default: m.Reader })))
const Image = lazy(() => import('./ImageReader').then(m => ({ default: m.ImageReader })))
const Media = lazy(() => import('./MediaReader').then(m => ({ default: m.MediaReader })))
const Sheet = lazy(() => import('./SheetReader').then(m => ({ default: m.SheetReader })))
const Text = lazy(() => import('./TextReader').then(m => ({ default: m.TextReader })))
const Zip = lazy(() => import('./ZipReader').then(m => ({ default: m.ZipReader })))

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
