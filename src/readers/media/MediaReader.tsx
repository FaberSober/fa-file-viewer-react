import { useRef, useState } from 'react'
import type { ReaderProps } from '../../core/types'
import { FileLabel, Fullscreen, Icon, ViewStatus } from '../../components/ui'
import { ReaderFrame } from '../../core/ReaderFrame'
import styles from './media.css?inline'

export type MediaReaderProps = ReaderProps & { src: string; format: 'audio' | 'video'; allowDownload: boolean }

export function MediaReader(props: MediaReaderProps) {
  return <Player key={props.src} {...props} />
}

function Player({ src, name, format, pageStyle, allowDownload, themeControl, onLoadResult }: MediaReaderProps) {
  const player = useRef<HTMLMediaElement | null>(null)
  const [rate, setRate] = useState(1)
  const [failed, setFailed] = useState(false)
  const audio = format === 'audio'
  const props = {
    src, controls: true, preload: 'metadata', 'aria-label': name,
    controlsList: allowDownload ? undefined : 'nodownload',
    ref: (node: HTMLMediaElement | null) => { player.current = node },
    onRateChange: () => setRate(player.current?.playbackRate ?? 1),
    onLoadedMetadata: () => onLoadResult?.(true),
    onError: () => { setFailed(true); onLoadResult?.(false) },
  }
  return <>
    <header className="media-tools">
      <FileLabel name={name} />
      <label className="zoom">{rate}×<Icon name="next" />
        <select aria-label="播放速度" value={rate} onChange={e => {
          if (player.current) player.current.playbackRate = Number(e.target.value)
        }}>
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map(n => <option key={n} value={n}>{n}×</option>)}
        </select>
      </label>
      <div className="actions">{themeControl}<Fullscreen /></div>
    </header>
    <div className="media-area" style={pageStyle}>
      {failed ? <ViewStatus kind="alert">无法播放，请检查文件、会话有效期或浏览器对该编码的支持。</ViewStatus> :
        audio ? <div className="audio-card">
          <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden="true">
            <circle cx="40" cy="40" r="39" fill="var(--surface)" stroke="var(--line)" />
            <path d="M22 36v8m6-15v22m6-32v42m6-30v18m6-25v32m6-30v22m6-14v12" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <strong>{name}</strong>
          <audio {...props} />
        </div> : <video {...props} playsInline />}
    </div>
  </>
}

export function FaMediaViewer({ dark, ...props }: MediaReaderProps & { dark?: boolean }) {
  return <ReaderFrame dark={dark} styles={styles}><MediaReader {...props} /></ReaderFrame>
}
