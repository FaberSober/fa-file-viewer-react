import { read, utils, type Range } from '@e965/xlsx'

export type Sheet = { name: string; rows: string[][]; merges: Range[]; columns: string[] }

const maxRows = 20000
const maxColumns = 128
const maxCells = 200000

// Read delimited text literally, without workbook format guessing or type coercion.
function parseDelimited(data: ArrayBuffer, format: string): Sheet {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(data)
  const separator = format === 'CSV' ? ',' : '\t'
  const rows: string[][] = []
  let width = 0
  let pos = 0
  while (pos < text.length) {
    const row: string[] = []
    for (;;) {
      const quoted = text[pos] === '"'
      if (quoted) pos++
      const start = pos
      if (quoted) {
        for (;;) {
          pos = text.indexOf('"', pos)
          if (pos < 0) throw Error('quote')
          if (text[pos + 1] !== '"') break
          pos += 2
        }
        row.push(text.slice(start, pos).replaceAll('""', '"'))
        pos++
      } else {
        while (pos < text.length && text[pos] !== separator && text[pos] !== '\r' && text[pos] !== '\n') pos++
        row.push(text.slice(start, pos))
      }
      if (row.length > maxColumns) throw Error('limit')
      if (text[pos] !== separator) break
      pos++
    }
    if (pos < text.length) {
      if (text[pos] !== '\r' && text[pos] !== '\n') throw Error('separator')
      if (text[pos] === '\r' && text[pos + 1] === '\n') pos++
      pos++
    }
    rows.push(row)
    width = Math.max(width, row.length)
    if (rows.length > maxRows || rows.length * width > maxCells) throw Error('limit')
  }
  if (!rows.length) throw Error('empty')
  for (const row of rows) while (row.length < width) row.push('')
  const columns = Array.from({ length: width }, (_, i) => utils.encode_col(i))
  return { name: format, columns, rows, merges: [] }
}

export function parseBook(data: ArrayBuffer, filename = ''): Sheet[] {
  const format = /\.(csv|tsv)$/i.exec(filename)?.[1]
  if (format) return [parseDelimited(data, format.toUpperCase())]
  const book = read(data, { type: 'array', cellHTML: false, sheetStubs: true, cellFormula: true, bookVBA: false })
  if (book.SheetNames.length > 64) throw Error('limit')
  let remaining = maxCells
  const sheets: Sheet[] = []
  book.SheetNames.forEach((name, index) => {
    if (book.Workbook?.Sheets?.[index]?.Hidden) return
    const sheet = book.Sheets[name]
    const end = utils.decode_range(sheet['!ref'] || 'A1').e
    const merges = sheet['!merges'] || []
    remaining -= (end.r + 1) * (end.c + 1)
    if (remaining < 0 || end.c >= maxColumns || end.r >= maxRows || merges.length > 1000) throw Error('limit')
    const columns = Array.from({ length: end.c + 1 }, (_, i) => utils.encode_col(i))
    const rows = Array.from({ length: end.r + 1 }, (_, r) => columns.map(col => {
      const cell = sheet[col + (r + 1)]
      if (cell?.f && (cell.v == null || cell.t === 'z')) return '=' + cell.f
      return cell ? utils.format_cell(cell) : ''
    }))
    sheets.push({ name, columns, rows, merges: merges.filter(m => m.s.r >= 0 && m.s.c >= 0 && m.e.r <= end.r && m.e.c <= end.c) })
  })
  if (!sheets.length) throw Error('empty')
  return sheets
}
