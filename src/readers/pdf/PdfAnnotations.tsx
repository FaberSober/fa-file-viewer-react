import { useLayoutEffect, useRef } from 'react'
import { pageText, type PdfAnnotation } from './annotations'
import { bounds } from './region'

const colors = { red: '#ef4444', green: '#16a34a', purple: '#9333ea', orange: '#d97706' }

export function PdfAnnotations({ marks, root, angle }: { marks: PdfAnnotation[]; root?: HTMLElement; angle: number }) {
  const layer = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const host = layer.current!
    const page = host.getBoundingClientRect()
    if (!page.width || !page.height) return
    const measure = root?.isConnected && marks.some((m) => m.text) ? pageText(root) : undefined
    const fragment = document.createDocumentFragment()
    for (const mark of marks) {
      const box = mark.box && bounds(mark.box, angle)
      const rects = (measure?.(mark) ?? []).map((r) => [
        (r.left - page.left) / page.width,
        (r.top - page.top) / page.height,
        r.width / page.width,
        r.height / page.height,
      ])
      // A page may contain a similar passage outside the parsed region.
      const exact =
        rects.length &&
        rects.every(
          ([x, y, w, h]) =>
            w &&
            h &&
            (!box ||
              (x + w / 2 >= box[0] - 0.005 && x + w / 2 <= box[0] + box[2] + 0.005 && y + h / 2 >= box[1] - 0.005 && y + h / 2 <= box[1] + box[3] + 0.005)),
        )
      const color = colors[mark.color]
      for (const [x, y, w, h] of exact ? rects : box ? [box] : []) {
        const node = document.createElement('div')
        node.dataset.annotation = mark.color
        node.dataset.precision = exact ? 'text' : 'region'
        Object.assign(node.style, {
          position: 'absolute',
          left: x * 100 + '%',
          top: y * 100 + '%',
          width: w * 100 + '%',
          height: h * 100 + '%',
          background: color + (mark.color === 'orange' ? '0c' : exact ? '48' : '2b'),
          outline: exact ? '' : '1px solid ' + color + 'bb',
        })
        fragment.append(node)
      }
    }
    host.replaceChildren(fragment)
    return () => host.replaceChildren()
  }, [marks, root, angle])
  return <div ref={layer} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }} />
}
