import type { CSSProperties, ReactNode } from 'react'

export type Zoom = 'width' | 'page' | number

/** The host supplies authorized data, the optional overlay style and theme controls. */
export interface ReaderProps {
  onLoadResult?: (loaded: boolean) => void
  name: string
  pageStyle?: CSSProperties
  themeControl?: ReactNode
}
