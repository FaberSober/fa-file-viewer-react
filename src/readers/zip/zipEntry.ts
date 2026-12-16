import type { ReactNode } from 'react'

export type EntryResult = { content: ReactNode } | { error: string }
export type EntryLoader = (index: number, signal: AbortSignal) => Promise<EntryResult>

/** Cleanup invalidates the result even when the host cannot cancel the underlying request. */
export function loadEntry(index: number, open: EntryLoader, publish: (result: EntryResult) => void) {
  const controller = new AbortController()
  const { signal } = controller
  // Strict Mode can discard the first effect before a host request should start.
  queueMicrotask(async () => {
    if (signal.aborted) return
    let result: EntryResult
    try {
      result = await open(index, signal)
    } catch {
      result = { error: '无法读取文件，请检查网络。' }
    }
    if (!signal.aborted) publish(result)
  })
  return () => controller.abort()
}
