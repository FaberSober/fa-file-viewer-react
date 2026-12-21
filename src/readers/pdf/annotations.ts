// Offsets refer to UTF-16 positions in the supplied text with whitespace removed.
export interface PdfAnnotation {
  color: 'red' | 'green' | 'purple' | 'orange'
  box?: number[]
  text?: string
  ranges?: [number, number][]
}

export function textRanges(page: string, mark: PdfAnnotation) {
  if (!mark.text || !mark.ranges?.length) return []
  const start = page.indexOf(mark.text)
  // Repeated text is ambiguous. Keep the host's region instead of guessing.
  if (start < 0 || page.indexOf(mark.text, start + 1) >= 0) return []
  return mark.ranges.map(([from, to]) => [start + from, start + to] as const)
}

export function pageText(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const spans: { node: Text; start: number; offsets: number[] }[] = []
  let text = ''
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const offsets: number[] = []
    const start = text.length
    for (let i = 0; i < node.length; i++) {
      if (/\s/.test(node.data[i])) continue
      text += node.data[i]
      offsets.push(i)
    }
    if (offsets.length) spans.push({ node, start, offsets })
  }
  const range = document.createRange()
  return (mark: PdfAnnotation) => {
    const rects: DOMRect[] = []
    for (const [from, to] of textRanges(text, mark)) {
      for (const { node, start, offsets } of spans) {
        if (start >= to) break
        if (start + offsets.length <= from) continue
        range.setStart(node, offsets[Math.max(0, from - start)])
        range.setEnd(node, offsets[Math.min(offsets.length, to - start) - 1] + 1)
        rects.push(...Array.from(range.getClientRects()))
      }
    }
    return rects
  }
}
