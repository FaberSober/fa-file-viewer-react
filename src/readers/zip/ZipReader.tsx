import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ReaderFrame } from '../../core/ReaderFrame'
import { FileLabel, Fullscreen, Icon, Tool, ViewStatus } from '../../components/ui'
import { loadEntry, type EntryLoader } from './zipEntry'
import styles from './zip.css?inline'

export type ZipEntry = { path: string; size: number; reason?: string }
export type ZipReaderProps = {
  name: string
  onLoadResult?: (loaded: boolean) => void
  archiveId: string
  entries: readonly ZipEntry[]
  themeControl?: ReactNode
  openEntry: EntryLoader
}
type Selection = { index: number }

function size(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  return bytes < 1048576 ? Math.ceil(bytes / 1024) + ' KiB' : (bytes / 1048576).toFixed(1) + ' MiB'
}

export function ZipReader(props: ZipReaderProps) {
  return <Archive key={props.archiveId} {...props} />
}

function Archive({ entries, name, themeControl, openEntry, onLoadResult }: ZipReaderProps) {
  useEffect(() => { onLoadResult?.(true) }, [onLoadResult])
  const root = useRef<HTMLDivElement>(null)
  const opener = useRef(openEntry)
  useEffect(() => { opener.current = openEntry }, [openEntry])
  const [query, setQuery] = useState('')
  const [selection, select] = useState<Selection>(() => ({ index: entries.findIndex(e => !e.reason) }))
  const [result, setResult] = useState<{ selection: Selection; error?: string; content?: ReactNode }>()
  const [narrow, setNarrow] = useState(false)
  const [expanded, expand] = useState(() => selection.index < 0 || !narrow)
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const directory = useRef<HTMLDivElement>(null)
  const busy = selection.index >= 0 && result?.selection !== selection
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width <= 760))
    observer.observe(root.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => { expand(!narrow || selection.index < 0) }, [narrow, selection.index])
  useEffect(() => {
    if (panel.current) panel.current.inert = expanded && narrow
  }, [expanded, narrow])

  function close() {
    expand(false)
    trigger.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!expanded || !narrow) return
    directory.current?.focus({ preventScroll: true })
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) close()
    }
    const element = root.current!
    element.addEventListener('keydown', escape)
    return () => element.removeEventListener('keydown', escape)
  }, [expanded, narrow])
  useEffect(() => {
    if (selection.index < 0) return
    return loadEntry(selection.index, opener.current, value => setResult({ selection, ...value }))
  }, [selection])

  function choose(index: number) {
    select({ index })
    if (narrow) close()
  }

  const filter = query.trim().toLowerCase()
  const matches = entries.flatMap((entry, i) => entry.path.toLowerCase().includes(filter) ? [i] : [])
  function tree(indices: number[], depth = 0): ReactNode {
    const folders = new Map<string, number[]>()
    const files: ReactNode[] = []
    for (const index of indices) {
      const entry = entries[index]
      const parts = entry.path.split('/')
      const label = parts[depth]
      if (depth < parts.length - 1) {
        if (!folders.has(label)) folders.set(label, [])
        folders.get(label)!.push(index)
        continue
      }
      files.push(<button key={index} disabled={!!entry.reason || (busy && selection.index === index)} aria-pressed={selection.index === index}
        title={entry.path + (entry.reason ? ' · ' + entry.reason : '')} onClick={() => choose(index)}>
        <Icon name="file" /><span>{label}</span><small>{entry.reason || size(entry.size)}</small>
      </button>)
    }
    return <div className="zip-level" style={{ paddingLeft: depth ? 12 : 0 }}>{Array.from(folders, ([folder, group]) =>
      <details key={folder} open={!!filter || group.includes(selection.index) || depth === 0}>
        <summary title={folder}><Icon name="right" /><Icon name="folder" /><span>{folder}</span></summary>{tree(group, depth + 1)}
      </details>)}{files}</div>
  }

  return <div className="zip-reader" ref={root}>
    <header className="zip-bar">
      <FileLabel name={name}>
        <Tool ref={trigger} icon="sidebar" label="压缩包目录" active={expanded} action={() => expand(!expanded)} />
      </FileLabel>
      <small>{entries.length} 个文件 · {size(entries.reduce((sum, e) => sum + e.size, 0))}</small>
      <div className="actions">{themeControl}<Fullscreen /></div>
    </header>
    <div className="zip-body">
      {expanded && narrow && <div className="drawer-shade" onClick={close} />}
      {expanded && <div role="region" ref={directory} tabIndex={-1} className="zip-list" aria-label="压缩包目录">
        <div className="zip-query">
          <input type="search" placeholder="搜索文件或文件夹" aria-label="搜索文件或文件夹" value={query}
            onKeyDown={e => { if (e.key === 'Escape' && query) e.stopPropagation() }} onChange={e => setQuery(e.target.value)} />
          {narrow && <Tool icon="close" label="关闭目录" action={close} />}
        </div>
        <div key={filter} className="zip-files">{matches.length ? tree(matches) : <p role="status">没有匹配的文件</p>}</div>
      </div>}
      <div className="zip-content" ref={panel}>
        {selection.index < 0 ? <ViewStatus kind="file">压缩包内没有可预览的文件。</ViewStatus>
          : busy ? <ViewStatus>正在解压文件…</ViewStatus>
          : result?.error ? <ViewStatus kind="alert">{result.error}<button className="retry" onClick={() => choose(selection.index)}>重试</button></ViewStatus>
          : result?.content}
      </div>
    </div>
  </div>
}

export function FaZipViewer({ dark, ...props }: ZipReaderProps & { dark?: boolean }) {
  return <ReaderFrame dark={dark} styles={styles}><ZipReader {...props} /></ReaderFrame>
}
