import type { PDFDocumentProxy } from 'pdfjs-dist'

type Item = Awaited<ReturnType<PDFDocumentProxy['getOutline']>>[number]
export type Bookmark = { title: string; depth: number; page?: number }

// Only resolve destinations in the current document. Never follow PDF actions or URLs.
async function resolvePage(doc: PDFDocumentProxy, item: Item) {
  if (item.url || item.unsafeUrl) return undefined
  try {
    const dest = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest
    const target = dest?.[0]
    if (target == null) return undefined
    const index = typeof target === 'number' ? target : await doc.getPageIndex(target)
    if (Number.isInteger(index) && index >= 0 && index < doc.numPages) return index + 1
  } catch {
    // Broken bookmarks should not hide the rest of the document outline.
  }
  return undefined
}

export async function readOutline(doc: PDFDocumentProxy, signal: AbortSignal) {
  const items: { item: Item; depth: number }[] = []
  let truncated = false
  function visit(nodes: Item[], depth: number) {
    for (const item of nodes) {
      if (items.length >= 2000 || depth >= 32) {
        truncated = true
        return
      }
      items.push({ item, depth })
      if (item.items?.length) visit(item.items, depth + 1)
    }
  }
  visit(await doc.getOutline() ?? [], 0)
  const bookmarks: Bookmark[] = []
  for (let i = 0; i < items.length; i += 16) {
    signal.throwIfAborted()
    const batch = await Promise.all(items.slice(i, i + 16).map(async ({ item, depth }) => ({
      title: item.title.trim() || '未命名章节', depth, page: await resolvePage(doc, item),
    })))
    bookmarks.push(...batch)
  }
  return { bookmarks, truncated }
}

export function activeBookmark(bookmarks: Bookmark[], current: number) {
  let active = -1
  let start = 0
  bookmarks.forEach(({ page }, i) => {
    if (page && page <= current && page >= start) {
      active = i
      start = page
    }
  })
  return active
}
