import type { CSSProperties, ReactNode } from 'react'

/** The host supplies authorized data, the optional overlay style and theme controls. */
export interface ReaderProps {
  name: string
  pageStyle?: CSSProperties
  themeControl?: ReactNode
}
