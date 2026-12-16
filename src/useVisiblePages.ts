import { useLayoutEffect, useState, type RefObject } from 'react'

export function useVisiblePages(scroller: RefObject<HTMLElement | null>, ready: boolean, rootMargin: string) {
  const [visible, setVisible] = useState(new Set<number>())
  useLayoutEffect(() => {
    if (!ready) return
    const root = scroller.current!
    const observer = new IntersectionObserver(entries => {
      setVisible(previous => {
        const next = new Set(previous)
        for (const entry of entries) {
          const n = Number((entry.target as HTMLElement).dataset.page)
          if (entry.isIntersecting) next.add(n)
          else next.delete(n)
        }
        return next
      })
    }, { root, rootMargin })
    for (let i = 0; i < root.children.length; i++) observer.observe(root.children[i])
    return () => observer.disconnect()
  }, [ready, scroller, rootMargin])

  return visible
}
