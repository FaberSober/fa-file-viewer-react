import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import appearance from '../styles/appearance.css?inline'
import reader from '../styles/reader.css?inline'
import controls from '../styles/controls.css?inline'

const base = [appearance, controls, reader].join('\n').replaceAll(':root', '.fa-pdf-theme')
  + '\n:host{display:block;width:100%;height:100%;min-height:0}.fa-pdf-theme,#root{height:100%;min-height:0}'

export function ReaderFrame({ dark, styles, children }: {
  dark?: boolean
  styles: string
  children: React.ReactNode
}) {
  const container = useRef<HTMLDivElement>(null)
  const [shadow, setShadow] = useState<ShadowRoot>()
  useLayoutEffect(() => {
    const element = container.current!
    setShadow(element.shadowRoot ?? element.attachShadow({ mode: 'open' }))
  }, [])
  return <div ref={container} style={{ width: '100%', height: '100%', minHeight: 0 }}>
    {shadow && createPortal(<>
      <style>{base + '\n' + styles.replaceAll(':root', '.fa-pdf-theme')}</style>
      <div className="fa-pdf-theme" data-skin="fa-blue" data-palette={dark ? 'dark' : 'light'}>
        <div className="reader" id="root">
          {children}
        </div>
      </div>
    </>, shadow)}
  </div>
}
