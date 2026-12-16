import { Fragment, memo, useEffect, useState } from 'react'
import type { ReaderProps } from '../../core/types'
import { FileLabel, Fullscreen, Icon } from '../../components/ui'
import { ReaderFrame } from '../../core/ReaderFrame'
import styles from './text.css?inline'

// Empty inline markers keep the exact line breaks (including inside multi-line syntax tokens).
// CSS counters don't enter the selection. Bound the extra DOM for newline-heavy files.
const maxNumbers = 20_000
const Source = memo(function Source({ text, highlighted }: { text: string; highlighted: boolean }) {
  const lines = text.split(/\r\n?|\n/, maxNumbers + 1)
  const numbered = lines.length <= maxNumbers
  if (highlighted) {
    // Only highlight.js output reaches this branch. Plain text never becomes markup.
    const html = numbered ? lines.join('\n').replace(/^/gm, '<span class="line-number" aria-hidden="true"></span>')
      : text + '<span class="source-end" aria-hidden="true"></span>'
    return <pre className="source" data-numbered={numbered} dangerouslySetInnerHTML={{ __html: html }} />
  }
  return <pre className="source" data-numbered={numbered}>
    {numbered ? lines.map((line, i) => <Fragment key={i}>{i > 0 && '\n'}<span className="line-number" aria-hidden="true" />{line}</Fragment>)
      : <>{text}<span className="source-end" aria-hidden="true" /></>}
  </pre>
})

export type TextReaderProps = ReaderProps & { text: string }

export function TextReader(props: TextReaderProps) {
  return <TextContent key={props.name} {...props} />
}

function TextContent({ name, text, pageStyle, themeControl, onLoadResult }: TextReaderProps) {
  useEffect(() => { onLoadResult?.(true) }, [text, onLoadResult])
  const [rendered, setRendered] = useState<{ input: string; html: string }>()
  const html = rendered?.input === text ? rendered.html : ''
  const [source, setSource] = useState(false)
  const [warning, setWarning] = useState('')
  const ext = name.split('.').pop()!.toLowerCase()
  useEffect(() => {
    setWarning('')
    if (ext === 'txt' || ext === 'log') return
    if (text.length > 100000) { setWarning('长文本已切换为原文'); return }
    let cancelled = false
    import('./structured').then(({ renderText }) => {
      if (!cancelled) setRendered({ input: text, html: renderText(ext, text) ?? '' })
    }).catch(() => { if (!cancelled) setWarning('无法格式化，已显示原文') })
    return () => { cancelled = true }
  }, [ext, text])
  const [wrap, setWrap] = useState(ext !== 'log')
  const [size, setSize] = useState(13)
  const formatted = !!html && !source
  const markdown = formatted && ext === 'md'
  return <>
    <header className="text-tools">
      <FileLabel name={name} />
      <div className="actions">
        <button className="tool" data-hint="减小字号" aria-label="减小字号" disabled={size <= 12} onClick={() => setSize(size - 1)}>A−</button>
        <button className="tool" data-hint="增大字号" aria-label="增大字号" disabled={size >= 32} onClick={() => setSize(size + 1)}>A+</button>
        <button className="wrap-toggle" aria-label="自动换行" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>
          <Icon name="wrap" /><span>自动换行</span>
        </button>
        {html && <button className="mode-toggle" onClick={() => setSource(!source)}>{source ? '阅读' : '原文'}</button>}
        {themeControl}
        <Fullscreen />
      </div>
    </header>
    {warning && <small className="text-warning" role="status">{warning}</small>}
    <div className="text-sheet" data-wrap={wrap} style={{ ...pageStyle, fontSize: size }}>
      <div className="text-scroll" key={source ? 'source' : 'formatted'} tabIndex={0} role="region" aria-label="文本内容">
        {markdown ? <article className="markdown" dangerouslySetInnerHTML={{ __html: html }} />
          : <Source text={formatted ? html : text} highlighted={formatted} />}
      </div>
    </div>
  </>
}

export function FaTextViewer({ dark, ...props }: TextReaderProps & { dark?: boolean }) {
  return <ReaderFrame dark={dark} styles={styles}><TextReader {...props} /></ReaderFrame>
}
