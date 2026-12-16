import type { Sheet } from './workbook'

export type Cell = { r: number; c: number }
type Area = { s: Cell; e: Cell }

export const rowHeight = 28
export const columnWidth = 136
export const labelWidth = 44

export function contains({ s, e }: Area, { r, c }: Cell) {
  return r >= s.r && r <= e.r && c >= s.c && c <= e.c
}

export function cellArea(sheet: Sheet, cell: Cell): Area {
  return sheet.merges.find(m => contains(m, cell)) ?? { s: cell, e: cell }
}

// A newly included merge can touch an earlier merge on another row or column.
export function selectionArea(sheet: Sheet, anchor: Cell, end: Cell): Area {
  const s = { r: Math.min(anchor.r, end.r), c: Math.min(anchor.c, end.c) }
  const e = { r: Math.max(anchor.r, end.r), c: Math.max(anchor.c, end.c) }
  let changed
  do {
    changed = false
    for (const m of sheet.merges) {
      if (m.e.r < s.r || m.s.r > e.r || m.e.c < s.c || m.s.c > e.c) continue
      if (contains({ s, e }, m.s) && contains({ s, e }, m.e)) continue
      s.r = Math.min(s.r, m.s.r)
      s.c = Math.min(s.c, m.s.c)
      e.r = Math.max(e.r, m.e.r)
      e.c = Math.max(e.c, m.e.c)
      changed = true
    }
  } while (changed)
  return { s, e }
}

export function moveCell(sheet: Sheet, cell: Cell, key: string) {
  const { s, e } = cellArea(sheet, cell)
  const next = { ...cell }
  switch (key) {
    case 'ArrowLeft': next.c = s.c - 1; break
    case 'ArrowRight': next.c = e.c + 1; break
    case 'ArrowUp': next.r = s.r - 1; break
    case 'ArrowDown': next.r = e.r + 1; break
    default: return null
  }
  return next.r < 0 || next.c < 0 || next.r >= sheet.rows.length || next.c >= sheet.columns.length ? cell : next
}

type View = Pick<HTMLElement, 'scrollTop' | 'scrollLeft' | 'clientWidth' | 'clientHeight'>

export function pointerCell(sheet: Sheet, view: View, freeze: boolean, x: number, y: number) {
  const frozen = freeze && y >= rowHeight && y < 2 * rowHeight
  const col = Math.floor((view.scrollLeft + Math.max(0, Math.min(x, view.clientWidth - 1)) - labelWidth) / columnWidth)
  const row = Math.floor((view.scrollTop + Math.max(rowHeight, Math.min(y, view.clientHeight - 1))) / rowHeight) - 1
  return {
    r: frozen ? 0 : Math.max(0, Math.min(sheet.rows.length - 1, row)),
    c: Math.max(0, Math.min(sheet.columns.length - 1, col))
  }
}

export function scrollPosition(cell: Cell, view: View, freeze: boolean) {
  const y = (cell.r + 1) * rowHeight
  const x = labelWidth + cell.c * columnWidth
  const header = freeze ? 2 * rowHeight : rowHeight
  return {
    top: cell.r === 0 && freeze ? view.scrollTop :
      Math.min(y - header, Math.max(view.scrollTop, y + rowHeight - view.clientHeight)),
    left: Math.min(x - labelWidth, Math.max(view.scrollLeft, x + columnWidth - view.clientWidth))
  }
}

// Exclude covered values even if the workbook stores data beneath a merge.
export function displayedRows({ rows, merges }: Sheet) {
  if (!merges.length) return rows
  const result = rows.map(row => row.slice())
  for (const { s, e } of merges) {
    for (let r = s.r; r <= e.r; r++) result[r].fill('', r === s.r ? s.c + 1 : s.c, e.c + 1)
  }
  return result
}

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i

export function numericDisplay(value: string) {
  return decimal.test(value) && !/^0\d/.test(value)
}

const decimalFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 4 })
const tinyFormat = new Intl.NumberFormat('zh-CN', { notation: 'scientific', maximumSignificantDigits: 5 })

export function formatStatistic(value: number) {
  // Keep small nonzero values visible without filling the address bar with zeros.
  return (value !== 0 && Math.abs(value) < 0.0001 ? tinyFormat : decimalFormat).format(value)
}

export function summarize(rows: string[][], { s, e }: Area) {
  let count = 0, numbers = 0, sum = 0
  for (let r = s.r; r <= e.r; r++) {
    for (let c = s.c; c <= e.c; c++) {
      const value = rows[r][c].trim()
      if (!value) continue
      count++
      if (!decimal.test(value)) continue
      const n = Number(value)
      if (!Number.isFinite(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER) continue
      numbers++
      sum += n
    }
  }
  return { count, sum: numbers ? sum : null, average: numbers ? sum / numbers : null }
}

export function copyText(rows: string[][], { s, e }: Area) {
  const lines = []
  for (let r = s.r; r <= e.r; r++) {
    const fields = []
    for (let c = s.c; c <= e.c; c++) {
      let value = rows[r][c]
      // Keep untrusted formula-like strings literal when pasted into spreadsheets.
      if (/^\s*[=+@-]/.test(value) && !decimal.test(value.trim())) value = "'" + value
      fields.push(/["\t\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value)
    }
    lines.push(fields.join('\t'))
  }
  return lines.join('\r\n')
}
